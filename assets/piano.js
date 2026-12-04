// Piano di studio: divide i capitoli non ancora studiati nei giorni fino all'esame.
// Stato in localStorage (chiave condivisa con study.js): { N, P: date "AAAA-MM-GG", g, r, done: { url: giorno } }.
(() => {
  const KEY = 'neurostudio-piano';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const save = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage non disponibile */ } };
  const NAME = { N: 'neurologia', P: 'psichiatria' };
  // Giorni come interi (UTC) per evitare problemi di ora legale.
  const dayOf = (iso) => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
  const now = new Date(), TODAY = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5;
  const fmt = (n) => new Date(n * 864e5).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  const wd = (n) => new Date(n * 864e5).getUTCDay(); // 0 = domenica
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

  const form = document.getElementById('piano-form'), out = document.getElementById('piano-out');
  const st = load();
  st.done = st.done || {};
  for (const k of ['N', 'P', 'g', 'r', 's']) if (st[k] != null) form.elements[k].value = st[k];

  // Assegna ogni capitolo (o parte di capitolo) a un giorno di studio, in proporzione al peso (lunghezza × difficoltà).
  function planFor(m, exam, g, r, start) {
    const todo = CAPITOLI.filter((c) => c.m === m && !st.done[c.u]);
    // I capitoli segnati oggi restano nella giornata di oggi (spuntati): il resto parte da domani.
    const doneToday = CAPITOLI.filter((c) => c.m === m && st.done[c.u] === TODAY);
    const review = [];
    for (let d = Math.max(TODAY, exam - r); d < exam; d++) review.push(d);
    const study = [];
    for (let d = Math.max(start, doneToday.length ? TODAY + 1 : TODAY); d < exam - r; d++) if (g === 7 || (g === 6 ? wd(d) !== 0 : wd(d) !== 0 && wd(d) !== 6)) study.push(d);
    const items = doneToday.map((c) => ({ d: TODAY, c, part: '', done: true }));
    if (todo.length && !study.length) return { items, todo, review, study, tight: true };
    const total = todo.reduce((a, c) => a + c.w, 0), target = total / Math.max(1, study.length);
    // Pezzi di circa mezza giornata: i capitoli si dividono solo se servono più giorni (le parti nello stesso giorno si riuniscono).
    const pieces = todo.flatMap((c) => {
      const k = Math.max(1, Math.min(Math.round(c.w / (0.5 * target)), 2 * study.length));
      return Array.from({ length: k }, () => ({ c, w: c.w / k }));
    });
    // Divisione in ordine dei pezzi in G giornate il più uniformi possibile (minima somma dei quadrati dei carichi).
    const n = pieces.length, G = Math.min(study.length, n);
    const pre = [0]; pieces.forEach((p) => pre.push(pre[pre.length - 1] + p.w));
    const best = Array.from({ length: G + 1 }, () => new Array(n + 1).fill(Infinity)), cut = best.map((r) => r.map(() => 0));
    best[0][0] = 0;
    for (let j = 1; j <= G; j++) for (let i = j; i <= n; i++) for (let p = j - 1; p < i; p++) {
      const v = best[j - 1][p] + (pre[i] - pre[p]) ** 2;
      if (v < best[j][i]) { best[j][i] = v; cut[j][i] = p; }
    }
    const groups = [];
    for (let j = G, i = n; j > 0; i = cut[j][i], j--) groups.unshift([cut[j][i], i]);
    // Con meno pezzi che giornate, le giornate di studio si distribuiscono su tutto il periodo.
    groups.forEach(([a, b], g) => {
      const d = study[G > 1 ? Math.round(g * (study.length - 1) / (G - 1)) : 0];
      for (let i = a; i < b; i++) items.push({ d, c: pieces[i].c });
    });
    // Le parti finite nello stesso giorno si uniscono; le altre si numerano per giorno.
    const result = items.filter((i) => i.done);
    for (const c of todo) {
      const days = [...new Set(items.filter((i) => !i.done && i.c === c).map((i) => i.d))];
      days.forEach((d, i) => result.push({ d, c, part: days.length > 1 ? `${i + 1}/${days.length}` : '' }));
    }
    return { items: result, todo, review, study, tight: false };
  }

  function render() {
    const g = +form.elements.g.value, r = +form.elements.r.value;
    const byDay = new Map(), add = (d, html) => { if (!byDay.has(d)) byDay.set(d, []); byDay.get(d).push(html); };
    const notes = [], summary = [];
    // "Una dopo l'altra": la materia con l'esame più tardi comincia il giorno dopo il primo esame.
    const exams = ['N', 'P'].filter((m) => st[m] && dayOf(st[m]) > TODAY).map((m) => dayOf(st[m]));
    const first = exams.length === 2 && form.elements.s.value === 'seq' ? Math.min(...exams) : null;
    for (const m of ['N', 'P']) {
      if (!st[m]) continue;
      const exam = dayOf(st[m]);
      const start = first !== null && exam > first ? first + 1 : TODAY;
      const all = CAPITOLI.filter((c) => c.m === m), nDone = all.filter((c) => st.done[c.u]).length;
      if (exam <= TODAY) { notes.push(`La data dell'esame di ${NAME[m]} è già passata o è oggi.`); continue; }
      const p = planFor(m, exam, g, r, start);
      summary.push(`<li><strong>${NAME[m][0].toUpperCase() + NAME[m].slice(1)}</strong>: ${nDone}/${all.length} capitoli studiati · esame tra ${exam - TODAY} giorni · ${p.study.length} giorni di studio${p.study.length && p.todo.length ? `, circa ${(p.todo.length / p.study.length).toFixed(1).replace('.', ',')} capitoli al giorno` : ''}</li>`);
      if (p.tight) notes.push(`Per ${NAME[m]} non restano giorni di studio prima del ripasso finale: riduci i giorni di solo ripasso o aumenta i giorni a settimana.`);
      for (const it of p.items) {
        const last = !it.part || it.part.split('/')[0] === it.part.split('/')[1]; // l'autoverifica va con l'ultima parte
        add(it.d, `<li class="pd-ch${it.done ? ' pd-ok' : ''}"><label class="chk"><input type="checkbox" data-u="${it.c.u}"${it.done ? ' checked' : ''}> <a href="${it.c.u}">${esc(it.c.t)}</a>${it.part ? ` <em>(parte ${it.part})</em>` : ''}${it.c.d >= 1.2 ? ' <span class="pd-diff" title="Capitolo impegnativo: ha più tempo nel piano">impegnativo</span>' : ''}</label>${it.c.q && last ? ` · <a class="pd-q" href="${it.c.q}">autoverifica</a>` : ''}</li>`);
      }
      for (const d of p.review) add(d, `<li class="pd-rip">Ripasso di ${NAME[m]}: <a href="ripasso.html">domande in scadenza</a> · <a href="simulazione.html">simulazione</a> · <a href="ripasso-rapido.html">mnemoniche</a></li>`);
      add(exam, `<li class="pd-esame">Esame di ${NAME[m]}</li>`);
    }
    if (!summary.length && !notes.length) {
      out.innerHTML = '<p>Inserisci almeno una data d\'esame per vedere il piano.</p>' + doneList();
      return;
    }
    const days = [...byDay.keys()].sort((a, b) => a - b);
    out.innerHTML = `<ul class="piano-sum">${summary.join('')}</ul>${notes.map((n) => `<p class="piano-note">${n}</p>`).join('')}
<ol class="piano-days">${days.map((d) => `<li class="pd${d === TODAY ? ' pd-today' : ''}"><p class="pd-date">${d === TODAY ? 'Oggi · ' : d === TODAY + 1 ? 'Domani · ' : ''}${fmt(d)}</p><ul>${byDay.get(d).join('')}</ul></li>`).join('')}</ol>${doneList()}`;
  }

  // Elenco di tutti i capitoli per segnare quelli già studiati.
  function doneList() {
    return ['N', 'P'].map((m) => {
      const all = CAPITOLI.filter((c) => c.m === m);
      return `<details class="piano-done"><summary>Capitoli di ${NAME[m]} già studiati (${all.filter((c) => st.done[c.u]).length}/${all.length})</summary><ul>${all.map((c) =>
        `<li><label class="chk"><input type="checkbox" data-u="${c.u}"${st.done[c.u] ? ' checked' : ''}> ${esc(c.t)}</label></li>`).join('')}</ul></details>`;
    }).join('');
  }

  form.addEventListener('input', () => {
    for (const k of ['N', 'P', 'g', 'r', 's']) st[k] = form.elements[k].value;
    save(st); render();
  });
  out.addEventListener('change', (e) => {
    const u = e.target.dataset && e.target.dataset.u;
    if (!u) return;
    if (e.target.checked) st.done[u] = TODAY; else delete st.done[u];
    save(st);
    // Le <details> aperte restano aperte dopo il ricalcolo.
    const open = [...out.querySelectorAll('details')].map((d) => d.open);
    render();
    out.querySelectorAll('details').forEach((d, i) => { d.open = open[i] || false; });
  });
  render();
})();
