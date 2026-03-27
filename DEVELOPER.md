# Developer Guide

## Project structure

```
src/
  index.ts          — public API: rule(), all(), any(), Rule, EvaluationResult
  types.ts          — Rule<T> and EvaluationResult interfaces
  base-rule.ts      — BaseRule abstract class + all concrete implementations
  atomic-rule.ts    — AtomicRule: a leaf rule wrapping a predicate lambda
  operators/        — re-exports from base-rule.ts (AndRule, OrRule, etc.)
  combinators/      — re-exports from base-rule.ts (SomeOfRule, AllOfRule, etc.)
tests/
  rule.test.ts      — atomic rule basics
  operators.test.ts — truth table tests for all binary/unary operators
  combinators.test.ts — on(), someOf, allOf, noneOf tests
  properties.test.ts — property-based tests using fast-check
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
        ├── AndRule<T>           — binary AND with short-circuit
        ├── OrRule<T>            — binary OR with short-circuit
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

`BaseRule` provides all composition methods (`.and()`, `.or()`, `.not()`, `.implies()`, `.prevents()`, `.on()`, `.someOf()`, `.allOf()`, `.noneOf()`). Every concrete class extends `BaseRule` and inherits them, so any rule can be further composed.

### Why everything lives in `base-rule.ts`

Operators reference each other — `AndRule` is returned by `BaseRule.and()`, which must be defined before `AndRule` can be declared, and so on. Putting all concrete classes in one file in dependency order avoids circular module imports without any runtime workarounds. The files under `operators/` and `combinators/` are thin re-exports that preserve a navigable folder structure without splitting the implementation.

### EvaluationResult tree

Every `evaluate()` call returns a node in a tree:

```typescript
interface EvaluationResult {
  satisfied: boolean;
  label: string;
  children?: EvaluationResult[];
}
```

- **Leaf nodes** (`AtomicRule`) have no children.
- **Unary nodes** (`NotRule`) have exactly one child.
- **Binary nodes** (`AndRule`, `OrRule`, etc.) have one or two children depending on short-circuit behaviour.
- **Variadic nodes** (`AllRules`, `AnyRules`) have one child per rule evaluated before short-circuiting.
- **Collection nodes** (`SomeOfRule`, etc.) have one child per item in the collection.
- **Projected nodes** (`ProjectedRule`) are transparent — they return the inner rule's result directly, preserving the inner label.

### Short-circuit evaluation

Binary operators short-circuit in both `isSatisfiedBy()` and `evaluate()`:

| Operator | Short-circuits when | Result |
|---|---|---|
| AND | left is `false` | returns `false`, right not evaluated |
| OR | left is `true` | returns `true`, right not evaluated |
| IMPLIES | antecedent is `false` | returns `true`, consequent not evaluated |
| PREVENTS | left is `false` | returns `true`, right not evaluated |

When short-circuiting, `evaluate()` returns only the children evaluated so far. This is intentional — unevaluated branches are absent from the tree, not shown as unknown.

Variadic `AllRules` and `AnyRules` use the same approach: they stop at the first decisive result and include only the children evaluated up to that point.

---

## Running the project

```bash
npm test           # run all tests once
npm run test:watch # run tests in watch mode
npm run typecheck  # type-check without emitting
npm run build      # compile to dist/ (esm + cjs + .d.ts)
```

Run a specific example:

```bash
npm run example:checkout
npm run example:authorization
npm run example:attendance
```

---

## Adding a new operator

Binary operators follow a consistent pattern. To add a new operator `XorRule`:

**1. Add the class to `src/base-rule.ts`**

```typescript
// ─── XOR ─────────────────────────────────────────────────────────────────────

export class XorRule<T> extends BaseRule<T> {
  constructor(private readonly left: Rule<T>, private readonly right: Rule<T>) {
    super();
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

XOR cannot short-circuit (both sides must be evaluated to determine the result), so `evaluate()` always produces two children.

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
  it('TF → true',  () => expect(T.xor(F).isSatisfiedBy(v)).toBe(true));
  it('FT → true',  () => expect(F.xor(T).isSatisfiedBy(v)).toBe(true));
  it('FF → false', () => expect(F.xor(F).isSatisfiedBy(v)).toBe(false));
});
```

**5. Write property tests in `tests/properties.test.ts`**

```typescript
it('XOR ≡ (A OR B) AND NOT(A AND B)', () => {
  fc.assert(fc.property(fc.boolean(), fc.boolean(), (a, b) => {
    const [A, B] = [atom(a), atom(b)];
    return A.xor(B).isSatisfiedBy(v) === A.or(B).and(A.and(B).not()).isSatisfiedBy(v);
  }));
});
```

---

## Adding a new combinator

Combinators lift a `Rule<T>` into a `Rule<C>` by providing access to a value or collection of `T` from within a wider context `C`.

To add a new combinator, follow the same pattern as `SomeOfRule` in `src/base-rule.ts`:

1. Extend `BaseRule<C>` (not `BaseRule<T>`)
2. Store the inner `Rule<T>` and the selector `(ctx: C) => T | T[]`
3. Implement `isSatisfiedBy` and `evaluate` using the selector to extract the target value(s)
4. Add a corresponding method to `BaseRule` and to the `Rule` interface in `src/types.ts`

---

## Testing approach

Tests are split into three layers:

**Example-based tests** (`rule.test.ts`, `operators.test.ts`, `combinators.test.ts`)
Cover specific inputs and outputs — truth tables, edge cases (empty collections), `evaluate()` tree structure, and label correctness. These are the first tests to write and the easiest to debug when they fail.

**Property-based tests** (`properties.test.ts`)
Use [fast-check](https://fast-check.dev) to verify logical laws that must hold for all inputs: De Morgan's, commutativity, associativity, operator equivalences, and collection set theory. When adding a new operator, identify its algebraic laws and add a property test for each.

A key invariant that every operator must satisfy — and that property tests verify — is:

```
evaluate(value).satisfied === isSatisfiedBy(value)
```

This must hold for all inputs and all compositions, including deeply nested ones.
