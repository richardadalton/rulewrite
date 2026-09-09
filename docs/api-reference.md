# API Reference

Complete reference for the `@daltonr/rulewrite` public API.

---

## Factory functions

### rule()

Creates an atomic rule.

```typescript
function rule<T>(predicate: (value: T) => boolean, label: string): Rule<T>
```

**Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `predicate` | `(value: T) => boolean` | The condition to evaluate |
| `label` | `string` | The name used in evaluation output |

**Returns:** `Rule<T>`

**Example:**

```typescript
const isAdult = rule<User>(u => u.age >= 18, 'IsAdult');
```

---

### all()

Creates a rule that is satisfied when all of the provided rules are satisfied. Equivalent to chaining `.and()`, but produces a flat `ALL` node in the evaluation tree.

```typescript
function all<T>(...rules: Rule<T>[]): Rule<T>
```

**Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `...rules` | `Rule<T>[]` | The rules to combine |

**Returns:** `Rule<T>`

**Notes:**
- Called with no arguments, returns a rule that is always satisfied (vacuous truth).
- `isSatisfiedBy()` short-circuits on the first unsatisfied rule.
- `evaluate()` always evaluates all rules.

**Example:**

```typescript
const canCheckout = all(
  customerIsAdult,
  customerIsVerified,
  productIsInStock,
);
```

---

### any()

Creates a rule that is satisfied when at least one of the provided rules is satisfied. Equivalent to chaining `.or()`, but produces a flat `ANY` node in the evaluation tree.

```typescript
function any<T>(...rules: Rule<T>[]): Rule<T>
```

**Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `...rules` | `Rule<T>[]` | The rules to combine |

**Returns:** `Rule<T>`

**Notes:**
- Called with no arguments, returns a rule that is never satisfied.
- `isSatisfiedBy()` short-circuits on the first satisfied rule.
- `evaluate()` always evaluates all rules.

**Example:**

```typescript
const canAccess = any(isOwner, isAdmin, isModerator);
```

---

## Rule\<T\>

The `Rule<T>` interface is the type of every rule object returned by `rule()`, `all()`, `any()`, and all composition methods. You do not implement this interface directly.

```typescript
interface Rule<T> {
  isSatisfiedBy(value: T): boolean;
  evaluate(value: T): EvaluationResult;

  and(other: Rule<T>): Rule<T>;
  or(other: Rule<T>): Rule<T>;
  not(): Rule<T>;
  implies(other: Rule<T>): Rule<T>;
  prevents(other: Rule<T>): Rule<T>;

  on<C>(selector: (ctx: C) => T): Rule<C>;
  someOf<C>(selector: (ctx: C) => T[]): Rule<C>;
  allOf<C>(selector: (ctx: C) => T[]): Rule<C>;
  noneOf<C>(selector: (ctx: C) => T[]): Rule<C>;
}
```

---

### isSatisfiedBy()

Evaluates the rule and returns a boolean. Uses short-circuit evaluation.

```typescript
isSatisfiedBy(value: T): boolean
```

**Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `value` | `T` | The value to evaluate the rule against |

**Returns:** `boolean`

---

### evaluate()

Evaluates the rule and returns a full diagnostic tree. Does not short-circuit — every sub-rule is always evaluated.

```typescript
evaluate(value: T): EvaluationResult
```

**Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `value` | `T` | The value to evaluate the rule against |

**Returns:** `EvaluationResult`

The `satisfied` field of the returned result is always equal to what `isSatisfiedBy()` would return for the same value.

---

### and()

Returns a rule that is satisfied when both this rule and `other` are satisfied.

```typescript
and(other: Rule<T>): Rule<T>
```

**Truth table:** TT→T, TF→F, FT→F, FF→F

**Short-circuits:** Yes — if this rule is not satisfied, `other` is not evaluated in `isSatisfiedBy()`.

**Evaluation tree:** Returns an `AND` node with two children (both sides always evaluated).

---

### or()

Returns a rule that is satisfied when this rule or `other` (or both) is satisfied.

```typescript
or(other: Rule<T>): Rule<T>
```

**Truth table:** TT→T, TF→T, FT→T, FF→F

**Short-circuits:** Yes — if this rule is satisfied, `other` is not evaluated in `isSatisfiedBy()`.

**Evaluation tree:** Returns an `OR` node with two children (both sides always evaluated).

---

### not()

Returns a rule that is satisfied when this rule is not satisfied.

```typescript
not(): Rule<T>
```

**Truth table:** T→F, F→T

**Evaluation tree:** Returns a `NOT` node with one child.

---

### implies()

Returns a rule that is satisfied unless this rule is satisfied and `other` is not. Equivalent to `NOT(this) OR other`.

```typescript
implies(other: Rule<T>): Rule<T>
```

**Truth table:** TT→T, TF→F, FT→T, FF→T

**Short-circuits:** Yes — if this rule is not satisfied (antecedent is false), `other` is not evaluated in `isSatisfiedBy()`.

**Evaluation tree:** Returns an `IMPLIES` node with two children (both sides always evaluated).

**Use case:** Conditional requirements. `hasAlcohol.implies(isAgeVerified)` requires age verification only when the order contains alcohol — the implication is satisfied vacuously when the order has no alcohol.

