# 9. Building production rule sets

**Previous:** [The evaluation model](08-evaluation-model.md) | **Next:** [Testing your rules](10-testing.md)

---

## Organising rules by domain

Rules belong near the types they operate on. A rule about `User` fields should live in the user domain; a rule about `Product` fields in the product domain. Cross-type policies live in the module where those types first interact.

```
src/
  users/
    user.ts          — User type and related domain logic
    rules.ts         — IsAdult, IsVerified, IsActive, IsAdmin, ...
  products/
    product.ts       — Product type
    rules.ts         — IsInStock, IsAvailableInCountry, RequiresPrescription, ...
  checkout/
    policy.ts        — canCheckout (imports and composes from users/ and products/)
  documents/
    document.ts      — Document type
    rules.ts         — IsPublic, IsArchived, IsPublished, ...
  authorization/
    policy.ts        — canRead, canEdit, canDelete, canPublish
```

This structure keeps each module self-contained. Adding a new user rule does not require touching the checkout module. The checkout policy imports rules, it does not define them.

## Context types at the boundary

A context type should be defined in the module that introduces the composition. It should be the narrowest type that contains all the information the policy needs:

```typescript
// checkout/policy.ts
import type { User } from '../users/user.js';
import type { Product } from '../products/product.js';

// Defined here, used here
type CheckoutContext = {
  customer: User;
  product: Product;
};
```

The `User` module does not know about `CheckoutContext`. The `Product` module does not know about `CheckoutContext`. Only the checkout module does. This keeps dependencies clean and prevents circular imports.

## Reuse through projection

Define each atomic rule once, against its natural type. Project it wherever it is needed.

A practical example: `IsActive` for a `User` is defined once. The checkout policy projects it onto `CheckoutContext`. An authorization policy projects it onto `AuthContext`. An admin dashboard query uses it directly against `User`. The rule is maintained in one place, tested once, and deployed everywhere.

Avoid the temptation to define `CustomerIsActive` as a separate `Rule<CheckoutContext>`. This is redundant. `isActive.on(ctx => ctx.customer)` expresses the same thing at the composition site and does not pollute the user rules module with checkout-specific knowledge.

## Naming policies

Short, verb-oriented names work well for composed policies. They read as answers to access-control questions:

```typescript
export const canRead     = /* ... */;
export const canEdit     = /* ... */;
export const canDelete   = /* ... */;
export const canPublish  = /* ... */;
export const canCheckout = /* ... */;
```

The atomic rules they are built from typically follow the `Is...` / `Has...` convention. This creates a readable distinction: a rule describes a state (`IsAdult`, `HasValidLicence`); a policy describes a capability (`canDrive`, `canPurchase`).

## Documenting through composition

Well-composed rule sets act as documentation. A developer reading:

```typescript
const canPublish = userIsActive.and(isOwner.or(userIsModerator).or(userIsAdmin)).and(docIsPublished.not());
```

...can understand the publish policy without reading any other code. This is a significant long-term benefit: rule sets that stay in sync with the business requirements without needing separate documentation.

Name intermediate compositions when they represent a concept worth naming:

```typescript
const hasPublishPermission = isOwner.or(userIsModerator).or(userIsAdmin);
const documentIsUnpublished = docIsPublished.not();

const canPublish = userIsActive.and(hasPublishPermission).and(documentIsUnpublished);
```

`hasPublishPermission` is now a named concept that can be documented, tested, and referred to in code review.

## Layered policies and overrides

A common pattern is a base policy with an override for elevated roles:

```typescript
// Standard policy
const baseCanView = userIsActive.and(subscriptionIsActive).and(contentIsPublic);

// Admins can view anything regardless of subscription or visibility
const canView = baseCanView.or(userIsAdmin);
```

Because both sides of `.or()` are full `Rule<T>` objects, you can compose the override just as you would the base policy:

```typescript
const canView = baseCanView.or(userIsAdmin.and(userIsActive));
// Admin override also requires the user to be active
```

## Avoiding common mistakes

**Rules that know about their context.** An atomic rule should not reach past its type boundary. If `IsAdult` for a `User` starts checking `user.account.subscription.tier`, it is doing too much. Extract the tier check into its own rule over `Account`, and compose.

**Mega-policies.** A policy that combines ten or more conditions with no intermediate named concepts is hard to read and hard to debug. When an evaluation tree is too deep to read at a glance, break it into named sub-policies.

**Duplicated conditions.** If `isAdult.and(isVerified)` appears in three policies, extract it:

```typescript
const isEligibleUser = isAdult.and(isVerified);
// then use isEligibleUser in each policy
```

**Not testing atomic rules in isolation.** The most important tests are the simplest ones. See [Chapter 10](10-testing.md).

## Performance

Rule evaluation is synchronous and involves no I/O. For typical predicate functions (field access, arithmetic comparisons, array membership checks), evaluation is fast enough that performance is not a practical concern for most applications.

If your predicates do something expensive — calling a cache, running a regex on a large string — the short-circuit behaviour of `isSatisfiedBy()` can help: put the cheap rules first in an `all()` or `.and()` chain. The expensive rule is only reached if all preceding conditions pass.

`evaluate()` does not short-circuit. If you are using `evaluate()` and your predicates are expensive, consider whether you actually need the full tree, or whether `isSatisfiedBy()` is sufficient.

## Integration patterns

**API middleware:**

```typescript
function requiresPermission(policy: Rule<AuthContext>) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ctx: AuthContext = { user: req.user, document: req.document };
    const result = policy.evaluate(ctx);
    if (!result.satisfied) {
      return res.status(403).json({
        error: 'Forbidden',
        reasons: unmet(result).map(u => u.label),
      });
    }
    next();
  };
}

router.put('/documents/:id', requiresPermission(canEdit), handleUpdate);
```

**Form validation:**

```typescript
function validate(data: FormData): ValidationResult {
  const result = formPolicy.evaluate(data);
  return {
    valid: result.satisfied,
    errors: validationErrors(result),
  };
}
```

**React rendering (example pattern):**

```typescript
function DocumentActions({ user, document }: Props) {
  const ctx = { user, document };
  return (
    <div>
      {canEdit.isSatisfiedBy(ctx)    && <EditButton />}
      {canDelete.isSatisfiedBy(ctx)  && <DeleteButton />}
      {canPublish.isSatisfiedBy(ctx) && <PublishButton />}
    </div>
  );
}
```

---

**Previous:** [The evaluation model](08-evaluation-model.md) | **Next:** [Testing your rules](10-testing.md)
