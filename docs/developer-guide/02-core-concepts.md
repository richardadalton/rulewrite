# 2. Core concepts

**Previous:** [Why rulewrite](01-why-rulewrite.md) | **Next:** [Defining rules](03-defining-rules.md)

---

## Rule\<T\>

The central abstraction is `Rule<T>`: a named predicate over a value of type `T`. Every rule object — whether atomic or composed — implements this interface.

```typescript
interface Rule<T> {
  isSatisfiedBy(value: T): boolean;
  evaluate(value: T): EvaluationResult;
  // ...composition methods
}
```

A rule is always typed. `Rule<User>` can only be evaluated against a `User`. This type safety is enforced at compile time — the TypeScript compiler will not let you accidentally evaluate a user rule against a product or pass an incompatible value.

## Two evaluation modes

Every rule supports two evaluation modes. They always agree on the outcome — the difference is how much information they return.

`isSatisfiedBy(value)` returns a boolean. It is the fast path: use it when you only need to know whether a rule passes. It short-circuits — if the result can be determined without evaluating every sub-rule, the remaining sub-rules are skipped.

`evaluate(value)` returns an `EvaluationResult` tree. It never short-circuits. Every sub-rule is always evaluated, producing a complete record of how the outcome was reached. Use it when you need to explain the result — for diagnostics, audit logs, or user-facing feedback.

The `satisfied` field of the `evaluate()` result is always identical to what `isSatisfiedBy()` would return for the same value. This equivalence is a fundamental guarantee — it holds for all compositions and all inputs.

## Composition

All composition methods return a new `Rule<T>`. This is the key design decision that makes the library work: the result of composing two rules is itself a rule, which means it can be further composed, projected into a wider context, applied to a collection, and evaluated. There is no ceiling on composition depth.

```typescript
const canRegister = isAdult.and(isVerified);
// canRegister is Rule<User>

const canPurchase = canRegister.and(hasPaymentMethod);
// canPurchase is Rule<User>

const orderCanProceed = canPurchase.on(ctx => ctx.customer).and(productIsInStock);
// orderCanProceed is Rule<OrderContext>
```

Each intermediate result is a reusable, testable object. `canRegister` exists independently of `canPurchase`. You can test, reuse, and document it on its own terms.

## EvaluationResult

The `EvaluationResult` interface is a recursive tree:

```typescript
interface EvaluationResult {
  satisfied: boolean;
  label: string;
  children?: EvaluationResult[];
}
```

The tree mirrors the structure of the rule composition. Atomic rules produce leaf nodes (no children). Operators produce internal nodes with children corresponding to their operands. This structure is explored fully in [Chapter 8: The evaluation model](08-evaluation-model.md).

## Rules are pure

Rules have no side effects and no hidden state. `isSatisfiedBy(value)` and `evaluate(value)` are pure functions of their argument — given the same value, they always return the same result. This makes rules safe to evaluate multiple times, safe to use in concurrent contexts, and straightforward to test.

---

**Previous:** [Why rulewrite](01-why-rulewrite.md) | **Next:** [Defining rules](03-defining-rules.md)
