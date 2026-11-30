// Token Launch Radar page: renders window.RADAR (written by main.ts beside
// this folder as ../data.js). No fetch, no network: everything is in the data.
// Views: the pre-token board (sortable, filterable, one detail view per
// protocol) and the live-token set the model keeps apart. Query parameters
// preselect state so a view can be linked or captured:
//   ?detail=<slug>  open that protocol's detail view
//   ?q=<text>  ?cat=<category>  ?chain=<chain>  ?watch=1  ?sort=<key>
//   ?view=live  show the live-token table

const R = window.RADAR;
const $ = (id) => document.getElementById(id);

const money = (n) => {
  if (n === null || n === undefined) return '-';
  if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e3) return '$' + (n / 1e3).toFixed(0) + 'K';
  return '$' + n;
};
const pct = (n) => (n === null || n === undefined ? '-' : (n > 0 ? '+' : '') + n.toFixed(1) + '%');
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const params = new URLSearchParams(location.search);
const state = {
  q: params.get('q') || '',
  cat: params.get('cat') || '',
  chain: params.get('chain') || '',
  watch: params.get('watch') === '1',
  sort: params.get('sort') || 'implied',
  view: params.get('view') === 'live' ? 'live' : 'board',
  detail: params.get('detail') || '',
};

function fillStats() {
  const items = [
    [R.board_size, 'pre-token ranked'],
    [R.watchlist_size, 'watchlist covered'],
    [R.early_size, 'early finds below floor'],
    [money(R.floor_usd), 'watchlist floor'],
    [R.global_peer_multiple + 'x', 'global peer mcap/TVL'],
  ];
  $('stats').innerHTML = items.map(([v, l]) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`).join('');
  $('headline').textContent =
    `Snapshot ${R.as_of} (${esc(R.source)}). ${R.board_size} protocols that record no token yet, ` +
    `ranked by what a launch would be worth under model ${R.model_version}.`;
  $('modelBox').innerHTML =
    `<b>How a value is made:</b> implied = TVL &times; <b>peer multiple</b> (the median mcap/TVL of live ` +
    `protocols in the same category, clamped ${R.model.peer_floor}-${R.model.peer_cap}; thin categories use the ` +
    `global median) &times; <b>growth</b> (1 + clamped 7d change &times; ${R.model.growth_weight}) &times; ` +
    `<b>maturity</b> (${R.model.maturity_floor} + age up to ${R.model.maturity_days} days &times; ${R.model.maturity_range}). ` +
    `Live tokens are never ranked: the Live tab shows them at market value. Click any row for its detail and farm plan.`;
}

function fillFilters() {
  const cats = [...new Set(R.rows.map((r) => r.category).filter(Boolean))].sort();
  $('cat').innerHTML = '<option value="">All categories</option>' + cats.map((c) => `<option>${esc(c)}</option>`).join('');
  const chains = [...new Set(R.rows.flatMap((r) => r.chains))].sort();
  $('chain').innerHTML = '<option value="">All chains</option>' + chains.map((c) => `<option>${esc(c)}</option>`).join('');
  $('q').value = state.q;
  $('cat').value = state.cat;
  $('chain').value = state.chain;
  $('watchOnly').checked = state.watch;
  $('sort').value = state.sort;
}

const SORTS = {
  implied: (a, b) => b.implied_value_usd - a.implied_value_usd,
  tvl: (a, b) => b.tvl_usd - a.tvl_usd,
  growth: (a, b) => (b.change_7d ?? -1e9) - (a.change_7d ?? -1e9),
  age: (a, b) => (b.age_days ?? -1) - (a.age_days ?? -1),
  peer: (a, b) => b.model.peer_multiple - a.model.peer_multiple,
};

function visibleRows() {
  const q = state.q.trim().toLowerCase();
  return R.rows
    .filter((r) => !state.watch || r.on_watchlist)
    .filter((r) => !state.cat || r.category === state.cat)
    .filter((r) => !state.chain || r.chains.includes(state.chain))
    .filter((r) => !q || r.name.toLowerCase().includes(q) || r.slug.includes(q))
    .sort(SORTS[state.sort] || SORTS.implied);
}

function renderBoard() {
  const rows = visibleRows();
  $('rows').innerHTML = rows
    .map(
      (r) => `<tr data-slug="${esc(r.slug)}" class="${r.slug === state.detail ? 'sel' : ''}">
      <td>${r.rank}</td>
      <td><span class="name">${esc(r.name)}</span>
        <span class="badge ${r.on_watchlist ? 'w' : 'e'}">${r.on_watchlist ? 'watchlist' : 'early'}</span><br>
        <span class="slug">${esc(r.slug)}</span></td>
      <td>${esc(r.category || '-')}</td>
      <td>${esc(r.chains.join(', '))}</td>
      <td class="num">${money(r.tvl_usd)}</td>
      <td class="num ${r.change_7d > 0 ? 'up' : r.change_7d < 0 ? 'down' : ''}">${pct(r.change_7d)}</td>
      <td class="num">${r.age_days === null ? '-' : r.age_days + 'd'}</td>
      <td class="num">${r.model.peer_multiple}x</td>
      <td class="num"><b>${money(r.implied_value_usd)}</b></td></tr>`,
    )
    .join('');
  $('count').textContent = `${rows.length} of ${R.rows.length} ranked protocols shown.`;
  for (const tr of document.querySelectorAll('#rows tr')) {
    tr.addEventListener('click', () => openDetail(tr.dataset.slug));
  }
}

function renderLive() {
  $('liveRows').innerHTML = R.live
    .map(
      (r) => `<tr><td><span class="name">${esc(r.name)}</span><br><span class="slug">${esc(r.slug)}</span></td>
      <td>${esc(r.category || '-')}</td><td>${esc(r.chains.join(', '))}</td>
      <td class="num">${money(r.tvl_usd)}</td><td class="num">${money(r.mcap_usd)}</td>
      <td class="num">${r.fdv_tvl === null ? '-' : r.fdv_tvl + 'x'}</td>
      <td class="num ${r.change_7d > 0 ? 'up' : r.change_7d < 0 ? 'down' : ''}">${pct(r.change_7d)}</td></tr>`,
    )
    .join('');
  $('count').textContent =
    `${R.live.length} live-token protocols, set aside at the market's own values. ` +
    `Their category medians are the peer multiples the pre-token board is priced with.`;
}

function openDetail(slug) {
  const r = R.rows.find((x) => x.slug === slug);
  if (!r) return;
  state.detail = slug;
  const m = r.model;
  $('detail').hidden = false;
  $('detail').innerHTML = `
    <h2>${esc(r.name)} <span class="badge ${r.on_watchlist ? 'w' : 'e'}">${r.on_watchlist ? 'watchlist' : 'early find'}</span></h2>
    <div class="slug">${esc(r.slug)} · ${esc(r.category || 'no category')} · ${esc(r.chains.join(', '))} · records no token</div>
    <div class="grid">
      <div class="cell"><b>#${r.rank}</b><span>board rank</span></div>
      <div class="cell"><b>${money(r.implied_value_usd)}</b><span>implied value</span></div>
      <div class="cell"><b>${money(r.tvl_usd)}</b><span>TVL</span></div>
      <div class="cell"><b>${pct(r.change_7d)}</b><span>TVL change, 7d</span></div>
      <div class="cell"><b>${r.age_days === null ? 'unknown' : r.age_days + ' days'}</b><span>tracked since ${esc(r.listed_at || '-')}</span></div>
      <div class="cell"><b>${m.peer_multiple}x</b><span>peer multiple (${m.peer_scope}, ${m.peer_count} live peers)</span></div>
      <div class="cell"><b>${m.growth_multiplier}x</b><span>growth multiplier</span></div>
      <div class="cell"><b>${m.maturity_multiplier}x</b><span>maturity multiplier</span></div>
    </div>
    <p class="formula">check: ${money(r.tvl_usd)} TVL x ${m.peer_multiple} peer x ${m.growth_multiplier} growth x ${m.maturity_multiplier} maturity = ${money(r.implied_value_usd)} implied</p>
    <h3>Farm plan</h3>
    <ol class="steps">${r.farm_steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>`;
  $('detail').scrollIntoView({ block: 'nearest' });
  renderBoardSelection();
}

function renderBoardSelection() {
  for (const tr of document.querySelectorAll('#rows tr')) {
    tr.classList.toggle('sel', tr.dataset.slug === state.detail);
  }
}

function setView(view) {
  state.view = view;
  $('tabBoard').classList.toggle('on', view === 'board');
  $('tabLive').classList.toggle('on', view === 'live');
  $('board').hidden = view !== 'board';
  $('liveTable').hidden = view !== 'live';
  if (view === 'live') renderLive(); else renderBoard();
}

function bind() {
  $('q').addEventListener('input', (e) => { state.q = e.target.value; renderBoard(); });
  $('cat').addEventListener('change', (e) => { state.cat = e.target.value; renderBoard(); });
  $('chain').addEventListener('change', (e) => { state.chain = e.target.value; renderBoard(); });
  $('watchOnly').addEventListener('change', (e) => { state.watch = e.target.checked; renderBoard(); });
  $('sort').addEventListener('change', (e) => { state.sort = e.target.value; renderBoard(); });
  $('tabBoard').addEventListener('click', () => setView('board'));
  $('tabLive').addEventListener('click', () => setView('live'));
}

fillStats();
fillFilters();
bind();
setView(state.view);
if (state.detail) openDetail(state.detail);
