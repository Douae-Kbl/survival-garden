// Run with: node --test tests/
const test = require("node:test");
const assert = require("node:assert");
const S = require("../site/survival.js");
global.window = {};
require("../site/data/garden-data.js");
const { patients, model, curves } = window.GARDEN_DATA;

test("the page predicts the same survival as Python", () => {
  assert.ok(model.examples.length >= 10);
  for (const e of model.examples) {
    const p = patients.find((q) => q.id === e.patientId);
    assert.ok(Math.abs(S.curve(model, p)[36] - e.at36) < 1e-3, `patient ${e.patientId}`);
  }
});

test("curves start at 1 and never go up", () => {
  const c = S.curve(model, patients[0]);
  assert.strictEqual(c[0], 1);
  for (let i = 1; i < c.length; i++) assert.ok(c[i] <= c[i - 1]);
});

test("a patient who left early closes, one with an event goes to seed", () => {
  assert.strictEqual(S.stateAt({ months: 10, event: false }, 9), "blooming");
  assert.strictEqual(S.stateAt({ months: 10, event: false }, 10), "closed");
  assert.strictEqual(S.stateAt({ months: 10, event: true }, 10), "seed");
});

test("step curve is 1 before the first event", () => {
  assert.strictEqual(S.stepAt(curves.all["All patients"], 0), 1);
});
