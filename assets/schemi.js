// Schemi muti: un pulsante nasconde le etichette di uno schema; ogni riquadro si scopre con un clic.
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  document.querySelectorAll('figure.schema').forEach((fig) => {
    const svg = fig.querySelector('svg');
    const texts = [...svg.querySelectorAll('text')];
    if (texts.length < 3) return;
    const bar = document.createElement('p');
    bar.className = 'muto-bar';
    bar.innerHTML = '<button type="button" class="muto-btn" aria-pressed="false">Schema muto</button> <span class="muto-sum" aria-live="polite"></span>';
    fig.append(bar);
    const btn = bar.querySelector('.muto-btn'), sum = bar.querySelector('.muto-sum');
    let boxes = null;

    const update = () => {
      const hidden = texts.filter((t) => t.classList.contains('muto-on')).length;
      sum.textContent = btn.getAttribute('aria-pressed') === 'true'
        ? (hidden ? `${texts.length - hidden}/${texts.length} etichette scoperte: tocca un riquadro per vederla` : 'Tutte scoperte!')
        : 'Nasconde le etichette per ripassare a memoria';
    };
    const reveal = (i) => { texts[i].classList.remove('muto-on'); boxes[i].classList.remove('muto-on'); update(); };

    btn.addEventListener('click', () => {
      const on = btn.getAttribute('aria-pressed') !== 'true';
      if (on && !boxes) {
        // I riquadri si creano solo ora: lo schema deve essere visibile perché getBBox misuri il testo.
        boxes = texts.map((t, i) => {
          const b = t.getBBox(), r = document.createElementNS(NS, 'rect');
          r.setAttribute('x', b.x - 2); r.setAttribute('y', b.y - 1);
          r.setAttribute('width', b.width + 4); r.setAttribute('height', b.height + 2);
          r.setAttribute('rx', 3);
          if (t.getAttribute('transform')) r.setAttribute('transform', t.getAttribute('transform'));
          r.setAttribute('class', 'muto-box');
          r.setAttribute('tabindex', '0');
          r.setAttribute('role', 'button');
          r.setAttribute('aria-label', 'Etichetta nascosta: premi per scoprirla');
          r.addEventListener('click', () => reveal(i));
          r.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); reveal(i); } });
          t.parentNode.insertBefore(r, t.nextSibling);
          return r;
        });
      }
      btn.setAttribute('aria-pressed', on);
      btn.textContent = on ? 'Mostra tutte le etichette' : 'Schema muto';
      fig.classList.toggle('muto', on);
      texts.forEach((t, i) => { t.classList.toggle('muto-on', on); boxes[i].classList.toggle('muto-on', on); });
      update();
    });
    update();
  });
})();

// Concetti chiesti allo scritto: con un solo quesito il link porta lì; con più quesiti apre l'elenco.
(() => {
  const close = () => document.querySelectorAll('.qref-pop').forEach((x) => x.remove());
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  document.addEventListener('click', (e) => {
    if (e.target.closest('.qref-pop')) return;
    close();
    const a = e.target.closest('a.qref');
    if (!a) return;
    const list = a.dataset.q.split(' ');
    if (list.length < 2) return;
    e.preventDefault();
    const root = document.body.dataset.root || '';
    const title = (u) => ((window.SEARCH || []).find((x) => x.u === u) || {}).t || u;
    const pop = document.createElement('div');
    pop.className = 'qref-pop';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', 'Quesiti degli scritti');
    const p = document.createElement('p');
    p.textContent = `Chiesto allo scritto in ${list.length} quesiti:`;
    const ul = document.createElement('ul');
    for (const u of list) {
      const li = document.createElement('li'), l = document.createElement('a');
      l.href = root + u;
      l.textContent = title(u);
      li.append(l);
      ul.append(li);
    }
    pop.append(p, ul);
    document.body.append(pop);
    const r = a.getBoundingClientRect();
    pop.style.top = `${r.bottom + window.scrollY + 6}px`;
    pop.style.left = `${Math.max(8, Math.min(r.left + window.scrollX, document.documentElement.clientWidth - pop.offsetWidth - 8))}px`;
    pop.querySelector('a').focus();
  });
})();

// Ritorno alla teoria: chi apre un quesito da un termine sottolineato trova "← Torna a…" che riporta al punto di partenza.
(() => {
  const KEY = 'neurostudio-ritorno';
  let origin = null; // il termine su cui si è cliccato
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a.qref');
    if (a) { origin = a; if (a.dataset.q.split(' ').length > 1) return; }
    const go = a || e.target.closest('.qref-pop a');
    if (!go || !origin) return;
    try {
      sessionStorage.setItem(KEY, JSON.stringify({
        href: `${location.href.split('#')[0]}#${origin.id}`,
        title: document.title.split(' · ')[0],
        to: new URL(go.href, location.href).pathname,
      }));
    } catch { /* storage non disponibile: niente pulsante */ }
  }, true);

  let back = null;
  try { back = JSON.parse(sessionStorage.getItem(KEY)); } catch { /* ignora */ }
  if (back && back.to === location.pathname) {
    const btn = document.createElement('a');
    btn.className = 'back-btn';
    btn.href = back.href;
    btn.textContent = `← Torna a: ${back.title}`;
    document.body.append(btn);
  }
  // Arrivando sul termine, lo si evidenzia per un attimo.
  const t = /^#qr\d+$/.test(location.hash) && document.getElementById(location.hash.slice(1));
  if (t) {
    // Gli altri script aggiungono elementi in pagina dopo il caricamento: si riporta il termine al centro.
    const show = () => t.scrollIntoView({ block: 'center', behavior: 'instant' });
    show(); setTimeout(show, 150); setTimeout(show, 600);
    t.classList.add('qref-flash'); setTimeout(() => t.classList.remove('qref-flash'), 2500);
  }
})();

// Dalla teoria alla scheda Professori ed E.O.: visibile 5 secondi, poi sparisce (ricompare passandoci sopra o con il Tab).
(() => {
  if (!/^(neurologia|psichiatria)\//.test(document.body.dataset.page || '')) return;
  const btn = document.createElement('a');
  btn.className = 'eo-btn';
  btn.href = `${document.body.dataset.root || ''}professori-eo.html`;
  btn.textContent = 'Professori ed E.O. →';
  document.body.append(btn);
  setTimeout(() => btn.classList.add('eo-btn-hide'), 5000);
})();
