# FitTrack v2 — Piano di lavoro

> Come costruiamo la nuova app descritta nella [specifica funzionale](specifica-funzionale.md).
>
> - Si lavora sul branch `v2-rebuild`.
> - `develop` e `main` restano intatti finché la v2 non è pronta.

---

## 1. Decisioni prese (12 dicembre 2026)

| Tema | Decisione |
|---|---|
| Stile | **B · Sport scuro:** scuro, energico, accento arancio, anelli e numeri in primo piano. Disponibile anche una variante chiara. |
| Struttura | 3 sezioni: **Home · Workout · Stats** |
| Novità | M1 esercizi a tempo e distanza, M2 allenamento flessibile, M6 note |
| Eliminato | Check-in di recupero |
| Rimandato | Mappa dei muscoli, poi M3, M4, M5, M7 (§8) |
| Tecnologia | Vite + Svelte 5 + TypeScript, test con Vitest |
| Nome dell'app | Resta FitTrack; si può cambiare in un attimo |

## 2. Struttura dell'app

| Sezione | Cosa contiene |
|---|---|
| **Home** | Saluto e data. Obiettivo settimanale e settimane consecutive. Prossimo allenamento consigliato, oppure quello in corso. Avvio di un allenamento libero. Calendario del mese con il giorno selezionato. Creatina e peso di oggi. |
| **Workout** | Schede: elenco, editor, progressione, importazione ed esportazione. Catalogo esercizi: ricerca, filtro, dettaglio, esportazione per l'AI. |
| **Stats** | La settimana in numeri. Serie per gruppo muscolare. Andamento per esercizio e record. Storico con filtri, dettaglio, note ed eliminazione. Peso corporeo. |
| Impostazioni | Raggiungibili da ogni sezione: aspetto, obiettivo, giorni di riposo, avvisi, schermo acceso, dati e backup, crediti. |
| Allenamento in corso | Una schermata a sé, a tutto schermo: in alto gli esercizi in miniatura, in basso i comandi della serie, sempre nello stesso punto. Quando si naviga altrove resta un richiamo sempre visibile, con il tempo o il recupero. |

## 3. Linee guida dello stile "Sport scuro"

Valori definiti nella Fase 2. L'elenco completo è in `src/lib/ui/theme.css`; un test ne verifica il contrasto.

| Elemento | Scuro (predefinito) | Chiaro |
|---|---|---|
| Fondo | `#0C0D0F` | `#F4F4F1` |
| Superfici | `#17191C`, `#1F2226` | `#FFFFFF`, `#ECECE8` |
| Testo | `#F4F4F2` | `#0E0E0E` |
| Testo secondario | `#969BA4` | `#5F636B` |
| Accento | Arancio `#FF5B1F` (testo `#FF6A30`), testo sopra `#1A0A03` | Arancio `#E8501A` (testo `#B93D0A`), testo sopra `#1A0A03` |

- **Tipografia:** font di sistema (SF Pro su iPhone), cifre tabellari. Tempi, carichi e percentuali in numeri grandi e pesanti.
- **Icone:** Phosphor (open source, licenza MIT), incluse nell'app. Le categorie delle schede hanno icone disegnate per FitTrack: un manichino con la zona allenata in evidenza, più semplice sotto i 20 px.
- **Forme:** angoli ampi; azioni principali grandi e facili da colpire col pollice.
- **Barra delle sezioni:** una capsula di vetro staccata dal fondo, con una pillola arancio che scivola sulla sezione scelta. Scorrendo in giù si rimpicciolisce e mostra solo le icone; risalendo, o in fondo alla pagina, torna intera. Durante un allenamento un anello intorno all'icona Workout mostra il recupero.
- **Grafici:** SVG disegnati su misura, nello stesso stile.
- **Movimento:** vivace ma rapido, circa mezzo secondo, e non blocca mai i tocchi.
  - Le sezioni entrano dal lato di quella toccata; le schede di Home e Stats una dopo l'altra. I numeri salgono fino al valore, anelli e grafici si disegnano.
  - Durante l'allenamento si muove ciò che cambia (serie completata, aggiunta o tolta, recupero), mai i comandi.
  - Le scintille sono riservate ai traguardi.
  - Si spegne con "Riduci movimento": tutto appare subito al suo posto.
- **Contrasto:** livello AA verificato su entrambi i temi.

## 4. Architettura tecnica

### Strumenti

