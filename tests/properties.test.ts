import { describe, it } from 'vitest';
import fc from 'fast-check';
import { rule, all, any } from '../src/index.js';

// A rule over void that always returns a fixed boolean — the atom for all properties
const atom = (b: boolean) => rule<void>(() => b, String(b));
const v = undefined as unknown as void;

// Shorthand: evaluate a rule and return its .satisfied flag
const sat = (r: ReturnType<typeof atom>, value = v) => r.isSatisfiedBy(value);

// ─── Logical laws ────────────────────────────────────────────────────────────

describe('double negation: NOT(NOT(A)) ≡ A', () => {
  it('holds for all boolean inputs', () => {
    fc.assert(
      fc.property(fc.boolean(), a => {
        const A = atom(a);
        return A.not().not().isSatisfiedBy(v) === sat(A);
      }),
    );
  });
});

describe('idempotence', () => {
  it('A AND A ≡ A', () => {
    fc.assert(
      fc.property(fc.boolean(), a => {
        const A = atom(a);
        return A.and(A).isSatisfiedBy(v) === sat(A);
      }),
    );
  });

  it('A OR A ≡ A', () => {
    fc.assert(
      fc.property(fc.boolean(), a => {
        const A = atom(a);
        return A.or(A).isSatisfiedBy(v) === sat(A);
      }),
    );
  });
});

describe('commutativity', () => {
  it('A AND B ≡ B AND A', () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), (a, b) => {
        const [A, B] = [atom(a), atom(b)];
        return A.and(B).isSatisfiedBy(v) === B.and(A).isSatisfiedBy(v);
      }),
    );
  });

  it('A OR B ≡ B OR A', () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), (a, b) => {
        const [A, B] = [atom(a), atom(b)];
        return A.or(B).isSatisfiedBy(v) === B.or(A).isSatisfiedBy(v);
      }),
    );
  });
});

describe('associativity', () => {
  it('(A AND B) AND C ≡ A AND (B AND C)', () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), fc.boolean(), (a, b, c) => {
        const [A, B, C] = [atom(a), atom(b), atom(c)];
        return A.and(B).and(C).isSatisfiedBy(v) === A.and(B.and(C)).isSatisfiedBy(v);
      }),
    );
  });

  it('(A OR B) OR C ≡ A OR (B OR C)', () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), fc.boolean(), (a, b, c) => {
        const [A, B, C] = [atom(a), atom(b), atom(c)];
        return A.or(B).or(C).isSatisfiedBy(v) === A.or(B.or(C)).isSatisfiedBy(v);
      }),
    );
  });
});

describe('absorption', () => {
  it('A AND (A OR B) ≡ A', () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), (a, b) => {
        const [A, B] = [atom(a), atom(b)];
        return A.and(A.or(B)).isSatisfiedBy(v) === sat(A);
      }),
    );
  });

  it('A OR (A AND B) ≡ A', () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), (a, b) => {
        const [A, B] = [atom(a), atom(b)];
        return A.or(A.and(B)).isSatisfiedBy(v) === sat(A);
      }),
    );
  });
});

describe('distributivity', () => {
  it('A AND (B OR C) ≡ (A AND B) OR (A AND C)', () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), fc.boolean(), (a, b, c) => {
        const [A, B, C] = [atom(a), atom(b), atom(c)];
        return A.and(B.or(C)).isSatisfiedBy(v) === A.and(B).or(A.and(C)).isSatisfiedBy(v);
      }),
    );
  });

  it('A OR (B AND C) ≡ (A OR B) AND (A OR C)', () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), fc.boolean(), (a, b, c) => {
        const [A, B, C] = [atom(a), atom(b), atom(c)];
        return A.or(B.and(C)).isSatisfiedBy(v) === A.or(B).and(A.or(C)).isSatisfiedBy(v);
      }),
    );
  });
});

describe("De Morgan's laws", () => {
  it('NOT(A AND B) ≡ NOT(A) OR NOT(B)', () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), (a, b) => {
        const [A, B] = [atom(a), atom(b)];
        return A.and(B).not().isSatisfiedBy(v) === A.not().or(B.not()).isSatisfiedBy(v);
      }),
    );
  });

  it('NOT(A OR B) ≡ NOT(A) AND NOT(B)', () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), (a, b) => {
        const [A, B] = [atom(a), atom(b)];
        return A.or(B).not().isSatisfiedBy(v) === A.not().and(B.not()).isSatisfiedBy(v);
      }),
    );
  });
});

