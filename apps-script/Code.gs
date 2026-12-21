/**
 * Fitness Center – collegamento tra il Google Sheet, l'app dell'iscritto e la pagina del trainer.
 *
 * Dove va: nel Google Sheet, menu Estensioni › Apps Script. Sostituisci tutto il contenuto con questo file.
 * Come si usa: segui LEGGIMI.md (prepara il foglio, imposta la password, pubblica come applicazione web).
 *
 * Il foglio ha sei schede:
 *   Iscritti  – un iscritto per riga: codice, anagrafica, abbonamento, certificato medico
 *   Piani     – una riga per scheda (versione): iscritto, trainer, dal, stato attiva/archiviata, esercizi in formato dati.
 *               Una riga per scheda regge migliaia di iscritti: salvare una scheda tocca solo la sua riga.
 *   Schede    – formato della prima versione (una riga per esercizio): viene letto solo per le schede non ancora risalvate
 *   Allenamenti – scritto dall'app: una riga per allenamento, con serie, chili e ripetizioni
 *   Feedback  – scritto dall'app: faccine e note per serie, giro e allenamento
 *   Ingressi  – una riga per ogni entrata in palestra (app, reception o tornello)
 *   Pagamenti – quote incassate
 *   Attrezzi  – elenco degli attrezzi per il menu a tendina
 *   Trainer   – gli allenatori: nome, PIN personale per entrare nel gestionale, ruolo (titolare o allenatore), attivo
 *
 * Le date nuove sono scritte come testo AAAA-MM-GG (si ordinano bene e non cambiano con il formato del foglio).
 * Se scrivi a mano una data come 31/12/2026 viene letta lo stesso.
 */

const HEAD = ['Giorno', 'Titolo giorno', 'Circuito', 'Esercizio', 'Serie / giri', 'Ripetizioni', 'Recupero (s)', 'Kg', 'Attrezzo',
  'Timer tenuta (s)', 'Per lato', 'Tempo esecuzione', 'Dettaglio', 'Nota del trainer', 'Muscoli'];
const T_PIANI = 'Piani', T_ALLEN = 'Allenamenti';
const H_PIANI = ['ID', 'Iscritto', 'Nome', 'Trainer', 'Dal', 'Fino al', 'Stato', 'Giorni', 'Esercizi', 'Aggiornata', 'Scheda (dati)', 'Creata da', 'Modificata da'];
/* Schede pronte: modelli condivisi tra gli allenatori */
const T_MODELLI = 'Modelli';
const H_MODELLI = ['ID', 'Nome', 'Fatto da', 'Aggiornato', 'Giorni', 'Esercizi', 'Scheda (dati)'];
const T_TRAINER = 'Trainer';
const H_TRAINER = ['Nome', 'PIN', 'Ruolo', 'Attivo', 'Note'];
const RUOLI = ['allenatore', 'titolare'];
const PIN_TENTATIVI = 10; // PIN sbagliati (da chiunque) prima di bloccare i PIN per 15 minuti: la password del titolare funziona sempre
const H_ALLEN = ['ID', 'Iscritto', 'Nome', 'Data', 'Giorno', 'Titolo', 'Scheda dal', 'Minuti', 'Serie', 'Dati'];
const T_ISCRITTI = 'Iscritti', T_SCHEDE = 'Schede', T_FEEDBACK = 'Feedback', T_ATTREZZI = 'Attrezzi', T_INGRESSI = 'Ingressi', T_PAGAMENTI = 'Pagamenti';
/* Le prime 7 colonne sono quelle della prima versione: le nuove si aggiungono a destra, così i fogli già in uso restano validi */
const H_ISCRITTI = ['Codice', 'Nome', 'Scheda dal', 'Messaggio del trainer', 'Data messaggio', 'Attivo', 'Aggiornata il',
  'Telefono', 'Email', 'Data di nascita', 'Abbonamento', 'Inizio abbonamento', 'Fine abbonamento', 'Certificato', 'Scadenza certificato', 'Note', 'Trainer'];
const P_FIELDS = ['phone', 'email', 'birth', 'plan', 'planFrom', 'planTo', 'cert', 'certTo', 'notes', 'trainer']; // colonne 8-17
const P_DATES = { birth: 1, planFrom: 1, planTo: 1, certTo: 1 };
const H_INGRESSI = ['Data', 'Iscritto', 'Nome', 'Entrata', 'Uscita', 'Origine'];
const H_PAGAMENTI = ['Data', 'Iscritto', 'Nome', 'Importo', 'Causale', 'Metodo', 'Note', 'Registrato'];
const T_LEZIONI = 'Lezioni', T_PRENOT = 'Prenotazioni';
/* Tentativi di ingresso non riusciti (dall'app o dal tornello): la reception li fa entrare o li annulla */
const T_TENT = 'Tentativi';
/* Pianta della palestra disegnata nel gestionale: una riga per salvataggio, vale l'ultima */
const T_MAPPA = 'Mappa';
const H_MAPPA = ['Salvata', 'Da', 'Dati'];
const H_TENT = ['Data', 'Ora', 'Iscritto', 'Nome', 'Motivo', 'Origine', 'Stato', 'Gestito da', 'Ora gestione'];
const TENT_APERTO = 'Da gestire';
/* Orario settimanale: una riga per ogni fascia della sala o corso. Giorni: "Lun-Ven", "Lun, Mer, Ven", "Sab" o "Tutti" */
const H_LEZIONI = ['Giorni', 'Inizio', 'Fine', 'Nome', 'Tipo', 'Posti', 'Sala', 'Istruttore', 'Attiva'];
const H_PRENOT = ['Data', 'Inizio', 'Lezione', 'Iscritto', 'Nome', 'Stato', 'Creata'];
const PRENOTA_GIORNI = 7; // quanti giorni avanti si può prenotare
const ABBONAMENTI = ['Mensile', 'Trimestrale', 'Semestrale', 'Annuale', 'Ingresso singolo', '10 ingressi', 'Prova'];
const DENTRO_MAX_MIN = 240; // senza uscita registrata, dopo 4 ore l'iscritto non risulta più in palestra
const AVVISO_GIORNI = 14;   // scadenze mostrate in anticipo
const H_SCHEDE = ['Iscritto'].concat(HEAD);
const H_FEEDBACK = ['Ricevuto', 'Iscritto', 'Nome', 'Data', 'Giorno', 'Esercizio', 'Serie / giro', 'Voto', 'Nota', 'ID'];
const VOTI = ['Male', 'Così così', 'Bene'];
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const ATTREZZI = [
  ['Panca regolabile 1', 'Pesi liberi'], ['Panca regolabile 2', 'Pesi liberi'], ['Panca piana 3', 'Pesi liberi'],
  ['Rastrelliera manubri', 'Pesi liberi'], ['Multipower', 'Pesi liberi'], ['Pedana bilancieri e Q-bar', 'Pesi liberi'],
  ['T-bar row', 'Pesi liberi'], ['Leg extension', 'Macchine'], ['Leg curl', 'Macchine'], ['Belt squat', 'Macchine'],
  ['Hack squat', 'Macchine'], ['Chest press', 'Macchine'], ['Adduttori', 'Macchine'], ['Crunch machine', 'Macchine'],
  ['Curl machine', 'Macchine'], ['Panca lombari', 'Macchine'], ['Calf in piedi', 'Macchine'], ['Stazione cavi 1', 'Cavi e trazioni'],
  ['Stazione cavi 2', 'Cavi e trazioni'], ['Pulley', 'Cavi e trazioni'], ['Parallele dip', 'Cavi e trazioni'],
  ['Sbarra trazioni', 'Cavi e trazioni'], ['Area tappetini', 'Tappetini']
];

/* ---------------- Menu nel foglio ---------------- */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Fitness Center')
    .addItem('1 · Prepara il foglio', 'prepara')
    .addItem('2 · Imposta la password del titolare', 'impostaPassword')
    .addItem('3 · Nuovo allenatore (crea il PIN)', 'nuovoAllenatoreMenu')
    .addSeparator()
    .addItem('Nuovo iscritto', 'nuovoIscrittoMenu')
    .addSeparator()
    .addItem('Crea account demo', 'creaDemoMenu')
    .addItem('Riempi la palestra adesso (demo)', 'demoAdessoMenu')
    .addItem('Elimina account demo', 'eliminaDemoMenu')
    .addToUi();
}

function prepara() {
  const isc = tab_(T_ISCRITTI, H_ISCRITTI);
  const sch = tab_(T_SCHEDE, H_SCHEDE);
  tab_(T_FEEDBACK, H_FEEDBACK);
  [[T_PIANI, H_PIANI], [T_ALLEN, H_ALLEN]].forEach(([n, h]) => { const t = tab_(n, h); t.getRange(1, 1, t.getMaxRows(), h.length).setNumberFormat('@'); });
  const ing = tab_(T_INGRESSI, H_INGRESSI);
  const pag = tab_(T_PAGAMENTI, H_PAGAMENTI);
  ing.getRange(1, 1, ing.getMaxRows(), H_INGRESSI.length).setNumberFormat('@');
  pag.getRange(1, 1, pag.getMaxRows(), H_PAGAMENTI.length).setNumberFormat('@');
  trainerTab_();
  const att = tab_(T_ATTREZZI, ['Attrezzo', 'Zona']);
  if (att.getLastRow() < 2) att.getRange(2, 1, ATTREZZI.length, 2).setValues(ATTREZZI);
  // Testo semplice: così "6/8" non diventa una data e "2+1" non diventa un numero
  sch.getRange(1, 1, sch.getMaxRows(), H_SCHEDE.length).setNumberFormat('@');
  isc.getRange(1, 1, isc.getMaxRows(), H_ISCRITTI.length).setNumberFormat('@');
  const eqCol = H_SCHEDE.indexOf('Attrezzo') + 1;
  const rule = SpreadsheetApp.newDataValidation().requireValueInRange(att.getRange('A2:A200'), true).setAllowInvalid(true).build();
  sch.getRange(2, eqCol, Math.max(1, sch.getMaxRows() - 1), 1).setDataValidation(rule);
  const ss = SpreadsheetApp.getActive();
  ['Foglio1', 'Sheet1'].forEach(n => { const s = ss.getSheetByName(n); if (s && s.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(s); });
  SpreadsheetApp.getUi().alert('Foglio pronto. Ora imposta la password del titolare dal menu Fitness Center, poi crea gli allenatori (voce 3).');
}

function impostaPassword() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Password del titolare', 'Scegli una password (almeno 8 caratteri). Serve al titolare per entrare nel gestionale: vede tutto, pagamenti e allenatori compresi.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const pw = r.getResponseText().trim();
  if (pw.length < 8) { ui.alert('Troppo corta: usa almeno 8 caratteri.'); return; }
  PropertiesService.getScriptProperties().setProperty('TRAINER_PW', pw);
  ui.alert('Password salvata.');
}

function nuovoAllenatoreMenu() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Nuovo allenatore', 'Nome (come vuoi che compaia nelle schede, es. Adriano):', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK || !r.getResponseText().trim()) return;
  try {
    const t = saveTrainer_({ name: r.getResponseText(), role: 'allenatore', active: true, newPin: true });
    ui.alert('PIN di ' + t.name + ': ' + t.pin + '\n\nLo usa per entrare nel gestionale. Lo trovi anche nel foglio Trainer.');
  } catch (e) { ui.alert(e.message); }
}

function nuovoIscrittoMenu() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Nuovo iscritto', 'Nome e cognome:', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK || !r.getResponseText().trim()) return;
  const out = addMember_(r.getResponseText(), '');
  ui.alert('Codice di ' + r.getResponseText().trim() + ': ' + out.code + '\n\nL\'iscritto lo inserisce nell\'app (schermata Oggi).');
}

/* ---------------- Web app ---------------- */

function doGet() {
  return json_({ ok: true, app: 'Fitness Center', info: 'Collegamento attivo.' });
}

function doPost(e) {
  let out;
  try {
    const q = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    out = route_(q);
  } catch (err) {
    out = { ok: false, error: String((err && err.message) || err) };
  }
  return json_(out);
}

function route_(q) {
  // Iscritto: basta il codice
  if (q.a === 'plan') return plan_(q.code);
  if (q.a === 'feedback') return saveFeedback_(q.code, q.items);
  if (q.a === 'checkin') return checkin_(q.code, 'app', false);
  if (q.a === 'checkout') return checkout_(q.code);
  if (q.a === 'log') return saveLog_(q.code, q.sessions);
  if (q.a === 'lezioni') return lezioni_(q.code);
  if (q.a === 'prenota') return prenota_(q.code, q.date, q.start, q.name);
  if (q.a === 'disdici') return disdici_(q.code, q.date, q.start, q.name);
  if (q.a === 'crowd') return crowd_(q.code);
  // Gestionale: password del titolare oppure PIN dell'allenatore
  const me = auth_(q.pw);
  const boss = () => { if (me.role !== 'titolare') throw new Error('Solo il titolare può farlo'); };
  switch (q.a) {
    case 'login': return { ok: true, me: me };
    case 'members': return Object.assign(members_(), { me: me });
    case 'member': return member_(q.code, q.days, me);
    case 'save': return saveMember_(q, me);
    case 'add': return addMember_(q.name, q.copyFrom, clean_(q.trainer, 60) || (me.role === 'allenatore' ? me.name : ''), me.name);
    case 'trainers': boss(); trainerTab_(); return { ok: true, list: trainers_(true) };
    case 'trainerSave': boss(); saveTrainer_(q); return { ok: true, list: trainers_(true) };
    case 'feedbackAll': return { ok: true, feedback: feedbackList_(null, q.days || 14) };
    case 'profile': return saveProfile_(q);
    case 'dashboard': { const d = dashboard_(); if (me.role !== 'titolare') d.cashMonth = null; return d; }
    case 'ingressi': return { ok: true, list: ingressi_(null, q.days || 7) };
    case 'checkinDesk': return checkin_(q.code, 'reception', !!q.force, me.name);
    case 'tentativi': return { ok: true, list: tentativi_(q.days || 1) };
    case 'tentOk': return tentOk_(q.row, q.code, me.name);
    case 'tentNo': return tentNo_(q.row, q.code, me.name);
    case 'coach': return coach_(me.role === 'titolare' ? clean_(q.trainer, 60) : me.name, q.weeks);
    case 'checkoutDesk': return checkout_(q.code);
    case 'pay': boss(); return pay_(q);
    case 'payments': boss(); return { ok: true, list: payments_(q.code, q.days || 400) };
    case 'version': return { ok: true, rows: versionRows_(q.code, q.id) };
    case 'logs': return { ok: true, sessions: logList_(q.code, q.days || 180) };
    case 'models': return { ok: true, list: models_(), used: usedEx_() };
    case 'modelSave': return modelSave_(q, me);
    case 'modelDel': return modelDel_(q.id, me);
    case 'map': return { ok: true, map: mapGet_(), use: mapUse_() };
    case 'mapSave': boss(); return mapSave_(q.map, me.name);
  }
  throw new Error('Azione sconosciuta');
}

/* ---------------- Iscritto ---------------- */

function plan_(code) {
  const m = findMember_(code);
  if (!m || !m.active) throw new Error('Codice non valido: chiedi al trainer');
  const visits = ingressi_(m.code, 120);
  const vers = versions_(m.code);
  const prev = vers.filter(x => x.state !== 'attiva')[0];
  return { ok: true, name: m.name, since: m.since, msg: m.msg, msgWhen: m.msgWhen, trainer: m.trainer, rows: planRows_(m.code),
    status: status_(m), pay: lastPay_(m.code), map: mapGet_(), inside: insideOf_(visits), visits: visits.map(v => ({ date: v.date, in: v.in, out: v.out })), today: today_(),
    history: vers.map(versionMeta_), prevRows: prev ? prev.rows() : [], log: logList_(m.code, 200) };
}

/* ---------------- Ingressi ---------------- */

/* Entrata: dall'app (swipe), dalla reception o, domani, dal tornello. Controlla iscrizione, abbonamento e certificato. */
function checkin_(code, origin, force, by) {
  const m = findMember_(code);
  const log = origin !== 'reception';
  if (!m) {
    if (log && norm_(code)) tentativo_({ code: norm_(code), name: '' }, 'Codice non riconosciuto', origin);
    throw new Error('Codice non valido: chiedi in reception');
  }
  const st = status_(m);
  if (!force) {
    let no = null;
    if (!m.active) no = { ok: false, refused: 'sospeso', error: 'Iscrizione sospesa: passa in reception' };
    else if (st.plan.state === 'expired') no = { ok: false, refused: 'abbonamento', error: 'Abbonamento scaduto il ' + itDate_(st.plan.to) + ': rinnovalo in reception', status: st };
    else if (st.cert.state === 'expired') no = { ok: false, refused: 'certificato', error: 'Certificato medico scaduto il ' + itDate_(st.cert.to) + ': portane uno nuovo in reception', status: st };
    if (no) {
      if (log) { tentativo_(m, no.error.split(':')[0], origin); no.notified = true; no.error += '. La reception è stata avvisata.'; }
      return no;
    }
  }
  chiudiTentativi_(m.code, origin === 'reception' ? 'Fatto entrare' : 'Entrato', by || (origin === 'reception' ? 'Reception' : ''));
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const open = insideOf_(ingressi_(m.code, 1));
    if (open) return { ok: true, already: true, date: open.date, in: open.in, status: st, warn: warn_(st) };
    const sh = tab_(T_INGRESSI, H_INGRESSI);
    const t = now_();
    sh.getRange(sh.getLastRow() + 1, 1, 1, H_INGRESSI.length).setNumberFormat('@').setValues([[t.date, m.code, m.name, t.time, '', origin]]);
    return { ok: true, date: t.date, in: t.time, status: st, warn: warn_(st) };
  } finally {
    lock.releaseLock();
  }
}

function checkout_(code) {
  const m = findMember_(code);
  if (!m) throw new Error('Codice non valido');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const open = insideOf_(ingressi_(m.code, 1));
    if (!open) return { ok: true, none: true };
    const t = now_();
    tab_(T_INGRESSI, H_INGRESSI).getRange(open.row, 5).setNumberFormat('@').setValue(t.time);
    return { ok: true, date: open.date, in: open.in, out: t.time, minutes: Math.max(0, mins_(t.time) - mins_(open.in)) };
  } finally {
    lock.releaseLock();
  }
}

