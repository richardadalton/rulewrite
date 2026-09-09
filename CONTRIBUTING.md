# Contributing

This is the contributor-facing companion to the
[developer guide](docs/developer-guide/README.md), which documents the library
from a user's point of view. This file covers how the code is laid out and how
to change it.

## Project structure

```
src/
  index.ts          — public API: rule(), all(), any(), unmet(), Rule, EvaluationResult
  types.ts          — Rule<T> and EvaluationResult interfaces
  base-rule.ts      — BaseRule abstract class + all concrete implementations
  atomic-rule.ts    — AtomicRule: a leaf rule wrapping a predicate lambda
  unmet.ts          — reads an EvaluationResult back into the reasons behind it
  operators/        — re-exports from base-rule.ts (AndRule, OrRule, etc.)
  combinators/      — re-exports from base-rule.ts (SomeOfRule, AllOfRule, etc.)
tests/
  rule.test.ts        — atomic rule basics
  operators.test.ts   — truth table tests for all binary/unary operators
  variadic.test.ts    — all() and any()
  combinators.test.ts — on(), someOf, allOf, noneOf
  laziness.test.ts    — which methods short-circuit, by counting predicate calls
  unmet.test.ts       — the unmet() reader, especially under negation
  properties.test.ts  — property-based tests using fast-check
examples/
  checkout.ts       — e-commerce checkout policy
  authorization.ts  — document access control
  attendance.ts     — venue attendance rules
```

## Architecture

### Class hierarchy

```
Rule<T>  (interface, src/types.ts)
  └── BaseRule<T>  (abstract, src/base-rule.ts)
        ├── AtomicRule<T>        — leaf: wraps a predicate lambda
        ├── AndRule<T>           — binary AND
        ├── OrRule<T>            — binary OR
        ├── NotRule<T>           — unary NOT
        ├── ImpliesRule<T>       — A => B  (≡ !A || B)
        ├── PreventsRule<T>      — NAND  (≡ !(A && B))
        ├── AllRules<T>          — variadic AND, flat tree
        ├── AnyRules<T>          — variadic OR, flat tree
        ├── ProjectedRule<C, T>  — lifts Rule<T> into Rule<C> via a selector
        ├── SomeOfRule<C, T>     — applies Rule<T> across a collection
        ├── AllOfRule<C, T>      — all items in collection must satisfy Rule<T>
        └── NoneOfRule<C, T>     — no items in collection may satisfy Rule<T>
```

`BaseRule` provides all composition methods (`.and()`, `.or()`, `.not()`,
`.implies()`, `.prevents()`, `.on()`, `.someOf()`, `.allOf()`, `.noneOf()`).
Every concrete class extends `BaseRule` and inherits them, so any rule can be
further composed.

### Why everything lives in `base-rule.ts`

Operators reference each other — `AndRule` is returned by `BaseRule.and()`,
which must be defined before `AndRule` can be declared, and so on. Putting all
concrete classes in one file in dependency order avoids circular module imports
without any runtime workarounds.

**The files under `operators/` and `combinators/` are deliberate.** They are
thin re-exports that preserve a navigable folder structure without splitting the
implementation. They are not dead code, and deleting them is not a cleanup.

### The two evaluation paths

The library answers the same question two ways, and the difference between them
is load-bearing:

- **`isSatisfiedBy()` is the fast path.** It short-circuits everywhere it can,
  because it runs on every rule in a policy.
- **`evaluate()` is the diagnostic path.** It never short-circuits, because a
  branch missing from the tree is ambiguous — a reader cannot tell a condition
  that was false from one that was never asked. It runs at most once per
  decision, on the rule that actually decided, so it can afford to be thorough.

`tests/laziness.test.ts` pins both halves by counting predicate calls. If you
add an operator, add it to both halves of that file.

A consequence worth knowing: because `evaluate()` visits every branch, a
predicate cannot rely on an operator above it to shield it from bad input.
Predicates must be total. See chapter 8 of the developer guide.

### Labels and descriptions

Every rule carries a `description` — a structural, input-independent string such
as `(IsAdult AND IsVerified)`. Node labels in the evaluation tree are separate
and terse (`'AND'`, `'OR'`). The collection combinators label their nodes from
the inner rule's `description`, which is what keeps `some(IsAdult)` stable
regardless of how many items the collection holds, including none.

## Running the project

```bash
npm test            # run all tests once
npm run test:watch  # run tests in watch mode
npm run typecheck   # type-check src, tests and examples without emitting
npm run lint        # eslint
npm run format      # prettier --write (examples are excluded; see .prettierignore)
npm run build       # compile to dist/ (esm + cjs + .d.ts)
```

Run a specific example:

```bash
npm run example:checkout
npm run example:authorization
npm run example:attendance
```

