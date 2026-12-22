// "Segnala errore": sotto ogni domanda (e in home, per errori in qualsiasi pagina) chi non è d'accordo
// scrive la correzione e la manda via email al curatore (dal link pubblico il sito non può salvare dati
// di altri). Il riquadro è un elemento a parte, così l'editor del testo non lo salva nella pagina.
(() => {
  const TO = 'neurostudiofed@gmail.com';
  const page = document.title.replace(/ · NeuroStudio$/, '') || 'Home';
  const clip = (s, n) => { s = s.replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) + '…' : s; };

  // subject(where) e context(row, where) danno oggetto e righe iniziali della mail; extra = campo "Dove?" (home).
  function addBox(anchor, { label, ask, extra, subject, context }) {
    const row = document.createElement('div');
    row.className = 'sg';
    row.innerHTML = `<button type="button" class="sg-btn" aria-expanded="false">⚑ ${label}</button>`
      + '<div class="sg-box" hidden>'
      + (extra ? '<label>Dove? Pagina, sezione o numero della domanda<input type="text" class="sg-where"></label>' : '')
      + `<label>${ask}<textarea rows="4"></textarea></label><p class="sg-act"><a class="sg-send btn-sim" target="_blank" rel="noopener">✉ Invia la segnalazione</a>`
      + ' <button type="button" class="sg-copy btn-plain">Copia il testo</button></p>'
      + `<p class="sg-hint">Si apre la tua app di posta con il messaggio già pronto: premi Invia. Se non si apre, copia il testo e mandalo a <strong>${TO}</strong>.</p></div>`;
    anchor.after(row);
    const btn = row.querySelector('.sg-btn'), box = row.querySelector('.sg-box'), ta = row.querySelector('textarea'), send = row.querySelector('.sg-send');
    const where = row.querySelector('.sg-where'), w = () => (where ? where.value.trim() : '');
    const text = () => `${context(row, w())}\n\nCorrezione proposta:\n${ta.value.trim() || '(non scritta)'}`;
    // shortcut: il contesto della mailto è tagliato (~1000 caratteri) perché alcuni client rifiutano link lunghi
    const update = () => { send.href = `mailto:${TO}?subject=${encodeURIComponent(subject(w()))}&body=${encodeURIComponent(text())}`; };
    btn.addEventListener('click', () => {
      box.hidden = !box.hidden;
      btn.setAttribute('aria-expanded', String(!box.hidden));
      if (!box.hidden) { update(); (where || ta).focus(); }
    });
    box.addEventListener('input', update);
    row.querySelector('.sg-copy').addEventListener('click', async (e) => {
      const b = e.currentTarget;
      try { await navigator.clipboard.writeText(`A: ${TO}\n\n${text()}`); b.textContent = 'Copiato ✓'; }
      catch { ta.select(); b.textContent = 'Copia non riuscita: seleziona il testo a mano'; }
      setTimeout(() => { b.textContent = 'Copia il testo'; }, 3000);
    });
  }

  document.querySelectorAll('article p.qhead[id^="q"]').forEach((q) => addBox(q, {
    label: 'Segnala errore',
    ask: 'Cosa non torna? Scrivi la risposta che ritieni giusta e perché (meglio con la fonte).',
    subject: () => `NeuroStudio – errore: ${page}, domanda ${q.id.slice(1)}`,
    context: (row) => {
      let det = row.nextElementSibling, opts = '';
      for (; det && det.tagName !== 'DETAILS' && !det.matches('p.qhead, h2'); det = det.nextElementSibling)
        if (det.tagName === 'UL' || det.tagName === 'OL') opts += [...det.children].map((li) => clip(li.textContent, 120)).join('\n') + '\n';
      const sol = det && det.tagName === 'DETAILS' ? det.cloneNode(true) : null;
      if (sol) sol.querySelectorAll('summary, .st-rate, .xp-note').forEach((n) => n.remove());
      return `Pagina: ${page}\nDomanda ${clip(q.textContent, 400)}\n${opts}\nRisposta del sito: ${sol ? clip(sol.textContent, 600) : '-'}`;
    },
  }));

  // Home: un solo pulsante, nella sezione in fondo «Stampa, legenda e segnalazioni».
  const homeSlot = document.getElementById('sg-home');
  if (homeSlot) addBox(homeSlot, {
    label: 'Segnala un errore nel sito',
    ask: 'Cosa non torna? Scrivi cosa ritieni giusto e perché (meglio con la fonte).',
    extra: true,
    subject: (where) => `NeuroStudio – errore${where ? ': ' + clip(where, 80) : ''}`,
    context: (row, where) => `Dove: ${where || '(non indicato)'}`,
  });
})();
