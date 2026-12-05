'use strict';
const bridge = window.api;
const REPO = 'https://github.com/Squagg/skyrim-servers';

// Look and feel per server. Logic lives in ../servers.js.
const UI = {
  Daedric: { cls: 'daedric', sub: 'Daedric Launcher  ·  Mods by Vortex', fx: 'embers' },
  Greymarch: { cls: 'greymarch', html: 'Greymarch <em>Online</em>', sub: 'Greymarch Launcher  ·  Mods by Vortex', fx: 'mist' },
  Keizaal: { cls: 'keizaal', sub: 'Keizaal Launcher  ·  Mods by its launcher', fx: 'fire' },
  Mereth: { cls: 'mereth', sub: 'BStarRP SkyMP Launcher  ·  Mods by its launcher', fx: 'mist' },
  Singleplayer: { cls: 'solo', sub: 'Plain Skyrim, away from your servers  ·  Your own mods by Vortex', fx: 'snow', kicker: 'OFFLINE' },
};
const SP = 'Singleplayer';

const ART = {
  Singleplayer: `
    <svg viewBox="0 0 540 420" preserveAspectRatio="xMidYMax slice">
      <defs><linearGradient id="spRock" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a5566"/><stop offset="1" stop-color="#1a2029"/></linearGradient></defs>
      <g transform="translate(0 165)">
      <path d="M0 260l70-60 40 20 60-70 40 30 80-110 70 90 40-30 70 80 70-40V420H0z" fill="#3b4656" opacity=".85"/>
      <path d="M290 70l-50 70 20-6 16 22 14-30 20 24 16-10z" fill="#e8eef5" opacity=".75"/>
      <path d="M0 320l100-70 60 24 90-80 80 70 70-36 140 70V420H0z" fill="url(#spRock)"/>
      <path d="M250 194l-30 30 16-4 10 14 10-20 14 14 10-8z" fill="#dfe7f0" opacity=".6"/>
      <path d="M0 420v-60q120-26 270-10t270-12v82z" fill="#141920"/>
      </g>
    </svg>`,
  Daedric: `
    <svg viewBox="0 0 540 300" preserveAspectRatio="xMidYMax slice">
      <defs><linearGradient id="dg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#24112f"/><stop offset="1" stop-color="#0b0610"/></linearGradient></defs>
      <g fill="url(#dg)" opacity=".95">
        <path d="M300 300V118h10l4-10h28l4 10h10v182z"/>
        <path d="M372 300V150h8l3-8h22l3 8h8v158z"/>
        <path d="M430 300V96h12l5-12h34l5 12h12v216z"/>
        <path d="M512 300V136h8l3-8h20v172z"/>
        <path d="M296 120h66v-14h-66z M426 98h82v-16h-82z"/>
        <path d="M0 300V250q60-18 130-6t150-4q90-14 160 2t100-8V300z" fill="#0d0713"/>
      </g>
    </svg>`,
  Mereth: `
    <svg viewBox="0 0 540 300" preserveAspectRatio="xMidYMax slice">
      <path d="M0 210L70 140l40 30 70-90 60 70 40-30 80 80 50-40 60 50 70-40V300H0z" fill="#4b5f69" opacity=".55"/>
      <path d="M0 240l90-60 50 30 80-70 70 60 60-30 90 70 100-50V300H0z" fill="#33434b" opacity=".85"/>
      <g fill="#1b252b">
        <path d="M30 300l14-60 14 60zM58 300l10-44 10 44zM470 300l16-70 16 70zM500 300l11-48 11 48zM440 300l9-36 9 36z"/>
        <path d="M0 270q120-20 270-6t270-8V300H0z"/>
      </g>
    </svg>`,
  Greymarch: `
    <svg viewBox="0 0 540 420" preserveAspectRatio="xMidYMax slice">
      <defs>
        <radialGradient id="gmPortal" cx="50%" cy="50%" r="50%">
          <stop offset="0" stop-color="#d9f1ff"/><stop offset=".35" stop-color="#6fb8ee"/><stop offset=".75" stop-color="#2f6fb0" stop-opacity=".85"/><stop offset="1" stop-color="#1c3f6b" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="gmHalo" cx="50%" cy="50%" r="50%">
          <stop offset="0" stop-color="#7cc4ff" stop-opacity=".45"/><stop offset="1" stop-color="#7cc4ff" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="gmMound" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d2733"/><stop offset="1" stop-color="#0d131b"/></linearGradient>
      </defs>
      <path d="M0 250l60-50 50 24 70-84 54 60 46-34 70 70 60-90 60 80 70-40V420H0z" fill="#5b6c80" opacity=".5"/>
      <path d="M0 300l80-40 60 20 60-30 80 36 90-30 80 34 90-28V420H0z" fill="#33414f" opacity=".8"/>
      <path d="M140 420L300 84l160 336z" fill="url(#gmMound)"/>
      <circle class="gm-halo" cx="300" cy="218" r="120" fill="url(#gmHalo)"/>
      <circle class="gm-portal" cx="300" cy="218" r="52" fill="url(#gmPortal)"/>
      <circle cx="300" cy="218" r="50" fill="none" stroke="#bfe4ff" stroke-opacity=".5" stroke-width="2" stroke-dasharray="3 7"/>
      <g fill="#0f161f">
        <path d="M256 286h88v9h-88zM244 301h112v11H244zM230 318h140v13H230zM214 337h172v83H214z"/>
        <path d="M0 420v-36q90-22 200-12t180-4q90-12 160 6v46z"/>
      </g>
    </svg>`,
  Keizaal: `
    <svg viewBox="0 0 540 420" preserveAspectRatio="xMidYMax slice">
      <defs>
        <radialGradient id="kzFire" cx="50%" cy="50%" r="50%">
          <stop offset="0" stop-color="#ffd38a" stop-opacity=".9"/><stop offset=".4" stop-color="#e48a3a" stop-opacity=".45"/><stop offset="1" stop-color="#e48a3a" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="kzTent" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3f39"/><stop offset="1" stop-color="#1b1f1b"/></linearGradient>
      </defs>
      <path d="M0 230l50-40 40 18 60-70 50 50 40-26 70 60 50-46 60 54 60-36 60 30V420H0z" fill="#56635d" opacity=".45"/>
      <path d="M0 280l90-36 70 18 80-30 90 34 80-26 130 30V420H0z" fill="#38433e" opacity=".8"/>
      <path d="M150 352q8-76 80-82t84 82z" fill="url(#kzTent)"/>
      <path d="M176 352q6-50 56-54" fill="none" stroke="#5d625a" stroke-width="2" opacity=".6"/>
      <path d="M214 352v-30h22v30z" fill="#0d100e"/>
      <path d="M360 352l26-40 26 40z" fill="#262b27"/>
      <circle class="kz-glow" cx="300" cy="350" r="70" fill="url(#kzFire)"/>
      <path class="kz-flame" d="M300 352c-10-8-8-18 0-30 2 10 10 12 8 22 4-4 6-8 5-14 8 10 6 20-4 24z" fill="#ffb459"/>
      <g fill="#121614">
        <path d="M20 360l22-110 22 110zM48 360l16-80 16 80zM470 360l24-120 24 120zM500 360l14-70 14 70zM440 360l12-56 12 56z"/>
        <path d="M0 420v-64q100-16 270-6t270-6v76z"/>
      </g>
    </svg>`,
};

