// Base comune delle animazioni: ciclo unico, controlli, tracciato nel tempo. Rispetta "riduci animazioni".
window.NSAnim = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const el = (tag, attrs = {}, text) => { const e = document.createElement(tag); Object.assign(e, attrs); if (text != null) e.textContent = text; return e; };
  const svgEl = (tag, attrs = {}) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
  const svg = (host, W, H, label) => { const s = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'ny-svg', role: 'img', 'aria-label': label }); host.append(s); return s; };

  // Rumore liscio deterministico (somma di sinusoidi non commensurabili), valori circa in [-1, 1].
  const noise = (t, seed = 0) => (Math.sin(1.3 * t + seed) + Math.sin(2.17 * t + 1.7 * seed) * 0.6 + Math.sin(3.71 * t + 2.9 * seed) * 0.35) / 1.95;

  const loops = [];
  let last = null, running = false;
  const frame = (now) => {
    const dt = last == null ? 0 : Math.min(0.05, (now - last) / 1000);
    last = now;
    for (const l of loops) if (!l.paused) { l.t += dt * l.speed; l.draw(l.t, dt * l.speed); }
    requestAnimationFrame(frame);
  };
  // Un'animazione: draw(t, dt) chiamata a ogni fotogramma; parte ferma se l'utente ha chiesto meno movimento.
  const loop = (draw) => { const l = { t: 0, speed: 1, paused: REDUCE, draw }; loops.push(l); draw(0, 0); if (!running) { running = true; requestAnimationFrame(frame); } return l; };

  const slider = (label, min, max, val, step = 0.05) => { const w = el('label', { className: 'ny-ctl' }, label + ' '); const i = el('input', { type: 'range', min, max, step, value: val }); w.append(i); return [w, i]; };
  const select = (label, opts) => { const w = el('label', { className: 'ny-ctl' }, label + ' '); const s = el('select'); opts.forEach(([v, tx]) => s.append(el('option', { value: v }, tx))); w.append(s); return [w, s]; };
  // Gruppo di pulsanti a scelta singola (aria-pressed).
  const choices = (items, onPick, label) => {
    const g = el('div', { className: 'ny-tabs', role: 'group' });
    if (label) g.setAttribute('aria-label', label);
    items.forEach(([id, text], i) => {
      const b = el('button', { type: 'button', className: 'ny-tab' }, text);
      b.dataset.id = id;
      b.setAttribute('aria-pressed', String(i === 0));
      b.addEventListener('click', () => { g.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); onPick(id); });
      g.append(b);
    });
    return g;
  };
  const pauseBtn = (l) => {
    const b = el('button', { type: 'button', className: 'btn-plain' }, l.paused ? 'Avvia' : 'Pausa');
    b.addEventListener('click', () => { l.paused = !l.paused; b.textContent = l.paused ? 'Riprendi' : 'Pausa'; });
    l.btn = b;
    return b;
  };
  // Avanti e indietro di un fotogramma (1/30 s di animazione): pulsanti e frecce ← → dentro 'scope'.
  const stepBar = (l, scope) => {
    // Play/Pausa per l'animazione fluida, accanto ai pulsanti fotogramma per fotogramma
    const play = el('button', { type: 'button', className: 'btn-plain ny-play' });
    const sync = () => { play.textContent = l.paused ? '▶ Play' : '⏸ Pausa'; play.setAttribute('aria-label', l.paused ? 'Avvia l\'animazione' : 'Metti in pausa'); };
    play.addEventListener('click', () => { l.paused = !l.paused; sync(); });
    sync();
    const step = (d) => { l.paused = true; sync(); l.t = Math.max(0, l.t + d); if (d < 0 && l.onBack) l.onBack(); l.draw(l.t, Math.max(d, 0)); };
    const w = el('span', { className: 'ny-step' });
    w.append(play);
    [['◀', -1 / 30, 'Fotogramma precedente (freccia sinistra)'], ['▶', 1 / 30, 'Fotogramma successivo (freccia destra)']].forEach(([tx, d, lab]) => {
      const b = el('button', { type: 'button', className: 'btn-plain' }, tx); b.setAttribute('aria-label', lab); b.title = lab; b.addEventListener('click', () => step(d)); w.append(b);
    });
    if (scope) scope.addEventListener('keydown', (e) => {
      if (!['ArrowLeft', 'ArrowRight'].includes(e.key) || ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
      e.preventDefault(); step(e.key === 'ArrowRight' ? 1 / 30 : -1 / 30);
    });
    return w;
  };
  // Riquadro informativo con la sezione "All'esame" (come descriverlo all'orale).
  const fill = (box, title, rows, esame) => {
    box.replaceChildren(el('h3', {}, title));
    rows.forEach(([k, v]) => { if (!v) return; const p = el('p'); if (k) p.append(el('strong', {}, k + ': ')); p.append(v); box.append(p); });
    if (esame) { const d = el('div', { className: 'ny-esame' }); d.append(el('strong', {}, 'All\'esame: '), esame); box.append(d); }
  };
  // Modalità quiz: nasconde scelta e spiegazione, propone un caso a caso e chiede di riconoscerlo.
  // items: [[id, nome]]; pick(id) imposta il caso; hide: elementi da nascondere durante la domanda.
  const quiz = ({ host, items, pick, hide, ask = 'Che cos\'è?' }) => {
    const start = el('button', { type: 'button', className: 'btn-sim' }, 'Modalità quiz');
    const panel = el('div', { className: 'ny-quizbox', hidden: true });
    const q = el('p', { className: 'ny-ask' }, ask), opts = el('div', { className: 'ny-tabs' }), fb = el('p', { className: 'ny-out' }), score = el('p', { className: 'ny-score' });
    fb.setAttribute('aria-live', 'polite');
    const next = el('button', { type: 'button', className: 'btn-plain' }, 'Nuovo caso'), exit = el('button', { type: 'button', className: 'btn-plain' }, 'Esci dal quiz');
    const row = el('p', { className: 'hero-btns' }); row.append(next, ' ', exit);
    panel.append(q, opts, fb, row, score);
    host.append(start, panel);
    let cur = null, answered = false, ok = 0, tot = 0;
    // gli elementi SVG (per esempio le vie anatomiche) non hanno la proprietà hidden: si usa display
    const setHidden = (on) => hide.forEach((h) => { if (h instanceof SVGElement) h.style.display = on ? 'none' : ''; else h.hidden = on; });
    const newCase = () => {
      let id; do { id = items[Math.floor(Math.random() * items.length)][0]; } while (items.length > 1 && id === cur);
      cur = id; answered = false; pick(id); setHidden(true); fb.textContent = '';
      opts.querySelectorAll('button').forEach((b) => { b.disabled = false; b.className = 'ny-tab'; });
    };
    items.forEach(([id, nome]) => {
      const b = el('button', { type: 'button', className: 'ny-tab' }, nome);
      b.addEventListener('click', () => {
        if (answered) return;
        answered = true; tot++; if (id === cur) ok++;
        opts.querySelectorAll('button').forEach((x, i) => { x.disabled = true; if (items[i][0] === cur) x.classList.add('ny-ok'); });
        if (id !== cur) b.classList.add('ny-no');
        fb.textContent = id === cur ? 'Giusto. La spiegazione è qui sotto.' : `No: era "${items.find((x) => x[0] === cur)[1]}". La spiegazione è qui sotto.`;
        score.textContent = `Punteggio: ${ok} su ${tot}`;
        hide.forEach((h) => { if (h.classList.contains('ny-info')) h.hidden = false; });
      });
      opts.append(b);
    });
    start.addEventListener('click', () => { start.hidden = true; panel.hidden = false; newCase(); });
    next.addEventListener('click', newCase);
    exit.addEventListener('click', () => { panel.hidden = true; start.hidden = false; setHidden(false); });
  };
  const info = (host) => { const d = el('div', { className: 'ny-info' }); d.setAttribute('aria-live', 'polite'); host.append(d); return (title, rows) => {
    d.replaceChildren(el('h3', {}, title));
    rows.forEach(([k, v]) => { const p = el('p'); if (k) p.append(el('strong', {}, k + ': ')); p.append(v); d.append(p); });
  }; };

  // Tracciato scorrevole dentro un svg: serie [{cls, scale}], valori in unità arbitrarie.
  const trace = (s, { x, y, w, h, win = 2, title = '', series }) => {
    s.append(svgEl('rect', { x, y, width: w, height: h, rx: 6, class: 'ny-plot' }), svgEl('line', { x1: x, y1: y + h / 2, x2: x + w, y2: y + h / 2, class: 'ny-zero' }));
    const tt = svgEl('text', { x: x + 8, y: y + 15, class: 'ny-lab' }); tt.textContent = title; s.append(tt);
    const g = svgEl('g', { class: 'ny-traces' }); s.append(g);
    let hist = [];
    return {
      push(t, vals) {
        hist.push({ t, vals });
        while (hist.length && hist[0].t < t - win) hist.shift();
        g.innerHTML = series.map((se, k) => `<polyline class="${se.cls}" points="${hist.map((p) => `${(x + w * (1 - (t - p.t) / win)).toFixed(1)},${clamp(y + h / 2 - p.vals[k] * se.scale, y + 2, y + h - 2).toFixed(1)}`).join(' ')}"/>`).join('');
      },
      reset() { hist = []; },
    };
  };
  return { NS, REDUCE, clamp, el, svgEl, svg, noise, loop, slider, select, choices, pauseBtn, stepBar, fill, quiz, info, trace };
})();