/* Ingressi degli ultimi giorni (code vuoto = tutti), dal più recente */
function ingressi_(code, days) {
  const sh = tab_(T_INGRESSI, H_INGRESSI);
  const last = sh.getLastRow();
  if (last < 2) return [];
  const from = addDays_(today_(), -(days || 7) + 1);
  const c = norm_(code);
  const out = [];
  sh.getRange(2, 1, last - 1, H_INGRESSI.length).getDisplayValues().forEach((r, i) => {
    const d = isoDate_(r[0]);
    if (!d || d < from || (c && norm_(r[1]) !== c)) return;
    out.push({ row: i + 2, date: d, code: norm_(r[1]), name: String(r[2]), in: hhmm_(r[3]), out: hhmm_(r[4]), origin: String(r[5]) });
  });
  return out.sort((a, b) => (b.date + b.in).localeCompare(a.date + a.in));
}

/* L'ingresso aperto (oggi, senza uscita, da meno di 4 ore), se c'è */
function insideOf_(list) {
  const t = now_();
  return list.find(v => v.date === t.date && !v.out && mins_(t.time) - mins_(v.in) < DENTRO_MAX_MIN && mins_(t.time) >= mins_(v.in)) || null;
}

/* ---------------- Abbonamento e certificato ---------------- */

function status_(m) {
  const td = today_();
  const one = (to, from) => {
    if (!to) return { state: 'none', to: '', from: from || '', days: null };
    const days = diffDays_(td, to);
    return { state: days < 0 ? 'expired' : days <= AVVISO_GIORNI ? 'expiring' : 'ok', to: to, from: from || '', days: days };
  };
  const plan = one(m.planTo, m.planFrom); plan.type = m.plan;
  const cert = one(m.certTo); cert.type = m.cert;
  return { active: m.active, plan: plan, cert: cert };
}

function warn_(st) {
  const w = [];
  if (st.plan.state === 'expiring') w.push('Abbonamento in scadenza ' + (st.plan.days ? 'tra ' + st.plan.days + (st.plan.days === 1 ? ' giorno' : ' giorni') : 'oggi'));
  if (st.cert.state === 'expiring') w.push('Certificato medico in scadenza ' + (st.cert.days ? 'tra ' + st.cert.days + (st.cert.days === 1 ? ' giorno' : ' giorni') : 'oggi'));
  if (st.cert.state === 'none') w.push('Manca il certificato medico: portalo in reception');
  return w;
}

function saveFeedback_(code, items) {
  const m = findMember_(code);
  if (!m || !m.active) throw new Error('Codice non valido');
  if (!Array.isArray(items) || !items.length) return { ok: true, saved: 0 };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = tab_(T_FEEDBACK, H_FEEDBACK);
    sh.getRange(2, 2, Math.max(1, sh.getMaxRows() - 1), H_FEEDBACK.length - 1).setNumberFormat('@');
    const idCol = H_FEEDBACK.length;
    const last = sh.getLastRow();
    const ids = last > 1 ? sh.getRange(2, idCol, last - 1, 1).getValues().map(r => String(r[0])) : [];
    const pos = {};
    ids.forEach((id, i) => { pos[id] = i + 2; });
    const add = [];
    items.slice(0, 200).forEach(it => {
      const id = m.code + '|' + clean_(it.id, 80);
      const v = +it.v;
      const row = [new Date(), m.code, m.name, clean_(it.date, 20), clean_([it.day, it.title].filter(Boolean).join(' · '), 120),
        clean_(it.ex, 120), clean_(it.what, 40), VOTI[v] && it.v !== null && it.v !== '' ? VOTI[v] : '', clean_(it.note, 1000), id];
      if (pos[id]) sh.getRange(pos[id], 1, 1, row.length).setValues([row]);
      else add.push(row);
    });
    if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, add[0].length).setValues(add);
    return { ok: true, saved: items.length };
  } finally {
    lock.releaseLock();
  }
}

/* ---------------- Trainer ---------------- */

/* Chi sta usando il gestionale: il titolare (password lunga) o un allenatore (PIN dal foglio Trainer) */
function auth_(pw) {
  pw = String(pw || '').trim();
  const stored = PropertiesService.getScriptProperties().getProperty('TRAINER_PW');
  if (stored && pw === stored) return { name: 'Titolare', role: 'titolare' };
  const cache = CacheService.getScriptCache();
  const fails = +(cache.get('pinFail') || 0);
  if (/^\d{6}$/.test(pw)) {
    if (fails >= PIN_TENTATIVI) throw new Error('Troppi PIN sbagliati: riprova tra 15 minuti (la password del titolare funziona sempre)');
    const t = trainers_(true).filter(x => x.active && x.pin === pw)[0];
    if (t) return { name: t.name, role: t.role };
  }
  if (!stored && !trainers_(true).some(x => x.pin)) throw new Error('Password del titolare non impostata: nel foglio usa Fitness Center › Imposta la password');
  cache.put('pinFail', String(fails + 1), 900);
  Utilities.sleep(800);
  throw new Error('Password o PIN sbagliato');
}

function trainerTab_() {
  const sh = tab_(T_TRAINER, H_TRAINER);
  sh.getRange(1, 1, sh.getMaxRows(), H_TRAINER.length).setNumberFormat('@');
  // chi è già scritto come trainer negli iscritti entra nell'elenco (senza PIN finché non lo crei)
  const have = {};
  readTrainers_(sh).forEach(t => { have[t.name.toLowerCase()] = 1; });
  const add = [];
  tab_(T_ISCRITTI, H_ISCRITTI).getDataRange().getDisplayValues().slice(1).forEach(r => {
    const n = String(r[16] || '').trim();
    if (n && !have[n.toLowerCase()]) { have[n.toLowerCase()] = 1; add.push([n, '', 'allenatore', 'sì', '']); }
  });
  if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, H_TRAINER.length).setValues(add);
  return sh;
}
function readTrainers_(sh) {
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, H_TRAINER.length).getDisplayValues().map((r, i) => ({
    row: i + 2, name: String(r[0]).trim().replace(/^'/, ''), pin: String(r[1]).replace(/\D/g, ''),
    role: /titolare/i.test(r[2]) ? 'titolare' : 'allenatore', active: !/^no$/i.test(String(r[3]).trim()), note: String(r[4])
  })).filter(t => t.name);
}
/* Elenco degli allenatori; withPin solo per il controllo dell'accesso e per il titolare */
function trainers_(withPin) {
  return readTrainers_(tab_(T_TRAINER, H_TRAINER)).map(t => withPin ? t : { name: t.name, role: t.role, active: t.active });
}
/* Crea o modifica un allenatore: { name, role, active, newPin } */
function saveTrainer_(q) {
  const name = clean_(q.name, 60).replace(/^'/, '');
  if (!name) throw new Error('Scrivi il nome dell\'allenatore');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = trainerTab_();
    const all = readTrainers_(sh);
    const t = all.filter(x => x.name.toLowerCase() === name.toLowerCase())[0];
    const role = RUOLI.indexOf(q.role) >= 0 ? q.role : (t ? t.role : 'allenatore');
    const active = q.active === false ? false : q.active === true ? true : (t ? t.active : true);
    let pin = t ? t.pin : '';
    if (q.newPin || (!pin && !t)) {
      const used = {}; all.forEach(x => { used[x.pin] = 1; });
      do { pin = String(100000 + Math.floor(Math.random() * 900000)); } while (used[pin]);
    }
    const row = [t ? t.name : name, pin, role, active ? 'sì' : 'no', t ? t.note : ''];
    sh.getRange(t ? t.row : sh.getLastRow() + 1, 1, 1, row.length).setNumberFormat('@').setValues([row]);
    return { name: row[0], pin: pin, role: role, active: active };
  } finally {
    lock.releaseLock();
  }
}

function members_() {
  const fb = feedbackList_(null, 60);
  const by = {};
  fb.forEach(f => {
    const o = by[f.code] || (by[f.code] = { lastDate: '', lastVote: null, count14: 0 });
    if (!o.lastDate || f.date > o.lastDate) o.lastDate = f.date;
    if (f.what === 'Allenamento' && f.vote && o.lastVote === null) o.lastVote = VOTI.indexOf(f.vote);
    if (Date.now() - new Date(f.at).getTime() < 14 * 864e5) o.count14++;
  });
  const v = tab_(T_ISCRITTI, H_ISCRITTI).getDataRange().getDisplayValues().slice(1);
  const counts = {}, planOn = {};
  tab_(T_SCHEDE, H_SCHEDE).getDataRange().getDisplayValues().slice(1).forEach(r => { const c = norm_(r[0]); if (c) counts[c] = (counts[c] || 0) + 1; });
  const pi = tab_(T_PIANI, H_PIANI), pl = pi.getLastRow();
  if (pl > 1) pi.getRange(2, 1, pl - 1, 12).getDisplayValues().forEach(r => { if (r[6] === 'attiva') { const c = norm_(r[1]), d = r[0].match(/^(\d{4})(\d{2})(\d{2})/); counts[c] = +r[8] || 0; planOn[c] = { on: d ? d[1] + '-' + d[2] + '-' + d[3] : '', days: +r[7] || 0, by: r[11] || '' }; } });
  const visits = {};
  const ing = ingressi_(null, 30);
  const inside = {};
  ing.forEach(e => { const o = visits[e.code] || (visits[e.code] = { last: '', n30: 0, days: {} }); if (!o.days[e.date]) { o.days[e.date] = 1; o.n30++; } if (!o.last || e.date > o.last) o.last = e.date; });
  Object.keys(visits).forEach(k => { delete visits[k].days; });
  ing.forEach(e => { if (!inside[e.code] && insideOf_([e])) inside[e.code] = e.in; });
  const members = v.filter(r => norm_(r[0])).map((r, i) => {
    const c = norm_(r[0]);
    const m = rowToMember_(r, i + 2);
    return { code: c, name: r[1], since: r[2], active: m.active, updated: r[6], exercises: counts[c] || 0, planOn: planOn[c] || null, fb: by[c] || null,
      phone: m.phone, plan: m.plan, trainer: m.trainer, status: status_(m), visits: visits[c] || { last: '', n30: 0 }, inside: inside[c] || '' };
  });
  const tl = trainers_(false);
  const trainers = tl.filter(t => t.active).map(t => t.name);
  members.forEach(x => { if (x.trainer && trainers.indexOf(x.trainer) < 0) trainers.push(x.trainer); });
  trainers.sort((a, b) => a.localeCompare(b, 'it'));
  const equip = tab_(T_ATTREZZI, ['Attrezzo', 'Zona']).getDataRange().getDisplayValues().slice(1).map(r => r[0]).filter(String);
  return { ok: true, members: members, equip: equip, plans: ABBONAMENTI, trainers: trainers, today: today_() };
}

function member_(code, days, me) {
  const m = findMember_(code);
  if (!m) throw new Error('Iscritto non trovato');
  const visits = ingressi_(m.code, 180);
  return { ok: true, member: m, status: status_(m), rows: planRows_(m.code), feedback: feedbackList_(m.code, days || 60),
    visits: visits, inside: insideOf_(visits), payments: me && me.role !== 'titolare' ? null : payments_(m.code, 730), today: today_(),
    versions: versions_(m.code).map(versionMeta_), log: logList_(m.code, 90) };
}

function saveMember_(q, me) {
  const m = findMember_(q.code);
  if (!m) throw new Error('Iscritto non trovato');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const isc = tab_(T_ISCRITTI, H_ISCRITTI);
    const msg = clean_(q.msg, 600);
    const msgWhen = msg && msg !== m.msg ? oggi_() : (msg ? m.msgWhen : '');
    isc.getRange(m.row, 2, 1, 6).setValues([[clean_(q.name, 80) || m.name, clean_(q.since, 40), msg, msgWhen, q.active === false ? 'no' : 'sì', oggi_()]]);

    const mine = (Array.isArray(q.rows) ? q.rows : []).slice(0, 300).map(r => {
      const row = [];
      for (let i = 0; i < HEAD.length; i++) row.push(clean_(r[i], 600).replace(/^'(?=[=+\-@])/, ''));
      return row;
    }).filter(r => r[3]);
    writeVersion_(m, mine, clean_(q.since, 40), !!q.newVersion, me ? me.name : '');
    return { ok: true, saved: mine.length };
  } finally {
    lock.releaseLock();
  }
}

function addMember_(name, copyFrom, trainer, by) {
  name = clean_(name, 80);
  if (!name) throw new Error('Scrivi il nome');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const isc = tab_(T_ISCRITTI, H_ISCRITTI);
    const used = {};
    isc.getDataRange().getDisplayValues().slice(1).forEach(r => { used[norm_(r[0])] = true; });
    const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    do { code = ''; for (let i = 0; i < 6; i++) code += abc[Math.floor(Math.random() * abc.length)]; } while (used[code]);
    trainer = clean_(trainer, 60);
    const row = [code, name, oggi_(), '', '', 'sì', oggi_()].concat(P_FIELDS.map(k => k === 'trainer' ? trainer : ''));
    isc.getRange(isc.getLastRow() + 1, 1, 1, row.length).setNumberFormat('@').setValues([row]);
    const src = norm_(copyFrom);
    if (src) {
      const rows = planRows_(src);
      if (rows.length) writeVersion_({ code: code, name: name, trainer: trainer }, rows, oggi_(), true, by || '');
    }
    return { ok: true, code: code };
  } finally {
    lock.releaseLock();
  }
}

/* Anagrafica, abbonamento e certificato (colonne 8-16 di Iscritti); il nome e lo stato attivo stanno nelle colonne 2 e 6 */
function saveProfile_(q) {
  const m = findMember_(q.code);
  if (!m) throw new Error('Iscritto non trovato');
  const p = q.profile || {};
  const vals = P_FIELDS.map(k => {
    if (!Object.prototype.hasOwnProperty.call(p, k)) return P_DATES[k] ? m[k] : clean_(m[k], 1000); // campo non inviato: resta com'è
    if (P_DATES[k]) {
      const raw = String(p[k] == null ? '' : p[k]).trim();
      const d = isoDate_(raw);
      if (raw && !d) throw new Error('Data non valida: ' + raw + ' (usa GG/MM/AAAA)');
      return d;
    }
    return clean_(p[k], k === 'notes' ? 1000 : 120);
  });
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const isc = tab_(T_ISCRITTI, H_ISCRITTI);
    isc.getRange(m.row, 8, 1, vals.length).setNumberFormat('@').setValues([vals]);
    const name = clean_(p.name, 80);
    if (name) isc.getRange(m.row, 2).setValue(name);
    if (p.active === true || p.active === false) isc.getRange(m.row, 6).setValue(p.active ? 'sì' : 'no');
    isc.getRange(m.row, 7).setValue(oggi_());
    const m2 = findMember_(m.code);
    if (m2.trainer !== m.trainer) versions_(m.code).filter(v => v.state === 'attiva').forEach(v => tab_(T_PIANI, H_PIANI).getRange(v.row, 4).setValue(m2.trainer));
    return { ok: true, member: m2, status: status_(m2) };
  } finally {
    lock.releaseLock();
  }
}

/* Pagamento: lo registra e, se richiesto, rinnova l'abbonamento */
function pay_(q) {
  const m = findMember_(q.code);
  if (!m) throw new Error('Iscritto non trovato');
  const amount = String(q.amount == null ? '' : q.amount).replace(',', '.').trim();
  if (!amount || isNaN(+amount)) throw new Error('Scrivi l\'importo');
  const date = isoDate_(q.date) || today_();
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = tab_(T_PAGAMENTI, H_PAGAMENTI);
    sh.getRange(sh.getLastRow() + 1, 1, 1, H_PAGAMENTI.length).setNumberFormat('@')
      .setValues([[date, m.code, m.name, (+amount).toFixed(2).replace('.', ','), clean_(q.what, 80), clean_(q.method, 40), clean_(q.note, 300), new Date().toISOString()]]);
    const r = q.renew;
    if (r && isoDate_(r.to)) {
      const isc = tab_(T_ISCRITTI, H_ISCRITTI);
      isc.getRange(m.row, 11, 1, 3).setNumberFormat('@').setValues([[clean_(r.plan, 80) || m.plan, isoDate_(r.from) || date, isoDate_(r.to)]]);
    }
    const m2 = findMember_(m.code);
    return { ok: true, status: status_(m2), payments: payments_(m.code, 730) };
  } finally {
    lock.releaseLock();
  }
}

/* ultimo pagamento dell'iscritto, per il suo profilo nell'app */
function lastPay_(code) {
  const p = payments_(code, 730)[0];
  return p ? { date: p.date, amount: p.amount, what: p.what } : null;
}

function payments_(code, days) {
  const sh = tab_(T_PAGAMENTI, H_PAGAMENTI);
  const last = sh.getLastRow();
  if (last < 2) return [];
  const from = addDays_(today_(), -(days || 365));
  const c = norm_(code);
  return sh.getRange(2, 1, last - 1, H_PAGAMENTI.length).getDisplayValues()
    .map(r => ({ date: isoDate_(r[0]), code: norm_(r[1]), name: String(r[2]), amount: +String(r[3]).replace(/[^\d,.-]/g, '').replace(',', '.') || 0, what: String(r[4]).replace(/^'/, ''), method: String(r[5]), note: String(r[6]).replace(/^'/, '') }))
    .filter(p => p.date && p.date >= from && (!c || p.code === c))
    .sort((a, b) => b.date.localeCompare(a.date));
}

