(function(){
'use strict';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const lsGet=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(ivScopedStorageKey(k)));return v==null?d:v}catch{return d}};
const lsSet=(k,v)=>{try{localStorage.setItem(ivScopedStorageKey(k),JSON.stringify(v));return true}catch{return false}};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const api=()=>window.ivGuidedWizards||{};
const FORM_TAB={'tool-project-form':'projects','tool-opportunity-form':'opportunities','tool-challenge-form':'challenges','tool-validation-workspace-form':'research','tool-interview-form':'research','tool-competitor-form':'research','tool-assumption-form':'research','tool-research-form':'research','tool-mentor-form':'challenges','tool-budget-form':'calculators','tool-budget-expense-form':'calculators','tool-forecast-form':'calculators','iv-team-form':'team'};
function openTab(t){const b=$('#tools-tabs [data-tool-tab="'+t+'"]');const d=$('#iv-browse-tools');if(d)d.open=true;if(b)b.click()}
function goHome(){const b=$('#tools-tabs [data-tool-tab="welcome"]')||$('[data-tool-tab="welcome"]');if(b)b.click();else $('#tools-panel-welcome')?.scrollIntoView()}

/* 1+2+3: Explore landing — continue card, recommendations, groups */
function exploreLanding(){
 const grid=$('#iv-explore-shortcuts');if(!grid||$('#iv-ca-landing'))return;
 const wrap=document.createElement('div');wrap.id='iv-ca-landing';wrap.className='space-y-3';
 wrap.innerHTML='<div id="iv-ca-continue" class="iv-ca-box" hidden></div><div id="iv-ca-recs" class="iv-ca-box"></div><div class="iv-ca-bar" id="iv-ca-groups" role="group" aria-label="Filter starting points by group"></div>';
 grid.parentNode.insertBefore(wrap,grid);
 const G={All:null,Build:['projects','action-planner'],Discover:['opportunities','challenges'],Learn:['skills','mentor'],Research:['research'],Calculate:['calculators'],Collaborate:['team','dashboard']};
 const bar=$('#iv-ca-groups');
 Object.keys(G).forEach(name=>{const b=document.createElement('button');b.type='button';b.className='iv-ca-chip';b.textContent=name==='All'?'View all':name;b.setAttribute('aria-pressed',name==='All'?'true':'false');b.addEventListener('click',()=>{$$('.iv-ca-chip',bar).forEach(x=>x.setAttribute('aria-pressed',String(x===b)));$$('[data-explore-target]',grid).forEach(c=>{c.hidden=G[name]?!G[name].includes(c.dataset.exploreTarget):false})});bar.appendChild(b)});
 renderContinue();renderRecs();
}
function renderContinue(){
 const box=$('#iv-ca-continue');if(!box)return;
 let drafts={};try{drafts=JSON.parse(localStorage.getItem(ivScopedStorageKey('innovault_guided_drafts_v1'))||'{}')||{}}catch{}
 const items=Object.entries(drafts).filter(([id,d])=>FORM_TAB[id]&&d&&d.savedAt).sort((a,b)=>String(b[1].savedAt).localeCompare(String(a[1].savedAt))).slice(0,3);
 if(!items.length){box.hidden=true;return}
 box.hidden=false;
 box.innerHTML='<h4><i class="fa-solid fa-clock-rotate-left mr-2 text-indigo-300" aria-hidden="true"></i>Continue where you left off</h4><p class="tool-note">Unsaved drafts stored only in this browser.</p><div class="iv-ca-row"></div>';
 const row=$('.iv-ca-row',box);
 items.forEach(([id,d])=>{const w=api()[id];const label=(w&&$('.iv-wizard-kicker',w.form.closest('form')||w.form)?.textContent.replace('Guided form · ',''))||id;const b=document.createElement('button');b.type='button';b.className='tool-btn';b.textContent='Resume: '+label+' (step '+((+d.step||0)+1)+')';b.addEventListener('click',()=>{openTab(FORM_TAB[id]);setTimeout(()=>{const x=api()[id];if(x){x.restoreDraft();x.form.scrollIntoView({behavior:reduce()?'auto':'smooth',block:'start'})}},200)});row.appendChild(b)});
}
function renderRecs(){
 const box=$('#iv-ca-recs');if(!box)return;
 const tools=lsGet('innovault_tools_v1',{})||{};const n=k=>Array.isArray(tools[k])?tools[k].length:0;
 const recs=[];
 if(!n('projects'))recs.push(['Start your first project','projects','Track a real build from problem to demo.']);
 if(!n('opportunities'))recs.push(['Save an opportunity to track','opportunities','Scholarships, internships, hackathons.']);
 if(n('projects')&&!n('budgets'))recs.push(['Estimate a project budget','calculators','Know the cost before you build.']);
 if(n('projects')&&!n('research')&&!n('assumptions'))recs.push(['Test one assumption','research','Validate before you invest time.']);
 recs.push(['Plan your next steps','action-planner','Turn goals into small actions.']);
 box.innerHTML='<h4><i class="fa-solid fa-wand-magic-sparkles mr-2 text-pink-300" aria-hidden="true"></i>Suggested for you</h4><p class="tool-note">Simple suggestions based on what you have saved in this browser — not AI-generated.</p><div class="iv-ca-row"></div>';
 recs.slice(0,3).forEach(([t,tab,d])=>{const b=document.createElement('button');b.type='button';b.className='tool-btn';b.title=d;b.textContent=t;b.addEventListener('click',()=>openTab(tab));$('.iv-ca-row',box).appendChild(b)});
}

