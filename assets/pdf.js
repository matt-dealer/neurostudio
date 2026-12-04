// Scaricare i PDF dentro un artifact di claude.ai: il riquadro è in sandbox, senza permesso di
// scaricare né di aprire schede, quindi un link diretto al PDF non funziona (da telefono la pagina
// sembra ricaricarsi all'infinito). Qui il file viene preso con fetch e consegnato al visitatore
// dalla capacità "downloads", che mostra la conferma di salvataggio. Fuori da claude.ai il link resta normale.
(() => {
  const links = [...document.querySelectorAll('a[href$=".pdf"]')].filter((a) => !/^https?:/i.test(a.getAttribute('href')));
  if (!links.length) return;

  let downloads; // null = non disponibile, undefined = non ancora chiesto
  const nome = (a) => a.getAttribute('download') || a.getAttribute('href').split('/').pop();

  // Messaggio accanto al link, al posto di un alert.
  const avvisa = (a, testo, errore) => {
    let p = a.parentNode.querySelector('.pdf-msg');
    if (!p) { p = document.createElement('span'); p.className = 'pdf-msg'; p.setAttribute('aria-live', 'polite'); a.parentNode.append(p); }
    p.textContent = testo ? ' ' + testo : '';
    p.classList.toggle('pdf-err', !!errore);
  };

  for (const a of links) {
    a.addEventListener('click', async (e) => {
      if (!window.claude?.use) return; // sito aperto fuori da claude.ai: il browser scarica da solo
      e.preventDefault();
      if (a.dataset.inCorso) return;
      if (downloads === undefined) downloads = await window.claude.use('downloads').catch(() => null);
      if (!downloads) {
        avvisa(a, 'Download non disponibile qui: apri la versione da stampare e usa Stampa → Salva come PDF.', true);
        return;
      }
      a.dataset.inCorso = '1';
      const testo = a.textContent;
      a.textContent = 'Preparo…';
      avvisa(a, '');
      try {
        const r = await fetch(a.href);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        await downloads.save({ filename: nome(a), data: await r.blob() });
        avvisa(a, 'Salvato.');
      } catch (err) {
        const code = err && err.code;
        if (code === 'declined') avvisa(a, '');
        else if (code === 'rate_limited') avvisa(a, 'Un attimo e riprova.', true);
        else if (code === 'too_large') avvisa(a, 'File troppo grande per questo dispositivo: usa la versione da stampare.', true);
        else avvisa(a, 'Non è riuscito: riprova, oppure usa la versione da stampare.', true);
      } finally {
        a.textContent = testo;
        delete a.dataset.inCorso;
      }
    });
  }
})();
