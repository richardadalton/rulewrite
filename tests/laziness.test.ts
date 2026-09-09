import { describe, it, expect } from 'vitest';
import { rule, all, any } from '../src/index.js';

const v = undefined as unknown as void;

// A rule that records whether its predicate was called.
function counted(value: boolean, label: string) {
  const calls = { count: 0 };
  const r = rule<void>(() => {
    calls.count++;
    return value;
  }, label);
  return { rule: r, calls };
}

// The asymmetry these tests protect: isSatisfiedBy() is the fast path and stays
// lazy; evaluate() is the diagnostic path and visits every branch so that the
// returned tree describes the whole rule, not just the part that decided it.

describe('isSatisfiedBy() short-circuits', () => {
  it('and() skips the right operand when the left is unsatisfied', () => {
    const left = counted(false, 'Left');
    const right = counted(true, 'Right');
    left.rule.and(right.rule).isSatisfiedBy(v);
    expect(right.calls.count).toBe(0);
  });

  it('or() skips the right operand when the left is satisfied', () => {
    const left = counted(true, 'Left');
    const right = counted(false, 'Right');
    left.rule.or(right.rule).isSatisfiedBy(v);
    expect(right.calls.count).toBe(0);
  });

  it('implies() skips the consequent when the antecedent is unsatisfied', () => {
    const antecedent = counted(false, 'Antecedent');
    const consequent = counted(true, 'Consequent');
    antecedent.rule.implies(consequent.rule).isSatisfiedBy(v);
    expect(consequent.calls.count).toBe(0);
  });

  it('prevents() skips the right operand when the left is unsatisfied', () => {
    const left = counted(false, 'Left');
    const right = counted(true, 'Right');
    left.rule.prevents(right.rule).isSatisfiedBy(v);
    expect(right.calls.count).toBe(0);
  });

  it('all() stops at the first unsatisfied rule', () => {
    const first = counted(false, 'First');
    const second = counted(true, 'Second');
    all(first.rule, second.rule).isSatisfiedBy(v);
    expect(second.calls.count).toBe(0);
  });

  it('any() stops at the first satisfied rule', () => {
    const first = counted(true, 'First');
    const second = counted(false, 'Second');
    any(first.rule, second.rule).isSatisfiedBy(v);
    expect(second.calls.count).toBe(0);
  });

  it('someOf() stops at the first satisfying item', () => {
    const inner = counted(true, 'Inner');
    inner.rule
      .someOf<{ items: void[] }>(ctx => ctx.items)
      .isSatisfiedBy({ items: [v, v, v] });
    expect(inner.calls.count).toBe(1);
  });

  it('allOf() stops at the first failing item', () => {
    const inner = counted(false, 'Inner');
    inner.rule
      .allOf<{ items: void[] }>(ctx => ctx.items)
      .isSatisfiedBy({ items: [v, v, v] });
    expect(inner.calls.count).toBe(1);
  });

  it('noneOf() stops at the first satisfying item', () => {
    const inner = counted(true, 'Inner');
    inner.rule
      .noneOf<{ items: void[] }>(ctx => ctx.items)
      .isSatisfiedBy({ items: [v, v, v] });
    expect(inner.calls.count).toBe(1);
  });
});

describe('evaluate() visits every branch', () => {
  it('and() evaluates the right operand when the left is unsatisfied', () => {
    const left = counted(false, 'Left');
    const right = counted(true, 'Right');
    const result = left.rule.and(right.rule).evaluate(v);
    expect(right.calls.count).toBe(1);
    expect(result.children).toHaveLength(2);
  });

  it('or() evaluates the right operand when the left is satisfied', () => {
    const left = counted(true, 'Left');
    const right = counted(false, 'Right');
    const result = left.rule.or(right.rule).evaluate(v);
    expect(right.calls.count).toBe(1);
    expect(result.children).toHaveLength(2);
  });

  it('implies() evaluates the consequent when the antecedent is unsatisfied', () => {
    const antecedent = counted(false, 'Antecedent');
    const consequent = counted(true, 'Consequent');
    const result = antecedent.rule.implies(consequent.rule).evaluate(v);
    expect(consequent.calls.count).toBe(1);
    expect(result.children).toHaveLength(2);
  });

  it('prevents() evaluates the right operand when the left is unsatisfied', () => {
    const left = counted(false, 'Left');
    const right = counted(true, 'Right');
    const result = left.rule.prevents(right.rule).evaluate(v);
    expect(right.calls.count).toBe(1);
    expect(result.children).toHaveLength(2);
  });

  it('all() evaluates every rule past the first unsatisfied one', () => {
    const first = counted(false, 'First');
    const second = counted(true, 'Second');
    const third = counted(true, 'Third');
    const result = all(first.rule, second.rule, third.rule).evaluate(v);
    expect(second.calls.count).toBe(1);
    expect(third.calls.count).toBe(1);
    expect(result.children).toHaveLength(3);
  });

  it('any() evaluates every rule past the first satisfied one', () => {
    const first = counted(true, 'First');
    const second = counted(false, 'Second');
    const third = counted(false, 'Third');
    const result = any(first.rule, second.rule, third.rule).evaluate(v);
    expect(second.calls.count).toBe(1);
    expect(third.calls.count).toBe(1);
    expect(result.children).toHaveLength(3);
  });

  it('reports a branch that was false, not merely absent', () => {
    const isOwner = rule<void>(() => true, 'IsOwner');
    const isEditor = rule<void>(() => false, 'IsEditor');
    const result = isOwner.or(isEditor).evaluate(v);

    expect(result.satisfied).toBe(true);
    expect(result.children).toHaveLength(2);
    expect(result.children![1]).toEqual({ satisfied: false, label: 'IsEditor' });
  });
});
