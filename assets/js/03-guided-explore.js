(function(){
'use strict';
const $ = (s,root=document)=>root.querySelector(s);
const $$ = (s,root=document)=>Array.from(root.querySelectorAll(s));
const DRAFT_KEY='innovault_guided_drafts_v1';
const draftStore={read(){try{const x=JSON.parse(localStorage.getItem(ivScopedStorageKey(DRAFT_KEY))||'{}');return x&&typeof x==='object'?x:{}}catch{return{}}},write(x){try{localStorage.setItem(ivScopedStorageKey(DRAFT_KEY),JSON.stringify(x));return true}catch{return false}}};
const WIZARDS=[
 {id:'tool-project-form',label:'Student project',steps:[
  {title:'Choose your project type',help:'Start with the kind of work you want to build.',fields:['tp-category','tp-difficulty']},
  {title:'Describe your idea',help:'Give the project a clear name and explain the problem it should solve.',fields:['tp-title','tp-branch','tp-objective']},
  {title:'Plan your milestones',help:'Break the work into small steps that you can test or demonstrate.',fields:['tp-milestones']},
  {title:'Skills and components',help:'Add tools, software, materials or components that may be needed.',fields:['tp-skills','tp-components']},
  {title:'Budget and timeline',help:'These are your estimates. You can update them while the project evolves.',fields:['tp-status','tp-deadline','tp-budget']},
  {title:'Images and useful links',help:'Optional: add a project image, documentation, code or a demo link.',fields:['tp-image','tp-image-file','tp-docs','tp-github','tp-demo']},
  {title:'Review and save',help:'Check the information before saving it to your local workspace.',review:true}
 ]},
 {id:'tool-opportunity-form',label:'Opportunity listing',steps:[
  {title:'Choose the opportunity type',help:'Pick the closest category. You can change it later.',fields:['to-category']},
  {title:'Basic information',help:'Use a title and organizer name from the official announcement.',fields:['to-title','to-organizer','to-link','to-source-url']},
  {title:'Who can apply?',help:'Record eligibility and location details only when you have a source.',fields:['to-education','to-branch','to-location','to-mode','to-difficulty']},
  {title:'Important dates',help:'Verify dates on the organizer’s official page before relying on them.',fields:['to-open-date','to-deadline','to-verified','to-verification','to-reminder']},
  {title:'Describe the opportunity',help:'Explain what is offered and list the eligibility requirements in simple language.',fields:['to-description','to-eligibility']},
  {title:'Benefits and application checklist',help:'Add benefits, required documents and your own private tracking notes.',fields:['to-documents','to-benefits','to-status','to-private-notes']},
  {title:'Review and save',help:'This saves a private tracker record in this browser. It does not publish to the public catalogue.',review:true}
 ]},
 {id:'iv-team-form',label:'Team workspace setup',steps:[
  {title:'Name your workspace',help:'Choose a name that makes this local board easy to recognize.',fields:['iv-team-name','iv-team-purpose']},
  {title:'Connect it to a project',help:'Optional: add a short project label so teammates know what the board is for.',fields:['iv-team-project']},
  {title:'Describe the work',help:'Share the goal and what this workspace will help you organize.',fields:['iv-team-desc']},
  {title:'Review and create',help:'Creates a local workspace in this browser. It does not invite people or enforce secure roles.',review:true}
 ]},
 {id:'tool-challenge-form',label:'Industry challenge',steps:[
  {title:'Name the challenge',help:'Choose a simple title and industry category.',fields:['tc-title','tc-industry']},
  {title:'Explain the problem',help:'Describe what happens, who is affected and why it matters.',fields:['tc-description']},
  {title:'Context and source',help:'Record the organization or source only if you actually know it.',fields:['tc-organizer','tc-url']},
  {title:'Define the expected outcome',help:'What would a useful, testable result look like?',fields:['tc-outcome']},
  {title:'Skills and effort',help:'Estimate the skills, difficulty and time required.',fields:['tc-skills','tc-difficulty','tc-duration']},
  {title:'Participation details',help:'Add a deadline, location and the status of your own work.',fields:['tc-location','tc-deadline','tc-status','tc-solution-url']},
  {title:'Review and save',help:'This is saved as your own local challenge record, not a public industry post.',review:true}
 ]},
 {id:'tool-validation-workspace-form',label:'Market validation workspace',steps:[
  {title:'Choose the project and problem',help:'Link a project if useful and describe the problem in plain language.',fields:['tvw-title','tvw-project','tvw-problem']},
  {title:'Know your customer',help:'Describe the kind of person or organization that experiences the problem.',fields:['tvw-target','tvw-segment']},
  {title:'Solution and assumptions',help:'Write down what you think might work and how you will ask neutral questions.',fields:['tvw-solution','tvw-assumptions','tvw-questions']},
  {title:'Pick the next action',help:'Record your current evidence status and the next small test.',fields:['tvw-status','tvw-next']},
  {title:'Review and save',help:'This creates a local validation workspace. Save evidence separately as it arrives.',review:true}
 ]},
 {id:'tool-interview-form',label:'Customer interview',steps:[
  {title:'Set up the interview',help:'Use an anonymous or group label; avoid storing unnecessary identifying details.',fields:['tint-title','tint-project','tint-date']},
  {title:'Prepare questions',help:'Ask about real past behaviour. Avoid leading people toward your preferred answer.',fields:['tint-questions']},
  {title:'Record anonymized findings',help:'Only save notes if you have consent or have properly anonymized them.',fields:['tint-feedback','tint-pain','tint-notes','tint-source','tint-consent']},
  {title:'Review and save',help:'Confirm the consent/anonymization checkbox before saving.',review:true}
 ]},
 {id:'tool-competitor-form',label:'Competitor research',steps:[
  {title:'Identify the competitor',help:'Name the product or service and use its official site where possible.',fields:['tcmp-name','tcmp-project','tcmp-website']},
  {title:'Customer and offer',help:'Describe the target audience, offer and pricing. Leave unknown details blank.',fields:['tcmp-audience','tcmp-product','tcmp-pricing']},
  {title:'Add evidence',help:'Choose a truthful evidence label and record when you checked the information.',fields:['tcmp-label','tcmp-verified','tcmp-features']},
  {title:'Strengths and differences',help:'Capture limitations, possible gaps and source links without making unsupported claims.',fields:['tcmp-strengths','tcmp-limitations','tcmp-differentiation','tcmp-source']},
  {title:'Review and save',help:'Only label a source verified when you personally checked it.',review:true}
 ]},
 {id:'tool-assumption-form',label:'Assumption test',steps:[
  {title:'State the assumption',help:'Write the claim that must be true for your idea to work.',fields:['ta-assumption','ta-project','ta-status']},
  {title:'Design a small test',help:'Pick a method that can challenge the assumption, not only confirm it.',fields:['ta-why','ta-method']},
  {title:'Define what counts as evidence',help:'Set success criteria and record the actual result later.',fields:['ta-success','ta-evidence','ta-confidence']},
  {title:'Choose a next step',help:'Decide what to do based on the evidence you have now.',fields:['ta-next']},
  {title:'Review and save',help:'Saved confidence is your own rating, not a measured probability.',review:true}
 ]},
 {id:'tool-research-form',label:'Research record',steps:[
  {title:'Label your research record',help:'Use a title and a truthful source/evidence label.',fields:['tr-title','tr-type','tr-label','tr-date','tr-source']},
  {title:'Sample and willingness to pay',help:'Leave these blank or zero when you do not have a measured result.',fields:['tr-sample','tr-wtp']},
  {title:'Findings and limitations',help:'Record what you observed and what is still uncertain.',fields:['tr-pain','tr-notes']},
  {title:'Review and save',help:'This record reflects the evidence you entered; it is not independently verified.',review:true}
 ]},
 {id:'tool-mentor-form',label:'Mentor or collaboration note',steps:[
  {title:'Identify the contact or role',help:'Only store details you know and have a legitimate reason to keep.',fields:['tm-name','tm-expertise','tm-org']},
  {title:'Add a public link or private note',help:'Saving a note does not send a message or create a relationship.',fields:['tm-link','tm-notes']},
  {title:'Review and save privately',help:'This stays in the local workspace unless you export or sync a private snapshot.',review:true}
 ]},
 {id:'idea-form',label:'Startup idea',requiredFields:['form-title','form-category','form-source-type','form-stage','form-priority','form-description'],cancelSelector:'button[data-action="close-modal"]',steps:[
  {title:'Give your idea a name',help:'Start with a short title and where the idea came from. You can change these later.',fields:['form-title','form-category','form-source-type','form-custom-source-text']},
  {title:'Choose your stage and priorities',help:'These are your current estimates, not a promise that the idea will succeed.',fields:['form-stage','form-priority','form-success-rate','form-risk-level']},
  {title:'Explain the problem and customer',help:'Describe the real problem and who experiences it. Unknown details can stay blank.',fields:['form-description','form-target-market','form-monetization']},
  {title:'Plan skills and budget',help:'Use rough estimates if you do not know the exact costs yet.',fields:['form-cost-initial','form-cost-monthly','form-cost-marketing','form-skills']},
  {title:'References and tags',help:'Optional: add a source you have checked and a few useful search tags.',fields:['form-source-link','form-tags']},
  {title:'Review and save',help:'Check your idea before saving it to your existing workspace.',review:true}
 ]},
 {id:'prob-form',label:'Industry problem submission',requiredFields:['pf-title','pf-industry','pf-desc'],minLengths:{'pf-desc':20},cancelSelector:'button[data-action="prob-toggle-form"]',steps:[
  {title:'Summarize the problem',help:'Give the problem a clear title and select the closest industry.',fields:['pf-title','pf-industry']},
  {title:'Describe what happens',help:'Explain when it occurs, how often and who is affected. Stick to details you know.',fields:['pf-desc']},
  {title:'Who is affected today?',help:'Describe the people, place, impact and current workaround without sharing sensitive details.',fields:['pf-who','pf-place','pf-impact','pf-workaround']},
  {title:'Possible solution',help:'A solution is only an idea until tested. It is fine to leave this blank.',fields:['pf-solution']},
  {title:'Severity and optional attribution',help:'Rate the problem and only add a name or role if you are comfortable sharing it.',fields:['pf-severity','pf-name','pf-role']},
  {title:'Review and submit',help:'Review your description before adding it to the local problem board.',review:true}
 ]},
 {id:'tool-budget-form',label:'Create a budget',steps:[
  {title:'Name your budget',help:'Choose a name and the kind of estimate you are making.',fields:['tb-title','tb-mode']},
  {title:'Link a project and add context',help:'Both fields are optional; a simple purpose note can help you understand this budget later.',fields:['tb-project','tb-notes']},
  {title:'Review and save',help:'This saves a budget record in the existing local workspace.',review:true}
 ]},
 {id:'tool-budget-expense-form',label:'Budget expense',steps:[
  {title:'Choose the budget and expense',help:'Select the budget first, then name the item you need to estimate or track.',fields:['te-budget','te-name','te-category','te-custom-category']},
  {title:'Choose cost type and date',help:'Use one-time for a purchase or recurring for costs that repeat.',fields:['te-kind','te-date']},
  {title:'Enter planned and actual amounts',help:'Planned is your estimate. Actual is what you really spent; leave it blank or zero until known.',fields:['te-planned','te-actual','te-notes']},
  {title:'Review and save',help:'Check the amount and selected budget before saving the expense.',review:true}
 ]},
 {id:'tool-forecast-form',label:'Revenue forecast',actionRowSelector:'[data-tool-action="forecast-save"]',validateActionSelector:'[data-tool-action="forecast-save"]',submitViaActionOnly:true,splitArticleGroups:true,steps:[
  {title:'Name your forecast',help:'Give the scenarios a name and optionally connect them to a project.',fields:['forecast-title','forecast-project']},
  {title:'Conservative scenario',help:'A cautious estimate of price, monthly customers, variable cost, fixed cost and growth.',fields:['fc-price','fc-units','fc-variable','fc-fixed','fc-growth']},
  {title:'Realistic scenario',help:'Use the assumptions you currently consider most plausible, and update them as evidence improves.',fields:['fr-price','fr-units','fr-variable','fr-fixed','fr-growth']},
  {title:'Optimistic scenario',help:'Model a more favourable outcome without treating it as guaranteed.',fields:['fo-price','fo-units','fo-variable','fo-fixed','fo-growth']},
  {title:'Review and save scenarios',help:'Review all three scenarios. These are estimates, not financial advice or guaranteed results.',review:true}
 ]}
];
const wizardApi={};
function safeText(x){return String(x??'').replace(/[<>]/g,'').slice(0,1500)}
function fieldLabel(el){const l=el.id?document.querySelector('label[for="'+CSS.escape(el.id)+'"]'):null;return (l?.textContent||el.getAttribute('aria-label')||el.name||el.id||'Field').replace(/\b(?:Required|Optional)\b/g,'').trim().replace(/\s+/g,' ')}
function fieldValue(el){if(el.type==='file'||el.type==='hidden')return '';if(el.id==='tp-image'&&document.getElementById('tp-image-data')?.value)return 'Uploaded project image selected';if(el.type==='checkbox')return el.checked?'Yes':'No';if(el.tagName==='SELECT')return el.selectedOptions[0]?.textContent?.trim()||'Not selected';return String(el.value||'').trim()}
function valuesForDraft(form){const values={};$$('input,select,textarea',form).forEach(el=>{if(!el.id||el.type==='file'||el.type==='hidden')return;values[el.id]=el.type==='checkbox'?{checked:!!el.checked}:String(el.value??'').slice(0,3500)});return values}
function clearDraft(formId){const all=draftStore.read();if(all[formId]){delete all[formId];draftStore.write(all)}}
function makeChoiceGrid(parent,items,selectId){if(!parent||!items?.length)return;const grid=document.createElement('div');grid.className='iv-wizard-choice-grid';items.forEach(item=>{const b=document.createElement('button');b.type='button';b.className='iv-choice-card';b.dataset.ivWizardChoice=item.value;b.innerHTML='<i class="'+item.icon+'" aria-hidden="true"></i><strong>'+item.title+'</strong><span>'+item.desc+'</span>';b.addEventListener('click',()=>{const select=document.getElementById(selectId);if(!select)return;select.value=item.value;select.dispatchEvent(new Event('change',{bubbles:true}));$$('[data-iv-wizard-choice]',grid).forEach(x=>x.classList.toggle('is-selected',x===b));});grid.appendChild(b)});parent.appendChild(grid);const select=document.getElementById(selectId);if(select){const active=$('[data-iv-wizard-choice="'+CSS.escape(select.value)+'"]',grid);if(active)active.classList.add('is-selected')}}
function initWizard(config){
 const form=document.getElementById(config.id);if(!form||form.dataset.ivWizardReady==='1')return;
 let mainGrid=$(':scope > .tool-grid',form);
 const actionRow=Array.from(form.children).find(ch=>ch.querySelector?.('button[type="submit"]')||(config.actionRowSelector&&ch.querySelector?.(config.actionRowSelector)));
 const configuredRequired=new Set(config.requiredFields||[]);
 configuredRequired.forEach(id=>{const el=document.getElementById(id);if(el&&form.contains(el))el.required=true});
 Object.entries(config.minLengths||{}).forEach(([id,len])=>{const el=document.getElementById(id);if(el&&form.contains(el))el.minLength=Number(len)||0});
 // Some legacy forms use their own grid classes instead of .tool-grid. Wrap their
 // field groups temporarily so they can use the same wizard without rewriting form logic.
 if(!mainGrid){
  const groups=Array.from(form.children).filter(ch=>ch!==actionRow&&ch.querySelector?.('input:not([type="hidden"]):not([type="file"]),select,textarea'));
  if(!groups.length)return;
  mainGrid=document.createElement('div');mainGrid.className='tool-grid iv-wizard-generated-grid';
  form.insertBefore(mainGrid,groups[0]);groups.forEach(ch=>mainGrid.appendChild(ch));
 }
 // For the forecast form, each scenario card is its own manageable step.
 if(config.splitArticleGroups){
  const group=Array.from(mainGrid.children).find(ch=>ch.children.length>1&&Array.from(ch.children).every(k=>k.tagName==='ARTICLE'&&k.querySelector('input,select,textarea')));
  if(group){Array.from(group.children).forEach(article=>{article.classList.add('iv-wizard-full-row');mainGrid.insertBefore(article,group)});group.remove()}
 }
 const fieldWrappers=Array.from(mainGrid.children);
 const generatedGrid=mainGrid.classList.contains('iv-wizard-generated-grid');
 if(generatedGrid)fieldWrappers.forEach(wrapper=>wrapper.classList.add('iv-wizard-full-row'));
 const shell=document.createElement('div');shell.className='iv-wizard-shell';shell.dataset.ivWizard=config.id;
 const top=document.createElement('div');top.className='iv-wizard-top';top.innerHTML='<div><p class="iv-wizard-kicker">Guided form · '+config.label.replace(/[<>]/g,'')+'</p><h4 class="iv-wizard-heading"></h4><p class="iv-wizard-help"></p></div><span class="iv-wizard-count" aria-live="polite"></span>';shell.appendChild(top);
 const progress=document.createElement('div');progress.className='iv-wizard-track';progress.setAttribute('role','progressbar');progress.setAttribute('aria-valuemin','1');progress.setAttribute('aria-valuemax',String(config.steps.length));progress.setAttribute('aria-valuenow','1');progress.innerHTML='<span></span>';shell.appendChild(progress);
 const stepWrap=document.createElement('div');stepWrap.className='iv-wizard-step-wrap';shell.appendChild(stepWrap);
 const steps=[];
 config.steps.forEach((step,index)=>{const sec=document.createElement('section');sec.className='iv-wizard-step';sec.dataset.ivStep=String(index);sec.setAttribute('aria-label',step.title);const fields=document.createElement('div');fields.className='tool-grid';sec.appendChild(fields);if(step.review){const rv=document.createElement('div');rv.className='iv-wizard-review';rv.dataset.ivReview='';sec.appendChild(rv)}stepWrap.appendChild(sec);steps.push({el:sec,fields,def:step})});
 const controls=document.createElement('div');controls.className='iv-wizard-controls';controls.innerHTML='<button type="button" class="tool-btn" data-iv-wizard-back>← Back</button><button type="button" class="tool-btn tool-btn-primary" data-iv-wizard-next>Next step →</button><button type="button" class="tool-btn" data-iv-wizard-save>Save draft</button><span class="iv-wizard-status" role="status" aria-live="polite">Your answers stay in this form as you move between steps.</span>';shell.appendChild(controls);
 const error=document.createElement('p');error.className='iv-wizard-error';error.hidden=true;error.setAttribute('role','alert');error.setAttribute('aria-live','assertive');shell.appendChild(error);
 const success=document.createElement('p');success.className='iv-wizard-success';success.hidden=true;success.textContent='Saved successfully. You can start another record or continue editing your workspace.';form.insertBefore(success,mainGrid);
 form.insertBefore(shell,mainGrid);
 const fieldToStep=new Map();config.steps.forEach((st,si)=>{for(const id of (st.fields||[]))fieldToStep.set(id,si)});
 fieldWrappers.forEach(wrapper=>{const controlsIn=Array.from(wrapper.querySelectorAll('input,select,textarea')).filter(el=>el.type!=='hidden');const firstMapped=controlsIn.find(el=>fieldToStep.has(el.id));let target=firstMapped?fieldToStep.get(firstMapped.id):config.steps.length-2;if(target>=config.steps.length-1)target=config.steps.length-2;steps[Math.max(0,target)].fields.appendChild(wrapper)});
 mainGrid.remove();if(actionRow)steps[steps.length-1].el.appendChild(actionRow);
 let current=0;const heading=$('.iv-wizard-heading',top),help=$('.iv-wizard-help',top),count=$('.iv-wizard-count',top),bar=$('span',progress),back=$('[data-iv-wizard-back]',controls),next=$('[data-iv-wizard-next]',controls),save=$('[data-iv-wizard-save]',controls),status=$('.iv-wizard-status',controls);
 const reviewBox=steps[steps.length-1].el.querySelector('[data-iv-review]');
 function updateReview(){if(!reviewBox)return;const rows=[];const ids=new Set(config.steps.flatMap(s=>s.fields||[]));ids.forEach(id=>{const el=document.getElementById(id);if(!el)return;const value=fieldValue(el);rows.push({label:fieldLabel(el),value:value||'Not provided'})});reviewBox.innerHTML='';rows.forEach(r=>{const row=document.createElement('div');row.className='iv-review-row';const b=document.createElement('strong'),v=document.createElement('span');b.textContent=r.label;v.textContent=r.value;row.append(b,v);reviewBox.appendChild(row)});if(!rows.length)reviewBox.textContent='No fields to review.'}
 function show(index,focus=false){current=Math.max(0,Math.min(index,steps.length-1));steps.forEach((s,i)=>{s.el.hidden=i!==current;s.el.setAttribute('aria-hidden',String(i!==current))});heading.textContent=steps[current].def.title;help.textContent=steps[current].def.help||'';count.textContent='Step '+(current+1)+' of '+steps.length;bar.style.width=((current+1)/steps.length*100)+'%';progress.setAttribute('aria-valuenow',String(current+1));back.disabled=current===0;back.classList.toggle('opacity-50',current===0);next.hidden=current===steps.length-1;save.textContent='Save draft';error.hidden=true;updateReview();if(focus)heading.focus?.({preventScroll:true});}
 function isRequired(el){return el.required||configuredRequired.has(el.id)||(config.id==='idea-form'&&el.id==='form-custom-source-text'&&isCustomSource($('#form-source-type')?.value||''))}
 function invalidControl(index){return $$('input,select,textarea',steps[index].el).find(el=>{
  if(el.type==='hidden'||el.type==='file')return false;
  const blank=el.type==='checkbox'?!el.checked:!String(el.value||'').trim();
  return (isRequired(el)&&blank)||(!blank&&typeof el.checkValidity==='function'&&!el.checkValidity());
 })||null}
 function validateStep(index){
  const els=$$('input,select,textarea',steps[index].el).filter(el=>el.type!=='hidden'&&el.type!=='file');
  for(const el of els){
   const blank=el.type==='checkbox'?!el.checked:!String(el.value||'').trim();
   if(isRequired(el)&&blank){error.textContent='Please complete “'+fieldLabel(el)+'” before continuing.';error.hidden=false;if(!steps[index].el.hidden)el.focus({preventScroll:false});return false}
   const minLength=Number(config.minLengths?.[el.id]||el.minLength||0);
   if(!blank&&minLength>0&&String(el.value||'').trim().length<minLength){error.textContent='Please add a little more detail to “'+fieldLabel(el)+'” (at least '+minLength+' characters).';error.hidden=false;if(!steps[index].el.hidden)el.focus();return false}
   if(!blank&&typeof el.checkValidity==='function'&&!el.checkValidity()){
    error.textContent='Please check “'+fieldLabel(el)+'”. For a web address, include https://; for numbers, use an allowed value.';
    error.hidden=false;if(!steps[index].el.hidden)el.focus();return false;
   }
  }
  error.hidden=true;return true;
 }
 function showValidationStep(index){const message=error.textContent||'Please check the highlighted information before continuing.';show(index,true);error.textContent=message;error.hidden=false;const el=invalidControl(index);if(el)el.focus({preventScroll:false});}
 function saveDraft(){const all=draftStore.read();all[config.id]={values:valuesForDraft(form),step:current,savedAt:new Date().toISOString()};if(!draftStore.write(all)){status.textContent='Could not save a draft. Browser storage may be full or disabled.';return}status.textContent='Draft saved in this browser · '+new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'});save.textContent='Draft saved ✓';success.hidden=true}
 back.addEventListener('click',()=>show(current-1,true));next.addEventListener('click',()=>{if(!validateStep(current))return;show(current+1,true)});save.addEventListener('click',saveDraft);
 if(config.cancelSelector&&actionRow){const originalCancel=$(config.cancelSelector,actionRow);if(originalCancel){const visibleCancel=originalCancel.cloneNode(true);visibleCancel.removeAttribute('id');visibleCancel.dataset.ivWizardCancelClone='1';controls.insertBefore(visibleCancel,status);originalCancel.remove();}}
 if(config.validateActionSelector&&actionRow){const action=$(config.validateActionSelector,actionRow);action?.addEventListener('click',event=>{for(let i=0;i<steps.length-1;i++){if(!validateStep(i)){event.preventDefault();event.stopImmediatePropagation();showValidationStep(i);return false}}});}
 form.addEventListener('input',()=>{success.hidden=true;if(status)status.textContent='Changes stay in this form. Use “Save draft” to keep an unfinished form for later.'});
 form.addEventListener('change',()=>{success.hidden=true;updateReview()});
 form.addEventListener('reset',()=>{
  if(config.id==='idea-form'&&window.ivOpeningIdeaForm){success.hidden=true;return}
  clearDraft(config.id);setTimeout(()=>{show(0);status.textContent='Form cleared. You can start a new record.';success.hidden=true},0)
 });
 form.addEventListener('submit',e=>{
  if(config.submitViaActionOnly){e.preventDefault();e.stopImmediatePropagation();return false}
  for(let i=0;i<steps.length-1;i++){
   if(!validateStep(i)){e.preventDefault();e.stopImmediatePropagation();showValidationStep(i);return false}
  }
  if(!validateStep(steps.length-1)){e.preventDefault();e.stopImmediatePropagation();showValidationStep(steps.length-1);return false}
  const before=String($$('input,textarea',form).find(el=>isRequired(el)&&el.type!=='hidden')?.value||'').trim();
  setTimeout(()=>{const after=String($$('input,textarea',form).find(el=>isRequired(el)&&el.type!=='hidden')?.value||'').trim();const hidden=!!($('input[type="hidden"]',form)?.value);if(before&&!after&&!hidden){success.hidden=false;status.textContent='Saved. You can start another record.';success.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'nearest'});clearDraft(config.id)}},0);
 },true);
 function hydrateDraft(stored){
  if(!stored||!stored.values||typeof stored.values!=='object')return false;
  Object.entries(stored.values).forEach(([id,value])=>{const el=document.getElementById(id);if(!el||!form.contains(el))return;if(el.type==='checkbox'&&value&&typeof value==='object')el.checked=!!value.checked;else if(typeof value==='string'&&el.type!=='file'&&el.type!=='hidden')el.value=value});
  current=Math.min(Math.max(0,Number(stored.step)||0),steps.length-1);status.textContent='Unsaved draft restored from this browser. Review it before saving.';show(current);return true;
 }
 function getDraft(){const stored=draftStore.read()[config.id];return stored?JSON.parse(JSON.stringify(stored)):null}
 function restoreDraft(stored){return hydrateDraft(stored||getDraft())}
 function clearSavedDraft(){clearDraft(config.id);status.textContent='Saved draft removed from this browser.'}
 hydrateDraft(draftStore.read()[config.id]);
 form.dataset.ivWizardReady='1';wizardApi[config.id]={show,saveDraft,steps,form,getDraft,restoreDraft,clearSavedDraft};show(current);
 if(config.id==='tool-project-form')makeChoiceGrid($('[data-iv-step="0"] .tool-grid',shell),[
  {value:'Software / Web',title:'Software / Web',desc:'Website or app',icon:'fa-solid fa-code'},
  {value:'AI & Data',title:'AI & Data',desc:'Models and analytics',icon:'fa-solid fa-brain'},
  {value:'Mechanical / Manufacturing',title:'Mechanical / CAD',desc:'Design and make',icon:'fa-solid fa-gears'},
  {value:'Electronics / IoT',title:'Electronics / IoT',desc:'Circuits and sensors',icon:'fa-solid fa-microchip'},
  {value:'Energy / Sustainability',title:'Energy',desc:'Efficiency and climate',icon:'fa-solid fa-leaf'},
  {value:'Entrepreneurship',title:'Startup idea',desc:'Test a business',icon:'fa-solid fa-rocket'}],'tp-category');
 if(config.id==='tool-opportunity-form')makeChoiceGrid($('[data-iv-step="0"] .tool-grid',shell),[
  {value:'Scholarship',title:'Scholarship',desc:'Study support',icon:'fa-solid fa-graduation-cap'},
  {value:'Internship',title:'Internship',desc:'Work experience',icon:'fa-solid fa-briefcase'},
  {value:'Hackathon',title:'Hackathon',desc:'Build with others',icon:'fa-solid fa-code'},
  {value:'Student Competition',title:'Competition',desc:'Showcase work',icon:'fa-solid fa-trophy'},
  {value:'Research / Project',title:'Research',desc:'Explore a question',icon:'fa-solid fa-flask'},
  {value:'Grant / Funding',title:'Startup funding',desc:'Grant or support',icon:'fa-solid fa-coins'},
  {value:'Fellowship',title:'Fellowship',desc:'Structured learning',icon:'fa-solid fa-users'},
  {value:'Other',title:'Other',desc:'Another opportunity',icon:'fa-solid fa-ellipsis'}],'to-category');
}
WIZARDS.forEach(initWizard);
// Adapt project-builder wording to its selected type while preserving the saved data structure.
(function(){
 const select=$('#tp-category');if(!select)return;
 const label=$('label[for="tp-components"]'),input=$('#tp-components'),skillsLabel=$('label[for="tp-skills"]');
 function adapt(){const v=select.value||'';if(label&&input){
  if(v==='Software / Web'){label.textContent='Technology stack / packages (optional)';input.placeholder='e.g. HTML, CSS, JavaScript, API or framework';}
  else if(v==='AI & Data'){label.textContent='Data, tools or model resources (optional)';input.placeholder='e.g. Python, dataset, API or model library';}
  else if(v==='Electronics / IoT'){label.textContent='Components / sensors (optional)';input.placeholder='e.g. ESP32, current sensor, wires, enclosure';}
  else if(v==='Mechanical / Manufacturing'){label.textContent='Materials / machines / tooling (optional)';input.placeholder='e.g. CAD software, aluminium sheet, 3D printer';}
  else {label.textContent='Components / materials (optional)';input.placeholder='List any tools, materials or components you may need';}
 }
 if(skillsLabel)skillsLabel.textContent=(v==='Mechanical / Manufacturing'?'CAD, process or engineering skills':v==='Electronics / IoT'?'Electronics / embedded skills':v==='Software / Web'?'Programming / web skills':v==='AI & Data'?'AI / data skills':'Skills to learn')+' (optional)';
 }
 select.addEventListener('change',adapt);adapt();
})();
window.ivGuidedWizards=wizardApi;

// Landing cards route into the original tool tabs; the old navigation remains in a disclosure.
const browse=$('#iv-browse-tools');
$('#iv-explore-shortcuts')?.addEventListener('click',e=>{const card=e.target.closest('[data-explore-target]');if(!card)return;const target=card.dataset.exploreTarget;const tab=$('#tools-tabs [data-tool-tab="'+CSS.escape(target)+'"]');if(!tab)return;if(browse)browse.open=true;tab.click();if(target==='opportunities')setTimeout(()=>$('#to-title')?.focus({preventScroll:true}),150);const panel=$('[data-tool-panel="'+CSS.escape(target)+'"]');panel?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});});
$('#iv-explore-search')?.addEventListener('input',e=>{const q=e.target.value.trim().toLowerCase();let shown=0;$$('[data-explore-target]').forEach(card=>{const searchable=(card.textContent+' '+card.dataset.exploreTerms).toLowerCase();const match=!q||searchable.includes(q);card.hidden=!match;if(match)shown++});const no=$('#iv-explore-no-results'),hint=$('#iv-explore-search-hint');if(no)no.hidden=shown!==0;if(hint)hint.textContent=q?shown+' matching starting point(s). Choose one to continue.':'10 starting points · all original tools are still available.';});

