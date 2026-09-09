# 6. Context and projection

**Previous:** [Variadic operators](05-variadic-operators.md) | **Next:** [Collection combinators](07-collection-combinators.md)

---

Rules are typed over a single type. This is a feature — it means each rule can be defined, tested, and reasoned about independently, without coupling it to the types it might eventually be composed with. But real applications involve multiple types that need to meet in a single policy, and the type system will not let you compose `Rule<User>` with `Rule<Product>` directly. Context projection is how you bridge them.

## The type problem

Suppose you have:

```typescript
const isAdult = rule<User>(u => u.age >= 18, 'IsAdult'); // Rule<User>
const isInStock = rule<Product>(p => p.inStock, 'IsInStock'); // Rule<Product>

// This does not compile — Rule<User> and Rule<Product> are different types
const canOrder = isAdult.and(isInStock); // ✗
```

The solution is to project both rules into a common context type.

## Defining a context type

A context type is a plain object type that holds the values the policy needs to evaluate. It lives at the composition boundary — the module where different domain types first need to interact:

```typescript
type OrderContext = {
  customer: User;
  product: Product;
};
```

## Using .on()

`.on()` takes a selector function `(ctx: C) => T` and returns a `Rule<C>`. The new rule extracts `T` from the wider context using the selector, then evaluates the original rule against it:

```typescript
const customerIsAdult = isAdult.on((ctx: OrderContext) => ctx.customer);
const productIsInStock = isInStock.on((ctx: OrderContext) => ctx.product);

// Both are now Rule<OrderContext> — they can be composed
const canOrder = customerIsAdult.and(productIsInStock);
canOrder.isSatisfiedBy({ customer, product });
```

The selector is evaluated lazily — it is not called until the rule is evaluated.

## Cross-type rules

Some conditions span multiple types — they depend on the relationship between them, not the value of either type alone. These are written directly against the context:

```typescript
const isWithinCreditLimit = rule<OrderContext>(
  ctx => ctx.product.price <= ctx.customer.creditLimit,
  'WithinCreditLimit',
);

const isAvailableInCountry = rule<OrderContext>(
  ctx => ctx.product.availableCountries.includes(ctx.customer.country),
  'AvailableInCountry',
);
```

Cross-type rules and projected rules share the same type (`OrderContext`), so they can be composed freely:

```typescript
const canCheckout = all(
  customerIsAdult, // projected from Rule<User>
  productIsInStock, // projected from Rule<Product>
  isWithinCreditLimit, // cross-type: Rule<OrderContext>
  isAvailableInCountry, // cross-type: Rule<OrderContext>
);
```

## Transparency in evaluation

Projected rules are transparent: they do not add a wrapper node to the evaluation tree. `evaluate()` on a projected rule returns the inner rule's result directly, including its original label:

```typescript
const result = customerIsAdult.evaluate({ customer, product });
// { satisfied: true, label: 'IsAdult' }  — not 'ProjectedRule' or 'on(IsAdult)'
```

Projection is invisible in audit logs and diagnostic output. The evaluation tree reflects the business rules, not the mechanics of how they were composed.

### Naming a projection

Transparency has a cost: if the same rule is projected onto two different parts of a context, the two produce identical nodes, and a reader of the tree cannot tell which one failed. The selector is a function, so the library cannot name the field for you — but you can:

```typescript
const customerIsAdult = isAdult.on((ctx: OrderContext) => ctx.customer, 'customer');

customerIsAdult.evaluate({ customer, product });
// { satisfied: true, label: 'on(customer)', children: [ { satisfied: true, label: 'IsAdult' } ] }
```

The label is optional and changes nothing about the verdict. Reach for it when a context holds more than one value of the same type — a buyer and a seller, a source and a target account — and leave it off otherwise to keep trees flat.

## Projecting a rule multiple times

The same rule can be projected into as many different contexts as you need. Each projection is independent:

```typescript
const isAdult = rule<User>(u => u.age >= 18, 'IsAdult');

// Rule<OrderContext>
const customerIsAdult = isAdult.on((ctx: OrderContext) => ctx.customer);

// Rule<BookingContext>
const guestIsAdult = isAdult.on((ctx: BookingContext) => ctx.guest);

// Rule<Team>
const leaderIsAdult = isAdult.on((team: Team) => team.leader);

// Rule<Team> — applies to a collection via allOf
const allMembersAdult = isAdult.allOf<Team>(t => t.members);
```

`isAdult` is defined once. The projection and collection mechanics handle the rest.

## When you do not need projection

Not every policy requires projection. If your rules all naturally operate on the same type — or if you define your atomic rules directly against a context type from the start — you can compose them without `.on()`:

```typescript
// All rules are Rule<AuthContext> from the beginning
const isOwner = rule<AuthContext>(ctx => ctx.doc.ownerId === ctx.user.id, 'IsOwner');
const isPublicDoc = rule<AuthContext>(ctx => ctx.doc.visibility === 'public', 'IsPublic');
const userIsActive = rule<AuthContext>(ctx => ctx.user.status === 'active', 'IsActive');

const canRead = userIsActive.and(isPublicDoc.or(isOwner));
```

This approach works well for tightly coupled domains where rules rarely need to be reused outside the context. The trade-off is that each rule is only useful for `AuthContext` — it cannot be projected into a different context or applied to a `User` alone.

---

**Previous:** [Variadic operators](05-variadic-operators.md) | **Next:** [Collection combinators](07-collection-combinators.md)
