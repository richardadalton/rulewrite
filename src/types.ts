export interface EvaluationResult {
  satisfied: boolean;
  label: string;
  children?: EvaluationResult[];
}

export interface Rule<T> {
  /**
   * A structural description of the rule, independent of any input value.
   * Atomic rules describe themselves by their label; composites describe
   * themselves in terms of their operands, e.g. `(IsAdult AND IsActive)`.
   */
  readonly description: string;

  isSatisfiedBy(value: T): boolean;
  evaluate(value: T): EvaluationResult;
  and(other: Rule<T>): Rule<T>;
  or(other: Rule<T>): Rule<T>;
  not(): Rule<T>;
  implies(other: Rule<T>): Rule<T>;
  prevents(other: Rule<T>): Rule<T>;

  /**
   * Lifts this rule into a rule over a wider context.
   *
   * Projection is transparent in the evaluation tree by default: the inner
   * rule's node is returned unchanged. Pass a `label` to record which part of
   * the context was projected, which adds an `on(<label>)` node around it.
   */
  on<C>(selector: (ctx: C) => T, label?: string): Rule<C>;

  someOf<C>(selector: (ctx: C) => T[]): Rule<C>;
  allOf<C>(selector: (ctx: C) => T[]): Rule<C>;
  noneOf<C>(selector: (ctx: C) => T[]): Rule<C>;
}
