'use strict';

/* =========================================================
   محفظتي — تطبيق شخصي لإدارة الأموال والصناديق
   البيانات محفوظة على الجهاز (localStorage). المبالغ بالبيسة (1 ر.ع = 1000 بيسة).
   ========================================================= */

const KEY = 'wallet-data-v1';
const CUR = 'ر.ع';
const COLORS = ['#2f6bff', '#12a150', '#f59e0b', '#e5484d', '#8b5cf6', '#14b8a6', '#ec4899', '#64748b'];
const ICONS = ['💳', '🏦', '🛟', '✈️', '🏠', '🚗', '🎓', '💍', '🎁', '📱', '🕋', '💰', '👶', '🩺', '🛒', '📈', '🐑', '🌙'];
const BANKS = ['بنك صحار الإسلامي', 'بنك صحار', 'بنك مسقط', 'ثواني', 'بنك ظفار', 'البنك الوطني العماني', 'بنك نزوى', 'العز الإسلامي', 'نقداً'];
const CHART = ['#2f6bff', '#f59e0b', '#12a150', '#e5484d', '#8b5cf6', '#14b8a6', '#ec4899', '#64748b', '#0ea5e9', '#a3a3a3'];

const DEFAULT_CATS = {
  expense: [
    { id: 'food', name: 'طعام', icon: '🍽️' },
    { id: 'groceries', name: 'مقاضي', icon: '🛒' },
    { id: 'transport', name: 'مواصلات', icon: '🚗' },
    { id: 'bills', name: 'فواتير', icon: '🧾' },
    { id: 'housing', name: 'سكن', icon: '🏠' },
    { id: 'shopping', name: 'تسوق', icon: '🛍️' },
    { id: 'health', name: 'صحة', icon: '💊' },
    { id: 'fun', name: 'ترفيه', icon: '🎮' },
    { id: 'edu', name: 'تعليم', icon: '📚' },
    { id: 'gifts', name: 'هدايا', icon: '🎁' },
    { id: 'family', name: 'عائلة', icon: '👨‍👩‍👧' },
    { id: 'charity', name: 'صدقة', icon: '🤲' },
    { id: 'subs', name: 'اشتراكات', icon: '📺' },
    { id: 'other', name: 'أخرى', icon: '📦' },
  ],
  income: [
    { id: 'salary', name: 'راتب', icon: '💼' },
    { id: 'bonus', name: 'بونص', icon: '🎉' },
    { id: 'overtime', name: 'أوفرتايم', icon: '⏱️' },
    { id: 'freelance', name: 'عمل حر', icon: '💻' },
    { id: 'gift', name: 'هدية', icon: '🎁' },
    { id: 'invest', name: 'استثمار', icon: '📈' },
    { id: 'other', name: 'أخرى', icon: '➕' },
  ],
};
const INIT_CAT = { id: 'init', name: 'رصيد افتتاحي', icon: '🏁' };

/* ---------------- helpers ---------------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const localISO = (d = new Date()) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const today = () => localISO();
const monthOf = (date) => date.slice(0, 7);
const parseDate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d || 1); };
const shiftMonth = (ym, n) => { const d = parseDate(ym + '-01'); d.setMonth(d.getMonth() + n); return localISO(d).slice(0, 7); };

const nf = new Intl.NumberFormat('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const nf0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const money = (b) => `<span class="num">${nf.format(b / 1000)}</span>`;
const moneyTxt = (b) => nf.format(b / 1000);
const fmtMonth = new Intl.DateTimeFormat('ar-u-nu-latn', { month: 'long', year: 'numeric' });
const fmtMonthShort = new Intl.DateTimeFormat('ar-u-nu-latn', { month: 'short' });
const fmtShortDate = (d) => new Intl.DateTimeFormat('ar-u-nu-latn', { day: 'numeric', month: 'short', year: '2-digit' }).format(parseDate(d));
const fmtDay = new Intl.DateTimeFormat('ar-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' });

// يقبل الأرقام العربية والفارسية، والفاصلة العشرية العربية
function parseAmount(s) {
  s = String(s)
    .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
    .replace(/[,٬\s]/g, '')
    .replace(/٫/g, '.')
    .replace(/[^\d.]/g, '');
  const n = parseFloat(s);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 1000) : 0;
}

/* ---------------- storage ---------------- */
function seed() {
  const f = (name, bank, icon, color, kind = 'account') => ({ id: uid(), name, bank, icon, color, kind, goal: 0, limit: 0 });
  const daily = f('المصروف اليومي', 'بنك صحار الإسلامي', '💳', COLORS[0]);
  const card = f('البطاقة الائتمانية', 'بنك صحار الإسلامي', '💳', COLORS[7], 'credit');
  const bills = f('الالتزامات والفواتير', 'بنك مسقط', '🧾', COLORS[2]);
  const emerg = f('الطوارئ', 'بنك صحار', '🛟', COLORS[3]);
  const travel = f('السفر والمناسبات', 'بنك مسقط', '✈️', COLORS[4]);
  const saving = f('الادخار', 'بنك صحار الإسلامي', '🏦', COLORS[1]);
  const biz = f('البزنس', 'ثواني', '📈', COLORS[5]);
  return {
    v: 2,
    funds: [daily, card, bills, emerg, travel, saving, biz],
    txs: [],
    cats: structuredClone(DEFAULT_CATS),
    lastBackup: null,
    obls: [],
    plan: {
      landing: daily.id,
      salary: 0,
      alloc: { [bills.id]: 0, [emerg.id]: 200000, [travel.id]: 150000, [saving.id]: 250000, [biz.id]: 100000 },
      bonus: { [emerg.id]: 20, [travel.id]: 20, [saving.id]: 50 },
    },
  };
}

// ترقية بيانات النسخ السابقة
function migrate(d) {
  d.funds.forEach((f) => { f.kind = f.kind || 'account'; f.bank = f.bank || ''; f.goal = f.goal || 0; f.limit = f.limit || 0; });
  for (const c of [...DEFAULT_CATS.income].reverse()) {
    if (!d.cats.income.some((x) => x.id === c.id)) d.cats.income.unshift(c);
  }
  for (const c of DEFAULT_CATS.expense) {
    if (!d.cats.expense.some((x) => x.id === c.id)) d.cats.expense.splice(Math.max(0, d.cats.expense.length - 1), 0, c);
  }
  d.funds.forEach((f) => { if (f.kind === 'jamiya') f.payouts = f.payouts || []; });
  d.obls = d.obls || [];
  d.plan = d.plan || { landing: (d.funds[0] || {}).id || '', salary: 0, alloc: {}, bonus: {} };
  d.v = 2;
  return d;
}

function valid(d) {
  return d && Array.isArray(d.funds) && Array.isArray(d.txs) && d.cats && Array.isArray(d.cats.expense) && Array.isArray(d.cats.income);
}

function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (valid(d)) return migrate(d);
  } catch { /* ignore */ }
  return seed();
}

let S = load();
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch { toast('تعذّر الحفظ — المساحة ممتلئة؟'); }
}

/* ---------------- domain ---------------- */
const fundById = (id) => S.funds.find((f) => f.id === id);
function catOf(tx) {
  if (tx.cat === 'init') return INIT_CAT;
  const list = S.cats[tx.type] || [];
  return list.find((c) => c.id === tx.cat) || list.find((c) => c.id === 'other') || { name: 'أخرى', icon: '📦' };
}

function balances() {
  const b = Object.fromEntries(S.funds.map((f) => [f.id, 0]));
  for (const t of S.txs) {
    if (t.type === 'income') b[t.fund] = (b[t.fund] || 0) + t.amount;
    else if (t.type === 'expense') b[t.fund] = (b[t.fund] || 0) - t.amount;
    else if (t.type === 'transfer') {
      b[t.fund] = (b[t.fund] || 0) - t.amount;
      b[t.to] = (b[t.to] || 0) + t.amount;
    }
  }
  return b;
}
const isCredit = (f) => f && f.kind === 'credit';
const isJamiya = (f) => f && f.kind === 'jamiya';
const fundLabel = (f) => f ? `${f.icon} ${f.name}${f.bank ? ' — ' + f.bank : ''}` : '؟';
const totalBalance = () => Object.values(balances()).reduce((a, x) => a + x, 0);

// الدخل والمصروف الحقيقي لشهر (بدون التحويلات والرصيد الافتتاحي)
function monthTotals(ym, fundId) {
  let inc = 0, exp = 0;
  for (const t of S.txs) {
    if (monthOf(t.date) !== ym) continue;
    if (fundId && t.fund !== fundId) continue;
    if (t.cat === 'init') continue;
    if (t.type === 'income') inc += t.amount;
    else if (t.type === 'expense') exp += t.amount;
  }
  return { inc, exp, net: inc - exp };
}

// الراتب ينزل آخر خميس قبل يوم 26 من كل شهر
function paydayOf(y, m) {
  const d = new Date(y, m, 25);
  while (d.getDay() !== 4) d.setDate(d.getDate() - 1);
  return d;
}
function paydayInfo() {
  const now = parseDate(today());
  let p = paydayOf(now.getFullYear(), now.getMonth());
  const last = p <= now ? p : paydayOf(now.getFullYear(), now.getMonth() - 1);
  const next = p > now ? p : paydayOf(now.getFullYear(), now.getMonth() + 1);
  const days = Math.round((next - now) / 86400000);
  const isToday = localISO(last) === today();
  const recorded = S.txs.some((t) => t.type === 'income' && t.cat === 'salary' && t.date >= localISO(last));
  return { last, next, days, isToday, recorded };
}

