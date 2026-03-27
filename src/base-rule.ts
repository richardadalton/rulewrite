import { type Rule, type EvaluationResult } from './types.js';

export abstract class BaseRule<T> implements Rule<T> {
  abstract isSatisfiedBy(value: T): boolean;
  abstract evaluate(value: T): EvaluationResult;

  and(other: Rule<T>): Rule<T> {
    return new AndRule(this, other);
  }

  or(other: Rule<T>): Rule<T> {
    return new OrRule(this, other);
  }

  not(): Rule<T> {
    return new NotRule(this);
  }

  implies(other: Rule<T>): Rule<T> {
    return new ImpliesRule(this, other);
  }

  prevents(other: Rule<T>): Rule<T> {
    return new PreventsRule(this, other);
  }

  on<C>(selector: (ctx: C) => T): Rule<C> {
    return new ProjectedRule(this, selector);
  }

  someOf<C>(selector: (ctx: C) => T[]): Rule<C> {
    return new SomeOfRule(this, selector);
  }

  allOf<C>(selector: (ctx: C) => T[]): Rule<C> {
    return new AllOfRule(this, selector);
  }

  noneOf<C>(selector: (ctx: C) => T[]): Rule<C> {
    return new NoneOfRule(this, selector);
  }
}

// ─── AND ────────────────────────────────────────────────────────────────────

export class AndRule<T> extends BaseRule<T> {
  constructor(private readonly left: Rule<T>, private readonly right: Rule<T>) {
    super();
  }

  isSatisfiedBy(value: T): boolean {
    if (!this.left.isSatisfiedBy(value)) return false;
    return this.right.isSatisfiedBy(value);
  }

  evaluate(value: T): EvaluationResult {
    const leftResult = this.left.evaluate(value);
    if (!leftResult.satisfied) {
      return { satisfied: false, label: 'AND', children: [leftResult] };
    }
    const rightResult = this.right.evaluate(value);
    return { satisfied: rightResult.satisfied, label: 'AND', children: [leftResult, rightResult] };
  }
}

// ─── OR ─────────────────────────────────────────────────────────────────────

export class OrRule<T> extends BaseRule<T> {
  constructor(private readonly left: Rule<T>, private readonly right: Rule<T>) {
    super();
  }

  isSatisfiedBy(value: T): boolean {
    if (this.left.isSatisfiedBy(value)) return true;
    return this.right.isSatisfiedBy(value);
  }

  evaluate(value: T): EvaluationResult {
    const leftResult = this.left.evaluate(value);
    if (leftResult.satisfied) {
      return { satisfied: true, label: 'OR', children: [leftResult] };
    }
    const rightResult = this.right.evaluate(value);
    return { satisfied: rightResult.satisfied, label: 'OR', children: [leftResult, rightResult] };
  }
}

// ─── NOT ─────────────────────────────────────────────────────────────────────

export class NotRule<T> extends BaseRule<T> {
  constructor(private readonly inner: Rule<T>) {
    super();
  }

  isSatisfiedBy(value: T): boolean {
    return !this.inner.isSatisfiedBy(value);
  }

  evaluate(value: T): EvaluationResult {
    const innerResult = this.inner.evaluate(value);
    return { satisfied: !innerResult.satisfied, label: 'NOT', children: [innerResult] };
  }
}

// ─── IMPLIES ─────────────────────────────────────────────────────────────────

// A => B  ≡  !A || B  — false only when A=true and B=false
export class ImpliesRule<T> extends BaseRule<T> {
  constructor(private readonly antecedent: Rule<T>, private readonly consequent: Rule<T>) {
    super();
  }

  isSatisfiedBy(value: T): boolean {
    if (!this.antecedent.isSatisfiedBy(value)) return true;
    return this.consequent.isSatisfiedBy(value);
  }

  evaluate(value: T): EvaluationResult {
    const antResult = this.antecedent.evaluate(value);
    if (!antResult.satisfied) {
      return { satisfied: true, label: 'IMPLIES', children: [antResult] };
    }
    const conResult = this.consequent.evaluate(value);
    return { satisfied: conResult.satisfied, label: 'IMPLIES', children: [antResult, conResult] };
  }
}

// ─── PREVENTS ────────────────────────────────────────────────────────────────

// NAND: !(A && B) — false only when both A=true and B=true
export class PreventsRule<T> extends BaseRule<T> {
  constructor(private readonly left: Rule<T>, private readonly right: Rule<T>) {
    super();
  }

