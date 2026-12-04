// Nistagmo animato: occhi visti dall'esaminatore (l'occhio destro del paziente è a sinistra dello schermo),
// tracciato della posizione nel tempo, tipi di nistagmo, prove caloriche e quiz.
// Coordinate del paziente: x > 0 = verso la SUA destra, y > 0 = verso il basso, rot > 0 = senso orario visto da noi.
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // Onda a scatti: s parte da +0,5 (subito dopo la fase rapida) e deriva lenta fino a -0,5 (85% del ciclo),
  // poi torna di scatto. Moltiplicata per la direzione della fase rapida.
  const jerk = (t, f) => { const u = ((t * f) % 1 + 1) % 1; return u < 0.85 ? { s: 0.5 - u / 0.85, fast: false } : { s: -0.5 + (u - 0.85) / 0.15, fast: true }; };
  const eye = (x = 0, y = 0, rot = 0, sc = 1) => ({ x, y, rot, sc });

  // ---- Tipi di nistagmo ----
  const TYPES = [
    { id: 'periferico', esame: "Nistagmo orizzontale-torsionale, unidirezionale, con fase rapida verso destra (lato sano), che aumenta guardando verso la fase rapida (legge di Alexander) e togliendo la fissazione: nistagmo vestibolare periferico da deficit sinistro.", nome: 'Vestibolare periferico', sede: 'Labirinto o nervo vestibolare (qui: lesione SINISTRA, per esempio neurite vestibolare).',
      desc: 'Orizzontale-torsionale, unidirezionale: batte sempre verso il lato SANO (qui la destra del paziente). Aumenta guardando verso la fase rapida (legge di Alexander: 1°, 2°, 3° grado) e aumenta togliendo la fissazione (lenti di Frenzel).',
      prova: 'Sposta lo sguardo: verso la sua destra cresce, verso la sua sinistra si riduce ma non cambia direzione. Metti le lenti di Frenzel: aumenta.', usaFix: true,
      model(t, g, vg, fix) { const j = jerk(t, 2.2); const A = 0.22 * (1 + 0.8 * g) * (fix ? 0.5 : 1); const x = g + A * j.s; const r = 9 * (fix ? 0.45 : 1) * j.s; return { R: eye(x, vg, r), L: eye(x, vg, r), fast: j.fast }; } },
    { id: 'centrale', esame: "Nistagmo evocato dallo sguardo, assente in posizione primaria, che batte nella direzione dello sguardo e cambia direzione cambiando lato, non inibito dalla fissazione: origine centrale (cervelletto, tronco) o farmacologica.", nome: 'Evocato dallo sguardo (centrale)', sede: 'Cervelletto (flocculo), tronco; farmaci (antiepilettici, benzodiazepine), alcol.',
      desc: 'Assente in posizione primaria; compare guardando di lato e batte nella direzione dello sguardo, quindi cambia direzione cambiando lato. La fissazione non lo inibisce.',
      prova: 'Porta lo sguardo da un lato e poi dall\'altro: la fase rapida segue lo sguardo.',
      model(t, g, vg) { const d = Math.abs(g) < 0.15 ? 0 : Math.sign(g); const j = jerk(t, 2); const x = g + d * 0.2 * Math.abs(g) * j.s; return { R: eye(x, vg), L: eye(x, vg), fast: d !== 0 && j.fast }; } },
    { id: 'down', esame: "Nistagmo verticale con fase rapida verso il basso in posizione primaria (down-beating), che aumenta guardando in basso e di lato: lesione della giunzione cranio-cervicale o del flocculo.", nome: 'Down-beating', sede: 'Giunzione cranio-cervicale: malformazione di Chiari, degenerazioni cerebellari (flocculo), farmaci (litio, antiepilettici), encefalopatia di Wernicke.',
      desc: 'Verticale, con la fase rapida verso il BASSO già in posizione primaria; di solito aumenta guardando in basso e di lato.',
      prova: 'Guarda il tracciato arancio (verticale): gli scatti vanno verso il basso.',
      model(t, g, vg) { const j = jerk(t, 2); const A = 0.15 * (1 + 0.5 * Math.abs(g) + 0.7 * Math.max(vg, 0)); const y = vg + A * j.s; return { R: eye(g, y), L: eye(g, y), fast: j.fast }; } },
    { id: 'up', esame: "Nistagmo verticale con fase rapida verso l'alto in posizione primaria (up-beating): lesione bulbare o del verme anteriore.", nome: 'Up-beating', sede: 'Bulbo, verme cerebellare anteriore; Wernicke, intossicazioni.',
      desc: 'Verticale, con la fase rapida verso l\'ALTO in posizione primaria.',
      prova: 'Sul tracciato arancio gli scatti vanno verso l\'alto.',
      model(t, g, vg) { const j = jerk(t, 2); const A = 0.15 * (1 + 0.6 * Math.max(-vg, 0)); const y = vg - A * j.s; return { R: eye(g, y), L: eye(g, y), fast: j.fast }; } },
    { id: 'torsionale', esame: "Nistagmo torsionale puro, senza componente orizzontale o verticale: di origine centrale, tipico del bulbo laterale.", nome: 'Torsionale puro', sede: 'Bulbo laterale (sindrome di Wallenberg), siringobulbia.',
      desc: 'L\'occhio ruota attorno al proprio asse antero-posteriore senza spostarsi: guarda il segno sull\'iride.',
      prova: 'Il tracciato quasi non si muove: il movimento è tutto torsionale.',
      model(t, g, vg) { const j = jerk(t, 2); const r = 22 * j.s; return { R: eye(g, vg, r), L: eye(g, vg, r), fast: j.fast }; } },
    { id: 'pendolare', esame: "Nistagmo pendolare, con oscillazioni di uguale velocità nei due sensi e senza fase rapida: acquisito, tipico della sclerosi multipla.", nome: 'Pendolare acquisito', sede: 'Sclerosi multipla; mioritmia oculo-masticatoria (Whipple), tremore palatale.',
      desc: 'Oscillazione con le due fasi uguali (sinusoidale): non c\'è una fase rapida, quindi non ha una "direzione".',
      prova: 'Il tracciato è un\'onda regolare, senza scatti.',
      model(t, g, vg) { const x = g + 0.12 * Math.sin(2 * Math.PI * 2.5 * t); return { R: eye(x, vg), L: eye(x, vg), fast: false }; } },
    { id: 'alternante', esame: "Nistagmo orizzontale che inverte periodicamente la direzione ogni 1-2 minuti, con brevi pause: nistagmo periodico alternante (nodulo cerebellare).", nome: 'Periodico alternante', sede: 'Nodulo cerebellare, malformazione di Chiari; risponde al baclofene.',
      desc: 'Orizzontale, cambia direzione periodicamente con una breve pausa in mezzo. Qui è accelerato: nella realtà cambia ogni 1-2 minuti.',
      prova: 'Aspetta qualche secondo: la direzione si inverte.',
      model(t, g, vg) { const c = t % 16; const d = c < 7 ? 1 : c < 8 ? 0 : c < 15 ? -1 : 0; const j = jerk(t, 2.2); const x = g + d * 0.17 * j.s; return { R: eye(x, vg), L: eye(x, vg), fast: d !== 0 && j.fast }; } },
    { id: 'convergenza', esame: "Nel tentativo di guardare in alto compaiono movimenti di convergenza e retrazione dei bulbi: nistagmo di convergenza-retrazione della sindrome di Parinaud.", nome: 'Di convergenza-retrazione', sede: 'Mesencefalo dorsale: sindrome di Parinaud (tumori della pineale, idrocefalo).',
      desc: 'Nel tentativo di guardare in ALTO (che non riesce) gli occhi convergono di scatto e rientrano nell\'orbita, poi si riaprono lentamente.',
      prova: 'Il paziente prova a guardare in alto: gli occhi convergono e si rimpiccioliscono (retrazione).',
      model(t) { const j = jerk(t, 1.6); const cv = 0.5 + j.s; return { R: eye(-0.24 * cv, -0.12, 0, 1 - 0.1 * cv), L: eye(0.24 * cv, -0.12, 0, 1 - 0.1 * cv), fast: j.fast }; } },
    { id: 'bilanciere', esame: "Nistagmo a bilanciere: un occhio sale e intorce mentre l'altro scende ed extorce, alternandosi; orienta verso lesioni sellari e parasellari.", nome: 'A bilanciere (see-saw)', sede: 'Lesioni sellari e parasellari (tumori che comprimono il chiasma), diencefalo-mesencefaliche.',
      desc: 'Pendolare e disconiugato: un occhio sale e intorce mentre l\'altro scende ed extorce, poi si invertono.',
      prova: 'Guarda i due occhi: si muovono in verticale in senso opposto, ruotando.',
      model(t, g) { const p = Math.sin(2 * Math.PI * 1.2 * t); return { R: eye(g, -0.2 * p, 13 * p), L: eye(g, 0.2 * p, 13 * p), fast: false }; } },
    { id: 'oin', esame: "Nello sguardo verso destra deficit di adduzione dell'occhio sinistro e nistagmo dell'occhio destro in abduzione, con convergenza conservata: oftalmoplegia internucleare sinistra (FLM sinistro).", nome: 'Dissociato (oftalmoplegia internucleare)', sede: 'Fascicolo longitudinale mediale (qui: FLM SINISTRO): sclerosi multipla nel giovane, ictus nell\'anziano.',
      desc: 'Guardando verso la sua destra l\'occhio sinistro non adduce (resta indietro) e l\'occhio destro, che abduce, ha il nistagmo. La convergenza è conservata.',
      prova: 'Porta lo sguardo verso la sua destra e confronta i due occhi; verso la sua sinistra è tutto normale.',
      model(t, g, vg) { if (g <= 0.1) return { R: eye(g, vg), L: eye(g, vg), fast: false }; const j = jerk(t, 2.2); return { R: eye(g + 0.2 * g * j.s, vg), L: eye(0.25 * g, vg), fast: j.fast }; } },
  ];

  // ---- Disegno: due occhi e il tracciato ----
  function stage(host) {
    const W = 680, H = 330, WIN = 4;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('class', 'ny-svg');
    svg.setAttribute('role', 'img');
    const uid = Math.random().toString(36).slice(2, 7);
    const eyeMarkup = (cx, id, label) => `<defs><clipPath id="${id}"><ellipse cx="${cx}" cy="80" rx="70" ry="42"/></clipPath></defs>
<g class="ny-eye" data-cx="${cx}"><ellipse cx="${cx}" cy="80" rx="70" ry="42" class="ny-sclera"/>
<g clip-path="url(#${id})"><g class="ny-iris"><circle r="25" class="ny-irisc"/><circle r="10" class="ny-pupil"/><line x1="0" y1="-11" x2="0" y2="-24" class="ny-tick"/></g></g>
<ellipse cx="${cx}" cy="80" rx="70" ry="42" fill="none" class="ny-lid"/></g>
<text x="${cx}" y="142" text-anchor="middle" class="ny-lab">${label}</text>`;
    // (la scritta della fase è aggiunta una volta sola, sotto)
    svg.innerHTML = eyeMarkup(230, 'nyR' + uid, 'occhio destro') + eyeMarkup(450, 'nyL' + uid, 'occhio sinistro')
      + `<text x="340" y="20" text-anchor="middle" class="ny-lab">← destra del paziente · sinistra del paziente →</text>
<rect x="40" y="170" width="600" height="140" rx="6" class="ny-plot"/>
<line x1="40" y1="240" x2="640" y2="240" class="ny-zero"/>
<text x="48" y="186" class="ny-lab">occhio destro: scarto dal punto fissato, ultimi ${WIN} secondi</text>
<text x="632" y="186" text-anchor="end" class="ny-lab"><tspan class="ny-ht">orizzontale (su = sua destra)</tspan> · <tspan class="ny-vt">verticale (su = alto)</tspan></text>
<text x="632" y="302" text-anchor="end" class="ny-lab ny-ft">rosso = fase rapida</text>
<g class="ny-traces"></g>`;
    host.append(svg);
    const eyes = [...svg.querySelectorAll('.ny-eye')];
    const phase = document.createElementNS(NS, 'text');
    phase.setAttribute('x', '340'); phase.setAttribute('y', '160'); phase.setAttribute('text-anchor', 'middle'); phase.setAttribute('class', 'ny-lab ny-phase');
    svg.append(phase);
    const traces = svg.querySelector('.ny-traces');
    let hist = [];
    const place = (g, e) => {
      const cx = +g.dataset.cx;
      g.querySelector('.ny-iris').setAttribute('transform', `translate(${cx - clamp(e.x, -1.2, 1.2) * 52} ${80 + clamp(e.y, -1, 1) * 30}) rotate(${e.rot})`);
      g.setAttribute('transform', e.sc === 1 ? '' : `translate(${cx} 80) scale(${e.sc}) translate(${-cx} -80)`);
    };
    return {
      svg,
      draw(t, m) {
        place(eyes[0], m.R); place(eyes[1], m.L);
        if (phase) phase.textContent = m.ph != null ? m.ph : '';
        hist.push({ t, x: m.R.x - (m.gx || 0), y: m.R.y - (m.gy || 0), fast: m.fast });
        while (hist.length && hist[0].t < t - WIN) hist.shift();
        const px = (p) => 40 + 600 * (1 - (t - p.t) / WIN);
        // Tracciato a segmenti: le fasi rapide in rosso.
        const seg = (key, sign, cls) => {
          let out = '', cur = null, pts = [];
          const flush = () => { if (pts.length > 1) out += `<polyline points="${pts.join(' ')}" class="${cur ? 'ny-f' : cls}"/>`; };
          for (const p of hist) {
            const pt = `${px(p).toFixed(1)},${clamp(240 - sign * p[key] * 170, 172, 308).toFixed(1)}`;
            if (p.fast !== cur) { flush(); pts = pts.length ? [pts[pts.length - 1]] : []; cur = p.fast; }
            pts.push(pt);
          }
          flush();
          return out;
        };
        traces.innerHTML = seg('x', 1, 'ny-h') + seg('y', -1, 'ny-v');
      },
      reset() { hist = []; },
    };
  }

  // ---- Ciclo di animazione condiviso ----
  const loops = [];
  let last = null;
  const frame = (now) => {
    const dt = last == null ? 0 : Math.min(0.05, (now - last) / 1000);
    last = now;
    for (const l of loops) if (!l.paused) { l.t += dt * l.speed; l.st.draw(l.t, l.model(l.t)); }
    requestAnimationFrame(frame);
  };

  const el = (tag, attrs = {}, text) => { const e = document.createElement(tag); Object.assign(e, attrs); if (text != null) e.textContent = text; return e; };
  const slider = (label, min, max, val, step = 0.05) => { const w = el('label', { className: 'ny-ctl' }, label + ' '); const i = el('input', { type: 'range', min, max, step, value: val }); w.append(i); return [w, i]; };

  // ---- 1. Visualizzatore ----
  const view = document.getElementById('ny-viewer');
  if (view) {
    let cur = TYPES[0];
    const tabs = el('div', { className: 'ny-tabs', role: 'group' });
    tabs.setAttribute('aria-label', 'Tipo di nistagmo');
    const host = el('div', { className: 'ny-stage' });
    const ctl = el('div', { className: 'ny-ctls' });
    // Lo slider va da sinistra a destra dello schermo, cioè dalla destra alla sinistra del paziente.
    const [gw, gi] = slider('Sguardo (← sua destra · sua sinistra →)', -1, 1, 0);
    const [vw, vi] = slider('Sguardo verticale (← alto · basso →)', -0.8, 0.8, 0);
    const [sw, si] = slider('Velocità', 0.2, 1, 1, 0.1);
    const fixW = el('label', { className: 'ny-ctl chk' }); const fixI = el('input', { type: 'checkbox' }); fixW.append(fixI, ' Lenti di Frenzel (tolgono la fissazione)');
    const pause = el('button', { type: 'button', className: 'btn-plain' }, REDUCE ? '▶ Play' : '⏸ Pausa');
    const center = el('button', { type: 'button', className: 'btn-plain' }, 'Sguardo al centro');
    const stepB = (tx, d, lab) => { const b = el('button', { type: 'button', className: 'btn-plain' }, tx); b.title = lab; b.setAttribute('aria-label', lab); b.addEventListener('click', () => step(d)); return b; };
    const step = (d) => { loop.paused = true; pause.textContent = '▶ Play'; loop.t = Math.max(0, loop.t + d); if (d < 0) st.reset(); st.draw(loop.t, loop.model(loop.t)); };
    view.addEventListener('keydown', (e) => { if (!['ArrowLeft', 'ArrowRight'].includes(e.key) || ['INPUT', 'SELECT'].includes(e.target.tagName)) return; e.preventDefault(); step(e.key === 'ArrowRight' ? 1 / 30 : -1 / 30); });
    ctl.append(gw, vw, sw, fixW, pause, stepB('◀', -1 / 30, 'Fotogramma precedente (freccia sinistra)'), stepB('▶', 1 / 30, 'Fotogramma successivo (freccia destra)'), center);
    const info = el('div', { className: 'ny-info' });
    info.setAttribute('aria-live', 'polite');
    view.append(tabs, host, ctl, info);
    const st = stage(host);
    const loop = { t: 0, speed: 1, paused: REDUCE, st, model: (t) => { const r = cur.model(t, -(+gi.value), +vi.value, !fixI.checked); const pend = ['pendolare', 'bilanciere'].includes(cur.id); return { ...r, gx: -(+gi.value), gy: +vi.value, ph: pend ? 'oscillazione pendolare (nessuna fase rapida)' : r.fast ? 'fase RAPIDA (saccade correttiva)' : 'fase lenta (deriva)' }; } };
    const showInfo = () => {
      const p1 = el('p'); p1.append(el('strong', {}, 'Sede: '), cur.sede);
      const p2 = el('p'); p2.append(el('strong', {}, 'Prova: '), cur.prova);
      const ex = el('div', { className: 'ny-esame' }); ex.append(el('strong', {}, "All'esame: "), cur.esame);
      info.replaceChildren(el('h3', {}, cur.nome), el('p', {}, cur.desc), p1, p2, ex);
      fixW.hidden = !cur.usaFix;
      st.svg.setAttribute('aria-label', `Animazione: ${cur.nome}. ${cur.desc}`);
    };
    TYPES.forEach((ty) => {
      const b = el('button', { type: 'button', className: 'ny-tab' }, ty.nome);
      b.setAttribute('aria-pressed', String(ty === cur));
      b.addEventListener('click', () => { cur = ty; tabs.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); st.reset(); showInfo(); });
      tabs.append(b);
    });
    si.addEventListener('input', () => { loop.speed = +si.value; });
    pause.addEventListener('click', () => { loop.paused = !loop.paused; pause.textContent = loop.paused ? '▶ Play' : '⏸ Pausa'; });
    center.addEventListener('click', () => { gi.value = 0; vi.value = 0; });
    showInfo();
    loops.push(loop);
    st.draw(0, loop.model(0));
  }

  // ---- 2. Prove caloriche ----
  const cal = document.getElementById('ny-calorica');
  if (cal) {
    const ctl = el('div', { className: 'ny-ctls' });
    const sel = (label, opts) => { const w = el('label', { className: 'ny-ctl' }, label + ' '); const s = el('select'); opts.forEach(([v, tx]) => s.append(el('option', { value: v }, tx))); w.append(s); return [w, s]; };
    const [ew, es] = sel('Orecchio irrigato', [['1', 'destro'], ['-1', 'sinistro']]);
    const [tw, ts] = sel('Acqua', [['f', 'fredda'], ['c', 'calda']]);
    const [pw, ps] = sel('Paziente', [['sveglio', 'sveglio'], ['coma', 'in coma, tronco integro'], ['tronco', 'in coma, lesione del tronco'], ['morte', 'morte cerebrale'], ['psico', 'coma psicogeno']]);
    const go = el('button', { type: 'button', className: 'btn-sim' }, 'Irriga');
    ctl.append(ew, tw, pw, go);
    const host = el('div', { className: 'ny-stage' });
    const out = el('p', { className: 'ny-out' });
    out.setAttribute('aria-live', 'polite');
    cal.append(ctl, host, out);
    const st = stage(host);
    let conf = null;
    const loop = { t: 0, speed: 1, paused: false, st, model: (t) => {
      if (!conf || conf.state === 'morte') return { R: eye(), L: eye(), fast: false };
      const { E, cold, state } = conf;
      const ramp = clamp(t / 2, 0, 1); // l'effetto compare in un paio di secondi
      const slowSide = cold ? E : -E; // fredda: la fase lenta va verso l'orecchio irrigato; calda: lontano
      if (state === 'coma') { const x = 0.75 * slowSide * ramp; return { R: eye(x), L: eye(x), fast: false }; }
      if (state === 'tronco') {
        // disconiugato: si sposta solo l'occhio che abduce (la via internucleare è interrotta)
        const x = 0.75 * slowSide * ramp;
        return { R: eye(slowSide > 0 ? x : 0), L: eye(slowSide < 0 ? x : 0), fast: false };
      }
      const j = jerk(t, 2.2); const x = -slowSide * 0.18 * ramp * j.s;
      return { R: eye(x), L: eye(x), fast: ramp > 0.2 && j.fast };
    } };
    const side = (v) => (v > 0 ? 'destra' : 'sinistra');
    const TXT = {
      sveglio: (E, cold) => `Nistagmo con fase rapida verso ${side(cold ? -E : E).toUpperCase()}: ${cold ? 'acqua fredda, fase rapida opposta (Cold Opposite)' : 'acqua calda, fase rapida dallo stesso lato (Warm Same)'}. La fase lenta, che nasce dal labirinto, va ${cold ? 'verso' : 'lontano da'} l'orecchio irrigato.`,
      coma: (E, cold) => `Deviazione TONICA degli occhi verso ${side(cold ? E : -E)}, senza fase rapida: la fase rapida richiede la corteccia. ${cold ? 'Con l\'acqua fredda gli occhi "guardano l\'orecchio irrigato". ' : ''}Il tronco è integro.`,
      tronco: () => 'Risposta disconiugata: si muove solo l\'occhio che abduce, perché la via internucleare è interrotta; in altre lesioni del tronco la risposta manca del tutto.',
      morte: () => 'Nessun movimento: il riflesso oculovestibolare è assente, uno dei riflessi del tronco richiesti per la diagnosi di morte cerebrale.',
      psico: (E, cold) => `Nistagmo normale come nel paziente sveglio (fase rapida verso ${side(cold ? -E : E)}): il paziente in realtà è sveglio.`,
    };
    go.addEventListener('click', () => {
      conf = { E: +es.value, cold: ts.value === 'f', state: ps.value };
      loop.t = 0; st.reset();
      out.textContent = TXT[conf.state](conf.E, conf.cold);
    });
    out.textContent = 'Scegli orecchio, acqua e paziente, poi premi Irriga.';
    loops.push(loop);
    st.draw(0, loop.model(0));
  }

  // ---- 3. Quiz ----
  const quiz = document.getElementById('ny-quiz');
  if (quiz) {
    const host = el('div', { className: 'ny-stage' });
    const ask = el('p', { className: 'ny-ask' });
    const opts = el('div', { className: 'ny-tabs' });
    const fb = el('p', { className: 'ny-out' });
    fb.setAttribute('aria-live', 'polite');
    const next = el('button', { type: 'button', className: 'btn-sim' }, 'Nuovo caso');
    const score = el('p', { className: 'ny-score' });
    quiz.append(host, ask, opts, fb, next, score);
    const st = stage(host);
    st.svg.setAttribute('aria-label', 'Animazione del caso del quiz');
    let ok = 0, tot = 0, cur = null, g = 0, answered = false;
    const loop = { t: 0, speed: 1, paused: false, st, model: (t) => (cur ? { ...cur.model(t, g, 0, true), gx: g } : { R: eye(), L: eye(), fast: false }) };
    const newCase = () => {
      let nx; do { nx = TYPES[Math.floor(Math.random() * TYPES.length)]; } while (nx === cur);
      cur = nx; answered = false; loop.t = 0; st.reset();
      g = ['centrale', 'oin'].includes(cur.id) ? 0.7 : cur.id === 'periferico' && Math.random() < 0.5 ? 0.5 : 0;
      ask.textContent = 'Che nistagmo è? ' + (g ? 'Il paziente guarda verso la sua destra.' : cur.id === 'convergenza' ? 'Il paziente prova a guardare in alto.' : 'Sguardo in posizione primaria.');
      fb.textContent = '';
      opts.querySelectorAll('button').forEach((b) => { b.disabled = false; b.className = 'ny-tab'; });
    };
    TYPES.forEach((ty) => {
      const b = el('button', { type: 'button', className: 'ny-tab' }, ty.nome);
      b.addEventListener('click', () => {
        if (answered) return;
        answered = true; tot++;
        const right = ty === cur;
        if (right) ok++;
        opts.querySelectorAll('button').forEach((x) => { x.disabled = true; if (x.textContent === cur.nome) x.classList.add('ny-ok'); });
        if (!right) b.classList.add('ny-no');
        fb.textContent = (right ? 'Giusto. ' : `No: è il nistagmo ${cur.nome.toLowerCase()}. `) + 'Sede: ' + cur.sede;
        score.textContent = `Punteggio: ${ok} su ${tot}`;
      });
      opts.append(b);
    });
    next.addEventListener('click', newCase);
    newCase();
    loops.push(loop);
    st.draw(0, loop.model(0));
  }

  if (loops.length) requestAnimationFrame(frame);
})();
