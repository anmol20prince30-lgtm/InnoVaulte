'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.resolve(__dirname, '..', 'index.html'), 'utf8');

function sourceBetween(start, end) {
  const from = html.indexOf(start);
  const to = html.indexOf(end, from);
  assert.notEqual(from, -1, `Could not find source marker: ${start}`);
  assert.notEqual(to, -1, `Could not find source marker: ${end}`);
  return html.slice(from, to);
}

const simulateSource = sourceBetween('function simulate(idea, sc) {', '\nfunction unitEconomics(idea) {');
const evidenceSource = sourceBetween('function evidenceScore(idea, mkt, base, unit) {', '\nfunction analyze(idea) {');

const simulate = new Function(simulateSource + '\nreturn simulate;')();
const evidenceScore = new Function('flatTasks', evidenceSource + '\nreturn evidenceScore;')(() => []);

function scenario(growth) {
  return { price: 1, cost: 1, cust: 1, churn: 1, growth };
}

function testIdea(growthPct) {
  return {
    finance: {
      horizon: 2,
      priceOneTime: 0,
      priceMonthly: 0,
      cogsOneTime: 0,
      costServiceMonthly: 0,
      cac: 0,
      churnPct: 0,
      growthPct,
      newCustomersM1: 10
    },
    costMonthly: 0,
    costInitial: 0,
    costMarketing: 0
  };
}

const decliningIdea = testIdea(-20);
const pessimisticDecline = simulate(decliningIdea, scenario(0.5)).rows[1].nw;
const baseDecline = simulate(decliningIdea, scenario(1)).rows[1].nw;
const optimisticDecline = simulate(decliningIdea, scenario(1.3)).rows[1].nw;
assert.ok(pessimisticDecline < baseDecline, 'Pessimistic scenario must deepen a negative growth rate.');
assert.ok(optimisticDecline > baseDecline, 'Optimistic scenario must soften a negative growth rate.');

const growingIdea = testIdea(20);
assert.ok(
  simulate(growingIdea, scenario(0.5)).rows[1].nw < simulate(growingIdea, scenario(1.3)).rows[1].nw,
  'Scenario ordering for positive growth must remain pessimistic < optimistic.'
);

const score = evidenceScore(
  { finance: { cac: 0 }, competitors: [], checklist: [] },
  { sample: 0, rate: 0 },
  { breakEven: 1 },
  { ltvCac: null }
);
const financialPart = score.parts.find(part => part[0] === 'Financial viability');
assert.ok(financialPart, 'Financial viability score component must exist.');
assert.equal(financialPart[1], 0, 'Zero CAC must receive zero financial-evidence points.');

console.log('Financial model regression tests passed (negative growth, positive growth, zero-CAC evidence).');