/* 4: Review step Edit buttons */
function norm(s){return String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'')}
function reviewEdit(){
 Object.entries(api()).forEach(([id,w])=>{
  const box=w.form?.querySelector('[data-iv-review]');if(!box||box.dataset.caEdit)return;box.dataset.caEdit='1';
  const labelStep=[];w.steps.forEach((s,i)=>$$('label[for]',s.el).forEach(l=>labelStep.push([norm(l.textContent),i])));
  const decorate=()=>$$('.iv-review-row',box).forEach(row=>{if($('.iv-review-edit',row))return;const t=norm($('strong',row)?.textContent);const hit=labelStep.find(([k])=>k&&(k===t||k.startsWith(t)||t.startsWith(k)));if(!hit)return;const b=document.createElement('button');b.type='button';b.className='iv-ca-mini iv-review-edit';b.textContent='Edit';b.setAttribute('aria-label','Edit '+($('strong',row)?.textContent||'this field'));b.addEventListener('click',()=>w.show(hit[1],true));row.appendChild(b)});
  new MutationObserver(()=>{if(box.dataset.caBusy)return;box.dataset.caBusy='1';decorate();delete box.dataset.caBusy}).observe(box,{childList:true});decorate();
 });
}

/* 5+6+14: success actions, duplicate-submit guard, unsaved changes */
let dirty=new Set();
function wizardExtras(){
 Object.entries(api()).forEach(([id,w])=>{
  const f=w.form;if(!f||f.dataset.caExtras)return;f.dataset.caExtras='1';
  f.addEventListener('input',e=>{if(e.target.type!=='hidden')dirty.add(id)});
  f.addEventListener('change',e=>{if(e.target.type!=='hidden')dirty.add(id)});
  f.addEventListener('reset',()=>dirty.delete(id));
  $$('[data-iv-wizard-save]',f).forEach(b=>b.addEventListener('click',()=>dirty.delete(id)));
  f.addEventListener('submit',e=>{if(e.defaultPrevented)return;const btn=$('button[type="submit"]',f);if(btn){setTimeout(()=>{btn.disabled=true;setTimeout(()=>{btn.disabled=false},1200)},0)}},false);
  const ok=$('.iv-wizard-success',f);if(ok){
   new MutationObserver(()=>{if(ok.hidden){return}dirty.delete(id);if($('.iv-ca-next',ok))return;const row=document.createElement('span');row.className='iv-ca-row iv-ca-next';
    const mk=(t,fn)=>{const b=document.createElement('button');b.type='button';b.className='iv-ca-mini';b.textContent=t;b.addEventListener('click',fn);row.appendChild(b)};
    mk('Add another',()=>{f.reset();f.scrollIntoView({block:'start',behavior:reduce()?'auto':'smooth'})});
    if(id==='tool-opportunity-form')mk('View my saved opportunities',()=>$('[data-iv-opp-jump="tracker"]')?.click());
    mk('Open dashboard',()=>openTab('dashboard'));mk('Back to start',goHome);
    ok.appendChild(row)}).observe(ok,{attributes:true,attributeFilter:['hidden']});
  }
 });
}
window.addEventListener('beforeunload',e=>{if(dirty.size){e.preventDefault();e.returnValue=''}});
document.addEventListener('click',e=>{const t=e.target.closest('[data-tool-tab],[data-explore-target]');if(!t||!dirty.size)return;},true);

