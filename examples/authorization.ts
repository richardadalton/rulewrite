import { rule } from '../src/index.js';

// ─── Types ────────────────────────────────────────────────────────────────────

interface User {
  id: string;
  roles: string[];
  teamId: string;
  status: 'active' | 'suspended';
}

interface Document {
  ownerId: string;
  teamId: string;
  visibility: 'public' | 'private';
  status: 'draft' | 'published' | 'archived';
}

type AuthContext = { user: User; document: Document };

// ─── Atomic rules — User ─────────────────────────────────────────────────────

const isActive     = rule<User>(u => u.status === 'active',              'IsActive');
const isAdmin      = rule<User>(u => u.roles.includes('admin'),          'IsAdmin');
const isModerator  = rule<User>(u => u.roles.includes('moderator'),      'IsModerator');

// ─── Atomic rules — Document ──────────────────────────────────────────────────

const isPublic     = rule<Document>(d => d.visibility === 'public',      'IsPublic');
const isDraft      = rule<Document>(d => d.status === 'draft',          'IsDraft');
const isArchived   = rule<Document>(d => d.status === 'archived',        'IsArchived');

// ─── Cross-type rules ─────────────────────────────────────────────────────────

const isOwner = rule<AuthContext>(
  ctx => ctx.document.ownerId === ctx.user.id,
  'IsOwner'
);

const isTeamMember = rule<AuthContext>(
  ctx => ctx.document.teamId === ctx.user.teamId,
  'IsTeamMember'
);

// ─── Project user rules into auth context ─────────────────────────────────────

const userIsActive    = isActive.on((ctx: AuthContext) => ctx.user, 'user');
const userIsAdmin     = isAdmin.on((ctx: AuthContext) => ctx.user, 'user');
const userIsModerator = isModerator.on((ctx: AuthContext) => ctx.user, 'user');
const docIsPublic     = isPublic.on((ctx: AuthContext) => ctx.document, 'document');
const docIsDraft      = isDraft.on((ctx: AuthContext) => ctx.document, 'document');
const docIsArchived   = isArchived.on((ctx: AuthContext) => ctx.document, 'document');

// ─── Access policy ────────────────────────────────────────────────────────────

// Read: public docs, or owner, team member, admin
const canRead = userIsActive.and(
  docIsPublic.or(isOwner).or(isTeamMember).or(userIsAdmin)
);

// Edit: owner or admin, document must not be archived
const canEdit = userIsActive
  .and(isOwner.or(userIsAdmin))
  .and(docIsArchived.not());

// Delete: owner or admin only
const canDelete = userIsActive.and(
  isOwner.or(userIsAdmin)
);

// Publish: owner, moderator, or admin — document must be in draft.
// Requiring IsDraft rather than NOT(IsPublished) matters because status has a
// third value: NOT(IsPublished) would also admit archived documents.
const canPublish = userIsActive
  .and(isOwner.or(userIsModerator).or(userIsAdmin))
  .and(docIsDraft);

// ─── Run ──────────────────────────────────────────────────────────────────────

const user: User = {
  id: 'user-1',
  roles: ['moderator'],
  teamId: 'team-a',
  status: 'active',
};

const ownedDraft: Document = {
  ownerId: 'user-1',
  teamId: 'team-a',
  visibility: 'private',
  status: 'draft',
};

const otherPublished: Document = {
  ownerId: 'user-2',
  teamId: 'team-b',
  visibility: 'public',
  status: 'published',
};

console.log('=== Own draft document ===');
console.log('canRead:   ', canRead.isSatisfiedBy({ user, document: ownedDraft }));
console.log('canEdit:   ', canEdit.isSatisfiedBy({ user, document: ownedDraft }));
console.log('canDelete: ', canDelete.isSatisfiedBy({ user, document: ownedDraft }));
console.log('canPublish:', canPublish.isSatisfiedBy({ user, document: ownedDraft }));

console.log('\n=== Other team\'s published document ===');
console.log('canRead:   ', canRead.isSatisfiedBy({ user, document: otherPublished }));
console.log('canEdit:   ', canEdit.isSatisfiedBy({ user, document: otherPublished }));
console.log('canDelete: ', canDelete.isSatisfiedBy({ user, document: otherPublished }));
console.log('canPublish:', canPublish.isSatisfiedBy({ user, document: otherPublished }));

console.log('\n=== Evaluation tree: canPublish on own draft ===');
console.dir(canPublish.evaluate({ user, document: ownedDraft }), { depth: null });
