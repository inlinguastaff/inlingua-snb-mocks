{
const { C, sb, esc, $, store, DOM, SUB, nice } = window.SNB;
const L = 'ABCD', TARGET = C.passTarget || 70;
let user = null, isAdmin = false, catalog = [], history = {}, Q = {}, S = null, timer = null, filter = 'wrong', authMode = 'signup';

for (const el of document.querySelectorAll('.contact')) el.textContent = C.contactEmail || '';

function views(v) { for (const id of ['home', 'authv', 'examv', 'resv']) $(id).hidden = id !== v; scrollTo(0, 0); }
function banner(msg) { $('status').hidden = !msg; $('status').textContent = msg || ''; }

// ---------- data loading ----------
async function loadQuestions(m) {
  if (Q[m]) return Q[m];
  if (m === 1) { const r = await fetch('mock1.json'); if (!r.ok) throw new Error('Mock 1 could not be loaded.'); Q[1] = await r.json(); return Q[1]; }
  if (!sb) throw new Error('Sign-in is not available right now.');
  const { data, error } = await sb.from('mocks').select('questions').eq('id', m).maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('This mock is not unlocked for your account yet.');
  return (Q[m] = data.questions);
}
async function refresh() {
  user = null; isAdmin = false; catalog = []; history = {};
  if (sb) {
    const { data } = await sb.auth.getSession();
    user = data.session ? data.session.user : null;
    const cat = await sb.rpc('mock_catalog');
    if (!cat.error) catalog = cat.data || [];
    if (user) {
      const a = await sb.rpc('is_admin'); isAdmin = !!a.data;
      const h = await sb.from('attempts').select('mock,percent,created_at').order('created_at');
      for (const r of h.data || []) (history[r.mock] = history[r.mock] || []).push({ p: r.percent, d: new Date(r.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) });
    }
  }
  if (!user) history = store.get('snb-hist') || {};
  header(); home();
}
function header() {
  $('acct').innerHTML = user
    ? `<span class="who">${esc(user.email)}</span>${isAdmin ? '<a class="btn sm ghost" href="admin.html">Admin</a>' : ''}<button class="link" id="outb">Sign out</button>`
    : (sb ? '<button class="link" data-go="signin">Sign in</button><button class="btn sm" data-go="signup">Sign up</button>' : '');
}

// ---------- home ----------
function ring(p) {
  const r = 26, c = 2 * Math.PI * r, d = p == null ? 0 : c * p / 100;
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="${r}" fill="none" stroke="var(--line)" stroke-width="7"/>${p ? `<circle cx="32" cy="32" r="${r}" fill="none" stroke="${p >= TARGET ? 'var(--ok)' : 'var(--blue)'}" stroke-width="7" stroke-dasharray="${d} ${c}" transform="rotate(-90 32 32)" stroke-linecap="round"/>` : ''}<text x="32" y="37" text-anchor="middle" font-size="15" font-weight="700" fill="var(--ink)">${p == null ? '–' : p + '%'}</text></svg>`;
}
function home() {
  const live = store.get('snb-live');
  const list = [{ id: 1, title: 'Mock 1', unlocked: true, free: true }, ...catalog.filter(m => m.id !== 1)];
  $('tiles').innerHTML = list.map(m => {
    const h = history[m.id] || [], best = h.length ? Math.max(...h.map(x => x.p)) : null, last = h[h.length - 1];
    const resume = live && live.m === m.id && (!live.uid || live.uid === (user && user.id));
    let btn;
    if (m.unlocked) btn = `<button class="btn${resume ? '' : ' ghost'}" data-m="${m.id}">${resume ? 'Resume' : 'Start'}</button>`;
    else if (user) btn = `<p class="lock">Locked. We'll unlock it for your account after review.</p>`;
    else btn = `<button class="btn ghost" data-go="signup">Sign up to unlock</button>`;
    return `<div class="tile${m.free ? ' free' : ''}"><h2>${esc(m.title)}${m.free ? '<span class="tag">Free</span>' : ''}</h2><div class="ring">${ring(best)}<small>${h.length ? `Best ${best}%<br>Last ${last.p}% on ${esc(last.d)}<br>${h.length} attempt${h.length > 1 ? 's' : ''}` : (m.unlocked ? 'Not attempted yet' : '50 questions')}</small></div>${btn}</div>`;
  }).join('');
  if (!sb) banner('Accounts are not switched on yet. Mock 1 is available below.');
  views('home');
}

