import { type Rule, type EvaluationResult } from './types.js';

export abstract class BaseRule<T> implements Rule<T> {
  abstract readonly description: string;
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

  on<C>(selector: (ctx: C) => T, label?: string): Rule<C> {
    return new ProjectedRule(this, selector, label);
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
  readonly description: string;

  constructor(
    private readonly left: Rule<T>,
    private readonly right: Rule<T>,
  ) {
    super();
    this.description = `(${left.description} AND ${right.description})`;
  }

  isSatisfiedBy(value: T): boolean {
    if (!this.left.isSatisfiedBy(value)) return false;
    return this.right.isSatisfiedBy(value);
  }

  evaluate(value: T): EvaluationResult {
    const leftResult = this.left.evaluate(value);
    const rightResult = this.right.evaluate(value);
    return {
      satisfied: leftResult.satisfied && rightResult.satisfied,
      label: 'AND',
      children: [leftResult, rightResult],
    };
  }
}

// ─── OR ─────────────────────────────────────────────────────────────────────

export class OrRule<T> extends BaseRule<T> {
  readonly description: string;

  constructor(
    private readonly left: Rule<T>,
    private readonly right: Rule<T>,
  ) {
    super();
    this.description = `(${left.description} OR ${right.description})`;
  }

  isSatisfiedBy(value: T): boolean {
    if (this.left.isSatisfiedBy(value)) return true;
    return this.right.isSatisfiedBy(value);
  }

  evaluate(value: T): EvaluationResult {
    const leftResult = this.left.evaluate(value);
    const rightResult = this.right.evaluate(value);
    return {
      satisfied: leftResult.satisfied || rightResult.satisfied,
      label: 'OR',
      children: [leftResult, rightResult],
    };
  }
}

// ─── NOT ─────────────────────────────────────────────────────────────────────

export class NotRule<T> extends BaseRule<T> {
  readonly description: string;

  constructor(private readonly inner: Rule<T>) {
    super();
    this.description = `NOT(${inner.description})`;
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
  readonly description: string;

  constructor(
    private readonly antecedent: Rule<T>,
    private readonly consequent: Rule<T>,
  ) {
    super();
    this.description = `(${antecedent.description} IMPLIES ${consequent.description})`;
  }

  isSatisfiedBy(value: T): boolean {
    if (!this.antecedent.isSatisfiedBy(value)) return true;
    return this.consequent.isSatisfiedBy(value);
  }

  evaluate(value: T): EvaluationResult {
    const antResult = this.antecedent.evaluate(value);
    const conResult = this.consequent.evaluate(value);
    return {
      satisfied: !antResult.satisfied || conResult.satisfied,
      label: 'IMPLIES',
      children: [antResult, conResult],
    };
  }
}

// ─── PREVENTS ────────────────────────────────────────────────────────────────

// NAND: !(A && B) — false only when both A=true and B=true
export class PreventsRule<T> extends BaseRule<T> {
  readonly description: string;

  constructor(
    private readonly left: Rule<T>,
    private readonly right: Rule<T>,
  ) {
    super();
    this.description = `(${left.description} PREVENTS ${right.description})`;
  }

  isSatisfiedBy(value: T): boolean {
    if (!this.left.isSatisfiedBy(value)) return true;
    return !this.right.isSatisfiedBy(value);
  }

  evaluate(value: T): EvaluationResult {
    const leftResult = this.left.evaluate(value);
    const rightResult = this.right.evaluate(value);
    return {
      satisfied: !(leftResult.satisfied && rightResult.satisfied),
      label: 'PREVENTS',
      children: [leftResult, rightResult],
    };
  }
}

// ─── VARIADIC ALL ────────────────────────────────────────────────────────────

// Flat alternative to chaining .and() — produces a single node with N children
export class AllRules<T> extends BaseRule<T> {
  readonly description: string;

  constructor(private readonly rules: Rule<T>[]) {
    super();
    this.description = `ALL(${rules.map(r => r.description).join(', ')})`;
  }

