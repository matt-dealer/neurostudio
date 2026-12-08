// Evidenziazione del testo + richiesta di spiegazioni a Claude.
// Le evidenziazioni sono salvate in localStorage (per pagina).
// Sulla pagina pubblicata su claude.ai le risposte usano il Claude integrato (capability "sample"): nessuna chiave.
// Aprendo i file in locale restano la chiave API facoltativa e il link a claude.ai.
(() => {
  const PAGE = location.pathname.split('/').slice(-2).join('/'); // es. neurologia/epilessie.html
  const HL_KEY = 'hl:' + PAGE;
  const API_KEY = 'claude-api-key';
  const main = document.querySelector('main');
  if (!main) return;

  // ---------- evidenziazioni ----------
  const store = {
    get: k => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch {} },
    del: k => { try { localStorage.removeItem(k); } catch {} }
  };
  const load = () => JSON.parse(store.get(HL_KEY) || '[]');
  // Su claude.ai localStorage non sopravvive al ricaricamento: la lista va anche nel tuo spazio privato del db
  // (data/users/<id>), che la riporta al prossimo avvio e sugli altri dispositivi.
  let cloudHl = null, cloudT = null;
  const cloudPush = () => { clearTimeout(cloudT); cloudT = null; cloudHl?.set({ json: store.get(HL_KEY) || '[]', t: Date.now() }).catch(() => {}); };
  const save = list => { store.set(HL_KEY, JSON.stringify(list)); if (cloudHl) { clearTimeout(cloudT); cloudT = setTimeout(cloudPush, 800); } };
  addEventListener('pagehide', () => { if (cloudT) cloudPush(); });

  // Claude integrato (solo quando la pagina gira su claude.ai); null altrove.
  // window.claude può comparire dopo il primo avvio dello script: lo si richiede anche al momento della domanda.
  let sample = null, builtinOff = false;
  const getSample = async (chiedi) => {
    if (!sample && !builtinOff && window.claude?.use) {
      sample = await window.claude.use('sample').catch(() => null);
      // Se il permesso "Claude" è spento per questo artefatto, use() restituisce null:
      // alla prima domanda lo si chiede una volta sola, poi si riprova.
      if (!sample && chiedi) {
        const perm = await window.claude.use('permissions').catch(() => null);
        if (perm) {
          await perm.request(['sample']).catch(() => {});
          sample = await window.claude.use('sample').catch(() => null);
        }
      }
      if (sample) panel.classList.add('xp-builtin');
    }
    return builtinOff ? null : sample;
  };
  setTimeout(getSample, 0);

  // Spiegazioni condivise (capability "db"): il proprietario dell'artefatto può pubblicarle per tutti.
  // Le regole del db consentono la scrittura in "spiegazioni" solo al proprietario; tutti gli altri leggono.
  let shared = null, owner = false, published = [], publishedAll = [];
  const SHARED = 'spiegazioni';
  const ROOT = document.body.dataset.root || ''; // le pagine stanno anche in sottocartelle
  // Spiegazioni «inserite nel testo»: copia statica dentro index.html (blocco JSON), visibile anche
  // a chi non ha fatto l'accesso. La aggiorna il proprietario con il pulsante in fondo al menu.
  let baked = [], bakedAll = [];
  const BAKED_RE = /<script type="application\/json" id="spiegazioni-testo">[\s\S]*?<\/script>/;
  const pick = p => ({ id: p.id, page: p.page, section: p.section, text: p.text, q: p.q || '', a: p.a, t: p.t || 0, ...(p.k && { k: p.k }) });
  fetch(ROOT + 'index.html', { cache: 'no-store' }).then(r => r.ok ? r.text() : '').then(src => {
    const m = src.match(BAKED_RE);
    const list = m ? JSON.parse(m[0].replace(/^[^>]*>/, '').replace(/<\/script>$/, '')) : [];
    bakedAll = Array.isArray(list) ? list.filter(p => p && typeof p.id === 'string') : [];
    baked = bakedAll.filter(p => p.page === PAGE);
    modsChanged(); renderNotes(); updateBake();
  }).catch(() => {});
  const sharedId = (hid) => `${PAGE.replace(/[^\w-]+/g, '-')}-${String(hid).replace(/[^\w-]/g, '')}-${Date.now().toString(36)}`;
  const sectionOf = node => (node.nodeType === 1 ? node : node.parentElement)?.closest('article#testo');
  const allowed = node => { const s = sectionOf(node); return s && !s.isContentEditable && !(node.nodeType === 1 ? node : node.parentElement).closest('.quiz, .xp-bar, .xp-panel, .xp-note'); };
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const markIn = range => [...main.querySelectorAll('mark.hl')].find(m => range.intersectsNode(m));

  // Avvolge in <mark> ogni porzione di nodo di testo compresa nel range.
  // anc: evidenziazione creata solo per agganciare una spiegazione, invisibile.
  function wrapRange(range, id, anc) {
    const walker = document.createTreeWalker(range.commonAncestorContainer, NodeFilter.SHOW_TEXT);
    const nodes = [];
    if (range.commonAncestorContainer.nodeType === 3) nodes.push(range.commonAncestorContainer);
    else while (walker.nextNode()) if (range.intersectsNode(walker.currentNode)) nodes.push(walker.currentNode);
    nodes.forEach(n => {
      let start = n === range.startContainer ? range.startOffset : 0;
      let end = n === range.endContainer ? range.endOffset : n.length;
      if (end <= start || !n.data.slice(start, end).trim() || n.parentElement.closest('script')) return;
      const mid = n.splitText(start); mid.splitText(end - start);
      const m = document.createElement('mark');
      m.className = anc ? 'hl xp-anc' : 'hl'; m.dataset.id = id;
      mid.replaceWith(m); m.append(mid);
    });
  }

  // Ritrova un testo salvato dentro la sezione e ricostruisce il range.
  function findRange(section, text) {
    const walker = document.createTreeWalker(section, NodeFilter.SHOW_TEXT, {
      acceptNode: n => n.parentElement.closest('script, .quiz, .xp-note') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
    });
    // Si confronta senza spazi: selezionando una tabella il browser mette tabulazioni e a capo tra le celle,
    // che nel testo della pagina non ci sono.
    const map = []; let full = '';
    while (walker.nextNode()) {
      const n = walker.currentNode;
      for (let i = 0; i < n.data.length; i++) if (!/\s/.test(n.data[i])) { full += n.data[i]; map.push([n, i]); }
    }
    const t = String(text).replace(/\s+/g, '');
    const at = t ? full.indexOf(t) : -1;
    if (at < 0) return null;
    const r = document.createRange(), end = map[at + t.length - 1];
    r.setStart(...map[at]); r.setEnd(end[0], end[1] + 1);
    return r;
  }

  // Conferma con un secondo clic sullo stesso pulsante: nella pagina pubblicata su claude.ai
  // le finestre di conferma del browser sono bloccate.
  function armed(btn, label) {
    if (btn.dataset.armed) return true;
    const old = btn.textContent;
    btn.dataset.armed = '1'; btn.textContent = label;
    setTimeout(() => { delete btn.dataset.armed; btn.textContent = old; }, 4000);
    return false;
  }

  // HTML della risposta -> markdown semplice (elenchi, grassetto, titoli).
  function toMd(div) {
    div.querySelectorAll('strong').forEach(b => b.replaceWith(b.textContent.trim() ? '**' + b.textContent + '**' : b.textContent));
    div.querySelectorAll('h4').forEach(h => h.prepend('#### '));
    div.querySelectorAll('li').forEach(li => li.prepend('- '));
    div.querySelectorAll('p, li, h4').forEach(e => e.append('\n'));
    return div.textContent.split('\n').map(l => l.trimEnd()).filter(l => !/^\s*(-|####)?\s*$/.test(l)).join('\n').trim();
  }

  function removeHighlight(id) {
    document.querySelectorAll(`mark.hl[data-id="${id}"]`).forEach(m => m.replaceWith(...m.childNodes));
    main.normalize();
    save(load().filter(h => h.id !== id));
    renderNotes();
  }

  // ---------- modifica diretta del testo (solo proprietario) ----------
  // Ogni sezione si divide in blocchi: i suoi figli come sono nel file. Una modifica è un elenco di pezzi
  // {at, after, del, ins}: dal blocco n. at si tolgono i blocchi con le impronte del e si mettono i blocchi
  // ins (HTML); after è l'impronta del blocco precedente. Se il file cambia e le impronte non tornano più,
  // il pezzo non si applica. Si salvano in "spiegazioni" con k:'mod' e si inseriscono nel testo come le note.
  const BOXES = 'article#testo';
  const fnv = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + '.' + s.length.toString(36); };
  const BLOCKS = new Map(); // sezione -> {els, hs}: blocchi originali e loro impronte
  main.querySelectorAll(BOXES).forEach(c => { if (c.id) { const els = [...c.children]; BLOCKS.set(c, { els, hs: els.map(e => fnv(e.outerHTML)) }); } });
  const isMod = p => p.k === 'mod';
  let modSig = '', modEdit = null;
  function modEl(html) {
    const t = document.createElement('template'); t.innerHTML = String(html);
    t.content.querySelectorAll('script, style, iframe, object, embed, link, meta, base').forEach(e => e.remove());
    t.content.querySelectorAll('*').forEach(e => [...e.attributes].forEach(a => {
      if (/^on/i.test(a.name) || /^\s*javascript:/i.test(a.value) || a.name === 'contenteditable') e.removeAttribute(a.name);
    }));
    return t.content.firstElementChild;
  }
  function modsOf(id) {
    let rec = null; // la versione nel db, se c'è, prevale su quella inserita nel testo
    for (const p of [...baked, ...published]) if (isMod(p) && p.section === id) rec = p;
    try { const l = rec ? JSON.parse(rec.a) : []; return Array.isArray(l) ? l : []; } catch { return []; }
  }
  function applyMods() {
    BLOCKS.forEach((b, c) => {
      if (modEdit?.c === c) return;
      c.querySelectorAll(':scope > [data-mod]').forEach(e => e.remove());
      b.els.forEach((e, i) => { if (!e.isConnected) i ? b.els[i - 1].after(e) : c.prepend(e); });
      // dal fondo, così gli indici dei pezzi precedenti restano validi
      modsOf(c.id).filter(k => k && Array.isArray(k.del) && Array.isArray(k.ins) && k.at >= 0 && k.at + k.del.length <= b.els.length)
        .sort((x, y) => y.at - x.at).forEach(k => {
          if ((k.at ? b.hs[k.at - 1] : null) !== (k.after ?? null) || k.del.some((h, j) => b.hs[k.at + j] !== h)) return;
          const nodes = k.ins.map(modEl).filter(Boolean);
          nodes.forEach(n => { n.dataset.mod = '1'; });
          const next = b.els[k.at + k.del.length];
          if (k.at) b.els[k.at - 1].after(...nodes); else if (next) next.before(...nodes); else c.append(...nodes);
          k.del.forEach((_, j) => b.els[k.at + j].remove());
        });
    });
  }
  // Evidenziazioni che non hanno ancora il loro <mark> (testo arrivato con una modifica, o appena cambiato).
  function rewrap() {
    load().forEach(h => {
      if (main.querySelector(`mark.hl[data-id="${h.id}"]`)) return;
      const s = document.getElementById(h.section), r = s && s !== modEdit?.c && findRange(s, h.text);
      if (r && !markIn(r)) wrapRange(r, h.id, h.anc);
    });
  }
  function modsChanged(force) {
    const sig = JSON.stringify([...baked, ...published].filter(isMod).map(p => [p.id, p.a]));
    if (!force && sig === modSig) return;
    modSig = sig; applyMods(); rewrap();
  }
  const modbar = document.createElement('div');
  modbar.className = 'xp-modbar'; modbar.hidden = true;
  modbar.innerHTML = '<span>📝 Scrivi o cancella direttamente nel riquadro tratteggiato.</span><button type="button" data-m="save">💾 Salva e pubblica</button><button type="button" data-m="orig">↺ Testo originale</button><button type="button" data-m="x">Annulla</button><span class="xp-modmsg" aria-live="polite"></span>';
  document.body.append(modbar);
  const modcss = document.createElement('style');
  modcss.textContent = '.xp-modbar{position:fixed;z-index:95;left:50%;bottom:calc(12px + env(safe-area-inset-bottom));transform:translateX(-50%);display:flex;flex-wrap:wrap;align-items:center;gap:6px;width:max-content;max-width:calc(100vw - 24px);padding:6px 8px;border-radius:10px;background:#fff8e6;color:#3b2f00;border:1px solid #d9a400;box-shadow:0 4px 16px rgba(0,0,0,.2);font-size:.9rem}.xp-modbar[hidden]{display:none}.xp-modbar button{font:inherit;padding:.35rem .7rem;border:1px solid #d9a400;border-radius:7px;background:#fff;color:#3b2f00;cursor:pointer}.xp-modEdit{outline:2px dashed #d9a400;outline-offset:6px}@media print{.xp-modbar{display:none}}';
  document.head.append(modcss);
  const cleanBlock = e => {
    const x = e.cloneNode(true);
    [x, ...x.querySelectorAll('*')].forEach(y => { y.removeAttribute('contenteditable'); y.removeAttribute('data-mod'); });
    x.querySelectorAll('mark.hl').forEach(m => m.replaceWith(...m.childNodes));
    return x.outerHTML;
  };
  function startEdit(c) {
    if (modEdit || !owner || !shared || !BLOCKS.has(c)) return;
    c.querySelectorAll('.xp-note').forEach(n => n.remove());
    c.querySelectorAll('mark.hl').forEach(m => m.replaceWith(...m.childNodes));
    c.normalize();
    const b = BLOCKS.get(c), orig = new Set(b.els);
    // elementi aggiunti da altri script: non si modificano e non si salvano
    const foreign = new Set([...c.children].filter(e => !orig.has(e) && !e.dataset.mod));
    const lock = [...foreign, ...c.querySelectorAll(':scope > .quiz')];
    lock.forEach(e => { e.contentEditable = 'false'; });
    modEdit = { c, foreign, lock, nodes: new Set(c.childNodes), before: new Map([...c.children].map(e => [e, e.outerHTML])), inner: new Map(b.els.map(e => [e, e.innerHTML])) };
    c.contentEditable = 'true'; c.classList.add('xp-modEdit');
    modbar.querySelector('.xp-modmsg').textContent = ''; modbar.hidden = false;
  }
  // Confronta la sezione con i blocchi originali: i blocchi originali intatti fanno da punti fermi.
  function editHunks() {
    const { c, foreign, before } = modEdit, b = BLOCKS.get(c), idx = new Map(b.els.map((e, i) => [e, i]));
    c.childNodes.forEach(n => { if (n.nodeType === 3 && n.data.trim()) { const p = document.createElement('p'); n.replaceWith(p); p.append(n); } });
    const hunks = []; let p = 0, ins = [];
    const flush = i => { if (i > p || ins.length) hunks.push({ at: p, after: p ? b.hs[p - 1] : null, del: b.hs.slice(p, i), ins }); ins = []; p = i + 1; };
    [...c.children].filter(e => !foreign.has(e)).forEach(e => {
      const i = idx.get(e);
      if (i !== undefined && i >= p && before.get(e) === e.outerHTML) flush(i);
      else if (e.textContent.trim() || e.matches('hr, img, svg, figure, table') || e.querySelector('img, svg')) ins.push(cleanBlock(e));
    });
    flush(b.els.length);
    return hunks;
  }
  function stopEdit() {
    const { c, lock, nodes, inner } = modEdit, b = BLOCKS.get(c);
    [...c.childNodes].forEach(n => { if (!nodes.has(n)) n.remove(); });
    lock.forEach(e => e.removeAttribute('contenteditable'));
    b.els.forEach(e => { if (e.innerHTML !== inner.get(e)) e.innerHTML = inner.get(e); });
    c.removeAttribute('contenteditable'); c.classList.remove('xp-modEdit');
    modEdit = null; modbar.hidden = true;
    modsChanged(true); renderNotes();
  }
  async function saveEdit(hunks, btn) {
    const c = modEdit.c, id = `mod-${PAGE}-${c.id}`.replace(/[^\w-]+/g, '-');
    const rec = { page: PAGE, section: c.id, text: '', q: '', a: JSON.stringify(hunks), t: Date.now(), k: 'mod' };
    const msg = modbar.querySelector('.xp-modmsg');
    btn.disabled = true; msg.textContent = '⏳ Pubblico…';
    try { await shared.doc(`${SHARED}/${id}`).set(rec); }
    catch (err) {
      btn.disabled = false;
      msg.textContent = err?.code === 'invalid_argument' || err?.code === 'not_writer' ? 'Solo il proprietario può salvare' : 'Non salvato: riprova';
      return;
    }
    btn.disabled = false;
    published = published.filter(p => p.id !== id).concat({ id, ...rec });
    publishedAll = publishedAll.filter(p => p.id !== id).concat({ id, ...rec });
    stopEdit(); updateBake();
  }
  modbar.addEventListener('mousedown', e => e.preventDefault()); // il cursore resta nel testo
  modbar.addEventListener('click', e => {
    const btn = e.target.closest('button'), m = btn?.dataset.m;
    if (!m || !modEdit || btn.disabled) return;
    if (m === 'x') stopEdit();
    else if (m === 'save') saveEdit(editHunks(), btn);
    else if (m === 'orig' && armed(btn, 'Clicca di nuovo: torna il testo originale della sezione')) saveEdit([], btn);
  });

  // Ripristino: le evidenziazioni che si sovrappongono a una già applicata vengono scartate
  // (prima erano possibili e annidavano i <mark>, alterando la pagina).
  // Una volta sola: le evidenziazioni salvate prima, che hanno spiegazioni, diventano invisibili.
  const migrate = !store.get(HL_KEY + ':anc');
  const kept = load().filter(h => {
    const s = document.getElementById(h.section);
    const r = s && findRange(s, h.text);
    if (!r) return true; // forse sta in un testo modificato, che arriva dopo: lo riprende rewrap()
    if (markIn(r)) return false;
    if (migrate && h.notes?.length) h.anc = true;
    wrapRange(r, h.id, h.anc);
    return true;
  });
  save(kept); store.set(HL_KEY + ':anc', '1');

  // ---------- spiegazioni salvate nella pagina ----------
  // Ogni spiegazione è legata a un'evidenziazione e compare sotto il blocco che la contiene.
  function blockOf(el) {
    while (el.parentElement && !el.parentElement.matches('article, aside.callout, details')) el = el.parentElement;
    return el;
  }
  function renderNotes() {
    if (modEdit) return;
    main.querySelectorAll('.xp-note').forEach(n => n.remove());
    load().forEach(h => {
      const m = h.notes?.length && main.querySelector(`mark.hl[data-id="${h.id}"]`);
      if (!m) return;
      const box = document.createElement('div');
      box.className = 'xp-note';
      box.innerHTML = h.notes.map((n, i) => `
        <details data-k="${h.id}:${i}"${n.closed ? '' : ' open'}>
        <summary class="xp-note-head"><strong>${n.k ? '✏️ Testo aggiunto' : '💬 Spiegazione'} su «${esc(h.text.trim().slice(0, 80))}${h.text.trim().length > 80 ? '…' : ''}»</strong></summary>
        ${n.q ? `<p class="xp-note-q">Domanda: ${esc(n.q)}</p>` : ''}
        <div class="xp-note-a">${md(n.a)}</div>
        <div class="xp-note-tools">
          <button type="button" data-cut="${h.id}:${i}">✂️ Elimina parte selezionata</button>
          <button type="button" data-del="${h.id}:${i}">🗑 Elimina spiegazione</button>
          ${owner && n.k ? `<button type="button" data-edit="${h.id}:${i}">✏️ Modifica</button>` : ''}
          ${owner ? (n.pub
            ? `<span class="xp-pubok">🌐 Visibile a tutti</span><button type="button" data-pub="${h.id}:${i}">🔄 Aggiorna la versione pubblica</button><button type="button" data-unpub="${h.id}:${i}">🚫 Ritira dalla pagina pubblica</button>`
            : `<button type="button" data-pub="${h.id}:${i}">🌐 Pubblica per tutti</button>`) : ''}
        </div></details>`).join('');
      box.querySelectorAll('[data-cut]').forEach(b => b.addEventListener('mousedown', e => e.preventDefault())); // non perdere la selezione
      // lo stato aperto/chiuso resta salvato
      box.querySelectorAll('details').forEach(d => d.addEventListener('toggle', () => {
        const [id, i] = d.dataset.k.split(':');
        const list = load(), h = list.find(h => h.id === id);
        if (h?.notes?.[i]) { h.notes[i].closed = !d.open; save(list); }
      }));
      blockOf(m).after(box);
    });
    renderShared();
  }

  // Spiegazioni pubblicate dal proprietario: compaiono per tutti sotto il paragrafo a cui si riferiscono.
  // Al proprietario non si mostra il doppione di una spiegazione che ha anche tra le sue.
  function renderShared() {
    const mine = new Set(load().flatMap(h => (h.notes || []).map(n => n.pub).filter(Boolean)));
    // Copia nel testo + versione condivisa (quest'ultima, se c'è, è la più recente).
    const all = new Map(baked.map(p => [p.id, p]));
    published.forEach(p => all.set(p.id, p));
    for (const p of [...all.values()].sort((a, b) => (a.t || 0) - (b.t || 0))) {
      if (typeof p.section !== 'string' || typeof p.text !== 'string' || typeof p.a !== 'string') continue;
      if (isMod(p) || (owner && mine.has(p.id))) continue;
      const s = document.getElementById(p.section), r = s && findRange(s, p.text);
      if (!r) continue;
      const t = p.text.trim(), q = typeof p.q === 'string' ? p.q : '';
      const box = document.createElement('div');
      box.className = 'xp-note xp-pub';
      box.innerHTML = `<details open><summary class="xp-note-head"><strong>${p.k ? '📌 Nota' : '📌 Spiegazione'} su «${esc(t.slice(0, 80))}${t.length > 80 ? '…' : ''}»</strong></summary>
        ${q ? `<p class="xp-note-q">Domanda: ${esc(q)}</p>` : ''}
        <div class="xp-note-a">${md(p.a)}</div>
        ${owner ? `<div class="xp-note-tools"><button type="button" data-unpubid="${esc(p.id)}">🚫 Ritira dalla pagina pubblica</button></div>` : ''}</details>`;
      const el = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement;
      blockOf(el).after(box);
    }
  }
  // Siti GitHub (senza Claude): il proprietario salva con un token GitHub, inserito aprendo la pagina con
  // «?modifica» (lasciarlo vuoto lo toglie). Ogni scrittura aggiorna il blocco «spiegazioni-testo» di
  // index.html nel repository; il sito pubblico si aggiorna dopo circa un minuto.
  function ghStore(file, onList) {
    const KEY = 'gh-edit-token';
    if (!/\.github\.io$/.test(location.hostname)) return null;
    if (new URLSearchParams(location.search).has('modifica')) {
      const t = prompt('Token GitHub per modificare il sito (lascia vuoto per uscire):', '');
      if (t !== null) { if (t.trim()) localStorage.setItem(KEY, t.trim()); else localStorage.removeItem(KEY); }
      history.replaceState(null, '', location.pathname + location.hash);
    }
    const token = localStorage.getItem(KEY), repo = location.pathname.split('/')[1];
    if (!token || !repo) return null;
    const base = 'https://api.github.com/repos/' + location.hostname.split('.')[0] + '/' + repo;
    const hdr = a => ({ Accept: a, Authorization: 'Bearer ' + token, 'X-GitHub-Api-Version': '2022-11-28' });
    const fail = r => { const e = new Error('GitHub ' + r.status); e.code = [401, 403, 404].includes(r.status) ? 'not_writer' : 'net'; throw e; };
    const b64 = s => { const u = new TextEncoder().encode(s); let r = ''; for (let i = 0; i < u.length; i += 0x8000) r += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(r); };
    let queue = Promise.resolve(); // una scrittura alla volta: ognuna parte dalla versione lasciata dalla precedente
    const write = (msg, change) => (queue = queue.catch(() => {}).then(async () => {
      const meta = await fetch(base + '/contents/' + file, { headers: hdr('application/vnd.github.object'), cache: 'no-store' });
      if (!meta.ok) fail(meta);
      const sha = (await meta.json()).sha;
      const blob = await fetch(base + '/git/blobs/' + sha, { headers: hdr('application/vnd.github.raw'), cache: 'no-store' });
      if (!blob.ok) fail(blob);
      const src = await blob.text(), m = src.match(BAKED_RE);
      const old = m ? JSON.parse(m[0].replace(/^[^>]*>/, '').replace(/<\/script>$/, '')) : [];
      const list = change(Array.isArray(old) ? old.filter(p => p && typeof p.id === 'string') : []);
      const block = '<scr' + 'ipt type="application/json" id="spiegazioni-testo">' + JSON.stringify(list).replace(/</g, '\\u003c') + '</scr' + 'ipt>';
      const low = src.toLowerCase(), end = low.indexOf('</ht' + 'ml>', low.lastIndexOf('<!doc' + 'type html>')), at = low.lastIndexOf('</bo' + 'dy>', end);
      const doc = m ? src.replace(BAKED_RE, () => block) : at < 0 ? src : src.slice(0, at) + block + '\n' + src.slice(at);
      if (doc === src) { const e = new Error('blocco non trovato'); e.code = 'net'; throw e; }
      const put = await fetch(base + '/contents/' + file, { method: 'PUT', headers: hdr('application/vnd.github+json'), body: JSON.stringify({ message: msg, content: b64(doc), sha }) });
      if (!put.ok) fail(put);
      onList(list);
    }));
    return { doc: path => { const id = path.split('/').pop(); return {
      set: rec => write('Dal sito: ' + id, l => l.filter(p => p.id !== id).concat([Object.assign({ id }, rec)])),
      delete: () => write('Dal sito, tolto: ' + id, l => l.filter(p => p.id !== id))
    }; } };
  }
  setTimeout(async () => {
    if (!window.claude?.use) {
      shared = ghStore('index.html', list => { bakedAll = list; baked = list.filter(p => p.page === PAGE); modsChanged(); renderNotes(); });
      if (shared) { owner = true; renderNotes(); }
      return;
    }
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]).catch(() => [null, null]);
    if (!db) return;
    shared = db;
    owner = (await user?.isOwner().catch(() => false)) ?? false;
    const uid = await user?.id().catch(() => null);
    if (uid) {
      const doc = db.collection('data/users/' + uid).doc(('hl-' + PAGE).replace(/[^\w-]+/g, '-'));
      const snap = await doc.get().catch(() => null);
      const val = snap && (typeof snap.data === 'function' ? snap.data() : snap);
      let remote = [];
      try { remote = val?.json ? JSON.parse(val.json) : []; } catch { remote = []; }
      // quelle dell'account prevalgono; si aggiungono quelle che stanno solo in questo browser
      const ids = new Set((Array.isArray(remote) ? remote : []).map(h => h?.id));
      const merged = [...(Array.isArray(remote) ? remote.filter(h => h && h.id) : []), ...load().filter(h => !ids.has(h.id))];
      cloudHl = doc;
      save(merged); rewrap(); renderNotes();
    }
    db.collection(SHARED).onSnapshot(snap => {
      publishedAll = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      published = publishedAll.filter(p => p.page === PAGE).sort((a, b) => (a.t || 0) - (b.t || 0));
      modsChanged(); renderNotes(); updateBake();
    }, () => {});
    if (owner) {
      renderNotes();
      artifactCap = await window.claude.use('artifact').catch(() => null);
      updateBake();
    }
  }, 0);

  // ---------- pulsante del proprietario: inserisce nel testo le spiegazioni pubblicate ----------
  let artifactCap = null;
  const bake = document.createElement('button');
  bake.type = 'button'; bake.className = 'xp-clear xp-bake'; bake.hidden = true;
  function updateBake() {
    if (!owner || !artifactCap || !bake.isConnected) return;
    const dbIds = new Set(publishedAll.map(p => p.id)), inText = new Map(bakedAll.map(p => [p.id, p]));
    const nuove = publishedAll.filter(p => !inText.has(p.id) || JSON.stringify(pick(p)) !== JSON.stringify(inText.get(p.id))).length;
    const via = bakedAll.filter(p => !dbIds.has(p.id)).length;
    bake.hidden = false;
    bake.disabled = !nuove && !via;
    bake.textContent = bake.disabled ? '📥 Testo pubblico aggiornato'
      : `📥 Inserisci nel testo le spiegazioni (${[nuove && nuove + ' da aggiungere', via && via + ' da togliere'].filter(Boolean).join(', ')})`;
  }
  // Nuovo index.html: lo scheletro standard della piattaforma + il documento della home (da «<!DOCTYPE html>»
  // a «</html>», così nulla di aggiunto dal server viene ripubblicato) con il blocco JSON aggiornato.
  const SKELETON = '<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"><style>:root{color-scheme:light}body{margin:0;padding:0;font:14px -apple-system,BlinkMacSystemFont,sans-serif;background:#fff;color:#000}img{max-width:100%}[hidden]:not([hidden=until-found i]){display:none!important}</style></head><body>';
  function bakeIndex(src, list) {
    // Nella pagina servita ci sono due doctype: quello dello scheletro della piattaforma e, più avanti,
    // quello del documento del sito. Si prende il secondo (l'ultimo) e il suo </html>.
    const low = src.toLowerCase();
    const a = low.lastIndexOf('<!doctype html>'), b = low.indexOf('</html>', a);
    if (a < 0 || b < 0) return null;
    let doc = src.slice(a, b + 7);
    if (!doc.includes('<title>NeuroStudio</title>') || !/<\/body>\s*$/.test(doc.slice(0, -7))) return null;
    const block = `<script type="application/json" id="spiegazioni-testo">${JSON.stringify(list).replace(/</g, '\\u003c')}</script>`;
    doc = BAKED_RE.test(doc) ? doc.replace(BAKED_RE, () => block) : doc.replace(/<\/body>\s*<\/html>$/, () => `${block}\n</body>\n</html>`);
    return `${SKELETON}\n${doc}\n</body></html>`;
  }

  bake.onclick = async () => {
    if (!artifactCap || !shared) return;
    if (!armed(bake, 'Clicca di nuovo: pubblico una nuova versione del sito')) return;
    bake.disabled = true; bake.textContent = '⏳ Pubblico…';
    try {
      const all = (await shared.collection(SHARED).get()).docs.map(d => pick({ id: d.id, ...d.data() }))
        .filter(p => typeof p.section === 'string' && typeof p.text === 'string' && typeof p.a === 'string');
      const html = bakeIndex(await (await fetch(ROOT + 'index.html', { cache: 'no-store' })).text(), all);
      if (!html) throw { code: 'invalid_content' };
      await artifactCap.publish(html);
    } catch (err) {
      bake.disabled = false;
      bake.textContent = err?.code === 'conflict' ? 'Il sito è appena cambiato: riprova dopo il ricaricamento'
        : err?.code === 'not_writer' || err?.code === 'not_granted' ? 'Solo il proprietario può farlo'
        : 'Non riuscito: riprova';
    }
  };

  const pubNote = (h, n) => shared.doc(`${SHARED}/${n.pub ||= sharedId(h.id)}`)
    .set({ page: PAGE, section: h.section, text: h.text, q: n.q || '', a: n.a, t: Date.now(), ...(n.k && { k: n.k }) });
  // Pubblica, aggiorna o ritira (solo proprietario; il db rifiuta comunque le scritture degli altri).
  main.addEventListener('click', async e => {
    const btn = e.target.closest?.('[data-pub], [data-unpub], [data-unpubid]');
    if (!btn || !shared || !owner) return;
    btn.disabled = true;
    try {
      if (btn.dataset.unpubid) {
        if (!armed(btn, 'Clicca di nuovo per ritirarla')) { btn.disabled = false; return; }
        await shared.doc(`${SHARED}/${btn.dataset.unpubid}`).delete();
        return;
      }
      const [id, i] = (btn.dataset.pub || btn.dataset.unpub).split(':');
      const list = load(), h = list.find(h => h.id === id), n = h?.notes?.[i];
      if (!n) return;
      if (btn.dataset.unpub) {
        if (!armed(btn, 'Clicca di nuovo per ritirarla')) { btn.disabled = false; return; }
        await shared.doc(`${SHARED}/${n.pub}`).delete();
        delete n.pub;
      } else {
        await pubNote(h, n);
      }
      save(list); renderNotes();
    } catch (err) {
      btn.disabled = false;
      btn.textContent = err?.code === 'invalid_argument' ? 'Solo il proprietario può pubblicare' : 'Non riuscito: riprova';
    }
  });

  main.addEventListener('click', e => {
    const btn = e.target.closest?.('[data-del], [data-cut]');
    if (!btn) return;
    const [id, i] = (btn.dataset.del || btn.dataset.cut).split(':');
    const list = load(), n = list.find(h => h.id === id)?.notes;
    if (!n?.[i]) return;
    if (btn.dataset.del) {
      if (!armed(btn, 'Clicca di nuovo per eliminare')) return;
      n.splice(+i, 1);
    } else {
      const sel = getSelection(), body = btn.closest('details').querySelector('.xp-note-a');
      if (!sel.rangeCount || sel.isCollapsed || !body.contains(sel.getRangeAt(0).commonAncestorContainer)) {
        btn.textContent = 'Seleziona prima una parte di questa spiegazione';
        setTimeout(() => { btn.textContent = '✂️ Elimina parte selezionata'; }, 3000);
        return;
      }
      sel.getRangeAt(0).deleteContents();
      sel.removeAllRanges();
      const rest = toMd(body.cloneNode(true));
      if (rest) n[i].a = rest; else n.splice(+i, 1);
    }
    save(list); renderNotes();
  });
  main.addEventListener('click', e => {
    const btn = e.target.closest?.('[data-edit]');
    if (!btn || !owner) return;
    const [id, i] = btn.dataset.edit.split(':'), h = load().find(h => h.id === id);
    if (h) openPanel({ text: h.text, section: h.section, id }, true, { id, i: +i });
  });
  renderNotes();

  // ---------- barra flottante ----------
  const bar = document.createElement('div');
  bar.className = 'xp-bar'; bar.hidden = true;
  bar.innerHTML = '<button type="button" data-a="hl">🖍 Evidenzia</button><button type="button" data-a="ask">❓ Spiegami</button><button type="button" data-a="add" hidden>✏️ Aggiungi testo</button><button type="button" data-a="mod" hidden>📝 Modifica il testo</button><button type="button" data-a="rm" hidden>🗑 Rimuovi</button><button type="button" data-a="x" aria-label="Chiudi" title="Chiudi">✕</button>';
  document.body.append(bar);
  let current = null; // {text, section, range?, id?}

  // Su telefono e tablet la selezione si regola trascinando le maniglie, che non producono
  // eventi sulla pagina, e sopra la selezione compare il menu di sistema "Copia": la barra
  // viene allora ancorata in basso e aggiornata ascoltando i cambi di selezione.
  const coarse = matchMedia('(pointer: coarse)').matches;
  if (coarse) bar.classList.add('xp-touch');

  function showBar(rect, opts) {
    bar.querySelector('[data-a="hl"]').hidden = !!opts.id && !opts.anc;
    bar.querySelector('[data-a="rm"]').hidden = !opts.id;
    bar.querySelector('[data-a="add"]').hidden = !owner || !shared; // solo il proprietario
    bar.querySelector('[data-a="mod"]').hidden = !owner || !shared || !BLOCKS.has(document.getElementById(current?.section));
    bar.hidden = false;
    if (coarse) return; // posizione fissa in basso, dal CSS
    const top = rect.top + scrollY - bar.offsetHeight - 8;
    bar.style.top = (top < scrollY ? rect.bottom + scrollY + 8 : top) + 'px';
    bar.style.left = Math.max(8, Math.min(rect.left + scrollX + rect.width / 2 - bar.offsetWidth / 2, scrollX + innerWidth - bar.offsetWidth - 8)) + 'px';
  }

  const onPick = e => {
    if (bar.contains(e.target) || panel.contains(e.target)) return;
    setTimeout(() => {
      const sel = getSelection();
      const text = sel.toString().trim();
      if (text.length > 2 && sel.rangeCount && allowed(sel.anchorNode) && sectionOf(sel.anchorNode) === sectionOf(sel.focusNode)) {
        const range = sel.getRangeAt(0);
        const hit = markIn(range);
        if (hit) { getSelection().removeAllRanges(); return pickMark(hit); }
        current = { text: sel.toString(), section: sectionOf(sel.anchorNode).id, range: range.cloneRange() };
        showBar(range.getBoundingClientRect(), {});
        return;
      }
      const mark = e.target.closest?.('mark.hl');
      if (mark) return pickMark(mark);
      bar.hidden = true;
    });
  };
  function pickMark(mark) {
    const id = mark.dataset.id;
    const h = load().find(h => h.id === id);
    current = { text: h ? h.text : mark.textContent, section: sectionOf(mark).id, id };
    showBar(mark.getBoundingClientRect(), { id, anc: mark.classList.contains('xp-anc') });
  }
  document.addEventListener('mouseup', onPick);
  document.addEventListener('touchend', onPick);
  if (coarse) {
    // Si attende che la selezione si fermi (le maniglie la cambiano in continuazione).
    let fermo = null;
    document.addEventListener('selectionchange', () => {
      clearTimeout(fermo);
      fermo = setTimeout(() => {
        const sel = getSelection();
        if (!sel.rangeCount) return; // selezione svuotata dal tocco sulla barra: la barra resta
        const text = sel.toString().trim();
        if (text.length <= 2 || !allowed(sel.anchorNode) || sectionOf(sel.anchorNode) !== sectionOf(sel.focusNode)) return;
        const range = sel.getRangeAt(0);
        const hit = markIn(range);
        if (hit) return pickMark(hit);
        current = { text: sel.toString(), section: sectionOf(sel.anchorNode).id, range: range.cloneRange() };
        showBar(range.getBoundingClientRect(), {});
      }, 400);
    });
  }

  bar.addEventListener('mousedown', e => e.preventDefault()); // non perdere la selezione
  bar.addEventListener('click', e => {
    const a = e.target.dataset.a;
    if (!a || !current) return;
    if (a === 'hl') {
      highlight(current, false);
      getSelection().removeAllRanges();
    } else if (a === 'rm') {
      if (load().find(h => h.id === current.id)?.notes?.length && !armed(e.target, 'Ha spiegazioni salvate: clicca di nuovo')) return;
      removeHighlight(current.id);
    }
    else if (a === 'ask') openPanel(current);
    else if (a === 'add') openPanel(current, true);
    else if (a === 'mod') startEdit(document.getElementById(current.section));
    bar.hidden = true;
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') bar.hidden = true; });

  // Crea l'evidenziazione (una sola volta) e restituisce il suo id.
  // anc = true: solo aggancio per una spiegazione, il testo non resta colorato.
  // Evidenziare esplicitamente un aggancio lo rende visibile.
  function highlight(c, anc) {
    if (!c.id) {
      const r = c.range?.startContainer.isConnected ? c.range : findRange(document.getElementById(c.section), c.text);
      if (!r) return null;
      const hit = markIn(r);
      if (hit) c.id = hit.dataset.id;
      else {
        c.id = Date.now().toString(36);
        wrapRange(r, c.id, anc);
        save([...load(), { id: c.id, section: c.section, text: c.text, ...(anc && { anc: true }) }]);
        return c.id;
      }
    }
    if (!anc) {
      const list = load(), h = list.find(h => h.id === c.id);
      if (h?.anc) { delete h.anc; save(list); }
      main.querySelectorAll(`mark.hl[data-id="${c.id}"]`).forEach(m => m.classList.remove('xp-anc'));
    }
    return c.id;
  }

  // ---------- cancella tutto ----------
  const clear = document.createElement('button');
  clear.type = 'button'; clear.className = 'xp-clear';
  clear.textContent = '🗑 Cancella evidenziazioni e spiegazioni';
  clear.onclick = () => {
    if (!load().length) {
      clear.textContent = 'Nessuna evidenziazione in questa pagina';
      return setTimeout(() => { clear.textContent = '🗑 Cancella evidenziazioni e spiegazioni'; }, 3000);
    }
    if (!armed(clear, 'Clicca di nuovo per cancellare tutto')) return;
    main.querySelectorAll('mark.hl').forEach(m => m.replaceWith(...m.childNodes));
    main.normalize(); save([]); renderNotes(); bar.hidden = true;
  };
  (document.getElementById('sidebar') || main).append(clear);
  clear.after(bake); updateBake();

  // ---------- pannello domande ----------
  const panel = document.createElement('aside');
  panel.className = 'xp-panel'; panel.hidden = true;
  panel.setAttribute('aria-label', 'Spiegazioni');
  panel.innerHTML = `
    <div class="xp-head"><strong>Chiedi una spiegazione</strong><button type="button" class="xp-close" aria-label="Chiudi">✕</button></div>
    <blockquote class="xp-quote"></blockquote>
    <label for="xp-q">Domanda (facoltativa)</label>
    <textarea id="xp-q" rows="3" placeholder="Es. «Fammi un esempio pratico» oppure «Che differenza c'è con…?»"></textarea>
    <div class="xp-actions xp-askact"><button type="button" class="xp-send">Chiedi a Claude</button><a class="xp-ext" target="_blank" rel="noopener">Apri in Claude.ai ↗</a></div>
    <div class="xp-writebox" hidden><div class="xp-actions"><button type="button" class="xp-savewrite">📌 Salva e pubblica</button></div><p class="xp-wait xp-wmsg" aria-live="polite"></p></div>
    <div class="xp-key" hidden>
      <p>Per ricevere la risposta direttamente qui serve una chiave API Anthropic (resta salvata solo in questo browser). In alternativa usa «Apri in Claude.ai».</p>
      <input type="password" class="xp-keyin" placeholder="sk-ant-..." autocomplete="off">
      <button type="button" class="xp-savekey">Salva chiave</button>
    </div>
    <div class="xp-answer" aria-live="polite"></div>
    <div class="xp-savebox" hidden>
      <p class="xp-wait">Per salvare solo una parte, selezionala nella risposta qui sopra.</p>
      <div class="xp-actions"><button type="button" class="xp-saveall">📌 Salva tutta</button><button type="button" class="xp-savesel" disabled>✂️ Salva la parte selezionata</button></div>
      <p class="xp-saved xp-wait" aria-live="polite"></p>
    </div>
    <p class="xp-foot"><button type="button" class="xp-forget">Dimentica la chiave API</button></p>`;
  document.body.append(panel);
  const $ = s => panel.querySelector(s);
  let ctx = null;

  function sectionText(id) {
    const s = document.getElementById(id).cloneNode(true);
    s.querySelectorAll('script, .quiz, .xp-note').forEach(n => n.remove());
    return { title: s.querySelector('h1, h2')?.textContent || '', body: s.textContent.replace(/\s+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim() };
  }

  function buildPrompt(question) {
    const sec = sectionText(ctx.section);
    return {
      system: 'Sei un docente universitario di neurologia e psichiatria e aiuti uno studente di medicina a prepararsi all\'esame. Rispondi in italiano, in modo chiaro e schematico (elenchi puntati, grassetto per i concetti chiave), con almeno un esempio pratico. Resta sul punto: massimo 350 parole salvo richiesta diversa. Se il passo cita criteri diagnostici, linee guida o terapie che potrebbero essere cambiati, dillo e indica cosa verificare. Se il testo di riferimento contiene un errore, segnalalo.',
      user: `Argomento: ${sec.title}\n\n<testo_della_sezione>\n${sec.body}\n</testo_della_sezione>\n\nPasso evidenziato dallo studente:\n«${ctx.text.trim()}»\n\n${question ? 'Domanda dello studente: ' + question : 'Spiegami meglio questo passo.'}`
    };
  }

  // write: testo scritto dal proprietario invece della domanda a Claude; edit: {id, i} della nota da modificare.
  let editing = null;
  function openPanel(c, write = false, edit = null) {
    ctx = c; editing = edit;
    const q = $('#xp-q');
    q.dataset.ph ??= q.placeholder;
    $('.xp-head strong').textContent = write ? (edit ? 'Modifica il testo aggiunto' : 'Aggiungi testo') : 'Chiedi una spiegazione';
    $('label[for="xp-q"]').textContent = write ? 'Testo da aggiungere (**grassetto**, elenchi con «- »)' : 'Domanda (facoltativa)';
    q.placeholder = write ? 'Compare sotto il paragrafo, visibile a tutti' : q.dataset.ph;
    q.rows = write ? 8 : 3;
    $('.xp-askact').hidden = write; $('.xp-foot').hidden = write; $('.xp-writebox').hidden = !write; $('.xp-wmsg').textContent = '';
    $('.xp-quote').textContent = c.text.trim();
    $('#xp-q').value = '';
    $('.xp-answer').innerHTML = '';
    $('.xp-savebox').hidden = true;
    $('.xp-key').hidden = true;
    updateExtLink();
    if (edit) $('#xp-q').value = load().find(h => h.id === edit.id)?.notes?.[edit.i]?.a || '';
    panel.hidden = false;
    $('#xp-q').focus();
  }

  function updateExtLink() {
    if (!ctx) return;
    const sec = sectionText(ctx.section).title;
    const q = $('#xp-q').value.trim();
    const text = `Sto studiando neurologia/psichiatria, argomento «${sec}». Spiegami in italiano, in modo chiaro e con un esempio, questo passo:\n\n«${ctx.text.trim().slice(0, 1500)}»${q ? '\n\nLa mia domanda: ' + q : ''}`;
    $('.xp-ext').href = 'https://claude.ai/new?q=' + encodeURIComponent(text);
  }
  $('#xp-q').addEventListener('input', updateExtLink);
  $('.xp-close').onclick = () => { panel.hidden = true; };
  $('.xp-savekey').onclick = () => {
    const k = $('.xp-keyin').value.trim();
    if (!k) return;
    store.set(API_KEY, k);
    $('.xp-keyin').value = ''; $('.xp-key').hidden = true;
    ask();
  };
  $('.xp-forget').onclick = () => { store.del(API_KEY); $('.xp-answer').textContent = 'Chiave rimossa.'; };
  $('.xp-send').onclick = ask;

  let last = null; // ultima risposta completa {q, a}
  function done(text, q) {
    last = { q, a: text };
    $('.xp-savebox').hidden = false; $('.xp-saved').textContent = '';
  }
  function saveNote(a) {
    const id = last && a && highlight(ctx, true);
    if (!id) { $('.xp-saved').textContent = 'Non riesco a ritrovare il passo nella pagina.'; return; }
    const list = load(), h = list.find(h => h.id === id);
    (h.notes ||= []).push({ q: last.q, a });
    save(list); renderNotes();
    $('.xp-saved').textContent = '✓ Salvata sotto il paragrafo (' + h.notes.length + ' in totale su questo passo).';
  }
  // Parte selezionata della risposta, riconvertita in markdown semplice (elenchi, grassetto, titoli).
  function selectedPart() {
    const sel = getSelection();
    if (!sel.rangeCount || sel.isCollapsed || !$('.xp-answer').contains(sel.getRangeAt(0).commonAncestorContainer)) return '';
    const d = document.createElement('div');
    d.append(sel.getRangeAt(0).cloneContents());
    return toMd(d);
  }
  document.addEventListener('selectionchange', () => { if (!panel.hidden) $('.xp-savesel').disabled = !selectedPart(); });
  $('.xp-savesel').addEventListener('mousedown', e => e.preventDefault()); // non perdere la selezione
  $('.xp-savesel').onclick = () => saveNote(selectedPart());
  $('.xp-saveall').onclick = () => saveNote(last?.a);
  // Testo del proprietario: si salva come una spiegazione e si pubblica subito per tutti.
  $('.xp-savewrite').onclick = async () => {
    const a = $('#xp-q').value.trim(), msg = $('.xp-wmsg');
    if (!a) { msg.textContent = 'Scrivi prima il testo.'; return; }
    const id = editing ? editing.id : highlight(ctx, true);
    const list = load(), h = id && list.find(h => h.id === id);
    const n = !h ? null : editing ? h.notes?.[editing.i] : (h.notes ||= [])[h.notes.push({ q: '', a, k: 'nota' }) - 1];
    if (!n) { msg.textContent = 'Non riesco a ritrovare il passo nella pagina.'; return; }
    n.a = a;
    save(list); renderNotes();
    msg.textContent = '⏳ Pubblico…';
    try { await pubNote(h, n); save(list); renderNotes(); panel.hidden = true; }
    catch { msg.textContent = 'Salvato in questo browser, ma la pubblicazione non è riuscita: usa «🌐 Pubblica per tutti» sotto il paragrafo.'; }
  };

  async function askBuiltin() {
    const out = $('.xp-answer');
    out.innerHTML = '<p class="xp-wait">Sto pensando…</p>';
    $('.xp-send').disabled = true; $('.xp-savebox').hidden = true;
    const p = buildPrompt($('#xp-q').value.trim());
    try {
      const r = await sample(`${p.system}\n\n${p.user}`, {
        cache: false,
        onText: ({ text }) => { out.innerHTML = md(text); }
      });
      out.innerHTML = md(r.text) + (r.truncated ? '<p class="xp-wait">(Risposta troncata.)</p>' : '');
      done(r.text, $('#xp-q').value.trim());
    } catch (err) {
      if (err?.code === 'not_granted') { builtinOff = true; panel.classList.remove('xp-builtin'); }
      out.innerHTML = '';
      const e = document.createElement('p'); e.className = 'xp-err';
      e.textContent = (err?.code === 'rate_limited' ? 'Troppe richieste ravvicinate: riprova tra poco.' : 'Errore: ' + (err?.message || err)) + ' — puoi usare «Apri in Claude.ai».';
      out.append(e);
    } finally { $('.xp-send').disabled = false; }
  }

  async function ask() {
    if (window.claude?.use && !builtinOff) $('.xp-answer').innerHTML = '<p class="xp-wait">Collegamento a Claude…</p>';
    if (await getSample(true)) return askBuiltin();
    const key = store.get(API_KEY);
    if (!key) {
      // Dentro claude.ai la chiave non serve: se si arriva qui il permesso "Claude" è spento.
      if (window.claude?.use) $('.xp-answer').innerHTML = '<p class="xp-err">Il Claude integrato non è attivo per questa pagina: aprine il menu «⋮» in alto e attiva il permesso <strong>Claude</strong> (richiesta di spiegazioni), poi riprova. In alternativa usa «Apri in Claude.ai».</p>';
      else $('.xp-answer').innerHTML = '';
      $('.xp-key').hidden = false; $('.xp-keyin').focus();
      return;
    }
    const out = $('.xp-answer');
    out.innerHTML = '<p class="xp-wait">Sto pensando…</p>';
    $('.xp-send').disabled = true; $('.xp-savebox').hidden = true;
    const p = buildPrompt($('#xp-q').value.trim());
    try {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': key,
          'anthropic-version': '2026-10-21',
          'anthropic-beta': 'server-side-fallback-2026-07-01',
          'anthropic-dangerous-direct-browser-access': 'true'
        },
        body: JSON.stringify({
          model: 'claude-opus-5-5',
          max_tokens: 4000,
          output_config: { effort: 'low' },
          fallbacks: 'default',
          system: p.system,
          messages: [{ role: 'user', content: p.user }]
        })
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) store.del(API_KEY);
        throw new Error(data.error?.message || 'Errore ' + res.status);
      }
      if (data.stop_reason === 'refusal') throw new Error('Il modello non ha risposto a questa richiesta. Prova a riformularla.');
      const text = data.content.filter(b => b.type === 'text').map(b => b.text).join('\n');
      out.innerHTML = md(text) + (data.stop_reason === 'max_tokens' ? '<p class="xp-wait">(Risposta troncata.)</p>' : '');
      done(text, $('#xp-q').value.trim());
    } catch (err) {
      out.innerHTML = '';
      const e = document.createElement('p'); e.className = 'xp-err';
      e.textContent = 'Errore: ' + err.message + ' — puoi usare «Apri in Claude.ai».';
      out.append(e);
    } finally { $('.xp-send').disabled = false; }
  }

  // Markdown minimale (titoli, grassetto, corsivo, elenchi) dopo l'escape dell'HTML.
  function md(src) {
    const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(^|\W)\*(.+?)\*(?=\W|$)/g, '$1<em>$2</em>');
    let html = '', list = null;
    for (const line of src.split('\n')) {
      const li = line.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)/);
      if (li) {
        const type = /^\s*\d/.test(line) ? 'ol' : 'ul';
        if (list !== type) { if (list) html += `</${list}>`; html += `<${type}>`; list = type; }
        html += `<li>${inline(li[1])}</li>`; continue;
      }
      if (list) { html += `</${list}>`; list = null; }
      const h = line.match(/^#{1,4}\s+(.*)/);
      if (h) html += `<h4>${inline(h[1])}</h4>`;
      else if (line.trim()) html += `<p>${inline(line)}</p>`;
    }
    return html + (list ? `</${list}>` : '');
  }
})();