/* 7: Opportunity Hub additions */
function oppHub(){
 const form=$('#tool-opportunity-form');if(!form||form.dataset.caOpp)return;form.dataset.caOpp='1';
 // event date, folded into the saved description so nothing in the data model changes
 const dl=$('#to-deadline');
 if(dl&&!$('#to-event-date')){const wrap=document.createElement('div');wrap.innerHTML='<label class="tool-label" for="to-event-date">Event date (optional)</label><input class="field" id="to-event-date" type="date"><p class="tool-note">Saved as a line in the description.</p>';dl.parentElement.after(wrap);
  form.addEventListener('submit',e=>{const v=$('#to-event-date')?.value,d=$('#to-description');if(v&&d&&!/Event date:/.test(d.value))d.value=(d.value?d.value+'\n':'')+'Event date: '+v},true);
  form.addEventListener('reset',()=>setTimeout(()=>{const x=$('#to-event-date');if(x)x.value=''},0))}
 // mode choice cards
 const mode=$('#to-mode');
 if(mode&&!$('#iv-ca-mode')){const g=document.createElement('div');g.id='iv-ca-mode';g.className='iv-ca-row';g.setAttribute('role','group');g.setAttribute('aria-label','Mode');['Remote','On-site','Hybrid'].forEach(v=>{const b=document.createElement('button');b.type='button';b.className='iv-ca-chip';b.textContent=v;b.setAttribute('aria-pressed','false');b.addEventListener('click',()=>{mode.value=v;mode.dispatchEvent(new Event('change',{bubbles:true}));sync()});g.appendChild(b)});mode.after(g);const sync=()=>$$('.iv-ca-chip',g).forEach(b=>b.setAttribute('aria-pressed',String(b.textContent===mode.value)));mode.addEventListener('change',sync);form.addEventListener('reset',()=>setTimeout(sync,0));sync()}
 // honesty note
 const sub=$('#to-submit');
 if(sub&&!$('#iv-ca-private-note')){const p=document.createElement('p');p.id='iv-ca-private-note';p.className='tool-note';p.innerHTML='<i class="fa-solid fa-lock mr-1" aria-hidden="true"></i><strong class="text-slate-200">Private tracker record.</strong> Saving keeps this in your own browser. Nothing is published publicly; public listings would need moderator verification first.';sub.parentElement.before(p)}
 // explore + saved buttons
 const qs=$('.iv-opp-quickstart .flex.flex-wrap.gap-2:last-child');
 if(qs&&!$('[data-ca-opp-explore]')){const b=document.createElement('button');b.type='button';b.className='tool-btn';b.dataset.caOppExplore='1';b.textContent='Explore official listings';b.addEventListener('click',()=>{const h=$$('#tools-panel-opportunities h4').find(x=>/Official listings/i.test(x.textContent));(h||$('#tool-opportunity-list'))?.scrollIntoView({behavior:reduce()?'auto':'smooth',block:'start'})});qs.prepend(b);const s=document.createElement('button');s.type='button';s.className='tool-btn';s.textContent='Bookmarked only';s.setAttribute('aria-pressed','false');s.addEventListener('click',()=>{const on=s.getAttribute('aria-pressed')!=='true';s.setAttribute('aria-pressed',String(on));s.classList.toggle('tool-btn-primary',on);list.dataset.caOnlyMarked=on?'1':'';decorateCards()});qs.appendChild(s)}
 const list=$('#tool-opportunity-list');if(!list)return;
 const KEY='innovault_ca_bookmarks_v1';
 function decorateCards(){
  const marks=lsGet(KEY,{});
  $$('article',list).forEach(a=>{
   const sel=$('[data-tool-op-status]',a);if(!sel)return;const oid=sel.dataset.toolOpStatus;
   if(!$('.iv-ca-bookmark',a)){
    const host=$('.flex.flex-wrap.gap-2:last-child',a)||a;
    const bm=document.createElement('button');bm.type='button';bm.className='tool-btn iv-ca-bookmark';bm.setAttribute('aria-pressed','false');host.appendChild(bm);
    const dt=document.createElement('button');dt.type='button';dt.className='tool-btn';dt.setAttribute('aria-expanded','false');dt.textContent='View details';host.appendChild(dt);
    a.classList.add('iv-ca-compact');
    dt.addEventListener('click',()=>{const open=a.classList.toggle('iv-ca-compact')===false;dt.setAttribute('aria-expanded',String(open));dt.textContent=open?'Hide details':'View details'});
    bm.addEventListener('click',()=>{const m=lsGet(KEY,{});if(m[oid])delete m[oid];else m[oid]=1;lsSet(KEY,m);decorateCards()});
   }
   const bm=$('.iv-ca-bookmark',a);const on=!!marks[oid];bm.setAttribute('aria-pressed',String(on));bm.innerHTML=on?'<i class="fa-solid fa-bookmark" aria-hidden="true"></i> Bookmarked':'<i class="fa-regular fa-bookmark" aria-hidden="true"></i> Bookmark';
   a.hidden=!!(list.dataset.caOnlyMarked&&!on);
  });
  const empty=$('.iv-ca-empty',list);const any=$$('article',list).some(a=>!a.hidden);
  if(!$$('article',list).length&&!empty){/* handled by observer */}
 }
 let busy=false;
 new MutationObserver(()=>{if(busy)return;busy=true;try{
  if(!$$('article',list).length&&!$('.iv-ca-empty',list)&&!list.textContent.trim()){list.innerHTML='<div class="iv-ca-empty"><svg viewBox="0 0 120 80" aria-hidden="true"><rect x="10" y="20" width="100" height="50" rx="8" fill="none" stroke="#818cf8" stroke-width="3"/><path d="M10 35h100" stroke="#818cf8" stroke-width="3"/><circle cx="60" cy="52" r="7" fill="#f472b6"/></svg>No saved opportunities yet. Pick a type above and add your first one.</div>'}
  decorateCards()}finally{busy=false}}).observe(list,{childList:true});
 decorateCards();
}