const VORTEX_ICON = '<svg viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 0 9 9"/><path d="M12 7a5 5 0 1 0 5 5"/><circle cx="12" cy="12" r="1.6"/><path d="M21 12h-3.5M17 12l1.8-1.8M17 12l1.8 1.8"/></svg>';
const GEAR = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/><circle cx="12" cy="12" r="6.6"/></svg>';

let state = null;
let view = 'servers';
let built = '';
const els = {};

function el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const titleOf = (id) => state.catalog[id].title;

async function act(promise) {
  const r = await promise;
  if (!r.ok) await showError(r.error);
  return r;
}

// ---------------------------------------------------------------- server panels

function addFx(art, fx) {
  if (fx === 'embers') {
    for (let i = 0; i < 14; i++) {
      const e = document.createElement('i');
      e.className = 'ember';
      e.style.left = `${8 + Math.random() * 84}%`;
      e.style.animationDuration = `${7 + Math.random() * 7}s`;
      e.style.animationDelay = `${-Math.random() * 12}s`;
      e.style.setProperty('--dx', `${(Math.random() * 60 - 30).toFixed(0)}px`);
      art.appendChild(e);
    }
  } else if (fx === 'snow') {
    for (let i = 0; i < 40; i++) {
      const f = document.createElement('i');
      f.className = 'flake';
      f.style.left = `${Math.random() * 100}%`;
      f.style.animationDuration = `${9 + Math.random() * 9}s`;
      f.style.animationDelay = `${-Math.random() * 18}s`;
      f.style.setProperty('--dx', `${(Math.random() * 80 - 40).toFixed(0)}px`);
      f.style.setProperty('--s', `${(1.5 + Math.random() * 2.5).toFixed(1)}px`);
      art.appendChild(f);
    }
    art.appendChild(mist(70, -10, 70));
  } else if (fx === 'fire') {
    for (let i = 0; i < 8; i++) {
      const e = document.createElement('i');
      e.className = 'ember small';
      e.style.left = `${50 + (Math.random() * 10 - 5)}%`;
      e.style.animationDuration = `${4 + Math.random() * 4}s`;
      e.style.animationDelay = `${-Math.random() * 8}s`;
      e.style.setProperty('--dx', `${(Math.random() * 40 - 20).toFixed(0)}px`);
      art.appendChild(e);
    }
    [[30, -6, 64], [52, -22, 48]].forEach(([top, delay, dur]) => art.appendChild(mist(top, delay, dur)));
  } else {
    [[44, -8, 60], [66, -20, 40], [86, -4, 50]].forEach(([top, delay, dur]) => art.appendChild(mist(top, delay, dur)));
  }
}
function mist(top, delay, dur) {
  const m = document.createElement('i');
  m.className = 'mist';
  m.style.top = `${top}%`;
  m.style.animationDelay = `${delay}s`;
  m.style.animationDuration = `${dur}s`;
  return m;
}

