(function(){
'use strict';
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const PROFILE_KEY='innovault_user_profile_v1';
const MODE_KEY='innovault_experience_mode_v1';
const allowedProfiles=['Student','Founder','Industry Professional'];
const profileDetails={
 Student:{title:'College Student',short:'Build projects, develop skills, and discover scholarships, internships and hackathons.',intro:'Start with a project, explore student opportunities, and build skills step by step.',homeIntro:'Turn classroom learning into a project, build practical skills, and discover scholarships and internships—one manageable step at a time.',heroButton:'Build a student project',heroTab:'projects',heroIcon:'fa-hammer',order:['projects','opportunities','skills','calculators','action-planner','research','challenges','mentor','team','dashboard']},
 Founder:{title:'Startup Founder',short:'Develop an idea, understand customers, test the market, estimate costs and plan the next step.',intro:'Start with the customer problem, test your assumptions, and estimate the cost of your next experiment.',homeIntro:'Develop your startup idea by understanding customers, checking assumptions, estimating costs, and choosing a practical next experiment.',heroButton:'Test my startup idea',heroTab:'research',heroIcon:'fa-magnifying-glass-chart',order:['research','calculators','action-planner','projects','mentor','opportunities','skills','team','challenges','dashboard']},
 'Industry Professional':{title:'Company / Industry Professional',short:'Document real-world problems, define challenges, organize solutions and plan project work.',intro:'Capture an operational problem, define a useful outcome, and organize the team’s next steps.',homeIntro:'Capture a real operational problem, describe the result that would help, and organize work toward a practical solution.',heroButton:'Capture an industry challenge',heroTab:'challenges',heroIcon:'fa-industry',order:['challenges','projects','team','research','calculators','action-planner','skills','opportunities','mentor','dashboard']}
};
let syncingProfile=false;
function readJSON(key){try{return JSON.parse(localStorage.getItem(ivScopedStorageKey(key))||'null')}catch{return null}}
function validProfile(p){return allowedProfiles.includes(p)}
function addProfileUI(){
 const homeHero=$('#app-main section[aria-label="About InnoVault"]');
 if(homeHero&&!$('#iv-home-persona-panel')){
  const homePanel=document.createElement('section');homePanel.id='iv-home-persona-panel';homePanel.className='glass-panel rounded-2xl p-4 sm:p-5';homePanel.setAttribute('aria-labelledby','iv-home-persona-title');
  homePanel.innerHTML='<div class="iv-persona-top"><div><h3 class="iv-persona-heading" id="iv-home-persona-title">Choose your starting path <span class="font-normal text-slate-400">(optional)</span></h3><p class="iv-persona-copy">Tell InnoVault what best describes you. We will recommend a useful next step; no features are removed.</p></div><span class="tool-pill">First visit setup</span></div><div class="iv-persona-grid" id="iv-home-persona-cards"><button type="button" class="iv-persona-card" data-iv-home-persona="Student" aria-pressed="false"><span class="iv-persona-icon"><i class="fa-solid fa-graduation-cap" aria-hidden="true"></i></span><span><strong>College Student</strong><span>Projects, skills, portfolio and opportunities.</span></span></button><button type="button" class="iv-persona-card" data-iv-home-persona="Founder" aria-pressed="false"><span class="iv-persona-icon"><i class="fa-solid fa-lightbulb" aria-hidden="true"></i></span><span><strong>Startup Founder</strong><span>Customer problems, market tests and costs.</span></span></button><button type="button" class="iv-persona-card" data-iv-home-persona="Industry Professional" aria-pressed="false"><span class="iv-persona-icon"><i class="fa-solid fa-industry" aria-hidden="true"></i></span><span><strong>Company / Industry Professional</strong><span>Real-world problems, outcomes and project work.</span></span></button></div><div class="iv-persona-foot"><p class="iv-persona-status">You can change this choice later from Explore &amp; Tools.</p><button type="button" id="iv-home-persona-default" class="iv-persona-action">Continue with the default view</button></div>';
  homeHero.insertAdjacentElement('afterend',homePanel);
 }
 const welcome=$('#tools-panel-welcome'),shortcuts=$('#iv-explore-shortcuts');
 if(welcome&&shortcuts&&!$('#iv-persona-panel')){
  const panel=document.createElement('section');panel.id='iv-persona-panel';panel.setAttribute('aria-labelledby','iv-persona-heading');
  panel.innerHTML='<div class="iv-persona-top"><div><h4 class="iv-persona-heading" id="iv-persona-heading">Choose your starting path <span class="font-normal text-slate-400">(optional)</span></h4><p class="iv-persona-copy">Pick the role closest to you. InnoVault will move the most relevant starting points to the top; every tool stays available.</p></div><span class="tool-pill">Personalise your workspace</span></div><div class="iv-persona-grid" id="iv-persona-cards"><button type="button" class="iv-persona-card" data-iv-persona="Student" aria-pressed="false"><span class="iv-persona-icon"><i class="fa-solid fa-graduation-cap" aria-hidden="true"></i></span><span><strong>College Student</strong><span>Build projects, grow skills and find scholarships, internships and hackathons.</span></span></button><button type="button" class="iv-persona-card" data-iv-persona="Founder" aria-pressed="false"><span class="iv-persona-icon"><i class="fa-solid fa-lightbulb" aria-hidden="true"></i></span><span><strong>Startup Founder</strong><span>Test an idea, learn about customers, plan experiments and estimate costs.</span></span></button><button type="button" class="iv-persona-card" data-iv-persona="Industry Professional" aria-pressed="false"><span class="iv-persona-icon"><i class="fa-solid fa-industry" aria-hidden="true"></i></span><span><strong>Company / Industry Professional</strong><span>Capture work problems, define outcomes and organize project tasks.</span></span></button></div><div class="iv-persona-foot"><p id="iv-persona-status" class="iv-persona-status" role="status" aria-live="polite">Default view: student-friendly starting points. Choosing a profile is optional.</p><div class="flex flex-wrap gap-2"><button type="button" id="iv-persona-default" class="iv-persona-action">Use student-friendly default</button><button type="button" id="iv-persona-change" class="iv-persona-action" hidden>Change profile</button></div></div><p id="iv-explore-persona-hint" class="iv-beginner-tip">All tools remain available; your profile only changes recommendations.</p>';
  shortcuts.parentNode.insertBefore(panel,shortcuts);
 }
 const guidance=$('#tools-profile-guidance');
 if(guidance&&!$('#iv-experience-mode')){
  const mode=document.createElement('div');mode.className='iv-experience-mode';mode.id='iv-experience-mode';
  mode.innerHTML='<div><p class="iv-mode-title">How much detail would you like?</p><p class="iv-mode-description">Beginner mode keeps optional details tucked away. Switch to Advanced to open the full controls without deleting anything.</p><p id="iv-mode-status" class="tool-note mt-1" role="status" aria-live="polite">Beginner mode is the default.</p></div><div class="iv-mode-options" role="group" aria-label="Choose tool detail level"><button type="button" class="iv-mode-button" data-iv-mode="beginner" aria-pressed="true">Beginner</button><button type="button" class="iv-mode-button" data-iv-mode="advanced" aria-pressed="false">Advanced</button></div>';
  guidance.insertAdjacentElement('afterend',mode);
 }
}
function sortExploreCards(profile){
 const host=$('#iv-explore-shortcuts'),detail=profileDetails[profile];if(!host||!detail)return;
 const cards=$$('[data-explore-target]',host),rank=new Map(detail.order.map((id,i)=>[id,i]));
 cards.sort((a,b)=>(rank.get(a.dataset.exploreTarget)??999)-(rank.get(b.dataset.exploreTarget)??999));cards.forEach(c=>host.appendChild(c));
 const h=$('#iv-explore-persona-hint');if(h)h.textContent=detail.intro+' Advanced tools remain available under “Browse all tools”.';
}
function updatePersonaUI(profile,remembered){
 const panel=$('#iv-persona-panel'),grid=$('#iv-persona-cards'),status=$('#iv-persona-status'),change=$('#iv-persona-change'),def=$('#iv-persona-default');
 const det=profileDetails[profile]||profileDetails.Student;
 $$('[data-iv-persona],[data-iv-home-persona]').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.ivPersona||b.dataset.ivHomePersona)===profile)));
 const homePanel=$('#iv-home-persona-panel');if(homePanel)homePanel.hidden=!!remembered;
 const title=$('#iv-explore-persona-hint');
 if(status)status.textContent=remembered?'Selected profile: '+det.title+'. You can change it at any time.':'Default view: student-friendly starting points. Choosing a profile is optional.';
 if(grid)grid.hidden=!!remembered;
 if(change)change.hidden=!remembered;
 if(def)def.hidden=!!remembered;
 if(panel)panel.dataset.selectedProfile=profile;
 const h3=$('#tools-panel-welcome .iv-welcome-hero h3');if(h3)h3.textContent='What would you like to do today?';
 const heroCopy=$('#tools-panel-welcome .iv-welcome-hero .iv-welcome-illustration')?.previousElementSibling?.querySelector('p.max-w-2xl');
 if(heroCopy)heroCopy.textContent=det.intro+' Choose a starting point below; every advanced feature remains available.';
 const mainCopy=$('#app-main .iv-hero-sub');if(mainCopy)mainCopy.textContent=det.homeIntro||det.intro;
 const homeAction=$('#iv-home-recommendation');if(homeAction){homeAction.dataset.ivOpenTab=det.heroTab;homeAction.innerHTML='<i class="fa-solid '+det.heroIcon+' mr-2 text-indigo-300" aria-hidden="true"></i>'+det.heroButton;}
 const profileSelect=$('#tools-profile');if(profileSelect&&profileSelect.value!==profile){syncingProfile=true;profileSelect.value=profile;profileSelect.dispatchEvent(new Event('change',{bubbles:true}));syncingProfile=false;}
 sortExploreCards(profile);
}
function setProfile(profile,remembered=true){
 if(!validProfile(profile))profile='Student';
 let stored=true;
 if(remembered){try{localStorage.setItem(ivScopedStorageKey(PROFILE_KEY),profile)}catch{stored=false}}
 updatePersonaUI(profile,remembered);
 const status=$('#iv-persona-status');
 if(remembered&&!stored&&status)status.textContent='Profile selected for this visit, but browser storage is blocked so it could not be remembered.';
}
function setMode(mode,save=true){
 mode=mode==='advanced'?'advanced':'beginner';
 document.body.classList.toggle('iv-beginner-mode',mode==='beginner');
 document.body.classList.toggle('iv-advanced-mode',mode==='advanced');
 $$('[data-iv-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.ivMode===mode)));
 const status=$('#iv-mode-status');if(status)status.textContent=mode==='beginner'?'Beginner mode is on. Optional details are grouped under “More options”; required fields stay visible.':'Advanced mode is on. Detailed fields and advanced sections are opened; all existing calculations and records remain unchanged.';
 const details=$$('details.iv-auto-advanced,details.iv-advanced-settings,details.iv-advanced-filters');
 details.forEach(d=>{d.open=mode==='advanced'});
 if(save){try{localStorage.setItem(ivScopedStorageKey(MODE_KEY),mode)}catch{if(status)status.textContent+=' This browser could not remember the preference.'}}
 const calcButton=$('[data-iv-calc-target="'+(mode==='advanced'?'all':'budget')+'"]');if(calcButton)calcButton.click();
}

// Optional fields that are useful later but should not dominate a beginner's first screen.
const ADVANCED_FIELDS=new Set([
 'tp-branch','tp-difficulty','tp-status','tp-deadline','tp-components','tp-docs','tp-github','tp-demo',
 'to-link','to-source-url','to-status','to-branch','to-location','to-mode','to-pay','to-difficulty','to-verified','to-verification','to-reminder','to-eligibility','to-documents','to-private-notes',
 'tc-skills','tc-difficulty','tc-duration','tc-location','tc-status','tc-url','tc-solution-url',
 'tvw-project','tvw-segment','tvw-assumptions','tvw-questions','tvw-status',
 'tint-project','tint-date','tint-source',
 'tcmp-project','tcmp-verified','tcmp-features','tcmp-limitations','tcmp-source',
 'ta-project','ta-status','ta-evidence','ta-confidence',
 'tr-date','tr-wtp','tr-source','tm-expertise','tm-org','tm-link',
 'form-skills','form-target-market','form-monetization','form-source-link','form-tags',
 'pf-solution','pf-who','pf-place','pf-impact','pf-workaround','pf-severity','pf-name','pf-role'
]);
function moveAdvancedFieldsIntoDetails(){
 $$('.iv-wizard-step').forEach(step=>{
  const fields=$(':scope > .tool-grid',step);if(!fields)return;
  const wrappers=$$(':scope > *',fields),move=[];
  wrappers.forEach(w=>{
   if(w.classList.contains('iv-wizard-choice-grid'))return;
   const controls=$$('input,select,textarea',w).filter(el=>el.id&&el.type!=='hidden'&&el.type!=='file');
   if(controls.length&&controls.every(el=>ADVANCED_FIELDS.has(el.id)))move.push(w);
  });
  if(!move.length)return;
  const details=document.createElement('details');details.className='iv-advanced-settings iv-auto-advanced';
  const summary=document.createElement('summary');summary.innerHTML='<i class="fa-solid fa-sliders" aria-hidden="true"></i> More options <span class="tool-note">Optional details · skip if you are not sure yet</span>';
  const grid=document.createElement('div');grid.className='tool-grid';
  details.append(summary,grid);fields.insertAdjacentElement('afterend',details);
  move.forEach(w=>{w.dataset.ivAdvancedField='true';grid.appendChild(w)});
 });
}
const HELP={
 'form-title':{help:'Choose a short name that helps you recognise the idea. It can be a working title.',example:'Example only: Low-cost machine maintenance reminder for small workshops.',prompts:['What problem does the idea address?','Can you say the idea in a few words?']},
 'form-description':{help:'Describe the problem first, then explain how your idea might help. Separate facts from guesses.',example:'Example only: Small workshops can miss early warning signs. A sensor and simple dashboard might help them review machine readings.',prompts:['Who has the problem?','How do they handle it today?','How might your idea help?']},
 'form-target-market':{help:'Describe the people or organisations most likely to experience the problem or use the solution.',example:'Example only: Independent workshops with 5–20 machines.',prompts:['Who would use it first?','Where could you reach them?']},
 'form-skills':{help:'List skills you already have or may need to learn. Unknown skills can stay blank.',example:'Example only: Basic electronics, data logging, user interviews.',prompts:['What must you learn to build a small test?','What can you do already?']},
 'form-cost-initial':{help:'Estimate one-time setup or prototype expenses in Indian rupees. A rough estimate is fine.',example:'Example only: ₹2,500 for a prototype board and basic components.',prompts:['What needs to be bought once?','What can you borrow or reuse?']},
 'form-cost-monthly':{help:'Estimate recurring monthly expenses, not one-time purchases.',example:'Example only: ₹500 per month for hosting or service costs.',prompts:['What will cost money every month?','Which costs are still unknown?']},
 'form-cost-marketing':{help:'Estimate one-time launch or initial promotion costs. Leave at zero if not relevant yet.',example:'Example only: ₹1,000 for a small trial poster or launch page.',prompts:['How will first users hear about it?','What free channels could you try first?']},
 'form-source-link':{help:'Add a source, GitHub repository or public reference that you have actually checked.',example:'Example only: https://example.com — replace this with a real source you trust.',prompts:['Does this link support the idea?','Is the information current?']},
 'pf-title':{help:'Summarise the problem in one line. Describe the issue, not a product you want to sell.',example:'Example only: Small workshops cannot easily spot machine issues before downtime.',prompts:['What goes wrong?','Who notices the problem?']},
 'pf-industry':{help:'Choose the industry where this problem occurs most often.',example:'Example only: Manufacturing / workshop operations.',prompts:['Where does this problem usually happen?','Which industry is most affected?']},
 'pf-desc':{help:'Explain what happens and why it matters. Aim for at least a couple of specific sentences.',example:'Example only: A machine can develop unusual vibration, but staff may not notice it until production slows. The workshop then loses time arranging an unexpected repair.',prompts:['When does it happen?','How often?','What is the impact on work, time or cost?']},
 'pf-solution':{help:'Optional: describe a possible improvement. Mark it as an idea rather than a proven result.',example:'Example only: A basic sensor log could help staff review unusual readings.',prompts:['What might reduce the problem?','What would need testing first?']},
 'pf-who':{help:'Describe a group of people or role rather than naming a private individual.',example:'Example only: Small workshop owners and maintenance staff.',prompts:['Who experiences this problem most often?','Who handles it today?']},
 'pf-place':{help:'Add a broad location only when it matters. Do not enter a home address or private location.',example:'Example only: Small industrial areas in Assam.',prompts:['Is it tied to a region or type of workplace?']},
 'pf-impact':{help:'Describe the cost in time, effort, quality, safety or money. A rough description is enough.',example:'Example only: Unexpected downtime can delay orders and increase repair costs.',prompts:['What is lost when it happens?','Can the impact be observed or measured?']},
 'pf-workaround':{help:'Describe how people solve or avoid the problem today, even if the current method is inconvenient.',example:'Example only: Staff inspect machines on a fixed schedule and rely on operator reports.',prompts:['What do they do now?','What is missing from the current approach?']},
 'tp-objective':{help:'Describe what is difficult, expensive, slow, unsafe or inconvenient—and what you want your project to improve.',example:'Small college laboratories find it difficult to monitor equipment health regularly.',prompts:['Who experiences the problem?','What is difficult today?','What would your project improve?']},
 'tp-milestones':{help:'List a few small steps you can complete one at a time.',example:'1) Sketch the design  2) Build a small prototype  3) Test it and note changes.',prompts:['What is the smallest first step?','What can you build or test next?','How will you show that it works?']},
 'tp-budget':{help:'Enter an approximate amount in rupees. You can update it later.',example:'₹2,000 for basic prototype materials.',prompts:['What materials or services might cost money?','What can you reuse or borrow?']},
 'to-description':{help:'Summarise what the opportunity offers using information from the official notice.',example:'Example only: A six-week learning programme with weekly mentor sessions.',prompts:['What can a participant do?','Who can apply?','What benefit or outcome is described in the official source?']},
 'tc-description':{help:'Describe what is difficult, expensive, slow, unsafe or inconvenient in the real world.',example:'Small workshops may find it difficult to notice equipment issues before a machine stops.',prompts:['Who faces the problem?','When does it happen?','Why does it matter?']},
 'tc-outcome':{help:'Describe a result that someone could see, test or measure.',example:'Example only: A simple maintenance checklist that helps staff record issues consistently.',prompts:['What should improve?','How could someone check the result?']},
 'tvw-problem':{help:'Describe the customer’s problem before proposing a solution.',example:'Small college laboratories find it difficult to monitor equipment health regularly.',prompts:['Who is affected?','What do they do today?','What is difficult or costly about it?']},
 'tvw-target':{help:'Name the kind of person or organisation that experiences the problem and might use your solution.',example:'Small manufacturing businesses that need affordable machine monitoring.',prompts:['Who has this problem most often?','Where do they work or study?','Who would use the solution?']},
 'tvw-solution':{help:'Describe your current idea in simple words. It is fine if the idea is still rough.',example:'Example only: A low-cost sensor and dashboard that flags unusual machine readings.',prompts:['What might you build or change?','How would it help?','What is still unknown?']},
 'tvw-next':{help:'Choose one small action you can complete soon to learn something useful.',example:'Example only: Ask three potential users how they currently handle this problem.',prompts:['Who could you speak to?','What can you observe or test?','What question do you need answered next?']},
 'tr-pain':{help:'Record what you actually observed. Keep assumptions separate from real feedback.',example:'Example only: A participant said updating inventory records takes too much time.',prompts:['What did the person do or say?','What evidence supports this note?','What is still uncertain?']},
 'tr-notes':{help:'Capture the method, limitations and anything you still do not know.',example:'Example only: Notes are from one informal conversation and may not represent other users.',prompts:['How was the information collected?','What could bias the result?','What should be checked next?']},
 'ta-assumption':{help:'An assumption is something you think may be true but have not confirmed yet.',example:'Example only: Small workshop owners may value a simple maintenance reminder.',prompts:['What must be true for this idea to work?','What could make it false?']},
 'ta-why':{help:'Explain why this assumption matters to the project.',example:'Example only: If users do not see value in reminders, they may not use the product.',prompts:['What decision depends on this?','What happens if the assumption is wrong?']},
 'ta-success':{help:'Decide in advance what result would count as useful evidence.',example:'Example only: Several interviewees independently describe the same recurring problem.',prompts:['What would support the assumption?','What would challenge it?','What result will you record?']},
 'tint-questions':{help:'Ask about past behaviour instead of asking people to praise your idea.',example:'Example only: “Can you walk me through the last time this problem happened?”',prompts:['What happened the last time?','How do you handle it now?','What does it cost in time or effort?']},
 'tint-feedback':{help:'Capture a short, anonymised summary. Only record details you have consent to use.',example:'Example only: The participant currently checks a paper log once each week.',prompts:['What did they say or do?','What did you learn?','Which detail should remain anonymous?']},
 'tint-pain':{help:'Record the difficulty the interviewee described, not what you hoped to hear.',example:'Example only: The current process requires repeated manual entry.',prompts:['What is the main frustration?','How often does it occur?','What do they do to work around it?']},
 'tm-notes':{help:'Write a draft note or collaboration idea. Saving it will not send a message.',example:'Example only: Ask whether they would be open to sharing general advice about CAD projects.',prompts:['Why are you reaching out?','What specific advice would help?','What is a respectful next step?']}
};
const SKIP_FIELDS=new Set(['form-success-rate','form-risk-level','form-cost-initial','form-cost-monthly','form-cost-marketing','form-skills','form-target-market','form-monetization','form-source-link','form-tags','pf-solution','pf-who','pf-place','pf-impact','pf-workaround','pf-name','pf-role','tp-branch','tp-budget','tp-deadline','tp-skills','tp-components','to-organizer','to-open-date','to-deadline','to-source-url','to-eligibility','to-benefits','tc-industry','tc-outcome','tc-organizer','tc-deadline','tvw-segment','tvw-solution','tvw-assumptions','tvw-questions','tr-sample','tr-wtp','tr-source','ta-evidence','ta-confidence','tm-expertise','tm-org','tm-link','tcmp-pricing','tcmp-source','tint-source','iv-team-project']);
function wrapperFor(el){let p=el.parentElement;while(p&&p.parentElement){if(p.parentElement.classList?.contains('tool-grid')||p.parentElement.classList?.contains('iv-wizard-advanced-grid'))return p;p=p.parentElement}return el.parentElement}
function attachFieldHelp(){
 const forms=$$('form[id^="tool-"],#iv-team-form,#idea-form,#prob-form');
 forms.forEach(form=>{
  $$('input[id],select[id],textarea[id]',form).forEach(el=>{
   if(el.type==='hidden'||el.type==='file')return;
   const label=$('label[for="'+el.id.replace(/(["\\])/g,'\\$1')+'"]',form);
   if(label&&!$('.iv-field-state',label)){
    const labelText=label.textContent||'';const clearlyRequired=el.required||/\*/.test(labelText)||/required/i.test(labelText);const state=document.createElement('span');state.className='iv-field-state';state.dataset.state=clearlyRequired?'required':'optional';state.textContent=clearlyRequired?'Required':'Optional';label.appendChild(state);
   }
   const wrapper=wrapperFor(el);if(!wrapper)return;
   const help=HELP[el.id];
   if(help&&!wrapper.querySelector('[data-iv-help-for="'+el.id+'"]')){
    const d=document.createElement('details');d.className='iv-field-assist';d.dataset.ivHelpFor=el.id;
    const summary=document.createElement('summary');summary.innerHTML='<i class="fa-regular fa-circle-question" aria-hidden="true"></i> Help me write this';
    const body=document.createElement('div');
    const p=document.createElement('p');p.textContent=help.help;body.appendChild(p);
    if(help.prompts?.length){const ul=document.createElement('ul');help.prompts.forEach(t=>{const li=document.createElement('li');li.textContent=t;ul.appendChild(li)});body.appendChild(ul)}
    if(help.example){const ex=document.createElement('p');ex.className='iv-example-only';const strong=document.createElement('strong');strong.textContent='Example only — do not use it as your own answer unless it truly fits: ';ex.append(strong,document.createTextNode(help.example));body.appendChild(ex)}
    d.append(summary,body);wrapper.appendChild(d);
   }
   if(SKIP_FIELDS.has(el.id)&&!el.required&&['text','url','date','number','email','search','tel','textarea'].includes(el.type==='textarea'?'textarea':el.type)&&!wrapper.querySelector('[data-iv-skip-field="'+el.id+'"]')){
    const b=document.createElement('button');b.type='button';b.className='iv-skip-field';b.dataset.ivSkipField=el.id;b.textContent='Not sure yet — leave blank';b.setAttribute('aria-label','Leave '+(label?.textContent.replace(/Required|Optional/g,'').trim()||el.id)+' blank for now');
    const note=document.createElement('p');note.className='iv-skip-note';note.dataset.ivSkipNote=el.id;note.setAttribute('aria-live','polite');
    wrapper.append(b,note);
   }
  });
 });
 // Give every wizard title a focus target for keyboard and screen-reader navigation.
 $$('.iv-wizard-heading').forEach(h=>h.setAttribute('tabindex','-1'));
}
function init(){
 addProfileUI();
 moveAdvancedFieldsIntoDetails();
 attachFieldHelp();
 const profileSelect=$('#tools-profile');
 const storedProfile=(()=>{try{return localStorage.getItem(ivScopedStorageKey(PROFILE_KEY))}catch{return null}})();
 const oldWorkspace=readJSON('innovault_tools_v1');
 const oldProfile=oldWorkspace?.data?.profile||oldWorkspace?.profile;
 let profile=validProfile(storedProfile)?storedProfile:(validProfile(oldProfile)&&oldProfile!=='Student'?oldProfile:(validProfile(profileSelect?.value)?profileSelect.value:'Student'));
 const remembered=validProfile(storedProfile)||(validProfile(oldProfile)&&oldProfile!=='Student');
 setProfile(profile,remembered);
 $$('[data-iv-persona]').forEach(b=>b.addEventListener('click',()=>setProfile(b.dataset.ivPersona,true)));
 $$('[data-iv-home-persona]').forEach(b=>b.addEventListener('click',()=>setProfile(b.dataset.ivHomePersona,true)));
 $('#iv-home-persona-default')?.addEventListener('click',()=>setProfile('Student',true));
 $('#iv-persona-default')?.addEventListener('click',()=>setProfile('Student',true));
 $('#iv-persona-change')?.addEventListener('click',()=>{const grid=$('#iv-persona-cards');if(grid)grid.hidden=false;const change=$('#iv-persona-change');if(change)change.hidden=true;const def=$('#iv-persona-default');if(def)def.hidden=false;$('#iv-persona-status').textContent='Choose a different profile. Your saved records will not be removed.';$('#iv-persona-cards')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'nearest'});});
 profileSelect?.addEventListener('change',()=>{if(syncingProfile)return;setProfile(profileSelect.value,true)});
 const savedMode=(()=>{try{return localStorage.getItem(ivScopedStorageKey(MODE_KEY))}catch{return null}})();
 setMode(savedMode==='advanced'?'advanced':'beginner',false);
 $$('[data-iv-mode]').forEach(b=>b.addEventListener('click',()=>setMode(b.dataset.ivMode,true)));
 document.addEventListener('click',e=>{
  const skip=e.target.closest('[data-iv-skip-field]');if(skip){const id=skip.dataset.ivSkipField,el=document.getElementById(id);if(!el)return;el.value='';el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));const note=$('[data-iv-skip-note="'+id.replace(/(["\\])/g,'\\$1')+'"]');if(note)note.textContent='Left blank for now. You can fill this in later.';skip.textContent='Skipped for now ✓';return;}
 });
 // Keep mode preference coherent if a tab is changed by the existing navigation controls.
 const toolsModeObserver=()=>{if(document.body.classList.contains('iv-advanced-mode')){$$('details.iv-auto-advanced').forEach(d=>d.open=true)}};
 $('#tools-tabs')?.addEventListener('click',e=>{if(e.target.closest('[data-tool-tab]'))setTimeout(toolsModeObserver,0)});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