/* 8: calculators */
function calcExtras(){
 const grid=$('.iv-calc-guide .grid');if(!grid||$('[data-ca-calc]'))return;
 [['Startup cost','budget','fa-rocket','Opens the project budget & BOM'],['Monthly expenses','runway','fa-receipt','Opens the runway calculator for monthly burn']].forEach(([t,target,ic,note])=>{
  const b=document.createElement('button');b.type='button';b.className='iv-choice-card';b.dataset.caCalc=target;b.innerHTML='<i class="fa-solid '+ic+'" aria-hidden="true"></i><strong>'+t+'</strong>';
  b.addEventListener('click',()=>{$('[data-iv-calc-target="'+target+'"]')?.click();const g=$('#iv-calc-guidance');if(g)g.textContent=note+'. Existing formulas are unchanged.'});
  grid.insertBefore(b,grid.lastElementChild)});
 // glossary
 const guide=$('.iv-calc-guide');
 if(guide&&!$('#iv-glossary')){const d=document.createElement('details');d.id='iv-glossary';d.className='tool-record iv-ca-glossary';d.innerHTML='<summary class="font-bold text-white cursor-pointer">Glossary: startup &amp; finance terms</summary><dl>'+[['TAM / SAM / SOM','Total, serviceable and obtainable market: everyone who could buy, the part you can reach, and the part you can realistically win.'],['LTV','Lifetime value: the total gross profit a customer brings before they leave.'],['CAC','Customer acquisition cost: what you spend on average to win one customer.'],['Churn','The share of customers who stop using or paying in a period.'],['Runway','How many months your cash lasts at the current monthly spending.'],['Contribution margin','Selling price minus variable cost per unit; it pays your fixed costs and then becomes profit.'],['Break-even','The number of sales where total income equals total cost.']].map(([k,v])=>'<dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd>').join('')+'</dl>';guide.after(d)}
}

/* 9: mentor */
function mentorExtras(){
 const host=$('#iv-mentor-shortcuts .grid');if(!host||$('[data-ca-mentor]'))return;
 [['Learn a new skill','technical','fa-book-open'],['Review my progress','next','fa-list-check']].forEach(([t,v,ic])=>{const b=document.createElement('button');b.type='button';b.className='iv-choice-card';b.dataset.caMentor=v;b.innerHTML='<i class="fa-solid '+ic+'" aria-hidden="true"></i><strong>'+t+'</strong>';b.addEventListener('click',()=>{const s=$('#ai-tool-workflow');if(s){s.value=v;s.dispatchEvent(new Event('change',{bubbles:true}))}$$('.iv-choice-card',host).forEach(x=>x.classList.toggle('is-selected',x===b))});host.appendChild(b)});
}