// ─── Operator equivalences ────────────────────────────────────────────────────

describe('IMPLIES equivalences', () => {
  it('A IMPLIES B ≡ NOT(A) OR B', () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), (a, b) => {
        const [A, B] = [atom(a), atom(b)];
        return A.implies(B).isSatisfiedBy(v) === A.not().or(B).isSatisfiedBy(v);
      }),
    );
  });

  it('contrapositive: A IMPLIES B ≡ NOT(B) IMPLIES NOT(A)', () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), (a, b) => {
        const [A, B] = [atom(a), atom(b)];
        return A.implies(B).isSatisfiedBy(v) === B.not().implies(A.not()).isSatisfiedBy(v);
      }),
    );
  });

  it('hypothetical syllogism: A=>B, B=>C implies A=>C', () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), fc.boolean(), (a, b, c) => {
        const [A, B, C] = [atom(a), atom(b), atom(c)];
        const ab = A.implies(B).isSatisfiedBy(v);
        const bc = B.implies(C).isSatisfiedBy(v);
        const ac = A.implies(C).isSatisfiedBy(v);
        // if A=>B and B=>C hold, then A=>C must hold
        return !(ab && bc) || ac;
      }),
    );
  });
});

describe('PREVENTS equivalences', () => {
  it('A PREVENTS B ≡ NOT(A AND B)', () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), (a, b) => {
        const [A, B] = [atom(a), atom(b)];
        return A.prevents(B).isSatisfiedBy(v) === A.and(B).not().isSatisfiedBy(v);
      }),
    );
  });

  it('A PREVENTS B ≡ B PREVENTS A (NAND is symmetric)', () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), (a, b) => {
        const [A, B] = [atom(a), atom(b)];
        return A.prevents(B).isSatisfiedBy(v) === B.prevents(A).isSatisfiedBy(v);
      }),
    );
  });
});

// ─── evaluate() consistency ───────────────────────────────────────────────────

describe('evaluate().satisfied always matches isSatisfiedBy()', () => {
  it('holds for NOT', () => {
    fc.assert(
      fc.property(fc.boolean(), a => {
        const A = atom(a);
        const composed = A.not();
        return composed.evaluate(v).satisfied === composed.isSatisfiedBy(v);
      }),
    );
  });

  it('holds for AND', () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), (a, b) => {
        const composed = atom(a).and(atom(b));
        return composed.evaluate(v).satisfied === composed.isSatisfiedBy(v);
      }),
    );
  });

  it('holds for OR', () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), (a, b) => {
        const composed = atom(a).or(atom(b));
        return composed.evaluate(v).satisfied === composed.isSatisfiedBy(v);
      }),
    );
  });

  it('holds for IMPLIES', () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), (a, b) => {
        const composed = atom(a).implies(atom(b));
        return composed.evaluate(v).satisfied === composed.isSatisfiedBy(v);
      }),
    );
  });

  it('holds for PREVENTS', () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), (a, b) => {
        const composed = atom(a).prevents(atom(b));
        return composed.evaluate(v).satisfied === composed.isSatisfiedBy(v);
      }),
    );
  });

  it('holds for deeply nested compositions', () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), fc.boolean(), fc.boolean(), (a, b, c, d) => {
        const composed = atom(a).and(atom(b)).or(atom(c).not()).implies(atom(d));
        return composed.evaluate(v).satisfied === composed.isSatisfiedBy(v);
      }),
    );
  });
});

describe('AND evaluate() always returns both children', () => {
  it('always has 2 children regardless of left value', () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), (a, b) => {
        const result = atom(a).and(atom(b)).evaluate(v);
        return result.children?.length === 2;
      }),
    );
  });
});

describe('OR evaluate() always returns both children', () => {
  it('always has 2 children regardless of left value', () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), (a, b) => {
        const result = atom(a).or(atom(b)).evaluate(v);
        return result.children?.length === 2;
      }),
    );
  });
});

// ─── Collection combinator properties ────────────────────────────────────────

type Box = { val: boolean };
type Ctx = { items: Box[] };

const valRule = rule<Box>(x => x.val, 'val');
const toCtx = (bools: boolean[]): Ctx => ({ items: bools.map(val => ({ val })) });

