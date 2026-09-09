# rulewrite

A composable business rules library for TypeScript, inspired by the [Specification Pattern](https://en.wikipedia.org/wiki/Specification_pattern).

Define rules once. Compose them freely. Evaluate and explain them anywhere.

Complex conditional logic is hard to read, hard to test, and hard to change. `rulewrite` lets you capture each business rule as a named, typed predicate and combine them using logical operators — producing rules that are self-describing, auditable, and reusable across your codebase.

---

## Getting started

### Install as a dependency

```bash
npm install @daltonr/rulewrite
```

### Clone and run locally

```bash
git clone https://github.com/richardadalton/rulewrite.git
cd rulewrite
npm install
```

**Run the examples:**

```bash
npm run example:checkout
npm run example:authorization
npm run example:attendance
```

**Run the tests:**

```bash
npm test
```

**Run tests in watch mode:**

```bash
npm run test:watch
```

**Type-check without building:**

```bash
npm run typecheck
```

**Build the package:**

```bash
npm run build
```

---

## Quick start

```typescript
import { rule } from '@daltonr/rulewrite';

const isAdult = rule<User>(u => u.age >= 18, 'IsAdult');
const isVerified = rule<User>(u => u.emailVerified, 'IsVerified');

const canRegister = isAdult.and(isVerified);

canRegister.isSatisfiedBy(user); // boolean
canRegister.evaluate(user); // full evaluation tree
```

---

## Core concepts

### Defining a rule

```typescript
const isActive = rule<Account>(a => a.status === 'active', 'IsActive');
```

A rule is a named predicate over a single type. The label is used in evaluation output.

### Composing rules

All operators return a new rule of the same type, so they chain freely.

```typescript
const eligible = isAdult.and(isVerified).and(isActive);
const allowed = isOwner.or(isAdmin);
const flagged = hasPendingPayment.prevents(canWithdraw);
const policy = containsAlcohol.implies(isAgeVerified);
```

| Method         | Meaning                                     |
| -------------- | ------------------------------------------- |
| `.and(B)`      | A and B must both be satisfied              |
| `.or(B)`       | A or B must be satisfied                    |
| `.not()`       | A must not be satisfied                     |
| `.implies(B)`  | If A is satisfied, B must also be satisfied |
| `.prevents(B)` | A and B cannot both be satisfied (NAND)     |

### Projecting into a context

Rules are defined over a single type. Use `.on()` to project them into a wider context when composing across types.

```typescript
type OrderContext = { customer: User; product: Product };

const customerIsAdult = isAdult.on((ctx: OrderContext) => ctx.customer);
const customerIsVerified = isVerified.on((ctx: OrderContext) => ctx.customer);

const canPurchase = customerIsAdult.and(customerIsVerified);
canPurchase.isSatisfiedBy({ customer, product });
```

Rules that span both types are written directly against the context:

```typescript
const withinBudget = rule<OrderContext>(ctx => ctx.product.price <= ctx.customer.creditLimit, 'WithinBudget');
```

### Collection combinators

Apply a rule across a collection using `.someOf()`, `.allOf()`, or `.noneOf()`.

```typescript
type Team = { members: User[] };

const anyAdult = isAdult.someOf<Team>(t => t.members);
const allAdults = isAdult.allOf<Team>(t => t.members);
const noAdults = isAdult.noneOf<Team>(t => t.members);
```

| Method         | Meaning                              | Empty collection       |
| -------------- | ------------------------------------ | ---------------------- |
| `.someOf(sel)` | At least one item satisfies the rule | `false`                |
| `.allOf(sel)`  | All items satisfy the rule           | `true` (vacuous truth) |
| `.noneOf(sel)` | No items satisfy the rule            | `true`                 |

### Evaluating rules

`.isSatisfiedBy()` returns a boolean. `.evaluate()` returns a structured tree showing how every sub-rule was resolved — useful for diagnostics, audit logs, and UI feedback.

```typescript
const result = canPurchase.evaluate({ customer, product });

result.satisfied; // boolean
result.label; // 'AND'
result.children; // per-operand results, recursively
```

---

## Documentation

| Document                                          | Description                                            |
| ------------------------------------------------- | ------------------------------------------------------ |
| [Quickstart](docs/quickstart.md)                  | Get up and running in five minutes                     |
| [Developer Guide](docs/developer-guide/README.md) | Comprehensive walkthrough of every concept             |
| [API Reference](docs/api-reference.md)            | Complete method signatures and interface documentation |
| [Contributing](CONTRIBUTING.md)                   | Architecture, and how to add an operator or combinator |

---

## Examples

### E-commerce checkout

See [`examples/checkout.ts`](examples/checkout.ts)

### Access control policy

See [`examples/authorization.ts`](examples/authorization.ts)

### Venue attendance rules

See [`examples/attendance.ts`](examples/attendance.ts)

---

## API reference

The complete reference — every method signature, the shape of the evaluation
tree, and the label each operator produces — is in
[docs/api-reference.md](docs/api-reference.md).

The surface is small:

|              |                                                                                              |
| ------------ | -------------------------------------------------------------------------------------------- |
| **Create**   | `rule(predicate, label)`                                                                     |
| **Combine**  | `.and()` `.or()` `.not()` `.implies()` `.prevents()`, and the variadic `all(...)` `any(...)` |
| **Project**  | `.on(selector, label?)` — lift a rule into a wider context                                   |
| **Quantify** | `.someOf()` `.allOf()` `.noneOf()` — apply a rule across a collection                        |
| **Ask**      | `.isSatisfiedBy(value)` for a boolean, `.evaluate(value)` for an explanation                 |
| **Explain**  | `unmet(result)` — the leaf conditions behind a verdict                                       |

---

## Design notes

**Why not just use functions?**
Plain predicate functions compose with `&&` and `||`, but you lose structure. `rulewrite` rules carry their composition tree, so you can evaluate and explain them — not just run them.

**Why `.implies()`?**
`A.implies(B)` is false only when A is satisfied and B is not. It captures conditional requirements naturally: _if the order contains alcohol, the customer must be age-verified._ An AND would require age verification on every order.

**Why `.on()` instead of a context object?**
Defining rules against a shared context type couples unrelated rules together. `.on()` lets rules stay focused on one type and be projected into a wider context only at the composition site. The same `isAdult` rule works on a `User`, a `Department.leader`, or any field of any context.