  isSatisfiedBy(value: T): boolean {
    return this.rules.every(r => r.isSatisfiedBy(value));
  }

  evaluate(value: T): EvaluationResult {
    const children = this.rules.map(r => r.evaluate(value));
    return { satisfied: children.every(r => r.satisfied), label: 'ALL', children };
  }
}

// ─── VARIADIC ANY ────────────────────────────────────────────────────────────

// Flat alternative to chaining .or() — produces a single node with N children
export class AnyRules<T> extends BaseRule<T> {
  readonly description: string;

  constructor(private readonly rules: Rule<T>[]) {
    super();
    this.description = `ANY(${rules.map(r => r.description).join(', ')})`;
  }

  isSatisfiedBy(value: T): boolean {
    return this.rules.some(r => r.isSatisfiedBy(value));
  }

  evaluate(value: T): EvaluationResult {
    const children = this.rules.map(r => r.evaluate(value));
    return { satisfied: children.some(r => r.satisfied), label: 'ANY', children };
  }
}

// ─── PROJECTED ───────────────────────────────────────────────────────────────

// Projection is a lens, not a condition: it adds no node to the tree unless a
// label is supplied, in which case it records which part of the context was
// projected — something the selector function cannot tell us on its own.
export class ProjectedRule<C, T> extends BaseRule<C> {
  readonly description: string;

  constructor(
    private readonly inner: Rule<T>,
    private readonly selector: (ctx: C) => T,
    private readonly label?: string,
  ) {
    super();
    this.description = label === undefined ? inner.description : `${inner.description} on ${label}`;
  }

  isSatisfiedBy(value: C): boolean {
    return this.inner.isSatisfiedBy(this.selector(value));
  }

  evaluate(value: C): EvaluationResult {
    const innerResult = this.inner.evaluate(this.selector(value));
    if (this.label === undefined) return innerResult;
    return { satisfied: innerResult.satisfied, label: `on(${this.label})`, children: [innerResult] };
  }
}

// ─── COLLECTION ──────────────────────────────────────────────────────────────

// Collection labels come from the inner rule's description rather than from the
// first child's result, so a rule's label does not depend on the data it is
// given — including when the collection is empty and there are no children.
export class SomeOfRule<C, T> extends BaseRule<C> {
  readonly description: string;

  constructor(
    private readonly inner: Rule<T>,
    private readonly selector: (ctx: C) => T[],
  ) {
    super();
    this.description = `some(${inner.description})`;
  }

  isSatisfiedBy(value: C): boolean {
    return this.selector(value).some(item => this.inner.isSatisfiedBy(item));
  }

  evaluate(value: C): EvaluationResult {
    const children = this.selector(value).map(item => this.inner.evaluate(item));
    return { satisfied: children.some(r => r.satisfied), label: this.description, children };
  }
}

export class AllOfRule<C, T> extends BaseRule<C> {
  readonly description: string;

  constructor(
    private readonly inner: Rule<T>,
    private readonly selector: (ctx: C) => T[],
  ) {
    super();
    this.description = `all(${inner.description})`;
  }

  isSatisfiedBy(value: C): boolean {
    return this.selector(value).every(item => this.inner.isSatisfiedBy(item));
  }

  evaluate(value: C): EvaluationResult {
    const children = this.selector(value).map(item => this.inner.evaluate(item));
    return { satisfied: children.every(r => r.satisfied), label: this.description, children };
  }
}

export class NoneOfRule<C, T> extends BaseRule<C> {
  readonly description: string;

  constructor(
    private readonly inner: Rule<T>,
    private readonly selector: (ctx: C) => T[],
  ) {
    super();
    this.description = `none(${inner.description})`;
  }

  isSatisfiedBy(value: C): boolean {
    return this.selector(value).every(item => !this.inner.isSatisfiedBy(item));
  }

  evaluate(value: C): EvaluationResult {
    const children = this.selector(value).map(item => this.inner.evaluate(item));
    return { satisfied: children.every(r => !r.satisfied), label: this.description, children };
  }
}
