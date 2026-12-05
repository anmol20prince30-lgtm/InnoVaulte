'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.resolve(__dirname, '..', 'assets/js/02-app-core.js'), 'utf8');
function between(start, end) {
  const from = source.indexOf(start);
  const to = source.indexOf(end, from);
  assert.notEqual(from, -1, 'Missing source marker: ' + start);
  assert.notEqual(to, -1, 'Missing source marker: ' + end);
  return source.slice(from, to);
}
const simulate = new Function(between('function simulate(idea, sc) {', '\nfunction unitEconomics(idea) {') + '\nreturn simulate;')();
const evidenceScore = new Function('flatTasks', between('function evidenceScore(idea, mkt, base, unit) {', '\nfunction analyze(idea) {') + '\nreturn evidenceScore;')(() => []);
const scenario = growth => ({ price: 1, cost: 1, cust: 1, churn: 1, growth });
const idea = growthPct => ({ finance: { horizon: 2, priceOneTime: 0, priceMonthly: 0, cogsOneTime: 0, costServiceMonthly: 0, cac: 0, churnPct: 0, growthPct, newCustomersM1: 10 }, costMonthly: 0, costInitial: 0, costMarketing: 0 });
const declining = idea(-20);
const pessimistic = simulate(declining, scenario(0.5)).rows[1].nw;
const base = simulate(declining, scenario(1)).rows[1].nw;
const optimistic = simulate(declining, scenario(1.3)).rows[1].nw;
assert.ok(pessimistic < base, 'Pessimistic scenario must deepen negative growth.');
assert.ok(optimistic > base, 'Optimistic scenario must soften negative growth.');
assert.ok(simulate(idea(20), scenario(0.5)).rows[1].nw < simulate(idea(20), scenario(1.3)).rows[1].nw, 'Positive growth scenario ordering must remain correct.');
const result = evidenceScore({ finance: { cac: 0 }, competitors: [], checklist: [] }, { sample: 0, rate: 0 }, { breakEven: 1 }, { ltvCac: null });
const financialPart = result.parts.find(part => part[0] === 'Financial viability');
assert.ok(financialPart, 'Financial viability score component must exist.');
assert.equal(financialPart[1], 0, 'Zero CAC must receive zero financial-evidence points.');
console.log('Financial model regression tests passed.');