function buildPanels() {
  const root = document.getElementById('panels');
  root.innerHTML = '';
  for (const k of Object.keys(els)) delete els[k];
  const list = panelList();
  root.dataset.n = String(list.length);
  document.getElementById('empty').hidden = list.length > 0;
  root.hidden = list.length === 0;
  for (const id of list) {
    const u = UI[id] || { cls: 'mereth', sub: '' };
    const vortex = state.catalog[id].mods === 'vortex';
    const solo = id === SP;
    const p = el(`
      <section class="panel ${u.cls}" data-server="${id}">
        <div class="art">${ART[id] || ART.Mereth}</div>
        <div class="content">
          <div class="top"><span class="kicker">${u.kicker || 'SERVER'}</span><span class="badge">ACTIVE PROFILE</span></div>
          <h1>${u.html || esc(titleOf(id))}</h1>
          <p class="sub">${esc(u.sub)}</p>
          <div class="rule"></div>
          <dl class="rows">
            <div class="row" data-k="game"><dt>Skyrim</dt><dd><i class="dot"></i><span></span></dd></div>
            <div class="row" data-k="launcher"><dt>${solo ? 'Starts' : 'Launcher'}</dt><dd><i class="dot"></i><span></span></dd></div>
            <div class="row" data-k="mods"><dt>Mods</dt><dd><i class="dot"></i><span></span></dd></div>
            <div class="row" data-k="profile"><dt>${solo ? 'Saves' : 'Load order'}</dt><dd><i class="dot"></i><span></span></dd></div>
          </dl>
          <div class="spacer"></div>
          <div class="busy"><div class="busy-label"><span class="b-text"></span><span class="b-pct"></span></div><div class="bar"><i></i></div></div>
          <div class="actions">
            <button class="play"><span class="lbl">PLAY</span></button>
            ${vortex ? `<button class="vortex-btn" title="Open ${esc(titleOf(id))}'s Vortex" aria-label="Open ${esc(titleOf(id))}'s Vortex">${VORTEX_ICON}<span>VORTEX</span></button>` : ''}
            <button class="gear" title="Settings" aria-label="Settings">${GEAR}</button>
            <div class="menu" role="menu">
              ${solo ? '' : '<button data-act="launcher">Change launcher program…</button>'}
              <button data-act="game">Change Skyrim folder…</button>
              <hr>
              <button data-act="open">Open Skyrim folder</button>
            </div>
          </div>
        </div>
      </section>`);
    addFx(p.querySelector('.art'), u.fx);
    root.appendChild(p);

    const play = p.querySelector('.play');
    const gear = p.querySelector('.gear');
    const menu = p.querySelector('.menu');
    play.addEventListener('click', () => runBusy(id, 'Preparing', solo ? bridge.playSolo() : bridge.play(id)));
    p.querySelector('.vortex-btn')?.addEventListener('click', () => runBusy(id, 'Opening Vortex', bridge.openVortex(id)));
    gear.addEventListener('click', (e) => { e.stopPropagation(); closeMenus(menu); menu.classList.toggle('open'); });
    menu.addEventListener('click', async (e) => {
      const a = e.target.closest('button')?.dataset.act;
      if (!a) return;
      menu.classList.remove('open');
      await act({ launcher: bridge.changeLauncher, game: bridge.changeGame, open: bridge.openFolder }[a](id));
      await refresh();
    });
    els[id] = { p, play, rows: Object.fromEntries([...p.querySelectorAll('.row')].map((r) => [r.dataset.k, r])) };
  }
  built = list.join(',');
  bridge.resize(Math.max(2, list.length));
}