describe('someOf properties', () => {
  const someVal = valRule.someOf<Ctx>(c => c.items);

  it('someOf ≡ items.some()', () => {
    fc.assert(
      fc.property(fc.array(fc.boolean()), bools => {
        return someVal.isSatisfiedBy(toCtx(bools)) === bools.some(Boolean);
      }),
    );
  });

  it('someOf evaluate().satisfied matches isSatisfiedBy()', () => {
    fc.assert(
      fc.property(fc.array(fc.boolean()), bools => {
        const ctx = toCtx(bools);
        return someVal.evaluate(ctx).satisfied === someVal.isSatisfiedBy(ctx);
      }),
    );
  });

  it('evaluate() has one child per item', () => {
    fc.assert(
      fc.property(fc.array(fc.boolean()), bools => {
        return someVal.evaluate(toCtx(bools)).children?.length === bools.length;
      }),
    );
  });

  it('each child satisfied matches the item value', () => {
    fc.assert(
      fc.property(fc.array(fc.boolean()), bools => {
        const children = someVal.evaluate(toCtx(bools)).children ?? [];
        return children.every((child, i) => child.satisfied === bools[i]);
      }),
    );
  });

  it('someOf ≡ NOT(noneOf)', () => {
    const noneVal = valRule.noneOf<Ctx>(c => c.items);
    fc.assert(
      fc.property(fc.array(fc.boolean()), bools => {
        const ctx = toCtx(bools);
        return someVal.isSatisfiedBy(ctx) === !noneVal.isSatisfiedBy(ctx);
      }),
    );
  });
});

describe('allOf properties', () => {
  const allVal = valRule.allOf<Ctx>(c => c.items);

  it('allOf ≡ items.every()', () => {
    fc.assert(
      fc.property(fc.array(fc.boolean()), bools => {
        return allVal.isSatisfiedBy(toCtx(bools)) === bools.every(Boolean);
      }),
    );
  });

  it('allOf evaluate().satisfied matches isSatisfiedBy()', () => {
    fc.assert(
      fc.property(fc.array(fc.boolean()), bools => {
        const ctx = toCtx(bools);
        return allVal.evaluate(ctx).satisfied === allVal.isSatisfiedBy(ctx);
      }),
    );
  });

  it('evaluate() has one child per item', () => {
    fc.assert(
      fc.property(fc.array(fc.boolean()), bools => {
        return allVal.evaluate(toCtx(bools)).children?.length === bools.length;
      }),
    );
  });

  it('allOf ≡ NOT(someOf(NOT(rule)))', () => {
    fc.assert(
      fc.property(fc.array(fc.boolean()), bools => {
        const ctx = toCtx(bools);
        const someNotVal = valRule.not().someOf<Ctx>(c => c.items);
        return allVal.isSatisfiedBy(ctx) === !someNotVal.isSatisfiedBy(ctx);
      }),
    );
  });
});

describe('noneOf properties', () => {
  const noneVal = valRule.noneOf<Ctx>(c => c.items);

  it('noneOf ≡ !items.some()', () => {
    fc.assert(
      fc.property(fc.array(fc.boolean()), bools => {
        return noneVal.isSatisfiedBy(toCtx(bools)) === !bools.some(Boolean);
      }),
    );
  });

  it('noneOf evaluate().satisfied matches isSatisfiedBy()', () => {
    fc.assert(
      fc.property(fc.array(fc.boolean()), bools => {
        const ctx = toCtx(bools);
        return noneVal.evaluate(ctx).satisfied === noneVal.isSatisfiedBy(ctx);
      }),
    );
  });

  it('evaluate() has one child per item', () => {
    fc.assert(
      fc.property(fc.array(fc.boolean()), bools => {
        return noneVal.evaluate(toCtx(bools)).children?.length === bools.length;
      }),
    );
  });

  it('noneOf ≡ allOf(NOT(rule))', () => {
    fc.assert(
      fc.property(fc.array(fc.boolean()), bools => {
        const ctx = toCtx(bools);
        const allNotVal = valRule.not().allOf<Ctx>(c => c.items);
        return noneVal.isSatisfiedBy(ctx) === allNotVal.isSatisfiedBy(ctx);
      }),
    );
  });
});

