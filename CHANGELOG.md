# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.0] - 2026-09-09

### Changed

- **`evaluate()` no longer short-circuits.** It now visits every branch of a
  composition and returns a complete tree. In 0.1.0 six combinators pruned the
  branches they did not need to reach a verdict — `and()` dropped its right
  operand when the left was unsatisfied, `or()` when the left was satisfied,
  `implies()` when the antecedent was unsatisfied, `prevents()` when the left
  was unsatisfied, and `all()`/`any()` truncated their children at the first
  decisive rule.

  This made a branch's absence ambiguous: a reader could not tell "was false"
  from "was never asked". For the diagnostic path — audit trails, denial
  messages, rule traces — that is the difference between what was sufficient
  and what was true. Both facts now survive:

  ```typescript
  // isOwner.or(isEditor), for a subject who owns the document

  // 0.1.0
  { satisfied: true, label: 'OR', children: [ { satisfied: true, label: 'IsOwner' } ] }

  // 0.2.0
  { satisfied: true, label: 'OR', children: [
      { satisfied: true,  label: 'IsOwner'  },
      { satisfied: false, label: 'IsEditor' },
  ] }
  ```

  `satisfied` is unchanged at every node, and the root still always matches
  `isSatisfiedBy()`. Only the completeness of `children` differs.

  **`isSatisfiedBy()` is unchanged and remains lazy.** It runs on every rule
  during evaluation and stays the fast path; `evaluate()` runs at most once per
  decision and can afford to be thorough. Tests in `tests/laziness.test.ts`
  pin both halves of that asymmetry.

### Migration

Code that reads `satisfied`, or walks the tree to collect failures, needs no
change — it sees strictly more information.

Two cases do need attention:

- **Assertions on `children.length`** now see the full operand count.

- **`Rule<T>` gained a `description` member.** Anything implementing the
  interface by hand must provide it. Rules built through `rule()`, `all()`,
  `any()` and the composition methods get it automatically.

- **Predicates guarded by another rule must be total.** A predicate that was
  previously protected by a short-circuit now runs, so one that assumes the
  guard held will throw where 0.1.0 returned a verdict:

  ```typescript
  const policy = hasProfile.implies(profileIsComplete); // reads ctx.profile.complete

  policy.isSatisfiedBy({}); // true — unchanged, still short-circuits
  policy.evaluate({}); // 0.1.0: { satisfied: true, ... }
  // 0.2.0: TypeError
  ```

  Make the consequent total (`ctx.profile?.complete === true`) rather than
  relying on the antecedent to shield it. This is the one place where
  `isSatisfiedBy()` and `evaluate()` can now disagree, and only for partial
  predicates.

### Added

- `unmet(result, expected?)` and the `Unmet` type, exported from the package.
  It reads an evaluation tree back into the leaf conditions responsible for the
  verdict. Reporting is polarity-aware: a rule denied by `NOT`, `PREVENTS` or
  `noneOf` is denied _because_ a leaf beneath it was satisfied, so collecting
  unsatisfied leaves — the obvious approach, and the one previously shown in the
  guide — reports nothing at all for those denials.
- `Rule<T>.description`, a structural description of a rule that does not depend
  on any input, e.g. `(IsAdult AND IsVerified)`.
- An optional `label` argument to `.on(selector, label?)`. Projection stays
  transparent by default; with a label it adds an `on(<label>)` node, so a
  context holding two values of the same type can be told apart in the tree.
- MIT `LICENSE` file, included in the published tarball.
- `prepublishOnly` script running typecheck, tests, and build, so a stale
  `dist/` cannot be published.
- `author`, `repository`, `homepage`, and `bugs` metadata.

### Fixed

- Collection combinators (`someOf`, `allOf`, `noneOf`) now label their nodes
  from the inner rule's `description` rather than from the first child's result.
  The label no longer depends on the data: an empty collection produced a bare
  `some()`, and a composite inner rule produced `some(AND)`.
- CommonJS consumers now resolve `dist/index.d.cts` rather than the ESM
  declarations. Under `node16` module resolution, `require`-importing the
  package previously failed with TS1479 ("the referenced file is an
  ECMAScript module and cannot be imported with 'require'"), because the
  export map declared a single `types` entry for both conditions. The
  correct declarations were already being built; only the map was wrong.

## [0.1.0] - 2026-09-03

### Added

- Initial release: `rule()`, `all()`, `any()`, the `Rule<T>` interface, and the
  `EvaluationResult` tree.
- Binary and unary operators: `.and()`, `.or()`, `.not()`, `.implies()`,
  `.prevents()`.
- Context projection with `.on()`, and the collection combinators `.someOf()`,
  `.allOf()`, `.noneOf()`.
