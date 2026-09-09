# 8. The evaluation model

**Previous:** [Collection combinators](07-collection-combinators.md) | **Next:** [Building production rule sets](09-building-production-rule-sets.md)

---

The evaluation model is one of rulewrite's most distinctive features. Every rule can produce a complete diagnostic tree explaining exactly how it reached its conclusion. This chapter covers when and how to use that capability effectively.

## isSatisfiedBy() — the fast path

`isSatisfiedBy(value)` returns a boolean and short-circuits:

| Operator              | Short-circuits when                        |
| --------------------- | ------------------------------------------ |
| `and()`               | Left operand is not satisfied              |
| `or()`                | Left operand is satisfied                  |
| `implies()`           | Left operand (antecedent) is not satisfied |
| `prevents()`          | Left operand is not satisfied              |
| `all()`               | First unsatisfied rule reached             |
| `any()`               | First satisfied rule reached               |
| `someOf()`            | First satisfying item reached              |
| `allOf()`, `noneOf()` | First item that decides the result         |
| `not()`, `.on()`      | Never — a single operand, always evaluated |

Short-circuiting means that if a `canCheckout` rule with six conditions fails on the first one, the remaining five predicates are never called. For rules over expensive computed properties, this can matter. For typical field access, it is negligible.

Use `isSatisfiedBy()` in hot paths: conditional rendering, permission guards, streaming validation where you only need a pass/fail signal.

## evaluate() — the diagnostic path

`evaluate(value)` returns an `EvaluationResult` and never short-circuits. Every rule in the composition is evaluated regardless of intermediate results. This is intentional: a partial tree would not be useful for diagnostics — a missing branch is ambiguous, because you cannot tell a condition that was false from one that was never asked. `isOwner.or(isEditor)` for a document owner reports both that the owner check passed and that the editor check would have failed.

The root result's `satisfied` field is always identical to what `isSatisfiedBy()` would return for the same value. This invariant holds across all compositions and all inputs.

The two methods are deliberately asymmetric. `isSatisfiedBy()` runs on every rule in a policy and stays lazy; `evaluate()` runs at most once per decision, on the rule that actually decided, and can afford to be thorough.

### Predicates must be total

Because `evaluate()` visits every branch, a predicate cannot rely on another rule to shield it. This composition is safe under `isSatisfiedBy()` and throws under `evaluate()`:

```typescript
const profileIsComplete = rule<Ctx>(ctx => ctx.profile.complete, 'ProfileComplete');
const policy = hasProfile.implies(profileIsComplete);

policy.isSatisfiedBy({}); // true — the antecedent is false, the consequent never runs
policy.evaluate({}); // TypeError: cannot read properties of undefined
```

The antecedent guards the consequent on the fast path only. Write predicates that are safe on any input the rule may receive — `ctx => ctx.profile?.complete === true` — and use the operator for the logic rather than for control flow. This is the one situation in which the two methods disagree.

Use `evaluate()` when the result needs to be explained: permission denied messages, form validation feedback, audit logs, or rule debugging.

## The evaluation tree in detail

The shape of the tree mirrors the shape of the composition:

```
Atomic rule (rule())
  → { satisfied, label }
  → no children

NOT rule
  → { satisfied: !inner.satisfied, label: 'NOT', children: [inner] }
  → always one child

AND, OR, IMPLIES, PREVENTS
  → { satisfied: <result>, label: 'AND'/'OR'/'IMPLIES'/'PREVENTS', children: [left, right] }
  → always two children

all()
  → { satisfied: <result>, label: 'ALL', children: [rule1, rule2, ...] }
  → one child per rule

any()
  → { satisfied: <result>, label: 'ANY', children: [rule1, rule2, ...] }
  → one child per rule

someOf / allOf / noneOf
  → { satisfied: <result>, label: 'some(X)'/'all(X)'/'none(X)', children: [item1, item2, ...] }
  → one child per item in the collection

.on() — transparent by default
  → returns the inner rule's result directly
  → no wrapper node; the inner label and children are preserved

.on(selector, label) — labelled
  → { satisfied: <inner>, label: 'on(<label>)', children: [inner] }
  → one child; records which part of the context was projected
```

## Walking the tree

The `EvaluationResult` is a plain recursive data structure. Walk it with a recursive function to produce whatever output format you need.

**Collecting unmet conditions:**

`unmet()` is exported from the package. It walks a result and returns the leaf
conditions responsible for the verdict:

```typescript
import { unmet } from '@daltonr/rulewrite';

const result = canCheckout.evaluate(ctx);
if (!result.satisfied) {
  console.log('Unmet conditions:', unmet(result));
  // [{ label: 'IsAdult', expected: true, actual: false }]
}
```

