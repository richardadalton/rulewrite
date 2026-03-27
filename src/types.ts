export interface EvaluationResult {
  satisfied: boolean;
  label: string;
  children?: EvaluationResult[];
}

export interface Rule<T> {
  isSatisfiedBy(value: T): boolean;
  evaluate(value: T): EvaluationResult;
  and(other: Rule<T>): Rule<T>;
  or(other: Rule<T>): Rule<T>;
  not(): Rule<T>;
  implies(other: Rule<T>): Rule<T>;
  prevents(other: Rule<T>): Rule<T>;
  on<C>(selector: (ctx: C) => T): Rule<C>;
  someOf<C>(selector: (ctx: C) => T[]): Rule<C>;
  allOf<C>(selector: (ctx: C) => T[]): Rule<C>;
  noneOf<C>(selector: (ctx: C) => T[]): Rule<C>;
}