// ---- الالتزامات الشهرية ----
// الدورة = شهر آخر راتب (راتب 24 ديسمبر يغطي التزامات ديسمبر)
const cycleMonth = () => monthOf(localISO(paydayInfo().last));
const cycleStart = () => localISO(paydayInfo().last);
const oblActive = (o, ym) => (!o.start || o.start <= ym) && (!o.end || o.end >= ym);
const oblPaid = (o) => S.txs.some((t) => t.obl === o.id && t.date >= cycleStart());
const oblTotalFor = (fundId, ym) => S.obls.filter((o) => o.from === fundId && oblActive(o, ym)).reduce((a, o) => a + o.amount, 0);
const nextPayout = (f) => (f.payouts || []).filter((x) => !x.done).sort((a, b) => a.date.localeCompare(b.date))[0];

const sortTxs = (arr) => arr.sort((a, b) => (b.date.localeCompare(a.date)) || ((b.ts || 0) - (a.ts || 0)));

/* ---------------- UI state ---------------- */
const ui = {
  view: 'home',
  fundId: null,
  month: monthOf(today()),
  filter: 'all',
};

function go(view, extra = {}) {
  Object.assign(ui, { view }, extra);
  render();
  window.scrollTo(0, 0);
}

/* ---------------- render ---------------- */
function render() {
  const v = $('#view');
  const views = { home: viewHome, txs: viewTxs, stats: viewStats, settings: viewSettings, fund: viewFund, obls: viewObls };
  v.innerHTML = (views[ui.view] || viewHome)();
  const tab = ['fund', 'obls'].includes(ui.view) ? 'home' : ui.view;
  $$('.tabs [data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
}

function txRow(t, ctxFund) {
  const f = fundById(t.fund);
  let icon, title, sub, cls, sign;
  if (t.type === 'transfer') {
    const to = fundById(t.to);
    icon = isCredit(to) ? '💳' : '🔁';
    title = isCredit(to) ? 'سداد البطاقة' : (t.note === 'توزيع الراتب' ? 'توزيع' : 'تحويل');
    sub = `${f ? f.name : '؟'} ← ${to ? to.name : '؟'}`;
    if (ctxFund) {
      const incoming = t.to === ctxFund;
      cls = incoming ? 'pos' : 'neg';
      sign = incoming ? '+' : '−';
    } else { cls = 'muted'; sign = ''; }
  } else {
    const c = catOf(t);
    icon = c.icon;
    title = c.name;
    sub = f ? f.name : '؟';
    cls = t.type === 'income' ? 'pos' : 'neg';
    sign = t.type === 'income' ? '+' : '−';
  }
  if (t.note && t.note !== 'توزيع الراتب') sub += ' · ' + t.note;
  return `<button class="tx" data-act="edit-tx" data-id="${t.id}">
    <span class="tx-ic">${icon}</span>
    <span class="tx-main"><b>${esc(title)}</b><small>${esc(sub)}</small></span>
    <span class="tx-amt ${cls}"><span class="num">${sign}${moneyTxt(t.amount)}</span></span>
  </button>`;
}

function txGroups(txs, ctxFund) {
  if (!txs.length) return `<div class="list empty"><span class="e-ic">🧾</span>لا توجد عمليات بعد</div>`;
  const groups = new Map();
  for (const t of txs) {
    if (!groups.has(t.date)) groups.set(t.date, []);
    groups.get(t.date).push(t);
  }
  let html = '';
  for (const [date, list] of groups) {
    const day = date === today() ? 'اليوم' : fmtDay.format(parseDate(date));
    html += `<div class="day"><span>${day}</span></div><div class="list">${list.map((t) => txRow(t, ctxFund)).join('')}</div>`;
  }
  return html;
}

function fundCard(f, bal) {
  const bank = f.bank ? `<span class="bank">${esc(f.bank)}</span>` : '';
  if (isCredit(f)) {
    const owed = Math.max(0, -bal);
    const lim = f.limit > 0 ? `
      <div class="progress"><i style="width:${Math.min(100, (owed / f.limit) * 100)}%;background:var(--neg)"></i></div>
      <span class="goal-txt">المتاح <span class="num">${nf0.format((f.limit - owed) / 1000)}</span> من <span class="num">${nf0.format(f.limit / 1000)}</span></span>` : '';
    return `<button class="fund" style="--c:${f.color}" data-act="open-fund" data-id="${f.id}">
      <span class="ic">${f.icon}</span>
      <span class="name">${esc(f.name)}</span>${bank}
      <span class="badge">${owed ? 'مستحق' : 'مسدّدة ✓'}</span>
      <span class="bal ${owed ? 'neg' : 'pos'}">${money(owed)}</span>
      ${lim}
    </button>`;
  }
  if (isJamiya(f)) {
    const np = nextPayout(f);
    return `<button class="fund" style="--c:${f.color}" data-act="open-fund" data-id="${f.id}">
      <span class="ic">${f.icon}</span>
      <span class="name">${esc(f.name)}</span>
      <span class="badge">${bal >= 0 ? 'دفعت فيها' : 'عليك (استلمت مقدماً)'}</span>
      <span class="bal ${bal < 0 ? 'neg' : ''}">${money(Math.abs(bal))}</span>
      ${np ? `<span class="goal-txt">📥 استلام <span class="num">${nf0.format(np.amount / 1000)}</span> · ${fmtShortDate(np.date)}</span>` : ''}
    </button>`;
  }
  const goal = f.goal > 0 ? `
    <div class="progress"><i style="width:${Math.min(100, Math.max(0, (bal / f.goal) * 100))}%"></i></div>
    <span class="goal-txt">الهدف <span class="num">${nf0.format(f.goal / 1000)}</span> · ${Math.max(0, Math.round((bal / f.goal) * 100))}%</span>` : '';
  return `<button class="fund" style="--c:${f.color}" data-act="open-fund" data-id="${f.id}">
    <span class="ic">${f.icon}</span>
    <span class="name">${esc(f.name)}</span>${bank}
    <span class="bal ${bal < 0 ? 'neg' : ''}">${money(bal)}</span>
    ${goal}
  </button>`;
}

function paydayCard(bal, debt) {
  const pd = paydayInfo();
  const fmt = new Intl.DateTimeFormat('ar-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' });
  if (!pd.recorded && (pd.isToday || pd.days > 0)) {
    const lastNotOld = (parseDate(today()) - pd.last) / 86400000 <= 10;
    if (pd.isToday || lastNotOld) {
      return `<section class="payday due">
        <div><b>${pd.isToday ? '🎉 اليوم يوم الراتب!' : '💰 نزل الراتب يوم ' + fmt.format(pd.last)}</b>
        <small>سجّله الحين ووزّعه على حساباتك</small></div>
        <button class="btn primary sm" data-act="receive" data-kind="salary">سجّل ووزّع</button>
      </section>`;
    }
  }
  const land = fundById(S.plan.landing);
  const spendable = (land ? (bal[land.id] || 0) : 0) - debt;
  const perDay = pd.days > 0 ? Math.floor(spendable / pd.days) : spendable;
  return `<section class="payday">
    <div class="pd-row">
      <div><small>الراتب القادم</small><b>${fmt.format(pd.next)}</b></div>
      <div class="pd-days"><b class="num">${pd.days}</b><small>${pd.days === 1 ? 'يوم' : pd.days <= 10 ? 'أيام' : 'يوم'}</small></div>
    </div>
    ${land ? `<div class="pd-budget">
      <span>تقدر تصرف يومياً</span>
      <b class="${perDay < 0 ? 'neg' : 'pos'}">${money(perDay)} ${CUR}</b>
    </div>
    <small class="muted">= رصيد ${esc(land.name)}${debt ? ' ناقص دين البطاقة' : ''} ÷ الأيام الباقية للراتب</small>` : ''}
  </section>`;
}

function oblsCard() {
  const ym = cycleMonth();
  const act = S.obls.filter((o) => oblActive(o, ym));
  if (!act.length) {
    return `<button class="payday obl-card" data-go="obls"><div><b>🧾 التزاماتي الشهرية</b><small>أضف التزاماتك (جمعية، أهل، تلفون...) وتابع سدادها كل شهر</small></div><span class="chev">‹</span></button>`;
  }
  const total = act.reduce((a, o) => a + o.amount, 0);
  const paid = act.filter(oblPaid);
  const paidAmt = paid.reduce((a, o) => a + o.amount, 0);
  const done = paid.length === act.length;
  return `<button class="payday obl-card" data-go="obls">
    <div style="flex:1">
      <b>🧾 التزامات ${fmtMonth.format(parseDate(ym + '-01'))}</b>
      <small>${done ? '✅ كلها مسدّدة' : `مسدّد ${paid.length} من ${act.length} · باقي ${moneyTxt(total - paidAmt)} ${CUR}`}</small>
      <div class="progress" style="margin-top:8px;--c:var(--pos)"><i style="width:${(paidAmt / total) * 100}%"></i></div>
    </div>
    <span class="chev">‹</span>
  </button>`;
}