async function runBusy(id, label, promise) {
  closeMenus();
  if (state) { state.busy = { server: id, label, pct: null }; render(); }
  await act(promise);
  await refresh();
}

function closeMenus(except) {
  document.querySelectorAll('.menu.open').forEach((m) => { if (m !== except) m.classList.remove('open'); });
}

function setRow(row, text, level, tip) {
  row.querySelector('span').textContent = text;
  row.querySelector('span').title = tip || text;
  row.querySelector('.dot').className = `dot ${level}`;
}

const panelList = () => (state.singleplayer ? [SP] : state.enabled);

function renderPanels() {
  if (built !== panelList().join(',')) buildPanels();
  const busy = state.busy;
  for (const id of panelList()) {
    const s = state.servers[id];
    const e = els[id];
    if (!e) continue;
    const isActive = state.active === id;
    e.p.classList.toggle('active', isActive);

    if (id === SP) {
      if (s.gameOk) setRow(e.rows.game, s.game, 'ok');
      else setRow(e.rows.game, 'Clean copy made on first Play', 'warn');
      if (s.launcherOk) setRow(e.rows.launcher, `${s.launcherName} (Steam starts if needed)`, 'ok', s.launcher);
      else setRow(e.rows.launcher, 'SkyrimSE.exe, or SKSE if you add it', 'warn');
      if (s.mods) setRow(e.rows.mods, s.mods.text, s.mods.level);
      else setRow(e.rows.mods, 'None. Plain Skyrim', 'ok');
      if (isActive) setRow(e.rows.profile, 'Its own load order, INIs and saves (active)', 'ok');
      else if (s.hasProfile) setRow(e.rows.profile, 'Its own, swapped in on Play', 'ok');
      else setRow(e.rows.profile, 'Its own, made on first Play', 'warn');
    } else if (s.gameOk) setRow(e.rows.game, s.game + (id === state.steamOwner ? '  (Steam)' : ''), 'ok', s.game);
    else if (id === state.steamOwner) setRow(e.rows.game, 'Steam Skyrim not found', 'bad');
    else setRow(e.rows.game, 'Created on first Play or setup', 'warn');

    if (id !== SP) {
      if (s.targetWarn) setRow(e.rows.launcher, s.targetWarn, 'bad');
      else if (s.launcherOk) setRow(e.rows.launcher, s.launcherName, 'ok', s.launcher);
      else setRow(e.rows.launcher, 'Not found yet', 'warn', 'Install the launcher, or set it with the gear button');

      if (s.mods) setRow(e.rows.mods, s.mods.text, s.mods.level);
      else setRow(e.rows.mods, 'Waiting for the Skyrim folder', 'warn');

      if (isActive) setRow(e.rows.profile, 'Active', 'ok');
      else if (s.hasProfile) setRow(e.rows.profile, 'Stored, swapped in on Play', 'ok');
      else setRow(e.rows.profile, 'New one created on first Play', 'warn');
    }

    e.play.disabled = !!busy;
    const vb = e.p.querySelector('.vortex-btn'); if (vb) vb.disabled = !!busy;
    const mine = busy && busy.server === id;
    e.p.classList.toggle('busy-on', !!mine);
    if (mine) setBusyBar(e.p, busy);
  }
}