---

### prevents()

Returns a rule that is satisfied unless both this rule and `other` are satisfied. Equivalent to `NOT(this AND other)` — the NAND operator.

```typescript
prevents(other: Rule<T>): Rule<T>
```

**Truth table:** TT→F, TF→T, FT→T, FF→T

**Short-circuits:** Yes — if this rule is not satisfied, `other` is not evaluated in `isSatisfiedBy()`.

**Evaluation tree:** Returns a `PREVENTS` node with two children (both sides always evaluated).

**Note:** `prevents` is symmetric — `A.prevents(B)` and `B.prevents(A)` produce identical results for all inputs.

**Use case:** Mutual exclusion. `hasPendingPayment.prevents(canWithdraw)` ensures a withdrawal cannot happen while a payment is pending.

---

### on()

Projects this rule into a wider context `C` using a selector function.

```typescript
on<C>(selector: (ctx: C) => T): Rule<C>
```

**Type parameters:**

| Parameter | Description |
|---|---|
| `C` | The wider context type |

**Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `selector` | `(ctx: C) => T` | Extracts `T` from `C` |

**Returns:** `Rule<C>`

**Transparency:** The projected rule does not wrap the evaluation result. `evaluate()` returns the inner rule's result directly, preserving its label. Projection is invisible in the evaluation tree.

**Example:**

```typescript
type OrderContext = { customer: User; product: Product };

const customerIsAdult = isAdult.on((ctx: OrderContext) => ctx.customer);
// customerIsAdult is Rule<OrderContext>
```

---

### someOf()

Returns a rule over `C` that is satisfied when at least one item in the selected collection satisfies this rule.

```typescript
someOf<C>(selector: (ctx: C) => T[]): Rule<C>
```

**Type parameters:**

| Parameter | Description |
|---|---|
| `C` | The context type containing the collection |

**Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `selector` | `(ctx: C) => T[]` | Extracts the collection from `C` |

**Returns:** `Rule<C>`

**Empty collection:** Returns `false`.

**Evaluation tree:** Label is `some(<innerLabel>)`. One child per item in the collection.

---

### allOf()

Returns a rule over `C` that is satisfied when every item in the selected collection satisfies this rule.

```typescript
allOf<C>(selector: (ctx: C) => T[]): Rule<C>
```

**Type parameters:**

| Parameter | Description |
|---|---|
| `C` | The context type containing the collection |

**Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `selector` | `(ctx: C) => T[]` | Extracts the collection from `C` |

**Returns:** `Rule<C>`

**Empty collection:** Returns `true` (vacuous truth).

**Evaluation tree:** Label is `all(<innerLabel>)`. One child per item in the collection.

---

### noneOf()

Returns a rule over `C` that is satisfied when no item in the selected collection satisfies this rule.

```typescript
noneOf<C>(selector: (ctx: C) => T[]): Rule<C>
```

**Type parameters:**

| Parameter | Description |
|---|---|
| `C` | The context type containing the collection |

**Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `selector` | `(ctx: C) => T[]` | Extracts the collection from `C` |

**Returns:** `Rule<C>`

**Empty collection:** Returns `true`.

**Evaluation tree:** Label is `none(<innerLabel>)`. One child per item in the collection.

---

## EvaluationResult

The return type of `Rule<T>.evaluate()`. A recursive tree reflecting the structure of the rule composition.

```typescript
interface EvaluationResult {
  satisfied: boolean;
  label: string;
  children?: EvaluationResult[];
}
```

**Properties:**

| Property | Type | Description |
|---|---|---|
| `satisfied` | `boolean` | Whether this node's rule was satisfied |
| `label` | `string` | The name of this rule node |
| `children` | `EvaluationResult[] \| undefined` | Sub-results for composite rules |

**Node shapes by rule type:**

| Rule type | `label` | `children` |
|---|---|---|
| Atomic (`rule()`) | The label passed to `rule()` | `undefined` |
| `not()` | `'NOT'` | One child |
| `and()` | `'AND'` | Two children |
| `or()` | `'OR'` | Two children |
| `implies()` | `'IMPLIES'` | Two children |
| `prevents()` | `'PREVENTS'` | Two children |
| `all()` | `'ALL'` | One child per rule |
| `any()` | `'ANY'` | One child per rule |
| `someOf()` | `'some(<innerLabel>)'` | One child per item |
| `allOf()` | `'all(<innerLabel>)'` | One child per item |
| `noneOf()` | `'none(<innerLabel>)'` | One child per item |
| `on()` | Inner rule's label | Inner rule's children |

The `satisfied` value at every node always equals what `isSatisfiedBy()` would return if called with the same value on the same rule.

---

## AtomicRule\<T\>

The concrete class produced by `rule()`. You can import and use it directly if you prefer the constructor syntax, but the `rule()` factory is preferred.

```typescript
class AtomicRule<T> {
  constructor(predicate: (value: T) => boolean, label: string);
}
```

`AtomicRule<T>` implements `Rule<T>` and extends `BaseRule<T>`, so it has all composition methods available.

**Example:**

```typescript
import { AtomicRule } from '@daltonr/rulewrite';

const isAdult = new AtomicRule<User>(u => u.age >= 18, 'IsAdult');
```
