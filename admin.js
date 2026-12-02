{
const { sb, esc, $, nice } = window.SNB;
let people = [], attempts = [], mocks = [], view = 'wait';

async function boot() {
  if (!sb) return gate('Supabase is not connected yet (config.js).');
  const { data } = await sb.auth.getSession();
  if (!data.session) return gate('Please <a href="./">sign in on the main page</a> with the administrator email first.', true);
  $('who').textContent = data.session.user.email;
  const a = await sb.rpc('is_admin');
  if (!a.data) return gate('This account is not an administrator.');
  $('gate').hidden = true; $('panel').hidden = false;
  await load();
}
function gate(msg, html) { $('gate')[html ? 'innerHTML' : 'textContent'] = msg; }

async function load() {
  const [p, t, m] = await Promise.all([
    sb.from('profiles').select('*').order('created_at', { ascending: false }),
    sb.from('attempts').select('user_id,mock,percent,study,created_at'),
    sb.rpc('mock_catalog')
  ]);
  for (const r of [p, t, m]) if (r.error) return gate(nice(r.error));
  people = p.data; attempts = t.data; mocks = [{ id: 1, title: 'Mock 1 (free)', questions: 50 }, ...m.data.filter(x => x.id !== 1)];
  stats(); render(); renderMocks();
}
const waiting = x => !x.all_access && !(x.access || []).length;
function best(uid) {
  const b = {};
  for (const a of attempts) if (a.user_id === uid && !a.study) b[a.mock] = Math.max(b[a.mock] ?? 0, a.percent);
  return b;
}
function stats() {
  const w = people.filter(waiting).length, wk = Date.now() - 7 * 864e5;
  $('stats').innerHTML = [[people.length, 'sign-ups'], [w, 'waiting for access'], [people.filter(x => new Date(x.created_at) > wk).length, 'new this week'], [attempts.length, 'attempts saved']]
    .map(([n, l]) => `<div><b>${n}</b>${l}</div>`).join('');
}
function render() {
  const q = $('q').value.trim().toLowerCase();
  const rows = people.filter(x => (view === 'all' || waiting(x)) && (!q || [x.full_name, x.email, x.country].join(' ').toLowerCase().includes(q)));
  const locked = mocks.filter(m => m.id !== 1);
  $('people').tBodies[0].innerHTML = rows.length ? rows.map(x => {
    const b = best(x.id), acc = new Set(x.access || []);
    return `<tr data-id="${esc(x.id)}">
      <td><b>${esc(x.full_name || '(no name)')}</b><br><span class="miss">${esc(x.email)}${x.country ? ' · ' + esc(x.country) : ''}</span></td>
      <td>${esc(new Date(x.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }))}<br>${waiting(x) ? '<span class="pill">Waiting</span>' : '<span class="pill ok">Has access</span>'}</td>
      <td><div class="mk"><label><input type="checkbox" data-all ${x.all_access ? 'checked' : ''}> All mocks</label>${locked.map(m => `<label><input type="checkbox" data-mock="${m.id}" ${acc.has(m.id) || x.all_access ? 'checked' : ''} ${x.all_access ? 'disabled' : ''}> ${m.id}</label>`).join('')}</div></td>
      <td>${Object.keys(b).length ? Object.entries(b).map(([k, v]) => `M${esc(k)} ${v}%`).join(', ') : '<span class="miss">None yet</span>'}</td>
      <td><input data-note value="${esc(x.note || '')}" maxlength="200" aria-label="Note" style="width:100%;min-width:140px;font:15px Archivo,sans-serif;padding:8px;border:1px solid var(--line);border-radius:6px;background:var(--bg);color:var(--ink)"></td>
    </tr>`;
  }).join('') : `<tr><td colspan="5" class="miss">${view === 'wait' ? 'Nobody is waiting for access.' : 'No sign-ups yet.'}</td></tr>`;
}
function renderMocks() {
  $('mocks').tBodies[0].innerHTML = mocks.map(m => {
    const a = attempts.filter(x => x.mock === m.id && !x.study), avg = a.length ? Math.round(a.reduce((s, x) => s + x.percent, 0) / a.length) + '%' : '–';
    return `<tr><td>${esc(m.title)}</td><td>${esc(m.questions)}</td><td>${a.length}</td><td>${avg}</td></tr>`;
  }).join('');
}
async function save(tr, patch) {
  const id = tr.dataset.id, { error } = await sb.from('profiles').update(patch).eq('id', id);
  if (error) { alertRow(tr, nice(error)); return load(); }
  Object.assign(people.find(x => x.id === id), patch); stats();
}
function alertRow(tr, msg) { tr.cells[0].insertAdjacentHTML('beforeend', `<p class="err">${esc(msg)}</p>`); }

$('people').addEventListener('change', async e => {
  const tr = e.target.closest('tr'); if (!tr) return;
  const x = people.find(p => p.id === tr.dataset.id);
  if (e.target.matches('[data-all]')) { await save(tr, { all_access: e.target.checked }); render(); }
  else if (e.target.matches('[data-mock]')) {
    const ids = [...tr.querySelectorAll('[data-mock]:checked')].map(c => +c.dataset.mock).sort((a, b) => a - b);
    await save(tr, { access: ids }); if (view === 'wait' && !waiting(x)) setTimeout(render, 900);
  } else if (e.target.matches('[data-note]')) await save(tr, { note: e.target.value.trim() });
});
$('q').addEventListener('input', render);
document.querySelector('.tools').addEventListener('click', e => {
  const c = e.target.closest('[data-v]'); if (!c) return;
  view = c.dataset.v; for (const b of document.querySelectorAll('[data-v]')) b.classList.toggle('on', b === c); render();
});
$('csv').onclick = () => {
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [['Name', 'Email', 'Country', 'Signed up', 'All mocks', 'Mocks', 'Best scores', 'Note'].map(q).join(',')]
    .concat(people.map(x => { const b = best(x.id); return [x.full_name, x.email, x.country, x.created_at.slice(0, 10), x.all_access ? 'yes' : '', (x.access || []).join(' '), Object.entries(b).map(([k, v]) => `M${k} ${v}%`).join(' '), x.note].map(q).join(','); }));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv' }));
  a.download = `snb-signups-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
};
$('up').addEventListener('submit', async e => {
  e.preventDefault(); $('uperr').textContent = '';
  try {
    const id = +$('mid').value; if (!(id >= 2)) throw new Error('Use a mock number of 2 or more (Mock 1 is the free one on the website).');
    const qs = JSON.parse(await $('mfile').files[0].text());
    if (!Array.isArray(qs) || !qs.length || !qs.every(q => q.s && Array.isArray(q.o) && q.o.length === 4 && q.a >= 0 && q.a < 4 && q.r && q.c)) throw new Error('The file is not in the right format (a list of questions with s, o, a, r and c).');
    const { error } = await sb.from('mocks').upsert({ id, title: $('mtitle').value.trim() || `Mock ${id}`, questions: qs });
    if (error) throw error;
    $('uperr').textContent = `Saved Mock ${id} with ${qs.length} questions.`; e.target.reset(); await load();
  } catch (err) { $('uperr').textContent = nice(err); }
});
boot().catch(err => gate(nice(err)));
}