  isSatisfiedBy(value: T): boolean {
    if (!this.left.isSatisfiedBy(value)) return true;
    return !this.right.isSatisfiedBy(value);
  }

  evaluate(value: T): EvaluationResult {
    const leftResult = this.left.evaluate(value);
    if (!leftResult.satisfied) {
      return { satisfied: true, label: 'PREVENTS', children: [leftResult] };
    }
    const rightResult = this.right.evaluate(value);
    return { satisfied: !rightResult.satisfied, label: 'PREVENTS', children: [leftResult, rightResult] };
  }
}

// ─── VARIADIC ALL ────────────────────────────────────────────────────────────

// Flat alternative to chaining .and() — produces a single node with N children
export class AllRules<T> extends BaseRule<T> {
  constructor(private readonly rules: Rule<T>[]) {
    super();
  }

  isSatisfiedBy(value: T): boolean {
    return this.rules.every(r => r.isSatisfiedBy(value));
  }

  evaluate(value: T): EvaluationResult {
    const children: EvaluationResult[] = [];
    for (const r of this.rules) {
      const result = r.evaluate(value);
      children.push(result);
      if (!result.satisfied) {
        return { satisfied: false, label: 'ALL', children };
      }
    }
    return { satisfied: true, label: 'ALL', children };
  }
}

// ─── VARIADIC ANY ────────────────────────────────────────────────────────────

// Flat alternative to chaining .or() — produces a single node with N children
export class AnyRules<T> extends BaseRule<T> {
  constructor(private readonly rules: Rule<T>[]) {
    super();
  }

  isSatisfiedBy(value: T): boolean {
    return this.rules.some(r => r.isSatisfiedBy(value));
  }

  evaluate(value: T): EvaluationResult {
    const children: EvaluationResult[] = [];
    for (const r of this.rules) {
      const result = r.evaluate(value);
      children.push(result);
      if (result.satisfied) {
        return { satisfied: true, label: 'ANY', children };
      }
    }
    return { satisfied: false, label: 'ANY', children };
  }
}

// ─── PROJECTED ───────────────────────────────────────────────────────────────

export class ProjectedRule<C, T> extends BaseRule<C> {
  constructor(private readonly inner: Rule<T>, private readonly selector: (ctx: C) => T) {
    super();
  }

  isSatisfiedBy(value: C): boolean {
    return this.inner.isSatisfiedBy(this.selector(value));
  }

  evaluate(value: C): EvaluationResult {
    return this.inner.evaluate(this.selector(value));
  }
}

// ─── COLLECTION ──────────────────────────────────────────────────────────────

export class SomeOfRule<C, T> extends BaseRule<C> {
  constructor(private readonly inner: Rule<T>, private readonly selector: (ctx: C) => T[]) {
    super();
  }

  isSatisfiedBy(value: C): boolean {
    return this.selector(value).some(item => this.inner.isSatisfiedBy(item));
  }

  evaluate(value: C): EvaluationResult {
    const items = this.selector(value);
    const children = items.map(item => this.inner.evaluate(item));
    const satisfied = children.some(r => r.satisfied);
    const innerLabel = children.length > 0 ? children[0].label : '';
    return { satisfied, label: `some(${innerLabel})`, children };
  }
}

export class AllOfRule<C, T> extends BaseRule<C> {
  constructor(private readonly inner: Rule<T>, private readonly selector: (ctx: C) => T[]) {
    super();
  }

  isSatisfiedBy(value: C): boolean {
    return this.selector(value).every(item => this.inner.isSatisfiedBy(item));
  }

  evaluate(value: C): EvaluationResult {
    const items = this.selector(value);
    const children = items.map(item => this.inner.evaluate(item));
    const satisfied = children.every(r => r.satisfied);
    const innerLabel = children.length > 0 ? children[0].label : '';
    return { satisfied, label: `all(${innerLabel})`, children };
  }
}

export class NoneOfRule<C, T> extends BaseRule<C> {
  constructor(private readonly inner: Rule<T>, private readonly selector: (ctx: C) => T[]) {
    super();
  }

  isSatisfiedBy(value: C): boolean {
    return this.selector(value).every(item => !this.inner.isSatisfiedBy(item));
  }

  evaluate(value: C): EvaluationResult {
    const items = this.selector(value);
    const children = items.map(item => this.inner.evaluate(item));
    const satisfied = children.every(r => !r.satisfied);
    const innerLabel = children.length > 0 ? children[0].label : '';
    return { satisfied, label: `none(${innerLabel})`, children };
  }
}