/* Cruscotto della reception */
function dashboard_() {
  const td = today_();
  const v = tab_(T_ISCRITTI, H_ISCRITTI).getDataRange().getDisplayValues().slice(1);
  const all = v.map((r, i) => rowToMember_(r, i + 2)).filter(m => m.code);
  const names = {};
  all.forEach(m => { names[m.code] = m.name; });
  const ing = ingressi_(null, 28);
  const inside = [];
  const seen = {};
  ing.forEach(e => { if (!seen[e.code] && insideOf_([e])) { seen[e.code] = 1; inside.push({ code: e.code, name: names[e.code] || e.name, in: e.in, origin: e.origin }); } });
  const today = ing.filter(e => e.date === td).map(e => ({ code: e.code, name: names[e.code] || e.name, in: e.in, out: e.out, origin: e.origin }));
  // presenze per giorno (iscritti diversi), ultimi 28 giorni
  const perDay = {};
  ing.forEach(e => { (perDay[e.date] = perDay[e.date] || {})[e.code] = 1; });
  const days = [];
  for (let i = 27; i >= 0; i--) { const d = addDays_(td, -i); days.push({ date: d, n: Object.keys(perDay[d] || {}).length }); }
  // per fascia oraria (ingressi degli ultimi 28 giorni)
  const hours = {};
  ing.forEach(e => { const h = +String(e.in).slice(0, 2); if (!isNaN(h)) hours[h] = (hours[h] || 0) + 1; });
  // scadenze
  const due = [];
  all.filter(m => m.active).forEach(m => {
    const st = status_(m);
    if (st.plan.state === 'expired' || st.plan.state === 'expiring') due.push({ code: m.code, name: m.name, what: 'Abbonamento', to: st.plan.to, days: st.plan.days, type: m.plan });
    if (st.cert.state === 'expired' || st.cert.state === 'expiring') due.push({ code: m.code, name: m.name, what: 'Certificato', to: st.cert.to, days: st.cert.days, type: m.cert });
    if (st.cert.state === 'none') due.push({ code: m.code, name: m.name, what: 'Certificato', to: '', days: null, type: 'mancante' });
  });
  due.sort((a, b) => (a.days == null ? -9999 : a.days) - (b.days == null ? -9999 : b.days));
  // iscritti attivi che non vengono da più di 14 giorni
  const lastSeen = {};
  ingressi_(null, 120).forEach(e => { if (!lastSeen[e.code] || e.date > lastSeen[e.code]) lastSeen[e.code] = e.date; });
  const away = all.filter(m => m.active).map(m => ({ code: m.code, name: m.name, last: lastSeen[m.code] || '', days: lastSeen[m.code] ? diffDays_(lastSeen[m.code], td) : null }))
    .filter(x => x.days === null || x.days > 14).sort((a, b) => (b.days == null ? 999 : b.days) - (a.days == null ? 999 : a.days)).slice(0, 30);
  const month = td.slice(0, 7);
  const cash = payments_(null, 62).filter(p => p.date.slice(0, 7) === month).reduce((s, p) => s + p.amount, 0);
  return { ok: true, today: td, now: now_().time, inside: inside, entries: today, days: days, hours: hours, due: due, away: away,
    attempts: tentativi_(1), lessons: prenotOggi_(),
    counts: { members: all.length, active: all.filter(m => m.active).length, planOk: all.filter(m => m.active && status_(m).plan.state !== 'expired' && m.planTo).length },
    cashMonth: Math.round(cash * 100) / 100 };
}

/* ---------------- Schede: una riga per versione ---------------- */

/* Righe della tabella che hanno quel codice nella colonna col (1 = A): usa la ricerca di Google, non legge tutto il foglio */
function rowsFor_(sh, col, code, width) {
  const last = sh.getLastRow();
  if (last < 2 || !code) return [];
  const found = sh.getRange(2, col, last - 1, 1).createTextFinder(code).matchEntireCell(true).findAll();
  return found.map(r => ({ row: r.getRow(), v: sh.getRange(r.getRow(), 1, 1, width).getValues()[0] }));
}

/* Versioni della scheda di un iscritto, dalla più recente */
function versions_(code) {
  code = norm_(code);
  const sh = tab_(T_PIANI, H_PIANI);
  return rowsFor_(sh, 2, code, H_PIANI.length).map(x => {
    const r = x.v;
    return { row: x.row, id: String(r[0]), since: String(r[4]), until: String(r[5]), state: String(r[6]), days: +r[7] || 0, n: +r[8] || 0,
      updated: r[9] instanceof Date ? Utilities.formatDate(r[9], TZ_(), 'yyyy-MM-dd') : String(r[9]), trainer: String(r[3]),
      by: String(r[11] || ''), editBy: String(r[12] || ''),
      rows: () => { try { return JSON.parse(String(r[10] || '[]')); } catch (e) { return []; } } };
  }).sort((a, b) => (b.state === 'attiva') - (a.state === 'attiva') || b.id.localeCompare(a.id));
}
const versionMeta_ = v => ({ id: v.id, since: v.since, until: v.until, state: v.state, days: v.days, n: v.n, updated: v.updated, trainer: v.trainer, by: v.by, editBy: v.editBy });

function planRows_(code) {
  const act = versions_(code).filter(v => v.state === 'attiva')[0];
  return act ? act.rows() : legacyRows_(code);
}
function versionRows_(code, id) {
  const v = versions_(code).filter(x => x.id === String(id))[0];
  if (!v) throw new Error('Scheda non trovata');
  return v.rows();
}
/* Prima versione: una riga per esercizio nella scheda Schede */
function legacyRows_(code) {
  code = norm_(code);
  const sh = tab_(T_SCHEDE, H_SCHEDE);
  return rowsFor_(sh, 1, code, H_SCHEDE.length)
    .map(x => x.v.slice(1, HEAD.length + 1).map(c => String(c).replace(/^'/, '')))
    .filter(r => String(r[3]).trim());
}

/* Salva la scheda: aggiorna la versione attiva, oppure archivia quella e ne crea una nuova (nuova = true) */
function writeVersion_(m, rows, since, nuova, by) {
  const sh = tab_(T_PIANI, H_PIANI);
  const vers = versions_(m.code);
  const act = vers.filter(v => v.state === 'attiva')[0];
  const days = {};
  rows.forEach(r => { days[String(r[0]).trim().toUpperCase() || 'A'] = 1; });
  const data = JSON.stringify(rows);
  if (data.length > 45000) throw new Error('Scheda troppo lunga: dividila in meno esercizi');
  by = clean_(by, 60);
  const meta = [m.name, m.trainer || '', since || (act ? act.since : oggi_()), '', 'attiva', String(Object.keys(days).length), String(rows.length), today_(), data];
  if (act && !nuova) {
    sh.getRange(act.row, 3, 1, meta.length + 2).setNumberFormat('@').setValues([meta.concat([act.by || by, by])]);
  } else {
    if (act) sh.getRange(act.row, 6, 1, 2).setValues([[today_(), 'archiviata']]);
    const id = today_().replace(/-/g, '') + '-' + ('00' + (vers.length + 1)).slice(-3);
    sh.getRange(sh.getLastRow() + 1, 1, 1, H_PIANI.length).setNumberFormat('@').setValues([[id, m.code].concat(meta, [by, by])]);
  }
  // la scheda è passata al formato nuovo: via le righe vecchie (dal basso, così i numeri di riga restano validi)
  const old = tab_(T_SCHEDE, H_SCHEDE);
  rowsFor_(old, 1, m.code, 1).map(x => x.row).sort((a, b) => b - a).forEach(r => old.deleteRow(r));
}

/* ---------------- Schede pronte (modelli) ---------------- */

const planClean_ = rows => (Array.isArray(rows) ? rows : []).slice(0, 300).map(r => {
  const row = [];
  for (let i = 0; i < HEAD.length; i++) row.push(clean_(r[i], 600).replace(/^'(?=[=+\-@])/, ''));
  return row;
}).filter(r => r[3]);

function models_() {
  const sh = tab_(T_MODELLI, H_MODELLI), last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, H_MODELLI.length).getValues().map((r, i) => {
    let rows = []; try { rows = JSON.parse(String(r[6] || '[]')); } catch (e) {}
    return { row: i + 2, id: String(r[0]), name: String(r[1]), by: String(r[2]), updated: isoDate_(r[3]) || String(r[3]), days: +r[4] || 0, n: +r[5] || 0, rows: rows };
  }).filter(x => x.id).sort((a, b) => a.name.localeCompare(b.name, 'it'));
}
/* Un modello lo cambia o lo elimina chi l'ha fatto, oppure il titolare */
function modelMine_(m, me) { if (me.role !== 'titolare' && m.by !== me.name) throw new Error('Questo modello è di ' + m.by + ': salvalo con un altro nome'); }
function modelSave_(q, me) {
  const name = clean_(q.name, 80), rows = planClean_(q.rows);
  if (!name) throw new Error('Scrivi il nome del modello');
  if (!rows.length) throw new Error('Il modello non ha esercizi');
  const data = JSON.stringify(rows);
  if (data.length > 45000) throw new Error('Scheda troppo lunga: dividila in meno esercizi');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = tab_(T_MODELLI, H_MODELLI), old = q.id ? models_().filter(m => m.id === String(q.id))[0] : null, days = {};
    if (old) modelMine_(old, me);
    rows.forEach(r => { days[String(r[0]).trim().toUpperCase() || 'A'] = 1; });
    const id = old ? old.id : 'M' + Date.now().toString(36).toUpperCase();
    const row = [id, name, old ? old.by : me.name, today_(), String(Object.keys(days).length), String(rows.length), data];
    sh.getRange(old ? old.row : sh.getLastRow() + 1, 1, 1, row.length).setNumberFormat('@').setValues([row]);
    return { ok: true, id: id, list: models_() };
  } finally {
    lock.releaseLock();
  }
}
function modelDel_(id, me) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const m = models_().filter(x => x.id === String(id))[0];
    if (!m) throw new Error('Modello non trovato');
    modelMine_(m, me);
    tab_(T_MODELLI, H_MODELLI).deleteRow(m.row);
    return { ok: true, list: models_() };
  } finally {
    lock.releaseLock();
  }
}
/* Esercizi già usati nelle schede attive: [nome, attrezzo, muscoli]. Servono a completare l'elenco quando si compila una scheda */
function usedEx_() {
  const pi = tab_(T_PIANI, H_PIANI), pl = pi.getLastRow(), got = {}, out = [];
  if (pl > 1) pi.getRange(2, 7, pl - 1, 5).getValues().forEach(r => {
    if (String(r[0]) !== 'attiva') return;
    try { JSON.parse(String(r[4] || '[]')).forEach(x => { const n = String(x[3] || '').trim(), k = n.toLowerCase(); if (n && !got[k]) { got[k] = 1; out.push([n, String(x[8] || ''), String(x[14] || '')]); } }); } catch (e) {}
  });
  return out.slice(0, 600);
}

/* ---------------- Allenamenti (registro dell'app) ---------------- */

function saveLog_(code, sessions) {
  const m = findMember_(code);
  if (!m || !m.active) throw new Error('Codice non valido');
  if (!Array.isArray(sessions) || !sessions.length) return { ok: true, saved: 0 };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = tab_(T_ALLEN, H_ALLEN);
    const mine = {};
    rowsFor_(sh, 2, m.code, 1).forEach(x => { mine[String(sh.getRange(x.row, 1).getValue())] = x.row; });
    const add = [];
    sessions.slice(0, 60).forEach(se => {
      const id = m.code + '|' + clean_(se.id, 40);
      const sets = Array.isArray(se.sets) ? se.sets.slice(0, 120) : [];
      const data = JSON.stringify(sets.map(x => ({ k: String(x.k || '').slice(0, 20), ex: String(x.ex || '').slice(0, 80), mus: String(x.mus || '').slice(0, 60),
        kg: x.kg == null ? '' : String(x.kg).slice(0, 8), reps: x.reps == null ? '' : String(x.reps).slice(0, 8),
        v: x.v === 0 || x.v === 1 || x.v === 2 ? x.v : null, t: String(x.t || '').slice(0, 12) })));
      const row = [id, m.code, m.name, isoDate_(se.date), clean_(se.letter, 4), clean_(se.title, 120), clean_(se.since, 40), String(Math.max(0, Math.round(+se.min || 0))), String(sets.length), data];
      if (mine[id]) sh.getRange(mine[id], 1, 1, row.length).setNumberFormat('@').setValues([row]);
      else add.push(row);
    });
    if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, H_ALLEN.length).setNumberFormat('@').setValues(add);
    return { ok: true, saved: sessions.length };
  } finally {
    lock.releaseLock();
  }
}

function logList_(code, days) {
  const from = addDays_(today_(), -(days || 180));
  return rowsFor_(tab_(T_ALLEN, H_ALLEN), 2, norm_(code), H_ALLEN.length).map(x => {
    const r = x.v;
    let sets = [];
    try { sets = JSON.parse(String(r[9] || '[]')); } catch (e) {}
    return { id: String(r[0]).split('|').slice(1).join('|'), date: isoDate_(r[3]), letter: String(r[4]), title: String(r[5]), since: String(r[6]), min: +r[7] || 0, sets: sets };
  }).filter(x => x.date && x.date >= from).sort((a, b) => b.date.localeCompare(a.date));
}

/* ---------------- Tentativi di ingresso ---------------- */

/* Un rifiuto dall'app: una riga per iscritto al giorno (se riprova si aggiorna ora e motivo) */
function tentativo_(m, motivo, origin) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = tab_(T_TENT, H_TENT), t = now_();
    const open = tentList_(sh, 1).filter(x => x.code === m.code && x.state === TENT_APERTO)[0];
    if (open) { sh.getRange(open.row, 2).setNumberFormat('@').setValue(t.time); sh.getRange(open.row, 5).setValue(clean_(motivo, 200)); return; }
    sh.getRange(sh.getLastRow() + 1, 1, 1, H_TENT.length).setNumberFormat('@')
      .setValues([[t.date, t.time, m.code, m.name || '', clean_(motivo, 200), origin || 'app', TENT_APERTO, '', '']]);
  } finally {
    lock.releaseLock();
  }
}
function tentList_(sh, days) {
  const last = sh.getLastRow();
  if (last < 2) return [];
  const from = addDays_(today_(), -(days || 1) + 1);
  return sh.getRange(2, 1, last - 1, H_TENT.length).getDisplayValues().map((r, i) => ({ row: i + 2, date: isoDate_(r[0]), time: hhmm_(r[1]), code: norm_(r[2]), name: String(r[3]),
    reason: String(r[4]), origin: String(r[5]), state: String(r[6]) || TENT_APERTO, by: String(r[7]), at: String(r[8]) })).filter(x => x.date && x.date >= from);
}
/* aperti per primi, poi dal più recente */
function tentativi_(days) {
  return tentList_(tab_(T_TENT, H_TENT), days).sort((a, b) => (b.state === TENT_APERTO) - (a.state === TENT_APERTO) || (b.date + b.time).localeCompare(a.date + a.time)).slice(0, 200);
}
function chiudiTentativi_(code, state, by) {
  const sh = tab_(T_TENT, H_TENT), t = now_();
  tentList_(sh, 1).filter(x => x.code === code && x.state === TENT_APERTO).forEach(x => sh.getRange(x.row, 7, 1, 3).setNumberFormat('@').setValues([[state, by || '', t.time]]));
}
function tentFind_(row, code) {
  const sh = tab_(T_TENT, H_TENT);
  row = +row;
  if (!(row >= 2) || row > sh.getLastRow()) throw new Error('Tentativo non trovato: aggiorna la pagina');
  const r = sh.getRange(row, 1, 1, H_TENT.length).getDisplayValues()[0];
  if (norm_(r[2]) !== norm_(code)) throw new Error('Tentativo non trovato: aggiorna la pagina');
  return { sh: sh, row: row, state: String(r[6]) };
}
/* Fai entrare: registra l'ingresso (anche se scaduto) e chiude il tentativo */
function tentOk_(row, code, by) {
  const x = tentFind_(row, code);
  if (!findMember_(code)) throw new Error('Codice non riconosciuto: cerca l\'iscritto per nome e fallo entrare da lì');
  const r = checkin_(code, 'reception', true, by);
  x.sh.getRange(x.row, 7, 1, 3).setNumberFormat('@').setValues([['Fatto entrare', by, now_().time]]);
  return Object.assign(r, { list: tentativi_(1) });
}
function tentNo_(row, code, by) {
  const x = tentFind_(row, code);
  x.sh.getRange(x.row, 7, 1, 3).setNumberFormat('@').setValues([['Annullato', by, now_().time]]);
  return { ok: true, list: tentativi_(1) };
}

/* ---------------- Allenatore: chi segue, schede, allenamenti, feedback ---------------- */

function coach_(trainer, weeks) {
  weeks = Math.max(4, Math.min(26, +weeks || 8));
  const td = today_(), from = addDays_(td, -weeks * 7 + 1);
  const v = tab_(T_ISCRITTI, H_ISCRITTI).getDataRange().getDisplayValues().slice(1);
  const mem = v.map((r, i) => rowToMember_(r, i + 2)).filter(m => m.code && m.active && (!trainer || m.trainer === trainer));
  const codes = {}; mem.forEach(m => { codes[m.code] = 1; });
  // schede attive
  const plans = {}, pi = tab_(T_PIANI, H_PIANI), pl = pi.getLastRow();
  if (pl > 1) pi.getRange(2, 1, pl - 1, 13).getDisplayValues().forEach(r => { const c = norm_(r[1]);
    if (codes[c] && r[6] === 'attiva') plans[c] = { id: r[0], since: r[4], days: +r[7] || 0, n: +r[8] || 0, updated: isoDate_(r[9]) || String(r[9]), by: r[11] || '', editBy: r[12] || '' }; });
  // allenamenti registrati dall'app
  const ses = {}, al = tab_(T_ALLEN, H_ALLEN), alast = al.getLastRow();
  if (alast > 1) al.getRange(2, 1, alast - 1, 10).getValues().forEach(r => { const c = norm_(r[1]), d = isoDate_(r[3]);
    if (!codes[c] || !d || d < from) return;
    let sets = []; try { sets = JSON.parse(String(r[9] || '[]')); } catch (e) {}
    const f = [0, 0, 0]; sets.forEach(x => { if (x.v === 0 || x.v === 1 || x.v === 2) f[x.v]++; });
    (ses[c] = ses[c] || []).push({ date: d, letter: String(r[4]), min: +r[7] || 0, sets: sets.length, f: f }); });
  // feedback (faccine e note)
  const fb = {};
  feedbackList_(null, weeks * 7).forEach(x => { if (codes[x.code]) (fb[x.code] = fb[x.code] || []).push(x); });
  // presenze
  const vis = {};
  ingressi_(null, weeks * 7).forEach(e => { if (!codes[e.code]) return; const o = vis[e.code] || (vis[e.code] = { last: '', days: {} }); o.days[e.date] = 1; if (e.date > o.last) o.last = e.date; });
  const out = mem.map(m => {
    const st = status_(m), vi = vis[m.code] || { last: '', days: {} };
    return { code: m.code, name: m.name, trainer: m.trainer, plan: plans[m.code] || null, planState: st.plan.state, certState: st.cert.state,
      sessions: (ses[m.code] || []).sort((a, b) => a.date.localeCompare(b.date)), visits: Object.keys(vi.days).sort(), lastVisit: vi.last,
      feedback: (fb[m.code] || []).slice(0, 120) };
  }).sort((a, b) => a.name.localeCompare(b.name, 'it'));
  return { ok: true, trainer: trainer || '', today: td, from: from, weeks: weeks, members: out, trainers: trainers_(false).filter(t => t.active).map(t => t.name) };
}

