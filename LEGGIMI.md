# Fitness Center: app e gestionale collegati al Google Sheet

Ci sono tre pezzi:

| File | Chi lo usa | Cosa fa |
|---|---|---|
| `index.html` | Iscritto | La sua app: entra in palestra con lo swipe, scarica la scheda, manda i feedback, mostra abbonamento, certificato e presenze. Si installa da Chrome |
| `gestione.html` | Palestra e trainer | Il gestionale: Home, iscritti, ingressi e tentativi di ingresso, allenatori, abbonamenti, certificati, pagamenti, schede |
| `apps-script/Code.gs` | Google | Lo "sportello" tra le pagine e il foglio |

Altri file: `manifest.webmanifest` e `sw.js` servono per installare l'app da Chrome e aprirla anche senza rete; `assets/icon-*.png` sono le icone.

## Aggiornare dalla versione precedente (5 minuti)

Se il foglio e lo sportello esistono già:

1. Nel foglio: **Estensioni › Apps Script**, sostituisci tutto con il nuovo `apps-script/Code.gs` e salva.
2. **Esegui il deployment › Gestisci deployment › matita › Versione: Nuova versione › Esegui il deployment.** L'indirizzo resta lo stesso: `config.js` non cambia.
3. Torna sul foglio, ricarica e lancia **Fitness Center › 1 · Prepara il foglio**. Aggiunge le schede **Ingressi**, **Pagamenti**, **Piani**, **Allenamenti** e **Trainer** (con i nomi dei trainer già scritti negli iscritti, senza PIN) e, a destra in Iscritti, le colonne nuove (telefono, abbonamento, certificato…). I dati che ci sono restano.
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
6. **Fitness Center › 2 · Imposta la password del titolare**: almeno 8 caratteri. Con questa entri in `gestione.html` e vedi tutto.
7. **Fitness Center › 3 · Nuovo allenatore**: scrivi il nome e lo script crea il suo **PIN di 6 cifre**. Gli allenatori si possono creare anche dal gestionale, in **Allenatori › Accessi e PIN**.

Nel foglio compaiono le schede Iscritti, Schede, Piani, Allenamenti, Feedback, Ingressi, Pagamenti, Attrezzi e Trainer.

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
- il resto richiede la password del titolare o il PIN di un allenatore.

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

1. Apri `gestione.html` ed entra con la password del titolare (o con il PIN, se sei un allenatore).
2. **Nuovo iscritto**: scrivi nome e cognome e premi **Crea**. Ricevi un codice di 6 caratteri, per esempio `VQ7K2M`.
3. Per caricare la scheda che hai già in Excel:
   - premi **Incolla da Excel**;
   - nel file `Scheda_Vincenzo_dal_30-11-2026.xlsx` seleziona dalla cella A1 all'ultima riga, copia e incolla;
   - premi **Usa questa scheda**, poi **Salva nel foglio**.
4. **Copia link per l'iscritto** e mandalo all'iscritto, per esempio su WhatsApp. Aprendo il link, l'app si collega da sola. In alternativa l'iscritto scrive il codice nella schermata Oggi.

Per gli iscritti successivi usa "Parti dalla scheda di…" per copiare una scheda simile e poi modificarla.

**Account demo**: nel foglio, menu **Fitness Center › Crea account demo** crea l'iscritto **Demo Prova** con ogni campo pieno: anagrafica, abbonamento annuale, certificato, due schede (una archiviata), 10 settimane di allenamenti con i pesi che cambiano, faccine e note, ingressi, due pagamenti e una prenotazione. Il messaggio finale mostra il codice e il link dell'app. Rifarlo sostituisce il demo precedente; **Elimina account demo** toglie tutte le sue righe da ogni scheda del foglio. Finché c'è, compare nel gestionale come un iscritto qualsiasi.

Insieme a Demo Prova nascono altri **10 iscritti demo** (Demo Luca, Demo Sara, Demo Marco…) per provare l'affollamento. Hanno schede diverse sugli stessi attrezzi, allenamenti a rotazione A→B→C e orari abituali. Cinque risultano in sala adesso, tre arrivano di solito tra 10 e 35 minuti, uno viene la mattina e una è già venuta ed è uscita. Gli orari sono calcolati sul momento in cui li crei: per riprovare più tardi usa **Fitness Center › Riempi la palestra adesso (demo)**, che rifà i loro ingressi intorno all'ora attuale. **Elimina account demo** toglie anche loro.

## Il gestionale (`gestione.html`)

Il **titolare** trova cinque sezioni: **Home**, **Iscritti**, **Ingressi**, **Allenatori** e **Mappa**, più il tasto **Area allenatori**. Gli **allenatori** col loro PIN entrano direttamente nella loro area (vedi sotto).

- **Home**: le cose più importanti in riquadri. Con **Personalizza** sposti i riquadri con le frecce, scegli metà o intera larghezza e nascondi quelli che non usi (**Ripristina** torna com'era). Ognuno ha la sua Home sul suo computer. I riquadri:
  - numeri di oggi: in palestra adesso, ingressi, iscritti attivi, incassi del mese (solo titolare);
  - **Tentativi di ingresso**: chi ha provato a entrare dall'app ed è stato fermato (abbonamento o certificato scaduto, iscrizione sospesa, codice sbagliato). Premi **Fai entrare** per registrare l'ingresso lo stesso, oppure **Annulla**. L'app dice all'iscritto che la reception è stata avvisata. Il gestionale controlla da solo ogni 30 secondi e mostra un avviso quando arriva un tentativo nuovo; il numero rosso su **Ingressi** dice quanti ce ne sono da gestire;
  - **Fai entrare**: scrivi nome o codice e premi **Entra** accanto all'iscritto giusto (Invio se ce n'è uno solo). Se qualcosa è scaduto l'ingresso viene fermato, ma puoi premere **Fai entrare comunque**;
  - chi è in palestra adesso, con il tasto Uscita;
  - **Prenotazioni di oggi**: lezioni e fasce della sala con posti occupati, lista d'attesa e barra di riempimento;
  - grafici delle presenze degli ultimi 28 giorni e degli orari più affollati;
  - **Scadenze**, chi non si vede da più di 14 giorni, ingressi di oggi.
