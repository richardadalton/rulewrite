# 5. Variadic operators

**Previous:** [Binary operators](04-binary-operators.md) | **Next:** [Context and projection](06-context-and-projection.md)

---

## all() and any()

The `all()` and `any()` factory functions create rules from a list of rules of the same type:

```typescript
import { all, any } from '@daltonr/rulewrite';

const canCheckout = all(
  customerIsAdult,
  customerIsVerified,
  productIsInStock,
  isAvailableInCountry,
  isWithinCreditLimit,
);

const canAccess = any(isOwner, isAdmin, isModerator);
```

`all(...rules)` is satisfied when every rule in the list is satisfied.  
`any(...rules)` is satisfied when at least one rule in the list is satisfied.

## Why use all() and any() instead of chaining?

`all(A, B, C)` and `A.and(B).and(C)` produce identical boolean results. The difference is in the evaluation tree.

Chained `.and()` produces a left-associative binary tree:

```
AND
├── AND
│   ├── A
│   └── B
└── C
```

`all(A, B, C)` produces a flat tree:

```
ALL
├── A
├── B
└── C
```

The flat tree is easier to read at a glance — each condition is a direct child of the root node, at the same level. When a checkout policy has six conditions and one fails, a flat `ALL` tree shows all six results side by side. A nested `AND` tree shows a chain of binary nodes that requires more work to parse.

The flat structure also reads better at the definition site. A list of conditions is easier to scan than a chain:

```typescript
// Readable: each condition is clearly a peer
const canCheckout = all(
  customerIsAdult,
  customerIsVerified,
  productIsInStock,
  isAvailableInCountry,
  isWithinCreditLimit,
  hasPrescriptionIfRequired,
);

// Harder to scan: what is at the same level?
const canCheckout = customerIsAdult
  .and(customerIsVerified)
  .and(productIsInStock)
  .and(isAvailableInCountry)
  .and(isWithinCreditLimit)
  .and(hasPrescriptionIfRequired);
```

**Recommendation:** Use `all()` and `any()` when combining three or more peer conditions. Use `.and()` and `.or()` for two conditions, or when building up a composition from named sub-policies.

## Short-circuit and full evaluation

Like their binary counterparts, `all()` and `any()` short-circuit in `isSatisfiedBy()`:

- `all()` calls `Array.every()` internally — stops at the first unsatisfied rule
- `any()` calls `Array.some()` internally — stops at the first satisfied rule

`evaluate()` always evaluates every rule in the list regardless of intermediate results. All children appear in the evaluation tree.

## Empty calls

`all()` with no arguments returns a rule that is always satisfied. This matches the behaviour of `Array.every()` on an empty array — vacuous truth. `any()` with no arguments returns a rule that is never satisfied, matching `Array.some()` on an empty array.

This is rarely something you call deliberately, but it means dynamically-built rule lists behave correctly when empty.

## Composing variadic results

`all()` and `any()` return `Rule<T>` — the result can be further composed with any other operator:

```typescript
const baseRequirements = all(isAdult, isVerified, isActive);
const canProceed = baseRequirements.or(isAdmin); // admin bypasses base requirements
```

---

**Previous:** [Binary operators](04-binary-operators.md) | **Next:** [Context and projection](06-context-and-projection.md)
