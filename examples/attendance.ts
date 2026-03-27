import { rule } from '../src/index.js';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Person {
  name: string;
  age: number;
}

interface Show {
  name: string;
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

// Policy: if any child is attending, an adult must also be attending
const attendancePolicy = groupIncludesChild.implies(groupIncludesAdult);

// ─── Run ──────────────────────────────────────────────────────────────────────

const alice: Person = { name: 'Alice', age: 35 };
const bob: Person   = { name: 'Bob',   age: 9  };
const carol: Person = { name: 'Carol', age: 8  };
const dan: Person   = { name: 'Dan',   age: 14 };

const show: Show = { name: 'The Nutcracker' };

const scenarios: Array<{ label: string; attendees: Person[] }> = [
  { label: 'Adult only',                   attendees: [alice] },
  { label: 'Child with adult',             attendees: [bob, alice] },
  { label: 'Two children, no adult',       attendees: [bob, carol] },
  { label: 'Child with teenager (14)',     attendees: [bob, dan] },
  { label: 'Two children with adult',      attendees: [bob, carol, alice] },
];

for (const { label, attendees } of scenarios) {
  const ctx: AttendanceContext = { show, attendees };
  const result = attendancePolicy.evaluate(ctx);
  const names = attendees.map(a => `${a.name} (${a.age})`).join(', ');
  console.log(`\n${label}: [${names}]`);
  console.log(`  Allowed: ${result.satisfied}`);
  if (!result.satisfied) {
    console.log(`  Reason: a child is attending but no adult is present`);
  }
}
