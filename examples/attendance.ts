import { rule, all, unmet } from '../src/index.js';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Person {
  name: string;
  age: number;
}

interface Show {
  name: string;
  minimumAge: number;
}

interface AttendanceContext {
  show: Show;
  attendees: Person[];
}

// ─── Atomic rules ─────────────────────────────────────────────────────────────

const isAdult = rule<Person>(p => p.age >= 18, 'IsAdult');
const isChild = rule<Person>(p => p.age < 12,  'IsChild');

// ─── Compose against the attendance context ───────────────────────────────────

// At least one attendee is under 12
const groupIncludesChild = isChild.someOf<AttendanceContext>(ctx => ctx.attendees);

// At least one attendee is an adult
const groupIncludesAdult = isAdult.someOf<AttendanceContext>(ctx => ctx.attendees);

// Every attendee clears the show's own age restriction
const everyoneMeetsMinimumAge = rule<AttendanceContext>(
  ctx => ctx.attendees.every(a => a.age >= ctx.show.minimumAge),
  'EveryoneMeetsMinimumAge'
);

// Policy: if any child is attending, an adult must also be attending, and the
// show's minimum age applies to everyone regardless.
const attendancePolicy = all(
  groupIncludesChild.implies(groupIncludesAdult),
  everyoneMeetsMinimumAge,
);

// ─── Explaining a refusal ─────────────────────────────────────────────────────

// The reason comes from the evaluation tree rather than being hard-coded, so it
// stays correct as the policy above changes. Labels are the keys.
const messages: Record<string, string> = {
  IsAdult:                 'an adult must accompany any child attending',
  EveryoneMeetsMinimumAge: 'every attendee must meet the age rating for this show',
};

function refusalReasons(ctx: AttendanceContext): string[] {
  const reasons = unmet(attendancePolicy.evaluate(ctx))
    .map(u => messages[u.label] ?? `${u.label} was ${u.actual}`);
  return [...new Set(reasons)];
}

// ─── Run ──────────────────────────────────────────────────────────────────────

const alice: Person = { name: 'Alice', age: 35 };
const bob: Person   = { name: 'Bob',   age: 9  };
const carol: Person = { name: 'Carol', age: 8  };
const dan: Person   = { name: 'Dan',   age: 14 };

const show: Show = { name: 'The Nutcracker', minimumAge: 5 };

const scenarios: Array<{ label: string; attendees: Person[] }> = [
  { label: 'Adult only',               attendees: [alice] },
  { label: 'Child with adult',         attendees: [bob, alice] },
  { label: 'Two children, no adult',   attendees: [bob, carol] },
  { label: 'Child with teenager (14)', attendees: [bob, dan] },
  { label: 'Two children with adult',  attendees: [bob, carol, alice] },
];

console.log(`${show.name} — minimum age ${show.minimumAge}`);

for (const { label, attendees } of scenarios) {
  const ctx: AttendanceContext = { show, attendees };
  const result = attendancePolicy.evaluate(ctx);
  const names = attendees.map(a => `${a.name} (${a.age})`).join(', ');

  console.log(`\n${label}: [${names}]`);
  console.log(`  Allowed: ${result.satisfied}`);
  for (const reason of refusalReasons(ctx)) {
    console.log(`  Reason: ${reason}`);
  }
}

// A show nobody in the group is old enough for, to show a second reason
const rated15: Show = { name: 'Late Night Revue', minimumAge: 15 };
const ctx: AttendanceContext = { show: rated15, attendees: [bob, carol] };
console.log(`\n${rated15.name} — minimum age ${rated15.minimumAge}`);
console.log(`\nTwo children, no adult: [Bob (9), Carol (8)]`);
console.log(`  Allowed: ${attendancePolicy.isSatisfiedBy(ctx)}`);
for (const reason of refusalReasons(ctx)) {
  console.log(`  Reason: ${reason}`);
}