// ---------- sign up / sign in ----------
function showAuth(mode) {
  authMode = mode; const up = mode === 'signup';
  $('atitle').textContent = up ? 'Sign up' : 'Sign in';
  $('fname').hidden = $('fcountry').hidden = $('fconsent').hidden = !up;
  $('asub').textContent = up ? 'Create account' : 'Sign in';
  $('aswap').textContent = up ? 'I already have an account' : 'I need an account';
  $('pw').autocomplete = up ? 'new-password' : 'current-password';
  $('forgot').hidden = up; $('aerr').textContent = '';
  views('authv'); $(up ? 'name' : 'email').focus();
}
async function submitAuth(e) {
  e.preventDefault(); $('aerr').textContent = '';
  const email = $('email').value.trim(), pw = $('pw').value;
  if (!/^\S+@\S+\.\S+$/.test(email)) return $('aerr').textContent = 'Please enter a valid email address.';
  if (pw.length < 8) return $('aerr').textContent = 'Please use a password of at least 8 characters.';
  $('asub').disabled = true;
  try {
    if (authMode === 'signup') {
      const name = $('name').value.trim();
      if (!name) throw new Error('Please enter your full name.');
      if (!$('consent').checked) throw new Error('Please agree to the privacy notice to create an account.');
      const { data, error } = await sb.auth.signUp({ email, password: pw, options: { data: { full_name: name, country: $('country').value.trim() } } });
      if (error) throw error;
      if (!data.session) throw new Error('Account created, but email confirmation is switched on. Please ask the site owner to switch it off.');
      await refresh(); banner('Account created. We will review it and unlock the other mocks for you soon.');
    } else {
      const { error } = await sb.auth.signInWithPassword({ email, password: pw });
      if (error) throw error;
      await refresh(); banner('');
    }
    $('pw').value = '';
  } catch (err) { $('aerr').textContent = nice(err); }
  $('asub').disabled = false;
}