/* Prenotazioni di oggi per la Home del gestionale */
function prenotOggi_() {
  const t = now_(), wd = new Date(t.date + 'T12:00:00Z').getUTCDay();
  if (tab_(T_LEZIONI, H_LEZIONI).getLastRow() < 2) return [];
  const map = prenotMap_(t.date);
  return orario_().filter(l => l.days.indexOf(wd) >= 0).map(l => {
    const list = map[t.date + '|' + l.start + '|' + l.name.toLowerCase()] || [];
    return { start: l.start, end: l.end, name: l.name, kind: l.kind, cap: l.cap, booked: list.filter(x => x.state === 'ok').length, wait: list.filter(x => x.state === 'attesa').length,
      past: mins_(l.end || l.start) <= mins_(t.time) };
  });
}

/* ---------------- Prenotazioni ---------------- */

const GG_ = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
/* "Lun-Ven", "lun, mer, ven", "Tutti" -> [1,2,3,4,5] (0 = domenica) */
function giorni_(v) {
  const s = String(v || '').toLowerCase().replace(/ì/g, 'i');
  if (!s.trim() || /tutt/.test(s)) return [0, 1, 2, 3, 4, 5, 6];
  const out = [];
  s.split(/[,;/ ]+/).filter(Boolean).forEach(p => {
    const r = p.split('-').map(x => GG_.indexOf(x.trim().slice(0, 3)));
    if (r.length === 2 && r[0] >= 0 && r[1] >= 0) { for (let i = r[0]; ; i = (i + 1) % 7) { out.push(i); if (i === r[1]) break; } }
    else if (r[0] >= 0) out.push(r[0]);
  });
  return out;
}

function lezioniTab_() {
  const sh = tab_(T_LEZIONI, H_LEZIONI);
  if (sh.getLastRow() < 2) {
    // primo avvio: l'orario attuale della palestra, da correggere nel foglio
    const sala = [['07:00', '08:30', 33], ['08:30', '10:00', 27], ['10:30', '12:00', 30], ['12:30', '14:00', 31], ['14:30', '16:00', 27], ['16:30', '18:00', 19]]
      .map(r => ['Lun-Ven', r[0], r[1], 'Sala attrezzi', 'Sala', r[2], 'Sala pesi', '', 'Sì']);
    const corsi = [['09:00', '10:00', 'Pilates mattina', 9], ['15:00', '16:00', 'Functional training', 10], ['18:00', '19:00', 'Wal & Core', 14]]
      .map(r => ['Lun-Ven', r[0], r[1], r[2], 'Corso', r[3], '', '', 'Sì']);
    const rows = sala.concat(corsi);
    sh.getRange(2, 1, rows.length, H_LEZIONI.length).setNumberFormat('@').setValues(rows.map(r => r.map(String)));
  }
  return sh;
}

function orario_() {
  const v = lezioniTab_().getDataRange().getDisplayValues();
  const out = [];
  for (let i = 1; i < v.length; i++) {
    const r = v[i], name = String(r[3]).trim(), start = hhmm_(r[1]);
    if (!name || !start || /^no$/i.test(String(r[8]).trim())) continue;
    out.push({ days: giorni_(r[0]), start: start, end: hhmm_(r[2]), name: name, kind: /sala/i.test(r[4]) ? 'sala' : 'corso',
      cap: Math.max(0, parseInt(r[5], 10) || 0), room: String(r[6]), coach: String(r[7]) });
  }
  return out.sort((a, b) => mins_(a.start) - mins_(b.start));
}

/* Prenotazioni attive da oggi in avanti: { 'data|inizio|nome': [{code, state, row}] } */
function prenotMap_(from) {
  const sh = tab_(T_PRENOT, H_PRENOT), last = sh.getLastRow(), map = {};
  if (last < 2) return map;
  sh.getRange(2, 1, last - 1, 6).getDisplayValues().forEach((r, i) => {
    const date = isoDate_(r[0]);
    if (!date || date < from || /disdett/i.test(r[5])) return;
    const k = date + '|' + hhmm_(r[1]) + '|' + String(r[2]).trim().toLowerCase();
    (map[k] = map[k] || []).push({ code: norm_(r[3]), state: /attesa/i.test(r[5]) ? 'attesa' : 'ok', row: i + 2 });
  });
  return map;
}

function lezioni_(code) {
  const m = findMember_(code);
  if (!m || !m.active) throw new Error('Codice non valido: chiedi al trainer');
  const t = now_(), plan = orario_(), map = prenotMap_(t.date), days = [];
  for (let n = 0; n < PRENOTA_GIORNI; n++) {
    const date = addDays_(t.date, n), wd = new Date(date + 'T12:00:00Z').getUTCDay();
    const slots = plan.filter(l => l.days.indexOf(wd) >= 0 && (n > 0 || mins_(l.start) > mins_(t.time))).map(l => {
      const list = map[date + '|' + l.start + '|' + l.name.toLowerCase()] || [];
      const mine = list.filter(x => x.code === m.code)[0];
      return { start: l.start, end: l.end, name: l.name, kind: l.kind, cap: l.cap, room: l.room, coach: l.coach,
        booked: list.filter(x => x.state === 'ok').length, wait: list.filter(x => x.state === 'attesa').length, mine: mine ? mine.state : '' };
    });
    days.push({ date: date, slots: slots });
  }
  return { ok: true, today: t.date, now: t.time, days: days };
}

function prenota_(code, date, start, name) {
  const m = findMember_(code);
  if (!m || !m.active) throw new Error('Codice non valido: chiedi al trainer');
  const st = status_(m);
  if (st.plan.state === 'expired') return { ok: false, error: 'Abbonamento scaduto: rinnovalo in reception' };
  date = isoDate_(date); start = hhmm_(start); name = clean_(name, 80);
  const t = now_();
  if (!date || date < t.date || diffDays_(t.date, date) >= PRENOTA_GIORNI) return { ok: false, error: 'Data non prenotabile' };
  const wd = new Date(date + 'T12:00:00Z').getUTCDay();
  const l = orario_().filter(x => x.start === start && x.name.toLowerCase() === name.toLowerCase() && x.days.indexOf(wd) >= 0)[0];
  if (!l) return { ok: false, error: 'Questa lezione non c\'è più: aggiorna' };
  if (date === t.date && mins_(start) <= mins_(t.time)) return { ok: false, error: 'È già iniziata' };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const list = prenotMap_(date)[date + '|' + start + '|' + l.name.toLowerCase()] || [];
    if (!list.some(x => x.code === m.code)) {
      const full = l.cap > 0 && list.filter(x => x.state === 'ok').length >= l.cap;
      const sh = tab_(T_PRENOT, H_PRENOT);
      sh.getRange(sh.getLastRow() + 1, 1, 1, H_PRENOT.length).setNumberFormat('@')
        .setValues([[date, start, l.name, m.code, m.name, full ? 'In attesa' : 'Prenotato', t.date + ' ' + t.time]]);
    }
  } finally {
    lock.releaseLock();
  }
  return lezioni_(code);
}

function disdici_(code, date, start, name) {
  const m = findMember_(code);
  if (!m) throw new Error('Codice non valido');
  date = isoDate_(date); start = hhmm_(start); name = clean_(name, 80).toLowerCase();
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const list = prenotMap_(date)[date + '|' + start + '|' + name] || [];
    const mine = list.filter(x => x.code === m.code)[0];
    if (mine) {
      const sh = tab_(T_PRENOT, H_PRENOT);
      sh.getRange(mine.row, 6).setValue('Disdetto');
      // il primo in lista d'attesa prende il posto
      const next = mine.state === 'ok' && list.filter(x => x.state === 'attesa')[0];
      if (next) sh.getRange(next.row, 6).setValue('Prenotato');
    }
  } finally {
    lock.releaseLock();
  }
  return lezioni_(code);
}

/* ---------------- Mappa della palestra ---------------- */

function mapGet_() {
  const sh = tab_(T_MAPPA, H_MAPPA), last = sh.getLastRow();
  if (last < 2) return null;
  try { return JSON.parse(String(sh.getRange(last, 3).getValue() || 'null')); } catch (e) { return null; }
}

/* controlla e pulisce la pianta che arriva dal gestionale */
function mapClean_(L) {
  if (!L || typeof L !== 'object') throw new Error('Pianta non valida');
  const n = v => { const x = Math.round(+v * 10) / 10; if (!isFinite(x) || Math.abs(x) > 5000) throw new Error('Pianta non valida'); return x; };
  const pt = p => [n(p[0]), n(p[1])], seg = w => [n(w[0]), n(w[1]), n(w[2]), n(w[3])];
  const list = (a, max) => (Array.isArray(a) ? a : []).slice(0, max);
  const floor = list(L.floor, 200).map(pt);
  if (floor.length < 3) throw new Error('Il pavimento ha bisogno di almeno 3 punti');
  const ids = {};
  const equip = list(L.equip, 400).map(e => {
    const id = clean_(e.id, 40).replace(/[^a-z0-9-]/gi, '');
    if (!id || ids[id]) return null;
    ids[id] = 1;
    const o = { id: id, name: clean_(e.name, 80) || id, zone: clean_(e.zone, 60) };
    if (e.kind === 'area') o.kind = 'area';
    if (Array.isArray(e.aka)) o.aka = e.aka.slice(0, 10).map(a => clean_(a, 80)).filter(String);
    if (e.x != null && e.x !== '') { o.x = n(e.x); o.y = n(e.y); o.w = Math.max(2, n(e.w)); o.d = Math.max(2, n(e.d)); o.h = Math.max(0, n(e.h || 0)); o.r = n(e.r || 0) % 360; }
    return o;
  }).filter(Boolean);
  return { v: 1, m: +L.m > 0 && +L.m < 10 ? +L.m : 0.05, floor: floor, walls: list(L.walls, 400).map(seg), doors: list(L.doors, 50).map(seg),
    pillars: list(L.pillars, 200).map(c => ({ x: n(c.x), y: n(c.y), w: Math.max(2, n(c.w)), d: Math.max(2, n(c.d)) })),
    zones: list(L.zones, 50).map(z => ({ name: clean_(z.name, 40), x: n(z.x), y: n(z.y) })).filter(z => z.name), equip: equip };
}

function mapSave_(L, by) {
  const map = mapClean_(L), data = JSON.stringify(map);
  if (data.length > 45000) throw new Error('Pianta troppo grande');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = tab_(T_MAPPA, H_MAPPA);
    sh.getRange(sh.getLastRow() + 1, 1, 1, 3).setNumberFormat('@').setValues([[new Date().toISOString(), clean_(by, 60), data]]);
    const extra = sh.getLastRow() - 1 - 30; // tiene gli ultimi 30 salvataggi
    if (extra > 0) sh.deleteRows(2, extra);
    // gli attrezzi nuovi entrano anche nell'elenco Attrezzi (menu a tendina delle schede)
    const att = tab_(T_ATTREZZI, ['Attrezzo', 'Zona']);
    const have = {};
    att.getDataRange().getDisplayValues().slice(1).forEach(r => { have[String(r[0]).trim().toLowerCase()] = 1; });
    const add = map.equip.filter(e => e.kind !== 'area' && !have[e.name.toLowerCase()] && !(e.aka || []).some(a => have[a.toLowerCase()])).map(e => [e.name, e.zone || '']);
    if (add.length) att.getRange(att.getLastRow() + 1, 1, add.length, 2).setValues(add);
    return { ok: true, map: map, added: add.length };
  } finally {
    lock.releaseLock();
  }
}

/* per ogni attrezzo (nome in minuscolo): gli esercizi che lo usano nelle schede attive */
function mapUse_() {
  const use = {};
  const addRow = r => { const eq = String(r[8] || '').trim().toLowerCase(), ex = String(r[3] || '').trim(); if (!eq || !ex) return; const l = use[eq] || (use[eq] = []); if (l.indexOf(ex) < 0) l.push(ex); };
  const pi = tab_(T_PIANI, H_PIANI), pl = pi.getLastRow();
  if (pl > 1) pi.getRange(2, 1, pl - 1, 11).getValues().forEach(r => { if (String(r[6]) !== 'attiva') return; try { JSON.parse(String(r[10] || '[]')).forEach(addRow); } catch (e) {} });
  const sc = tab_(T_SCHEDE, H_SCHEDE), sl = sc.getLastRow();
  if (sl > 1) sc.getRange(2, 2, sl - 1, HEAD.length).getValues().forEach(addRow);
  Object.keys(use).forEach(k => use[k].sort());
  return use;
}

/* ---------------- Affollamento degli attrezzi ---------------- */
/* Chi potrebbe usare i tuoi attrezzi: chi è in sala adesso e chi di solito arriva a quest'ora.
   Per ognuno si stima il giorno della scheda (dalla rotazione A→B→C degli allenamenti segnati; se ha già iniziato oggi, quello)
   e, esercizio per esercizio, quando sarà su ogni attrezzo. All'app arrivano solo fasce anonime: attrezzo, da, a, probabilità. */
const CROWD_WARM = 5, CROWD_CHANGE = 1.5;

function crowd_(code) {
  const me = findMember_(code);
  if (!me || !me.active) throw new Error('Codice non valido');
  const t = now_(), now = mins_(t.time), td = t.date;
  const byCode = {};
  ingressi_('', 29).forEach(v => { if (v.code && v.code !== me.code) (byCode[v.code] = byCode[v.code] || []).push(v); });
  const who = [];
  Object.keys(byCode).forEach(c => {
    const l = byCode[c], open = insideOf_(l);
    if (open) { who.push({ code: c, from: mins_(open.in), p: 1, here: true }); return; }
    if (l.some(v => v.date === td)) return; // è già venuto ed è uscito
    const inWin = v => { const m = mins_(v.in); return m >= now - 20 && m <= now + 60; };
    const past = l.filter(v => v.date < td && inWin(v));
    if (!past.length) return;
    const week = past.filter(v => diffDays_(v.date, td) % 7 === 0).length; // stesso giorno della settimana, ultime 4 settimane
    const days = {}; past.forEach(v => { if (diffDays_(v.date, td) <= 14) days[v.date] = 1; });
    const p = Math.min(0.85, Math.max(week / 4, Object.keys(days).length / 8));
    if (p < 0.2) return;
    const ts = past.map(v => mins_(v.in)).sort((a, b) => a - b);
    who.push({ code: c, from: Math.max(now, ts[Math.floor(ts.length / 2)]), p: p });
  });
  const out = { ok: true, now: now, date: td, here: who.filter(w => w.here).length, coming: Math.round(who.filter(w => !w.here).reduce((a, w) => a + w.p, 0) * 10) / 10, seg: [] };
  if (!who.length) return out;
  const need = {}; who.forEach(w => { need[w.code] = 1; });
  const plans = {}, pi = tab_(T_PIANI, H_PIANI), pl = pi.getLastRow();
  if (pl > 1) pi.getRange(2, 2, pl - 1, 10).getValues().forEach(r => {
    const c = norm_(r[0]); if (!need[c] || String(r[5]) !== 'attiva') return;
    try { plans[c] = JSON.parse(String(r[9] || '[]')); } catch (e) {}
  });
  const logs = {}, al = tab_(T_ALLEN, H_ALLEN), ll = al.getLastRow(), from = addDays_(td, -60);
  if (ll > 1) al.getRange(2, 2, ll - 1, 4).getDisplayValues().forEach(r => {
    const c = norm_(r[0]), d = isoDate_(r[2]);
    if (need[c] && d && d >= from) (logs[c] = logs[c] || []).push({ date: d, letter: String(r[3]).trim().toUpperCase() });
  });
  who.forEach(w => {
    const rows = plans[w.code] || legacyRows_(w.code);
    if (!rows.length) return;
    const g = crowdDays_(rows, logs[w.code], td);
    g.L.forEach((l, i) => {
      const q = w.p * (g.dist[l] || 0);
      if (q < 0.08) return;
      crowdLine_(rows, g.keys[i], w.from).forEach(s => { if (s.b > now) out.seg.push({ e: s.e, a: Math.round(s.a * 10) / 10, b: Math.round(s.b * 10) / 10, p: Math.round(q * 100) / 100 }); });
    });
  });
  out.seg = out.seg.slice(0, 1500);
  return out;
}

/* probabilità di ogni giorno della scheda per oggi */
function crowdDays_(rows, lg, td) {
  const keys = [];
  rows.forEach(r => { const k = String(r[0] || '').trim().toUpperCase() || 'A'; if (String(r[3] || '').trim() && keys.indexOf(k) < 0) keys.push(k); });
  keys.splice(6);
  const L = keys.map((k, i) => String.fromCharCode(65 + i)), n = L.length, dist = {};
  if (!n) return { keys: keys, L: L, dist: dist };
  const seq = (lg || []).filter(x => L.indexOf(x.letter) >= 0).sort((a, b) => a.date.localeCompare(b.date));
  const tdy = seq.filter(x => x.date === td).pop();
  if (tdy) { dist[tdy.letter] = 1; return { keys: keys, L: L, dist: dist }; } // ha già iniziato: si sa
  if (!seq.length) { L.forEach(l => { dist[l] = 1 / n; }); return { keys: keys, L: L, dist: dist }; }
  const idx = x => L.indexOf(x.letter);
  let ok = 0, pairs = 0;
  for (let i = 1; i < seq.length; i++) { pairs++; if (idx(seq[i]) === (idx(seq[i - 1]) + 1) % n) ok++; }
  const c = pairs >= 2 ? Math.max(0.35, ok / pairs) : 0.6;
  L.forEach(l => { dist[l] = (1 - c) / n; });
  dist[L[(idx(seq[seq.length - 1]) + 1) % n]] += c;
  return { keys: keys, L: L, dist: dist };
}

