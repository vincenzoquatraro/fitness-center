# Fitness Center: scheda collegata al Google Sheet

Ci sono tre pezzi:

| File | Chi lo usa | Cosa fa |
|---|---|---|
| `index.html` | Iscritto | La sua app: scarica la scheda dal foglio e manda i feedback (faccine e note) |
| `gestione.html` | Trainer | Crea gli iscritti, scrive la scheda, legge i feedback |
| `apps-script/Code.gs` | Google | Lo "sportello" tra le pagine e il foglio |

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

Nel foglio compaiono le schede Iscritti, Schede, Feedback e Attrezzi.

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

## Come funziona ogni giorno

- **Il trainer cambia la scheda** in `gestione.html`, o direttamente nella scheda Schede del foglio. L'app dell'iscritto la scarica quando viene aperta. Le note personali dell'iscritto restano.
- **L'iscritto si allena**: le faccine e le note arrivano nella scheda Feedback del foglio pochi secondi dopo. Senza rete restano sul telefono e partono appena torna la connessione.
- **Il trainer legge**:
  - in `gestione.html` apri **Feedback recenti** per vedere tutti gli iscritti, oppure la scheda Feedback di un iscritto;
  - il pallino rosso nell'elenco indica quanti feedback sono arrivati negli ultimi 14 giorni.
- **Sospendere un iscritto**: Stato › Sospeso. L'app non scarica più la scheda e tiene quella già salvata.

## L'APK Android

L'APK contiene già le pagine e `config.js`. Dopo aver scritto l'indirizzo in `config.js` va ricompilato una volta. Se cambi solo Code.gs o il foglio, non serve ricompilarlo.

## Limiti di questo primo approccio

- La pagina del trainer è protetta da una sola password condivisa. Va bene per un trainer o due; per più palestre servirà un accesso vero per ogni utente.
- Le risposte di Google arrivano in 1–2 secondi. L'app tiene sempre la scheda sul telefono, quindi in palestra funziona anche senza rete.
- I feedback possono contenere informazioni sulla salute ("spalla che tira"). Tieni il foglio nell'account della palestra e non condividerlo, e informa gli iscritti che le note arrivano al trainer.
- Gli attrezzi che l'app riconosce sono quelli della scheda Attrezzi. Se ne aggiungi uno nuovo, anche l'app va aggiornata (mappa e posizione).
