// Riflessi del tronco nel coma: oculocefalico (visto dall'alto), corneale, risposta motoria al dolore.
// Ogni sezione ha la via anatomica che si accende, il quiz e l'avanzamento a fotogrammi.
(() => {
  const A = window.NSAnim;
  if (!A) return;
  const { el, clamp } = A;
  const D = Math.PI / 180;
  const sm = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
  // nodo di una via: rettangolo con testo; 'on' lo accende, 'cut' lo segna interrotto
  const node = (x, y, w, txt, on, cut) => `<rect x="${x}" y="${y}" width="${w}" height="24" rx="6" class="${cut ? 'pw-cut' : on ? 'pw-on' : 'pw-off'}"/><text x="${x + w / 2}" y="${y + 16}" text-anchor="middle" class="ny-lab pw-t">${txt}</text>${cut ? `<path d="M${x + w - 14} ${y + 6} l10 12 M${x + w - 4} ${y + 6} l-10 12" class="pw-x"/>` : ''}`;
  const link = (x1, y1, x2, y2, on, cut) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${cut ? 'pw-lcut' : on ? 'pw-lon' : 'pw-loff'}"/>`;

  // ---- 1. Riflesso oculocefalico ----
  const h1 = document.getElementById('anim-oculocefalico');
  if (h1) {
    const ST = [
      ['presente', 'Coma, tronco integro', 'PRESENTE ("occhi di bambola"): girando la testa gli occhi ruotano in senso opposto e restano fermi nello spazio, puntati verso di noi.', 'Le vie vestibolo-oculari del tronco (nuclei vestibolari, FLM, nuclei di III e VI) funzionano: il coma dipende dagli emisferi o è metabolico.',
        'Riflessi oculocefalici presenti: alla rotazione passiva del capo gli occhi deviano in senso opposto, in modo coniugato. Il tronco encefalico è integro.'],
      ['assente', 'Lesione del tronco o morte cerebrale', 'ASSENTE: gli occhi restano fermi nell\'orbita e girano insieme alla testa.', 'Lesione ponto-mesencefalica, intossicazioni profonde (barbiturici) o morte cerebrale; da confermare con le prove caloriche.',
        'Riflessi oculocefalici assenti: gli occhi seguono il capo. Indica una lesione del tronco o un coma molto profondo; li confermo con le prove caloriche.'],
      ['oin', 'Oftalmoplegia internucleare bilaterale', 'DISCONIUGATA: ruota solo l\'occhio che deve abdurre; quello che deve addurre resta indietro.', 'Lesione dei fascicoli longitudinali mediali (FLM), per esempio nel tronco.',
        'Risposta disconiugata: l\'occhio che dovrebbe addurre non si muove, quello che abduce sì. Indica una lesione del fascicolo longitudinale mediale.'],
    ];
    let st = ST[0];
    const tabs = A.choices(ST.map((s) => [s[0], s[1]]), (id) => { st = ST.find((s) => s[0] === id); show(); }, 'Condizione');
    const stage = el('div', { className: 'ny-stage' });
    const box = el('div', { className: 'ny-info' }); box.setAttribute('aria-live', 'polite');
    const ctl = el('div', { className: 'ny-ctls' });
    const qh = el('div');
    h1.append(tabs, stage, ctl, qh, box);
    const s = A.svg(stage, 680, 280, 'Testa vista dall\'alto e via vestibolo-oculare');
    s.innerHTML = `<text x="230" y="18" text-anchor="middle" class="ny-lab">esaminatore (verso cui il paziente guardava)</text>
<line x1="230" y1="26" x2="230" y2="44" class="ny-zero"/><g class="oc-head"></g><g class="oc-path"></g>
<text x="230" y="272" text-anchor="middle" class="ny-lab">testa vista dall'alto: qui la destra del paziente è a destra dello schermo</text>`;
    const g = s.querySelector('.oc-head'), pw = s.querySelector('.oc-path');
    const C = { x: 230, y: 160 };
    const l = A.loop((t) => {
      const h = 35 * Math.sin(2 * Math.PI * t / 3.2); // rotazione del capo, + = verso la sua destra
      const moving = Math.abs(Math.cos(2 * Math.PI * t / 3.2)) > 0.25;
      const eyeRel = (sd) => {
        if (st[0] === 'assente') return 0;
        if (st[0] === 'presente') return clamp(-h, -40, 40);
        // OIN: con la testa a destra (h>0) gli occhi vanno a sinistra: l'occhio destro dovrebbe addurre e non ci riesce
        const adducting = (h > 0 && sd === 'R') || (h < 0 && sd === 'L');
        return adducting ? 0 : clamp(-h, -40, 40);
      };
      g.setAttribute('transform', `translate(${C.x} ${C.y})`);
      g.innerHTML = `<g transform="rotate(${h} 0 0)"><ellipse cx="0" cy="0" rx="58" ry="66" class="mv-head"/><path d="M-10 -64 L0 -82 L10 -64Z" class="mv-head"/>
<circle cx="-62" cy="0" r="8" class="mv-head"/><circle cx="62" cy="0" r="8" class="mv-head"/><text x="44" y="30" class="ny-lab">D</text><text x="-52" y="30" class="ny-lab">S</text></g>`
        + ['R', 'L'].map((sd) => {
          const ex = sd === 'R' ? 24 : -24, ey = -46;
          const px = ex * Math.cos(h * D) - ey * Math.sin(h * D), py = ex * Math.sin(h * D) + ey * Math.cos(h * D);
          const dir = (h + eyeRel(sd)) * D;
          return `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="9" class="ny-sclera"/><line x1="${px.toFixed(1)}" y1="${py.toFixed(1)}" x2="${(px + 80 * Math.sin(dir)).toFixed(1)}" y2="${(py - 80 * Math.cos(dir)).toFixed(1)}" class="oc-ray"/><circle cx="${(px + 7 * Math.sin(dir)).toFixed(1)}" cy="${(py - 7 * Math.cos(dir)).toFixed(1)}" r="3.5" class="ny-pupil"/>`;
        }).join('');
      // via: canale semicircolare → nuclei vestibolari → VI (abduce) e, tramite FLM, III (adduce)
      const on = moving, cutTr = st[0] === 'assente', cutFLM = st[0] === 'oin';
      pw.innerHTML = `<text x="440" y="40" class="ny-lab">la via (si accende quando la testa gira)</text>`
        + node(440, 52, 220, 'canale semicircolare orizzontale', on, false) + link(550, 76, 550, 96, on && !cutTr, false)
        + node(440, 96, 220, 'nuclei vestibolari (bulbo-ponte)', on && !cutTr, cutTr) + link(500, 120, 500, 150, on && !cutTr, cutTr) + link(615, 120, 615, 150, on && !cutTr, cutTr)
        + node(440, 150, 120, 'nucleo del VI', on && !cutTr, cutTr) + node(570, 150, 90, 'FLM', on && !cutTr && !cutFLM, cutFLM)
        + link(500, 174, 500, 200, on && !cutTr, cutTr) + link(615, 174, 615, 200, on && !cutTr && !cutFLM, cutFLM)
        + node(440, 200, 120, 'retto laterale: abduce', on && !cutTr, false) + node(570, 200, 90, 'III: adduce', on && !cutTr && !cutFLM, false);
    });
    ctl.append(A.stepBar(l, h1));
    A.quiz({ host: qh, items: ST.map((x) => [x[0], x[1]]), ask: 'Come risponde il paziente? Guarda gli occhi mentre la testa gira (la via qui accanto è nascosta durante la domanda).', pick: (id) => tabs.querySelector(`[data-id="${id}"]`).click(), hide: [tabs, box, pw] });
    function show() { A.fill(box, st[1], [['Risposta', st[2]], ['Significato', st[3]], ['Attenzione', 'si esegue solo dopo aver escluso una lesione del rachide cervicale; nel paziente sveglio la fissazione volontaria lo maschera.']], st[4]); }
    show();
  }

  // ---- 2. Riflesso corneale ----
  const h2 = document.getElementById('anim-corneale');
  if (h2) {
    const LES = [['nessuna', 'Nessuna lesione', 'Riflesso corneale presente e simmetrico: toccando ciascuna cornea ammiccano entrambi gli occhi (risposta diretta e consensuale).'],
      ['V', 'V destro (via afferente)', 'Toccando la cornea destra non ammicca nessun occhio, toccando la sinistra ammiccano entrambi: difetto afferente del V destro (branca oftalmica).'],
      ['VII', 'VII destro (via efferente)', 'Toccando l\'una o l\'altra cornea ammicca solo l\'occhio sinistro: difetto efferente del VII destro, come nella paralisi faciale periferica.'],
      ['ponte', 'Ponte (coma profondo, morte cerebrale)', 'Riflesso corneale assente da entrambi i lati: compromissione del ponte (coma profondo, morte cerebrale).']];
    let les = 'nessuna', side = null, t0 = 0, quizOn = false;
    const tabs = A.choices(LES.map((x) => [x[0], x[1]]), (id) => { les = id; side = null; out.textContent = 'Tocca una cornea.'; show(); }, 'Lesione');
    const stage = el('div', { className: 'ny-stage' });
    const ctl = el('div', { className: 'ny-ctls' });
    const bR = el('button', { type: 'button', className: 'btn-sim' }, 'Tocca la cornea destra'), bL = el('button', { type: 'button', className: 'btn-sim' }, 'Tocca la cornea sinistra');
    const out = el('p', { className: 'ny-out' }); out.setAttribute('aria-live', 'polite');
    const box = el('div', { className: 'ny-info' }); box.setAttribute('aria-live', 'polite');
    const qh = el('div');
    h2.append(tabs, stage, ctl, out, qh, box);
    const s = A.svg(stage, 680, 310, 'Viso di fronte e via del riflesso corneale');
    s.innerHTML = `<ellipse cx="340" cy="96" rx="200" ry="86" class="mv-head"/>
<text x="230" y="146" text-anchor="middle" class="ny-lab">occhio destro</text><text x="450" y="146" text-anchor="middle" class="ny-lab">occhio sinistro</text>
<defs><clipPath id="cr-c230"><ellipse cx="230" cy="90" rx="44" ry="24"/></clipPath><clipPath id="cr-c450"><ellipse cx="450" cy="90" rx="44" ry="24"/></clipPath></defs>
<g class="cr-eyes"></g><line class="cr-swab" x1="0" y1="0" x2="0" y2="0"/><g class="cr-path"></g>`;
    const g = s.querySelector('.cr-eyes'), swab = s.querySelector('.cr-swab'), pw = s.querySelector('.cr-path');
    // Chi chiude l'occhio: afferenza V del lato toccato, efferenza VII di entrambi i lati.
    const blinks = (touched) => {
      if (les === 'ponte') return { R: false, L: false };
      if (les === 'V' && touched === 'R') return { R: false, L: false };
      return { R: les !== 'VII', L: true };
    };
    const touch = (sd) => { side = sd; t0 = l.t; if (!quizOn) out.textContent = ''; };
    bR.addEventListener('click', () => touch('R')); bL.addEventListener('click', () => touch('L'));
    const l = A.loop((t) => {
      const u = side ? t - t0 : 99;
      const b = side ? blinks(side) : { R: false, L: false };
      const close = (on) => (on && u > 0.9 && u < 1.4 ? Math.sin(Math.PI * (u - 0.9) / 0.5) : 0);
      const eye = (cx, c) => `<ellipse cx="${cx}" cy="90" rx="44" ry="24" class="ny-sclera"/><g clip-path="url(#cr-c${cx})"><circle cx="${cx}" cy="90" r="14" class="ny-irisc"/><circle cx="${cx}" cy="90" r="6" class="ny-pupil"/>
<rect x="${cx - 46}" y="64" width="92" height="${(2 + 50 * c).toFixed(1)}" class="cr-lid"/></g><ellipse cx="${cx}" cy="90" rx="44" ry="24" fill="none" class="ny-lid"/>`;
      g.innerHTML = eye(230, close(b.R)) + eye(450, close(b.L));
      if (side && u < 1.4) {
        const tx = side === 'R' ? 230 : 450, dir = side === 'R' ? -1 : 1, k = sm(u / 0.5);
        const x2 = tx + dir * (20 + 120 * (1 - k));
        swab.setAttribute('x1', x2 + dir * 90); swab.setAttribute('y1', 140); swab.setAttribute('x2', x2); swab.setAttribute('y2', 96);
        swab.style.opacity = 1;
      } else swab.style.opacity = 0;
      // via: V del lato toccato → ponte → VII di entrambi i lati (si accende in sequenza dopo il tocco)
      const aff = side && u > 0.5 && u < 2.6, pon = side && u > 0.65 && u < 2.6, eff = side && u > 0.8 && u < 2.6;
      const cutV = les === 'V', cutVII = les === 'VII', cutP = les === 'ponte';
      const reach = aff && !(cutV && side === 'R') && !cutP;
      pw.innerHTML = `<text x="340" y="176" text-anchor="middle" class="ny-lab">la via del riflesso (si accende dopo il tocco)</text>`
        + node(60, 186, 150, 'V1 destro (sensibilità)', aff && side === 'R' && !cutV, cutV) + node(470, 186, 150, 'V1 sinistro (sensibilità)', aff && side === 'L', false)
        + link(210, 198, 270, 232, aff && side === 'R' && !cutV, cutV) + link(470, 198, 410, 232, aff && side === 'L', false)
        + node(270, 222, 140, 'ponte: V → VII', pon && reach, cutP)
        + link(270, 246, 210, 270, eff && reach && !cutVII, cutVII) + link(410, 246, 470, 270, eff && reach, false)
        + node(60, 266, 150, 'VII destro: chiude', eff && reach && !cutVII, cutVII) + node(470, 266, 150, 'VII sinistro: chiude', eff && reach, false);
      if (side && u > 1.5 && !out.textContent && !quizOn) out.textContent = LES.find((x) => x[0] === les)[2];
    });
    l.paused = false;
    ctl.append(bR, bL, A.stepBar(l, h2));
    A.quiz({ host: qh, items: LES.map((x) => [x[0], x[1]]), ask: 'Dov\'è la lesione? Tocca entrambe le cornee e osserva chi ammicca (la via è nascosta).',
      pick: (id) => { quizOn = true; tabs.querySelector(`[data-id="${id}"]`).click(); out.textContent = ''; }, hide: [tabs, box, pw, out] });
    // all'uscita dal quiz la spiegazione automatica torna attiva
    qh.addEventListener('click', (e) => { if (e.target.textContent === 'Esci dal quiz') quizOn = false; });
    function show() { const x = LES.find((y) => y[0] === les); A.fill(box, x[1], [['', 'Afferenza: branca oftalmica del V del lato toccato. Efferenza: VII di entrambi i lati (per questo ammiccano tutti e due gli occhi).']], x[2]); }
    out.textContent = 'Scegli la lesione e tocca una cornea.';
    show();
  }

  // ---- 3. Risposta motoria allo stimolo doloroso ----
  const h3 = document.getElementById('anim-motoria');
  if (h3) {
    const R = [
      ['localizza', 'Localizzazione', 'la mano si porta verso lo stimolo (qui lo sterno) per allontanarlo', 'corteccia relativamente funzionante; lesione emisferica', 'Alla stimolazione dolorosa il paziente localizza: porta la mano verso lo stimolo (M5 della Glasgow Coma Scale).'],
      ['decorticazione', 'Decorticazione', 'braccia flesse e addotte, polsi e dita flessi sul torace; gambe estese con piedi in flessione plantare', 'lesione SOPRA il nucleo rosso: emisferi profondi, capsula interna, diencefalo', 'Risposta in flessione anomala (decorticazione, M3): flessione e adduzione degli arti superiori, estensione degli inferiori.'],
      ['decerebrazione', 'Decerebrazione', 'braccia estese, addotte e intraruotate (pronazione), gambe estese, piedi in flessione plantare; capo esteso (opistotono)', 'lesione SOTTO il nucleo rosso, mesencefalo-pontina (fino ai nuclei vestibolari); prognosi peggiore', 'Risposta in estensione (decerebrazione, M2): estensione, adduzione e intrarotazione degli arti superiori, estensione degli inferiori.'],
      ['flaccida', 'Nessuna risposta (flaccidità)', 'nessun movimento allo stimolo', 'lesione ponto-bulbare o coma profondissimo', 'Nessuna risposta motoria allo stimolo doloroso (M1).'],
    ];
    let r = R[0], r2 = R[2], cmp = false, t0 = -10;
    const tabs = A.choices(R.map((x) => [x[0], x[1]]), (id) => { r = R.find((x) => x[0] === id); t0 = -10; show(); }, 'Tipo di risposta');
    const stage = el('div', { className: 'ny-stage ny-two' });
    const go = el('button', { type: 'button', className: 'btn-sim' }, 'Stimolo doloroso (sterno)');
    const cmpW = el('label', { className: 'ny-ctl chk' }); const cmpI = el('input', { type: 'checkbox' }); cmpW.append(cmpI, ' Confronta con');
    const [, cmpS] = A.select('', R.map((x) => [x[0], x[1]])); cmpS.value = r2[0]; cmpS.setAttribute('aria-label', 'Risposta da confrontare');
    const cmpRow = el('div', { className: 'ny-ctls' }); cmpRow.append(cmpW, cmpS);
    const box = el('div', { className: 'ny-info' }); box.setAttribute('aria-live', 'polite');
    const ctl3 = el('div', { className: 'ny-ctls' });
    const qh = el('div');
    h3.append(tabs, stage, ctl3, cmpRow, qh, box);
    const lerp = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
    const P0 = { el: { x: 220, y: 186 }, wr: { x: 290, y: 188 }, hand: { x: 312, y: 188 }, toe: { x: 520, y: 160 }, head: { x: 110, y: 168 } };
    const POSE = {
      localizza: { el: { x: 196, y: 140 }, wr: { x: 232, y: 128 }, hand: { x: 244, y: 150 }, toe: { x: 520, y: 160 }, head: { x: 110, y: 168 } },
      decorticazione: { el: { x: 200, y: 190 }, wr: { x: 196, y: 132 }, hand: { x: 178, y: 140 }, toe: { x: 542, y: 184 }, head: { x: 110, y: 168 } },
      decerebrazione: { el: { x: 226, y: 194 }, wr: { x: 302, y: 198 }, hand: { x: 316, y: 212 }, toe: { x: 542, y: 184 }, head: { x: 100, y: 184 } },
      flaccida: P0,
    };
    const ln = (a, b, c = 'mc-near') => `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="${c}"/>`;
    const mk = () => {
      const wrap = el('div', { className: 'ny-view' }); stage.append(wrap);
      const s = A.svg(wrap, 680, 230, 'Paziente supino visto di lato: risposta motoria');
      s.innerHTML = `<text x="12" y="20" class="ny-lab ny-vt-title"></text><g transform="translate(-70 -70) scale(1.25)"><rect x="70" y="200" width="500" height="10" rx="4" class="ny-plot"/><g class="mo-fig"></g><circle cx="245" cy="160" r="6" class="mv-target mo-stim"/></g>`;
      return { wrap, g: s.querySelector('.mo-fig'), stim: s.querySelector('.mo-stim'), title: s.querySelector('.ny-vt-title') };
    };
    const views = [mk(), mk()];
    views[1].wrap.hidden = true;
    const drawV = (v, rr, t) => {
      const u = t - t0, k = u < 0 ? 0 : u < 0.9 ? sm(u / 0.9) : u < 3.4 ? 1 : 1 - sm((u - 3.4) / 1);
      const T = POSE[rr[0]];
      const p = { el: lerp(P0.el, T.el, k), wr: lerp(P0.wr, T.wr, k), hand: lerp(P0.hand, T.hand, k), toe: lerp(P0.toe, T.toe, k), head: lerp(P0.head, T.head, k) };
      const Sh = { x: 150, y: 182 }, Hip = { x: 330, y: 184 }, Kn = { x: 425, y: 186 }, An = { x: 515, y: 184 };
      v.g.innerHTML = `<circle cx="${p.head.x}" cy="${p.head.y}" r="24" class="mv-head"/>` + ln({ x: p.head.x + 22, y: p.head.y + 8 }, Sh, 'mv-body') + ln(Sh, Hip, 'mv-body')
        + ln(Hip, Kn, 'mv-body') + ln(Kn, An, 'mv-body') + ln(An, p.toe) + ln(Sh, p.el) + ln(p.el, p.wr) + ln(p.wr, p.hand);
      v.stim.style.opacity = u > -0.01 && u < 0.6 ? 1 : 0;
      v.title.textContent = cmp ? rr[1] : '';
    };
    go.addEventListener('click', () => { t0 = l.t; });
    const l = A.loop((t) => { drawV(views[0], r, t); if (cmp) drawV(views[1], r2, t); });
    l.paused = false;
    ctl3.append(go, A.stepBar(l, h3));
    const setCmp = () => { cmp = cmpI.checked; r2 = R.find((x) => x[0] === cmpS.value); views[1].wrap.hidden = !cmp; };
    cmpI.addEventListener('change', setCmp); cmpS.addEventListener('change', setCmp);
    A.quiz({ host: qh, items: R.map((x) => [x[0], x[1]]), ask: 'Che risposta motoria è? Premi "Stimolo doloroso" per rivederla.',
      pick: (id) => { cmpI.checked = false; setCmp(); tabs.querySelector(`[data-id="${id}"]`).click(); t0 = l.t; }, hide: [tabs, box, cmpRow] });
    function show() { A.fill(box, r[1], [['Come appare', r[2]], ['Sede', r[3]], ['', 'Premi "Stimolo doloroso" per vedere la risposta. Le risposte asimmetriche indicano una lesione focale; la decorticazione può evolvere in decerebrazione se la lesione scende (erniazione).']], r[4]); }
    show();
  }
})();
