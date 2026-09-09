import { type EvaluationResult } from './types.js';
import { BaseRule } from './base-rule.js';

export class AtomicRule<T> extends BaseRule<T> {
  readonly description: string;

  private readonly predicate: (value: T) => boolean;
  private readonly label: string;

  constructor(predicate: (value: T) => boolean, label: string) {
    super();
    this.predicate = predicate;
    this.label = label;
    this.description = label;
  }

  isSatisfiedBy(value: T): boolean {
    return this.predicate(value);
  }

  evaluate(value: T): EvaluationResult {
    return {
      satisfied: this.predicate(value),
      label: this.label,
    };
  }
}
