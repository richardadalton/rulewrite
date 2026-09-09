import { describe, it, expect } from 'vitest';
import { rule } from '../src/index.js';

interface Person {
  name: string;
  age: number;
}

interface Team {
  members: Person[];
}

interface Department {
  leader: Person;
  staff: Person[];
}

const isAdult = rule<Person>(p => p.age >= 18, 'IsAdult');

const alice: Person = { name: 'Alice', age: 25 };
const bob: Person = { name: 'Bob', age: 16 };
const carol: Person = { name: 'Carol', age: 30 };
const dan: Person = { name: 'Dan', age: 14 };

describe('.on() projection', () => {
  const dept: Department = { leader: alice, staff: [bob, carol] };

  it('projects rule onto a field of a context object', () => {
    const leaderIsAdult = isAdult.on<Department>(d => d.leader);
    expect(leaderIsAdult.isSatisfiedBy(dept)).toBe(true);
  });

  it('returns false when projected field does not satisfy', () => {
    const leaderIsAdult = isAdult.on<Department>(d => d.leader);
    const deptWithMinorLeader: Department = { leader: bob, staff: [alice] };
    expect(leaderIsAdult.isSatisfiedBy(deptWithMinorLeader)).toBe(false);
  });

  it('preserves the original label', () => {
    const leaderIsAdult = isAdult.on<Department>(d => d.leader);
    const result = leaderIsAdult.evaluate(dept);
    expect(result.label).toBe('IsAdult');
  });

  it('evaluate returns the inner rule result directly', () => {
    const leaderIsAdult = isAdult.on<Department>(d => d.leader);
    const result = leaderIsAdult.evaluate(dept);
    expect(result.satisfied).toBe(true);
    expect(result.label).toBe('IsAdult');
  });
});

describe('.someOf() combinator', () => {
  it('is true when at least one item satisfies', () => {
    const team: Team = { members: [bob, alice] };
    const someAdult = isAdult.someOf<Team>(t => t.members);
    expect(someAdult.isSatisfiedBy(team)).toBe(true);
  });

  it('is false when no items satisfy', () => {
    const team: Team = { members: [bob, dan] };
    const someAdult = isAdult.someOf<Team>(t => t.members);
    expect(someAdult.isSatisfiedBy(team)).toBe(false);
  });

  it('is false for empty collection', () => {
    const team: Team = { members: [] };
    const someAdult = isAdult.someOf<Team>(t => t.members);
    expect(someAdult.isSatisfiedBy(team)).toBe(false);
  });

  it('evaluate has correct label', () => {
    const team: Team = { members: [alice, bob] };
    const someAdult = isAdult.someOf<Team>(t => t.members);
    const result = someAdult.evaluate(team);
    expect(result.label).toBe('some(IsAdult)');
    expect(result.satisfied).toBe(true);
  });

  it('evaluate includes per-item children', () => {
    const team: Team = { members: [alice, bob] };
    const someAdult = isAdult.someOf<Team>(t => t.members);
    const result = someAdult.evaluate(team);
    expect(result.children).toHaveLength(2);
    expect(result.children![0].satisfied).toBe(true);
    expect(result.children![1].satisfied).toBe(false);
  });

  it('evaluate empty collection has no children and false', () => {
    const team: Team = { members: [] };
    const someAdult = isAdult.someOf<Team>(t => t.members);
    const result = someAdult.evaluate(team);
    expect(result.satisfied).toBe(false);
    expect(result.children).toHaveLength(0);
  });
});

describe('.allOf() combinator', () => {
  it('is true when all items satisfy', () => {
    const team: Team = { members: [alice, carol] };
    const allAdults = isAdult.allOf<Team>(t => t.members);
    expect(allAdults.isSatisfiedBy(team)).toBe(true);
  });

  it('is false when any item does not satisfy', () => {
    const team: Team = { members: [alice, bob] };
    const allAdults = isAdult.allOf<Team>(t => t.members);
    expect(allAdults.isSatisfiedBy(team)).toBe(false);
  });

  it('is true for empty collection (vacuous truth)', () => {
    const team: Team = { members: [] };
    const allAdults = isAdult.allOf<Team>(t => t.members);
    expect(allAdults.isSatisfiedBy(team)).toBe(true);
  });

  it('evaluate has correct label', () => {
    const team: Team = { members: [alice, carol] };
    const allAdults = isAdult.allOf<Team>(t => t.members);
    const result = allAdults.evaluate(team);
    expect(result.label).toBe('all(IsAdult)');
    expect(result.satisfied).toBe(true);
  });

  it('evaluate includes per-item children', () => {
    const team: Team = { members: [alice, bob] };
    const allAdults = isAdult.allOf<Team>(t => t.members);
    const result = allAdults.evaluate(team);
    expect(result.children).toHaveLength(2);
    expect(result.children![0].satisfied).toBe(true);
    expect(result.children![1].satisfied).toBe(false);
    expect(result.satisfied).toBe(false);
  });

  it('evaluate empty collection is satisfied with no children', () => {
    const team: Team = { members: [] };
    const allAdults = isAdult.allOf<Team>(t => t.members);
    const result = allAdults.evaluate(team);
    expect(result.satisfied).toBe(true);
    expect(result.children).toHaveLength(0);
  });
});