function viewObls() {
  const ym = cycleMonth();
  const act = S.obls.filter((o) => oblActive(o, ym));
  const off = S.obls.filter((o) => !oblActive(o, ym));
  const total = act.reduce((a, o) => a + o.amount, 0);
  const unpaid = act.filter((o) => !oblPaid(o));
  const row = (o, active) => {
    const from = fundById(o.from), to = fundById(o.to);
    const paid = active && oblPaid(o);
    const span = [o.start ? 'من ' + fmtMonth.format(parseDate(o.start + '-01')) : '', o.end ? 'إلى ' + fmtMonth.format(parseDate(o.end + '-01')) : ''].filter(Boolean).join(' ');
    return `<div class="tx obl-row">
      <button class="tx-ic" data-act="edit-obl" data-id="${o.id}" aria-label="تعديل">${o.icon || '🧾'}</button>
      <button class="tx-main" data-act="edit-obl" data-id="${o.id}">
        <b>${esc(o.name)}</b>
        <small>${from ? esc(from.name) : '؟'}${to ? ' ← ' + esc(to.name) : ''}${span ? ' · ' + span : ''}</small>
      </button>
      <span class="tx-amt num">${moneyTxt(o.amount)}</span>
      ${active ? (paid ? '<span class="paid">✓</span>' : `<button class="btn sm primary" data-act="pay-obl" data-id="${o.id}">سدّد</button>`) : ''}
    </div>`;
  };
  return `
    <div class="page-head">
      <button class="icon-btn" data-tab="home" aria-label="رجوع"><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button>
      <h1 style="font-size:20px">الالتزامات الشهرية</h1>
      <button class="icon-btn" data-act="new-obl" aria-label="إضافة"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button>
    </div>
    <div class="tiles" style="grid-template-columns:1fr 1fr">
      <div class="tile"><small>مجموع ${fmtMonth.format(parseDate(ym + '-01'))}</small><b>${money(total)}</b></div>
      <div class="tile"><small>باقي للسداد</small><b class="${unpaid.length ? 'neg' : 'pos'}">${money(unpaid.reduce((a, o) => a + o.amount, 0))}</b></div>
    </div>
    ${unpaid.length > 1 ? `<button class="btn primary" style="width:100%;margin-top:12px" data-act="pay-all-obls">سدّد الكل (${unpaid.length})</button>` : ''}
    <div class="section-title"><h2>هذا الشهر</h2></div>
    ${act.length ? `<div class="list">${act.map((o) => row(o, true)).join('')}</div>` : `<div class="list empty"><span class="e-ic">🧾</span>لا توجد التزامات — اضغط ＋ للإضافة</div>`}
    ${off.length ? `<div class="section-title"><h2>غير نشطة هذا الشهر</h2></div><div class="list">${off.map((o) => row(o, false)).join('')}</div>` : ''}
    <p class="note">💡 السداد يسجّل مصروف (أو تحويل للجمعية) من الحساب المحدد. الشهر يُحسب من راتب لراتب.</p>
  `;
}

function viewHome() {
  const bal = balances();
  let assets = 0, debt = 0;
  for (const f of S.funds) {
    const v = bal[f.id] || 0;
    if (isCredit(f)) debt += Math.max(0, -v); else if (!isJamiya(f)) assets += v;
  }
  const m = monthTotals(monthOf(today()));
  const recent = sortTxs([...S.txs]).slice(0, 6);
  const accounts = S.funds.filter((f) => !isCredit(f) && !isJamiya(f));
  const jams = S.funds.filter(isJamiya);
  const cards = S.funds.filter(isCredit);
  return `
    <div class="page-head"><h1>محفظتي</h1></div>
    <section class="hero">
      <small>إجمالي الرصيد في الحسابات</small>
      <div class="big">${money(assets)}<span class="cur">${CUR}</span></div>
      ${debt ? `<p class="hero-debt">💳 دين البطاقة ${money(debt)} · الصافي بعد السداد ${money(assets - debt)}</p>` : ''}
      <div class="hero-row">
        <div><small>دخل هذا الشهر</small><b>${money(m.inc)}</b></div>
        <div><small>مصروف هذا الشهر</small><b>${money(m.exp)}</b></div>
      </div>
    </section>

    ${paydayCard(bal, debt)}
    ${oblsCard()}

    <div class="quick">
      <button class="btn" data-act="receive" data-kind="salary">💰 استلمت الراتب</button>
      <button class="btn" data-act="receive" data-kind="bonus">🎉 بونص / أوفرتايم</button>
    </div>

    <div class="section-title"><h2>الحسابات</h2><button class="link" data-act="transfer">🔁 تحويل</button></div>
    <div class="funds">
      ${accounts.map((f) => fundCard(f, bal[f.id] || 0)).join('')}
      <button class="fund add" data-act="new-fund"><span style="font-size:28px">＋</span>حساب / صندوق جديد</button>
    </div>

    ${jams.length ? `<div class="section-title"><h2>الجمعيات</h2></div>
    <div class="funds">${jams.map((f) => fundCard(f, bal[f.id] || 0)).join('')}</div>` : ''}

    ${cards.length ? `<div class="section-title"><h2>البطاقات الائتمانية</h2></div>
    <div class="funds">${cards.map((f) => fundCard(f, bal[f.id] || 0)).join('')}</div>` : ''}

    <div class="section-title"><h2>آخر العمليات</h2>${S.txs.length ? `<button class="link" data-tab="txs">عرض الكل</button>` : ''}</div>
    ${recent.length ? `<div class="list">${recent.map((t) => txRow(t)).join('')}</div>`
      : `<div class="list empty"><span class="e-ic">✨</span>ابدأ بإضافة الرصيد الحالي لكل حساب (اضغط الحساب ← ✏️)، ثم سجّل الراتب من زر "استلمت الراتب"</div>`}
  `;
}

function monthNav() {
  const isCurrent = ui.month >= monthOf(today());
  return `<div class="month-nav">
    <button data-act="month" data-n="-1" aria-label="الشهر السابق">›</button>
    <b>${fmtMonth.format(parseDate(ui.month + '-01'))}</b>
    <button data-act="month" data-n="1" aria-label="الشهر التالي" ${isCurrent ? 'disabled style="opacity:.3"' : ''}>‹</button>
  </div>`;
}

function viewTxs() {
  const filters = [['all', 'الكل'], ['expense', 'مصروف'], ['income', 'دخل'], ['transfer', 'تحويل']];
  const txs = sortTxs(S.txs.filter((t) => monthOf(t.date) === ui.month && (ui.filter === 'all' || t.type === ui.filter)));
  const m = monthTotals(ui.month);
  return `
    <div class="page-head"><h1>العمليات</h1></div>
    ${monthNav()}
    <div class="tiles" style="margin-bottom:12px">
      <div class="tile"><small>الدخل</small><b class="pos">${money(m.inc)}</b></div>
      <div class="tile"><small>المصروف</small><b class="neg">${money(m.exp)}</b></div>
      <div class="tile"><small>الصافي</small><b class="${m.net < 0 ? 'neg' : ''}">${money(m.net)}</b></div>
    </div>
    <div class="chips filter">${filters.map(([k, l]) => `<button class="chip" data-act="filter" data-f="${k}" aria-pressed="${ui.filter === k}">${l}</button>`).join('')}</div>
    ${txGroups(txs)}
  `;
}

function viewFund() {
  const f = fundById(ui.fundId);
  if (!f) { ui.view = 'home'; return viewHome(); }
  const bal = balances()[f.id] || 0;
  const txs = sortTxs(S.txs.filter((t) => t.fund === f.id || t.to === f.id));
  const m = monthTotals(monthOf(today()), f.id);
  if (isCredit(f)) return viewCard(f, bal, txs, m);
  if (isJamiya(f)) return viewJamiya(f, bal, txs);
  const goal = f.goal > 0 ? `
    <div class="progress" style="--c:${f.color}"><i style="width:${Math.min(100, Math.max(0, (bal / f.goal) * 100))}%"></i></div>
    <p class="goal-txt">${bal >= f.goal ? '🎉 وصلت للهدف!' : `باقي ${money(f.goal - bal)} ${CUR} للوصول إلى الهدف (${money(f.goal)})`}</p>` : '';
  return `
    <div class="page-head">
      <button class="icon-btn" data-tab="home" aria-label="رجوع"><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button>
      <button class="icon-btn" data-act="edit-fund" data-id="${f.id}" aria-label="تعديل"><svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg></button>
    </div>
    <section class="fund-hero" style="--c:${f.color}">
      <div class="top"><span class="ic">${f.icon}</span><div><b style="font-size:19px">${esc(f.name)}</b>${f.bank ? ` <small class="muted">· ${esc(f.bank)}</small>` : ''}<br><small class="muted">هذا الشهر: <span class="pos">+${money(m.inc)}</span> · <span class="neg">−${money(m.exp)}</span></small></div></div>
      <div class="big ${bal < 0 ? 'neg' : ''}">${money(bal)} <small class="muted" style="font-size:15px">${CUR}</small></div>
      ${goal}
      <div class="acts">
        <button class="btn sm" data-act="add-tx" data-fund="${f.id}" data-type="income">＋ إيداع</button>
        <button class="btn sm" data-act="add-tx" data-fund="${f.id}" data-type="expense">− مصروف</button>
        <button class="btn sm" data-act="transfer" data-fund="${f.id}">🔁 تحويل</button>
      </div>
    </section>
    <div class="section-title"><h2>سجل الصندوق</h2></div>
    ${txGroups(txs, f.id)}
  `;
}

function viewJamiya(f, bal, txs) {
  const pays = [...(f.payouts || [])].sort((a, b) => a.date.localeCompare(b.date));
  const monthly = S.obls.filter((o) => o.to === f.id);
  return `
    <div class="page-head">
      <button class="icon-btn" data-tab="home" aria-label="رجوع"><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button>
      <button class="icon-btn" data-act="edit-fund" data-id="${f.id}" aria-label="تعديل"><svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg></button>
    </div>
    <section class="fund-hero" style="--c:${f.color}">
      <div class="top"><span class="ic">${f.icon}</span><div><b style="font-size:19px">${esc(f.name)}</b><br>
        <small class="muted">${monthly.length ? 'القسط الشهري ' + monthly.map((o) => moneyTxt(o.amount)).join(' + ') + ' ' + CUR : 'اربطها بالتزام شهري من صفحة الالتزامات'}</small></div></div>
      <small class="muted" style="display:block;margin-top:12px">${bal >= 0 ? 'مجموع اللي دفعته (لك)' : 'عليك — استلمت أكثر مما دفعت'}</small>
      <div class="big ${bal < 0 ? 'neg' : ''}" style="margin-top:0">${money(Math.abs(bal))} <small class="muted" style="font-size:15px">${CUR}</small></div>
    </section>
    <div class="section-title"><h2>مواعيد الاستلام</h2></div>
    ${pays.length ? `<div class="list">${pays.map((x) => `
      <div class="tx"><span class="tx-ic">${x.done ? '✅' : '📥'}</span>
        <span class="tx-main"><b class="num">${moneyTxt(x.amount)} ${CUR}</b><small>${fmtDay.format(parseDate(x.date))}</small></span>
        ${x.done ? '<span class="paid">مستلم</span>' : `<button class="btn sm primary" data-act="payout" data-id="${f.id}" data-p="${x.id}">استلمت</button>`}
      </div>`).join('')}</div>` : '<div class="list empty">أضف مواعيد الاستلام من ✏️</div>'}
    <div class="section-title"><h2>السجل</h2></div>
    ${txGroups(txs, f.id)}
  `;
}

