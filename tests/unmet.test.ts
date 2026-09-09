import { describe, it, expect } from 'vitest';
import { rule, all, unmet } from '../src/index.js';

interface Doc {
  archived: boolean;
  published: boolean;
  owner: string;
}

const isArchived = rule<Doc>(d => d.archived, 'IsArchived');
const isPublished = rule<Doc>(d => d.published, 'IsPublished');
const isOwner = rule<Doc>(d => d.owner === 'me', 'IsOwner');

const doc = (over: Partial<Doc> = {}): Doc => ({
  archived: false,
  published: false,
  owner: 'me',
  ...over,
});

describe('unmet() on satisfied rules', () => {
  it('reports nothing when the rule passed', () => {
    expect(unmet(isOwner.evaluate(doc()))).toEqual([]);
    expect(unmet(isOwner.and(isArchived.not()).evaluate(doc()))).toEqual([]);
  });
});

describe('unmet() under negation', () => {
  // Each of these returned [] under the naive "collect unsatisfied leaves"
  // helper, because the leaf that caused the denial is itself satisfied.

  it('blames the satisfied leaf beneath a failing NOT', () => {
    const result = isArchived.not().evaluate(doc({ archived: true }));
    expect(result.satisfied).toBe(false);
    expect(unmet(result)).toEqual([{ label: 'IsArchived', expected: false, actual: true }]);
  });

  it('blames both operands of a failing PREVENTS', () => {
    const result = isArchived.prevents(isPublished).evaluate(doc({ archived: true, published: true }));
    expect(result.satisfied).toBe(false);
    expect(unmet(result)).toEqual([
      { label: 'IsArchived', expected: false, actual: true },
      { label: 'IsPublished', expected: false, actual: true },
    ]);
  });

  it('blames the matching item beneath a failing noneOf', () => {
    const noneArchived = isArchived.noneOf<{ docs: Doc[] }>(c => c.docs);
    const result = noneArchived.evaluate({ docs: [doc({ archived: true })] });
    expect(result.satisfied).toBe(false);
    expect(unmet(result)).toEqual([{ label: 'IsArchived', expected: false, actual: true }]);
  });

  it('handles negation nested inside a conjunction', () => {
    const canEdit = isOwner.and(isArchived.not());
    const result = canEdit.evaluate(doc({ archived: true, owner: 'you' }));
    expect(unmet(result)).toEqual([
      { label: 'IsOwner', expected: true, actual: false },
      { label: 'IsArchived', expected: false, actual: true },
    ]);
  });
});

describe('unmet() on the remaining operators', () => {
  it('collects every failing branch of AND and ALL', () => {
    const result = all(isOwner, isPublished).evaluate(doc({ owner: 'you' }));
    expect(unmet(result)).toEqual([
      { label: 'IsOwner', expected: true, actual: false },
      { label: 'IsPublished', expected: true, actual: false },
    ]);
  });

  it('collects every branch of a failing OR', () => {
    const result = isOwner.or(isPublished).evaluate(doc({ owner: 'you' }));
    expect(unmet(result)).toEqual([
      { label: 'IsOwner', expected: true, actual: false },
      { label: 'IsPublished', expected: true, actual: false },
    ]);
  });

  it('blames the consequent of a failing IMPLIES', () => {
    const result = isPublished.implies(isOwner).evaluate(doc({ published: true, owner: 'you' }));
    expect(unmet(result)).toEqual([{ label: 'IsOwner', expected: true, actual: false }]);
  });

  it('descends through a labelled projection', () => {
    const ownerOfDoc = isOwner.on<{ doc: Doc }>(c => c.doc, 'doc');
    const result = ownerOfDoc.evaluate({ doc: doc({ owner: 'you' }) });
    expect(unmet(result)).toEqual([{ label: 'IsOwner', expected: true, actual: false }]);
  });
});
