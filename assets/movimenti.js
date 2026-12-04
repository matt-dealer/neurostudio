// Disturbi del movimento: figura seduta di profilo, braccio in tre posizioni (riposo, braccia tese, indice-naso),
// tracciato della mano, confronto affiancato, quiz, avanzamento a fotogrammi, tempo reale o rallentato.
(() => {
  const A = window.NSAnim, host = document.getElementById('anim-movimenti');
  if (!A || !host) return;
  const { el, noise, clamp } = A;

  const S = { x: 200, y: 100 }, L1 = 80, L2 = 72, HAND = 26;
  const POS = { riposo: { x: 282, y: 170 }, postura: { x: 345, y: 103 }, naso: { x: 246, y: 84 } };
  // gomito "naturale" per ogni posizione: l'IK sceglie la soluzione più vicina
  const HINT = { riposo: { x: 212, y: 176 }, postura: { x: 272, y: 108 }, naso: { x: 250, y: 150 } };
  const sm = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
  // Eventi casuali ma ripetibili: in ogni finestra di 'per' secondi un evento a un istante pseudo-casuale.
  const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const pulse = (t, per, dur, seed) => { const k = Math.floor(t / per); const at = k * per + hash(k + seed) * (per - dur); const u = (t - at) / dur; return u >= 0 && u <= 1 ? u : -1; };

  // Le frequenze sono quelle reali (Hz); con "Rallentato" l'animazione scorre a circa un terzo.
  const TYPES = [
    { id: 'parkinson', nome: 'Tremore parkinsoniano', quando: 'a riposo, con l\'arto rilassato e sostenuto; si riduce con il movimento e può ricomparire dopo alcuni secondi a braccia tese (tremore "riemergente")', freq: '4-6 Hz', sede: 'gangli della base: malattia di Parkinson, esordio monolaterale nel 60-70%', come: 'distale, "contar monete" o prono-supinazione; aumenta con le emozioni e il calcolo mentale, scompare nel sonno',
      esame: 'Tremore a riposo, distale, ritmico, a bassa frequenza (4-6 Hz), del tipo "contar monete", asimmetrico; si riduce con il movimento volontario e ricompare dopo una latenza nel mantenimento della postura.',
      f(t, pos, p, tp) { const amp = pos === 'riposo' ? 14 : pos === 'postura' ? 11 * sm((tp - 2.5) / 1.5) : 2; return { th: amp * Math.sin(2 * Math.PI * 5 * t) }; } },
    { id: 'essenziale', nome: 'Tremore essenziale', quando: 'posturale (braccia tese) e cinetico (bere, scrivere); assente a riposo', freq: '6-12 Hz', sede: 'il disturbo del movimento più comune; spesso familiare', come: 'bilaterale agli arti superiori, anche capo ("sì-sì", "no-no") e voce; migliora con l\'alcol; propranololo o primidone',
      esame: 'Tremore posturale e cinetico, bilaterale e simmetrico agli arti superiori, a frequenza medio-alta (6-12 Hz), assente a riposo; indago tremore del capo e della voce, familiarità e risposta all\'alcol.',
      f(t, pos) { const amp = pos === 'riposo' ? 0 : 8; return { th: amp * Math.sin(2 * Math.PI * 8 * t) }; } },
    { id: 'cerebellare', nome: 'Tremore intenzionale (cerebellare)', quando: 'durante il movimento verso un bersaglio: aumenta avvicinandosi (indice-naso), assente a riposo', freq: '3-5 Hz', sede: 'cervelletto (nucleo dentato, peduncolo cerebellare superiore): sclerosi multipla, lesioni del tronco', come: 'oscillazione ampia, perpendicolare alla traiettoria, che cresce vicino al naso; con dismetria',
      esame: 'Tremore intenzionale (cinetico terminale) a bassa frequenza (3-5 Hz), che aumenta di ampiezza avvicinandosi al bersaglio nella prova indice-naso, associato a dismetria; assente a riposo.',
      f(t, pos, p) { const amp = pos === 'naso' ? 16 * Math.pow(p, 2.5) : 0; return { d: amp * Math.sin(2 * Math.PI * 3.5 * t) }; } },
    { id: 'fisiologico', nome: 'Tremore fisiologico esaltato', quando: 'posturale e d\'azione', freq: '8-12 Hz', sede: 'nessuna lesione: ansia, ipertiroidismo, caffeina, farmaci, astinenza', come: 'fine e rapido; il tremore fisiologico normale non si vede a occhio nudo',
      esame: 'Tremore posturale fine e rapido (8-12 Hz), simmetrico, senza altri segni neurologici: cerco ansia, ipertiroidismo, farmaci, caffeina, astinenza.',
      f(t, pos) { const amp = pos === 'riposo' ? 0 : 3.5; return { th: amp * Math.sin(2 * Math.PI * 10 * t) }; } },
    { id: 'asterixis', nome: 'Asterixis (flapping)', quando: 'a braccia tese con i polsi estesi e le dita aperte', freq: 'irregolare, non ritmico: non è un vero tremore', sede: 'mioclono "negativo": encefalopatie metaboliche (epatica, uremica, ipercapnia), farmaci; se monolaterale, lesione focale (talamo, mesencefalo, corteccia)', come: 'brevi cadute improvvise del tono: la mano "cade" e si rialza, come un battito d\'ali',
      esame: 'A braccia tese e polsi estesi compaiono brevi cadute aritmiche del tono, con flessione del polso e rapido ritorno ("flapping"): è un mioclono negativo, tipico delle encefalopatie metaboliche.',
      base: { postura: -40 },
      f(t, pos) { if (pos !== 'postura') return {}; const u = pulse(t, 1.1, 0.32, 3); const th = u < 0 ? 0 : u < 0.3 ? 55 * (u / 0.3) : 55 * (1 - (u - 0.3) / 0.7); return { th }; } },
    { id: 'corea', nome: 'Corea', quando: 'in ogni posizione, anche a riposo; peggiora con le emozioni', freq: 'irregolare', sede: 'striato, via indiretta: malattia di Huntington, corea di Sydenham, gravidanza, LES, farmaci', come: 'movimenti rapidi, fluidi, imprevedibili, che passano da un segmento all\'altro; il paziente li maschera inglobandoli in gesti',
      esame: 'Movimenti involontari irregolari, rapidi, non ritmici e imprevedibili, che fluiscono da un distretto all\'altro e che il paziente tende a inglobare in gesti volontari.',
      f(t) { return { dx: 16 * noise(t * 1.7, 1), dy: 12 * noise(t * 1.5, 2), th: 26 * noise(t * 2.2, 3) }; } },
    { id: 'ballismo', nome: 'Emiballismo', quando: 'continuo, anche a riposo', freq: 'irregolare', sede: 'nucleo subtalamico CONTROLATERALE (ictus lacunare); anche iperglicemia non chetosica', come: 'movimenti ampi, violenti, prossimali, "di lancio", di un emicorpo',
      esame: 'Movimenti involontari ampi, violenti, "di lancio", dei segmenti prossimali di un emicorpo: penso a una lesione del nucleo subtalamico controlaterale.',
      f(t) { const k = Math.sign(noise(t * 0.9, 4)) * Math.pow(Math.abs(noise(t * 0.9, 4)), 0.5); return { dx: 50 * k, dy: 42 * noise(t * 1.1, 5), th: 20 * noise(t * 2, 6) }; } },
    { id: 'distonia', nome: 'Distonia', quando: 'spesso scatenata da un\'azione specifica (scrivere: crampo dello scrivano); può diventare fissa', freq: 'contrazioni sostenute, non ritmiche', sede: 'gangli della base; primarie genetiche, focali (blefarospasmo, torcicollo), farmaci (distonia acuta da neurolettici)', come: 'contrazioni prolungate che portano a posture anomale e torsioni; migliora con un "trucco sensoriale" (geste antagoniste)',
      esame: 'Contrazioni muscolari sostenute che determinano posture anomale e movimenti di torsione, spesso scatenate da un\'azione specifica e attenuate da un trucco sensoriale.',
      f(t) { const c = t % 7; const k = c < 2 ? sm(c / 2) : c < 5.5 ? 1 : 1 - sm((c - 5.5) / 1.5); return { th: 60 * k, dy: 10 * k, dx: -12 * k }; } },
    { id: 'mioclono', nome: 'Mioclono', quando: 'a riposo, in postura o durante un\'azione (d\'azione: post-anossico)', freq: 'scosse isolate o ripetute, irregolari', sede: 'corticale, sottocorticale o spinale: post-anossico, metabolico, epilessie miocloniche; fisiologico (ipnico, singhiozzo)', come: 'scosse brevissime e improvvise, "a shock", da contrazione muscolare (positivo)',
      esame: 'Scosse muscolari improvvise, brevissime, involontarie, "a shock", irregolari; ne definisco il tipo (positivo o negativo) e la sede (corticale, sottocorticale, spinale).',
      f(t) { const u = pulse(t, 0.9, 0.22, 7); const k = u < 0 ? 0 : u < 0.25 ? u / 0.25 : 1 - (u - 0.25) / 0.75; return { th: -35 * k, dy: -14 * k }; } },
  ];

  let cur = TYPES[0], cur2 = TYPES[1], pos = 'riposo', posAt = 0, cmp = false;
  const tabs = A.choices(TYPES.map((t) => [t.id, t.nome]), (id) => { cur = TYPES.find((t) => t.id === id); views.forEach((v) => v.tr.reset()); show(); }, 'Disturbo del movimento');
  const posBar = A.choices([['riposo', 'A riposo'], ['postura', 'Braccia tese'], ['naso', 'Indice-naso']], (id) => { pos = id; posAt = l.t; views.forEach((v) => v.tr.reset()); }, 'Posizione');
  const stage = el('div', { className: 'ny-stage ny-two' });
  const ctl = el('div', { className: 'ny-ctls' });
  const [sw, si] = A.slider('Velocità', 0.1, 1, 0.35, 0.05);
  const speedBar = A.choices([['lento', 'Rallentato (per contare le oscillazioni)'], ['reale', 'Tempo reale']], (id) => { l.speed = id === 'reale' ? 1 : 0.35; si.value = l.speed; }, 'Velocità');
  const cmpW = el('label', { className: 'ny-ctl chk' }); const cmpI = el('input', { type: 'checkbox' }); cmpW.append(cmpI, ' Confronta con');
  const [, cmpS] = A.select('', TYPES.map((t) => [t.id, t.nome])); cmpS.value = cur2.id; cmpS.setAttribute('aria-label', 'Disturbo da confrontare');
  const cmpRow = el('div', { className: 'ny-ctls' }); cmpRow.append(cmpW, cmpS);
  const box = el('div', { className: 'ny-info' }); box.setAttribute('aria-live', 'polite');
  const quizHost = el('div');
  host.append(tabs, el('p', { className: 'ny-hint' }, 'Posizione del braccio:'), posBar, stage, speedBar, ctl, cmpRow, quizHost, box);

  const makeView = () => {
    const wrap = el('div', { className: 'ny-view' }); stage.append(wrap);
    const s = A.svg(wrap, 680, 330, 'Figura seduta di profilo: il braccio si muove secondo il disturbo scelto');
    s.innerHTML = `<text x="20" y="24" class="ny-lab ny-vt-title"></text><rect x="80" y="182" width="160" height="10" rx="4" class="ny-plot"/>
<line x1="200" y1="100" x2="205" y2="182" class="mv-body"/><circle cx="205" cy="62" r="24" class="mv-head"/>
<path d="M228 60 L238 68 L228 72" class="mv-body" fill="none"/>
<line x1="205" y1="182" x2="312" y2="182" class="mv-body"/><line x1="312" y1="182" x2="318" y2="250" class="mv-body"/>
<circle cx="230" cy="66" r="4" class="mv-target"/>
<g class="mv-arm"><line class="mv-up"/><line class="mv-fore"/><line class="mv-hand"/><circle r="5" class="mv-elbow"/></g>
<text x="420" y="40" class="ny-lab mv-pos"></text>`;
    const q = (c) => s.querySelector(c);
    return { wrap, up: q('.mv-up'), fore: q('.mv-fore'), hand: q('.mv-hand'), elb: q('.mv-elbow'), tgt: q('.mv-target'), plab: q('.mv-pos'), title: q('.ny-vt-title'),
      tr: A.trace(s, { x: 40, y: 262, w: 600, h: 60, win: 2, title: 'movimento della mano, ultimi 2 secondi di animazione', series: [{ cls: 'ny-h', scale: 1 }] }) };
  };
  const views = [makeView(), makeView()];
  views[1].wrap.hidden = true;

  const ik = (W, hint) => {
    const dx = W.x - S.x, dy = W.y - S.y, d = Math.hypot(dx, dy);
    const dm = clamp(d, Math.abs(L1 - L2) + 2, L1 + L2 - 1);
    W = { x: S.x + dx / d * dm, y: S.y + dy / d * dm };
    const a = Math.atan2(W.y - S.y, W.x - S.x), al = Math.acos(clamp((L1 * L1 + dm * dm - L2 * L2) / (2 * L1 * dm), -1, 1));
    const e1 = { x: S.x + L1 * Math.cos(a + al), y: S.y + L1 * Math.sin(a + al) }, e2 = { x: S.x + L1 * Math.cos(a - al), y: S.y + L1 * Math.sin(a - al) };
    const dd = (e) => Math.hypot(e.x - hint.x, e.y - hint.y);
    return { W, E: dd(e1) < dd(e2) ? e1 : e2 };
  };
  const set = (ln, a, b) => { ln.setAttribute('x1', a.x); ln.setAttribute('y1', a.y); ln.setAttribute('x2', b.x); ln.setAttribute('y2', b.y); };

  const draw = (v, ty, t) => {
    // traiettoria indice-naso: andata 1,5 s, pausa, ritorno 1,5 s, pausa
    const c = t % 3.6, p = pos === 'naso' ? (c < 1.5 ? sm(c / 1.5) : c < 1.8 ? 1 : c < 3.3 ? 1 - sm((c - 1.8) / 1.5) : 0) : 0;
    const base = pos === 'naso' ? { x: POS.postura.x + (POS.naso.x - POS.postura.x) * p, y: POS.postura.y + (POS.naso.y - POS.postura.y) * p } : POS[pos];
    const m = ty.f(t, pos, p, t - posAt) || {};
    const { W: W0, E: E0 } = ik(base, HINT[pos]);
    const fa = Math.atan2(W0.y - E0.y, W0.x - E0.x);
    // tremore di spostamento: perpendicolare all'avambraccio
    const W1 = { x: base.x + (m.dx || 0) - Math.sin(fa) * (m.d || 0), y: base.y + (m.dy || 0) + Math.cos(fa) * (m.d || 0) };
    const { W, E } = ik(W1, HINT[pos]);
    const ang = Math.atan2(W.y - E.y, W.x - E.x) + ((ty.base && ty.base[pos]) || (pos === 'riposo' ? 10 : 0)) * Math.PI / 180 + (m.th || 0) * Math.PI / 180;
    const Hd = { x: W.x + HAND * Math.cos(ang), y: W.y + HAND * Math.sin(ang) };
    set(v.up, S, E); set(v.fore, E, W); set(v.hand, W, Hd);
    v.elb.setAttribute('cx', E.x); v.elb.setAttribute('cy', E.y);
    v.tgt.style.opacity = pos === 'naso' ? 1 : 0;
    v.plab.textContent = { riposo: 'mano appoggiata sulla coscia, rilassata', postura: 'braccia tese in avanti' + (ty.id === 'asterixis' ? ', polsi estesi' : ''), naso: 'prova indice-naso' }[pos];
    v.title.textContent = cmp ? ty.nome : '';
    v.tr.push(t, [((m.th || 0) / 2 + (m.d || 0) + (m.dx || 0) / 3 + (m.dy || 0) / 3) * 0.9]);
  };

  const l = A.loop((t) => { draw(views[0], cur, t); if (cmp) draw(views[1], cur2, t); });
  l.onBack = () => views.forEach((v) => v.tr.reset());
  l.speed = +si.value;
  si.addEventListener('input', () => { l.speed = +si.value; });
  ctl.append(sw, A.stepBar(l, host));
  const setCmp = () => { cmp = cmpI.checked; cur2 = TYPES.find((t) => t.id === cmpS.value); views[1].wrap.hidden = !cmp; views[1].tr.reset(); };
  cmpI.addEventListener('change', setCmp); cmpS.addEventListener('change', setCmp);
  A.quiz({ host: quizHost, items: TYPES.map((t) => [t.id, t.nome]), ask: 'Che disturbo del movimento è? Puoi cambiare la posizione del braccio per capirlo.',
    pick: (id) => { cmpI.checked = false; setCmp(); tabs.querySelector(`[data-id="${id}"]`).click(); }, hide: [tabs, box, cmpRow] });
  function show() {
    A.fill(box, cur.nome, [['Quando compare', cur.quando], ['Frequenza', cur.freq], ['Sede e cause', cur.sede], ['Come si riconosce', cur.come]], cur.esame);
  }
  show();
})();