function viewCard(f, bal, txs, m) {
  const owed = Math.max(0, -bal);
  return `
    <div class="page-head">
      <button class="icon-btn" data-tab="home" aria-label="رجوع"><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button>
      <button class="icon-btn" data-act="edit-fund" data-id="${f.id}" aria-label="تعديل"><svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg></button>
    </div>
    <section class="fund-hero" style="--c:${f.color}">
      <div class="top"><span class="ic">${f.icon}</span><div><b style="font-size:19px">${esc(f.name)}</b>${f.bank ? ` <small class="muted">· ${esc(f.bank)}</small>` : ''}<br><small class="muted">صرفت عليها هذا الشهر: <span class="neg">${money(m.exp)}</span></small></div></div>
      <small class="muted" style="display:block;margin-top:12px">المبلغ المستحق</small>
      <div class="big ${owed ? 'neg' : 'pos'}" style="margin-top:0">${money(owed)} <small class="muted" style="font-size:15px">${CUR}</small></div>
      ${f.limit > 0 ? `<div class="progress"><i style="width:${Math.min(100, (owed / f.limit) * 100)}%;background:var(--neg)"></i></div>
      <p class="goal-txt">المتاح ${money(f.limit - owed)} من حد ${money(f.limit)}</p>` : ''}
      <p class="goal-txt">💡 سدّد المستحق كاملاً كل شهر من حساب المصروف حتى لا تدفع أرباح/رسوم.</p>
      <div class="acts">
        <button class="btn sm" data-act="add-tx" data-fund="${f.id}" data-type="expense">− مصروف بالبطاقة</button>
        <button class="btn sm" data-act="pay-card" data-id="${f.id}" data-owed="${owed}">✅ سداد</button>
      </div>
    </section>
    <div class="section-title"><h2>سجل البطاقة</h2></div>
    ${txGroups(txs, f.id)}
  `;
}

function viewStats() {
  const m = monthTotals(ui.month);
  // المصروف حسب التصنيف
  const byCat = new Map();
  for (const t of S.txs) {
    if (t.type !== 'expense' || t.cat === 'init' || monthOf(t.date) !== ui.month) continue;
    const c = catOf(t);
    const k = c.name;
    byCat.set(k, { name: c.name, icon: c.icon, v: (byCat.get(k)?.v || 0) + t.amount });
  }
  let cats = [...byCat.values()].sort((a, b) => b.v - a.v);
  if (cats.length > 8) {
    const rest = cats.slice(7).reduce((a, c) => a + c.v, 0);
    cats = [...cats.slice(0, 7), { name: 'باقي التصنيفات', icon: '…', v: rest }];
  }

  // آخر 6 أشهر
  const months = Array.from({ length: 6 }, (_, i) => shiftMonth(ui.month, i - 5));
  const series = months.map((ym) => ({ ym, ...monthTotals(ym) }));
  const max = Math.max(1, ...series.flatMap((s) => [s.inc, s.exp]));

  // توزيع الأرصدة
  const bal = balances();
  const funds = S.funds.map((f) => ({ f, v: bal[f.id] || 0 })).sort((a, b) => b.v - a.v);
  const fmax = Math.max(1, ...funds.map((x) => Math.abs(x.v)));

  const savingRate = m.inc > 0 ? Math.round((m.net / m.inc) * 100) : null;

  return `
    <div class="page-head"><h1>الإحصائيات</h1></div>
    ${monthNav()}
    <div class="tiles">
      <div class="tile"><small>الدخل</small><b class="pos">${money(m.inc)}</b></div>
      <div class="tile"><small>المصروف</small><b class="neg">${money(m.exp)}</b></div>
      <div class="tile"><small>نسبة الادخار</small><b class="${savingRate !== null && savingRate < 0 ? 'neg' : ''}">${savingRate === null ? '—' : `<span class="num">${savingRate}%</span>`}</b></div>
    </div>

    <div class="section-title"><h2>المصروف حسب التصنيف</h2></div>
    <div class="card">
      ${cats.length ? `<div class="donut-wrap">${donut(cats, m.exp)}<div class="legend">${cats.map((c, i) => `
        <div><i style="background:${CHART[i % CHART.length]}"></i><span>${c.icon} ${esc(c.name)}</span><em class="num">${moneyTxt(c.v)}</em></div>`).join('')}</div></div>`
      : `<div class="empty"><span class="e-ic">📊</span>لا يوجد مصروف في هذا الشهر</div>`}
    </div>

    <div class="section-title"><h2>آخر 6 أشهر</h2></div>
    <div class="card">
      <div class="bars">${series.map((s) => `
        <div class="bar-col" title="${fmtMonth.format(parseDate(s.ym + '-01'))}">
          <div class="bar-pair">
            <i style="height:${(s.inc / max) * 100}%;background:var(--pos)"></i>
            <i style="height:${(s.exp / max) * 100}%;background:var(--neg)"></i>
          </div>
          <small style="${s.ym === ui.month ? 'color:var(--text);font-weight:700' : ''}">${fmtMonthShort.format(parseDate(s.ym + '-01'))}</small>
        </div>`).join('')}
      </div>
      <div class="key"><span><i style="background:var(--pos)"></i>دخل</span><span><i style="background:var(--neg)"></i>مصروف</span></div>
    </div>

    <div class="section-title"><h2>توزيع الأرصدة</h2></div>
    <div class="card">
      ${funds.length ? funds.map(({ f, v }) => `
        <div class="hbar">
          <div class="hbar-top"><span>${f.icon} ${esc(f.name)}</span><b class="${v < 0 ? 'neg' : ''}">${money(v)}</b></div>
          <div class="progress" style="--c:${f.color}"><i style="width:${(Math.abs(v) / fmax) * 100}%"></i></div>
        </div>`).join('') : '<div class="empty">لا توجد صناديق</div>'}
    </div>
  `;
}

function donut(items, total) {
  const r = 52, C = 2 * Math.PI * r;
  let off = 0;
  const segs = items.map((it, i) => {
    const len = (it.v / total) * C;
    const s = `<circle r="${r}" cx="70" cy="70" fill="none" stroke="${CHART[i % CHART.length]}" stroke-width="22"
      stroke-dasharray="${Math.max(0, len - 1.5)} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 70 70)"/>`;
    off += len;
    return s;
  }).join('');
  return `<div class="donut"><svg viewBox="0 0 140 140" style="stroke:none">
    <circle r="${r}" cx="70" cy="70" fill="none" stroke="var(--card-2)" stroke-width="22"/>
    ${segs}
    <text x="70" y="68" text-anchor="middle" font-size="16">${nf0.format(total / 1000)}</text>
    <text x="70" y="86" text-anchor="middle" font-size="11" style="fill:var(--muted);font-weight:500">${CUR}</text>
  </svg></div>`;
}

function viewSettings() {
  const lb = S.lastBackup ? fmtDay.format(new Date(S.lastBackup)) : 'لم يتم بعد';
  return `
    <div class="page-head"><h1>الإعدادات</h1></div>
    <div class="section-title"><h2>الراتب</h2></div>
    <div class="menu">
      <button data-act="plan"><span class="m-ic">📋</span><span class="m-txt">خطة توزيع الراتب والبونص<small>${S.plan.salary ? `صافي متوقع ${moneyTxt(S.plan.salary)} ${CUR}` : 'حدّد كم يروح لكل حساب'}</small></span></button>
    </div>

    <div class="section-title"><h2>النسخ الاحتياطي</h2></div>
    <div class="menu">
      <button data-act="export-json"><span class="m-ic">💾</span><span class="m-txt">تصدير نسخة احتياطية<small>ملف JSON يحتوي كل بياناتك — آخر نسخة: ${lb}</small></span></button>
      <button data-act="import-json"><span class="m-ic">📂</span><span class="m-txt">استيراد نسخة احتياطية<small>يستبدل البيانات الحالية بالملف</small></span></button>
      <button data-act="export-csv"><span class="m-ic">📊</span><span class="m-txt">تصدير إلى Excel<small>ملف CSV لكل العمليات</small></span></button>
    </div>
    <p class="note">بياناتك محفوظة على هذا الجهاز فقط ولا تُرسل لأي مكان. خذ نسخة احتياطية بشكل دوري حتى لا تضيع لو مسحت بيانات المتصفح.</p>

    <div class="section-title"><h2>التصنيفات</h2></div>
    <div class="menu">
      <button data-act="manage-cats" data-type="expense"><span class="m-ic">🏷️</span><span class="m-txt">تصنيفات المصروف<small>${S.cats.expense.length} تصنيف</small></span></button>
      <button data-act="manage-cats" data-type="income"><span class="m-ic">💼</span><span class="m-txt">تصنيفات الدخل<small>${S.cats.income.length} تصنيف</small></span></button>
    </div>

    <div class="section-title"><h2>منطقة الخطر</h2></div>
    <div class="menu">
      <button class="danger" data-act="reset"><span class="m-ic">🗑️</span><span class="m-txt">مسح كل البيانات<small>لا يمكن التراجع</small></span></button>
    </div>
    <p class="note" style="text-align:center">محفظتي · ${S.funds.length} صناديق · ${S.txs.length} عملية</p>
  `;
}

