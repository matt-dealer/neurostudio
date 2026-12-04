// Pupille: luce su un occhio o torcia oscillante, stanza illuminata o buio, visione da vicino.
// Il segnale di luce arriva ai due nuclei di Edinger-Westphal (risposta diretta e consensuale);
// ogni condizione modifica la via afferente o efferente di un occhio. Sotto gli occhi la via si accende.
(() => {
  const A = window.NSAnim, host = document.getElementById('anim-pupille');
  if (!A || !host) return;
  const { el, clamp } = A;
  const PX = 4.6; // pixel per millimetro di diametro

  const N = { base: { luce: 4.5, buio: 6.5 }, lightK: 1, nearK: 1, tc: 0.25, td: 0.5, aff: 1, lid: 0 };
  const C = [
    { id: 'normale', nome: 'Normale', R: {}, L: {}, desc: 'Pupille uguali (isocoria). La luce su un occhio stringe entrambe le pupille: diretta e consensuale. Al buio si allargano, guardando vicino si stringono.', prova: 'Prova la luce su un occhio e poi la torcia oscillante: le pupille restano uguali.', sede: '',
      esame: 'Pupille isocoriche, rotonde, normoreagenti alla luce (riflesso diretto e consensuale) e all\'accomodazione.' },
    { id: 'dpar', nome: 'Difetto pupillare afferente (Marcus Gunn) sinistro', R: {}, L: { aff: 0.35 }, desc: 'Le pupille sono UGUALI a riposo (l\'efferenza è normale). Con la torcia oscillante, quando la luce passa sull\'occhio sinistro malato entrambe le pupille si allargano invece di stringersi: arriva meno segnale.', prova: 'Usa la torcia oscillante e guarda cosa succede quando la luce passa a sinistra.', sede: 'nervo ottico o retina estesamente lesa da un lato: neurite ottica, neuropatia ischemica, compressione, distacco di retina',
      esame: 'Pupille isocoriche; alla prova della luce alternata le pupille si dilatano quando la luce passa sull\'occhio sinistro: difetto pupillare afferente relativo sinistro (pupilla di Marcus Gunn).' },
    { id: 'terzo', nome: 'Paralisi del III destro', R: { base: { luce: 7, buio: 7 }, lightK: 0, nearK: 0, lid: 0.9, down: true, cutIII: 'III destro (leso)' }, L: {}, desc: 'Pupilla destra dilatata e fissa (non reagisce né alla luce né da vicino), ptosi completa, occhio in basso e in fuori. La luce sull\'occhio destro stringe comunque la pupilla sinistra: l\'afferenza destra è integra.', prova: 'Luce a destra: si stringe solo la sinistra. Luce a sinistra: idem. Solleva la palpebra per vedere l\'occhio.', sede: 'lesione del III con interessamento pupillare: aneurisma della comunicante posteriore, ernia uncale (urgenze); risparmio pupillare nelle forme microvascolari (diabete)',
      esame: 'Anisocoria per midriasi destra areflessica alla luce e all\'accomodazione, con ptosi completa e occhio deviato in basso e in fuori: paralisi del III destro con interessamento pupillare.' },
    { id: 'horner', nome: 'Sindrome di Horner destra', R: { base: { luce: 3.7, buio: 4.4 }, td: 3, lid: 0.22, cutSym: true }, L: {}, desc: 'Miosi destra con lieve ptosi. L\'anisocoria è MAGGIORE AL BUIO, perché la pupilla sana si dilata e quella con il dilatatore paralizzato no; al buio si dilata in ritardo (dilation lag). Reagisce normalmente alla luce e da vicino.', prova: 'Passa da "Stanza illuminata" a "Buio" e guarda la destra che si allarga più lentamente e meno.', sede: 'via simpatica a tre neuroni: ipotalamo-tronco-midollo, apice polmonare (Pancoast), carotide (dissezione)',
      esame: 'Anisocoria per miosi destra, maggiore al buio, con ritardo di dilatazione e lieve ptosi omolaterale; riflessi alla luce e all\'accomodazione conservati: sindrome di Horner destra.' },
    { id: 'adie', nome: 'Pupilla tonica di Adie destra', R: { base: { luce: 6.2, buio: 6.8 }, lightK: 0.12, tc: 2.5, td: 4, cutIII: 'ganglio ciliare destro (Adie)' }, L: {}, desc: 'Pupilla destra grande che quasi non reagisce alla luce; da vicino si stringe lentamente ("tonica") e poi si riallarga con molta lentezza. Spesso donna giovane, con riflessi tendinei ridotti (Holmes-Adie).', prova: 'Luce a destra: quasi nulla. Poi attiva "Guarda vicino", aspetta, e disattivalo: guarda la lentezza.', sede: 'ganglio ciliare (denervazione, spesso post-virale, e reinnervazione aberrante)',
      esame: 'Midriasi destra con riflesso fotomotore quasi assente e risposta all\'accomodazione lenta e tonica, con lenta ridilatazione: dissociazione luce-vicino da pupilla tonica di Adie.' },
    { id: 'argyll', nome: 'Pupille di Argyll Robertson', R: { base: { luce: 2.2, buio: 2.6 }, lightK: 0, nearK: 0.5, irr: true }, L: { base: { luce: 2, buio: 2.4 }, lightK: 0, nearK: 0.5, irr: true }, cutPre: true, desc: 'Pupille piccole, irregolari, di solito bilaterali: non reagiscono alla luce ma si stringono da vicino (dissociazione luce-vicino: "accomoda ma non reagisce").', prova: 'La luce non fa nulla; "Guarda vicino" le stringe ancora.', sede: 'regione pretettale del mesencefalo: neurosifilide (tabe), anche diabete, sarcoidosi, SM',
      esame: 'Pupille miotiche, irregolari, che non reagiscono alla luce ma si costringono all\'accomodazione (dissociazione luce-vicino): pupille di Argyll Robertson.' },
  ];

  let cur = C[0], cur2 = C[3], cmp = false, light = 'none', amb = 'luce', near = false, lifted = false;
  const tabs = A.choices(C.map((c) => [c.id, c.nome]), (id) => { cur = C.find((c) => c.id === id); lifted = false; liftB.hidden = !(cur.R.lid > 0.5); show(); }, 'Condizione');
  const lightBar = A.choices([['none', 'Nessuna torcia'], ['R', 'Luce sull\'occhio destro'], ['L', 'Luce sull\'occhio sinistro'], ['swing', 'Torcia oscillante']], (id) => { light = id; }, 'Torcia');
  const ambBar = A.choices([['luce', 'Stanza illuminata'], ['buio', 'Buio']], (id) => { amb = id; }, 'Ambiente');
  const nearW = el('label', { className: 'ny-ctl chk' }); const nearI = el('input', { type: 'checkbox' }); nearW.append(nearI, ' Guarda un oggetto vicino');
  nearI.addEventListener('change', () => { near = nearI.checked; });
  const liftB = el('button', { type: 'button', className: 'btn-plain', hidden: true }, 'Solleva la palpebra');
  liftB.addEventListener('click', () => { lifted = !lifted; liftB.textContent = lifted ? 'Lascia la palpebra' : 'Solleva la palpebra'; });
  const stage = el('div', { className: 'ny-stage ny-two' });
  const ctl = el('div', { className: 'ny-ctls' });
  const cmpW = el('label', { className: 'ny-ctl chk' }); const cmpI = el('input', { type: 'checkbox' }); cmpW.append(cmpI, ' Confronta con');
  const [, cmpS] = A.select('', C.map((c) => [c.id, c.nome])); cmpS.value = cur2.id; cmpS.setAttribute('aria-label', 'Condizione da confrontare');
  const cmpRow = el('div', { className: 'ny-ctls' }); cmpRow.append(cmpW, cmpS);
  const box = el('div', { className: 'ny-info' }); box.setAttribute('aria-live', 'polite');
  const qh = el('div');
  host.append(tabs, stage, lightBar, ambBar, ctl, cmpRow, qh, box);
  ctl.append(nearW, liftB);

  const node = (x, y, w, txt, on, cut, weak) => `<rect x="${x}" y="${y}" width="${w}" height="24" rx="6" class="${cut ? 'pw-cut' : on ? (weak ? 'pw-weak' : 'pw-on') : 'pw-off'}"/><text x="${x + w / 2}" y="${y + 16}" text-anchor="middle" class="ny-lab pw-t">${txt}</text>${cut ? `<path d="M${x + w - 14} ${y + 6} l10 12 M${x + w - 4} ${y + 6} l-10 12" class="pw-x"/>` : ''}`;
  const link = (x1, y1, x2, y2, on, cut, weak) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${cut ? 'pw-lcut' : on ? (weak ? 'pw-lweak' : 'pw-lon') : 'pw-loff'}"/>`;
  const irregular = (cx, cy, r) => { const pts = []; for (let i = 0; i < 9; i++) { const a = i / 9 * 2 * Math.PI, rr = r * (1 + (i % 3 === 0 ? 0.18 : i % 2 ? -0.1 : 0.06)); pts.push(`${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`); } return `<polygon points="${pts.join(' ')}" class="ny-pupil"/>`; };

  let uid = 0;
  const makeView = () => {
    const id = 'pu' + (uid++);
    const wrap = el('div', { className: 'ny-view' }); stage.append(wrap);
    const s = A.svg(wrap, 680, 356, 'Occhi visti di fronte, diametro delle pupille e via del riflesso');
    s.innerHTML = `<rect x="0" y="0" width="680" height="176" class="pu-dark"/><g class="pu-eyes"></g><path class="pu-beam"/>
<text x="12" y="18" class="ny-lab ny-vt-title"></text>
<text x="230" y="150" text-anchor="middle" class="ny-lab pu-dR"></text><text x="450" y="150" text-anchor="middle" class="ny-lab pu-dL"></text>
<text x="230" y="168" text-anchor="middle" class="ny-lab">occhio destro</text><text x="450" y="168" text-anchor="middle" class="ny-lab">occhio sinistro</text>
<defs><clipPath id="${id}R"><ellipse cx="230" cy="80" rx="62" ry="38"/></clipPath><clipPath id="${id}L"><ellipse cx="450" cy="80" rx="62" ry="38"/></clipPath></defs><g class="pu-path"></g>`;
    const q = (c) => s.querySelector(c);
    return { id, wrap, g: q('.pu-eyes'), beam: q('.pu-beam'), dark: q('.pu-dark'), tR: q('.pu-dR'), tL: q('.pu-dL'), path: q('.pu-path'), title: q('.ny-vt-title'), st: { R: { d: 4.5 }, L: { d: 4.5 } } };
  };
  const views = [makeView(), makeView()];
  views[1].wrap.hidden = true;

  const drawView = (v, c, t, dt) => {
    const par = (sd, k) => { const o = c[sd]; return o[k] != null ? o[k] : N[k]; };
    let lit = light;
    if (light === 'swing') { const k = t % 2.4; lit = k < 1 ? 'R' : k < 1.2 ? 'none' : k < 2.2 ? 'L' : 'none'; }
    // segnale ai nuclei di Edinger-Westphal: arriva da entrambi i lati, pesato dall'afferenza dell'occhio illuminato
    const drive = lit === 'none' || c.cutPre ? 0 : par(lit, 'aff');
    ['R', 'L'].forEach((sd) => {
      const base = par(sd, 'base')[amb];
      const target = clamp(base - par(sd, 'lightK') * (lit === 'none' ? 0 : par(lit, 'aff')) * 2.6 - (near ? par(sd, 'nearK') * 1.8 : 0), 1.5, 8);
      const tau = target < v.st[sd].d ? par(sd, 'tc') : par(sd, 'td');
      v.st[sd].d += (target - v.st[sd].d) * (1 - Math.exp(-dt / tau));
    });
    const eye = (sd, cx) => {
      const down = !!c[sd].down;
      const ox = (sd === 'R' ? -1 : 1) * (down ? 22 : 0) + (near && !down ? (sd === 'R' ? 8 : -8) : 0), oy = down ? 12 : 0; // III: in basso e in fuori; vicino: convergenza
      const icx = cx + ox, icy = 80 + oy, r = v.st[sd].d / 2 * PX;
      const lid = par(sd, 'lid') > 0.5 && lifted ? 0.15 : par(sd, 'lid');
      return `<ellipse cx="${cx}" cy="80" rx="62" ry="38" class="ny-sclera"/><g clip-path="url(#${v.id}${sd})"><circle cx="${icx}" cy="${icy}" r="28" class="ny-irisc"/>`
        + (c[sd].irr ? irregular(icx, icy, r) : `<circle cx="${icx}" cy="${icy}" r="${r.toFixed(2)}" class="ny-pupil"/>`)
        + `<rect x="${cx - 64}" y="38" width="128" height="${(4 + 82 * lid).toFixed(1)}" class="cr-lid"/></g><ellipse cx="${cx}" cy="80" rx="62" ry="38" fill="none" class="ny-lid"/>`;
    };
    v.g.innerHTML = eye('R', 230) + eye('L', 450);
    v.tR.textContent = `${v.st.R.d.toFixed(1)} mm`; v.tL.textContent = `${v.st.L.d.toFixed(1)} mm`;
    v.dark.style.opacity = amb === 'buio' ? 0.55 : 0;
    if (lit === 'none') v.beam.setAttribute('d', '');
    else { const cx = lit === 'R' ? 230 : 450, sx = lit === 'R' ? 70 : 610; v.beam.setAttribute('d', `M${sx} 176 L${cx - 14} 80 L${cx + 14} 80 Z`); }
    // via del riflesso: afferenza → pretettali → Edinger-Westphal → III → ganglio ciliare → sfintere; vicino; simpatico
    const affR = lit === 'R', affL = lit === 'L', weakL = affL && par('L', 'aff') < 1;
    const pre = (affR || affL) && !c.cutPre, ew = pre || near;
    const effR = ew && !c.R.cutIII, effL = ew && !c.L.cutIII, sym = amb === 'buio';
    v.title.textContent = cmp ? c.nome : '';
    v.path.innerHTML = `<text x="340" y="194" text-anchor="middle" class="ny-lab">la via del riflesso</text>`
      + node(40, 202, 190, 'retina e nervo ottico D', affR, false) + node(450, 202, 190, 'retina e nervo ottico S', affL, false, weakL)
      + link(230, 214, 265, 248, affR, false) + link(450, 214, 415, 248, affL, false, weakL)
      + node(255, 238, 170, 'nuclei pretettali', pre, c.cutPre, weakL && !affR) + node(450, 250, 190, 'via per vicino (corteccia)', near, false)
      + link(340, 262, 340, 282, pre, c.cutPre) + link(450, 266, 425, 286, near, false)
      + node(255, 280, 170, 'Edinger-Westphal (entrambi)', ew, false, weakL && !near)
      + link(255, 300, 200, 318, effR, !!c.R.cutIII) + link(425, 300, 480, 318, effL, !!c.L.cutIII)
      + node(40, 316, 220, c.R.cutIII || 'III D → ganglio → sfintere', effR, !!c.R.cutIII) + node(420, 316, 220, c.L.cutIII || 'III S → ganglio → sfintere', effL, !!c.L.cutIII)
      + node(40, 250, 170, 'simpatico D → dilatatore', sym && !c.R.cutSym, !!c.R.cutSym);
  };

  const l = A.loop((t, dt) => { drawView(views[0], cur, t, dt); if (cmp) drawView(views[1], cur2, t, dt); });
  l.paused = false;
  ctl.append(A.stepBar(l, host));
  const setCmp = () => { cmp = cmpI.checked; cur2 = C.find((c) => c.id === cmpS.value); views[1].wrap.hidden = !cmp; };
  cmpI.addEventListener('change', setCmp); cmpS.addEventListener('change', setCmp);
  A.quiz({ host: qh, items: C.map((c) => [c.id, c.nome]), ask: 'Che cosa ha il paziente? Usa torcia, buio e visione da vicino per capirlo (la via è nascosta).',
    pick: (id) => { cmpI.checked = false; setCmp(); tabs.querySelector(`[data-id="${id}"]`).click(); }, hide: [tabs, box, cmpRow, views[0].path] });
  function show() { A.fill(box, cur.nome, [['Cosa si vede', cur.desc], ['Prova', cur.prova], ['Sede e cause', cur.sede]], cur.esame); }
  show();
})();