/* quando la persona sarà su ogni attrezzo, in minuti dalla mezzanotte (stessi conti dell'app) */
function crowdLine_(rows, key, start) {
  const day = rows.filter(r => (String(r[0] || '').trim().toUpperCase() || 'A') === key && String(r[3] || '').trim());
  const sets = r => { const m = String(r[4] || '').match(/\d+/); return m ? Math.max(1, Math.min(10, +m[0])) : 3; };
  const out = [];
  let t = start + CROWD_WARM, i = 0;
  while (i < day.length) {
    const c = String(day[i][2] || '').trim(), grp = [day[i++]];
    if (c) while (i < day.length && String(day[i][2] || '').trim() === c) grp.push(day[i++]);
    const rs = secs_(grp[0][6]), rest = rs == null ? (c ? 60 : 90) : rs;
    const dur = (c ? sets(grp[0]) * (grp.reduce((a, r) => a + work_(r), 0) + 20 * (grp.length - 1) + rest) : sets(grp[0]) * (work_(grp[0]) + rest)) - rest;
    const end = t + Math.max(1, dur / 60) + CROWD_CHANGE;
    grp.forEach(r => { const e = String(r[8] || '').trim().toLowerCase(); if (e) out.push({ e: e, a: t, b: end }); });
    t = end;
  }
  return out;
}
/* secondi di lavoro di una serie: tenuta, minuti ("20'"), secondi ("45\""), o ripetizioni × 3,5 s */
function work_(r) {
  const h = secs_(r[9]);
  if (h) return h * (/^(s[iì]|x|1|y|yes|vero|true)$/i.test(String(r[10] || '').trim()) ? 2 : 1);
  const s = String(r[5] || '');
  let m = s.match(/(\d+(?:[.,]\d+)?)\s*(?:'|min)/i);
  if (m) return parseFloat(m[1].replace(',', '.')) * 60;
  m = s.match(/(\d+)\s*(?:"|s\b|sec)/i);
  if (m) return +m[1];
  m = s.match(/\d+/);
  return Math.max(20, Math.min(120, (m ? +m[0] : 12) * 3.5)) * (/\d\s*\+\s*\d/.test(s) ? 2 : 1);
}
function secs_(v) {
  v = String(v == null ? '' : v).trim().replace(',', '.');
  if (!v) return null;
  let m = v.match(/^(\d+):(\d{1,2})$/);
  if (m) return +m[1] * 60 + +m[2];
  m = v.match(/^(\d+(?:\.\d+)?)\s*'\s*(\d+)?/);
  if (m) return Math.round(+m[1] * 60 + (+m[2] || 0));
  const n = parseFloat(v);
  return isNaN(n) ? null : Math.max(0, Math.min(600, Math.round(n)));
}

/* ---------------- Account demo ---------------- */
/* Un iscritto di prova con ogni campo pieno: anagrafica, abbonamento, certificato, due schede (una archiviata),
   10 settimane di allenamenti con i pesi che cambiano, faccine e note, ingressi, pagamenti e una prenotazione.
   Si crea e si elimina dal menu Fitness Center. Il codice resta nelle proprietà dello script (DEMO_CODE). */
const DEMO_NOME = 'Demo Prova';
const APP_URL = 'https://vincenzoquatraro.github.io/fitness-center/';

function creaDemoMenu() {
  const ui = SpreadsheetApp.getUi();
  const out = creaDemo_();
  ui.alert('Account demo pronto: ' + DEMO_NOME + '\n\nCodice: ' + out.code + '\nApp: ' + APP_URL + '?c=' + out.code +
    '\n\nCi sono anche altri ' + out.team.length + ' iscritti demo (Demo Luca, Demo Sara…): 5 sono in sala adesso e 3 arrivano a breve, ' +
    'così in Oggi vedi quanta gente potrebbe esserci sui tuoi attrezzi. Più tardi: Fitness Center › Riempi la palestra adesso (demo).' +
    '\n\nCompaiono anche nel gestionale. Per toglierli tutti: Fitness Center › Elimina account demo.');
}

function eliminaDemoMenu() {
  const n = eliminaDemo_();
  SpreadsheetApp.getUi().alert(n ? 'Account demo eliminato (' + n + ' righe).' : 'Non c\'è nessun account demo.');
}

/* toglie tutte le righe del codice demo, dal basso così i numeri di riga restano validi */
function eliminaDemo_() {
  const props = PropertiesService.getScriptProperties();
  let team = [];
  try { team = JSON.parse(props.getProperty('DEMO_TEAM') || '[]'); } catch (e) {}
  const codes = [norm_(props.getProperty('DEMO_CODE'))].concat(team.map(norm_)).filter(String);
  if (!codes.length) return 0;
  let n = 0;
  codes.forEach(code => [[T_ISCRITTI, H_ISCRITTI, 1], [T_PIANI, H_PIANI, 2], [T_ALLEN, H_ALLEN, 2], [T_FEEDBACK, H_FEEDBACK, 2], [T_INGRESSI, H_INGRESSI, 2],
    [T_PAGAMENTI, H_PAGAMENTI, 2], [T_PRENOT, H_PRENOT, 4], [T_TENT, H_TENT, 3]].forEach(t => {
    const sh = tab_(t[0], t[1]);
    rowsFor_(sh, t[2], code, 1).map(x => x.row).sort((a, b) => b - a).forEach(r => { sh.deleteRow(r); n++; });
  }));
  ['DEMO_CODE', 'DEMO_TEAM'].forEach(k => { if (props.deleteProperty) props.deleteProperty(k); else props.setProperty(k, ''); });
  return n;
}

function creaDemo_() {
  eliminaDemo_();
  const D = DEMO_DATA, td = today_(), ago = n => addDays_(td, -n);
  const trainer = (trainers_(false).filter(t => t.active)[0] || {}).name || '';
  const code = addMember_(DEMO_NOME, '', trainer, 'Demo').code;
  PropertiesService.getScriptProperties().setProperty('DEMO_CODE', code);
  const v1 = ago(86), v2 = ago(40), s1 = itDate_(v1), s2 = itDate_(v2);
  saveProfile_({ code: code, profile: { phone: '333 123 4567', email: 'demo@esempio.it', birth: '1992-05-14', plan: 'Annuale',
    planFrom: ago(200), planTo: addDays_(td, 165), cert: 'Non agonistico', certTo: addDays_(td, 40),
    notes: 'Account di prova: si elimina dal menu Fitness Center › Elimina account demo.', trainer: trainer } });
  const m = findMember_(code);
  tab_(T_ISCRITTI, H_ISCRITTI).getRange(m.row, 3, 1, 3).setNumberFormat('@')
    .setValues([[s2, 'Ottimo lavoro sulla panca: questa settimana prova 2,5 kg in più sulla prima serie.', itDate_(ago(3))]]);

  // due schede: la precedente archiviata e quella attiva
  const ver = (id, since, until, state, rows) => {
    const days = {}; rows.forEach(r => { days[r[0] || 'A'] = 1; });
    return [id, code, DEMO_NOME, trainer, since, until, state, String(Object.keys(days).length), String(rows.length), td, JSON.stringify(rows), 'Demo', 'Demo'];
  };
  const pi = tab_(T_PIANI, H_PIANI);
  pi.getRange(pi.getLastRow() + 1, 1, 2, H_PIANI.length).setNumberFormat('@')
    .setValues([ver(v1.replace(/-/g, '') + '-001', s1, s2, 'archiviata', D.prev), ver(v2.replace(/-/g, '') + '-002', s2, '', 'attiva', D.rows)]);

  // allenamenti, faccine e ingressi
  const NOTE_G = ['Buona energia, panca scorrevole.', 'Un po\' stanco, ho dormito poco.', 'Spalla destra un po\' rigida sulle distensioni.', 'Ottimo allenamento!', ''];
  const NOTE_S = ['Ultima ripetizione aiutata.', 'Peso giusto, la prossima volta salgo.', 'Fastidio al gomito.'];
  const allen = [], fb = [], ing = [];
  D.sess.forEach((s, i) => {
    const date = ago(s[0]), id = date + ':' + s[1], since = s[0] > 40 ? s1 : s2, dayTxt = s[2] + ' · ' + s[3];
    const sets = s[5].map(z => ({ k: z[0], ex: D.ex[z[1]][0], mus: D.ex[z[1]][1], kg: z[2], reps: z[3], v: z[4], t: z[5] }));
    allen.push([code + '|' + id, code, DEMO_NOME, date, s[2], s[3], since, String(s[4]), String(sets.length), JSON.stringify(sets)]);
    const votes = sets.map(x => x.v).filter(v => v === 0 || v === 1 || v === 2);
    const gv = votes.length ? Math.round(votes.reduce((a, b) => a + b, 0) / votes.length) : 2;
    const at = new Date(date + 'T19:' + ('0' + (10 + i % 40)).slice(-2) + ':00');
    fb.push([at, code, DEMO_NOME, date, dayTxt, '', 'Allenamento', VOTI[gv], NOTE_G[i % NOTE_G.length], code + '|' + date + ':' + s[1] + '|G']);
    if (i % 3 === 0 && sets[0]) fb.push([at, code, DEMO_NOME, date, dayTxt, sets[0].ex, 'Serie 3', VOTI[i % 2], NOTE_S[i % NOTE_S.length], code + '|' + date + ':' + s[1] + '|' + s[1] + ':0:n2']);
    ing.push([date, code, DEMO_NOME, '18:' + ('0' + (5 + i % 5 * 9)).slice(-2), '19:' + ('0' + (12 + i % 4 * 11)).slice(-2), i % 6 ? 'app' : 'reception']);
  });
  [4, 11, 25].forEach(n => ing.push([ago(n), code, DEMO_NOME, '07:40', '08:35', 'app'])); // entrate senza allenamento segnato
  const put = (t, h, rows, text) => { if (!rows.length) return; const sh = tab_(t, h), r = sh.getRange(sh.getLastRow() + 1, 1, rows.length, rows[0].length); if (text) r.setNumberFormat('@'); r.setValues(rows); };
  put(T_ALLEN, H_ALLEN, allen, true);
  put(T_FEEDBACK, H_FEEDBACK, fb, false);
  put(T_INGRESSI, H_INGRESSI, ing.sort((a, b) => a[0].localeCompare(b[0])), true);
  put(T_PAGAMENTI, H_PAGAMENTI, [[ago(565), code, DEMO_NOME, '420,00', 'Annuale', 'Bonifico', 'Primo anno', new Date().toISOString()],
    [ago(200), code, DEMO_NOME, '450,00', 'Annuale', 'Carta', 'Rinnovo', new Date().toISOString()]], true);

  // una prenotazione per un corso dei prossimi giorni, se l'orario c'è
  try {
    const slot = [].concat.apply([], lezioni_(code).days.slice(1).map(d => d.slots.filter(x => x.kind === 'corso').map(x => ({ date: d.date, x: x }))))[0];
    if (slot) prenota_(code, slot.date, slot.x.start, slot.x.name);
  } catch (e) {}
  const team = creaTeamDemo_(trainer);
  return { code: code, team: team };
}

/* Altri 10 iscritti demo per provare l'affollamento: schede diverse sugli stessi attrezzi,
   allenamenti a rotazione, orari abituali. Cinque sono in sala adesso, tre arrivano di solito a quest'ora,
   uno viene la mattina e una è già venuta ed è uscita. */
const DEMO_GIORNI = {
  push: ['Petto · Spalle', [['Panca piana', 'Panca piana 3', 4, '6/8', 120], ['Chest press', 'Chest press', 3, '10', 90], ['Croci ai cavi / pec fly', 'Stazione cavi 1', 3, '12', 60], ['Alzate laterali con manubri', 'Rastrelliera manubri', 3, '12', 60], ['Pushdown al cavo', 'Stazione cavi 2', 3, '12', 60]]],
  pull: ['Dorso · Bicipiti', [['Trazioni', 'Sbarra trazioni', 4, '6/8', 120], ['Rematore T-bar', 'T-bar row', 3, '8/10', 90], ['Lat pulldown al cavo', 'Stazione cavi 2', 3, '10', 90], ['Curl con bilanciere', 'Pedana bilancieri e Q-bar', 3, '10', 60], ['Bayesian curl', 'Stazione cavi 1', 3, '12', 60]]],
  legs: ['Gambe', [['Belt squat', 'Belt squat', 4, '8/10', 120], ['Leg extension', 'Leg extension', 3, '12', 60], ['Leg curl', 'Leg curl', 3, '12', 60], ['Hip thrust', 'Panca piana 3', 3, '10', 90], ['Calf in piedi', 'Calf in piedi', 3, '15', 60]]],
  full: ['Total body', [['Squat al multipower', 'Multipower', 4, '8', 120], ['Panca piana', 'Panca piana 3', 3, '10', 90], ['Pec fly', 'Pec fly', 3, '12', 60], ['Rematore T-bar', 'T-bar row', 3, '10', 90], ['Crunch alla macchina', 'Crunch machine', 3, '15', 60]]],
  cardio: ['Cardio · Addome', [['Tapis roulant', 'Tapis roulant 1', 1, "20'", 0], ['Cyclette', 'Bicicletta 1', 1, "15'", 0], ['Crunch alla macchina', 'Crunch machine', 3, '15', 60], ['Plank', 'Area tappetini', 3, '40"', 45]]],
  arms: ['Spalle · Braccia', [['Distensioni 60° con manubri', 'Panca regolabile 2', 3, '8/10', 90], ['Curl su panca 60°', 'Panca regolabile 1', 3, '10', 60], ['Overhead extension al cavo basso', 'Stazione cavi 1', 3, '12', 60], ['Rear delt', 'Stazione cavi 1', 3, '15', 60], ['Dips', 'Parallele dip', 3, 'MAX', 90]]]
};
// nome, giorni della scheda, stato di oggi, minuti rispetto ad adesso (entrata o arrivo abituale), ultimo giorno fatto
const DEMO_TEAM = [
  ['Demo Luca', ['push', 'pull', 'legs'], 'here', -50, 2],
  ['Demo Sara', ['full', 'cardio'], 'here', -35, 1],
  ['Demo Marco', ['pull', 'push', 'legs'], 'here', -20, 0],
  ['Demo Giulia', ['legs', 'arms', 'cardio'], 'here', -10, 2],
  ['Demo Paolo', ['push', 'pull'], 'here', -3, 1],
  ['Demo Elena', ['full', 'arms'], 'coming', 10, 1],
  ['Demo Andrea', ['push', 'legs', 'pull'], 'coming', 20, 2],
  ['Demo Chiara', ['cardio', 'full'], 'coming', 35, 1],
  ['Demo Davide', ['pull', 'legs', 'push'], 'morning', -420, 0],
  ['Demo Marta', ['arms', 'legs'], 'left', -150, 0]
];
const DEMO_VISITE = [2, 4, 7, 9, 11, 14, 16, 18, 21, 23, 25, 28]; // tre volte a settimana, sempre anche lo stesso giorno della settimana

function demoRows_(days) {
  const rows = [];
  days.forEach((k, i) => DEMO_GIORNI[k][1].forEach(x => rows.push([String.fromCharCode(65 + i), DEMO_GIORNI[k][0], '', x[0], String(x[2]), x[3], String(x[4]), '', x[1], '', '', '', '', '', ''])));
  return rows;
}
const hm_ = m => { m = Math.max(0, Math.min(1439, Math.round(m))); return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + m % 60).slice(-2); };

function creaTeamDemo_(trainer) {
  const td = today_(), ago = n => addDays_(td, -n), codes = [], allen = [], pi = [];
  DEMO_TEAM.forEach((p, k) => {
    const code = addMember_(p[0], '', trainer, 'Demo').code;
    codes.push(code);
    saveProfile_({ code: code, profile: { plan: 'Mensile', planFrom: ago(20), planTo: addDays_(td, 10), cert: 'Non agonistico', certTo: addDays_(td, 200),
      notes: 'Iscritto di prova per l\'affollamento: si elimina dal menu Fitness Center › Elimina account demo.', trainer: trainer } });
    const rows = demoRows_(p[1]), n = p[1].length, since = itDate_(ago(30));
    pi.push([td.replace(/-/g, '') + '-' + ('00' + (k + 1)).slice(-3), code, p[0], trainer, since, '', 'attiva', String(n), String(rows.length), td, JSON.stringify(rows), 'Demo', 'Demo']);
    // allenamenti a rotazione: il più recente è il giorno p[4], così oggi tocca al successivo
    DEMO_VISITE.forEach((dd, j) => {
      const d = ((p[4] - j) % n + n) % n, date = ago(dd), L = String.fromCharCode(65 + d);
      const sets = rows.filter(r => r[0] === L).slice(0, 3).map((r, bi) => ({ k: bi + ':n0', ex: r[3], mus: '', kg: '', reps: (String(r[5]).match(/\d+/) || [''])[0], v: 1 + (j + bi) % 2, t: r[5] }));
      allen.push([code + '|' + date + ':' + d, code, p[0], date, L, DEMO_GIORNI[p[1][d]][0], since, String(50 + (j * 7) % 20), String(sets.length), JSON.stringify(sets)]);
    });
  });
  const put = (t, h, rows) => { if (rows.length) tab_(t, h).getRange(tab_(t, h).getLastRow() + 1, 1, rows.length, rows[0].length).setNumberFormat('@').setValues(rows); };
  put(T_PIANI, H_PIANI, pi);
  put(T_ALLEN, H_ALLEN, allen);
  PropertiesService.getScriptProperties().setProperty('DEMO_TEAM', JSON.stringify(codes));
  demoAdesso_();
  return codes;
}

/* rifà gli ingressi dei 10 iscritti demo intorno all'ora attuale (per riprovare l'affollamento più tardi) */
function demoAdesso_() {
  let codes = [];
  try { codes = JSON.parse(PropertiesService.getScriptProperties().getProperty('DEMO_TEAM') || '[]'); } catch (e) {}
  if (!codes.length) return 0;
  const sh = tab_(T_INGRESSI, H_INGRESSI), td = today_(), now = mins_(now_().time), ago = n => addDays_(td, -n), rows = [];
  codes.forEach(c => rowsFor_(sh, 2, c, 1).map(x => x.row).sort((a, b) => b - a).forEach(r => sh.deleteRow(r)));
  codes.forEach((code, k) => {
    const p = DEMO_TEAM[k]; if (!p) return;
    const at = now + p[3];
    DEMO_VISITE.forEach((dd, j) => { const a = at + (j * 7) % 11 - 5; rows.push([ago(dd), code, p[0], hm_(a), hm_(a + 60 + (j * 13) % 25), j % 4 ? 'app' : 'reception']); });
    if (p[2] === 'here') rows.push([td, code, p[0], hm_(at), '', 'app']);
    if (p[2] === 'left') rows.push([td, code, p[0], hm_(at), hm_(at + 70), 'app']);
  });
  rows.sort((a, b) => (a[0] + a[3]).localeCompare(b[0] + b[3]));
  if (rows.length) sh.getRange(sh.getLastRow() + 1, 1, rows.length, H_INGRESSI.length).setNumberFormat('@').setValues(rows);
  return codes.length;
}

function demoAdessoMenu() {
  const n = demoAdesso_();
  SpreadsheetApp.getUi().alert(n ? 'Palestra demo riempita adesso: 5 in sala, 3 in arrivo.' : 'Prima crea gli account demo (Fitness Center › Crea account demo).');
}

/* ---------------- Utilità ---------------- */

function tab_(name, head) {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
    sh.setFrozenRows(1);
  } else {
    // foglio della versione precedente: aggiunge a destra le colonne nuove
    const cur = sh.getRange(1, 1, 1, head.length).getDisplayValues()[0];
    const miss = head.findIndex((h, i) => !String(cur[i] || '').trim());
    if (miss >= 0) sh.getRange(1, miss + 1, 1, head.length - miss).setValues([head.slice(miss)]).setFontWeight('bold');
  }
  return sh;
}

function norm_(c) { return String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }

/* Toglie a capo strani e blocca le formule (= + - @ all'inizio) */
function clean_(v, max) {
  let s = v == null ? '' : String(v).replace(/\r/g, '').trim().slice(0, max || 500);
  if (/^[=+\-@]/.test(s) && !/^-?\d+([.,]\d+)?$/.test(s)) s = "'" + s;
  return s;
}

function oggi_() { const d = new Date(); return d.getDate() + ' ' + MESI[d.getMonth()] + ' ' + d.getFullYear(); }

const TZ_ = () => Session.getScriptTimeZone() || 'Europe/Rome';
function now_() { const d = new Date(); return { date: Utilities.formatDate(d, TZ_(), 'yyyy-MM-dd'), time: Utilities.formatDate(d, TZ_(), 'HH:mm') }; }
function today_() { return now_().date; }
/* Accetta 2026-12-31, 31/12/2026, 31-12-26, 31.12.2026 o una data del foglio; restituisce AAAA-MM-GG oppure '' */
function isoDate_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ_(), 'yyyy-MM-dd');
  const s = String(v == null ? '' : v).trim().replace(/^'/, '');
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return okDate_(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})$/);
  if (m) return okDate_(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2], +m[1]);
  return '';
}
function okDate_(y, mo, d) {
  const t = new Date(Date.UTC(y, mo - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) return '';
  return y + '-' + ('0' + mo).slice(-2) + '-' + ('0' + d).slice(-2);
}
function addDays_(iso, n) { const p = iso.split('-'); const t = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n)); return t.toISOString().slice(0, 10); }
function diffDays_(a, b) { const f = s => { const p = s.split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }; return Math.round((f(b) - f(a)) / 864e5); }
function itDate_(iso) { const p = String(iso).split('-'); return p.length === 3 ? +p[2] + ' ' + MESI[+p[1] - 1] + ' ' + p[0] : iso; }
function hhmm_(v) { const m = String(v || '').match(/(\d{1,2})[:.](\d{2})/); return m ? ('0' + m[1]).slice(-2) + ':' + m[2] : ''; }
function mins_(t) { const m = String(t || '').match(/(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : 0; }

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function findMember_(code) {
  code = norm_(code);
  if (!code) return null;
  const v = tab_(T_ISCRITTI, H_ISCRITTI).getDataRange().getDisplayValues();
  for (let i = 1; i < v.length; i++) {
    if (norm_(v[i][0]) === code) return rowToMember_(v[i], i + 1);
  }
  return null;
}

function rowToMember_(r, row) {
  const g = i => String(r[i] == null ? '' : r[i]).replace(/^'/, '');
  const m = { row: row, code: norm_(r[0]), name: g(1), since: g(2), msg: g(3), msgWhen: g(4), active: !/^no$/i.test(g(5).trim()), updated: g(6) };
  P_FIELDS.forEach((k, j) => { m[k] = P_DATES[k] ? isoDate_(r[7 + j]) : g(7 + j); });
  return m;
}

function feedbackList_(code, days) {
  const sh = tab_(T_FEEDBACK, H_FEEDBACK);
  const last = sh.getLastRow();
  if (last < 2) return [];
  const since = Date.now() - (days || 30) * 864e5;
  const c = norm_(code);
  return sh.getRange(2, 1, last - 1, H_FEEDBACK.length).getValues()
    .filter(r => r[0] instanceof Date && r[0].getTime() >= since && (!c || norm_(r[1]) === c))
    .map(r => ({ at: r[0].toISOString(), code: norm_(r[1]), name: String(r[2]), date: r[3] instanceof Date ? Utilities.formatDate(r[3], Session.getScriptTimeZone(), 'yyyy-MM-dd') : String(r[3]), day: String(r[4]), ex: String(r[5]), what: String(r[6]), vote: String(r[7]), note: String(r[8]).replace(/^'/, '') }))
    .sort((a, b) => (b.date + b.at).localeCompare(a.date + a.at))
    .slice(0, 800);
}

/* dati dell'account demo (generati dalla scheda di esempio dell'app): sedute = [giorni fa, giorno, lettera, titolo, minuti, serie [k, esercizio, kg, rip, voto, obiettivo]] */
const DEMO_DATA = {"rows":[["A","Dorso · Tricipiti · Polpacci","","Stacco con Q-bar","3","6/8","120","","Pedana bilancieri e Q-bar","","","","","","Femorali, Glutei, Dorsali"],["A","Dorso · Tricipiti · Polpacci","","Trazioni","3","6/8","120","","Sbarra trazioni","","","","","","Dorsali, Bicipiti"],["A","Dorso · Tricipiti · Polpacci","","Rematore T-bar","2","8/10","90","","T-bar row","","","","","","Dorsali, Romboidi"],["A","Dorso · Tricipiti · Polpacci","","Dips","2","MAX","120","","Parallele dip","","","","","","Tricipiti, Petto"],["A","Dorso · Tricipiti · Polpacci","","Overhead extension al cavo basso","3","8/10","90","","Stazione cavi 1","","","","","","Tricipiti"],["A","Dorso · Tricipiti · Polpacci","","Pushdown a un braccio","3","10/12","60","","Stazione cavi 2","","","","per braccio","","Tricipiti"],["A","Dorso · Tricipiti · Polpacci","","Calf in piedi","3","8/10","60","","Calf in piedi","","","","","","Polpacci"],["A","Dorso · Tricipiti · Polpacci","Addome A","Leg raises","3","12/15","60","","Area tappetini","","","","","","Addominali bassi"],["A","Dorso · Tricipiti · Polpacci","Addome A","Side plank dinamico","3","12/15","60","","Area tappetini","","","","","","Obliqui, Core"],["B","Petto · Bicipiti","","Panca piana","3","6/8","120","","Panca piana 3","","","","","","Petto, Tricipiti"],["B","Petto · Bicipiti","","Chest press","3","8/10","90","","Chest press","","","","","","Petto, Tricipiti"],["B","Petto · Bicipiti","","Croci ai cavi / pec fly","2","10/12","60","","Stazione cavi 1","","","2\" in allungamento","","","Petto"],["B","Petto · Bicipiti","","Curl con bilanciere","3","8/10","90","","Pedana bilancieri e Q-bar","","","","","","Bicipiti"],["B","Petto · Bicipiti","","Curl su panca 60°","3","8/10","90","","Panca regolabile 1","","","","","","Bicipiti"],["B","Petto · Bicipiti","","Bayesian curl","2","10/12","60","","Stazione cavi 1","","","","per braccio","","Bicipiti"],["B","Petto · Bicipiti","Addome B","Crunch alla macchina","3","12/15","60","","Crunch machine","","","","","","Addominali"],["B","Petto · Bicipiti","Addome B","Lombari con peso","3","12/15","60","","Panca lombari","","","","","","Lombari"],["C","Gambe · Spalle","","Leg extension","3","10/12","60","","Leg extension","","","","","","Quadricipiti"],["C","Gambe · Spalle","","Belt squat","3","6/8","120","","Belt squat","","","","","","Quadricipiti, Glutei"],["C","Gambe · Spalle","","Hip thrust","2","10/12","90","","Panca piana 3","","","","","","Glutei, Femorali"],["C","Gambe · Spalle","","Leg curl","2","10/12","60","","Leg curl","","","","","","Femorali"],["C","Gambe · Spalle","","Distensioni 60° con manubri","3","6/8","120","","Panca regolabile 2","","","","","","Deltoidi, Petto alto"],["C","Gambe · Spalle","","Alzate laterali con manubri","3","8/10","60","","Rastrelliera manubri","","","","","","Deltoide laterale"],["C","Gambe · Spalle","","Rear delt","2","15","60","","Stazione cavi 1","","","","","","Deltoide posteriore"],["C","Gambe · Spalle","Addome C","Dead bug con fitball","3","8+8","60","","Area tappetini","","","","per lato","","Core"],["C","Gambe · Spalle","Addome C","Plank con peso","3","30–45\"","60","","Area tappetini","45","","","","","Core"]],"prev":[["A","Dorso · Tricipiti · Polpacci","","Trazioni","2","6/8","120","","Sbarra trazioni","","","","","","Dorsali, Bicipiti"],["A","Dorso · Tricipiti · Polpacci","","Rematore T-bar","2","8/10","90","","T-bar row","","","","","","Dorsali, Romboidi"],["A","Dorso · Tricipiti · Polpacci","","Dips","2","MAX","120","","Parallele dip","","","","","","Tricipiti, Petto"],["A","Dorso · Tricipiti · Polpacci","","Overhead extension al cavo basso","3","8/10","90","","Stazione cavi 1","","","","","","Tricipiti"],["A","Dorso · Tricipiti · Polpacci","","Pushdown a un braccio","3","10/12","60","","Stazione cavi 2","","","","","","Tricipiti"],["A","Dorso · Tricipiti · Polpacci","","Calf in piedi","3","8/10","60","","Calf in piedi","","","","","","Polpacci"],["A","Dorso · Tricipiti · Polpacci","C","Leg raises","3","12/15","60","","Area tappetini","","","","","","Addominali bassi"],["A","Dorso · Tricipiti · Polpacci","C","Side plank dinamico","3","12/15","60","","Area tappetini","","","","","","Obliqui, Core"],["B","Petto · Bicipiti","","Panca piana","3","6/8","120","","Panca piana 3","","","","","","Petto, Tricipiti"],["B","Petto · Bicipiti","","Chest press","2","8/10","90","","Chest press","","","","","","Petto, Tricipiti"],["B","Petto · Bicipiti","","Croci ai cavi / pec fly","2","10/12","60","","Stazione cavi 1","","","","","","Petto"],["B","Petto · Bicipiti","","Curl con bilanciere","3","8/10","90","","Pedana bilancieri e Q-bar","","","","","","Bicipiti"],["B","Petto · Bicipiti","","Curl su panca 60°","3","8/10","90","","Panca regolabile 1","","","","","","Bicipiti"],["B","Petto · Bicipiti","","Bayesian curl","2","10/12","60","","Stazione cavi 1","","","","","","Bicipiti"],["B","Petto · Bicipiti","C","Crunch alla macchina","3","12/15","60","","Crunch machine","","","","","","Addominali"],["B","Petto · Bicipiti","C","Lombari con peso","3","12/15","60","","Panca lombari","","","","","","Lombari"],["C","Gambe · Spalle","","Leg extension","3","10/12","60","","Leg extension","","","","","","Quadricipiti"],["C","Gambe · Spalle","","Belt squat","2","6/8","120","","Belt squat","","","","","","Quadricipiti, Glutei"],["C","Gambe · Spalle","","Hip thrust","2","10/12","90","","Panca piana 3","","","","","","Glutei, Femorali"],["C","Gambe · Spalle","","Leg curl","2","10/12","60","","Leg curl","","","","","","Femorali"],["C","Gambe · Spalle","","Distensioni 60° con manubri","3","6/8","120","","Panca regolabile 2","","","","","","Deltoidi, Petto alto"],["C","Gambe · Spalle","","Alzate laterali con manubri","3","8/10","60","","Rastrelliera manubri","","","","","","Deltoide laterale"],["C","Gambe · Spalle","","Rear delt","2","15","60","","Stazione cavi 1","","","","","","Deltoide posteriore"],["C","Gambe · Spalle","C","Dead bug con fitball","3","8+8","60","","Area tappetini","","","","","","Core"],["C","Gambe · Spalle","C","Plank con peso","3","30–45\"","60","","Area tappetini","","","","","","Core"],["A","","","Pressa 45°","3","12/15","60","80","","","","","","",""]],"ex":[["Panca piana","Petto"],["Chest press","Petto"],["Croci ai cavi / pec fly","Petto"],["Curl con bilanciere","Bicipiti"],["Curl su panca 60°","Bicipiti"],["Bayesian curl","Bicipiti"],["Crunch alla macchina","Addominali"],["Lombari con peso","Lombari"],["Stacco con Q-bar","Femorali"],["Trazioni","Dorsali"],["Rematore T-bar","Dorsali"],["Dips","Tricipiti"],["Overhead extension al cavo basso","Tricipiti"],["Pushdown a un braccio","Tricipiti"],["Calf in piedi","Polpacci"],["Leg raises","Addominali bassi"],["Side plank dinamico","Obliqui"],["Leg extension","Quadricipiti"],["Belt squat","Quadricipiti"],["Hip thrust","Glutei"],["Leg curl","Femorali"],["Distensioni 60° con manubri","Deltoidi"],["Alzate laterali con manubri","Deltoide laterale"],["Rear delt","Deltoide posteriore"],["Dead bug con fitball","Core"],["Plank con peso","Core"]],"sess":[[80,1,"B","Petto · Bicipiti",60,[["0:n0",0,"70","8",2,"6/8"],["0:n1",0,"70","7",1,"6/8"],["0:n2",0,"70","6",1,"6/8"],["1:n0",1,"50","10",1,"8/10"],["1:n1",1,"50","9",0,"8/10"],["1:n2",1,"50","8",2,"8/10"],["2:n0",2,"17.5","12",1,"10/12"],["2:n1",2,"17.5","10",1,"10/12"],["3:n0",3,"42.5","10",1,"8/10"],["3:n1",3,"42.5","8",0,"8/10"],["3:n2",3,"42.5","7",0,"8/10"],["4:n0",4,"17.5","10",2,"8/10"],["4:n1",4,"17.5","9",1,"8/10"],["4:n2",4,"17.5","8",2,"8/10"],["5:n0",5,"62.5","12",0,"10/12"],["5:n1",5,"62.5","10",0,"10/12"],["6:c0:0",6,"","12/15",1,"12/15"],["6:c0:1",7,"","12/15",1,"12/15"],["6:c1:0",6,"","12/15",0,"12/15"],["6:c1:1",7,"","12/15",0,"12/15"],["6:c2:0",6,"","12/15",1,"12/15"],["6:c2:1",7,"","12/15",1,"12/15"]]],[75,0,"A","Dorso · Tricipiti · Polpacci",50,[["0:n0",8,"57.5","8",2,"6/8"],["0:n1",8,"57.5","7",2,"6/8"],["0:n2",8,"57.5","6",1,"6/8"],["1:n0",9,"0","8",0,"6/8"],["1:n1",9,"0","7",0,"6/8"],["1:n2",9,"0","6",1,"6/8"],["2:n0",10,"25","10",2,"8/10"],["2:n1",10,"25","7",1,"8/10"],["3:n0",11,"0","8",1,"MAX"],["3:n1",11,"0","8",2,"MAX"],["4:n0",12,"57.5","10",2,"8/10"],["4:n1",12,"57.5","9",0,"8/10"],["4:n2",12,"57.5","7",0,"8/10"],["5:n0",13,"37.5","12",1,"10/12"],["5:n1",13,"37.5","11",1,"10/12"],["5:n2",13,"37.5","10",1,"10/12"],["6:n0",14,"37.5","10",0,"8/10"],["6:n1",14,"37.5","8",2,"8/10"],["6:n2",14,"37.5","8",1,"8/10"],["7:c0:0",15,"","12/15",1,"12/15"],["7:c0:1",16,"","12/15",1,"12/15"],["7:c1:0",15,"","12/15",1,"12/15"],["7:c1:1",16,"","12/15",1,"12/15"],["7:c2:0",15,"","12/15",1,"12/15"],["7:c2:1",16,"","12/15",1,"12/15"]]],[73,1,"B","Petto · Bicipiti",54,[["0:n0",0,"70","8",2,"6/8"],["0:n1",0,"70","7",0,"6/8"],["0:n2",0,"70","6",2,"6/8"],["1:n0",1,"50","9",2,"8/10"],["1:n1",1,"50","9",0,"8/10"],["1:n2",1,"50","8",0,"8/10"],["2:n0",2,"17.5","12",1,"10/12"],["2:n1",2,"17.5","10",1,"10/12"],["3:n0",3,"42.5","10",1,"8/10"],["3:n1",3,"42.5","9",1,"8/10"],["3:n2",3,"42.5","8",2,"8/10"],["4:n0",4,"17.5","10",1,"8/10"],["4:n1",4,"17.5","9",2,"8/10"],["4:n2",4,"17.5","8",1,"8/10"],["5:n0",5,"62.5","12",2,"10/12"],["5:n1",5,"62.5","9",0,"10/12"],["6:c0:0",6,"","12/15",1,"12/15"],["6:c0:1",7,"","12/15",1,"12/15"],["6:c1:0",6,"","12/15",0,"12/15"],["6:c1:1",7,"","12/15",0,"12/15"],["6:c2:0",6,"","12/15",1,"12/15"],["6:c2:1",7,"","12/15",1,"12/15"]]],[71,2,"C","Gambe · Spalle",52,[["0:n0",17,"62.5","12",1,"10/12"],["0:n1",17,"62.5","11",1,"10/12"],["0:n2",17,"62.5","10",1,"10/12"],["1:n0",18,"30","8",1,"6/8"],["1:n1",18,"30","7",1,"6/8"],["1:n2",18,"30","5",0,"6/8"],["2:n0",19,"37.5","12",2,"10/12"],["2:n1",19,"37.5","9",1,"10/12"],["3:n0",20,"42.5","12",1,"10/12"],["3:n1",20,"42.5","9",1,"10/12"],["4:n0",21,"42.5","8",2,"6/8"],["4:n1",21,"42.5","6",0,"6/8"],["4:n2",21,"42.5","6",2,"6/8"],["5:n0",22,"25","10",0,"8/10"],["5:n1",22,"25","9",1,"8/10"],["5:n2",22,"25","8",1,"8/10"],["6:n0",23,"37.5","15",2,"15"],["6:n1",23,"37.5","15",1,"15"],["7:c0:0",24,"","8+8",0,"8+8"],["7:c0:1",25,"","30–45\"",0,"30–45\""],["7:c1:0",24,"","8+8",0,"8+8"],["7:c1:1",25,"","30–45\"",0,"30–45\""],["7:c2:0",24,"","8+8",2,"8+8"],["7:c2:1",25,"","30–45\"",2,"30–45\""]]],[68,0,"A","Dorso · Tricipiti · Polpacci",61,[["0:n0",8,"57.5","8",2,"6/8"],["0:n1",8,"57.5","7",1,"6/8"],["0:n2",8,"57.5","6",1,"6/8"],["1:n0",9,"0","7",0,"6/8"],["1:n1",9,"0","7",0,"6/8"],["1:n2",9,"0","6",0,"6/8"],["2:n0",10,"25","10",1,"8/10"],["2:n1",10,"25","8",2,"8/10"],["3:n0",11,"0","8",2,"MAX"],["3:n1",11,"0","8",1,"MAX"],["4:n0",12,"57.5","10",1,"8/10"],["4:n1",12,"57.5","8",1,"8/10"],["4:n2",12,"57.5","8",1,"8/10"],["5:n0",13,"37.5","12",2,"10/12"],["5:n1",13,"37.5","11",1,"10/12"],["5:n2",13,"37.5","9",1,"10/12"],["6:n0",14,"37.5","10",2,"8/10"],["6:n1",14,"37.5","9",1,"8/10"],["6:n2",14,"37.5","8",1,"8/10"],["7:c0:0",15,"","12/15",1,"12/15"],["7:c0:1",16,"","12/15",1,"12/15"],["7:c1:0",15,"","12/15",2,"12/15"],["7:c1:1",16,"","12/15",2,"12/15"],["7:c2:0",15,"","12/15",1,"12/15"],["7:c2:1",16,"","12/15",1,"12/15"]]],[66,1,"B","Petto · Bicipiti",49,[["0:n0",0,"70","7",2,"6/8"],["0:n1",0,"70","6",1,"6/8"],["0:n2",0,"70","5",1,"6/8"],["1:n0",1,"50","10",1,"8/10"],["1:n1",1,"50","9",0,"8/10"],["1:n2",1,"50","8",2,"8/10"],["2:n0",2,"17.5","12",1,"10/12"],["2:n1",2,"17.5","10",1,"10/12"],["3:n0",3,"45","10",1,"8/10"],["3:n1",3,"45","9",1,"8/10"],["3:n2",3,"45","8",1,"8/10"],["4:n0",4,"17.5","10",2,"8/10"],["4:n1",4,"17.5","9",0,"8/10"],["4:n2",4,"17.5","8",1,"8/10"],["5:n0",5,"65","12",1,"10/12"],["5:n1",5,"65","9",1,"10/12"],["6:c0:0",6,"","12/15",1,"12/15"],["6:c0:1",7,"","12/15",1,"12/15"],["6:c1:0",6,"","12/15",1,"12/15"],["6:c1:1",7,"","12/15",1,"12/15"],["6:c2:0",6,"","12/15",0,"12/15"],["6:c2:1",7,"","12/15",0,"12/15"]]],[64,2,"C","Gambe · Spalle",49,[["0:n0",17,"65","12",2,"10/12"],["0:n1",17,"65","11",2,"10/12"],["0:n2",17,"65","10",2,"10/12"],["1:n0",18,"30","8",2,"6/8"],["1:n1",18,"30","7",1,"6/8"],["1:n2",18,"30","6",1,"6/8"],["2:n0",19,"37.5","12",1,"10/12"],["2:n1",19,"37.5","10",1,"10/12"],["3:n0",20,"45","12",1,"10/12"],["3:n1",20,"45","10",0,"10/12"],["4:n0",21,"45","8",2,"6/8"],["4:n1",21,"45","6",2,"6/8"],["4:n2",21,"45","5",2,"6/8"],["5:n0",22,"25","9",1,"8/10"],["5:n1",22,"25","9",2,"8/10"],["5:n2",22,"25","8",2,"8/10"],["6:n0",23,"37.5","15",2,"15"],["6:n1",23,"37.5","15",0,"15"],["7:c0:0",24,"","8+8",1,"8+8"],["7:c0:1",25,"","30–45\"",1,"30–45\""],["7:c1:0",24,"","8+8",2,"8+8"],["7:c1:1",25,"","30–45\"",2,"30–45\""],["7:c2:0",24,"","8+8",1,"8+8"],["7:c2:1",25,"","30–45\"",1,"30–45\""]]],[61,0,"A","Dorso · Tricipiti · Polpacci",51,[["0:n0",8,"57.5","8",2,"6/8"],["0:n1",8,"57.5","7",0,"6/8"],["0:n2",8,"57.5","6",1,"6/8"],["1:n0",9,"0","8",2,"6/8"],["1:n1",9,"0","7",0,"6/8"],["1:n2",9,"0","6",1,"6/8"],["2:n0",10,"25","10",1,"8/10"],["2:n1",10,"25","8",1,"8/10"],["3:n0",11,"0","8",2,"MAX"],["3:n1",11,"0","8",1,"MAX"],["4:n0",12,"57.5","9",1,"8/10"],["4:n1",12,"57.5","9",0,"8/10"],["4:n2",12,"57.5","8",1,"8/10"],["5:n0",13,"37.5","12",2,"10/12"],["5:n1",13,"37.5","10",0,"10/12"],["5:n2",13,"37.5","10",2,"10/12"],["6:n0",14,"37.5","9",1,"8/10"],["6:n1",14,"37.5","9",1,"8/10"],["6:n2",14,"37.5","8",1,"8/10"],["7:c0:0",15,"","12/15",1,"12/15"],["7:c0:1",16,"","12/15",1,"12/15"],["7:c1:0",15,"","12/15",2,"12/15"],["7:c1:1",16,"","12/15",2,"12/15"],["7:c2:0",15,"","12/15",1,"12/15"],["7:c2:1",16,"","12/15",1,"12/15"]]],[59,1,"B","Petto · Bicipiti",53,[["0:n0",0,"72.5","8",2,"6/8"],["0:n1",0,"72.5","7",1,"6/8"],["0:n2",0,"72.5","6",1,"6/8"],["1:n0",1,"52.5","10",2,"8/10"],["1:n1",1,"52.5","9",1,"8/10"],["1:n2",1,"52.5","8",0,"8/10"],["2:n0",2,"17.5","12",0,"10/12"],["2:n1",2,"17.5","10",1,"10/12"],["3:n0",3,"45","10",1,"8/10"],["3:n1",3,"45","9",2,"8/10"],["3:n2",3,"45","8",2,"8/10"],["4:n0",4,"17.5","9",1,"8/10"],["4:n1",4,"17.5","9",1,"8/10"],["4:n2",4,"17.5","7",2,"8/10"],["5:n0",5,"65","12",1,"10/12"],["5:n1",5,"65","10",1,"10/12"],["6:c0:0",6,"","12/15",2,"12/15"],["6:c0:1",7,"","12/15",2,"12/15"],["6:c1:0",6,"","12/15",0,"12/15"],["6:c1:1",7,"","12/15",0,"12/15"],["6:c2:0",6,"","12/15",1,"12/15"],["6:c2:1",7,"","12/15",1,"12/15"]]],[57,2,"C","Gambe · Spalle",61,[["0:n0",17,"65","12",2,"10/12"],["0:n1",17,"65","11",1,"10/12"],["0:n2",17,"65","9",2,"10/12"],["1:n0",18,"32.5","8",2,"6/8"],["1:n1",18,"32.5","7",1,"6/8"],["1:n2",18,"32.5","6",2,"6/8"],["2:n0",19,"37.5","12",1,"10/12"],["2:n1",19,"37.5","10",1,"10/12"],["3:n0",20,"45","12",2,"10/12"],["3:n1",20,"45","9",0,"10/12"],["4:n0",21,"45","8",0,"6/8"],["4:n1",21,"45","7",0,"6/8"],["4:n2",21,"45","6",1,"6/8"],["5:n0",22,"25","10",1,"8/10"],["5:n1",22,"25","9",1,"8/10"],["5:n2",22,"25","8",0,"8/10"],["6:n0",23,"37.5","15",2,"15"],["6:n1",23,"37.5","15",1,"15"],["7:c0:0",24,"","8+8",2,"8+8"],["7:c0:1",25,"","30–45\"",2,"30–45\""],["7:c1:0",24,"","8+8",2,"8+8"],["7:c1:1",25,"","30–45\"",2,"30–45\""],["7:c2:0",24,"","8+8",2,"8+8"],["7:c2:1",25,"","30–45\"",2,"30–45\""]]],[54,0,"A","Dorso · Tricipiti · Polpacci",58,[["0:n0",8,"60","8",2,"6/8"],["0:n1",8,"60","7",2,"6/8"],["0:n2",8,"60","6",1,"6/8"],["1:n0",9,"0","8",0,"6/8"],["1:n1",9,"0","7",2,"6/8"],["1:n2",9,"0","6",0,"6/8"],["2:n0",10,"25","10",2,"8/10"],["2:n1",10,"25","7",2,"8/10"],["3:n0",11,"0","8",0,"MAX"],["3:n1",11,"0","8",1,"MAX"],["4:n0",12,"60","10",1,"8/10"],["4:n1",12,"60","9",2,"8/10"],["4:n2",12,"60","8",1,"8/10"],["5:n0",13,"37.5","11",1,"10/12"],["5:n1",13,"37.5","11",2,"10/12"],["5:n2",13,"37.5","10",0,"10/12"],["6:n0",14,"37.5","10",1,"8/10"],["6:n1",14,"37.5","9",1,"8/10"],["6:n2",14,"37.5","8",2,"8/10"],["7:c0:0",15,"","12/15",2,"12/15"],["7:c0:1",16,"","12/15",2,"12/15"],["7:c1:0",15,"","12/15",1,"12/15"],["7:c1:1",16,"","12/15",1,"12/15"],["7:c2:0",15,"","12/15",0,"12/15"],["7:c2:1",16,"","12/15",0,"12/15"]]],[52,1,"B","Petto · Bicipiti",49,[["0:n0",0,"72.5","8",2,"6/8"],["0:n1",0,"72.5","7",1,"6/8"],["0:n2",0,"72.5","6",2,"6/8"],["1:n0",1,"52.5","10",0,"8/10"],["1:n1",1,"52.5","9",0,"8/10"],["1:n2",1,"52.5","7",2,"8/10"],["2:n0",2,"17.5","12",1,"10/12"],["2:n1",2,"17.5","10",0,"10/12"],["3:n0",3,"45","10",1,"8/10"],["3:n1",3,"45","9",1,"8/10"],["3:n2",3,"45","8",0,"8/10"],["4:n0",4,"17.5","10",2,"8/10"],["4:n1",4,"17.5","9",1,"8/10"],["4:n2",4,"17.5","8",1,"8/10"],["5:n0",5,"65","12",2,"10/12"],["5:n1",5,"65","9",2,"10/12"],["6:c0:0",6,"","12/15",0,"12/15"],["6:c0:1",7,"","12/15",0,"12/15"],["6:c1:0",6,"","12/15",1,"12/15"],["6:c1:1",7,"","12/15",1,"12/15"],["6:c2:0",6,"","12/15",1,"12/15"],["6:c2:1",7,"","12/15",1,"12/15"]]],[50,2,"C","Gambe · Spalle",58,[["0:n0",17,"65","12",1,"10/12"],["0:n1",17,"65","10",1,"10/12"],["0:n2",17,"65","9",1,"10/12"],["1:n0",18,"32.5","8",2,"6/8"],["1:n1",18,"32.5","7",2,"6/8"],["1:n2",18,"32.5","5",0,"6/8"],["2:n0",19,"37.5","12",1,"10/12"],["2:n1",19,"37.5","10",2,"10/12"],["3:n0",20,"45","12",1,"10/12"],["3:n1",20,"45","10",0,"10/12"],["4:n0",21,"45","8",2,"6/8"],["4:n1",21,"45","6",2,"6/8"],["4:n2",21,"45","6",1,"6/8"],["5:n0",22,"25","9",0,"8/10"],["5:n1",22,"25","9",2,"8/10"],["5:n2",22,"25","8",1,"8/10"],["6:n0",23,"37.5","14",1,"15"],["6:n1",23,"37.5","15",2,"15"],["7:c0:0",24,"","8+8",2,"8+8"],["7:c0:1",25,"","30–45\"",2,"30–45\""],["7:c1:0",24,"","8+8",1,"8+8"],["7:c1:1",25,"","30–45\"",1,"30–45\""],["7:c2:0",24,"","8+8",1,"8+8"],["7:c2:1",25,"","30–45\"",1,"30–45\""]]],[47,0,"A","Dorso · Tricipiti · Polpacci",64,[["0:n0",8,"60","8",2,"6/8"],["0:n1",8,"60","6",2,"6/8"],["0:n2",8,"60","6",1,"6/8"],["1:n0",9,"0","8",1,"6/8"],["1:n1",9,"0","7",2,"6/8"],["1:n2",9,"0","6",1,"6/8"],["2:n0",10,"25","10",1,"8/10"],["2:n1",10,"25","7",1,"8/10"],["3:n0",11,"0","8",2,"MAX"],["3:n1",11,"0","8",1,"MAX"],["4:n0",12,"60","10",2,"8/10"],["4:n1",12,"60","9",1,"8/10"],["4:n2",12,"60","8",1,"8/10"],["5:n0",13,"40","12",2,"10/12"],["5:n1",13,"40","11",2,"10/12"],["5:n2",13,"40","10",1,"10/12"],["6:n0",14,"40","10",1,"8/10"],["6:n1",14,"40","8",2,"8/10"],["6:n2",14,"40","7",1,"8/10"],["7:c0:0",15,"","12/15",1,"12/15"],["7:c0:1",16,"","12/15",1,"12/15"],["7:c1:0",15,"","12/15",2,"12/15"],["7:c1:1",16,"","12/15",2,"12/15"],["7:c2:0",15,"","12/15",1,"12/15"],["7:c2:1",16,"","12/15",1,"12/15"]]],[45,1,"B","Petto · Bicipiti",67,[["0:n0",0,"75","8",2,"6/8"],["0:n1",0,"75","7",1,"6/8"],["0:n2",0,"75","6",1,"6/8"],["1:n0",1,"52.5","10",2,"8/10"],["1:n1",1,"52.5","9",2,"8/10"],["1:n2",1,"52.5","8",1,"8/10"],["2:n0",2,"17.5","12",2,"10/12"],["2:n1",2,"17.5","10",0,"10/12"],["3:n0",3,"45","10",1,"8/10"],["3:n1",3,"45","8",1,"8/10"],["3:n2",3,"45","8",2,"8/10"],["4:n0",4,"17.5","10",0,"8/10"],["4:n1",4,"17.5","9",2,"8/10"],["4:n2",4,"17.5","8",0,"8/10"],["5:n0",5,"67.5","12",2,"10/12"],["5:n1",5,"67.5","10",1,"10/12"],["6:c0:0",6,"","12/15",2,"12/15"],["6:c0:1",7,"","12/15",2,"12/15"],["6:c1:0",6,"","12/15",1,"12/15"],["6:c1:1",7,"","12/15",1,"12/15"],["6:c2:0",6,"","12/15",2,"12/15"],["6:c2:1",7,"","12/15",2,"12/15"]]],[43,2,"C","Gambe · Spalle",54,[["0:n0",17,"67.5","12",1,"10/12"],["0:n1",17,"67.5","11",0,"10/12"],["0:n2",17,"67.5","9",2,"10/12"],["1:n0",18,"32.5","8",0,"6/8"],["1:n1",18,"32.5","7",0,"6/8"],["1:n2",18,"32.5","6",1,"6/8"],["2:n0",19,"40","11",2,"10/12"],["2:n1",19,"40","9",1,"10/12"],["3:n0",20,"45","12",0,"10/12"],["3:n1",20,"45","10",2,"10/12"],["4:n0",21,"45","8",2,"6/8"],["4:n1",21,"45","7",1,"6/8"],["4:n2",21,"45","6",1,"6/8"],["5:n0",22,"25","10",1,"8/10"],["5:n1",22,"25","9",1,"8/10"],["5:n2",22,"25","8",1,"8/10"],["6:n0",23,"40","15",0,"15"],["6:n1",23,"40","15",2,"15"],["7:c0:0",24,"","8+8",1,"8+8"],["7:c0:1",25,"","30–45\"",1,"30–45\""],["7:c1:0",24,"","8+8",2,"8+8"],["7:c1:1",25,"","30–45\"",2,"30–45\""],["7:c2:0",24,"","8+8",2,"8+8"],["7:c2:1",25,"","30–45\"",2,"30–45\""]]],[40,0,"A","Dorso · Tricipiti · Polpacci",66,[["0:n0",8,"60","8",1,"6/8"],["0:n1",8,"60","7",1,"6/8"],["0:n2",8,"60","5",2,"6/8"],["1:n0",9,"0","8",2,"6/8"],["1:n1",9,"0","7",2,"6/8"],["1:n2",9,"0","6",0,"6/8"],["2:n0",10,"25","9",2,"8/10"],["2:n1",10,"25","8",1,"8/10"],["3:n0",11,"0","8",1,"MAX"],["3:n1",11,"0","8",2,"MAX"],["4:n0",12,"60","9",1,"8/10"],["4:n1",12,"60","8",2,"8/10"],["4:n2",12,"60","7",2,"8/10"],["5:n0",13,"40","11",1,"10/12"],["5:n1",13,"40","11",2,"10/12"],["5:n2",13,"40","10",1,"10/12"],["6:n0",14,"40","10",2,"8/10"],["6:n1",14,"40","9",2,"8/10"],["6:n2",14,"40","8",1,"8/10"],["7:c0:0",15,"","12/15",2,"12/15"],["7:c0:1",16,"","12/15",2,"12/15"],["7:c1:0",15,"","12/15",2,"12/15"],["7:c1:1",16,"","12/15",2,"12/15"],["7:c2:0",15,"","12/15",0,"12/15"],["7:c2:1",16,"","12/15",0,"12/15"]]],[38,1,"B","Petto · Bicipiti",54,[["0:n0",0,"75","7",2,"6/8"],["0:n1",0,"75","7",1,"6/8"],["0:n2",0,"75","5",1,"6/8"],["1:n0",1,"55","10",2,"8/10"],["1:n1",1,"55","9",2,"8/10"],["1:n2",1,"55","7",1,"8/10"],["2:n0",2,"17.5","12",1,"10/12"],["2:n1",2,"17.5","10",2,"10/12"],["3:n0",3,"47.5","9",2,"8/10"],["3:n1",3,"47.5","9",2,"8/10"],["3:n2",3,"47.5","8",2,"8/10"],["4:n0",4,"17.5","10",2,"8/10"],["4:n1",4,"17.5","9",0,"8/10"],["4:n2",4,"17.5","8",1,"8/10"],["5:n0",5,"67.5","11",1,"10/12"],["5:n1",5,"67.5","10",0,"10/12"],["6:c0:0",6,"","12/15",1,"12/15"],["6:c0:1",7,"","12/15",1,"12/15"],["6:c1:0",6,"","12/15",1,"12/15"],["6:c1:1",7,"","12/15",1,"12/15"],["6:c2:0",6,"","12/15",2,"12/15"],["6:c2:1",7,"","12/15",2,"12/15"]]],[36,2,"C","Gambe · Spalle",54,[["0:n0",17,"67.5","12",2,"10/12"],["0:n1",17,"67.5","11",2,"10/12"],["0:n2",17,"67.5","9",2,"10/12"],["1:n0",18,"32.5","8",1,"6/8"],["1:n1",18,"32.5","7",2,"6/8"],["1:n2",18,"32.5","6",2,"6/8"],["2:n0",19,"40","12",2,"10/12"],["2:n1",19,"40","9",0,"10/12"],["3:n0",20,"47.5","12",2,"10/12"],["3:n1",20,"47.5","10",1,"10/12"],["4:n0",21,"47.5","7",2,"6/8"],["4:n1",21,"47.5","7",1,"6/8"],["4:n2",21,"47.5","6",0,"6/8"],["5:n0",22,"25","10",1,"8/10"],["5:n1",22,"25","9",1,"8/10"],["5:n2",22,"25","8",2,"8/10"],["6:n0",23,"40","15",1,"15"],["6:n1",23,"40","15",2,"15"],["7:c0:0",24,"","8+8",0,"8+8"],["7:c0:1",25,"","30–45\"",0,"30–45\""],["7:c1:0",24,"","8+8",2,"8+8"],["7:c1:1",25,"","30–45\"",2,"30–45\""],["7:c2:0",24,"","8+8",2,"8+8"],["7:c2:1",25,"","30–45\"",2,"30–45\""]]],[33,0,"A","Dorso · Tricipiti · Polpacci",56,[["0:n0",8,"62.5","8",2,"6/8"],["0:n1",8,"62.5","6",2,"6/8"],["0:n2",8,"62.5","6",2,"6/8"],["1:n0",9,"0","8",2,"6/8"],["1:n1",9,"0","7",2,"6/8"],["1:n2",9,"0","5",2,"6/8"],["2:n0",10,"25","10",1,"8/10"],["2:n1",10,"25","7",0,"8/10"],["3:n0",11,"0","7",0,"MAX"],["3:n1",11,"0","8",2,"MAX"],["4:n0",12,"62.5","10",2,"8/10"],["4:n1",12,"62.5","9",0,"8/10"],["4:n2",12,"62.5","8",2,"8/10"],["5:n0",13,"40","12",1,"10/12"],["5:n1",13,"40","11",2,"10/12"],["5:n2",13,"40","10",2,"10/12"],["6:n0",14,"40","10",2,"8/10"],["6:n1",14,"40","9",2,"8/10"],["6:n2",14,"40","8",1,"8/10"],["7:c0:0",15,"","12/15",2,"12/15"],["7:c0:1",16,"","12/15",2,"12/15"],["7:c1:0",15,"","12/15",2,"12/15"],["7:c1:1",16,"","12/15",2,"12/15"],["7:c2:0",15,"","12/15",2,"12/15"],["7:c2:1",16,"","12/15",2,"12/15"]]],[29,2,"C","Gambe · Spalle",64,[["0:n0",17,"70","12",2,"10/12"],["0:n1",17,"70","11",2,"10/12"],["0:n2",17,"70","10",2,"10/12"],["1:n0",18,"32.5","7",2,"6/8"],["1:n1",18,"32.5","7",2,"6/8"],["1:n2",18,"32.5","6",2,"6/8"],["2:n0",19,"40","11",2,"10/12"],["2:n1",19,"40","10",2,"10/12"],["3:n0",20,"47.5","12",2,"10/12"],["3:n1",20,"47.5","9",1,"10/12"],["4:n0",21,"47.5","8",2,"6/8"],["4:n1",21,"47.5","7",0,"6/8"],["4:n2",21,"47.5","6",1,"6/8"],["5:n0",22,"25","10",2,"8/10"],["5:n1",22,"25","9",2,"8/10"],["5:n2",22,"25","8",1,"8/10"],["6:n0",23,"40","14",1,"15"],["6:n1",23,"40","14",0,"15"],["7:c0:0",24,"","8+8",0,"8+8"],["7:c0:1",25,"","30–45\"",0,"30–45\""],["7:c1:0",24,"","8+8",1,"8+8"],["7:c1:1",25,"","30–45\"",1,"30–45\""],["7:c2:0",24,"","8+8",2,"8+8"],["7:c2:1",25,"","30–45\"",2,"30–45\""]]],[26,0,"A","Dorso · Tricipiti · Polpacci",65,[["0:n0",8,"62.5","8",2,"6/8"],["0:n1",8,"62.5","7",2,"6/8"],["0:n2",8,"62.5","6",2,"6/8"],["1:n0",9,"0","8",0,"6/8"],["1:n1",9,"0","7",1,"6/8"],["1:n2",9,"0","5",1,"6/8"],["2:n0",10,"27.5","10",1,"8/10"],["2:n1",10,"27.5","8",1,"8/10"],["3:n0",11,"0","8",1,"MAX"],["3:n1",11,"0","8",2,"MAX"],["4:n0",12,"62.5","10",1,"8/10"],["4:n1",12,"62.5","9",2,"8/10"],["4:n2",12,"62.5","8",1,"8/10"],["5:n0",13,"40","11",2,"10/12"],["5:n1",13,"40","11",2,"10/12"],["5:n2",13,"40","9",1,"10/12"],["6:n0",14,"40","10",2,"8/10"],["6:n1",14,"40","9",0,"8/10"],["6:n2",14,"40","8",1,"8/10"],["7:c0:0",15,"","12/15",2,"12/15"],["7:c0:1",16,"","12/15",2,"12/15"],["7:c1:0",15,"","12/15",1,"12/15"],["7:c1:1",16,"","12/15",1,"12/15"],["7:c2:0",15,"","12/15",0,"12/15"],["7:c2:1",16,"","12/15",0,"12/15"]]],[22,2,"C","Gambe · Spalle",58,[["0:n0",17,"70","12",2,"10/12"],["0:n1",17,"70","11",2,"10/12"],["0:n2",17,"70","10",1,"10/12"],["1:n0",18,"32.5","8",1,"6/8"],["1:n1",18,"32.5","6",2,"6/8"],["1:n2",18,"32.5","6",2,"6/8"],["2:n0",19,"40","12",2,"10/12"],["2:n1",19,"40","10",2,"10/12"],["3:n0",20,"47.5","12",2,"10/12"],["3:n1",20,"47.5","9",0,"10/12"],["4:n0",21,"47.5","8",1,"6/8"],["4:n1",21,"47.5","7",2,"6/8"],["4:n2",21,"47.5","6",1,"6/8"],["5:n0",22,"27.5","10",1,"8/10"],["5:n1",22,"27.5","9",1,"8/10"],["5:n2",22,"27.5","8",0,"8/10"],["6:n0",23,"40","15",2,"15"],["6:n1",23,"40","14",1,"15"],["7:c0:0",24,"","8+8",2,"8+8"],["7:c0:1",25,"","30–45\"",2,"30–45\""],["7:c1:0",24,"","8+8",2,"8+8"],["7:c1:1",25,"","30–45\"",2,"30–45\""],["7:c2:0",24,"","8+8",0,"8+8"],["7:c2:1",25,"","30–45\"",0,"30–45\""]]],[19,0,"A","Dorso · Tricipiti · Polpacci",51,[["0:n0",8,"62.5","8",2,"6/8"],["0:n1",8,"62.5","7",2,"6/8"],["0:n2",8,"62.5","6",2,"6/8"],["1:n0",9,"0","8",0,"6/8"],["1:n1",9,"0","4",0,"6/8"],["1:n2",9,"0","4",1,"6/8"],["2:n0",10,"27.5","10",2,"8/10"],["2:n1",10,"27.5","8",2,"8/10"],["3:n0",11,"0","7",2,"MAX"],["3:n1",11,"0","7",2,"MAX"],["4:n0",12,"62.5","10",2,"8/10"],["4:n1",12,"62.5","9",1,"8/10"],["4:n2",12,"62.5","8",0,"8/10"],["5:n0",13,"42.5","11",2,"10/12"],["5:n1",13,"42.5","11",2,"10/12"],["5:n2",13,"42.5","9",0,"10/12"],["6:n0",14,"42.5","10",2,"8/10"],["6:n1",14,"42.5","9",2,"8/10"],["6:n2",14,"42.5","8",1,"8/10"],["7:c0:0",15,"","12/15",2,"12/15"],["7:c0:1",16,"","12/15",2,"12/15"],["7:c1:0",15,"","12/15",2,"12/15"],["7:c1:1",16,"","12/15",2,"12/15"],["7:c2:0",15,"","12/15",2,"12/15"],["7:c2:1",16,"","12/15",2,"12/15"]]],[17,1,"B","Petto · Bicipiti",60,[["0:n0",0,"77.5","8",2,"6/8"],["0:n1",0,"77.5","7",1,"6/8"],["0:n2",0,"77.5","5",1,"6/8"],["1:n0",1,"55","10",2,"8/10"],["1:n1",1,"55","9",2,"8/10"],["1:n2",1,"55","7",1,"8/10"],["2:n0",2,"20","12",2,"10/12"],["2:n1",2,"20","10",1,"10/12"],["3:n0",3,"47.5","10",1,"8/10"],["3:n1",3,"47.5","9",1,"8/10"],["3:n2",3,"47.5","8",1,"8/10"],["4:n0",4,"20","10",2,"8/10"],["4:n1",4,"20","9",2,"8/10"],["4:n2",4,"20","8",1,"8/10"],["5:n0",5,"70","12",2,"10/12"],["5:n1",5,"70","10",0,"10/12"],["6:c0:0",6,"","12/15",2,"12/15"],["6:c0:1",7,"","12/15",2,"12/15"],["6:c1:0",6,"","12/15",0,"12/15"],["6:c1:1",7,"","12/15",0,"12/15"],["6:c2:0",6,"","12/15",2,"12/15"],["6:c2:1",7,"","12/15",2,"12/15"]]],[15,2,"C","Gambe · Spalle",59,[["0:n0",17,"70","12",2,"10/12"],["0:n1",17,"70","11",1,"10/12"],["0:n2",17,"70","10",0,"10/12"],["1:n0",18,"35","7",2,"6/8"],["1:n1",18,"35","6",0,"6/8"],["1:n2",18,"35","6",1,"6/8"],["2:n0",19,"42.5","12",2,"10/12"],["2:n1",19,"42.5","10",1,"10/12"],["3:n0",20,"47.5","11",2,"10/12"],["3:n1",20,"47.5","10",2,"10/12"],["4:n0",21,"47.5","7",2,"6/8"],["4:n1",21,"47.5","7",2,"6/8"],["4:n2",21,"47.5","6",1,"6/8"],["5:n0",22,"27.5","10",1,"8/10"],["5:n1",22,"27.5","9",1,"8/10"],["5:n2",22,"27.5","8",2,"8/10"],["6:n0",23,"42.5","14",2,"15"],["6:n1",23,"42.5","14",1,"15"],["7:c0:0",24,"","8+8",2,"8+8"],["7:c0:1",25,"","30–45\"",2,"30–45\""],["7:c1:0",24,"","8+8",2,"8+8"],["7:c1:1",25,"","30–45\"",2,"30–45\""],["7:c2:0",24,"","8+8",2,"8+8"],["7:c2:1",25,"","30–45\"",2,"30–45\""]]],[12,0,"A","Dorso · Tricipiti · Polpacci",64,[["0:n0",8,"65","8",0,"6/8"],["0:n1",8,"65","7",2,"6/8"],["0:n2",8,"65","6",1,"6/8"],["1:n0",9,"0","8",1,"6/8"],["1:n1",9,"0","4",1,"6/8"],["1:n2",9,"0","4",0,"6/8"],["2:n0",10,"27.5","9",2,"8/10"],["2:n1",10,"27.5","8",2,"8/10"],["3:n0",11,"0","8",2,"MAX"],["3:n1",11,"0","8",2,"MAX"],["4:n0",12,"65","10",2,"8/10"],["4:n1",12,"65","8",1,"8/10"],["4:n2",12,"65","8",1,"8/10"],["5:n0",13,"42.5","12",2,"10/12"],["5:n1",13,"42.5","10",2,"10/12"],["5:n2",13,"42.5","10",2,"10/12"],["6:n0",14,"42.5","9",2,"8/10"],["6:n1",14,"42.5","9",1,"8/10"],["6:n2",14,"42.5","8",2,"8/10"],["7:c0:0",15,"","12/15",2,"12/15"],["7:c0:1",16,"","12/15",2,"12/15"],["7:c1:0",15,"","12/15",1,"12/15"],["7:c1:1",16,"","12/15",1,"12/15"],["7:c2:0",15,"","12/15",2,"12/15"],["7:c2:1",16,"","12/15",2,"12/15"]]],[8,2,"C","Gambe · Spalle",50,[["0:n0",17,"72.5","12",2,"10/12"],["0:n1",17,"72.5","11",2,"10/12"],["0:n2",17,"72.5","10",2,"10/12"],["1:n0",18,"35","7",2,"6/8"],["1:n1",18,"35","6",2,"6/8"],["1:n2",18,"35","6",1,"6/8"],["2:n0",19,"42.5","12",2,"10/12"],["2:n1",19,"42.5","10",2,"10/12"],["3:n0",20,"50","12",2,"10/12"],["3:n1",20,"50","10",2,"10/12"],["4:n0",21,"50","8",2,"6/8"],["4:n1",21,"50","7",1,"6/8"],["4:n2",21,"50","6",0,"6/8"],["5:n0",22,"27.5","9",2,"8/10"],["5:n1",22,"27.5","9",2,"8/10"],["5:n2",22,"27.5","8",2,"8/10"],["6:n0",23,"42.5","15",2,"15"],["6:n1",23,"42.5","14",2,"15"],["7:c0:0",24,"","8+8",0,"8+8"],["7:c0:1",25,"","30–45\"",0,"30–45\""],["7:c1:0",24,"","8+8",2,"8+8"],["7:c1:1",25,"","30–45\"",2,"30–45\""],["7:c2:0",24,"","8+8",2,"8+8"],["7:c2:1",25,"","30–45\"",2,"30–45\""]]],[5,0,"A","Dorso · Tricipiti · Polpacci",65,[["0:n0",8,"65","8",2,"6/8"],["0:n1",8,"65","7",2,"6/8"],["0:n2",8,"65","6",2,"6/8"],["1:n0",9,"0","8",2,"6/8"],["1:n1",9,"0","5",0,"6/8"],["1:n2",9,"0","5",0,"6/8"],["2:n0",10,"27.5","9",2,"8/10"],["2:n1",10,"27.5","8",1,"8/10"],["3:n0",11,"0","7",2,"MAX"],["3:n1",11,"0","8",2,"MAX"],["4:n0",12,"65","10",2,"8/10"],["4:n1",12,"65","8",2,"8/10"],["4:n2",12,"65","8",1,"8/10"],["5:n0",13,"42.5","12",2,"10/12"],["5:n1",13,"42.5","11",2,"10/12"],["5:n2",13,"42.5","10",2,"10/12"],["6:n0",14,"42.5","10",2,"8/10"],["6:n1",14,"42.5","9",1,"8/10"],["6:n2",14,"42.5","7",2,"8/10"],["7:c0:0",15,"","12/15",2,"12/15"],["7:c0:1",16,"","12/15",2,"12/15"],["7:c1:0",15,"","12/15",2,"12/15"],["7:c1:1",16,"","12/15",2,"12/15"],["7:c2:0",15,"","12/15",2,"12/15"],["7:c2:1",16,"","12/15",2,"12/15"]]],[3,1,"B","Petto · Bicipiti",52,[["0:n0",0,"80","8",2,"6/8"],["0:n1",0,"80","6",0,"6/8"],["0:n2",0,"80","6",2,"6/8"],["1:n0",1,"57.5","9",2,"8/10"],["1:n1",1,"57.5","8",2,"8/10"],["1:n2",1,"57.5","8",0,"8/10"],["2:n0",2,"20","12",2,"10/12"],["2:n1",2,"20","10",2,"10/12"],["3:n0",3,"50","10",2,"8/10"],["3:n1",3,"50","8",0,"8/10"],["3:n2",3,"50","8",2,"8/10"],["4:n0",4,"20","9",2,"8/10"],["4:n1",4,"20","9",2,"8/10"],["4:n2",4,"20","7",2,"8/10"],["5:n0",5,"72.5","12",2,"10/12"],["5:n1",5,"72.5","10",2,"10/12"],["6:c0:0",6,"","12/15",0,"12/15"],["6:c0:1",7,"","12/15",0,"12/15"],["6:c1:0",6,"","12/15",2,"12/15"],["6:c1:1",7,"","12/15",2,"12/15"],["6:c2:0",6,"","12/15",2,"12/15"],["6:c2:1",7,"","12/15",2,"12/15"]]],[1,2,"C","Gambe · Spalle",53,[["0:n0",17,"72.5","12",2,"10/12"],["0:n1",17,"72.5","11",2,"10/12"],["0:n2",17,"72.5","9",2,"10/12"],["1:n0",18,"35","7",2,"6/8"],["1:n1",18,"35","7",2,"6/8"],["1:n2",18,"35","6",2,"6/8"],["2:n0",19,"42.5","12",2,"10/12"],["2:n1",19,"42.5","10",2,"10/12"],["3:n0",20,"50","12",2,"10/12"],["3:n1",20,"50","10",2,"10/12"],["4:n0",21,"50","8",2,"6/8"],["4:n1",21,"50","7",2,"6/8"],["4:n2",21,"50","6",2,"6/8"],["5:n0",22,"27.5","10",2,"8/10"],["5:n1",22,"27.5","9",2,"8/10"],["5:n2",22,"27.5","8",2,"8/10"],["6:n0",23,"42.5","15",2,"15"],["6:n1",23,"42.5","15",0,"15"],["7:c0:0",24,"","8+8",0,"8+8"],["7:c0:1",25,"","30–45\"",0,"30–45\""],["7:c1:0",24,"","8+8",2,"8+8"],["7:c1:1",25,"","30–45\"",2,"30–45\""],["7:c2:0",24,"","8+8",2,"8+8"],["7:c2:1",25,"","30–45\"",2,"30–45\""]]]]};
