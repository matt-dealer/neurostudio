// EEG nelle epilessie: tracciato scorrevole a più derivazioni, con le anomalie evidenziate.
// I tracciati sono simulazioni didattiche costruite da funzioni: frequenza, morfologia e topografia
// seguono i pattern descritti in letteratura, ma non sono registrazioni di pazienti.
(() => {
  const A = window.NSAnim, host = document.getElementById('anim-eeg');
  if (!A || !host) return;
  const { el, svgEl, noise, clamp } = A;

  const CH = ['Fp2-F4', 'F4-C4', 'C4-P4', 'P4-O2', 'Fp1-F3', 'F3-C3', 'C3-P3', 'P3-O1'];
  const W = 860, LAB = 76, ROW = 40, TOP = 40, H = TOP + ROW * CH.length + 26;
  const WIN = 6; // secondi visibili
  const PX = (W - LAB - 14) / WIN; // pixel al secondo

  // --- mattoni delle forme d'onda (ampiezze in pixel; ~1 px ≈ 12 µV) ---
  const sin = (t, f) => Math.sin(2 * Math.PI * f * t);
  // Complesso punta-onda: punta rapida seguita da onda lenta. n = numero di punte (polipunta).
  const sw = (u, n = 1) => {
    const dur = 0.18 + 0.05 * n;
    if (u < dur) {
      const k = (u / dur) * n, i = Math.floor(k), f = k - i;
      const sp = f < 0.35 ? f / 0.35 : 1 - (f - 0.35) / 0.65;
      return 1.25 * sp * (i === n - 1 ? 1 : 0.85);
    }
    const v = (u - dur) / (1 - dur);
    return -Math.sin(Math.PI * v) * 0.9;
  };
  const train = (t, f, amp, n = 1) => amp * sw(((t * f) % 1 + 1) % 1, n);
  // Punta focale isolata (bifasica, breve), ogni 'per' secondi a un istante pseudo-casuale ma ripetibile.
  const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const focal = (t, per, amp, seed = 0) => {
    const k = Math.floor(t / per), at = k * per + (0.2 + 0.6 * hash(k + seed)) * per;
    const u = (t - at) / 0.12;
    if (u < 0 || u > 1) return 0;
    return amp * (u < 0.45 ? u / 0.45 : -0.55 * Math.sin(Math.PI * (u - 0.45) / 0.55)) * 1.2;
  };
  const fondoNormale = (t, c) => {
    const post = c === 3 || c === 7 ? 1 : c === 2 || c === 6 ? 0.45 : 0.18;
    return 3.4 * post * sin(t + c * 0.11, 10) + 1.4 * noise(t * 6 + c * 3, c) + 0.7 * sin(t, 20 + c);
  };
  const fondoLento = (t, c) => 4.5 * sin(t + c * 0.7, 2.6) + 2.2 * noise(t * 4 + c, c + 2);
  const fondoTheta = (t, c) => 4 * sin(t + c * 0.5, 5) + 1.6 * noise(t * 5 + c, c + 5);
  const sonno = (t, c) => 3 * sin(t + c * 0.9, 1.6) + 1.8 * noise(t * 3 + c, c + 7)
    + (Math.floor(t / 2.7) % 2 === 0 && (t % 2.7) < 0.7 ? 5 * sin(t, 13) * Math.sin(Math.PI * (t % 2.7) / 0.7) : 0);
  const attenuato = (t, c) => 0.7 * noise(t * 8 + c, c + 11);

  // Finestra della scarica dentro il ciclo che si ripete.
  function inBurst(t, pat) {
    if (!pat.burst) return null;
    const base = Math.floor(t / pat.ciclo) * pat.ciclo, k = t - base;
    return k >= pat.burst[0] && k <= pat.burst[1] ? { da: base + pat.burst[0], a: base + pat.burst[1] } : null;
  }

  // --- i pattern, uno per sindrome/alterazione: f(t, canale, sonno, occhiAperti) -> {v, p} ---
  const P = [
    {
      id: 'normale', nome: 'Fondo normale (confronto)', sindrome: 'nessuna: tracciato di riferimento',
      freq: 'ritmo alfa 8-13 Hz posteriore, a occhi chiusi', dove: 'alfa massimo sulle derivazioni occipitali (P-O), simmetrico',
      vedere: 'Attività continua, ritmica e simmetrica, senza punte né onde aguzze. Serve da metro di paragone: le anomalie epilettiformi sono eventi brevi e aguzzi che spiccano sul fondo.',
      esame: 'Veglia a occhi chiusi con ritmo alfa posteriore ben rappresentato, simmetrico e reattivo, senza anomalie epilettiformi. Un EEG normale non esclude l\'epilessia.',
      f: (t, c) => ({ v: fondoNormale(t, c) }),
    },
    {
      id: 'assenze', nome: 'Punta-onda 3 Hz (assenze tipiche)', sindrome: 'epilessia con assenze dell\'infanzia (4-10 anni) e giovanile',
      freq: '3 Hz (2,5-4 Hz; nelle assenze giovanili spesso 3-4 Hz)', dove: 'generalizzata, bilaterale, sincrona e simmetrica, su fondo normale',
      vedere: 'Scarica che inizia e finisce bruscamente: ogni complesso è una punta seguita da un\'onda lenta, tre volte al secondo. Fra una scarica e l\'altra il tracciato torna normale. Si provoca con l\'iperpnea.',
      esame: 'Scariche generalizzate, bilaterali, sincrone e simmetriche di punta-onda a 3 Hz, a inizio e fine improvvisi, su attività di fondo normale, attivate dall\'iperpnea: è il pattern delle assenze tipiche.',
      burst: [4, 6.5], ciclo: 10,
      f(t, c) {
        const b = inBurst(t, this);
        return b ? { v: fondoNormale(t, c) * 0.3 + train(t - b.da, 3, 9), p: true } : { v: fondoNormale(t, c) };
      },
    },
    {
      id: 'polipunta', nome: 'Polipunta-onda 4-6 Hz (mioclonie)', sindrome: 'epilessia mioclonica giovanile (sindrome di Janz)',
      freq: '4-6 Hz (i criteri ILAE 2022 per le epilessie generalizzate idiopatiche indicano 2,5-5,5 Hz)',
      dove: 'generalizzata con prevalenza frontale (Fp-F, F-C); spesso fotosensibilità',
      vedere: 'Prima dell\'onda lenta si contano più punte di fila (poli-punta): è il correlato della mioclonia. Scariche brevi, al risveglio, favorite dalla privazione di sonno e dalla luce intermittente.',
      esame: 'Scariche generalizzate di polipunta-onda a 4-6 Hz a prevalenza frontale, spesso con risposta fotoparossistica: epilessia mioclonica giovanile, con mioclonie al risveglio e crisi tonico-cloniche.',
      burst: [3, 4.4], ciclo: 8,
      f(t, c) {
        const front = c % 4 === 0 ? 1 : c % 4 === 1 ? 0.85 : 0.55;
        const b = inBurst(t, this);
        return b ? { v: fondoNormale(t, c) * 0.3 + train(t - b.da, 4.5, 9 * front, 4), p: true } : { v: fondoNormale(t, c) };
      },
    },
    {
      id: 'lente', nome: 'Punta-onda lenta sotto 2,5 Hz', sindrome: 'sindrome di Lennox-Gastaut (assenze atipiche)',
      freq: '1,5-2,5 Hz', dove: 'diffusa ma irregolare e spesso asimmetrica, su fondo lento e disorganizzato',
      vedere: 'Complessi più lenti, larghi e irregolari di quelli delle assenze tipiche, che si susseguono a lungo senza un inizio netto, su un fondo già rallentato: le assenze atipiche cominciano e finiscono gradualmente.',
      esame: 'Punta-onda lenta a 1,5-2,5 Hz, irregolare e diffusa, su attività di fondo rallentata: quadro della Lennox-Gastaut, con crisi toniche notturne, atoniche e assenze atipiche.',
      f: (t, c) => ({ v: fondoLento(t, c) * 0.5 + train(t + c * 0.03, 2, 8 + 2 * noise(t, c)), p: true }),
    },
    {
      id: 'rapidi', nome: 'Ritmi rapidi parossistici (crisi tonica nel sonno)', sindrome: 'sindrome di Lennox-Gastaut',
      freq: 'attività rapida di circa 10-20 Hz, di ampiezza crescente', dove: 'diffusa, prevalente sulle regioni anteriori, nel sonno NREM',
      vedere: 'Durante la crisi tonica compare un\'attività rapida e di ampiezza crescente (ritmo reclutante). È il correlato delle crisi toniche notturne, le più caratteristiche della sindrome.',
      esame: 'Nel sonno NREM compaiono ritmi rapidi parossistici diffusi, di ampiezza crescente, correlato delle crisi toniche: molto suggestivi di Lennox-Gastaut.',
      burst: [3, 6], ciclo: 9,
      f(t, c) {
        const b = inBurst(t, this);
        if (!b) return { v: sonno(t, c) };
        const u = (t - b.da) / (b.a - b.da), front = c % 4 <= 1 ? 1 : 0.6;
        return { v: (2 + 7 * Math.min(1, u * 1.6)) * front * sin(t, 13) + noise(t * 9, c), p: true };
      },
    },
    {
      id: 'ipsaritmia', nome: 'Ipsaritmia', sindrome: 'sindrome di West (spasmi infantili, 3-12 mesi)',
      freq: 'onde lente di ampiezza molto elevata (oltre 200-300 µV), senza ritmo riconoscibile',
      dove: 'caos multifocale e asincrono: punte che compaiono ovunque, mai sincrone fra i due lati',
      vedere: 'Tracciato alto, lento e disorganizzato, con punte multifocali che saltano da una derivazione all\'altra senza sincronia: non si riconosce alcun ritmo di fondo. È il terzo elemento della triade, con spasmi e arresto dello sviluppo.',
      esame: 'Ipsaritmia: onde lente ad ampiezza molto elevata, caotiche e asincrone, con punte e onde aguzze multifocali e nessun ritmo di fondo riconoscibile. Con spasmi in salve e regressione psicomotoria completa la triade della sindrome di West.',
      f: (t, c) => ({ v: 9 * sin(t * (1 + c * 0.13) + c, 1.7 + 0.5 * noise(t * 0.3, c)) + 4.5 * noise(t * 2.2 + c * 5, c) + focal(t, 0.9, 9, c * 7) + focal(t, 1.4, 7, c * 3 + 1), p: true }),
    },
    {
      id: 'elettrodecremento', nome: 'Risposta elettrodecrementale (spasmo)', sindrome: 'sindrome di West: il singolo spasmo',
      freq: 'onda lenta ampia seguita da appiattimento di 1-2 secondi', dove: 'generalizzata, su fondo di ipsaritmia',
      vedere: 'Durante lo spasmo l\'ipsaritmia si interrompe: un\'onda lenta ampia e poi il tracciato si appiattisce per uno o due secondi (elettrodecremento), prima che il caos riprenda. Nelle salve si ripete a ogni spasmo.',
      esame: 'Allo spasmo corrisponde una risposta elettrodecrementale: onda lenta generalizzata ad alto voltaggio seguita da marcata attenuazione dell\'attività, su fondo di ipsaritmia.',
      burst: [3, 5], ciclo: 8,
      f(t, c) {
        const ips = 9 * sin(t * (1 + c * 0.13) + c, 1.7) + 4.5 * noise(t * 2.2 + c * 5, c) + focal(t, 0.9, 8, c * 7);
        const b = inBurst(t, this);
        if (!b) return { v: ips };
        const u = t - b.da;
        if (u < 0.45) return { v: 13 * Math.sin(Math.PI * u / 0.45), p: true };
        return { v: attenuato(t, c), p: true };
      },
    },
    {
      id: 'rolandica', nome: 'Punte centro-temporali', sindrome: 'epilessia autolimitata con punte centro-temporali (ex rolandica), 3-13 anni',
      freq: 'punte isolate, bifasiche, di grande ampiezza', dove: 'regioni centro-temporali (F-C, C-P), spesso bilaterali e indipendenti; si moltiplicano nel sonno NREM',
      vedere: 'Punte ampie e bifasiche confinate ad alcune derivazioni mentre il resto del tracciato è normale. Spunta «Sonno NREM»: diventano molto più frequenti, ed è il motivo per cui l\'EEG si ripete dopo privazione di sonno.',
      esame: 'Punte centro-temporali di grande ampiezza, bifasiche, su fondo normale, nettamente attivate dal sonno NREM: epilessia autolimitata con punte centro-temporali, con crisi notturne emifacciali, scialorrea e arresto del linguaggio.',
      sonnoOpt: true,
      f(t, c, s) {
        const centro = c === 1 || c === 2 || c === 5 || c === 6;
        const per = s ? 0.75 : 2.6;
        const sp = centro ? focal(t, per, 11, c * 9) : 0;
        return { v: (s ? sonno(t, c) : fondoNormale(t, c)) + sp, p: Math.abs(sp) > 1.5 };
      },
    },
    {
      id: 'occipitale', nome: 'Punte occipitali bloccate dall\'apertura degli occhi', sindrome: 'epilessia occipitale dell\'infanzia (tipo Gastaut), sindrome di Panayiotopoulos',
      freq: 'parossismi occipitali ritmici, 2-3 Hz', dove: 'derivazioni occipitali (P-O), mono o bilaterali',
      vedere: 'Le punte compaiono a occhi chiusi e si interrompono appena il paziente apre gli occhi (fenomeno della fixation-off): spunta «Occhi aperti» e guarda le ultime due righe.',
      esame: 'Parossismi di punta-onda occipitali che compaiono alla chiusura degli occhi e si bloccano con l\'apertura (fixation-off): epilessia occipitale dell\'infanzia, da distinguere dall\'emicrania con aura.',
      occhiOpt: true,
      f(t, c, s, aperti) {
        const occ = c === 3 || c === 7;
        if (aperti) return { v: fondoNormale(t, c) * (occ ? 0.4 : 1) };
        return occ ? { v: fondoNormale(t, c) * 0.3 + train(t, 2.6, 9), p: true } : { v: fondoNormale(t, c) };
      },
    },
    {
      id: 'temporale', nome: 'Anomalie temporali focali', sindrome: 'epilessia del lobo temporale mesiale (la più frequente dell\'adulto)',
      freq: 'onde aguzze intercritiche; in crisi ritmo theta 5-7 Hz che si organizza',
      dove: 'derivazioni di un solo lato (qui le destre, in alto): è l\'anomalia focale per eccellenza',
      vedere: 'Fra una crisi e l\'altra si vedono onde aguzze su un solo lato. All\'inizio della crisi compare un ritmo theta che cresce e si organizza nella stessa sede: il dato da cogliere è l\'asimmetria fra i due emisferi.',
      esame: 'Onde aguzze temporali unilaterali nell\'intercritico e, in crisi, un ritmo theta temporale che si organizza progressivamente: epilessia temporale mesiale, spesso con sclerosi ippocampale alla RM.',
      burst: [4, 7.5], ciclo: 11,
      f(t, c) {
        const temp = c === 1 || c === 2;
        const b = inBurst(t, this);
        if (b && temp) {
          const u = (t - b.da) / (b.a - b.da);
          return { v: (3 + 6 * Math.min(1, u * 1.5)) * sin(t, 6) + noise(t * 4, c), p: true };
        }
        const sp = temp ? focal(t, 3.2, 9, c * 4) : 0;
        return { v: fondoNormale(t, c) + sp, p: Math.abs(sp) > 1.5 };
      },
    },
    {
      id: 'swas', nome: 'Punta-onda continua nel sonno (SWAS, ex ESES)', sindrome: 'encefalopatia con attivazione delle punte nel sonno; sindrome di Landau-Kleffner',
      freq: 'punta-onda lenta 1,5-2,5 Hz, continua nel sonno NREM', dove: 'diffusa, spesso a prevalenza temporale o frontale',
      vedere: 'In veglia le anomalie sono poche; spunta «Sonno NREM» e la punta-onda diventa continua, occupando gran parte del sonno non-REM. È l\'attività elettrica stessa a causare la regressione del linguaggio: per questo si parla di encefalopatia epilettica.',
      esame: 'Punta-onda lenta pressoché continua nel sonno NREM, con attività in veglia molto più scarsa: attivazione delle punte nel sonno; nella Landau-Kleffner si accompagna ad agnosia uditiva verbale e afasia acquisita.',
      sonnoOpt: true,
      f(t, c, s) {
        if (!s) {
          const sp = focal(t, 3, 8, c * 6);
          return { v: fondoNormale(t, c) + sp, p: Math.abs(sp) > 1.5 };
        }
        return { v: sonno(t, c) * 0.25 + train(t + c * 0.02, 2, 8), p: true };
      },
    },
    {
      id: 'doose', nome: 'Punta-onda 2-3 Hz su fondo theta', sindrome: 'sindrome di Doose (crisi mioclono-atoniche)',
      freq: 'punta e polipunta-onda 2-3 Hz, irregolari', dove: 'generalizzate, su ritmo theta (4-7 Hz) di fondo, tipico della sindrome',
      vedere: 'Il fondo non è normale come nelle assenze né lento come nella Lennox-Gastaut: è un ritmo theta diffuso. Su di esso compaiono punta-onda e polipunta-onda a 2-3 Hz, che accompagnano la mioclonia e la caduta.',
      esame: 'Punta e polipunta-onda generalizzate a 2-3 Hz su fondo theta: sindrome di Doose, con crisi mioclono-atoniche in un bambino prima normale; la persistenza del theta in terapia è un segno prognostico sfavorevole.',
      burst: [3.5, 5.5], ciclo: 9,
      f(t, c) {
        const b = inBurst(t, this);
        return b ? { v: fondoTheta(t, c) * 0.4 + train(t - b.da, 2.6, 8, 2), p: true } : { v: fondoTheta(t, c) };
      },
    },
    {
      id: 'ctcg', nome: 'Crisi tonico-clonica generalizzata', sindrome: 'crisi tonico-clonica (grande male)',
      freq: 'fase tonica: ritmo reclutante di circa 10 Hz · fase clonica: polipunta-onda che rallenta · dopo: appiattimento',
      dove: 'generalizzata su tutte le derivazioni',
      vedere: 'Tre tempi, come la clinica: attività rapida e crescente (fase tonica), poi polipunta-onda sempre più distanziate (fase clonica: le scosse rallentano), infine appiattimento e rallentamento (coma post-critico). La depressione post-critica spiega la confusione dopo la crisi.',
      esame: 'Nella crisi tonico-clonica l\'EEG mostra un ritmo reclutante rapido nella fase tonica, polipunta-onda progressivamente più distanziate nella fase clonica e una depressione post-critica dell\'attività, correlato del coma post-critico.',
      burst: [2, 9], ciclo: 14,
      f(t, c) {
        const b = inBurst(t, this);
        if (!b) {
          const k = t % this.ciclo;
          const dopo = k > this.burst[1] && k < this.burst[1] + 3.5;
          return dopo ? { v: attenuato(t, c) + 2 * sin(t, 2), p: true } : { v: fondoNormale(t, c) };
        }
        const u = t - b.da, dur = b.a - b.da;
        if (u < dur * 0.35) return { v: (3 + 7 * (u / (dur * 0.35))) * sin(t, 10), p: true };
        const q = (u - dur * 0.35) / (dur * 0.65);
        return { v: train(u, 3.2 - 2 * q, 10, 3), p: true };
      },
    },
    {
      id: 'foto', nome: 'Risposta fotoparossistica', sindrome: 'epilessie riflesse: fotosensibilità (anche nella mioclonica giovanile)',
      freq: 'stimolazione luminosa intermittente a 15-20 Hz, poi polipunta-onda generalizzata',
      dove: 'generalizzata, all\'inizio prevalente posteriore',
      vedere: 'Durante la stimolazione luminosa intermittente (le barre in alto) compare una scarica generalizzata di polipunta-onda che persiste oltre la fine dei flash: è la risposta fotoparossistica, diversa dal semplice trascinamento del ritmo.',
      esame: 'Alla stimolazione luminosa intermittente (massima sensibilità a 15-20 Hz) compare una scarica generalizzata di polipunta-onda che si prolunga oltre lo stimolo: risposta fotoparossistica, da ricercare con l\'EEG di attivazione.',
      flash: [3, 5.5], ciclo: 9,
      f(t, c) {
        const k = t % this.ciclo;
        if (k < this.flash[0] || k > this.flash[1] + 1.6) return { v: fondoNormale(t, c) };
        if (k < this.flash[0] + 0.8) return { v: fondoNormale(t, c) * 0.6 + 2 * sin(t, 16) };
        return { v: train(t, 4, 9, 3), p: true };
      },
    },
  ];

  let cur = P[0], dormiente = false, occhiAperti = false;
  const tabs = A.choices(P.map((p) => [p.id, p.nome]), (id) => { cur = P.find((p) => p.id === id); sync(); }, 'Pattern EEG');
  const stage = el('div', { className: 'ny-stage' });
  const s = A.svg(stage, W, H, 'Tracciato EEG a otto derivazioni: le anomalie sono evidenziate');
  const ctl = el('div', { className: 'ny-ctls' });
  const box = el('div', { className: 'ny-info' }); box.setAttribute('aria-live', 'polite');
  const quizHost = el('div');

  const sonnoW = el('label', { className: 'ny-ctl chk' }), sonnoI = el('input', { type: 'checkbox' });
  sonnoW.append(sonnoI, ' Sonno NREM');
  sonnoI.addEventListener('change', () => { dormiente = sonnoI.checked; sync(); });
  const occhiW = el('label', { className: 'ny-ctl chk' }), occhiI = el('input', { type: 'checkbox' });
  occhiW.append(occhiI, ' Occhi aperti');
  occhiI.addEventListener('change', () => { occhiAperti = occhiI.checked; sync(); });
  const cond = el('div', { className: 'ny-ctls' }); cond.append(sonnoW, occhiW);

  host.append(tabs, cond, stage, ctl, quizHost, box);

  // --- disegno ---
  const bg = svgEl('g'), traces = svgEl('g'), notes = svgEl('g');
  s.append(bg, traces, notes);
  const yOf = (c) => TOP + ROW * c + ROW / 2;
  CH.forEach((n, c) => {
    const tx = svgEl('text', { x: 8, y: yOf(c) + 4, class: 'ny-lab' }); tx.textContent = n; bg.append(tx);
    bg.append(svgEl('line', { x1: LAB, y1: yOf(c), x2: W - 14, y2: yOf(c), class: 'ny-zero' }));
  });
  bg.append(svgEl('line', { x1: W - 14 - PX, y1: H - 14, x2: W - 14, y2: H - 14, class: 'eeg-ref' }));
  const refT = svgEl('text', { x: W - 18 - PX, y: H - 2, class: 'ny-lab' }); refT.textContent = '1 secondo'; bg.append(refT);

  const SAMP = 2; // un punto ogni 2 px
  function draw(t) {
    const t0 = Math.max(0, t - WIN), parts = [];
    for (let c = 0; c < CH.length; c++) {
      let run = null;
      for (let x = 0; x <= W - 14 - LAB; x += SAMP) {
        const o = cur.f(t0 + x / PX, c, dormiente, occhiAperti);
        const pt = (LAB + x).toFixed(1) + ',' + clamp(yOf(c) - o.v, TOP - 6, H - 24).toFixed(1);
        const p = !!o.p;
        if (!run || run.p !== p) { if (run) { run.pts.push(pt); parts.push(run); } run = { p, pts: [pt] }; }
        else run.pts.push(pt);
      }
      if (run) parts.push(run);
    }
    traces.innerHTML = parts.map((r) => `<polyline class="eeg-tr${r.p ? ' eeg-pat' : ''}" points="${r.pts.join(' ')}"/>`).join('');
    if (cur.flash) {
      const base = Math.floor(t / cur.ciclo) * cur.ciclo, bars = [];
      for (let f = 0; f < 80; f++) {
        const tt = base + cur.flash[0] + f * 0.055;
        if (tt > base + cur.flash[1]) break;
        const x = LAB + (tt - t0) * PX;
        if (x >= LAB && x <= W - 14) bars.push(`<line x1="${x.toFixed(1)}" y1="${TOP - 30}" x2="${x.toFixed(1)}" y2="${TOP - 14}" class="eeg-flash"/>`);
      }
      notes.innerHTML = `<text x="${LAB}" y="${TOP - 34}" class="ny-lab">Stimolazione luminosa intermittente</text>` + bars.join('');
    } else notes.innerHTML = '';
  }

  const l = A.loop((t) => draw(t));
  const speed = A.choices([['reale', 'Tempo reale'], ['lento', 'Rallentato (per contare le onde)']], (id) => { l.speed = id === 'reale' ? 1 : 0.3; }, 'Velocità');
  ctl.append(A.stepBar(l, host), speed);

  function sync() {
    sonnoW.hidden = !cur.sonnoOpt;
    occhiW.hidden = !cur.occhiOpt;
    cond.hidden = !cur.sonnoOpt && !cur.occhiOpt;
    if (!cur.sonnoOpt && sonnoI.checked) { sonnoI.checked = false; dormiente = false; }
    if (!cur.occhiOpt && occhiI.checked) { occhiI.checked = false; occhiAperti = false; }
    A.fill(box, cur.nome, [
      ['Sindrome', cur.sindrome],
      ['Frequenza e morfologia', cur.freq],
      ['Dove si vede', cur.dove],
      ['Che cosa guardare', cur.vedere],
    ], cur.esame);
    draw(l.t);
  }

  A.quiz({
    host: quizHost,
    items: P.filter((p) => p.id !== 'normale').map((p) => [p.id, p.nome]),
    pick: (id) => {
      cur = P.find((p) => p.id === id);
      dormiente = !!cur.sonnoOpt; sonnoI.checked = dormiente;
      occhiAperti = false; occhiI.checked = false;
      sync();
    },
    hide: [tabs, cond, box],
    ask: 'Che pattern EEG è questo? Guarda frequenza, morfologia, topografia e attività di fondo.',
  });
  sync();
})();
