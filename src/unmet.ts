import { type EvaluationResult } from './types.js';

/** A leaf condition that stopped a rule from reaching the required verdict. */
export interface Unmet {
  /** The leaf rule's label. */
  label: string;
  /** What the composition above it needed the leaf to be. */
  expected: boolean;
  /** What the leaf actually was. */
  actual: boolean;
}

/**
 * Explains why an evaluation reached the verdict it did, by collecting the leaf
 * conditions responsible.
 *
 * Reporting is polarity-aware. Collecting merely unsatisfied leaves is wrong
 * under negation: a rule denied by `NOT`, `PREVENTS`, or `noneOf` is denied
 * *because* a leaf beneath it was satisfied, so a naive walk finds nothing to
 * report. This tracks what each branch needed as it descends, and so reports
 * `{ label: 'IsArchived', expected: false, actual: true }` rather than nothing.
 *
 * Returns an empty array when the result already matches `expected`.
 *
 * @param result   the tree returned by `evaluate()`
 * @param expected the verdict being explained; defaults to `true`, i.e. "why
 *                 was this not satisfied?"
 */
export function unmet(result: EvaluationResult, expected = true): Unmet[] {
  if (result.satisfied === expected) return [];

  const children = result.children ?? [];
  if (children.length === 0) {
    return [{ label: result.label, expected, actual: result.satisfied }];
  }

  const [first, second] = children;

  // Negation flips what the branch below it needed to be.
  if (result.label === 'NOT') return unmet(first, !expected);

  // A => B fails only when A held and B did not, so B carries the blame.
  if (result.label === 'IMPLIES') {
    return expected ? unmet(second, true) : [...unmet(first, true), ...unmet(second, false)];
  }

  // A PREVENTS B fails when both held, so both are at fault.
  if (result.label === 'PREVENTS') {
    return expected
      ? [...unmet(first, false), ...unmet(second, false)]
      : [...unmet(first, true), ...unmet(second, true)];
  }

  // none(X) is satisfied when no item matches, so its items flip too.
  if (result.label.startsWith('none(')) {
    return children.flatMap(c => unmet(c, !expected));
  }

  // AND, OR, ALL, ANY, some(), all() and on() pass polarity straight down.
  return children.flatMap(c => unmet(c, expected));
}
