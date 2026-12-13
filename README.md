# FitTrack

Diario di allenamento personale: schede, allenamenti, progressi e peso corporeo. Funziona offline e si installa sulla schermata Home dell'iPhone. I dati restano sul dispositivo.

> **Versione 2 in costruzione** sul branch `v2-rebuild`. La versione pubblicata resta la v1, finché la v2 non arriva su `main`.

## Documenti

- [Specifica funzionale](docs/specifica-funzionale.md): cosa fa l'app, con regole e formati dei dati.
- [Piano di lavoro](docs/piano-di-lavoro.md): decisioni, struttura del codice e fasi.

## Sviluppo

Serve Node.js 22 o successivo; la versione usata è indicata in `.nvmrc`.

```sh
npm install      # una volta, e dopo ogni cambio delle dipendenze
npm run dev      # app in sviluppo su http://localhost:5173
npm test         # test delle regole
npm run check    # controllo di tipi e componenti
npm run build    # versione da pubblicare, nella cartella dist/
npm run verify   # check, test e build in sequenza
```

Per provare l'app sull'iPhone collegato alla stessa rete Wi-Fi, avvia `npm run dev -- --host` e apri in Safari l'indirizzo "Network" che compare nel terminale.

`npm run preview:build` crea la build e la serve su http://localhost:4173 con il service worker attivo, come sul sito pubblicato.

Solo con `npm run dev`, in **Impostazioni** compare la sezione **Sviluppo**. Serve a:
- caricare il backup demo (un anno di dati);
- avviare un allenamento di prova;
- aprire il catalogo dei componenti dello stile.

Nella build pubblicata non esiste.

## Pubblicazione

Ogni push su `main` avvia il workflow **Deploy FitTrack**, che esegue controlli, test e build. Se passano tutti, pubblica la cartella `dist/` su GitHub Pages. Gli altri branch, compreso `develop`, non pubblicano nulla.

In **Settings → Pages** la sorgente deve essere **GitHub Actions**.

### Dalla v1 alla v2 sull'iPhone

La v2 usa lo stesso service worker della v1, quindi l'app già installata si aggiorna da sola. Al primo avvio la v2 legge i dati salvati dalla v1 senza cancellarli. Prima di pubblicarla:

1. esporta un backup completo dalla v1;
2. non rimuovere l'app dalla schermata Home, perché rimuoverla cancella anche i dati.

## Crediti

- Immagini degli esercizi dal livello gratuito del [RepDB exercise dataset](https://github.com/RepDB/exercise-dataset). Attribution: [Exercise data by RepDB (repdb.co)](https://repdb.co). Vedi i [termini di licenza del dataset](https://github.com/RepDB/exercise-dataset/blob/main/LICENSE-DATA.md).
- Icone delle schede da Hugeicons, UIX Icons e IconOven (licenza MIT) e da MingCute (licenza Apache 2.0). Copyright e licenze sono indicati in `public/icons/workout-icons.svg`.
- Icone dell'interfaccia da [Phosphor Icons](https://phosphoricons.com), licenza MIT, Copyright (c) 2023 Phosphor Icons. Entrano nell'app solo quelle elencate in `src/lib/ui/icons.ts`.
