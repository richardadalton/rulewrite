export type { Rule, EvaluationResult } from './types.js';
export type { Unmet } from './unmet.js';
export { AtomicRule } from './atomic-rule.js';
export { unmet } from './unmet.js';

import { AtomicRule } from './atomic-rule.js';
import { AllRules, AnyRules } from './base-rule.js';
import type { Rule } from './types.js';

export function rule<T>(predicate: (value: T) => boolean, label: string): Rule<T> {
  return new AtomicRule(predicate, label);
}

export function all<T>(...rules: Rule<T>[]): Rule<T> {
  return new AllRules(rules);
}

export function any<T>(...rules: Rule<T>[]): Rule<T> {
  return new AnyRules(rules);
}