/* ---------------- sheet ---------------- */
function openSheet(html) {
  // عنصر جديد في كل مرة حتى لا تتراكم مستمعات الأحداث
  const fresh = $('#sheet').cloneNode(false);
  $('#sheet').replaceWith(fresh);
  fresh.innerHTML = html;
  $('#overlay').hidden = false;
  document.body.style.overflow = 'hidden';
  return $('#sheet');
}
function closeSheet() {
  $('#overlay').hidden = true;
  $('#sheet').innerHTML = '';
  document.body.style.overflow = '';
}
$('#overlay').addEventListener('click', async (e) => { if (e.target.id === 'overlay') closeSheet(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#overlay').hidden) closeSheet(); });

// نوافذ تأكيد داخل التطبيق (بدل confirm/prompt اللي ما تشتغل في كل مكان)
function dialog({ msg, input = false, danger = false, ok = 'تأكيد' }) {
  return new Promise((resolve) => {
    const d = $('#dialog');
    d.innerHTML = `<div class="dlg" role="alertdialog" aria-modal="true">
      <p>${esc(msg).replace(/\n/g, '<br>')}</p>
      ${input ? '<input id="dlgIn" maxlength="24" autocomplete="off">' : ''}
      <div class="actions"><button class="btn" data-r="0">إلغاء</button><button class="btn ${danger ? 'danger' : 'primary'}" data-r="1">${ok}</button></div>
    </div>`;
    d.hidden = false;
    const inp = $('#dlgIn', d);
    setTimeout(() => (inp || $('[data-r="1"]', d)).focus(), 50);
    const done = (v) => { d.hidden = true; d.innerHTML = ''; d.onclick = null; resolve(v); };
    d.onclick = (e) => {
      const b = e.target.closest('[data-r]');
      if (b) done(b.dataset.r === '1' ? (input ? inp.value : true) : (input ? null : false));
      else if (e.target === d) done(input ? null : false);
    };
    if (inp) inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); done(inp.value); } };
  });
}
const ask = (msg, danger) => dialog({ msg, danger: danger ?? /حذف|مسح/.test(msg), ok: /حذف/.test(msg) ? 'حذف' : 'تأكيد' });
const askText = (msg) => dialog({ msg, input: true, ok: 'إضافة' });

const inFrame = (() => { try { return window.self !== window.top; } catch { return true; } })();

// داخل Claude التنزيل ممنوع: نعرض المحتوى مع زر نسخ
function copySheet(title, content) {
  const sh = openSheet(`<h2>${title}</h2>
    <p class="goal-txt">انسخ المحتوى واحفظه في ملاحظاتك أو أرسله لنفسك. تقدر تسترجعه بعدين من "استيراد".</p>
    <textarea class="dump" readonly>${esc(content)}</textarea>
    <div class="actions"><button class="btn primary" id="cp">📋 نسخ</button></div>`);
  $('#cp', sh).onclick = async () => {
    try { await navigator.clipboard.writeText(content); toast('تم النسخ ✓'); }
    catch { $('.dump', sh).select(); toast('حدد النص وانسخه يدوياً'); }
  };
}

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

const fundOptions = (sel, exclude) => S.funds.filter((f) => f.id !== exclude)
  .map((f) => `<option value="${f.id}" ${f.id === sel ? 'selected' : ''}>${esc(fundLabel(f))}</option>`).join('');

/* ---------- transaction form ---------- */
function txForm(tx, preset = {}) {
  if (!S.funds.length) { toast('أضف صندوقاً أولاً'); return fundForm(); }
  const isNew = !tx;
  const lastFund = localStorage.getItem('wallet-last-fund');
  let defFund = preset.fund || (fundById(lastFund) ? lastFund : S.funds[0].id);
  if (preset.to) {
    const land = fundById(S.plan.landing);
    defFund = (land && land.id !== preset.to ? land : S.funds.find((f) => f.id !== preset.to && !isCredit(f)) || {}).id || defFund;
  }
  tx = tx ? { ...tx } : { type: preset.type || 'expense', amount: preset.amount || 0, fund: defFund, to: preset.to || '', cat: '', note: '', date: today() };
  if (tx.type === 'transfer' && !tx.to) tx.to = (S.funds.find((f) => f.id !== tx.fund) || {}).id || '';

  const sh = openSheet(`
    <h2>${isNew ? 'عملية جديدة' : 'تعديل العملية'}</h2>
    <form id="txf" autocomplete="off">
      <div class="seg">
        <button type="button" data-type="expense">مصروف</button>
        <button type="button" data-type="income">دخل</button>
        <button type="button" data-type="transfer">تحويل</button>
      </div>
      <label class="amount-field"><input name="amount" inputmode="decimal" placeholder="0.000" value="${tx.amount ? tx.amount / 1000 : ''}" aria-label="المبلغ"><span>${CUR}</span></label>
      <label class="field"><span id="fundLbl">الصندوق</span><select name="fund">${fundOptions(tx.fund)}</select></label>
      <label class="field" id="toWrap"><span>إلى صندوق</span><select name="to"></select></label>
      <div class="field" id="catWrap"><span>التصنيف</span><div class="chips cats" id="cats"></div></div>
      <label class="field"><span>التاريخ</span><input type="date" name="date" value="${tx.date}" required></label>
      <label class="field"><span>ملاحظة</span><input name="note" value="${esc(tx.note)}" maxlength="120" placeholder="اختياري"></label>
      <div class="actions">
        ${isNew ? '' : '<button type="button" class="btn danger" id="del">حذف</button>'}
        <button class="btn primary" type="submit">حفظ</button>
      </div>
    </form>`);

  const form = $('#txf', sh);
  let type = tx.type;
  let cat = tx.cat === 'init' ? 'init' : tx.cat;

  function paint() {
    $$('.seg button', sh).forEach((b) => b.classList.toggle('on', b.dataset.type === type));
    const isT = type === 'transfer';
    $('#toWrap', sh).hidden = !isT;
    $('#catWrap', sh).hidden = isT;
    $('#fundLbl', sh).textContent = type === 'income' ? 'إلى صندوق' : 'من صندوق';
    if (isT) {
      const from = form.fund.value;
      const cur = form.to.value || tx.to;
      form.to.innerHTML = fundOptions(cur, from);
    } else {
      const list = cat === 'init' ? [INIT_CAT, ...S.cats[type]] : S.cats[type];
      if (!list.some((c) => c.id === cat)) cat = '';
      $('#cats', sh).innerHTML = list.map((c) => `<button type="button" class="chip" data-cat="${c.id}" aria-pressed="${c.id === cat}">${c.icon} ${esc(c.name)}</button>`).join('')
        + `<button type="button" class="chip" data-newcat>＋ جديد</button>`;
    }
  }
  paint();
  if (isNew) setTimeout(() => form.amount.focus(), 250);

  sh.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-type],[data-cat],[data-newcat],#del');
    if (!t) return;
    if (t.dataset.type) { type = t.dataset.type; paint(); }
    else if (t.dataset.cat) { cat = t.dataset.cat; paint(); }
    else if ('newcat' in t.dataset) {
      const name = await askText('اسم التصنيف الجديد:');
      if (!name || !name.trim()) return;
      const c = { id: uid(), name: name.trim().slice(0, 24), icon: '🏷️' };
      S.cats[type].splice(Math.max(0, S.cats[type].length - 1), 0, c);
      save(); cat = c.id; paint();
    } else if (t.id === 'del') {
      if (!await ask('حذف هذه العملية؟')) return;
      S.txs = S.txs.filter((x) => x.id !== tx.id);
      save(); closeSheet(); render(); toast('تم الحذف');
    }
  });
  form.fund.addEventListener('change', () => { if (type === 'transfer') paint(); });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const amount = parseAmount(form.amount.value);
    if (!amount) { toast('أدخل مبلغاً صحيحاً'); form.amount.focus(); return; }
    const fund = form.fund.value;
    const date = form.date.value || today();
    const rec = { id: tx.id || uid(), ts: tx.ts || Date.now(), type, amount, fund, date, note: form.note.value.trim() };
    if (tx.obl) rec.obl = tx.obl;
    if (type === 'transfer') {
      rec.to = form.to.value;
      if (!rec.to || rec.to === fund) { toast('اختر صندوقين مختلفين'); return; }
    } else {
      rec.cat = cat || 'other';
    }
    if (isNew) S.txs.push(rec);
    else S.txs = S.txs.map((x) => (x.id === rec.id ? rec : x));
    localStorage.setItem('wallet-last-fund', fund);
    save(); closeSheet(); render();
    toast(isNew ? 'تمت الإضافة ✓' : 'تم التحديث ✓');
  });
}

