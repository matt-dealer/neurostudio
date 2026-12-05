// Ricerca del sito: indice dei titoli (search-index.js) + testo completo caricato al primo uso (search-text.js).
// Sintassi: parole (anche al plurale), "frase esatta", -parola da escludere; sigle e nomi commerciali si espandono.
// Usata dalla casella in alto, dalla pagina cerca.html (tutti i risultati) e per evidenziare la parola nella pagina di arrivo.
(() => {
  const root = document.body.dataset.root || '';
  const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Radice per singolare e plurale: afasia/afasie → afasi, epilettica/epilettiche → epilettic.
  const stem = (w) => (w.length < 5 ? w : w.replace(/([cg])h[ei]$/, '$1').replace(/[aeiou]$/, ''));

  // Sigle, sinonimi e nomi commerciali: cercare una voce trova anche le altre dello stesso gruppo.
  const SYN = [
    ['sla', 'sclerosi laterale amiotrofica', 'malattia del motoneurone'], ['sm', 'sclerosi multipla'], ['mg', 'miastenia'],
    ['gbs', 'guillain'], ['cidp', 'poliradicoloneuropatia infiammatoria demielinizzante cronica'], ['lems', 'lambert-eaton', 'lambert eaton'],
    ['esa', 'emorragia subaracnoidea'], ['tia', 'attacco ischemico transitorio'], ['ictus', 'stroke'], ['mav', 'malformazione artero-venosa', 'malformazioni artero-venose'],
    ['nph', 'idrocefalo normoteso'], ['pseudotumor', 'ipertensione endocranica idiopatica'], ['gcs', 'glasgow'],
    ['pd', 'parkinson'], ['dlb', 'corpi di lewy'], ['ftd', 'frontotemporale'], ['psp', 'paralisi sopranucleare progressiva'], ['msa', 'atrofia multisistemica'],
    ['nmo', 'neuromielite ottica'], ['ino', 'oftalmoplegia internucleare'], ['flm', 'fascicolo longitudinale mediale'], ['dbs', 'stimolazione cerebrale profonda'],
    ['rm', 'risonanza magnetica'], ['tc', 'tomografia computerizzata'], ['eeg', 'elettroencefalogramma'], ['emg', 'elettromiografia'], ['eng', 'elettroneurografia'],
    ['ivig', 'immunoglobuline endovena'], ['snm', 'nms', 'sindrome neurolettica maligna'],
    ['tso', 'trattamento sanitario obbligatorio'], ['doc', 'ossessivo-compulsivo', 'ossessivo compulsivo'], ['dag', 'ansia generalizzata'],
    ['ptsd', 'post-traumatico', 'post traumatico'], ['adhd', 'deficit di attenzione'], ['asd', 'autismo', 'autistico'],
    ['bdz', 'benzodiazepina', 'benzodiazepine'], ['ssri', 'inibitori selettivi della ricaptazione della serotonina'], ['tca', 'triciclici'], ['imao', 'inibitori delle monoamino'],
    ['tec', 'ect', 'elettroshock', 'terapia elettroconvulsivante'],
    ['depakin', 'valproato'], ['tegretol', 'carbamazepina'], ['lamictal', 'lamotrigina'], ['leponex', 'clozapina'], ['zyprexa', 'olanzapina'],
    ['risperdal', 'risperidone'], ['abilify', 'aripiprazolo'], ['seroquel', 'quetiapina'], ['serenase', 'haldol', 'aloperidolo'], ['tavor', 'lorazepam'],
    ['xanax', 'alprazolam'], ['prozac', 'fluoxetina'], ['zoloft', 'sertralina'], ['cymbalta', 'duloxetina'], ['efexor', 'venlafaxina'],
    ['ritalin', 'metilfenidato'], ['strattera', 'atomoxetina'], ['madopar', 'sinemet', 'l-dopa', 'levodopa'], ['mestinon', 'piridostigmina'],
    ['ernia del disco', 'ernia discale'], ['elettroshock', 'tec'],
  ];
  const synOf = new Map();
  for (const g of SYN) { const n = g.map(norm); for (const k of n) synOf.set(k, [...new Set([...(synOf.get(k) || []), ...n])]); }

  // Ogni termine diventa una regex sul testo normalizzato, ancorata all'inizio di parola
  // ("laterale" non trova "collaterale"); le sigle brevi valgono solo come parola intera.
  const B = '(?<![a-z0-9])';
  const altRe = (a) => (/\s/.test(a) ? B + reEsc(a)
    : a.length <= 3 ? `${B}${reEsc(a)}(?![a-z0-9])` : `${B}${reEsc(stem(a))}[a-z0-9]*`);
  function parse(q) {
    const terms = [], excl = [];
    for (const m of norm(q).matchAll(/"([^"]+)"|(-?)([^\s"]+)/g)) {
      if (m[1]) { if (m[1].trim()) terms.push({ w: m[1].trim(), re: new RegExp(B + reEsc(m[1].trim()), 'g') }); continue; }
      const w = m[3].replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '');
      if (!w) continue;
      const alts = synOf.get(w) || [w];
      (m[2] ? excl : terms).push({ w, re: new RegExp(alts.map(altRe).join('|'), 'g') });
    }
    return { terms, excl };
  }
  const has = (re, s) => { re.lastIndex = 0; return re.test(s); };
  // Occorrenze valide: con un solo termine tutte; con più termini solo quelle che stanno
  // in un gruppo dove compaiono tutti i termini entro NEAR parole di distanza.
  const NEAR = 7;
  function nearSpans(nrm, terms) {
    const ms = [];
    // matchAll riparte dal lastIndex lasciato da has(): va azzerato.
    terms.forEach((t, i) => { t.re.lastIndex = 0; for (const m of nrm.matchAll(t.re))if (m[0]) ms.push({ s: m.index, e: m.index + m[0].length, t: i }); });
    if (terms.length < 2 || !ms.length) return ms;
    ms.sort((a, b) => a.s - b.s);
    // Indice di parola di ogni occorrenza, contando le parole in un solo passaggio.
    const wre = /[a-z0-9]+/g;
    let w = 0, k = 0, m;
    while (k < ms.length && (m = wre.exec(nrm))) { while (k < ms.length && ms[k].s < m.index + m[0].length) ms[k++].w = w; w++; }
    while (k < ms.length) ms[k++].w = w;
    const ok = new Set();
    for (let i = 0; i < ms.length; i++) {
      const seen = new Set();
      let j = i;
      for (; j < ms.length && ms[j].w - ms[i].w <= NEAR; j++) seen.add(ms[j].t);
      if (seen.size === terms.length) for (let x = i; x < j; x++) ok.add(ms[x]);
    }
    return ms.filter((x) => ok.has(x));
  }
  const count = (re, s) => { re.lastIndex = 0; return (s.match(re) || []).length; };

  // Dati: titoli subito, testo completo (capitoli e soluzioni delle domande) al primo uso.
  let IDX = null, TEXT = null;
  const idx = () => IDX || (IDX = (window.SEARCH || []).map((e) => ({ ...e, nt: norm(`${e.t} ${e.s}`) })));
  const waiters = [];
  function loadText(cb) {
    if (TEXT) { if (cb) cb(); return; }
    if (cb) waiters.push(cb);
    if (document.getElementById('search-text')) return;
    const s = document.createElement('script');
    s.id = 'search-text';
    s.src = `${root}assets/search-text.js`;
    s.onload = () => { TEXT = window.SEARCHTEXT.map((e) => ({ ...e, n: norm(e.x) })); VOC = null; waiters.splice(0).forEach((f) => f()); };
    document.head.append(s);
  }

  const kind = (u) => (/^(neurologia|psichiatria)\//.test(u) ? 'teoria' : u.startsWith('domande/') ? 'domande' : u.startsWith('professori-eo') ? 'eo' : 'strumenti');
  const KLABEL = { teoria: 'Teoria', domande: 'Domande', strumenti: 'Strumenti', eo: 'Professori ed E.O.' };

  function search(q) {
    const { terms, excl } = parse(q);
    if (!terms.length) return { terms, list: [] };
    const map = new Map();
    for (const e of idx()) map.set(e.u, { u: e.u, t: e.t, s: e.s, nt: e.nt, n: '', x: '' });
    for (const e of TEXT || []) {
      const r = map.get(e.u) || { u: e.u, t: e.t, s: e.s, nt: norm(`${e.t} ${e.s}`), n: '', x: '' };
      r.n = e.n; r.x = e.x;
      map.set(e.u, r);
    }
    const list = [];
    for (const r of map.values()) {
      const all = `${r.nt} ${r.n}`;
      if (!terms.every((t) => has(t.re, all)) || excl.some((t) => has(t.re, all))) continue;
      const near = terms.length > 1 ? nearSpans(all, terms).length : 0;
      if (terms.length > 1 && !near) continue;
      const inTitle = terms.filter((t) => has(t.re, r.nt)).length;
      r.k = kind(r.u);
      r.score = inTitle * 15 + (terms.length > 1 ? Math.min(near, 20 * terms.length) : Math.min(count(terms[0].re, r.n), 20))
        + (r.k === 'teoria' ? 3 : r.k === 'domande' ? 0 : 1) + (inTitle === terms.length && !r.u.includes('#') ? 10 : 0);
      list.push(r);
    }
    list.sort((a, b) => b.score - a.score);
    return { terms, list };
  }

  // Evidenzia nel testo originale le posizioni trovate in quello normalizzato (stessa lunghezza per l'italiano).
  function markText(orig, nrm, terms) {
    const spans = nearSpans(nrm, terms);
    let out = '', p = 0;
    for (const { s, e } of spans) { if (s < p) continue; out += `${esc(orig.slice(p, s))}<mark>${esc(orig.slice(s, e))}</mark>`; p = e; }
    return out + esc(orig.slice(p));
  }
  function snippet(r, terms, size = 120) {
    if (!r.x || r.x.length !== r.n.length) return '';
    const first = nearSpans(r.n, terms)[0];
    if (!first) return '';
    const i = first.s;
    let a = Math.max(0, i - 60);
    if (a) a = r.x.indexOf(' ', a) + 1 || a;
    const b = Math.min(r.x.length, i + size);
    return `${a ? '…' : ''}${markText(r.x.slice(a, b), r.n.slice(a, b), terms)}${b < r.x.length ? '…' : ''}`;
  }

  // Etichette: fascia di frequenza all'orale del capitolo; domande segnate "da rivedere" nel ripasso.
  const progress = () => { try { return JSON.parse(localStorage.getItem('neurostudio-progressi')) || {}; } catch { return {}; } };
  function badges(r, prog) {
    const out = [], f = (window.FREQ || {})[r.u.split('#')[0]];
    if (f && r.k === 'teoria') out.push(`<span class="sr-badge sr-f">${esc(f)}</span>`);
    if (r.k === 'domande') {
      const p = prog[r.u.replace('#q', '#')];
      if (p && p.b === 0) out.push('<span class="sr-badge sr-err">da rivedere</span>');
    }
    return out.join(' ');
  }
  const href = (u, q) => { const [p, h] = u.split('#'); return `${root}${p}?hl=${encodeURIComponent(q)}${h ? `#${h}` : ''}`; };
  const sub = (r) => `${KLABEL[r.k]}${r.s ? ` · ${esc(r.s.replace(/^Domanda · /, ''))}` : ''}`;
  const item = (r, q, terms, prog) => {
    const sn = snippet(r, terms);
    return `<li><a href="${href(r.u, q)}"><span class="sr-t">${esc(r.t)}</span> ${badges(r, prog)}<small>${sub(r)}${sn ? `<br>${sn}` : ''}</small></a></li>`;
  };

  // "Forse cercavi": parola del vocabolario del sito più vicina (distanza di modifica 1-2).
  let VOC = null;
  function vocab() {
    if (VOC) return VOC;
    const s = new Set(), add = (txt) => { for (const w of txt.split(/[^a-z0-9]+/)) if (w.length >= 4) s.add(w); };
    idx().forEach((e) => add(e.nt));
    (TEXT || []).forEach((e) => add(e.n));
    const v = [...s];
    if (TEXT) VOC = v;
    return v;
  }
  function lev(a, b, max) {
    let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      let low = i;
      for (let j = 1; j <= b.length; j++) { cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); low = Math.min(low, cur[j]); }
      if (low > max) return max + 1;
      prev = cur;
    }
    return prev[b.length];
  }
  function suggest(v) {
    let changed = false;
    const words = (norm(v).match(/[a-z0-9]+/g) || []).map((w) => {
      if (w.length < 4 || search(w).list.length) return w;
      const max = w.length > 6 ? 2 : 1;
      let best = null, bd = max + 1;
      for (const c of vocab()) {
        if (Math.abs(c.length - w.length) > max) continue;
        const d = lev(w, c, max);
        if (d < bd) { bd = d; best = c; if (d === 1) break; }
      }
      if (best) { changed = true; return best; }
      return w;
    });
    return changed ? words.join(' ') : null;
  }
  const suggestHtml = (v) => { const s = suggest(v); return s ? ` · Forse cercavi: <a href="${root}cerca.html?q=${encodeURIComponent(s)}">${esc(s)}</a>` : ''; };

  // --- casella di ricerca in alto ---
  const q = document.getElementById('q'), out = document.getElementById('risultati');
  function renderDrop() {
    const v = q.value.trim();
    if (!v) { out.hidden = true; return; }
    const { terms, list } = search(v), prog = progress();
    const top = list.filter((r) => r.k !== 'domande').slice(0, 8).concat(list.filter((r) => r.k === 'domande').slice(0, 4));
    let html = top.map((r) => item(r, v, terms, prog)).join('');
    if (!list.length) html = `<li class="sr-msg">Nessun risultato${TEXT ? suggestHtml(v) : ''}</li>`;
    if (!TEXT) html += '<li class="sr-msg">Carico il testo dei capitoli…</li>';
    if (list.length) html += `<li class="sr-more"><a href="${root}cerca.html?q=${encodeURIComponent(v)}">Mostra tutti i ${list.length} risultati →</a></li>`;
    out.innerHTML = html;
    out.hidden = false;
  }
  if (q && out) {
    q.addEventListener('focus', () => loadText(() => { if (q.value.trim()) renderDrop(); }));
    q.addEventListener('input', () => { loadText(() => renderDrop()); renderDrop(); });
    q.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { q.value = ''; out.hidden = true; }
      if (e.key === 'Enter' && q.value.trim()) location.href = `${root}cerca.html?q=${encodeURIComponent(q.value.trim())}`;
      if (e.key === 'ArrowDown') { const a = out.querySelector('a'); if (a) { e.preventDefault(); a.focus(); } }
    });
    out.addEventListener('keydown', (e) => {
      const links = [...out.querySelectorAll('a')], i = links.indexOf(document.activeElement);
      if (e.key === 'ArrowDown' && links[i + 1]) { e.preventDefault(); links[i + 1].focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); (links[i - 1] || q).focus(); }
      if (e.key === 'Escape') { out.hidden = true; q.focus(); }
    });
    document.addEventListener('click', (e) => { if (!e.target.closest('.search')) out.hidden = true; });
    // "/" porta nella casella di ricerca da qualsiasi punto della pagina.
    document.addEventListener('keydown', (e) => {
      if (e.key === '/' && !e.target.closest('input, textarea, select, [contenteditable]')) { e.preventDefault(); q.focus(); }
    });
  }

  // --- pagina con tutti i risultati (cerca.html) ---
  const page = document.getElementById('cerca-page');
  if (page) {
    const P = new URLSearchParams(location.search);
    const st = { q: P.get('q') || '', t: P.get('t') || 'tutti', m: P.get('m') || '', p: +P.get('p') || 1 };
    const PER = 25;
    const sync = () => {
      const u = new URLSearchParams({ q: st.q });
      if (st.t !== 'tutti') u.set('t', st.t);
      if (st.m) u.set('m', st.m);
      if (st.p > 1) u.set('p', st.p);
      history.replaceState(null, '', `?${u}`);
    };
    page.innerHTML = `<form class="cerca-form" role="search"><label for="cq" class="sr-only">Cerca</label><input id="cq" type="search" value="${esc(st.q)}" placeholder="Cerca nel sito…" autocomplete="off"><button type="submit" class="btn-plain">Cerca</button></form>
<p class="cerca-help">Suggerimenti: <code>"rombo di tuono"</code> cerca la frase esatta · <code>-psichiatria</code> esclude una parola · sigle (SLA, ESA, TSO) e nomi commerciali (Tavor, Depakin) trovano anche la forma estesa · singolare e plurale sono equivalenti · con più parole contano solo i punti in cui compaiono tutte a non più di 7 parole l'una dall'altra · <kbd>/</kbd> porta alla ricerca da qualsiasi pagina.</p>
<div id="cerca-out" aria-live="polite"></div>`;
    const form = page.querySelector('form'), inp = page.querySelector('#cq'), res = page.querySelector('#cerca-out');
    form.addEventListener('submit', (e) => { e.preventDefault(); st.q = inp.value.trim(); st.p = 1; sync(); draw(); });
    res.addEventListener('click', (e) => {
      const b = e.target.closest('[data-t], [data-m], [data-p]');
      if (!b) return;
      if (b.dataset.t) { st.t = b.dataset.t; st.m = ''; st.p = 1; }
      if (b.dataset.m !== undefined) { st.m = b.dataset.m; st.t = b.dataset.m ? 'teoria' : st.t; st.p = 1; }
      if (b.dataset.p) { st.p = +b.dataset.p; page.scrollIntoView(); }
      sync(); draw();
    });
    const draw = () => {
      if (!st.q) { res.innerHTML = '<p>Scrivi una parola da cercare.</p>'; return; }
      const { terms, list } = search(st.q), prog = progress();
      const n = { tutti: list.length };
      for (const r of list) n[r.k] = (n[r.k] || 0) + 1;
      let f = st.t === 'tutti' ? list : list.filter((r) => r.k === st.t);
      if (st.m) f = f.filter((r) => r.u.startsWith(`${st.m}/`));
      const pages = Math.max(1, Math.ceil(f.length / PER));
      st.p = Math.min(st.p, pages);
      const chip = (k, label) => `<button type="button" class="chip${st.t === k && !st.m ? ' on' : ''}" data-t="${k}">${label} <span>${n[k] || 0}</span></button>`;
      const mchip = (m, label) => `<button type="button" class="chip${st.m === m ? ' on' : ''}" data-m="${m}">${label}</button>`;
      const pager = pages < 2 ? '' : `<nav class="pager" aria-label="Pagine dei risultati">${Array.from({ length: pages }, (_, i) =>
        `<button type="button" data-p="${i + 1}"${i + 1 === st.p ? ' aria-current="page" class="on"' : ''}>${i + 1}</button>`).join('')}</nav>`;
      res.innerHTML = `<div class="chips">${chip('tutti', 'Tutti')}${chip('teoria', 'Teoria')}${chip('domande', 'Domande')}${chip('strumenti', 'Strumenti')}${chip('eo', 'Professori ed E.O.')}</div>
<div class="chips chips-m">Teoria di: ${mchip('neurologia', 'Neurologia')}${mchip('psichiatria', 'Psichiatria')}${st.m ? mchip('', 'tutte') : ''}</div>
${TEXT ? '' : '<p class="sr-msg">Carico il testo dei capitoli…</p>'}
<p class="cerca-n">${f.length} risultati${pages > 1 ? ` · pagina ${st.p} di ${pages}` : ''}${!list.length && TEXT ? suggestHtml(st.q) : ''}</p>
<ul class="results cerca-list">${f.slice((st.p - 1) * PER, st.p * PER).map((r) => item(r, st.q, terms, prog)).join('')}</ul>${pager}`;
    };
    draw();
    loadText(draw);
  }

  // --- pagina di arrivo: evidenzia la ricerca e permette di scorrere le occorrenze ---
  const hl = !page && new URLSearchParams(location.search).get('hl');
  if (hl) {
    const { terms } = parse(hl);
    const scope = document.querySelector('main article') || document.querySelector('main');
    const marks = [];
    if (terms.length && scope) {
      const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT, {
        acceptNode: (n) => (n.nodeValue.trim() && !n.parentElement.closest('script, style, mark') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
      });
      const nodes = [];
      while (walker.nextNode()) nodes.push(walker.currentNode);
      // Testo di tutti i nodi in una stringa, così la distanza fra le parole vale anche fra nodi diversi
      // (grassetto, link); un nodo che cambia lunghezza normalizzando diventa spazi e non viene marcato.
      const starts = [];
      let all = '';
      for (const node of nodes) {
        const t = node.nodeValue, n = norm(t);
        starts.push(all.length + 1);
        all += ` ${n.length === t.length ? n : ' '.repeat(t.length)}`;
      }
      const found = nearSpans(all, terms);
      nodes.forEach((node, ni) => {
        const text = node.nodeValue, a = starts[ni], z = a + text.length;
        const spans = found.filter((x) => x.s >= a && x.e <= z).map((x) => [x.s - a, x.e - a]);
        if (!spans.length) return;
        const frag = document.createDocumentFragment();
        let p = 0;
        for (const [s, e] of spans) {
          if (s < p) continue;
          frag.append(text.slice(p, s));
          const mk = document.createElement('mark');
          mk.className = 'hl';
          mk.textContent = text.slice(s, e);
          frag.append(mk);
          marks.push(mk);
          p = e;
        }
        frag.append(text.slice(p));
        node.replaceWith(frag);
      });
    }
    if (marks.length) {
      const anchor = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
      let cur = anchor ? marks.findIndex((m) => anchor.contains(m) || (anchor.compareDocumentPosition(m) & Node.DOCUMENT_POSITION_FOLLOWING)) : 0;
      if (cur < 0) cur = 0;
      const bar = document.createElement('div');
      bar.className = 'hl-bar';
      bar.setAttribute('role', 'region');
      bar.setAttribute('aria-label', 'Occorrenze della ricerca');
      bar.innerHTML = `<span class="hl-q">«${esc(hl)}»</span><button type="button" data-d="-1" aria-label="Occorrenza precedente">‹</button><span class="hl-n"></span><button type="button" data-d="1" aria-label="Occorrenza successiva">›</button><button type="button" data-x aria-label="Chiudi evidenziazione">✕</button>`;
      document.body.append(bar);
      const go = (i) => {
        marks[cur].classList.remove('hl-cur');
        cur = (i + marks.length) % marks.length;
        const m = marks[cur];
        for (let d = m.closest('details'); d; d = d.parentElement.closest('details')) d.open = true;
        m.classList.add('hl-cur');
        m.scrollIntoView({ block: 'center' });
        bar.querySelector('.hl-n').textContent = `${cur + 1}/${marks.length}`;
      };
      const close = () => {
        for (const m of marks) m.replaceWith(m.textContent);
        bar.remove();
        history.replaceState(null, '', location.pathname + location.hash);
      };
      bar.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.x !== undefined) close(); else go(cur + +b.dataset.d);
      });
      document.addEventListener('keydown', (e) => {
        if (!bar.isConnected || e.target.closest('input, textarea, select')) return;
        if (e.key === 'n') go(cur + 1);
        if (e.key === 'N') go(cur - 1);
      });
      // Un altro risultato nella stessa pagina cambia solo l'ancora: si riparte dalla nuova sezione.
      window.addEventListener('hashchange', () => {
        const a = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
        const i = a ? marks.findIndex((m) => a.contains(m) || (a.compareDocumentPosition(m) & Node.DOCUMENT_POSITION_FOLLOWING)) : -1;
        if (i >= 0 && bar.isConnected) go(i);
      });
      // Gli altri script spostano la pagina al caricamento: ci si riporta sull'occorrenza.
      go(cur);
      setTimeout(() => go(cur), 300);
    }
  }
})();
