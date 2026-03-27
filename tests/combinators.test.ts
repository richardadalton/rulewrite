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

describe('collection label with empty collection', () => {
  it('someOf label uses empty string when no items', () => {
    const team: Team = { members: [] };
    const someAdult = isAdult.someOf<Team>(t => t.members);
    const result = someAdult.evaluate(team);
    expect(result.label).toBe('some()');
  });

  it('allOf label uses empty string when no items', () => {
    const team: Team = { members: [] };
    const allAdults = isAdult.allOf<Team>(t => t.members);
    const result = allAdults.evaluate(team);
    expect(result.label).toBe('all()');
  });

  it('noneOf label uses empty string when no items', () => {
    const team: Team = { members: [] };
    const noneAdult = isAdult.noneOf<Team>(t => t.members);
    const result = noneAdult.evaluate(team);
    expect(result.label).toBe('none()');
  });
});