/* ---------- fund form ---------- */
function fundForm(f) {
  const isNew = !f;
  f = f ? { ...f } : { name: '', bank: '', kind: 'account', icon: ICONS[S.funds.length % ICONS.length], color: COLORS[S.funds.length % COLORS.length], goal: 0, limit: 0 };
  const curBal = isNew ? 0 : (balances()[f.id] || 0);
  const sh = openSheet(`
    <h2>${isNew ? 'حساب / صندوق جديد' : 'تعديل'}</h2>
    <form id="ff" autocomplete="off">
      <div class="seg">
        <button type="button" data-kind="account">🏦 حساب</button>
        <button type="button" data-kind="credit">💳 بطاقة</button>
        <button type="button" data-kind="jamiya">🤝 جمعية</button>
      </div>
      <label class="field"><span>الاسم (الغرض)</span><input name="name" value="${esc(f.name)}" maxlength="30" placeholder="مثال: الطوارئ" required></label>
      <label class="field" data-for="account credit"><span>البنك</span><input name="bank" value="${esc(f.bank)}" maxlength="30" list="banks" placeholder="مثال: بنك صحار"></label>
      <datalist id="banks">${BANKS.map((b) => `<option value="${b}">`).join('')}</datalist>
      <div class="field"><span>الأيقونة</span><div class="icons">${ICONS.map((i) => `<button type="button" data-icon="${i}" aria-pressed="${i === f.icon}">${i}</button>`).join('')}</div></div>
      <div class="field"><span>اللون</span><div class="swatches">${COLORS.map((c) => `<button type="button" class="swatch" style="--c:${c}" data-color="${c}" aria-pressed="${c === f.color}" aria-label="${c}"></button>`).join('')}</div></div>
      <div class="row2">
        <label class="field" data-for="account"><span>الهدف (اختياري)</span><input name="goal" inputmode="decimal" placeholder="0.000" value="${f.goal ? f.goal / 1000 : ''}"></label>
        <label class="field" data-for="credit"><span>حد البطاقة</span><input name="limit" inputmode="decimal" placeholder="0.000" value="${f.limit ? f.limit / 1000 : ''}"></label>
        <label class="field" data-for="account"><span>${isNew ? 'الرصيد الحالي' : 'تصحيح الرصيد إلى'}</span><input name="bal" inputmode="decimal" placeholder="${isNew ? '0.000' : moneyTxt(curBal)}"></label>
        <label class="field" data-for="jamiya"><span>${isNew ? 'دفعت فيها لحد الآن' : 'تصحيح المدفوع إلى'}</span><input name="paid" inputmode="decimal" placeholder="${isNew ? '0.000' : moneyTxt(curBal)}"></label>
        <label class="field" data-for="credit"><span>${isNew ? 'المستحق حالياً' : 'تصحيح المستحق إلى'}</span><input name="owed" inputmode="decimal" placeholder="${isNew ? '0.000' : moneyTxt(Math.max(0, -curBal))}"></label>
      </div>
      <div class="field" data-for="jamiya"><span>مواعيد استلامك (الأدوار)</span>
        <div id="payouts">${(f.payouts || []).map((x) => payoutRow(x)).join('')}</div>
        <button type="button" class="btn sm" id="addPayout" style="margin-top:6px">＋ موعد استلام</button>
      </div>
      <p class="goal-txt" data-for="account credit">اكتب الرصيد كما يظهر في تطبيق البنك، وسيُسجَّل الفرق كـ"رصيد افتتاحي / تسوية" بدون أن يؤثر على إحصائيات الدخل والمصروف.</p>
      <div class="actions">
        ${isNew ? '' : '<button type="button" class="btn danger" id="del">حذف</button>'}
        <button class="btn primary" type="submit">حفظ</button>
      </div>
    </form>`);
  const form = $('#ff', sh);
  const paintKind = () => {
    $$('[data-kind]', sh).forEach((b) => b.classList.toggle('on', b.dataset.kind === f.kind));
    $$('[data-for]', sh).forEach((el) => { el.hidden = !el.dataset.for.split(' ').includes(f.kind); });
  };
  paintKind();
  if (isNew) setTimeout(() => form.name.focus(), 250);

  sh.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-icon],[data-color],[data-kind],[data-rmp],#addPayout,#del');
    if (!t) return;
    if (t.id === 'addPayout') { $('#payouts', sh).insertAdjacentHTML('beforeend', payoutRow({ id: uid(), date: today(), amount: 0 })); return; }
    if ('rmp' in t.dataset) { t.closest('.payout-row').remove(); return; }
    if (t.dataset.kind) { f.kind = t.dataset.kind; paintKind(); }
    else if (t.dataset.icon) { f.icon = t.dataset.icon; $$('[data-icon]', sh).forEach((b) => b.setAttribute('aria-pressed', b === t)); }
    else if (t.dataset.color) { f.color = t.dataset.color; $$('[data-color]', sh).forEach((b) => b.setAttribute('aria-pressed', b === t)); }
    else if (t.id === 'del') {
      const n = S.txs.filter((x) => x.fund === f.id || x.to === f.id).length;
      const bal = balances()[f.id] || 0;
      const msg = n ? `حذف "${f.name}"؟\nسيتم حذف ${n} عملية مرتبطة به${bal ? ` ورصيده ${moneyTxt(bal)} ${CUR}` : ''}.` : `حذف "${f.name}"؟`;
      if (!await ask(msg)) return;
      S.funds = S.funds.filter((x) => x.id !== f.id);
      S.txs = S.txs.filter((x) => x.fund !== f.id && x.to !== f.id);
      delete S.plan.alloc[f.id]; delete S.plan.bonus[f.id];
      S.obls.forEach((o) => { if (o.to === f.id) o.to = ''; });
      save(); closeSheet(); go('home'); toast('تم الحذف');
    }
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = form.name.value.trim();
    if (!name) { toast('اكتب الاسم'); return; }
    const credit = f.kind === 'credit', jam = f.kind === 'jamiya';
    const rec = {
      id: f.id || uid(), name, bank: jam ? '' : form.bank.value.trim(), kind: f.kind, icon: f.icon, color: f.color,
      goal: f.kind === 'account' ? parseAmount(form.goal.value) : 0, limit: credit ? parseAmount(form.limit.value) : 0,
    };
    if (jam) {
      const old = Object.fromEntries((f.payouts || []).map((x) => [x.id, x]));
      rec.payouts = $$('.payout-row', sh).map((r) => ({
        id: r.dataset.id, date: $('[name=pdate]', r).value, amount: parseAmount($('[name=pamt]', r).value), done: !!(old[r.dataset.id] || {}).done,
      })).filter((x) => x.date && x.amount);
    }
    if (isNew) S.funds.push(rec);
    else S.funds = S.funds.map((x) => (x.id === rec.id ? rec : x));

    // ضبط الرصيد: نسجّل الفرق كتسوية (cat=init)
    const raw = credit ? form.owed.value : jam ? form.paid.value : form.bal.value;
    if (raw.trim() !== '') {
      const v = parseAmount(raw) || 0;
      const target = credit ? -v : v;
      const diff = target - (balances()[rec.id] || 0);
      if (diff) S.txs.push({ id: uid(), ts: Date.now(), type: diff > 0 ? 'income' : 'expense', amount: Math.abs(diff), fund: rec.id, cat: 'init', date: today(), note: isNew ? '' : 'تسوية رصيد' });
    }
    save(); closeSheet(); render();
    toast(isNew ? 'تمت الإضافة ✓' : 'تم الحفظ ✓');
  });
}

const payoutRow = (x) => `<div class="payout-row" data-id="${x.id}">
  <input type="date" name="pdate" value="${x.date}">
  <input name="pamt" inputmode="decimal" placeholder="المبلغ" value="${x.amount ? x.amount / 1000 : ''}">
  ${x.done ? '<span class="paid">✓</span>' : '<button type="button" class="btn sm danger" data-rmp>✕</button>'}
</div>`;

/* ---------- jamiya payout ---------- */
function payoutForm(fundId, pid) {
  const f = fundById(fundId);
  const x = (f.payouts || []).find((p) => p.id === pid);
  if (!x) return;
  const def = S.funds.find((g) => g.name.includes('الطوارئ')) || fundById(S.plan.landing) || S.funds[0];
  const sh = openSheet(`
    <h2>📥 استلام ${esc(f.name)}</h2>
    <form id="pof">
      <label class="amount-field"><input name="amount" inputmode="decimal" value="${x.amount / 1000}"><span>${CUR}</span></label>
      <label class="field"><span>حطيتها في</span><select name="to">${fundOptions(def.id, f.id)}</select></label>
      <label class="field"><span>التاريخ</span><input type="date" name="date" value="${x.date <= today() ? x.date : today()}"></label>
      <div class="actions"><button class="btn primary" type="submit">تسجيل الاستلام</button></div>
    </form>`);
  $('#pof', sh).addEventListener('submit', (e) => {
    e.preventDefault();
    const fm = e.target;
    const amount = parseAmount(fm.amount.value);
    if (!amount) { toast('أدخل المبلغ'); return; }
    S.txs.push({ id: uid(), ts: Date.now(), type: 'transfer', amount, fund: f.id, to: fm.to.value, date: fm.date.value || today(), note: 'استلام جمعية' });
    x.done = true;
    save(); closeSheet(); render(); toast('تم تسجيل الاستلام 🎉');
  });
}

