# 3. Defining rules

**Previous:** [Core concepts](02-core-concepts.md) | **Next:** [Binary operators](04-binary-operators.md)

---

## The rule() factory

Atomic rules are created with the `rule()` factory:

```typescript
import { rule } from '@daltonr/rulewrite';

const isAdult = rule<User>(u => u.age >= 18, 'IsAdult');
```

The first argument is a predicate — a function from `T` to `boolean`. The second is a label. The factory returns a `Rule<T>` that can be evaluated and composed.

## Labels

The label is not cosmetic. It is the identity of the rule in evaluation output — the only way an observer of an `EvaluationResult` tree knows what it is looking at. Labels appear verbatim in diagnostic output, audit logs, and anywhere you surface evaluation results to users or systems.

Choose labels that are meaningful outside the codebase. A label like `IsAdult` is unambiguous to any reader. `check1` or `ageRule` is not. When an audit log entry says a transaction was blocked because `IsAdult` was not satisfied, that is self-explanatory. When it says `rule_47` failed, it is not.

**Convention:** PascalCase works well because it signals that the label is a named concept — a type-level thing — rather than a variable or a sentence. `IsEmailVerified`, `HasActiveLicence`, `IsWithinCreditLimit` all read clearly in a tree.

Labels do not need to be unique across the codebase, but should be unique within a given composition. If two children of the same `AND` node both have the label `IsActive`, an evaluation tree becomes ambiguous.

## Granularity: one condition per rule

The most common mistake when adopting rulewrite is combining multiple conditions into a single atomic rule:

```typescript
// Avoid: this packs three conditions into one predicate
const canRegister = rule<User>(
  u => u.age >= 18 && u.emailVerified && u.status === 'active',
  'CanRegister'
);
```

This loses all the benefits of the library. You can no longer reuse `isAdult` for other purposes. When `canRegister` fails, the evaluation tree only tells you `CanRegister` was not satisfied — it cannot tell you which of the three conditions was the cause.

Each distinct business condition should be its own rule:

```typescript
const isAdult    = rule<User>(u => u.age >= 18, 'IsAdult');
const isVerified = rule<User>(u => u.emailVerified, 'IsEmailVerified');
const isActive   = rule<User>(u => u.status === 'active', 'IsActive');

const canRegister = isAdult.and(isVerified).and(isActive);
```

Now each condition can be tested independently. `isAdult` can be reused in other policies. When `canRegister` fails, the evaluation tree pinpoints exactly which condition was not met.

## What belongs in a predicate

A predicate should express a single, clearly named business condition. It reads data; it does not modify it. It returns a boolean; it does not throw.

```typescript
// Good: reads a field, returns a boolean
const isInStock = rule<Product>(p => p.stockLevel > 0, 'IsInStock');

// Good: accesses a nested field
const isVerified = rule<User>(u => u.emailVerified, 'IsEmailVerified');

// Good: checks membership
const isAdmin = rule<User>(u => u.roles.includes('admin'), 'IsAdmin');

// Avoid: logic that belongs in two separate rules
const isEligible = rule<User>(u => u.age >= 18 && u.country !== 'XX', 'IsEligible');

// Avoid: side effects
const isActive = rule<Account>(a => {
  logCheck(a.id); // side effect — don't do this
  return a.status === 'active';
}, 'IsActive');
```

---

**Previous:** [Core concepts](02-core-concepts.md) | **Next:** [Binary operators](04-binary-operators.md)