function setBusyBar(panel, b) {
  panel.querySelector('.b-text').textContent = b.label || 'Working';
  const bar = panel.querySelector('.bar');
  const pct = typeof b.pct === 'number' ? b.pct : null;
  panel.querySelector('.b-pct').textContent = pct === null ? '' : `${pct}%`;
  bar.classList.toggle('indeterminate', pct === null);
  bar.querySelector('i').style.width = pct === null ? '' : `${pct}%`;
}

// ---------------------------------------------------------------- launchers tab

function renderLaunchers() {
  const root = document.getElementById('cards');
  const ids = Object.keys(state.catalog).filter((x) => x !== SP);
  if (root.dataset.built !== ids.join(',')) {
    root.innerHTML = '';
    for (const id of ids) {
      const u = UI[id] || { cls: 'mereth' };
      const c = el(`
        <article class="card ${u.cls}" data-server="${id}">
          <div class="c-head">
            <div class="c-art">${ART[id] || ''}</div>
            <h3>${u.html || esc(titleOf(id))}</h3>
            <label class="switch" title="Show this server"><input type="checkbox"><i></i></label>
          </div>
          <dl class="c-rows">
            <div><dt>Launcher</dt><dd data-k="launcher"></dd></div>
            <div><dt>Skyrim</dt><dd data-k="game"></dd></div>
            <div><dt>Mods</dt><dd data-k="vortex"></dd></div>
          </dl>
          <div class="c-btns">
            <button class="btn small" data-act="launcher">Launcher…</button>
            <button class="btn small" data-act="game">Skyrim folder…</button>
            <button class="btn small" data-act="steam">Use Steam Skyrim</button>
            <button class="btn small" data-act="vortex">Use normal Vortex</button>
          </div>
        </article>`);
      c.querySelector('input').addEventListener('change', async (e) => {
        const on = e.target.checked;
        const list = Object.keys(state.catalog).filter((x) => x !== SP).filter((x) => (x === id ? on : state.enabled.includes(x)));
        const r = await act(bridge.setEnabled(list));
        if (r.ok) { state = r.value; render(); }
      });
      c.querySelector('.c-btns').addEventListener('click', async (e) => {
        const a = e.target.closest('button')?.dataset.act;
        if (!a) return;
        const fn = { launcher: bridge.changeLauncher, game: bridge.changeGame, steam: bridge.setSteamOwner, vortex: bridge.setVortexOwner }[a];
        await act(fn(id));
        await refresh();
      });
      root.appendChild(c);
    }
    root.dataset.built = ids.join(',');
  }
  for (const c of root.children) {
    const id = c.dataset.server;
    const s = state.servers[id];
    const on = state.enabled.includes(id);
    c.classList.toggle('off', !on);
    c.querySelector('input').checked = on;
    const set = (k, text, level, tip) => { const d = c.querySelector(`[data-k="${k}"]`); d.innerHTML = `<i class="dot ${level}"></i><span>${esc(text)}</span>`; d.title = tip || text; };
    if (s.targetWarn) set('launcher', s.targetWarn, 'bad');
    else if (s.launcherOk) set('launcher', s.launcherName, 'ok', s.launcher);
    else set('launcher', 'Not found yet', 'warn');
    if (s.gameOk) set('game', s.game + (id === state.steamOwner && on ? '  (Steam)' : ''), 'ok', s.game);
    else if (on && id === state.steamOwner) set('game', 'Uses the Steam Skyrim', 'warn');
    else set('game', on ? 'Gets its own folder during setup' : 'Turn on to set up', on ? 'warn' : 'off');
    if (s.vortex) set('vortex', s.vortex + (!state.vortexFound ? '  (Vortex not found)' : ''), state.vortexFound ? 'ok' : 'warn');
    else set('vortex', 'Installed by its launcher', 'ok');
    c.querySelector('[data-act="steam"]').hidden = !on || id === state.steamOwner;
    c.querySelector('[data-act="vortex"]').hidden = !on || !s.ownVortex;
  }
  document.getElementById('hardlink').checked = state.hardlink;
  const btn = document.getElementById('autoSetup');
  btn.disabled = !!state.busy || !state.enabled.length;
  btn.textContent = state.busy ? (state.busy.label + (typeof state.busy.pct === 'number' ? `  ${state.busy.pct}%` : '')) : 'Set up selected servers';
}