/* ---------- obligations ---------- */
function oblForm(o) {
  const isNew = !o;
  const bills = S.funds.find((f) => f.name.includes('الالتزامات')) || fundById(S.plan.landing) || S.funds[0];
  if (!bills) { toast('أضف حساباً أولاً'); return; }
  o = o ? { ...o } : { name: '', icon: '🧾', amount: 0, from: bills.id, to: '', cat: 'bills', start: '', end: '' };
  const jams = S.funds.filter(isJamiya);
  const sh = openSheet(`
    <h2>${isNew ? 'التزام جديد' : 'تعديل الالتزام'}</h2>
    <form id="of" autocomplete="off">
      <div class="row2" style="grid-template-columns:70px 1fr">
        <label class="field"><span>رمز</span><input name="icon" value="${esc(o.icon)}" maxlength="4" style="text-align:center"></label>
        <label class="field"><span>الاسم</span><input name="name" value="${esc(o.name)}" maxlength="30" placeholder="مثال: الوالدة" required></label>
      </div>
      <label class="field"><span>المبلغ الشهري</span><input name="amount" inputmode="decimal" placeholder="0.000" value="${o.amount ? o.amount / 1000 : ''}" required></label>
      <label class="field"><span>يُدفع من حساب</span><select name="from">${fundOptions(o.from)}</select></label>
      <label class="field"><span>النوع</span><select name="to">
        <option value="">مصروف</option>
        ${jams.map((j) => `<option value="${j.id}" ${o.to === j.id ? 'selected' : ''}>🤝 قسط في ${esc(j.name)}</option>`).join('')}
      </select></label>
      <label class="field" id="ocat"><span>التصنيف</span><select name="cat">${S.cats.expense.map((c) => `<option value="${c.id}" ${o.cat === c.id ? 'selected' : ''}>${c.icon} ${esc(c.name)}</option>`).join('')}</select></label>
      <div class="row2">
        <label class="field"><span>يبدأ من (اختياري)</span><input type="month" name="start" value="${o.start}"></label>
        <label class="field"><span>ينتهي في (اختياري)</span><input type="month" name="end" value="${o.end}"></label>
      </div>
      <div class="actions">
        ${isNew ? '' : '<button type="button" class="btn danger" id="del">حذف</button>'}
        <button class="btn primary" type="submit">حفظ</button>
      </div>
    </form>`);
  const form = $('#of', sh);
  const paint = () => { $('#ocat', sh).hidden = !!form.to.value; };
  paint();
  form.to.addEventListener('change', paint);
  sh.addEventListener('click', async (e) => {
    if (!e.target.closest('#del')) return;
    if (!await ask(`حذف "${o.name}"؟ (العمليات المسجلة تبقى)`)) return;
    S.obls = S.obls.filter((x) => x.id !== o.id);
    save(); closeSheet(); render();
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const amount = parseAmount(form.amount.value);
    if (!form.name.value.trim() || !amount) { toast('اكتب الاسم والمبلغ'); return; }
    if (form.start.value && form.end.value && form.start.value > form.end.value) { toast('تاريخ البداية بعد النهاية'); return; }
    const rec = { id: o.id || uid(), name: form.name.value.trim(), icon: form.icon.value.trim() || '🧾', amount, from: form.from.value, to: form.to.value, cat: form.cat.value, start: form.start.value, end: form.end.value };
    if (isNew) S.obls.push(rec); else S.obls = S.obls.map((x) => (x.id === rec.id ? rec : x));
    save(); closeSheet(); render(); toast('تم الحفظ ✓');
  });
}

function payObl(o, ts = Date.now()) {
  const tx = { id: uid(), ts, amount: o.amount, fund: o.from, date: today(), note: o.name, obl: o.id };
  if (o.to && fundById(o.to)) Object.assign(tx, { type: 'transfer', to: o.to });
  else Object.assign(tx, { type: 'expense', cat: o.cat || 'bills' });
  S.txs.push(tx);
}

/* ---------- salary / bonus distribution ---------- */
function receiveForm(kind) {
  const P = S.plan;
  const landing = fundById(P.landing) || S.funds.find((f) => !isCredit(f));
  if (!landing) { toast('أضف حساباً أولاً'); return fundForm(); }
  const isSalary = kind === 'salary';
  let incCat = isSalary ? 'salary' : 'bonus';
  const rows = S.funds.filter((f) => f.id !== landing.id);
  const sh = openSheet(`
    <h2>${isSalary ? '💰 استلمت الراتب' : '🎉 بونص / أوفرتايم'}</h2>
    <form id="rf" autocomplete="off">
      ${isSalary ? '' : `<div class="seg seg2"><button type="button" data-ic="bonus">🎉 بونص</button><button type="button" data-ic="overtime">⏱️ أوفرتايم</button></div>`}
      <label class="amount-field"><input name="amount" inputmode="decimal" placeholder="0.000" value="${isSalary && P.salary ? P.salary / 1000 : ''}" aria-label="المبلغ"><span>${CUR}</span></label>
      <div class="row2">
        <label class="field"><span>نزل في حساب</span><select name="landing">${fundOptions(landing.id)}</select></label>
        <label class="field"><span>التاريخ</span><input type="date" name="date" value="${today()}"></label>
      </div>
      <div class="field"><span>التوزيع ${isSalary ? '(من خطة الراتب)' : '(بالنسب من خطة البونص)'}</span>
        <div class="list">${rows.map((f) => `
          <div class="tx alloc-row"><span class="tx-ic">${f.icon}</span>
            <span class="tx-main"><b>${esc(f.name)}</b><small>${esc(f.bank || '')}${isCredit(f) ? ' · سداد' : ''}${isSalary && oblTotalFor(f.id, monthOf(today())) ? ` · يشمل التزامات ${moneyTxt(oblTotalFor(f.id, monthOf(today())))}` : ''}${!isSalary && P.bonus[f.id] ? ` · ${P.bonus[f.id]}%` : ''}</small></span>
            <input class="alloc" data-id="${f.id}" inputmode="decimal" placeholder="0" value="${isSalary && ((P.alloc[f.id] || 0) + oblTotalFor(f.id, monthOf(today()))) ? ((P.alloc[f.id] || 0) + oblTotalFor(f.id, monthOf(today()))) / 1000 : ''}">
          </div>`).join('')}
        </div>
      </div>
      <p class="remain" id="remain"></p>
      <label class="check"><input type="checkbox" name="keep"> احفظ هذه الأرقام كخطة دائمة</label>
      <div class="actions"><button class="btn primary" type="submit">تسجيل وتوزيع</button></div>
    </form>`);
  const form = $('#rf', sh);
  const inputs = $$('.alloc', sh);

  function recompute(fromAmount) {
    const amount = parseAmount(form.amount.value);
    if (!isSalary && fromAmount) {
      inputs.forEach((i) => { const pct = P.bonus[i.dataset.id] || 0; i.value = pct && amount ? (Math.round(amount * pct / 100) / 1000) : ''; });
    }
    const used = inputs.reduce((a, i) => a + parseAmount(i.value), 0);
    const land = fundById(form.landing.value);
    const left = amount - used;
    $('#remain', sh).innerHTML = left < 0
      ? `<span class="neg">⚠️ التوزيع أكبر من المبلغ بـ ${money(-left)}</span>`
      : `يبقى في <b>${esc(land ? land.name : '')}</b>: <b>${money(left)}</b> ${CUR}`;
  }
  const paintCat = () => $$('[data-ic]', sh).forEach((b) => b.classList.toggle('on', b.dataset.ic === incCat));
  paintCat();
  recompute(true);
  setTimeout(() => form.amount.focus(), 250);
  form.amount.addEventListener('input', () => recompute(true));
  form.landing.addEventListener('change', () => recompute(false));
  inputs.forEach((i) => i.addEventListener('input', () => recompute(false)));
  sh.addEventListener('click', async (e) => { const b = e.target.closest('[data-ic]'); if (b) { incCat = b.dataset.ic; paintCat(); } });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const amount = parseAmount(form.amount.value);
    if (!amount) { toast('أدخل المبلغ'); form.amount.focus(); return; }
    const land = form.landing.value;
    const parts = inputs.map((i) => ({ to: i.dataset.id, amount: parseAmount(i.value) })).filter((x) => x.amount && x.to !== land);
    const used = parts.reduce((a, x) => a + x.amount, 0);
    if (used > amount) { toast('التوزيع أكبر من المبلغ'); return; }
    const date = form.date.value || today();
    let ts = Date.now();
    S.txs.push({ id: uid(), ts: ts++, type: 'income', amount, fund: land, cat: incCat, date, note: '' });
    for (const x of parts) S.txs.push({ id: uid(), ts: ts++, type: 'transfer', amount: x.amount, fund: land, to: x.to, date, note: 'توزيع الراتب' });
    if (form.keep.checked) {
      P.landing = land;
      if (isSalary) {
        P.salary = amount;
        const ym = monthOf(form.date.value || today());
        P.alloc = Object.fromEntries(inputs.map((i) => [i.dataset.id, Math.max(0, parseAmount(i.value) - oblTotalFor(i.dataset.id, ym))]));
      } else {
        P.bonus = Object.fromEntries(inputs.map((i) => [i.dataset.id, Math.round((parseAmount(i.value) / amount) * 100)]).filter(([, v]) => v > 0));
      }
    }
    save(); closeSheet();
    if (isSalary && S.obls.some((o) => oblActive(o, cycleMonth()) && !oblPaid(o))) { go('obls'); toast('تم التوزيع ✓ — الحين سدّد التزاماتك'); }
    else { render(); toast(`تم التسجيل وتوزيع ${parts.length} تحويلات ✓`); }
  });
}

