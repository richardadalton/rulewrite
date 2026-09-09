# 4. Binary operators

**Previous:** [Defining rules](03-defining-rules.md) | **Next:** [Variadic operators](05-variadic-operators.md)

---

Binary operators combine two rules of the same type into a new rule of the same type. All binary operators short-circuit in `isSatisfiedBy()` when the result can be determined from the first operand alone. All binary operators evaluate both operands in `evaluate()`, regardless of the first result.

## AND

```typescript
const canLogin = isActive.and(isVerified);
```

Satisfied when both operands are satisfied. The most common operator.

| A   | B   | A AND B |
| --- | --- | :-----: |
| T   | T   |  **T**  |
| T   | F   |    F    |
| F   | T   |    F    |
| F   | F   |    F    |

**Short-circuits:** If `A` is not satisfied, `B` is not evaluated in `isSatisfiedBy()`.

**Evaluation tree:** Label `AND`, always two children. Both sides are always evaluated.

## OR

```typescript
const canAccess = isOwner.or(isAdmin);
```

Satisfied when at least one operand is satisfied.

| A   | B   | A OR B |
| --- | --- | :----: |
| T   | T   | **T**  |
| T   | F   | **T**  |
| F   | T   | **T**  |
| F   | F   |   F    |

**Short-circuits:** If `A` is satisfied, `B` is not evaluated in `isSatisfiedBy()`.

**Evaluation tree:** Label `OR`, always two children. Both sides are always evaluated.

## NOT

```typescript
const isNotArchived = isArchived.not();
```

Satisfied when the inner rule is not satisfied. A unary operator — there is no second operand.

| A   | NOT A |
| --- | :---: |
| T   |   F   |
| F   | **T** |

**Evaluation tree:** Label `NOT`, one child.

## IMPLIES

```typescript
const agePolicy = containsAlcohol.implies(isAgeVerified);
```

Satisfied in every case except when the left operand (the _antecedent_) is satisfied and the right operand (the _consequent_) is not.

| A   | B   | A IMPLIES B |
| --- | --- | :---------: |
| T   | T   |    **T**    |
| T   | F   |      F      |
| F   | T   |    **T**    |
| F   | F   |    **T**    |

**Short-circuits:** If `A` is not satisfied, `B` is not evaluated in `isSatisfiedBy()` — the implication is already satisfied.

**Evaluation tree:** Label `IMPLIES`, always two children. Both sides always evaluated.

### Understanding IMPLIES

The two rows that surprise developers new to logical implication are `FT` and `FF` — both return true. The reasoning is straightforward: `A IMPLIES B` is a conditional requirement. It says _if A is true, then B must be true_. When A is false, the requirement simply does not apply — the implication is satisfied by default, regardless of B.

Consider an age-restricted product policy:

```typescript
const agePolicy = isAgeRestricted.implies(isAgeVerified);
```

- **TT** — the product is age-restricted, and the customer is age-verified. ✓ Policy met.
- **TF** — the product is age-restricted, but the customer is not age-verified. ✗ Policy violated.
- **FT** — the product is not age-restricted, and the customer happens to be age-verified. ✓ Policy met — age verification on a non-restricted product is irrelevant.
- **FF** — the product is not age-restricted, and the customer is not age-verified. ✓ Policy met — age verification is not required for this product.

The FF case is the most important: for a non-restricted product, the policy is always satisfied, regardless of whether the customer is verified. This is correct behaviour. The policy should not block a purchase of milk because the customer has not verified their age.

### AND vs IMPLIES: choosing between them

This is the most consequential operator choice in rulewrite. Use the wrong one and your policy either rejects legitimate inputs or fails to enforce a real requirement.

**Use AND when both conditions must always be true:**

```typescript
// A user must always be both active AND verified to log in
const canLogin = isActive.and(isVerified);
```

With AND, both conditions are requirements for every input. There is no scenario in which `isVerified` is optional.

**Use IMPLIES when one condition makes another condition required:**

```typescript
// Age verification is required only when the product is age-restricted
const purchasePolicy = isAgeRestricted.implies(isAgeVerified);
```

