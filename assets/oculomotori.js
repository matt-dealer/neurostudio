// Paralisi di III, IV e VI: il paziente segue un bersaglio nelle 9 posizioni di sguardo.
// A sinistra gli occhi visti da noi (destro del paziente a sinistra), a destra cosa vede il paziente.
// Coordinate del paziente: gx > 0 = verso la SUA destra, gy > 0 = in basso.
(() => {
  const A = window.NSAnim, host = document.getElementById('anim-oculomotori');
  if (!A || !host) return;
  const { el, clamp } = A;
  const sm = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };

  // L'occhio sinistro (sano) fissa il bersaglio; il destro è quello paretico.
  const C = [
    { id: 'normale', esame: "Motilità oculare estrinseca conservata nelle nove posizioni di sguardo, senza diplopia.", par: [], nome: 'Normale', eyes: (gx, gy) => ({ xR: gx, yR: gy }), desc: 'I due occhi si muovono insieme in tutte le direzioni: nessuna diplopia.', comp: '', sede: '' },
    { id: 'sesto', esame: "Deficit di abduzione dell'occhio destro, con esotropia in posizione primaria e diplopia orizzontale omonima che aumenta nello sguardo verso destra: paralisi del VI nervo cranico destro.", par: ["LR"], nome: 'Paralisi del VI destro', eyes: (gx, gy) => ({ xR: Math.max(-1, Math.min(gx - 0.15, -0.05)), yR: gy }),
      desc: 'L\'occhio destro non abduce: già in posizione primaria è un po\' deviato verso il naso (esotropia). Diplopia ORIZZONTALE OMONIMA (non crociata), che aumenta guardando verso DESTRA, il lato del muscolo paralizzato.',
      comp: 'gira la testa verso destra per non dover abdurre l\'occhio destro', sede: 'ipertensione endocranica (falso segno di localizzazione), microangiopatia diabetica, lesioni del ponte, seno cavernoso, apice della rocca (Gradenigo)' },
    { id: 'quarto', esame: "Ipertropia destra che aumenta nello sguardo verso sinistra e in basso e con l'inclinazione del capo a destra (test di Bielschowsky); diplopia verticale-obliqua e capo inclinato a sinistra per compenso: paralisi del IV destro.", par: ["SO"], nome: 'Paralisi del IV destro', eyes: (gx, gy, tilt) => { const h = clamp(0.1 + 0.2 * Math.max(-gx, 0) + 0.16 * Math.max(gy, 0) + (tilt === 'R' ? 0.14 : tilt === 'L' ? -0.08 : 0), 0.02, 0.6); return { xR: gx, yR: gy - h, rotR: -8 }; },
      desc: 'L\'occhio destro è più alto (ipertropia) ed extraruotato. Diplopia VERTICALE e obliqua, che peggiora guardando in basso e verso SINISTRA (dove l\'obliquo superiore destro abbassa l\'occhio addotto): scendere le scale e leggere sono difficili.',
      comp: 'inclina la testa verso SINISTRA e abbassa il mento; inclinarla a destra la peggiora (test di Bielschowsky, terzo passo del test di Parks)', sede: 'trauma cranico (la causa più frequente di forma acquisita), microangiopatia, forme congenite scompensate' },
    { id: 'terzo', esame: "Ptosi completa destra, occhio in basso e in fuori, deficit di adduzione, elevazione e depressione, midriasi areflessica; sollevando la palpebra compare una diplopia crociata: paralisi completa del III destro.", par: ["MR", "SR", "IR", "IO"], nome: 'Paralisi del III destro (completa)', eyes: (gx) => ({ xR: Math.max(gx, 0.55), yR: 0.35, ptosis: true, pupil: 7 }),
      desc: 'Ptosi completa, occhio in basso e in fuori (agiscono solo il retto laterale, VI, e l\'obliquo superiore, IV), midriasi fissa. Non adduce, non sale, non scende. Diplopia CROCIATA e obliqua, che compare solo sollevando la palpebra.',
      comp: 'la ptosi completa nasconde la diplopia', sede: 'con pupilla coinvolta: aneurisma della comunicante posteriore, ernia uncale (urgenze); con pupilla risparmiata: microangiopatia (diabete)' },
  ];
  const GRID = [[-1, -1], [0, -1], [1, -1], [-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
  const PATH = [4, 5, 2, 8, 5, 3, 0, 6, 3, 4, 1, 7, 4];

  let cur = C[0], auto = true, gaze = { x: 0, y: 0 }, from = { x: 0, y: 0 }, to = { x: 0, y: 0 }, t0 = 0, step = 0, lifted = false, tilt = 'none';
  const tabs = A.choices(C.map((c) => [c.id, c.nome]), (id) => { cur = C.find((c) => c.id === id); lifted = false; liftB.hidden = id !== 'terzo'; tiltBar.hidden = id !== 'quarto'; show(); }, 'Condizione');
  const stage = el('div', { className: 'ny-stage' });
  const grid = el('div', { className: 'om-grid', role: 'group' });
  grid.setAttribute('aria-label', 'Direzione dello sguardo (dal punto di vista del paziente)');
  const ARROWS = ['↖', '↑', '↗', '←', '•', '→', '↙', '↓', '↘'];
  // la griglia è vista dal paziente: in alto a sinistra = in alto e verso la SUA sinistra
  GRID.forEach(([cx, cy], i) => { const b = el('button', { type: 'button', className: 'ny-tab' }, ARROWS[i]); b.setAttribute('aria-label', 'sguardo ' + ([cy < 0 ? 'in alto' : cy > 0 ? 'in basso' : '', cx < 0 ? 'a sinistra' : cx > 0 ? 'a destra' : ''].filter(Boolean).join(' ') || 'al centro')); b.addEventListener('click', () => { auto = false; autoI.checked = false; go({ x: cx, y: cy }); }); grid.append(b); });
  const autoW = el('label', { className: 'ny-ctl chk' }); const autoI = el('input', { type: 'checkbox', checked: true }); autoW.append(autoI, ' Percorso automatico nelle 9 posizioni');
  autoI.addEventListener('change', () => { auto = autoI.checked; });
  const liftB = el('button', { type: 'button', className: 'btn-plain', hidden: true }, 'Solleva la palpebra');
  liftB.addEventListener('click', () => { lifted = !lifted; liftB.textContent = lifted ? 'Lascia la palpebra' : 'Solleva la palpebra'; });
  const tiltBar = A.choices([['none', 'Testa dritta'], ['R', 'Testa inclinata a destra'], ['L', 'Testa inclinata a sinistra']], (id) => { tilt = id; }, 'Inclinazione del capo');
  tiltBar.hidden = true;
  const ctl = el('div', { className: 'ny-ctls' });
  const box = el('div', { className: 'ny-info' }); box.setAttribute('aria-live', 'polite');
  host.append(tabs, stage, el('p', { className: 'ny-hint' }, 'Dove guarda il paziente (griglia vista da lui):'), grid, tiltBar, ctl, box);
  ctl.append(autoW, liftB);
  const qh = el('div'); host.insertBefore(qh, box);
  const s = A.svg(stage, 680, 340, 'A sinistra gli occhi del paziente, a destra cosa vede il paziente, sotto i muscoli del suo occhio destro');
  s.innerHTML = `<g class="om-eyes"></g>
<text x="135" y="146" text-anchor="middle" class="ny-lab">occhio destro</text><text x="295" y="146" text-anchor="middle" class="ny-lab">occhio sinistro</text>
<text x="215" y="20" text-anchor="middle" class="ny-lab">il paziente visto da noi</text>
<rect x="440" y="28" width="220" height="200" rx="8" class="ny-plot"/><text x="550" y="20" text-anchor="middle" class="ny-lab">cosa vede il paziente</text>
<g class="om-view"></g><g class="om-mus"></g><text x="340" y="246" text-anchor="middle" class="ny-lab om-dip"></text>
<defs><clipPath id="om-cR"><ellipse cx="135" cy="90" rx="58" ry="34"/></clipPath><clipPath id="om-cL"><ellipse cx="295" cy="90" rx="58" ry="34"/></clipPath></defs>`;
  const g = s.querySelector('.om-eyes'), view = s.querySelector('.om-view'), dip = s.querySelector('.om-dip');
  const mus = s.querySelector('.om-mus');
  // dove agisce ogni muscolo dell'occhio destro, visto dal paziente (la sua destra = lato temporale = a destra)
  const MUS = [['IO', 'obliquo inferiore', 0, 0], ['SR', 'retto superiore', 1, 0], ['MR', 'retto mediale', 0, 1], ['LR', 'retto laterale', 1, 1], ['SO', 'obliquo superiore', 0, 2], ['IR', 'retto inferiore', 1, 2]];
  const activeMus = (gx, gy) => (Math.abs(gy) < 0.3 ? (gx > 0.3 ? 'LR' : gx < -0.3 ? 'MR' : '') : gy < 0 ? (gx >= 0 ? 'SR' : 'IO') : (gx >= 0 ? 'IR' : 'SO'));
  function go(p) { from = { ...gaze }; to = p; t0 = l.t; }

  const l = A.loop((t) => {
    if (auto && t - t0 > 1.6) { step = (step + 1) % PATH.length; const [cx, cy] = GRID[PATH[step]]; go({ x: cx, y: cy }); }
    // la griglia è dal punto di vista del paziente: colonna di destra = verso la SUA destra
    const k = sm((t - t0) / 0.6);
    gaze = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k };
    const gx = gaze.x, gy = gaze.y;
    const e = cur.eyes(gx, gy, tilt);
    const eye = (sd, cx, x, y, rot, ptosis, pupil) => {
      const icx = cx - x * 40, icy = 90 + y * 22, lid = ptosis && !lifted ? 0.92 : 0;
      return `<ellipse cx="${cx}" cy="90" rx="58" ry="34" class="ny-sclera"/><g clip-path="url(#om-c${sd})"><g transform="translate(${icx.toFixed(1)} ${icy.toFixed(1)}) rotate(${rot || 0})"><circle r="21" class="ny-irisc"/><circle r="${pupil ? 8 : 5}" class="ny-pupil"/><line x1="0" y1="-9" x2="0" y2="-20" class="ny-tick"/></g>
<rect x="${cx - 60}" y="54" width="120" height="${(3 + 70 * lid).toFixed(1)}" class="cr-lid"/></g><ellipse cx="${cx}" cy="90" rx="58" ry="34" fill="none" class="ny-lid"/>`;
    };
    g.setAttribute('transform', tilt !== 'none' && cur.id === 'quarto' ? `rotate(${tilt === 'R' ? -12 : 12} 215 90)` : '');
    g.innerHTML = eye('R', 135, e.xR, e.yR, e.rotR, e.ptosis, e.pupil) + eye('L', 295, gx, gy, 0, false, 0);
    // cosa vede il paziente: bersaglio fissato dall'occhio sano, immagine falsa dell'occhio destro spostata
    // dalla differenza di posizione dei due occhi (esotropia → omonima, exotropia → crociata, ipertropia → più in basso)
    const seen = !(e.ptosis && !lifted);
    const dx = seen ? (gx - e.xR) : 0, dy = seen ? (gy - e.yR) : 0;
    const cxv = 550 + gx * 60, cyv = 128 + gy * 60;
    const sep = Math.hypot(dx, dy) > 0.04;
    view.innerHTML = `<circle cx="${cxv}" cy="${cyv}" r="9" class="om-true"/>` + (sep ? `<circle cx="${(cxv + dx * 85).toFixed(1)}" cy="${(cyv + dy * 85).toFixed(1)}" r="9" class="om-ghost"/>` : '');
    dip.textContent = !sep ? (e.ptosis && !lifted ? 'ptosi completa: vede con un occhio solo' : 'visione singola') : `immagine falsa (occhio destro): ${Math.abs(dx) > 0.04 ? (dx > 0 ? 'a destra, omonima' : 'a sinistra, crociata') : ''}${Math.abs(dx) > 0.04 && Math.abs(dy) > 0.04 ? ' e ' : ''}${Math.abs(dy) > 0.04 ? (dy > 0 ? 'più in basso' : 'più in alto') : ''}`;
    const act = activeMus(gx, gy);
    mus.innerHTML = `<text x="215" y="272" text-anchor="middle" class="ny-lab">occhio destro: dove agisce ogni muscolo (visto dal paziente)</text>`
      + MUS.map(([k, nome, c, r]) => { const x = 95 + c * 125, y = 280 + r * 19, cut = cur.par.includes(k), on = act === k && !cut;
        return `<rect x="${x}" y="${y}" width="115" height="16" rx="5" class="${cut ? 'pw-cut' : on ? 'pw-on' : 'pw-off'}"/><text x="${x + 57}" y="${y + 12}" text-anchor="middle" class="ny-lab pw-t">${k} ${nome}</text>`; }).join('')
      + `<text x="88" y="300" text-anchor="end" class="ny-lab">naso</text><text x="342" y="300" class="ny-lab">tempia</text>`;
  });
  l.paused = false;
  ctl.append(A.stepBar(l, host));
  A.quiz({ host: qh, items: C.map((c) => [c.id, c.nome]), ask: 'Quale nervo è paralizzato? Guarda gli occhi e la diplopia nelle varie posizioni (i muscoli sono nascosti).',
    pick: (id) => { tabs.querySelector(`[data-id="${id}"]`).click(); liftB.hidden = false; tiltBar.hidden = false; }, hide: [tabs, box, mus] }); // durante il quiz i comandi speciali sono sempre visibili, per non suggerire la risposta
  function show() {
    A.fill(box, cur.nome, [['Cosa si vede', cur.desc], ['Postura di compenso', cur.comp], ['Cause', cur.sede], ['', "Il cerchio pieno è l'immagine vera (occhio sano), quello vuoto l'immagine falsa: è sempre quella più esterna, nella direzione d'azione del muscolo paralizzato."]], cur.esame);
  }
  show();
})();