CI runs lint, format check, typecheck, tests, build, and all three examples on
Node 20 and 22. `prepublishOnly` runs lint, typecheck, tests and build.

## Adding a new operator

Binary operators follow a consistent pattern. To add `XorRule`:

**1. Add the class to `src/base-rule.ts`**

```typescript
// ─── XOR ─────────────────────────────────────────────────────────────────────

export class XorRule<T> extends BaseRule<T> {
  readonly description: string;

  constructor(
    private readonly left: Rule<T>,
    private readonly right: Rule<T>,
  ) {
    super();
    this.description = `(${left.description} XOR ${right.description})`;
  }

  isSatisfiedBy(value: T): boolean {
    return this.left.isSatisfiedBy(value) !== this.right.isSatisfiedBy(value);
  }

  evaluate(value: T): EvaluationResult {
    const leftResult = this.left.evaluate(value);
    const rightResult = this.right.evaluate(value);
    return {
      satisfied: leftResult.satisfied !== rightResult.satisfied,
      label: 'XOR',
      children: [leftResult, rightResult],
    };
  }
}
```

XOR cannot short-circuit even on the fast path — both sides are always needed —
so `isSatisfiedBy()` evaluates both operands too.

**2. Add the method to `BaseRule`**

```typescript
xor(other: Rule<T>): Rule<T> {
  return new XorRule(this, other);
}
```

**3. Add the method signature to the `Rule` interface in `src/types.ts`**

```typescript
xor(other: Rule<T>): Rule<T>;
```

**4. Write truth table tests in `tests/operators.test.ts`**

```typescript
describe('XOR operator', () => {
  it('TT → false', () => expect(T.xor(T).isSatisfiedBy(v)).toBe(false));
  it('TF → true', () => expect(T.xor(F).isSatisfiedBy(v)).toBe(true));
  it('FT → true', () => expect(F.xor(T).isSatisfiedBy(v)).toBe(true));
  it('FF → false', () => expect(F.xor(F).isSatisfiedBy(v)).toBe(false));
});
```

**5. Record its laziness in `tests/laziness.test.ts`**

Say explicitly whether the operator short-circuits on the fast path, and assert
that `evaluate()` still returns every operand.

**6. Write property tests in `tests/properties.test.ts`**

```typescript
it('XOR ≡ (A OR B) AND NOT(A AND B)', () => {
  fc.assert(
    fc.property(fc.boolean(), fc.boolean(), (a, b) => {
      const [A, B] = [atom(a), atom(b)];
      return A.xor(B).isSatisfiedBy(v) === A.or(B).and(A.and(B).not()).isSatisfiedBy(v);
    }),
  );
});
```

**7. Teach `unmet()` about it**

`src/unmet.ts` decides which branches to blame for a verdict, and it needs to
know the polarity of every operator. An operator whose operands can be inverted
— as `NOT`, `PREVENTS` and `none()` are — must be handled explicitly there, or
denials caused by it will be reported with no reason at all.

## Adding a new combinator

Combinators lift a `Rule<T>` into a `Rule<C>` by providing access to a value or
collection of `T` from within a wider context `C`. Follow the pattern of
`SomeOfRule` in `src/base-rule.ts`:

1. Extend `BaseRule<C>` (not `BaseRule<T>`)
2. Store the inner `Rule<T>` and the selector `(ctx: C) => T | T[]`
3. Set `description` from the inner rule's `description`, not from the data
4. Implement `isSatisfiedBy` and `evaluate` using the selector
5. Add a corresponding method to `BaseRule` and to `Rule` in `src/types.ts`

## Testing approach

Tests are split into three layers:

**Example-based tests** (`rule.test.ts`, `operators.test.ts`,
`variadic.test.ts`, `combinators.test.ts`, `unmet.test.ts`) cover specific
inputs and outputs — truth tables, edge cases such as empty collections,
`evaluate()` tree structure, and label correctness. These are the first tests to
write and the easiest to debug when they fail.

**Behavioural tests** (`laziness.test.ts`) cover which predicates run, rather
than what they return. They exist because the difference between the two
evaluation paths is invisible to ordinary assertions: an implementation that
short-circuits and one that does not return the same verdict.

**Property-based tests** (`properties.test.ts`) use
[fast-check](https://fast-check.dev) to verify logical laws that must hold for
all inputs: De Morgan's, commutativity, associativity, operator equivalences,
and collection set theory. When adding an operator, identify its algebraic laws
and add a property test for each.

Be wary of property tests that cannot fail. An assertion such as
`some !== none || (!some && !none)` looks like a real check, but the first
disjunct is always true, so the test passes on every input including a broken
implementation. If a property test has never failed, break the implementation
deliberately once and confirm that it does.

The key invariant every operator must satisfy is that
`evaluate(value).satisfied === isSatisfiedBy(value)`, for all inputs.