With IMPLIES, `isAgeVerified` is only required when `isAgeRestricted` is true. For non-restricted products the policy is satisfied regardless.

A common mistake is using AND when the intent is conditional:

```typescript
// Wrong: this requires isAgeVerified on every purchase, not just restricted ones
const purchasePolicy = isAgeRestricted.and(isAgeVerified);
// Result: non-restricted products can only be purchased by age-verified customers
```

The test that catches this: apply the rule to a non-restricted product with an unverified customer. If the result is false, you have the wrong operator.

### Chaining IMPLIES

IMPLIES is left-associative when chained, like all other operators. `A.implies(B).implies(C)` means `(A IMPLIES B) IMPLIES C`, which is rarely what you want. Express multi-condition implications with explicit intermediate variables:

```typescript
// Separate implications are clearer than chained ones
const policy = all(isAgeRestricted.implies(isAgeVerified), requiresPrescription.implies(hasPrescription));
```

## PREVENTS

```typescript
const withdrawalPolicy = hasPendingPayment.prevents(canWithdraw);
```

Satisfied in every case except when both operands are satisfied. Equivalent to `NOT(A AND B)` — the NAND operator. This operator models mutual exclusion: A and B cannot coexist.

| A   | B   | A PREVENTS B |
| --- | --- | :----------: |
| T   | T   |      F       |
| T   | F   |    **T**     |
| F   | T   |    **T**     |
| F   | F   |    **T**     |

**Short-circuits:** If `A` is not satisfied, `B` is not evaluated in `isSatisfiedBy()` — the prevents rule is already satisfied.

**Evaluation tree:** Label `PREVENTS`, always two children. Both sides always evaluated.

**Symmetry:** PREVENTS is symmetric. `A.prevents(B)` and `B.prevents(A)` produce identical results for all inputs. Choose the ordering that reads most naturally as a business statement.

### Understanding PREVENTS

PREVENTS encodes the rule _these two things cannot both be true at the same time_. It fails only in the TT case — when both conditions are satisfied simultaneously.

Examples:

```typescript
// A user cannot be both active and suspended
const validStatus = isActive.prevents(isSuspended);

// A document cannot be both published and archived
const validDocState = isPublished.prevents(isArchived);

// A booking cannot be both confirmed and cancelled
const validBookingState = isConfirmed.prevents(isCancelled);
```

PREVENTS is the right operator when you are asserting an invariant — a state that should never occur. It is often used in validation: before processing a transition, verify that the current state is coherent.

## Operator chaining and grouping

All binary operators return `Rule<T>`, so they chain left-to-right:

```typescript
const canEdit = isActive.and(isVerified).and(isNotArchived);
// equivalent to: (isActive AND isVerified) AND isNotArchived
```

Left-to-right evaluation means `and(X).or(Y)` binds as `(... AND X) OR Y`, not `... AND (X OR Y)`. Use intermediate variables to make grouping explicit:

```typescript
// Ambiguous at a glance — or() binds the result of and(), not isOwner
const canEdit = isOwner.or(isAdmin).and(isNotArchived);
// reads as: (isOwner OR isAdmin) AND isNotArchived — correct

// Versus:
const hasPermission = isOwner.or(isAdmin);
const canEdit = hasPermission.and(isNotArchived);
// identical semantics, but intent is unambiguous
```

When a composition has more than three operators, named intermediate variables almost always improve readability:

```typescript
// Hard to parse in one pass
const canPublish = userIsActive
  .and(isOwner.or(userIsModerator.and(isTeamMember)).or(userIsAdmin))
  .and(docIsPublished.not());

// The same policy, readable at a glance
const hasPublishRole = isOwner.or(userIsModerator.and(isTeamMember)).or(userIsAdmin);
const documentIsReady = docIsPublished.not();
const canPublish = userIsActive.and(hasPublishRole).and(documentIsReady);
```

---

**Previous:** [Defining rules](03-defining-rules.md) | **Next:** [Variadic operators](05-variadic-operators.md)