document.addEventListener('click',e=>{if(e.target.closest('[data-tool-action=opportunity-filters-reset]'))setTimeout(()=>{const status=$('#iv-opp-status-filter');if(status){status.value='';status.dispatchEvent(new Event('change',{bubbles:true}))}},0)});
// Opportunity quick start shortcuts and a real filter for the existing locally tracked status field.
$('#iv-opp-type-cards')?.addEventListener('click',e=>{const b=e.target.closest('[data-opp-category]');if(!b)return;const cat=$('#to-category');if(cat){cat.value=b.dataset.oppCategory;cat.dispatchEvent(new Event('change',{bubbles:true}))}const w=wizardApi['tool-opportunity-form'];w?.show(0,true);const val=cat?.value;$$('[data-iv-wizard-choice]', $('#tool-opportunity-form')||document).forEach(x=>x.classList.toggle('is-selected',x.dataset.ivWizardChoice===val));$('#tool-opportunity-form')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});$$('[data-opp-category]').forEach(x=>x.classList.toggle('is-selected',x===b));});
$$('[data-iv-open-opportunity-form]').forEach(b=>b.addEventListener('click',()=>{wizardApi['tool-opportunity-form']?.show(0,true);$('#tool-opportunity-form')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'})}));
$$('[data-iv-opp-jump]').forEach(b=>b.addEventListener('click',()=>{const tracker=$('#iv-opportunity-tracker');if(b.dataset.ivOppJump==='applications'){const sel=$('#iv-opp-status-filter');if(sel){sel.value='applied';sel.dispatchEvent(new Event('change',{bubbles:true}))}}else{const sel=$('#iv-opp-status-filter');if(sel){sel.value='';sel.dispatchEvent(new Event('change',{bubbles:true}))}}tracker?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});$('#to-search')?.focus({preventScroll:true})}));
// Show only the chosen advanced filters until requested; the underlying IDs and filtering logic remain intact.
(function(){const base=$('#to-filter-category')?.parentElement;if(!base)return;const detail=$('#iv-opportunity-tracker details.iv-advanced-filters');if(!detail)return;const grid=detail.querySelector('.tool-grid');const wanted=['to-filter-field','to-filter-eligibility','to-filter-location','to-filter-mode','to-filter-pay','to-filter-level','to-filter-state','to-sort'];if(!grid)return;for(const id of wanted){const el=$('#'+id);if(el){let n=el;while(n.parentElement&&n.parentElement!==base)n=n.parentElement;if(n.parentElement===base&&n!==grid)grid.appendChild(n)}}})();

// Existing opportunity renderer handles status filtering; the same saved records remain authoritative.
// Skill chooser filters rendered roadmap cards without touching their saved progress state.
let skillGuideTouched=false;
function applySkillGuide(all=false){skillGuideTouched=true;const choice=all?'all':($('#iv-skill-goal')?.value||'all');const level=$('#iv-skill-level')?.value||'Just starting';let visible=0;$$('#tool-skill-list article').forEach(card=>{const id=card.querySelector('[data-tool-skill-progress]')?.dataset.toolSkillProgress||'';const show=choice==='all'||id===choice;card.hidden=!show;if(show)visible++});const g=$('#iv-skill-guidance');if(g)g.textContent=choice==='all'?'All '+visible+' learning pathways are visible. Your previous progress labels remain unchanged.':'Showing '+visible+' focused pathway for “'+($('#iv-skill-goal')?.selectedOptions[0]?.textContent||choice)+'”. Since you selected “'+level+'”, start with the first listed milestone and test it in a small project.'}
$$('#tool-skill-list article').forEach(card=>card.hidden=true);if($('#iv-skill-guidance'))$('#iv-skill-guidance').textContent='Choose a goal and select “Show my roadmap” to see a focused path, or open all pathways.';
$('#iv-skill-show')?.addEventListener('click',()=>applySkillGuide(false));$('#iv-skill-show-all')?.addEventListener('click',()=>{if($('#iv-skill-goal'))$('#iv-skill-goal').value='all';applySkillGuide(true)});$('#iv-skill-goal')?.addEventListener('change',()=>{ /* selection is applied when the user presses the roadmap button */ });

// Calculators: focus on one existing calculator card at a time or restore all cards.
(function(){const host=$('#iv-calculator-cards');if(!host)return;const cards=[...$$('article',host)];const config=[['budget','#calc-project-result'],['pricing','#calc-margin-result'],['breakeven','#calc-breakeven-result'],['runway','#calc-runway-result'],['revenue','#calc-revenue-result'],['hosting','#calc-hosting-result']];config.forEach(([key,sel])=>{const target=$(sel,host);const article=target?.closest('article');if(article){article.classList.add('iv-calculator-card');article.dataset.ivCalculator=key}});const unit=$('#unit-economics-results')?.closest('article');if(unit){unit.classList.add('iv-calculator-card');unit.dataset.ivCalculator='unit'}function choose(key){let n=0;$$('[data-iv-calculator]',host).forEach(card=>{card.hidden=key!=='all'&&card.dataset.ivCalculator!==key;if(!card.hidden)n++});const g=$('#iv-calc-guidance');if(g)g.textContent=key==='all'?'All '+n+' calculator views are visible. Use the saved budget and forecast tools below to keep records.':'Focused view: '+(key==='budget'?'Project budget / Bill of Materials':key==='pricing'?'Pricing and gross margin':key==='breakeven'?'Break-even':key==='runway'?'Runway and funding gap':key==='revenue'?'Monthly revenue projection':key==='hosting'?'Hosting and API monthly budget':'Detailed unit economics')+'. The existing calculator formulas have not been changed.';$$('[data-iv-calc-target]').forEach(b=>b.classList.toggle('is-selected',b.dataset.ivCalcTarget===key))}host.dataset.ivGuided='1';$$('[data-iv-calc-target]').forEach(b=>b.addEventListener('click',()=>choose(b.dataset.ivCalcTarget)));choose('budget')})();

// AI Mentor and Action Planner quick choices set the existing, transparent local controls.
$('#iv-plan-goal-cards')?.addEventListener('click',e=>{const b=e.target.closest('[data-plan-category]');if(!b)return;const sel=$('#iv-plan-type');if(sel)sel.value=b.dataset.planCategory;$$('[data-plan-category]').forEach(x=>x.classList.toggle('is-selected',x===b));$('#iv-plan-goal')?.focus({preventScroll:true})});
(function(){const root=$('#tools-panel-mentor > div.tool-record');if(!root||$('#iv-mentor-shortcuts'))return;const host=document.createElement('div');host.id='iv-mentor-shortcuts';host.className='space-y-2';host.innerHTML='<h4 class="font-bold text-white">Choose a starting point</h4><div class="grid grid-cols-2 sm:grid-cols-3 gap-2"><button type="button" class="iv-choice-card" data-mentor-workflow="idea"><i class="fa-solid fa-lightbulb" aria-hidden="true"></i><strong>Improve a startup idea</strong></button><button type="button" class="iv-choice-card" data-mentor-workflow="project"><i class="fa-solid fa-gears" aria-hidden="true"></i><strong>Review a project</strong></button><button type="button" class="iv-choice-card" data-mentor-workflow="technical"><i class="fa-solid fa-route" aria-hidden="true"></i><strong>Plan technical skills</strong></button><button type="button" class="iv-choice-card" data-mentor-workflow="industry"><i class="fa-solid fa-industry" aria-hidden="true"></i><strong>Explore an industry problem</strong></button><button type="button" class="iv-choice-card" data-mentor-workflow="market"><i class="fa-solid fa-magnifying-glass-chart" aria-hidden="true"></i><strong>Test market assumptions</strong></button><button type="button" class="iv-choice-card" data-mentor-workflow="30day"><i class="fa-solid fa-calendar-days" aria-hidden="true"></i><strong>Plan the next 30 days</strong></button></div><p class="tool-note">The prompt is generated locally and must be copied to an AI provider yourself. It is not a live AI response.</p>';root.insertBefore(host,root.firstChild);host.addEventListener('click',e=>{const b=e.target.closest('[data-mentor-workflow]');if(!b)return;const sel=$('#ai-tool-workflow');if(sel)sel.value=b.dataset.mentorWorkflow;$$('[data-mentor-workflow]',host).forEach(x=>x.classList.toggle('is-selected',x===b));});})();

// Make the Market Validation Lab less intimidating: keep the overview and main research form open; collapse the four detailed record managers until requested.
(function(){const panel=$('#tools-panel-research');if(!panel)return;$$(':scope > section',panel).forEach(section=>{const heading=section.querySelector('h4');if(!heading)return;const title=heading.textContent.trim();if(!['Validation workspace','Customer interview manager','Competitor research','Assumption testing'].includes(title))return;if(section.parentElement?.tagName==='DETAILS')return;const details=document.createElement('details');details.className='iv-advanced-settings';const summary=document.createElement('summary');summary.textContent=title;section.parentNode.insertBefore(details,section);details.appendChild(summary);details.appendChild(section);section.classList.add('mt-3');heading.hidden=true;});})();

// Keep account/cloud backup controls available but collapsed until someone needs them.
(function(){
 const accountHost=$('#view-tools > section:first-child');
 if(!accountHost||$('#iv-account-backup-settings'))return;
 const cloud=[...accountHost.querySelectorAll('.tool-record')].find(x=>x.textContent.includes('Private Cloud Snapshot'));
 const privacy=[...accountHost.querySelectorAll('p')].find(x=>x.textContent.trim().startsWith('Opportunities you enter are private manual tracking records'));
 if(!cloud)return;
 const details=document.createElement('details');details.id='iv-account-backup-settings';details.className='iv-advanced-settings mt-4';
 const summary=document.createElement('summary');summary.innerHTML='<i class="fa-solid fa-cloud-arrow-up mr-2" aria-hidden="true"></i>Account &amp; backup settings <span class="tool-note">Sign-in and private cloud snapshot</span>';
 cloud.parentNode.insertBefore(details,cloud);details.appendChild(summary);details.appendChild(cloud);if(privacy)details.appendChild(privacy);cloud.classList.remove('mt-4');if(privacy)privacy.classList.remove('mt-3');
})();

// Friendly labels/empty-states for existing records; no storage model changes.
const subtitle=$('#tools-global-search')?.previousElementSibling;if(subtitle?.tagName==='LABEL')subtitle.textContent='Search your saved records';
if(browse){browse.addEventListener('toggle',()=>{if(browse.open)browse.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'nearest'})})}
})();