describe('.noneOf() combinator', () => {
  it('is true when no items satisfy', () => {
    const team: Team = { members: [bob, dan] };
    const noneAdult = isAdult.noneOf<Team>(t => t.members);
    expect(noneAdult.isSatisfiedBy(team)).toBe(true);
  });

  it('is false when any item satisfies', () => {
    const team: Team = { members: [bob, alice] };
    const noneAdult = isAdult.noneOf<Team>(t => t.members);
    expect(noneAdult.isSatisfiedBy(team)).toBe(false);
  });

  it('is true for empty collection', () => {
    const team: Team = { members: [] };
    const noneAdult = isAdult.noneOf<Team>(t => t.members);
    expect(noneAdult.isSatisfiedBy(team)).toBe(true);
  });

  it('evaluate has correct label', () => {
    const team: Team = { members: [bob, dan] };
    const noneAdult = isAdult.noneOf<Team>(t => t.members);
    const result = noneAdult.evaluate(team);
    expect(result.label).toBe('none(IsAdult)');
    expect(result.satisfied).toBe(true);
  });

  it('evaluate includes per-item children', () => {
    const team: Team = { members: [alice, bob] };
    const noneAdult = isAdult.noneOf<Team>(t => t.members);
    const result = noneAdult.evaluate(team);
    expect(result.children).toHaveLength(2);
    expect(result.children![0].satisfied).toBe(true);
    expect(result.children![1].satisfied).toBe(false);
    expect(result.satisfied).toBe(false);
  });

  it('evaluate empty collection is satisfied with no children', () => {
    const team: Team = { members: [] };
    const noneAdult = isAdult.noneOf<Team>(t => t.members);
    const result = noneAdult.evaluate(team);
    expect(result.satisfied).toBe(true);
    expect(result.children).toHaveLength(0);
  });
});

describe('collection labels do not depend on the data', () => {
  it('someOf keeps its label when the collection is empty', () => {
    const someAdult = isAdult.someOf<Team>(t => t.members);
    expect(someAdult.evaluate({ members: [] }).label).toBe('some(IsAdult)');
    expect(someAdult.evaluate({ members: [alice] }).label).toBe('some(IsAdult)');
  });

  it('allOf keeps its label when the collection is empty', () => {
    const allAdults = isAdult.allOf<Team>(t => t.members);
    expect(allAdults.evaluate({ members: [] }).label).toBe('all(IsAdult)');
    expect(allAdults.evaluate({ members: [alice] }).label).toBe('all(IsAdult)');
  });

  it('noneOf keeps its label when the collection is empty', () => {
    const noneAdult = isAdult.noneOf<Team>(t => t.members);
    expect(noneAdult.evaluate({ members: [] }).label).toBe('none(IsAdult)');
    expect(noneAdult.evaluate({ members: [alice] }).label).toBe('none(IsAdult)');
  });

  it('describes a composite inner rule rather than collapsing it to AND', () => {
    const activeAdult = isAdult.and(rule<Person>(p => p.name.length > 0, 'HasName'));
    const someActiveAdult = activeAdult.someOf<Team>(t => t.members);
    expect(someActiveAdult.evaluate({ members: [alice] }).label).toBe('some((IsAdult AND HasName))');
  });
});

describe('.on() with a label', () => {
  const dept: Department = { leader: alice, staff: [bob, carol] };

  it('is transparent in the tree by default', () => {
    const leaderIsAdult = isAdult.on<Department>(d => d.leader);
    expect(leaderIsAdult.evaluate(dept)).toEqual({ satisfied: true, label: 'IsAdult' });
  });

  it('records which part of the context was projected when labelled', () => {
    const leaderIsAdult = isAdult.on<Department>(d => d.leader, 'leader');
    const result = leaderIsAdult.evaluate(dept);
    expect(result.label).toBe('on(leader)');
    expect(result.satisfied).toBe(true);
    expect(result.children).toEqual([{ satisfied: true, label: 'IsAdult' }]);
  });

  it('distinguishes two projections of the same rule', () => {
    const deptWithMinorLeader: Department = { leader: bob, staff: [alice] };
    const leader = isAdult.on<Department>(d => d.leader, 'leader');
    const firstStaff = isAdult.on<Department>(d => d.staff[0], 'staff[0]');
    expect(leader.evaluate(deptWithMinorLeader).label).toBe('on(leader)');
    expect(firstStaff.evaluate(deptWithMinorLeader).label).toBe('on(staff[0])');
  });

  it('does not change the verdict', () => {
    const plain = isAdult.on<Department>(d => d.leader);
    const labelled = isAdult.on<Department>(d => d.leader, 'leader');
    expect(labelled.isSatisfiedBy(dept)).toBe(plain.isSatisfiedBy(dept));
  });
});

describe('description', () => {
  const hasName = rule<Person>(p => p.name.length > 0, 'HasName');

  it('is the label for an atomic rule', () => {
    expect(isAdult.description).toBe('IsAdult');
  });

  it('describes composites in terms of their operands', () => {
    expect(isAdult.and(hasName).description).toBe('(IsAdult AND HasName)');
    expect(isAdult.or(hasName).description).toBe('(IsAdult OR HasName)');
    expect(isAdult.not().description).toBe('NOT(IsAdult)');
    expect(isAdult.implies(hasName).description).toBe('(IsAdult IMPLIES HasName)');
    expect(isAdult.prevents(hasName).description).toBe('(IsAdult PREVENTS HasName)');
  });

  it('nests', () => {
    expect(isAdult.and(hasName).not().description).toBe('NOT((IsAdult AND HasName))');
  });

  it('describes collection combinators', () => {
    expect(isAdult.someOf<Team>(t => t.members).description).toBe('some(IsAdult)');
    expect(isAdult.allOf<Team>(t => t.members).description).toBe('all(IsAdult)');
    expect(isAdult.noneOf<Team>(t => t.members).description).toBe('none(IsAdult)');
  });

  it('passes through an unlabelled projection and names a labelled one', () => {
    expect(isAdult.on<Department>(d => d.leader).description).toBe('IsAdult');
    expect(isAdult.on<Department>(d => d.leader, 'leader').description).toBe('IsAdult on leader');
  });
});
