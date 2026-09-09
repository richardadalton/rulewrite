# 7. Collection combinators

**Previous:** [Context and projection](06-context-and-projection.md) | **Next:** [The evaluation model](08-evaluation-model.md)

---

Collection combinators lift a `Rule<T>` into a `Rule<C>`, where `C` contains a collection of `T`. They let you express conditions about groups of items rather than individual values.

## someOf

```typescript
const anyMemberIsMinor = isMinor.someOf<Booking>(b => b.attendees);
```

Satisfied when at least one item in the collection satisfies the rule. This is the "exists" quantifier — _there exists an item that satisfies this condition_.

Returns `false` for an empty collection (no item satisfies the rule when there are no items).

## allOf

```typescript
const allMembersVerified = isVerified.allOf<Team>(t => t.members);
```

Satisfied when every item in the collection satisfies the rule. This is the "for all" quantifier.

Returns `true` for an empty collection. This is vacuous truth: the condition "all members are verified" is not violated by a team with no members. This matches `Array.every()` and is the mathematically correct behaviour. If this surprises you, add an explicit non-empty check:

```typescript
const teamHasMembers = rule<Team>(t => t.members.length > 0, 'HasMembers');
const allVerified = teamHasMembers.and(isVerified.allOf<Team>(t => t.members));
```

## noneOf

```typescript
const noMemberBlacklisted = isBlacklisted.noneOf<Team>(t => t.members);
```

Satisfied when no item in the collection satisfies the rule.

Returns `true` for an empty collection (no item violates the rule when there are no items).

## Empty collection summary

| Combinator | Empty result | Reasoning                                 |
| ---------- | :----------: | ----------------------------------------- |
| `someOf`   |   `false`    | No item satisfies the rule                |
| `allOf`    |    `true`    | No item violates the rule (vacuous truth) |
| `noneOf`   |    `true`    | No item violates the rule                 |

## Evaluation output

Collection combinators produce one child per item in the collection. The label is derived from the inner rule:

```typescript
const anyMinor = isMinor.someOf<Booking>(b => b.attendees);
const result = anyMinor.evaluate(booking);

// {
//   satisfied: true,
//   label: 'some(IsMinor)',
//   children: [
//     { satisfied: false, label: 'IsMinor' },  // attendee 0: age 35
//     { satisfied: true,  label: 'IsMinor' },  // attendee 1: age 9
//     { satisfied: false, label: 'IsMinor' },  // attendee 2: age 14
//   ]
// }
```

This makes it possible to report exactly which items in the collection triggered the rule.

The label comes from the inner rule's `description`, not from the items, so it is the same whatever data the rule is given — including an empty collection, which yields `some(IsMinor)` with no children rather than a bare `some()`.

## Composing collection rules

Collection rules return `Rule<C>` — they can be composed with any other rule over the same context. This enables policies that combine individual conditions and collection conditions naturally.

A common pattern is combining a collection condition with an implication — expressing a policy that only applies when the collection contains certain items:

```typescript
// If any attendee is a child, at least one adult must also be present
const attendancePolicy = anyAttendeeIsChild.implies(anyAttendeeIsAdult);
```

Where:

```typescript
const anyAttendeeIsChild = isChild.someOf<AttendanceContext>(ctx => ctx.attendees);
const anyAttendeeIsAdult = isAdult.someOf<AttendanceContext>(ctx => ctx.attendees);
```

The evaluation tree for this policy tells you whether a child is present and, if so, whether an adult is also present. A booking with two children and no adult produces a tree where `anyAttendeeIsChild` is satisfied (triggering the implication) and `anyAttendeeIsAdult` is not (causing the implication to fail).

---

**Previous:** [Context and projection](06-context-and-projection.md) | **Next:** [The evaluation model](08-evaluation-model.md)
