/**
 * Fitness Center – collegamento tra il Google Sheet, l'app dell'iscritto e la pagina del trainer.
 *
 * Dove va: nel Google Sheet, menu Estensioni › Apps Script. Sostituisci tutto il contenuto con questo file.
 * Come si usa: segui LEGGIMI.md (prepara il foglio, imposta la password, pubblica come applicazione web).
 *
 * Il foglio ha quattro schede:
 *   Iscritti  – un iscritto per riga, con il suo codice personale
 *   Schede    – una riga per esercizio, colonna "Iscritto" = codice (stesse colonne dell'Excel della scheda)
 *   Feedback  – scritto dall'app: faccine e note per serie, giro e allenamento
 *   Attrezzi  – elenco degli attrezzi per il menu a tendina
 */

const HEAD = ['Giorno', 'Titolo giorno', 'Circuito', 'Esercizio', 'Serie / giri', 'Ripetizioni', 'Recupero (s)', 'Kg', 'Attrezzo',
  'Timer tenuta (s)', 'Per lato', 'Tempo esecuzione', 'Dettaglio', 'Nota del trainer', 'Muscoli'];
const T_ISCRITTI = 'Iscritti', T_SCHEDE = 'Schede', T_FEEDBACK = 'Feedback', T_ATTREZZI = 'Attrezzi';
const H_ISCRITTI = ['Codice', 'Nome', 'Scheda dal', 'Messaggio del trainer', 'Data messaggio', 'Attivo', 'Aggiornata il'];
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
    .addItem('2 · Imposta la password del trainer', 'impostaPassword')
    .addSeparator()
    .addItem('Nuovo iscritto', 'nuovoIscrittoMenu')
    .addToUi();
}

function prepara() {
  const isc = tab_(T_ISCRITTI, H_ISCRITTI);
  const sch = tab_(T_SCHEDE, H_SCHEDE);
  tab_(T_FEEDBACK, H_FEEDBACK);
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
  SpreadsheetApp.getUi().alert('Foglio pronto. Ora imposta la password del trainer dal menu Fitness Center.');
}

function impostaPassword() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Password del trainer', 'Scegli una password (almeno 8 caratteri). Serve per entrare nella pagina di gestione.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const pw = r.getResponseText().trim();
  if (pw.length < 8) { ui.alert('Troppo corta: usa almeno 8 caratteri.'); return; }
  PropertiesService.getScriptProperties().setProperty('TRAINER_PW', pw);
  ui.alert('Password salvata.');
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
  // Trainer: serve la password
  checkPw_(q.pw);
  switch (q.a) {
    case 'login': return { ok: true };
    case 'members': return members_();
    case 'member': return member_(q.code, q.days);
    case 'save': return saveMember_(q);
    case 'add': return addMember_(q.name, q.copyFrom);
    case 'feedbackAll': return { ok: true, feedback: feedbackList_(null, q.days || 14) };
  }
  throw new Error('Azione sconosciuta');
}

/* ---------------- Iscritto ---------------- */

