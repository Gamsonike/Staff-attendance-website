// Demo clock: makes the demo app believe it is 10:52 (Africa/Accra, which is UTC+0) on the most recent weekday,
// so screenshots look the same whenever they are taken (a working morning, not a Sunday night).
// It shifts Date for the demo process only (loaded with `node --require`); the app's files are not changed.
'use strict';
const DEMO_TIME_UTC = { h: 10, m: 52 };

function computeOffset(real = Date.now()) {
  const d = new Date(real); d.setUTCHours(DEMO_TIME_UTC.h, DEMO_TIME_UTC.m, 0, 0);
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() - 1);   // Saturday/Sunday -> Friday
  return d.getTime() - real;
}

function install(offset) {
  const Real = Date;
  if (Real.__demoShifted) return;
  class DemoDate extends Real {
    constructor(...a) { if (a.length === 0) super(Real.now() + offset); else super(...a); }
    static now() { return Real.now() + offset; }
  }
  DemoDate.__demoShifted = true;
  globalThis.Date = DemoDate;
}

// `node --require ./lib/demo-clock.js server.js` with DEMO_OFFSET_MS set
if (process.env.DEMO_OFFSET_MS) install(+process.env.DEMO_OFFSET_MS);

module.exports = { computeOffset, install };