/* ---------- plan editor ---------- */
function planForm() {
  const P = S.plan;
  const landing = fundById(P.landing) || S.funds.find((f) => !isCredit(f));
  if (!landing) { toast('أضف حساباً أولاً'); return; }
  const sh = openSheet(`
    <h2>📋 خطة توزيع الدخل</h2>
    <form id="pf" autocomplete="off">
      <div class="row2">
        <label class="field"><span>الراتب ينزل في</span><select name="landing">${fundOptions(landing.id)}</select></label>
        <label class="field"><span>صافي الراتب المتوقع</span><input name="salary" inputmode="decimal" placeholder="0.000" value="${P.salary ? P.salary / 1000 : ''}"></label>
      </div>
      <div class="plan-head"><span></span><span>من الراتب (ر.ع)</span><span>من البونص %</span></div>
      <div class="list">${S.funds.map((f) => `
        <div class="tx plan-row" data-row="${f.id}"><span class="tx-ic">${f.icon}</span>
          <span class="tx-main"><b>${esc(f.name)}</b><small>${esc(f.bank || '')}${oblTotalFor(f.id, monthOf(localISO(paydayInfo().next))) ? ` · + التزامات ${moneyTxt(oblTotalFor(f.id, monthOf(localISO(paydayInfo().next))))}` : ''}</small></span>
          <input data-a="${f.id}" inputmode="decimal" placeholder="0" value="${P.alloc[f.id] ? P.alloc[f.id] / 1000 : ''}">
          <input data-b="${f.id}" inputmode="numeric" placeholder="0" value="${P.bonus[f.id] || ''}">
        </div>`).join('')}
      </div>
      <p class="remain" id="premain"></p>
      <div class="actions"><button class="btn primary" type="submit">حفظ الخطة</button></div>
    </form>`);
  const form = $('#pf', sh);
  function paint() {
    const land = form.landing.value;
    $$('[data-row]', sh).forEach((r) => { r.hidden = r.dataset.row === land; });
    const vis = (sel) => $$(sel, sh).filter((i) => !i.closest('[data-row]').hidden);
    const sal = parseAmount(form.salary.value);
    const nym = monthOf(localISO(paydayInfo().next));
    const used = vis('[data-a]').reduce((a, i) => a + parseAmount(i.value) + oblTotalFor(i.dataset.a, nym), 0);
    const pct = vis('[data-b]').reduce((a, i) => a + (parseInt(i.value, 10) || 0), 0);
    const lf = fundById(land);
    $('#premain', sh).innerHTML = `
      الراتب: يبقى في <b>${esc(lf ? lf.name : '')}</b> ${sal - used < 0 ? `<span class="neg">${money(sal - used)}</span>` : `<b>${money(sal - used)}</b>`} ${CUR}<br>
      البونص: يبقى في <b>${esc(lf ? lf.name : '')}</b> <b class="${pct > 100 ? 'neg' : ''}">${100 - pct}%</b>`;
  }
  paint();
  form.addEventListener('input', paint);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const land = form.landing.value;
    const pct = $$('[data-b]', sh).filter((i) => i.dataset.b !== land).reduce((a, i) => a + (parseInt(i.value, 10) || 0), 0);
    if (pct > 100) { toast('مجموع نسب البونص أكثر من 100%'); return; }
    P.landing = land;
    P.salary = parseAmount(form.salary.value);
    P.alloc = Object.fromEntries($$('[data-a]', sh).filter((i) => i.dataset.a !== land).map((i) => [i.dataset.a, parseAmount(i.value)]));
    P.bonus = Object.fromEntries($$('[data-b]', sh).filter((i) => i.dataset.b !== land).map((i) => [i.dataset.b, Math.min(100, Math.max(0, parseInt(i.value, 10) || 0))]).filter(([, v]) => v > 0));
    save(); closeSheet(); render(); toast('تم حفظ الخطة ✓');
  });
}

/* ---------- categories manager ---------- */
function catsManager(type) {
  const title = type === 'expense' ? 'تصنيفات المصروف' : 'تصنيفات الدخل';
  const sh = openSheet(`
    <h2>${title}</h2>
    <div class="list" id="catList">${S.cats[type].map((c) => `
      <div class="tx"><span class="tx-ic">${c.icon}</span><span class="tx-main"><b>${esc(c.name)}</b></span>
      ${c.id === 'other' ? '<small class="muted">أساسي</small>' : `<button class="btn sm danger" data-delcat="${c.id}">حذف</button>`}</div>`).join('')}
    </div>
    <form id="cf" class="row2" style="margin-top:14px;grid-template-columns:70px 1fr auto;align-items:end" autocomplete="off">
      <label class="field" style="margin:0"><span>رمز</span><input name="icon" value="🏷️" maxlength="4" style="text-align:center"></label>
      <label class="field" style="margin:0"><span>تصنيف جديد</span><input name="name" maxlength="24" placeholder="الاسم" required></label>
      <button class="btn primary sm" style="height:48px">إضافة</button>
    </form>`);
  sh.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-delcat]');
    if (!b) return;
    const id = b.dataset.delcat;
    const used = S.txs.filter((t) => t.type === type && t.cat === id).length;
    if (!await ask(used ? `هذا التصنيف مستخدم في ${used} عملية، سيتم نقلها إلى "أخرى". متابعة؟` : 'حذف التصنيف؟')) return;
    S.txs.forEach((t) => { if (t.type === type && t.cat === id) t.cat = 'other'; });
    S.cats[type] = S.cats[type].filter((c) => c.id !== id);
    save(); render(); catsManager(type);
  });
  $('#cf', sh).addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    const name = f.name.value.trim();
    if (!name) return;
    S.cats[type].splice(Math.max(0, S.cats[type].length - 1), 0, { id: uid(), name, icon: f.icon.value.trim() || '🏷️' });
    save(); render(); catsManager(type);
  });
}

/* ---------------- backup ---------------- */
function download(name, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

async function shareOrDownload(name, content, mime) {
  if (inFrame) { copySheet(name.endsWith('.csv') ? '📊 بيانات Excel (CSV)' : '💾 نسخة احتياطية', content); return true; }
  const file = new File([content], name, { type: mime });
  if (navigator.canShare && navigator.canShare({ files: [file] }) && /iphone|ipad|android/i.test(navigator.userAgent)) {
    try { await navigator.share({ files: [file], title: name }); return true; }
    catch (err) { if (err.name === 'AbortError') return false; }
  }
  download(name, content, mime);
  return true;
}

async function exportJSON() {
  S.lastBackup = Date.now();
  const ok = await shareOrDownload(`wallet-backup-${today()}.json`, JSON.stringify(S, null, 2), 'application/json');
  if (ok) { save(); render(); toast('تم تصدير النسخة ✓'); }
}

function exportCSV() {
  const typeName = { income: 'دخل', expense: 'مصروف', transfer: 'تحويل' };
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [['التاريخ', 'النوع', 'المبلغ', 'الصندوق', 'إلى صندوق', 'التصنيف', 'ملاحظة']];
  for (const t of sortTxs([...S.txs])) {
    rows.push([t.date, typeName[t.type], (t.amount / 1000).toFixed(3), fundById(t.fund)?.name || '',
      t.type === 'transfer' ? fundById(t.to)?.name || '' : '', t.type === 'transfer' ? '' : catOf(t).name, t.note || '']);
  }
  const csv = '﻿' + rows.map((r) => r.map(q).join(',')).join('\r\n');
  shareOrDownload(`wallet-${today()}.csv`, csv, 'text/csv');
}

async function importData(text) {
  let d;
  try { d = JSON.parse(text); } catch { toast('النص/الملف غير صالح'); return false; }
  if (!valid(d)) { toast('هذا مو ملف نسخة احتياطية من محفظتي'); return false; }
  if (!await ask(`استيراد ${d.funds.length} حسابات و ${d.txs.length} عملية؟\nسيتم استبدال بياناتك الحالية.`)) return false;
  S = migrate(d);
  save(); closeSheet(); go('home'); toast('تم الاستيراد ✓');
  return true;
}

function importSheet() {
  const sh = openSheet(`<h2>📂 استيراد نسخة احتياطية</h2>
    <button class="btn primary" style="width:100%" id="pickFile">اختيار ملف JSON</button>
    <p class="goal-txt" style="text-align:center;margin:14px 0 8px">أو الصق محتوى النسخة هنا</p>
    <textarea class="dump" id="pasteIn" placeholder="{ ... }"></textarea>
    <div class="actions"><button class="btn" id="doPaste">استيراد من النص</button></div>`);
  $('#pickFile', sh).onclick = () => $('#importFile').click();
  $('#doPaste', sh).onclick = () => { const t = $('#pasteIn', sh).value.trim(); if (t) importData(t); else toast('الصق النص أولاً'); };
}

$('#importFile').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (file) importData(await file.text());
});

/* ---------------- events ---------------- */
document.addEventListener('click', async (e) => {
  const goEl = e.target.closest('[data-go]');
  if (goEl && !goEl.closest('#sheet')) { go(goEl.dataset.go); return; }
  const tab = e.target.closest('[data-tab]');
  if (tab && !tab.closest('#sheet')) { go(tab.dataset.tab); return; }

  const el = e.target.closest('[data-act]');
  if (!el || el.closest('#sheet')) return;
  const { act, id } = el.dataset;
  switch (act) {
    case 'add-tx': txForm(null, { fund: el.dataset.fund || (ui.view === 'fund' ? ui.fundId : null), type: el.dataset.type }); break;
    case 'edit-tx': txForm(S.txs.find((t) => t.id === id)); break;
    case 'transfer':
      if (S.funds.length < 2) { toast('تحتاج صندوقين على الأقل'); break; }
      txForm(null, { type: 'transfer', fund: el.dataset.fund }); break;
    case 'receive': receiveForm(el.dataset.kind); break;
    case 'new-obl': oblForm(); break;
    case 'edit-obl': oblForm(S.obls.find((o) => o.id === id)); break;
    case 'pay-obl': {
      const o = S.obls.find((x) => x.id === id);
      if (o) { payObl(o); save(); render(); toast(`تم سداد ${o.name} ✓`); }
      break;
    }
    case 'pay-all-obls': {
      const list = S.obls.filter((o) => oblActive(o, cycleMonth()) && !oblPaid(o));
      if (!await ask(`سداد ${list.length} التزامات بمجموع ${moneyTxt(list.reduce((a, o) => a + o.amount, 0))} ${CUR}؟`)) break;
      let ts = Date.now();
      list.forEach((o) => payObl(o, ts++));
      save(); render(); toast('تم سداد الكل ✓');
      break;
    }
    case 'payout': payoutForm(id, el.dataset.p); break;
    case 'plan': planForm(); break;
    case 'pay-card': txForm(null, { type: 'transfer', to: id, amount: Number(el.dataset.owed) || 0 }); break;
    case 'open-fund': go('fund', { fundId: id }); break;
    case 'new-fund': fundForm(); break;
    case 'edit-fund': fundForm(fundById(id)); break;
    case 'month': ui.month = shiftMonth(ui.month, Number(el.dataset.n)); render(); break;
    case 'filter': ui.filter = el.dataset.f; render(); break;
    case 'export-json': exportJSON(); break;
    case 'import-json': importSheet(); break;
    case 'export-csv': exportCSV(); break;
    case 'manage-cats': catsManager(el.dataset.type); break;
    case 'reset':
      if (await ask('مسح كل الصناديق والعمليات نهائياً؟', true) && await ask('متأكد؟ لا يمكن التراجع.', true)) {
        S = seed(); save(); go('home'); toast('تم مسح البيانات');
      }
      break;
  }
});

/* ---------------- boot ---------------- */
render();
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
