// Progressi nelle domande e ripasso a intervalli (Leitner), salvati in localStorage.
// Stato per domanda: { b: casella (0 = da rivedere), d: giorno in cui torna da ripassare }.
(() => {
  const KEY = 'neurostudio-progressi';
  const DAYS = [1, 3, 7, 16, 35]; // intervallo in giorni dopo ogni "la sapevo"
  const root = document.body.dataset.root || '';
  const PAGE = document.body.dataset.page || '';
  const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 864e5);
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const save = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage non disponibile */ } };
  const isDue = (e) => e && e.d <= today();

  // Usata anche dalla simulazione: ok = risposta saputa.
  function mark(id, ok) {
    const s = load(), b = ok ? Math.min((s[id]?.b || 0) + 1, DAYS.length) : 0;
    s[id] = { b, d: today() + (ok ? DAYS[b - 1] : 0) };
    save(s);
    return s[id];
  }
  window.NS = { mark };

  const label = (e) => !e ? '' : e.b === 0 ? 'da rivedere' : isDue(e) ? 'da ripassare oggi' : `la sai · ripasso tra ${e.d - today()} g`;

  // --- pagina di domande ---
  const heads = [...document.querySelectorAll('article p[id^="q"]')];
  if (heads.length && PAGE) {
    const qs = heads.map((p) => {
      const els = [p];
      for (let n = p.nextElementSibling; n && !n.matches('p[id^="q"], h2'); n = n.nextElementSibling) els.push(n);
      return { id: `${PAGE}#${p.id.slice(1)}`, p, els, det: els.find((e) => e.tagName === 'DETAILS') };
    }).filter((q) => q.det);

    const bar = document.createElement('div');
    bar.className = 'st-bar';
    bar.innerHTML = '<span class="st-sum" aria-live="polite"></span><label class="chk"><input type="checkbox" class="st-only"> Mostra solo le domande da ripassare</label>';
    qs[0].p.parentNode.insertBefore(bar, document.querySelector('article h2') || qs[0].p);
    const only = bar.querySelector('.st-only');

    function refresh() {
      const s = load();
      let known = 0, due = 0;
      for (const q of qs) {
        const e = s[q.id];
        if (e && e.b > 0) known++;
        if (isDue(e)) due++;
        q.badge.textContent = label(e);
        q.badge.className = 'st-badge' + (!e ? '' : e.b === 0 ? ' st-ko' : isDue(e) ? ' st-due' : ' st-ok');
        const hide = only.checked && !isDue(e);
        q.els.forEach((el) => { el.hidden = hide; });
      }
      bar.querySelector('.st-sum').textContent = `Progressi: ${known}/${qs.length} le sai · ${due} da ripassare ora`;
      document.querySelectorAll('article h2').forEach((h) => { h.hidden = only.checked; });
      navBadge();
    }

    for (const q of qs) {
      q.badge = document.createElement('span');
      q.p.append(' ', q.badge);
      const box = document.createElement('p');
      box.className = 'st-rate';
      box.innerHTML = '<button type="button" data-ok="1">✔ La sapevo</button> <button type="button" data-ok="">↻ Da rivedere</button>';
      box.addEventListener('click', (ev) => {
        const b = ev.target.closest('button');
        if (!b) return;
        mark(q.id, !!b.dataset.ok);
        q.det.open = false;
        refresh();
      });
      q.det.append(box);
    }
    only.addEventListener('change', refresh);
    if (location.hash === '#ripasso') only.checked = true;
    refresh();
    // La barra e le etichette spostano il testo: si torna sulla domanda indicata nell'indirizzo.
    const target = /^#q\d+$/.test(location.hash) && document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView({ behavior: 'instant' });
  }

  // --- home: progressi sulle schede ---
  function cards() {
    const s = load(), ids = Object.keys(s);
    document.querySelectorAll('[data-quiz]').forEach((a) => {
      const pre = a.dataset.quiz + '#', n = +a.dataset.n;
      const mine = ids.filter((k) => k.startsWith(pre));
      if (!mine.length) return;
      const known = mine.filter((k) => s[k].b > 0).length, due = mine.filter((k) => isDue(s[k])).length;
      let el = a.querySelector('.st-card');
      if (!el) { el = document.createElement('span'); el.className = 'st-card'; a.append(el); }
      el.innerHTML = `<span class="st-meter"><i style="width:${Math.round(known / n * 100)}%"></i></span>${known}/${n} le sai${due ? ` · ${due} da ripassare` : ''}`;
    });
  }

  // --- conteggio nel menu e pagina "Ripasso di oggi" ---
  function navBadge() {
    const s = load(), n = Object.values(s).filter(isDue).length;
    document.querySelectorAll('.st-count').forEach((el) => { el.textContent = n ? ` (${n})` : ''; });
  }
  function dueList() {
    const out = document.getElementById('due-list');
    if (!out) return;
    const s = load(), by = {};
    for (const [id, e] of Object.entries(s)) if (isDue(e)) { const u = id.split('#')[0]; by[u] = (by[u] || 0) + 1; }
    const title = (u) => (window.SEARCH || []).find((e) => e.u === u)?.t || u;
    const rows = Object.entries(by).sort((a, b) => b[1] - a[1]);
    const total = Object.keys(s).length, known = Object.values(s).filter((e) => e.b > 0).length;
    out.innerHTML = rows.length
      ? `<p><strong>${rows.reduce((a, r) => a + r[1], 0)} domande da ripassare</strong> in ${rows.length} pagine. Apri una pagina: vedrai solo quelle domande.</p>
<ul class="due-ul">${rows.map(([u, n]) => `<li><a href="${root}${u}#ripasso"><strong></strong><span>${n} da ripassare · ${u.includes('/scritti/') ? "scritti d'esame" : 'autoverifica'}</span></a></li>`).join('')}</ul>`
      : `<p>${total ? 'Per oggi hai finito: nessuna domanda da ripassare.' : 'Non hai ancora segnato nessuna domanda. Apri una pagina di domande e, dopo ogni soluzione, scegli «La sapevo» o «Da rivedere».'}</p>`;
    out.querySelectorAll('.due-ul a strong').forEach((el, i) => { el.textContent = title(rows[i][0]); });
    out.insertAdjacentHTML('beforeend', `<p class="sim-note">Domande segnate finora: ${total} (${known} le sai). I progressi restano solo in questo browser.</p>`);
  }

  // --- ripasso rapido: filtro per tipo di riquadro ---
  document.querySelectorAll('.rr-filter input').forEach((cb) => cb.addEventListener('change', () => {
    document.querySelectorAll(`.rr aside.${cb.value}`).forEach((a) => { a.hidden = !cb.checked; });
  }));

  // --- capitolo studiato (lo usa il piano di studio) ---
  if (/^(neurologia|psichiatria)\//.test(PAGE)) {
    const PK = 'neurostudio-piano';
    const get = () => { try { return JSON.parse(localStorage.getItem(PK)) || {}; } catch { return {}; } };
    const box = document.createElement('p');
    box.className = 'ch-done';
    box.innerHTML = `<label class="chk"><input type="checkbox"${get().done?.[PAGE] != null ? ' checked' : ''}> Ho studiato questo capitolo</label> · <a href="${root}piano.html">Piano di studio</a>`;
    box.querySelector('input').addEventListener('change', (e) => {
      const s = get();
      s.done = s.done || {};
      if (e.target.checked) s.done[PAGE] = today(); else delete s.done[PAGE];
      try { localStorage.setItem(PK, JSON.stringify(s)); } catch { /* storage non disponibile */ }
    });
    document.getElementById('testo')?.after(box);
  }

  // --- ultima pagina di studio aperta (per «Riprendi da dove eri» in home) ---
  const LAST = 'neurostudio-ultima';
  if (/^(neurologia|psichiatria|domande)\//.test(PAGE)) {
    try { localStorage.setItem(LAST, JSON.stringify({ u: PAGE, t: document.title.replace(/ · NeuroStudio$/, '') })); } catch { /* storage non disponibile */ }
  }

  // --- home: riquadro «Oggi» (da ripassare, progressi per materia, ultima pagina) ---
  function oggi() {
    const box = document.querySelector('#oggi .oggi-body'), dataEl = document.getElementById('oggi-dati');
    if (!box || !dataEl) return;
    let G; try { G = JSON.parse(dataEl.textContent); } catch { return; }
    const s = load(), entries = Object.entries(s);
    let last = null; try { last = JSON.parse(localStorage.getItem(LAST)); } catch { /* niente */ }
    const due = entries.filter(([, e]) => isDue(e)).length;
    const prog = Object.entries(G).map(([id, g]) => {
      const pre = new Set(g.p);
      const mine = entries.filter(([k]) => pre.has(k.split('#')[0]));
      return { id, name: g.name, n: g.n, known: mine.filter(([, e]) => e.b > 0).length, seen: mine.length };
    });
    if (!entries.length && !last) return; // resta il testo iniziale
    const pct = (a, b) => (b ? Math.round(a / b * 100) : 0);
    box.innerHTML = `<div class="oggi-due"><strong>${due}</strong><span>${due === 1 ? 'domanda' : 'domande'} da ripassare oggi</span>${due ? `<a class="btn-sim" href="${root}ripasso.html">Ripassa ora</a>` : '<span class="oggi-ok">Per oggi hai finito ✓</span>'}</div>`
      + `<div class="oggi-prog">${prog.map((g) => `<div class="oggi-row"><span class="oggi-name">${g.name}</span><span class="st-meter" role="img" aria-label="${g.known} su ${g.n} domande che sai"><i style="width:${pct(g.known, g.n)}%"></i></span><span class="oggi-num">${g.known}/${g.n} le sai</span></div>`).join('')}</div>`
      + (last && last.u ? `<p class="oggi-last">Riprendi da dove eri: <a href="${root}${encodeURI(last.u)}"></a></p>` : '');
    const a = box.querySelector('.oggi-last a');
    if (a) a.textContent = `${last.t || last.u} →`;
    prog.forEach((g) => {
      const el = document.querySelector(`.subject-prog[data-g="${g.id}"]`);
      if (el && g.seen) el.innerHTML = `<span class="st-meter"><i style="width:${pct(g.known, g.n)}%"></i></span>${g.known}/${g.n} domande che sai`;
    });
  }

  cards(); navBadge(); dueList(); oggi();
})();
