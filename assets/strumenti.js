// Tabelle di confronto (scelta delle colonne, filtro per materia) e schede farmaci (filtri).
(() => {
  // --- confronti ---
  document.querySelectorAll('.cmp').forEach((sec) => {
    const boxes = [...sec.querySelectorAll('.cmp-pick input')];
    boxes.forEach((cb) => cb.addEventListener('change', () => {
      // Almeno due colonne: con una sola non c'è niente da confrontare.
      if (boxes.filter((b) => b.checked).length < 2) { cb.checked = true; return; }
      const n = +cb.dataset.col + 1; // la prima cella di ogni riga è l'intestazione
      sec.querySelectorAll(`tr > :nth-child(${n})`).forEach((c) => { c.hidden = !cb.checked; });
    }));
  });
  document.querySelectorAll('input[name="cmp-a"]').forEach((r) => r.addEventListener('change', () => {
    document.querySelectorAll('.cmp').forEach((s) => { s.hidden = !!r.value && s.dataset.a !== r.value; });
    document.querySelectorAll('.toc a').forEach((a) => {
      const s = document.querySelector(a.getAttribute('href'));
      if (s) a.parentNode.hidden = s.hidden;
    });
  }));

  // --- farmaci ---
  const q = document.getElementById('drug-q');
  if (!q) return;
  const area = document.getElementById('drug-a'), cls = document.getElementById('drug-c'), count = document.getElementById('drug-n');
  const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const cards = [...document.querySelectorAll('.drug')].map((el) => ({ el, txt: norm(el.textContent), sec: el.closest('.drug-cls') }));
  function apply() {
    const words = norm(q.value).split(/\s+/).filter(Boolean);
    let n = 0;
    for (const c of cards) {
      const show = (!area.value || c.el.dataset.a.includes(area.value)) && (!cls.value || c.sec.id === cls.value) && words.every((w) => c.txt.includes(w));
      c.el.hidden = !show;
      if (show) n++;
    }
    document.querySelectorAll('.drug-cls').forEach((s) => { s.hidden = !s.querySelector('.drug:not([hidden])'); });
    count.textContent = `${n} schede`;
  }
  [q, area, cls].forEach((el) => el.addEventListener('input', apply));
  apply();
})();