| Cosa | Scelta | Perché |
|---|---|---|
| Linguaggio | TypeScript | Molti errori emergono prima ancora di aprire l'app. |
| Interfaccia | Svelte 5 | Componenti piccoli e veloci, transizioni integrate. |
| Build e anteprima | Vite | Ricarica istantanea. I file escono con un nome versionato, quindi niente più `?v=N` da aggiornare a mano. |
| Test | Vitest, con fake-indexeddb | Regole, migrazione e importazione verificate in automatico. |
| Archivio | IndexedDB, con la libreria `idb` | Capiente e con transazioni: l'importazione "tutto o niente" è garantita. |
| Offline e installazione | vite-plugin-pwa | Precarica app e immagini, aggiornamenti controllati. |
| Navigazione | Router minimo scritto da noi | Nessuna dipendenza in più. |
| Icone | Phosphor da npm | Funzionano offline; entrano nell'app solo quelle usate. |

Le dipendenze restano al minimo: nessuna libreria per grafici, date o gestione dello stato.

### Cartelle

```
index.html
package.json · vite.config.ts · tsconfig.json
public/            icone dell'app, immagini degli esercizi (da assets/repdb)
src/
  main.ts · App.svelte
  lib/domain/      tipi, catalogo, regole di calcolo (§7 della specifica): solo funzioni pure
  lib/data/        archivio IndexedDB, migrazione dalla v1, import/export, validazione
  lib/state/       stato dell'app e controller dell'allenamento (timer, azioni)
  lib/ui/          componenti dello stile: pulsanti, stepper, anelli, grafici, fogli
  lib/layout/      barra delle sezioni e richiamo dell'allenamento in corso
  screens/         home/ · workout/ · stats/ · session/ · settings/ · system/ · exercises/ (catalogo, scelta e dettaglio)
  dev/             strumenti dell'anteprima di sviluppo (assenti dalla build)
tests/fixtures/    fitbro-demo-year.json e dati v1 di esempio
docs/              specifica e piano
```

I file della v1 escono da questo branch; restano nella storia di `develop` e `main`.

### Pubblicazione

- **Workflow di GitHub Actions,** sempre e solo su `main`:
  1. installa le dipendenze;
  2. esegue controlli e test;
  3. fa la build;
  4. pubblica `dist/` su GitHub Pages.
- **Percorsi relativi,** così l'app funziona nella sottocartella di GitHub Pages.

### Anteprima

- **Sviluppo:** `npm run dev`, nel pannello browser (configurazione in `.claude/launch.json`).
- **Offline e aggiornamenti:** `npm run build`, poi `npm run preview`.
- **Sull'iPhone, prima del merge:**
  - si lancia `npm run dev -- --host` e si apre l'indirizzo del Mac in Safari, sulla stessa Wi-Fi;
  - lì i dati sono separati da quelli dell'app installata, quindi si può provare liberamente.

## 5. Fasi

Ogni fase si chiude allo stesso modo:
1. test superati;
2. prova nel browser a misura di iPhone, in chiaro e in scuro;
3. commit su `v2-rebuild`;
4. il tuo parere prima di proseguire.

### Fase 0 — Fondamenta

- Installare Node.js (versione LTS) con Homebrew.
- Creare il progetto Vite + Svelte 5 + TypeScript al posto dei file della v1.
- Configurare:
  - test e controlli di tipo;
  - PWA;
  - workflow di pubblicazione;
  - anteprima.

**Fatto quando:**
- `npm test` e `npm run build` passano;
- l'app vuota si apre nell'anteprima e si può installare.

### Fase 1 — Dati e regole (senza interfaccia)

- Tipi del modello v2 e catalogo dei 35 esercizi in TypeScript, con il tipo di misura.
- Tutte le regole di calcolo (§7) come funzioni pure.
- Archivio IndexedDB con scritture atomiche e archiviazione persistente.
- Migrazione automatica dalla v1.
- Importazione ed esportazione v1 e v2, con la conversione di plank e tapis roulant.

**Fatto quando:**
- ogni regola ha i suoi test;
- il backup demo (151 sessioni) si importa e i conteggi tornano;
- la migrazione da chiavi v1 simulate dà lo stesso risultato dell'importazione.

### Fase 2 — Stile e navigazione

- Valori dello stile Sport scuro: tema scuro predefinito, più chiaro e automatico.
- Componenti base:
  - pulsanti, stepper numerici, campi;
  - elenchi;
  - fogli di conferma;
  - anelli e grafici;
  - stati vuoti e avvisi.
- Le tre sezioni Home · Workout · Stats, con la navigazione e il richiamo dell'allenamento in corso.
- Caricamento del backup demo nell'anteprima, per provare subito con dati realistici.

**Fatto quando:** la navigazione è completa (schermate ancora vuote) e verificata in chiaro e in scuro.

### Fase 3 — Allenamento in corso

- Avvio da una scheda e allenamento libero.
- Serie a ripetizioni, a durata (con il timer della serie) e cardio.
- Recupero con ±15 s, salta e suono; pausa; schermo acceso.
- Modifiche al volo e note.
- Scarto, conclusione con riepilogo, salvataggio come scheda.
- Ripresa dopo una ricarica o una chiusura.