function plan_(code) {
  const m = findMember_(code);
  if (!m || !m.active) throw new Error('Codice non valido: chiedi al trainer');
  return { ok: true, name: m.name, since: m.since, msg: m.msg, msgWhen: m.msgWhen, rows: planRows_(m.code) };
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

function checkPw_(pw) {
  const stored = PropertiesService.getScriptProperties().getProperty('TRAINER_PW');
  if (!stored) throw new Error('Password del trainer non impostata: nel foglio usa Fitness Center › Imposta la password');
  if (String(pw || '') !== stored) { Utilities.sleep(800); throw new Error('Password sbagliata'); }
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
  const counts = {};
  tab_(T_SCHEDE, H_SCHEDE).getDataRange().getDisplayValues().slice(1).forEach(r => { const c = norm_(r[0]); if (c) counts[c] = (counts[c] || 0) + 1; });
  const members = v.filter(r => norm_(r[0])).map(r => {
    const c = norm_(r[0]);
    return { code: c, name: r[1], since: r[2], active: !/^no$/i.test(String(r[5]).trim()), updated: r[6], exercises: counts[c] || 0, fb: by[c] || null };
  });
  const equip = tab_(T_ATTREZZI, ['Attrezzo', 'Zona']).getDataRange().getDisplayValues().slice(1).map(r => r[0]).filter(String);
  return { ok: true, members: members, equip: equip };
}

function member_(code, days) {
  const m = findMember_(code);
  if (!m) throw new Error('Iscritto non trovato');
  return { ok: true, member: m, rows: planRows_(m.code), feedback: feedbackList_(m.code, days || 60) };
}

function saveMember_(q) {
  const m = findMember_(q.code);
  if (!m) throw new Error('Iscritto non trovato');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const isc = tab_(T_ISCRITTI, H_ISCRITTI);
    const msg = clean_(q.msg, 600);
    const msgWhen = msg && msg !== m.msg ? oggi_() : (msg ? m.msgWhen : '');
    isc.getRange(m.row, 2, 1, 6).setValues([[clean_(q.name, 80) || m.name, clean_(q.since, 40), msg, msgWhen, q.active === false ? 'no' : 'sì', oggi_()]]);

    const sch = tab_(T_SCHEDE, H_SCHEDE);
    const width = H_SCHEDE.length;
    const last = sch.getLastRow();
    const all = last > 1 ? sch.getRange(2, 1, last - 1, width).getValues() : [];
    const keep = all.filter(r => norm_(r[0]) && norm_(r[0]) !== m.code);
    const mine = (Array.isArray(q.rows) ? q.rows : []).slice(0, 300).map(r => {
      const row = [m.code];
      for (let i = 0; i < HEAD.length; i++) row.push(clean_(r[i], 600));
      return row;
    }).filter(r => r[4]);
    const out = keep.concat(mine);
    if (last > 1) sch.getRange(2, 1, last - 1, width).clearContent();
    if (out.length) sch.getRange(2, 1, out.length, width).setNumberFormat('@').setValues(out);
    return { ok: true, saved: mine.length };
  } finally {
    lock.releaseLock();
  }
}

function addMember_(name, copyFrom) {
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
    isc.appendRow([code, name, oggi_(), '', '', 'sì', oggi_()]);
    const src = norm_(copyFrom);
    if (src) {
      const rows = planRows_(src);
      if (rows.length) {
        const sch = tab_(T_SCHEDE, H_SCHEDE);
        sch.getRange(sch.getLastRow() + 1, 1, rows.length, H_SCHEDE.length).setNumberFormat('@').setValues(rows.map(r => [code].concat(r)));
      }
    }
    return { ok: true, code: code };
  } finally {
    lock.releaseLock();
  }
}

/* ---------------- Utilità ---------------- */

function tab_(name, head) {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
    sh.setFrozenRows(1);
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

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function findMember_(code) {
  code = norm_(code);
  if (!code) return null;
  const v = tab_(T_ISCRITTI, H_ISCRITTI).getDataRange().getDisplayValues();
  for (let i = 1; i < v.length; i++) {
    if (norm_(v[i][0]) === code) {
      return { row: i + 1, code: code, name: v[i][1], since: v[i][2], msg: String(v[i][3]).replace(/^'/, ''), msgWhen: v[i][4], active: !/^no$/i.test(String(v[i][5]).trim()), updated: v[i][6] };
    }
  }
  return null;
}

function planRows_(code) {
  code = norm_(code);
  return tab_(T_SCHEDE, H_SCHEDE).getDataRange().getDisplayValues().slice(1)
    .filter(r => norm_(r[0]) === code && String(r[4]).trim())
    .map(r => r.slice(1, HEAD.length + 1).map(c => String(c).replace(/^'/, '')));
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
