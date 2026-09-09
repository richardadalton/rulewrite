# 10. Testing your rules

**Previous:** [Building production rule sets](09-building-production-rule-sets.md)

---

Rules are pure functions of their inputs. This makes them straightforward to test: no mocking, no setup beyond constructing a value.

## Test atomic rules in isolation

The most important tests are the simplest ones. Each atomic rule should have at least a positive and a negative test:

```typescript
describe('IsAdult', () => {
  it('is satisfied at exactly age 18', () => expect(isAdult.isSatisfiedBy({ age: 18 })).toBe(true));

  it('is not satisfied at age 17', () => expect(isAdult.isSatisfiedBy({ age: 17 })).toBe(false));
});
```

Test the boundary values — the exact threshold where the rule changes from false to true. For `age >= 18`, that means testing 17, 18, and optionally 19. Most bugs live at boundaries.

## Test composed policies with representative inputs

For composed policies, pick inputs that represent real business scenarios. Do not try to test every combination of sub-rules — the operators themselves are tested (they are covered by the library's own test suite and the property tests you write). What you are testing is that you assembled the policy correctly.

```typescript
describe('canEdit', () => {
  it('is satisfied for an active owner editing a live document', () =>
    expect(canEdit.isSatisfiedBy({ user: activeOwner, document: liveDraft })).toBe(true));

  it('is not satisfied for a suspended user', () =>
    expect(canEdit.isSatisfiedBy({ user: suspendedOwner, document: liveDraft })).toBe(false));

  it('is not satisfied for an archived document', () =>
    expect(canEdit.isSatisfiedBy({ user: activeOwner, document: archivedDoc })).toBe(false));

  it("is satisfied for an admin editing another user's document", () =>
    expect(canEdit.isSatisfiedBy({ user: adminUser, document: liveDraft })).toBe(true));
});
```

Each test scenario represents a path through the policy. Together they establish that the composition reflects the intent.

## Test edge cases where semantics are non-obvious

IMPLIES deserves special attention because the FF case — antecedent false, consequent false — returns true. Write an explicit test for it to document the expected behaviour and prevent future regressions:

```typescript
describe('purchasePolicy (age-restricted products)', () => {
  it('is satisfied for a verified adult buying a restricted product', () =>
    expect(purchasePolicy.isSatisfiedBy(restrictedCtx(adult, verified))).toBe(true));

  it('is not satisfied for an unverified adult buying a restricted product', () =>
    expect(purchasePolicy.isSatisfiedBy(restrictedCtx(adult, unverified))).toBe(false));

  it('is satisfied for an unverified user buying a non-restricted product (FF case)', () =>
    expect(purchasePolicy.isSatisfiedBy(nonRestrictedCtx(adult, unverified))).toBe(true));
});
```

## Test the evaluation tree where it matters

Test `evaluate()` output when your application uses evaluation trees to produce user-facing messages, audit records, or diagnostic output. Focus on the label of the failing node — that is what your message catalogue or audit system will use:

```typescript
it('evaluation tree identifies the cause when a minor tries to check out', () => {
  const result = canCheckout.evaluate(minorCustomerCtx);
  expect(result.satisfied).toBe(false);
  expect(unmet(result)).toContainEqual({ label: 'IsAdult', expected: true, actual: false });
});
```

## Property-based tests for logical invariants

The key invariant — `evaluate(value).satisfied === isSatisfiedBy(value)` — must hold for all inputs. The library guarantees this internally, but if you write custom rule compositions that include complex projection chains or nested collections, a property test verifies the guarantee end-to-end:

```typescript
import fc from 'fast-check';

it('evaluate().satisfied matches isSatisfiedBy() for all users', () => {
  fc.assert(
    fc.property(
      fc.record({
        age: fc.nat({ max: 100 }),
        emailVerified: fc.boolean(),
        status: fc.constantFrom('active', 'suspended'),
        roles: fc.array(fc.constantFrom('admin', 'moderator', 'user')),
      }),
      user => {
        return canRegister.evaluate(user).satisfied === canRegister.isSatisfiedBy(user);
      },
    ),
  );
});
```

Property tests are also well-suited to verifying logical laws for custom operators. The tests in `tests/properties.test.ts` show the pattern for the built-in operators.

## What not to test

Do not write tests that verify the internal behaviour of the operators themselves — that AND is symmetric, that OR short-circuits, that IMPLIES satisfies the contrapositive. That is what the library's own tests cover. Your tests should verify that your rules and policies behave correctly for your domain.

Do not write exhaustive combinatorial tests for complex policies. A policy with five boolean sub-rules has 32 possible input combinations. Testing all 32 adds noise without adding confidence. Focus on the scenarios that represent real business cases and the edge cases where the semantics are non-obvious.

---

**Previous:** [Building production rule sets](09-building-production-rule-sets.md)