// ---------- exam ----------
async function start(m, fresh) {
  let qs;
  try { qs = await loadQuestions(m); } catch (err) { banner(nice(err)); return; }
  const live = store.get('snb-live');
  if (!fresh && live && live.m === m && live.ans.length === qs.length) S = live;
  else S = { m, uid: user ? user.id : null, ans: Array(qs.length).fill(-1), flag: Array(qs.length).fill(false), i: 0, study: $('study').checked, end: Date.now() + 3600e3, t0: Date.now() };
  store.set('snb-live', S);
  $('etitle').textContent = `Mock ${m}` + (S.study ? ' · study mode' : '');
  $('clock').hidden = S.study;
  clearInterval(timer); if (!S.study) { timer = setInterval(tick, 1000); tick(); }
  views('examv'); show();
}
const N = () => Q[S.m].length;
function tick() { const left = Math.max(0, S.end - Date.now()), s = Math.round(left / 1000); $('clock').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; $('clock').classList.toggle('low', s < 300); if (left <= 0) { clearInterval(timer); finish(); } }
function show() {
  const qs = Q[S.m], q = qs[S.i], a = S.ans[S.i], done = S.study && a >= 0;
  $('qnum').textContent = `Question ${S.i + 1} of ${N()}`;
  $('stem').textContent = q.s;
  $('flagb').classList.toggle('on', S.flag[S.i]); $('flagb').setAttribute('aria-pressed', S.flag[S.i]);
  $('opts').innerHTML = q.o.map((o, j) => {
    let c = 'opt'; if (done) { if (j === q.a) c += ' right'; else if (j === a) c += ' wrong'; } else if (j === a) c += ' sel';
    return `<label class="${c}"><input type="radio" name="o" value="${j}" ${j === a ? 'checked' : ''} ${done ? 'disabled' : ''}><span class="l">${L[j]}</span><span>${esc(o)}</span></label>`;
  }).join('');
  $('why').innerHTML = done ? `<div class="why"><b>${a === q.a ? 'Correct' : 'Not quite'}: the answer is ${L[q.a]}.</b>${esc(q.r)} <span class="miss">(Test plan ${esc(q.c)} ${esc(SUB[q.c] || '')})</span></div>` : '';
  $('prevb').disabled = S.i === 0; $('nextb').textContent = S.i === N() - 1 ? 'Finish' : 'Next';
  const n = S.ans.filter(x => x >= 0).length; $('ecount').textContent = `${n}/${N()} answered`; $('pbar').style.width = n / N() * 100 + '%';
  $('cells').innerHTML = S.ans.map((x, j) => { let c = 'cell'; if (S.study && x >= 0) c += x === qs[j].a ? ' ok' : ' bad'; else if (x >= 0) c += ' ans'; if (S.flag[j]) c += ' flag'; if (j === S.i) c += ' cur'; return `<button class="${c}" data-q="${j}" aria-label="Question ${j + 1}">${j + 1}</button>`; }).join('');
}
function go(i) { S.i = Math.max(0, Math.min(N() - 1, i)); store.set('snb-live', S); show(); }
function pick(k) { if (S.study && S.ans[S.i] >= 0) return; S.ans[S.i] = k; store.set('snb-live', S); show(); }
function ask() { const n = S.ans.filter(x => x < 0).length, f = S.flag.filter(Boolean).length; $('mb').textContent = (n ? `${n} question${n > 1 ? 's are' : ' is'} unanswered. ` : 'All questions answered. ') + (f ? `${f} flagged for review. ` : '') + 'You cannot change answers after submitting.'; $('modal').classList.add('on'); $('mno').focus(); }
async function finish() {
  clearInterval(timer); $('modal').classList.remove('on');
  const qs = Q[S.m], ok = qs.filter((q, i) => S.ans[i] === q.a).length, p = Math.round(ok / qs.length * 100), mins = Math.round((Math.min(Date.now(), S.end) - S.t0) / 60000);
  S.done = { ok, p, mins }; store.del('snb-live');
  const d = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  (history[S.m] = history[S.m] || []).push({ p, d });
  if (user && sb) { const { error } = await sb.from('attempts').insert({ mock: S.m, correct: ok, total: qs.length, percent: p, minutes: S.study ? null : mins, study: !!S.study, answers: S.ans }); if (error) S.saveErr = nice(error); }
  else store.set('snb-hist', history);
  result();
}
function result() {
  const qs = Q[S.m], { ok, p, mins } = S.done, need = Math.ceil(qs.length * TARGET / 100) - ok;
  $('rtitle').textContent = `Mock ${S.m} result${S.study ? ' (study mode)' : ''}`;
  $('rscore').textContent = p + '%';
  $('rverd').textContent = `${ok} of ${qs.length} correct${S.study ? '' : `, in ${mins} min`}. ` + (need <= 0 ? `At or above the ${TARGET}% practice target.` : `${need} more correct answer${need > 1 ? 's' : ''} would reach the ${TARGET}% practice target.`) + (S.saveErr ? ` (Your score could not be saved: ${S.saveErr})` : '');
  const cta = !user && sb ? 'Want the other mocks? Sign up and we will unlock them for your account.' : '';
  $('rcta').hidden = !cta; $('rcta').innerHTML = cta ? `${esc(cta)} <button class="link" data-go="signup">Sign up</button>` : '';
  const by = {}, miss = {};
  qs.forEach((q, i) => { const dd = q.c.split('.')[0]; by[dd] = by[dd] || [0, 0]; by[dd][1]++; if (S.ans[i] === q.a) by[dd][0]++; else miss[q.c] = (miss[q.c] || 0) + 1; });
  $('doms').innerHTML = Object.keys(DOM).map(dd => { const [a, t] = by[dd] || [0, 0]; return `<div class="dom"><span>${DOM[dd]}</span><span class="tr"><i style="width:${t ? a / t * 100 : 0}%"></i></span><span>${a}/${t}</span></div>`; }).join('');
  const top = Object.entries(miss).sort((a, b) => b[1] - a[1]).slice(0, 5);
  $('miss').textContent = top.length ? 'Revise first: ' + top.map(([c, n]) => `${SUB[c]} (${c}, ${n} wrong)`).join('; ') + '.' : 'No wrong answers. Well done.';
  filter = 'wrong'; review(); views('resv');
}
function review() {
  const qs = Q[S.m];
  for (const b of $('filt').children) b.classList.toggle('on', b.dataset.f === filter);
  const rows = qs.map((q, i) => ({ q, i })).filter(({ q, i }) => filter === 'all' || (filter === 'flag' ? S.flag[i] : S.ans[i] !== q.a));
  $('rlist').innerHTML = rows.length ? rows.map(({ q, i }) => { const a = S.ans[i]; return `<div class="rv"><p class="qno">Question ${i + 1} · ${esc(q.c)} ${esc(SUB[q.c] || '')}${a < 0 ? ' · not answered' : ''}</p><p class="stem">${esc(q.s)}</p>${q.o.map((o, j) => `<div class="opt${j === q.a ? ' right' : j === a ? ' wrong' : ''}"><span class="l">${L[j]}</span><span>${esc(o)}</span></div>`).join('')}<div class="why"><b>Answer ${L[q.a]}.</b>${esc(q.r)}</div></div>`; }).join('') : '<p class="miss">Nothing to show for this filter.</p>';
}

