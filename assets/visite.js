// Accessi al sito (solo dentro claude.ai): chi apre il sito annota la propria visita in `visite/<id>`
// (se il suo livello di condivisione gli permette di scrivere); il proprietario vede i dati in visite.html
// e annota anche chi vede collegato in quel momento. Si salvano solo l'id opaco e le date, mai nomi.
(async () => {
  if (!window.claude || !window.claude.use) return; // sito aperto fuori da claude.ai
  const use = (n) => window.claude.use(n).catch(() => null);
  const [user, db, room] = await Promise.all([use('user'), use('db'), use('room')]);
  if (!user) return;
  const owner = await user.isOwner();
  const me = await user.id();
  const d = new Date();
  const TODAY = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const root = document.body.dataset.root || '';

  // Una scrittura al giorno per persona: primo accesso, ultimo accesso, giorni di visita.
  async function note(id) {
    if (!db || !id) return;
    const ref = db.doc(`visite/${id}`);
    try {
      const snap = await ref.get();
      const v = snap.exists ? snap.data() : null;
      if (v && v.ultimo === TODAY) return;
      await ref.set({ primo: (v && v.primo) || TODAY, ultimo: TODAY, giorni: ((v && v.giorni) || 0) + 1 });
    } catch { /* chi è in sola lettura non può scrivere: la visita non viene annotata */ }
  }
  if (!owner) note(me);

  // Presenza: ognuno dice solo in che pagina è.
  if (room) room.presence({ p: document.title.replace(/ · NeuroStudio$/, '') }).catch(() => {});

  if (!owner) return;

  // --- solo proprietario: link nel menu e annotazione di chi è collegato ---
  const nav = document.getElementById('sidebar');
  if (nav) {
    const a = document.createElement('a');
    a.className = 'nav-sim';
    a.href = `${root}visite.html`;
    a.textContent = 'Accessi al sito';
    if (document.body.dataset.page === 'visite.html') a.setAttribute('aria-current', 'page');
    nav.prepend(a);
  }
  const viewers = (peers) => peers.filter((p) => p.kind === 'viewer' && !p.isMe && p.by !== me);
  const ids = (peers) => [...new Set(viewers(peers).filter((p) => p.by).map((p) => p.by))];

  // --- pagina visite.html ---
  const out = document.getElementById('visite-out');
  function renderOnline(peers) {
    const el = document.getElementById('visite-online');
    if (!el) return;
    const v = viewers(peers), n = ids(peers).length + v.filter((p) => !p.by).length;
    const where = v.map((p) => String(p.presence.p || '').slice(0, 80)).filter(Boolean);
    el.textContent = '';
    const strong = document.createElement('strong');
    strong.textContent = String(n);
    el.append(strong, ` ${n === 1 ? 'persona collegata' : 'persone collegate'} adesso, oltre a te.`);
    if (where.length) {
      const ul = document.createElement('ul');
      where.forEach((w) => { const li = document.createElement('li'); li.textContent = w; ul.append(li); });
      el.append(ul);
    }
  }
  if (room) room.onPeers((c) => { ids(c.joined).forEach(note); renderOnline(c.peers); });

  if (!out) return;
  if (!db) { out.innerHTML = '<p>Il registro degli accessi non è disponibile in questa vista.</p>'; return; }
  out.innerHTML = '<p>Caricamento…</p>';
  const timer = setTimeout(() => { out.innerHTML = '<p>Il registro degli accessi non risponde: riprova più tardi.</p>'; }, 10000);
  db.collection('visite').onSnapshot((snap) => {
    clearTimeout(timer);
    const rows = snap.docs.map((x) => x.data()).filter((v) => v && typeof v.ultimo === 'string');
    const days = (iso) => Math.round((new Date(TODAY) - new Date(iso)) / 864e5);
    const n7 = rows.filter((v) => days(v.ultimo) < 7).length, n30 = rows.filter((v) => days(v.ultimo) < 30).length;
    const oggi = rows.filter((v) => v.ultimo === TODAY).length;
    const byDay = {};
    rows.forEach((v) => { if (/^\d{4}-\d\d-\d\d$/.test(v.ultimo)) byDay[v.ultimo] = (byDay[v.ultimo] || 0) + 1; });
    const recent = Object.keys(byDay).sort().reverse().slice(0, 14);
    const media = rows.length ? (rows.reduce((a, v) => a + (+v.giorni || 1), 0) / rows.length).toFixed(1).replace('.', ',') : '0';
    out.innerHTML = `<ul class="visite-num">
<li><strong>${rows.length}</strong><span>persone in totale</span></li>
<li><strong>${oggi}</strong><span>oggi</span></li>
<li><strong>${n7}</strong><span>negli ultimi 7 giorni</span></li>
<li><strong>${n30}</strong><span>negli ultimi 30 giorni</span></li></ul>
${recent.length ? `<h2>Ultimo accesso, per giorno</h2><div class="table-wrap"><table><thead><tr><th scope="col">Giorno</th><th scope="col">Persone</th></tr></thead><tbody>${recent.map((k) => `<tr><td>${k.split('-').reverse().join('/')}</td><td>${byDay[k]}</td></tr>`).join('')}</tbody></table></div>` : '<p>Nessun accesso registrato finora.</p>'}
<p class="sim-note">In media ogni persona è tornata in ${media} giorni diversi.</p>`;
  }, () => { clearTimeout(timer); out.innerHTML = '<p>Non riesco a leggere il registro degli accessi.</p>'; });
})();
