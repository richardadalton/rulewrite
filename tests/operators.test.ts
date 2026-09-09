import { describe, it, expect } from 'vitest';
import { rule } from '../src/index.js';

const T = rule<void>(() => true, 'True');
const F = rule<void>(() => false, 'False');
const v = undefined as unknown as void;

describe('AND operator', () => {
  it('TT → true', () => expect(T.and(T).isSatisfiedBy(v)).toBe(true));
  it('TF → false', () => expect(T.and(F).isSatisfiedBy(v)).toBe(false));
  it('FT → false', () => expect(F.and(T).isSatisfiedBy(v)).toBe(false));
  it('FF → false', () => expect(F.and(F).isSatisfiedBy(v)).toBe(false));

  it('evaluate with TT returns both children', () => {
    const result = T.and(T).evaluate(v);
    expect(result.satisfied).toBe(true);
    expect(result.label).toBe('AND');
    expect(result.children).toHaveLength(2);
    expect(result.children![0].label).toBe('True');
    expect(result.children![1].label).toBe('True');
  });

  it('evaluate with TF returns both children', () => {
    const result = T.and(F).evaluate(v);
    expect(result.satisfied).toBe(false);
    expect(result.children).toHaveLength(2);
  });

  it('evaluate with FT returns both children', () => {
    const result = F.and(T).evaluate(v);
    expect(result.satisfied).toBe(false);
    expect(result.label).toBe('AND');
    expect(result.children).toHaveLength(2);
    expect(result.children![0].label).toBe('False');
    expect(result.children![1].label).toBe('True');
  });
});

describe('OR operator', () => {
  it('TT → true', () => expect(T.or(T).isSatisfiedBy(v)).toBe(true));
  it('TF → true', () => expect(T.or(F).isSatisfiedBy(v)).toBe(true));
  it('FT → true', () => expect(F.or(T).isSatisfiedBy(v)).toBe(true));
  it('FF → false', () => expect(F.or(F).isSatisfiedBy(v)).toBe(false));

  it('evaluate with TF returns both children', () => {
    const result = T.or(F).evaluate(v);
    expect(result.satisfied).toBe(true);
    expect(result.label).toBe('OR');
    expect(result.children).toHaveLength(2);
    expect(result.children![0].label).toBe('True');
    expect(result.children![1].label).toBe('False');
  });

  it('evaluate with FF returns both children', () => {
    const result = F.or(F).evaluate(v);
    expect(result.satisfied).toBe(false);
    expect(result.children).toHaveLength(2);
  });

  it('evaluate with FT returns both children', () => {
    const result = F.or(T).evaluate(v);
    expect(result.satisfied).toBe(true);
    expect(result.children).toHaveLength(2);
  });
});

describe('NOT operator', () => {
  it('T → false', () => expect(T.not().isSatisfiedBy(v)).toBe(false));
  it('F → true', () => expect(F.not().isSatisfiedBy(v)).toBe(true));

  it('evaluate returns one child with negated satisfied', () => {
    const result = T.not().evaluate(v);
    expect(result.satisfied).toBe(false);
    expect(result.label).toBe('NOT');
    expect(result.children).toHaveLength(1);
    expect(result.children![0].label).toBe('True');
    expect(result.children![0].satisfied).toBe(true);
  });

  it('evaluate negates false', () => {
    const result = F.not().evaluate(v);
    expect(result.satisfied).toBe(true);
    expect(result.children![0].satisfied).toBe(false);
  });
});

describe('IMPLIES operator', () => {
  it('TT → true', () => expect(T.implies(T).isSatisfiedBy(v)).toBe(true));
  it('TF → false', () => expect(T.implies(F).isSatisfiedBy(v)).toBe(false));
  it('FT → true', () => expect(F.implies(T).isSatisfiedBy(v)).toBe(true));
  it('FF → true', () => expect(F.implies(F).isSatisfiedBy(v)).toBe(true));

  it('evaluate TF returns both children and satisfied=false', () => {
    const result = T.implies(F).evaluate(v);
    expect(result.satisfied).toBe(false);
    expect(result.label).toBe('IMPLIES');
    expect(result.children).toHaveLength(2);
  });

  it('evaluate FT returns both children', () => {
    const result = F.implies(T).evaluate(v);
    expect(result.satisfied).toBe(true);
    expect(result.label).toBe('IMPLIES');
    expect(result.children).toHaveLength(2);
    expect(result.children![0].label).toBe('False');
    expect(result.children![1].label).toBe('True');
  });

  it('evaluate FF returns both children', () => {
    const result = F.implies(F).evaluate(v);
    expect(result.satisfied).toBe(true);
    expect(result.children).toHaveLength(2);
  });
});

describe('PREVENTS operator', () => {
  it('TT → false', () => expect(T.prevents(T).isSatisfiedBy(v)).toBe(false));
  it('TF → true', () => expect(T.prevents(F).isSatisfiedBy(v)).toBe(true));
  it('FT → true', () => expect(F.prevents(T).isSatisfiedBy(v)).toBe(true));
  it('FF → true', () => expect(F.prevents(F).isSatisfiedBy(v)).toBe(true));

  it('evaluate TT returns both children and satisfied=false', () => {
    const result = T.prevents(T).evaluate(v);
    expect(result.satisfied).toBe(false);
    expect(result.label).toBe('PREVENTS');
    expect(result.children).toHaveLength(2);
  });

  it('evaluate TF returns both children and satisfied=true', () => {
    const result = T.prevents(F).evaluate(v);
    expect(result.satisfied).toBe(true);
    expect(result.children).toHaveLength(2);
  });

  it('evaluate FT returns both children', () => {
    const result = F.prevents(T).evaluate(v);
    expect(result.satisfied).toBe(true);
    expect(result.label).toBe('PREVENTS');
    expect(result.children).toHaveLength(2);
    expect(result.children![0].label).toBe('False');
    expect(result.children![1].label).toBe('True');
  });
});

describe('operator chaining', () => {
  it('rule1.and(rule2).or(rule3) - T.and(F).or(T) → true', () => {
    expect(T.and(F).or(T).isSatisfiedBy(v)).toBe(true);
  });

  it('rule1.and(rule2).or(rule3) - T.and(F).or(F) → false', () => {
    expect(T.and(F).or(F).isSatisfiedBy(v)).toBe(false);
  });

  it('F.or(T).and(T) → true', () => {
    expect(F.or(T).and(T).isSatisfiedBy(v)).toBe(true);
  });

  it('T.not().and(T) → false', () => {
    expect(T.not().and(T).isSatisfiedBy(v)).toBe(false);
  });
});