// ---------- events ----------
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-go],[data-m],[data-q],[data-f],#outb');
  if (!t) return;
  if (t.dataset.go) showAuth(t.dataset.go);
  else if (t.dataset.m) start(+t.dataset.m, false);
  else if (t.dataset.q) go(+t.dataset.q);
  else if (t.dataset.f) { filter = t.dataset.f; review(); }
  else if (t.id === 'outb') { await sb.auth.signOut(); store.del('snb-live'); Q = { 1: Q[1] }; await refresh(); }
});
$('aform').addEventListener('submit', submitAuth);
$('aswap').onclick = () => showAuth(authMode === 'signup' ? 'signin' : 'signup');
$('opts').addEventListener('change', e => pick(+e.target.value));
$('prevb').onclick = () => go(S.i - 1);
$('nextb').onclick = () => S.i === N() - 1 ? ask() : go(S.i + 1);
$('flagb').onclick = () => { S.flag[S.i] = !S.flag[S.i]; store.set('snb-live', S); show(); };
$('endb').onclick = ask; $('mno').onclick = () => $('modal').classList.remove('on'); $('myes').onclick = finish;
$('homeb').onclick = () => { banner(''); home(); }; $('againb').onclick = () => start(S.m, true);
document.addEventListener('keydown', e => {
  if ($('examv').hidden || $('modal').classList.contains('on')) return;
  if (e.key === 'ArrowRight') go(S.i + 1); else if (e.key === 'ArrowLeft') go(S.i - 1);
  else { const k = L.indexOf(e.key.toUpperCase()); if (k >= 0 && e.key.length === 1) pick(k); }
});

refresh().catch(err => { banner(nice(err)); home(); });
}