/* 10: team note */
function teamExtras(){
 const w=api()['iv-team-form'];if(!w||$('#iv-ca-team-note'))return;
 const step=w.steps[w.steps.length-1];const p=document.createElement('div');p.id='iv-ca-team-note';p.className='iv-ca-box';
 p.innerHTML='<h4>About roles &amp; access</h4><p class="tool-note">Roles here (Leader, Designer, Developer…) are labels for planning. This workspace lives in your browser: nobody is invited, and there are no secure permissions or shared editing yet.</p>';
 step.el.insertBefore(p,step.el.firstChild);
}

/* 13: skill roadmap flow */
function skillFlow(){
 const panel=$('#tools-panel-skills');if(!panel||$('#iv-ca-skillflow'))return;
 const KEY='innovault_ca_skillflow_v1';const st=lsGet(KEY,{level:'',interest:'',done:{}});
 const levels=['Complete beginner','Some basics','Intermediate'];
 const plans={Electronics:['Learn voltage, current and resistance','Build a circuit on a breadboard','Program a microcontroller to read a sensor','Log data and display it','Design a small enclosure','Demo your device'],Software:['Learn HTML, CSS and JS basics','Build a small static page','Fetch data from an API','Store data in the browser','Deploy it online','Add it to your portfolio'],'AI & Data':['Learn Python basics','Clean a small dataset','Make a simple chart','Train a basic model','Evaluate it honestly','Write up what you learned'],'CAD / Mechanical':['Learn sketching and constraints','Model one simple part','Assemble two parts','Create a drawing','Prototype or print it','Document the design']};
 const box=document.createElement('div');box.id='iv-ca-skillflow';box.className='iv-ca-box space-y-2';
 box.innerHTML='<h4>Build my roadmap</h4><p class="tool-note">Pick your level and interest for a generic starter checklist. It is a template, not a personalised assessment. Progress is stored in this browser.</p><div class="iv-ca-row" data-g="level"></div><div class="iv-ca-row" data-g="interest"></div><div class="iv-ca-progress" aria-hidden="true"><span></span></div><p class="tool-note" data-p></p><ol class="space-y-1" data-list></ol>';
 panel.insertBefore(box,panel.children[1]||null);
 function chips(g,items){const row=$('[data-g="'+g+'"]',box);items.forEach(v=>{const b=document.createElement('button');b.type='button';b.className='iv-ca-chip';b.textContent=v;b.addEventListener('click',()=>{if(st[g]!==v&&g==='interest')st.done={};st[g]=v;lsSet(KEY,st);paint()});row.appendChild(b)})}
 chips('level',levels);chips('interest',Object.keys(plans));
 function paint(){$$('.iv-ca-chip',box).forEach(b=>b.setAttribute('aria-pressed',String(b.textContent===st.level||b.textContent===st.interest)));const list=$('[data-list]',box);list.innerHTML='';const items=plans[st.interest]||[];items.forEach((t,i)=>{const li=document.createElement('li');const id='ca-sk-'+i;li.innerHTML='<label class="flex gap-2 text-sm text-slate-200"><input type="checkbox" id="'+id+'"'+(st.done[i]?' checked':'')+'> <span>'+esc(t)+'</span></label>';$('input',li).addEventListener('change',e=>{st.done[i]=e.target.checked;lsSet(KEY,st);paint()});list.appendChild(li)});const n=items.filter((_,i)=>st.done[i]).length;$('.iv-ca-progress span',box).style.width=items.length?(n/items.length*100)+'%':'0';$('[data-p]',box).textContent=items.length?(n+' of '+items.length+' milestones done'+(st.level?' · level: '+st.level:'')):'Choose an interest to see milestones.'}
 paint();
}

function init(){exploreLanding();oppHub();calcExtras();mentorExtras();skillFlow();setTimeout(()=>{reviewEdit();wizardExtras();teamExtras()},0)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
document.addEventListener('click',e=>{if(e.target.closest('[data-tool-tab],[data-explore-target]'))setTimeout(()=>{renderContinue();renderRecs()},50)});
})();