- **Iscritti**: la tabella di tutti gli iscritti con ricerca, filtri (Tutti, In palestra, Da sistemare, Sospesi, trainer), abbonamento, certificato, presenze e ultime faccine. **Nuovo iscritto** è qui. Toccando un nome si apre la sua pagina; a sinistra resta l'elenco per passare da uno all'altro, in alto il tasto per tornare da dove eri.
- **Ingressi**: tentativi di ingresso e **Fai entrare** in alto, poi l'elenco di oggi, 7, 30 o 90 giorni, con **Copia per Excel**.
- **Allenatori** (nell'area allenatori si chiama **Andamento** e mostra solo i propri iscritti):
  - in alto il titolare sceglie l'allenatore o **Tutti**, e il periodo (4, 8 o 12 settimane);
  - numeri e grafici cumulativi: iscritti seguiti, allenamenti registrati, allenamenti a settimana per iscritto, percentuale di serie andate bene;
  - con **Tutti**, la tabella **Per allenatore** per confrontarli (toccando una riga si vede quell'allenatore);
  - la tabella degli iscritti seguiti: scheda attiva (da quando, quanti esercizi, **da rinnovare** dopo 8 settimane), allenamenti settimana per settimana, ultimo allenamento, faccine e note. Toccando un nome si aprono i suoi grafici, i feedback degli ultimi allenamenti e i tasti per aprire la scheda, tutti i feedback e le presenze;
  - **Accessi e PIN** (solo titolare): creare gli allenatori, i PIN e i ruoli.
- **Mappa**: l'editor della pianta che gli iscritti vedono nell'app (Palestra › Mappa). La apre e la salva solo il titolare.
  - **Seleziona**: tocca un attrezzo, un muro, una porta o un pilastro e trascinalo. Il pallino rosso in basso a destra cambia le misure, quello in alto ruota. Nel riquadro a destra si scrivono nome, larghezza, profondità e altezza in metri, rotazione e zona.
  - **Muro**, **Porta**: trascina da un punto all'altro (si aggancia agli angoli e resta dritto; Alt per toglierlo). Selezionato un muro, si spostano i due capi; scrivendo la sua **misura vera** si sistema la scala di tutta la pianta.
  - **Pilastro**: tocca dove si trova. **Area**: trascina un rettangolo, per esempio la zona stretching (nell'app è tratteggiata). **Scritta**: il nome di una zona sul pavimento. **Pavimento**: sposta gli angoli della sala; il pallino + a metà di un lato aggiunge un angolo.
  - A destra l'elenco **Attrezzi**: per ognuno gli esercizi delle schede che lo usano. **Da piazzare** ha quelli non ancora sulla mappa, anche gli attrezzi scritti nelle schede che l'app non conosceva: **Piazza** lo mette al centro, poi lo trascini. In fondo si aggiunge un attrezzo nuovo.
  - Tasti: Ctrl+Z annulla, Ctrl+Y ripete, Canc toglie, R ruota, frecce spostano, Ctrl+D duplica. **Anteprima 3D** mostra la mappa come nell'app.
  - **Salva mappa** la scrive nella scheda **Mappa** del foglio (tiene gli ultimi 30 salvataggi) e aggiunge gli attrezzi nuovi alla scheda Attrezzi. Gli iscritti la vedono al prossimo aggiornamento dell'app.
- **Pagina di un iscritto**, con cinque schede:
  - **Profilo**: anagrafica, stato (attivo o sospeso), abbonamento (tipo, dal, al), certificato medico (tipo, scadenza), note della reception;
  - **Presenze**: calendario delle ultime 18 settimane, giorni per mese, elenco degli ingressi;
  - **Pagamenti**: registra una quota e, con la spunta **Rinnova l'abbonamento**, sposta la scadenza (le date si calcolano dalla causale: mensile, trimestrale…);
  - **Scheda**: si compila come nell'area allenatori (vedi sotto). **Salva** corregge la scheda attiva; **Salva come nuova scheda** archivia quella attuale e ne inizia una nuova da oggi (o dalla data che scrivi). Le schede archiviate sono in fondo: si possono vedere e usare come base;
  - **Feedback**: faccine e note dell'iscritto.

Filtri dell'elenco iscritti: Tutti, In palestra, Da sistemare (scadenze o certificato mancante), Sospesi, e il menu dei **trainer** (il trainer si sceglie nel Profilo dell'iscritto). In Presenze c'è anche la tabella degli **allenamenti** registrati dall'app. Il pallino verde vuol dire "in palestra adesso", il triangolo vuol dire "da sistemare".

**Tanti iscritti: serve un file per trainer?** No. Resta un solo foglio, organizzato così:

- **Piani**: una riga per ogni versione di scheda di ogni iscritto, con gli esercizi dentro una cella. 100 iscritti con 5 schede l'anno sono 500 righe.
- **Allenamenti**: una riga per ogni allenamento fatto con l'app (serie, kg, ripetizioni, voto).
- La colonna **Trainer** in Iscritti, e il filtro per trainer nel gestionale.
- **Trainer**: l'elenco degli allenatori, con PIN, ruolo e stato.
- Lo script cerca solo le righe dell'iscritto che serve, senza leggere tutto il foglio.

Dividere in più file renderebbe più difficili Home, ingressi e pagamenti, che sono della palestra e non del trainer. Un file separato serve solo per un'altra palestra. Le schede che crescono di più sono Feedback e Ingressi: dopo qualche anno si archiviano le righe vecchie.

La vecchia scheda **Schede** si legge ancora per chi non è stato risalvato: al primo salvataggio la scheda di quell'iscritto passa in Piani e le sue righe in Schede vengono tolte.

## L'app dell'iscritto

- **Prima schermata**: niente menu. Dietro c'è la **facciata della palestra** che si muove in loop (2 secondi, avanti e indietro). Dall'alto:
  - data, "Ciao, nome" e **Apri l'app**, che entra senza registrare l'ingresso. L'avviso del certificato compare solo se manca, sta per scadere o è scaduto;
  - al centro il cerchio rosso **Accedi**: si **scorre partendo dal cerchio**, in qualunque direzione, e il rosso si allarga insieme al dito mentre le prenotazioni scendono via. Un anello tratteggiato mostra fin dove arrivare: quando il rosso lo riempie compare **Rilascia per entrare** (con una vibrazione, dove il telefono la permette) e si entra solo lasciando il dito lì. Se lasci prima, o torni indietro, non succede niente; un tocco solo lo fa allargare un attimo per mostrare il gesto. Da tastiera: Invio. Quando il rosso copre lo schermo l'app controlla abbonamento e certificato, registra l'ingresso nel foglio e mostra **Buon allenamento** con l'ora. Poi il rosso si ritira in diagonale e diventa la striscia in alto della Home. Se l'ingresso viene rifiutato (o manca la rete) il rosso torna cerchio e in alto compare il motivo;
  - in basso la linguetta **Prenotazioni**: la prossima prenotazione con giorno, ora e quanto manca ("+2 altre" se ne hai di più), oppure il primo posto libero. **Si tira su col dito** e diventa la finestra, o si apre col tasto **Tutti gli orari**;
  - se sei già in palestra, al posto del cerchio c'è **Sei dentro** con l'ora e il tasto **Vai all'allenamento**.
  - Con le animazioni ridotte del telefono la foto resta ferma e i passaggi sono immediati.
  - Le immagini sono in `assets/ingresso` (`facciata.webp` è la foto ferma, `loop0-2.webp` i 27 fotogrammi ricavati dal video della palestra).
- **Finestra Prenotazioni** (sale dal basso):
  - si chiude **tirandola giù** (dalla testata, o dalla lista quando è in cima), con **Chiudi**, toccando fuori, col tasto **indietro** del telefono o con Esc;
  - in alto i 7 giorni: il pallino rosso indica dove hai già prenotato, i giorni senza orari sono più chiari. **Scorrendo di lato** sui corsi si passa al giorno dopo o prima;
  - **Sala attrezzi**: i riquadri scorrono in orizzontale. **Corsi**: una riga per corso. Ogni orario dice quanti **posti liberi** restano (in arancione da 3 in giù); quelli prenotati hanno il bordo del colore del tema. Si vedono solo quelli non ancora iniziati;
  - **un tocco su Prenota** e il posto è tuo. Per disdire: tocchi **Prenotato ✓**, diventa **Disdici**, e tocchi di nuovo. Se la rete non risponde torna com'era e un avviso lo dice;
  - se è **Completo** il tasto diventa **In lista**: quando qualcuno disdice, il primo in attesa prende il posto da solo;
  - **Prenota** in Palestra e la prossima prenotazione nella Home aprono gli stessi orari come pagina dell'app (`#prenota`), senza tornare alla schermata d'ingresso.
- Per uscire: **Profilo › Esci dalla palestra**. Senza uscita registrata, dopo 4 ore l'ingresso si chiude da solo.
- Menu in basso: **Oggi · Progressi · Allenati · Palestra · Profilo**. **Allenati** è il tasto al centro e apre la pagina Allenamento: i tasti dei giorni, il **nome della scheda** (resta fermo in alto scorrendo) l'**avanzamento** (una tacca per esercizio) e gli **esercizi** in **tabella**: sopra le intestazioni **Esercizio · Serie · Rip. · Kg**, e ogni esercizio ha i suoi numeri nelle colonne (Kg = il peso dell'ultima volta, "–" se non c'è).
  - **Il tasto grande in basso** sta sempre nello stesso punto e dice cosa fare adesso: **Inizia**, **Fatto, 1ª serie**, il **recupero** (tempo grande, **+30"** e **Salta**), **Riposo** e **Prossimo** a fine esercizio, **Salva allenamento** quando hai finito.
  - **Un tocco su un esercizio** lo apre sul posto: note e cerchi delle serie, **centrati e alla stessa distanza**, con i recuperi sopra la linea. La **(i)** accanto al nome apre la pagina dell'esercizio (come si fa). Se ne apre uno alla volta; un altro tocco lo richiude.
  - **Un tocco su un cerchio** apre il riquadro di quella serie. Cerchio e riquadro sono una forma sola, un riquadro più chiaro in rilievo (senza bordo). Dentro: **kg** e **ripetizioni** (si trascinano di lato, o si toccano per scriverli) e le tre **faccine** con il nome (Male, Così così, Bene); la **nota** compare dopo aver scelto una faccina (o se c'è già). La serie si conferma col tasto grande in basso; un altro tocco sul cerchio chiude il riquadro. I kg valgono anche per le serie dopo non ancora fatte, se avevano lo stesso peso; le ripetizioni solo per quella serie.
  - **Esercizio di adesso**: il nome è in **rosso** e più grande; gli altri esercizi si attenuano, così quello di adesso si vede subito. Quelli finiti hanno la spunta rossa.
  - Cambiando peso o ripetizioni, i numeri nuovi compaiono **nel cerchio** al posto del numero della serie, anche prima di Fatto. La **faccina** scelta cade sul cerchio come un timbro.
  - **Pallini / In colonna / Semplice**: l'interruttore sotto l'avanzamento (o **Profilo › Opzioni › Allenamento**: Vista semplice, Serie in colonna) sceglie come segnare. La scelta resta salvata.
  - **In colonna**: le serie dell'esercizio aperto stanno una sotto l'altra, con le **stesse colonne della tabella**: il cerchio della serie sotto "Serie", le ripetizioni sotto "Rip.", il peso sotto "Kg" e la faccina in fondo. Tra due righe c'è il tratto del **recupero**: si riempie di rosso mentre scorre, un tocco lo avvia o lo salta, tenendo premuto si cambia il tempo. Un tocco su una riga apre sotto il suo riquadro (kg, ripetizioni, faccine), in un riquadro più chiaro. Il resto funziona come con i pallini.
  - **Vista semplice**: niente cerchi né recuperi. Aprendo un esercizio si segnano solo il **peso usato** (righello o tastiera; vuoto se a corpo libero) e **come sei stato** (faccine). **Fatto, avanti** segna tutte le serie dell'esercizio con quel peso e le ripetizioni della scheda, salva il peso come **riferimento per la prossima volta** e apre il prossimo esercizio. In un esercizio fatto la colonna Kg mostra il peso usato e la faccina sta accanto al nome; riaprendolo si corregge, o col tasto in basso si toglie il segno.
  - **Vista compatta**: **Profilo › Opzioni › Allenamento** riduce tutto in scala e toglie il titolo della pagina. La scelta resta salvata.
  - **Serie fatta**: nel cerchio restano peso e ripetizioni, la faccina sta in basso a destra col suo colore. Riaprendola si correggono i numeri, oppure col tasto in basso si toglie il segno.
  - **Recupero tra le serie**: parte con **Fatto**. Il tempo sale sopra la linea, diventa rosso, e la linea si riempie di rosso. Un tocco lo salta (o lo avvia), **tenendo premuto** si cambia il tempo: se sta già scorrendo, continua col tempo nuovo.
  - **La serie dopo non si apre subito**: la apri tu toccando il cerchio, oppure si apre da sola **5 secondi prima** della fine del recupero (o quando lo salti). Se hai aperto altro, l'app non ti sposta.
  - **Tra un esercizio e l'altro**: finito un esercizio, il tasto in basso propone il **Riposo** (tenendo premuto si cambia il tempo) o il **Prossimo** esercizio.
  - **Fine esercizio**: l'app chiede **che peso tenere per la prossima volta** (propone il più alto usato). Il peso scelto resta su quel telefono e vale finché il trainer non cambia il carico in scheda. L'esercizio dopo si apre 5 secondi prima della fine del riposo.
  - **Affluenza**: un segno colorato a sinistra dell'esercizio dice se l'attrezzo è libero (verde, corto), forse occupato (arancione) o probabilmente occupato (rosso, alto). Se non è libero, aprendo l'esercizio è scritto a parole; un tocco apre il dettaglio dell'affollamento. Quante persone sono in sala si vede in **Palestra**.
  - **Tempo totale** in alto a destra, con la pausa (ferma anche il recupero). Conta anche a schermo spento, e riaprendo l'app nello stesso giorno si ritrovano serie, tempo e recupero.
  - In fondo: **Annulla allenamento** (chiede conferma e toglie le serie segnate) e **Termina e salva** (riepilogo e progressi). Nelle altre pagine una **barra sopra il menu**, alta quanto il menu, mostra esercizio, serie, un solo tempo (il recupero se è in corso, altrimenti il totale) e pausa: un tocco riporta alla scheda. La barra **scende nel menu e abbraccia Allenati**, che diventa **In corso**: una forma sola, e durante il recupero il colore si svuota su tutta la forma.
  - **Focus a schermo intero**: per ora spento. Si riaccende da **Profilo › Opzioni › Allenamento**.
  - **Pressione lunga, come si capisce**: appena appoggi il dito su qualcosa che si può tenere premuto (kg, cerchi delle serie, recuperi, riposo, «Ultima volta»), attorno al dito parte un anello rosso che si riempie: quando è pieno il telefono vibra e si apre la funzione. Le prime due volte che compare uno di questi elementi, un fumetto spiega cosa fa la pressione lunga lì, con un cerchio che pulsa sopra l'elemento; sparisce da solo o al primo tocco. Una volta usata la pressione lunga, il fumetto di quel tipo non compare più.
  - **Palestra**: quattro righe. Persone in sala adesso (con lo stato degli attrezzi di oggi; tocca per l'affollamento), **Mappa**, **Prenota** (apre le prenotazioni come pagina dell'app, con la stessa grafica della finestra dell'ingresso), **Timer**. Il calendario degli allenamenti è in **Progressi › Calendario**: si passa dall'uno all'altro con le pillole in basso o scorrendo di lato.
- **Progressi**:
  - **Progressi** e **Calendario** sono due pillole che galleggiano in basso, sopra il menu (con un allenamento ridotto in corso salgono sotto il titolo, per non impilare tre barre in basso);
  - periodo (**scheda attuale**, la prima e quella di partenza, poi 4 settimane e 3 mesi) e tre numeri in alto: allenamenti, serie andate bene, carico;
  - come ti senti settimana per settimana, con la linea della nuova scheda;
  - risultati per gruppo muscolare e per esercizio, con l'avviso "da controllare";
  - costanza nelle ultime 12 settimane, serie a settimana rispetto alla scheda, record personali;
  - toccando un esercizio: carico per seduta, ripetizioni rispetto all'obiettivo, voti serie per serie, note;
  - **Storico delle schede**: le schede precedenti e cosa è cambiato.
  - Prima del primo allenamento si può premere **Vedi con dati di esempio**.
- **Nuovo allenamento** (facoltativo): si accende in **Profilo › Opzioni › Allenamento**. Spento, resta tutto come descritto sotto. Si può accendere e spegnere anche a metà allenamento senza perdere le serie.
  - Tre viste della stessa sessione, con **un solo cronometro**: cambiare vista o pagina non tocca il tempo totale, il recupero e la serie in corso. Il tempo resta giusto anche a schermo spento, e l'allenamento si ritrova riaprendo l'app nello stesso giorno.
  - **Scheda**: la tabella classica. **Diario**: gli esercizi si aprono uno sotto l'altro, in qualsiasi ordine, anche tutti insieme (*Apri tutti*); **Nota** e **Tipo e dettagli** (riscaldamento, drop set, a cedimento, recupero, muscoli, attrezzo, pesi settimana per settimana). **Focus**: a schermo intero, guida serie, recupero ed esercizio dopo.
  - **Gesti**: chili e ripetizioni si trascinano di lato (un tocco al centro per scriverli); si scorre a destra per segnare una serie, a sinistra per toglierla; un tocco su una serie per correggerla. Il tipo e le etichette veloci finiscono nella nota della serie, che il trainer vede.
  - La barra sopra il menu è staccata e del colore del tema: nelle altre pagine c'è sempre, in Allenati solo durante il recupero, e si svuota col tempo che passa.
  - In fondo alla tabella: **Termina allenamento** e **Annulla** (non registra le serie di oggi).
- **Durante l'allenamento**:
  - l'animazione dell'esercizio compare sfumata sotto la barra del tempo e svanisce dietro al nome. A sinistra del nome c'è l'icona della posizione (apre la mappa sull'attrezzo). Sotto al nome ci sono la nota del trainer e la tua nota, scritta direttamente senza riquadro (la vedi anche nella Scheda);
  - l'animazione parte da sola appena apri l'esercizio. Tirandola giù, sotto al nome si costruisce **Come si esegue** mentre tiri. Se lasci dopo averla tirata abbastanza restano solo animazione, note e come si esegue (le serie si nascondono); **Torna alle serie** o un altro tiro le riportano. Se lasci prima torna tutto com'era;
  - scorrendo, il nome dell'esercizio resta fisso in alto con lo stesso carattere e sotto di lui l'intestazione delle serie (Serie, Prec., Kg, Rip);
  - in **«Ultima volta»** ogni serie mostra l'ultima seduta e, sfumata a sinistra, quella prima: si **scorre** per vedere le precedenti, con la data. Tenendo premuto compaiono tutte insieme sopra la riga, anche con la faccina. Si chiude toccando altrove o scorrendo. Il riquadro **Le volte precedenti** in fondo all'esercizio si accende in **Profilo › Opzioni › Allenamento**;
  - **scorrendo di lato** si passa all'esercizio prima o dopo;
  - in alto a sinistra la **lettera e il nome della scheda**, con il numero dell'esercizio, a destra **Prossimo** con il nome del prossimo esercizio (sull'ultimo diventa **Termina**). Sotto il nome dell'esercizio c'è **Fai dopo** (per esempio se l'attrezzo è occupato): passa al prossimo e l'esercizio lasciato indietro torna alla fine, quando il tasto in alto diventa **Da recuperare** (in arancione) invece di Termina. **Termina** e **Ferma** aprono il **riepilogo**: minuti, serie fatte, kg sollevati, confronto in percentuale con l'ultima volta dello stesso giorno (sugli stessi esercizi), record battuti e quante serie sono andate bene, così così o male; da lì *Vedi i progressi* o *Torna a Oggi*; sotto, la barra a tacche: ogni tacca si riempie man mano che fai le serie di quell'esercizio. La serie da fare adesso ha il bordo rosso. In basso: **tempo totale**, **tempo su questo esercizio** e **pausa**; sotto, **Annulla** (chiede conferma e non registra le serie di oggi), **Togli focus** (l'allenamento continua nella barra sopra il menu) e **Ferma** (chiede conferma, salva le serie fatte nei progressi e apre il riepilogo);
  - con **+ Aggiungi serie** compare anche **− Togli serie**, che toglie l'ultima serie aggiunta;
  - i **kg** partono già con il peso dell'ultima volta (serie per serie; se non c'è, quello della scheda): si possono cambiare. La freccia nell'intestazione delle serie apre il **peso settimana per settimana**;
  - sui **kg** tieni premuto: trascinando **in su** copi il peso della serie sopra (per la prima serie, quello dell'ultima volta); trascinando **in giù** si apre un righello dei pesi (da 0 a 300 kg): più veloce muovi il dito, più pesi scorrono. Quando lasci il dito, il peso sotto la riga rossa è scritto nella serie;
  - sotto ogni serie ci sono sempre le **tre faccine** (male, così così, bene) e la **nota**. Premendo la spunta la serie è fatta e parte il recupero, senza domande. Le note delle serie arrivano al trainer insieme alle faccine.
- **Oggi** è la Home: risponde a *cosa faccio oggi, come sto andando, cosa mi aspetta*. Dall'alto:
  - una riga piccola con l'info della scheda (da quando è attiva e quando è stata aggiornata);
  - la card **Allenamento di oggi**: lettera e nome del giorno, numero di esercizi e di serie, **durata stimata** (45" per serie più i recuperi), i muscoli principali e **un solo tasto**: **Inizia** (diventa **Continua** se l'allenamento è in corso, **Rifai** se oggi l'hai già fatto). **Vedi esercizi** apre la sezione Allenamento con la scheda completa;
  - **Questa settimana**: i giorni con gli allenamenti fatti;
  - **Prossima prenotazione** (lezione o fascia di sala, col colore del tema): toccandola si apre la pagina Prenotazioni su quel giorno;
  - uno **spunto**: un record battuto negli ultimi 10 giorni, oppure il gruppo muscolare fermo da più giorni;
  - i widget veloci (recupero, ultimo timer, ultimo allenamento, settimana, record, presenze, mappa; l'abbonamento non è più tra quelli di partenza ma si può riaggiungere).
  Tutto si accende e si spegne in **Profilo › Opzioni**. La tabella completa (con la freccia che apre pesi settimana per settimana e note, o *Nessun peso registrato*) è in **Allenamento** e in **Scheda**.
- **Scheda**: la matita accanto a "La tua scheda" permette di cambiare i testi, anche il titolo del giorno. Gli esercizi sono in tabella (serie, ripetizioni, kg) con le note sotto ogni esercizio. La freccia a destra di ogni esercizio apre il **peso settimana per settimana** (il più alto di ogni settimana, in una striscia da un bordo all'altro dello schermo): **verde** se è salito, **rosso** se è sceso, **grigio** se è uguale. La stessa freccia c'è nella vista Interattiva, durante l'allenamento e nella pagina dell'esercizio (Ultime volte). I superset stanno in un riquadro unico, con serie e ripetizioni nelle stesse colonne degli altri esercizi, anche nella vista Interattiva. La vista **Interattiva** ha una linea del tempo a sinistra: un pallino per esercizio che si riempie man mano che segni le serie, poi diventa una spunta e la linea diventa rossa fino al prossimo esercizio. Passando da Lista a Interattiva la linea si disegna dall'alto e serie e recuperi compaiono uno dopo l'altro. Scorrendo, la scritta "La tua scheda" sparisce e il titolo del giorno sale accanto alla lettera.
- **Animazioni degli esercizi**: in cima all'esercizio. Tirando giù un poco parte l'animazione, tirando di più si apre a schermo intero (si chiude tirando giù di nuovo). Si cercano in quest'ordine:
  - prima il video in `assets/video/`, poi la GIF in `assets/anim/`;
  - nome dell'esercizio in minuscolo con i trattini: "Panca piana" → `panca-piana.gif` o `panca-piana.mp4`, "Curl su panca 60°" → `curl-su-panca-60.gif`;
  - le GIF con lo sfondo bianco vengono scurite da sole per stare sul tema scuro;
  - usa solo animazioni di cui hai i diritti. Finché il file manca l'app mostra un segnaposto.
- **Schermata d'ingresso**: facciata in loop, cerchio **Accedi** e card **Prenotazioni** (vedi sopra). Card e finestra delle prenotazioni seguono il tema dell'app: chiare o scure, col colore scelto.
- **Striscia in alto**: in ogni sezione col menu in basso, sopra al titolo, c'è una striscia sottile in diagonale, piena, del colore del tema. Si toglie da **Opzioni › Oggi › Striscia colorata in alto** (senza striscia, il rosso dell'ingresso esce del tutto verso l'alto).
- **Affollamento**: in **Allenamento**, sotto *Inizia allenamento*, una riga dice quante persone sono in sala e quali dei tuoi attrezzi sono probabilmente occupati (chi di solito arriva a quest'ora entra nella stima ma non viene contato a parte). Toccandola si apre il dettaglio: per ogni esercizio del giorno scelto, l'ora in cui ci arriverai se inizi adesso, quante persone potrebbero esserci sullo stesso attrezzo e una barra verde, gialla o rossa. Se il primo attrezzo è affollato, l'app consiglia da quale esercizio libero partire. Nella scheda compare un'icona gialla o rossa accanto agli esercizi a rischio e, durante l'allenamento, accanto al prossimo esercizio.
  - Come si calcola: lo script guarda chi è in sala (entrata senza uscita) e chi di solito entra a quest'ora (stesso giorno della settimana nelle ultime 4 settimane, o spesso nelle ultime 2). Per ognuno stima il giorno di scheda: quello che ha già iniziato oggi, altrimenti il successivo nella sua rotazione, con una probabilità che dipende da quanto la rispetta. Poi calcola quando sarà su ogni attrezzo (5 minuti di riscaldamento, serie × (lavoro + recupero), 1 minuto e mezzo per cambiare) e lo confronta con i tuoi esercizi. Le aree (tappetini) non contano, la rastrelliera dei manubri vale per tre.
  - All'app arrivano solo fasce anonime (attrezzo, da, a, probabilità): nessun nome. Si aggiorna ogni 2 minuti quando sei in Oggi, oppure con **Aggiorna**.
- **Mappa** (Palestra › Mappa): la pianta vera della palestra in 3D, dal disegno del titolare. Trascinando col dito si ruota (destra/sinistra) e si inclina (su/giù); **Pianta** la mostra dall'alto. Gli attrezzi sono blocchi con il nome sul pavimento: bianchi quelli dell'allenamento di oggi, rosso quello selezionato. Toccandone uno si apre la sua scheda con gli esercizi che lo usano. Sotto la mappa c'è l'elenco **Non ancora sulla mappa**: attrezzi delle schede che vanno ancora posizionati. La stessa pianta, piccola, è nella pagina dell'esercizio (Dove si trova). È alleggerita per i telefoni: blocchi con 3 facce visibili invece di 5, pavimento senza griglia, niente ombre e sfocature, rotazione limitata a ±75°, un solo aggiornamento per fotogramma mentre trascini (nomi nascosti durante il trascinamento).
- **Timer** (Palestra › Timer): Tabata, EMOM, AMRAP, For Time, intervalli, recupero, conto alla rovescia e cronometro con giri. Prima della partenza c'è una preparazione; suona e vibra a ogni cambio, con i bip negli ultimi 3 secondi, e tiene lo schermo acceso.
- La matita "Personalizza" non c'è più: per modificare l'app si usa **Profilo › Personalizza l'app**, oppure si tiene premuto il logo.
- **Allenamento classico, oggi contro ultima volta**: la serie in corso è una scheda aperta con la fascia colorata (*Stai facendo la serie 2*). Chili e ripetizioni si cambiano con il righello in basso, o scrivendo: secondo tocco sulla casella. Accanto c'è la differenza con l'ultima volta, sotto le faccine, la nota e il grafico di quella serie nelle ultime sedute. Dopo *Serie N fatta* parte il **recupero in grande** al posto del righello, con la serie che ti aspetta; toccando chili o ripetizioni torna il righello e il tempo resta nel tasto. Se superi il tuo massimo di sempre la serie si accende con **Nuovo record** (e prima di farla l'app ti avvisa). **Salta** toglie una serie senza registrarla: toccandola torna da fare. Nelle altre serie faccina e nota si aprono dal tasto a destra; toccando una serie la si corregge. Se cambi peso, le serie dopo con lo stesso peso ti seguono. Se l'ultima volta hai chiuso tutte le serie, l'app propone il peso successivo.
- **Tema chiaro o scuro**: Profilo › Opzioni › **Aspetto** (Automatico segue il telefono, Chiaro, Scuro), **Colori** (Classici, oppure *Ardesia e corallo*: grigio-blu con il rosso corallo; un colore principale scelto apposta resta quello) e **Carattere** (Col tema, Sportivo, Nunito). Con *Col tema* il tema chiaro usa Nunito, quello scuro il carattere sportivo. Nel gestionale si cambia con il tasto sole/luna in alto, accanto a Esci.
- Il titolo del giorno cambiato in Scheda (matita) compare uguale in Oggi, nella prima schermata, durante l'allenamento e nel widget.
- **Profilo**: sotto il nome 4 dati in griglia 2×2, senza riquadri: **Abbonamento** (tipo e stato), **Inizio e fine** (date e giorni rimasti), **Certificato medico** (Ok, Scaduto o Manca, con la scadenza), **Pagamenti** (Ok o Da rinnovare, con l'ultimo pagamento registrato nel foglio). Subito sotto ci sono le Opzioni. Le presenze sono in Progressi e nel Calendario.
- Un iscritto senza scheda può comunque entrare e vedere il profilo: in Oggi legge "Non è ancora pronta".

### Installare l'app da Chrome

Su Android apri l'indirizzo dell'app in Chrome: compare **Installa app** (oppure menu ⋮ › **Installa app**). Anche **Profilo › Installa l'app sul telefono** apre la stessa finestra. Su iPhone: Safari › Condividi › **Aggiungi alla schermata Home**.

L'app installata si apre a tutto schermo e funziona anche senza rete. Tenendo premuta l'icona compaiono le scorciatoie **Entra in palestra**, **Scheda di oggi** e **Profilo**.

Funziona solo dall'indirizzo https di GitHub Pages, non aprendo il file dal computer.

### Widget sul telefono

Chrome non crea widget veri: i widget arrivano con l'**APK Android**. Dopo averlo installato tieni premuto sulla schermata Home › **Widget** › **Fitness Center**. Il widget mostra l'allenamento di oggi, se sei in palestra e gli avvisi di scadenza, con i tasti **Entra** e **Scheda**. Si aggiorna ogni volta che apri l'app.

## Prenotazioni (schede Lezioni e Prenotazioni)

- **Lezioni** è l'orario della settimana, una riga per ogni fascia della sala o corso. Lo script la crea da solo la prima volta con l'orario attuale (sala attrezzi 7:00–18:00 a fasce di 1 h 30, Pilates mattina, Functional training, Wal & Core, dal lunedì al venerdì): **controllalo e correggilo**.
  - **Giorni**: `Lun-Ven`, `Lun, Mer, Ven`, `Sab` oppure `Tutti`;
  - **Tipo**: `Sala` per le fasce della sala attrezzi (in app diventano i riquadri che scorrono), `Corso` per i corsi;
  - **Posti**: quanti possono prenotare; **Istruttore** compare accanto all'orario; **Attiva** = `No` nasconde la riga senza cancellarla.
- **Prenotazioni** ha una riga per ogni prenotazione: data, ora, lezione, iscritto, stato (`Prenotato`, `In attesa`, `Disdetto`). Puoi correggere lo stato a mano.
- Si prenota fino a 7 giorni avanti. Con l'abbonamento scaduto l'app non fa prenotare.
- Dopo aver aggiornato lo script non serve fare altro: le due schede compaiono alla prima prenotazione aperta dall'app.

## Il tornello

Per ora l'ingresso lo registrano l'app (swipe) o la reception. Quando l'app rifiuta un ingresso, lo scrive nella scheda **Tentativi** del foglio (data, ora, iscritto, motivo, stato: Da gestire, Fatto entrare, Annullato, Entrato, chi l'ha gestito e quando): la reception lo vede nel gestionale. Se poi l'iscritto entra in un altro modo, il tentativo si chiude da solo. Ogni ingresso è una riga nella scheda **Ingressi**, con la colonna Origine (app, reception). Quando collegheremo il tornello scriverà nella stessa scheda con Origine "tornello": cruscotto e presenze funzioneranno senza modifiche.

## Come funziona ogni giorno

- **Il trainer cambia la scheda** in `gestione.html`. L'app dell'iscritto la scarica quando viene aperta. Le note personali dell'iscritto restano.
- **L'iscritto si allena**: le faccine e le note arrivano nella scheda Feedback del foglio pochi secondi dopo, serie, kg e ripetizioni nella scheda Allenamenti. Senza rete restano sul telefono e partono appena torna la connessione.
- **Il trainer legge**:
  - in `gestione.html` apri **Allenatori** (o **I miei iscritti**): ogni iscritto con faccine, note e grafici; oppure la scheda Feedback di un iscritto;
  - il pallino rosso nell'elenco indica quanti feedback sono arrivati negli ultimi 14 giorni.
- **Sospendere un iscritto**: Profilo › Stato › Sospeso. Non può più entrare e l'app non scarica la scheda (tiene quella già salvata).

## L'APK Android

Gli iscritti la scaricano dall'app web: **Profilo › Scarica l'app Android** (compare solo sui telefoni Android). Il file è `download/FitnessCenter.apk` sul sito; l'app spiega come installarlo (permesso "app sconosciute", Play Protect › Installa comunque).

Dalla versione 2.1 l'APK è firmato con la chiave della palestra (`apk/release`, sul computer, **mai su GitHub**). Conservane una copia: senza quella chiave non si possono pubblicare aggiornamenti installabili sopra l'app che gli iscritti hanno già.

Dalla versione 2.0 l'APK apre l'app dal sito GitHub Pages, quindi si aggiorna da solo quando aggiorni i file su GitHub. Senza rete usa la copia che ha dentro. Va ricompilato solo se cambia l'indirizzo del sito, oppure per cambiare il widget o l'icona.

## Area allenatori

Stesso indirizzo del gestionale: il PIN decide dove si entra. Il titolare la apre col tasto **Area allenatori** e torna indietro con **Torna al gestionale**.

- **Iscritti**: in alto le **Schede da fare** (chi non ha una scheda o ce l'ha da almeno 8 settimane), poi i propri iscritti, con **Tutti** per vedere anche gli altri. Un tocco apre subito la scheda. Da qui si crea anche un **Nuovo iscritto**.
- **Compilare una scheda**:
  - i giorni sono in alto (**A, B, C…**, fino a 6): **+** ne aggiunge uno, l'icona accanto al titolo lo duplica;
  - **Aggiungi esercizi** apre l'elenco (circa 80 esercizi più quelli già usati in palestra), con ricerca e gruppi muscolari: si toccano uno dopo l'altro. Se manca, si scrive il nome e si crea. Serie, ripetizioni, recupero, muscoli e attrezzo arrivano già compilati e si correggono;
  - ogni esercizio ha **serie, ripetizioni, recupero, kg**; aprendo i dettagli ci sono attrezzo, muscoli, tempo di esecuzione, dettaglio, timer di tenuta, nota per l'iscritto, schemi pronti (forza, massa, definizione, riscaldamento) e lo spostamento in un altro giorno;
  - **Unisci in superset** lega due esercizi vicini: giri e recupero valgono per tutto il gruppo;
  - sotto al titolo: esercizi, serie, durata stimata e serie per muscolo;
  - **Parti da…**: una scheda pronta, la scheda di un altro iscritto, una scheda vuota, oppure Excel;
  - **Vista tabella** è la vecchia griglia, comoda al computer per modificare tante righe.
- **Schede pronte**: modelli condivisi tra gli allenatori (scheda **Modelli** del foglio, si crea da sola). **Dai a un iscritto** la copia nella sua scheda, da controllare e salvare. Un modello lo modifica o elimina chi l'ha fatto, o il titolare; gli altri ne fanno una copia.
- **Stampa**: il modulo cartaceo della palestra, fronte e retro, già compilato (istruttore, nome, cognome, data, allenamenti, note). Si sceglie **A4 o A5**, se mostrare kg e recuperi, e le **caselle delle sedute** da barrare quando avanza un riquadro. **Modulo vuoto** stampa quello da scrivere a mano. Si stampa ciò che si vede, anche se non è ancora salvato.
- **Andamento** e **Ingressi**: come nel gestionale; Andamento mostra solo i propri iscritti.

## Allenatori e accessi

Ognuno entra nel gestionale con il suo accesso:

| Chi | Come entra | Cosa vede |
|---|---|---|
| Titolare | password del titolare (menu 2), oppure un PIN con ruolo "titolare" | tutto, compresi pagamenti, incassi, tutti gli allenatori e Accessi e PIN |
| Allenatore | il suo PIN di 6 cifre | la sua **Area allenatori**: iscritti, schede, schede pronte, andamento dei suoi, ingressi. Non vede pagamenti, incassi, gli altri allenatori e i PIN |

- L'allenatore parte dai **suoi** iscritti ma può scegliere **Tutti**.
- Il trainer dell'iscritto si sceglie da un **menu a tendina** con i nomi del foglio Trainer: niente doppioni come "Marco" e "marco R.".
- Un iscritto creato da un allenatore gli viene assegnato in automatico.
- Ogni scheda ricorda **chi l'ha fatta** e **chi l'ha modificata per ultimo** (colonne "Creata da" e "Modificata da" in Piani, e nello storico della tab Scheda).
- In **Allenatori › Accessi e PIN** il titolare crea gli allenatori, mostra il PIN, ne genera uno nuovo (il vecchio smette subito di funzionare), cambia il ruolo e disattiva chi se ne va. Chi è disattivato non entra più, ma i suoi iscritti e le sue schede restano.
- Dopo 10 PIN sbagliati, da chiunque, i PIN si bloccano per 15 minuti. La password del titolare funziona sempre.
- I PIN sono scritti nel foglio Trainer: il foglio lo apre solo il titolare. Gli allenatori usano il gestionale, non il foglio.

## Laboratorio: biomeccanica (prova)

Pagina di prova separata dall'app: `lab/` (sul sito: `…/fitness-center/lab/`; il vecchio indirizzo `lab/squat/` rimanda lì). Si sceglie l'esercizio, il telefono lo riprende, conta le ripetizioni e misura ognuna. Alla fine mostra il riepilogo, compresa la "fatica": quanto l'ultima salita è più lenta della più veloce. Con "Prova con un video" analizza un video già girato.

| Esercizio | Come riprendere | Cosa misura |
|---|---|---|
| **Squat** | di lato, corpo intero | angolo minimo del ginocchio, discesa/salita, inclinazione del busto |
| **Curl bicipiti** | di fronte (due braccia, anche alternate) o di lato (un braccio) | angolo minimo del gomito, salita/discesa, slancio del busto, gomiti che vanno avanti; ripetizioni per braccio |
| **Alzate laterali** | di fronte | altezza del braccio (90° = parallelo al pavimento), salita/discesa, differenza sinistro-destro, slancio |

- Quando le due braccia lavorano insieme, la ripetizione conta una volta (S+D). Alternate, conta ogni braccio.
- La pagina non riconosce l'esercizio: conta quello scelto. Una ripetizione parte solo dopo aver visto la posizione di riposo (in piedi, braccia distese, braccia lungo i fianchi).
- **Tutto sul telefono**: la posa la trova MediaPipe Pose Landmarker (licenza Apache 2.0, uso commerciale libero) dentro il browser. Il video non viene inviato a nessuno, si tengono solo i numeri.
- **Pronto per l'app vera**:
  - `lab/biomech/core.js` fa i calcoli: filtro One-Euro, angoli e conteggio, portati da padel-vision.
  - `lab/biomech/exercises.js` descrive gli esercizi. Uno nuovo è una voce in più.
  - Nessuno dei due dipende dal browser. `lab/biomech/pose.js` collega MediaPipe; nell'app nativa si sostituisce con ML Kit Pose, che usa gli stessi 33 punti.
- **Prova dei calcoli**: `node lab/biomech/core.test.mjs`. Contiene serie simulate di squat, alzate a due braccia, curl alternati e curl con slancio, con rumore e fotogrammi persi.
- **Limiti**:
  - Una sola telecamera, quindi i numeri sono stime: confrontali tra serie riprese nello stesso modo.
  - Serve una pagina https (il sito lo è).
  - Nell'APK non funziona ancora: va aggiunto il permesso della fotocamera.
- I modelli YOLO usati in padel-vision hanno licenza AGPL e per un'app venduta alle palestre non vanno bene senza licenza a pagamento. Per questo qui si usa MediaPipe.

## Limiti di questo primo approccio

- L'ingresso con lo swipe si fida del telefono: chi ha il codice di un altro potrebbe registrarne l'ingresso. Per una prova va bene; con il tornello il controllo vero lo farà il tornello.
- Il PIN è comodo ma corto: se un allenatore se ne va o il PIN gira, generane uno nuovo o disattivalo. Per più palestre servirà un accesso con account vero.
- Le risposte di Google arrivano in 1–2 secondi. L'app tiene sempre la scheda sul telefono, quindi in palestra funziona anche senza rete.
- I feedback possono contenere informazioni sulla salute ("spalla che tira"). Tieni il foglio nell'account della palestra e non condividerlo, e informa gli iscritti che le note arrivano al trainer.
- Gli attrezzi nuovi si piazzano dal gestionale, sezione **Mappa**: non serve aggiornare l'app.