// ---------------------------------------------------------------- shell

function render() {
  if (!state) return;
  document.getElementById('tabServers').classList.toggle('on', view === 'servers');
  document.getElementById('tabLaunchers').classList.toggle('on', view === 'launchers');
  document.getElementById('viewServers').hidden = view !== 'servers';
  document.getElementById('viewLaunchers').hidden = view !== 'launchers';
  renderPanels();
  renderLaunchers();
  const solo = document.getElementById('soloBtn');
  solo.classList.toggle('on', state.singleplayer);
  solo.setAttribute('aria-pressed', String(state.singleplayer));
  solo.disabled = !!state.busy;
  solo.title = state.singleplayer ? 'Turn off to bring your servers back' : 'Put your servers away and play plain Skyrim';
  const t = state.active && state.catalog[state.active] ? titleOf(state.active) : null;
  document.getElementById('footLeft').innerHTML = (state.singleplayer ? 'Singleplayer mode: <b>your servers are put away</b>'
    : t ? `Load order and INIs in use: <b>${esc(t)}</b>` : 'Pick your servers in the Launchers tab') +
    (state.version ? `<span class="ver">v${esc(state.version)}</span>` : '');
}

function setView(v) { view = v; render(); }

async function refresh() {
  const r = await bridge.state();
  if (r.ok) { state = r.value; render(); }
}

async function runSetup() {
  if (state) { state.busy = { server: state.enabled[0], label: 'Setting up', pct: null }; render(); }
  const r = await act(bridge.autoSetup());
  await refresh();
  if (r.ok && r.value) {
    const todo = r.value.filter((x) => x.level !== 'done').length;
    await showModal({
      title: todo ? 'Setup done, a few steps left' : 'Setup done',
      message: todo ? 'Everything that could be automated is done. The items marked with an arrow need you, once:' : 'Everything is ready. Switch to the Servers tab and press Play.',
      report: r.value,
      buttons: [{ label: 'Go to Servers', value: true, primary: true }],
    });
    setView('servers');
  }
}

// ---------------------------------------------------------------- modal

const modalQueue = [];
let modalOpen = false;

