# Fitness Center: app e gestionale collegati al Google Sheet

Ci sono tre pezzi:

| File | Chi lo usa | Cosa fa |
|---|---|---|
| `index.html` | Iscritto | La sua app: entra in palestra con lo swipe, scarica la scheda, manda i feedback, mostra abbonamento, certificato e presenze. Si installa da Chrome |
| `gestione.html` | Palestra e trainer | Il gestionale: cruscotto, iscritti, ingressi, abbonamenti, certificati, pagamenti, schede, feedback |
| `apps-script/Code.gs` | Google | Lo "sportello" tra le pagine e il foglio |

Altri file: `manifest.webmanifest` e `sw.js` servono per installare l'app da Chrome e aprirla anche senza rete; `assets/icon-*.png` sono le icone.

## Aggiornare dalla versione precedente (5 minuti)

Se il foglio e lo sportello esistono già:

1. Nel foglio: **Estensioni › Apps Script**, sostituisci tutto con il nuovo `apps-script/Code.gs` e salva.
2. **Esegui il deployment › Gestisci deployment › matita › Versione: Nuova versione › Esegui il deployment.** L'indirizzo resta lo stesso: `config.js` non cambia.
3. Torna sul foglio, ricarica e lancia **Fitness Center › 1 · Prepara il foglio**. Aggiunge le schede **Ingressi** e **Pagamenti** e, a destra in Iscritti, le colonne nuove (telefono, abbonamento, certificato…). I dati che ci sono restano.
4. Carica su GitHub i file nuovi della cartella `web` (index.html, gestione.html, manifest.webmanifest, sw.js, assets).

Fai i passi in quest'ordine: se le pagine nuove arrivano prima dello script nuovo, lo swipe d'ingresso risponde "Azione sconosciuta".

`config.js` contiene un solo dato: l'indirizzo dello sportello Google. È l'unico file da modificare.

Tempo totale: circa 20 minuti, una volta sola.

---

## 1. Il Google Sheet (5 minuti)

1. Con l'account Google **della palestra**, apri [sheets.new](https://sheets.new) e chiama il foglio "Fitness Center – Schede".
2. Menu **Estensioni › Apps Script**. Si apre l'editor del codice.
3. Cancella tutto quello che c'è e incolla il contenuto di `apps-script/Code.gs`. Premi l'icona del dischetto per salvare.
4. Torna sul foglio e ricarica la pagina. Compare il menu **Fitness Center**.
5. **Fitness Center › 1 · Prepara il foglio**. La prima volta Google chiede l'autorizzazione:
   - Scegli l'account della palestra.
   - Se compare "Google non ha verificato questa app": **Avanzate › Vai a … (non sicura)**. È normale, perché lo script l'hai creato tu.
6. **Fitness Center › 2 · Imposta la password del trainer**: almeno 8 caratteri. Serve per entrare in `gestione.html`.

Nel foglio compaiono le schede Iscritti, Schede, Feedback, Ingressi, Pagamenti e Attrezzi.

## 2. Pubblica lo script come web app (3 minuti)

