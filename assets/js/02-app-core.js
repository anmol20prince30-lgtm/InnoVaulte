(() => {
'use strict';

/* =====================================================================
   1. CONSTANTS
   ===================================================================== */
const SCHEMA_VERSION = 2;
const STORE_KEY = 'innovault_v2';
const LEGACY_KEY = 'innovault_pro_workspace_data';
const PREF_KEY = 'innovault_prefs';
const RUNWAY_MONTHS = 6;               // months of fixed ops cost counted in "capital needed"
const MAX_IDEAS = 500;
const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
const MAX_DEPTH = 5;                   // how many levels of tasks can sit inside a step

const STAGES = ['Idea Stage', 'Deep Research', 'Building MVP', 'Beta Testing', 'Active / Launched', 'On Hold'];
const PRIORITIES = ['High Priority', 'Medium Priority', 'Low Priority'];
const RISKS = ['Low Risk', 'Medium Risk', 'High Risk'];
const CATEGORIES = ['Industrial / Manufacturing', 'AI / Hardware Automation', 'SaaS Platform', 'EdTech', 'HealthTech', 'FinTech', 'CleanTech / EV', 'Other'];
const MONETIZATION = ['B2B SaaS Subscription', 'Hardware Sale + AMC Fee', 'One-time Purchase', 'Freemium / In-App', 'Commission / Marketplace', 'Other'];
const SOURCE_GROUPS = [
    ['AI Assistant', ['Gemini', 'ChatGPT', 'Grok', 'Claude']],
    ['Content / Media', ['YouTube', 'Google', 'Blog / Article', 'Book / Podcast']],
    ['Academic & Engineering Branch', ['Branch Related: Production', 'Branch Related: EIE', 'Branch Related: Mechanical', 'Branch Related: CSE', 'Branch Related: ECE', 'Branch Related: Civil', 'Branch Related: EE', 'Branch Related: Chemical']],
    ['Real World / Custom', ['Real Life Problem', 'Friends / Mentors', 'Other']]
];
const SOURCES = SOURCE_GROUPS.flatMap(g => g[1]);
const TEST_TYPES = ['Customer Interview', 'Survey', 'Landing Page / Waitlist', 'Pre-order / LOI', 'Pilot / Trial', 'Other'];
const TABS = [
    ['overview', 'Overview', 'fa-gauge'],
    ['finance', 'Financials', 'fa-chart-column'],
    ['market', 'Market Test', 'fa-flask'],
    ['ai', 'AI Plan', 'fa-wand-magic-sparkles'],
    ['roadmap', 'Roadmap & Log', 'fa-list-check']
];
const SCENARIOS = {
    pessimistic: { label: 'Pessimistic', cust: 0.6, price: 0.9, cost: 1.2, churn: 1.5, growth: 0.5, color: '#fb7185' },
    base:        { label: 'Base',        cust: 1,   price: 1,   cost: 1,   churn: 1,   growth: 1,   color: '#818cf8' },
    optimistic:  { label: 'Optimistic',  cust: 1.4, price: 1.1, cost: 0.9, churn: 0.7, growth: 1.3, color: '#34d399' }
};
const AI_DEFAULTS = { gemini: 'gemini-2.5-flash', claude: 'claude-sonnet-5-5' };
const SKILLS_KEY = 'innovault_skill_status';
const SKILL_STATES = ['To Learn', 'Learning', 'Learned'];
// Order matters: first match wins. Categories are an automatic keyword guess, not something you entered.
const SKILL_CATS = [
    ['Embedded & Hardware', /embedded|esp32|arduino|stm32|pcb|sensor|iot|mqtt|lora|microcontroller|circuit|plc|scada|raspberry|signal processing|fft|\bcad\b|3d print|firmware|rtos|instrumentation|automation/i, 'text-orange-200 bg-orange-500/10 border-orange-500/30'],
    ['AI & Data', /\b(ai|ml|llm|nlp)\b|machine learning|deep learning|gemini|gpt|prompt|pandas|numpy|tensorflow|pytorch|\bdata|analytics|computer vision/i, 'text-violet-200 bg-violet-500/10 border-violet-500/30'],
    ['Software & Web', /react|html|css|tailwind|javascript|typescript|\bjs\b|python|fastapi|node|\bapi\b|sql|database|django|flask|dashboard|\bgit|cloud|aws|docker|web|\bapp\b|flutter|backend|frontend|java|kotlin|c\+\+|programming|coding/i, 'text-sky-200 bg-sky-500/10 border-sky-500/30'],
    ['Design', /\bui\b|\bux\b|figma|design|wireframe|canva|branding/i, 'text-pink-200 bg-pink-500/10 border-pink-500/30'],
    ['Business & Growth', /marketing|sales|seo|pitch|financ|accounting|business|pricing|negotiat|gtm|go-to-market|customer|funding|grant|startup|leadership|communication|legal|compliance|gst|msme/i, 'text-emerald-200 bg-emerald-500/10 border-emerald-500/30']
];
const SKILL_CAT_OTHER = ['Other', null, 'text-slate-200 bg-slate-500/10 border-slate-500/30'];

/* =====================================================================
   2. SMALL UTILITIES
   ===================================================================== */
const $ = (s, r = document) => r.querySelector(s);
const esc = v => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const pad = n => String(n).padStart(2, '0');
const toLocalDate = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => toLocalDate(new Date());          // local date (the old UTC version was off by a day before 5:30 AM IST)
const addDays = n => { const d = new Date(); d.setDate(d.getDate() + n); return toLocalDate(d); };
const isDate = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const num = (v, lo, hi, def) => { const n = parseFloat(v); return Number.isFinite(n) ? clamp(n, lo, hi) : def; };
const int = (v, lo, hi, def) => Math.round(num(v, lo, hi, def));
const str = (v, max = 2000) => (typeof v === 'string' ? v : v == null ? '' : String(v)).trim().slice(0, max);
const oneOf = (v, list, def) => list.includes(v) ? v : def;
const safeId = v => { const s = String(v ?? '').replace(/[^\w-]/g, '').slice(0, 40); return s || ''; };
const safeUrl = v => { try { const u = new URL(String(v || '').trim()); return (u.protocol === 'http:' || u.protocol === 'https:') ? u.href : ''; } catch { return ''; } };
const csv = v => (Array.isArray(v) ? v : String(v || '').split(',')).map(s => str(s, 60)).filter(Boolean).slice(0, 30);
const isCustomSource = s => s === 'Other' || s.startsWith('Branch Related');
const displaySource = i => (isCustomSource(i.source) && i.customSource) ? i.customSource : i.source;
const fmtPct = n => `${Math.round(n)}%`;

/* Nested to-do tree helpers: step -> task -> sub-task ... */
const flatTasks = a => a.flatMap(c => [c, ...flatTasks(c.children || [])]);
function findTask(list, id, parent = null) {
    for (const c of list) {
        if (c.id === id) return { node: c, parent, arr: list };
        const r = findTask(c.children, id, c); if (r) return r;
    }
    return null;
}
function syncDone(list) { list.forEach(c => { if (c.children.length) { syncDone(c.children); c.done = c.children.every(x => x.done); } }); }
function setDeep(c, v) { c.done = v; c.children.forEach(x => setDeep(x, v)); }

/* =====================================================================
   3. DATA MODEL: normalisation (every load / import / edit goes through it)
   ===================================================================== */
const FINANCE_DEFAULTS = { priceOneTime: 0, cogsOneTime: 0, priceMonthly: 0, costServiceMonthly: 0, newCustomersM1: 5, growthPct: 10, churnPct: 5, cac: 0, horizon: 24, fundsAvailable: 0 };

function normalizeFinance(f) {
    f = f && typeof f === 'object' ? f : {};
    const D = FINANCE_DEFAULTS;
    return {
        priceOneTime: num(f.priceOneTime, 0, 1e9, D.priceOneTime),
        cogsOneTime: num(f.cogsOneTime, 0, 1e9, D.cogsOneTime),
        priceMonthly: num(f.priceMonthly, 0, 1e9, D.priceMonthly),
        costServiceMonthly: num(f.costServiceMonthly, 0, 1e9, D.costServiceMonthly),
        newCustomersM1: num(f.newCustomersM1, 0, 1e6, D.newCustomersM1),
        growthPct: num(f.growthPct, -50, 100, D.growthPct),
        churnPct: num(f.churnPct, 0, 100, D.churnPct),
        cac: num(f.cac, 0, 1e9, D.cac),
        horizon: oneOf(Number(f.horizon), [12, 24, 36], D.horizon),
        fundsAvailable: num(f.fundsAvailable, 0, 1e12, D.fundsAvailable)
    };
}

function normTasks(a, d = 0) {
    return (Array.isArray(a) ? a : []).slice(0, 200).map(c => {
        if (!c || typeof c !== 'object' || !str(c.text, 300)) return null;
        const children = d < MAX_DEPTH ? normTasks(c.children, d + 1) : [];
        return { id: safeId(c.id) || uid(), text: str(c.text, 300), done: children.length ? children.every(x => x.done) : !!c.done, due: isDate(c.due) ? c.due : '', children };
    }).filter(Boolean);
}

function normalizeIdea(r) {
    r = r && typeof r === 'object' ? r : {};
    let source = str(r.source, 60), customSource = str(r.customSource, 150);
    if (!SOURCES.includes(source)) { if (source && !customSource) customSource = source; source = 'Other'; }
    const list = (a, fn) => (Array.isArray(a) ? a : []).slice(0, 200).map(fn).filter(Boolean);
    return {
        id: safeId(r.id) || uid(),
        sample: !!r.sample || (String(r.id || '') === '1' && str(r.title, 150) === 'AI Vibration & Drift Sensor for Industrial CNC Machines'),
        title: str(r.title, 150) || 'Untitled idea',
        category: oneOf(r.category, CATEGORIES, 'Other'),
        stage: oneOf(r.stage, STAGES, 'Idea Stage'),
        priority: oneOf(r.priority, PRIORITIES, 'Medium Priority'),
        source, customSource,
        sourceLink: safeUrl(r.sourceLink),
        description: str(r.description, 3000),
        skills: csv(r.skills), tags: csv(r.tags),
        targetMarket: str(r.targetMarket, 200),
        monetization: oneOf(r.monetization, MONETIZATION, 'Other'),
        successRate: int(r.successRate, 1, 99, 50),
        riskLevel: oneOf(r.riskLevel, RISKS, 'Medium Risk'),
        costInitial: num(r.costInitial, 0, 1e12, 0),
        costMonthly: num(r.costMonthly, 0, 1e12, 0),
        costMarketing: num(r.costMarketing, 0, 1e12, 0),
        finance: normalizeFinance(r.finance),
        checklist: normTasks(r.checklist),
        logs: list(r.logs, l => l && str(l.text, 1000) ? { id: safeId(l.id) || uid(), date: isDate(l.date) ? l.date : today(), text: str(l.text, 1000) } : null),
        marketTests: list(r.marketTests, t => {
            if (!t || typeof t !== 'object') return null;
            const sample = int(t.sample, 1, 1e6, 1);
            return { id: safeId(t.id) || uid(), date: isDate(t.date) ? t.date : today(), type: oneOf(t.type, TEST_TYPES, 'Other'), sample, positive: int(t.positive, 0, sample, 0), wtp: num(t.wtp, 0, 1e9, 0), notes: str(t.notes, 500) };
        }),
        competitors: list(r.competitors, c => c && str(c.name, 100) ? { id: safeId(c.id) || uid(), name: str(c.name, 100), price: num(c.price, 0, 1e9, 0), edge: str(c.edge, 300) } : null),
        aiPlans: list(r.aiPlans, p => p && str(p.text, 30000) ? { id: safeId(p.id) || uid(), date: isDate(p.date) ? p.date : today(), mode: oneOf(p.mode, ['roadmap', 'review', 'checklist'], 'roadmap'), provider: str(p.provider, 20), model: str(p.model, 80), text: str(p.text, 30000) } : null).slice(0, 5),
        updatedAt: str(r.updatedAt, 40) || new Date().toISOString()
    };
}
// Normalize every stored idea instead of truncating saved workspaces. MAX_IDEAS is enforced on new additions/imports; this also preserves data created by older versions that did not enforce the limit.
const normalizeList = a => (Array.isArray(a) ? a : []).map(normalizeIdea);
// Older exports sometimes called the title/name and pitch fields differently. Map those aliases
// before normalization and reject object-shaped data that has no recognizable content.
function normalizeCompatibleIdeaRecord(x) {
    if (!x || typeof x !== 'object' || Array.isArray(x)) throw new Error('Idea records must be objects.');
    const title = str(x.title, 150) || str(x.name, 150);
    const description = str(x.description, 3000) || str(x.pitch, 3000);
    if (!title && !description) throw new Error('Idea record has no recognizable title or description.');
    return { ...x, ...(title ? { title } : {}), ...(description ? { description } : {}) };
}
function validateIdeaRecordArray(arr, label = 'Workspace') {
    if (!Array.isArray(arr)) throw new Error(`${label} must contain an ideas array.`);
    if (arr.length > 10000) throw new Error(`${label} contains more than 10,000 idea records; use a newer version or split the backup before loading it.`);
    if (arr.some(x => !x || typeof x !== 'object' || Array.isArray(x) || !(str(x.title, 150) || str(x.name, 150) || str(x.description, 3000) || str(x.pitch, 3000)))) throw new Error(`${label} contains a malformed idea record with no recognizable title or description.`);
    return arr.map(normalizeCompatibleIdeaRecord);
}

function defaultChecklist() {
    return ['Validate the problem: interview 5 potential customers', 'Learn key tech & sketch the architecture', 'Build a working MVP prototype', 'Run a beta test and collect feedback', 'Prepare pitch deck & scaling strategy']
        .map((text, i) => ({ id: 'c' + (i + 1), text: `Step ${i + 1}: ${text}`, done: false, due: '' }));
}

function sampleIdeas() {
    const d = today();
    return normalizeList([
        {
            id: '1', sample: true, title: 'AI Vibration & Drift Sensor for Industrial CNC Machines', category: 'Industrial / Manufacturing', stage: 'Building MVP', priority: 'High Priority',
            source: 'Branch Related: EIE', customSource: 'Electronics & Instrumentation Engineering Project', sourceLink: 'https://github.com',
            description: 'A low-cost IoT sensor module attached to factory CNC spindles to detect micro-vibrations and thermal expansion drift before gear failures occur.',
            skills: ['Embedded C', 'ESP32 IoT', 'Signal Processing (FFT)', 'Python Dashboard', 'MQTT Protocol'],
            costInitial: 18000, costMonthly: 3500, costMarketing: 8000, successRate: 60, riskLevel: 'Medium Risk',
            targetMarket: 'Small & Medium Industrial Manufacturing Units in India', monetization: 'Hardware Sale + AMC Fee', tags: ['EIE', 'IoT', 'Manufacturing', 'Sensors'],
            finance: { priceOneTime: 14000, cogsOneTime: 8000, priceMonthly: 500, costServiceMonthly: 100, newCustomersM1: 2, growthPct: 10, churnPct: 3, cac: 4000, horizon: 24, fundsAvailable: 60000 },
            checklist: [
                { id: 'c1', text: 'Step 1: Prototype ESP32 sensor circuit with MPU6050 accelerometer', done: true },
                { id: 'c2', text: 'Step 2: Collect baseline vibration data from local lathe machine', done: true },
                { id: 'c3', text: 'Step 3: Develop real-time anomaly alert web dashboard', done: false, children: [
                    { id: 'c3a', text: 'Design alert rules (threshold + FFT spike)', done: false, children: [
                        { id: 'c3a1', text: 'Collect 3 days of baseline data', done: true },
                        { id: 'c3a2', text: 'Pick RMS threshold per machine', done: false }
                    ] },
                    { id: 'c3b', text: 'Build live chart page', done: false },
                    { id: 'c3c', text: 'Add WhatsApp / SMS alert', done: false }
                ] },
                { id: 'c4', text: 'Step 4: Conduct pilot test in 2 local workshops', done: false },
                { id: 'c5', text: 'Step 5: Apply for MSME hardware seed funding grant', done: false }
            ],
            logs: [
                { id: 'l1', date: '2026-03-10', text: 'Discussed with Instrumentation lab professor. Recommended adding temperature compensation sensor.' },
                { id: 'l2', date: '2026-03-22', text: 'Pivoted from Wi-Fi to LoRaWAN for better connectivity inside thick metal factory floors.' }
            ],
            marketTests: [{ id: 't1', date: d, type: 'Customer Interview', sample: 8, positive: 5, wtp: 12000, notes: 'Workshop owners like the idea; price sensitivity is high.' }],
            competitors: [{ id: 'k1', name: 'Branded vibration analyzers', price: 25000, edge: 'Trusted brands, but expensive and not IoT-connected.' }]
        },
        {
            id: '2', title: 'Gemini-Powered Smart Production Planning Assistant', category: 'AI / Hardware Automation', stage: 'Deep Research', priority: 'High Priority',
            source: 'Gemini', sourceLink: 'https://gemini.google.com',
            description: 'An AI assistant for Production Managers that ingests raw Excel inventory logs and automatically generates optimal daily worker shift rosters and machine maintenance slots.',
            skills: ['Gemini API', 'Python / FastAPI', 'Tailwind CSS', 'Pandas Data Analysis'],
            costInitial: 10000, costMonthly: 4000, costMarketing: 15000, successRate: 55, riskLevel: 'Low Risk',
            targetMarket: 'Factory Floor Managers & Supply Chain Leads', monetization: 'B2B SaaS Subscription', tags: ['Gemini', 'Production', 'AI', 'SaaS'],
            finance: { priceOneTime: 0, cogsOneTime: 0, priceMonthly: 2999, costServiceMonthly: 400, newCustomersM1: 2, growthPct: 15, churnPct: 6, cac: 6000, horizon: 24, fundsAvailable: 50000 },
            checklist: [
                { id: 'c1', text: 'Step 1: Map raw production log formats from 5 sample factories', done: true },
                { id: 'c2', text: 'Step 2: Test Gemini prompt structured JSON outputs', done: true },
                { id: 'c3', text: 'Step 3: Build Web UI for file drag-and-drop', done: false },
                { id: 'c4', text: 'Step 4: Onboard first 3 beta testers', done: false },
                { id: 'c5', text: 'Step 5: Launch monthly subscription tier', done: false }
            ],
            logs: [{ id: 'l1', date: '2026-03-15', text: 'Initial idea prompted on Gemini AI. Showed 40% reduction in planning time (unverified, tested on one sample file).' }]
        }
    ]);
}

/* =====================================================================
   4. STORAGE (versioned, failure-tolerant, with undo + multi-tab sync)
   ===================================================================== */
let ideas = [];
let prefs = { currency: 'INR', usdPerInr: 0.012, ai: { provider: 'gemini', models: { ...AI_DEFAULTS }, remember: false } };
let storageError = '';
let saveTimer = null;
let lastStorageNotice = '';
let storageErrorScope = 'global';
let storageReadFailure = false;
let prefsRecoveryPending = false, skillsRecoveryPending = false, metaRecoveryPending = false, voteRecoveryRequired = false;
// When corrupt workspace data cannot be backed up, pause automatic overwrites.
// An explicit valid import or a confirmed reset can deliberately replace it.
let ideaRecoveryPending = false;
function notifyStorageFailure(message, scope = 'global') {
    storageError = message; storageErrorScope = scope;
    setBanner(message);
    if (lastStorageNotice !== message) { toast(message, { icon: 'fa-triangle-exclamation', color: 'text-rose-300' }); lastStorageNotice = message; }
}
function hasPendingRecovery() {
    return !!(ideaRecoveryPending || prefsRecoveryPending || skillsRecoveryPending || metaRecoveryPending || problemRecoveryRequired || voteRecoveryRequired);
}
function clearStorageFailure(scope = null) {
    if (hasPendingRecovery()) return;
    if (scope && storageErrorScope !== scope) return;
    storageError = ''; lastStorageNotice = ''; storageErrorScope = 'global'; setBanner('');
}
// Personal data keys are namespaced by the verified Supabase user ID. This keeps separate
// accounts on the same browser from reading one another's local workspace records. News caches
// and public reference data remain shared because they are not personal workspace records.
const IV_ACTIVE_ACCOUNT_KEY = 'innovault_active_account_id_v1';
const IV_GUEST_MIGRATION_KEY = 'innovault_guest_workspace_migrated_once_v1';
const IV_ACCOUNT_SCOPED_KEYS = new Set([
  'innovault_v2','innovault_pro_workspace_data','innovault_prefs','innovault_skill_status',
  'innovault_meta','innovault_problems_v1','innovault_problem_votes','innovault_tools_v1',
  'innovault_action_plans_v1','innovault_local_teams_v1','innovault_guided_drafts_v1',
  'innovault_user_profile_v1','innovault_experience_mode_v1','innovault_account_role_seeded_v1'
]);
let ivActiveAccountId = (() => { try { return localStorage.getItem(IV_ACTIVE_ACCOUNT_KEY) || ''; } catch { return ''; } })();
function ivIsPersonalWorkspaceStorageKey(key) {
  if (!key) return false;
  if (key.startsWith('innovault_recovery_')) return true;
  for (const baseKey of IV_ACCOUNT_SCOPED_KEYS) {
    if (key === baseKey || key.startsWith(baseKey + '::account:')) return true;
  }
  return false;
}
window.addEventListener('storage', event => {
  if (event.key === IV_ACTIVE_ACCOUNT_KEY && event.newValue !== ivActiveAccountId) {
    // React to account switches and sign-out/removal before previous account data can render.
    ivActiveAccountId = event.newValue || '';
    window.location.reload();
    return;
  }
  // Reload after any saved workspace change (including deletes) so every module reads
  // the same persisted snapshot instead of silently overwriting another tab's edits.
  if (ivIsPersonalWorkspaceStorageKey(event.key)) window.location.reload();
});
function ivScopedStorageKey(key) {
  const name = String(key);
  const personal = IV_ACCOUNT_SCOPED_KEYS.has(name) || name.startsWith('innovault_recovery_');
  return personal && ivActiveAccountId ? `${name}::account:${ivActiveAccountId}` : name;
}
function ivActivateAccountStorage(userId) {
  const uid = String(userId || '').trim();
  if (!/^[A-Za-z0-9_-]{8,128}$/.test(uid)) throw new Error('The signed-in account ID could not be verified for personal storage.');
  if (uid === ivActiveAccountId) return false;
  // Migrate the anonymous starter workspace to only the first account that claims it.
  // Never copy those legacy guest records into every later account on a shared browser.
  if (!ivActiveAccountId && localStorage.getItem(IV_GUEST_MIGRATION_KEY) !== '1') {
    for (const key of IV_ACCOUNT_SCOPED_KEYS) {
      const legacy = localStorage.getItem(key);
      const target = `${key}::account:${uid}`;
      if (legacy !== null && localStorage.getItem(target) === null) localStorage.setItem(target, legacy);
    }
    localStorage.setItem(IV_GUEST_MIGRATION_KEY, '1');
  }
  localStorage.setItem(IV_ACTIVE_ACCOUNT_KEY, uid);
  ivActiveAccountId = uid;
  return true;
}
function ivDeactivateAccountStorage(userId) {
  const uid = String(userId || '').trim();
  if (!uid || uid !== ivActiveAccountId) return false;
  localStorage.removeItem(IV_ACTIVE_ACCOUNT_KEY);
  ivActiveAccountId = '';
  return true;
}
// All persistent reads/writes go through these wrappers so access-denied, private-mode,
// quota failures and account-scoped storage are handled consistently.
function storageGet(key) { try { return localStorage.getItem(ivScopedStorageKey(key)); } catch (e) { storageReadFailure = true; throw e; } }
function storageSet(key, value) { localStorage.setItem(ivScopedStorageKey(key), value); return true; }
function storageRemove(key) { localStorage.removeItem(ivScopedStorageKey(key)); return true; }
function sessionGet(key) { return sessionStorage.getItem(key); }
function sessionSet(key, value) { sessionStorage.setItem(key, value); return true; }
function sessionRemove(key) { sessionStorage.removeItem(key); return true; }
function safeReadRaw(key) { try { storageReadFailure = false; return storageGet(key); } catch { return null; } }
function preserveRawBackup(key, raw, label = 'data') {
    if (raw == null) return null;
    const backupKey = `innovault_recovery_${label}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    try { storageSet(backupKey, raw); return backupKey; }
    catch { return null; } // Original key is deliberately left untouched when backup storage is unavailable.
}
function writeStorageBatch(entries) {
    // localStorage has no native multi-key transaction. Snapshot all originals before writes,
    // then best-effort roll back every changed key if any quota/access failure occurs.
    const before = [];
    try { for (const [key] of entries) before.push([key, storageGet(key)]); }
    catch (e) { notifyStorageFailure('Import could not safely read the existing browser data. Nothing was intentionally changed; check browser storage permissions and retry.', 'import'); return false; }
    let changed = 0;
    try {
        for (const [key, value] of entries) { storageSet(key, value); changed++; }
        return true;
    } catch (e) {
        for (let n = Math.min(changed, before.length) - 1; n >= 0; n--) {
            const [key, raw] = before[n];
            try { if (raw === null) storageRemove(key); else storageSet(key, raw); } catch { /* recovery copy is retained where possible */ }
        }
        notifyStorageFailure('Import could not be fully saved because browser storage is full or blocked. A rollback was attempted; re-open/export your data before retrying.', 'import');
        return false;
    }
}

function applyPrefs(p) {
    // Build and validate the complete record before changing live settings.
    const next = normalizedPrefsForImport(p);
    prefs = next;
}
function readPrefs() {
    let raw = null;
    try {
        raw = storageGet(PREF_KEY);
        if (raw === null) return;
        const p = JSON.parse(raw);
        if (p === null) throw new Error('Invalid preferences structure');
        applyPrefs(p);
    } catch (e) {
        prefsRecoveryPending = true;
        if (raw === null) raw = safeReadRaw(PREF_KEY);
        const backupKey = preserveRawBackup(PREF_KEY, raw, 'prefs');
        notifyStorageFailure(`Saved preferences could not be read. ${backupKey ? `Recovery copy: ${backupKey}.` : 'The original value was left untouched.'} Defaults are active in this tab, but preference writes are paused until valid preferences are imported.`);
    }
}
function savePrefs() {
    if (prefsRecoveryPending) { notifyStorageFailure('Preferences were not saved because the existing saved preferences need recovery. Import a valid InnoVault export before changing saved preferences.'); return false; }
    try { storageSet(PREF_KEY, JSON.stringify(prefs)); clearStorageFailure('preferences'); return true; }
    catch { notifyStorageFailure('Preferences could not be saved. Browser storage may be full or blocked; the changes remain active in this tab only.', 'preferences'); return false; }
}

/* Skill learning status: global (a skill shared by 3 ideas is learned once). Prototype-less map avoids "__proto__" tricks. */
let skillStatus = Object.create(null);
function cleanSkillStatus(o) {
    if (!o || typeof o !== 'object' || Array.isArray(o)) throw new Error('Skill status must be an object.');
    const entries = Object.entries(o);
    if (entries.length > 1000 || entries.some(([k, v]) => typeof k !== 'string' || !k.trim() || k.length > 100 || !SKILL_STATES.includes(v))) throw new Error('Skill status contains malformed entries.');
    const out = Object.create(null);
    for (const [k, v] of entries) out[k] = v;
    return out;
}
function readSkills() {
    let raw = null;
    try {
        raw = storageGet(SKILLS_KEY);
        if (raw === null) { skillStatus = Object.create(null); return; }
        const parsed = JSON.parse(raw);
        skillStatus = cleanSkillStatus(parsed);
    } catch (e) {
        skillsRecoveryPending = true;
        if (raw === null) raw = safeReadRaw(SKILLS_KEY);
        const backupKey = preserveRawBackup(SKILLS_KEY, raw, 'skill');
        skillStatus = Object.create(null);
        notifyStorageFailure(`Saved skill status could not be read. ${backupKey ? `Recovery copy: ${backupKey}.` : 'The original value was left untouched.'} Skill status writes are paused until valid data is imported.`);
    }
}
function saveSkills() {
    if (skillsRecoveryPending) { notifyStorageFailure('Skill status was not saved because its existing saved data needs recovery. Import a valid workspace export to restore it.'); return false; }
    try { storageSet(SKILLS_KEY, JSON.stringify(skillStatus)); clearStorageFailure('skills'); return true; }
    catch { notifyStorageFailure('Skill progress could not be saved. Browser storage may be full or blocked; changes remain in this tab only.', 'skills'); return false; }
}

function loadIdeas() {
    let raw = null;
    try { raw = storageGet(STORE_KEY); }
    catch (e) {
        ideaRecoveryPending = true; ideas = [];
        notifyStorageFailure('Browser storage could not be read. The workspace was not seeded with replacement data, and automatic writes are paused to protect saved information. Enable browser storage or import a valid backup.');
        return;
    }
    if (raw !== null) {
        try {
            const data = JSON.parse(raw);
            const arr = Array.isArray(data) ? data : data && typeof data === 'object' && Array.isArray(data.ideas) ? data.ideas : null;
            if (!arr) throw new Error('Invalid workspace structure');
            ideas = normalizeList(validateIdeaRecordArray(arr, 'Saved workspace'));
            return;
        } catch (e) {
            const backupKey = preserveRawBackup(STORE_KEY, raw, 'ideas');
            ideaRecoveryPending = true;
            ideas = [];
            notifyStorageFailure(`Saved workspace data could not be read and has NOT been replaced. ${backupKey ? `Recovery copy: ${backupKey}.` : 'A recovery copy could not be created; the original value was left untouched.'} Automatic workspace writes are paused until you import a valid backup or deliberately confirm a reset.`);
            return;
        }
    }
    // Missing current key: attempt legacy migration without assuming malformed or inaccessible data is empty.
    let legacy = null;
    try { legacy = storageGet(LEGACY_KEY); }
    catch (e) {
        ideaRecoveryPending = true; ideas = [];
        notifyStorageFailure('Browser storage could not be read while checking older InnoVault data. No sample data was written; import a valid backup after restoring storage access.');
        return;
    }
    if (legacy !== null) {
        try {
            const parsed = JSON.parse(legacy);
            const arr = Array.isArray(parsed) ? parsed : parsed && typeof parsed === 'object' && Array.isArray(parsed.ideas) ? parsed.ideas : null;
            if (!arr) throw new Error('Invalid legacy workspace structure');
            const compatibleArr = validateIdeaRecordArray(arr, 'Older workspace');
            const backup = preserveRawBackup(LEGACY_KEY, legacy, 'legacy');
            if (!backup) notifyStorageFailure('Older workspace data was loaded, but a separate recovery copy could not be created. The original legacy value is being preserved. Export a backup before further edits.');
            ideas = normalizeList(compatibleArr);
            // The old key remains intact; a valid modern version is written only if storage permits it.
            saveNow();
            return;
        } catch (e) {
            const backupKey = preserveRawBackup(LEGACY_KEY, legacy, 'legacy');
            ideaRecoveryPending = true; ideas = [];
            notifyStorageFailure(`Older saved workspace data could not be read and was not replaced. ${backupKey ? `Recovery copy: ${backupKey}.` : 'The original value was left untouched.'} Import a valid backup before continuing.`);
            return;
        }
    }
    ideas = sampleIdeas();
    saveNow();
}

function saveNow() {
    clearTimeout(saveTimer);
    if (ideaRecoveryPending) {
        notifyStorageFailure('Automatic workspace saves are paused because saved workspace data needs recovery. Import a valid backup or deliberately confirm a reset after reviewing the warning.');
        return false;
    }
    try {
        storageSet(STORE_KEY, JSON.stringify({ version: SCHEMA_VERSION, savedAt: new Date().toISOString(), ideas }));
        clearStorageFailure('workspace');
        return true;
    } catch (e) {
        notifyStorageFailure('Could not save to browser storage (quota exceeded or access blocked). Your latest changes remain in this tab only; export the workspace now and verify the downloaded file before closing.', 'workspace');
        return false;
    }
}
function saveSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 300); }
function setBanner(msg) { const b = $('#storage-banner'); b.textContent = msg; b.classList.toggle('hidden', !msg); }

/** Run a mutation with an undo snapshot. */
let undoSnapshot = null;
function commit(fn, message, { undoable = false, icon, color } = {}) {
    const snap = undoable ? JSON.stringify(ideas) : null;
    fn();
    const saved = saveNow();
    renderAll();
    if (message) {
        undoSnapshot = snap;
        toast(saved ? message : `${message} Changes are visible in this tab but were not saved. Export your workspace before closing.`, {
            undo: !!snap,
            icon: saved ? icon : 'fa-triangle-exclamation',
            color: saved ? color : 'text-rose-300'
        });
    }
    return saved;
}
function undo() {
    if (!undoSnapshot) return;
    try { ideas = normalizeList(JSON.parse(undoSnapshot)); } catch { return; }
    undoSnapshot = null;
    const saved = saveNow();
    renderAll();
    toast(saved ? 'Undone.' : 'Undo applied in this tab, but could not be saved. Export your workspace before closing.', {
        icon: saved ? 'fa-circle-check' : 'fa-triangle-exclamation',
        color: saved ? 'text-emerald-400' : 'text-rose-300'
    });
}



/* =====================================================================
   5. FORMATTING
   ===================================================================== */
function money(inr) {
    const v = Number(inr) || 0;
    if (prefs.currency === 'USD') return (v < 0 ? '-$' : '$') + Math.round(Math.abs(v) * prefs.usdPerInr).toLocaleString('en-US');
    return (v < 0 ? '-₹' : '₹') + Math.round(Math.abs(v)).toLocaleString('en-IN');
}
function moneyC(inr) {
    const v = Number(inr) || 0, a = Math.abs(v), s = v < 0 ? '-' : '';
    if (prefs.currency === 'USD') {
        const u = a * prefs.usdPerInr;
        return s + '$' + (u >= 1e6 ? (u / 1e6).toFixed(1) + 'M' : u >= 1e3 ? (u / 1e3).toFixed(1) + 'K' : Math.round(u));
    }
    return s + '₹' + (a >= 1e7 ? (a / 1e7).toFixed(2) + ' Cr' : a >= 1e5 ? (a / 1e5).toFixed(2) + ' L' : Math.round(a).toLocaleString('en-IN'));
}
const monthLabel = m => m === null || m === undefined ? 'Not within horizon' : m === 0 ? 'Immediate' : `Month ${m}`;

/* =====================================================================
   6. FINANCIAL MODEL (pure functions)
   ---------------------------------------------------------------------
   Per month t:
     new_t     = newCustomersM1 * (1+growth)^(t-1)
     active_t  = active_(t-1) * (1-churn) + new_t
     revenue   = new_t*priceOneTime + active_t*priceMonthly
     variable  = new_t*cogsOneTime  + active_t*costServiceMonthly
     acquire   = new_t*CAC
     profit    = revenue - variable - acquire - fixedMonthly
   Cash starts at -(initial setup + launch marketing).
   ===================================================================== */
function simulate(idea, sc) {
    const f = idea.finance, N = f.horizon;
    const pOne = f.priceOneTime * sc.price, pMo = f.priceMonthly * sc.price;
    const cOne = f.cogsOneTime * sc.cost, cMo = f.costServiceMonthly * sc.cost, cac = f.cac * sc.cost;
    const fixed = idea.costMonthly * sc.cost;
    const churn = Math.min(1, f.churnPct * sc.churn / 100);
    // Scenario pressure must work in the same direction for positive and negative growth.
    // For a declining market, a pessimistic case deepens the decline; an optimistic case softens it.
    const baseGrowth = f.growthPct / 100;
    const g = baseGrowth >= 0 ? baseGrowth * sc.growth : baseGrowth * (2 - sc.growth);
    const upfront = (idea.costInitial + idea.costMarketing) * sc.cost;
    let active = 0, cash = -upfront, minCash = cash, breakEven = null, payback = null;
    const rows = [], curve = [cash];
    for (let t = 1; t <= N; t++) {
        const nw = f.newCustomersM1 * sc.cust * Math.pow(1 + g, t - 1);
        active = active * (1 - churn) + nw;
        const revenue = nw * pOne + active * pMo;
        const variable = nw * cOne + active * cMo;
        const acquire = nw * cac;
        const profit = revenue - variable - acquire - fixed;
        const prev = cash;
        cash += profit;
        rows.push({ t, nw, active, revenue, variable, acquire, fixed, profit, cash });
        curve.push(cash);
        minCash = Math.min(minCash, cash);
        if (breakEven === null && profit > 0) breakEven = t;
        if (payback === null && prev < 0 && cash >= 0) payback = t;
    }
    if (minCash >= 0) payback = 0;
    return { rows, curve, upfront, breakEven, payback, peakFunding: Math.max(0, -minCash), finalCash: cash };
}

function unitEconomics(idea) {
    const f = idea.finance, churn = f.churnPct / 100;
    const lifetime = churn > 0 ? Math.min(1 / churn, 60) : 60;     // conservative cap at 60 months
    const oneMargin = f.priceOneTime - f.cogsOneTime;
    const moMargin = f.priceMonthly - f.costServiceMonthly;
    const ltv = oneMargin + moMargin * (f.priceMonthly > 0 ? lifetime : 0);
    return {
        oneMargin, moMargin, lifetime, ltv,
        ltvCac: f.cac > 0 ? ltv / f.cac : null,
        cacPayback: moMargin > 0 ? Math.max(0, f.cac - oneMargin) / moMargin : (oneMargin >= f.cac ? 0 : null)
    };
}

function marketStats(idea) {
    const tests = idea.marketTests;
    const sample = tests.reduce((a, t) => a + t.sample, 0);
    const positive = tests.reduce((a, t) => a + t.positive, 0);
    const wtpTests = tests.filter(t => t.wtp > 0);
    const wtpWeight = wtpTests.reduce((a, t) => a + t.sample, 0);
    const wtp = wtpWeight ? wtpTests.reduce((a, t) => a + t.wtp * t.sample, 0) / wtpWeight : 0;
    const rate = sample ? positive / sample : 0;
    const f = idea.finance, price = f.priceOneTime > 0 ? f.priceOneTime : f.priceMonthly;
    let verdict;
    if (sample < 10) verdict = { key: 'insufficient', label: 'Not enough data', tone: 'text-slate-200 border-slate-600 bg-slate-800/60', text: `Only ${sample} response${sample === 1 ? '' : 's'} logged. Get at least 10–15 real customer conversations before trusting any number.` };
    else if (rate >= 0.4 && (!wtp || !price || wtp >= price * 0.9)) verdict = { key: 'go', label: 'Go: build further', tone: 'text-emerald-200 border-emerald-500/40 bg-emerald-500/10', text: 'Strong early signal: positive rate ≥ 40% and customers accept your price.' };
    else if (rate >= 0.2) verdict = { key: 'iterate', label: 'Iterate', tone: 'text-amber-200 border-amber-500/40 bg-amber-500/10', text: 'Mixed signal (positive rate 20–40%, or price resistance). Refine the offer or segment and re-test.' };
    else verdict = { key: 'rethink', label: 'Rethink', tone: 'text-rose-200 border-rose-500/40 bg-rose-500/10', text: 'Weak signal (positive rate below 20%). Revisit the problem, customer or pricing before spending more.' };
    return { sample, positive, rate, wtp, price, verdict };
}

function validateAssumptions(idea, scen, unit, mkt) {
    const f = idea.finance, w = [], base = scen.base;
    const add = (level, text) => w.push({ level, text });
    if (f.priceOneTime + f.priceMonthly <= 0) add('danger', 'No price set: the model shows zero revenue. Enter a one-time and/or monthly price.');
    if (f.priceOneTime > 0 && unit.oneMargin < 0) add('danger', `Negative margin: you sell at ${money(f.priceOneTime)} but one-time cost is ${money(f.cogsOneTime)} per customer.`);
    if (f.priceMonthly > 0 && unit.moMargin < 0) add('danger', 'Monthly service cost per customer is higher than the monthly price.');
    if (unit.ltvCac !== null && unit.ltvCac < 1) add('danger', `LTV:CAC is ${unit.ltvCac.toFixed(1)}. You lose money on every customer you acquire.`);
    else if (unit.ltvCac !== null && unit.ltvCac < 3) add('warn', `LTV:CAC is ${unit.ltvCac.toFixed(1)}; 3× or more is the common rule of thumb for a healthy business.`);
    if (f.cac === 0 && f.newCustomersM1 > 0) add('warn', 'CAC is 0. Customers never cost anything to acquire; even founder-led sales has a time cost. Enter a realistic figure.');
    if (f.priceMonthly > 0 && f.churnPct === 0) add('warn', '0% churn is unrealistic; the lifetime value is capped at 60 months. Typical small-B2B churn is a few % per month.');
    if (f.churnPct > 10) add('warn', `Monthly churn of ${f.churnPct}% is very high. Customers last under 10 months on average.`);
    if (f.growthPct > 20) add('warn', `${f.growthPct}% monthly growth compounds to ${Math.pow(1 + f.growthPct / 100, 11).toFixed(1)}× in a year. Make sure it's justified.`);
    if (idea.costMonthly === 0) add('warn', 'Fixed monthly cost is 0. Include tools, hosting, transport, your own minimum stipend, etc.');
    if (mkt.sample === 0 && f.newCustomersM1 > 0) add('warn', 'Customer numbers are an untested guess: no market tests are logged yet.');
    if (mkt.wtp > 0 && mkt.price > 0 && mkt.wtp < mkt.price * 0.8) add('danger', `Customers in your tests said they'd pay about ${money(mkt.wtp)}, but your model assumes ${money(mkt.price)}.`);
    if (base.breakEven === null) add('danger', `No profitable month within ${f.horizon} months in the base case.`);
    else if (base.breakEven > 18) add('warn', `Base case reaches monthly profit only at month ${base.breakEven}. That is a long runway to fund.`);
    if (f.fundsAvailable > 0 && base.peakFunding > f.fundsAvailable) add('danger', `Peak funding need ${money(base.peakFunding)} exceeds the funds you have (${money(f.fundsAvailable)}), a gap of ${money(base.peakFunding - f.fundsAvailable)}.`);
    if (f.fundsAvailable === 0) add('info', 'Enter "Funds available" to see whether your cash lasts until break-even.');
    if (scen.pessimistic.payback === null && base.payback !== null) add('warn', 'In the pessimistic scenario you never recover your investment within the horizon.');
    if (!w.some(x => x.level === 'danger' || x.level === 'warn')) add('info', 'No red flags found by the automatic checks. This does not prove the assumptions are true; validate them with real customers.');
    return w;
}

function evidenceScore(idea, mkt, base, unit) {
    const parts = [];
    const sampleP = Math.min(mkt.sample, 30) / 30 * 35;
    const rateP = mkt.rate * 35 * Math.min(mkt.sample, 10) / 10;
    const compP = Math.min(idea.competitors.length, 3) / 3 * 10;
    const allT = flatTasks(idea.checklist), done = allT.filter(c => c.done).length, prog = allT.length ? done / allT.length : 0;
    const finP = base.breakEven !== null && idea.finance.cac > 0 ? (unit.ltvCac >= 3 ? 10 : 5) : 0;
    parts.push(['Customer evidence (sample size)', sampleP, 35], ['Customer evidence (positive rate)', rateP, 35], ['Competitor research', compP, 10], ['Roadmap progress', prog * 10, 10], ['Financial viability', finP, 10]);
    const total = Math.round(parts.reduce((a, p) => a + p[1], 0));
    const label = total < 30 ? 'Unvalidated' : total < 60 ? 'Early signal' : 'Evidence-backed';
    return { total, label, parts };
}

function analyze(idea) {
    const scen = { pessimistic: simulate(idea, SCENARIOS.pessimistic), base: simulate(idea, SCENARIOS.base), optimistic: simulate(idea, SCENARIOS.optimistic) };
    const unit = unitEconomics(idea), mkt = marketStats(idea);
    const evidence = evidenceScore(idea, mkt, scen.base, unit);
    const warnings = validateAssumptions(idea, scen, unit, mkt);
    const last = scen.base.rows[scen.base.rows.length - 1];
    const grossMargin = last && last.revenue > 0 ? (last.revenue - last.variable) / last.revenue : null;
    return { scen, unit, mkt, evidence, warnings, grossMargin, last, capital: idea.costInitial + idea.costMarketing + idea.costMonthly * RUNWAY_MONTHS };
}

/* =====================================================================
   7. UI STATE + DIALOGS
   ===================================================================== */
const ui = { collapsed: new Set(), addingTo: null, activeId: null, tab: 'overview', aiView: null, aiBusy: false, aiStatus: '', dialogs: [], lastFocus: new Map() };
const byId = id => ideas.find(i => i.id === id);
const active = () => byId(ui.activeId);

function openDialog(el, trigger) {
    ui.lastFocus.set(el.id, trigger || document.activeElement);
    ui.dialogs.push(el);
    el.classList.remove('hidden');
    $('#app-shell').inert = true;
    const first = el.querySelector('input:not([type=hidden]), select, textarea, button');
    setTimeout(() => (el.id === 'detail-drawer' ? $('#drawer-tabs button[aria-selected=true]') || first : first)?.focus(), 30);
}
function closeDialog(el) {
    el.classList.add('hidden');
    ui.dialogs = ui.dialogs.filter(d => d !== el);
    if (!ui.dialogs.length) $('#app-shell').inert = false;
    const back = ui.lastFocus.get(el.id);
    if (back && document.contains(back)) back.focus();
}
document.addEventListener('keydown', e => {
    const top = ui.dialogs[ui.dialogs.length - 1];
    if (e.key === 'Escape') {
        if (!$('#menu-panel').classList.contains('hidden')) { toggleMenu(false); return; }
        if (top) { top.id === 'detail-drawer' ? closeDrawer() : closeDialog(top); }
        return;
    }
    if (e.key === 'Tab' && top) {                      // focus trap
        const f = [...top.querySelectorAll('a[href], button:not([disabled]), input:not([type=hidden]):not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])')].filter(x => x.offsetParent !== null);
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
});

let toastTimer;
function toast(msg, { icon = 'fa-circle-check', color = 'text-emerald-400', undo = false } = {}) {
    const t = $('#toast');
    $('#toast-msg').textContent = msg;
    $('#toast-icon').className = `fa-solid ${icon} ${color} text-sm`;
    $('#toast-undo').classList.toggle('hidden', !undo);
    t.classList.remove('translate-y-24', 'opacity-0', 'pointer-events-none');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.classList.add('translate-y-24', 'opacity-0', 'pointer-events-none'); }, undo ? 8000 : 3500);
}

function toggleMenu(force) {
    const p = $('#menu-panel'), show = force ?? p.classList.contains('hidden');
    p.classList.toggle('hidden', !show);
    $('#menu-btn').setAttribute('aria-expanded', String(show));
}
document.addEventListener('click', e => { if (!e.target.closest('#menu-wrap')) toggleMenu(false); });

/* =====================================================================
   8. RENDER: grid, stats, filters
   ===================================================================== */
function optionsHtml(list, selected) { return list.map(v => `<option value="${esc(v)}"${v === selected ? ' selected' : ''}>${esc(v)}</option>`).join(''); }
function sourceOptionsHtml(selected) { return SOURCE_GROUPS.map(([g, items]) => `<optgroup label="${esc(g)}">${optionsHtml(items, selected)}</optgroup>`).join(''); }

function initSelects() {
    $('#filter-source').innerHTML = '<option value="">All Sources</option>' + sourceOptionsHtml();
    $('#filter-stage').innerHTML = '<option value="">All Stages</option>' + optionsHtml(STAGES);
    $('#filter-priority').innerHTML = '<option value="">All Priorities</option>' + optionsHtml(PRIORITIES);
    $('#form-category').innerHTML = '<option value="" selected disabled>Choose a category…</option>' + optionsHtml(CATEGORIES);
    $('#form-source-type').innerHTML = '<option value="" selected disabled>Choose a source / origin…</option>' + sourceOptionsHtml();
    $('#form-stage').innerHTML = '<option value="" selected disabled>Choose the current stage…</option>' + optionsHtml(STAGES);
    $('#form-priority').innerHTML = '<option value="" selected disabled>Choose a priority…</option>' + optionsHtml(PRIORITIES);
    $('#form-risk-level').innerHTML = optionsHtml(RISKS, 'Medium Risk');
    $('#form-monetization').innerHTML = optionsHtml(MONETIZATION);
}

function renderCurrencyButtons() {
    const on = 'px-2.5 py-1 rounded-lg text-xs font-semibold transition-all bg-indigo-600 text-white';
    const off = 'px-2.5 py-1 rounded-lg text-xs font-semibold transition-all text-slate-300 hover:text-white';
    $('#btn-currency-inr').className = prefs.currency === 'INR' ? on : off;
    $('#btn-currency-usd').className = prefs.currency === 'USD' ? on : off;
    $('#btn-currency-inr').setAttribute('aria-pressed', prefs.currency === 'INR');
    $('#btn-currency-usd').setAttribute('aria-pressed', prefs.currency === 'USD');
}

function renderStats() {
    $('#stat-total-ideas').textContent = ideas.length;
    $('#stat-active-mvps').textContent = ideas.filter(i => ['Building MVP', 'Beta Testing', 'Active / Launched'].includes(i.stage)).length;
    if (ideas.length) {
        const avgS = Math.round(ideas.reduce((a, i) => a + i.successRate, 0) / ideas.length);
        const avgE = Math.round(ideas.reduce((a, i) => a + analyze(i).evidence.total, 0) / ideas.length);
        $('#stat-avg-success').textContent = `${avgS}% · ${avgE}`;
    } else $('#stat-avg-success').textContent = '0% · 0';
    $('#stat-budget-label').textContent = `Est. Capital (setup + marketing + ${RUNWAY_MONTHS}-mo ops)`;
    $('#stat-total-budget').textContent = money(ideas.reduce((a, i) => a + i.costInitial + i.costMarketing + i.costMonthly * RUNWAY_MONTHS, 0));
    $('#stat-skills-count').textContent = computeSkills().filter(s => s.status !== 'Learned').length;
}

function filteredIdeas() {
    const q = $('#search-bar').value.trim().toLowerCase();
    const src = $('#filter-source').value, stg = $('#filter-stage').value, pri = $('#filter-priority').value, sort = $('#sort-by').value;
    const rank = p => PRIORITIES.indexOf(p);
    const list = ideas.filter(i => {
        const hay = [i.title, i.description, i.skills.join(' '), i.tags.join(' '), displaySource(i), i.targetMarket].join(' ').toLowerCase();
        return (!q || hay.includes(q)) && (!src || i.source === src) && (!stg || i.stage === stg) && (!pri || i.priority === pri);
    });
    const cache = new Map(list.map(i => [i.id, analyze(i)]));
    const sorters = {
        updated: (a, b) => b.updatedAt.localeCompare(a.updatedAt),
        priority: (a, b) => rank(a.priority) - rank(b.priority),
        evidence: (a, b) => cache.get(b.id).evidence.total - cache.get(a.id).evidence.total,
        success: (a, b) => b.successRate - a.successRate,
        capital: (a, b) => cache.get(a.id).capital - cache.get(b.id).capital,
        breakeven: (a, b) => (cache.get(a.id).scen.base.breakEven ?? 999) - (cache.get(b.id).scen.base.breakEven ?? 999)
    };
    return { list: list.sort(sorters[sort] || sorters.updated), cache };
}

function renderGrid() {
    const grid = $('#ideas-grid'), empty = $('#empty-state');
    const { list, cache } = filteredIdeas();
    if (!list.length) {
        grid.innerHTML = '';
        const hasAnyIdeas = ideas.length > 0;
        const emptyTitle = $('#empty-state-title'), emptyDescription = $('#empty-state-description'), emptyAction = $('#empty-state-action');
        if (emptyTitle) emptyTitle.textContent = hasAnyIdeas ? 'No ideas match these filters' : 'Your workspace is ready for its first idea';
        if (emptyDescription) emptyDescription.textContent = hasAnyIdeas
            ? 'Try a different search, change a filter, or reset filters to see your saved ideas.'
            : 'Add your first startup idea to begin tracking assumptions, finances, market tests and execution tasks.';
        if (emptyAction) {
            emptyAction.dataset.action = hasAnyIdeas ? 'reset-filters' : 'new';
            emptyAction.textContent = hasAnyIdeas ? 'Reset filters' : 'Create first idea';
        }
        empty.classList.remove('hidden');
        return;
    }
    empty.classList.add('hidden');
    const priStyle = { 'High Priority': 'bg-rose-500/20 text-rose-200 border border-rose-500/30', 'Medium Priority': 'bg-amber-500/20 text-amber-200 border border-amber-500/30', 'Low Priority': 'bg-slate-800 text-slate-200 border border-slate-700' };
    const evTone = s => s < 30 ? 'text-rose-300' : s < 60 ? 'text-amber-300' : 'text-emerald-300';
    grid.innerHTML = list.map(i => {
        const a = cache.get(i.id), src = displaySource(i);
        return `
        <article class="glass-card rounded-2xl p-5 hover:border-indigo-500/50 transition-all flex flex-col justify-between">
            <div>
                <div class="flex items-start justify-between gap-2 mb-3">
                    <span class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">${esc(i.category)}</span>
                    <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold ${priStyle[i.priority]}">${esc(i.priority.replace(' Priority', ''))}</span>
                </div>
                <h3 class="font-bold text-base mb-2"><button type="button" data-action="open" data-id="${esc(i.id)}" class="text-left text-white hover:text-indigo-300 transition-colors line-clamp-2">${esc(i.title)}</button></h3>
                <p class="text-xs text-slate-300 line-clamp-3 mb-4 leading-relaxed">${esc(i.description)}</p>
            </div>
            <div>
                <dl class="grid grid-cols-3 gap-2 mb-4 text-[11px] bg-slate-900/80 p-2.5 rounded-xl border border-slate-800/80">
                    <div><dt class="text-slate-400">Guess</dt><dd class="font-bold text-amber-300">${i.successRate}%</dd></div>
                    <div><dt class="text-slate-400">Evidence</dt><dd class="font-bold ${evTone(a.evidence.total)}" title="${esc(a.evidence.label)}">${a.evidence.total}/100</dd></div>
                    <div><dt class="text-slate-400">Break-even</dt><dd class="font-bold text-cyan-300">${a.scen.base.breakEven === null ? '—' : 'M' + a.scen.base.breakEven}</dd></div>
                    <div class="col-span-3"><dt class="text-slate-400">Capital needed (setup + marketing + ${RUNWAY_MONTHS} mo ops)</dt><dd class="font-bold text-cyan-300">${money(a.capital)}</dd></div>
                </dl>
                <div class="flex flex-wrap gap-1 mb-4">
                    ${i.skills.slice(0, 3).map(s => `<span class="bg-purple-500/10 text-purple-200 border border-purple-500/20 px-2 py-0.5 rounded text-[11px] font-medium">${esc(s)}</span>`).join('')}
                    ${i.skills.length > 3 ? `<span class="text-[11px] text-slate-400 px-1">+${i.skills.length - 3} more</span>` : ''}
                </div>
                <div class="flex items-center justify-between pt-3 border-t border-slate-800 text-xs text-slate-300">
                    <div class="flex items-center space-x-1.5 truncate max-w-[130px]" title="${esc(src)}"><i class="fa-solid fa-cube text-indigo-400 text-xs shrink-0" aria-hidden="true"></i><span class="truncate text-[11px]">${esc(src)}</span></div>
                    <div class="flex items-center space-x-1">
                        <button type="button" data-action="open" data-id="${esc(i.id)}" class="bg-indigo-600/20 hover:bg-indigo-600/40 text-indigo-200 border border-indigo-500/30 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all">Open</button>
                        <button type="button" data-action="edit" data-id="${esc(i.id)}" class="p-1.5 hover:text-indigo-300 text-slate-300" aria-label="Edit ${esc(i.title)}"><i class="fa-solid fa-pen text-xs" aria-hidden="true"></i></button>
                        <button type="button" data-action="duplicate" data-id="${esc(i.id)}" class="p-1.5 hover:text-indigo-300 text-slate-300" aria-label="Duplicate ${esc(i.title)}"><i class="fa-solid fa-copy text-xs" aria-hidden="true"></i></button>
                        <button type="button" data-action="delete" data-id="${esc(i.id)}" class="p-1.5 hover:text-rose-300 text-slate-300" aria-label="Delete ${esc(i.title)}"><i class="fa-solid fa-trash text-xs" aria-hidden="true"></i></button>
                    </div>
                </div>
            </div>
        </article>`;
    }).join('');
}

function renderAll() {
    renderCurrencyButtons();
    renderStats();
    renderGrid();
    renderJourney();
    if (typeof ivRenderDashboard === 'function') ivRenderDashboard();
    if (ui.activeId) { if (active()) renderDrawer(); else closeDrawer(); }
    if (!$('#skills-modal').classList.contains('hidden')) renderSkills();
}

/* =====================================================================
   9. DRAWER (tabs)
   ===================================================================== */
const card = 'glass-card p-5 rounded-2xl space-y-3';
const h3 = (icon, color, text, right = '') => `<div class="flex items-center justify-between gap-2"><h3 class="font-bold text-sm ${color} flex items-center space-x-2"><i class="fa-solid ${icon}" aria-hidden="true"></i><span>${text}</span></h3>${right}</div>`;
const kpi = (label, value, tone = 'text-white', sub = '') => `<div class="bg-slate-900/80 p-3 rounded-xl border border-slate-800"><span class="text-[11px] text-slate-400 block">${label}</span><span class="font-bold text-sm ${tone} mt-1 block">${value}</span>${sub ? `<span class="text-[11px] text-slate-400 block mt-0.5">${sub}</span>` : ''}</div>`;

function openDrawer(id, trigger) {
    ui.activeId = id; ui.tab = 'overview'; ui.aiView = null; ui.aiStatus = '';
    renderDrawer();
    openDialog($('#detail-drawer'), trigger);
}
function closeDrawer() { ui.activeId = null; closeDialog($('#detail-drawer')); }

function renderDrawer() {
    const idea = active(); if (!idea) return;
    $('#detail-title').textContent = idea.title;
    $('#detail-category-badge').textContent = idea.category;
    $('#drawer-tabs').innerHTML = TABS.map(([k, label, icon]) => {
        const sel = ui.tab === k;
        return `<button type="button" role="tab" id="tab-${k}" aria-selected="${sel}" data-action="tab" data-tab="${k}" class="px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap border-b-2 ${sel ? 'border-indigo-400 text-white' : 'border-transparent text-slate-300 hover:text-white'}"><i class="fa-solid ${icon} mr-1.5" aria-hidden="true"></i>${label}</button>`;
    }).join('');
    $('#drawer-body').setAttribute('aria-labelledby', 'tab-' + ui.tab);
    const body = $('#drawer-body');
    const renderers = { overview: tabOverview, finance: tabFinance, market: tabMarket, ai: tabAI, roadmap: tabRoadmap };
    const keep = body.scrollTop;
    body.innerHTML = renderers[ui.tab](idea);
    body.scrollTop = keep;
    if (ui.tab === 'finance') renderFinResults();
}

/* ---- Overview ---- */
function tabOverview(i) {
    const a = analyze(i);
    const riskCls = { 'Low Risk': 'bg-emerald-500/20 text-emerald-200 border-emerald-500/30', 'High Risk': 'bg-rose-500/20 text-rose-200 border-rose-500/30' }[i.riskLevel] || 'bg-amber-500/20 text-amber-200 border-amber-500/30';
    const allT = flatTasks(i.checklist), done = allT.filter(c => c.done).length;
    return `
    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
        ${kpi('Source', esc(displaySource(i)))}
        ${kpi('Stage', esc(i.stage), 'text-emerald-300')}
        ${kpi('Your success guess', i.successRate + '%', 'text-amber-300', 'Not evidence-based')}
        ${kpi('Evidence score', `${a.evidence.total}/100`, a.evidence.total < 30 ? 'text-rose-300' : a.evidence.total < 60 ? 'text-amber-300' : 'text-emerald-300', esc(a.evidence.label))}
    </div>
    ${i.successRate - a.evidence.total > 30 ? `<p class="text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded-xl px-3 py-2">Your success guess (${i.successRate}%) is far above what the evidence supports (${a.evidence.total}/100). Log market tests to close the gap or lower the guess.</p>` : ''}
    <div class="${card}">
        ${h3('fa-lightbulb', 'text-indigo-300', 'Core Concept & Solution Pitch')}
        <p class="text-slate-200 leading-relaxed whitespace-pre-line">${esc(i.description)}</p>
        ${i.sourceLink ? `<a href="${esc(i.sourceLink)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center space-x-1.5 text-indigo-300 hover:underline"><i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i><span>Open reference source</span></a>` : ''}
    </div>
    <div class="${card}">
        ${h3('fa-graduation-cap', 'text-purple-300', 'Required Skills to Acquire', `<span class="text-[11px] bg-purple-500/20 text-purple-200 px-2 py-0.5 rounded-full font-bold">${i.skills.length} skills</span>`)}
        <div class="flex flex-wrap gap-2">${i.skills.length ? i.skills.map(s => `<span class="bg-purple-500/20 text-purple-100 border border-purple-500/30 px-3 py-1 rounded-xl font-semibold">${esc(s)}</span>`).join('') : '<span class="text-slate-400 italic">No skills specified yet.</span>'}</div>
    </div>
    <div class="${card}">
        ${h3('fa-coins', 'text-cyan-300', 'Budget Summary', `<button type="button" data-action="tab" data-tab="finance" class="text-indigo-300 hover:underline">Open Financials →</button>`)}
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            ${kpi('Initial setup', money(i.costInitial))}
            ${kpi('Launch marketing', money(i.costMarketing))}
            ${kpi('Fixed monthly ops', money(i.costMonthly) + '/mo')}
            ${kpi(`Capital (${RUNWAY_MONTHS}-mo runway)`, money(a.capital), 'text-cyan-300')}
        </div>
    </div>
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div class="${card}">
            ${h3('fa-bullseye', 'text-emerald-300', 'Target Audience & Revenue')}
            <div><span class="text-[11px] text-slate-400 block">Target customer</span><span class="text-slate-100 font-semibold">${esc(i.targetMarket) || '—'}</span></div>
            <div><span class="text-[11px] text-slate-400 block">Monetization</span><span class="text-indigo-200 font-semibold">${esc(i.monetization)}</span></div>
        </div>
        <div class="${card}">
            ${h3('fa-shield-halved', 'text-rose-300', 'Risk & Priority')}
            <div><span class="text-[11px] text-slate-400 block">Risk level</span><span class="inline-block px-2.5 py-0.5 rounded-lg text-xs font-bold border ${riskCls}">${esc(i.riskLevel)}</span></div>
            <div><span class="text-[11px] text-slate-400 block">Priority</span><span class="text-slate-100 font-semibold">${esc(i.priority)}</span></div>
            <div><span class="text-[11px] text-slate-400 block">Roadmap</span><span class="text-slate-100 font-semibold">${done}/${allT.length} tasks done</span></div>
        </div>
    </div>
    <div class="${card}">
        ${h3('fa-scale-balanced', 'text-amber-300', 'How the evidence score is built')}
        <ul class="space-y-1.5">${a.evidence.parts.map(([n, v, max]) => `<li class="flex items-center justify-between gap-3"><span class="text-slate-200">${n}</span><span class="text-slate-300 font-semibold">${Math.round(v)} / ${max}</span></li>`).join('')}</ul>
        <p class="hint">A simple heuristic, not a prediction. It rewards real customer conversations, competitor research, execution progress and numbers that hold together.</p>
    </div>`;
}

/* ---- Financials ---- */
function finInput(name, label, value, { step = 1, max, hint = '', top = false } = {}) {
    return `<div><label class="lbl" for="fin-${name}">${label}</label><input type="number" id="fin-${name}" name="${name}" data-top="${top}" min="0" ${max !== undefined ? `max="${max}"` : ''} step="${step}" value="${value}" class="field">${hint ? `<p class="hint">${hint}</p>` : ''}</div>`;
}
function tabFinance(i) {
    const f = i.finance;
    return `
    <form id="fin-form" class="${card}" novalidate autocomplete="off">
        ${h3('fa-sliders', 'text-cyan-300', 'Assumptions (all money in ₹ INR)')}
        <p class="hint">Every output below recalculates instantly. Treat each field as a hypothesis, and replace guesses with numbers from your Market Test tab.</p>
        <fieldset class="space-y-2"><legend class="font-semibold text-slate-100 mb-1">Investment & fixed costs</legend>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
                ${finInput('costInitial', 'Initial setup (₹)', i.costInitial, { top: true, hint: 'One-time' })}
                ${finInput('costMarketing', 'Launch marketing (₹)', i.costMarketing, { top: true, hint: 'One-time' })}
                ${finInput('costMonthly', 'Fixed monthly cost (₹)', i.costMonthly, { top: true, hint: 'Tools, rent, salaries…' })}
                ${finInput('fundsAvailable', 'Funds available (₹)', f.fundsAvailable, { hint: 'Your cash + grants' })}
            </div>
        </fieldset>
        <fieldset class="space-y-2"><legend class="font-semibold text-slate-100 mb-1">Pricing & unit costs</legend>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
                ${finInput('priceOneTime', 'One-time price (₹)', f.priceOneTime, { hint: 'Per new customer (e.g. hardware)' })}
                ${finInput('cogsOneTime', 'One-time cost (₹)', f.cogsOneTime, { hint: 'Cost to make/deliver it' })}
                ${finInput('priceMonthly', 'Monthly price (₹)', f.priceMonthly, { hint: 'Subscription / AMC' })}
                ${finInput('costServiceMonthly', 'Monthly service cost (₹)', f.costServiceMonthly, { hint: 'Per active customer' })}
            </div>
        </fieldset>
        <fieldset class="space-y-2"><legend class="font-semibold text-slate-100 mb-1">Growth</legend>
            <div class="grid grid-cols-2 sm:grid-cols-5 gap-3">
                ${finInput('newCustomersM1', 'New customers, month 1', f.newCustomersM1, { step: 0.5 })}
                ${finInput('growthPct', 'Monthly growth of new (%)', f.growthPct, { step: 0.5, max: 100 })}
                ${finInput('churnPct', 'Monthly churn (%)', f.churnPct, { step: 0.5, max: 100 })}
                ${finInput('cac', 'CAC per customer (₹)', f.cac, { hint: 'Sales + marketing cost to win one' })}
                <div><label class="lbl" for="fin-horizon">Horizon</label><select id="fin-horizon" name="horizon" class="field">${[12, 24, 36].map(m => `<option value="${m}"${f.horizon === m ? ' selected' : ''}>${m} months</option>`).join('')}</select></div>
            </div>
        </fieldset>
    </form>
    <div id="fin-results" class="space-y-5" aria-live="polite"></div>`;
}

function cashChartSvg(scen, N) {
    const keys = ['pessimistic', 'base', 'optimistic'];
    const all = keys.flatMap(k => scen[k].curve);
    let lo = Math.min(0, ...all), hi = Math.max(0, ...all);
    if (hi === lo) hi = lo + 1;
    const W = 700, H = 230, L = 62, R = 14, T = 12, B = 28;
    const x = t => L + (W - L - R) * t / N, y = v => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
    const lines = keys.map(k => `<polyline fill="none" stroke="${SCENARIOS[k].color}" stroke-width="${k === 'base' ? 2.5 : 1.8}" ${k === 'base' ? '' : 'stroke-dasharray="5 3"'} points="${scen[k].curve.map((v, t) => `${x(t).toFixed(1)},${y(v).toFixed(1)}`).join(' ')}"/>`).join('');
    const ticks = [lo, (lo + hi) / 2, hi].map(v => `<g><line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#1e293b"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" fill="#94a3b8" font-size="11">${esc(moneyC(v))}</text></g>`).join('');
    const xt = [0, Math.round(N / 2), N].map(t => `<text x="${x(t)}" y="${H - 8}" text-anchor="middle" fill="#94a3b8" font-size="11">M${t}</text>`).join('');
    const label = `Cumulative cash over ${N} months. Base case ends at ${moneyC(scen.base.finalCash)}, pessimistic at ${moneyC(scen.pessimistic.finalCash)}, optimistic at ${moneyC(scen.optimistic.finalCash)}.`;
    return `<svg viewBox="0 0 ${W} ${H}" class="w-full h-auto" role="img" aria-label="${esc(label)}">${ticks}<line x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}" stroke="#64748b" stroke-dasharray="2 2"/>${lines}${xt}</svg>`;
}

function renderFinResults() {
    const i = active(), box = $('#fin-results'); if (!i || !box) return;
    const a = analyze(i), b = a.scen.base, f = i.finance, u = a.unit;
    const lvl = { danger: ['fa-circle-xmark', 'text-rose-200 bg-rose-500/10 border-rose-500/40'], warn: ['fa-triangle-exclamation', 'text-amber-200 bg-amber-500/10 border-amber-500/40'], info: ['fa-circle-info', 'text-sky-200 bg-sky-500/10 border-sky-500/30'] };
    const order = { danger: 0, warn: 1, info: 2 };
    const warn = [...a.warnings].sort((p, q) => order[p.level] - order[q.level]).map(w => `<li class="flex gap-2 items-start border rounded-xl px-3 py-2 ${lvl[w.level][1]}"><i class="fa-solid ${lvl[w.level][0]} mt-0.5" aria-hidden="true"></i><span><span class="sr-only">${w.level}: </span>${esc(w.text)}</span></li>`).join('');
    const gap = f.fundsAvailable > 0 ? f.fundsAvailable - b.peakFunding : null;
    const sc = k => a.scen[k];
    const rows = b.rows.map(r => `<tr><td>${r.t}</td><td>${r.nw.toFixed(1)}</td><td>${r.active.toFixed(1)}</td><td>${moneyC(r.revenue)}</td><td>${moneyC(r.variable + r.acquire)}</td><td>${moneyC(r.fixed)}</td><td class="${r.profit < 0 ? 'text-rose-300' : 'text-emerald-300'}">${moneyC(r.profit)}</td><td class="${r.cash < 0 ? 'text-rose-300' : 'text-emerald-300'}">${moneyC(r.cash)}</td></tr>`).join('');
    box.innerHTML = `
    <div class="${card}">
        ${h3('fa-flag', 'text-amber-300', 'Assumption checks')}
        <ul class="space-y-2">${warn}</ul>
    </div>
    <div class="${card}">
        ${h3('fa-chart-pie', 'text-emerald-300', 'Unit economics & base-case results')}
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            ${kpi('Profit month (first)', monthLabel(b.breakEven), b.breakEven === null ? 'text-rose-300' : 'text-emerald-300')}
            ${kpi('Investment recovered', monthLabel(b.payback), b.payback === null ? 'text-rose-300' : 'text-emerald-300')}
            ${kpi('Peak funding need', money(b.peakFunding), 'text-cyan-300', gap === null ? 'Set funds available' : gap >= 0 ? `Covered, ${money(gap)} spare` : `Gap: ${money(-gap)}`)}
            ${kpi(`Cash after ${f.horizon} mo`, money(b.finalCash), b.finalCash < 0 ? 'text-rose-300' : 'text-emerald-300')}
            ${kpi('Lifetime value (LTV)', money(u.ltv), 'text-white', `Avg lifetime ${u.lifetime.toFixed(0)} mo (cap 60)`)}
            ${kpi('LTV : CAC', u.ltvCac === null ? 'n/a (CAC = 0)' : u.ltvCac.toFixed(1) + '×', u.ltvCac === null ? 'text-slate-200' : u.ltvCac >= 3 ? 'text-emerald-300' : u.ltvCac >= 1 ? 'text-amber-300' : 'text-rose-300', 'Healthy ≥ 3×')}
            ${kpi('CAC payback', u.cacPayback === null ? 'Never' : u.cacPayback.toFixed(1) + ' mo', u.cacPayback === null ? 'text-rose-300' : 'text-white')}
            ${kpi(`Gross margin (M${f.horizon})`, a.grossMargin === null ? '—' : fmtPct(a.grossMargin * 100), 'text-white', `Revenue ${a.last ? moneyC(a.last.revenue) : '—'}/mo`)}
        </div>
    </div>
    <div class="${card}">
        ${h3('fa-layer-group', 'text-indigo-300', 'Scenarios')}
        <div class="overflow-x-auto"><table class="w-full text-left md" style="font-size:.75rem"><thead><tr><th scope="col">Scenario</th><th scope="col">Profit month</th><th scope="col">Recovered</th><th scope="col">Peak funding</th><th scope="col">Cash @ M${f.horizon}</th></tr></thead><tbody>
            ${['pessimistic', 'base', 'optimistic'].map(k => `<tr><th scope="row"><span style="color:${SCENARIOS[k].color}">●</span> ${SCENARIOS[k].label}</th><td>${monthLabel(sc(k).breakEven)}</td><td>${monthLabel(sc(k).payback)}</td><td>${money(sc(k).peakFunding)}</td><td class="${sc(k).finalCash < 0 ? 'text-rose-300' : 'text-emerald-300'}">${money(sc(k).finalCash)}</td></tr>`).join('')}
        </tbody></table></div>
        <p class="hint">Pessimistic: 40% fewer customers, 10% lower price, 20% higher costs, 50% more churn, half the growth. Optimistic is the reverse (+40% customers, +10% price, −10% costs, −30% churn, +30% growth).</p>
        ${cashChartSvg(a.scen, f.horizon)}
        <p class="text-[11px] text-slate-300 flex flex-wrap gap-4">${['pessimistic', 'base', 'optimistic'].map(k => `<span><span style="color:${SCENARIOS[k].color}">●</span> ${SCENARIOS[k].label}</span>`).join('')}<span>Cumulative cash (after upfront spend)</span></p>
    </div>
    <details class="${card}">
        <summary class="cursor-pointer font-bold text-sm text-slate-100">Month-by-month table (base case)</summary>
        <div class="overflow-x-auto mt-3 max-h-80 custom-scrollbar"><table class="w-full md"><thead><tr><th scope="col">Month</th><th scope="col">New</th><th scope="col">Active</th><th scope="col">Revenue</th><th scope="col">Variable + CAC</th><th scope="col">Fixed</th><th scope="col">Profit</th><th scope="col">Cumulative cash</th></tr></thead><tbody>${rows}</tbody></table></div>
    </details>`;
}

/* ---- Market test ---- */
function tabMarket(i) {
    const a = analyze(i), m = a.mkt;
    const tests = [...i.marketTests].sort((p, q) => q.date.localeCompare(p.date));
    return `
    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
        ${kpi('Responses logged', m.sample)}
        ${kpi('Positive rate', m.sample ? fmtPct(m.rate * 100) : '—', 'text-emerald-300', `${m.positive} of ${m.sample}`)}
        ${kpi('Avg price they accept', m.wtp ? money(m.wtp) : '—', 'text-cyan-300', m.price ? `Your model: ${money(m.price)}` : '')}
        ${kpi('Competitors tracked', i.competitors.length)}
    </div>
    <div class="border rounded-2xl px-4 py-3 ${m.verdict.tone}"><p class="font-bold">${esc(m.verdict.label)}</p><p class="mt-0.5">${esc(m.verdict.text)}</p><p class="hint !text-inherit opacity-80">Rule-of-thumb thresholds, not a guarantee. A "positive" should mean a real commitment (pre-order, LOI, paid pilot, signed-up), not "nice idea".</p></div>

    <div class="${card}">
        ${h3('fa-flask', 'text-emerald-300', 'Log a market test')}
        <form data-form="test" class="grid grid-cols-2 sm:grid-cols-6 gap-3 items-end" novalidate>
            <div class="col-span-2"><label class="lbl" for="t-type">Test type</label><select id="t-type" name="type" class="field">${optionsHtml(TEST_TYPES)}</select></div>
            <div><label class="lbl" for="t-date">Date</label><input type="date" id="t-date" name="date" value="${today()}" class="field"></div>
            <div><label class="lbl" for="t-sample">People reached</label><input type="number" id="t-sample" name="sample" min="1" step="1" value="10" class="field"></div>
            <div><label class="lbl" for="t-pos">Positive / committed</label><input type="number" id="t-pos" name="positive" min="0" step="1" value="0" class="field"></div>
            <div><label class="lbl" for="t-wtp">Price they'd pay (₹)</label><input type="number" id="t-wtp" name="wtp" min="0" step="1" value="0" class="field"></div>
            <div class="col-span-2 sm:col-span-5"><label class="lbl" for="t-notes">What you learned</label><input type="text" id="t-notes" name="notes" maxlength="500" placeholder="Objections, surprises, who said yes…" class="field"></div>
            <div class="col-span-2 sm:col-span-1"><button type="submit" class="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-2 rounded-xl">Add test</button></div>
        </form>
        <p class="hint">"Price they'd pay" should use the same unit as your main price (one-time price if you have one, otherwise monthly). Leave 0 if not asked.</p>
        <ul class="space-y-2">${tests.length ? tests.map(t => `<li class="flex items-start justify-between gap-3 p-3 rounded-xl bg-slate-950/70 border border-slate-800"><div><p class="font-semibold text-slate-100">${esc(t.type)} <span class="text-slate-400 font-normal">· ${esc(t.date)}</span></p><p class="text-slate-300">${t.positive}/${t.sample} positive (${fmtPct(t.positive / t.sample * 100)})${t.wtp ? ` · accepts ~${money(t.wtp)}` : ''}</p>${t.notes ? `<p class="text-slate-300 mt-1">${esc(t.notes)}</p>` : ''}</div><button type="button" data-action="del-test" data-sub="${esc(t.id)}" class="text-slate-300 hover:text-rose-300 p-1" aria-label="Delete test from ${esc(t.date)}"><i class="fa-solid fa-trash" aria-hidden="true"></i></button></li>`).join('') : '<li class="text-slate-400 italic">No tests logged yet. Start with 10 customer interviews.</li>'}</ul>
    </div>

    <div class="${card}">
        ${h3('fa-chess', 'text-amber-300', 'Competitors & alternatives')}
        <form data-form="comp" class="grid grid-cols-2 sm:grid-cols-6 gap-3 items-end" novalidate>
            <div class="col-span-2"><label class="lbl" for="k-name">Name</label><input type="text" id="k-name" name="name" maxlength="100" class="field" placeholder="Product / DIY / do-nothing"></div>
            <div><label class="lbl" for="k-price">Their price (₹)</label><input type="number" id="k-price" name="price" min="0" step="1" value="0" class="field"></div>
            <div class="col-span-2"><label class="lbl" for="k-edge">Their edge / your gap</label><input type="text" id="k-edge" name="edge" maxlength="300" class="field"></div>
            <div class="col-span-2 sm:col-span-1"><button type="submit" class="w-full bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold px-4 py-2 rounded-xl">Add</button></div>
        </form>
        <ul class="space-y-2">${i.competitors.length ? i.competitors.map(c => `<li class="flex items-start justify-between gap-3 p-3 rounded-xl bg-slate-950/70 border border-slate-800"><div><p class="font-semibold text-slate-100">${esc(c.name)} ${c.price ? `<span class="text-slate-300 font-normal">· ${money(c.price)}</span>` : ''}</p>${c.edge ? `<p class="text-slate-300">${esc(c.edge)}</p>` : ''}</div><button type="button" data-action="del-comp" data-sub="${esc(c.id)}" class="text-slate-300 hover:text-rose-300 p-1" aria-label="Delete ${esc(c.name)}"><i class="fa-solid fa-trash" aria-hidden="true"></i></button></li>`).join('') : '<li class="text-slate-400 italic">No competitors tracked. "Customers do nothing / use Excel" counts as one.</li>'}</ul>
    </div>`;
}

/* ---- Roadmap & log ---- */
function taskNode(c, depth, t) {
    const kids = c.children.length, open = !ui.collapsed.has(c.id), canNest = depth < MAX_DEPTH;
    const sub = flatTasks(c.children), subDone = sub.filter(x => x.done).length;
    const overdue = !c.done && c.due && c.due < t;
    const kind = depth === 0 ? 'step' : depth === 1 ? 'task' : 'sub-task';
    const row = depth === 0 ? 'bg-slate-950/60 border ' + (overdue ? 'border-rose-500/50' : 'border-slate-700') : 'bg-slate-950/40 border ' + (overdue ? 'border-rose-500/50' : 'border-slate-800');
    return `<li>
        <div class="task-row flex items-center gap-2 p-2.5 rounded-xl ${row}">
            ${kids ? `<button type="button" data-action="toggle-collapse" data-sub="${esc(c.id)}" aria-expanded="${open}" aria-label="${open ? 'Collapse' : 'Expand'} ${esc(c.text)}" class="w-5 text-slate-300 hover:text-white shrink-0"><i class="fa-solid ${open ? 'fa-chevron-down' : 'fa-chevron-right'} text-[10px]" aria-hidden="true"></i></button>` : '<span class="w-5 shrink-0" aria-hidden="true"></span>'}
            <button type="button" role="checkbox" aria-checked="${c.done}" data-action="toggle-check" data-sub="${esc(c.id)}" class="flex flex-1 items-center gap-3 text-left min-w-0" aria-label="${esc(c.text)}">
                <span class="w-4 h-4 shrink-0 rounded border ${c.done ? 'bg-emerald-500 border-emerald-400 text-slate-950' : 'border-slate-500'} flex items-center justify-center text-[10px]">${c.done ? '<i class="fa-solid fa-check" aria-hidden="true"></i>' : ''}</span>
                <span class="${c.done ? 'line-through text-slate-400' : 'text-slate-100'} ${depth === 0 ? 'font-semibold' : 'font-medium'} break-words">${esc(c.text)}</span>
            </button>
            ${kids ? `<span class="text-[11px] px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-200 shrink-0" title="Tasks inside this ${kind}">${subDone}/${sub.length}</span>` : ''}
            ${c.due ? `<span class="text-[11px] px-2 py-0.5 rounded-full shrink-0 ${overdue ? 'bg-rose-500/20 text-rose-200' : 'bg-slate-800 text-slate-300'}">${overdue ? 'Overdue · ' : 'Due '}${esc(c.due)}</span>` : ''}
            <span class="task-actions flex items-center shrink-0">
                ${canNest ? `<button type="button" data-action="add-sub" data-sub="${esc(c.id)}" class="text-emerald-300 hover:text-emerald-200 p-1.5" aria-label="Add a ${depth === 0 ? 'task' : 'sub-task'} inside ${esc(c.text)}" title="Add ${depth === 0 ? 'task' : 'sub-task'}"><i class="fa-solid fa-plus" aria-hidden="true"></i></button>` : ''}
                <button type="button" data-action="edit-task" data-sub="${esc(c.id)}" class="text-slate-300 hover:text-indigo-300 p-1.5" aria-label="Rename ${esc(c.text)}" title="Rename"><i class="fa-solid fa-pen text-xs" aria-hidden="true"></i></button>
                <button type="button" data-action="del-check" data-sub="${esc(c.id)}" class="text-slate-300 hover:text-rose-300 p-1.5" aria-label="Delete ${esc(c.text)}" title="Delete"><i class="fa-solid fa-trash text-xs" aria-hidden="true"></i></button>
            </span>
        </div>
        ${ui.addingTo === c.id && canNest ? `<form data-form="subtask" data-parent="${esc(c.id)}" class="flex flex-wrap gap-2 mt-2 ml-7" novalidate>
            <label class="sr-only" for="st-${esc(c.id)}">New ${depth === 0 ? 'task' : 'sub-task'}</label><input type="text" id="st-${esc(c.id)}" name="text" maxlength="300" placeholder="${depth === 0 ? 'Add a task inside this step…' : 'Add a sub-task…'}" class="field flex-1 min-w-[10rem]">
            <label class="sr-only" for="sd-${esc(c.id)}">Due date</label><input type="date" id="sd-${esc(c.id)}" name="due" class="field !w-auto">
            <button type="submit" class="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-2 rounded-xl">Add</button>
            <button type="button" data-action="cancel-add" class="bg-slate-800 hover:bg-slate-700 text-slate-200 px-3 py-2 rounded-xl">Done</button>
        </form>` : ''}
        ${kids && open ? `<ul class="mt-2 ml-5 pl-3 border-l border-indigo-400/30 space-y-2">${c.children.map(x => taskNode(x, depth + 1, t)).join('')}</ul>` : ''}
    </li>`;
}

function tabRoadmap(i) {
    const all = flatTasks(i.checklist), done = all.filter(c => c.done).length, total = all.length, pct = total ? Math.round(done / total * 100) : 0, t = today();
    const hasNested = all.some(c => c.children.length);
    return `
    <div class="${card}">
        ${h3('fa-list-check', 'text-emerald-300', 'Execution Roadmap · To-Do', `<span class="text-xs text-emerald-300 font-bold">${done}/${total} done</span>`)}
        <div class="h-2 bg-slate-800 rounded-full overflow-hidden" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Roadmap progress"><div class="h-full bg-emerald-500" style="width:${pct}%"></div></div>
        <p class="hint">Press <i class="fa-solid fa-plus text-emerald-300" aria-hidden="true"></i> on any step to add tasks inside it, and on any task to add sub-tasks (up to ${MAX_DEPTH} levels deep). Ticking a parent ticks everything inside it; a parent completes by itself once all its tasks are done.</p>
        <form data-form="check" class="flex flex-wrap gap-2" novalidate>
            <label class="sr-only" for="c-text">New step</label><input type="text" id="c-text" name="text" maxlength="300" placeholder="Add a new step…" class="field flex-1 min-w-[12rem]">
            <label class="sr-only" for="c-due">Due date</label><input type="date" id="c-due" name="due" class="field !w-auto">
            <button type="submit" class="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-2 rounded-xl">Add step</button>
        </form>
        ${hasNested ? `<div class="flex gap-3 text-[11px]"><button type="button" data-action="expand-all" class="text-indigo-300 hover:underline">Expand all</button><button type="button" data-action="collapse-all" class="text-indigo-300 hover:underline">Collapse all</button></div>` : ''}
        <ul class="space-y-3">${i.checklist.length ? i.checklist.map(c => taskNode(c, 0, t)).join('') : '<li class="text-slate-400 italic">No steps yet. Add one above, or generate a checklist in the AI Plan tab.</li>'}</ul>
    </div>
    <div class="${card}">
        ${h3('fa-timeline', 'text-amber-300', 'Thinking Evolution & Progress Log', '<span class="text-[11px] text-slate-400">Notes, pivots, learnings</span>')}
        <form data-form="log" class="flex gap-2" novalidate>
            <label class="sr-only" for="l-text">New note</label><input type="text" id="l-text" name="text" maxlength="1000" placeholder="Type a new improvement note, feature thought or pivot…" class="field flex-1">
            <button type="submit" class="bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold px-4 py-2 rounded-xl">Add note</button>
        </form>
        <ul class="space-y-2 max-h-72 overflow-y-auto custom-scrollbar pr-1">${i.logs.length ? i.logs.map(l => `<li class="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 flex justify-between gap-3"><div><p class="text-[11px] text-amber-300 font-bold"><i class="fa-regular fa-clock mr-1" aria-hidden="true"></i>${esc(l.date)}</p><p class="text-slate-200 leading-relaxed">${esc(l.text)}</p></div><button type="button" data-action="del-log" data-sub="${esc(l.id)}" class="text-slate-300 hover:text-rose-300 p-1 self-start" aria-label="Delete note"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></li>`).join('') : '<li class="text-slate-400 italic text-center py-2">No notes yet.</li>'}</ul>
    </div>`;
}

/* =====================================================================
   10. AI PLAN GENERATION (bring-your-own-key, browser → provider directly)
   ===================================================================== */
const keyStorageChoice = remember => remember ? 'persistent' : 'session';
const keyStore = () => keyStorageChoice(prefs.ai.remember) === 'persistent' ? 'local' : 'session';
const aiKeyDraft = Object.create(null); // retain the in-progress key in memory if browser storage rejects a write
// Remember controls whether a key is persisted in this browser; it is never exported or synced across devices.
const getKey = p => {
    if (typeof aiKeyDraft[p] === 'string') return aiKeyDraft[p];
    const name = 'innovault_key_' + p;
    try { return keyStore() === 'local' ? (storageGet(name) || '') : (sessionGet(name) || ''); }
    catch { notifyStorageFailure('The saved AI key could not be read from this browser. Re-enter it in the AI settings; no cloud copy exists.', 'ai-key'); return ''; }
};
function setKey(p, v) {
    const value = String(v ?? '');
    aiKeyDraft[p] = value; // retain the user's entry in memory even if persistence fails
    const name = 'innovault_key_' + p;
    const target = keyStore();
    try {
        // Write to the selected store first; don't delete the old copy until this succeeds.
        if (value) { if (target === 'local') storageSet(name, value); else sessionSet(name, value); }
        else { if (target === 'local') storageRemove(name); else sessionRemove(name); }
    } catch {
        notifyStorageFailure('The AI key remains in memory for this tab, but the selected browser storage could not be updated. The previous stored copy was not deliberately removed; do not reload until you resolve storage access.', 'ai-key');
        return false;
    }
    try {
        if (target === 'local') sessionRemove(name); else storageRemove(name);
    } catch {
        notifyStorageFailure(target === 'session'
            ? 'The key is available in this tab, but browser permissions prevented confirmation that any old persistent copy was removed. Review storage permissions before assuming Remember is off securely removed it.'
            : 'The key was written to persistent browser storage, but an older session copy could not be removed. The key is not exported or synced across devices.', 'ai-key');
        return false;
    }
    clearStorageFailure('ai-key');
    return true;
}
function buildContext(i) {
    const a = analyze(i), f = i.finance, b = a.scen.base, m = a.mkt;
    const L = [];
    L.push(`Title: ${i.title}`, `Category: ${i.category}`, `Stage: ${i.stage}`, `Origin: ${displaySource(i)}`, `Pitch: ${i.description}`);
    L.push(`Target customer: ${i.targetMarket || 'not specified'}`, `Monetization: ${i.monetization}`, `Skills to learn: ${i.skills.join(', ') || 'none listed'}`);
    L.push('', 'FINANCIAL ASSUMPTIONS (INR):');
    L.push(`- Initial setup ₹${i.costInitial}; launch marketing ₹${i.costMarketing}; fixed monthly cost ₹${i.costMonthly}; funds available ₹${f.fundsAvailable}`);
    L.push(`- One-time price ₹${f.priceOneTime} (cost ₹${f.cogsOneTime}); monthly price ₹${f.priceMonthly} (service cost ₹${f.costServiceMonthly})`);
    L.push(`- New customers month 1: ${f.newCustomersM1}; growth ${f.growthPct}%/mo; churn ${f.churnPct}%/mo; CAC ₹${f.cac}; horizon ${f.horizon} months`);
    L.push('', 'MODEL OUTPUT (base case):');
    L.push(`- First profitable month: ${monthLabel(b.breakEven)}; investment recovered: ${monthLabel(b.payback)}; peak funding need ₹${Math.round(b.peakFunding)}; cash at end ₹${Math.round(b.finalCash)}`);
    L.push(`- LTV ₹${Math.round(a.unit.ltv)}; LTV:CAC ${a.unit.ltvCac === null ? 'n/a' : a.unit.ltvCac.toFixed(1)}`);
    L.push('', 'MARKET VALIDATION SO FAR:');
    L.push(m.sample ? `- ${m.sample} people reached, ${m.positive} positive (${fmtPct(m.rate * 100)}); avg accepted price ${m.wtp ? '₹' + Math.round(m.wtp) : 'unknown'}` : '- No customer tests yet');
    i.marketTests.slice(0, 8).forEach(t => L.push(`  · ${t.type}: ${t.positive}/${t.sample} positive${t.notes ? ' — ' + t.notes : ''}`));
    L.push(i.competitors.length ? '- Competitors: ' + i.competitors.map(c => `${c.name}${c.price ? ' (₹' + c.price + ')' : ''}${c.edge ? ' — ' + c.edge : ''}`).join('; ') : '- Competitors: none logged');
    L.push('', 'AUTOMATIC CHECKS FLAGGED:', ...a.warnings.filter(w => w.level !== 'info').map(w => '- ' + w.text));
    L.push('', `Roadmap: ${flatTasks(i.checklist).filter(c => c.done).length}/${flatTasks(i.checklist).length} tasks done. Founder's own success guess: ${i.successRate}% (evidence score ${a.evidence.total}/100).`);
    return L.join('\n');
}
function buildPrompt(i, mode) {
    const ctx = buildContext(i);
    const honesty = 'Be concrete and honest. If you are unsure about a market figure, say so rather than inventing statistics. Context is India-based unless stated otherwise.';
    if (mode === 'review') return `Act as a skeptical startup analyst. Audit the financial assumptions below. For each key assumption (price, CAC, churn, growth, costs) say whether it looks realistic, give a plausible range with your reasoning, and name the cheapest real-world test that would validate it. Then list the 3 biggest risks to the numbers and give a revised base case table. ${honesty}\n\n${ctx}`;
    if (mode === 'checklist') return `Create a practical execution checklist for the next 8 weeks for this startup, ordered by priority, with validation steps before build steps. Respond with ONLY a JSON array (no prose, no code fences) of 6 to 10 objects like {"text":"Interview 5 CNC workshop owners about vibration downtime","weeks":1}. "weeks" is the number of weeks from now by which the step should be done.\n\n${ctx}`;
    return `Act as a senior startup mentor and technical architect. Using the details below, give me: (1) a short honest assessment, (2) a customer-validation plan for the next 2 weeks, (3) recommended architecture and tech stack for the MVP, (4) the 3 key technical and business bottlenecks and how to avoid them, (5) a 30-day action plan, (6) a go-to-market approach for the first 10 customers. Use my numbers and point out anything that doesn't add up. ${honesty}\n\n${ctx}`;
}

async function callAI(prompt, provider, model, key, signal) {
    let res, data;
    if (provider === 'gemini') {
        res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
            method: 'POST', signal, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
            body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
        });
    } else {
        res = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST', signal,
            headers: { 'Content-Type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
            body: JSON.stringify({ model, max_tokens: 4096, messages: [{ role: 'user', content: prompt }] })
        });
    }
    try { data = await res.json(); } catch { data = null; }
    if (!res.ok) throw new Error(data?.error?.message || data?.message || `Request failed (HTTP ${res.status})`);
    if (!data || typeof data !== 'object') throw new Error('The AI service returned malformed JSON. No plan was saved.');
    const text = provider === 'gemini' ? (data?.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('') : (data?.content || []).map(p => p.text || '').join('');
    if (!text.trim()) throw new Error('The model returned an empty response. Try again or change the model name.');
    return text;
}

function parseChecklist(text) {
    const m = String(text ?? '').match(/\[[\s\S]*\]/);
    if (!m) throw new Error('Could not find a JSON list in the AI reply.');
    const arr = JSON.parse(m[0]);
    if (!Array.isArray(arr)) throw new Error('AI reply was not a list.');
    const steps = arr.slice(0, 12)
        .map(x => ({ text: str(x?.text, 300), weeks: int(x?.weeks, 0, 52, 0) }))
        .filter(x => x.text);
    if (!steps.length) throw new Error('The AI reply did not contain any usable checklist steps. No tasks were added; try again or use Copy prompt.');
    return steps;
}

async function runAI(mode) {
    const i = active(); if (!i || ui.aiBusy) return;
    const provider = prefs.ai.provider, model = prefs.ai.models[provider], key = getKey(provider);
    if (!key) { ui.aiStatus = 'error:Paste your API key first (or use "Copy prompt" and paste into any chatbot).'; renderDrawer(); return; }
    ui.aiBusy = true; ui.aiStatus = 'busy:Generating… this can take up to a minute.'; renderDrawer();
    let ctl = null, timer = null;
    try {
        if (typeof AbortController !== 'function') throw new Error('This browser does not support timeout-controlled AI requests. Update the browser and try again; no plan was saved.');
        ctl = new AbortController(); timer = setTimeout(() => ctl.abort(), 90000);
        const text = await callAI(buildPrompt(i, mode), provider, model, key, ctl.signal);
        if (mode === 'checklist') {
            const steps = parseChecklist(text);
            const saved = commit(() => { steps.forEach(s => i.checklist.push({ id: uid(), text: s.text, done: false, due: s.weeks ? addDays(s.weeks * 7) : '', children: [] })); i.updatedAt = new Date().toISOString(); });
            ui.aiStatus = saved ? `ok:Added ${steps.length} steps to your Roadmap. Review them in the Roadmap & Log tab.` : `error:${steps.length} steps were added in this tab, but browser storage rejected the save. Export the workspace before closing; keep this tab open.`;
        } else {
            const plan = { id: uid(), date: today(), mode, provider, model, text };
            const saved = commit(() => { i.aiPlans.unshift(plan); i.aiPlans = i.aiPlans.slice(0, 5); i.updatedAt = new Date().toISOString(); });
            ui.aiView = plan.id; ui.aiStatus = saved ? 'ok:Plan saved to this idea.' : 'error:AI response received, but the plan could not be saved. It remains visible in this tab; copy the response or export your workspace before closing.';
        }
    } catch (e) {
        ui.aiStatus = 'error:' + (e.name === 'AbortError' ? 'Timed out after 90 seconds.' : (e.message === 'Failed to fetch' ? 'Network or browser (CORS) error. Check your connection, key and model name.' : e.message));
    } finally { if (timer !== null) clearTimeout(timer); ui.aiBusy = false; if (ui.activeId) renderDrawer(); }
}

function mdToHtml(src) {
    const inline = s => s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/`([^`]+)`/g, '<code>$1</code>');
    const lines = esc(src).split('\n'); let out = '', list = null, table = [];
    const closeList = () => { if (list) { out += `</${list}>`; list = null; } };
    const flushTable = () => {
        if (!table.length) return;
        const rows = table.filter(r => !/^\|?\s*:?-{2,}/.test(r)).map(r => r.replace(/^\||\|$/g, '').split('|').map(c => inline(c.trim())));
        out += '<div class="overflow-x-auto"><table>' + rows.map((r, n) => `<tr>${r.map(c => n === 0 ? `<th>${c}</th>` : `<td>${c}</td>`).join('')}</tr>`).join('') + '</table></div>'; table = [];
    };
    for (const line of lines) {
        let m;
        if (/^\s*\|/.test(line)) { closeList(); table.push(line.trim()); continue; } else flushTable();
        if ((m = line.match(/^#{1,4}\s+(.*)/))) { closeList(); out += `<h4>${inline(m[1])}</h4>`; }
        else if ((m = line.match(/^\s*[-*•]\s+(.*)/))) { if (list !== 'ul') { closeList(); out += '<ul>'; list = 'ul'; } out += `<li>${inline(m[1])}</li>`; }
        else if ((m = line.match(/^\s*\d+[.)]\s+(.*)/))) { if (list !== 'ol') { closeList(); out += '<ol>'; list = 'ol'; } out += `<li>${inline(m[1])}</li>`; }
        else if (!line.trim()) closeList();
        else { closeList(); out += `<p>${inline(line)}</p>`; }
    }
    closeList(); flushTable();
    return out;
}

function tabAI(i) {
    const p = prefs.ai.provider, [kind, msg] = (() => { const k = ui.aiStatus.indexOf(':'); return k < 0 ? ['', ''] : [ui.aiStatus.slice(0, k), ui.aiStatus.slice(k + 1)]; })();
    const view = i.aiPlans.find(x => x.id === ui.aiView) || i.aiPlans.find(x => x.mode !== 'checklist') || null;
    const statusCls = { busy: 'text-sky-200 bg-sky-500/10 border-sky-500/30', ok: 'text-emerald-200 bg-emerald-500/10 border-emerald-500/30', error: 'text-rose-200 bg-rose-500/10 border-rose-500/40' }[kind];
    const dis = ui.aiBusy ? 'disabled' : '';
    const btn = 'px-4 py-2 rounded-xl font-bold text-xs disabled:opacity-50 disabled:cursor-not-allowed';
    return `
    <div class="${card}">
        ${h3('fa-key', 'text-violet-300', 'Connect an AI model')}
        <p class="hint">Your idea data (title, pitch, numbers, tests) is sent directly from your browser to the provider you pick. Nothing goes through any other server. Your key is never included in exports.</p>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div><label class="lbl" for="ai-provider">Provider</label><select id="ai-provider" class="field"><option value="gemini"${p === 'gemini' ? ' selected' : ''}>Google Gemini</option><option value="claude"${p === 'claude' ? ' selected' : ''}>Anthropic Claude</option></select></div>
            <div><label class="lbl" for="ai-model">Model name</label><input type="text" id="ai-model" value="${esc(prefs.ai.models[p])}" class="field" spellcheck="false"><p class="hint">Edit if the provider has newer models.</p></div>
            <div><label class="lbl" for="ai-key">API key</label><input type="password" id="ai-key" value="${esc(getKey(p))}" autocomplete="off" class="field" placeholder="Paste key"></div>
        </div>
        <label class="flex items-center gap-2 text-slate-200"><input type="checkbox" id="ai-remember" ${prefs.ai.remember ? 'checked' : ''}> Remember key on this device (otherwise it lasts until you close the tab). Don't enable on shared computers.</label>
    </div>
    <div class="${card}">
        ${h3('fa-wand-magic-sparkles', 'text-indigo-300', 'Generate')}
        <div class="flex flex-wrap gap-2">
            <button type="button" ${dis} data-action="ai-run" data-mode="roadmap" class="${btn} bg-indigo-600 hover:bg-indigo-500 text-white">Full roadmap & tech plan</button>
            <button type="button" ${dis} data-action="ai-run" data-mode="review" class="${btn} bg-amber-600 hover:bg-amber-500 text-slate-950">Challenge my financial assumptions</button>
            <button type="button" ${dis} data-action="ai-run" data-mode="checklist" class="${btn} bg-emerald-600 hover:bg-emerald-500 text-white">Add 8-week checklist to Roadmap</button>
            <button type="button" data-action="ai-copy" data-mode="roadmap" class="${btn} bg-slate-800 hover:bg-slate-700 text-slate-100"><i class="fa-regular fa-copy mr-1" aria-hidden="true"></i>Copy prompt instead</button>
        </div>
        <div id="ai-status" role="status" aria-live="polite">${msg ? `<p class="border rounded-xl px-3 py-2 ${statusCls}">${esc(msg)}</p>` : ''}</div>
        <p class="hint">AI output is advice to check, not fact. Models can be wrong about markets, prices and regulations; verify anything you act on.</p>
    </div>
    <div class="${card}">
        ${h3('fa-scroll', 'text-amber-300', 'Saved plans', i.aiPlans.length > 1 ? `<label class="sr-only" for="ai-history">Choose saved plan</label><select id="ai-history" class="field !w-auto">${i.aiPlans.map(x => `<option value="${esc(x.id)}"${view && view.id === x.id ? ' selected' : ''}>${esc(x.date)} · ${esc({ roadmap: 'Roadmap', review: 'Assumption review', checklist: 'Checklist' }[x.mode])}</option>`).join('')}</select>` : '')}
        ${view ? `<p class="text-[11px] text-slate-400">${esc(view.provider)} · ${esc(view.model)} · ${esc(view.date)}</p><div class="md text-slate-200">${mdToHtml(view.text)}</div><div class="flex gap-2"><button type="button" data-action="ai-save-note" class="bg-slate-800 hover:bg-slate-700 text-slate-100 px-3 py-1.5 rounded-xl">Save summary line to log</button><button type="button" data-action="ai-delete" data-sub="${esc(view.id)}" class="bg-slate-800 hover:bg-rose-900/50 text-slate-100 px-3 py-1.5 rounded-xl">Delete this plan</button></div>` : '<p class="text-slate-400 italic">No saved plan yet.</p>'}
    </div>`;
}

/* =====================================================================
   10b. SKILL MAP (aggregates the skills field of every idea)
   ===================================================================== */
const skillKey = s => s.toLowerCase().replace(/\s+/g, ' ').trim();
const skillCat = name => SKILL_CATS.find(c => c[1].test(name)) || SKILL_CAT_OTHER;

function computeSkills() {
    const weight = { 'High Priority': 3, 'Medium Priority': 2, 'Low Priority': 1 };
    const map = new Map();
    for (const i of ideas) for (const s of i.skills) {
        const k = skillKey(s); let e = map.get(k);
        if (!e) { e = { key: k, name: s, ideas: [], score: 0, hi: false, cat: skillCat(s) }; map.set(k, e); }
        if (!e.ideas.some(x => x.id === i.id)) { e.ideas.push({ id: i.id, title: i.title }); e.score += weight[i.priority]; if (i.priority === 'High Priority') e.hi = true; }
    }
    return [...map.values()].map(e => ({ ...e, status: skillStatus[e.key] || 'To Learn' })).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
}

/** Business skills you practise by using the workspace itself (counts of real activity, not a mastery score). */
function activitySkills() {
    const tests = ideas.flatMap(i => i.marketTests), reached = tests.reduce((a, t) => a + t.sample, 0);
    const priced = ideas.filter(i => i.finance.priceOneTime + i.finance.priceMonthly > 0).length;
    const comps = ideas.reduce((a, i) => a + i.competitors.length, 0);
    const steps = ideas.flatMap(i => flatTasks(i.checklist)), done = steps.filter(c => c.done).length;
    const plans = ideas.reduce((a, i) => a + i.aiPlans.length, 0), logs = ideas.reduce((a, i) => a + i.logs.length, 0);
    return [
        ['Customer discovery & validation', 'fa-flask', tests.length, `${tests.length} test(s), ${reached} people reached`],
        ['Unit economics & financial modelling', 'fa-chart-column', priced, `${priced} idea(s) with pricing modelled`],
        ['Competitive analysis', 'fa-chess', comps, `${comps} competitor(s) tracked`],
        ['Project planning & execution', 'fa-list-check', done, `${done} of ${steps.length} roadmap tasks done`],
        ['AI-assisted research & prompting', 'fa-wand-magic-sparkles', plans, `${plans} AI plan(s) saved`],
        ['Reflection & pivoting', 'fa-timeline', logs, `${logs} log note(s)`]
    ];
}

function renderSkills() {
    const body = $('#skills-body'); if (!body) return;
    const all = computeSkills();
    const count = s => all.filter(x => x.status === s).length;
    const learned = count('Learned'), learning = count('Learning'), toLearn = count('To Learn');
    const pct = all.length ? Math.round(learned / all.length * 100) : 0;
    const shared = all.filter(s => s.ideas.length > 1).length;
    const first = all.filter(s => s.status !== 'Learned').slice(0, 5);
    const groups = [...SKILL_CATS, SKILL_CAT_OTHER].map(c => [c, all.filter(s => s.cat[0] === c[0])]).filter(([, l]) => l.length);
    const skillRow = s => `<li class="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-950/60 border border-slate-800">
        <div class="min-w-0"><p class="font-semibold ${s.status === 'Learned' ? 'line-through text-slate-400' : 'text-slate-100'}">${esc(s.name)}</p>
        <p class="text-[11px] text-slate-400 truncate" title="${esc(s.ideas.map(x => x.title).join(' · '))}">Used in ${s.ideas.length} idea${s.ideas.length > 1 ? 's' : ''}: ${esc(s.ideas.map(x => x.title).join(' · '))}</p></div>
        <label class="sr-only" for="sk-${esc(s.key.replace(/[^\w]/g, '_'))}">Status of ${esc(s.name)}</label>
        <select id="sk-${esc(s.key.replace(/[^\w]/g, '_'))}" data-skill="${esc(s.key)}" class="field !w-auto !py-1">${optionsHtml(SKILL_STATES, s.status)}</select></li>`;
    body.innerHTML = !all.length ? '<p class="text-slate-300 text-center py-10">No skills listed yet. Add "Required Skills" to your ideas and they will appear here.</p>' : `
    <div class="grid grid-cols-2 sm:grid-cols-5 gap-3">
        ${kpi('Unique skills', all.length)}
        ${kpi('Learned', learned, 'text-emerald-300', pct + '% done')}
        ${kpi('Learning now', learning, 'text-amber-300')}
        ${kpi('Still to learn', toLearn, 'text-rose-300')}
        ${kpi('Shared by 2+ ideas', shared, 'text-cyan-300', 'Learn once, reuse')}
    </div>
    <div class="h-2 bg-slate-800 rounded-full overflow-hidden" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Skills learned"><div class="h-full bg-emerald-500" style="width:${pct}%"></div></div>
    ${first.length ? `<div class="${card}">
        ${h3('fa-arrow-up-wide-short', 'text-amber-300', 'Learn these first')}
        <p class="hint">Ranked by how many ideas need the skill, weighted by idea priority (High 3, Medium 2, Low 1). It is a simple ordering, not an estimate of how hard a skill is.</p>
        <ol class="space-y-1.5 list-decimal ml-5">${first.map(s => `<li class="text-slate-100"><span class="font-semibold">${esc(s.name)}</span> <span class="text-slate-300">· needed by ${s.ideas.length} idea${s.ideas.length > 1 ? 's' : ''}${s.hi ? ', including a high-priority one' : ''}</span></li>`).join('')}</ol>
    </div>` : '<p class="text-emerald-200 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3 py-2">You have marked every listed skill as learned.</p>'}
    ${groups.map(([c, list]) => `<div class="${card}">
        ${h3('fa-layer-group', 'text-slate-100', `<span class="px-2 py-0.5 rounded-lg border ${c[2]}">${esc(c[0])}</span>`, `<span class="text-[11px] text-slate-300">${list.filter(x => x.status === 'Learned').length}/${list.length} learned</span>`)}
        <ul class="space-y-2">${list.map(skillRow).join('')}</ul>
    </div>`).join('')}
    <div class="${card}">
        ${h3('fa-briefcase', 'text-cyan-300', 'Business skills you build by using this workspace')}
        <ul class="grid grid-cols-1 sm:grid-cols-2 gap-2">${activitySkills().map(([n, icon, c, d]) => `<li class="flex items-start gap-3 p-2.5 rounded-xl bg-slate-950/60 border border-slate-800"><i class="fa-solid ${icon} ${c ? 'text-emerald-300' : 'text-slate-500'} mt-0.5" aria-hidden="true"></i><div><p class="font-semibold text-slate-100">${n}</p><p class="text-slate-300">${esc(d)} <span class="text-[11px] ${c ? 'text-emerald-300' : 'text-slate-400'}">(${c ? 'practised' : 'not started yet'})</span></p></div></li>`).join('')}</ul>
        <p class="hint">These show practice (how much you've done), not how well you've mastered it.</p>
    </div>
    <p class="hint">The technical skills come from the "Required Skills" field of each idea, so the map is only as complete as what you entered. Categories are guessed from keywords, and Learned / Learning / To Learn is your own judgement.</p>`;
}

/* =====================================================================
   11. FORM: create / edit
   ===================================================================== */
function toggleCustomSource() {
    const custom = isCustomSource($('#form-source-type').value);
    $('#form-custom-source-box').classList.toggle('hidden', !custom);
    if (!custom) $('#form-custom-source-text').value = '';
}
function openForm(id, trigger) {
    const i = id ? byId(id) : null;
    const ideaWizard = window.ivGuidedWizards?.['idea-form'];
    const resumableIdeaDraft = !i ? ideaWizard?.getDraft?.() : null;
    let didResumeIdeaDraft = false;
    window.ivOpeningIdeaForm = true;
    $('#idea-form').reset();
    window.ivOpeningIdeaForm = false;
    $('#form-error').classList.add('hidden');
    $('#form-idea-id').value = '';
    $('#form-modal-title').textContent = i ? 'Edit Startup Idea' : 'Add New Startup Idea';
    if (i) {
        const set = (k, v) => { $('#form-' + k).value = v; };
        $('#form-idea-id').value = i.id;
        set('title', i.title); set('category', i.category); set('source-type', i.source); set('custom-source-text', i.customSource);
        set('stage', i.stage); set('priority', i.priority); set('success-rate', i.successRate); set('risk-level', i.riskLevel);
        set('cost-initial', i.costInitial); set('cost-monthly', i.costMonthly); set('cost-marketing', i.costMarketing);
        set('description', i.description); set('skills', i.skills.join(', ')); set('target-market', i.targetMarket);
        set('monetization', i.monetization); set('source-link', i.sourceLink); set('tags', i.tags.join(', '));
    } else if (resumableIdeaDraft) {
        const resume = window.confirm('An unfinished startup idea draft is saved in this browser. Resume it? Choose Cancel to discard the saved draft and start fresh.');
        if (resume) didResumeIdeaDraft = !!ideaWizard?.restoreDraft?.(resumableIdeaDraft);
        else ideaWizard?.clearSavedDraft?.();
    }
    if (!didResumeIdeaDraft) ideaWizard?.show?.(0, false);
    toggleCustomSource();
    openDialog($('#create-modal'), trigger);
}
function hasIdeaCapacity() { return ideas.length < MAX_IDEAS; }
function canAddIdea() {
    if (hasIdeaCapacity()) return true;
    toast(`Workspace limit reached (${MAX_IDEAS} ideas). Export a backup, then delete an idea before adding or duplicating another.`, { icon: 'fa-triangle-exclamation', color: 'text-rose-300' });
    return false;
}

function submitForm(e) {
    e.preventDefault();
    const v = k => $('#form-' + k).value, err = $('#form-error');
    const fail = m => { err.textContent = m; err.classList.remove('hidden'); };
    if (!v('title').trim()) return fail('Please enter a title.');
    if (!v('category').trim()) return fail('Please choose a category.');
    if (!v('source-type').trim()) return fail('Please choose a source or origin.');
    if (!v('stage').trim()) return fail('Please choose the current execution stage.');
    if (!v('priority').trim()) return fail('Please choose a priority level.');
    if (!v('description').trim()) return fail('Please describe the problem and solution.');
    if (isCustomSource(v('source-type')) && !v('custom-source-text').trim()) return fail('Please specify the custom source or branch details.');
    if (v('source-link').trim() && !safeUrl(v('source-link'))) return fail('Reference URL must start with http:// or https://');
    const id = v('idea-id'), existing = id ? byId(id) : null;
    if (!existing && !canAddIdea()) return;
    const data = {
        ...(existing || { id: uid(), finance: FINANCE_DEFAULTS, checklist: defaultChecklist(), logs: [{ id: uid(), date: today(), text: 'Idea initialized in workspace.' }] }),
        title: v('title'), category: v('category'), source: v('source-type'), customSource: v('custom-source-text'), stage: v('stage'), priority: v('priority'),
        successRate: v('success-rate'), riskLevel: v('risk-level'), costInitial: v('cost-initial'), costMonthly: v('cost-monthly'), costMarketing: v('cost-marketing'),
        description: v('description'), skills: v('skills'), targetMarket: v('target-market'), monetization: v('monetization'), sourceLink: v('source-link'), tags: v('tags'),
        updatedAt: new Date().toISOString()
    };
    const clean = normalizeIdea(data);
    const saved = commit(() => { if (existing) ideas[ideas.indexOf(existing)] = clean; else ideas.unshift(clean); }, existing ? 'Idea updated.' : 'New idea added.');
    if (saved) closeDialog($('#create-modal'));
    else fail('The idea is visible in this tab, but it could not be saved. Your form has been kept open. Export the workspace and resolve browser storage before closing.');
}

/* =====================================================================
   12. ACTIONS (single delegated click handler: no inline JS in markup)
   ===================================================================== */
function touch(i) { i.updatedAt = new Date().toISOString(); }

async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch {
        try { const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; } catch { return false; }
    }
}

function workspaceBackupPayload({ strict = false } = {}) {
    if (strict && (hasPendingRecovery() || toolsRecoveryNeeded)) throw new Error('One or more sections need local data recovery. Resolve recovery warnings before saving a complete cloud snapshot.');
    if (ideaRecoveryPending) throw new Error('Saved startup ideas need recovery. Import a valid backup before exporting or syncing the full workspace.');
    return {
        app: 'InnoVault', kind: 'workspace', format: 'innovault-workspace', version: SCHEMA_VERSION,
        schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(),
        storageModel: 'Data normally lives in this browser only. This JSON is a portable manual backup; it does not provide automatic real-time synchronization. Action plans and local team labels/tasks are included as private backup data, not shared cloud collaboration. API keys are intentionally excluded.',
        ideas,
        ...(skillsRecoveryPending ? {} : { skillStatus: { ...skillStatus } }),
        ...(prefsRecoveryPending ? {} : { preferences: { currency: prefs.currency, usdPerInr: prefs.usdPerInr, ai: { provider: prefs.ai.provider, models: { ...prefs.ai.models }, remember: !!prefs.ai.remember } } }),
        ...(metaRecoveryPending ? {} : { founderProgress: { ...meta, badges: Array.isArray(meta.badges) ? [...meta.badges] : null } }),
        ...(problemRecoveryRequired ? {} : { problemBoard: { version: 1, problems, ...(!voteRecoveryRequired ? { votes: [...voted] } : {}) } }),
        ...(!toolsRecoveryNeeded ? { toolsWorkspace: cloneToolData(toolData) } : {}),
        ...(Array.isArray(ivPlans) ? { actionPlans: { version: 1, plans: ivPlans } } : {}),
        ...(Array.isArray(ivTeams) ? { localTeamWorkspace: { version: 1, teams: ivTeams } } : {}),
        recoveryWarnings: [
            ...(skillsRecoveryPending ? ['Skill status was omitted because its saved data needs recovery.'] : []),
            ...(prefsRecoveryPending ? ['Preferences were omitted because their saved data needs recovery.'] : []),
            ...(metaRecoveryPending ? ['Founder XP/streak/badge progress was omitted because its saved data needs recovery.'] : []),
            ...(problemRecoveryRequired ? ['Problem Board records were omitted because their saved data needs recovery.'] : []),
            ...(voteRecoveryRequired ? ['Problem Board vote history was omitted because its saved data needs recovery.'] : []),
            ...(toolsRecoveryNeeded ? ['Explore & Tools records were omitted because their saved data needs recovery.'] : [])
        ]
    };
}
function exportJSON() {
    if (ideaRecoveryPending) return toast('A complete workspace backup cannot be created because the saved ideas are corrupt or unreadable. No incomplete backup was downloaded. Import a known-good backup or review the recovery copy first.', { icon: 'fa-triangle-exclamation', color: 'text-rose-300' });
    let payload; try { payload = workspaceBackupPayload(); } catch (e) { return toast(str(e.message,240), { icon:'fa-triangle-exclamation', color:'text-rose-300' }); }
    return downloadJsonFile(payload, `InnoVault_Workspace_${today()}.json`, 'Workspace JSON');
}
function validateIdeaImportArray(arr) {
    if (!Array.isArray(arr)) throw new Error('This file does not contain an ideas array.');
    if (arr.length > 5000) throw new Error('The file contains more than 5,000 source records; split it into smaller exports.');
    return validateIdeaRecordArray(arr, 'Import file');
}
function normalizedPrefsForImport(p) {
    if (!p || typeof p !== 'object' || Array.isArray(p)) throw new Error('Preferences section must be an object.');
    if (p.currency != null && typeof p.currency !== 'string') throw new Error('Preferences currency must be a string.');
    if (p.usdPerInr != null && (p.usdPerInr === '' || !Number.isFinite(Number(p.usdPerInr)) || Number(p.usdPerInr) < 0.001 || Number(p.usdPerInr) > 1)) throw new Error('Preferences exchange rate must be a finite number between 0.001 and 1.');
    const next = { currency: oneOf(p.currency, ['INR', 'USD'], 'INR'), usdPerInr: num(p.usdPerInr, 0.001, 1, 0.012), ai: { provider: 'gemini', models: { ...AI_DEFAULTS }, remember: false } };
    if (p.ai != null && (typeof p.ai !== 'object' || Array.isArray(p.ai))) throw new Error('AI preferences are malformed.');
    if (p.ai) {
        if (p.ai.provider != null && typeof p.ai.provider !== 'string') throw new Error('AI provider must be a string.');
        if (p.ai.remember != null && typeof p.ai.remember !== 'boolean') throw new Error('AI remember setting must be true or false.');
        next.ai.provider = oneOf(p.ai.provider, ['gemini', 'claude'], 'gemini');
        next.ai.remember = !!p.ai.remember;
        if (p.ai.models != null && (typeof p.ai.models !== 'object' || Array.isArray(p.ai.models))) throw new Error('AI model settings are malformed.');
        if (p.ai.models && ((p.ai.models.gemini != null && (typeof p.ai.models.gemini !== 'string' || p.ai.models.gemini.length > 80)) || (p.ai.models.claude != null && (typeof p.ai.models.claude !== 'string' || p.ai.models.claude.length > 80)))) throw new Error('AI model names must be strings of at most 80 characters.');
        next.ai.models = { gemini: str(p.ai.models?.gemini, 80) || AI_DEFAULTS.gemini, claude: str(p.ai.models?.claude, 80) || AI_DEFAULTS.claude };
    }
    return next;
}
function importJSON(file) {
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) return toast('File is too large (maximum 5 MB). No data was imported.', { icon: 'fa-triangle-exclamation', color: 'text-rose-300' });
    toast('Reading workspace JSON…', { icon: 'fa-file-import', color: 'text-indigo-300' });
    const r = new FileReader();
    r.onload = () => {
        try {
            let j;
            try { j = JSON.parse(r.result); } catch { throw new Error('The file is not valid JSON. Check the file contents and try again.'); }
            const legacyArray = Array.isArray(j);
            if (!legacyArray && (!j || typeof j !== 'object')) throw new Error('The top-level JSON value must be an object or an older ideas array.');
            if (!legacyArray && j.app && j.app !== 'InnoVault') throw new Error('This file identifies a different application, not InnoVault.');
            if (!legacyArray && j.kind && !['workspace', 'ideas', undefined].includes(j.kind)) throw new Error('This is not a workspace file. Use the matching Import option for this data type.');
            const sourceIdeas = legacyArray ? j : j.ideas;
            const compatibleIdeas = validateIdeaImportArray(sourceIdeas);
            if (ideaRecoveryPending && compatibleIdeas.length === 0) throw new Error('An empty ideas file cannot safely recover a damaged workspace. Choose a valid backup with at least one idea, or use the separately confirmed Reset action after reviewing the recovery warning.');
            if (!legacyArray && j.format && j.format !== 'innovault-workspace') throw new Error('Unsupported InnoVault export format.');
            if (!legacyArray) {
                for (const versionValue of [j.schemaVersion, j.version]) {
                    if (versionValue == null || versionValue === '') continue;
                    if (!Number.isInteger(Number(versionValue)) || Number(versionValue) < 1) throw new Error('Workspace schema version is malformed. No data was imported.');
                    if (Number(versionValue) > SCHEMA_VERSION) throw new Error(`This file uses newer schema version ${versionValue}; this app supports version ${SCHEMA_VERSION}. Update the app before importing it.`);
                }
            }

            const incoming = normalizeList(compatibleIdeas);
            const existingIds = new Set(ideas.map(i => i.id));
            const conflicts = incoming.filter(i => existingIds.has(i.id));
            let policy = 'skip';
            if (conflicts.length) {
                const answer = prompt(`Import found ${conflicts.length} ID conflict(s). Choose how to handle them:
1 = Replace matching local ideas with imported versions
2 = Keep local versions (skip conflicts)
3 = Keep both (import conflicts as new copies)
Cancel = abort import`, '2');
                if (answer === null) return toast('Import cancelled; no workspace changes were made.', { icon: 'fa-circle-info', color: 'text-indigo-300' });
                if (!['1', '2', '3'].includes(answer.trim())) return toast('Invalid conflict choice. Import cancelled; no changes were made.', { icon: 'fa-triangle-exclamation', color: 'text-rose-300' });
                policy = ({ '1': 'replace', '2': 'skip', '3': 'both' })[answer.trim()];
            }
            const map = new Map(ideas.map(i => [i.id, i]));
            let added = 0, replaced = 0, skipped = 0;
            incoming.forEach(i => {
                if (map.has(i.id)) {
                    if (policy === 'replace') { map.set(i.id, i); replaced++; }
                    else if (policy === 'both') {
                        const copy = { ...i, id: uid(), title: (i.title || 'Imported idea').slice(0, 130) + ' (imported copy)' };
                        while (map.has(copy.id)) copy.id = uid();
                        map.set(copy.id, normalizeIdea(copy)); added++;
                    } else skipped++;
                } else { map.set(i.id, i); added++; }
            });
            if (map.size > MAX_IDEAS) throw new Error(`Import would exceed the ${MAX_IDEAS}-idea limit. No changes were made.`);
            const mergedIdeas = [...map.values()];
            const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
            let nextSkills = null, nextPrefs = null, nextMeta = null, nextProblems = null, nextVotes = null, nextTools = null, nextPlans = null, nextTeams = null;
            const hasPlans = !legacyArray && Object.prototype.hasOwnProperty.call(j, 'actionPlans');
            const hasTeams = !legacyArray && Object.prototype.hasOwnProperty.call(j, 'localTeamWorkspace');
            const hasSkills = !legacyArray && Object.prototype.hasOwnProperty.call(j, 'skillStatus');
            const hasPrefs = !legacyArray && Object.prototype.hasOwnProperty.call(j, 'preferences');
            const hasMeta = !legacyArray && Object.prototype.hasOwnProperty.call(j, 'founderProgress');
            const hasBoard = !legacyArray && Object.prototype.hasOwnProperty.call(j, 'problemBoard');
            const hasTools = !legacyArray && Object.prototype.hasOwnProperty.call(j, 'toolsWorkspace');
            if (hasSkills && j.skillStatus == null) throw new Error('Skill status section is present but empty/malformed; omit it only if no skill data is included.');
            if (hasPrefs && j.preferences == null) throw new Error('Preferences section is present but empty/malformed; omit it only if no preferences are included.');
            if (hasMeta && j.founderProgress == null) throw new Error('Founder progress section is present but empty/malformed; omit it only if no progress data is included.');
            if (hasBoard && j.problemBoard == null) throw new Error('Problem Board section is present but empty/malformed; omit it only if no board data is included.');
            if (hasTools && j.toolsWorkspace == null) throw new Error('Explore & Tools section is present but empty/malformed.');
            if (hasPlans) {
                if (!isObj(j.actionPlans) || !Array.isArray(j.actionPlans.plans) || j.actionPlans.plans.length > 250 || j.actionPlans.plans.some(p=>!isObj(p)||typeof p.goal!=='string'||!Array.isArray(p.steps)||p.steps.length>100)) throw new Error('Action Plans section is malformed or exceeds the 250-plan / 100-step limit.');
                const localPlans = ivNormalizePlanArray(ivPlans), incomingPlans = ivNormalizePlanArray(j.actionPlans.plans), planMap = new Map(localPlans.map(p=>[p.id,p]));
                if(incomingPlans.length!==j.actionPlans.plans.length) throw new Error('Action Plans contains invalid records. No data was imported.');
                incomingPlans.forEach(p=>{ if(!planMap.has(p.id)) planMap.set(p.id,p); });
                nextPlans = [...planMap.values()];
                if(nextPlans.length>250) throw new Error('The merged workspace would exceed 250 action plans. No changes were made.');
            }
            if (hasTeams) {
                if (!isObj(j.localTeamWorkspace) || !Array.isArray(j.localTeamWorkspace.teams) || j.localTeamWorkspace.teams.length > 100 || j.localTeamWorkspace.teams.some(t=>!isObj(t)||typeof t.name!=='string'||(t.members!=null&&(!Array.isArray(t.members)||t.members.length>100))||(t.tasks!=null&&(!Array.isArray(t.tasks)||t.tasks.length>500))||(Array.isArray(t.tasks)&&t.tasks.some(x=>!isObj(x)||(Array.isArray(x.comments)&&x.comments.length>100))))) throw new Error('Local Team Workspace section is malformed or exceeds the team/member/task/comment limits.');
                const localTeams = ivNormalizeTeamArray(ivTeams), incomingTeams = ivNormalizeTeamArray(j.localTeamWorkspace.teams), teamMap = new Map(localTeams.map(t=>[t.id,t]));
                if(incomingTeams.length!==j.localTeamWorkspace.teams.length) throw new Error('Local Team Workspace contains invalid records. No data was imported.');
                incomingTeams.forEach(t=>{ if(!teamMap.has(t.id)) teamMap.set(t.id,t); });
                nextTeams = [...teamMap.values()];
                if(nextTeams.length>100) throw new Error('The merged workspace would exceed 100 local teams. No changes were made.');
            }
            if (hasSkills) { if (!isObj(j.skillStatus)) throw new Error('Skill status section must be an object.'); nextSkills = cleanSkillStatus(j.skillStatus); }
            if (hasPrefs) nextPrefs = normalizedPrefsForImport(j.preferences);
            if (hasMeta) nextMeta = normalizeMetaRecord(j.founderProgress);
            if (hasBoard) {
                if (!isObj(j.problemBoard) || !Array.isArray(j.problemBoard.problems)) throw new Error('Problem Board section is malformed.');
                if (j.problemBoard.problems.length > 1000 || j.problemBoard.problems.some(x => !isObj(x) || !(str(x.title, 150) || str(x.desc, 2000)))) throw new Error('Problem Board contains invalid records or exceeds 1,000 records.');
                if (j.problemBoard.votes != null && (!Array.isArray(j.problemBoard.votes) || j.problemBoard.votes.some(x => typeof x !== 'string'))) throw new Error('Problem Board vote history is malformed.');
                if (voteRecoveryRequired && !Array.isArray(j.problemBoard.votes)) throw new Error('Saved vote history needs recovery; this backup has no vote section, so it cannot safely replace the damaged vote data.');
                const pm = new Map(problems.map(p => [p.id, p]));
                j.problemBoard.problems.map(normalizeProblem).forEach(p => { if (!pm.has(p.id)) pm.set(p.id, p); });
                nextProblems = [...pm.values()].slice(0, 1000);
                nextVotes = new Set([...voted, ...(j.problemBoard.votes || [])].slice(0, 2000));
            }
            if (hasTools) {
                const incomingTools = normalizeToolData(j.toolsWorkspace);
                nextTools = toolsRecoveryNeeded ? incomingTools : mergeToolData(toolData, incomingTools);
            }

            const entries = [[STORE_KEY, JSON.stringify({ version: SCHEMA_VERSION, savedAt: new Date().toISOString(), ideas: mergedIdeas })]];
            if (hasSkills) entries.push([SKILLS_KEY, JSON.stringify(nextSkills)]);
            if (hasPrefs) entries.push([PREF_KEY, JSON.stringify(nextPrefs)]);
            if (hasMeta) entries.push([META_KEY, JSON.stringify(nextMeta)]);
            if (hasBoard) { entries.push([PROBLEMS_KEY, JSON.stringify({ version: 1, savedAt: new Date().toISOString(), problems: nextProblems })]); entries.push([VOTED_KEY, JSON.stringify([...nextVotes])]); }
            if (hasTools) entries.push([TOOLS_KEY, JSON.stringify({ version: 1, savedAt: new Date().toISOString(), data: nextTools })]);
            if (hasPlans) entries.push([IV_PLAN_KEY, JSON.stringify(nextPlans)]);
            if (hasTeams) entries.push([IV_TEAM_KEY, JSON.stringify(nextTeams)]);
            if (!writeStorageBatch(entries)) return;

            const oldIdeas = ideas;
            ideas = mergedIdeas;
            undoSnapshot = hasPendingRecovery() ? null : JSON.stringify(oldIdeas);
            ideaRecoveryPending = false;
            if (hasSkills) { skillStatus = Object.assign(Object.create(null), nextSkills); skillsRecoveryPending = false; }
            if (hasPrefs) { prefs = nextPrefs; prefsRecoveryPending = false; }
            if (hasMeta) { meta = { ...meta, ...nextMeta }; metaRecoveryPending = false; }
            if (hasBoard) { problems = nextProblems; voted = nextVotes; problemRecoveryRequired = false; voteRecoveryRequired = false; }
            if (hasTools) { toolData = nextTools; toolsRecoveryNeeded = false; $('#tools-error')?.classList.add('hidden'); }
            if (hasPlans) ivPlans = nextPlans;
            if (hasTeams) ivTeams = nextTeams;
            clearStorageFailure(); renderAll(); renderProblems(); renderTools(); if (typeof ivRenderAll === 'function') ivRenderAll();
            const additional = [hasSkills ? 'skills restored' : '', hasPrefs ? 'preferences restored' : '', hasMeta ? 'founder progress restored' : '', hasBoard ? 'Problem Board merged' : '', hasTools ? 'Explore & Tools records merged' : '', hasPlans ? 'Action Plans merged (matching local IDs kept)' : '', hasTeams ? 'local Team Workspace merged (matching local IDs kept)' : ''].filter(Boolean);
            const stillRecovering = [ideaRecoveryPending ? 'workspace' : '', skillsRecoveryPending ? 'skill status' : '', prefsRecoveryPending ? 'preferences' : '', metaRecoveryPending ? 'founder progress' : '', problemRecoveryRequired ? 'Problem Board' : '', voteRecoveryRequired ? 'vote history' : '', toolsRecoveryNeeded ? 'Explore & Tools' : ''].filter(Boolean);
            const note = stillRecovering.length ? ` Remaining recovery needed: ${stillRecovering.join(', ')}; those sections were not overwritten.` : ' API keys are not included in exports.';
            toast(`Import applied: ${added} added, ${replaced} replaced, ${skipped} skipped.${additional.length ? ' Also: ' + additional.join(', ') + '.' : ''}${note}`, { icon: stillRecovering.length ? 'fa-triangle-exclamation' : 'fa-circle-check', color: stillRecovering.length ? 'text-rose-300' : 'text-emerald-300' });
        } catch (e) {
            toast(`Could not import workspace: ${str(e.message || 'Invalid file structure', 240)}`, { icon: 'fa-triangle-exclamation', color: 'text-rose-300' });
        }
    };
    r.onerror = () => toast('Could not read the selected file. Check file permissions and try again; no workspace data was imported.', { icon: 'fa-triangle-exclamation', color: 'text-rose-300' });
    r.onabort = () => toast('Workspace import was interrupted. No data was intentionally changed; select the file again to retry.', { icon: 'fa-triangle-exclamation', color: 'text-rose-300' });
    try { r.readAsText(file); } catch (e) { toast('The selected file could not be opened by the browser. Choose a local JSON file and try again.', { icon: 'fa-triangle-exclamation', color: 'text-rose-300' }); }
}

document.addEventListener('click', async e => {
    const el = e.target.closest('[data-action]'); if (!el) return;
    const act = el.dataset.action, id = el.dataset.id, sub = el.dataset.sub, i = active();
    switch (act) {
        case 'new': openForm(null, el); break;
        case 'spark': openDialog($('#spark-modal'), el); spinSpark(); break;
        case 'close-spark': clearInterval(sparkTimer); closeDialog($('#spark-modal')); break;
        case 'spark-spin': spinSpark(); break;
        case 'spark-add': addSpark(); break;
        case 'nav': showView(el.dataset.view); break;
        case 'news-period': news.period = el.dataset.v; loadNews(news.period); break;
        case 'news-tag': news.tag = el.dataset.v; renderNews(); renderLive(); break;
        case 'news-refresh': loadNews(news.period, true); break;
        case 'prob-toggle-form': toggleProbForm(); break;
        case 'prob-vote': voteProblem(sub); break;
        case 'prob-idea': problemToIdea(sub); break;
        case 'prob-project': problemToProject(sub); break;
        case 'prob-comment': addProblemComment(sub); break;
        case 'prob-del': deleteProblem(sub); break;
        case 'prob-export': exportProblems(); break;
        case 'challenge-done': if (meta.challengeDone !== today()) { const oldMeta = { ...meta }; meta.challengeDone = today(); meta.bonusXp += 10; const saved = saveMeta(); renderJourney(); confetti(30); toast(saved ? 'Quest complete! +10 XP' : 'Quest marked complete in this tab, but XP progress could not be saved.', { icon: saved ? 'fa-trophy' : 'fa-triangle-exclamation', color: saved ? 'text-amber-300' : 'text-rose-300' }); } break;
        case 'edit': openForm(id, el); break;
        case 'edit-active': if (i) openForm(i.id, el); break;
        case 'close-modal': closeDialog($('#create-modal')); break;
        case 'skills': renderSkills(); openDialog($('#skills-modal'), el); break;
        case 'close-skills': closeDialog($('#skills-modal')); break;
        case 'open': openDrawer(id, el); break;
        case 'close-drawer': closeDrawer(); break;
        case 'tab': ui.tab = el.dataset.tab; renderDrawer(); $('#drawer-body').scrollTop = 0; break;
        case 'currency': { const old = prefs.currency; prefs.currency = oneOf(el.dataset.value, ['INR', 'USD'], 'INR'); const saved = savePrefs(); if (!saved && prefsRecoveryPending) prefs.currency = old; renderAll(); if (!saved) toast('Currency changed in this tab only; saved preferences could not be updated.', { icon: 'fa-triangle-exclamation', color: 'text-rose-300' }); break; }
        case 'toggle-menu': toggleMenu(); break;
        case 'export': toggleMenu(false); exportJSON(); break;
        case 'set-rate': {
            toggleMenu(false);
            const cur = (1 / prefs.usdPerInr).toFixed(2), rawRate = prompt('How many ₹ equal 1 US dollar? (display only)', cur);
            if (rawRate !== null && rawRate.trim() !== '' && Number.isFinite(Number(rawRate)) && Number(rawRate) >= 1 && Number(rawRate) <= 1000) {
                const v = Number(rawRate);
                prefs.usdPerInr = 1 / v;
                const saved = savePrefs(); renderAll();
                toast(saved ? `Rate set: $1 = ₹${v.toFixed(2)}` : `Rate changed in this tab ($1 = ₹${v.toFixed(2)}) but could not be saved.`, {
                    icon: saved ? 'fa-circle-check' : 'fa-triangle-exclamation', color: saved ? 'text-emerald-400' : 'text-rose-300'
                });
            }
            break;
        }
        case 'reset': {
            toggleMenu(false);
            const promptText = ideaRecoveryPending
                ? 'The saved workspace could not be backed up, so the original may be unrecoverable from this tab. Replace it with the 2 sample ideas anyway? Importing a valid backup is safer. This choice may overwrite the original saved value if storage permits.'
                : 'Replace ALL current ideas with the 2 sample ideas? You can undo this right after.';
            if (confirm(promptText)) {
                const wasRecoveryPending = ideaRecoveryPending;
                ideaRecoveryPending = false;
                const saved = commit(() => { ideas = sampleIdeas(); }, 'Sample ideas loaded.', { undoable: true });
                if (wasRecoveryPending && !saved) ideaRecoveryPending = true;
            }
            break;
        }
        case 'reset-filters': $('#search-bar').value = ''; ['filter-source', 'filter-stage', 'filter-priority'].forEach(k => { $('#' + k).value = ''; }); $('#sort-by').value = 'updated'; renderGrid(); break;
        case 'undo': undo(); break;
        case 'delete': { const d = byId(id); if (d && confirm(`Delete the idea "${d.title.slice(0, 80)}"? You can use Undo immediately afterward.`)) commit(() => { ideas = ideas.filter(x => x.id !== id); }, `Deleted "${d.title.slice(0, 40)}".`, { undoable: true, icon: 'fa-trash', color: 'text-rose-300' }); break; }
        case 'duplicate': { const d = byId(id); if (d && canAddIdea()) { const copy = normalizeIdea({ ...JSON.parse(JSON.stringify(d)), id: uid(), title: d.title.slice(0, 140) + ' (copy)', updatedAt: new Date().toISOString() }); commit(() => { ideas.unshift(copy); }, 'Idea duplicated.'); } break; }
        case 'toggle-check': { const r = i && findTask(i.checklist, sub); if (r) { const before = i.checklist.filter(c => c.done).length; setDeep(r.node, !r.node.done); syncDone(i.checklist); touch(i); saveNow(); renderStats(); renderGrid(); renderJourney(); renderDrawer(); if (i.checklist.filter(c => c.done).length > before) confetti(); } break; }
        case 'del-check': { const r = i && findTask(i.checklist, sub); if (r && confirm(`Delete "${r.node.text.slice(0, 80)}"${r.node.children.length ? ' and all its subtasks' : ''}?`)) commit(() => { r.arr.splice(r.arr.indexOf(r.node), 1); syncDone(i.checklist); touch(i); }, r.node.children.length ? 'Deleted with its tasks.' : 'Deleted.', { undoable: true, icon: 'fa-trash', color: 'text-rose-300' }); break; }
        case 'add-sub': if (i) { ui.addingTo = ui.addingTo === sub ? null : sub; ui.collapsed.delete(sub); renderDrawer(); setTimeout(() => $('[data-form="subtask"] input[type=text]')?.focus(), 0); } break;
        case 'cancel-add': ui.addingTo = null; renderDrawer(); break;
        case 'toggle-collapse': ui.collapsed.has(sub) ? ui.collapsed.delete(sub) : ui.collapsed.add(sub); renderDrawer(); break;
        case 'expand-all': ui.collapsed.clear(); renderDrawer(); break;
        case 'collapse-all': if (i) { flatTasks(i.checklist).filter(c => c.children.length).forEach(c => ui.collapsed.add(c.id)); ui.addingTo = null; renderDrawer(); } break;
        case 'edit-task': {
            const r = i && findTask(i.checklist, sub); if (!r) break;
            const v = prompt('Edit this item:', r.node.text);
            if (v !== null && str(v, 300)) { r.node.text = str(v, 300); touch(i); saveNow(); renderAll(); }
            break;
        }
        case 'del-log': if (i) { const item = i.logs.find(x => x.id === sub); if (item && confirm('Delete this note? This cannot be undone.')) { const old = i.logs; i.logs = i.logs.filter(x => x.id !== sub); touch(i); const saved = saveNow(); renderAll(); toast(saved ? 'Note deleted.' : 'Note deleted in this tab, but the deletion was not saved. Export before closing.', { icon: saved ? 'fa-trash' : 'fa-triangle-exclamation', color: saved ? 'text-rose-300' : 'text-rose-300' }); } } break;
        case 'del-test': if (i && confirm('Remove this market test result?')) commit(() => { i.marketTests = i.marketTests.filter(x => x.id !== sub); touch(i); }, 'Test removed.', { undoable: true }); break;
        case 'del-comp': if (i && confirm('Remove this competitor record?')) commit(() => { i.competitors = i.competitors.filter(x => x.id !== sub); touch(i); }, 'Competitor removed.', { undoable: true }); break;
        case 'ai-run': runAI(el.dataset.mode); break;
        case 'ai-copy': if (i) toast(await copyText(buildPrompt(i, el.dataset.mode)) ? 'Prompt copied. Paste it into Gemini, Claude or ChatGPT.' : 'Copy failed. Your browser blocked clipboard access.', { icon: 'fa-copy', color: 'text-amber-300' }); break;
        case 'ai-delete': if (i && confirm('Delete this saved AI plan?')) commit(() => { i.aiPlans = i.aiPlans.filter(x => x.id !== sub); ui.aiView = null; }, 'Plan deleted.', { undoable: true }); break;
        case 'ai-save-note': {
            const plan = i?.aiPlans.find(x => x.id === (ui.aiView || i.aiPlans.find(p => p.mode !== 'checklist')?.id));
            if (plan) { const first = plan.text.split('\n').map(s => s.replace(/[#*`]/g, '').trim()).find(s => s.length > 20) || 'AI plan generated.'; i.logs.unshift({ id: uid(), date: today(), text: ('AI note: ' + first).slice(0, 500) }); touch(i); const saved = saveNow(); toast(saved ? 'Added to your log.' : 'Added to the log in this tab, but could not be saved. Export before closing.', { icon: saved ? 'fa-circle-check' : 'fa-triangle-exclamation', color: saved ? 'text-emerald-300' : 'text-rose-300' }); }
            break;
        }
    }
});

document.addEventListener('submit', e => {
    if (e.target.id === 'idea-form') return submitForm(e);
    if (e.target.id === 'prob-form') return submitProblem(e);
    const kind = e.target.dataset.form; if (!kind) return;
    e.preventDefault();
    const i = active(); if (!i) return;
    const fd = Object.fromEntries(new FormData(e.target)), t = today();
    if (kind === 'log') { const text = str(fd.text, 1000); if (!text) return; i.logs.unshift({ id: uid(), date: t, text }); }
    else if (kind === 'check') { const text = str(fd.text, 300); if (!text) return; i.checklist.push({ id: uid(), text, done: false, due: isDate(fd.due) ? fd.due : '', children: [] }); }
    else if (kind === 'subtask') {
        const text = str(fd.text, 300); if (!text) return;
        const r = findTask(i.checklist, e.target.dataset.parent); if (!r) return;
        r.node.children.push({ id: uid(), text, done: false, due: isDate(fd.due) ? fd.due : '', children: [] });
        syncDone(i.checklist); ui.collapsed.delete(r.node.id); ui.addingTo = r.node.id;
    }
    else if (kind === 'test') {
        const sample = int(fd.sample, 1, 1e6, 1);
        i.marketTests.unshift({ id: uid(), date: isDate(fd.date) ? fd.date : t, type: oneOf(fd.type, TEST_TYPES, 'Other'), sample, positive: int(fd.positive, 0, sample, 0), wtp: num(fd.wtp, 0, 1e9, 0), notes: str(fd.notes, 500) });
    } else if (kind === 'comp') { const name = str(fd.name, 100); if (!name) return; i.competitors.unshift({ id: uid(), name, price: num(fd.price, 0, 1e9, 0), edge: str(fd.edge, 300) }); }
    touch(i); const saved = saveNow(); renderAll();
    const label = kind === 'test' ? 'Test logged.' : kind === 'comp' ? 'Competitor added.' : kind === 'check' ? 'Step added.' : kind === 'subtask' ? 'Task added.' : 'Note added.';
    toast(saved ? label : `${label} It remains in this tab but was not saved; export the workspace before closing.`, { icon: saved ? 'fa-circle-check' : 'fa-triangle-exclamation', color: saved ? 'text-emerald-400' : 'text-rose-300' });
    if (saved) setTimeout(() => $(`[data-form="${kind}"] input[type=text]`)?.focus(), 0);
});

/* live-updating inputs */
document.addEventListener('input', e => {
    const t = e.target;
    if (t.closest('#fin-form')) {
        const i = active(); if (!i) return;
        const raw = t.value;
        if (t.name === 'horizon') i.finance.horizon = oneOf(Number(raw), [12, 24, 36], 24);
        else if (t.dataset.top === 'true') i[t.name] = num(raw, 0, 1e12, 0);
        else i.finance[t.name] = normalizeFinance({ ...i.finance, [t.name]: raw })[t.name];
        touch(i); saveSoon(); renderFinResults(); renderStats(); renderGrid();
    } else if (t.matches('#search-bar')) renderGrid();
});
document.addEventListener('change', e => {
    const t = e.target, i = active();
    if (t.matches('#filter-source, #filter-stage, #filter-priority, #sort-by')) renderGrid();
    else if (t.matches('#form-source-type')) toggleCustomSource();
    else if (t.matches('select[data-skill]')) {
        const k = t.dataset.skill;
        skillStatus[k] = oneOf(t.value, SKILL_STATES, 'To Learn'); saveSkills(); renderSkills(); renderStats(); renderJourney();
        [...document.querySelectorAll('select[data-skill]')].find(s => s.dataset.skill === k)?.focus();
    }
    else if (t.matches('#ai-provider')) { prefs.ai.provider = oneOf(t.value, ['gemini', 'claude'], 'gemini'); savePrefs(); renderDrawer(); }
    else if (t.matches('#ai-model')) { prefs.ai.models[prefs.ai.provider] = str(t.value, 80) || AI_DEFAULTS[prefs.ai.provider]; savePrefs(); }
    else if (t.matches('#ai-key')) setKey(prefs.ai.provider, t.value.trim());
    else if (t.matches('#ai-remember')) { const k = getKey(prefs.ai.provider); const oldRemember = prefs.ai.remember; prefs.ai.remember = t.checked; const prefSaved = savePrefs(); if (!prefSaved) prefs.ai.remember = oldRemember; const keySaved = setKey(prefs.ai.provider, k); toast(prefSaved && keySaved ? (t.checked ? 'Key will be remembered in this browser only.' : 'Persistent key removed where browser permissions allowed; this tab uses session memory only.') : 'Could not confirm the key-storage change. The key remains in this tab’s memory; resolve browser storage before reloading.', { icon: prefSaved && keySaved ? 'fa-key' : 'fa-triangle-exclamation', color: prefSaved && keySaved ? 'text-amber-300' : 'text-rose-300' }); }
    else if (t.matches('#ai-history') && i) { ui.aiView = t.value; renderDrawer(); }
    else if (t.matches('#import-file')) { importJSON(t.files[0]); t.value = ''; toggleMenu(false); }
});

/* =====================================================================
   13. INIT
   ===================================================================== */
/* =====================================================================
   12b. ENGAGEMENT: streak, XP, badges, daily quest, idea spark, confetti
   ===================================================================== */
const REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const META_KEY = 'innovault_meta';
let meta = { streak: 0, best: 0, lastVisit: '', challengeDone: '', bonusXp: 0, sparks: 0, egg: false, newsSeen: false, badges: null };
function normalizeMetaRecord(m) {
    if (!m || typeof m !== 'object' || Array.isArray(m)) throw new Error('Invalid founder progress structure');
    const numeric = ['streak', 'best', 'bonusXp', 'sparks'];
    for (const k of numeric) if (Object.prototype.hasOwnProperty.call(m, k) && m[k] != null && (m[k] === '' || !Number.isFinite(Number(m[k])))) throw new Error(`Founder progress field ${k} must be numeric.`);
    for (const k of ['egg', 'newsSeen']) if (Object.prototype.hasOwnProperty.call(m, k) && typeof m[k] !== 'boolean') throw new Error(`Founder progress field ${k} must be true or false.`);
    if (m.badges != null && (!Array.isArray(m.badges) || m.badges.length > 100 || m.badges.some(b => typeof b !== 'string'))) throw new Error('Founder badge list is malformed.');
    const normalizeMetaDate = (v, field) => {
        if (v == null || v === '') return '';
        if (typeof v !== 'string') throw new Error(`Founder progress field ${field} must be a date string.`);
        if (isDate(v)) return v;
        const d = new Date(v);
        if (!Number.isFinite(d.getTime())) throw new Error(`Founder progress field ${field} contains an invalid date.`);
        return toLocalDate(d);
    };
    return {
        streak: int(m.streak, 0, 100000, 0), best: int(m.best, 0, 100000, 0),
        lastVisit: normalizeMetaDate(m.lastVisit, 'lastVisit'), challengeDone: normalizeMetaDate(m.challengeDone, 'challengeDone'),
        bonusXp: int(m.bonusXp, 0, 1e6, 0), sparks: int(m.sparks, 0, 1e6, 0), egg: m.egg == null ? false : m.egg, newsSeen: m.newsSeen == null ? false : m.newsSeen,
        badges: Array.isArray(m.badges) ? m.badges.slice(0, 50) : null
    };
}
function readMeta() {
    let raw = null;
    try {
        raw = storageGet(META_KEY);
        if (raw === null) return;
        const m = JSON.parse(raw);
        if (m === null) throw new Error('Invalid founder progress structure');
        meta = { ...meta, ...normalizeMetaRecord(m) };
    } catch (e) {
        metaRecoveryPending = true;
        if (raw === null) raw = safeReadRaw(META_KEY);
        const backupKey = preserveRawBackup(META_KEY, raw, 'meta');
        notifyStorageFailure(`Founder progress could not be read. ${backupKey ? `Recovery copy: ${backupKey}.` : 'The original value was left untouched.'} XP, streak and badge updates will not overwrite it until valid data is imported.`);
    }
}
function saveMeta() {
    if (metaRecoveryPending) { notifyStorageFailure('Founder progress was not saved because existing progress data needs recovery. Import a valid InnoVault export before saving XP, streaks or badges.'); return false; }
    try { storageSet(META_KEY, JSON.stringify(meta)); clearStorageFailure('meta'); return true; }
    catch { notifyStorageFailure('Founder progress could not be saved because browser storage is full or blocked. Progress may remain only in this tab.', 'meta'); return false; }
}

function touchStreak() {
    const t = today(); if (meta.lastVisit === t) return;
    meta.streak = meta.lastVisit === addDays(-1) ? meta.streak + 1 : 1;
    meta.best = Math.max(meta.best, meta.streak); meta.lastVisit = t; saveMeta();
}

const LEVELS = ['Dreamer', 'Explorer', 'Builder', 'Hustler', 'Founder', 'Visionary', 'Unicorn Hunter'];
const CHALLENGES = [
    'Talk to one real potential customer about their biggest headache.',
    'Write your idea in one sentence a 10-year-old would understand.',
    'Find 2 competitors (or workarounds) and note what they do badly.',
    'Ask a friend to guess what your product does from its title alone.',
    'Cut your MVP down to the one feature that matters. Delete the rest.',
    'How would you really find your first 10 customers? Write the exact places.',
    'Sketch your product on paper in 10 minutes. No tools allowed.',
    'Ask someone with the problem: what do you pay today to solve it?',
    'Pick the riskiest assumption in your Financials and design a test for it.',
    'Spend 30 focused minutes learning one skill from your Skill Map.',
    'Write a log note about something you changed your mind about this week.',
    'Take one vague roadmap step and break it into 3 small tasks.',
    'Would you pay your own price? Ask 3 people the same question.',
    'Show your idea to someone outside your branch and note what confuses them.'
];
const BADGES = [
    ['spark', 'fa-lightbulb', 'First Spark', 'Save your very first idea.', s => s.ideas >= 1],
    ['five', 'fa-bolt', 'Idea Machine', 'Keep five ideas alive at the same time.', s => s.ideas >= 5],
    ['talk', 'fa-comments', 'Customer Whisperer', 'Talk to ten real people about an idea.', s => s.reached >= 10],
    ['num', 'fa-calculator', 'Number Cruncher', 'Put a price on an idea and watch what the numbers say.', s => s.priced >= 1],
    ['spy', 'fa-user-secret', 'Market Detective', 'Track three competitors or alternatives.', s => s.comps >= 3],
    ['slay', 'fa-dragon', 'Task Slayer', 'Finish ten tasks across your roadmaps.', s => s.doneT >= 10],
    ['nest', 'fa-sitemap', 'Deep Diver', 'Break a task into sub-tasks.', s => s.deep],
    ['flame', 'fa-fire', 'Streak Keeper', 'Come back three days in a row.', () => meta.best >= 3],
    ['ai', 'fa-wand-magic-sparkles', 'AI Whisperer', 'Let an AI challenge one of your plans.', s => s.plans >= 1],
    ['news', 'fa-newspaper', 'Newshound', 'Read up on what startups are doing around the world right now.', () => meta.newsSeen],
    ['hunt', 'fa-binoculars', 'Problem Hunter', 'Post a real industry problem you have seen.', s => s.problems >= 1],
    ['voice', 'fa-bullhorn', 'Voice of Industry', 'Back three problems with "I face this too".', s => s.votes >= 3]
];

function founderStats() {
    // Starter records are examples, not work completed by the signed-in founder.
    const countedIdeas = ideas.filter(i => !i.sample);
    const tasks = countedIdeas.flatMap(i => flatTasks(i.checklist)), tests = countedIdeas.flatMap(i => i.marketTests);
    const s = {
        ideas: countedIdeas.length, tests: tests.length, reached: tests.reduce((a, t) => a + t.sample, 0),
        comps: countedIdeas.reduce((a, i) => a + i.competitors.length, 0), doneT: tasks.filter(c => c.done).length,
        logs: countedIdeas.reduce((a, i) => a + i.logs.length, 0), plans: countedIdeas.reduce((a, i) => a + i.aiPlans.length, 0),
        learned: Object.values(skillStatus).filter(v => v === 'Learned').length,
        priced: countedIdeas.filter(i => i.finance.priceOneTime + i.finance.priceMonthly > 0).length,
        deep: tasks.some(c => c.children.some(x => x.children.length)),
        problems: problems.filter(p => p.mine).length, votes: voted.size
    };
    s.xp = s.ideas * 10 + s.tests * 15 + s.comps * 5 + s.doneT * 3 + s.logs * 2 + s.plans * 5 + s.learned * 8 + meta.sparks * 5 + s.problems * 8 + meta.bonusXp;
    return s;
}

function confetti(n = 46) {
    if (REDUCED) return;
    const box = document.createElement('div'); box.className = 'confetti-box'; box.setAttribute('aria-hidden', 'true');
    const cols = ['#fdba74', '#f9a8d4', '#a5b4fc', '#6ee7b7', '#fde68a', '#93c5fd'];
    for (let k = 0; k < n; k++) {
        const c = document.createElement('i');
        c.style.cssText = `left:${Math.random() * 100}%;background:${cols[k % cols.length]};--dx:${(Math.random() - .5) * 240}px;--rot:${Math.random() * 720}deg;animation-delay:${Math.random() * .35}s;animation-duration:${1.6 + Math.random() * 1.2}s`;
        box.appendChild(c);
    }
    document.body.appendChild(box); setTimeout(() => box.remove(), 3400);
}

function renderJourney() {
    const box = $('#journey'); if (!box) return;
    const st = founderStats(), xp = st.xp;
    const lv = Math.min(LEVELS.length - 1, Math.floor(Math.sqrt(xp / 25)));
    const cur = 25 * lv * lv, next = lv === LEVELS.length - 1 ? null : 25 * (lv + 1) * (lv + 1);
    const pct = next ? Math.round((xp - cur) / (next - cur) * 100) : 100;
    const earned = BADGES.filter(b => b[4](st)).map(b => b[0]);
    const ch = CHALLENGES[Math.floor(new Date(today() + 'T00:00:00').getTime() / 864e5) % CHALLENGES.length];
    const questDone = meta.challengeDone === today();
    const teaser = BADGES.find(b => !earned.includes(b[0]));
    box.innerHTML = `
    <div class="space-y-3">
        <p class="text-[11px] uppercase tracking-[.2em] text-slate-300">Founder level ${lv + 1}</p>
        <p class="text-2xl font-extrabold text-white">${esc(LEVELS[lv])}</p>
        <div class="h-2.5 bg-slate-800 rounded-full overflow-hidden" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Progress to next level"><div class="h-full bg-gradient-to-r from-orange-400 to-pink-500" style="width:${pct}%"></div></div>
        <p class="text-xs text-slate-300">${xp} XP${next ? ` · ${next - xp} more to reach <span class="text-white font-semibold">${esc(LEVELS[lv + 1])}</span>` : ' · max level'}</p>
        <p class="text-xs text-slate-200"><i class="fa-solid fa-fire text-orange-400 mr-1" aria-hidden="true"></i><span class="font-bold">${meta.streak}-day streak</span> <span class="text-slate-400">· best ${meta.best}</span></p>
        <p class="hint">XP comes from real work: ideas, customer tests, competitors, finished tasks, notes and skills learned.</p>
    </div>
    <div class="space-y-3">
        <p class="text-[11px] uppercase tracking-[.2em] text-slate-300"><i class="fa-solid fa-compass mr-1" aria-hidden="true"></i>Today's mini-quest</p>
        <p class="text-sm text-white font-semibold leading-relaxed">${esc(ch)}</p>
        <button type="button" data-action="challenge-done" ${questDone ? 'disabled' : ''} class="px-4 py-2 rounded-xl text-xs font-bold ${questDone ? 'bg-slate-800 text-slate-400 cursor-default' : 'bg-emerald-600 hover:bg-emerald-500 text-white'}">${questDone ? 'Done for today. New quest tomorrow.' : 'I did it (+10 XP)'}</button>
    </div>
    <div class="space-y-3">
        <p class="text-[11px] uppercase tracking-[.2em] text-slate-300"><i class="fa-solid fa-medal mr-1" aria-hidden="true"></i>Badges ${earned.length}/${BADGES.length}</p>
        <ul class="grid grid-cols-3 gap-2">${BADGES.map(b => {
            const on = earned.includes(b[0]);
            return `<li class="rounded-xl border px-2 py-2 text-center ${on ? 'border-amber-400/50 bg-amber-500/10' : 'border-slate-700 bg-slate-950/50 badge-locked'}" title="${on ? esc(b[2] + ': ' + b[3]) : 'Hint: ' + esc(b[3])}"><i class="fa-solid ${on ? b[1] : 'fa-lock'} ${on ? 'text-amber-300' : 'text-slate-400'}" aria-hidden="true"></i><p class="text-[10px] mt-1 font-semibold ${on ? 'text-amber-100' : 'text-slate-300'}">${on ? esc(b[2]) : '???'}</p><span class="sr-only">${on ? 'Unlocked: ' + esc(b[2]) : 'Locked. Hint: ' + esc(b[3])}</span></li>`;
        }).join('')}</ul>
        ${teaser ? `<p class="text-[11px] text-slate-300"><span class="text-amber-300 font-semibold">Next mystery:</span> ${esc(teaser[3])}</p>` : '<p class="text-[11px] text-emerald-300">Every badge unlocked. Legend.</p>'}
    </div>`;
    if (meta.badges === null) { meta.badges = earned; saveMeta(); return; }         // first run: don't celebrate what already exists
    const fresh = BADGES.filter(b => earned.includes(b[0]) && !meta.badges.includes(b[0]));
    if (fresh.length) {
        meta.badges = earned; saveMeta();
        setTimeout(() => { confetti(); toast(`Badge unlocked: ${fresh.map(b => b[2]).join(', ')}`, { icon: 'fa-medal', color: 'text-amber-300' }); }, 700);
    }
}

/* Idea Spark: random idea combinator */
const SPARK = {
    tech: ['An AI assistant', 'An IoT sensor kit', 'A WhatsApp bot', 'A mobile app', 'A live dashboard', 'A marketplace', 'A subscription service', 'A low-cost gadget'],
    who: ['small workshops', 'NIT students', 'local shopkeepers', 'village farmers', 'small clinics', 'freelancers', 'hostel students', 'small factories'],
    problem: ['fixing sudden machine breakdowns', 'finding good study material fast', 'tracking customer credit (udhaar)', 'getting a fair price for crops', 'cutting hostel mess food waste', 'matching tutors with students', 'finding EV chargers in small towns', 'skipping long hospital queues', 'spotting energy waste', 'saving hours of video editing'],
    twist: ['Make it work fully offline.', 'Price it under ₹999 a month.', 'Launch in just one college or one street first.', 'Start as a manual service. No code for 2 weeks.', 'Charge from day one.', 'Build it only for people who already complain about the problem.', 'Add one feature that makes users brag about it.']
};
let spark = null, sparkTimer = null;
const pick = a => a[Math.floor(Math.random() * a.length)];
function spinSpark() {
    clearInterval(sparkTimer);
    spark = { tech: pick(SPARK.tech), who: pick(SPARK.who), problem: pick(SPARK.problem), twist: pick(SPARK.twist) };
    const set = o => ['tech', 'who', 'problem', 'twist'].forEach(k => { const e = $('#spark-' + k); if (e) e.textContent = o[k]; });
    const btns = [$('#spark-spin'), $('#spark-add')];
    if (REDUCED) { set(spark); return; }
    btns.forEach(b => { if (b) b.disabled = true; });
    let n = 0;
    sparkTimer = setInterval(() => {
        n++;
        if (n >= 14) { clearInterval(sparkTimer); set(spark); btns.forEach(b => { if (b) b.disabled = false; }); return; }
        set({ tech: pick(SPARK.tech), who: pick(SPARK.who), problem: pick(SPARK.problem), twist: pick(SPARK.twist) });
    }, 80);
}
function addSpark() {
    if (!spark || !canAddIdea()) return;
    const title = `${spark.tech} for ${spark.who}, ${spark.problem}`;
    const idea = normalizeIdea({
        id: uid(), title, category: 'Other', stage: 'Idea Stage', priority: 'Medium Priority', source: 'Other', customSource: 'Idea Spark',
        description: `Problem: ${spark.problem}. Solution: ${spark.tech.toLowerCase()} built for ${spark.who}. Twist to try: ${spark.twist}`,
        targetMarket: spark.who, tags: ['spark'], finance: FINANCE_DEFAULTS, checklist: defaultChecklist(),
        logs: [{ id: uid(), date: today(), text: 'Born from Idea Spark. ' + spark.twist }], updatedAt: new Date().toISOString()
    });
    clearInterval(sparkTimer); closeDialog($('#spark-modal'));
    commit(() => { ideas.unshift(idea); }, 'Spark added. Now test it with real people.', { icon: 'fa-wand-sparkles', color: 'text-pink-300' });
    meta.sparks++; if (!saveMeta()) toast('Spark added in this tab, but founder progress could not be saved.', { icon: 'fa-triangle-exclamation', color: 'text-rose-300' });
    confetti(36);
}

/* =====================================================================
   12c. PAGES: router, Startup News, Industry Problem Board
   ===================================================================== */
const VIEWS = ['home', 'news', 'problems', 'tools'];
const NAV_ON = 'px-3 py-2 rounded-xl text-xs font-semibold bg-indigo-600 text-white shadow';
const NAV_OFF = 'px-3 py-2 rounded-xl text-xs font-semibold text-slate-200 hover:bg-white/10';
const hashView = () => { const v = location.hash.replace(/^#\/?/, ''); return VIEWS.includes(v) ? v : 'home'; };
function renderNav() {
    document.querySelectorAll('#main-nav [data-view]').forEach(b => {
        const on = b.dataset.view === ui.view;
        b.className = on ? NAV_ON : NAV_OFF;
        if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
}
function showView(v, { silent = false } = {}) {
    if (!VIEWS.includes(v)) v = 'home';
    ui.view = v;
    document.querySelectorAll('main[data-view]').forEach(m => m.classList.toggle('hidden', m.dataset.view !== v));
    renderNav();
    if (!silent) {
        const h = v === 'home' ? location.pathname + location.search : '#/' + v;
        try { history.pushState(null, '', h); } catch { location.hash = v === 'home' ? '' : '/' + v; }
    }
    if (v === 'news') {
        if (!meta.newsSeen) { meta.newsSeen = true; saveMeta(); renderJourney(); }
        worldOnShow();
        loadNews(news.period);
    }
    if (v === 'problems') renderProblems();
    if (v === 'tools') { renderTools(); updateToolsSummary(); }
    window.scrollTo(0, 0);
}

/* ---------------- World Startup News: data ---------------- */
/* Every story below was checked against the linked source on 25 Oct 2026. Headline numbers are quoted from that source;
   where a figure comes from a summary of someone else's report, the card says so (kind: "blog"). */
const REGIONS = {
    na: { name: 'North America', color: '#818cf8', c: [-100, 40], r: 46, head: '$92B', note: 'Q3 2026 venture funding',
        facts: [
            { t: 'North American startups raised about $92B in Q3 2026, and roughly $61B of it went to AI companies.', s: 'Crunchbase News, via TechJack Solutions', u: 'https://techjacksolutions.com/?p=94034' },
            { t: 'US startups took $91B of the $159B global total (57%). The San Francisco Bay Area alone drew 24%.', s: 'Crunchbase, via Crowdfund Insider', u: 'https://www.crowdfundinsider.com/?p=315859' },
            { t: 'From 16 to 23 October, Value Add VC tracked 69 rounds worth $6.8B. It says this is not a complete market count.', s: 'Value Add VC', u: 'https://valueaddvc.com/rankings/this-week' }
        ] },
    europe: { name: 'Europe', color: '#34d399', c: [10, 50], r: 30, head: '$24B', note: 'Q2 2026, best quarter in 4 years',
        facts: [
            { t: 'European venture funding reached $17.6B in Q1 2026, up nearly 30% on a year earlier.', s: 'Crunchbase News', u: 'https://news.crunchbase.com/sections/startups/page/10/' },
            { t: 'London alone raised $26.2B in the 12 months to Q2 2026. The next nine biggest hubs combined raised about $28.5B.', s: 'MEAN CEO (summary of Crunchbase data)', u: 'https://blog.mean.ceo/?p=11083' },
            { t: '152 European AI companies raised about €6.0B in 2026 up to 6 July. The biggest single round was Ineffable Intelligence at €936M.', s: 'Tech.eu funding database', u: 'https://funding.tech.eu/sectors/ai/2026' }
        ] },
    asia: { name: 'East & Southeast Asia', color: '#f472b6', c: [115, 30], r: 42, head: '$7.25B', note: 'SE Asia, H1 2026',
        facts: [
            { t: 'Southeast Asian startups raised $7.25B across 217 equity deals in H1 2026, the strongest half since H1 2022. Deal count was the lowest since at least 2018.', s: 'DealStreetAsia', u: 'https://www.dealstreetasia.com/?p=496183' },
            { t: 'Without one data-centre round (DayOne), the region\'s H1 total would have been about $2.75B.', s: 'e27', u: 'https://e27.co/sea-startup-funding-jumps-to-us7-25b-but-most-founders-are-still-waiting-20260924/' },
            { t: 'Crunchbase says China had a strong Q3 for exits, led by semiconductors and robotics.', s: 'Crunchbase, via Crowdfund Insider', u: 'https://www.crowdfundinsider.com/?p=315859' }
        ] },
    india: { name: 'India', color: '#fb923c', c: [78, 22], r: 26, head: '6', note: 'new unicorns, Jan to 21 Sep 2026',
        facts: [
            { t: 'India produced six new unicorns between January and 21 September 2026, against four in the same period of 2025.', s: 'People Matters (Tracxn data)', u: 'https://www.peoplematters.in/news/funding-and-investment/india-creates-six-new-unicorns-in-2026-as-tech-funding-rises-7percent-to-dollar103-billion-52319' },
            { t: 'Tracxn data puts Indian tech funding at $10.3B, up 7%, while the number of rounds fell 38%.', s: 'People Matters (Tracxn data)', u: 'https://www.peoplematters.in/news/funding-and-investment/india-creates-six-new-unicorns-in-2026-as-tech-funding-rises-7percent-to-dollar103-billion-52319' },
            { t: 'Weekly totals differ by tracker: YourStory counted $168M for 3 to 9 October, Inc42 counted $122.9M for 5 to 9 October.', s: 'YourStory and Inc42', u: 'https://yourstory.com/2026/10/weekly-funding-roundup-oct-3-9-steep-decline-in-vc-inflow' }
        ] },
    africa: { name: 'Africa', color: '#fbbf24', c: [20, 4], r: 40, head: '$2.49B', note: 'first 9 months of 2026',
        facts: [
            { t: 'African startups raised $2.49B across 315 disclosed deals in the first nine months of 2026, up 7.8%. Q3 alone brought $1.025B.', s: 'TechCabal, via africa.com', u: 'https://africa.com/top-10-news/african-startup-funding-rebounds-in-q3' },
            { t: 'Top destinations: Nigeria $624M, Egypt $396M, Benin $345M, Kenya $297M, South Africa $279M.', s: 'TechCabal, via africa.com', u: 'https://africa.com/top-10-news/african-startup-funding-rebounds-in-q3' },
            { t: 'Trackers count differently: Africa: The Big Deal said the $2B mark was passed in late September, excluding exits.', s: 'Tech in Africa', u: 'https://www.techinafrica.com/?p=42141' }
        ] },
    mena: { name: 'Middle East & N. Africa', color: '#22d3ee', c: [47, 27], r: 26, head: '$375M', note: 'August 2026',
        facts: [
            { t: '27 MENA startups raised $375M in August 2026, 117% more than July even though deal count fell sharply.', s: 'Wamda', u: 'https://www.wamda.com/2026/09/mena-startup-funding-jumps-375-million-august-2026' },
            { t: 'One company (Moove, $250M Series C) made up about two-thirds of the month. The UAE took almost 97% of capital and Egypt recorded no rounds.', s: 'Wamda', u: 'https://www.wamda.com/2026/09/mena-startup-funding-jumps-375-million-august-2026' }
        ] },
    latam: { name: 'Latin America', color: '#a78bfa', c: [-62, -12], r: 38, head: '$1.3B', note: 'Q3 2026',
        facts: [
            { t: 'Latin American startups raised $1.3B in Q3 2026: up 26% on Q3 2025, down 9% on Q2.', s: 'Crunchbase data, via EcosistemaStartup', u: 'https://ecosistemastartup.com/?p=119363' },
            { t: 'Mexico has raised $1.52B in the first nine months of 2026, ahead of Brazil\'s $1.08B.', s: 'Crunchbase data, via EcosistemaStartup', u: 'https://ecosistemastartup.com/?p=119363' }
        ] },
    global: { name: 'Worldwide reports', color: '#94a3b8', c: null, r: 0, head: '$159B', note: 'Q3 2026 global venture funding',
        facts: [
            { t: 'Global venture funding was $159B in Q3 2026, with a record 27 rounds of $1B or more. AI took $102B, or 64%.', s: 'Crunchbase, via Crowdfund Insider', u: 'https://www.crowdfundinsider.com/?p=315859' },
            { t: '26 companies became unicorns in August 2026, worth $72.6B combined: the US (17), China (2) and Singapore (1) led.', s: 'Dealroom', u: 'https://dealroom.co/power-law-outcomes/new/2026-08/' },
            { t: 'VC-backed startups raised $110.8B through IPOs in H1 2026, against $12.6B in H1 2025.', s: 'Crunchbase News', u: 'https://news.crunchbase.com/public/startups-to-watch-ipo-ai-chips-fintech-2026/' }
        ] }
};

/* k = kind of source: news (news report), pr (press release), data (tracker or report), blog (secondary summary) */
const NEWS_SNAPSHOT = [
    /* ---- North America ---- */
    { id: 'na-flapping', region: 'na', date: '2026-10-21', source: 'TechCrunch', k: 'news', url: 'https://techcrunch.com/2026/10/21/year-old-ai-lab-flapping-airplanes-raises-1b-at-a-6b-valuation/', title: 'Year-old AI lab Flapping Airplanes raises $1B at a $6B valuation', desc: 'A Series A led by Index Ventures and Lux Capital, according to Value Add VC\'s tracker.', tags: ['funding', 'ai', 'unicorn'], amt: '$1B' },
    { id: 'na-tenstorrent', region: 'na', date: '2026-10-19', source: 'Reuters (via Investing.com)', k: 'news', url: 'https://www.investing.com/news/stock-market-news/ai-chip-startup-tenstorrent-more-than-doubles-its-valuation-to-62-billion-in-funding-round-4957179', title: 'AI chip startup Tenstorrent raises $1.5B in a Series E round', desc: 'Reuters\' headline says the round more than doubled the company\'s valuation.', tags: ['funding', 'ai', 'deep'], amt: '$1.5B' },
    { id: 'na-ramp', region: 'na', date: '2026-10-15', source: 'Morningstar (PR Newswire)', k: 'pr', url: 'https://www.morningstar.com/news/pr-newswire/20261015ny73055/ramp-reaches-60-billion-valuation-as-annualized-revenue-tops-2-billion', title: 'Ramp reaches a $60B valuation as annualized revenue tops $2B', desc: 'The $1.85B financing was led by Dragoneer Investment Group.', tags: ['funding', 'unicorn', 'fintech'], amt: '$1.85B', geo: [-74, 40.7] },
    { id: 'na-modal', region: 'na', date: '2026-10-14', source: 'SiliconANGLE', k: 'news', url: 'https://siliconangle.com/2026/10/14/ai-cloud-startup-modal-raises-750m-at-15-75b-valuation/', title: 'AI cloud startup Modal raises $750M at a $15.75B valuation', desc: 'A Series D led by Accel.', tags: ['funding', 'ai'], amt: '$750M', geo: [-73, 41.2] },
    { id: 'na-warp', region: 'na', date: '2026-10-22', source: 'SiliconANGLE', k: 'news', url: 'https://siliconangle.com/2026/10/22/ex-openai-science-chief-kevin-weil-launches-warp-sciences-with-215m-for-drug-chemistry/', title: 'Ex-OpenAI science chief Kevin Weil launches Warp Sciences with $215M', desc: 'The startup targets drug chemistry. Lightspeed Venture Partners led the round.', tags: ['funding', 'ai', 'deep'], amt: '$215M' },
    { id: 'na-arda', region: 'na', date: '2026-10-21', source: 'SiliconANGLE', k: 'news', url: 'https://siliconangle.com/2026/10/20/arda-industries-raises-232m-to-make-production-lines-more-adaptable/', title: 'Arda Industries raises $232M to make production lines more adaptable', desc: 'Backers include Accel, Altimeter Capital, Founders Fund and Khosla Ventures. A factory-floor problem, worth a look for manufacturing ideas.', tags: ['funding', 'deep'], amt: '$232M' },
    { id: 'na-otter', region: 'na', date: '2026-10-20', source: 'TechCrunch', k: 'news', url: 'https://techcrunch.com/2026/10/20/otter-ai-raises-320-million-from-general-catalysts-growth-fund-for-its-meeting-tool/', title: 'Otter.ai raises $320M from General Catalyst\'s growth fund', desc: 'Funding for the meeting-notes tool, listed as a growth round by Value Add VC.', tags: ['funding', 'ai'], amt: '$320M', geo: [-122.08, 37.39] },
    { id: 'na-whop', region: 'na', date: '2026-10-21', source: 'Pulse 2.0', k: 'news', url: 'https://pulse2.com/whop-raises-200-million-series-d-at-5-1-billion-valuation-to-expand-internet-business-platform/', title: 'Whop raises $200M Series D at a $5.1B valuation', desc: 'Sequoia Capital led the round for the internet-business platform.', tags: ['funding', 'unicorn'], amt: '$200M' },
    { id: 'na-eka', region: 'na', date: '2026-10-20', source: 'TechCrunch', k: 'news', url: 'https://techcrunch.com/2026/10/20/eka-is-worth-1-45-billion-thanks-to-a-physical-ai-model-that-has-experts-raving/', title: 'Eka is valued at $1.45B on the strength of a physical-AI model', desc: 'A $150M Series A led by Andreessen Horowitz and F-Prime Capital, per Value Add VC.', tags: ['funding', 'ai', 'deep', 'unicorn'], amt: '$150M' },
    { id: 'na-axiom', region: 'na', date: '2026-10-05', source: 'Pulse 2.0', k: 'news', url: 'https://pulse2.com/axiom-secures-2-billion-convertible-preferred-investment-at-37-5-billion-enterprise-value/', title: 'Axiom secures a $2B convertible preferred investment at a $37.5B enterprise value', desc: 'General Catalyst led, according to Value Add VC. The biggest US round it lists for October so far.', tags: ['funding'], amt: '$2B' },
    { id: 'na-oratomic', region: 'na', date: '2026-10-08', source: 'SiliconANGLE', k: 'news', url: 'https://siliconangle.com/2026/10/08/oratomic-raises-475m-for-neutral-atom-quantum-computing-universal-quantum-nets-100m/', title: 'Oratomic raises $475M Series B for neutral-atom quantum computing', desc: 'Investors include ARCH Venture Partners, Spark Capital, Khosla Ventures, Index Ventures, General Catalyst and Bezos Expeditions.', tags: ['funding', 'deep'], amt: '$475M' },
    { id: 'na-armadin', region: 'na', date: '2026-10-01', source: 'TechCrunch', k: 'news', url: 'https://techcrunch.com/2026/10/01/kevin-mandias-new-agent-swarm-security-startup-armadin-raises-255-5m-at-2-5b-valuation/', title: 'Kevin Mandia\'s agent-swarm security startup Armadin raises $255.5M at a $2.5B valuation', desc: 'A Series B led by Andreessen Horowitz and Accel.', tags: ['funding', 'ai', 'unicorn'], amt: '$255.5M' },
    { id: 'na-xona', region: 'na', date: '2026-10-09', source: 'TechCrunch', k: 'news', url: 'https://techcrunch.com/2026/10/09/xonas-commercial-gps-alternative-is-about-to-go-live/', title: 'Xona\'s commercial GPS alternative is about to go live', desc: 'Value Add VC lists a round of $300M or more for the space-systems startup.', tags: ['funding', 'deep'], amt: '$300M+' },

    /* ---- Europe ---- */
    { id: 'eu-pigment', region: 'europe', date: '2026-10-21', source: 'PR Newswire', k: 'pr', url: 'https://www.prnewswire.com/news-releases/pigment-raises-250m-at-2-3b-valuation-302914892.html', title: 'Pigment raises $250M at a $2.3B valuation', desc: 'A Series E led by the Scaleup Europe Fund.', tags: ['funding', 'unicorn'], amt: '$250M', geo: [2.35, 48.86] },
    { id: 'eu-ineffable', region: 'europe', date: '2026-04-01', label: 'Apr 2026', source: 'Tech.eu funding database', k: 'data', url: 'https://funding.tech.eu/sectors/ai/2026', title: 'Ineffable Intelligence raises a €936M seed round', desc: 'The UK AI lab\'s round is described by BestBrokers as the largest seed in European startup history, at a $5.1B valuation.', tags: ['funding', 'ai', 'unicorn'], amt: '€936M', geo: [-0.12, 51.5] },
    { id: 'eu-ami', region: 'europe', date: '2026-03-01', label: 'Mar 2026', source: 'Tech.eu funding database', k: 'data', url: 'https://funding.tech.eu/geographies/france/2026/h1', title: 'Advanced Machine Intelligence (AMI) raises €885M in seed funding', desc: 'One of the largest French tech rounds in H1 2026 on Tech.eu\'s list, next to Mistral AI\'s €723M debt financing in March.', tags: ['funding', 'ai'], amt: '€885M' },
    { id: 'eu-q2', region: 'europe', date: '2026-10-01', label: 'Q2 2026 data', source: 'MEAN CEO (summary of Crunchbase data)', k: 'blog', url: 'https://blog.mean.ceo/?p=11083', title: 'Europe has its best quarter in four years, but one city dominates', desc: 'About $24B in Q2 2026. London raised $26.2B over 12 months while the next nine hubs together raised roughly $28.5B. This is a secondary summary; check the underlying Crunchbase data.', tags: ['report', 'funding'] },
    { id: 'eu-unicorns', region: 'europe', date: '2026-08-31', label: 'Aug 2026 data', source: 'CompareTheCloud (BestBrokers analysis)', k: 'blog', url: 'https://www.comparethecloud.net/news/173-companies-became-unicorns-in-2026-as-ai-investment-reshapes-global-startup-valuations', title: 'The UK adds 13 new unicorns in 2026, the third-most worldwide', desc: 'Combined new valuation is $21B. Belgium (Keyrock, Aikido Security) and Spain (Xoople, Multiverse Computing) also minted unicorns. Counts of 2026 unicorns vary between trackers.', tags: ['unicorn', 'report'] },
    { id: 'eu-france', region: 'europe', date: '2026-07-09', label: 'H1 2026 data', source: 'Tech.eu funding database', k: 'data', url: 'https://funding.tech.eu/geographies/france/2026/h1', title: 'French startups raise €6.0B in H1 2026, up 63%', desc: '124 startups across 132 rounds. Software was the most active sector and Bpifrance the most active investor.', tags: ['report', 'funding'] },
    { id: 'eu-elevenlabs', region: 'europe', date: '2026-02-01', label: 'Feb 2026', source: 'Tech.eu funding database', k: 'data', url: 'https://funding.tech.eu/sectors/ai/2026', title: 'ElevenLabs raises €423M in a Series D+ round', desc: 'One of the largest European AI rounds of 2026 on Tech.eu\'s list.', tags: ['funding', 'ai'], amt: '€423M' },

    /* ---- East & Southeast Asia ---- */
    { id: 'as-manus', region: 'asia', date: '2026-10-08', source: 'SiliconANGLE', k: 'news', url: 'https://siliconangle.com/2026/10/08/ai-agent-developer-manus-raises-500m-at-reported-4b-valuation/', title: 'AI agent developer Manus raises $500M at a reported $4B valuation', desc: 'Value Add VC lists Boyu Capital as lead, and other trackers also name IDG Capital.', tags: ['funding', 'ai', 'unicorn'], amt: '$500M+' },
    { id: 'as-faolf', region: 'asia', date: '2026-10-16', source: 'RobotBelt', k: 'news', url: 'https://robotbelt.com/meituan-backs-faolf-robotics-again-as-the-collaborative-robo-u03/', title: 'Meituan backs collaborative-robot maker Faolf Robotics again', desc: 'Value Add VC lists a $140M Series C+/D round.', tags: ['funding', 'deep'], amt: '$140M' },
    { id: 'as-salmon', region: 'asia', date: '2026-10-19', source: 'PR Newswire', k: 'pr', url: 'https://www.prnewswire.com/news-releases/salmon-secures-140-million-php-8-8-billion-to-double-down-on-the-growth-opportunity-in-the-philippines-302912259.html', title: 'Salmon secures $140M (PHP 8.8B) to double down on the Philippines', desc: 'The Philippines-focused company announced the financing on 19 October.', tags: ['funding'], amt: '$140M', geo: [121, 14.6] },
    { id: 'as-sea', region: 'asia', date: '2026-09-24', source: 'e27', k: 'news', url: 'https://e27.co/sea-startup-funding-jumps-to-us7-25b-but-most-founders-are-still-waiting-20260924/', title: 'Southeast Asia raised $7.25B in H1 2026, but most founders are still waiting', desc: '217 equity deals. One data-centre round lifted the total, and Indonesia saw only 17 deals worth $104M.', tags: ['report', 'funding'], geo: [103.8, 1.35] },
    { id: 'as-ph', region: 'asia', date: '2026-10-14', source: 'Tribune (Philippines)', k: 'news', url: 'https://tribune.net.ph/2026/10/14/southeast-asia-startup-funding-rebounds-philippines-lags', title: 'The Philippines gets just 1.1% of Southeast Asia\'s startup funding', desc: 'Fintech took about $61M, roughly 75% of disclosed funding in H1 2026.', tags: ['report', 'funding'] },
    { id: 'as-unicorns', region: 'asia', date: '2026-08-31', label: 'Aug 2026 data', source: 'Dealroom', k: 'data', url: 'https://dealroom.co/power-law-outcomes/new/2026-08/', title: 'August 2026 unicorns from Asia: Sharpa, Sunrise and DEEP X', desc: 'Singapore\'s Sharpa ($3B), China\'s Sunrise ($2.8B) and South Korea\'s DEEP X ($2.2B) appear in Dealroom\'s verified list.', tags: ['unicorn'] },
    { id: 'as-china-exits', region: 'asia', date: '2026-10-05', source: 'Crunchbase, via Crowdfund Insider', k: 'data', url: 'https://www.crowdfundinsider.com/?p=315859', title: 'China has a strong exit quarter, led by semiconductors and robotics', desc: 'From the Q3 2026 global funding report, which also names Moonshot AI and Kling AI among rounds above $3B this year.', tags: ['exit', 'deep', 'report'] },

    /* ---- India ---- */
    { id: 'in-boldfit', region: 'india', date: '2026-10-13', source: 'StartupTalky', k: 'news', url: 'https://startuptalky.com/news/daily-indian-funding-roundup-key-news-13-october-2026/', title: 'Boldfit raises ₹400 Cr in a Series B round', desc: 'The fitness and sportswear brand was backed by Bharat Value Fund, with Bessemer Venture Partners taking part.', tags: ['funding'], amt: '₹400 Cr' },
    { id: 'in-upi', region: 'india', date: '2026-10-13', source: 'StartupTalky', k: 'news', url: 'https://startuptalky.com/news/daily-indian-funding-roundup-key-news-13-october-2026/', title: 'NPCI postpones the UPI merchant fee until after Diwali', desc: 'The charge on select payments was due to begin on 15 October. A new date will be announced later.', tags: ['policy'] },
    { id: 'in-week', region: 'india', date: '2026-10-09', label: 'Oct 3–9', source: 'YourStory', k: 'news', url: 'https://yourstory.com/2026/10/weekly-funding-roundup-oct-3-9-steep-decline-in-vc-inflow', title: 'Indian startups\' weekly funding dips to $168M across 28 deals', desc: 'Down from $418M the week before. The biggest rounds were myTVS (₹425 Cr) and DailyObjects (₹332 Cr).', tags: ['funding', 'report'], amt: '$168M' },
    { id: 'in-inc42', region: 'india', date: '2026-10-10', label: 'Oct 5–9', source: 'Inc42', k: 'news', url: 'https://inc42.com/buzz/from-dailyobjects-to-stockgro-indian-startups-raised-about-123-mn-this-week/', title: 'Inc42 counts about $123M raised by Indian startups this week', desc: 'Inc42\'s count: $122.9M across 25 deals, down 47.4% from the week before. Ecommerce led with $63.9M. Note the gap with YourStory\'s figure for a similar week.', tags: ['funding', 'report'], amt: '$122.9M' },
    { id: 'in-unicorns', region: 'india', date: '2026-09-25', source: 'People Matters', k: 'news', url: 'https://www.peoplematters.in/news/funding-and-investment/india-creates-six-new-unicorns-in-2026-as-tech-funding-rises-7percent-to-dollar103-billion-52319', title: 'India has minted six new unicorns in 2026 so far', desc: 'Six from January to 21 September, against four in the same period of 2025. Early-stage funding rose 27% while seed funding fell 37%.', tags: ['unicorn', 'report'] },
    { id: 'in-shadowfax', region: 'india', date: '2026-08-31', label: 'Aug 2026 data', source: 'Dealroom', k: 'data', url: 'https://dealroom.co/power-law-outcomes/new/2026-08/', title: 'Shadowfax Technologies crosses the $1B mark at $1.8B', desc: 'The only Indian company in Dealroom\'s August 2026 verified unicorn list.', tags: ['unicorn'], geo: [77.6, 12.97] },
    { id: 'in-tonbo', region: 'india', date: '2026-10-15', label: 'IPO 15–19 Oct', source: 'Angel One', k: 'data', url: 'https://www.angelone.in/news/ipos/upcoming-ipos-this-week-october-12-october-16-2026-in-india-hd-fire-protect-fusion-cx-and-others', title: 'Tonbo Imaging India opens its IPO at ₹665–700 a share', desc: 'Angel One\'s calendar lists an issue of about ₹852 Cr, open from 15 to 19 October.', tags: ['exit', 'deep'], amt: '₹852 Cr', geo: [77.6, 13.0] },

    /* ---- Africa ---- */
    { id: 'af-sept', region: 'africa', date: '2026-10-08', source: 'Nairametrics', k: 'news', url: 'https://nairametrics.com/2026/10/08/african-startups-raise-260-3-million-as-top-10-account-for-85-5-in-september-2026/', title: 'African startups raise $260.3M in September, with 10 deals making up 85.5%', desc: '54 disclosed deals. Down 40% on August but up 88% on September 2025. Egyptian fintech Zeal closed $10M.', tags: ['report', 'funding'], amt: '$260.3M' },
    { id: 'af-q3', region: 'africa', date: '2026-10-01', label: 'Q3 2026 report', source: 'TechCabal, via africa.com', k: 'data', url: 'https://africa.com/top-10-news/african-startup-funding-rebounds-in-q3', title: 'African startup funding rebounds in Q3 to $1.025B', desc: '$2.49B across 315 deals in nine months. Energy, fintech, cleantech and mobility drew the most money, and African fund managers secured $3.08B in LP commitments.', tags: ['report', 'funding'], amt: '$2.49B' },
    { id: 'af-moove', region: 'africa', date: '2026-09-08', label: 'Aug 2026', source: 'Innovation Village', k: 'news', url: 'https://innovation-village.com/african-startup-funding-reaches-443-4-million-in-august-2026-as-nigeria-dominates/', title: 'Moove\'s $250M round made up 56% of African funding in August', desc: 'The month totalled $443.4M on this tracker, with West Africa taking about 82%. Egypt\'s ValU added $20.7M.', tags: ['funding', 'report'], amt: '$250M' },
    { id: 'af-yellowcard', region: 'africa', date: '2026-09-04', label: 'Aug 2026', source: 'TechCabal Insights', k: 'data', url: 'https://insights.techcabal.com/?p=2322', title: 'Yellow Card completes a $40M funding round', desc: 'Backed by SC Ventures (Standard Chartered), Sony Innovation Fund, Polychain Capital and Blockchain Capital.', tags: ['funding'], amt: '$40M' },

    /* ---- Middle East & North Africa ---- */
    { id: 'me-aug', region: 'mena', date: '2026-09-10', label: 'Aug 2026', source: 'Wamda', k: 'news', url: 'https://www.wamda.com/2026/09/mena-startup-funding-jumps-375-million-august-2026', title: 'MENA startup funding jumps to $375M in August 2026', desc: '27 startups raised money. Moove\'s $250M Series C was two-thirds of it, the UAE captured almost 97% of capital and Egypt recorded no rounds.', tags: ['report', 'funding'], amt: '$375M' },
    { id: 'me-seed', region: 'mena', date: '2026-01-16', label: 'Jan 2026', source: 'Techloy', k: 'news', url: 'https://www.techloy.com/infographic-startup-funding-in-africa-the-middle-east-week-3-2026/', title: 'A fintech with no product yet closes the region\'s largest seed round: $230M', desc: 'Techloy says the startup had no banking licence or revenue, with licences pending across the UAE, the Middle East and Asia.', tags: ['funding', 'unicorn'], amt: '$230M' },

    /* ---- Latin America ---- */
    { id: 'la-q3', region: 'latam', date: '2026-10-08', label: 'Q3 2026 data', source: 'EcosistemaStartup (Crunchbase data)', k: 'blog', url: 'https://ecosistemastartup.com/?p=119363', title: 'Latin America raises $1.3B in Q3 while global venture cools', desc: 'Up 26% year on year. Late-stage and growth rounds took $757M, and Mexico is ahead of Brazil for the first nine months.', tags: ['report', 'funding'], amt: '$1.3B' },
    { id: 'la-clip', region: 'latam', date: '2026-07-20', label: 'Q2 2026', source: 'Pipeline Road (summary of Crunchbase News)', k: 'blog', url: 'https://pipelineroad.com/news/20260720-mexico-startups-raise-944m-in-q2-leading-latin-america', title: 'Mexico raised $944M in Q2 2026, ahead of Brazil\'s $350M', desc: 'Mexico City\'s Clip raised $500M in a private-equity round, and Mexico had the region\'s three largest deals.', tags: ['funding', 'report'], amt: '$500M', geo: [-99.1, 19.4] },
    { id: 'la-kavak', region: 'latam', date: '2026-02-15', label: 'Feb 2026', source: 'Foley (Crunchbase data)', k: 'data', url: 'https://www.foley.com/insights/publications/2026/05/late-stage-deals-dominate-latin-american-funding-in-q1/', title: 'Kavak raises a $300M Series F, the biggest Latin American round of Q1', desc: 'Led by Andreessen Horowitz and WCM Investment Management. The round was nearly a third of the quarter\'s regional total.', tags: ['funding'], amt: '$300M', geo: [-99.2, 19.3] },
    { id: 'la-uala', region: 'latam', date: '2026-03-15', label: 'Mar 2026', source: 'Crunchbase News', k: 'news', url: 'https://news.crunchbase.com/?p=93842', title: 'Argentine digital bank Ualá raises $195M at a $3.2B valuation', desc: 'Led by Germany\'s Allianz X, one of the larger Latin American rounds this year.', tags: ['funding', 'unicorn', 'fintech'], amt: '$195M', geo: [-58.4, -34.6] },

    /* ---- Worldwide ---- */
    { id: 'g-q3', region: 'global', date: '2026-10-05', source: 'Crunchbase, via Crowdfund Insider', k: 'data', url: 'https://www.crowdfundinsider.com/?p=315859', title: 'A record 27 billion-dollar rounds lift Q3 2026 venture funding to $159B', desc: 'AI took $102B, or 64%. Q3 was down 25% on Q2 ($212B) but up 53% on Q3 2025 ($104B). Databricks and Safe Superintelligence each raised $5B, and 2026 funding to date is $679B.', tags: ['report', 'funding', 'ai'], amt: '$159B' },
    { id: 'g-fintech', region: 'global', date: '2026-10-21', source: 'Crowdfund Insider (Crunchbase data)', k: 'data', url: 'https://www.crowdfundinsider.com/?p=319625', title: 'Fintech funding falls 21% year on year in Q3 2026 to $10.6B', desc: 'The lowest deal count since 2018, and rounds of $100M or more fell 43% from Q2 to Q3.', tags: ['report', 'funding'], amt: '$10.6B' },
    { id: 'g-ipo', region: 'global', date: '2026-09-02', source: 'Crunchbase News', k: 'news', url: 'https://news.crunchbase.com/public/startups-to-watch-ipo-ai-chips-fintech-2026/', title: 'VC-backed startups raise $110.8B through IPOs in H1 2026', desc: 'Against $12.6B in H1 2025. SpaceX\'s June IPO, which raised about $86B on Nasdaq, drove most of the jump.', tags: ['exit', 'report'], amt: '$110.8B' },
    { id: 'g-unicorns', region: 'global', date: '2026-08-31', label: 'Aug 2026 data', source: 'Dealroom', k: 'data', url: 'https://dealroom.co/power-law-outcomes/new/2026-08/', title: '26 new unicorns in August 2026 are worth $72.6B combined', desc: 'The US minted 17, China 2 and Singapore 1. The largest were Thrive Holdings ($12B), Lancium ($10B) and Lumilens ($5.5B).', tags: ['unicorn', 'report'], amt: '26 unicorns' }
];

/* Biggest rounds, 16–23 Oct 2026, from Value Add VC's tracker (US-tracked list; not a market total). Amounts in $M. */
const BOARD = [
    { n: 'Tenstorrent', m: 1500, d: 'Series E · Oct 19', u: 'https://www.investing.com/news/stock-market-news/ai-chip-startup-tenstorrent-more-than-doubles-its-valuation-to-62-billion-in-funding-round-4957179' },
    { n: 'Flapping Airplanes', m: 1000, d: 'Series A · Oct 21', u: 'https://techcrunch.com/2026/10/21/year-old-ai-lab-flapping-airplanes-raises-1b-at-a-6b-valuation/' },
    { n: 'ASI', m: 325, d: 'Series C · Oct 21', u: 'https://siliconangle.com/2026/10/20/ai-infrastructure-management-software-startup-asi-hits-3b-valuation-after-raising-325m-in-funding/' },
    { n: 'Otter.ai', m: 320, d: 'Growth · Oct 20', u: 'https://techcrunch.com/2026/10/20/otter-ai-raises-320-million-from-general-catalysts-growth-fund-for-its-meeting-tool/' },
    { n: 'Pigment', m: 250, d: 'Series E · Oct 21', u: 'https://www.prnewswire.com/news-releases/pigment-raises-250m-at-2-3b-valuation-302914892.html' },
    { n: 'Arda Industries', m: 232, d: 'Oct 21', u: 'https://siliconangle.com/2026/10/20/arda-industries-raises-232m-to-make-production-lines-more-adaptable/' },
    { n: 'Warp Sciences', m: 215, d: 'Oct 22', u: 'https://siliconangle.com/2026/10/22/ex-openai-science-chief-kevin-weil-launches-warp-sciences-with-215m-for-drug-chemistry/' },
    { n: 'doubleAI', m: 200, d: 'Series A · Oct 19', u: 'https://siliconangle.com/2026/10/19/nvidia-dell-back-200m-round-for-ai-model-developer-doubleai/' }
];

/* ---------------- World Startup News: logic ---------------- */
const NEWS_TAGS = {
    funding: ['Funding', 'bg-emerald-500/20 text-emerald-200 border-emerald-500/30', /rais|secur|bags?|lands?|funding|series [a-e]|seed|round|\$\s?\d/i],
    ai: ['AI', 'bg-violet-500/20 text-violet-200 border-violet-500/30', /\bai\b|artificial intelligence|llm/i],
    deep: ['Deeptech & Robotics', 'bg-cyan-500/20 text-cyan-200 border-cyan-500/30', /deeptech|semiconductor|chip|robot|quantum|space|drone|hardware|3d print/i],
    unicorn: ['Unicorns', 'bg-pink-500/20 text-pink-200 border-pink-500/30', /unicorn|valuation/i],
    exit: ['IPO & M&A', 'bg-amber-500/20 text-amber-200 border-amber-500/30', /\bipo\b|listing|acqui|merger|buyout/i],
    report: ['Market reports', 'bg-slate-500/20 text-slate-200 border-slate-500/30', /report|quarter|\bq[1-4]\b/i],
    policy: ['Policy & Payments', 'bg-sky-500/20 text-sky-200 border-sky-500/30', /policy|govt|government|npci|upi|rbi|sebi|regulat|\btax\b/i]
};
const KIND = { news: 'News report', pr: 'Press release', data: 'Data / report', blog: 'Secondary summary' };
const REGION_ORDER = ['na', 'europe', 'asia', 'india', 'africa', 'mena', 'latam', 'global'];
const BRIEFING_DATE = '25 Oct 2026';
const news = { period: 'month', tag: 'all', region: 'all', q: '', focus: null, items: [], archiveItems: [], status: '', cache: {}, lastFetchedAt: 0, feedResponded: 0, feedTotal: 0 };
const newsTags = n => Array.isArray(n.tags) && n.tags.length ? n.tags.filter(k => NEWS_TAGS[k]) : Object.keys(NEWS_TAGS).filter(k => NEWS_TAGS[k][2].test(n.title + ' ' + (n.desc || '')));
const regionName = id => id === 'all' ? 'All regions' : (REGIONS[id] ? REGIONS[id].name : 'All regions');
const snapDate = d => new Date(d + 'T12:00:00+05:30');
function fmtAgo(d) {
    const m = Math.round((Date.now() - d.getTime()) / 60000);
    if (m < 1) return 'just now'; if (m < 60) return m + ' min ago'; if (m < 1440) return Math.floor(m / 60) + ' h ago'; if (m < 10080) return Math.floor(m / 1440) + ' d ago';
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
function plainText(html) { try { return (new DOMParser().parseFromString(String(html || ''), 'text/html').body.textContent || '').trim(); } catch { return ''; } }
function parseNewsDate(value) {
    if (value === null || value === undefined || value === '') return null;
    let d;
    if (typeof value === 'number' || (typeof value === 'string' && /^\d{10,13}$/.test(value.trim()))) {
        const n = Number(value);
        d = new Date(n < 1e12 ? n * 1000 : n);
    } else {
        // Let Date parse the feed's declared timezone (e.g. "Mon, 19 Oct 2026 06:00:00 GMT").
        d = new Date(String(value).trim());
    }
    return Number.isFinite(d.getTime()) ? d : null;
}
function parseNewsItem(it) {
    if (!it || typeof it !== 'object') return null;
    let title = plainText(it.title), source = plainText(it.author);
    const k = title.lastIndexOf(' - ');
    if (k > 0) { if (!source) source = title.slice(k + 3); title = title.slice(0, k); }
    const url = safeUrl(it.link); if (!title || !url) return null;
    const d = parseNewsDate(it.pubDate);
    return { title: title.slice(0, 220), source: source.slice(0, 60) || 'News', url, date: d, label: '', desc: '' };
}
function inNewsWindow(date, period, nowMs = Date.now()) {
    if (!(date instanceof Date) || !Number.isFinite(date.getTime())) return false;
    const maxAge = ({ today: 24, week: 24 * 7, month: 24 * 30, all: 24 * 730 })[period];
    if (!maxAge) return false;
    const ageMs = nowMs - date.getTime();
    return ageMs >= -5 * 60 * 1000 && ageMs <= maxAge * 60 * 60 * 1000;
}

/* ---- curated list ---- */
function curatedList() {
    const q = news.q.trim().toLowerCase();
    const fixed = NEWS_SNAPSHOT.map(n => ({ ...n, when: snapDate(n.date), liveArchive: false }));
    const live = (news.archiveItems || []).map(n => ({ ...n, when: n.date, liveArchive: true, desc: n.description || n.desc || '' }));
    const seen = new Set();
    return [...live, ...fixed]
        .filter(n => {
            const key = String(n.url || n.id);
            if (seen.has(key)) return false;
            seen.add(key);
            return inNewsWindow(n.when, news.period)
                && (news.region === 'all' || n.region === news.region)
                && (news.tag === 'all' || newsTags(n).includes(news.tag))
                && (!q || (n.title + ' ' + n.source + ' ' + (n.desc || '') + ' ' + regionName(n.region)).toLowerCase().includes(q));
        })
        .sort((a, b) => b.when.getTime() - a.when.getTime());
}
function storyCard(n) {
    const R = REGIONS[n.region] || REGIONS.global;
    const tags = newsTags(n).slice(0, 2).map(k => `<span class="px-2 py-0.5 rounded-full border text-[10px] font-semibold ${NEWS_TAGS[k][1]}">${esc(NEWS_TAGS[k][0])}</span>`).join('');
    const when = n.label || fmtAgo(n.when);
    return `<article id="story-${esc(n.id)}" class="glass-card rounded-2xl p-4 flex flex-col gap-2 ${news.focus === n.id ? 'wn-flash' : ''}" style="border-left:3px solid ${R.color}">
        <div class="flex flex-wrap items-center gap-2 text-[11px] text-slate-300">
            <button type="button" data-wn="region" data-v="${esc(n.region)}" class="font-bold px-2 py-0.5 rounded-full border" style="color:${R.color};border-color:${R.color}66" title="Show only ${esc(R.name)}">${esc(R.name)}</button>
            <span>${esc(when)}</span>${n.liveArchive ? '<span class="px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 text-[10px]">Live archive</span>' : ''}${tags}
            ${n.amt ? `<span class="ml-auto font-extrabold text-white bg-white/10 rounded-lg px-2 py-0.5">${esc(n.amt)}</span>` : ''}
        </div>
        <h3 class="font-bold text-sm text-white leading-snug"><a href="${esc(n.url)}" target="_blank" rel="noopener noreferrer" class="hover:text-orange-200">${esc(n.title)} <i class="fa-solid fa-arrow-up-right-from-square text-[10px] text-slate-400" aria-hidden="true"></i></a></h3>
        <p class="text-xs text-slate-300 leading-relaxed">${esc(n.desc)}</p>
        <div class="flex flex-wrap items-center gap-2 pt-2 mt-auto border-t border-white/10 text-[11px]">
            <span class="text-slate-300"><i class="fa-solid fa-circle-check text-emerald-400 mr-1" aria-hidden="true"></i>${esc(n.source)} · ${esc(KIND[n.k] || 'Source')}</span>
            <button type="button" data-wn="${n.liveArchive ? 'idea-live' : 'idea'}" data-id="${esc(n.id)}" class="ml-auto px-2.5 py-1 rounded-lg bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-100 border border-indigo-500/40 font-semibold"><i class="fa-solid fa-lightbulb mr-1" aria-hidden="true"></i>Save as idea seed</button>
        </div>
    </article>`;
}

/* ---- fresh startup reporting from selected publisher RSS feeds ----
   Publisher feeds are the source; rss2json is only a transport/CORS proxy.
   InnoVault validates dates and article domains, but does not independently
   fact-check every claim. Headlines link to the original publisher. */
const NEWS_FEEDS = [
    { id: 'inc42', name: 'Inc42', region: 'india', url: 'https://inc42.com/startups/feed/', hosts: ['inc42.com'] },
    { id: 'entrackr', name: 'Entrackr', region: 'india', url: 'https://entrackr.com/rss', hosts: ['entrackr.com'] },
    { id: 'yourstory', name: 'YourStory', region: 'india', url: 'https://yourstory.com/feed', hosts: ['yourstory.com'] },
    { id: 'techcrunch', name: 'TechCrunch', region: 'na', url: 'https://techcrunch.com/category/startups/feed/', hosts: ['techcrunch.com'] },
    { id: 'crunchbase', name: 'Crunchbase News', region: 'na', url: 'https://news.crunchbase.com/feed/', hosts: ['news.crunchbase.com'] },
    { id: 'venturebeat', name: 'VentureBeat', region: 'na', url: 'https://venturebeat.com/feed/', hosts: ['venturebeat.com'] },
    { id: 'tech-eu', name: 'Tech.eu', region: 'europe', url: 'https://tech.eu/feed/', hosts: ['tech.eu'] },
    { id: 'sifted', name: 'Sifted', region: 'europe', url: 'https://sifted.eu/feed/', hosts: ['sifted.eu'] },
    { id: 'e27', name: 'e27', region: 'asia', url: 'https://e27.co/feed/', hosts: ['e27.co'] },
    { id: 'tech-in-asia', name: 'Tech in Asia', region: 'asia', url: 'https://www.techinasia.com/feed', hosts: ['techinasia.com'] },
    { id: 'techcabal', name: 'TechCabal', region: 'africa', url: 'https://techcabal.com/feed/', hosts: ['techcabal.com'] },
    { id: 'wamda', name: 'Wamda', region: 'mena', url: 'https://www.wamda.com/feed', hosts: ['wamda.com'] },
    { id: 'contxto', name: 'Contxto', region: 'latam', url: 'https://contxto.com/feed/', hosts: ['contxto.com'] }
];
const NEWS_FEED_CACHE_KEY = 'innovault_startup_news_cache_v3';
news.feedTotal = NEWS_FEEDS.length;
const NEWS_ARCHIVE_KEY = 'innovault_startup_news_archive_v1';
const NEWS_REFRESH_INTERVAL_MS = 30 * 60 * 1000;
const NEWS_CACHE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const NEWS_MAX_ITEM_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const NEWS_ARCHIVE_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;
const NEWS_ARCHIVE_MAX_ITEMS = 500;
let newsLoadPromise = null;
let newsAutoRefreshTimer = null;

function trustedPublisherUrl(rawUrl, feed) {
    const url = safeUrl(rawUrl);
    if (!url || !feed || !Array.isArray(feed.hosts)) return '';
    try {
        const host = new URL(url).hostname.toLowerCase();
        return feed.hosts.some(domain => host === domain || host.endsWith('.' + domain)) ? url : '';
    } catch { return ''; }
}
function stableNewsId(feedId, value) {
    const input = String(value || '');
    let hash = 2166136261;
    for (let i = 0; i < input.length; i++) hash = Math.imul(hash ^ input.charCodeAt(i), 16777619);
    return 'live-' + feedId + '-' + (hash >>> 0).toString(36);
}
function isStartupRelevantHeadline(title) {
    return /(startup|start-up|founder|founders|funding|venture|series\s?[a-e]|seed round|raised|raises|secures|lands?|bags?|investor|investment|acqui|merger|unicorn|\bipo\b|private equity|\bvc\b|scale.?up|incubator|accelerator|fintech|saas|deep.?tech|robotics|semiconductor|\bchip\b|quantum|revenue|profit|layoff|shutdown|business model|growth capital)/i.test(String(title || ''));
}
function parseTrustedNewsItem(item, feed, nowMs = Date.now()) {
    if (!item || typeof item !== 'object' || !feed) return null;
    const title = plainText(item.title).replace(/\s+/g, ' ').trim().slice(0, 220);
    const url = trustedPublisherUrl(item.link, feed);
    const date = parseNewsDate(item.pubDate || item.isoDate || item.date || item.updated || item.created);
    if (!title || !url || !date || !isStartupRelevantHeadline(title)) return null;
    if (/(prediction markets?|sports betting|gambling|casino|wagering)/i.test(title)) return null;
    const age = nowMs - date.getTime();
    if (age < -5 * 60 * 1000 || age > NEWS_MAX_ITEM_AGE_MS) return null;
    const description = plainText(item.description || item.content || item.summary || '').replace(/\s+/g, ' ').trim().slice(0, 700);
    return {
        id: stableNewsId(feed.id, url),
        title,
        description,
        desc: description,
        source: feed.name,
        sourceId: feed.id,
        region: feed.region,
        url,
        date,
        tags: Object.keys(NEWS_TAGS).filter(k => NEWS_TAGS[k][2].test(title + ' ' + description)),
        k: 'news'
    };
}
function learningTakeaway(item) {
    const t = String(item?.title || '').toLowerCase();
    if (/(funding|raises|raised|secures|lands?|bags?|series\s?[a-e]|seed round|venture|investment|investor|capital)/i.test(t)) {
        return {
            lesson: 'Funding is fuel, not proof of product-market fit. An investor may believe in the opportunity, but customers still need to use the product and pay for it.',
            action: 'Before copying this startup, identify its exact customer, the painful problem it solves, and what evidence shows people will pay.'
        };
    }
    if (/(profit|profitable|revenue|margin|cash flow|unit economics|ebitda)/i.test(t)) {
        return {
            lesson: 'Growth matters, but the quality of revenue and the cost of serving each customer matter too. Sales alone do not show whether a business is sustainable.',
            action: 'Track revenue, gross margin, customer acquisition cost and repeat usage for a small test group.'
        };
    }
    if (/(acqui|merger|\bipo\b|listing|buyout|stake sale|exit)/i.test(t)) {
        return {
            lesson: 'An acquisition or listing is an outcome, not a startup plan. Long-term value usually depends on solving a durable problem and building a business others can trust.',
            action: 'Study the product, customers, recurring revenue and strategic reason behind the deal—not only its headline valuation.'
        };
    }
    if (/(robot|manufactur|semiconductor|\bchip\b|quantum|space|hardware|deep.?tech|industrial)/i.test(t)) {
        return {
            lesson: 'Deep-tech ideas must prove that the technology works outside a demo. Reliability, production cost, maintenance and real-world testing can matter as much as the invention.',
            action: 'Build a small safe prototype, define one measurable performance test and speak with the people who would operate or maintain it.'
        };
    }
    if (/(regulat|policy|government|rbi|upi|gst|privacy|compliance|rule change)/i.test(t)) {
        return {
            lesson: 'Regulation can change what a startup is allowed to do and what it costs to operate. Compliance should be considered during product design, not added at the last minute.',
            action: 'Find the official rule or regulator notice, write down who is affected and list the product changes needed to comply.'
        };
    }
    if (/(launch|launche|product|customer|market|expan|scale|growth|shutdown|layoff)/i.test(t)) {
        return {
            lesson: 'A launch or expansion is only the beginning. A useful product must solve a repeated customer problem better than the current workaround.',
            action: 'Choose one narrow user group, interview five people and test the smallest version of the solution before scaling.'
        };
    }
    return {
        lesson: 'A headline is a starting point for research, not enough evidence to copy a business idea. Look for the customer problem, the business model and the evidence behind the claim.',
        action: 'Open the original report, note what is confirmed versus uncertain, and write one question you would ask a potential customer.'
    };
}
function readStartupNewsCache() {
    try {
        const saved = JSON.parse(localStorage.getItem(NEWS_FEED_CACHE_KEY) || 'null');
        if (!saved || ![2, 3].includes(saved.version) || !Number.isFinite(saved.at) || !Array.isArray(saved.items)) return null;
        if (Date.now() - saved.at > NEWS_CACHE_MAX_AGE_MS) return null;
        const items = saved.items.map(raw => {
            const feed = NEWS_FEEDS.find(f => f.id === raw?.sourceId);
            const date = parseNewsDate(raw?.date);
            const url = feed ? trustedPublisherUrl(raw?.url, feed) : '';
            const title = plainText(raw?.title).replace(/\s+/g, ' ').trim().slice(0, 220);
            const itemAge = date ? Date.now() - date.getTime() : Infinity;
            if (!feed || !url || !date || !title || itemAge < -5 * 60 * 1000 || itemAge > NEWS_MAX_ITEM_AGE_MS) return null;
            const description = plainText(raw?.description || '').replace(/\s+/g, ' ').trim().slice(0, 700);
            return { id: stableNewsId(feed.id, url), title, description, desc: description, source: feed.name, sourceId: feed.id, region: feed.region, url, date, tags: Object.keys(NEWS_TAGS).filter(k => NEWS_TAGS[k][2].test(title + ' ' + description)), k: 'news' };
        }).filter(Boolean);
        return { at: saved.at, items, feedResponded: Number.isFinite(saved.feedResponded) ? saved.feedResponded : 0, feedTotal: Number.isFinite(saved.feedTotal) ? saved.feedTotal : NEWS_FEEDS.length };
    } catch { return null; }
}
function writeStartupNewsCache(items, at) {
    try {
        localStorage.setItem(NEWS_FEED_CACHE_KEY, JSON.stringify({
            version: 3, at, feedResponded: news.feedResponded, feedTotal: news.feedTotal,
            items: items.slice(0, 30).map(n => ({ title: n.title, description: n.description || '', sourceId: n.sourceId, url: n.url, date: n.date.toISOString() }))
        }));
        return true;
    } catch { return false; }
}
async function fetchStartupFeed(feed, signal) {
    const endpoint = 'https://api.rss2json.com/v1/api.json?rss_url=' + encodeURIComponent(feed.url);
    const response = await fetch(endpoint, { signal, cache: 'no-store' });
    if (!response.ok) throw new Error(feed.name + ' returned HTTP ' + response.status);
    let payload;
    try { payload = await response.json(); } catch { throw new Error(feed.name + ' returned invalid feed data'); }
    if (!payload || payload.status !== 'ok' || !Array.isArray(payload.items)) throw new Error(feed.name + ' feed was unavailable');
    return payload.items.slice(0, 40).map(item => parseTrustedNewsItem(item, feed)).filter(Boolean);
}
function normalizeArchivedNewsItem(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const feed = NEWS_FEEDS.find(f => f.id === raw.sourceId);
    const url = feed ? trustedPublisherUrl(raw.url, feed) : '';
    const date = parseNewsDate(raw.date);
    const title = plainText(raw.title).replace(/\s+/g, ' ').trim().slice(0, 220);
    if (!feed || !url || !date || !title) return null;
    const age = Date.now() - date.getTime();
    if (age < -5 * 60 * 1000 || age > NEWS_ARCHIVE_MAX_AGE_MS) return null;
    const description = plainText(raw.description || raw.desc || '').replace(/\s+/g, ' ').trim().slice(0, 700);
    return { id: stableNewsId(feed.id, url), title, description, desc: description, source: feed.name, sourceId: feed.id, region: feed.region, url, date, tags: Object.keys(NEWS_TAGS).filter(k => NEWS_TAGS[k][2].test(title + ' ' + description)), k: 'news', liveArchive: true };
}
function readNewsArchive() {
    try {
        const saved = JSON.parse(localStorage.getItem(NEWS_ARCHIVE_KEY) || 'null');
        if (!saved || saved.version !== 1 || !Array.isArray(saved.items)) return [];
        const unique = new Map();
        saved.items.forEach(raw => { const item = normalizeArchivedNewsItem(raw); if (item) unique.set(item.id, item); });
        return [...unique.values()].sort((a, b) => b.date.getTime() - a.date.getTime()).slice(0, NEWS_ARCHIVE_MAX_ITEMS);
    } catch { return []; }
}
function writeNewsArchive(items) {
    try {
        const payload = items.slice(0, NEWS_ARCHIVE_MAX_ITEMS).map(item => ({
            title: item.title, description: item.description || '', sourceId: item.sourceId,
            url: item.url, date: item.date.toISOString()
        }));
        localStorage.setItem(NEWS_ARCHIVE_KEY, JSON.stringify({ version: 1, items: payload }));
        return true;
    } catch { return false; }
}
function rememberNewsItems(items) {
    const unique = new Map((news.archiveItems || []).map(item => [item.id, item]));
    items.forEach(item => unique.set(item.id, { ...item, liveArchive: true }));
    news.archiveItems = [...unique.values()]
        .filter(item => Date.now() - item.date.getTime() <= NEWS_ARCHIVE_MAX_AGE_MS)
        .sort((a, b) => b.date.getTime() - a.date.getTime())
        .slice(0, NEWS_ARCHIVE_MAX_ITEMS);
    writeNewsArchive(news.archiveItems);
}
news.archiveItems = readNewsArchive();

function parseFundingUsd(item) {
    const textValue = String(item?.title || '') + ' ' + String(item?.description || item?.desc || '');
    const cues = /(?:raises?|raised|secures?|secured|bags?|lands?|closes?|closed|funding\s+round|round\s+of|investment\s+of|financing\s+of)\b/ig;
    const amounts = /(?:US\$|USD\s*|\$)\s*([\d,]+(?:\.\d+)?)\s*(billion|bn|b|million|mn|m)\b/ig;
    const cueMatches = [...textValue.matchAll(cues)];
    for (let i = cueMatches.length - 1; i >= 0; i--) {
        const start = cueMatches[i].index + cueMatches[i][0].length;
        const window = textValue.slice(start, Math.min(textValue.length, start + 150));
        const match = amounts.exec(window);
        amounts.lastIndex = 0;
        if (!match) continue;
        const value = Number(match[1].replace(/,/g, ''));
        const unit = match[2].toLowerCase();
        const multiplier = /^(billion|bn|b)$/.test(unit) ? 1e9 : 1e6;
        if (Number.isFinite(value) && value > 0) return { usd: value * multiplier, label: '$' + match[1] + (multiplier === 1e9 ? 'B' : 'M') };
    }
    return null;
}
function isFundingAnnouncement(item) {
    const textValue = String(item?.title || '') + ' ' + String(item?.description || item?.desc || '');
    return /\b(raises?|raised|secures?|secured|bags?|lands?|closes?|closed|series\s?[a-e]|seed round|funding round|venture round|growth round|round of|investment of|financing of)\b/i.test(textValue);
}
function newsSector(item) {
    const t = (String(item?.title || '') + ' ' + String(item?.description || item?.desc || '')).toLowerCase();
    if (/artificial intelligence|\bai\b|machine learning|llm|foundation model|ai agent/.test(t)) return 'AI & ML';
    if (/fintech|payment|banking|lending|insurance|wealthtech|neobank|upi/.test(t)) return 'Fintech';
    if (/health|medical|biotech|pharma|diagnostic|clinical/.test(t)) return 'Healthtech';
    if (/climate|clean.?tech|solar|battery|renewable|carbon|electric vehicle|\bev\b/.test(t)) return 'Climate & Energy';
    if (/robot|semiconductor|chip|quantum|space|aerospace|hardware|manufactur|industrial|deep.?tech/.test(t)) return 'Deeptech & Industry';
    if (/saas|software|cloud|cybersecurity|enterprise|developer tools/.test(t)) return 'SaaS & Enterprise';
    if (/e-?commerce|consumer|retail|marketplace|food|beauty|fashion|travel/.test(t)) return 'Consumer & Commerce';
    return 'Other / Unclassified';
}
function getLiveAnalyticsItems() {
    const fresh = (news.items || []).filter(item => item.date instanceof Date && Date.now() - item.date.getTime() <= NEWS_MAX_ITEM_AGE_MS);
    if (fresh.length) return fresh;
    return (news.archiveItems || []).slice(0, 150);
}
function formatUsdCompact(value) {
    if (!Number.isFinite(value) || value <= 0) return '$0';
    if (value >= 1e9) return '$' + (value / 1e9).toFixed(value >= 10e9 ? 1 : 2) + 'B';
    if (value >= 1e6) return '$' + (value / 1e6).toFixed(value >= 100e6 ? 0 : 1) + 'M';
    return '$' + Math.round(value / 1000) + 'K';
}
function liveFundingDataset(items = getLiveAnalyticsItems()) {
    const now = Date.now(), since = now - 30 * 24 * 60 * 60 * 1000;
    const recent = items.filter(item => item.date instanceof Date && item.date.getTime() >= since && item.date.getTime() <= now + 5 * 60 * 1000);
    const disclosed = recent.map(item => ({ item, amount: parseFundingUsd(item), sector: newsSector(item) })).filter(row => row.amount && isFundingAnnouncement(row.item));
    const totalUsd = disclosed.reduce((sum, row) => sum + row.amount.usd, 0);
    const sectors = new Map();
    recent.filter(isFundingAnnouncement).forEach(item => {
        const sector = newsSector(item);
        const entry = sectors.get(sector) || { count: 0, usd: 0 };
        entry.count++;
        const round = parseFundingUsd(item);
        if (round) entry.usd += round.usd;
        sectors.set(sector, entry);
    });
    const days = [];
    for (let offset = 6; offset >= 0; offset--) {
        const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - offset);
        const key = d.toLocaleDateString('en-CA');
        const rows = disclosed.filter(row => row.item.date.toLocaleDateString('en-CA') === key);
        days.push({ key, label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }), usd: rows.reduce((sum, row) => sum + row.amount.usd, 0), count: rows.length });
    }
    return { recent, disclosed, totalUsd, sectors: [...sectors.entries()].map(([name, value]) => ({ name, ...value })).sort((a,b) => b.count - a.count), days, top: disclosed.slice().sort((a,b) => b.amount.usd - a.amount.usd).slice(0, 8) };
}
function liveRegionItems() {
    const source = getLiveAnalyticsItems();
    return source.filter(item => item.region && item.region !== 'global');
}
function liveRegionCounts() {
    const counts = Object.fromEntries(REGION_ORDER.map(id => [id, 0]));
    liveRegionItems().forEach(item => { if (Object.prototype.hasOwnProperty.call(counts, item.region)) counts[item.region]++; });
    return counts;
}

const GLOBAL_BENCHMARK_DEFAULT = {
    period: 'Q3 2026', amount: 159, published: '5 Oct 2026',
    url: 'https://news.crunchbase.com/venture/q3-2026-global-startup-funding-ai-billion-dollar-rounds-exits-data/'
};
function readGlobalBenchmark() {
    try {
        const saved = JSON.parse(localStorage.getItem('innovault_global_funding_benchmark_v1') || 'null');
        if (saved && /^Q[1-4] 20\d{2}$/.test(saved.period) && Number.isFinite(saved.amount) && saved.amount > 0 && safeUrl(saved.url)) return saved;
    } catch { /* use the dated Crunchbase benchmark below */ }
    return { ...GLOBAL_BENCHMARK_DEFAULT };
}
let globalFundingBenchmark = readGlobalBenchmark();
function updateGlobalBenchmark(items) {
    for (const item of items || []) {
        if (item.sourceId !== 'crunchbase') continue;
        const textValue = (item.title + ' ' + (item.description || '')).replace(/\s+/g, ' ');
        const q = textValue.match(/\b(Q[1-4])\s*(20\d{2})\b/i);
        const amountMatch = textValue.match(/global venture funding\s+(?:totaled|reached|was|of)?\s*\$\s*([\d,.]+)\s*(?:billion|bn|b)\b/i);
        if (!q || !amountMatch) continue;
        const period = q[1].toUpperCase() + ' ' + q[2];
        const order = Number(q[2]) * 4 + Number(q[1].slice(1));
        const oldQ = globalFundingBenchmark.period.match(/^Q([1-4]) (20\d{2})$/);
        const oldOrder = Number(oldQ[2]) * 4 + Number(oldQ[1]);
        const amount = Number(amountMatch[1].replace(/,/g, ''));
        if (order > oldOrder && Number.isFinite(amount) && amount > 0) {
            globalFundingBenchmark = { period, amount, published: item.date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }), url: item.url };
            try { localStorage.setItem('innovault_global_funding_benchmark_v1', JSON.stringify(globalFundingBenchmark)); } catch { /* optional cache */ }
        }
    }
}

function formatNewsCheckedAt(timestamp) {
    return new Date(timestamp).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}
function startNewsAutoRefresh() {
    if (newsAutoRefreshTimer !== null) return;
    newsAutoRefreshTimer = setInterval(() => {
        if (ui.view === 'news' && !document.hidden && Date.now() - (news.lastFetchedAt || 0) >= NEWS_REFRESH_INTERVAL_MS) {
            loadNews(news.period, true);
        }
    }, 60 * 1000);
}
async function loadNews(period, force = false) {
    news.period = period;
    renderNews();
    const cached = readStartupNewsCache();
    if (!news.items.length && cached?.items?.length) {
        news.items = cached.items;
        news.lastFetchedAt = cached.at;
        news.feedResponded = cached.feedResponded || 0;
        news.feedTotal = cached.feedTotal || NEWS_FEEDS.length;
        rememberNewsItems(cached.items);
        updateGlobalBenchmark(cached.items);
        renderLive();
        renderLiveInsights();
    }
    if (newsLoadPromise) return newsLoadPromise;
    const age = Date.now() - (news.lastFetchedAt || 0);
    if (!force && news.items.length && news.lastFetchedAt && age < NEWS_REFRESH_INTERVAL_MS) {
        setLive('Publisher feeds checked ' + formatNewsCheckedAt(news.lastFetchedAt) + '. Showing ' + news.items.length + ' recent headlines. All live dashboard panels auto-refresh every 30 minutes while the site is open.');
        renderLive();
        return;
    }
    setLive(news.items.length ? 'Refreshing selected publisher feeds and all dashboard panels… Existing headlines remain visible.' : 'Checking selected startup-news publishers and all dashboard panels…');
    newsLoadPromise = (async () => {
        let controller = null, timeout = null;
        try {
            if (typeof AbortController !== 'function') throw new Error('This browser does not support safe request timeouts');
            controller = new AbortController();
            timeout = setTimeout(() => controller.abort(), 15000);
            const results = await Promise.allSettled(NEWS_FEEDS.map(feed => fetchStartupFeed(feed, controller.signal)));
            const successful = results.filter(result => result.status === 'fulfilled');
            news.feedResponded = successful.length;
            news.feedTotal = NEWS_FEEDS.length;
            const collected = successful.flatMap(result => result.value);
            if (!successful.length) throw new Error('None of the selected publisher feeds responded');
            const seenUrls = new Set(), seenTitles = new Set();
            const nowMs = Date.now();
            const items = collected
                .filter(item => {
                    const titleKey = item.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
                    if (seenUrls.has(item.url) || seenTitles.has(titleKey)) return false;
                    seenUrls.add(item.url); seenTitles.add(titleKey); return true;
                })
                .sort((a, b) => b.date.getTime() - a.date.getTime())
                .filter(item => nowMs - item.date.getTime() <= NEWS_MAX_ITEM_AGE_MS)
                .slice(0, 50);
            if (!items.length) throw new Error('Publisher feeds responded, but no recent startup headlines passed the date and source checks');
            news.items = items;
            news.lastFetchedAt = Date.now();
            rememberNewsItems(items);
            updateGlobalBenchmark(items);
            writeStartupNewsCache(items, news.lastFetchedAt);
            const responded = successful.length + '/' + NEWS_FEEDS.length;
            const partial = successful.length < NEWS_FEEDS.length ? ' Some publishers did not respond.' : '';
            setLive(items.length + ' recent headlines · ' + responded + ' publisher feeds responded · last checked ' + formatNewsCheckedAt(news.lastFetchedAt) + '. All dashboard panels auto-refresh every 30 minutes while the News page is open.' + partial);
        } catch (error) {
            const saved = readStartupNewsCache();
            if (saved && saved.items.length) {
                news.items = saved.items;
                news.lastFetchedAt = saved.at;
                news.feedResponded = saved.feedResponded || 0;
                news.feedTotal = saved.feedTotal || NEWS_FEEDS.length;
                rememberNewsItems(saved.items);
                updateGlobalBenchmark(saved.items);
                setLive('Could not refresh just now. Showing cached publisher headlines last checked ' + formatNewsCheckedAt(saved.at) + '. Open the original article to verify its details.');
            } else {
                news.items = [];
                setLive('Fresh headlines are temporarily unavailable. Check your connection or use the publisher links below. No unverified fallback headlines are shown.');
            }
        } finally {
            if (timeout !== null) clearTimeout(timeout);
            newsLoadPromise = null;
            renderLive();
            renderLiveInsights();
            renderNews();
        }
    })();
    return newsLoadPromise;
}
function setLive(message) {
    const el = $('#live-status');
    if (el) el.textContent = message;
}
function renderLive() {
    const box = $('#live-list');
    if (!box) return;
    const query = news.q.trim().toLowerCase();
    const visible = news.items.filter(item =>
        (news.region === 'all' || item.region === news.region)
        && (news.tag === 'all' || newsTags(item).includes(news.tag))
        && (!query || (item.title + ' ' + item.source + ' ' + item.region).toLowerCase().includes(query))
    );
    if (!visible.length) {
        box.innerHTML = '<p class="iv-news-empty">' + (news.items.length ? 'No fresh headlines match these filters. Clear the topic, region or search filter to see more.' : 'No fresh publisher headlines are available right now. The section will try again the next time you open the News page or press Refresh.') + '</p>';
        return;
    }
    box.innerHTML = visible.map(item => {
        const tags = newsTags(item).slice(0, 3).map(k => '<span class="px-2 py-0.5 rounded-full border text-[10px] font-semibold ' + NEWS_TAGS[k][1] + '">' + esc(NEWS_TAGS[k][0]) + '</span>').join('');
        const lesson = learningTakeaway(item);
        return `<article class="glass-card rounded-2xl p-4 flex flex-col gap-2">
            <div class="flex flex-wrap items-center gap-2 iv-news-meta">
                <span class="font-extrabold text-orange-200">${esc(item.source)}</span>
                <span>${item.date ? esc(fmtAgo(item.date)) : ''}</span>
                ${tags}
            </div>
            <h3 class="font-bold text-sm text-white leading-snug"><a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer" class="hover:text-orange-200">${esc(item.title)} <i class="fa-solid fa-arrow-up-right-from-square text-[10px] text-slate-400" aria-hidden="true"></i></a></h3>
            <div class="iv-news-learning">
                <div class="iv-news-learning-label"><i class="fa-solid fa-graduation-cap mr-1" aria-hidden="true"></i>InnoVault learning takeaway</div>
                <p>${esc(lesson.lesson)}</p>
                <p class="iv-news-action"><strong>Try this:</strong> ${esc(lesson.action)}</p>
                <p class="iv-news-source-note">This is InnoVault's learning interpretation, not a quote or claim from the publisher.</p>
            </div>
            <div class="flex flex-wrap items-center gap-2 pt-2 mt-auto border-t border-white/10 text-[11px]">
                <span class="text-slate-300"><i class="fa-solid fa-circle-check text-emerald-400 mr-1" aria-hidden="true"></i>Publisher RSS · original article link</span>
                <a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer" class="ml-auto text-indigo-200 hover:text-white font-semibold">Read original</a>
                <button type="button" data-wn="idea-live" data-id="${esc(item.id)}" class="px-2.5 py-1 rounded-lg bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-100 border border-indigo-500/40 font-semibold"><i class="fa-solid fa-lightbulb mr-1" aria-hidden="true"></i>Save idea</button>
            </div>
        </article>`;
    }).join('');
}
function saveLiveNewsAsIdea(id) {
    const story = news.items.find(item => item.id === id) || (news.archiveItems || []).find(item => item.id === id);
    if (!story || !canAddIdea()) return;
    const lesson = learningTakeaway(story);
    const tags = newsTags(story);
    const category = tags.includes('ai') ? 'AI / Hardware Automation' : tags.includes('deep') ? 'Industrial / Manufacturing' : 'Other';
    const idea = normalizeIdea({
        id: uid(),
        title: ('Learning from: ' + story.title).slice(0, 150),
        category, stage: 'Idea Stage', priority: 'Low Priority', source: 'Blog / Article', sourceLink: story.url,
        description: `News: ${story.title}\nPublisher: ${story.source}\n\nWhat this teaches: ${lesson.lesson}\n\nA small next step: ${lesson.action}\n\nValidate the problem with real users before building.`,
        tags: ['world-news', story.region].concat(tags.slice(0, 3)),
        finance: FINANCE_DEFAULTS, checklist: defaultChecklist(),
        logs: [{ id: uid(), date: today(), text: 'Saved from the fresh startup-news feed (' + story.source + ').' }],
        updatedAt: new Date().toISOString()
    });
    commit(() => { ideas.unshift(idea); }, 'News lesson saved to your Workspace as an idea seed.', { icon: 'fa-lightbulb', color: 'text-amber-300' });
}

/* ---- world map ---- */
const LAND = [
    [[-168, 66], [-156, 71], [-125, 70], [-95, 72], [-80, 73], [-62, 66], [-56, 52], [-66, 44], [-76, 35], [-81, 25], [-97, 26], [-97, 18], [-88, 15], [-80, 8], [-92, 14], [-105, 20], [-110, 24], [-117, 32], [-124, 40], [-124, 48], [-135, 58], [-150, 60], [-165, 60]],
    [[-55, 60], [-20, 70], [-20, 82], [-60, 82], [-70, 76]],
    [[-80, 9], [-62, 11], [-50, 2], [-35, -6], [-40, -22], [-48, -28], [-58, -38], [-66, -46], [-70, -54], [-75, -48], [-72, -30], [-70, -18], [-80, -6]],
    [[-10, 36], [-9, 43], [-2, 48], [5, 52], [10, 56], [8, 62], [20, 70], [30, 70], [40, 66], [40, 56], [30, 46], [28, 41], [22, 37], [12, 38], [3, 38]],
    [[-6, 50], [1, 51], [-2, 58], [-6, 57]],
    [[-17, 21], [-10, 32], [10, 37], [32, 31], [43, 12], [51, 12], [40, -5], [40, -16], [33, -26], [20, -35], [12, -17], [9, -1], [8, 5], [-8, 4], [-17, 14]],
    [[26, 41], [36, 36], [35, 29], [44, 12], [58, 22], [56, 26], [68, 24], [73, 18], [77, 8], [80, 15], [88, 22], [92, 20], [98, 8], [104, 1], [109, 12], [108, 21], [122, 30], [120, 38], [128, 35], [132, 43], [142, 48], [160, 60], [180, 66], [170, 70], [130, 72], [100, 78], [70, 73], [60, 68], [50, 70], [40, 66], [40, 56], [30, 46]],
    [[130, 31], [135, 34], [141, 38], [142, 44], [145, 44], [140, 36]],
    [[95, 3], [105, -6], [120, -8], [140, -8], [130, -2], [110, 2]],
    [[114, -22], [122, -18], [136, -12], [142, -11], [153, -26], [150, -37], [140, -38], [130, -32], [115, -34]]
];
const proj = ([lo, la]) => [(lo + 180) * 1000 / 360, (90 - la) * 500 / 180 - 10];
function buildWorldMap() {
    const box = $('#wn-map'); if (!box) return;
    let s = '<svg viewBox="0 0 1000 400" role="img" aria-label="World map with startup activity regions. Use the region buttons below the map for keyboard access." xmlns="http://www.w3.org/2000/svg"><defs><pattern id="wn-dotpat" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="rgba(199,210,254,.35)"/></pattern></defs>';
    for (let g = 1; g < 6; g++) s += `<line x1="0" x2="1000" y1="${g * 66}" y2="${g * 66}" stroke="rgba(190,210,255,.06)"/>`;
    LAND.forEach(poly => { const d = 'M' + poly.map(p => proj(p).map(v => v.toFixed(1)).join(',')).join('L') + 'Z'; s += `<path class="wn-land" d="${d}"/><path d="${d}" fill="url(#wn-dotpat)"/>`; });
    REGION_ORDER.forEach(id => {
        const R = REGIONS[id]; if (!R.c) return;
        const [x, y] = proj(R.c), count = liveRegionCounts()[id], radius = Math.min(54, Math.max(24, 24 + count * 1.6));
        s += `<g class="wn-region" data-region="${id}" data-wn="region" data-v="${id}" style="color:${R.color}"><circle class="wn-ping" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${radius}" stroke="${R.color}"/><circle class="halo" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${radius}" fill="${R.color}" stroke="${R.color}"/><text class="wn-lbl wn-live-count" x="${x.toFixed(1)}" y="${(y - 1).toFixed(1)}" text-anchor="middle">${count}</text><text class="wn-sub" x="${x.toFixed(1)}" y="${(y + 11).toFixed(1)}" text-anchor="middle">${esc(R.name.split(' & ')[0])} · reports</text></g>`;
    });
    box.innerHTML = s + '</svg>';
}
function updateMapState() {
    document.querySelectorAll('#wn-map .wn-region').forEach(g => g.classList.toggle('on', g.dataset.region === news.region));
    document.querySelectorAll('#wn-map .wn-pin').forEach(p => p.classList.toggle('dim', news.region !== 'all' && p.dataset.region !== news.region));
    const chips = $('#wn-chips');
    if (chips) chips.innerHTML = ['all', ...REGION_ORDER].map(id => {
        const on = news.region === id, col = id === 'all' ? '#818cf8' : REGIONS[id].color;
        return `<button type="button" data-wn="region" data-v="${id}" aria-pressed="${on}" class="px-3 py-1.5 rounded-full text-[11px] font-semibold border ${on ? 'text-white' : 'text-slate-300 hover:text-white'}" style="${on ? `background:${col}33;border-color:${col}` : 'border-color:rgba(148,163,184,.4)'}">${esc(id === 'all' ? 'All regions' : id === 'global' ? 'Worldwide' : REGIONS[id].name)}</button>`;
    }).join('');
}
function renderPanel() {
    const box = $('#wn-panel'); if (!box) return;
    const sourceItems = liveRegionItems();
    const selected = news.region;
    if (selected === 'global') {
        box.innerHTML = '<h3 class="font-bold text-sm text-white">Worldwide historical archive</h3><p class="text-xs text-slate-300">Worldwide report cards belong to the historical briefing. The live map groups current stories by regional publisher feed. Select All regions to view current live publisher coverage.</p>';
        return;
    }
    if (selected === 'all' || !REGIONS[selected]) {
        const counts = liveRegionCounts();
        const ranked = REGION_ORDER.filter(id => id !== 'global').map(id => ({ id, count: counts[id] || 0 })).sort((a,b) => b.count - a.count);
        box.innerHTML = `<h3 class="font-bold text-sm text-white"><i class="fa-solid fa-satellite-dish text-orange-300 mr-2" aria-hidden="true"></i>Live publisher coverage</h3>
            <p class="text-xs text-slate-300">Choose a region to see the latest reports from its selected startup publications. Counts are article coverage, not company counts or investment totals.</p>
            <ul class="space-y-1.5">${ranked.map(({id,count}) => { const r = REGIONS[id]; return `<li><button type="button" data-wn="region" data-v="${id}" class="w-full flex items-center gap-3 text-left px-3 py-2 rounded-xl bg-slate-950/50 hover:bg-slate-900/80 border border-white/10"><span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${r.color}"></span><span class="flex-1 min-w-0"><span class="block text-xs font-semibold text-white">${esc(r.name)}</span><span class="block text-[11px] text-slate-400">Regional publisher feeds</span></span><span class="text-sm font-extrabold" style="color:${r.color}">${count}</span><span class="text-[10px] text-slate-400">reports</span></button></li>`; }).join('')}</ul>`;
        return;
    }
    const R = REGIONS[selected];
    const latest = sourceItems.filter(item => item.region === selected).sort((a,b) => b.date.getTime() - a.date.getTime()).slice(0, 6);
    box.innerHTML = `<div class="flex items-start justify-between gap-3"><div><p class="text-[11px] uppercase tracking-[.2em]" style="color:${R.color}">Live coverage region</p><h3 class="text-xl font-extrabold text-white">${esc(R.name)}</h3></div><button type="button" data-wn="region" data-v="all" class="text-xs text-slate-300 hover:text-white border border-slate-600 rounded-lg px-2.5 py-1">Show all</button></div>
        <div class="rounded-2xl p-4 border" style="background:${R.color}1a;border-color:${R.color}55"><p class="text-3xl font-extrabold text-white">${sourceItems.filter(item => item.region === selected).length}</p><p class="text-xs text-slate-200">recent articles in this regional publisher feed</p></div>
        ${latest.length ? `<ul class="space-y-2">${latest.map(item => `<li class="text-xs text-slate-200 leading-relaxed bg-slate-950/50 border border-white/10 rounded-xl px-3 py-2"><a class="font-semibold text-white hover:text-orange-200" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">${esc(item.title)}</a><span class="block text-[10px] text-slate-400 mt-1">${esc(item.source)} · ${esc(item.date.toLocaleDateString('en-IN', {day:'numeric',month:'short'}))}</span></li>`).join('')}</ul>` : '<p class="text-xs text-slate-300">No recent article from this region is currently available in the selected feeds. This does not mean there was no startup activity.</p>'}
        <p class="hint">The region follows the publisher's coverage area. A story may be about a company headquartered somewhere else. Open the original report to confirm its location and details.</p>`;
}

/* ---- global pulse (chart, ring, leaderboard) ---- */
function renderKpis() {
    const data = liveFundingDataset();
    const items = getLiveAnalyticsItems();
    const freshness = news.lastFetchedAt ? formatNewsCheckedAt(news.lastFetchedAt) : 'waiting for first refresh';
    const cards = [
        { value: data.recent.length.toLocaleString('en-IN'), label: 'Recent publisher reports', note: 'Last 30 days · deduplicated articles' },
        { value: String(data.disclosed.length), label: 'USD funding amounts identified', note: 'Only amounts explicitly tied to a funding announcement' },
        { value: formatUsdCompact(data.totalUsd), label: 'Disclosed USD in tracked headlines', note: 'A tracked sample, not a global market total' },
        { value: `${news.feedResponded || 0}/${news.feedTotal || NEWS_FEEDS.length}`, label: 'Publisher feeds responding', note: `Last check · ${freshness}` }
    ];
    $('#wn-kpis').innerHTML = cards.map(card => `<div class="bg-slate-900/70 border border-white/10 rounded-2xl p-3.5"><p class="text-2xl sm:text-3xl font-extrabold text-white">${esc(card.value)}</p><p class="text-xs font-semibold text-slate-100 mt-1">${esc(card.label)}</p><p class="text-[11px] text-slate-400">${esc(card.note)}</p></div>`).join('')
        + `<p class="hint col-span-2 lg:col-span-4">Latest complete market-wide benchmark: <strong class="text-slate-200">$${globalFundingBenchmark.amount}B in ${esc(globalFundingBenchmark.period)}</strong>, published ${esc(globalFundingBenchmark.published)} by <a class="text-indigo-300 hover:underline" target="_blank" rel="noopener noreferrer" href="${esc(globalFundingBenchmark.url)}">Crunchbase News</a>. This quarterly benchmark changes when a new full report is published; the feed-derived figures above update on each refresh.</p>`;
}
function renderPulse() {
    const data = liveFundingDataset();
    const maxDay = Math.max(1, ...data.days.map(day => day.usd));
    const liveBars = data.days.map(day => `<li><div class="flex justify-between text-xs text-slate-200 mb-1"><span>${esc(day.label)}</span><span class="font-bold">${day.usd ? formatUsdCompact(day.usd) : '—'}</span></div><div class="h-2.5 rounded-full bg-slate-800"><div class="wn-bar" data-w="${day.usd ? Math.max(2, Math.round(day.usd / maxDay * 100)) : 0}"></div></div></li>`).join('');
    $('#wn-chart').innerHTML = `<h3 class="font-bold text-sm text-white"><i class="fa-solid fa-chart-column text-emerald-300 mr-2" aria-hidden="true"></i>Global venture funding ($B)</h3><p class="hint mt-1">Daily USD amounts disclosed in the live publisher feed · last 7 days</p><p class="text-2xl font-extrabold text-white mt-3">${formatUsdCompact(data.days.reduce((sum, day) => sum + day.usd, 0))}</p><p class="text-[11px] text-slate-400">${data.days.reduce((sum, day) => sum + day.count, 0)} funding headlines with a parseable USD amount</p><ul class="space-y-3 mt-4">${liveBars}</ul><p class="hint mt-3">This is the sum of visible, explicitly stated USD amounts in our selected feeds, not every round worldwide. Articles without an amount or with another currency are not included.</p>`;

    const sectors = data.sectors.filter(sector => sector.count > 0).slice(0, 7);
    const totalSectorStories = sectors.reduce((sum, sector) => sum + sector.count, 0);
    $('#wn-ring').innerHTML = `<h3 class="font-bold text-sm text-white"><i class="fa-solid fa-microchip text-violet-300 mr-2" aria-hidden="true"></i>Where the money went</h3><p class="hint mt-1">Sector mix across reported funding announcements · last 30 days</p>${sectors.length ? `<ul class="space-y-3 mt-4">${sectors.map(sector => { const pct = Math.round(sector.count / Math.max(1, totalSectorStories) * 100); return `<li><div class="flex justify-between text-xs text-slate-200 mb-1"><span>${esc(sector.name)}</span><span class="font-bold">${sector.count} reports · ${pct}%</span></div><div class="h-2.5 rounded-full bg-slate-800"><div class="wn-bar" data-w="${pct}"></div></div><p class="text-[10px] text-slate-400 mt-1">${sector.usd ? formatUsdCompact(sector.usd) + ' disclosed USD' : 'No USD amount parsed'}</p></li>`; }).join('')}</ul>` : '<p class="text-xs text-slate-300 mt-4">Sector data will appear after current publisher feeds load.</p>'}<p class="hint mt-3">Sector labels are inferred from article wording. Counts describe the funding announcements found in our selected feeds, not a complete allocation of venture capital across the market.</p>`;

    $('#wn-board').innerHTML = `<h3 class="font-bold text-sm text-white"><i class="fa-solid fa-ranking-star text-amber-300 mr-2" aria-hidden="true"></i>Biggest rounds in the live feed</h3><p class="hint mt-1">Largest explicitly disclosed USD amounts · last 30 days</p>${data.top.length ? `<ol class="space-y-2 mt-3">${data.top.map((row, i) => `<li><a href="${esc(row.item.url)}" target="_blank" rel="noopener noreferrer" class="block group"><div class="flex justify-between gap-3 text-[11px] text-slate-200"><span class="font-semibold group-hover:text-orange-200">${i + 1}. ${esc(row.item.title.slice(0, 92))}${row.item.title.length > 92 ? '…' : ''}<span class="block text-slate-400 font-normal">${esc(row.item.source)} · ${esc(row.item.date.toLocaleDateString('en-IN', {day:'numeric',month:'short'}))}</span></span><span class="font-bold shrink-0">${esc(row.amount.label)}</span></div><div class="h-1.5 rounded-full bg-slate-800 mt-1"><div class="wn-bar" data-w="${Math.max(4, Math.round(row.amount.usd / data.top[0].amount.usd * 100))}"></div></div></a></li>`).join('')}</ol>` : '<p class="text-xs text-slate-300 mt-4">No recent publisher headline included a clearly identifiable USD funding amount. This list will populate as new disclosed rounds are reported.</p>'}<p class="hint mt-2">Ranked only among amounts identified in this feed. Different publishers may cover the same round; compare original reports before adding figures. Valuations, revenue and non-USD figures are not included in this USD ranking.</p>`;

    requestAnimationFrame(() => setTimeout(() => {
        document.querySelectorAll('#view-news .wn-bar').forEach(bar => { bar.style.width = (Number(bar.dataset.w) || 0) + '%'; });
    }, 60));
}
function renderLiveInsights() {
    const map = $('#wn-map');
    if (!map) return;
    buildWorldMap();
    renderKpis();
    renderPulse();
    renderPanel();
    updateMapState();
    const status = $('#wn-live-data-status');
    if (status) {
        const checked = news.lastFetchedAt ? formatNewsCheckedAt(news.lastFetchedAt) : 'not checked yet';
        status.textContent = `All live dashboard panels use the same publisher-feed refresh · ${news.feedResponded || 0}/${news.feedTotal || NEWS_FEEDS.length} feeds responded · last checked ${checked} · auto-refresh every 30 minutes while this page is open.`;
    }
}

function animateCounters(root) {
    root.querySelectorAll('[data-to]').forEach(el => {
        const to = Number(el.dataset.to), pre = el.dataset.pre || '', suf = el.dataset.suf || '';
        const fmt = v => pre + Math.round(v).toLocaleString('en-US') + suf;
        if (REDUCED) { el.textContent = fmt(to); return; }
        const t0 = performance.now(), D = 1100;
        const step = t => { const p = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - p, 3); el.textContent = fmt(to * e); if (p < 1) requestAnimationFrame(step); };
        requestAnimationFrame(step);
    });
}

/* ---- main render ---- */
function renderNews() {
    document.querySelectorAll('[data-action="news-period"]').forEach(b => { const on = b.dataset.v === news.period; b.className = 'px-4 py-2 rounded-xl text-xs font-bold ' + (on ? 'bg-orange-500 text-slate-950' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'); b.setAttribute('aria-pressed', on); });
    document.querySelectorAll('[data-action="news-tag"]').forEach(b => { const on = b.dataset.v === news.tag; b.className = 'px-3 py-1.5 rounded-full text-[11px] font-semibold border ' + (on ? 'bg-indigo-500/30 text-white border-indigo-400/60' : 'text-slate-300 border-slate-600 hover:text-white'); b.setAttribute('aria-pressed', on); });
    const list = curatedList(), per = ({ week: 'the last 7 days', month: 'the last 30 days', all: 'the available archive' })[news.period] || '';
    const savedLive = (news.archiveItems || []).length;
    $('#news-status').textContent = `${list.length} archived ${list.length === 1 ? 'story' : 'stories'} · ${regionName(news.region)} · ${per}. Includes ${savedLive} live publisher articles saved in this browser plus the dated ${BRIEFING_DATE} research snapshot.`;
    $('#news-list').innerHTML = list.length ? list.map(storyCard).join('') : '<p class="glass-card rounded-2xl p-8 text-center text-xs text-slate-300 md:col-span-2">No archived stories match this filter. Try All archive, another region or another topic.</p>';
    updateMapState(); renderPanel();
    if (news.focus) {
        const id = news.focus; news.focus = null;
        const el = document.getElementById('story-' + id);
        if (el) { el.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'center' }); setTimeout(() => el.classList.remove('wn-flash'), 1800); }
    }
}
function focusStory(id) {
    const n = NEWS_SNAPSHOT.find(x => x.id === id) || (news.archiveItems || []).find(x => x.id === id);
    if (!n) return;
    const date = n.date instanceof Date ? n.date : snapDate(n.date);
    news.region = n.region; news.tag = 'all'; news.q = ''; news.focus = id;
    const s = $('#news-search'); if (s) s.value = '';
    if (!inNewsWindow(date, news.period)) news.period = 'all';
    renderNews();
}
function storyToIdea(id) {
    const s = NEWS_SNAPSHOT.find(x => x.id === id); if (!s || !canAddIdea()) return;
    const tags = s.tags || [];
    const category = tags.includes('fintech') ? 'FinTech' : tags.includes('ai') ? 'AI / Hardware Automation' : tags.includes('deep') ? 'Industrial / Manufacturing' : 'Other';
    const idea = normalizeIdea({
        id: uid(), title: ('Inspired by: ' + s.title).slice(0, 150), category, stage: 'Idea Stage', priority: 'Low Priority', source: 'Blog / Article', sourceLink: s.url,
        description: `What happened: ${s.title}. ${s.desc}\n\nIdea to explore: what problem does this signal, and what smaller or local version could you build? Check the facts at the source before relying on them.`,
        tags: ['world-news', s.region], finance: FINANCE_DEFAULTS, checklist: defaultChecklist(),
        logs: [{ id: uid(), date: today(), text: `Saved from World Startup News (${s.source}).` }], updatedAt: new Date().toISOString()
    });
    commit(() => { ideas.unshift(idea); }, 'Saved to your Workspace as an idea seed.', { icon: 'fa-lightbulb', color: 'text-amber-300' });
}
function worldOnShow() {
    if (!$("#wn-map").firstChild) buildWorldMap();
    renderLiveInsights();
    renderNews();
}
function bindWorldNews() {
    const view = $('#view-news'); if (!view) return;
    const tip = $('#wn-tip'), wrap = $('#wn-map-wrap');
    view.addEventListener('click', e => {
        const el = e.target.closest('[data-wn]'); if (!el) return;
        const act = el.dataset.wn;
        if (act === 'region') { const v = el.dataset.v; news.region = (v === news.region && v !== 'all') ? 'all' : v; renderNews(); renderLive(); renderPanel(); updateMapState(); }
        else if (act === 'story') focusStory(el.dataset.id);
        else if (act === 'idea') storyToIdea(el.dataset.id);
        else if (act === 'idea-live') saveLiveNewsAsIdea(el.dataset.id);
        else if (act === 'random') { const pool = curatedList().filter(n => n.region !== 'global'); if (pool.length) { focusStory(pool[Math.floor(Math.random() * pool.length)].id); confetti(18); } }
    });
    view.addEventListener('keydown', e => {
        if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.wn-region')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
    });
    if (tip && wrap) {
        wrap.addEventListener('mousemove', e => {
            const t = e.target.closest('[data-region]');
            if (!t) { tip.classList.add('hidden'); return; }
            const R = REGIONS[t.dataset.region], pin = t.dataset.id;
            const story = pin ? (NEWS_SNAPSHOT.find(n => n.id === pin) || (news.archiveItems || []).find(n => n.id === pin)) : null;
            tip.innerHTML = story ? `<strong>${esc(story.title)}</strong><br><span class="text-slate-300">${esc(R.name)} · click to open the story</span>` : `<strong>${esc(R.name)}</strong><br><span class="text-slate-300">Live regional publisher coverage · ${liveRegionCounts()[t.dataset.region] || 0} reports</span>`;
            const b = wrap.getBoundingClientRect();
            tip.style.left = Math.min(b.width - 210, Math.max(4, e.clientX - b.left + 12)) + 'px';
            tip.style.top = Math.max(4, e.clientY - b.top - 48) + 'px';
            tip.classList.remove('hidden');
        });
        wrap.addEventListener('mouseleave', () => tip.classList.add('hidden'));
    }
}


/* ---------------- Industry Problem Board ---------------- */
const INDUSTRIES = ['Manufacturing', 'Agriculture', 'Healthcare', 'Education', 'Logistics & Supply Chain', 'Energy & Utilities', 'Retail & Kirana', 'Construction', 'Textile', 'Food Processing', 'Mining', 'Automotive', 'Finance', 'Other'];
const POSTER_ROLES = ['', 'Shop-floor / field worker', 'Business owner', 'Engineer', 'Student', 'Farmer', 'Other'];
const IND_CAT = { 'Manufacturing': 'Industrial / Manufacturing', 'Automotive': 'Industrial / Manufacturing', 'Healthcare': 'HealthTech', 'Education': 'EdTech', 'Energy & Utilities': 'CleanTech / EV', 'Finance': 'FinTech' };
const PROBLEMS_KEY = 'innovault_problems_v1', VOTED_KEY = 'innovault_problem_votes';
let problems = [], voted = new Set();
const probUi = { q: '', industry: '', sort: 'votes' };

function normalizeProblem(r) {
    r = r && typeof r === 'object' ? r : {};
    return {
        id: safeId(r.id) || uid(), title: str(r.title, 150) || 'Untitled problem', industry: oneOf(r.industry, INDUSTRIES, 'Other'),
        desc: str(r.desc, 2000), who: str(r.who, 150), place: str(r.place, 100), impact: str(r.impact, 200), workaround: str(r.workaround, 300),
        severity: int(r.severity, 1, 5, 3), solution: str(r.solution, 1200), comments: Array.isArray(r.comments) ? r.comments.slice(-50).map(c => ({ id: safeId(c?.id) || uid(), text: str(c?.text, 700), date: str(c?.date, 40) || new Date().toISOString() })).filter(c => c.text) : [], author: str(r.author, 60) || 'Anonymous', role: oneOf(r.role, POSTER_ROLES, ''),
        votes: int(r.votes, 0, 1e6, 0), createdAt: str(r.createdAt, 40) || new Date().toISOString(), mine: !!r.mine, sample: !!r.sample
    };
}
function sampleProblems() {
    const now = new Date().toISOString();
    return [
        { id: 'ps1', industry: 'Manufacturing', severity: 4, title: 'Small workshops learn about a machine fault only after it stops', desc: 'Spindle and bearing wear goes unnoticed until the machine stops in the middle of a job. Material is wasted and orders run late. Owners rely on sound and experience to guess when to service.', who: 'Small CNC and lathe workshop owners', workaround: 'Fixed-interval servicing and listening for unusual noise', impact: 'A lost production day each time' },
        { id: 'ps2', industry: 'Agriculture', severity: 3, title: 'Farmers do not know the fair market price before travelling to sell', desc: 'Prices at the mandi change daily. Farmers often reach the market and then have to accept whatever the trader offers, because going back costs more.', who: 'Small and marginal farmers', workaround: 'Phone calls to relatives and neighbours' },
        { id: 'ps3', industry: 'Healthcare', severity: 3, title: 'Patients wait for hours in OPD queues without knowing their turn', desc: 'Patients arrive early, take a paper token and then cannot leave in case their number is called. Crowded waiting areas add stress for the sick and for staff.', who: 'OPD patients and their families', workaround: 'Arriving very early and waiting in line' },
        { id: 'ps4', industry: 'Retail & Kirana', severity: 3, title: 'Kirana shops lose track of customer credit (udhaar) kept in notebooks', desc: 'Dues are written by hand. Pages get lost or disputed, and reminding customers feels awkward, so money stays stuck for months.', who: 'Neighbourhood shop owners', workaround: 'Handwritten ledger and verbal reminders' }
    ].map(p => normalizeProblem({ ...p, author: 'Example', sample: true, createdAt: now }));
}
let problemRecoveryRequired = false;
let problemRecoveryKey = null;
function loadProblems() {
    problemRecoveryRequired = false; voteRecoveryRequired = false; problemRecoveryKey = null;
    let raw = null, shouldSeedProblems = false;
    try { raw = storageGet(PROBLEMS_KEY); }
    catch (e) {
        problems = []; problemRecoveryRequired = true;
        notifyStorageFailure('Browser storage could not be read for the Problem Board. It was not seeded with sample records, and edits are paused until storage access is restored.');
    }
    if (!problemRecoveryRequired) {
        if (raw !== null) {
            try {
                const d = JSON.parse(raw), arr = Array.isArray(d) ? d : d && typeof d === 'object' ? d.problems : null;
                if (!Array.isArray(arr) || arr.length > 1000 || arr.some(x => !x || typeof x !== 'object' || Array.isArray(x) || !(str(x.title, 150) || str(x.desc, 2000)))) throw new Error('Invalid saved problem-board structure');
                problems = arr.map(normalizeProblem);
            } catch (e) {
                problemRecoveryKey = preserveRawBackup(PROBLEMS_KEY, raw, 'problems');
                problems = []; problemRecoveryRequired = true;
                notifyStorageFailure(`Problem Board data could not be read and has NOT been replaced with samples. ${problemRecoveryKey ? `Recovery copy: ${problemRecoveryKey}.` : 'A recovery copy could not be created; the original saved value was left untouched.'} The board is read-only until valid data is imported.`);
            }
        } else {
            problems = sampleProblems();
            shouldSeedProblems = true;
        }
    }
    let votedRaw = null;
    try { votedRaw = storageGet(VOTED_KEY); }
    catch (e) {
        voted = new Set(); voteRecoveryRequired = true;
        notifyStorageFailure('Saved vote history could not be read. Problem Board edits are paused so the original vote history cannot be overwritten. Restore browser storage or import a valid board backup.');
        return;
    }
    try {
        const v = votedRaw === null ? [] : JSON.parse(votedRaw);
        if (!Array.isArray(v) || v.some(x => typeof x !== 'string')) throw new Error('Invalid vote data');
        voted = new Set(v.slice(0, 2000));
    } catch {
        const backupKey = preserveRawBackup(VOTED_KEY, votedRaw, 'votes');
        voted = new Set(); voteRecoveryRequired = true;
        notifyStorageFailure(`Saved vote history could not be read. ${backupKey ? `Recovery copy: ${backupKey}.` : 'The original value was left untouched.'} Problem Board edits are paused until valid vote data is imported.`);
    }
    // Seed sample problems only after both stored keys were read and validated, so valid vote history isn't overwritten.
    if (shouldSeedProblems && !problemRecoveryRequired && !voteRecoveryRequired) {
        if (!saveProblems()) notifyStorageFailure('Example Problem Board records are visible in this tab but could not be saved. Browser storage is unavailable; do not assume they will remain after reload.');
    }
}
function canModifyProblems() {
    if (problemRecoveryRequired || voteRecoveryRequired) {
        toast('Problem Board is read-only because saved board or vote data needs recovery. Import a valid Problem Board backup before editing to avoid overwriting it.', { icon: 'fa-triangle-exclamation', color: 'text-rose-300' });
        return false;
    }
    return true;
}
function saveProblems() {
    if (problemRecoveryRequired || voteRecoveryRequired) return false;
    let oldProblems, oldVotes, snapshotReady = false, wroteProblems = false;
    try {
        oldProblems = storageGet(PROBLEMS_KEY);
        oldVotes = storageGet(VOTED_KEY);
        snapshotReady = true;
        storageSet(PROBLEMS_KEY, JSON.stringify({ version: 1, savedAt: new Date().toISOString(), problems })); wroteProblems = true;
        storageSet(VOTED_KEY, JSON.stringify([...voted]));
        clearStorageFailure('problems');
        return true;
    } catch (e) {
        // Roll back only after both original keys have been read successfully.
        if (snapshotReady) {
            if (wroteProblems) { try { if (oldProblems === null) storageRemove(PROBLEMS_KEY); else storageSet(PROBLEMS_KEY, oldProblems); } catch {} }
            try { if (oldVotes === null) storageRemove(VOTED_KEY); else storageSet(VOTED_KEY, oldVotes); } catch {}
        }
        notifyStorageFailure('Problem Board could not be saved (browser storage is full or blocked). Changes were rolled back in memory where possible and were not confirmed as saved; export/backup before continuing.', 'problems');
        return false;
    }
}

function renderProblems() {
    const sel = $('#prob-industry-filter');
    if (!sel.options.length) {
        sel.innerHTML = '<option value="">All industries</option>' + optionsHtml(INDUSTRIES);
        $('#pf-industry').innerHTML = '<option value="" selected disabled>Choose the closest industry…</option>' + optionsHtml(INDUSTRIES);
        $('#pf-role').innerHTML = POSTER_ROLES.map(r => `<option value="${esc(r)}">${esc(r || 'Prefer not to say')}</option>`).join('');
    }
    const inds = new Set(problems.map(p => p.industry));
    $('#prob-stats').innerHTML = kpi('Problems posted', problems.length) + kpi('Industries covered', inds.size, 'text-pink-300') + kpi('"I face this too" votes', problems.reduce((a, p) => a + p.votes, 0), 'text-emerald-300');
    const q = probUi.q.trim().toLowerCase();
    const list = problems.filter(p => (!probUi.industry || p.industry === probUi.industry) && (!q || [p.title, p.desc, p.who, p.place, p.industry].join(' ').toLowerCase().includes(q)));
    const sorters = { votes: (a, b) => b.votes - a.votes || b.createdAt.localeCompare(a.createdAt), new: (a, b) => b.createdAt.localeCompare(a.createdAt), severity: (a, b) => b.severity - a.severity || b.votes - a.votes };
    list.sort(sorters[probUi.sort] || sorters.votes);
    $('#prob-list').innerHTML = list.length ? list.map(p => {
        const on = voted.has(p.id), dots = [1, 2, 3, 4, 5].map(n => `<span class="inline-block w-2 h-2 rounded-full ${n <= p.severity ? 'bg-rose-400' : 'bg-slate-700'}"></span>`).join('');
        const row = (label, v) => v ? `<div><dt class="text-slate-400 text-[11px]">${label}</dt><dd class="text-slate-100">${esc(v)}</dd></div>` : '';
        return `<article class="glass-card rounded-2xl p-5 flex flex-col gap-3">
            <div class="flex flex-wrap items-center gap-2">
                <span class="px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-pink-500/15 text-pink-200 border border-pink-500/30">${esc(p.industry)}</span>
                ${p.sample ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-700 text-slate-200">Example</span>' : ''}
                <span class="ml-auto flex items-center gap-1" role="img" aria-label="Severity ${p.severity} of 5">${dots}</span>
            </div>
            <h3 class="font-bold text-base text-white leading-snug">${esc(p.title)}</h3>
            <p class="text-xs text-slate-200 leading-relaxed whitespace-pre-line">${esc(p.desc)}</p>
            <dl class="grid grid-cols-2 gap-2 text-xs">${row('Who faces it', p.who)}${row('Where', p.place)}${row('Costs them', p.impact)}${row('Today they', p.workaround)}${row('Possible solution (unverified)', p.solution)}</dl>
            ${p.comments?.length ? `<div class="rounded-xl bg-slate-950/40 border border-slate-800 p-3 space-y-2"><p class="text-[11px] font-bold text-slate-300">Community notes (${p.comments.length})</p>${p.comments.slice(-3).map(c => `<p class="text-xs text-slate-200">${esc(c.text)} <span class="text-slate-500">· ${esc(new Date(c.date).toLocaleDateString('en-IN'))}</span></p>`).join('')}</div>` : ''}
            <p class="text-[11px] text-slate-400">${esc(p.author)}${p.role ? ' · ' + esc(p.role) : ''} · ${esc(new Date(p.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }))}</p>
            <div class="flex flex-wrap items-center gap-2 pt-3 border-t border-white/10 mt-auto">
                <button type="button" data-action="prob-vote" data-sub="${esc(p.id)}" aria-pressed="${on}" class="px-3 py-1.5 rounded-xl text-xs font-bold border ${on ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-100' : 'border-slate-600 text-slate-200 hover:border-emerald-400/60'}"><i class="fa-solid fa-hand ${on ? '' : 'opacity-70'} mr-1" aria-hidden="true"></i>I face this too · ${p.votes}</button>
                <button type="button" data-action="prob-idea" data-sub="${esc(p.id)}" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white"><i class="fa-solid fa-lightbulb mr-1" aria-hidden="true"></i>Turn into startup idea</button>
                <button type="button" data-action="prob-project" data-sub="${esc(p.id)}" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-cyan-700 hover:bg-cyan-600 text-white"><i class="fa-solid fa-graduation-cap mr-1" aria-hidden="true"></i>Make student project</button>
                <button type="button" data-action="prob-comment" data-sub="${esc(p.id)}" class="px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-600 text-slate-200 hover:border-indigo-400"><i class="fa-regular fa-comment mr-1" aria-hidden="true"></i>Add local note</button>
                <button type="button" data-action="prob-del" data-sub="${esc(p.id)}" class="ml-auto text-slate-300 hover:text-rose-300 p-1.5" aria-label="Delete ${esc(p.title)}"><i class="fa-solid fa-trash text-xs" aria-hidden="true"></i></button>
            </div>
        </article>`;
    }).join('') : '<p class="glass-card rounded-2xl p-8 text-center text-xs text-slate-300 md:col-span-2">No problems match. Be the first to post one.</p>';
}
function toggleProbForm(force) {
    const f = $('#prob-form'), open = force ?? f.classList.contains('hidden');
    f.classList.toggle('hidden', !open); $('#prob-toggle').setAttribute('aria-expanded', String(open));
    if (open) { renderProblems(); $('#pf-title').focus(); f.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' }); }
}
function submitProblem(e) {
    e.preventDefault();
    if (!canModifyProblems()) return;
    const v = k => $('#pf-' + k).value, err = $('#pf-error');
    const fail = m => { err.textContent = m; err.classList.remove('hidden'); };
    if (!v('title').trim()) return fail('Please describe the problem in one line.');
    if (v('desc').trim().length < 20) return fail('Please add a little more detail (at least a couple of sentences).');
    err.classList.add('hidden');
    const p = normalizeProblem({ id: uid(), title: v('title'), industry: v('industry'), desc: v('desc'), who: v('who'), place: v('place'), impact: v('impact'), workaround: v('workaround'), solution: v('solution'), severity: v('severity'), author: v('name'), role: v('role'), votes: 0, mine: true, createdAt: new Date().toISOString() });
    problems.unshift(p);
    if (!saveProblems()) { problems.shift(); return; }
    $('#prob-form').reset(); toggleProbForm(false); renderProblems(); renderJourney(); confetti(28);
    toast('Problem posted. +8 XP', { icon: 'fa-bullhorn', color: 'text-pink-300' });
}
function voteProblem(id) {
    if (!canModifyProblems()) return;
    const p = problems.find(x => x.id === id); if (!p) return;
    const oldVotes = p.votes, wasVoted = voted.has(id);
    if (wasVoted) { voted.delete(id); p.votes = Math.max(0, p.votes - 1); } else { voted.add(id); p.votes++; }
    if (!saveProblems()) { p.votes = oldVotes; if (wasVoted) voted.add(id); else voted.delete(id); return; }
    renderProblems(); renderJourney();
}

function addProblemComment(id) {
    if (!canModifyProblems()) return;
    const p = problems.find(x => x.id === id); if (!p) return;
    const textValue = prompt('Add a local note or solution idea (max 700 characters). This is not a public comment.');
    if (textValue === null) return;
    const note = str(textValue, 700); if (!note) return toast('An empty note was not saved.');
    if (!Array.isArray(p.comments)) p.comments = [];
    p.comments.push({ id: uid(), text: note, date: new Date().toISOString() });
    if (p.comments.length > 50) p.comments = p.comments.slice(-50);
    if (!saveProblems()) { p.comments.pop(); return; }
    renderProblems(); toast('Local problem note saved in this browser.');
}
function problemToProject(id) {
    const p = problems.find(x => x.id === id); if (!p) return;
    const project = normalizeToolProject({ id: uid(), title: `Project: ${p.title}`, objective: `Original problem (${p.industry}): ${p.desc}${p.impact ? `\nImpact: ${p.impact}` : ''}${p.workaround ? `\nCurrent workaround: ${p.workaround}` : ''}${p.solution ? `\nPossible solution (unverified): ${p.solution}` : ''}`, category: p.industry, branch: '', difficulty: 'Intermediate', skills: [], components: '', budget: 0, milestones: ['Validate the problem with affected people', 'Build a small prototype', 'Test and document results'], deadline: '', status: 'Planning', docs: '', github: '', demo: '', createdAt: new Date().toISOString(), sourceProblemId: p.id });
    if (!mutateToolsData(() => toolData.projects.unshift(project), 'Problem converted to a student project.')) return;
    showView('tools'); setActiveToolTab('projects'); fillProjectForm(project); toast('Problem context copied into a new project draft.');
}

function deleteProblem(id) {
    if (!canModifyProblems()) return;
    const p = problems.find(x => x.id === id); if (!p) return;
    if (!confirm('Delete this problem from the board?')) return;
    const oldProblems = problems, oldVoted = new Set(voted);
    problems = problems.filter(x => x.id !== id); voted.delete(id);
    if (!saveProblems()) { problems = oldProblems; voted = oldVoted; return; }
    renderProblems(); renderJourney();
    toast('Problem deleted.', { icon: 'fa-trash', color: 'text-rose-300' });
}
function problemToIdea(id) {
    const p = problems.find(x => x.id === id); if (!p || !canAddIdea()) return;
    const idea = normalizeIdea({
        id: uid(), title: 'Fix: ' + p.title, category: IND_CAT[p.industry] || 'Other', stage: 'Idea Stage', priority: 'Medium Priority', source: 'Real Life Problem',
        description: `Problem (${p.industry}): ${p.desc}` + (p.workaround ? `\n\nCurrent workaround: ${p.workaround}` : '') + (p.impact ? `\n\nImpact: ${p.impact}` : ''),
        targetMarket: p.who, tags: [p.industry], finance: FINANCE_DEFAULTS, checklist: defaultChecklist(),
        logs: [{ id: uid(), date: today(), text: 'Created from the Industry Problem Board.' }], updatedAt: new Date().toISOString()
    });
    commit(() => { ideas.unshift(idea); }, 'Added to your Workspace as a new idea.', { icon: 'fa-lightbulb', color: 'text-amber-300' });
    showView('home');
}
function downloadJsonFile(data, filename, label = 'JSON') {
    let url = null, a = null;
    try {
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        url = URL.createObjectURL(blob); a = document.createElement('a');
        a.href = url; a.download = filename; a.style.display = 'none'; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => { try { URL.revokeObjectURL(url); } catch {} }, 1500);
        toast(`${label} download started. Verify the file in your browser's Downloads folder.`, { icon: 'fa-download', color: 'text-emerald-300' });
        return true;
    } catch (e) {
        try { a?.remove(); } catch {}
        if (url) { try { URL.revokeObjectURL(url); } catch {} }
        toast(`Could not create the ${label.toLowerCase()} download. Check browser download permissions and try again.`, { icon: 'fa-triangle-exclamation', color: 'text-rose-300' });
        return false;
    }
}
function exportProblems() {
    if (problemRecoveryRequired) return toast('Problem Board export is disabled because its saved records need recovery. Import a valid recovery file before exporting this board.', { icon: 'fa-triangle-exclamation', color: 'text-rose-300' });
    return downloadJsonFile({ app: 'InnoVault', kind: 'problems', format: 'innovault-problems', version: 1, schemaVersion: 1, exportedAt: new Date().toISOString(), storageModel: 'Local browser data only; this file is a portable backup, not cloud sync.', problems, ...(!voteRecoveryRequired ? { votes: [...voted] } : {}), ...(voteRecoveryRequired ? { recoveryWarnings: ['Vote history was omitted because its saved data needs recovery.'] } : {}) }, `InnoVault_Problems_${today()}.json`, 'Problem Board JSON');
}
function importProblems(file) {
    if (!file) return;
    // Recovery import is permitted even while ordinary board mutations are paused.
    if (file.size > MAX_IMPORT_BYTES) return toast('File is too large (max 5 MB). No data was imported.', { icon: 'fa-triangle-exclamation', color: 'text-rose-300' });
    toast('Reading Problem Board JSON…', { icon: 'fa-file-import', color: 'text-indigo-300' });
    const r = new FileReader();
    r.onload = () => {
        try {
            const j = JSON.parse(r.result);
            const legacyArray = Array.isArray(j);
            if (!legacyArray && (!j || typeof j !== 'object')) throw new Error('The top-level JSON value must be a Problem Board object or an older problems array.');
            if (!legacyArray && j.app && j.app !== 'InnoVault') throw new Error('This file identifies a different application, not InnoVault.');
            if (!legacyArray && j.kind && j.kind !== 'problems') throw new Error('This is not a Problem Board export.');
            if (!legacyArray && j.format && j.format !== 'innovault-problems') throw new Error('Unsupported Problem Board export format.');
            if (!legacyArray) {
                for (const versionValue of [j.schemaVersion, j.version]) {
                    if (versionValue == null || versionValue === '') continue;
                    if (!Number.isInteger(Number(versionValue)) || Number(versionValue) < 1) throw new Error('Problem Board schema version is malformed.');
                    if (Number(versionValue) > 1) throw new Error(`This file uses newer Problem Board version ${versionValue}; this app supports version 1.`);
                }
            }
            const arr = legacyArray ? j : j.problems;
            if (!Array.isArray(arr)) throw new Error('This file does not contain a Problem Board list.');
            if (arr.length > 1000) throw new Error('The file contains more than 1,000 problems. Split it into smaller files.');
            if (arr.some(x => !x || typeof x !== 'object' || Array.isArray(x) || !(str(x.title, 150) || str(x.desc, 2000)))) throw new Error('One or more problem records are malformed or have no recognizable title or description.');
            const incoming = arr.map(x => ({ ...normalizeProblem(x), mine: !!x.mine }));
            const map = new Map(problems.map(p => [p.id, p])); incoming.forEach(p => { if (!map.has(p.id)) map.set(p.id, p); });
            if (map.size > 1000) throw new Error('Import would exceed the 1,000-problem limit.');
            const previous = problems, previousVotes = voted;
            const wasProblemRecovery = problemRecoveryRequired, wasVoteRecovery = voteRecoveryRequired;
            const hasImportedVotes = Object.prototype.hasOwnProperty.call(j, 'votes') && Array.isArray(j.votes) && j.votes.every(x => typeof x === 'string');
            if (Object.prototype.hasOwnProperty.call(j, 'votes') && (!Array.isArray(j.votes) || j.votes.some(x => typeof x !== 'string'))) throw new Error('Vote history is malformed.');
            const importedVotes = hasImportedVotes ? j.votes : [];
            problems = [...map.values()]; if (hasImportedVotes) voted = new Set([...voted, ...importedVotes].slice(0, 2000));
            // Save only validated sections. A board-only legacy file must never overwrite corrupt vote history.
            const entries = [[PROBLEMS_KEY, JSON.stringify({ version: 1, savedAt: new Date().toISOString(), problems })]];
            if (hasImportedVotes || !wasVoteRecovery) entries.push([VOTED_KEY, JSON.stringify([...voted])]);
            if (!writeStorageBatch(entries)) { problems = previous; voted = previousVotes; problemRecoveryRequired = wasProblemRecovery; voteRecoveryRequired = wasVoteRecovery; return; }
            problemRecoveryRequired = false;
            if (hasImportedVotes) voteRecoveryRequired = false;
            else voteRecoveryRequired = wasVoteRecovery;
            renderProblems(); clearStorageFailure(); toast(hasImportedVotes || !wasVoteRecovery ? `Imported ${incoming.length} problem(s).` : `Imported ${incoming.length} problem(s), but the board remains read-only until vote history is recovered.`);
        } catch (e) { toast(`Could not import Problem Board JSON: ${str(e.message || 'Invalid file structure', 220)}`, { icon: 'fa-triangle-exclamation', color: 'text-rose-300' }); }
    };
    r.onerror = () => toast('Could not read the problems file. Check the file and try again; no board data was imported.', { icon: 'fa-triangle-exclamation', color: 'text-rose-300' });
    r.onabort = () => toast('Problem Board import was interrupted. No data was intentionally changed; select the file again to retry.', { icon: 'fa-triangle-exclamation', color: 'text-rose-300' });
    try { r.readAsText(file); } catch { toast('The selected Problem Board file could not be opened by the browser. Choose a local JSON file and try again.', { icon: 'fa-triangle-exclamation', color: 'text-rose-300' }); }
}


/* =====================================================================
   PHASE 2.3 — STUDENT PROJECTS, OPPORTUNITIES, CHALLENGES, RESEARCH & TOOLS
   Separate versioned storage key: existing Phase 1 data structures are unchanged.
   ===================================================================== */
const TOOLS_KEY = 'innovault_tools_v1';
const TOOL_LIMITS = { projects: 500, opportunities: 1000, challenges: 500, mentors: 500, research: 1500, bomItems: 500, validationWorkspaces: 300, interviews: 1500, competitors: 1000, assumptions: 1500, budgets: 500, budgetExpenses: 5000, forecastScenarios: 500 };
let toolsRecoveryNeeded = false;
let activeToolTab = 'welcome';
let cloudOpportunityCatalog = [];
let activeBudgetId = '';
let toolData = { version: 2, projects: [], opportunities: [], challenges: [], mentors: [], research: [], bomItems: [], validationWorkspaces: [], interviews: [], competitors: [], assumptions: [], budgets: [], budgetExpenses: [], forecastScenarios: [], marketSizing:{customers:1000000,annualSpend:12000,serviceablePercent:20,reachablePercent:5}, skillProgress: {}, theme: 'dark', profile: 'Student' };
const TOOL_SKILL_PATHS = [
    { id:'web', title:'Web Development', level:'Beginner → Intermediate', skills:['HTML semantics and forms','CSS layout and responsive design','JavaScript fundamentals and DOM','Git and deployment'], project:'Publish a responsive portfolio website', resources:[['MDN Web Docs','https://developer.mozilla.org/'],['freeCodeCamp','https://www.freecodecamp.org/']] },
    { id:'ai-data', title:'AI & Data Analysis', level:'Beginner → Advanced', skills:['Python basics and data handling','Statistics and visualisation','Model/API fundamentals','Evaluation, privacy and deployment'], project:'Analyse a public dataset and document limitations', resources:[['Python tutorial','https://docs.python.org/3/tutorial/'],['Kaggle Learn','https://www.kaggle.com/learn']] },
    { id:'manufacturing', title:'Manufacturing & CAD', level:'Beginner → Advanced', skills:['Engineering drawings and measurement','CAD sketches and assemblies','Process mapping and quality tools','Costing and prototype testing'], project:'Design and validate a small fixture or tool', resources:[['Autodesk learning','https://www.autodesk.com/learn'],['NPTEL','https://nptel.ac.in/']] },
    { id:'iot', title:'Electronics, IoT & Automation', level:'Beginner → Advanced', skills:['Circuit and sensor basics','Microcontroller programming','Communication and data logging','Reliability, safety and enclosure'], project:'Build a sensor logger and test it over time', resources:[['Arduino docs','https://docs.arduino.cc/'],['Raspberry Pi docs','https://www.raspberrypi.com/documentation/']] },
    { id:'business', title:'Entrepreneurship & Validation', level:'Beginner → Intermediate', skills:['Interview potential customers','Map alternatives and competitors','Estimate costs, pricing and margins','Run a small validation test'], project:'Conduct 5 interviews and summarize evidence', resources:[['Startup India','https://www.startupindia.gov.in/'],['SBA business guide','https://www.sba.gov/business-guide']] },
    { id:'data', title:'Data & Business Analytics', level:'Beginner → Intermediate', skills:['Spreadsheet formulas and clean data','SQL and structured data','Charts and key metrics','Explain assumptions and uncertainty'], project:'Create a small operations dashboard from sample data', resources:[['SQLBolt','https://sqlbolt.com/'],['Microsoft Learn','https://learn.microsoft.com/']] }
];
function cloneToolData(x) { return JSON.parse(JSON.stringify(x || toolData)); }
function normalizeProjectImage(value) {
    const raw = typeof value === 'string' ? value.trim() : '';
    // Locally uploaded images are compressed to a small JPEG data URL before saving.
    // Keep a strict size/type ceiling to reduce localStorage quota and XSS risks.
    if (raw.length <= 320000 && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(raw)) return raw;
    const url = safeUrl(raw);
    return url || '';
}
function ivSetProjectImagePreview(source) {
    const wrap = document.getElementById('tp-image-preview-wrap');
    const image = document.getElementById('tp-image-preview');
    if (!wrap || !image) return;
    const value = typeof source === 'string' ? source.trim() : '';
    if (!value) { image.removeAttribute('src'); wrap.hidden = true; return; }
    image.onerror = () => { image.removeAttribute('src'); wrap.hidden = true; };
    image.onload = () => { wrap.hidden = false; };
    image.src = value;
    wrap.hidden = false;
}
function ivReadFileAsDataURL(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('The selected image could not be read.'));
        reader.onload = () => resolve(String(reader.result || ''));
        reader.readAsDataURL(file);
    });
}
async function ivCompressProjectImage(file) {
    if (!file || !['image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error('Choose a JPG, PNG or WebP image. SVG and other file types are not accepted.');
    if (file.size > 8 * 1024 * 1024) throw new Error('Please choose an image smaller than 8 MB.');
    const inputUrl = await ivReadFileAsDataURL(file);
    const image = new Image();
    await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = () => reject(new Error('The selected file is not a readable image.')); image.src = inputUrl; });
    const maxSide = 1100, scale = Math.min(1, maxSide / Math.max(image.naturalWidth || image.width, image.naturalHeight || image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round((image.naturalWidth || image.width) * scale));
    canvas.height = Math.max(1, Math.round((image.naturalHeight || image.height) * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Image compression is not supported by this browser.');
    context.fillStyle = '#ffffff'; context.fillRect(0,0,canvas.width,canvas.height); context.drawImage(image,0,0,canvas.width,canvas.height);
    for (const quality of [0.78,0.68,0.58,0.48]) {
        const result = canvas.toDataURL('image/jpeg', quality);
        if (result.length <= 280000) return result;
    }
    throw new Error('This image is still too large after compression. Try a simpler or smaller image.');
}
function normalizeToolProject(r) {
    r = r && typeof r === 'object' && !Array.isArray(r) ? r : {};
    const validUrl = v => { const u = safeUrl(v); return u || ''; };
    return { id:safeId(r.id)||uid(), title:str(r.title,140), objective:str(r.objective,2500), category:str(r.category,100)||'Other', branch:str(r.branch,100), difficulty:oneOf(r.difficulty,['Beginner','Intermediate','Advanced'],'Intermediate'), skills:Array.isArray(r.skills)?r.skills.map(x=>str(x,60)).filter(Boolean).slice(0,30):csv(r.skills), components:str(r.components,1200), budget:int(r.budget,0,100000000,0), milestones:Array.isArray(r.milestones)?r.milestones.map(x=>typeof x==='string'?str(x,180):str(x?.text,180)).filter(Boolean).slice(0,30):str(r.milestones,1600).split(/\r?\n/).map(x=>str(x,180)).filter(Boolean).slice(0,30), deadline:isDate(r.deadline)?r.deadline:'', status:oneOf(r.status,['Planning','In Progress','Completed','Paused'],'Planning'), docs:validUrl(r.docs), github:validUrl(r.github), demo:validUrl(r.demo), imageUrl:normalizeProjectImage(r.imageUrl), createdAt:str(r.createdAt,40)||new Date().toISOString(), sourceProblemId:safeId(r.sourceProblemId) };
}
function normalizeToolOpportunity(r) {
    r = r && typeof r === 'object' && !Array.isArray(r) ? r : {};
    const oldStatus = str(r.applicationStatus || r.status, 40);
    const legacy = { 'Saved':'Not Started', 'Planning to Apply':'Preparing', 'Result Awaited':'Applied', 'Not Applying':'Closed' };
    const status = oneOf(legacy[oldStatus] || oldStatus, ['Not Started','Preparing','Applied','Shortlisted','Selected','Rejected','Closed'], 'Not Started');
    const officialUrl = safeUrl(r.officialUrl || r.link) || '';
    return {
        id:safeId(r.id)||uid(), catalogId:str(r.catalogId,80), isCatalog:!!r.isCatalog,
        title:str(r.title,180), organizer:str(r.organizer,160),
        category:oneOf(r.category,['Scholarship','Internship','Hackathon','Student Competition','Startup Competition','Grant / Funding','Incubator','Fellowship','Research / Project','Other'],'Other'),
        status, branch:str(r.branch || r.fieldOfStudy,180), fieldOfStudy:str(r.fieldOfStudy || r.branch,180),
        educationLevel:oneOf(r.educationLevel,['School','Diploma','Undergraduate','Postgraduate','PhD / Research','Any','Not specified'],'Not specified'),
        location:str(r.location,160), mode:oneOf(r.mode,['Not specified','Remote','On-site','Hybrid'],'Not specified'),
        paidStatus:oneOf(r.paidStatus,['Not specified','Paid','Unpaid','Stipend / award'],'Not specified'),
        difficulty:oneOf(r.difficulty,['Not specified','Beginner-friendly','Intermediate','Advanced'],'Not specified'),
        opensOn:isDate(r.opensOn)?r.opensOn:'', deadline:isDate(r.deadline)?r.deadline:'',
        description:str(r.description,1800), eligibility:str(r.eligibility,1500), requiredDocuments:str(r.requiredDocuments,1000),
        benefits:str(r.benefits,500), link:officialUrl, officialUrl, sourceUrl:safeUrl(r.sourceUrl || officialUrl) || '',
        verifiedAt:isDate(r.verifiedAt)?r.verifiedAt:'', verificationStatus:oneOf(r.verificationStatus,['Unverified','Needs review','Verified'],'Unverified'),
        reminderDate:isDate(r.reminderDate)?r.reminderDate:'', privateNotes:str(r.privateNotes,1200),
        createdAt:str(r.createdAt,40)||new Date().toISOString(), updatedAt:str(r.updatedAt,40)||new Date().toISOString()
    };
}
function normalizeValidationWorkspace(r) {
    r = r && typeof r === 'object' && !Array.isArray(r) ? r : {};
    return { id:safeId(r.id)||uid(), title:str(r.title,180), projectId:safeId(r.projectId), problemStatement:str(r.problemStatement,1600), targetCustomer:str(r.targetCustomer,240), customerSegment:str(r.customerSegment,240), proposedSolution:str(r.proposedSolution,1600), mainAssumptions:str(r.mainAssumptions,1600), questions:str(r.questions,1600), status:oneOf(r.status,['Not Started','Testing','Needs More Evidence','Supported by Evidence','Rejected by Evidence'],'Not Started'), nextAction:str(r.nextAction,800), createdAt:str(r.createdAt,40)||new Date().toISOString(), updatedAt:str(r.updatedAt,40)||new Date().toISOString() };
}
function normalizeToolInterview(r) {
    r = r && typeof r === 'object' && !Array.isArray(r) ? r : {};
    return { id:safeId(r.id)||uid(), projectId:safeId(r.projectId), title:str(r.title,180), date:isDate(r.date)?r.date:'', questions:str(r.questions,1800), feedback:str(r.feedback,1800), painPoints:str(r.painPoints,1200), notes:str(r.notes,1800), source:safeUrl(r.source)||'', consentConfirmed:!!r.consentConfirmed, createdAt:str(r.createdAt,40)||new Date().toISOString(), updatedAt:str(r.updatedAt,40)||new Date().toISOString() };
}
function normalizeToolCompetitor(r) {
    r = r && typeof r === 'object' && !Array.isArray(r) ? r : {};
    return { id:safeId(r.id)||uid(), projectId:safeId(r.projectId), name:str(r.name,180), website:safeUrl(r.website)||'', audience:str(r.audience,240), product:str(r.product,500), pricing:str(r.pricing,240), label:oneOf(r.label,['User-entered data','Verified source','Estimate'],'User-entered data'), verifiedAt:isDate(r.verifiedAt)?r.verifiedAt:'', features:str(r.features,1200), strengths:str(r.strengths,1000), limitations:str(r.limitations,1000), differentiation:str(r.differentiation,1000), sources:str(r.sources,1500), createdAt:str(r.createdAt,40)||new Date().toISOString(), updatedAt:str(r.updatedAt,40)||new Date().toISOString() };
}
function normalizeToolAssumption(r) {
    r = r && typeof r === 'object' && !Array.isArray(r) ? r : {};
    return { id:safeId(r.id)||uid(), projectId:safeId(r.projectId), assumption:str(r.assumption,1200), why:str(r.why,800), method:str(r.method,800), successCriteria:str(r.successCriteria,800), evidence:str(r.evidence,1400), status:oneOf(r.status,['Not Tested','Testing','Supported','Rejected','Needs More Evidence'],'Not Tested'), confidence:int(r.confidence,1,5,1), nextStep:str(r.nextStep,800), createdAt:str(r.createdAt,40)||new Date().toISOString(), updatedAt:str(r.updatedAt,40)||new Date().toISOString() };
}
function normalizeToolBudget(r) {
    r = r && typeof r === 'object' && !Array.isArray(r) ? r : {};
    return { id:safeId(r.id)||uid(), title:str(r.title,160), mode:oneOf(r.mode,['Student project','Startup / business','Personal learning project'],'Student project'), projectId:safeId(r.projectId), notes:str(r.notes,500), currency:'INR', createdAt:str(r.createdAt,40)||new Date().toISOString(), updatedAt:str(r.updatedAt,40)||new Date().toISOString() };
}
function normalizeToolBudgetExpense(r) {
    r = r && typeof r === 'object' && !Array.isArray(r) ? r : {};
    const money = v => { const n=Number(v); return Number.isFinite(n)&&n>=0 ? Math.min(n,1000000000) : 0; };
    return { id:safeId(r.id)||uid(), budgetId:safeId(r.budgetId), name:str(r.name,180), category:str(r.category,100)||'Other / custom', kind:oneOf(r.kind,['one_time','monthly'],'one_time'), date:isDate(r.date)?r.date:'', plannedAmount:money(r.plannedAmount), actualAmount:money(r.actualAmount), notes:str(r.notes,500), createdAt:str(r.createdAt,40)||new Date().toISOString(), updatedAt:str(r.updatedAt,40)||new Date().toISOString() };
}
function normalizeToolForecastScenario(r) {
    r = r && typeof r === 'object' && !Array.isArray(r) ? r : {};
    const part = p => { p=p&&typeof p==='object'?p:{}; const num0=v=>{const n=Number(v);return Number.isFinite(n)&&n>=0?Math.min(n,1000000000):0;};return {price:num0(p.price),units:num0(p.units),variable:num0(p.variable),fixed:num0(p.fixed),growth:Math.min(100,num0(p.growth))}; };
    const scenarios=r.scenarios&&typeof r.scenarios==='object'?r.scenarios:{};
    return { id:safeId(r.id)||uid(), title:str(r.title,160)||'Forecast', projectId:safeId(r.projectId), currency:'INR', scenarios:{conservative:part(scenarios.conservative),realistic:part(scenarios.realistic),optimistic:part(scenarios.optimistic)}, createdAt:str(r.createdAt,40)||new Date().toISOString(), updatedAt:str(r.updatedAt,40)||new Date().toISOString() };
}
function normalizeToolChallenge(r) {
    r = r && typeof r === 'object' && !Array.isArray(r) ? r : {};
    return { id:safeId(r.id)||uid(), title:str(r.title,180), organizer:str(r.organizer,140), category:oneOf(r.category,['Scholarship','Internship','Hackathon','Startup Competition','Grant / Funding','Incubator','Fellowship','Other'],'Other'), status:oneOf(r.status,['Saved','Planning to Apply','Applied','Result Awaited','Not Applying'],'Saved'), branch:str(r.branch,160), location:str(r.location,120), mode:oneOf(r.mode,['Not specified','Remote','On-site','Hybrid'],'Not specified'), deadline:isDate(r.deadline)?r.deadline:'', eligibility:str(r.eligibility,1500), benefits:str(r.benefits,400), link:safeUrl(r.link), verifiedAt:isDate(r.verifiedAt)?r.verifiedAt:'', createdAt:str(r.createdAt,40)||new Date().toISOString() };
}
function normalizeToolChallenge(r) {
    r = r && typeof r === 'object' && !Array.isArray(r) ? r : {};
    return { id:safeId(r.id)||uid(), title:str(r.title,180), industry:str(r.industry,120)||'Other', outcome:str(r.outcome,350), skills:str(r.skills,350), difficulty:oneOf(r.difficulty,['Beginner','Intermediate','Advanced'],'Intermediate'), duration:str(r.duration,80), location:str(r.location,120), deadline:isDate(r.deadline)?r.deadline:'', organizer:str(r.organizer,160), status:oneOf(r.status,['Captured','Interested','Solution Drafted','Submitted','Closed'],'Captured'), description:str(r.description,2500), url:safeUrl(r.url), solutionUrl:safeUrl(r.solutionUrl), createdAt:str(r.createdAt,40)||new Date().toISOString() };
}
function normalizeBomItem(r) { r=r&&typeof r==='object'&&!Array.isArray(r)?r:{}; return {id:safeId(r.id)||uid(),name:str(r.name,100),qty:int(r.qty,1,100000,1),unitCost:int(r.unitCost,0,100000000,0)}; }
function normalizeToolMentor(r) {
    r = r && typeof r === 'object' && !Array.isArray(r) ? r : {};
    return { id:safeId(r.id)||uid(), name:str(r.name,140), expertise:str(r.expertise,200), org:str(r.org,150), link:safeUrl(r.link), notes:str(r.notes,1200), createdAt:str(r.createdAt,40)||new Date().toISOString() };
}
function normalizeToolResearch(r) {
    r = r && typeof r === 'object' && !Array.isArray(r) ? r : {};
    return { id:safeId(r.id)||uid(), title:str(r.title,180), type:oneOf(r.type,['Customer Interview','Survey','Customer Pain Point','Willingness to Pay','Competitor','Market Assumption','Validation Evidence'],'Customer Interview'), label:oneOf(r.label,['User-provided data','Verified source','Estimate','AI-generated hypothesis'],'User-provided data'), date:isDate(r.date)?r.date:'', sample:int(r.sample,0,1000000,0), wtp:int(r.wtp,0,100000000,0), pain:str(r.pain,1500), notes:str(r.notes,2500), source:safeUrl(r.source), createdAt:str(r.createdAt,40)||new Date().toISOString() };
}
function normalizeMarketSizing(raw) {
    raw=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};
    const val=(x,cap)=>{const n=Number(x);return Number.isFinite(n)&&n>=0?Math.min(n,cap):0;};
    return {customers:val(raw.customers,100000000000),annualSpend:val(raw.annualSpend,100000000000),serviceablePercent:Math.min(100,val(raw.serviceablePercent,100)),reachablePercent:Math.min(100,val(raw.reachablePercent,100))};
}
function normalizeToolData(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Explore & Tools backup must be an object.');
    if (raw.version != null && (!Number.isInteger(Number(raw.version)) || Number(raw.version) < 1 || Number(raw.version) > 2)) throw new Error('Unsupported Explore & Tools schema version.');
    const cleanList = (key, normalizer) => {
        const val = raw[key] == null ? [] : raw[key];
        if (!Array.isArray(val) || val.length > TOOL_LIMITS[key] || val.some(v => !v || typeof v !== 'object' || Array.isArray(v))) throw new Error(`Explore & Tools '${key}' list is invalid or too large.`);
        return val.map(normalizer);
    };
    const progress = raw.skillProgress == null ? {} : raw.skillProgress;
    if (typeof progress !== 'object' || Array.isArray(progress)) throw new Error('Skill roadmap progress is malformed.');
    const skillProgress = {};
    for (const [k,v] of Object.entries(progress).slice(0,100)) skillProgress[safeId(k)] = oneOf(v,['To Learn','Learning','Learned'],'To Learn');
    return { version:2, projects:cleanList('projects',normalizeToolProject), opportunities:cleanList('opportunities',normalizeToolOpportunity), challenges:cleanList('challenges',normalizeToolChallenge), mentors:cleanList('mentors',normalizeToolMentor), research:cleanList('research',normalizeToolResearch), bomItems:cleanList('bomItems',normalizeBomItem), validationWorkspaces:cleanList('validationWorkspaces',normalizeValidationWorkspace), interviews:cleanList('interviews',normalizeToolInterview), competitors:cleanList('competitors',normalizeToolCompetitor), assumptions:cleanList('assumptions',normalizeToolAssumption), budgets:cleanList('budgets',normalizeToolBudget), budgetExpenses:cleanList('budgetExpenses',normalizeToolBudgetExpense), forecastScenarios:cleanList('forecastScenarios',normalizeToolForecastScenario), marketSizing:normalizeMarketSizing(raw.marketSizing), skillProgress, theme:oneOf(raw.theme,['dark','light'],'dark'), profile:oneOf(raw.profile,['Student','Founder','Industry Professional'],'Student') };
}
function mergeById(existing, incoming, normalizer, cap) {
    const map = new Map(existing.map(r=>[r.id,r]));
    for (const item of incoming) { const clean=normalizer(item); if (!map.has(clean.id)) map.set(clean.id,clean); }
    if (map.size > cap) throw new Error(`Import would exceed the ${cap}-record limit.`);
    return [...map.values()];
}
function mergeToolData(local, incoming) {
    const a=normalizeToolData(local), b=normalizeToolData(incoming);
    return normalizeToolData({version:2, projects:mergeById(a.projects,b.projects,normalizeToolProject,TOOL_LIMITS.projects), opportunities:mergeById(a.opportunities,b.opportunities,normalizeToolOpportunity,TOOL_LIMITS.opportunities), challenges:mergeById(a.challenges,b.challenges,normalizeToolChallenge,TOOL_LIMITS.challenges), mentors:mergeById(a.mentors,b.mentors,normalizeToolMentor,TOOL_LIMITS.mentors), research:mergeById(a.research,b.research,normalizeToolResearch,TOOL_LIMITS.research), bomItems:mergeById(a.bomItems,b.bomItems,normalizeBomItem,TOOL_LIMITS.bomItems), validationWorkspaces:mergeById(a.validationWorkspaces,b.validationWorkspaces,normalizeValidationWorkspace,TOOL_LIMITS.validationWorkspaces), interviews:mergeById(a.interviews,b.interviews,normalizeToolInterview,TOOL_LIMITS.interviews), competitors:mergeById(a.competitors,b.competitors,normalizeToolCompetitor,TOOL_LIMITS.competitors), assumptions:mergeById(a.assumptions,b.assumptions,normalizeToolAssumption,TOOL_LIMITS.assumptions), budgets:mergeById(a.budgets,b.budgets,normalizeToolBudget,TOOL_LIMITS.budgets), budgetExpenses:mergeById(a.budgetExpenses,b.budgetExpenses,normalizeToolBudgetExpense,TOOL_LIMITS.budgetExpenses), forecastScenarios:mergeById(a.forecastScenarios,b.forecastScenarios,normalizeToolForecastScenario,TOOL_LIMITS.forecastScenarios), marketSizing:(incoming&&Object.prototype.hasOwnProperty.call(incoming,'marketSizing')?b.marketSizing:a.marketSizing), skillProgress:{...a.skillProgress,...b.skillProgress}, theme:a.theme, profile:a.profile});
}
function loadToolsWorkspace() {
    toolsRecoveryNeeded=false;
    try {
        const raw=localStorage.getItem(ivScopedStorageKey(TOOLS_KEY));
        if (raw === null) { toolData=normalizeToolData({}); return; }
        const parsed=JSON.parse(raw); const payload=parsed?.data && typeof parsed.data==='object' ? parsed.data : parsed;
        toolData=normalizeToolData(payload);
    } catch(e) {
        toolsRecoveryNeeded=true;
        toolData=normalizeToolData({});
        const box=$('#tools-error'); if (box) { box.textContent='Saved Explore & Tools data could not be read. To protect your original data, edits are paused until you import a valid Workspace JSON backup. Other InnoVault sections remain available.'; box.classList.remove('hidden'); }
    }
    applySavedTheme();
}
function saveToolsWorkspace() {
    if (toolsRecoveryNeeded) { toast('Explore & Tools is read-only until its saved data is recovered from a valid workspace backup.',{icon:'fa-triangle-exclamation',color:'text-rose-300'}); return false; }
    try { localStorage.setItem(ivScopedStorageKey(TOOLS_KEY),JSON.stringify({version:1,savedAt:new Date().toISOString(),data:normalizeToolData(toolData)})); return true; }
    catch(e) { toast('Explore & Tools could not save. Browser storage may be full or blocked; your previous stored records were left in place.',{icon:'fa-triangle-exclamation',color:'text-rose-300'}); return false; }
}
function mutateToolsData(fn, successMessage) {
    if (toolsRecoveryNeeded) { toast('Explore & Tools is read-only until you restore its saved data.',{icon:'fa-triangle-exclamation',color:'text-rose-300'}); return false; }
    const previous=cloneToolData(toolData);
    try { fn(); toolData=normalizeToolData(toolData); }
    catch(e) { toolData=previous; toast(`Could not apply change: ${str(e.message||'Invalid record',220)}`,{icon:'fa-triangle-exclamation',color:'text-rose-300'}); return false; }
    if (!saveToolsWorkspace()) { toolData=previous; return false; }
    renderTools(); updateToolsSummary(); if (successMessage) toast(successMessage,{icon:'fa-circle-check',color:'text-emerald-300'}); return true;
}
function toolMoney(n) { return new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(Number.isFinite(Number(n))?Number(n):0); }
function dateLabel(d) { return isDate(d) ? new Date(`${d}T00:00:00`).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}) : 'No date entered'; }
function externalLink(url,label) { const u=safeUrl(url); return u ? `<a class="text-indigo-300 hover:underline break-all" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(label||u)}</a>` : '<span class="text-slate-500">Not added</span>'; }
function emptyTool(text) { return `<div class="tool-record text-sm text-slate-300 md:col-span-2">${esc(text)}</div>`; }
function projectCard(p) {
    const done=p.status==='Completed', count=p.milestones.length;
    return `<article class="tool-record space-y-3">${p.imageUrl?`<div class="iv-project-cover"><img src="${esc(p.imageUrl)}" alt="User-provided cover image for ${esc(p.title)}" loading="lazy" decoding="async" onerror="this.parentElement.remove()"></div>`:""}<div class="flex items-start justify-between gap-3"><div class="min-w-0"><span class="tool-pill">${esc(p.category)}</span><h4 class="font-bold text-white mt-2 break-words">${esc(p.title)}</h4></div><span class="tool-pill">${esc(p.status)}</span></div><p class="text-xs text-slate-300 whitespace-pre-line">${esc(p.objective)}</p><div class="flex flex-wrap gap-1.5">${p.skills.map(x=>`<span class="tool-pill">${esc(x)}</span>`).join('')||'<span class="tool-note">Skills not listed</span>'}</div><div class="grid grid-cols-2 gap-2 text-xs text-slate-300"><p>Budget: <strong>${toolMoney(p.budget)}</strong></p><p>Deadline: <strong>${esc(dateLabel(p.deadline))}</strong></p><p>Milestones: <strong>${count}</strong></p><p>Level: <strong>${esc(p.difficulty)}</strong></p></div><div class="flex flex-wrap gap-3 text-xs">${p.github?externalLink(p.github,'GitHub'):''}${p.demo?externalLink(p.demo,'Demo'):''}${p.docs?externalLink(p.docs,'Docs'):''}</div><div class="flex flex-wrap gap-2 pt-2 border-t border-white/10"><button class="tool-btn" data-tool-action="edit-project" data-id="${esc(p.id)}">Edit</button><button class="tool-btn" data-tool-action="project-to-idea" data-id="${esc(p.id)}">Create startup idea</button><button class="tool-btn" data-tool-action="delete-project" data-id="${esc(p.id)}">Delete</button>${done?'<span class="tool-pill text-emerald-300">Self-reported completed</span>':''}</div></article>`;
}
function fillProjectForm(p=null) {
    const f=$('#tool-project-form'); if (!f) return; f.reset();
    $('#tp-id').value=p?.id||''; $('#tp-title').value=p?.title||''; $('#tp-objective').value=p?.objective||''; $('#tp-category').value=p?.category||'Software / Web'; $('#tp-branch').value=p?.branch||''; $('#tp-difficulty').value=p?.difficulty||'Intermediate'; $('#tp-status').value=p?.status||'Planning'; $('#tp-deadline').value=p?.deadline||''; $('#tp-budget').value=String(p?.budget??0); $('#tp-skills').value=(p?.skills||[]).join(', '); $('#tp-components').value=p?.components||''; $('#tp-milestones').value=(p?.milestones||[]).join('\n'); $('#tp-docs').value=p?.docs||''; $('#tp-github').value=p?.github||''; $('#tp-demo').value=p?.demo||''; const savedProjectImage=p?.imageUrl||''; $('#tp-image').value=savedProjectImage.startsWith('data:image/')?'':savedProjectImage; $('#tp-image-data').value=savedProjectImage.startsWith('data:image/')?savedProjectImage:''; $('#tp-image-file').value=''; ivSetProjectImagePreview(savedProjectImage); $('#tp-submit').textContent=p?'Update project':'Save project'; $('#tp-message').textContent='';
}
function renderProjects() {
    $('#tool-project-list').innerHTML=toolData.projects.length ? [...toolData.projects].sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).map(projectCard).join('') : emptyTool('No student projects yet. Add a project above or convert a local Industry Problem Board entry into a project draft.');
    const done=toolData.projects.filter(p=>p.status==='Completed'), skillset=new Set(toolData.projects.flatMap(p=>p.skills));
    $('#portfolio-count').textContent=`${toolData.projects.length} project${toolData.projects.length===1?'':'s'}`;
    $('#tool-portfolio-summary').innerHTML=[['Projects',toolData.projects.length],['Completed (self-reported)',done.length],['Skills listed',skillset.size]].map(([k,v])=>`<div class="rounded-xl p-3 bg-slate-950/40 border border-slate-800"><p class="tool-note">${esc(k)}</p><p class="text-2xl font-extrabold text-white mt-1">${v}</p></div>`).join('');
}
function opportunityAvailability(o) {
    const d=today(), deadline=o.deadline||'', opens=o.opensOn||'';
    if (deadline && deadline < d) return 'Closed';
    if (opens && opens > d) return 'Opening later';
    if (!deadline) return 'Date not verified';
    const days=Math.ceil((new Date(deadline+'T00:00:00').getTime()-new Date(d+'T00:00:00').getTime())/86400000);
    return days<=7 ? 'Closing soon' : 'Open';
}
function displayOpportunityCategory(value) {
    const map={scholarship:'Scholarship',internship:'Internship',hackathon:'Hackathon',student_competition:'Student Competition',startup_competition:'Startup Competition',fellowship:'Fellowship',incubator:'Incubator',grant:'Grant / Funding',research:'Research / Project',other:'Other'};
    return map[String(value||'').toLowerCase()] || value || 'Other';
}
function catalogRowToOpportunity(r) {
    const dateOnly=v=>typeof v==='string'&&isDate(v.slice(0,10))?v.slice(0,10):'';
    const educationMap={school:'School',diploma:'Diploma',undergraduate:'Undergraduate',postgraduate:'Postgraduate',phd_research:'PhD / Research','phd / research':'PhD / Research',any:'Any',not_specified:'Not specified'};
    const modeMap={remote:'Remote',onsite:'On-site','on-site':'On-site',hybrid:'Hybrid',not_specified:'Not specified'};
    const payMap={paid:'Paid',unpaid:'Unpaid',stipend_award:'Stipend / award','stipend / award':'Stipend / award',not_specified:'Not specified'};
    const difficultyMap={beginner_friendly:'Beginner-friendly','beginner-friendly':'Beginner-friendly',intermediate:'Intermediate',advanced:'Advanced',not_specified:'Not specified'};
    return normalizeToolOpportunity({
        id:`catalog-${String(r.id||'').replace(/[^A-Za-z0-9_-]/g,'')}`, catalogId:String(r.id||''), isCatalog:true,
        title:r.title, organizer:r.organization, category:displayOpportunityCategory(r.category),
        status:'Not Started', branch:r.field_of_study, fieldOfStudy:r.field_of_study,
        educationLevel:educationMap[String(r.education_level||'not_specified').toLowerCase()]||'Not specified',
        location:r.location, mode:modeMap[String(r.mode||'not_specified').toLowerCase()]||'Not specified',
        paidStatus:payMap[String(r.paid_status||'not_specified').toLowerCase()]||'Not specified',
        difficulty:difficultyMap[String(r.difficulty||'not_specified').toLowerCase()]||'Not specified',
        opensOn:dateOnly(r.opens_on), deadline:dateOnly(r.deadline), description:r.description,
        eligibility:r.eligibility, requiredDocuments:r.required_documents, benefits:r.benefits,
        officialUrl:r.official_url, link:r.official_url, sourceUrl:r.source_url,
        verifiedAt:dateOnly(r.last_verified_at), verificationStatus:String(r.verification_status||'').toLowerCase()==='verified'?'Verified':'Needs review',
        createdAt:r.created_at, updatedAt:r.updated_at
    });
}
function renderPublicOpportunityCatalog() {
    const box=$('#to-public-catalog'); if(!box)return;
    if(!cloudOpportunityCatalog.length){box.innerHTML=emptyTool('No verified listings are available right now. The catalogue is not seeded with sample opportunities. You can add a listing only after checking an official source, or configure the Supabase catalogue.');return;}
    box.innerHTML=cloudOpportunityCatalog.map(o=>{
        const tracked=toolData.opportunities.some(x=>x.catalogId===o.catalogId);
        return `<article class="tool-record space-y-3"><div class="flex flex-wrap gap-2"><span class="tool-pill">${esc(o.category)}</span><span class="tool-pill">${esc(opportunityAvailability(o))}</span><span class="tool-pill text-emerald-300">Verified source · ${esc(dateLabel(o.verifiedAt))}</span></div><h4 class="font-bold text-white">${esc(o.title)}</h4><p class="tool-note">${esc(o.organizer||'Organization not listed')} · ${esc(o.mode)} · ${esc(o.location||'Location not stated')}</p><p class="text-xs text-slate-200 whitespace-pre-line">${esc(o.description||'Description unavailable. Read the official listing before applying.')}</p><p class="text-xs text-slate-300">Education: ${esc(o.educationLevel)} · Field: ${esc(o.fieldOfStudy||'Not stated')} · Pay: ${esc(o.paidStatus)} · Level: ${esc(o.difficulty)}</p><p class="text-xs text-slate-300">Deadline: ${esc(dateLabel(o.deadline))} · Eligibility: ${esc(o.eligibility||'Not listed — verify on official site')}</p><div class="flex flex-wrap gap-3">${externalLink(o.officialUrl,'Official application page')}${o.sourceUrl&&o.sourceUrl!==o.officialUrl?externalLink(o.sourceUrl,'Source / terms'):''}</div><button type="button" class="tool-btn ${tracked?'':'tool-btn-primary'}" data-tool-action="opportunity-track-catalog" data-id="${esc(o.catalogId)}" ${tracked?'disabled':''}>${tracked?'Already in my tracker':'Track this opportunity privately'}</button></article>`;
    }).join('');
}
async function loadVerifiedOpportunityCatalog() {
    const status=$('#to-catalog-status'), button=document.querySelector('[data-tool-action="opportunity-catalog-refresh"]');
    if(button)button.disabled=true;
    try {
        if(!phase2Auth?.client)throw new Error('Supabase is not configured. Public catalogue listings will appear only after a project URL/key is configured and the migration is run.');
        if(status)status.textContent='Loading verified listings…';
        const {data,error}=await phase2Auth.client.from('opportunity_catalog')
            .select('id,title,organization,category,description,eligibility,education_level,field_of_study,location,mode,paid_status,difficulty,benefits,required_documents,opens_on,deadline,official_url,source_url,last_verified_at,verification_status,published,created_at,updated_at')
            .eq('published',true).eq('verification_status','verified').order('deadline',{ascending:true,nullsFirst:false}).limit(250);
        if(error)throw new Error('Could not load the catalogue. Confirm the Updates 5–7 SQL migration ran and public read-only RLS is enabled.');
        cloudOpportunityCatalog=(data||[]).map(catalogRowToOpportunity);
        if(status)status.textContent=`Loaded ${cloudOpportunityCatalog.length} verified listing${cloudOpportunityCatalog.length===1?'':'s'} from your Supabase catalogue. Dates and terms still need checking on the official page before applying.`;
        renderPublicOpportunityCatalog();
    } catch(e) {
        cloudOpportunityCatalog=[];
        if(status)status.textContent=str(e.message||'Catalogue could not be loaded.',400);
        renderPublicOpportunityCatalog();
    } finally { if(button)button.disabled=false; }
}
async function syncOpportunityTracker() {
    const status=$('#to-tracker-status'), button=document.querySelector('[data-tool-action="opportunity-cloud-sync"]');
    if(button)button.disabled=true;
    try {
        const session=await getConfiguredCloudSession();
        const rows=toolData.opportunities.filter(o=>!o.isCatalog || o.catalogId).map(o=>({
            owner_id:session.user.id, external_id:o.id, catalog_opportunity_id:/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(o.catalogId||'')?o.catalogId:null,
            title:o.title, organization:o.organizer||'', category:o.category, application_status:o.status,
            personal_deadline:o.reminderDate||o.deadline||null, private_notes:o.privateNotes||'',
            opportunity_snapshot:o, updated_at:new Date().toISOString()
        }));
        if(rows.length){
            const {error}=await phase2Auth.client.from('user_opportunity_tracking').upsert(rows,{onConflict:'owner_id,external_id'});
            if(error)throw new Error('Could not upload your tracker. Confirm the migration and your account RLS policies are active.');
        }
        const {data,error}=await phase2Auth.client.from('user_opportunity_tracking').select('external_id,opportunity_snapshot').eq('owner_id',session.user.id).limit(1000);
        if(error)throw new Error('Upload succeeded or was skipped, but cloud tracker rows could not be read back. Check RLS and connection.');
        const remote=(data||[]).map(row=>normalizeToolOpportunity({...row.opportunity_snapshot,id:row.external_id}));
        toolData.opportunities=mergeById(toolData.opportunities,remote,normalizeToolOpportunity,TOOL_LIMITS.opportunities);
        if(!saveToolsWorkspace())throw new Error('Cloud rows loaded, but the local browser storage could not be saved. Export before closing.');
        renderTools();
        if(status)status.textContent=`Synced ${rows.length} local record${rows.length===1?'':'s'} and merged cloud tracker records for this account. Private notes remain owner-restricted.`;
        toast('Private opportunity tracker synced.');
    } catch(e) {
        if(status)status.textContent=str(e.message||'Tracker sync failed. Local entries remain available.',400);
        toast(str(e.message||'Tracker sync failed.',220),{icon:'fa-triangle-exclamation',color:'text-rose-300'});
    } finally { if(button)button.disabled=false; }
}
async function deleteCloudOpportunityTracking(externalId) {
    // No connected signed-in cloud copy exists, so a local-only delete is safe.
    if(!phase2Auth?.client || !phase2Auth.session?.user?.id) return true;
    try {
        const {error}=await phase2Auth.client.from('user_opportunity_tracking').delete().eq('owner_id',phase2Auth.session.user.id).eq('external_id',externalId);
        if(error) throw error;
        return true;
    } catch(e) {
        console.warn('Could not remove cloud opportunity tracker row; the local record was kept.',e?.message||e);
        return false;
    }
}
function renderOpportunities() {
    const q=str($('#to-search')?.value,180).toLowerCase(), cat=$('#to-filter-category')?.value||''; const appState=$('#iv-opp-status-filter')?.value||'';
    const education=$('#to-filter-education')?.value||'', field=str($('#to-filter-field')?.value,160).toLowerCase(), eligibility=str($('#to-filter-eligibility')?.value,180).toLowerCase(), location=str($('#to-filter-location')?.value,160).toLowerCase(), mode=$('#to-filter-mode')?.value||'';
    const pay=$('#to-filter-pay')?.value||'', level=$('#to-filter-level')?.value||'', state=$('#to-filter-state')?.value||'', sort=$('#to-sort')?.value||'deadline';
    let records=toolData.opportunities.filter(o=>{
        const hay=[o.title,o.organizer,o.category,o.eligibility,o.branch,o.fieldOfStudy,o.location,o.benefits,o.description,o.requiredDocuments,o.privateNotes].join(' ').toLowerCase();
        return (!appState||(appState==='active'&&['Not Started','Preparing'].includes(o.status))||(appState==='applied'&&['Applied','Shortlisted','Selected'].includes(o.status))||(appState==='closed'&&['Rejected','Closed'].includes(o.status)))&&(!cat||o.category===cat)&&(!education||o.educationLevel===education)&&(!field||[o.branch,o.fieldOfStudy].join(' ').toLowerCase().includes(field))&&(!eligibility||o.eligibility.toLowerCase().includes(eligibility))&&(!location||o.location.toLowerCase().includes(location))&&(!mode||o.mode===mode)&&(!pay||o.paidStatus===pay)&&(!level||o.difficulty===level)&&(!state||opportunityAvailability(o)===state)&&(!q||hay.includes(q));
    });
    records.sort((a,b)=>sort==='title'?a.title.localeCompare(b.title):sort==='updated'?(b.updatedAt||b.createdAt).localeCompare(a.updatedAt||a.createdAt):(a.deadline||'9999-12-31').localeCompare(b.deadline||'9999-12-31'));
    $('#tool-opportunity-list').innerHTML=records.length?records.map(o=>`<article class="tool-record space-y-3"><div class="flex flex-wrap gap-2"><span class="tool-pill">${esc(o.category)}</span><span class="tool-pill">${esc(opportunityAvailability(o))}</span><span class="tool-pill">${esc(o.status)}</span><span class="tool-pill ${o.verificationStatus==='Verified'?'text-emerald-300':''}">${esc(o.verificationStatus)}</span></div><h4 class="font-bold text-white">${esc(o.title)}</h4><p class="tool-note">${esc(o.organizer||'Organization not entered')} · ${esc(o.mode)} · ${esc(o.location||'Location not entered')}</p><p class="text-xs text-slate-200 whitespace-pre-line">${esc(o.description||'No description added. Check the source before applying.')}</p><p class="text-xs text-slate-300">Education: ${esc(o.educationLevel)} · Branch / field: ${esc(o.fieldOfStudy||'Not listed')} · Pay: ${esc(o.paidStatus)} · Level: ${esc(o.difficulty)}</p><p class="text-xs text-slate-300">Eligibility: ${esc(o.eligibility||'Not recorded')} · Required documents / skills: ${esc(o.requiredDocuments||'Not recorded')}</p><p class="text-xs text-slate-300">Opens: ${esc(dateLabel(o.opensOn))} · Deadline: ${esc(dateLabel(o.deadline))} · Reminder: ${esc(dateLabel(o.reminderDate))}</p><p class="text-xs text-slate-300">Benefits / funding: ${esc(o.benefits||'Not recorded')} · Last verified: ${esc(dateLabel(o.verifiedAt))}</p><p class="text-xs text-slate-300 whitespace-pre-line">Private notes: ${esc(o.privateNotes||'None yet')}</p><div class="flex flex-wrap gap-3">${externalLink(o.officialUrl||o.link,'Official application URL')}${o.sourceUrl&&o.sourceUrl!==(o.officialUrl||o.link)?externalLink(o.sourceUrl,'Source URL'):''}</div><div class="flex flex-wrap gap-2"><label class="tool-note self-center" for="op-status-${esc(o.id)}">Application status</label><select class="field !w-auto" id="op-status-${esc(o.id)}" aria-label="Application status" data-tool-op-status="${esc(o.id)}">${['Not Started','Preparing','Applied','Shortlisted','Selected','Rejected','Closed'].map(st=>`<option ${o.status===st?'selected':''}>${st}</option>`).join('')}</select><button class="tool-btn" data-tool-action="edit-opportunity" data-id="${esc(o.id)}">Edit</button><button class="tool-btn" data-tool-action="delete-opportunity" data-id="${esc(o.id)}">Delete</button></div></article>`).join('') : emptyTool('No tracked opportunities match these filters. Add your own listing from an official source or load the verified catalogue when Supabase is configured.');
    const upcoming=toolData.opportunities.filter(o=>{const d=o.reminderDate||o.deadline;if(!d)return false;const diff=(new Date(d+'T00:00:00')-new Date(today()+'T00:00:00'))/86400000;return diff>=-1&&diff<=14&&!['Closed','Rejected','Selected'].includes(o.status);}).sort((a,b)=>(a.reminderDate||a.deadline||'').localeCompare(b.reminderDate||b.deadline||''));
    $('#opportunity-reminders').textContent=upcoming.length?upcoming.map(o=>`${o.title}: ${dateLabel(o.reminderDate||o.deadline)}${(o.reminderDate||o.deadline)<today()?' (past due — check current status)':''}`).join(' · '):'No saved reminders or deadlines in the next 14 days. Add a personal reminder date to a tracked opportunity.';
    renderPublicOpportunityCatalog();
}
function fillOpportunityForm(o=null) {
    $('#tool-opportunity-form').reset();
    $('#to-id').value=o?.id||''; $('#to-title').value=o?.title||''; $('#to-organizer').value=o?.organizer||''; $('#to-category').value=o?.category||'Scholarship';
    $('#to-status').value=o?.status||'Not Started'; $('#to-education').value=o?.educationLevel||'Not specified'; $('#to-branch').value=o?.branch||'';
    $('#to-location').value=o?.location||''; $('#to-mode').value=o?.mode||'Not specified'; $('#to-pay').value=o?.paidStatus||'Not specified'; $('#to-difficulty').value=o?.difficulty||'Not specified';
    $('#to-open-date').value=o?.opensOn||''; $('#to-deadline').value=o?.deadline||''; $('#to-description').value=o?.description||'';
    $('#to-eligibility').value=o?.eligibility||''; $('#to-documents').value=o?.requiredDocuments||''; $('#to-benefits').value=o?.benefits||'';
    $('#to-link').value=o?.officialUrl||o?.link||''; $('#to-source-url').value=o?.sourceUrl||''; $('#to-verified').value=o?.verifiedAt||'';
    $('#to-verification').value=o?.verificationStatus||'Unverified'; $('#to-reminder').value=o?.reminderDate||''; $('#to-private-notes').value=o?.privateNotes||'';
    $('#to-submit').textContent=o?'Update opportunity':'Save opportunity'; $('#to-message').textContent='';
    $('#tool-opportunity-form').scrollIntoView({behavior:'smooth',block:'nearest'});
}
function renderChallenges() {
    $('#tool-challenge-list').innerHTML=toolData.challenges.length?toolData.challenges.map(c=>`<article class="tool-record space-y-2"><div class="flex flex-wrap gap-2"><span class="tool-pill">${esc(c.industry)}</span><span class="tool-pill">${esc(c.status)}</span></div><h4 class="font-bold text-white">${esc(c.title)}</h4><p class="text-xs text-slate-200 whitespace-pre-line">${esc(c.description)}</p><p class="tool-note">Outcome: ${esc(c.outcome||'Not entered')} · Skills: ${esc(c.skills||'Not entered')} · Due: ${esc(dateLabel(c.deadline))}</p><p class="tool-note">Source/organizer: ${esc(c.organizer||'Not recorded')} — verify this information independently.</p>${externalLink(c.url,'Open saved source')} ${c.solutionUrl?externalLink(c.solutionUrl,'Open solution / portfolio'):''}<div class="flex flex-wrap gap-2"><select class="field !w-auto" data-tool-challenge-status="${esc(c.id)}" aria-label="Challenge tracking status">${['Captured','Interested','Solution Drafted','Submitted','Closed'].map(st=>`<option ${c.status===st?'selected':''}>${st}</option>`).join('')}</select><button class="tool-btn" data-tool-action="edit-challenge" data-id="${esc(c.id)}">Edit</button><button class="tool-btn" data-tool-action="delete-challenge" data-id="${esc(c.id)}">Delete</button></div></article>`).join(''):emptyTool('No challenges recorded. Add a challenge with a source you actually have.');
    $('#tool-mentor-list').innerHTML=toolData.mentors.length?toolData.mentors.map(m=>`<article class="tool-record space-y-2"><h4 class="font-bold text-white">${esc(m.name)}</h4><p class="tool-note">${esc(m.expertise||'Expertise not entered')} · ${esc(m.org||'Organization not entered')}</p><p class="text-xs text-slate-200 whitespace-pre-line">${esc(m.notes||'No private notes added.')}</p>${externalLink(m.link,'Open saved profile')}<div class="flex gap-2"><button class="tool-btn" data-tool-action="edit-mentor" data-id="${esc(m.id)}">Edit</button><button class="tool-btn" data-tool-action="delete-mentor" data-id="${esc(m.id)}">Delete</button></div></article>`).join(''):emptyTool('No mentor notes saved. No real people or relationships are preloaded.');
}
function fillChallengeForm(c=null) {
    $('#tool-challenge-form').reset(); $('#tc-id').value=c?.id||''; $('#tc-title').value=c?.title||''; $('#tc-industry').value=c?.industry||''; $('#tc-outcome').value=c?.outcome||''; $('#tc-skills').value=c?.skills||''; $('#tc-difficulty').value=c?.difficulty||'Intermediate'; $('#tc-duration').value=c?.duration||''; $('#tc-location').value=c?.location||''; $('#tc-deadline').value=c?.deadline||''; $('#tc-organizer').value=c?.organizer||''; $('#tc-status').value=c?.status||'Captured'; $('#tc-description').value=c?.description||''; $('#tc-url').value=c?.url||''; $('#tc-submit').textContent=c?'Update challenge':'Save challenge'; $('#tc-message').textContent='';
}
function fillMentorForm(m=null) { $('#tool-mentor-form').reset(); $('#tm-id').value=m?.id||''; $('#tm-name').value=m?.name||''; $('#tm-expertise').value=m?.expertise||''; $('#tm-org').value=m?.org||''; $('#tm-link').value=m?.link||''; $('#tm-notes').value=m?.notes||''; $('#tm-submit').textContent=m?'Update private note':'Save private note'; }
function renderResearch() {
    $('#tool-research-list').innerHTML=toolData.research.length?toolData.research.map(r=>`<article class="tool-record space-y-2"><div class="flex flex-wrap gap-2"><span class="tool-pill">${esc(r.type)}</span><span class="tool-pill">${esc(r.label)}</span></div><h4 class="font-bold text-white">${esc(r.title)}</h4><p class="text-xs text-slate-200 whitespace-pre-line">${esc(r.pain||'No customer finding entered.')}</p><p class="text-xs text-slate-300 whitespace-pre-line">${esc(r.notes||'No notes entered.')}</p><p class="tool-note">Date: ${esc(dateLabel(r.date))} · Sample: ${r.sample} · Observed WTP: ${toolMoney(r.wtp)}</p>${externalLink(r.source,'Open saved evidence source')}<div class="flex gap-2"><button class="tool-btn" data-tool-action="edit-research" data-id="${esc(r.id)}">Edit</button><button class="tool-btn" data-tool-action="delete-research" data-id="${esc(r.id)}">Delete</button></div></article>`).join(''):emptyTool('No research records yet. Start with a short customer interview, a competitor observation or an assumption you need to test.');
}
function fillResearchForm(r=null) { $('#tool-research-form').reset(); $('#tr-id').value=r?.id||''; $('#tr-title').value=r?.title||''; $('#tr-type').value=r?.type||'Customer Interview'; $('#tr-label').value=r?.label||'User-provided data'; $('#tr-date').value=r?.date||today(); $('#tr-sample').value=String(r?.sample??0); $('#tr-wtp').value=String(r?.wtp??0); $('#tr-pain').value=r?.pain||''; $('#tr-notes').value=r?.notes||''; $('#tr-source').value=r?.source||''; $('#tr-submit').textContent=r?'Update research record':'Save research record'; }

function linkedProjectTitle(id) {
    const p=toolData.projects.find(x=>x.id===id); return p?.title || (id?'Linked project not found':'No linked project');
}
function populateProjectSelect(id) {
    const el=$('#'+id); if(!el)return;
    const selected=el.value;
    el.innerHTML='<option value="">No linked project</option>'+toolData.projects.map(p=>`<option value="${esc(p.id)}">${esc(p.title)}</option>`).join('');
    if(toolData.projects.some(p=>p.id===selected))el.value=selected; else if(!selected)el.value='';
}
function renderValidationDashboard() {
    const tested=toolData.assumptions.filter(a=>a.status!=='Not Tested').length;
    const progress=toolData.assumptions.length?Math.round(tested/toolData.assumptions.length*100):0;
    const evidenceCount=toolData.research.length+toolData.interviews.filter(i=>i.source||i.feedback||i.painPoints).length;
    const competitorCount=toolData.competitors.length+toolData.research.filter(r=>r.type==='Competitor').length;
    const metric=[['Interviews',toolData.interviews.length],['Assumptions tested',`${tested} / ${toolData.assumptions.length}`],['Evidence records',evidenceCount],['Competitors researched',competitorCount],['Assumption progress',`${progress}%`]];
    $('#validation-dashboard').innerHTML=metric.map(([label,value])=>`<div class="tool-record"><p class="tool-note">${esc(label)}</p><p class="text-xl font-extrabold text-white mt-1">${esc(value)}</p>${label==='Assumption progress'?`<div class="tool-progress mt-2"><span style="width:${progress}%"></span></div>`:''}</div>`).join('');
    const risks=toolData.assumptions.filter(a=>['Rejected','Needs More Evidence'].includes(a.status));
    $('#validation-risks').textContent=risks.length?risks.slice(0,5).map(a=>`${a.status}: ${a.assumption}`).join(' · '):toolData.assumptions.length?'No assumptions are currently marked Rejected or Needs More Evidence. Re-check whether tests were strong enough.':'No explicit risks recorded yet. Add the riskiest assumption before spending heavily.';
    const workspaceNext=toolData.validationWorkspaces.find(w=>w.nextAction)?.nextAction;
    const assumptionNext=toolData.assumptions.find(a=>a.nextStep)?.nextStep;
    $('#validation-next-action').textContent=workspaceNext||assumptionNext||(toolData.assumptions.some(a=>a.status==='Not Tested')?'Choose the riskiest untested assumption and define a low-cost test with measurable success criteria.':'Create a validation workspace and collect evidence from real target customers.');
}
function renderAdvancedResearch() {
    ['tvw-project','tint-project','tcmp-project','ta-project'].forEach(populateProjectSelect);
    const opts=arr=>arr.length?arr.map(x=>`<option value="${esc(x.id)}">${esc(x.title||x.name||x.assumption||'Untitled')}</option>`).join(''):'';
    $('#validation-workspace-list').innerHTML=toolData.validationWorkspaces.length?toolData.validationWorkspaces.map(w=>`<article class="tool-record space-y-2"><div class="flex flex-wrap gap-2"><span class="tool-pill">${esc(w.status)}</span><span class="tool-pill">${esc(linkedProjectTitle(w.projectId))}</span></div><h5 class="font-bold text-white">${esc(w.title)}</h5><p class="text-xs text-slate-200 whitespace-pre-line">${esc(w.problemStatement)}</p><p class="tool-note">Target: ${esc(w.targetCustomer||'Not set')} · Segment: ${esc(w.customerSegment||'Not set')}</p><p class="text-xs text-slate-300 whitespace-pre-line">Solution: ${esc(w.proposedSolution||'Not set')}<br>Assumptions: ${esc(w.mainAssumptions||'Not recorded')}<br>Questions: ${esc(w.questions||'Not recorded')}</p><p class="tool-note">Next action: ${esc(w.nextAction||'Not set')}</p><div class="flex gap-2"><button class="tool-btn" data-tool-action="validation-workspace-edit" data-id="${esc(w.id)}">Edit</button><button class="tool-btn" data-tool-action="validation-workspace-delete" data-id="${esc(w.id)}">Delete</button></div></article>`).join(''):emptyTool('No validation workspace yet. Define the customer problem and link a project if relevant.');
    $('#validation-interview-list').innerHTML=toolData.interviews.length?toolData.interviews.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||'')).map(i=>`<article class="tool-record space-y-2"><h5 class="font-bold text-white">${esc(i.title)}</h5><p class="tool-note">${esc(dateLabel(i.date))} · ${esc(linkedProjectTitle(i.projectId))} · Consent/anonymization confirmed</p><p class="text-xs text-slate-200 whitespace-pre-line">Questions: ${esc(i.questions||'Not recorded')}<br>Feedback: ${esc(i.feedback||'Not recorded')}<br>Pain patterns: ${esc(i.painPoints||'Not recorded')}<br>Notes: ${esc(i.notes||'Not recorded')}</p>${externalLink(i.source,'Evidence source')}<div class="flex gap-2"><button class="tool-btn" data-tool-action="interview-edit" data-id="${esc(i.id)}">Edit</button><button class="tool-btn" data-tool-action="interview-delete" data-id="${esc(i.id)}">Delete</button></div></article>`).join(''):emptyTool('No interviews logged. Start with anonymized discovery questions and record patterns rather than unnecessary personal details.');
    $('#validation-competitor-list').innerHTML=toolData.competitors.length?toolData.competitors.map(c=>`<article class="tool-record space-y-2"><div class="flex flex-wrap gap-2"><span class="tool-pill">${esc(c.label)}</span><span class="tool-pill">${esc(linkedProjectTitle(c.projectId))}</span></div><h5 class="font-bold text-white">${esc(c.name)}</h5><p class="tool-note">Audience: ${esc(c.audience||'Not recorded')} · Product: ${esc(c.product||'Not recorded')} · Pricing: ${esc(c.pricing||'Unknown')} · Last verified: ${esc(dateLabel(c.verifiedAt))}</p>${externalLink(c.website,'Official website')}<p class="text-xs text-slate-200 whitespace-pre-line">Features: ${esc(c.features||'Not recorded')}<br>Strengths: ${esc(c.strengths||'Not recorded')}<br>Limitations: ${esc(c.limitations||'Not recorded')}<br>Differentiation: ${esc(c.differentiation||'Not recorded')}</p><p class="tool-note whitespace-pre-line">Sources: ${esc(c.sources||'None added')}</p><div class="flex gap-2"><button class="tool-btn" data-tool-action="competitor-edit" data-id="${esc(c.id)}">Edit</button><button class="tool-btn" data-tool-action="competitor-delete" data-id="${esc(c.id)}">Delete</button></div></article>`).join(''):emptyTool('No competitors entered. Research real competitors and record the source and date checked.');
    $('#validation-assumption-list').innerHTML=toolData.assumptions.length?toolData.assumptions.map(a=>`<article class="tool-record space-y-2"><div class="flex flex-wrap gap-2"><span class="tool-pill">${esc(a.status)}</span><span class="tool-pill">Confidence ${a.confidence}/5</span><span class="tool-pill">${esc(linkedProjectTitle(a.projectId))}</span></div><h5 class="font-bold text-white">${esc(a.assumption)}</h5><p class="text-xs text-slate-200 whitespace-pre-line">Why: ${esc(a.why||'Not recorded')}<br>Test: ${esc(a.method||'Not recorded')}<br>Success criteria: ${esc(a.successCriteria||'Not recorded')}<br>Evidence / result: ${esc(a.evidence||'Not recorded')}<br>Next step: ${esc(a.nextStep||'Not recorded')}</p><div class="flex gap-2"><button class="tool-btn" data-tool-action="assumption-edit" data-id="${esc(a.id)}">Edit</button><button class="tool-btn" data-tool-action="assumption-delete" data-id="${esc(a.id)}">Delete</button></div></article>`).join(''):emptyTool('No assumptions recorded. Convert your biggest guess into a test with explicit success criteria.');
    renderValidationDashboard();
}
function fillValidationWorkspace(w=null) {
    $('#tool-validation-workspace-form').reset(); $('#tvw-id').value=w?.id||''; $('#tvw-title').value=w?.title||''; $('#tvw-project').value=w?.projectId||'';
    $('#tvw-problem').value=w?.problemStatement||''; $('#tvw-target').value=w?.targetCustomer||''; $('#tvw-segment').value=w?.customerSegment||'';
    $('#tvw-solution').value=w?.proposedSolution||''; $('#tvw-assumptions').value=w?.mainAssumptions||''; $('#tvw-questions').value=w?.questions||'';
    $('#tvw-status').value=w?.status||'Not Started'; $('#tvw-next').value=w?.nextAction||'';
}
function fillInterview(i=null) {
    $('#tool-interview-form').reset(); $('#tint-id').value=i?.id||''; $('#tint-project').value=i?.projectId||''; $('#tint-title').value=i?.title||'';
    $('#tint-date').value=i?.date||today(); $('#tint-questions').value=i?.questions||''; $('#tint-feedback').value=i?.feedback||'';
    $('#tint-pain').value=i?.painPoints||''; $('#tint-notes').value=i?.notes||''; $('#tint-source').value=i?.source||''; $('#tint-consent').checked=!!i?.consentConfirmed;
}
function fillCompetitor(c=null) {
    $('#tool-competitor-form').reset(); $('#tcmp-id').value=c?.id||''; $('#tcmp-project').value=c?.projectId||''; $('#tcmp-name').value=c?.name||'';
    $('#tcmp-website').value=c?.website||''; $('#tcmp-audience').value=c?.audience||''; $('#tcmp-product').value=c?.product||'';
    $('#tcmp-pricing').value=c?.pricing||''; $('#tcmp-label').value=c?.label||'User-entered data'; $('#tcmp-verified').value=c?.verifiedAt||'';
    $('#tcmp-features').value=c?.features||''; $('#tcmp-strengths').value=c?.strengths||''; $('#tcmp-limitations').value=c?.limitations||'';
    $('#tcmp-differentiation').value=c?.differentiation||''; $('#tcmp-source').value=c?.sources||'';
}
function fillAssumption(a=null) {
    $('#tool-assumption-form').reset(); $('#ta-id').value=a?.id||''; $('#ta-project').value=a?.projectId||''; $('#ta-status').value=a?.status||'Not Tested';
    $('#ta-assumption').value=a?.assumption||''; $('#ta-why').value=a?.why||''; $('#ta-method').value=a?.method||''; $('#ta-success').value=a?.successCriteria||'';
    $('#ta-evidence').value=a?.evidence||''; $('#ta-confidence').value=String(a?.confidence??1); $('#ta-next').value=a?.nextStep||'';
}
function csvCell(value) { const s=String(value??''); return `"${s.replace(/"/g,'""').replace(/\r?\n/g,' ')}"`; }
function downloadCsvFile(filename, rows) {
    const csv='\uFEFF'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n');
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1200);
    toast(`${filename} exported.`);
}
function exportValidationJSON() {
    if(toolsRecoveryNeeded)return toast('Resolve data recovery before exporting.');
    return downloadJsonFile({app:'InnoVault',kind:'market-validation',version:1,exportedAt:new Date().toISOString(),validation:{workspaces:toolData.validationWorkspaces,interviews:toolData.interviews,competitors:toolData.competitors,assumptions:toolData.assumptions,research:toolData.research,tamAssumptions:{customers:Number($('#tam-customers').value)||0,annualSpend:Number($('#tam-spend').value)||0,serviceablePercent:Number($('#tam-serviceable').value)||0,reachablePercent:Number($('#tam-reachable').value)||0}}},`InnoVault_Validation_${today()}.json`,'Validation Lab JSON');
}
function exportValidationCSV() {
    const rows=[['record_type','title_or_assumption','status_or_label','date','project','summary','source','confidence']];
    toolData.interviews.forEach(x=>rows.push(['interview',x.title,'consent/anonymization confirmed',x.date,linkedProjectTitle(x.projectId),`${x.feedback} ${x.painPoints} ${x.notes}`,x.source,'']));
    toolData.competitors.forEach(x=>rows.push(['competitor',x.name,x.label,x.verifiedAt,linkedProjectTitle(x.projectId),`${x.product}; ${x.pricing}; ${x.strengths}; ${x.limitations}; ${x.differentiation}`,x.sources,x.label]));
    toolData.assumptions.forEach(x=>rows.push(['assumption',x.assumption,x.status,'',linkedProjectTitle(x.projectId),`${x.why}; ${x.method}; ${x.successCriteria}; ${x.evidence}; ${x.nextStep}`,'',x.confidence]));
    toolData.research.forEach(x=>rows.push([x.type,x.title,x.label,x.date,'',`${x.pain}; ${x.notes}`,x.source,'']));
    return downloadCsvFile(`InnoVault_Validation_${today()}.csv`,rows);
}
function printValidationSummary() {
    const parts=[...toolData.validationWorkspaces.map(w=>({heading:w.title,meta:`Workspace · ${w.status}`,body:`${w.problemStatement}\nTarget: ${w.targetCustomer}\nSegment: ${w.customerSegment}\nSolution: ${w.proposedSolution}\nNext: ${w.nextAction}`})),...toolData.interviews.map(i=>({heading:i.title,meta:`Interview · ${i.date}`,body:`Questions: ${i.questions}\nFeedback: ${i.feedback}\nPain patterns: ${i.painPoints}\nNotes: ${i.notes}\nConsent/anonymization confirmed: ${i.consentConfirmed}`})),...toolData.competitors.map(c=>({heading:c.name,meta:`Competitor · ${c.label}`,body:`Audience: ${c.audience}\nProduct: ${c.product}\nPricing: ${c.pricing}\nFeatures: ${c.features}\nStrengths: ${c.strengths}\nLimitations: ${c.limitations}\nDifferentiation: ${c.differentiation}\nSources: ${c.sources}`})),...toolData.assumptions.map(a=>({heading:a.assumption,meta:`Assumption · ${a.status} · confidence ${a.confidence}/5`,body:`Why: ${a.why}\nTest: ${a.method}\nSuccess criteria: ${a.successCriteria}\nEvidence: ${a.evidence}\nNext step: ${a.nextStep}`})),...toolData.research.map(r=>({heading:r.title,meta:`${r.type} · ${r.label} · ${r.date}`,body:`${r.pain}\n${r.notes}\nSource: ${r.source}`}))];
    const article=parts.map(x=>`<article><h2>${esc(x.heading)}</h2><p class="meta">${esc(x.meta)}</p><p>${esc(x.body).replace(/\n/g,'<br>')}</p></article>`).join('');
    const doc=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>InnoVault Validation Summary</title><link rel="stylesheet" href="./assets/css/07-utility-a.css"><header><h1>InnoVault Market Research &amp; Validation Summary</h1><p>Generated from user-entered records on ${esc(new Date().toLocaleDateString('en-IN'))}. User inputs are not independently verified by this report.</p><button onclick="window.print()">Print / Save as PDF</button></header><main>${article||'<p>No research records have been added yet.</p>'}</main></html>`;
    return downloadTextFile(doc,`InnoVault_Validation_Summary_${today()}.html`,'Printable validation summary');
}

function applyMarketSizingInputs() {
    const m=normalizeMarketSizing(toolData.marketSizing);
    if($('#tam-customers'))$('#tam-customers').value=String(m.customers);
    if($('#tam-spend'))$('#tam-spend').value=String(m.annualSpend);
    if($('#tam-serviceable'))$('#tam-serviceable').value=String(m.serviceablePercent);
    if($('#tam-reachable'))$('#tam-reachable').value=String(m.reachablePercent);
}
function captureMarketSizingInputs() {
    if(toolsRecoveryNeeded)return;
    toolData.marketSizing=normalizeMarketSizing({customers:$('#tam-customers').value,annualSpend:$('#tam-spend').value,serviceablePercent:$('#tam-serviceable').value,reachablePercent:$('#tam-reachable').value});
    saveToolsWorkspace();
}
function renderTAM() {
    const v=id=>Math.max(0,Number($('#'+id).value)||0), customers=v('tam-customers'), spend=v('tam-spend'), svc=Math.min(100,v('tam-serviceable'))/100, reach=Math.min(100,v('tam-reachable'))/100, tam=customers*spend, sam=tam*svc, som=sam*reach;
    $('#tam-results').innerHTML=[['TAM',tam,'Total addressable market'],['SAM',sam,'Serviceable addressable market'],['SOM',som,'Reachable share estimate']].map(([t,n,d])=>`<div class="rounded-xl p-4 bg-slate-950/40 border border-slate-800"><p class="tool-note">${t} · ${d}</p><p class="text-lg sm:text-xl font-extrabold text-white mt-1">${toolMoney(n)}</p></div>`).join('');
}
function renderCalculators() {
    const v=id=>Math.max(0,Number($('#'+id).value)||0), pct=Math.min(100,v('calc-contingency'))/100;
    const bom=toolData.bomItems.reduce((sum,x)=>sum+x.qty*x.unitCost,0), base=v('calc-parts')+bom+v('calc-labour')+v('calc-shipping'), full=base*(1+pct); $('#calc-project-result').textContent=`BOM ${toolMoney(bom)} · Subtotal ${toolMoney(base)} · Estimated total ${toolMoney(full)} (includes ${Math.round(pct*100)}% contingency)`;
    const bomEl=$('#bom-list'); if(bomEl) bomEl.innerHTML=toolData.bomItems.length?toolData.bomItems.map(x=>`<div class="flex flex-wrap items-center gap-2 rounded-lg bg-slate-950/35 p-2 text-xs"><span class="flex-1 min-w-0 text-slate-200">${esc(x.name)} · ${x.qty} × ${toolMoney(x.unitCost)}</span><strong>${toolMoney(x.qty*x.unitCost)}</strong><button class="tool-btn" data-tool-action="bom-delete" data-id="${esc(x.id)}" aria-label="Delete ${esc(x.name)}">Remove</button></div>`).join(''):'<p class="tool-note">No itemized components yet.</p>';
    const price=v('calc-price'), cogs=v('calc-cogs'), gp=price-cogs, margin=price>0?gp/price*100:null; $('#calc-margin-result').textContent=`Gross profit ${toolMoney(gp)} per unit · Gross margin ${margin===null?'—':margin.toFixed(1)+'%'}`;
    const fixed=v('calc-fixed'), contr=v('calc-contribution'); $('#calc-breakeven-result').textContent=contr>0?`Break-even: ${Math.ceil(fixed/contr).toLocaleString('en-IN')} sales/month`:'Enter a positive contribution per sale to calculate break-even.';
    const cash=v('calc-cash'), burn=v('calc-burn'), target=Math.max(1,Math.min(120,v('calc-target'))), runway=burn>0?cash/burn:Infinity, needed=Math.max(0,target*burn-cash); $('#calc-runway-result').textContent=`Runway ${Number.isFinite(runway)?runway.toFixed(1)+' months':'No burn entered'} · Extra cash for ${target} months: ${toolMoney(needed)}`;
    const customers=v('calc-customers'), monthlyPrice=v('calc-monthly-price'), variable=v('calc-variable'), opex=v('calc-opex'), revenue=customers*monthlyPrice, grossProfit=customers*(monthlyPrice-variable), net=grossProfit-opex; $('#calc-revenue-result').textContent=`Revenue ${toolMoney(revenue)}/month · Gross profit ${toolMoney(grossProfit)} · Estimated monthly net ${toolMoney(net)} · 6-month revenue at same inputs ${toolMoney(revenue*6)}`;
    $('#calc-hosting-result').textContent=`Estimated monthly recurring total: ${toolMoney(v('calc-hosting')+v('calc-api')+v('calc-other'))}`; renderUnitEconomics();
}

function fillBudgetForm(b=null) {
    $('#tool-budget-form').reset(); $('#tb-id').value=b?.id||''; $('#tb-title').value=b?.title||''; $('#tb-mode').value=b?.mode||'Student project'; $('#tb-project').value=b?.projectId||''; $('#tb-notes').value=b?.notes||'';
}
function fillBudgetExpense(e=null) {
    $('#tool-budget-expense-form').reset(); $('#te-id').value=e?.id||''; $('#te-budget').value=e?.budgetId||activeBudgetId||'';
    const allowed=['Equipment & tools','Materials & components','Sensors / electronics','Software / cloud','Website / hosting','Marketing','Transport / logistics','Labour / services','Rent / workspace','Internet / utilities','Salaries / service expenses','Maintenance','Fabrication / 3D printing','Contingency','Other / custom'];
    $('#te-category').value=allowed.includes(e?.category)?e.category:'Other / custom'; $('#te-custom-category').value=e&&!allowed.includes(e.category)?e.category:'';
    $('#te-name').value=e?.name||''; $('#te-kind').value=e?.kind||'one_time'; $('#te-date').value=e?.date||today();
    $('#te-planned').value=String(e?.plannedAmount??0); $('#te-actual').value=String(e?.actualAmount??0); $('#te-notes').value=e?.notes||'';
}
function renderBudgetTracking() {
    ['tb-project','forecast-project'].forEach(populateProjectSelect);
    const activeSelect=$('#budget-active-select'), expenseBudget=$('#te-budget');
    const priorSelect=activeSelect?.value||activeBudgetId;
    if(!toolData.budgets.some(b=>b.id===activeBudgetId))activeBudgetId=toolData.budgets[0]?.id||'';
    if(priorSelect && toolData.budgets.some(b=>b.id===priorSelect))activeBudgetId=priorSelect;
    if(activeSelect){activeSelect.innerHTML='<option value="">Select a budget</option>'+toolData.budgets.map(b=>`<option value="${esc(b.id)}">${esc(b.title)}</option>`).join('');activeSelect.value=activeBudgetId;}
    if(expenseBudget){const current=expenseBudget.value||activeBudgetId;expenseBudget.innerHTML='<option value="">Select a budget</option>'+toolData.budgets.map(b=>`<option value="${esc(b.id)}">${esc(b.title)}</option>`).join('');expenseBudget.value=toolData.budgets.some(b=>b.id===current)?current:activeBudgetId;}
    const budgets=toolData.budgets;
    $('#budget-list').innerHTML=budgets.length?budgets.map(b=>{
        const rows=toolData.budgetExpenses.filter(e=>e.budgetId===b.id);
        const planned=rows.reduce((s,e)=>s+e.plannedAmount,0), actual=rows.reduce((s,e)=>s+e.actualAmount,0);
        return `<article class="tool-record space-y-2 ${b.id===activeBudgetId?'border-emerald-400/60':''}"><div class="flex flex-wrap gap-2"><span class="tool-pill">${esc(b.mode)}</span><span class="tool-pill">${esc(linkedProjectTitle(b.projectId))}</span></div><h5 class="font-bold text-white">${esc(b.title)}</h5><p class="tool-note">${esc(b.notes||'No notes')} · Created ${esc(new Date(b.createdAt).toLocaleDateString('en-IN'))}</p><p class="text-xs text-slate-200">Planned: ${toolMoney(planned)} · Actual: ${toolMoney(actual)} · Difference: ${toolMoney(planned-actual)}</p><div class="flex flex-wrap gap-2"><button class="tool-btn" data-tool-action="budget-activate" data-id="${esc(b.id)}">${b.id===activeBudgetId?'Active budget':'Make active'}</button><button class="tool-btn" data-tool-action="budget-edit" data-id="${esc(b.id)}">Edit</button><button class="tool-btn" data-tool-action="budget-delete" data-id="${esc(b.id)}">Delete</button></div></article>`;
    }).join(''):emptyTool('No saved budgets yet. Create a student project or business budget above, then add planned and actual expense entries.');
    const active=toolData.budgets.find(b=>b.id===activeBudgetId);
    const expenses=active?toolData.budgetExpenses.filter(e=>e.budgetId===active.id):[];
    const oneTimePlanned=expenses.filter(e=>e.kind==='one_time').reduce((s,e)=>s+e.plannedAmount,0);
    const oneTimeActual=expenses.filter(e=>e.kind==='one_time').reduce((s,e)=>s+e.actualAmount,0);
    const monthlyPlanned=expenses.filter(e=>e.kind==='monthly').reduce((s,e)=>s+e.plannedAmount,0);
    const monthlyActual=expenses.filter(e=>e.kind==='monthly').reduce((s,e)=>s+e.actualAmount,0);
    const plannedTotal=oneTimePlanned+monthlyPlanned, actualTotal=oneTimeActual+monthlyActual, remaining=plannedTotal-actualTotal;
    const cards=[['Planned recorded total',toolMoney(plannedTotal)],['Actual recorded spend',toolMoney(actualTotal)],['Remaining vs plan',toolMoney(remaining)],['Monthly recurring',`${toolMoney(monthlyPlanned)} / month · ${toolMoney(monthlyPlanned*12)} / year`]];
    $('#budget-summary').innerHTML=cards.map(([label,value])=>`<div class="tool-record"><p class="tool-note">${esc(label)}</p><p class="text-lg font-extrabold ${label==='Remaining vs plan'&&remaining<0?'text-rose-300':'text-white'} mt-1">${esc(value)}</p></div>`).join('');
    const catMap=new Map();expenses.forEach(e=>{const v=catMap.get(e.category)||{planned:0,actual:0};v.planned+=e.plannedAmount;v.actual+=e.actualAmount;catMap.set(e.category,v);});
    $('#budget-category-breakdown').innerHTML=catMap.size?[...catMap.entries()].sort((a,b)=>b[1].planned-a[1].planned).map(([category,v])=>`<div class="tool-record"><div class="flex flex-wrap justify-between gap-2"><span class="font-semibold text-white">${esc(category)}</span><span class="tool-note">Planned ${toolMoney(v.planned)} · Actual ${toolMoney(v.actual)}</span></div><div class="tool-progress mt-2"><span style="width:${v.planned>0?Math.min(100,Math.round(v.actual/v.planned*100)):0}%;background:${v.actual>v.planned?'#fb7185':'#34d399'}"></span></div><p class="tool-note mt-1">${v.actual>v.planned?'Over plan by ': 'Under plan by '}${toolMoney(Math.abs(v.planned-v.actual))}</p></div>`).join(''):emptyTool('Add expense entries to see a category breakdown.');
    $('#budget-expense-list').innerHTML=expenses.length?expenses.map(e=>`<article class="tool-record flex flex-col gap-2 sm:flex-row sm:items-center"><div class="flex-1 min-w-0"><p class="font-semibold text-white">${esc(e.name)}</p><p class="tool-note">${esc(e.category)} · ${e.kind==='monthly'?'Recurring monthly':'One-time'} · ${esc(dateLabel(e.date))}</p><p class="text-xs text-slate-200">Planned ${toolMoney(e.plannedAmount)} · Actual ${toolMoney(e.actualAmount)} · Difference ${toolMoney(e.plannedAmount-e.actualAmount)}</p>${e.notes?`<p class="tool-note">${esc(e.notes)}</p>`:''}</div><div class="flex gap-2"><button class="tool-btn" data-tool-action="budget-expense-edit" data-id="${esc(e.id)}">Edit</button><button class="tool-btn" data-tool-action="budget-expense-delete" data-id="${esc(e.id)}">Remove</button></div></article>`).join(''):emptyTool(active?'No expense entries in this budget yet. Add equipment, materials, software, utilities, marketing or other costs above.':'Select or create a budget to record expenses.');
}
function getForecastFormData() {
    const get=(id,max=1000000000)=>{const n=Number($('#'+id).value);return Number.isFinite(n)&&n>=0?Math.min(n,max):0;};
    return {
        title:str($('#forecast-title').value,160), projectId:$('#forecast-project').value||'',
        scenarios:{
            conservative:{price:get('fc-price'),units:get('fc-units'),variable:get('fc-variable'),fixed:get('fc-fixed'),growth:get('fc-growth',100)},
            realistic:{price:get('fr-price'),units:get('fr-units'),variable:get('fr-variable'),fixed:get('fr-fixed'),growth:get('fr-growth',100)},
            optimistic:{price:get('fo-price'),units:get('fo-units'),variable:get('fo-variable'),fixed:get('fo-fixed'),growth:get('fo-growth',100)}
        }
    };
}
function forecastMetrics(s) {
    const price=Math.max(0,Number(s.price)||0), units=Math.max(0,Number(s.units)||0), variable=Math.max(0,Number(s.variable)||0), fixed=Math.max(0,Number(s.fixed)||0), growth=Math.min(100,Math.max(0,Number(s.growth)||0))/100;
    const month=(m)=>{const u=units*Math.pow(1+growth,m-1), revenue=u*price, variableCost=u*variable, contribution=revenue-variableCost, profit=contribution-fixed;return {month:m,units:u,revenue,variableCost,contribution,fixed,profit};};
    return {month1:month(1),month6:month(6),breakEven:price-variable>0?Math.ceil(fixed/(price-variable)):null};
}
function renderForecastScenarios() {
    ['forecast-project'].forEach(populateProjectSelect);
    const form=getForecastFormData();
    for(const [key,prefix] of [['conservative','fc'],['realistic','fr'],['optimistic','fo']]){
        const m=forecastMetrics(form.scenarios[key]), el=$('#'+prefix+'-result');
        if(el)el.textContent=`Month 1: revenue ${toolMoney(m.month1.revenue)}, operating profit ${toolMoney(m.month1.profit)}. Month 6: approx. ${Math.round(m.month6.units).toLocaleString('en-IN')} units, revenue ${toolMoney(m.month6.revenue)}, profit ${toolMoney(m.month6.profit)}. ${m.breakEven===null?'No positive break-even target: contribution per unit is zero or negative.':`Break-even: ${m.breakEven.toLocaleString('en-IN')} units/month at current assumptions.`}`;
    }
    $('#forecast-saved-list').innerHTML=toolData.forecastScenarios.length?toolData.forecastScenarios.map(f=>{
        const lines=['conservative','realistic','optimistic'].map(k=>{const m=forecastMetrics(f.scenarios[k]);return `${k}: M1 profit ${toolMoney(m.month1.profit)} · M6 profit ${toolMoney(m.month6.profit)}`;}).join(' | ');
        return `<article class="tool-record space-y-2"><h5 class="font-bold text-white">${esc(f.title)}</h5><p class="tool-note">${esc(linkedProjectTitle(f.projectId))} · ${esc(new Date(f.createdAt).toLocaleDateString('en-IN'))}</p><p class="text-xs text-slate-200">${esc(lines)}</p><div class="flex gap-2"><button class="tool-btn" data-tool-action="forecast-load" data-id="${esc(f.id)}">Load</button><button class="tool-btn" data-tool-action="forecast-delete" data-id="${esc(f.id)}">Delete</button></div></article>`;
    }).join(''):emptyTool('No saved forecasts yet. Edit the three scenario cards and select “Save forecast scenarios”.');
}
function fillForecastForm(f) {
    $('#forecast-title').value=f?.title||''; $('#forecast-project').value=f?.projectId||'';
    const map=[['conservative','fc'],['realistic','fr'],['optimistic','fo']];
    for(const [key,prefix] of map){const s=f?.scenarios?.[key]||{};$('#'+prefix+'-price').value=String(s.price??0);$('#'+prefix+'-units').value=String(s.units??0);$('#'+prefix+'-variable').value=String(s.variable??0);$('#'+prefix+'-fixed').value=String(s.fixed??0);$('#'+prefix+'-growth').value=String(s.growth??0);}
    renderForecastScenarios();
}
function saveCurrentForecast() {
    const form=getForecastFormData(); if(!form.title)return toast('Enter a forecast name before saving.');
    const record=normalizeToolForecastScenario({...form,id:uid(),createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()});
    return mutateToolsData(()=>toolData.forecastScenarios.unshift(record),'Forecast scenario set saved.');
}
function exportActiveBudgetJSON() {
    const budget=toolData.budgets.find(b=>b.id===activeBudgetId);
    if(!budget)return toast('Create or select a budget first.');
    return downloadJsonFile({app:'InnoVault',kind:'business-budget',version:1,exportedAt:new Date().toISOString(),budget,expenses:toolData.budgetExpenses.filter(e=>e.budgetId===budget.id)},`InnoVault_Budget_${today()}.json`,'Budget JSON');
}
function exportBudgetCSV() {
    const budget=toolData.budgets.find(b=>b.id===activeBudgetId);
    if(!budget)return toast('Create or select a budget first.');
    const rows=[['expense','category','frequency','date','planned_INR','actual_INR','difference_INR','notes']];
    toolData.budgetExpenses.filter(e=>e.budgetId===budget.id).forEach(e=>rows.push([e.name,e.category,e.kind,e.date,e.plannedAmount,e.actualAmount,e.plannedAmount-e.actualAmount,e.notes]));
    return downloadCsvFile(`InnoVault_Budget_${today()}.csv`,rows);
}
function exportForecastCSV() {
    const rows=[['forecast','scenario','price_INR','units_month_1','variable_cost_per_unit_INR','fixed_cost_INR','growth_percent','revenue_month_1_INR','profit_month_1_INR','units_month_6','revenue_month_6_INR','profit_month_6_INR','break_even_units']];
    const live=getForecastFormData();
    const add=(title,scenarios)=>Object.entries(scenarios).forEach(([name,s])=>{const m=forecastMetrics(s);rows.push([title,name,s.price,s.units,s.variable,s.fixed,s.growth,m.month1.revenue,m.month1.profit,m.month6.units,m.month6.revenue,m.month6.profit,m.breakEven??'Unavailable']);});
    add(live.title||'Current forecast',live.scenarios);
    toolData.forecastScenarios.forEach(f=>add(f.title,f.scenarios));
    return downloadCsvFile(`InnoVault_Forecasts_${today()}.csv`,rows);
}
function renderBudgetAndForecast() { renderBudgetTracking(); renderForecastScenarios(); }
function renderUnitEconomics() {
    const get=id=>{const n=Number($('#'+id).value);return Number.isFinite(n)&&n>=0?Math.min(n,1000000000):0;};
    const price=get('unit-price'), material=get('unit-material'), labour=get('unit-labour'), packaging=get('unit-packaging'), delivery=get('unit-delivery'), fees=get('unit-fees'), other=get('unit-other'), fixed=get('unit-fixed'), sales=get('unit-sales');
    const variable=material+labour+packaging+delivery+fees+other, contribution=price-variable, contributionMargin=price>0?contribution/price*100:null;
    const revenue=price*sales, estimatedGrossProfit=(price-(material+labour+packaging))*sales, monthlyProfit=contribution*sales-fixed;
    const breakEven=contribution>0?Math.ceil(fixed/contribution):null, breakEvenRevenue=breakEven===null?null:breakEven*price;
    const vals=[['Variable cost / unit',toolMoney(variable)],['Contribution / unit',toolMoney(contribution)],['Contribution margin',contributionMargin===null?'—':`${contributionMargin.toFixed(1)}%`],['Monthly revenue',toolMoney(revenue)],['Gross profit estimate',toolMoney(estimatedGrossProfit)],['Monthly operating profit',toolMoney(monthlyProfit)],['Break-even units / month',breakEven===null?'Unavailable':breakEven.toLocaleString('en-IN')],['Break-even revenue',breakEvenRevenue===null?'Unavailable':toolMoney(breakEvenRevenue)]];
    $('#unit-economics-results').innerHTML=vals.map(([label,value])=>`<div class="rounded-xl p-3 bg-slate-950/40 border border-white/10"><p class="tool-note">${esc(label)}</p><p class="text-base font-extrabold ${label==='Monthly operating profit'&&monthlyProfit<0?'text-rose-300':'text-white'} mt-1">${esc(value)}</p></div>`).join('');
    $('#unit-economics-note').textContent=contribution<=0?'Contribution is zero or negative. Raising sales alone does not solve this unit-economics problem; reduce variable cost or change pricing before calculating break-even.':'Gross profit here subtracts material, labour and packaging estimates. Contribution subtracts all entered variable costs, including delivery and platform fees. Monthly operating profit subtracts fixed monthly costs. Taxes and omitted costs are excluded.';
}

function renderSkillRoadmaps() {
    $('#tool-skill-list').innerHTML=TOOL_SKILL_PATHS.map(p=>{const st=toolData.skillProgress[p.id]||'To Learn', done=st==='Learned'?100:st==='Learning'?50:0;return `<article class="tool-record space-y-3"><div class="flex flex-wrap justify-between gap-2"><h4 class="font-bold text-white">${esc(p.title)}</h4><span class="tool-pill">${esc(p.level)}</span></div><p class="tool-note">Pathway status: ${esc(st)}. These are suggested learning steps, not a formal certification.</p><div class="tool-progress"><span style="width:${done}%"></span></div><ol class="list-decimal ml-5 text-xs text-slate-200 space-y-1">${p.skills.map(x=>`<li>${esc(x)}</li>`).join('')}</ol><p class="text-xs text-slate-300"><strong>Suggested practical project:</strong> ${esc(p.project)}</p><div class="flex flex-wrap gap-2">${p.resources.map(([name,url])=>`<a class="tool-btn" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(name)}</a>`).join('')}</div><label class="tool-label" for="skill-progress-${esc(p.id)}">Your progress</label><select class="field" id="skill-progress-${esc(p.id)}" data-tool-skill-progress="${esc(p.id)}">${['To Learn','Learning','Learned'].map(x=>`<option ${x===st?'selected':''}>${x}</option>`).join('')}</select></article>`}).join('');
}
function updateToolsSummary() {
    const arr=[['Projects',toolData.projects.length],['Opportunities tracked',toolData.opportunities.length],['Validation records',toolData.validationWorkspaces.length+toolData.interviews.length+toolData.assumptions.length],['Budgets',toolData.budgets.length]];
    const el=$('#tools-summary'); if(el) el.innerHTML=arr.map(([label,val])=>`<div class="rounded-xl p-3 bg-slate-950/40 border border-white/10"><p class="tool-note">${label}</p><p class="text-2xl font-extrabold text-white mt-1">${val}</p></div>`).join('');
}
function renderTools() {
    if (!$('#view-tools')) return;
    applyMarketSizingInputs();
    renderProjects(); renderOpportunities(); renderChallenges(); renderResearch(); renderAdvancedResearch(); renderTAM(); renderCalculators(); renderBudgetAndForecast(); renderSkillRoadmaps(); updateToolsSummary();
    const selector=$('#ai-tool-project'), selected=selector.value; selector.innerHTML='<option value="">No specific project</option>'+toolData.projects.map(p=>`<option value="${esc(p.id)}">${esc(p.title)}</option>`).join(''); if(toolData.projects.some(p=>p.id===selected)) selector.value=selected;
    document.querySelectorAll('[data-tool-tab]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.toolTab===activeToolTab)));
    document.querySelectorAll('[data-tool-panel]').forEach(p=>p.classList.toggle('tool-hidden',p.dataset.toolPanel!==activeToolTab));
    if (typeof ivRenderDashboard === 'function') ivRenderDashboard();
}
function setActiveToolTab(tab) {
    if (!['welcome','projects','opportunities','challenges','research','calculators','skills','mentor','action-planner','team','dashboard'].includes(tab)) return false;
    if (tab === 'dashboard' && typeof phase2CanAccess === 'function' && !phase2CanAccess()) { phase2RequestDashboardAccess(); return false; }
    activeToolTab=tab; renderTools(); return true;
}
function applySavedTheme() {
    const light=toolData.theme==='light'; document.documentElement.classList.toggle('iv-light',light); document.body.classList.toggle('iv-light',light);
    const btn=$('#iv-theme-toggle'); if(btn) btn.innerHTML=light?'<i class="fa-solid fa-moon mr-1" aria-hidden="true"></i> Dark mode':'<i class="fa-solid fa-sun mr-1" aria-hidden="true"></i> Light mode';
}
function exportToolsOnly() { if(toolsRecoveryNeeded) return toast('Tools export unavailable until data recovery.'); return downloadJsonFile({app:'InnoVault',kind:'tools-workspace',format:'innovault-tools-workspace',version:1,exportedAt:new Date().toISOString(),toolsWorkspace:cloneToolData(toolData)},`InnoVault_Tools_${today()}.json`,'Explore & Tools backup'); }
function exportPrintablePortfolio() {
    const projects=[...toolData.projects].sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
    const safe=x=>esc(x).replace(/\n/g,'<br>');
    const body=projects.length?projects.map(p=>`<article><h2>${safe(p.title)}</h2><p><strong>Category:</strong> ${safe(p.category)} · <strong>Branch:</strong> ${safe(p.branch||'Not stated')} · <strong>Status:</strong> ${safe(p.status)}</p><p>${safe(p.objective)}</p><p><strong>Skills:</strong> ${safe(p.skills.join(', ')||'Not listed')} · <strong>Budget:</strong> ${safe(toolMoney(p.budget))}</p><p><strong>Milestones:</strong><br>${safe(p.milestones.join('\n')||'Not listed')}</p><p>${p.github?`GitHub: <a href="${safe(p.github)}">${safe(p.github)}</a><br>`:''}${p.demo?`Demo: <a href="${safe(p.demo)}">${safe(p.demo)}</a><br>`:''}${p.docs?`Docs: <a href="${safe(p.docs)}">${safe(p.docs)}</a>`:''}</p></article>`).join(''):'<p>No projects have been added yet.</p>';
    const html=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>InnoVault — Project Portfolio</title><link rel="stylesheet" href="./assets/css/08-utility-b.css"><header><h1>Project Portfolio</h1><p>Generated from the user's InnoVault browser workspace · ${new Date().toLocaleDateString('en-IN')}</p><button onclick="window.print()">Print / Save as PDF</button></header><main>${body}</main></html>`;
    return downloadTextFile(html,`InnoVault_Portfolio_${today()}.html`,'Printable portfolio HTML');
}
function downloadTextFile(textValue,filename,label) {
    let url;
    try { const blob=new Blob([textValue],{type:'text/html;charset=utf-8'}); url=URL.createObjectURL(blob); const a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);toast(`${label} downloaded. Open the file and use Print / Save as PDF.`);return true; }
    catch(e){if(url)try{URL.revokeObjectURL(url)}catch{}toast(`Could not download ${label.toLowerCase()}.`);return false;}
}
function generateAIToolPrompt() {
    const flow=$('#ai-tool-workflow').value, project=toolData.projects.find(p=>p.id===$('#ai-tool-project').value), extra=str($('#ai-tool-context').value,2000);
    const context=project?`PROJECT CONTEXT\nTitle: ${project.title}\nObjective/problem: ${project.objective}\nCategory: ${project.category}\nBranch: ${project.branch}\nDifficulty: ${project.difficulty}\nSkills: ${project.skills.join(', ')}\nComponents: ${project.components}\nBudget estimate in INR: ${project.budget}\nMilestones: ${project.milestones.join('; ')}\nStatus: ${project.status}\nDeadline: ${project.deadline}\n`: 'No individual project was selected. Ask for missing context instead of inventing it.\n';
    const tasks={idea:'Evaluate a startup idea. Identify target users, the most painful problem, existing alternatives, riskiest assumptions, a low-cost validation test and a cautious go/no-go recommendation.',project:'Review this student project for learning value, feasibility, safety, budget, testability, documentation and portfolio clarity. Suggest milestones and an MVP test.',technical:'Design a staged technical implementation roadmap with architecture, component choices, dependencies, testing, risks and a minimal first milestone. State when options require current price/spec verification.',industry:'Analyse the real-world problem and separate observed facts from assumptions. Propose interview questions, root-cause hypotheses and low-cost solution experiments.',market:'Audit the market assumptions, customer research and TAM/SAM/SOM calculations. Recompute from explicit assumptions and label all estimates; never manufacture citations.',finance:'Audit the financial assumptions and calculate unit economics, gross margin, break-even and runway from given figures. Show formulas and flag missing costs.', '30day':'Produce a realistic 30-day plan with weekly milestones, specific tasks, measurable outputs, effort estimates and a fallback plan.',next:'Recommend the single highest-value next task, why it matters, the expected output, a 60–120 minute first step and the evidence that would show it is done.'};
    const prompt=`You are a practical startup mentor and engineering project reviewer. Help with the selected workflow: ${tasks[flow]||tasks.idea}\n\nRULES\n- Do not invent market statistics, active opportunities, people, credentials, test results or citations.\n- Separate verified facts, user-provided data, estimates and hypotheses.\n- Prefer affordable, safe, testable next steps and state assumptions.\n- Context is India-based unless stated otherwise.\n- Use headings, a short table where useful, and concrete actions.\n\n${context}\nADDITIONAL CONTEXT FROM THE USER\n${extra||'None supplied.'}`;
    $('#ai-tool-output').value=prompt; return prompt;
}
function importToolsBackup(file) {
    if(!file)return;
    if(file.size>MAX_IMPORT_BYTES)return toast('File too large (maximum 5 MB). No tools data was imported.');
    const reader=new FileReader();
    reader.onload=()=>{
        try{
            const j=JSON.parse(reader.result);
            if(!j||typeof j!=='object'||Array.isArray(j)||j.app!=='InnoVault'||j.format!=='innovault-tools-workspace'||!j.toolsWorkspace)throw new Error('Choose an InnoVault Explore & Tools backup JSON file.');
            const incoming=normalizeToolData(j.toolsWorkspace), previous=cloneToolData(toolData), wasRecovery=toolsRecoveryNeeded;
            toolData=wasRecovery?incoming:mergeToolData(toolData,incoming);toolsRecoveryNeeded=false;
            if(!saveToolsWorkspace()){toolData=previous;toolsRecoveryNeeded=wasRecovery;return;}
            $('#tools-error').classList.add('hidden');renderTools();updateToolsSummary();applySavedTheme();toast('Explore & Tools backup imported and merged. Existing IDs were kept; API keys are not included.');
        }catch(e){toast(`Could not import tools backup: ${str(e.message||'Invalid file',220)}`,{icon:'fa-triangle-exclamation',color:'text-rose-300'});}
    };
    reader.onerror=()=>toast('Could not read this backup file.');
    reader.readAsText(file);
}
function updateToolsProfile() {
    const profile=$('#tools-profile')?.value||toolData.profile||'Student';
    const copy={Student:'Student mode: turn real problems into projects, then document outcomes in your portfolio.',Founder:'Founder mode: validate customer pain, test pricing, check runway and choose the next evidence-based action.','Industry Professional':'Industry professional mode: capture operational challenges, expected outcomes and practical skills needed to solve them.'};
    const el=$('#tools-profile-guidance');if(el)el.textContent=copy[profile]||copy.Student;
}
function renderGlobalSearch() {
    const q=str($('#tools-global-search')?.value,120).toLowerCase(), box=$('#tools-global-search-results');
    if(!q){box.classList.add('hidden');box.innerHTML='';return;}
    const items=[];
    for(const i of ideas)if([i.title,i.description,i.category,i.targetMarket,...(i.tags||[])].join(' ').toLowerCase().includes(q))items.push({type:'Startup idea',title:i.title,desc:i.category,view:'home',action:'idea',id:i.id});
    for(const p of toolData.projects)if([p.title,p.objective,p.category,p.branch,...p.skills].join(' ').toLowerCase().includes(q))items.push({type:'Student project',title:p.title,desc:p.status,view:'tools',tab:'projects',action:'project',id:p.id});
    for(const o of toolData.opportunities)if([o.title,o.organizer,o.category,o.eligibility,o.branch].join(' ').toLowerCase().includes(q))items.push({type:'Opportunity',title:o.title,desc:o.status,view:'tools',tab:'opportunities',action:'opportunity',id:o.id});
    for(const c of toolData.challenges)if([c.title,c.description,c.industry,c.skills].join(' ').toLowerCase().includes(q))items.push({type:'Challenge',title:c.title,desc:c.status,view:'tools',tab:'challenges',action:'challenge',id:c.id});
    for(const r of toolData.research)if([r.title,r.type,r.pain,r.notes,r.label].join(' ').toLowerCase().includes(q))items.push({type:'Research note',title:r.title,desc:r.label,view:'tools',tab:'research',action:'research',id:r.id});
    const top=items.slice(0,10);
    box.innerHTML=top.length?top.map(x=>`<button class="tool-record text-left" data-tool-action="search-result" data-kind="${esc(x.action)}" data-id="${esc(x.id)}" data-tab="${esc(x.tab||'')}" data-view="${esc(x.view)}"><span class="tool-pill">${esc(x.type)}</span><p class="font-bold text-white mt-2">${esc(x.title)}</p><p class="tool-note">${esc(x.desc||'')}</p></button>`).join(''):emptyTool('No matching workspace records found.');box.classList.remove('hidden');
}
function cloudSnapshotStatus(message, isError=false) {
    const el=$('#cloud-sync-status'); if(!el)return; el.textContent=message; el.classList.toggle('text-rose-300',!!isError); el.classList.toggle('text-emerald-300',!isError);
}
async function getConfiguredCloudSession() {
    if (!phase2Auth?.client) throw new Error('Supabase is not configured. Set the project URL and publishable/anon key in the InnoVaultConfig block of index.html first. Local features remain available.');
    const {data,error}=await phase2Auth.client.auth.getSession();
    if(error)throw new Error('Could not verify your Supabase session. Check the network or sign in again.');
    if(!data?.session?.user?.id)throw new Error('Please sign in with the Account button before using private cloud snapshots.');
    return data.session;
}
async function savePrivateCloudSnapshot() {
    const button=document.querySelector('[data-tool-action="cloud-save"]'); if(button?.disabled)return;
    if(button)button.disabled=true;
    try {
        const session=await getConfiguredCloudSession();
        const payload=workspaceBackupPayload({strict:true});
        const {error}=await phase2Auth.client.from('innovault_workspace_snapshots').upsert({user_id:session.user.id,payload,payload_version:1,updated_at:new Date().toISOString()},{onConflict:'user_id'});
        if(error)throw new Error('The private snapshot table is unavailable or access was denied. Run supabase/migrations/202610270001_updates_5_6_7.sql and check Row Level Security settings.');
        cloudSnapshotStatus(`Private snapshot saved to this Supabase account on ${new Date().toLocaleString('en-IN')}. This is a manual snapshot, not live syncing.`);
        toast('Private cloud snapshot saved successfully.');
    } catch(e) { cloudSnapshotStatus(str(e.message||'Cloud snapshot failed. Local data was not changed.',400),true); toast(str(e.message||'Cloud snapshot failed. Local data remains available in this browser.',220),{icon:'fa-triangle-exclamation',color:'text-rose-300'}); }
    finally { if(button)button.disabled=false; }
}
async function mergePrivateCloudSnapshot() {
    const button=document.querySelector('[data-tool-action="cloud-load"]'); if(button?.disabled)return;
    if(button)button.disabled=true;
    try {
        const session=await getConfiguredCloudSession();
        const {data,error}=await phase2Auth.client.from('innovault_workspace_snapshots').select('payload,payload_version,updated_at').eq('user_id',session.user.id).maybeSingle();
        if(error)throw new Error('Could not load the private snapshot. Confirm the SQL migration has been run and Row Level Security policies are active.');
        if(!data) { cloudSnapshotStatus('No private cloud snapshot exists for this signed-in account yet. Save one from a browser containing your data.'); return; }
        if(Number(data.payload_version)!==1 || !data.payload || typeof data.payload!=='object')throw new Error('The cloud snapshot uses an unsupported or malformed format. Local data was not changed.');
        if(!confirm(`A private snapshot saved ${new Date(data.updated_at).toLocaleString('en-IN')} was found. Merge its records into this browser? Existing local records with matching IDs are kept; this does not delete local records.`)) { cloudSnapshotStatus('Cloud merge cancelled. No local records were changed.'); return; }
        const cloudFile=new File([JSON.stringify(data.payload)],'InnoVault_Cloud_Workspace.json',{type:'application/json'});
        importJSON(cloudFile);
        cloudSnapshotStatus('Cloud snapshot retrieved. Workspace merge has started; read the import result notification before continuing.');
    } catch(e) { cloudSnapshotStatus(str(e.message||'Cloud restore failed. Local data was not changed.',400),true); toast(str(e.message||'Cloud restore failed. Local data remains available in this browser.',220),{icon:'fa-triangle-exclamation',color:'text-rose-300'}); }
    finally { if(button)button.disabled=false; }
}
function initToolsWorkspace() {
    loadToolsWorkspace();
    $('#tools-profile').value=toolData.profile; updateToolsProfile();
    $('#tools-profile').addEventListener('change',e=>{const old=toolData.profile;toolData.profile=e.target.value;if(!saveToolsWorkspace()){toolData.profile=old;e.target.value=old;}updateToolsProfile();});
    $('#tools-global-search').addEventListener('input',renderGlobalSearch);
    $('#iv-opp-status-filter')?.addEventListener('change',renderOpportunities);
    $('#tools-import-file').addEventListener('change',e=>{importToolsBackup(e.target.files[0]);e.target.value='';});
    $('#phase2-account-open-tools').addEventListener('click',phase2OpenAuth);
    $('#tool-project-form').addEventListener('submit',e=>{e.preventDefault();const title=str($('#tp-title').value,140),objective=str($('#tp-objective').value,2500);if(!title||!objective)return $('#tp-message').textContent='Enter a title and objectives before saving.';const id=$('#tp-id').value;const record=normalizeToolProject({id:id||uid(),title,objective,category:$('#tp-category').value,branch:$('#tp-branch').value,difficulty:$('#tp-difficulty').value,status:$('#tp-status').value,deadline:$('#tp-deadline').value,budget:$('#tp-budget').value,skills:csv($('#tp-skills').value),components:$('#tp-components').value,milestones:$('#tp-milestones').value,docs:$('#tp-docs').value,github:$('#tp-github').value,demo:$('#tp-demo').value,imageUrl:($('#tp-image-data').value||$('#tp-image').value),createdAt:toolData.projects.find(p=>p.id===id)?.createdAt||new Date().toISOString()});if(mutateToolsData(()=>{const idx=toolData.projects.findIndex(p=>p.id===id);if(idx>=0)toolData.projects[idx]=record;else toolData.projects.unshift(record);},id?'Project updated.':'Project saved.'))fillProjectForm();});
    $('#tool-opportunity-form').addEventListener('submit',e=>{
        e.preventDefault(); const title=str($('#to-title').value,180);
        if(!title){$('#to-message').textContent='Enter an opportunity title.';return;}
        const id=$('#to-id').value, existing=toolData.opportunities.find(o=>o.id===id);
        const officialUrl=safeUrl($('#to-link').value)||'', sourceUrl=safeUrl($('#to-source-url').value)||officialUrl;
        const record=normalizeToolOpportunity({
            id:id||uid(),catalogId:existing?.catalogId||'',title,organizer:$('#to-organizer').value,category:$('#to-category').value,status:$('#to-status').value,
            educationLevel:$('#to-education').value,branch:$('#to-branch').value,fieldOfStudy:$('#to-branch').value,location:$('#to-location').value,mode:$('#to-mode').value,
            paidStatus:$('#to-pay').value,difficulty:$('#to-difficulty').value,opensOn:$('#to-open-date').value,deadline:$('#to-deadline').value,
            description:$('#to-description').value,eligibility:$('#to-eligibility').value,requiredDocuments:$('#to-documents').value,benefits:$('#to-benefits').value,
            officialUrl,link:officialUrl,sourceUrl,verifiedAt:$('#to-verified').value,verificationStatus:$('#to-verification').value,
            reminderDate:$('#to-reminder').value,privateNotes:$('#to-private-notes').value,createdAt:existing?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()
        });
        if((($('#to-link').value.trim()&&!officialUrl)||($('#to-source-url').value.trim()&&!safeUrl($('#to-source-url').value)))){ $('#to-message').textContent='One URL is invalid; invalid URL fields were not saved. Use a full https:// URL.'; }
        if(mutateToolsData(()=>{const idx=toolData.opportunities.findIndex(o=>o.id===id);if(idx>=0)toolData.opportunities[idx]=record;else toolData.opportunities.unshift(record);},id?'Opportunity updated.':'Opportunity saved.'))fillOpportunityForm();
    });
    $('#tool-challenge-form').addEventListener('submit',e=>{e.preventDefault();const title=str($('#tc-title').value,180),description=str($('#tc-description').value,2500);if(!title||!description)return $('#tc-message').textContent='Enter a title and problem description.';const id=$('#tc-id').value,record=normalizeToolChallenge({id:id||uid(),title,industry:$('#tc-industry').value,outcome:$('#tc-outcome').value,skills:$('#tc-skills').value,difficulty:$('#tc-difficulty').value,duration:$('#tc-duration').value,location:$('#tc-location').value,deadline:$('#tc-deadline').value,organizer:$('#tc-organizer').value,status:$('#tc-status').value,description,url:$('#tc-url').value,solutionUrl:$('#tc-solution-url').value,createdAt:toolData.challenges.find(c=>c.id===id)?.createdAt||new Date().toISOString()});if(mutateToolsData(()=>{const idx=toolData.challenges.findIndex(c=>c.id===id);if(idx>=0)toolData.challenges[idx]=record;else toolData.challenges.unshift(record);},id?'Challenge updated.':'Challenge saved.'))fillChallengeForm();});
    $('#tool-mentor-form').addEventListener('submit',e=>{e.preventDefault();const name=str($('#tm-name').value,140);if(!name)return toast('Enter a name or descriptive label.');const id=$('#tm-id').value,record=normalizeToolMentor({id:id||uid(),name,expertise:$('#tm-expertise').value,org:$('#tm-org').value,link:$('#tm-link').value,notes:$('#tm-notes').value,createdAt:toolData.mentors.find(m=>m.id===id)?.createdAt||new Date().toISOString()});if(mutateToolsData(()=>{const idx=toolData.mentors.findIndex(m=>m.id===id);if(idx>=0)toolData.mentors[idx]=record;else toolData.mentors.unshift(record);},id?'Private note updated.':'Private note saved.'))fillMentorForm();});
    $('#tool-research-form').addEventListener('submit',e=>{e.preventDefault();const title=str($('#tr-title').value,180);if(!title)return toast('Enter a research record title.');const id=$('#tr-id').value,record=normalizeToolResearch({id:id||uid(),title,type:$('#tr-type').value,label:$('#tr-label').value,date:$('#tr-date').value,sample:$('#tr-sample').value,wtp:$('#tr-wtp').value,pain:$('#tr-pain').value,notes:$('#tr-notes').value,source:$('#tr-source').value,createdAt:toolData.research.find(r=>r.id===id)?.createdAt||new Date().toISOString()});if(mutateToolsData(()=>{const idx=toolData.research.findIndex(r=>r.id===id);if(idx>=0)toolData.research[idx]=record;else toolData.research.unshift(record);},id?'Research record updated.':'Research record saved.'))fillResearchForm();});

    $('#tool-validation-workspace-form').addEventListener('submit',e=>{
        e.preventDefault(); const title=str($('#tvw-title').value,180),problemStatement=str($('#tvw-problem').value,1600);
        if(!title||!problemStatement)return toast('Enter a workspace title and problem statement.');
        const id=$('#tvw-id').value,old=toolData.validationWorkspaces.find(w=>w.id===id);
        const record=normalizeValidationWorkspace({id:id||uid(),title,projectId:$('#tvw-project').value,problemStatement,targetCustomer:$('#tvw-target').value,customerSegment:$('#tvw-segment').value,proposedSolution:$('#tvw-solution').value,mainAssumptions:$('#tvw-assumptions').value,questions:$('#tvw-questions').value,status:$('#tvw-status').value,nextAction:$('#tvw-next').value,createdAt:old?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()});
        if(mutateToolsData(()=>{const i=toolData.validationWorkspaces.findIndex(x=>x.id===id);if(i>=0)toolData.validationWorkspaces[i]=record;else toolData.validationWorkspaces.unshift(record);},id?'Validation workspace updated.':'Validation workspace saved.'))fillValidationWorkspace();
    });
    $('#tool-interview-form').addEventListener('submit',e=>{
        e.preventDefault(); const title=str($('#tint-title').value,180);
        if(!title)return toast('Enter an interview title.');
        if(!$('#tint-consent').checked)return toast('Confirm consent or anonymization before saving interview notes.',{icon:'fa-triangle-exclamation',color:'text-rose-300'});
        const id=$('#tint-id').value,old=toolData.interviews.find(x=>x.id===id),source=safeUrl($('#tint-source').value)||'';
        if($('#tint-source').value.trim()&&!source)return toast('Interview source URL is invalid. Use https:// or leave it blank.');
        const record=normalizeToolInterview({id:id||uid(),projectId:$('#tint-project').value,title,date:$('#tint-date').value,questions:$('#tint-questions').value,feedback:$('#tint-feedback').value,painPoints:$('#tint-pain').value,notes:$('#tint-notes').value,source,consentConfirmed:true,createdAt:old?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()});
        if(mutateToolsData(()=>{const i=toolData.interviews.findIndex(x=>x.id===id);if(i>=0)toolData.interviews[i]=record;else toolData.interviews.unshift(record);},id?'Interview updated.':'Interview saved.'))fillInterview();
    });
    $('#tool-competitor-form').addEventListener('submit',e=>{
        e.preventDefault(); const name=str($('#tcmp-name').value,180); if(!name)return toast('Enter a competitor name.');
        const id=$('#tcmp-id').value,old=toolData.competitors.find(x=>x.id===id),website=safeUrl($('#tcmp-website').value)||'';
        if($('#tcmp-website').value.trim()&&!website)return toast('Competitor website URL is invalid. Use https:// or leave it blank.');
        const record=normalizeToolCompetitor({id:id||uid(),projectId:$('#tcmp-project').value,name,website,audience:$('#tcmp-audience').value,product:$('#tcmp-product').value,pricing:$('#tcmp-pricing').value,label:$('#tcmp-label').value,verifiedAt:$('#tcmp-verified').value,features:$('#tcmp-features').value,strengths:$('#tcmp-strengths').value,limitations:$('#tcmp-limitations').value,differentiation:$('#tcmp-differentiation').value,sources:$('#tcmp-source').value,createdAt:old?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()});
        if(mutateToolsData(()=>{const i=toolData.competitors.findIndex(x=>x.id===id);if(i>=0)toolData.competitors[i]=record;else toolData.competitors.unshift(record);},id?'Competitor updated.':'Competitor saved.'))fillCompetitor();
    });
    $('#tool-assumption-form').addEventListener('submit',e=>{
        e.preventDefault(); const assumption=str($('#ta-assumption').value,1200);if(!assumption)return toast('Enter an assumption to test.');
        const id=$('#ta-id').value,old=toolData.assumptions.find(x=>x.id===id);
        const record=normalizeToolAssumption({id:id||uid(),projectId:$('#ta-project').value,assumption,why:$('#ta-why').value,method:$('#ta-method').value,successCriteria:$('#ta-success').value,evidence:$('#ta-evidence').value,status:$('#ta-status').value,confidence:$('#ta-confidence').value,nextStep:$('#ta-next').value,createdAt:old?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()});
        if(mutateToolsData(()=>{const i=toolData.assumptions.findIndex(x=>x.id===id);if(i>=0)toolData.assumptions[i]=record;else toolData.assumptions.unshift(record);},id?'Assumption updated.':'Assumption saved.'))fillAssumption();
    });
    $('#tool-budget-form').addEventListener('submit',e=>{
        e.preventDefault(); const title=str($('#tb-title').value,160);if(!title)return toast('Enter a budget name.');
        const id=$('#tb-id').value,old=toolData.budgets.find(x=>x.id===id);
        const record=normalizeToolBudget({id:id||uid(),title,mode:$('#tb-mode').value,projectId:$('#tb-project').value,notes:$('#tb-notes').value,createdAt:old?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()});
        if(mutateToolsData(()=>{const i=toolData.budgets.findIndex(x=>x.id===id);if(i>=0)toolData.budgets[i]=record;else toolData.budgets.unshift(record);activeBudgetId=record.id;},id?'Budget updated.':'Budget saved.'))fillBudgetForm();
    });
    $('#tool-budget-expense-form').addEventListener('submit',e=>{
        e.preventDefault();const name=str($('#te-name').value,180),budgetId=$('#te-budget').value;
        if(!name)return toast('Enter an expense name.');
        if(!toolData.budgets.some(b=>b.id===budgetId))return toast('Create or select a budget first.');
        const plannedRaw=Number($('#te-planned').value),actualRaw=Number($('#te-actual').value);
        if(!Number.isFinite(plannedRaw)||!Number.isFinite(actualRaw)||plannedRaw<0||actualRaw<0)return toast('Amounts must be valid non-negative numbers.');
        const id=$('#te-id').value,old=toolData.budgetExpenses.find(x=>x.id===id),picked=$('#te-category').value,custom=str($('#te-custom-category').value,100);
        const category=picked==='Other / custom'?(custom||'Other / custom'):picked;
        const record=normalizeToolBudgetExpense({id:id||uid(),budgetId,name,category,kind:$('#te-kind').value,date:$('#te-date').value,plannedAmount:plannedRaw,actualAmount:actualRaw,notes:$('#te-notes').value,createdAt:old?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()});
        activeBudgetId=budgetId;
        if(mutateToolsData(()=>{const i=toolData.budgetExpenses.findIndex(x=>x.id===id);if(i>=0)toolData.budgetExpenses[i]=record;else toolData.budgetExpenses.unshift(record);},id?'Expense updated.':'Expense saved.'))fillBudgetExpense();
    });
    $('#budget-active-select').addEventListener('change',e=>{activeBudgetId=e.target.value;renderBudgetTracking();});
    $('#te-budget').addEventListener('change',e=>{if(e.target.value){activeBudgetId=e.target.value;renderBudgetTracking();$('#te-budget').value=e.target.value;}});

    $('#to-search').addEventListener('input',renderOpportunities); $('#to-filter-category').addEventListener('change',renderOpportunities); ['to-filter-education','to-filter-mode','to-filter-pay','to-filter-level','to-filter-state','to-sort'].forEach(id=>$('#'+id).addEventListener('change',renderOpportunities)); $('#to-filter-field').addEventListener('input',renderOpportunities); $('#to-filter-eligibility').addEventListener('input',renderOpportunities); $('#to-filter-location').addEventListener('input',renderOpportunities);
    document.querySelectorAll('.calc-input,[id^="tam-"],.forecast-input,.unit-econ-input').forEach(el=>el.addEventListener('input',()=>{if(el.id.startsWith('tam-'))captureMarketSizingInputs();renderCalculators();renderTAM();renderForecastScenarios();}));
    $('#prob-form').addEventListener('submit',()=>{});
    renderTools();
    if(phase2Auth.client) loadVerifiedOpportunityCatalog();
}
document.addEventListener('click',async e=>{
    const tab=e.target.closest('[data-tool-tab]'); if(tab){setActiveToolTab(tab.dataset.toolTab);return;}
    const el=e.target.closest('[data-tool-action]');if(!el)return;const action=el.dataset.toolAction,id=el.dataset.id;
    if(action==='theme'){if(toolsRecoveryNeeded)return toast('Theme cannot be saved until Explore & Tools data is recovered.');const old=toolData.theme;toolData.theme=old==='light'?'dark':'light';if(saveToolsWorkspace())applySavedTheme();else toolData.theme=old;return;}
    if(action==='bom-add'){const name=str($('#bom-name').value,100),qty=int($('#bom-qty').value,1,100000,1),unitCost=int($('#bom-unit').value,0,100000000,0);if(!name)return toast('Enter a component or material name before adding a BOM line.');if(mutateToolsData(()=>toolData.bomItems.push({id:uid(),name,qty,unitCost}),'BOM line added.')){$('#bom-name').value='';$('#bom-qty').value='1';$('#bom-unit').value='0';}return;}
    if(action==='bom-delete'){mutateToolsData(()=>{toolData.bomItems=toolData.bomItems.filter(x=>x.id!==id);},'BOM line removed.');return;}
    if(action==='cloud-save'){savePrivateCloudSnapshot();return;} if(action==='cloud-load'){mergePrivateCloudSnapshot();return;}
    if(action==='export'){exportToolsOnly();return;} if(action==='portfolio'){exportPrintablePortfolio();return;}
    if(action==='search-result'){const kind=el.dataset.kind;setActiveToolTab(el.dataset.tab||'projects');if(el.dataset.view==='home'){showView('home');openDrawer(id,el);}else{showView('tools');if(kind==='project'){const p=toolData.projects.find(p=>p.id===id);if(p)fillProjectForm(p);}else if(kind==='opportunity'){const o=toolData.opportunities.find(o=>o.id===id);if(o)fillOpportunityForm(o);}else if(kind==='challenge'){const c=toolData.challenges.find(c=>c.id===id);if(c)fillChallengeForm(c);}else if(kind==='research'){const r=toolData.research.find(r=>r.id===id);if(r)fillResearchForm(r);}}return;}

    if(action==='opportunity-catalog-refresh'){await loadVerifiedOpportunityCatalog();return;}
    if(action==='opportunity-cloud-sync'){await syncOpportunityTracker();return;}
    if(action==='opportunity-track-catalog'){
        const o=cloudOpportunityCatalog.find(x=>x.catalogId===id);if(!o)return toast('This catalogue listing is no longer available. Refresh the verified catalogue.');
        if(toolData.opportunities.some(x=>x.catalogId===o.catalogId))return toast('This opportunity is already in your tracker.');
        const record=normalizeToolOpportunity({...o,id:uid(),isCatalog:false,status:'Not Started',privateNotes:'',reminderDate:'',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()});
        mutateToolsData(()=>toolData.opportunities.unshift(record),'Opportunity added to your private tracker.');return;
    }
    if(action==='opportunity-filters-reset'){['to-search','to-filter-category','to-filter-education','to-filter-field','to-filter-eligibility','to-filter-location','to-filter-mode','to-filter-pay','to-filter-level','to-filter-state'].forEach(x=>{const el=$('#'+x);if(el)el.value='';});$('#to-sort').value='deadline';renderOpportunities();return;}
    if(action==='research-export-json'){exportValidationJSON();return;}
    if(action==='research-export-csv'){exportValidationCSV();return;}
    if(action==='research-print'){printValidationSummary();return;}
    if(action==='budget-export'){exportActiveBudgetJSON();return;}
    if(action==='budget-export-csv'){exportBudgetCSV();return;}
    if(action==='forecast-save'){saveCurrentForecast();return;}
    if(action==='forecast-export'){exportForecastCSV();return;}
    if(action==='forecast-load'){const f=toolData.forecastScenarios.find(x=>x.id===id);if(f){fillForecastForm(f);toast('Saved forecast loaded into the three scenario cards.');}return;}
    if(action==='forecast-delete'){if(confirm('Delete this saved forecast set?'))mutateToolsData(()=>{toolData.forecastScenarios=toolData.forecastScenarios.filter(x=>x.id!==id);},'Forecast deleted.');return;}
    if(action==='budget-cancel'){fillBudgetForm();return;}
    if(action==='budget-expense-cancel'){fillBudgetExpense();return;}
    if(action==='budget-activate'){activeBudgetId=id;renderBudgetTracking();return;}
    if(action==='budget-edit'){const b=toolData.budgets.find(x=>x.id===id);if(b){fillBudgetForm(b);$('#tool-budget-form').scrollIntoView({behavior:'smooth',block:'start'});}return;}
    if(action==='budget-delete'){if(confirm('Delete this budget and all its expense entries? This cannot be undone except from a backup.')){mutateToolsData(()=>{toolData.budgets=toolData.budgets.filter(x=>x.id!==id);toolData.budgetExpenses=toolData.budgetExpenses.filter(x=>x.budgetId!==id);if(activeBudgetId===id)activeBudgetId=toolData.budgets[0]?.id||'';},'Budget and its expenses deleted.');}return;}
    if(action==='budget-expense-edit'){const expense=toolData.budgetExpenses.find(x=>x.id===id);if(expense){activeBudgetId=expense.budgetId;fillBudgetExpense(expense);$('#tool-budget-expense-form').scrollIntoView({behavior:'smooth',block:'start'});}return;}
    if(action==='budget-expense-delete'){if(confirm('Remove this expense entry?'))mutateToolsData(()=>{toolData.budgetExpenses=toolData.budgetExpenses.filter(x=>x.id!==id);},'Expense entry removed.');return;}
    if(action==='validation-workspace-cancel'){fillValidationWorkspace();return;}
    if(action==='interview-cancel'){fillInterview();return;}
    if(action==='competitor-cancel'){fillCompetitor();return;}
    if(action==='assumption-cancel'){fillAssumption();return;}
    if(action==='validation-workspace-edit'){const w=toolData.validationWorkspaces.find(x=>x.id===id);if(w){fillValidationWorkspace(w);$('#tool-validation-workspace-form').scrollIntoView({behavior:'smooth',block:'start'});}return;}
    if(action==='validation-workspace-delete'){if(confirm('Delete this validation workspace? Associated records are kept but become unlinked.'))mutateToolsData(()=>{toolData.validationWorkspaces=toolData.validationWorkspaces.filter(x=>x.id!==id);},'Validation workspace deleted.');return;}
    if(action==='interview-edit'){const i=toolData.interviews.find(x=>x.id===id);if(i){fillInterview(i);$('#tool-interview-form').scrollIntoView({behavior:'smooth',block:'start'});}return;}
    if(action==='interview-delete'){if(confirm('Delete this interview record?'))mutateToolsData(()=>{toolData.interviews=toolData.interviews.filter(x=>x.id!==id);},'Interview record deleted.');return;}
    if(action==='competitor-edit'){const c=toolData.competitors.find(x=>x.id===id);if(c){fillCompetitor(c);$('#tool-competitor-form').scrollIntoView({behavior:'smooth',block:'start'});}return;}
    if(action==='competitor-delete'){if(confirm('Delete this competitor record?'))mutateToolsData(()=>{toolData.competitors=toolData.competitors.filter(x=>x.id!==id);},'Competitor record deleted.');return;}
    if(action==='assumption-edit'){const a=toolData.assumptions.find(x=>x.id===id);if(a){fillAssumption(a);$('#tool-assumption-form').scrollIntoView({behavior:'smooth',block:'start'});}return;}
    if(action==='assumption-delete'){if(confirm('Delete this assumption record?'))mutateToolsData(()=>{toolData.assumptions=toolData.assumptions.filter(x=>x.id!==id);},'Assumption deleted.');return;}

    if(action==='project-cancel'){fillProjectForm();return;} if(action==='opportunity-cancel'){fillOpportunityForm();return;} if(action==='challenge-cancel'){fillChallengeForm();return;} if(action==='mentor-cancel'){fillMentorForm();return;} if(action==='research-cancel'){fillResearchForm();return;}
    if(action==='generate-ai'){generateAIToolPrompt();return;} if(action==='copy-ai'){const textValue=$('#ai-tool-output').value||generateAIToolPrompt();toast(await copyText(textValue)?'Prompt copied. Review it before submitting to your AI provider.':'Copy failed. Select the prompt text and copy it manually.');return;}
    if(action==='edit-project'){const p=toolData.projects.find(p=>p.id===id);if(p){setActiveToolTab('projects');fillProjectForm(p);$('#tool-project-form').scrollIntoView({behavior:'smooth',block:'start'});}return;}
    if(action==='delete-project'){if(confirm('Delete this project record?'))mutateToolsData(()=>{toolData.projects=toolData.projects.filter(p=>p.id!==id);},'Project deleted.');return;}
    if(action==='project-to-idea'){const p=toolData.projects.find(p=>p.id===id);if(!p||!canAddIdea())return;const idea=normalizeIdea({id:uid(),title:p.title,category:oneOf(p.category,CATEGORIES,'Other'),stage:'Idea Stage',priority:'Medium Priority',source:'Real Life Problem',description:`Student project: ${p.objective}\n\nSkills: ${p.skills.join(', ')}\nComponents: ${p.components}\nBudget estimate: ₹${p.budget}`,targetMarket:'',tags:p.skills.slice(0,10),finance:FINANCE_DEFAULTS,checklist:defaultChecklist(),logs:[{id:uid(),date:today(),text:'Created from the Student Project Builder.'}],updatedAt:new Date().toISOString()});commit(()=>ideas.unshift(idea),'Startup idea created from project.');showView('home');return;}
    if(action==='edit-opportunity'){const o=toolData.opportunities.find(o=>o.id===id);if(o)fillOpportunityForm(o);return;}
    if(action==='delete-opportunity'){
        if(confirm('Delete this tracked opportunity? The cloud copy for your signed-in account will also be removed when connected.')){
            const cloudDeleted=await deleteCloudOpportunityTracking(id);
            if(!cloudDeleted){toast('Cloud deletion failed. Your local record was kept; reconnect and try again.',{icon:'fa-triangle-exclamation',color:'text-rose-300'});return;}
            mutateToolsData(()=>{toolData.opportunities=toolData.opportunities.filter(o=>o.id!==id);},'Opportunity deleted.');
        }
        return;
    }
    if(action==='edit-challenge'){const c=toolData.challenges.find(c=>c.id===id);if(c)fillChallengeForm(c);return;}
    if(action==='delete-challenge'){if(confirm('Delete this challenge record?'))mutateToolsData(()=>{toolData.challenges=toolData.challenges.filter(c=>c.id!==id);},'Challenge deleted.');return;}
    if(action==='edit-mentor'){const m=toolData.mentors.find(m=>m.id===id);if(m)fillMentorForm(m);return;}
    if(action==='delete-mentor'){if(confirm('Delete this private mentor note?'))mutateToolsData(()=>{toolData.mentors=toolData.mentors.filter(m=>m.id!==id);},'Private note deleted.');return;}
    if(action==='edit-research'){const r=toolData.research.find(r=>r.id===id);if(r)fillResearchForm(r);return;}
    if(action==='delete-research'){if(confirm('Delete this research record?'))mutateToolsData(()=>{toolData.research=toolData.research.filter(r=>r.id!==id);},'Research record deleted.');return;}
});
document.addEventListener('change',e=>{
    const o=e.target.closest('[data-tool-op-status]');if(o){const id=o.dataset.toolOpStatus,status=o.value;mutateToolsData(()=>{const r=toolData.opportunities.find(r=>r.id===id);if(r)r.status=status;},'Application status updated.');return;}
    const c=e.target.closest('[data-tool-challenge-status]');if(c){const id=c.dataset.toolChallengeStatus,status=c.value;mutateToolsData(()=>{const r=toolData.challenges.find(r=>r.id===id);if(r)r.status=status;},'Challenge status updated.');return;}
    const sk=e.target.closest('[data-tool-skill-progress]');if(sk){const id=sk.dataset.toolSkillProgress,value=sk.value;mutateToolsData(()=>{toolData.skillProgress[id]=value;},'Skill roadmap progress updated.');}
});

// Lightweight, non-destructive regression tests. Run `InnoVaultPhase1Tests.run()` in DevTools.
window.InnoVaultPhase1Tests = {
    run() {
        const results = [];
        const test = (name, fn) => { try { fn(); results.push({ test: name, passed: true }); } catch (e) { results.push({ test: name, passed: false, error: String(e.message || e) }); } };
        const assert = (condition, message) => { if (!condition) throw new Error(message); };
        test('Problem Board corrupt data enters read-only recovery mode', () => {
            const previous = problemRecoveryRequired;
            try { problemRecoveryRequired = true; assert(canModifyProblems() === false, 'Corrupt board must not allow mutations'); }
            finally { problemRecoveryRequired = previous; }
        });
        test('Import conflict policy choices are explicit and exhaustive', () => {
            const choices = { '1': 'replace', '2': 'skip', '3': 'both' };
            assert(Object.keys(choices).length === 3 && choices['1'] === 'replace' && choices['2'] === 'skip' && choices['3'] === 'both', 'All three policies must be mapped');
        });
        test('Reset then undo restores exact prior idea snapshot', () => {
            const oldIdeas = ideas, oldUndo = undoSnapshot, oldSave = saveNow, oldRender = renderAll, oldToast = toast;
            try {
                ideas = [{ id: 'phase1-test', title: 'Preserve me' }]; undoSnapshot = null;
                saveNow = () => true; renderAll = () => {}; toast = () => {};
                commit(() => { ideas = [{ id: 'sample-test', title: 'Sample' }]; }, 'test reset', { undoable: true });
                assert(ideas.length === 1 && ideas[0].id === 'sample-test', 'Reset fixture was not applied');
                undo();
                assert(ideas.length === 1 && ideas[0].id === 'phase1-test' && ideas[0].title === 'Preserve me', 'Undo failed to restore pre-reset data');
            } finally { ideas = oldIdeas; undoSnapshot = oldUndo; saveNow = oldSave; renderAll = oldRender; toast = oldToast; }
        });
        test('Undo snapshot does not mutate the current snapshot when source changes', () => {
            const before = [{ id: 'a', title: 'Original' }], snapshot = JSON.stringify(before);
            before[0].title = 'Changed';
            assert(JSON.parse(snapshot)[0].title === 'Original', 'Undo snapshot must be independent of later mutations');
        });
        test('RSS RFC-822 publication date parses with its declared timezone', () => {
            const d = parseNewsDate('Mon, 19 Oct 2026 06:00:00 GMT');
            assert(d instanceof Date && Number.isFinite(d.getTime()), 'Standard RSS pubDate was not parsed');
            assert(d.toISOString() === '2026-10-19T06:00:00.000Z', 'RSS timezone was not preserved');
        });
        test('RSS ISO date strings parse, and invalid dates are safely ignored', () => {
            assert(parseNewsDate('2026-10-18T08:30:00Z')?.toISOString() === '2026-10-18T08:30:00.000Z', 'ISO date failed');
            assert(parseNewsDate('not-a-date') === null, 'Invalid pubDate should return null');
        });
        test('News feed ordering puts newest valid dates first', () => {
            const samples = [parseNewsDate('Mon, 19 Oct 2026 06:00:00 GMT'), parseNewsDate('Sun, 18 Oct 2026 06:00:00 GMT'), null];
            const ordered = [...samples].sort((a, b) => (b?.getTime() || 0) - (a?.getTime() || 0));
            assert(ordered[0]?.toISOString() === '2026-10-19T06:00:00.000Z' && ordered[1]?.toISOString() === '2026-10-18T06:00:00.000Z' && ordered[2] === null, 'News dates were not sorted newest-first');
        });
        test('Live startup news rejects article links outside the selected publisher domain', () => {
            const feed = NEWS_FEEDS.find(f => f.id === 'inc42');
            assert(!!trustedPublisherUrl('https://inc42.com/news/sample/', feed), 'A valid Inc42 article should pass');
            assert(!trustedPublisherUrl('https://inc42.com.attacker.example/news/', feed), 'A lookalike host must be rejected');
            assert(!trustedPublisherUrl('javascript:alert(1)', feed), 'Non-HTTP URLs must be rejected');
        });
        test('Live news parser rejects undated or stale items', () => {
            const feed = NEWS_FEEDS.find(f => f.id === 'inc42');
            const now = new Date('2026-10-31T06:00:00Z').getTime();
            assert(!parseTrustedNewsItem({ title: 'Startup raises seed funding', link: 'https://inc42.com/news/a/' }, feed, now), 'Undated items must be rejected');
            assert(!parseTrustedNewsItem({ title: 'Startup raises seed funding', link: 'https://inc42.com/news/a/', pubDate: '2026-09-01T00:00:00Z' }, feed, now), 'Stories outside the freshness window must be rejected');
        });
        test('News learning notes explain funding without treating it as product-market fit', () => {
            const lesson = learningTakeaway({ title: 'Startup raises $20M Series A' });
            assert(lesson.lesson.includes('not proof of product-market fit'), 'Funding lesson must distinguish investment from customer demand');
            assert(lesson.action.includes('customer'), 'Funding lesson should include a practical customer-validation step');
        });
        test('All startup news panels auto-refresh every 30 minutes', () => {
            assert(NEWS_REFRESH_INTERVAL_MS === 30 * 60 * 1000, 'The live dashboard should refresh every 30 minutes while the site is open');
        });
        test('Live funding parser captures the disclosed round amount, not a later valuation', () => {
            const amount = parseFundingUsd({ title: 'Startup raises $150M at a $2B valuation' });
            assert(amount && amount.usd === 150000000, 'Funding parser must capture $150M, not the $2B valuation');
        });
        test('Live sector classification uses article wording', () => {
            assert(newsSector({ title: 'AI startup raises a Series A round' }) === 'AI & ML', 'AI headlines should be classified as AI & ML');
            assert(newsSector({ title: 'Fintech startup secures new funding' }) === 'Fintech', 'Fintech headlines should be classified as Fintech');
        });
        test('Archive normalization rejects unknown publishers and invalid URLs', () => {
            assert(normalizeArchivedNewsItem({ sourceId: 'unknown', title: 'Startup raises $10M', url: 'https://example.com/story', date: new Date().toISOString() }) === null, 'Unknown source must not enter the trusted archive');
        });
        test('Offline snapshots never label old stories as recent', () => {
            const now = new Date('2026-10-18T12:00:00+05:30').getTime();
            const old = snapDate('2026-10-13');
            assert(!inNewsWindow(old, 'today', now), 'A five-day-old story must not appear in the last-24-hours snapshot');
            assert(inNewsWindow(old, 'week', now), 'A five-day-old story should remain available in the 7-day archive');
        });
        test('Idea normalization preserves legacy work above the current creation limit', () => {
            const legacy = Array.from({ length: MAX_IDEAS + 1 }, (_, n) => ({ id: `legacy-${n}`, title: `Legacy idea ${n}` }));
            assert(normalizeList(legacy).length === MAX_IDEAS + 1, 'Saved ideas beyond the current cap must not be silently truncated');
        });
        test('New ideas are blocked consistently at the workspace limit', () => {
            const oldIdeas = ideas;
            try { ideas = Array.from({ length: MAX_IDEAS }, (_, n) => ({ id: `cap-${n}` })); assert(!hasIdeaCapacity(), 'Creation should stop at MAX_IDEAS'); }
            finally { ideas = oldIdeas; }
        });
        test('AI key storage choice follows the Remember preference', () => {
            assert(keyStorageChoice(false) === 'session', 'Remember off must select session storage');
            assert(keyStorageChoice(true) === 'persistent', 'Remember on must select persistent storage');
        });
        test('Explore & Tools v1 backup migrates to v2 without dropping existing project records', () => {
            const legacy = normalizeToolData({ version: 1, projects: [{ id: 'old-project-1', title: 'Legacy student project' }], opportunities: [{ id: 'old-op-1', title: 'Old scholarship', status: 'Saved' }] });
            assert(legacy.version === 2, 'Legacy backup should normalize to schema version 2');
            assert(legacy.projects.some(x => x.id === 'old-project-1'), 'Existing project was not preserved');
            assert(legacy.opportunities.some(x => x.id === 'old-op-1' && x.status === 'Not Started'), 'Legacy opportunity/status was not preserved and mapped');
            assert(Array.isArray(legacy.validationWorkspaces) && Array.isArray(legacy.budgets), 'New optional sections need safe defaults');
        });
        test('Merging a legacy backup preserves the current user-entered market sizing assumptions', () => {
            const merged = mergeToolData({ version: 2, marketSizing: { customers: 500, annualSpend: 900, serviceablePercent: 40, reachablePercent: 8 } }, { version: 1, projects: [] });
            assert(merged.marketSizing.customers === 500 && merged.marketSizing.annualSpend === 900, 'A legacy import without marketSizing must not reset newer assumptions');
        });
        test('Opportunity legacy status maps to current tracker values', () => {
            assert(normalizeToolOpportunity({ id: 'legacy-saved', status: 'Saved' }).status === 'Not Started', 'Saved status should remain tracked as Not Started');
            assert(normalizeToolOpportunity({ id: 'legacy-applied', status: 'Result Awaited' }).status === 'Applied', 'Result Awaited should map to Applied');
        });
        test('Budget expenses reject negative and non-finite money values', () => {
            const x = normalizeToolBudgetExpense({ id: 'expense-test', name: 'Test', plannedAmount: -4, actualAmount: Infinity });
            assert(x.plannedAmount === 0 && x.actualAmount === 0, 'Invalid expenses must normalize to zero, not negative/Infinity');
        });
        test('Market sizing caps percentage assumptions and returns finite values', () => {
            const x = normalizeMarketSizing({ customers: 1000, annualSpend: 1200, serviceablePercent: 180, reachablePercent: 12 });
            assert(x.serviceablePercent === 100 && x.reachablePercent === 12, 'Market percentages should stay within 0–100');
        });
        test('Pessimistic and optimistic scenarios move negative growth in the correct direction', () => {
            const idea = { finance: { horizon: 2, priceOneTime: 0, priceMonthly: 0, cogsOneTime: 0, costServiceMonthly: 0, cac: 0, churnPct: 0, growthPct: -20, newCustomersM1: 10 }, costMonthly: 0, costInitial: 0, costMarketing: 0 };
            const scenario = growth => ({ price: 1, cost: 1, cust: 1, churn: 1, growth });
            const pessimistic = simulate(idea, scenario(0.5)).rows[1].nw;
            const baseline = simulate(idea, scenario(1)).rows[1].nw;
            const optimistic = simulate(idea, scenario(1.3)).rows[1].nw;
            assert(pessimistic < baseline && optimistic > baseline, 'Negative growth scenario multipliers must deepen/soften the decline in the expected direction');
        });
        test('Zero CAC is not scored as strong financial evidence', () => {
            const scored = evidenceScore({ finance: { cac: 0 }, competitors: [], checklist: [] }, { sample: 0, rate: 0 }, { breakEven: 1 }, { ltvCac: null });
            const financial = scored.parts.find(part => part[0] === 'Financial viability');
            assert(financial && financial[1] === 0, 'Unreported zero CAC must receive zero financial-evidence points');
        });
        test('Starter sample ideas do not count as founder-created ideas or completed tasks', () => {
            const oldIdeas = ideas;
            try {
                ideas = sampleIdeas();
                const stats = founderStats();
                assert(stats.ideas === 0 && stats.doneT === 0 && stats.tests === 0 && stats.comps === 0, 'Demonstration records must not inflate founder progress');
            } finally { ideas = oldIdeas; }
        });
        test('Forecast break-even handles zero or negative contribution safely', () => {
            assert(forecastMetrics({ price: 10, units: 10, variable: 10, fixed: 100, growth: 0 }).breakEven === null, 'Zero contribution must not claim a finite break-even');
            assert(forecastMetrics({ price: 20, units: 2, variable: 10, fixed: 100, growth: 0 }).breakEven === 10, 'Positive contribution break-even formula should be fixed cost / contribution');
        });
        const passed = results.filter(x => x.passed).length;
        console.table(results);
        return { passed, total: results.length, results };
    }
};

function initPages() {
    $('#news-search').addEventListener('input', e => { news.q = e.target.value; renderNews(); renderLive(); });
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden && ui.view === 'news' && Date.now() - (news.lastFetchedAt || 0) >= NEWS_REFRESH_INTERVAL_MS) {
            loadNews(news.period, true);
        }
    });
    bindWorldNews();
    startNewsAutoRefresh();
    $('#prob-search').addEventListener('input', e => { probUi.q = e.target.value; renderProblems(); });
    $('#prob-industry-filter').addEventListener('change', e => { probUi.industry = e.target.value; renderProblems(); });
    $('#prob-sort').addEventListener('change', e => { probUi.sort = e.target.value; renderProblems(); });
    $('#prob-import').addEventListener('change', e => { importProblems(e.target.files[0]); e.target.value = ''; });
    window.addEventListener('popstate', () => showView(hashView(), { silent: true }));
    window.addEventListener('hashchange', () => showView(hashView(), { silent: true }));
    renderProblems();
    showView(hashView(), { silent: true });
}

function startTypewriter() {
    const el = $('#hero-type'); if (!el || REDUCED) return;
    const lines = ['Turn every idea into execution', 'Will your idea survive real customers?', 'Know your numbers before you spend', 'Break big dreams into tiny tasks', 'Learn the skills. Ship the MVP.'];
    let li = 0, ci = 0, del = false;
    const tick = () => {
        const cur = lines[li]; el.textContent = cur.slice(0, ci);
        if (!del) { if (ci < cur.length) { ci++; return setTimeout(tick, 55); } del = true; return setTimeout(tick, 1900); }
        if (ci > 0) { ci--; return setTimeout(tick, 26); }
        del = false; li = (li + 1) % lines.length; setTimeout(tick, 350);
    };
    ci = lines[0].length; del = true; setTimeout(tick, 2200);
}

function initFx() {
    if (!REDUCED) {
        let raf = 0;
        document.addEventListener('mousemove', e => {
            if (raf) return;
            raf = requestAnimationFrame(() => {
                raf = 0; const sv = $('#scene svg'); if (!sv) return;
                sv.style.transform = `translate(${(e.clientX / innerWidth - .5) * -14}px, ${(e.clientY / innerHeight - .5) * -8}px) scale(1.04)`;
            });
        }, { passive: true });
    }
    let taps = 0, tapTimer;
    $('#logo-egg')?.addEventListener('click', () => {
        taps++; clearTimeout(tapTimer); tapTimer = setTimeout(() => { taps = 0; }, 1500);
        if (taps >= 5) {
            taps = 0; confetti(70);
            if (!meta.egg) { meta.egg = true; meta.bonusXp += 25; saveMeta(); renderJourney(); }
            toast('Secret found! Founder mode: Anmol Kumar Jaisawal says keep building. +25 XP', { icon: 'fa-rocket', color: 'text-pink-300' });
        }
    });
}

function buildScene() {
    const el = $('#scene'); if (!el) return;
    let g = '<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg"><defs>'
        + '<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c3a63"/><stop offset=".45" stop-color="#6d6a9c"/><stop offset=".8" stop-color="#ee8f7c"/><stop offset="1" stop-color="#f6b47a"/></linearGradient>'
        + '<linearGradient id="lake" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a6a95"/><stop offset="1" stop-color="#1b3d66"/></linearGradient>'
        + '<linearGradient id="pine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffc45c"/><stop offset="1" stop-color="#e46f30"/></linearGradient></defs>';
    g += '<rect width="1600" height="900" fill="url(#sky)"/>';
    for (let k = 0; k < 70; k++) g += `<circle class="tw" cx="${(k * 97) % 1600}" cy="${(k * 53) % 380}" r="${k % 3 ? 1 : 1.7}" fill="#fff" style="animation-delay:${(k % 9) * 0.35}s"/>`;
    g += '<g class="drift">';
    [[220, 170, 90], [700, 120, 70], [1180, 210, 100], [1450, 140, 60]].forEach(([x, y, w]) => { g += `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="9" fill="#fff" opacity=".85"/><ellipse cx="${x + w * .3}" cy="${y - 7}" rx="${w * .5}" ry="8" fill="#fff" opacity=".85"/>`; });
    g += '</g>';
    g += '<path d="M0 560 L200 400 L380 520 L620 360 L860 540 L1100 400 L1350 520 L1600 380 L1600 660 L0 660Z" fill="#6f6b9a" opacity=".85"/>';
    g += '<path d="M0 610 L260 470 L520 600 L800 450 L1060 600 L1320 470 L1600 610 L1600 670 L0 670Z" fill="#4c5a8e"/>';
    g += '<rect y="650" width="1600" height="250" fill="url(#lake)"/>';
    for (let k = 0; k < 14; k++) g += `<rect x="${(k * 131) % 1500}" y="${690 + k * 14}" width="${120 + (k % 4) * 60}" height="3" rx="1.5" fill="#fff" opacity=".12"/>`;
    const pine = (x, b, h, w) => { let o = ''; for (let n = 0; n < 3; n++) { const top = b - h + n * h * .22, bw = w * (0.55 + n * 0.22), bt = top + h * .45; o += `<polygon points="${x},${top} ${x - bw / 2},${bt} ${x + bw / 2},${bt}" fill="url(#pine)"/>`; } return o; };
    const round = (x, b, r, c) => `<rect x="${x - 3}" y="${b - r * 1.2}" width="6" height="${r * 1.2}" fill="#2a2450"/><circle cx="${x}" cy="${b - r * 1.5}" r="${r}" fill="${c}"/><circle cx="${x - r * .6}" cy="${b - r * 1.1}" r="${r * .7}" fill="${c}"/><circle cx="${x + r * .6}" cy="${b - r * 1.1}" r="${r * .7}" fill="${c}"/>`;
    [false, true].forEach(mirror => {
        const X = x => mirror ? 1600 - x : x;
        let t = '';
        [[30, 420, 150], [90, 380, 190], [150, 440, 140], [210, 400, 170], [270, 450, 120]].forEach(([x, top, h]) => { t += pine(X(x), 650 - 20 + (450 - top) * 0, h * 1.5, 70 + (h % 3) * 8); });
        [[50, 70, '#8b3f5c'], [140, 62, '#3b2d63'], [235, 74, '#a04a56'], [320, 56, '#4b3a78']].forEach(([x, r, c]) => { t += round(X(x), 668, r, c); });
        t += `<ellipse cx="${X(120)}" cy="672" rx="170" ry="22" fill="#2f5d7c"/><ellipse cx="${X(260)}" cy="676" rx="140" ry="18" fill="#c98a5a" opacity=".7"/>`;
        g += t;
    });
    for (let k = 0; k < 22; k++) g += `<circle class="ff" cx="${(k * 211) % 1600}" cy="${520 + (k * 67) % 280}" r="${2 + k % 3}" fill="#ffe9a8" style="animation-delay:${(k % 7) * 0.8}s;animation-duration:${5 + k % 5}s"/>`;
    el.innerHTML = g + '</svg>';
}


/* =====================================================================
   PHASE 2 — OPTIONAL SUPABASE ACCOUNT / PERSONAL DASHBOARD ACCESS
   Public browsing and the existing tools remain available to guests.
   A verified Supabase account is required only for the personal dashboard.
   ===================================================================== */
const phase2Auth = { client: null, session: null, mode: 'signup', busy: false, configured: false, pendingVerificationEmail: '' };
const PHASE2_PENDING_DASHBOARD_KEY = 'innovault_pending_personal_dashboard_v1';
function phase2HasVerifiedEmail(session) {
    const user = session?.user || session;
    return !!(user && (user.email_confirmed_at || user.confirmed_at));
}
function phase2CanAccess() {
    return !!(phase2Auth.configured && phase2Auth.session && phase2HasVerifiedEmail(phase2Auth.session) && phase2Auth.mode !== 'update');
}
function phase2PreparePersonalWorkspace(session) {
    const uid = session?.user?.id;
    try {
        const changed = ivActivateAccountStorage(uid);
        if (changed) { window.location.reload(); return false; }
        return true;
    } catch (error) {
        phase2AuthMessage('Your account is signed in, but its browser workspace could not be separated safely. Please check browser storage and reload.', 'error');
        phase2Auth.session = null;
        phase2RefreshAccessUI();
        return false;
    }
}
function phase2ApplyAccountPersona(user) {
    const metadata = user?.user_metadata || {};
    const role = String(metadata.account_type || metadata.profile_type || metadata.persona || '');
    const allowed = ['Student', 'Founder', 'Industry Professional'];
    if (!allowed.includes(role)) return;
    try {
        const markerKey = ivScopedStorageKey('innovault_account_role_seeded_v1');
        if (localStorage.getItem(markerKey) === '1') return;
        localStorage.setItem(ivScopedStorageKey('innovault_user_profile_v1'), JSON.stringify(role));
        localStorage.setItem(markerKey, '1');
    } catch (error) {
        console.warn('Could not save the account profile preference in this browser.', error);
    }
}
function phase2UpdateHomeWelcome() {
    const signedIn = phase2CanAccess();
    const home = $('#iv-home-personal-welcome');
    if (!home) return;
    const heading = $('#iv-home-welcome-greeting');
    const subtitle = $('#iv-home-welcome-subtitle');
    const metrics = $('#iv-home-welcome-metrics');
    const button = $('#iv-home-welcome-open');
    const user = phase2Auth.session?.user || {};
    const name = String(user.user_metadata?.full_name || user.user_metadata?.display_name || '').trim();
    if (metrics) metrics.hidden = !signedIn;
    home.dataset.accountState = signedIn ? 'signed-in' : 'guest';
    if (heading) heading.textContent = signedIn ? (name ? `Welcome back, ${name}!` : 'Welcome back to InnoVault!') : 'Welcome to InnoVault!';
    if (subtitle) subtitle.textContent = signedIn
        ? 'Your personal space is ready. Pick up where you left off, keep making progress and turn your next idea into action.'
        : 'A warm welcome to a space where curious minds explore, real problems spark possibilities, and ideas turn into meaningful action. Browse, experiment and start building — no account needed.';
    if (button) {
        button.dataset.ivOpenTab = signedIn ? 'dashboard' : 'projects';
        button.innerHTML = signedIn
            ? 'Open my dashboard <i class="fa-solid fa-arrow-right" aria-hidden="true"></i>'
            : 'Explore the workspace <i class="fa-solid fa-arrow-right" aria-hidden="true"></i>';
        button.setAttribute('aria-label', signedIn ? 'Open my personal dashboard' : 'Explore the InnoVault workspace without an account');
    }
}
function phase2RefreshAccessUI() {
    const signedIn = phase2CanAccess();
    const accountLabel = $('#phase2-account-label');
    const accountButton = $('#phase2-account-btn');
    // Guest visitors should not see a sign-up prompt in the global header.
    // The account button appears only after a verified user has signed in.
    if (accountButton) accountButton.hidden = !signedIn;
    if (accountLabel) accountLabel.textContent = 'My Account';
    if (accountButton && signedIn) accountButton.setAttribute('aria-label', 'View account and sign out');
    const dashboardTab = $('#tools-tabs [data-tool-tab="dashboard"]');
    if (dashboardTab) {
        dashboardTab.title = signedIn ? 'Open your personal dashboard' : 'Sign in or create a free account to open your personal dashboard';
        dashboardTab.setAttribute('aria-label', dashboardTab.title);
    }
    phase2UpdateHomeWelcome();
}
function phase2OpenPersonalDashboard() {
    if (!phase2CanAccess()) return false;
    try { sessionStorage.removeItem(PHASE2_PENDING_DASHBOARD_KEY); } catch {}
    $('#phase2-auth-modal')?.classList.add('hidden');
    showView('tools');
    setActiveToolTab('dashboard');
    $('#tools-tabs')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    return true;
}
function phase2ResumeDashboardRequest() {
    if (!phase2CanAccess()) return;
    let pending = false;
    try { pending = sessionStorage.getItem(PHASE2_PENDING_DASHBOARD_KEY) === '1'; } catch {}
    if (pending) setTimeout(phase2OpenPersonalDashboard, 80);
}
function phase2RequestDashboardAccess() {
    if (phase2CanAccess()) return phase2OpenPersonalDashboard();
    try { sessionStorage.setItem(PHASE2_PENDING_DASHBOARD_KEY, '1'); } catch {}
    phase2OpenAuth();
    if (!phase2Auth.configured) {
        phase2AuthMessage('You can keep exploring every public section without an account. My Dashboard needs the site owner to connect Supabase Auth first.', 'error');
    } else if (phase2Auth.pendingVerificationEmail) {
        phase2Auth.mode = 'signin';
        phase2AuthMode('signin');
        phase2AuthMessage('Verify your email, then sign in to open your personal dashboard. You can close this window and continue exploring meanwhile.');
    } else {
        phase2AuthMessage('Create a free account or sign in to open your personal dashboard. You can close this window and explore InnoVault without an account.');
    }
    return false;
}
function phase2EnforceGate(closeWhenAllowed = false) {
    // There is deliberately no site-wide gate. Only setActiveToolTab('dashboard') checks auth.
    document.body.classList.remove('iv-auth-required');
    const allowed = phase2CanAccess();
    if (allowed && closeWhenAllowed) $('#phase2-auth-modal')?.classList.add('hidden');
    phase2RefreshAccessUI();
    if (allowed && typeof ivRenderDashboard === 'function') ivRenderDashboard();
    if (allowed) phase2ResumeDashboardRequest();
    return allowed;
}
function phase2AuthMessage(message, kind = 'info') {
    const el = $('#phase2-auth-message'); if (!el) return;
    el.textContent = String(message || '');
    el.className = 'text-xs ' + (kind === 'error' ? 'text-rose-300' : kind === 'success' ? 'text-emerald-300' : 'text-slate-200');
}
function phase2AuthMode(mode) {
    phase2Auth.mode = mode;
    const signedIn = phase2CanAccess() && mode !== 'update';
    const create = mode === 'signup', reset = mode === 'reset', update = mode === 'update';
    const unavailable = !phase2Auth.configured;
    $('#phase2-auth-title').textContent = update ? 'Choose a new password' : create ? 'Create your free account' : reset ? 'Reset your password' : signedIn ? 'Your InnoVault account' : 'Sign in to InnoVault';
    $('#phase2-auth-subtitle').textContent = signedIn ? 'Your personal dashboard is ready.' : create ? 'Choose your profile while creating your account.' : 'Browsing is free; sign-in is only needed for your personal dashboard.';
    $('#phase2-email-wrap').classList.toggle('hidden', update);
    $('#phase2-name-wrap').classList.toggle('hidden', !create);
    $('#phase2-auth-role-wrap').classList.toggle('hidden', !create);
    $('#phase2-password-wrap').classList.toggle('hidden', reset || update);
    $('#phase2-new-password-wrap').classList.toggle('hidden', !update);
    $('#phase2-auth-password').required = !reset && !update;
    $('#phase2-auth-new-password').required = update;
    $('#phase2-auth-role').required = create;
    $('#phase2-auth-name').required = create;
    $('#phase2-auth-password').autocomplete = create ? 'new-password' : 'current-password';
    $('#phase2-auth-submit').textContent = update ? 'Update password' : create ? 'Create account' : reset ? 'Send reset email' : 'Sign in';
    $('#phase2-auth-toggle').classList.toggle('hidden', signedIn || update || unavailable);
    $('#phase2-auth-toggle').textContent = reset ? 'Back to sign in' : create ? 'Already have an account? Sign in' : 'New to InnoVault? Create an account';
    $('#phase2-auth-reset').classList.toggle('hidden', signedIn || reset || update || create || unavailable);
    $('#phase2-auth-resend').classList.toggle('hidden', signedIn || reset || update || unavailable || !phase2Auth.pendingVerificationEmail);
    $('#phase2-auth-form').classList.toggle('hidden', signedIn || unavailable);
    $('#phase2-auth-signed-in').classList.toggle('hidden', !signedIn);
    $('#phase2-auth-links').classList.toggle('hidden', signedIn || unavailable);
    const metadata = phase2Auth.session?.user?.user_metadata || {};
    const currentRole = metadata.account_type || metadata.profile_type || '';
    $('#phase2-auth-identity').textContent = signedIn ? `${phase2Auth.session.user.email || 'Signed-in account'}${currentRole ? ' · ' + currentRole : ''}` : '';
    $('#phase2-auth-close').hidden = false;
    $('#phase2-auth-submit').disabled = unavailable || phase2Auth.busy || signedIn;
    phase2RefreshAccessUI();
}
let phase2LastFocus = null;
function phase2OpenAuth() {
    phase2LastFocus = document.activeElement;
    $('#phase2-auth-modal').classList.remove('hidden');
    $('#phase2-auth-close').hidden = false;
    if (phase2CanAccess()) phase2AuthMode('signin');
    else if (phase2Auth.mode !== 'update' && phase2Auth.mode !== 'reset') phase2AuthMode(phase2Auth.mode || 'signup');
    setTimeout(() => {
        const visible = [...$('#phase2-auth-modal').querySelectorAll('input, select, button')].find(x => x.offsetParent !== null && !x.disabled);
        (visible || $('#phase2-auth-title'))?.focus?.();
    }, 30);
    if (!phase2Auth.configured) {
        $('#phase2-auth-config-note').textContent = 'Public browsing is open. To enable personal dashboards, the site owner must connect the Supabase project URL and publishable key.';
        phase2AuthMessage('You can explore InnoVault without an account. Account creation and personal dashboard access will work once Supabase Auth is configured.', 'error');
    } else {
        $('#phase2-auth-config-note').textContent = 'You can browse without signing in. A verified email account is needed only for your personal dashboard.';
        if (!phase2Auth.session && !$('#phase2-auth-message').textContent) phase2AuthMessage('Create an account or sign in when you are ready to open your personal dashboard.');
    }
}
function phase2CloseAuth() {
    $('#phase2-auth-modal').classList.add('hidden');
    if (phase2LastFocus && document.contains(phase2LastFocus)) phase2LastFocus.focus();
    phase2LastFocus = null;
}
function phase2SafeAuthError(error, fallback) {
    const message = String(error?.message || '').replace(/[\r\n\t]+/g, ' ').slice(0, 220);
    return message || fallback;
}
async function phase2SubmitAuth(event) {
    event.preventDefault();
    const client = phase2Auth.client;
    if (!client || !phase2Auth.configured) return phase2AuthMessage('Account service is not connected yet. You can still explore the public website.', 'error');
    if (phase2Auth.busy) return;
    const email = $('#phase2-auth-email').value.trim();
    const password = $('#phase2-auth-password').value;
    const newPassword = $('#phase2-auth-new-password').value;
    if (phase2Auth.mode !== 'update' && phase2Auth.mode !== 'reset' && (!email || !password)) return phase2AuthMessage('Enter your email and password.', 'error');
    if (phase2Auth.mode === 'signup' && password.length < 8) return phase2AuthMessage('Use a password with at least 8 characters.', 'error');
    if (phase2Auth.mode === 'signup' && !String($('#phase2-auth-name')?.value || '').trim()) return phase2AuthMessage('Enter your name so InnoVault can welcome you personally.', 'error');
    if (phase2Auth.mode === 'signup' && !['Student','Founder','Industry Professional'].includes($('#phase2-auth-role').value)) return phase2AuthMessage('Choose whether you are a student, startup founder or industry professional.', 'error');
    if (phase2Auth.mode === 'update' && newPassword.length < 8) return phase2AuthMessage('Use a new password with at least 8 characters.', 'error');
    phase2Auth.busy = true; phase2AuthMode(phase2Auth.mode); phase2AuthMessage('Connecting securely…');
    try {
        if (phase2Auth.mode === 'signup') {
            const fullName = String($('#phase2-auth-name')?.value || '').trim().slice(0, 80);
            const accountType = $('#phase2-auth-role').value;
            const { data, error } = await client.auth.signUp({
                email, password,
                options: {
                    emailRedirectTo: (window.location.origin + window.location.pathname),
                    data: {
                        ...(fullName ? { full_name: fullName, display_name: fullName } : {}),
                        account_type: accountType,
                        profile_type: accountType
                    }
                }
            });
            if (error) throw error;
            if (data.session && phase2HasVerifiedEmail(data.session)) {
                if (!phase2PreparePersonalWorkspace(data.session)) return;
                phase2Auth.session = data.session;
                phase2ApplyAccountPersona(data.session.user);
                phase2Auth.pendingVerificationEmail = '';
                phase2AuthMessage('Account created and email verified. Welcome to InnoVault.', 'success');
                phase2AuthMode('signin');
                phase2EnforceGate(true);
            } else {
                phase2Auth.pendingVerificationEmail = data.user?.email || email;
                phase2Auth.session = null;
                if (data.session) await client.auth.signOut({ scope: 'local' });
                phase2Auth.mode = 'signin';
                phase2AuthMode('signin');
                phase2AuthMessage('Account created. Check your inbox and verify your email before signing in. You can close this window and continue exploring the website meanwhile.', 'success');
            }
        } else if (phase2Auth.mode === 'signin') {
            const { data, error } = await client.auth.signInWithPassword({ email, password });
            if (error) throw error;
            if (!phase2HasVerifiedEmail(data.session || data.user)) {
                phase2Auth.pendingVerificationEmail = email;
                phase2Auth.session = null;
                await client.auth.signOut({ scope: 'local' });
                phase2Auth.mode = 'signin';
                phase2AuthMode('signin');
                phase2AuthMessage('Your email is not verified yet. Check your inbox or resend the verification email. You can keep exploring InnoVault without signing in.', 'error');
                return;
            }
            if (!phase2PreparePersonalWorkspace(data.session)) return;
            phase2Auth.session = data.session;
            phase2ApplyAccountPersona(data.user || data.session.user);
            phase2Auth.pendingVerificationEmail = '';
            phase2Auth.mode = 'signin';
            phase2AuthMessage('Signed in successfully. Your personal dashboard is ready.', 'success');
            phase2AuthMode('signin');
            phase2EnforceGate(true);
        } else if (phase2Auth.mode === 'reset') {
            const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: (window.location.origin + window.location.pathname) });
            if (error) throw error;
            phase2AuthMessage('If an account exists for that address, password-reset instructions will be sent. Check your inbox and spam folder.', 'success');
        } else if (phase2Auth.mode === 'update') {
            const { error } = await client.auth.updateUser({ password: newPassword });
            if (error) throw error;
            $('#phase2-auth-new-password').value = '';
            phase2Auth.mode = 'signin'; phase2AuthMode('signin');
            phase2AuthMessage('Password updated successfully.', 'success');
            phase2EnforceGate(true);
        }
    } catch (error) {
        const raw = String(error?.message || '').toLowerCase();
        let friendly = phase2SafeAuthError(error, 'Please try again.');
        if (raw.includes('user already registered') || raw.includes('already been registered')) friendly = 'This email already has an account. Choose Sign in instead.';
        else if (raw.includes('invalid login credentials')) friendly = 'Email or password is incorrect. Try again or reset your password.';
        else if (raw.includes('password')) friendly = 'Password does not meet the account security requirements. Use at least 8 characters.';
        else if (raw.includes('email not confirmed')) friendly = 'Please verify your email from your inbox, then sign in.';
        phase2AuthMessage(friendly, 'error');
    } finally {
        phase2Auth.busy = false; phase2AuthMode(phase2Auth.mode);
    }
}
async function phase2ResendVerification() {
    const client = phase2Auth.client;
    const email = String(phase2Auth.pendingVerificationEmail || $('#phase2-auth-email').value || '').trim();
    if (!client || !phase2Auth.configured) return phase2AuthMessage('Account service is not connected. You can still browse the website.', 'error');
    if (!email) return phase2AuthMessage('Enter your email address first, then request a verification email.', 'error');
    if (phase2Auth.busy) return;
    phase2Auth.busy = true;
    $('#phase2-auth-resend').disabled = true;
    phase2AuthMessage('Sending a new verification email…');
    try {
        const { error } = await client.auth.resend({
            type: 'signup',
            email,
            options: { emailRedirectTo: window.location.origin + window.location.pathname }
        });
        if (error) throw error;
        phase2Auth.pendingVerificationEmail = email;
        phase2AuthMessage('Verification email requested. Check your inbox and spam folder. Your public website access remains open.', 'success');
    } catch (error) {
        phase2AuthMessage(phase2SafeAuthError(error, 'Could not resend the verification email. Please try again later.'), 'error');
    } finally {
        phase2Auth.busy = false;
        $('#phase2-auth-resend').disabled = false;
        phase2AuthMode(phase2Auth.mode);
    }
}
async function phase2SignOut() {
    if (!phase2Auth.client || !phase2Auth.session || phase2Auth.busy) return;
    const oldUserId = phase2Auth.session.user?.id;
    phase2Auth.busy = true; phase2AuthMessage('Signing out…');
    try {
        const { error } = await phase2Auth.client.auth.signOut();
        if (error) throw error;
        phase2Auth.session = null;
        phase2Auth.mode = 'signin';
        phase2Auth.pendingVerificationEmail = '';
        phase2EnforceGate(false);
        if (ivDeactivateAccountStorage(oldUserId)) window.location.reload();
        phase2AuthMessage('You have signed out. You can keep exploring InnoVault without an account.', 'success');
    } catch (error) { phase2AuthMessage(phase2SafeAuthError(error, 'Could not sign out. Retry after checking your connection.'), 'error'); }
    finally { phase2Auth.busy = false; phase2AuthMode('signin'); }
}
function initPhase2Auth() {
    // Do not show the account dialog or block the site on first visit.
    document.body.classList.remove('iv-auth-required');
    $('#phase2-auth-modal').classList.add('hidden');
    const cfg = window.InnoVaultConfig && typeof window.InnoVaultConfig === 'object' ? window.InnoVaultConfig : {};
    const url = typeof cfg.supabaseUrl === 'string' ? cfg.supabaseUrl.trim() : '';
    const key = typeof cfg.supabasePublishableKey === 'string' ? cfg.supabasePublishableKey.trim() : '';
    const looksConfigured = /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(url) && key.length >= 20 && !/YOUR_|PLACEHOLDER/i.test(key);
    phase2Auth.configured = !!(looksConfigured && window.supabase && typeof window.supabase.createClient === 'function');
    if (phase2Auth.configured) {
        try {
            phase2Auth.client = window.supabase.createClient(url.replace(/\/$/, ''), key, {
                auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' }
            });
            phase2Auth.client.auth.getSession().then(async ({ data, error }) => {
                if (error) phase2AuthMessage('Could not restore your account session. You can continue browsing and sign in again for your dashboard.', 'error');
                const restored = data?.session || null;
                if (restored && phase2HasVerifiedEmail(restored)) {
                    if (!phase2PreparePersonalWorkspace(restored)) return;
                    phase2Auth.session = restored;
                    phase2ApplyAccountPersona(restored.user);
                    phase2Auth.pendingVerificationEmail = '';
                } else {
                    phase2Auth.session = null;
                    if (restored?.user?.email) phase2Auth.pendingVerificationEmail = restored.user.email;
                    if (restored) await phase2Auth.client.auth.signOut({ scope: 'local' });
                    // A stale account namespace must never remain active after an expired/missing session.
                    if (!restored && ivActiveAccountId && ivDeactivateAccountStorage(ivActiveAccountId)) {
                        window.location.reload();
                        return;
                    }
                }
                phase2Auth.mode = phase2Auth.session ? 'signin' : (phase2Auth.pendingVerificationEmail ? 'signin' : 'signup');
                phase2AuthAuthReady();
            }).catch(() => {
                phase2Auth.session = null;
                phase2AuthMessage('Could not restore your session. You can continue browsing and sign in again for your dashboard.', 'error');
                phase2AuthAuthReady();
            });
            phase2Auth.client.auth.onAuthStateChange((event, session) => {
                if (event === 'PASSWORD_RECOVERY') {
                    phase2Auth.session = session || null;
                    phase2Auth.mode = 'update';
                    phase2AuthMode('update');
                    $('#phase2-auth-modal').classList.remove('hidden');
                    phase2AuthMessage('Choose a new password for your account.');
                    return;
                }
                if (session && !phase2HasVerifiedEmail(session)) {
                    phase2Auth.pendingVerificationEmail = session.user?.email || phase2Auth.pendingVerificationEmail;
                    phase2Auth.session = null;
                    phase2Auth.mode = 'signin';
                    phase2AuthMode('signin');
                    // Unverified sign-ups do not get dashboard access; public browsing stays open.
                    phase2Auth.client.auth.signOut({ scope: 'local' }).catch(() => {});
                    return;
                }
                if (session && !phase2PreparePersonalWorkspace(session)) return;
                if (!session && phase2Auth.session?.user?.id) {
                    const oldId = phase2Auth.session.user.id;
                    phase2Auth.session = null;
                    phase2Auth.mode = 'signin';
                    phase2RefreshAccessUI();
                    if (ivDeactivateAccountStorage(oldId)) { window.location.reload(); return; }
                }
                phase2Auth.session = session || null;
                if (session) {
                    phase2ApplyAccountPersona(session.user);
                    phase2Auth.pendingVerificationEmail = '';
                }
                if (!session) phase2Auth.mode = 'signin';
                phase2AuthMode('signin');
                phase2EnforceGate(phase2CanAccess());
            });
        } catch {
            phase2Auth.configured = false; phase2Auth.client = null;
        }
    }
    if (!phase2Auth.configured) {
        if (ivActiveAccountId && ivDeactivateAccountStorage(ivActiveAccountId)) {
            window.location.reload();
            return;
        }
        $('#phase2-auth-config-note').textContent = 'The public website is open. Supabase Auth must be configured before users can create accounts or open personal dashboards.';
        phase2AuthMessage('You can explore all public sections without an account. Personal Dashboard will be available after the site owner connects Supabase Auth.', 'info');
    } else {
        $('#phase2-auth-config-note').textContent = 'You can explore without an account. Sign up or sign in to access your personal dashboard.';
        phase2AuthMessage('Browsing is free. Create a free account only when you want your personal dashboard.');
    }
    $('#phase2-account-btn').addEventListener('click', phase2OpenAuth);
    $('#phase2-auth-close').addEventListener('click', phase2CloseAuth);
    $('#phase2-auth-modal').addEventListener('click', e => {
        if (e.target === $('#phase2-auth-modal')) phase2CloseAuth();
    });
    $('#phase2-auth-form').addEventListener('submit', phase2SubmitAuth);
    $('#phase2-auth-toggle').addEventListener('click', () => {
        phase2Auth.mode = phase2Auth.mode === 'reset' ? 'signin' : phase2Auth.mode === 'signup' ? 'signin' : 'signup';
        phase2AuthMode(phase2Auth.mode); phase2AuthMessage('');
    });
    $('#phase2-auth-reset').addEventListener('click', () => { phase2AuthMode('reset'); phase2AuthMessage(''); });
    $('#phase2-auth-resend').addEventListener('click', phase2ResendVerification);
    $('#phase2-auth-signout').addEventListener('click', phase2SignOut);
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && !$('#phase2-auth-modal').classList.contains('hidden')) phase2CloseAuth();
    });
    phase2AuthMode(phase2Auth.configured ? 'signup' : 'signup');
    phase2RefreshAccessUI();
}
function phase2AuthAuthReady() {
    const allowed = phase2CanAccess();
    phase2AuthMode(allowed || phase2Auth.pendingVerificationEmail ? 'signin' : 'signup');
    phase2EnforceGate(allowed);
}


/* =====================================================================
   13. UPDATES 8–10 — LOCAL ACTION PLANS, TEAM ORGANIZATION, DASHBOARD
   These records are intentionally local-only until secure server migrations
   and authenticated cloud operations are configured and tested.
   ===================================================================== */
const IV_PLAN_KEY='innovault_action_plans_v1';
const IV_TEAM_KEY='innovault_local_teams_v1';
let ivPlans=[], ivTeams=[];
const ivId=()=>`iv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,9)}`;
const ivText=(v,max=500)=>String(v??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,max);
function ivLoad(key,fallback){try{const raw=localStorage.getItem(ivScopedStorageKey(key));return raw?JSON.parse(raw):fallback}catch{return fallback}}
function ivSave(key,value){try{localStorage.setItem(ivScopedStorageKey(key),JSON.stringify(value));return true}catch{toast('Could not save. Browser storage may be full or blocked; existing data was kept.',{icon:'fa-triangle-exclamation',color:'text-rose-300'});return false}}
function ivEsc(v){return esc(String(v??''))}
function ivPlanSteps(goal,type,context){
 const g=ivText(goal,180), c=ivText(context,1200);
 return [
  {title:'Define the outcome and success criteria',detail:`Write a one-sentence outcome for “${g}” and decide what evidence will show progress.`,priority:'High',duration:'30–60 min',skills:'Problem framing, clear writing',outcome:'A measurable goal and a baseline',status:'Not Started',dependsOn:'None'},
  {title:'Research the problem and existing options',detail:'Review reliable sources and note assumptions separately from verified evidence.',priority:'High',duration:'1–2 days',skills:'Research, critical thinking',outcome:'A short evidence and assumptions list',status:'Not Started',dependsOn:'Define the outcome'},
  {title:'Talk to 3–5 relevant people or users',detail:'Ask open questions about current behaviour and pain points; avoid leading questions.',priority:'High',duration:'2–4 days',skills:'Interviewing, listening',outcome:'Anonymized notes and recurring themes',status:'Not Started',dependsOn:'Research the problem'},
  {title:'Build the smallest useful test',detail:type.includes('Student')?'Create a small prototype, simulation, or proof of concept before expanding scope.':type.includes('Skill')?'Complete one small practical exercise that demonstrates the target skill.':'Design a low-cost experiment that can challenge the riskiest assumption.',priority:'Medium',duration:'2–5 days',skills:'Prototyping, iteration',outcome:'A testable prototype or experiment',status:'Not Started',dependsOn:'User evidence'},
  {title:'Review results and choose the next step',detail:c?`Use your context (“${c.slice(0,180)}${c.length>180?'…':''}”) to review blockers and update the plan.`:'Compare results with your success criteria, document what changed, and decide whether to iterate, pivot, or continue.',priority:'Medium',duration:'45–90 min',skills:'Analysis, prioritization',outcome:'A documented decision and next action',status:'Not Started',dependsOn:'Run the test'}
 ];
}
function ivNormalizePlanArray(input) {
 if(!Array.isArray(input)) return [];
 return input.filter(p=>p&&typeof p==='object'&&!Array.isArray(p)&&typeof p.goal==='string'&&Array.isArray(p.steps)).map(p=>({
  id:ivText(p.id,100)||ivId(),goal:ivText(p.goal,180),type:ivText(p.type,80)||'Personal goal',context:ivText(p.context,1200),createdAt:typeof p.createdAt==='string'?p.createdAt:new Date().toISOString(),
  steps:p.steps.filter(t=>t&&typeof t==='object'&&!Array.isArray(t)).map(t=>({title:ivText(t.title,180)||'Untitled step',detail:ivText(t.detail,700),priority:['High','Medium','Low'].includes(t.priority)?t.priority:'Medium',duration:ivText(t.duration,80),skills:ivText(t.skills,200),outcome:ivText(t.outcome,300),dependsOn:ivText(t.dependsOn,180),status:['Not Started','In Progress','Completed','Blocked'].includes(t.status)?t.status:'Not Started'}))
 })).filter(p=>p.goal);
}
function ivNormalizeTeamArray(input) {
 if(!Array.isArray(input)) return [];
 return input.filter(t=>t&&typeof t==='object'&&!Array.isArray(t)&&typeof t.name==='string').map(t=>({
  id:ivText(t.id,100)||ivId(),name:ivText(t.name,100),description:ivText(t.description,240),archived:!!t.archived,createdAt:typeof t.createdAt==='string'?t.createdAt:new Date().toISOString(),
  members:(Array.isArray(t.members)?t.members:[]).filter(m=>m&&typeof m==='object'&&!Array.isArray(m)).map(m=>({name:ivText(m.name,80)||'Member',role:['Owner','Admin','Editor','Viewer'].includes(m.role)?m.role:'Viewer'})),
  tasks:(Array.isArray(t.tasks)?t.tasks:[]).filter(x=>x&&typeof x==='object'&&!Array.isArray(x)&&typeof x.title==='string').map(x=>({id:ivText(x.id,100)||ivId(),title:ivText(x.title,180),assignee:ivText(x.assignee,80),due:/^\d{4}-\d{2}-\d{2}$/.test(String(x.due||''))?String(x.due):'',status:['Not Started','In Progress','Completed','Blocked'].includes(x.status)?x.status:'Not Started',createdAt:typeof x.createdAt==='string'?x.createdAt:new Date().toISOString(),comments:(Array.isArray(x.comments)?x.comments:[]).filter(c=>c&&typeof c==='object'&&!Array.isArray(c)&&typeof c.text==='string').map(c=>({text:ivText(c.text,500),author:ivText(c.author,80)||'Local user',date:typeof c.date==='string'?c.date:new Date().toISOString()}))}))
 })).filter(t=>t.name);
}
function ivRenderPlans(){
 const list=$('#iv-plan-list'),sum=$('#iv-plan-summary'); if(!list||!sum)return;
 const tasks=ivPlans.flatMap(p=>p.steps||[]),done=tasks.filter(t=>t.status==='Completed').length,blocked=tasks.filter(t=>t.status==='Blocked').length,pending=tasks.filter(t=>t.status==='Not Started').length,inProgress=tasks.filter(t=>t.status==='In Progress').length;
 const stats=[['Plans',ivPlans.length],['Total steps',tasks.length],['Completed',done],['Needs attention',blocked+pending]];
 sum.innerHTML=stats.map(([k,v])=>`<div class="iv-record"><p class="tool-note">${ivEsc(k)}</p><p class="text-2xl font-extrabold text-white mt-1">${v}</p></div>`).join('');
 if(!ivPlans.length){list.innerHTML='<div class="iv-record text-sm text-slate-300"><p class="font-bold text-white">Your first plan starts here</p><p class="mt-1">Enter a goal above to create a transparent starter plan. You can edit every task, duration, resource and outcome after it is created.</p></div>';return}
 list.innerHTML=ivPlans.map(p=>{const total=p.steps.length,completed=p.steps.filter(t=>t.status==='Completed').length,pct=total?Math.round(completed/total*100):0;return `<article class="iv-record space-y-3" data-plan-id="${ivEsc(p.id)}"><div class="flex flex-wrap items-start justify-between gap-3"><div class="min-w-0"><span class="text-xs uppercase tracking-wider text-indigo-300">${ivEsc(p.type)}</span><h4 class="text-lg font-extrabold text-white mt-1">${ivEsc(p.goal)}</h4><p class="tool-note mt-1">Created ${ivEsc(new Date(p.createdAt).toLocaleDateString())}</p></div><button type="button" class="text-rose-300 hover:text-rose-200 text-sm" data-iv-plan-delete="${ivEsc(p.id)}" aria-label="Delete plan">Delete plan</button></div><div class="iv-progress" role="progressbar" aria-label="Plan completion" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><span style="width:${pct}%"></span></div><p class="text-xs text-slate-300">${completed} of ${total} steps completed · ${pct}% · ${inProgress} in progress overall · ${blocked} blocked overall</p>${p.context?`<p class="text-sm text-slate-300">Current situation: ${ivEsc(p.context)}</p>`:''}<div class="grid gap-2">${p.steps.map((t,i)=>`<div class="rounded-xl border border-white/10 bg-slate-950/30 p-3"><div class="flex flex-wrap items-start justify-between gap-2"><div class="flex-1 min-w-0"><p class="font-bold text-white">${i+1}. ${ivEsc(t.title)}</p><p class="text-sm text-slate-300 mt-1">${ivEsc(t.detail)}</p></div><label class="sr-only" for="iv-plan-status-${ivEsc(p.id)}-${i}">Step ${i+1} status</label><select class="field !w-auto" id="iv-plan-status-${ivEsc(p.id)}-${i}" data-iv-plan-status="${ivEsc(p.id)}" data-step-index="${i}" aria-label="Status for ${ivEsc(t.title)}">${['Not Started','In Progress','Completed','Blocked'].map(st=>`<option${st===t.status?' selected':''}>${st}</option>`).join('')}</select></div><div class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400 mt-2"><span>Priority: ${ivEsc(t.priority)}</span><span>Duration: ${ivEsc(t.duration)}</span><span>Depends on: ${ivEsc(t.dependsOn||'None')}</span></div><p class="text-xs text-emerald-200 mt-1">Outcome: ${ivEsc(t.outcome)}</p><p class="text-xs text-slate-400">Skills/resources: ${ivEsc(t.skills)}</p><details class="iv-step-editor"><summary>Edit this step</summary><form class="grid gap-2 sm:grid-cols-2" data-iv-step-edit-form data-plan-id="${ivEsc(p.id)}" data-step-index="${i}"><div class="sm:col-span-2"><label class="tool-label" for="iv-step-title-${ivEsc(p.id)}-${i}">Step title</label><input class="field" id="iv-step-title-${ivEsc(p.id)}-${i}" name="title" maxlength="180" required value="${ivEsc(t.title)}"></div><div class="sm:col-span-2"><label class="tool-label" for="iv-step-detail-${ivEsc(p.id)}-${i}">Instructions / details</label><textarea class="field" id="iv-step-detail-${ivEsc(p.id)}-${i}" name="detail" maxlength="700" rows="2">${ivEsc(t.detail)}</textarea></div><div><label class="tool-label">Priority</label><select class="field" name="priority">${['High','Medium','Low'].map(v=>`<option${v===t.priority?' selected':''}>${v}</option>`).join('')}</select></div><div><label class="tool-label">Estimated duration</label><input class="field" name="duration" maxlength="80" value="${ivEsc(t.duration)}"></div><div><label class="tool-label">Required skills / resources</label><input class="field" name="skills" maxlength="200" value="${ivEsc(t.skills)}"></div><div><label class="tool-label">Depends on</label><input class="field" name="dependsOn" maxlength="180" value="${ivEsc(t.dependsOn||'None')}"></div><div class="sm:col-span-2"><label class="tool-label">Expected outcome</label><input class="field" name="outcome" maxlength="300" value="${ivEsc(t.outcome)}"></div><div class="sm:col-span-2"><button type="submit" class="bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-3 py-2 rounded-lg text-sm">Save step changes</button></div></form></details></div>`).join('')}</div><p class="text-xs text-indigo-200">Next recommended action: ${ivEsc((p.steps.find(t=>t.status!=='Completed'&&t.status!=='Blocked')||p.steps.find(t=>t.status==='Blocked')||p.steps[p.steps.length-1])?.title||'Review your goal')}</p></article>`}).join('');
}
function ivRenderTeams(){
 const list=$('#iv-team-list'),selector=$('#iv-team-task-team'),tasksBox=$('#iv-team-task-list');if(!list||!selector||!tasksBox)return;
 if(!ivTeams.length){list.innerHTML='<div class="iv-record text-sm text-slate-300">No team workspace yet. Create one to organize a project, member labels and tasks.</div>';selector.innerHTML='<option value="">Create a team first</option>';tasksBox.innerHTML='<p class="text-sm text-slate-400">Team tasks will appear here.</p>';return}
 list.innerHTML=ivTeams.map(t=>`<article class="iv-record space-y-3" data-team-id="${ivEsc(t.id)}"><div class="flex items-start justify-between gap-2"><div><h5 class="font-bold text-white">${ivEsc(t.name)}</h5><p class="text-sm text-slate-300 mt-1">${ivEsc(t.description||'No description added')}</p><p class="text-xs text-slate-400 mt-1">Purpose: ${ivEsc(t.purpose||'General collaboration')}${t.projectLabel?' · Related project: '+ivEsc(t.projectLabel):''}</p></div><button type="button" class="text-rose-300 text-xs" data-iv-team-delete="${ivEsc(t.id)}">Delete</button></div><p class="text-xs text-slate-400">${t.archived?'Archived':'Active'} · ${t.members.length} member label(s) · ${t.tasks.filter(x=>x.status==='Completed').length}/${t.tasks.length} tasks complete</p><div class="space-y-2">${t.members.map((m,i)=>`<div class="flex items-center gap-2"><span class="rounded-full bg-indigo-500/20 text-indigo-200 w-8 h-8 flex items-center justify-center text-xs font-bold" aria-hidden="true">${ivEsc((m.name||'?').slice(0,2).toUpperCase())}</span><span class="text-sm text-slate-200 flex-1">${ivEsc(m.name)}</span><select class="field !w-auto" data-iv-member-role="${ivEsc(t.id)}" data-member-index="${i}" aria-label="Role label for ${ivEsc(m.name)}">${['Owner','Admin','Editor','Viewer'].map(r=>`<option${r===m.role?' selected':''}>${r}</option>`).join('')}</select><button type="button" class="text-rose-300 text-xs" data-iv-member-delete="${ivEsc(t.id)}" data-member-index="${i}" aria-label="Remove member label">×</button></div>`).join('')}</div><form class="flex flex-wrap gap-2" data-iv-member-form="${ivEsc(t.id)}"><input class="field flex-1" name="member" maxlength="80" required placeholder="Add member name/label" aria-label="New member label"><select class="field !w-auto" name="role" aria-label="New member role"><option>Editor</option><option>Viewer</option><option>Admin</option></select><button class="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm" type="submit">Add label</button></form><button type="button" class="text-xs text-slate-300 underline" data-iv-team-archive="${ivEsc(t.id)}">${t.archived?'Unarchive workspace':'Archive workspace'}</button></article>`).join('');
 const previous=selector.value;selector.innerHTML=ivTeams.map(t=>`<option value="${ivEsc(t.id)}">${ivEsc(t.name)}${t.archived?' (archived)':''}</option>`).join('');if(ivTeams.some(t=>t.id===previous))selector.value=previous;
 const team=ivTeams.find(t=>t.id===selector.value)||ivTeams[0];if(team){selector.value=team.id;tasksBox.innerHTML=team.tasks.length?team.tasks.map(task=>{const overdue=task.due&&task.due<today()&&task.status!=='Completed';const comments=Array.isArray(task.comments)?task.comments:[];return `<article class="iv-record ${overdue?'iv-overdue':''}"><div class="flex items-start justify-between gap-2"><div><p class="font-bold text-white">${ivEsc(task.title)}</p><p class="text-xs ${overdue?'text-rose-200':'text-slate-400'} mt-1">Assignee: ${ivEsc(task.assignee||'Unassigned')} · Due: ${ivEsc(task.due||'Not set')}${overdue?' · Overdue':''}</p></div><button type="button" class="text-rose-300 text-xs" data-iv-task-delete="${ivEsc(team.id)}" data-task-id="${ivEsc(task.id)}">Delete</button></div><div class="mt-2"><label class="tool-label" for="iv-status-${ivEsc(task.id)}">Status</label><select class="field" id="iv-status-${ivEsc(task.id)}" data-iv-task-status="${ivEsc(team.id)}" data-task-id="${ivEsc(task.id)}">${['Not Started','In Progress','Completed','Blocked'].map(st=>`<option${st===task.status?' selected':''}>${st}</option>`).join('')}</select></div><div class="mt-3 space-y-2"><p class="tool-note font-bold">Task notes / comments (${comments.length})</p>${comments.map(c=>`<p class="iv-comment"><span class="font-bold text-indigo-200">${ivEsc(c.author||'Local user')}</span> · ${ivEsc(c.date?new Date(c.date).toLocaleDateString():'')}<br>${ivEsc(c.text)}</p>`).join('')||'<p class="text-xs text-slate-500">No comments yet. Add a decision or progress note below.</p>'}<form class="flex flex-wrap gap-2 mt-2" data-iv-comment-form data-team-id="${ivEsc(team.id)}" data-task-id="${ivEsc(task.id)}"><label class="sr-only" for="iv-comment-${ivEsc(task.id)}">Add a comment to ${ivEsc(task.title)}</label><input class="field flex-1" id="iv-comment-${ivEsc(task.id)}" name="comment" maxlength="500" required placeholder="Add a short progress note…"><button type="submit" class="bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg px-3 py-2 text-xs font-bold">Add note</button></form></div></article>`}).join(''):'<p class="text-sm text-slate-400">No tasks for this team yet. Add a task to begin tracking work.</p>'}
}
function ivDashboardName() {
 const user = phase2Auth?.session?.user || {};
 const meta = user.user_metadata && typeof user.user_metadata === 'object' ? user.user_metadata : {};
 const preferred = String(meta.full_name || meta.display_name || meta.name || '').trim();
 if (preferred) return preferred.slice(0,80);
 const localName = String(document.getElementById('iv-dashboard-name')?.value || '').trim();
 if (localName) return localName.slice(0,80);
 const email = String(user.email || '').split('@')[0].replace(/[._-]+/g,' ').trim();
 return email ? email.replace(/\b\w/g, ch => ch.toUpperCase()).slice(0,80) : 'there';
}
function ivDashboardDateLabel() {
 const now = new Date(), hour = now.getHours();
 const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
 const date = now.toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
 return `${greeting} · ${date}`;
}
function ivDashboardActivityDate(value) {
 const d = new Date(value || '');
 return Number.isFinite(d.getTime()) ? d.toLocaleDateString('en-IN',{day:'numeric',month:'short'}) : 'Date not recorded';
}
function ivRenderDashboard(){
 const stats=$('#iv-dashboard-stats'),next=$('#iv-dashboard-next'),snap=$('#iv-dashboard-snapshot');
 if(!stats||!next||!snap||!phase2CanAccess())return;
 const user=phase2Auth?.session?.user||{}, name=ivDashboardName();
 const greeting=$('#iv-dashboard-greeting'),dateEl=$('#iv-dashboard-date'),account=$('#iv-dashboard-account'),avatar=$('#iv-dashboard-avatar'),nameInput=$('#iv-dashboard-name');
 if(greeting)greeting.textContent=name==='there'?'Welcome to InnoVault!':`Welcome back, ${name}!`;
 if(dateEl)dateEl.textContent=ivDashboardDateLabel();
 if(account)account.textContent=user.email?`Signed in as ${user.email} · Your account's browser workspace`:'Signed-in personal workspace';
 if(avatar)avatar.textContent=(name==='there'?'IV':name.split(/\s+/).slice(0,2).map(x=>x.charAt(0)).join('').toUpperCase());
 if(nameInput && document.activeElement!==nameInput)nameInput.value=(user.user_metadata?.full_name||user.user_metadata?.display_name||'');

 const projects=Array.isArray(toolData.projects)?toolData.projects:[];
 const ideasList=Array.isArray(ideas)?ideas.filter(x=>!x.sample):[];
 const opportunities=Array.isArray(toolData.opportunities)?toolData.opportunities:[];
 const planTasks=ivPlans.flatMap(p=>(p.steps||[]).map(t=>({...t,planGoal:p.goal,source:'Action plan'})));
 const teamTasks=ivTeams.flatMap(t=>(t.tasks||[]).map(x=>({...x,team:t.name,source:'Personal task board'})));
 const ideaTasks=ideasList.flatMap(i=>{
  const rows=[];
  const visit=items=>(Array.isArray(items)?items:[]).forEach(t=>{if(!t||typeof t!=='object')return;rows.push({...t,idea:i.title,source:'Idea checklist'});if(Array.isArray(t.children))visit(t.children)});
  visit(i.checklist);return rows;
 });
 const allTasks=[...planTasks,...teamTasks,...ideaTasks];
 const completedTasks=allTasks.filter(t=>t.status==='Completed'||t.done===true).length;
 const pendingTasks=allTasks.filter(t=>!(t.status==='Completed'||t.done===true)).length;
 const blockedTasks=allTasks.filter(t=>t.status==='Blocked').length;
 const progress=allTasks.length?Math.round(completedTasks/allTasks.length*100):0;
 const activeProjects=projects.filter(p=>p.status==='In Progress'||p.status==='Planning').length;
 const completedProjects=projects.filter(p=>p.status==='Completed').length;
 const homeGreeting=$('#iv-home-welcome-greeting'),homeSubtitle=$('#iv-home-welcome-subtitle');
 const homeProjects=$('#iv-home-welcome-projects'),homeActions=$('#iv-home-welcome-actions'),homeIdeas=$('#iv-home-welcome-ideas');
 if(homeGreeting)homeGreeting.textContent=name==='there'?'Welcome to InnoVault!':`Welcome back, ${name}!`;
 if(homeSubtitle)homeSubtitle.textContent=`${ivDashboardDateLabel()} · Your personal progress, all in one place.`;
 if(homeProjects)homeProjects.textContent=String(activeProjects);
 if(homeActions)homeActions.textContent=String(pendingTasks);
 if(homeIdeas)homeIdeas.textContent=String(ideasList.length);
 const researchCount=(toolData.research||[]).length+(toolData.validationWorkspaces||[]).length+(toolData.interviews||[]).length+(toolData.competitors||[]).length+(toolData.assumptions||[]).length;
 const skills=Object.values(toolData.skillProgress||{});
 const skillLearning=skills.filter(x=>x==='Learning').length, skillLearned=skills.filter(x=>x==='Learned').length;
 const actualExpenses=(toolData.budgetExpenses||[]).reduce((sum,x)=>sum+(Number(x.actualAmount)||0),0);
 const values=[
  ['Active projects',activeProjects,'fa-diagram-project','text-indigo-200'],
  ['Projects completed',completedProjects,'fa-circle-check','text-emerald-200'],
  ['Startup ideas',ideasList.length,'fa-lightbulb','text-amber-200'],
  ['Opportunities tracked',opportunities.length,'fa-compass','text-cyan-200'],
  ['Action plans',ivPlans.length,'fa-list-check','text-pink-200'],
  ['Pending actions',pendingTasks,'fa-hourglass-half','text-orange-200'],
  ['Research records',researchCount,'fa-magnifying-glass-chart','text-violet-200'],
  ['Skills learned',skillLearned,'fa-graduation-cap','text-emerald-200']
 ];
 stats.innerHTML=values.map(([label,value,icon,color])=>`<article class="iv-dashboard-stat"><div class="flex items-center justify-between gap-2"><p>${ivEsc(label)}</p><i class="fa-solid ${icon} ${color}" aria-hidden="true"></i></div><p class="iv-dashboard-stat-value">${value}</p></article>`).join('');

 const progressLabel=$('#iv-dashboard-progress-label'),progressBar=$('#iv-dashboard-progress-bar'),progressTrack=$('#iv-dashboard-progress'),progressCount=$('#iv-dashboard-progress-count'),openCount=$('#iv-dashboard-open-count');
 if(progressLabel)progressLabel.textContent=allTasks.length?`${progress}%`:'—';
 if(progressBar)progressBar.style.width=`${progress}%`;
 if(progressTrack)progressTrack.setAttribute('aria-valuenow',String(progress));
 if(progressCount)progressCount.textContent=allTasks.length?`${completedTasks} of ${allTasks.length} trackable tasks completed`:'No trackable tasks yet';
 if(openCount)openCount.textContent=allTasks.length?`${pendingTasks} remaining · ${blockedTasks} blocked`:'Add a project or action plan to begin.';

 const snapshot=[
  ['Saved budgets',(toolData.budgets||[]).length],
  ['Industry challenges',(toolData.challenges||[]).length],
  ['Learning in progress',skillLearning],
  ['Personal task boards',ivTeams.length],
  ['Tasks completed',completedTasks],
  ['Actual expenses recorded',`₹${Math.round(actualExpenses).toLocaleString('en-IN')}`]
 ];
 snap.innerHTML=snapshot.map(([label,value])=>`<div class="iv-dashboard-mini"><p>${ivEsc(label)}</p><strong>${ivEsc(value)}</strong></div>`).join('');

 const projectBox=$('#iv-dashboard-projects');
 if(projectBox){
  const sorted=[...projects].sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||''))).slice(0,4);
  projectBox.innerHTML=sorted.length?sorted.map(p=>`<div class="iv-dashboard-row"><div class="min-w-0"><p class="font-bold text-white truncate">${ivEsc(p.title)}</p><p class="text-xs text-slate-400 mt-1">${ivEsc(p.category)} · ${ivEsc(p.status)}</p></div><span class="tool-pill">${ivEsc(p.status)}</span></div>`).join(''):'<div class="iv-dashboard-empty">No project yet. Add your first project and it will appear here.</div>';
 }

 const todayKey=today();
 const deadlineItems=[];
 projects.forEach(p=>{if(p.deadline&&p.status!=='Completed')deadlineItems.push({title:p.title,date:p.deadline,type:'Project',status:p.status})});
 opportunities.forEach(o=>{if(o.deadline&&!['Closed','Rejected','Selected'].includes(o.status))deadlineItems.push({title:o.title,date:o.deadline,type:o.category||'Opportunity',status:o.status})});
 (toolData.challenges||[]).forEach(c=>{if(c.deadline&&!['Closed','Submitted'].includes(c.status))deadlineItems.push({title:c.title,date:c.deadline,type:'Challenge',status:c.status})});
 teamTasks.forEach(t=>{if(t.due&&t.status!=='Completed')deadlineItems.push({title:t.title,date:t.due,type:t.team||'Task',status:t.status})});
 ideaTasks.forEach(t=>{if(t.due&&!t.done)deadlineItems.push({title:t.text||t.title||'Idea checklist task',date:t.due,type:t.idea||'Idea checklist',status:'Open'})});
 const upcoming=deadlineItems.filter(x=>x.date>=todayKey||((new Date(todayKey)-new Date(x.date))/86400000)<=7).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,5);
 const deadlineBox=$('#iv-dashboard-deadlines');
 if(deadlineBox)deadlineBox.innerHTML=upcoming.length?upcoming.map(x=>{const days=Math.round((new Date(x.date+'T00:00:00')-new Date(todayKey+'T00:00:00'))/86400000);const due=days<0?`${Math.abs(days)} day(s) overdue`:days===0?'Due today':`In ${days} day(s)`;return `<div class="iv-dashboard-row"><div class="min-w-0"><p class="font-bold text-white">${ivEsc(x.title)}</p><p class="text-xs text-slate-400 mt-1">${ivEsc(x.type)} · ${ivDashboardActivityDate(x.date)}</p></div><span class="tool-pill ${days<0?'iv-deadline-late':''}">${ivEsc(due)}</span></div>`}).join(''):'<div class="iv-dashboard-empty">No upcoming deadlines recorded. Add a due date to a project, opportunity or task to see it here.</div>';

 const suggested=[];
 const firstPending=planTasks.find(t=>t.status==='In Progress'||t.status==='Blocked'||t.status==='Not Started');
 if(firstPending)suggested.push({title:firstPending.title,detail:`${firstPending.status} · ${firstPending.planGoal||'Action plan'}`,tab:'action-planner'});
 const unfinishedProject=projects.find(p=>p.status==='In Progress'||p.status==='Planning');
 if(unfinishedProject)suggested.push({title:`Continue ${unfinishedProject.title}`,detail:`Project status: ${unfinishedProject.status}`,tab:'projects'});
 const nextOpportunity=opportunities.filter(o=>o.deadline&&o.deadline>=todayKey&&!['Closed','Rejected','Selected'].includes(o.status)).sort((a,b)=>a.deadline.localeCompare(b.deadline))[0];
 if(nextOpportunity)suggested.push({title:`Review ${nextOpportunity.title}`,detail:`Deadline: ${ivDashboardActivityDate(nextOpportunity.deadline)}`,tab:'opportunities'});
 if(!suggested.length){suggested.push({title:'Start your first project',detail:'Turn an idea into a small, trackable project.',tab:'projects'},{title:'Create a practical action plan',detail:'Break your goal into manageable next steps.',tab:'action-planner'});}
 next.innerHTML=suggested.slice(0,4).map(x=>`<button type="button" class="iv-dashboard-action" data-tool-tab="${x.tab}"><span class="text-left min-w-0"><strong>${ivEsc(x.title)}</strong><small>${ivEsc(x.detail)}</small></span><i class="fa-solid fa-arrow-right text-amber-200" aria-hidden="true"></i></button>`).join('');

 const activity=[];
 ideasList.forEach(x=>activity.push({title:x.title,type:'Startup idea',date:x.updatedAt}));
 projects.forEach(x=>activity.push({title:x.title,type:'Project',date:x.createdAt}));
 opportunities.forEach(x=>activity.push({title:x.title,type:'Opportunity',date:x.createdAt}));
 (toolData.challenges||[]).forEach(x=>activity.push({title:x.title,type:'Industry challenge',date:x.createdAt}));
 (toolData.research||[]).forEach(x=>activity.push({title:x.title,type:'Research note',date:x.createdAt}));
 (toolData.validationWorkspaces||[]).forEach(x=>activity.push({title:x.title,type:'Validation workspace',date:x.updatedAt||x.createdAt}));
 (toolData.budgets||[]).forEach(x=>activity.push({title:x.title,type:'Budget',date:x.createdAt}));
 ivPlans.forEach(x=>activity.push({title:x.goal,type:'Action plan',date:x.createdAt}));
 teamTasks.forEach(x=>activity.push({title:x.title,type:'Task',date:x.createdAt}));
 activity.sort((a,b)=>new Date(b.date||0)-new Date(a.date||0));
 const activityBox=$('#iv-dashboard-activity');
 if(activityBox)activityBox.innerHTML=activity.length?activity.slice(0,5).map(x=>`<div class="iv-dashboard-row"><div class="min-w-0"><p class="font-bold text-white">${ivEsc(x.title)}</p><p class="text-xs text-slate-400 mt-1">${ivEsc(x.type)}</p></div><span class="text-xs text-slate-400 shrink-0">${ivEsc(ivDashboardActivityDate(x.date))}</span></div>`).join(''):'<div class="iv-dashboard-empty">Your saved projects, ideas and plans will appear here as you use InnoVault.</div>';
}
function ivRenderAll(){ivRenderPlans();ivRenderTeams();ivRenderDashboard()}
function ivInitUpdates(){
 $('#iv-dashboard-profile-form')?.addEventListener('submit', async e=>{
  e.preventDefault();
  const input=$('#iv-dashboard-name'),button=$('#iv-dashboard-name-save'),status=$('#iv-dashboard-profile-status');
  const displayName=ivText(input?.value,80);
  if(!displayName){if(status)status.textContent='Please enter a name first.';input?.focus();return;}
  if(!phase2Auth?.client||!phase2CanAccess()){if(status)status.textContent='Sign in to update your account name.';return;}
  if(button?.disabled)return;
  if(button)button.disabled=true;if(status)status.textContent='Saving your account name…';
  try{
   const current=phase2Auth.session?.user||{};
   const metadata={...(current.user_metadata||{}),full_name:displayName,display_name:displayName};
   const {data,error}=await phase2Auth.client.auth.updateUser({data:metadata});
   if(error)throw error;
   if(data?.user&&phase2Auth.session)phase2Auth.session={...phase2Auth.session,user:data.user};
   if(status)status.textContent='Your name is saved to your InnoVault account.';
   ivRenderDashboard();toast('Welcome name updated.');
  }catch(err){if(status)status.textContent=String(err?.message||'Could not update your name. Please try again.').slice(0,220);}
  finally{if(button)button.disabled=false;}
 });
 ivPlans=ivLoad(IV_PLAN_KEY,[]);if(!Array.isArray(ivPlans))ivPlans=[];
 ivPlans=ivPlans.filter(p=>p&&typeof p==='object'&&!Array.isArray(p)&&typeof p.goal==='string'&&Array.isArray(p.steps)).map(p=>({...p,id:ivText(p.id,100)||ivId(),goal:ivText(p.goal,180),type:ivText(p.type,80)||'Personal goal',context:ivText(p.context,1200),createdAt:typeof p.createdAt==='string'?p.createdAt:new Date().toISOString(),steps:p.steps.filter(t=>t&&typeof t==='object').map(t=>({title:ivText(t.title,180)||'Untitled step',detail:ivText(t.detail,700),priority:['High','Medium','Low'].includes(t.priority)?t.priority:'Medium',duration:ivText(t.duration,80),skills:ivText(t.skills,200),outcome:ivText(t.outcome,300),dependsOn:ivText(t.dependsOn,180),status:['Not Started','In Progress','Completed','Blocked'].includes(t.status)?t.status:'Not Started'}))}));
 ivTeams=ivLoad(IV_TEAM_KEY,[]);if(!Array.isArray(ivTeams))ivTeams=[];
 ivTeams=ivTeams.filter(t=>t&&typeof t==='object'&&!Array.isArray(t)&&typeof t.name==='string').map(t=>({...t,id:ivText(t.id,100)||ivId(),name:ivText(t.name,100),description:ivText(t.description,240),purpose:ivText(t.purpose,80)||'General collaboration',projectLabel:ivText(t.projectLabel,180),archived:!!t.archived,members:(Array.isArray(t.members)?t.members:[]).filter(m=>m&&typeof m==='object').map(m=>({name:ivText(m.name,80)||'Member',role:['Owner','Admin','Editor','Viewer'].includes(m.role)?m.role:'Viewer'})),tasks:(Array.isArray(t.tasks)?t.tasks:[]).filter(x=>x&&typeof x==='object'&&typeof x.title==='string').map(x=>({id:ivText(x.id,100)||ivId(),title:ivText(x.title,180),assignee:ivText(x.assignee,80),due:ivText(x.due,20),status:['Not Started','In Progress','Completed','Blocked'].includes(x.status)?x.status:'Not Started',comments:(Array.isArray(x.comments)?x.comments:[]).filter(c=>c&&typeof c==='object'&&typeof c.text==='string').map(c=>({text:ivText(c.text,500),author:ivText(c.author,80)||'Local user',date:typeof c.date==='string'?c.date:new Date().toISOString()})).slice(0,100),createdAt:typeof x.createdAt==='string'?x.createdAt:new Date().toISOString()}))}));
 $('#tp-image')?.addEventListener('input',()=>{if($('#tp-image-data'))$('#tp-image-data').value='';ivSetProjectImagePreview($('#tp-image').value)});
 $('#tp-image-file')?.addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;const status=$('#tp-message');if(status)status.textContent='Compressing image…';try{const data=await ivCompressProjectImage(file);$('#tp-image-data').value=data;$('#tp-image').value='';ivSetProjectImagePreview(data);if(status)status.textContent='Image ready. Save the project to keep it in this browser.';}catch(err){e.target.value='';if(status)status.textContent=err.message||'Could not process that image.';toast(err.message||'Could not process that image.',{icon:'fa-triangle-exclamation',color:'text-rose-300'});}});
 $('#tp-image-clear')?.addEventListener('click',()=>{if($('#tp-image'))$('#tp-image').value='';if($('#tp-image-data'))$('#tp-image-data').value='';if($('#tp-image-file'))$('#tp-image-file').value='';ivSetProjectImagePreview('');if($('#tp-message'))$('#tp-message').textContent='Project image removed from this draft. Save the project to apply the change.';});
 const showImageFallback=img=>{if(!img||img.dataset.ivFallbackHandled||!img.getAttribute('src'))return;img.dataset.ivFallbackHandled='1';const host=img.parentElement;if(!host)return;img.style.display='none';host.classList.add('iv-image-fallback-host');const note=document.createElement('span');note.className='iv-image-fallback-note';note.textContent='Visual preview temporarily unavailable';host.appendChild(note)};
 document.querySelectorAll('.iv-showcase-img img,.iv-hero-photo img,.iv-category-visual img').forEach(img=>{img.addEventListener('error',()=>showImageFallback(img),{once:true});if(img.complete&&img.naturalWidth===0)showImageFallback(img)});
 const previewVideo=document.querySelector('.iv-video-card video');previewVideo?.addEventListener('error',()=>{const msg=$('#iv-video-fallback');if(msg)msg.hidden=false});
 const lightbox=$('#iv-image-lightbox'),lightboxPhoto=$('#iv-image-lightbox-photo'),lightboxCaption=$('#iv-image-lightbox-caption');
 document.addEventListener('click',e=>{const image=e.target.closest('.iv-showcase-img img,.iv-hero-photo img,.iv-category-visual img');if(!image||!image.currentSrc&&!image.src||!lightbox||typeof lightbox.showModal!=='function')return;lightboxPhoto.src=image.currentSrc||image.src;lightboxPhoto.alt=image.alt||'Expanded inspiration image';lightboxCaption.textContent=image.alt||'Image preview';lightbox.showModal();});
 $('#iv-image-lightbox-close')?.addEventListener('click',()=>lightbox?.close());
 $('#iv-image-lightbox')?.addEventListener('click',e=>{if(e.target===lightbox)lightbox.close()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&lightbox?.open)lightbox.close()});
 $('#iv-plan-form')?.addEventListener('submit',e=>{e.preventDefault();const goal=ivText($('#iv-plan-goal').value,180);if(!goal)return;const plan={id:ivId(),goal,type:$('#iv-plan-type').value,context:ivText($('#iv-plan-context').value,1200),createdAt:new Date().toISOString(),steps:ivPlanSteps(goal,$('#iv-plan-type').value,$('#iv-plan-context').value)};ivPlans.unshift(plan);if(ivSave(IV_PLAN_KEY,ivPlans)){e.target.reset();ivRenderAll();toast('Starter action plan created. Review and customize the suggested steps.')}else{ivPlans=ivPlans.filter(x=>x.id!==plan.id)}})
 $('#iv-plan-list')?.addEventListener('change',e=>{const id=e.target.dataset.ivPlanStatus;if(!id)return;const p=ivPlans.find(x=>x.id===id),i=Number(e.target.dataset.stepIndex);if(!p||!p.steps[i])return;const old=p.steps[i].status;p.steps[i].status=e.target.value;if(!ivSave(IV_PLAN_KEY,ivPlans)){p.steps[i].status=old;e.target.value=old}ivRenderAll()});
 $('#iv-plan-list')?.addEventListener('click',e=>{const b=e.target.closest('[data-iv-plan-delete]');if(!b)return;const id=b.dataset.ivPlanDelete;if(!confirm('Delete this action plan from this browser?'))return;const old=ivPlans;ivPlans=ivPlans.filter(p=>p.id!==id);if(!ivSave(IV_PLAN_KEY,ivPlans))ivPlans=old;ivRenderAll()});
 $('#iv-plan-list')?.addEventListener('submit',e=>{const form=e.target.closest('[data-iv-step-edit-form]');if(!form)return;e.preventDefault();const p=ivPlans.find(x=>x.id===form.dataset.planId),i=Number(form.dataset.stepIndex),step=p?.steps[i];if(!step)return;const fd=new FormData(form),before={...step};step.title=ivText(fd.get('title'),180);step.detail=ivText(fd.get('detail'),700);step.priority=['High','Medium','Low'].includes(fd.get('priority'))?fd.get('priority'):'Medium';step.duration=ivText(fd.get('duration'),80);step.skills=ivText(fd.get('skills'),200);step.dependsOn=ivText(fd.get('dependsOn'),180)||'None';step.outcome=ivText(fd.get('outcome'),300);if(!step.title){Object.assign(step,before);toast('Please enter a step title.');return}if(ivSave(IV_PLAN_KEY,ivPlans)){ivRenderAll();toast('Action-plan step updated in this browser.')}else Object.assign(step,before)});
 $('#iv-plan-export')?.addEventListener('click',()=>downloadJsonFile({app:'InnoVault',kind:'action-plans',version:1,exportedAt:new Date().toISOString(),plans:ivPlans},'InnoVault_Action_Plans.json'));
 $('#iv-team-form')?.addEventListener('submit',e=>{e.preventDefault();const name=ivText($('#iv-team-name').value,100);if(!name)return;const t={id:ivId(),name,description:ivText($('#iv-team-desc').value,240),purpose:ivText($('#iv-team-purpose')?.value||'General collaboration',80),projectLabel:ivText($('#iv-team-project')?.value||'',180),createdAt:new Date().toISOString(),archived:false,members:[{name:'Workspace owner',role:'Owner'}],tasks:[]};ivTeams.unshift(t);if(ivSave(IV_TEAM_KEY,ivTeams)){e.target.reset();ivRenderAll();toast('Local team workspace created. No invitations were sent.')}else{ivTeams=ivTeams.filter(x=>x.id!==t.id)}});
 $('#iv-team-task-form')?.addEventListener('submit',e=>{e.preventDefault();const id=$('#iv-team-task-team').value,t=ivTeams.find(x=>x.id===id),title=ivText($('#iv-team-task-title').value,180);if(!t||!title)return;const task={id:ivId(),title,assignee:ivText($('#iv-team-task-owner').value,80),due:$('#iv-team-task-due').value,status:'Not Started',comments:[],createdAt:new Date().toISOString()};t.tasks.unshift(task);if(ivSave(IV_TEAM_KEY,ivTeams)){e.target.reset();ivRenderAll();toast('Task added to the local team board.')}else{t.tasks=t.tasks.filter(x=>x.id!==task.id)}});
 $('#iv-team-task-team')?.addEventListener('change',ivRenderTeams);
 document.addEventListener('submit',e=>{const form=e.target.closest('[data-iv-comment-form]');if(!form)return;e.preventDefault();const team=ivTeams.find(t=>t.id===form.dataset.teamId),task=team?.tasks.find(t=>t.id===form.dataset.taskId),fd=new FormData(form),txt=ivText(fd.get('comment'),500);if(!team||!task||!txt)return;task.comments=Array.isArray(task.comments)?task.comments:[];task.comments.push({text:txt,author:'Local user',date:new Date().toISOString()});if(task.comments.length>100)task.comments=task.comments.slice(-100);if(ivSave(IV_TEAM_KEY,ivTeams)){ivRenderAll();toast('Local task note saved.')}else task.comments.pop()});
 $('#iv-team-list')?.addEventListener('submit',e=>{const form=e.target.closest('[data-iv-member-form]');if(!form)return;e.preventDefault();const t=ivTeams.find(x=>x.id===form.dataset.ivMemberForm),fd=new FormData(form),name=ivText(fd.get('member'),80),role=String(fd.get('role')||'Editor');if(!t||!name)return;const member={name,role:['Admin','Editor','Viewer'].includes(role)?role:'Editor'};t.members.push(member);if(ivSave(IV_TEAM_KEY,ivTeams))ivRenderAll();else{t.members=t.members.filter((m,i)=>!(i===t.members.length-1&&m===member))}});
 document.addEventListener('click',e=>{const delTeam=e.target.closest('[data-iv-team-delete]'),arch=e.target.closest('[data-iv-team-archive]'),delMember=e.target.closest('[data-iv-member-delete]'),delTask=e.target.closest('[data-iv-task-delete]');if(delTeam){if(!confirm('Delete this local team and its tasks?'))return;const old=ivTeams;ivTeams=ivTeams.filter(t=>t.id!==delTeam.dataset.ivTeamDelete);if(!ivSave(IV_TEAM_KEY,ivTeams))ivTeams=old;ivRenderAll()}else if(arch){const t=ivTeams.find(x=>x.id===arch.dataset.ivTeamArchive);if(t){t.archived=!t.archived;if(!ivSave(IV_TEAM_KEY,ivTeams))t.archived=!t.archived;ivRenderAll()}}else if(delMember){const t=ivTeams.find(x=>x.id===delMember.dataset.ivMemberDelete),i=Number(delMember.dataset.memberIndex);if(!t||t.members[i]?.role==='Owner')return toast('The owner label cannot be removed.');const old=t.members.splice(i,1);if(!ivSave(IV_TEAM_KEY,ivTeams))t.members.splice(i,0,...old);ivRenderAll()}else if(delTask){const t=ivTeams.find(x=>x.id===delTask.dataset.ivTaskDelete);if(!t)return;const old=t.tasks;t.tasks=t.tasks.filter(x=>x.id!==delTask.dataset.taskId);if(!ivSave(IV_TEAM_KEY,ivTeams))t.tasks=old;ivRenderAll()}});
 document.addEventListener('change',e=>{if(e.target.matches('[data-iv-member-role]')){const t=ivTeams.find(x=>x.id===e.target.dataset.ivMemberRole),i=Number(e.target.dataset.memberIndex);if(!t||!t.members[i])return;if(t.members[i].role==='Owner'){e.target.value='Owner';return}const old=t.members[i].role;t.members[i].role=e.target.value;if(!ivSave(IV_TEAM_KEY,ivTeams)){t.members[i].role=old;e.target.value=old}}else if(e.target.matches('[data-iv-task-status]')){const t=ivTeams.find(x=>x.id===e.target.dataset.ivTaskStatus),task=t?.tasks.find(x=>x.id===e.target.dataset.taskId);if(!task)return;const old=task.status;task.status=e.target.value;if(!ivSave(IV_TEAM_KEY,ivTeams)){task.status=old;e.target.value=old}ivRenderAll()}});
 document.querySelectorAll('[data-iv-open-tab]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.ivOpenTab==='dashboard'&&!phase2CanAccess()){phase2RequestDashboardAccess();return;}showView('tools');setActiveToolTab(b.dataset.ivOpenTab);const target=document.getElementById('tools-tabs');if(target)target.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'})}));
 document.querySelectorAll('[data-iv-showcase-filter]').forEach(b=>b.addEventListener('click',()=>{const topic=b.dataset.ivShowcaseFilter;document.querySelectorAll('[data-iv-showcase-filter]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));document.querySelectorAll('#iv-showcase-grid [data-iv-topic]').forEach(card=>{card.hidden=topic!=='all'&&card.dataset.ivTopic!==topic})}));
 document.querySelectorAll('[data-iv-prefill-industry]').forEach(b=>b.addEventListener('click',()=>{const el=$('#tc-industry');if(el){el.value=b.dataset.ivPrefillIndustry;el.dispatchEvent(new Event('change',{bubbles:true}));}const form=$('#tool-challenge-form');if(form)form.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});toast(`Industry category selected: ${b.dataset.ivPrefillIndustry}. Complete the challenge details and save.`)}));
 // All tool tabs, including Action Planner, Team and Dashboard, are handled by the shared document-level listener.
 ivRenderAll();
}


buildScene();
initSelects();
initPhase2Auth();
initToolsWorkspace();
ivInitUpdates();
readPrefs();
readSkills();
loadIdeas();
loadProblems();
readMeta();
touchStreak();
renderAll();
ivRenderAll();
startTypewriter();
initFx();
initPages();
})();