function showModal(m) {
  return new Promise((resolve) => {
    modalQueue.push({ ...m, resolve });
    if (!modalOpen) nextModal();
  });
}

function nextModal() {
  const m = modalQueue.shift();
  const back = document.getElementById('modal');
  if (!m) { modalOpen = false; back.classList.remove('open'); back.setAttribute('aria-hidden', 'true'); return; }
  modalOpen = true;
  back.querySelector('.modal').classList.toggle('error', !!m.error);
  back.querySelector('.modal').classList.toggle('wide', !!m.report);
  document.getElementById('mTitle').textContent = m.title;
  document.getElementById('mText').textContent = m.message;
  const rep = document.getElementById('mReport');
  rep.hidden = !m.report;
  rep.innerHTML = '';
  if (m.report) {
    let last = null;
    for (const x of m.report) {
      if (x.server !== last) { rep.appendChild(el(`<li class="r-server">${esc(titleOf(x.server))}</li>`)); last = x.server; }
      rep.appendChild(el(`<li class="r-${x.level}"><b>${x.level === 'done' ? '✓' : x.level === 'todo' ? '→' : '!'}</b><span>${esc(x.text)}</span></li>`));
    }
  }
  const wrap = document.getElementById('mButtons');
  wrap.innerHTML = '';
  let primary = null;
  for (const b of m.buttons) {
    const btn = document.createElement('button');
    btn.textContent = b.label;
    if (b.primary) { btn.className = 'primary'; primary = btn; }
    btn.addEventListener('click', () => { m.resolve(b.value); nextModal(); });
    wrap.appendChild(btn);
  }
  back.classList.add('open');
  back.setAttribute('aria-hidden', 'false');
  (primary || wrap.lastChild).focus();
}

function showError(message) {
  return showModal({ title: 'Something went wrong', message, buttons: [{ label: 'OK', value: true, primary: true }], error: true });
}

// ---------------------------------------------------------------- wiring

bridge.onPrompt(async (p) => { bridge.answer(p.id, await showModal(p)); });
bridge.onProgress((b) => { if (!state) return; state.busy = b; render(); });

document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => setView(t.dataset.view)));
document.getElementById('goLaunchers').addEventListener('click', () => setView('launchers'));
document.getElementById('autoSetup').addEventListener('click', runSetup);
document.getElementById('hardlink').addEventListener('change', async (e) => { const r = await act(bridge.setHardlink(e.target.checked)); if (r.ok) { state = r.value; render(); } });
document.getElementById('soloBtn').addEventListener('click', async () => {
  if (!state || state.busy) return;
  const on = !state.singleplayer;
  view = 'servers';
  state.busy = { server: SP, label: 'Preparing', pct: null };
  render();
  await act(bridge.setSolo(on));
  await refresh();
});
document.getElementById('btnMin').addEventListener('click', () => bridge.win('min'));
document.getElementById('btnClose').addEventListener('click', () => bridge.win('close'));
document.getElementById('openLog').addEventListener('click', () => act(bridge.openLog()));
document.getElementById('openRepo').addEventListener('click', () => act(bridge.openUrl(REPO)));
window.addEventListener('focus', () => { if (!state || !state.busy) refresh(); });
document.addEventListener('click', () => closeMenus());
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  closeMenus();
  if (modalOpen) {
    const cancel = [...document.querySelectorAll('#mButtons button')].find((b) => !b.classList.contains('primary'));
    (cancel || document.querySelector('#mButtons button')).click();
  }
});

(async () => {
  const r = await bridge.init();
  if (!r.ok) { await showError(r.error); return; }
  state = r.value;
  view = state.firstRun || !state.enabled.length ? 'launchers' : 'servers';
  if (state.firstRun) {
    document.getElementById('lIntro').textContent = 'Welcome. Turn on the servers you play, then press "Set up selected servers". Each server gets its own Skyrim folder and load order, and Vortex servers get their own Vortex, so they never break each other.';
  }
  render();
})();
