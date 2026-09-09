# Quickstart

This guide gets you from zero to a working business rule in under five minutes.

## Install

```bash
npm install @daltonr/rulewrite
```

## Define a rule

A rule is a named predicate over a single type.

```typescript
import { rule } from '@daltonr/rulewrite';

interface User {
  age: number;
  emailVerified: boolean;
}

const isAdult = rule<User>(u => u.age >= 18, 'IsAdult');
const isVerified = rule<User>(u => u.emailVerified, 'IsEmailVerified');
```

The second argument is a label. It appears in evaluation output and is the only way a rule identifies itself — choose names that read well in an audit log.

## Compose rules

All composition methods return a new `Rule<T>`, so they chain freely.

```typescript
const canRegister = isAdult.and(isVerified);
```

The full set of operators:

| Method         | Meaning                                     |
| -------------- | ------------------------------------------- |
| `.and(B)`      | Both A and B must be satisfied              |
| `.or(B)`       | A or B must be satisfied                    |
| `.not()`       | A must not be satisfied                     |
| `.implies(B)`  | If A is satisfied, B must also be satisfied |
| `.prevents(B)` | A and B cannot both be satisfied            |

## Check a rule

```typescript
const user = { age: 25, emailVerified: true };

canRegister.isSatisfiedBy(user); // true
```

## Evaluate a rule

`evaluate()` returns a structured tree showing exactly how the rule was resolved — useful for diagnostics, audit logs, and user-facing error messages.

```typescript
const result = canRegister.evaluate(user);

// {
//   satisfied: true,
//   label: 'AND',
//   children: [
//     { satisfied: true,  label: 'IsAdult' },
//     { satisfied: true,  label: 'IsEmailVerified' }
//   ]
// }
```

If one condition fails, the tree tells you which one:

```typescript
const minorUser = { age: 16, emailVerified: true };
const result = canRegister.evaluate(minorUser);

// {
//   satisfied: false,
//   label: 'AND',
//   children: [
//     { satisfied: false, label: 'IsAdult' },
//     { satisfied: true,  label: 'IsEmailVerified' }
//   ]
// }
```

## Project rules across types

Rules are typed. Use `.on()` to project a `Rule<User>` into a wider context when you need to compose rules over different types.

```typescript
interface OrderContext {
  customer: User;
  product: Product;
}

const customerIsAdult = isAdult.on((ctx: OrderContext) => ctx.customer);
const customerIsVerified = isVerified.on((ctx: OrderContext) => ctx.customer);

const canOrder = customerIsAdult.and(customerIsVerified);
canOrder.isSatisfiedBy({ customer: user, product });
```

## Apply rules to collections

Use `.someOf()`, `.allOf()`, or `.noneOf()` to apply a rule across a collection inside a context.

```typescript
interface Team {
  members: User[];
}

const allMembersVerified = isVerified.allOf<Team>(t => t.members);
allMembersVerified.isSatisfiedBy({ members: [user1, user2] });
```

## What's next

- [Developer Guide](developer-guide/README.md) — a comprehensive walkthrough of every concept in rulewrite, with real-world patterns
- [API Reference](api-reference.md) — complete method signatures and interface documentation
- [`examples/`](../examples/) — runnable examples covering e-commerce checkout, access control, and venue attendance rules
