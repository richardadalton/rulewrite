import { rule, all } from '../src/index.js';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Customer {
  age: number;
  emailVerified: boolean;
  creditLimit: number;
  country: string;
}

interface Product {
  price: number;
  inStock: boolean;
  availableCountries: string[];
  requiresPrescription: boolean;
}

type CheckoutContext = { customer: Customer; product: Product };

// ─── Atomic rules ─────────────────────────────────────────────────────────────

const isAdult          = rule<Customer>(c => c.age >= 18,             'IsAdult');
const isEmailVerified  = rule<Customer>(c => c.emailVerified,         'IsEmailVerified');

const isInStock        = rule<Product>(p => p.inStock,                'IsInStock');
const requiresPrescription = rule<Product>(p => p.requiresPrescription, 'RequiresPrescription');

// ─── Cross-type rules (written against the context) ───────────────────────────

const isAvailableInCountry = rule<CheckoutContext>(
  ctx => ctx.product.availableCountries.includes(ctx.customer.country),
  'AvailableInCountry'
);

const isWithinCreditLimit = rule<CheckoutContext>(
  ctx => ctx.product.price <= ctx.customer.creditLimit,
  'WithinCreditLimit'
);


// ─── Compose the checkout policy ─────────────────────────────────────────────

const customerIsAdult          = isAdult.on((ctx: CheckoutContext) => ctx.customer, 'customer');
const customerIsEmailVerified  = isEmailVerified.on((ctx: CheckoutContext) => ctx.customer, 'customer');
const productIsInStock         = isInStock.on((ctx: CheckoutContext) => ctx.product, 'product');
const productNeedsPrescription = requiresPrescription.on((ctx: CheckoutContext) => ctx.product, 'product');

// Each condition stays a rule of its own, and the conditional relationship
// between them is expressed with an operator rather than buried inside a
// predicate — so the evaluation tree shows which half of it failed.
const hasPrescriptionIfRequired = productNeedsPrescription.implies(customerIsAdult);

const canCheckout = all(
  customerIsAdult,
  customerIsEmailVerified,
  productIsInStock,
  isAvailableInCountry,
  isWithinCreditLimit,
  hasPrescriptionIfRequired,
);

// ─── Run ──────────────────────────────────────────────────────────────────────

const customer: Customer = {
  age: 25,
  emailVerified: true,
  creditLimit: 500,
  country: 'IE',
};

const youngCustomer: Customer = {
  age: 17,
  emailVerified: true,
  creditLimit: 500,
  country: 'IE',
};

const product: Product = {
  price: 120,
  inStock: true,
  availableCountries: ['IE', 'GB'],
  requiresPrescription: false,
};

const ctx: CheckoutContext = { customer, product };
const failingCtx: CheckoutContext = { customer: youngCustomer, product };

console.log('=== Passing case (age 25) ===');
console.log('Can checkout:', canCheckout.isSatisfiedBy(ctx));
console.dir(canCheckout.evaluate(ctx), { depth: null });

console.log('\n=== Failing case (age 17) ===');
console.log('Can checkout:', canCheckout.isSatisfiedBy(failingCtx));
console.dir(canCheckout.evaluate(failingCtx), { depth: null });
