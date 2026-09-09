# Developer Guide

A comprehensive walkthrough of rulewrite — every concept, every operator, and the patterns that make it useful at production scale. Intended to be read in order the first time through; later chapters assume familiarity with earlier ones.

## Chapters

1. [Why rulewrite](01-why-rulewrite.md) — the problem with complex conditionals, the Specification Pattern, and when to reach for this library
2. [Core concepts](02-core-concepts.md) — Rule\<T\>, the two evaluation modes, composition, and EvaluationResult
3. [Defining rules](03-defining-rules.md) — the rule() factory, labels, and rule granularity
4. [Binary operators](04-binary-operators.md) — AND, OR, NOT, IMPLIES, and PREVENTS in depth
5. [Variadic operators](05-variadic-operators.md) — all() and any(), and when to use them over chaining
6. [Context and projection](06-context-and-projection.md) — composing rules across types with .on()
7. [Collection combinators](07-collection-combinators.md) — someOf, allOf, and noneOf
8. [The evaluation model](08-evaluation-model.md) — diagnostic trees, tree walking, audit logging, and user-facing output
9. [Building production rule sets](09-building-production-rule-sets.md) — organisation, naming, patterns, and integration
10. [Testing your rules](10-testing.md) — strategies for atomic rules, policies, and property-based tests
