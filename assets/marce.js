// Marce patologiche: figura che cammina sul posto, vista di profilo, di tre quarti e di fronte (stesso modello 3D).
// Lato destro del paziente: gamba vicina nel profilo, a sinistra dello schermo nella vista frontale.
(() => {
  const A = window.NSAnim, host = document.getElementById('anim-marce');
  if (!A || !host) return;
  const { el, noise, clamp } = A;
  const D = Math.PI / 180;
  const GROUND = 262, LT = 62, LS = 60, LF = 20, TORSO = 78;

  const BASE = { A: 22, K: 60, cad: 1, arm: 20, lean: 4, base: 14 };
  const G = [
    { id: 'normale', nome: 'Normale', p: {}, desc: 'Passi regolari, tallone che appoggia per primo, ginocchio che si flette nell\'oscillazione, braccia che oscillano in opposizione alle gambe.', sede: 'riferimento per il confronto', come: '' },
    { id: 'parkinson', esame: "Marcia a piccoli passi strisciati, con tronco flesso, ginocchia piegate e ridotte sincinesie pendolari degli arti superiori (spesso asimmetriche); festinazione, freezing e girata in blocco.", nome: 'Parkinsoniana', p: { A: 9, K: 22, cad: 1.6, arm: 4, armR: 0.2, lean: 22, knee: 14, elbow: 30 }, desc: 'Piccoli passi strisciati, tronco flesso in avanti, ginocchia piegate, braccia che oscillano poco (spesso il primo segno, asimmetrico).', sede: 'malattia di Parkinson e parkinsonismi', come: 'festinazione (accelera come per non cadere), freezing alle porte e nelle girate, girata "in blocco", retropulsione' },
    { id: 'falciante', esame: "Marcia falciante: l'arto inferiore paretico, esteso e rigido con piede equino-varo, avanza con un movimento di circonduzione strisciando la punta; l'arto superiore è flesso e addotto. Indica una lesione piramidale controlaterale.", nome: 'Falciante (emiparetica)', p: { A: 18, cad: 0.8, R: { K: 4, plantar: 18, circ: 26, hike: 6, armFlex: true } }, desc: 'L\'arto inferiore paretico (qui il destro) resta esteso e rigido con il piede equino-varo: avanza girando all\'esterno (circonduzione, "falcia"), strisciando la punta. Il braccio è flesso e addotto.', sede: 'lesione piramidale CONTROLATERALE (capsula interna: ictus, tumori, SM), fase cronica', come: 'guarda la vista frontale: il piede destro descrive un arco verso l\'esterno' },
    { id: 'forbice', esame: "Marcia a forbice: cosce addotte, ginocchia che si toccano e piedi che si incrociano, sulle punte, lenta e faticosa; indica una lesione piramidale bilaterale.", nome: 'A forbice (paraparetica)', p: { A: 12, K: 22, cad: 0.85, arm: 8, base: 4, scissor: 12, plantar: 10, sway: 5 }, desc: 'Cosce addotte, ginocchia che si toccano, piedi che si incrociano a ogni passo; marcia lenta, sulle punte, con compensi del tronco.', sede: 'lesione piramidale BILATERALE: mielopatia cervicale, SM, paraparesi spastica ereditaria, paralisi cerebrale infantile', come: 'nella vista frontale le ginocchia si incrociano' },
    { id: 'cerebellare', esame: "Marcia atassica a base allargata, irregolare per lunghezza e direzione dei passi, con oscillazioni del tronco, che non migliora con il controllo visivo; il tandem è impossibile.", nome: 'Atassica cerebellare', p: { A: 16, K: 45, cad: 0.9, arm: 22, abd: 18, base: 44, irreg: 0.45, sway: 9 }, desc: 'Base allargata, passi irregolari per lunghezza e direzione, tronco che oscilla, "da ubriaco"; non migliora con la vista e il tandem è impossibile.', sede: 'cervelletto (verme): alcol, farmaci, SM, ictus, degenerazioni', come: 'braccia larghe per l\'equilibrio, Romberg negativo (instabile già a occhi aperti)' },
    { id: 'talloneggiante', esame: "Marcia talloneggiante: il paziente solleva troppo gli arti inferiori, li proietta in avanti e batte il tallone, controllando i piedi con la vista; peggiora al buio, Romberg positivo.", nome: 'Talloneggiante (atassia sensitiva)', p: { A: 24, K: 78, cad: 0.95, arm: 14, base: 24, hipX: 16, slap: 1, headDown: 1 }, desc: 'Solleva troppo le gambe e le "lancia", poi batte con forza il tallone a terra; guarda il pavimento per compensare la mancanza di propriocezione.', sede: 'cordoni posteriori o fibre sensitive grandi: tabe dorsale, carenza di B12, neuronopatie, polineuropatie', come: 'peggiora al buio e a occhi chiusi: Romberg positivo' },
    { id: 'steppante', esame: "Marcia steppante: per il deficit dei dorsiflessori il paziente flette molto anca e ginocchio, la punta tocca terra per prima e poi la pianta batte il suolo; non riesce a camminare sui talloni.", nome: 'Steppante (piede cadente)', p: { R: { K: 98, hipX: 22, drop: 38 } }, desc: 'Il piede (qui il destro) cade in punta durante l\'oscillazione: il paziente alza molto il ginocchio, la punta tocca terra per prima e poi il piede "schiaffeggia" il suolo.', sede: 'deficit dei dorsiflessori: nervo peroneo comune, radice L5 (ernia L4-L5); bilaterale nelle polineuropatie (Charcot-Marie-Tooth)', come: 'non riesce a camminare sui talloni' },
    { id: 'anserina', esame: "Marcia anserina: a ogni passo il bacino cade dal lato dell'arto che oscilla e il tronco si inclina verso l'arto d'appoggio (Trendelenburg bilaterale), con iperlordosi lombare e base allargata.", nome: 'Anserina (miopatica)', p: { A: 16, K: 50, base: 26, lean: -8, drop: 9, sway: 10, belly: 1 }, desc: 'A ogni passo il bacino cade dal lato della gamba che oscilla e il tronco si inclina verso la gamba d\'appoggio (Trendelenburg bilaterale); iperlordosi lombare, base allargata.', sede: 'debolezza dei glutei (medio): miopatie dei cingoli, distrofia di Duchenne (con segno di Gowers), lussazione congenita dell\'anca', come: 'guarda la vista frontale: bacino e tronco basculano a ogni passo, "come un\'oca"' },
    { id: 'piccolipassi', esame: "Marcia a piccoli passi a base allargata, con tronco eretto e pendolarismo degli arti superiori conservato: orienta verso un parkinsonismo vascolare.", nome: 'A piccoli passi (vascolare)', p: { A: 8, K: 20, cad: 1.4, arm: 17, lean: 3, base: 32 }, desc: 'Passi corti e strisciati come nel Parkinson, ma con tronco eretto, base allargata e braccia che oscillano normalmente ("parkinsonismo della metà inferiore").', sede: 'malattia dei piccoli vasi: lacune multiple, leucoaraiosi (parkinsonismo vascolare)', come: 'confrontala con la parkinsoniana: qui le braccia si muovono e il tronco è dritto' },
    { id: 'magnetica', esame: "Marcia magnetica: i piedi sembrano incollati al pavimento, con difficoltà a iniziare, fermarsi e girarsi e passi brevi e strisciati a base allargata, con forza e sensibilità normali.", nome: 'Magnetica (aprassia della marcia)', p: { A: 6, K: 7, cad: 0.8, arm: 15, lean: 5, base: 34, glued: 1 }, desc: 'I piedi sembrano incollati al pavimento: difficoltà a iniziare, a fermarsi e a girarsi, passi strisciati a base allargata; forza e sensibilità sono normali.', sede: 'idrocefalo normoteso (con incontinenza e deterioramento cognitivo), lesioni frontali, encefalopatia vascolare', come: 'i piedi quasi non si staccano da terra' },
  ];

  let cur = G[0], cur2 = G[1], cc = G[0], cmp = false;
  const tabs = A.choices(G.map((g) => [g.id, g.nome]), (id) => { cur = G.find((g) => g.id === id); show(); }, 'Tipo di marcia');
  const stage = el('div', { className: 'ny-stage ny-two' });
  const ctl = el('div', { className: 'ny-ctls' });
  const [sw, si] = A.slider('Velocità', 0.2, 1, 0.7, 0.05);
  const cmpW = el('label', { className: 'ny-ctl chk' }); const cmpI = el('input', { type: 'checkbox' }); cmpW.append(cmpI, ' Confronta con');
  const [, cmpS] = A.select('', G.map((g) => [g.id, g.nome])); cmpS.value = cur2.id; cmpS.setAttribute('aria-label', 'Marcia da confrontare');
  const cmpRow = el('div', { className: 'ny-ctls' }); cmpRow.append(cmpW, cmpS);
  const box = el('div', { className: 'ny-info' }); box.setAttribute('aria-live', 'polite');
  const quizHost = el('div');
  host.append(tabs, stage, ctl, cmpRow, quizHost, box);
  const VIEWS = [{ cx: 115, th: 0, lab: 'di profilo (cammina verso destra)' }, { cx: 345, th: 40, lab: 'di tre quarti (avanti e a destra)' }, { cx: 575, th: 90, lab: 'di fronte (viene verso di noi)' }];
  const makeView = () => {
    const wrap = el('div', { className: 'ny-view' }); stage.append(wrap);
    const s = A.svg(wrap, 680, 300, 'Figura che cammina, vista di profilo, di tre quarti e di fronte');
    s.innerHTML = VIEWS.map((v) => `<line x1="${v.cx - 105}" y1="${GROUND}" x2="${v.cx + 105}" y2="${GROUND}" class="ny-zero"/><text x="${v.cx}" y="292" text-anchor="middle" class="ny-lab">${v.lab}</text>`).join('')
      + `<g class="mc-dash"></g><text x="490" y="40" class="ny-lab">sua destra</text><text x="660" y="40" text-anchor="end" class="ny-lab">sua sinistra</text>`
      + `<text x="12" y="20" class="ny-lab ny-vt-title"></text><text x="12" y="40" class="ny-lab mc-phase"></text>`
      + VIEWS.map(() => '<g class="mc-view"></g>').join('');
    return { wrap, groups: [...s.querySelectorAll('.mc-view')], dash: s.querySelector('.mc-dash'), title: s.querySelector('.ny-vt-title'), phase: s.querySelector('.mc-phase') };
  };
  const views = [makeView(), makeView()];
  views[1].wrap.hidden = true;

  const P = (k, legSide) => { const p = { ...BASE, ...cc.p }; const o = legSide && cc.p[legSide]; return o && o[k] != null ? o[k] : p[k] != null ? p[k] : 0; };
  // Una gamba: fase 0-0,6 appoggio, 0,6-1 oscillazione.
  const leg = (phi, sd, t) => {
    const irr = P('irreg') ? 1 + P('irreg') * noise(t * 0.7, sd === 'R' ? 1 : 2) : 1;
    const Aa = P('A', sd) * irr, K = P('K', sd);
    let hip, knee, plant = 0, swing = 0;
    if (phi < 0.6) { hip = Aa * (1 - 2 * phi / 0.6); knee = 6 + P('knee') + 6 * Math.sin(Math.PI * phi / 0.6) * (K > 10 ? 1 : 0.2); plant = P('plantar', sd) * 0.6; }
    else { const u = (phi - 0.6) / 0.4; swing = Math.sin(Math.PI * u); hip = -Aa + Aa * (1 - Math.cos(Math.PI * u)) + P('hipX', sd) * swing; knee = P('knee') + K * swing; plant = (P('drop', sd) || P('plantar', sd)) * swing - (P('drop', sd) || P('plantar', sd) ? 0 : 6 * swing); }
    if (P('slap') && phi < 0.05) plant = -10 * (1 - phi / 0.05);
    return { hip, knee, plant, swing };
  };
  const chain = (H, g) => {
    const a = g.hip * D, b = (g.hip - g.knee) * D;
    const Kn = { x: H.x + LT * Math.sin(a), y: H.y + LT * Math.cos(a) };
    const An = { x: Kn.x + LS * Math.sin(b), y: Kn.y + LS * Math.cos(b) };
    const th = -b + g.plant * D;
    const Toe = { x: An.x + LF * Math.cos(th), y: An.y + LF * Math.sin(th) };
    const Heel = { x: An.x - 6 * Math.cos(th), y: An.y - 6 * Math.sin(th) };
    return { Kn, An, Toe, Heel };
  };
  const line = (a, b, cls) => `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" class="${cls}"/>`;

  // Proiezione: X avanti, Y in basso, Z verso la destra del paziente. th = 0 profilo, 90 fronte.
  const proj = (p, v) => { const t = v.th * D; return { x: v.cx + p.X * Math.cos(t) - p.Z * Math.sin(t), y: p.Y }; };
  const seg = (a, b, v, cls) => line(proj(a, v), proj(b, v), cls);

  const drawView = (vref, cond, t) => {
    cc = cond;
    const cad = P('cad'), ph = (t * cad) % 1;
    const g = { R: leg(ph, 'R', t), L: leg((ph + 0.5) % 1, 'L', t) };
    const sgn = { R: 1, L: -1 };
    const swayV = P('sway') ? P('sway') * (cc.id === 'cerebellare' ? noise(t * 1.3, 9) : Math.sin(2 * Math.PI * (ph + 0.25))) : 0;
    const drop = P('drop') && !cc.p.R ? P('drop') * Math.sin(2 * Math.PI * ph) : 0; // anserina: il bacino cade dal lato che oscilla
    const Zc = -swayV; // oscillazione laterale del corpo
    // gambe nel piano sagittale (X, Y) rispetto all'anca, poi la coordinata laterale Z
    const legs = {};
    for (const sd of ['R', 'L']) {
      const s1 = sgn[sd], gg = g[sd];
      const hipDY = -s1 * drop * 0.9 - (sd === 'R' && cc.p.R && cc.p.R.hike ? cc.p.R.hike * gg.swing : 0);
      const c = chain({ x: 0, y: hipDY }, gg);
      const circ = sd === 'R' && cc.p.R && cc.p.R.circ ? cc.p.R.circ * gg.swing : 0;
      const hipZ = s1 * 13, footZ = s1 * (P('base') / 2 + circ) - s1 * (P('scissor') ? P('scissor') * 0.6 : 0);
      const kneeZ = (hipZ + footZ) / 2 - s1 * (P('scissor') || 0) + s1 * circ * 0.4;
      legs[sd] = { Hip: { X: 0, Y: hipDY, Z: hipZ }, Kn: { X: c.Kn.x, Y: c.Kn.y, Z: kneeZ }, An: { X: c.An.x, Y: c.An.y, Z: footZ }, Toe: { X: c.Toe.x, Y: c.Toe.y, Z: footZ }, Heel: { X: c.Heel.x, Y: c.Heel.y, Z: footZ } };
    }
    // appoggio a terra: il punto più basso tocca il pavimento
    const low = Math.max(...['R', 'L'].flatMap((sd) => ['An', 'Toe', 'Heel'].map((k) => legs[sd][k].Y)));
    const Yh = GROUND - low;
    const sh = (p) => ({ X: p.X, Y: p.Y + Yh, Z: p.Z + Zc });
    for (const sd of ['R', 'L']) for (const k of Object.keys(legs[sd])) legs[sd][k] = sh(legs[sd][k]);
    const lean = P('lean') * D, shZ = cc.id === 'anserina' ? drop * 1.2 : 0;
    const Pel = sh({ X: 0, Y: 0, Z: 0 });
    const Sh = sh({ X: TORSO * Math.sin(lean), Y: -TORSO * Math.cos(lean), Z: shZ });
    const hd = P('headDown') ? 10 : 0;
    const Head = { X: Sh.X + 16 * Math.sin(lean) + hd, Y: Sh.Y - 16 * Math.cos(lean) + hd * 0.4, Z: Sh.Z };
    const arms = {};
    for (const sd of ['R', 'L']) {
      const s1 = sgn[sd], flex = sd === 'R' && cc.p.R && cc.p.R.armFlex;
      const amp = P('arm') * (sd === 'R' && P('armR') ? P('armR') : 1), opp = g[sd === 'R' ? 'L' : 'R'].hip;
      const al = flex ? -6 * D : (-opp / Math.max(P('A'), 1)) * amp * D + lean * 0.3;
      const be = al + (flex ? 145 : P('elbow') + 10) * D, ab = P('abd') || 4;
      const S0 = { X: Sh.X, Y: Sh.Y, Z: Sh.Z + s1 * 18 };
      const E = { X: S0.X + 44 * Math.sin(al), Y: S0.Y + 44 * Math.cos(al), Z: Sh.Z + s1 * (18 + ab * 0.6) };
      const W = { X: E.X + 40 * Math.sin(be), Y: E.Y + 40 * Math.cos(be), Z: flex ? Sh.Z + s1 * 4 : Sh.Z + s1 * (18 + ab) };
      arms[sd] = { S0, E, W };
    }
    VIEWS.forEach((v, i) => {
      const far = v.th === 90 ? 'mc-near' : 'mc-far';
      const limb = (sd, cls) => { const L = legs[sd], Ar = arms[sd]; return seg(L.Hip, L.Kn, v, cls) + seg(L.Kn, L.An, v, cls) + seg(L.Heel, L.Toe, v, cls) + seg(Ar.S0, Ar.E, v, cls) + seg(Ar.E, Ar.W, v, cls); };
      const hp = proj(Head, v);
      vref.groups[i].innerHTML = limb('L', far)
        + seg(legs.R.Hip, legs.L.Hip, v, 'mc-near') + seg(Pel, Sh, v, 'mv-body') + seg(arms.R.S0, arms.L.S0, v, 'mc-near')
        + (P('belly') && v.th < 60 ? `<path d="M${proj(Pel, v).x + 2} ${Pel.Y - 10} Q${proj(Pel, v).x + 20} ${Pel.Y - 38} ${proj(Sh, v).x + 4} ${Sh.Y + 26}" class="mc-far" fill="none"/>` : '')
        + `<circle cx="${hp.x.toFixed(1)}" cy="${hp.y.toFixed(1)}" r="14" class="mv-head"/>` + limb('R', 'mc-near');
    });
    // tratteggi del pavimento che scorrono sotto la vista di profilo
    const off = (t * cad * P('A') * 3.2) % 40;
    vref.dash.innerHTML = Array.from({ length: 6 }, (_, i) => { const x = 215 - ((i * 40 + off) % 210); return `<line x1="${x}" y1="${GROUND + 4}" x2="${x + 12}" y2="${GROUND + 4}" class="ny-zero"/>`; }).join('');
      vref.phase.textContent = 'gamba destra: ' + (((t * P('cad')) % 1) < 0.6 ? 'appoggio' : 'oscillazione');
    vref.title.textContent = cmp ? 'Marcia ' + cond.nome.toLowerCase() : '';
  };
  const l = A.loop((t) => { drawView(views[0], cur, t); if (cmp) drawView(views[1], cur2, t); });
  l.speed = +si.value;
  si.addEventListener('input', () => { l.speed = +si.value; });
  ctl.append(sw, A.stepBar(l, host));
  const setCmp = () => { cmp = cmpI.checked; cur2 = G.find((g) => g.id === cmpS.value); views[1].wrap.hidden = !cmp; };
  cmpI.addEventListener('change', setCmp); cmpS.addEventListener('change', setCmp);
  A.quiz({ host: quizHost, items: G.filter((g) => g.id !== 'normale').map((g) => [g.id, g.nome]), ask: 'Che marcia è? Guarda tutte e tre le viste.',
    pick: (id) => { cmpI.checked = false; setCmp(); tabs.querySelector(`[data-id="${id}"]`).click(); }, hide: [tabs, box, cmpRow] });
  function show() {
    A.fill(box, 'Marcia ' + cur.nome.toLowerCase(), [['Come appare', cur.desc], ['Sede e cause', cur.sede], ['Da guardare', cur.come]], cur.esame);
  }
  show();
})();
