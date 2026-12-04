// Simulazione d'esame: estrae quesiti da window.QUIZ, cronometra, corregge.
(() => {
  const setup = document.getElementById('sim-setup');
  const run = document.getElementById('sim-run');
  const note = document.querySelector('.sim-note');
  const L = 'ABCDE';
  let exam = [], timer = null, deadline = 0, kind = 'prova';

  // Prova in corso (per riprenderla dopo una ricarica) e storico dei punteggi, nel browser.
  const RUN = 'neurostudio-prova', HIST = 'neurostudio-storico';
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const put = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage non disponibile */ } };
  const snapshot = () => put(RUN, { ids: exam.map(id), ans: answers(), deadline, kind });

  // Elenco delle domande sbagliate, salvato nel browser di chi studia (id → volte sbagliata).
  const KEY = 'neurostudio-errori';
  const id = (q) => `${q.u}#${q.n}`;
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const save = (w) => { try { localStorage.setItem(KEY, JSON.stringify(w)); } catch { /* storage non disponibile */ } };
  const reviewBox = document.createElement('div');
  reviewBox.className = 'sim-review';
  setup.after(reviewBox);
  function showReview() {
    const w = load(), n = window.QUIZ.filter((q) => w[id(q)]).length;
    reviewBox.hidden = false;
    reviewBox.innerHTML = n
      ? `<p><strong>Domande sbagliate da rivedere: ${n}</strong><br>Le hai sbagliate o lasciate vuote in una simulazione. Quando rispondi correttamente escono dall'elenco.</p>
<p><button type="button" class="btn-sim" id="rev-go">Ripeti le domande sbagliate</button> <button type="button" class="btn-plain" id="rev-clear">Svuota l'elenco</button></p>`
      : `<p>Nessuna domanda sbagliata da rivedere. Gli errori delle simulazioni vengono salvati qui, in questo browser.</p>`;
    if (!n) return;
    document.getElementById('rev-go').onclick = () => start(window.QUIZ.filter((q) => w[id(q)])
      .sort((a, b) => w[id(b)] - w[id(a)]).slice(0, 60), 0);
    document.getElementById('rev-clear').onclick = () => { save({}); showReview(); };
  }
  showReview();

  const extra = document.createElement('div');
  reviewBox.after(extra);
  function showExtra() {
    const saved = get(RUN, null), hist = get(HIST, []);
    const left = saved && saved.deadline ? saved.deadline - Date.now() : 1;
    let html = '';
    if (saved && saved.ids && saved.ids.length) {
      const done = saved.ans.filter((a) => a >= 0).length;
      const time = !saved.deadline ? '' : left > 0 ? `, restano ${Math.ceil(left / 60000)} minuti (il tempo ha continuato a scorrere)` : ', tempo scaduto';
      html += `<div class="sim-review sim-resume"><p><strong>Hai una prova in corso</strong>: ${done}/${saved.ids.length} risposte date${time}.</p>
<p><button type="button" class="btn-sim" id="run-go">${left > 0 ? 'Riprendi la prova' : 'Vedi il risultato'}</button> <button type="button" class="btn-plain" id="run-drop">Scarta</button></p></div>`;
    }
    if (hist.length) {
      const last5 = hist.slice(-5);
      const avg = Math.round(last5.reduce((a, h) => a + h.ok / h.n * 30, 0) / last5.length * 10) / 10;
      const when = (t) => new Date(t).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      html += `<div class="sim-review"><p><strong>Storico delle prove</strong> (${hist.length}) · media delle ultime ${last5.length}: <strong>${avg}/30</strong></p>
<table class="sim-hist"><thead><tr><th>Data</th><th>Risposte corrette</th><th>Voto</th></tr></thead><tbody>${hist.slice(-10).reverse().map((h) => `<tr><td>${when(h.t)}</td><td>${h.ok}/${h.n}</td><td>${Math.round(h.ok / h.n * 30)}/30</td></tr>`).join('')}</tbody></table>
<p><button type="button" class="btn-plain" id="hist-clear">Cancella lo storico</button></p></div>`;
    }
    extra.hidden = false; extra.innerHTML = html;
    const go = document.getElementById('run-go');
    if (go) {
      go.onclick = () => resume(saved);
      document.getElementById('run-drop').onclick = () => { put(RUN, null); showExtra(); };
    }
    const hc = document.getElementById('hist-clear');
    if (hc) hc.onclick = () => { put(HIST, null); showExtra(); };
  }
  showExtra();

  function open(list, k) {
    exam = list; kind = k; run.classList.remove('only-wrong');
    setup.hidden = true; note.hidden = true; reviewBox.hidden = true; extra.hidden = true; run.hidden = false;
  }

  function start(list, mins, k = 'ripasso') {
    open(list, k);
    render(mins);
    snapshot();
  }

  function resume(saved) {
    const byId = new Map(window.QUIZ.map((q) => [id(q), q]));
    const list = saved.ids.map((i) => byId.get(i));
    if (list.some((q) => !q)) { put(RUN, null); showExtra(); return; } // banca dati cambiata: prova non recuperabile
    open(list, saved.kind || 'prova');
    const expired = saved.deadline && saved.deadline <= Date.now();
    render(0, expired ? 0 : saved.deadline); // se il tempo è scaduto prima si ripristinano le risposte, poi si corregge
    saved.ans.forEach((a, i) => { if (a >= 0) document.querySelector(`input[name="q${i}"][value="${a}"]`).checked = true; });
    document.getElementById('sim-form').dispatchEvent(new Event('change'));
    if (expired) finish(true);
  }

  // Estrazione pesata senza ripetizioni (Efraimidis-Spirakis): chiave = rand^(1/peso).
  const pick = (pool, k, weighted) => pool
    .map((q) => ({ q, k: Math.random() ** (1 / (weighted ? 1 + Math.log2(q.f) : 1)) }))
    .sort((a, b) => b.k - a.k).slice(0, k).map((x) => x.q);

  setup.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(setup);
    const n = +f.get('n'), m = f.get('m'), mins = +f.get('t');
    const pool = window.QUIZ.filter((q) => m.includes(q.m) && !(f.get('safe') && q.w));
    const neuro = pool.filter((q) => q.m === 'N'), psi = pool.filter((q) => q.m === 'P');
    // Con entrambe le materie, quote proporzionali alla banca dati.
    const kN = m === 'NP' ? Math.round(n * neuro.length / pool.length) : m === 'N' ? n : 0;
    start([...pick(neuro, kN, f.get('freq')), ...pick(psi, n - kN, f.get('freq'))]
      .sort((a, b) => (a.m === b.m ? a.n - b.n : a.m === 'N' ? -1 : 1)), mins, 'prova');
  });

  function render(mins, until = 0) {
    run.innerHTML = `<div class="sim-bar" role="region" aria-label="Stato della prova">
<span id="sim-count">0/${exam.length} risposte</span><span id="sim-time" ${mins || until ? '' : 'hidden'}></span>
<button type="button" id="sim-end" class="btn-sim">Consegna</button></div>
<p id="sim-confirm" class="sim-confirm" hidden></p>
<form id="sim-form">${exam.map((q, i) => `<fieldset class="sim-q" id="q${i}"><legend><span class="sim-num">${i + 1}.</span> ${q.q}</legend>
${q.o.map((o, j) => `<label><input type="radio" name="q${i}" value="${j}"> <b>${L[j]}.</b> ${o}</label>`).join('')}</fieldset>`).join('')}</form>`;
    const form = document.getElementById('sim-form');
    form.addEventListener('change', () => {
      document.getElementById('sim-count').textContent = `${answers().filter((a) => a >= 0).length}/${exam.length} risposte`;
      snapshot();
    });
    document.getElementById('sim-end').addEventListener('click', askEnd);
    clearInterval(timer);
    deadline = until || (mins ? Date.now() + exam.length * mins * 60000 : 0);
    if (deadline) { tick(); timer = setInterval(tick, 1000); }
    window.scrollTo(0, 0);
  }

  const answers = () => exam.map((_, i) => {
    const r = document.querySelector(`input[name="q${i}"]:checked`);
    return r ? +r.value : -1;
  });

  function tick() {
    const left = Math.max(0, deadline - Date.now()), s = Math.round(left / 1000);
    const el = document.getElementById('sim-time');
    el.textContent = `⏱ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    el.classList.toggle('low', s <= 60);
    if (!left && document.getElementById('sim-form')) finish(true);
  }

  function askEnd() {
    const empty = answers().filter((a) => a < 0).length;
    if (!empty) return finish(false);
    const box = document.getElementById('sim-confirm');
    box.hidden = false;
    box.innerHTML = `Hai ${empty} domande senza risposta (valgono 0). <button type="button" class="btn-sim" id="sim-yes">Consegna comunque</button> <button type="button" id="sim-no">Continua</button>`;
    document.getElementById('sim-yes').onclick = () => finish(false);
    document.getElementById('sim-no').onclick = () => { box.hidden = true; };
    box.scrollIntoView({ block: 'center' });
  }

  function finish(timeout) {
    clearInterval(timer);
    const ans = answers();
    const w = load();
    exam.forEach((q, i) => { if (ans[i] === q.a) delete w[id(q)]; else w[id(q)] = (w[id(q)] || 0) + 1; });
    save(w);
    if (window.NS) exam.forEach((q, i) => window.NS.mark(id(q), ans[i] === q.a)); // alimenta il ripasso a intervalli
    put(RUN, null);
    const ok = ans.filter((a, i) => a === exam[i].a).length;
    if (kind === 'prova') put(HIST, [...get(HIST, []), { t: Date.now(), ok, n: exam.length }].slice(-50));
    const blank = ans.filter((a) => a < 0).length;
    const wrongTopics = {};
    exam.forEach((q, i) => { if (ans[i] !== q.a) wrongTopics[q.u] = { t: q.t, n: (wrongTopics[q.u]?.n || 0) + 1 }; });
    const voto = Math.round(ok / exam.length * 30);
    run.innerHTML = `<section class="sim-result" aria-live="polite">
<h2>${timeout ? 'Tempo scaduto: ' : ''}${ok}/${exam.length} risposte corrette</h2>
<p>${Math.round(ok / exam.length * 100)}% · sbagliate ${exam.length - ok - blank} · senza risposta ${blank} · voto <strong>${voto}/30</strong>${exam.length !== 30 ? ' (riportato in trentesimi)' : ''}</p>
${Object.keys(wrongTopics).length ? `<p><strong>Da ripassare:</strong></p><ul>${Object.entries(wrongTopics).sort((a, b) => b[1].n - a[1].n)
    .map(([u, w]) => `<li><a href="${u}">${w.t}</a> (${w.n} errori)</li>`).join('')}</ul>` : '<p>Nessun errore: ottimo lavoro.</p>'}
<p><label class="chk"><input type="checkbox" id="sim-only-wrong"> Mostra solo errori e domande senza risposta</label></p>
<p><button type="button" class="btn-sim" id="sim-again">Nuova simulazione</button>${ok < exam.length ? ' <button type="button" class="btn-plain" id="sim-retry">Ripeti subito gli errori di questa prova</button>' : ''}</p></section>
${exam.map((q, i) => {
    const st = ans[i] === q.a ? 'ok' : ans[i] < 0 ? 'blank' : 'ko';
    return `<div class="sim-q sim-${st}"><p class="sim-legend"><span class="sim-num">${i + 1}.</span> ${q.q}
<span class="sim-badge">${st === 'ok' ? '✔ corretta' : st === 'ko' ? '✘ sbagliata' : '– senza risposta'}</span></p>
<ul>${q.o.map((o, j) => `<li class="${j === q.a ? 'is-right' : j === ans[i] ? 'is-wrong' : ''}"><b>${L[j]}.</b> ${o}${j === q.a ? ' <em>(risposta corretta)</em>' : j === ans[i] ? ' <em>(tua risposta)</em>' : ''}</li>`).join('')}</ul>
<details><summary>Spiegazione</summary>${q.x || '<p>Nessuna spiegazione nel file.</p>'}<p><a href="${q.u}">${q.t}</a>${q.w ? ' · ⚠ risposta da verificare' : ''}</p></details></div>`;
  }).join('')}`;
    document.getElementById('sim-only-wrong').addEventListener('change', (e) => run.classList.toggle('only-wrong', e.target.checked));
    document.getElementById('sim-again').addEventListener('click', () => {
      run.hidden = true; run.innerHTML = ''; run.classList.remove('only-wrong');
      setup.hidden = false; note.hidden = false; showReview(); showExtra(); window.scrollTo(0, 0);
    });
    const retry = document.getElementById('sim-retry');
    if (retry) retry.addEventListener('click', () => start(exam.filter((q, i) => ans[i] !== q.a), 0));
    window.scrollTo(0, 0);
  }
})();
