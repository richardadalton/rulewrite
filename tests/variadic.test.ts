import { describe, it, expect } from 'vitest';
import { rule, all, any } from '../src/index.js';

const T = rule<void>(() => true, 'True');
const F = rule<void>(() => false, 'False');
const v = undefined as unknown as void;

describe('all() variadic AND', () => {
  it('returns true when all rules are satisfied', () => {
    expect(all(T, T, T).isSatisfiedBy(v)).toBe(true);
  });

  it('returns false when any rule is not satisfied', () => {
    expect(all(T, F, T).isSatisfiedBy(v)).toBe(false);
  });

  it('returns false when all rules are not satisfied', () => {
    expect(all(F, F, F).isSatisfiedBy(v)).toBe(false);
  });

  it('returns true with a single satisfied rule', () => {
    expect(all(T).isSatisfiedBy(v)).toBe(true);
  });

  it('returns false with a single unsatisfied rule', () => {
    expect(all(F).isSatisfiedBy(v)).toBe(false);
  });

  it('returns true for empty all() (vacuous truth)', () => {
    expect(all<void>().isSatisfiedBy(v)).toBe(true);
  });

  it('evaluate returns ALL label', () => {
    const result = all(T, F, T).evaluate(v);
    expect(result.label).toBe('ALL');
  });

  it('evaluate returns one child per rule', () => {
    const result = all(T, F, T).evaluate(v);
    expect(result.children).toHaveLength(3);
  });

  it('evaluate returns all children even when first is false', () => {
    const result = all(F, T).evaluate(v);
    expect(result.satisfied).toBe(false);
    expect(result.children).toHaveLength(2);
    expect(result.children![0].satisfied).toBe(false);
    expect(result.children![1].satisfied).toBe(true);
  });

  it('evaluate satisfied=true when all children satisfied', () => {
    expect(all(T, T, T).evaluate(v).satisfied).toBe(true);
  });

  it('evaluate satisfied=false when any child unsatisfied', () => {
    expect(all(T, F, T).evaluate(v).satisfied).toBe(false);
  });

  it('evaluate empty all() returns no children', () => {
    const result = all<void>().evaluate(v);
    expect(result.satisfied).toBe(true);
    expect(result.children).toHaveLength(0);
  });

  it('can be further composed with .and()', () => {
    expect(all(T, T).and(T).isSatisfiedBy(v)).toBe(true);
    expect(all(T, F).and(T).isSatisfiedBy(v)).toBe(false);
  });

  it('can be further composed with .or()', () => {
    expect(all(F, F).or(T).isSatisfiedBy(v)).toBe(true);
    expect(all(F, F).or(F).isSatisfiedBy(v)).toBe(false);
  });

  it('can be further composed with .not()', () => {
    expect(all(T, T).not().isSatisfiedBy(v)).toBe(false);
    expect(all(T, F).not().isSatisfiedBy(v)).toBe(true);
  });
});

describe('any() variadic OR', () => {
  it('returns true when at least one rule is satisfied', () => {
    expect(any(F, T, F).isSatisfiedBy(v)).toBe(true);
  });

  it('returns false when no rules are satisfied', () => {
    expect(any(F, F, F).isSatisfiedBy(v)).toBe(false);
  });

  it('returns true when all rules are satisfied', () => {
    expect(any(T, T, T).isSatisfiedBy(v)).toBe(true);
  });

  it('returns true with a single satisfied rule', () => {
    expect(any(T).isSatisfiedBy(v)).toBe(true);
  });

  it('returns false with a single unsatisfied rule', () => {
    expect(any(F).isSatisfiedBy(v)).toBe(false);
  });

  it('returns false for empty any()', () => {
    expect(any<void>().isSatisfiedBy(v)).toBe(false);
  });

  it('evaluate returns ANY label', () => {
    const result = any(T, F, T).evaluate(v);
    expect(result.label).toBe('ANY');
  });

  it('evaluate returns one child per rule', () => {
    const result = any(T, F, T).evaluate(v);
    expect(result.children).toHaveLength(3);
  });

  it('evaluate returns all children even when first is true', () => {
    const result = any(T, F).evaluate(v);
    expect(result.satisfied).toBe(true);
    expect(result.children).toHaveLength(2);
    expect(result.children![0].satisfied).toBe(true);
    expect(result.children![1].satisfied).toBe(false);
  });

  it('evaluate satisfied=true when any child satisfied', () => {
    expect(any(F, T, F).evaluate(v).satisfied).toBe(true);
  });

  it('evaluate satisfied=false when no children satisfied', () => {
    expect(any(F, F, F).evaluate(v).satisfied).toBe(false);
  });

  it('evaluate empty any() returns no children', () => {
    const result = any<void>().evaluate(v);
    expect(result.satisfied).toBe(false);
    expect(result.children).toHaveLength(0);
  });

  it('can be further composed with .and()', () => {
    expect(any(T, F).and(T).isSatisfiedBy(v)).toBe(true);
    expect(any(F, F).and(T).isSatisfiedBy(v)).toBe(false);
  });

  it('can be further composed with .or()', () => {
    expect(any(F, F).or(T).isSatisfiedBy(v)).toBe(true);
    expect(any(T, F).or(F).isSatisfiedBy(v)).toBe(true);
  });

  it('can be further composed with .not()', () => {
    expect(any(T, F).not().isSatisfiedBy(v)).toBe(false);
    expect(any(F, F).not().isSatisfiedBy(v)).toBe(true);
  });
});

describe('variadic descriptions', () => {
  it('lists the operands', () => {
    expect(all(T, F).description).toBe('ALL(True, False)');
    expect(any(T, F).description).toBe('ANY(True, False)');
  });

  it('describes the empty case', () => {
    expect(all<void>().description).toBe('ALL()');
    expect(any<void>().description).toBe('ANY()');
  });
});
