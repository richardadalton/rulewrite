import { describe, it, expect } from 'vitest';
import { rule } from '../src/index.js';

interface Person {
  name: string;
  age: number;
}

describe('atomic rule', () => {
  const isAdult = rule<Person>(p => p.age >= 18, 'IsAdult');

  it('creates a rule with a predicate', () => {
    expect(isAdult).toBeDefined();
  });

  it('isSatisfiedBy returns true when predicate holds', () => {
    expect(isAdult.isSatisfiedBy({ name: 'Alice', age: 25 })).toBe(true);
  });

  it('isSatisfiedBy returns false when predicate does not hold', () => {
    expect(isAdult.isSatisfiedBy({ name: 'Bob', age: 16 })).toBe(false);
  });

  it('evaluate returns correct label and satisfied=true', () => {
    const result = isAdult.evaluate({ name: 'Alice', age: 25 });
    expect(result.label).toBe('IsAdult');
    expect(result.satisfied).toBe(true);
    expect(result.children).toBeUndefined();
  });

  it('evaluate returns correct label and satisfied=false', () => {
    const result = isAdult.evaluate({ name: 'Bob', age: 16 });
    expect(result.label).toBe('IsAdult');
    expect(result.satisfied).toBe(false);
    expect(result.children).toBeUndefined();
  });
});
