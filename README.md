# FitTrack

Diario di allenamento personale per chi si allena in casa: schede, allenamento serie per serie con il timer di recupero, progressi, peso corporeo e creatina.

Funziona offline, si installa sulla schermata Home dell'iPhone e tiene i dati solo sul dispositivo: niente account, server o tracciamento.

## Cosa fa

- **Home:**
  - il prossimo allenamento consigliato, oppure quello in corso;
  - l'obiettivo della settimana;
  - creatina e peso di oggi;
  - il calendario del mese, con il dettaglio di ogni giorno.
- **Workout:**
  - le schede, con i suggerimenti di progressione;
  - l'editor delle schede;
  - il catalogo di 35 esercizi, con immagini e tecnica;
  - importazione ed esportazione dei file.
- **Allenamento in corso:**
  - serie a ripetizioni, a tempo o cardio;
  - recupero con avviso;
  - modifiche al volo e note;
  - riepilogo finale con i nuovi record.
- **Stats:**
  - progressi per settimana, gruppo muscolare ed esercizio;
  - storico con il dettaglio di ogni allenamento;
  - andamento del peso.
- **Impostazioni:** aspetto, obiettivo settimanale, giorni di riposo, avvisi, backup.

Le regole e i formati dei dati sono nella [specifica funzionale](docs/specifica-funzionale.md). Decisioni e fasi del lavoro sono nel [piano di lavoro](docs/piano-di-lavoro.md).

## Sull'iPhone

- **Installare:** apri il sito in Safari, tocca Condividi e poi «Aggiungi alla schermata Home».
- **Dati:**
  - restano sul telefono;
  - l'app installata e Safari hanno archivi separati;
  - rimuovere l'app dalla schermata Home cancella i suoi dati.

  Esporta un backup ogni tanto da **Impostazioni → Dati e backup** e conservalo fuori dal telefono, per esempio su iCloud Drive.
- **Aggiornamenti:** si scaricano da soli. Si applicano quando l'app va in background, mai durante un allenamento.
- **Icona:** resta quella del giorno in cui hai aggiunto l'app, perché gli aggiornamenti non la cambiano. Per avere quella nuova: esporta un backup, rimuovi l'app, aggiungila di nuovo da Safari e importa il backup.
- **Limiti delle app web su iPhone:**
  - l'avviso di fine recupero suona solo con l'app aperta e lo schermo acceso, ma al ritorno i timer sono comunque esatti;
  - la vibrazione non è disponibile.

## Sviluppo

Serve Node.js 22 o successivo; la versione usata è indicata in `.nvmrc`.

```sh
npm install      # una volta, e dopo ogni cambio delle dipendenze
npm run dev      # app in sviluppo su http://localhost:5173
npm test         # test delle regole e delle schermate
npm run check    # controllo di tipi, componenti e accessibilità
npm run build    # versione da pubblicare, nella cartella dist/
npm run verify   # check, test e build in sequenza
```

`npm run preview:build` crea la build e la serve su http://localhost:4173 con il service worker attivo, come sul sito pubblicato. Così si provano offline e aggiornamenti.

**Sull'iPhone, prima di pubblicare:**
1. collega l'iPhone alla stessa rete Wi-Fi del Mac;
2. avvia `npm run dev -- --host` (se un altro `npm run dev` è già acceso, aggiungi `--bypass-lock`: il secondo usa la porta successiva);
3. apri in Safari l'indirizzo «Network» che compare nel terminale.

I dati di quell'indirizzo sono separati da quelli dell'app installata, quindi si può provare liberamente. Lì però il service worker non parte, perché l'indirizzo non è HTTPS: l'offline si prova solo con la build.

Solo con `npm run dev`, in **Impostazioni** compare la sezione **Sviluppo**. Serve a:
- caricare il backup demo (un anno di dati);
- avviare un allenamento di prova e i timer brevi;
- aprire il catalogo dei componenti dello stile.

Nella build pubblicata non esiste.

### Struttura del codice

| Cartella | Contenuto |
|---|---|
| `src/lib/domain` | Regole dell'app, senza interfaccia: allenamento, percentuali, progressione, statistiche, calendario. |
| `src/lib/data` | Archivio IndexedDB, backup, importazione e migrazione dalla v1. |
| `src/lib/state` | Stato dell'app, azioni con messaggi e annullamento, percorsi. |
| `src/lib/ui` | Stile "Sport scuro", componenti di base, formati di numeri e date. |
| `src/screens` | Le schermate, una cartella per sezione. |
| `public/exercises` | Le immagini del catalogo. |
| `tests` | Prove con il backup demo e gli esempi della specifica. |

I test stanno accanto ai file che provano (`*.test.ts`).

## Pubblicazione

Ogni push su `main` avvia il workflow **Deploy FitTrack**. Il workflow esegue controlli, test e build; se passano tutti, pubblica la cartella `dist/` su GitHub Pages. Gli altri branch, compreso `develop`, non pubblicano nulla.

In **Settings → Pages** la sorgente deve essere **GitHub Actions**.

### Dalla v1 alla v2 sull'iPhone

La v2 usa lo stesso indirizzo e lo stesso nome del service worker della v1, quindi l'app già installata si aggiorna da sola.

**Prima di pubblicare:**
1. esporta un backup completo dalla v1;
2. non rimuovere l'app dalla schermata Home: rimuoverla cancella anche i dati.

**Cosa succede dopo:**
- **Prima apertura.** La v2 prende il posto della v1, elimina le vecchie cache dell'app e legge i dati della v1 senza cancellarli. Un messaggio in Home dice cosa ha recuperato.
- **Allenamento in corso nella v1.** Prosegue nella v2, con i tempi giusti.
- **Se compare ancora la v1** (succede se l'avevi aperta pochi minuti prima): chiudi l'app e riaprila.
- **Dati scritti dopo dalla v1,** per esempio da una vecchia pagina rimasta aperta: alla riapertura la v2 aggiunge solo le novità. Ciò che hai eliminato nella v2 non ricompare.

## Crediti

- Immagini degli esercizi dal livello gratuito del [RepDB exercise dataset](https://github.com/RepDB/exercise-dataset). Attribution: [Exercise data by RepDB (repdb.co)](https://repdb.co). Vedi i [termini di licenza del dataset](https://github.com/RepDB/exercise-dataset/blob/main/LICENSE-DATA.md).
- Icone delle schede da Hugeicons, UIX Icons e IconOven (licenza MIT) e da MingCute (licenza Apache 2.0). Copyright e licenze sono indicati in `public/icons/workout-icons.svg`.
- Icone dell'interfaccia da [Phosphor Icons](https://phosphoricons.com), licenza MIT, Copyright (c) 2023 Phosphor Icons. Entrano nell'app solo quelle elencate in `src/lib/ui/icons.ts`.