**Fatto quando:**
- i test del controller passano: ogni azione, la pausa, la ricarica;
- un allenamento completo funziona nel browser, dall'avvio al riepilogo.

### Fase 4 — Workout: schede ed esercizi

- Elenco delle schede.
- Editor completo:
  - aggiunta di più esercizi insieme;
  - valori secondo il tipo di misura;
  - riordino trascinando;
  - validazione.
- Duplica ed elimina.
- Suggerimenti di progressione.
- Catalogo con ricerca, filtro e dettaglio; esportazione per l'AI.
- Importazione ed esportazione delle schede.

**Fatto quando:** si crea una scheda da zero, la si modifica, la si avvia e si applica un suggerimento.

### Fase 5 — Home

- Saluto, obiettivo settimanale, settimane consecutive.
- Prossimo allenamento consigliato e allenamento in corso.
- Calendario con il giorno selezionato, la creatina e i giorni di riposo.
- Peso rapido.

**Fatto quando:** con i dati demo, i numeri mostrati coincidono con quelli calcolati nei test.

### Fase 6 — Stats e impostazioni

- La settimana in numeri e le serie per gruppo muscolare.
- Analisi per gruppo, con il gruppo scelto da un elenco.
- Andamento per esercizio e record.
- Storico con filtri, dettaglio, note ed eliminazione. Il dettaglio si apre anche dalle sessioni del giorno selezionato in Home, che nella fase 5 sono solo informative.
- Peso corporeo: grafico a 7, 30 e 365 giorni; aggiunta con data; correzione ed eliminazione.
- Impostazioni complete, con dati e backup.

**Fatto quando:** tutte le funzioni della specifica sono raggiungibili e provate.

### Fase 7 — Rifinitura e pubblicazione

- Accessibilità: VoiceOver, contrasto, "Riduci movimento".
- Offline e aggiornamenti.
- Prova della migrazione con dati v1 completi.
- Prova sull'iPhone via Wi-Fi.
- README nuovo.
- Merge in `develop`; poi in `main`, quando lo decidi tu: è lì che la v2 arriva sull'iPhone.

**Fatto quando:** tutta la specifica è spuntata.

## 6. Rischi e accorgimenti

| Rischio | Accorgimento |
|---|---|
| Perdere i dati reali nel passaggio alla v2 | La migrazione non cancella le chiavi della v1. Prima della pubblicazione esporti comunque un backup dalla v1 sull'iPhone. |
| La v1 scrive ancora dati dopo la migrazione (per esempio una pagina vecchia rimasta aperta) | A ogni avvio la v2 controlla se le chiavi v1 sono cambiate e riunisce le novità per id, senza duplicati. |
| L'iPhone resta bloccato sulla v1 | Il service worker della v2 si chiama `service-worker.js`, come quello della v1: così l'aggiornamento arriva da solo. All'attivazione cancella le vecchie cache `fittrack-shell-*`. Indirizzo e ambito (scope) restano gli stessi. |
| Alla prima apertura dopo la pubblicazione compare ancora la v1 | Succede se l'app era stata aperta da pochi minuti: il browser riusa la pagina che ha già (GitHub Pages la tiene per 10 minuti). Intanto il service worker della v2 prende il controllo, quindi alla riapertura c'è la v2. Provato il 15 dicembre 2026 con la v1 di `develop`, un anno di dati e un allenamento in corso. |
| Rimuovere e riaggiungere l'app alla schermata Home | Su iPhone cancella i dati dell'app, e per aggiornare non serve. Se un giorno lo fai, esporta prima un backup. |
| Avviso di fine recupero con lo schermo bloccato | È un limite delle web app su iOS: suona solo ad app aperta. Si attenua tenendo lo schermo acceso durante l'allenamento, e al ritorno i timer sono comunque esatti. |
| Suono silenziato dall'interruttore laterale | Valutare l'API `navigator.audioSession` di Safari; in ogni caso un avviso visivo ben evidente. |
| Librerie che invecchiano | Poche dipendenze, versioni fissate nel lockfile, test eseguiti a ogni pubblicazione. |

## 7. Come lavoriamo

- Procedo fase per fase sul branch `v2-rebuild`, con un commit per fase.
- Alla fine di ogni fase ti mostro il risultato nell'anteprima e aspetto il tuo parere prima di proseguire.
- `develop` e `main` non si toccano fino alla Fase 7.
- Il branch va su GitHub solo se lo vuoi: oggi lì ci sono solo `develop` e `main`.

## 8. Dopo la v2

- Mappa del corpo nelle statistiche.
- M3 Esercizi personalizzati.
- M4 Strumenti per il bilanciere.
- M5 Serie di riscaldamento.
- M7 Superserie.