1. Nell'editor Apps Script: **Esegui il deployment › Nuovo deployment**.
2. Rotellina accanto a "Seleziona tipo": **Applicazione web**.
3. Imposta:
   - **Esegui come:** Me (l'account della palestra)
   - **Chi ha accesso:** Chiunque
4. **Esegui il deployment** e copia l'**URL dell'applicazione web** (finisce con `/exec`).
5. Apri `config.js` e incollalo tra le virgolette:
   ```js
   window.FC_API = 'https://script.google.com/macros/s/AKfy…/exec';
   ```

"Chiunque" vuol dire che la pagina può parlare con lo script, non che il foglio è pubblico. Il foglio resta privato:
- l'iscritto vede solo la sua scheda, e solo se ha il codice giusto;
- il resto richiede la password del trainer.

**Se in futuro modifichi Code.gs:** Esegui il deployment › Gestisci deployment › matita › Versione: **Nuova versione**. Così l'indirizzo resta lo stesso e non devi cambiare `config.js`.

## 3. GitHub Pages (10 minuti)

1. Su [github.com](https://github.com) crea un repository, per esempio `fitness-center`. Deve essere **Public**: con l'account gratuito Pages funziona solo con i repository pubblici.
2. **Add file › Upload files** e trascina **il contenuto** della cartella `web` (index.html, gestione.html, config.js, la cartella assets; la cartella apps-script è facoltativa). Poi **Commit changes**.
3. **Settings › Pages**:
   - Source: **Deploy from a branch**
   - Branch: **main**, cartella **/ (root)**
   - **Save**
4. Dopo un paio di minuti la pagina dice "Your site is live at…":
   - App dell'iscritto: `https://TUONOME.github.io/fitness-center/`
   - Pagina del trainer: `https://TUONOME.github.io/fitness-center/gestione.html`

Nel repository non c'è nessun dato degli iscritti: solo le pagine. Le schede e i feedback stanno nel tuo Google Sheet.

## 4. Primo iscritto (2 minuti)

1. Apri `gestione.html` ed entra con la password.
2. **Nuovo iscritto**: scrivi nome e cognome e premi **Crea**. Ricevi un codice di 6 caratteri, per esempio `VQ7K2M`.
3. Per caricare la scheda che hai già in Excel:
   - premi **Incolla da Excel**;
   - nel file `Scheda_Vincenzo_dal_30-11-2026.xlsx` seleziona dalla cella A1 all'ultima riga, copia e incolla;
   - premi **Usa questa scheda**, poi **Salva nel foglio**.
4. **Copia link per l'iscritto** e mandalo all'iscritto, per esempio su WhatsApp. Aprendo il link, l'app si collega da sola. In alternativa l'iscritto scrive il codice nella schermata Oggi.

Per gli iscritti successivi usa "Parti dalla scheda di…" per copiare una scheda simile e poi modificarla.

## Il gestionale (`gestione.html`)

In alto ci sono tre sezioni, a sinistra l'elenco degli iscritti (sul telefono è la sezione **Iscritti**).

- **Cruscotto**:
  - chi è in palestra adesso, con il tasto Uscita;
  - ingressi di oggi, iscritti attivi, incassi del mese;
  - grafici delle presenze degli ultimi 28 giorni e degli orari più affollati;
  - **Scadenze**: abbonamenti e certificati scaduti o in scadenza nei prossimi 14 giorni, e certificati mancanti;
  - chi non si vede da più di 14 giorni;
  - **Ingresso dalla reception**: per chi non ha l'app con sé. Se l'abbonamento o il certificato sono scaduti l'ingresso viene rifiutato, ma puoi premere **Fai entrare comunque**.
  - Si aggiorna da solo ogni minuto.
- **Ingressi**: elenco di oggi, 7, 30 o 90 giorni, con **Copia per Excel**.
- **Feedback**: le faccine e le note degli ultimi 14 giorni.
- **Scheda di un iscritto**, con cinque schede:
  - **Profilo**: anagrafica, stato (attivo o sospeso), abbonamento (tipo, dal, al), certificato medico (tipo, scadenza), note della reception;
  - **Presenze**: calendario delle ultime 18 settimane, giorni per mese, elenco degli ingressi;
  - **Pagamenti**: registra una quota e, con la spunta **Rinnova l'abbonamento**, sposta la scadenza (le date si calcolano dalla causale: mensile, trimestrale…);
  - **Scheda**: come prima;
  - **Feedback**: come prima.

Filtri dell'elenco iscritti: Tutti, In palestra, Da sistemare (scadenze o certificato mancante), Sospesi. Il pallino verde vuol dire "in palestra adesso", il triangolo vuol dire "da sistemare".

**Dieci schede, o cento, nel foglio?** Va bene. Nel foglio ogni scheda è solo un gruppo di righe con lo stesso codice nella colonna Iscritto: non devi mai aprirlo, lavori da `gestione.html`. Google Sheets regge senza problemi qualche migliaio di righe. Il foglio diventa lento verso le decine di migliaia di righe di ingressi (qualche anno con 100 iscritti): a quel punto si archiviano gli ingressi vecchi in un altro foglio, oppure si passa a un database vero.

## L'app dell'iscritto

- **Prima schermata**: niente menu. In alto **Apri l'app** entra senza registrare l'ingresso; in basso si **scorre verso destra per entrare in palestra**. L'app controlla abbonamento e certificato, registra l'ingresso nel foglio e mostra l'animazione. Se qualcosa è scaduto spiega cosa fare.
- In palestra, in **Oggi** compare da quanto sei dentro e il tasto **Esci**. Senza uscita registrata, dopo 4 ore l'ingresso si chiude da solo.
- Menu in basso: **Oggi · Scheda · Progressi · Profilo**. Mappa degli attrezzi, timer e diario sono in Profilo › Strumenti.
- **Profilo**: in alto abbonamento (giorni rimasti e barra), poi certificato medico, presenze per settimana e ultimi ingressi.
- Un iscritto senza scheda può comunque entrare e vedere il profilo: in Scheda legge "Non è ancora pronta".

### Installare l'app da Chrome

Su Android apri l'indirizzo dell'app in Chrome: compare **Installa app** (oppure menu ⋮ › **Installa app**). Anche **Profilo › Installa l'app sul telefono** apre la stessa finestra. Su iPhone: Safari › Condividi › **Aggiungi alla schermata Home**.

L'app installata si apre a tutto schermo e funziona anche senza rete. Tenendo premuta l'icona compaiono le scorciatoie **Entra in palestra**, **Scheda di oggi** e **Profilo**.

Funziona solo dall'indirizzo https di GitHub Pages, non aprendo il file dal computer.

### Widget sul telefono

Chrome non crea widget veri: i widget arrivano con l'**APK Android**. Dopo averlo installato tieni premuto sulla schermata Home › **Widget** › **Fitness Center**. Il widget mostra l'allenamento di oggi, se sei in palestra e gli avvisi di scadenza, con i tasti **Entra** e **Scheda**. Si aggiorna ogni volta che apri l'app.

## Il tornello

Per ora l'ingresso lo registrano l'app (swipe) o la reception. Ogni ingresso è una riga nella scheda **Ingressi**, con la colonna Origine (app, reception). Quando collegheremo il tornello scriverà nella stessa scheda con Origine "tornello": cruscotto e presenze funzioneranno senza modifiche.

## Come funziona ogni giorno

- **Il trainer cambia la scheda** in `gestione.html`, o direttamente nella scheda Schede del foglio. L'app dell'iscritto la scarica quando viene aperta. Le note personali dell'iscritto restano.
- **L'iscritto si allena**: le faccine e le note arrivano nella scheda Feedback del foglio pochi secondi dopo. Senza rete restano sul telefono e partono appena torna la connessione.
- **Il trainer legge**:
  - in `gestione.html` apri **Feedback recenti** per vedere tutti gli iscritti, oppure la scheda Feedback di un iscritto;
  - il pallino rosso nell'elenco indica quanti feedback sono arrivati negli ultimi 14 giorni.
- **Sospendere un iscritto**: Profilo › Stato › Sospeso. Non può più entrare e l'app non scarica la scheda (tiene quella già salvata).

## L'APK Android

Dalla versione 2.0 l'APK apre l'app dal sito GitHub Pages, quindi si aggiorna da solo quando aggiorni i file su GitHub. Senza rete usa la copia che ha dentro. Va ricompilato solo se cambia l'indirizzo del sito, oppure per cambiare il widget o l'icona.

## Limiti di questo primo approccio

- L'ingresso con lo swipe si fida del telefono: chi ha il codice di un altro potrebbe registrarne l'ingresso. Per una prova va bene; con il tornello il controllo vero lo farà il tornello.
- La pagina del trainer è protetta da una sola password condivisa. Va bene per un trainer o due; per più palestre servirà un accesso vero per ogni utente.
- Le risposte di Google arrivano in 1–2 secondi. L'app tiene sempre la scheda sul telefono, quindi in palestra funziona anche senza rete.
- I feedback possono contenere informazioni sulla salute ("spalla che tira"). Tieni il foglio nell'account della palestra e non condividerlo, e informa gli iscritti che le note arrivano al trainer.
- Gli attrezzi che l'app riconosce sono quelli della scheda Attrezzi. Se ne aggiungi uno nuovo, anche l'app va aggiornata (mappa e posizione).
