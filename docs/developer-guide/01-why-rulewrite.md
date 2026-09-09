# 1. Why rulewrite

**Next:** [Core concepts](02-core-concepts.md)

---

## The problem

Business logic accumulates. What starts as a simple check grows into something that is difficult to read, difficult to test, and fragile to change.

Consider access control for a document management system. It might start as:

```typescript
if (user.status === 'active' && document.ownerId === user.id) {
  allowEdit();
}
```

After a few months of feature development it looks more like this:

```typescript
if (
  user.status === 'active' &&
  !document.archived &&
  (
    document.ownerId === user.id ||
    user.roles.includes('admin') ||
    (user.roles.includes('moderator') && document.teamId === user.teamId)
  )
) {
  allowEdit();
}
```

This code has several problems that compound as the codebase grows:

**It is not testable in isolation.** To test whether an admin can edit an archived document you need to construct an entire context — user, document, and their relationship — and run the whole condition. There is no way to test the "admin check" or the "archived check" independently.

**It is not reusable.** The condition `user.roles.includes('admin')` appears in multiple places across the codebase. When the admin check changes — perhaps roles are now stored differently — you find and update each occurrence by hand. One missed location becomes a security defect.

**It does not explain itself.** When a user is denied access, all you know is that the condition returned false. You do not know which sub-condition failed. Presenting a useful error message requires duplicating the logic, or adding separate diagnostic passes that drift out of sync with the real check.

**It is opaque to non-engineers.** A stakeholder asking "who can edit a document?" cannot read this code and understand the answer. The business rule lives entirely inside an implementation detail.

## The Specification Pattern

The Specification Pattern, described by Eric Evans and Martin Fowler, addresses these problems by representing business rules as first-class objects — named, composable predicates that can be evaluated, combined, and interrogated independently of the code that uses them.

rulewrite is a TypeScript implementation of this pattern, focused on making rules as easy to define as they are to compose.

## What rulewrite gives you

**Named, testable predicates.** Each business condition becomes a named object that can be tested in complete isolation, independent of the larger policy it participates in.

**Free composition.** Rules combine using logical operators to form policies. The resulting policy is itself a rule — it can be further composed, projected, and tested.

**A complete evaluation tree.** Every rule can explain itself. Instead of a boolean, you can request a full tree of sub-results that shows exactly which conditions were met and which were not. This makes diagnostic output, audit logs, and user-facing error messages straightforward to generate.

**Type safety.** Rules carry their subject type. The TypeScript compiler prevents you from combining rules over incompatible types and catches projection errors at compile time.

## The access control example, rewritten

```typescript
import { rule } from '@daltonr/rulewrite';

const isActive    = rule<User>(u => u.status === 'active', 'IsActive');
const isAdmin     = rule<User>(u => u.roles.includes('admin'), 'IsAdmin');
const isModerator = rule<User>(u => u.roles.includes('moderator'), 'IsModerator');
const isArchived  = rule<Document>(d => d.archived, 'IsArchived');

const isOwner = rule<AuthContext>(
  ctx => ctx.document.ownerId === ctx.user.id, 'IsOwner'
);
const isTeamMember = rule<AuthContext>(
  ctx => ctx.document.teamId === ctx.user.teamId, 'IsTeamMember'
);

const userIsActive    = isActive.on((ctx: AuthContext) => ctx.user);
const userIsAdmin     = isAdmin.on((ctx: AuthContext) => ctx.user);
const userIsModerator = isModerator.on((ctx: AuthContext) => ctx.user);
const docIsArchived   = isArchived.on((ctx: AuthContext) => ctx.document);

const canEdit = userIsActive
  .and(isOwner.or(userIsAdmin).or(userIsModerator.and(isTeamMember)))
  .and(docIsArchived.not());
```

The policy now reads almost like a specification. Each condition has a name. The composition structure reflects the business intent. `isActive` can be tested independently of `canEdit`. When access is denied, `canEdit.evaluate(ctx)` tells you exactly which condition failed.

## When to reach for rulewrite

rulewrite is well-suited to:

- Access control and authorisation policies
- Eligibility checks (can this user perform this action?)
- Validation logic that needs to explain itself (form validation, API input validation)
- Business rules that appear in multiple places and must stay consistent
- Workflows with conditional requirements (if X then Y must also be true)
- Audit logging — anywhere you need a record of why a decision was made

It is less suited to:

- Simple one-off checks that will never be reused or composed
- Rules that have side effects or require async evaluation
- Cases where the evaluation overhead matters (rules evaluate synchronously and efficiently, but if you are evaluating millions of rules per second, benchmark first)

---

**Next:** [Core concepts](02-core-concepts.md)
