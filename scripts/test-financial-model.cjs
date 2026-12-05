'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.resolve(__dirname,'..','assets/js/02-app-core.js'),'utf8');
function between(a,b){const x=source.indexOf(a),y=source.indexOf(b,x);assert.notEqual(x,-1,'Missing '+a);assert.notEqual(y,-1,'Missing '+b);return source.slice(x,y);}
const simulate=new Function(between('function simulate(idea, sc) {','\\nfunction unitEconomics(idea) {')+'\\nreturn simulate;')();
const scoreFn=new Function('flatTasks',between('function evidenceScore(idea, mkt, base, unit) {','\\nfunction analyze(idea) {')+'\\nreturn evidenceScore;')(()=>[]);
const scenario=g=>({price:1,cost:1,cust:1,churn:1,growth:g});
const idea=g=>({finance:{horizon:2,priceOneTime:0,priceMonthly:0,cogsOneTime:0,costServiceMonthly:0,cac:0,churnPct:0,growthPct:g,newCustomersM1:10},costMonthly:0,costInitial:0,costMarketing:0});
const d=idea(-20),p=simulate(d,scenario(.5)).rows[1].nw,b=simulate(d,scenario(1)).rows[1].nw,o=simulate(d,scenario(1.3)).rows[1].nw;
assert.ok(p<b,'Pessimistic scenario must deepen negative growth');assert.ok(o>b,'Optimistic scenario must soften negative growth');
assert.ok(simulate(idea(20),scenario(.5)).rows[1].nw<simulate(idea(20),scenario(1.3)).rows[1].nw,'Positive growth scenario order');
const result=scoreFn({finance:{cac:0},competitors:[],checklist:[]},{sample:0,rate:0},{breakEven:1},{ltvCac:null});
const part=result.parts.find(x=>x[0]==='Financial viability');assert.ok(part);assert.equal(part[1],0,'Zero CAC must receive zero evidence points');
console.log('Financial model regression tests passed.');