Each entry names a leaf rule, what the composition above it needed that leaf to
be, and what it actually was. A satisfied result yields an empty array. Pass a
second argument to explain the opposite verdict — `unmet(result, false)` answers
"why was this _not_ denied?".

### Why not just collect the unsatisfied leaves?

Because that is wrong under negation, and quietly so. Consider an edit policy denied because the document is archived:

```typescript
const canEdit = isOwner.and(isArchived.not());
canEdit.evaluate({ owner: 'me', archived: true });
// { satisfied: false, label: 'AND', children: [
//     { satisfied: true,  label: 'IsOwner' },
//     { satisfied: false, label: 'NOT', children: [
//         { satisfied: true, label: 'IsArchived' } ] } ] }
```

Every _leaf_ in that tree is satisfied. The denial comes from `IsArchived` being true, and it is the `NOT` above it that turns a satisfied leaf into a refusal. A walk that collects unsatisfied leaves finds none and reports an empty list — a permission denial with no stated reason.

`unmet()` tracks what each branch needed as it descends, flipping at `NOT`, at the operands of `PREVENTS`, and at the items of `none()`. It reports `{ label: 'IsArchived', expected: false, actual: true }`, which reads as "IsArchived was true and needed to be false".

**Human-readable summary:**

```typescript
function summarise(result: EvaluationResult, depth = 0): string {
  const indent = '  '.repeat(depth);
  const status = result.satisfied ? '✓' : '✗';
  const line = `${indent}${status} ${result.label}`;
  const childLines = (result.children ?? []).map(c => summarise(c, depth + 1)).join('\n');
  return childLines ? `${line}\n${childLines}` : line;
}

console.log(summarise(canCheckout.evaluate(ctx)));
// ✗ ALL
//   ✓ IsAdult
//   ✗ IsEmailVerified
//   ✓ IsInStock
//   ✓ AvailableInCountry
//   ✓ WithinCreditLimit
```

**Finding the first failure:**

```typescript
function firstFailure(result: EvaluationResult): string | undefined {
  if (result.satisfied) return undefined;
  if (!result.children?.length) return result.label;
  for (const child of result.children) {
    const f = firstFailure(child);
    if (f !== undefined) return f;
  }
  return undefined;
}
```

## Surfacing results to users

Evaluation trees map naturally to user-facing validation output. The labels double as message keys if you maintain a message catalogue:

```typescript
const messages: Record<string, string> = {
  IsAdult: 'You must be 18 or older to complete this purchase.',
  IsEmailVerified: 'Please verify your email address before proceeding.',
  IsInStock: 'This item is currently out of stock.',
  AvailableInCountry: 'This item is not available in your country.',
  WithinCreditLimit: 'This purchase exceeds your available credit.',
};

function validationErrors(result: EvaluationResult): string[] {
  return unmet(result).map(u => messages[u.label] ?? `Condition not met: ${u.label}`);
}
```

This separates the rule logic from the display logic entirely — adding a new language to the message catalogue does not touch a single rule.

## Audit logging

Evaluation results are serialisable. Log the full tree on significant decisions:

```typescript
async function processWithdrawal(request: WithdrawalRequest): Promise<void> {
  const result = withdrawalPolicy.evaluate(request);

  await auditLog.record({
    action: 'withdrawal_attempt',
    accountId: request.accountId,
    amount: request.amount,
    allowed: result.satisfied,
    policy: result, // the full EvaluationResult tree
    timestamp: new Date().toISOString(),
  });

  if (!result.satisfied) {
    throw new PolicyViolationError(firstFailure(result));
  }

  await performWithdrawal(request);
}
```

The stored tree is a permanent, self-describing record of why the decision was made at the time. It does not depend on the current state of the rules — if the policy changes next week, the historical log still accurately reflects the rules that applied when the decision was made.

## Evaluating the same value twice

A question that arises when adopting the library: should I call `isSatisfiedBy()` first and only call `evaluate()` if it fails, to avoid the overhead of full evaluation?

In most cases, no. Call `evaluate()` once and read `result.satisfied`:

```typescript
// Prefer this:
const result = canCheckout.evaluate(ctx);
if (!result.satisfied) {
  return { errors: validationErrors(result) };
}

// Over this — evaluates the same rules twice:
if (!canCheckout.isSatisfiedBy(ctx)) {
  const result = canCheckout.evaluate(ctx);
  return { errors: validationErrors(result) };
}
```

The only reason to prefer `isSatisfiedBy()` over `evaluate()` is when you genuinely need the performance of short-circuit evaluation and you are in a path that runs frequently and does not need diagnostic output — a permission guard in a hot render loop, for example.

---

**Previous:** [Collection combinators](07-collection-combinators.md) | **Next:** [Building production rule sets](09-building-production-rule-sets.md)