describe('.on() projection properties', () => {
  type Wrapper = { inner: Box };

  it('on() produces same result as applying rule directly to the projected value', () => {
    fc.assert(
      fc.property(fc.boolean(), b => {
        const wrapper: Wrapper = { inner: { val: b } };
        const projected = valRule.on<Wrapper>(w => w.inner);
        return projected.isSatisfiedBy(wrapper) === valRule.isSatisfiedBy(wrapper.inner);
      }),
    );
  });

  it('on() evaluate().satisfied matches isSatisfiedBy()', () => {
    fc.assert(
      fc.property(fc.boolean(), b => {
        const wrapper: Wrapper = { inner: { val: b } };
        const projected = valRule.on<Wrapper>(w => w.inner);
        return projected.evaluate(wrapper).satisfied === projected.isSatisfiedBy(wrapper);
      }),
    );
  });
});

// ─── Variadic operator properties ────────────────────────────────────────────

describe('all() properties', () => {
  it('all(A, B) ≡ A.and(B)', () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), (a, b) => {
        const [A, B] = [atom(a), atom(b)];
        return all(A, B).isSatisfiedBy(v) === A.and(B).isSatisfiedBy(v);
      }),
    );
  });

  it('all(A, B, C) ≡ A.and(B).and(C)', () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), fc.boolean(), (a, b, c) => {
        const [A, B, C] = [atom(a), atom(b), atom(c)];
        return all(A, B, C).isSatisfiedBy(v) === A.and(B).and(C).isSatisfiedBy(v);
      }),
    );
  });

  it('evaluate().satisfied matches isSatisfiedBy()', () => {
    fc.assert(
      fc.property(fc.array(fc.boolean(), { minLength: 1, maxLength: 5 }), bools => {
        const rules = bools.map(atom);
        const composed = all(...rules);
        return composed.evaluate(v).satisfied === composed.isSatisfiedBy(v);
      }),
    );
  });

  it('evaluate() has one child per rule', () => {
    fc.assert(
      fc.property(fc.array(fc.boolean(), { minLength: 1, maxLength: 5 }), bools => {
        const rules = bools.map(atom);
        return all(...rules).evaluate(v).children?.length === bools.length;
      }),
    );
  });

  it('each child satisfied matches the corresponding rule', () => {
    fc.assert(
      fc.property(fc.array(fc.boolean(), { minLength: 1, maxLength: 5 }), bools => {
        const rules = bools.map(atom);
        const children = all(...rules).evaluate(v).children ?? [];
        return children.every((child, i) => child.satisfied === bools[i]);
      }),
    );
  });
});

describe('any() properties', () => {
  it('any(A, B) ≡ A.or(B)', () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), (a, b) => {
        const [A, B] = [atom(a), atom(b)];
        return any(A, B).isSatisfiedBy(v) === A.or(B).isSatisfiedBy(v);
      }),
    );
  });

  it('any(A, B, C) ≡ A.or(B).or(C)', () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), fc.boolean(), (a, b, c) => {
        const [A, B, C] = [atom(a), atom(b), atom(c)];
        return any(A, B, C).isSatisfiedBy(v) === A.or(B).or(C).isSatisfiedBy(v);
      }),
    );
  });

  it('evaluate().satisfied matches isSatisfiedBy()', () => {
    fc.assert(
      fc.property(fc.array(fc.boolean(), { minLength: 1, maxLength: 5 }), bools => {
        const rules = bools.map(atom);
        const composed = any(...rules);
        return composed.evaluate(v).satisfied === composed.isSatisfiedBy(v);
      }),
    );
  });

  it('evaluate() has one child per rule', () => {
    fc.assert(
      fc.property(fc.array(fc.boolean(), { minLength: 1, maxLength: 5 }), bools => {
        const rules = bools.map(atom);
        return any(...rules).evaluate(v).children?.length === bools.length;
      }),
    );
  });

  it('each child satisfied matches the corresponding rule', () => {
    fc.assert(
      fc.property(fc.array(fc.boolean(), { minLength: 1, maxLength: 5 }), bools => {
        const rules = bools.map(atom);
        const children = any(...rules).evaluate(v).children ?? [];
        return children.every((child, i) => child.satisfied === bools[i]);
      }),
    );
  });

  it('any ≡ NOT(all(NOT(rules)))', () => {
    fc.assert(
      fc.property(fc.array(fc.boolean(), { minLength: 1, maxLength: 5 }), bools => {
        const rules = bools.map(atom);
        const notRules = rules.map(r => r.not());
        return any(...rules).isSatisfiedBy(v) === !all(...notRules).isSatisfiedBy(v);
      }),
    );
  });
});
