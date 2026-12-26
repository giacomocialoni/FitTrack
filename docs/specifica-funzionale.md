# FitTrack v2 — Specifica funzionale

> **Come usare questo documento.** È il "prompt" per ricostruire FitTrack (cartella del progetto: FitBro) da zero. Dice **cosa** fa l'app e con quali regole, non **come** appare.
>
> Va progettato da capo, senza vincoli dalla v1:
> - stile grafico;
> - disposizione degli elementi;
> - navigazione;
> - componenti;
> - testi dell'interfaccia.
>
> Le scelte di design e di tecnologia stanno nel [piano di lavoro](piano-di-lavoro.md).
>
> Ricavato dalla v1 (branch `develop`, commit `fc597f4`) e aggiornato con le decisioni del 12 dicembre 2026:
> - novità incluse: esercizi a tempo e distanza (M1), allenamento flessibile (M2), note (M6);
> - check-in di recupero eliminato;
> - mappa dei muscoli rimandata.
>
> Dove serve rigore (limiti, formule, formati) i valori sono esatti.

---

## 1. In una frase

FitTrack è un diario di allenamento personale per chi si allena in casa.
- Prepari le schede, oppure ti alleni a ruota libera.
- Segui l'allenamento serie per serie, con il timer di recupero.
- Tieni traccia di progressi, peso corporeo e creatina.

Tutto resta sul telefono, funziona offline e si installa sulla schermata Home dell'iPhone.

## 2. Principi

1. **Pensata per l'allenamento.** Le azioni frequenti si fanno con un pollice e pochi tocchi: completare una serie, cambiare carico o ripetizioni, gestire il recupero.
2. **Mai perdere dati.** Ogni modifica si salva subito. Un salvataggio non riuscito lascia intatti i dati precedenti e viene segnalato.
3. **Privata e locale.** Niente account, server o tracciamento. I dati lasciano il dispositivo solo con un'esportazione esplicita.
4. **Sempre offline.** Dopo il primo avvio, app e immagini funzionano senza rete.
5. **Numeri onesti.** Percentuali, record e suggerimenti seguono regole chiare e documentate (§7).
6. **In italiano.**
   - Testi, date e numeri in formato italiano.
   - Settimana da lunedì a domenica.
   - Unità metriche: kg, km, secondi e minuti.

## 3. Contesto d'uso

- **Utente:** una sola persona, si allena a casa. Attrezzatura:
  - panca piana e inclinabile;
  - coppia di manubri (si parte da 2 kg);
  - bilanciere da 10 kg con dischi fino a 120 kg complessivi;
  - sbarra per trazioni;
  - tapis roulant;
  - tappetino.
- **Dispositivo principale:** iPhone, con l'app installata da Safari ("Aggiungi alla schermata Home"). Deve funzionare bene anche su altri smartphone e su desktop.
- **Pubblicazione:** sito statico su GitHub Pages. Va online solo il branch `main`.

## 4. Requisiti di piattaforma

- **App installabile (PWA):**
  - manifest e icone, comprese quelle per iOS;
  - modalità a schermo intero (standalone);
  - orientamento verticale.
- **Offline completo** dopo il primo caricamento: app e immagini del catalogo.
- **Aggiornamenti:**
  - una nuova versione sostituisce i file dell'app senza toccare i dati;
  - non si resta mai bloccati su una versione vecchia;
  - un aggiornamento non interrompe mai un allenamento in corso.
- **Uso su iPhone:**
  - niente zoom accidentale toccando o scorrendo;
  - rispetto delle aree sicure (notch, barra Home);
  - tastiera numerica nei campi numerici.
- **Timer affidabili.** I timer si basano su orari assoluti (timestamp), non su contatori. Restano esatti con lo schermo bloccato, l'app in background, dopo una ricarica o una riapertura.
- **Schermo acceso durante l'allenamento,** se il dispositivo lo consente (preferenza, predefinita sì).
- **Archiviazione locale affidabile e capiente.**
  - Un anno di storico pesa già circa 0,8 MB in JSON.
  - Quando il browser lo permette, chiedere l'archiviazione persistente.
- **Accessibilità:**
  - tutto utilizzabile con VoiceOver, con etichette esplicite su icone e controlli;
  - aree di tocco comode e contrasto sufficiente;
  - rispetto delle impostazioni di sistema "Riduci movimento" e "Aumenta contrasto".
- **Aspetto** chiaro, scuro o automatico (segue il sistema).
- **Limiti delle web app su iPhone,** da dichiarare con onestà e non aggirare:
  - con l'app in background o lo schermo bloccato il codice si ferma, quindi l'avviso di fine recupero suona solo con l'app aperta; al ritorno i timer sono comunque esatti;
  - al momento la vibrazione via web non è disponibile su iPhone: lì l'avviso è sonoro e visivo.

## 5. Dati

Ogni entità ha un `id` testuale univoco. Formati delle date:
- **giorni di calendario:** fuso locale, formato `AAAA-MM-GG`;
- **istanti precisi:** ISO 8601.

### 5.1 Esercizio (catalogo incluso nell'app)

| Campo | Regole |
|---|---|
| id | Slug stabile che non cambia mai: schede e storico lo usano come riferimento. |
| nome | Testo. |
| gruppo | Uno degli 11 gruppi: Petto, Schiena, Spalle, Bicipiti, Tricipiti, Addome, Quadricipiti, Femorali, Glutei, Polpacci, Condizionamento. |
| tipo di misura | `reps`: ripetizioni e carico. `time`: durata e carico facoltativo. `cardio`: durata e distanza facoltativa, senza carico. |
| muscolo primario, muscoli secondari | Testo, lista di testi. |
| attrezzatura | Lista di testi. |
| descrizione, tecnica (passi), errori comuni | Testo, lista, lista. |
| nota | Facoltativa: avvertenze di sicurezza o differenze tra l'immagine e il movimento richiesto. |
| immagini | Due pose (inizio e picco), che nell'app si alternano (§6.5), oppure una sola posa. |

- **Catalogo attuale:** 35 esercizi, elencati in Appendice A.
  - Testi e immagini si riusano così come sono: `exercise-data.js` e `assets/repdb/`.
  - Le immagini vengono dal dataset RepDB; l'attribuzione è obbligatoria.
- **Tipo di misura nel catalogo:**
  - plank: `time`;
  - camminata su tapis roulant: `cardio`;
  - tutti gli altri: `reps`.
- **Carico iniziale suggerito** in base all'attrezzatura:
  - bilanciere: 10 kg;
  - manubri: 2 kg;
  - altrimenti: 0 kg.
- **Corpo libero:** un esercizio lo è se la sua attrezzatura comprende "Peso corporeo".

### 5.2 Scheda

| Campo | Regole |
|---|---|
| nome | Obbligatorio, massimo 60 caratteri. |
| descrizione | Facoltativa, massimo 240 caratteri. |
| categoria | Una tra Petto, Schiena, Spalle, Braccia, Addome, Gambe, Full body, Cardio, Generica (predefinita: Generica). Serve a riconoscere la scheda a colpo d'occhio, anche nel calendario. |
| esercizi | Lista ordinata di almeno un esercizio. L'editor non permette di inserire due volte lo stesso esercizio; un file importato che lo ripete si accetta così com'è. |

Ogni esercizio della scheda ha:

| Campo | Vale per | Valori ammessi |
|---|---|---|
| `exerciseId` | tutti | Deve esistere nel catalogo. |
| serie | tutti | 1–20 |
| ripetizioni | `reps` | 1–100 |
| durata per serie | `time` | 5–3600 s |
| durata per serie | `cardio` | 60–10 800 s (da 1 minuto a 3 ore) |
| carico | `reps`, `time` | 0–500 kg, decimali ammessi |
| recupero | tutti | 0–3600 s |

### 5.3 Sessione di allenamento

- **Origine,** una delle due:
  - una scheda: id, nome e categoria vengono copiati all'avvio;
  - un allenamento libero: nome "Allenamento libero", categoria Generica, nessun id di scheda.
- **Tempi:**
  - `startedAt` e `endedAt`;
  - tempo trascorso in secondi, pause escluse.
- **Stato:** `running` (in corso), `paused` (in pausa), `completed` (completata) o `partial` (parziale).
- **Esercizio selezionato** al momento.
- **Timer di recupero:**
  - durata;
  - ora di fine prevista, oppure secondi rimanenti se l'allenamento è in pausa;
  - finito sì/no.
- **Timer della serie a durata** in corso (`time` e `cardio`): quale serie, quando è partito, durata obiettivo. Sopravvive alla ricarica come il recupero.
- **Nota della sessione:** facoltativa, massimo 500 caratteri.
- **Esercizi,** copiati dalla scheda o aggiunti durante l'allenamento:
  - exerciseId, nome, gruppo, tipo di misura;
  - obiettivi: serie, ripetizioni oppure durata, carico, recupero;
  - saltato sì/no;
  - nota facoltativa, massimo 300 caratteri;
  - serie eseguite. Ognuna ha:

    | Campo | Vale per | Valori |
    |---|---|---|
    | numero | tutti | — |
    | ripetizioni | `reps` | 1–100 |
    | durata | `time` | 1–3600 s |
    | durata | `cardio` | 1–10 800 s |
    | distanza | `cardio` | 0–100 km con due decimali, facoltativa |
    | carico | `reps`, `time` | 0–500 kg |
    | RIR | `reps` | 0–10, facoltativo |
    | istante di completamento | tutti | vuoto se non completata |

- **`completionPercent`** (0–100), salvato alla conclusione.

### 5.4 Peso corporeo

Ogni misura ha un istante e un peso in kg (1–500, con una cifra decimale).

### 5.5 Creatina

Elenco dei giorni di calendario in cui è stata assunta, senza duplicati.

### 5.6 Preferenze

- **Aspetto:** chiaro, scuro o automatico (predefinito: scuro).
- **Obiettivo settimanale:** da 1 a 7 allenamenti (predefinito: 3).
- **Giorni di riposo programmati:** giorni della settimana.
- **Avviso di fine recupero:** sì/no (predefinito: sì).
- **Schermo acceso durante l'allenamento:** sì/no (predefinito: sì).
- **Data dell'ultimo backup esportato.**

## 6. Funzionalità

### 6.1 Panoramica di oggi

Deve rispondere a colpo d'occhio a due domande: "cosa faccio oggi?" e "come va la settimana?". Contiene:
- **Saluto e data:** saluto in base all'ora (§7.10) e data di oggi.
- **Obiettivo settimanale:** allenamenti fatti rispetto all'obiettivo, in un anello. Se è raggiunto lo dice; altrimenti dice quanti ne mancano.
- **Statistiche:**
  - settimane consecutive con l'obiettivo raggiunto (§7.2). Quando aumentano, la fiamma accanto al numero si accende, una volta sola;
  - allenamenti del mese;
  - ultimo allenamento ("oggi", "ieri", "N giorni fa").
- **Prossimo allenamento consigliato** (§7.4): esercizi, serie, durata stimata e data dell'ultima volta.
  - Si avvia con un tocco.
  - Si può scegliere un'altra scheda. L'elenco segue l'ordine delle schede e indica la consigliata con l'etichetta «Prossima»; quelle senza esercizi non si possono scegliere. Il tocco avvia subito.
  - In alternativa si inizia un allenamento libero.
  - Se un allenamento è già in corso, invece di iniziarne un altro si propone di riprenderlo.
- **Allenamento in corso:** se c'è, viene messo in primo piano con il tempo trascorso, le serie completate e la possibilità di riprenderlo.
- **Nessuna scheda:** invito a crearne una, a importarla o ad allenarsi a ruota libera. Se ci sono schede ma nessuna ha esercizi, un invito porta alle schede.
- **Azioni rapide del giorno:**
  - creatina di oggi, con un interruttore;
  - peso: l'ultima misura, quando è stata presa e la variazione rispetto alla precedente, scritta come in Stats ("stabile" se non cambia). Da qui si aggiunge una misura (§6.8).

Dall'alto: saluto, allenamento (consigliato o in corso), settimana, azioni del giorno, calendario con il giorno selezionato (§6.2).

### 6.2 Calendario

- **Navigazione:**
  - vista mensile;
  - mese precedente e successivo, mai oltre il mese corrente;
  - ritorno rapido a oggi: il pulsante «Oggi» compare quando il mese mostrato o il giorno selezionato non sono quelli di oggi;
  - cambio mese anche con uno swipe orizzontale.
- **Ogni giorno mostra:**
  - se ci si è allenati: un anello intorno al numero con la percentuale (verde al 100%) e l'icona della categoria della scheda (con più sessioni, la più alta). La percentuale è scritta solo sotto il 100%: al 100% basta l'anello verde;
  - la creatina assunta, con l'icona della pillola;
  - il giorno di riposo programmato, con una luna, solo se in quel giorno non ci si è allenati.
  - Oggi ha il numero su fondo pieno; i giorni futuri sono più chiari e non si selezionano.
  - Una legenda spiega i segni; la voce del riposo compare solo se ci sono giorni di riposo programmati.
  - Lo spazio per percentuali e icone c'è solo nelle settimane che ne hanno: le settimane vuote sono più basse e il mese occupa meno spazio.
- **Riepilogo del mese:** numero di allenamenti, percentuale media, giorni di creatina.
- **Selezionando un giorno:**
  - le sessioni di quel giorno (nome, ora, durata, percentuale; «Parziale» se non è completata), con accesso al dettaglio (§6.3);
  - senza sessioni: «Giorno di riposo» se è programmato, altrimenti «Nessun allenamento»;
  - la creatina del giorno, modificabile (non nei giorni futuri). Per oggi non si ripete: è già tra le azioni del giorno (§6.1).
  - Tornando dal dettaglio, il calendario mostra ancora il mese e il giorno scelti.
- **Regola:** una sessione appartiene al giorno locale in cui è iniziata.

### 6.3 Storico

- **Dove:** in Stats, sezione «Storico» (le altre sono «Progressi» e «Peso»). Il riepilogo di fine allenamento porta qui.
- **Elenco:** tutte le sessioni concluse, dalla più recente, raggruppate per mese.
  - Ogni riga: giorno, nome, ora, durata, percentuale; «Parziale» se non è completata.
  - Sei mesi alla volta, con «Mostra i mesi precedenti».
- **Filtro:** tutti, completati o parziali.
- **Totali,** degli allenamenti filtrati:
  - numero di sessioni;
  - serie completate;
  - tempo totale (oltre le 10 ore si mostra in ore).
- **Dettaglio di una sessione:** si apre dallo storico, dal giorno selezionato nel calendario (§6.2) e dall'andamento di un esercizio (§6.7).
  - data, ora di inizio e di fine, durata;
  - stato e percentuale; serie completate su quelle previste; volume;
  - ogni esercizio con le sue serie: carico × ripetizioni e RIR, oppure durata (e distanza); le serie non fatte restano visibili, e un esercizio senza serie fatte ha una riga sola;
  - esercizi saltati, riconoscibili («Saltato»);
  - note della sessione e degli esercizi, modificabili anche dopo.
- **Eliminazione** di una sessione, dopo conferma; per qualche secondo si può annullare.

### 6.4 Schede

- **Elenco.** Per ogni scheda:
  - categoria e nome;
  - numero di esercizi e serie totali;
  - durata stimata (§7.3);
  - data dell'ultima sessione;
  - elenco degli esercizi, consultabile.

  La scheda consigliata è in evidenza, con l'etichetta «Prossima»; un'etichetta dice quanti suggerimenti di progressione ha una scheda («2 progressioni»). Toccando una scheda si apre il suo dettaglio: suggerimenti, esercizi e azioni.
- **Azioni:**
  - creare;
  - modificare;
  - duplicare: nuovi id, nome seguito da " (copia)", sempre entro 60 caratteri. La copia compare subito dopo l'originale e il messaggio offre di modificarla;
  - eliminare, dopo conferma; per qualche secondo si può annullare;
  - avviare (non possibile se la scheda non ha esercizi).
- **Editor:**
  - si apre a tutto schermo; «Annulla» chiede conferma se ci sono modifiche non salvate;
  - nome, descrizione, categoria;
  - aggiunta di più esercizi insieme dal catalogo, con ricerca e filtro per gruppo; quelli già nella scheda non sono selezionabili;
  - per ogni esercizio, i valori dipendono dal tipo di misura. Si regolano a passi oppure scrivendo il valore:

    | Tipo | Valori | Passi |
    |---|---|---|
    | `reps` | serie, ripetizioni, carico, recupero | ±1, ±1, ±1 kg, ±15 s |
    | `time` | serie, durata, carico, recupero | ±1, ±5 s, ±1 kg, ±15 s |
    | `cardio` | serie, durata, recupero | ±1, ±1 min, ±15 s |

  - Un esercizio appena aggiunto parte con i valori proposti (§7.11).
  - Ogni esercizio apre un foglio con i suoi valori, «Sposta su» e «Sposta giù», immagini e tecnica, e «Togli dalla scheda» (si può annullare per qualche secondo).
  - Gli esercizi si riordinano trascinando la maniglia, oppure con le frecce della tastiera sulla maniglia.
  - Gli errori di validazione sono chiari e precisi: quale campo, di quale esercizio. Compaiono al primo tentativo di salvare e si aggiornano mentre si corregge; il primo campo sbagliato prende il fuoco.
- **Suggerimenti di progressione** (§7.5):
  - mostrati scheda per scheda;
  - applicabili uno alla volta o tutti insieme;
  - la scheda cambia solo con una conferma esplicita: il tocco su «Applica» o «Applica tutti». Per qualche secondo si può annullare.
- **Importazione ed esportazione** delle schede in JSON (§8), in Workout, sezione «File»:
  - si importa un file di schede oppure un backup, anche della v1. Si aggiunge solo ciò che manca (§8) e un messaggio dice cosa è stato aggiunto; un file non valido spiega il motivo;
  - accanto ci sono l'esportazione delle schede e quella del catalogo per l'AI (§6.5).

### 6.5 Catalogo esercizi

- Si apre da Workout.
- Ricerca per nome e filtro per gruppo muscolare:
  - la ricerca guarda nome, muscolo principale e gruppo, senza badare ad accenti e maiuscole;
  - ogni filtro mostra quanti esercizi ha il gruppo.
- **Dettaglio dell'esercizio:**
  - immagini: con due pose, inizio e picco si alternano per circa un secondo ciascuno, con una breve dissolvenza;
    - con "Riduci movimento" attivo le pose restano ferme, affiancate;
    - un pulsante ferma o fa partire l'animazione per tutti gli esercizi, finché l'app resta aperta;
  - gruppo, muscoli primari e secondari;
  - tipo di misura;
  - attrezzatura;
  - descrizione, passi della tecnica, errori comuni;
  - nota di sicurezza.
- Esportazione del catalogo "per l'AI" (§8.3).

### 6.6 Allenamento in corso

**Avvio**
- Si avvia da una scheda, dal consiglio di oggi oppure come allenamento libero senza scheda.
- La sessione è una copia indipendente: modificare o eliminare la scheda in seguito non la tocca.
- È ammesso un solo allenamento attivo. Se ce n'è già uno, invece di avviarne un altro si propone di riprenderlo.
- Ogni serie parte già compilata con i valori dell'obiettivo.

**Durante**
- **Tempo trascorso** sempre visibile; pausa e ripresa. La pausa ferma anche il recupero e il timer della serie.
- **Sempre raggiungibile.**
  - Da qualunque parte dell'app si torna all'allenamento attivo, vedendone stato, tempo o recupero rimanente e avanzamento.
  - Nella barra delle sezioni, un anello intorno all'icona Workout mostra il recupero in corso o la serie a tempo.
  - Sopravvive alla ricarica e alla chiusura dell'app.
- **Comandi sempre in basso.**
  - Un pannello fisso contiene ciò che serve per la serie da fare: carico, ripetizioni o durata, RIR e il pulsante per completarla. Per fare una serie non si scorre mai.
  - Timer della serie, recupero e pausa prendono lì il posto dei comandi, in dissolvenza. Il pannello resta alto uguale, così nulla si sposta, e i comandi nuovi rispondono subito.
- **Esercizi:**
  - in alto, una miniatura per ciascuno, con l'avanzamento e un segno se è completato o saltato: toccandola si passa a quell'esercizio. L'elenco con i nomi è nel menu dell'allenamento;
  - scorrendo di lato su immagine o nome si va all'esercizio precedente o successivo;
  - completata l'ultima serie dell'esercizio mostrato, si passa subito al prossimo non completato e non saltato: cerca in avanti e, arrivato in fondo, ricomincia dall'inizio. Durante il recupero è indicato come «Prossimo esercizio», così si prepara ciò che serve. Se si sta guardando un altro esercizio, si resta lì;
  - su un esercizio completato o saltato, un comando porta al prossimo con la stessa regola.
- **Esercizio corrente:**
  - immagine, animata come nel dettaglio (§6.5): grande finché nessuna serie è completata, poi piccola accanto al nome. Toccandola si apre la tecnica;
  - obiettivi, nota di oggi e nota dell'ultima volta in cui è stato eseguito;
  - accanto a ogni serie, il risultato della stessa serie dell'ultima volta: carico × ripetizioni e RIR, oppure durata e carico o distanza. Sopra c'è la data.
  - Toccando il risultato accanto alla serie da fare, i suoi valori passano nella serie, come se si cambiassero a mano: ripetizioni e carico, oppure durata e carico; mai RIR e distanza. Non durante il timer della serie.
- **Serie,** secondo il tipo di misura:
  - `reps`: ripetizioni e carico si cambiano con ±1 oppure scrivendo il valore. Il RIR è facoltativo e si sceglie con un tocco tra 0, 1, 2, 3 e 4+ (4 o più), prima di completare la serie; toccando di nuovo quello scelto si toglie.
  - `time`: il timer della serie conta alla rovescia dalla durata obiettivo e avvisa alla fine.
    - Si può fermare prima o lasciar continuare oltre.
    - Si può annullare: la serie resta da fare. Se il timer gira da almeno 10 s, si chiede conferma.
    - Si può anche registrare la serie senza timer, con la durata prevista.
    - La durata registrata è quella effettiva, e si può correggere.
    - Il carico è facoltativo.
  - `cardio`: come `time`, più la distanza facoltativa, inserita a fine serie.
  - Per gli esercizi a corpo libero (§5.1), finché il carico è 0 al suo posto c'è «Corpo libero», con il pulsante «Zavorra» per aggiungerne uno.
  - Ripetizioni e durata possono superare l'obiettivo, ma nella percentuale contano al massimo quanto l'obiettivo.
  - Le serie si completano in ordine: si può completare solo la prima serie non ancora completata dell'esercizio. Non si può farlo durante il recupero né in pausa.
  - Toccando una serie si apre un foglio per cambiarla: anche se è già completata, o se non è ancora il suo turno.
  - Cambiando ripetizioni, carico o durata di una serie, si aggiornano anche le serie successive non completate che avevano lo stesso valore.
- **Recupero:**
  - parte da solo dopo una serie, con la durata prevista per l'esercizio, se nella sessione restano serie da fare e il recupero è maggiore di 0;
  - conto alla rovescia con avanzamento, ±15 s, salta, indicazione della prossima serie, che si tocca per cambiarla;
  - negli ultimi 5 secondi le cifre cambiano colore e pulsano (senza movimento se il sistema chiede di ridurlo);
  - alla fine, se attivo nelle preferenze, avviso sonoro a due toni, più la vibrazione dove disponibile;
  - l'avviso suona solo se la fine è appena passata: se l'app era chiusa o in background, al ritorno non suona in ritardo. Lo stesso vale per la fine del timer della serie;
  - resta segnalato "recupero finito" finché non si prosegue, e il pulsante per completare la serie torna in risalto.
- **Modifiche al volo:**
  - aggiungere una serie a un esercizio: copia i valori dell'ultima serie;
  - togliere una serie non completata, dal suo foglio;
  - aggiungere un esercizio dal catalogo, con i valori proposti (§7.11);
  - sostituire un esercizio senza serie completate con un altro;
  - saltare un esercizio: resta nella sessione come non eseguito e conta come mancante;
  - rimuovere un esercizio: esce dalla sessione e non conta più; se ha serie completate, serve una conferma;
  - scartare l'allenamento: dopo conferma, non viene salvato nulla.
- **Note:** nota della sessione e nota per ogni esercizio, scrivibili in qualunque momento.
- **Messaggi di contesto:**
  - serie registrata;
  - esercizio completato;
  - tutte le serie completate: "termina l'allenamento per salvarlo".
- **Annulla:** i messaggi di serie registrata, esercizio saltato ed esercizio tolto permettono di annullare l'azione per qualche secondo.
- I messaggi di serie registrata, esercizio completato, saltato e tolto sono piccoli, per non coprire le serie, e se ne vede uno alla volta: il nuovo prende il posto del precedente. Tutti i messaggi dell'allenamento restano nella sua schermata: uscendo, spariscono.

**Conclusione**
- Senza serie completate l'allenamento non si salva: si propone di scartarlo.
- Se mancano serie, si chiede conferma e la sessione si salva come **parziale**; altrimenti come **completata**.
- **Riepilogo:**
  - percentuale e stato;
  - durata;
  - serie completate su quelle pianificate;
  - volume (§7.6);
  - nuovi record (§7.7), che compaiono uno alla volta;
  - note;
  - accesso allo storico.
  - Al 100% o con almeno un nuovo record, dall'anello della percentuale parte un breve scoppio di scintille (niente scintille se il sistema chiede di ridurre il movimento).
- Un allenamento libero si può salvare, una volta, come nuova scheda:
  - con gli esercizi che hanno almeno una serie completata, ciascuno con tante serie quante ne sono state completate e i valori dell'ultima;
  - nome e categoria sono proposti in base ai gruppi muscolari allenati, e si possono cambiare.

### 6.7 Progressi

In Stats, sezione «Progressi». Conta solo le sessioni completate e parziali.
- **Settimana corrente,** da lunedì:
  - allenamenti con almeno una serie completata;
  - serie completate;
  - volume.
- **Serie completate per gruppo muscolare** nella settimana, in classifica: conta il gruppo principale di ogni esercizio.
- **Analisi per gruppo muscolare,** scelto da un elenco che mostra le serie degli ultimi 30 giorni di ogni gruppo; all'inizio è proposto il gruppo con più serie in quei 30 giorni. Contano anche i muscoli secondari.
  - serie negli ultimi 7, 30 e 365 giorni, confrontate con il periodo precedente di pari durata (§7.8);
  - andamento nel tempo: serie a settimana nelle ultime 12 settimane, quella in corso evidenziata.
  - La scelta del gruppo da una mappa del corpo è rimandata (§12).
- **Esercizi fatti,** dal più recente, ognuno con il suo record principale. Toccandone uno si apre il suo andamento, i record personali e gli allenamenti in cui compare (dieci alla volta, ognuno apre il dettaglio §6.3).
  - Se gli esercizi sono di più gruppi, sopra l'elenco c'è un filtro per gruppo muscolare, con il numero di esercizi di ciascuno. La scelta resta finché l'app è aperta.
  - Un trofeo accanto al record segna gli esercizi che lo hanno battuto negli ultimi 30 giorni (§7.12).
- **Andamento per esercizio** negli ultimi 3 mesi, negli ultimi 12 mesi oppure da sempre: la scelta vale per tutti gli esercizi e resta finché l'app è aperta.
  - Il grafico funziona come quello del peso (§6.8): linea morbida, che entra dal bordo sinistro dall'ultimo allenamento prima del periodo.
  - Quando si seguono due misure, stanno in due fasce dello stesso grafico, con le stesse date: toccando un allenamento si leggono entrambe.
  - La scala copre almeno 10 kg di carico, 10 ripetizioni, 1 minuto per le serie a tempo, 10 minuti di cardio e 2 km.
  - Se nel periodo non ci sono allenamenti, si indica l'ultimo, con la data e il risultato.

  | Tipo | Cosa si segue |
  |---|---|
  | `reps` | Carico massimo e ripetizioni massime per sessione. Il carico conta solo le sessioni fatte con carico; se l'esercizio non è mai stato fatto con carico, solo le ripetizioni. |
  | `time` | Durata massima di una serie, per sessione. |
  | `cardio` | Durata e distanza totali per sessione. |

- **Record personali,** per ogni esercizio, con la data dell'ultima sessione:

  | Tipo | Record |
  |---|---|
  | `reps` | Ultimo risultato (carico massimo e ripetizioni massime dell'ultima sessione), record di carico ("corpo libero" se non è mai stato caricato), record di ripetizioni. |
  | `time` | Serie più lunga. |
  | `cardio` | Distanza e durata più lunghe in una sessione. |

### 6.8 Peso corporeo

In Stats, sezione «Peso»; la misura si aggiunge anche dalla panoramica (§6.1).
- **Aggiungere** una misura: kg con una cifra decimale; predefiniti data e ora attuali, modificabili.
  - Il valore parte dall'ultima misura (70 kg la prima volta) e si regola a passi di 0,1 kg, oppure scrivendolo.
  - Un momento nel futuro non si accetta: un messaggio lo spiega.
  - Dopo il salvataggio, per qualche secondo si può annullare.
- **Correggere o eliminare** una misura sbagliata, toccandola tra le ultime misure: peso e momento si cambiano come nell'aggiunta; l'eliminazione chiede conferma. In entrambi i casi, per qualche secondo si può annullare.
- **Ultima misura** e variazione rispetto alla precedente. La variazione ha il segno ed è al decimo di kg ("+0,3 kg", "−0,2 kg"); se arrotondata è zero si scrive "stabile".
- **Andamento** negli ultimi 7 giorni, 30 giorni o 12 mesi.
  - L'asse del tempo copre tutto il periodo, anche i giorni senza misure, senza inventare punti.
  - Una linea morbida passa per ogni misura, senza salire o scendere oltre i valori misurati. Se c'è una misura prima del periodo, la linea entra dal bordo sinistro venendo da quella.
  - La scala dei valori copre almeno 4 kg, centrata sulle misure: le piccole oscillazioni restano piccole.
  - Se nel periodo non ci sono misure, si indica l'ultima, con la data.
  - Quando il periodo attraversa due anni, le date dicono anche l'anno.
- **Ultime 5 misure,** ognuna con la variazione rispetto alla precedente.

### 6.9 Creatina

- Segnare o togliere l'assunzione per oggi o per un giorno passato, mai per un giorno futuro: dalla panoramica per oggi (§6.1), dal giorno selezionato nel calendario per gli altri (§6.2).
- Visibile nel calendario e conteggiata nel riepilogo del mese.

### 6.10 Impostazioni

- **Aspetto:** chiaro, scuro o automatico.
- **Obiettivo settimanale:** da 1 a 7, con un tocco.
- **Giorni di riposo programmati,** mostrati nel calendario: un cerchio per giorno, da lunedì.
- **Avviso a fine recupero:** suono, più la vibrazione dove disponibile. Una nota spiega il limite delle app web su iPhone (§4): l'avviso suona solo con l'app aperta.
- **Schermo acceso durante l'allenamento.**
- **Dati:**
  - esportare il backup;
  - importare un backup o delle schede: i dati si uniscono a quelli presenti, non si cancella nulla (§8.4);
  - una spiegazione chiara di dove vivono i dati:
    - restano solo su questo dispositivo;
    - su iPhone l'app installata e Safari hanno dati separati;
    - cancellare i dati del sito o rimuovere l'app li elimina.
  - l'invito a fare backup regolari, con la data dell'ultimo backup esportato: è in evidenza se ci sono dati e non c'è mai stato un backup, o se l'ultimo ha almeno 30 giorni.
- **Crediti:** immagini RepDB e icone open source.

## 7. Regole di calcolo

**7.1 Settimana.** Da lunedì a domenica, in ora locale.

**Allenamento contato** (obiettivo settimanale, settimane consecutive): una sessione conclusa con almeno una serie completata. La v2 non salva sessioni senza serie completate (§6.6), ma lo storico della v1 potrebbe averne.

**7.2 Settimane consecutive.** Conta le settimane di fila con un numero di allenamenti pari o superiore all'obiettivo.
- Parte dalla settimana scorsa e va indietro fino alla prima sotto l'obiettivo.
- La settimana in corso si aggiunge solo se l'obiettivo è già raggiunto.

**7.3 Durata stimata di una scheda.**
- Per ogni esercizio: serie × (tempo di lavoro + recupero) + 60 s.
- Il tempo di lavoro è ripetizioni × 4 s per `reps`, la durata per `time` e `cardio`.
- Si sommano tutti gli esercizi e si arrotonda ai 5 minuti, con un minimo di 5 minuti.

**7.4 Prossimo allenamento consigliato.**
- Tra le schede con almeno un esercizio, si sceglie quella fatta meno di recente; una scheda mai fatta viene prima di tutte.
- A parità, vale l'ordine delle schede.

**7.5 Progressione.** Per ogni esercizio di una scheda si guarda l'ultima sessione **completata** di quella scheda che lo contiene.

Il suggerimento c'è solo se, in quella sessione:
- gli obiettivi (serie, ripetizioni o durata, carico) erano uguali a quelli attuali della scheda;
- tutte le serie sono state completate, con ripetizioni o durata pari o superiori all'obiettivo.

In quel caso vale la prima riga che corrisponde:

| Situazione | Suggerimento |
|---|---|
| Carico maggiore di 0 (`reps`, `time`) | + max(0,5; arrotonda(carico × 0,1) / 2) kg, cioè circa +5% a passi di 0,5 kg, fino a 500 kg |
| `reps` con carico 0 ed esercizio a corpo libero | +1 ripetizione, fino a 100 |
| `time` con carico 0 | + max(5 s; 10% della durata arrotondato ai 5 s), fino a 3600 s |
| `cardio` | + max(1 min; 10% della durata arrotondato al minuto), fino a 10 800 s |
| Altri casi | Nessun suggerimento |

**7.6 Volume.** Somma di carico × ripetizioni delle serie completate degli esercizi `reps`. Gli esercizi a durata non hanno volume.

**7.7 Nuovi record** (riepilogo di fine allenamento). Servono dati precedenti: al primo utilizzo di un esercizio non c'è record.

| Tipo | È un record se… |
|---|---|
| `reps` con serie completate a carico maggiore di 0 | il carico massimo della sessione supera il massimo mai registrato prima |
| `time` | la serie più lunga della sessione supera la precedente più lunga |
| `cardio` | la distanza totale della sessione supera la precedente più alta |

**7.8 Variazione tra periodi.**
- La variazione è (attuale − precedente) / precedente, in percentuale arrotondata.
  - "Nuovo" se prima era 0 e ora no.
  - "—" se sono entrambi 0.
- Una serie conta per il gruppo principale dell'esercizio e per i gruppi dei muscoli secondari. Alias per i muscoli secondari:

| Muscolo secondario | Gruppo |
|---|---|
| pettorali | Petto |
| deltoidi anteriori, posteriori, stabilizzatori | Spalle |
| trapezio, romboidi, erettori spinali, parte alta della schiena | Schiena |
| brachiale, brachioradiale, avambracci | Bicipiti |
| addominali | Addome |

**7.9 Percentuale di completamento.** Ogni serie pesa uguale.
- Il credito di una serie completata è min(eseguito ÷ obiettivo, 1). Si confrontano le ripetizioni per `reps`, la durata per `time` e `cardio`.
- Una serie non completata vale 0.
- La percentuale è la media dei crediti × 100, arrotondata all'intero.
- Le serie degli esercizi rimossi non contano.
- Un esercizio saltato resta nel conto: le serie completate prima di saltarlo mantengono il credito, le altre valgono 0.
- Si salva a fine sessione.
- Per le sessioni della v1 si usa il valore salvato. Se manca, si usa la formula della v1: Σ min(ripetizioni eseguite, obiettivo) ÷ Σ (serie × ripetizioni obiettivo).

**7.10 Saluto.**

| Ora | Saluto |
|---|---|
| Prima delle 5 | Buonanotte |
| Dalle 5 alle 13 | Buongiorno |
| Dalle 13 alle 18 | Buon pomeriggio |
| Dalle 18 | Buonasera |

**7.11 Valori proposti** quando si aggiunge un esercizio a una scheda o a un allenamento. Si usano quelli dell'ultima volta in cui è stato eseguito: numero di serie, obiettivo, carico, recupero. Se non è mai stato eseguito:

| Tipo | Valori |
|---|---|
| `reps` | 3 serie × 10 ripetizioni, carico iniziale suggerito (§5.1), recupero 90 s |
| `time` | 3 serie × 30 s, 0 kg, recupero 60 s |
| `cardio` | 1 serie × 20 minuti, recupero 0 s |

**7.12 Record recente** (elenco degli esercizi, §6.7).
- Il record principale è quello scritto nella riga:
  - carico massimo per `reps`, oppure ripetizioni massime se l'esercizio non è mai stato fatto con carico;
  - serie più lunga per `time`;
  - distanza totale per `cardio`, oppure durata totale se la distanza non è mai stata registrata.
- Una sessione lo batte se supera il migliore delle sessioni precedenti. La prima sessione non lo batte: serve un valore di prima.
- Il trofeo c'è se l'ultima sessione che l'ha battuto è degli ultimi 30 giorni, oggi compreso.

## 8. Importazione, esportazione e compatibilità

**8.1 Backup completo.** File JSON in formato `fittrack-backup` versione 2, con:
- schede;
- storico e allenamento attivo;
- peso corporeo;
- creatina;
- preferenze.

**8.2 File di schede.** Formato `fittrack-workout-plans`:
- versione 1, come oggi: tutti gli esercizi a ripetizioni (esempio in Appendice B);
- versione 2: la categoria (`category`) al posto dell'icona (`iconId`) e la durata per gli esercizi `time` e `cardio` (esempio in Appendice B).

**8.3 Catalogo per l'AI.** File JSON con tutti gli esercizi, i loro id e il tipo di misura, più una guida che contiene:
- le istruzioni per l'AI;
- i campi e i loro limiti;
- le categorie valide;
- un esempio completo e importabile.

Lo scopo: dare il file a un'AI insieme ai propri obiettivi, poi importare la scheda che restituisce.

**8.4 Importazione.**
- **Formati accettati:** backup e file di schede, sia nel formato v1 (`fittrack-backup` v1, `fittrack-workout-plans` v1) sia nel nuovo.
- **Dati vecchi:**
  - le schede col formato "ripetizioni min–max" usano il minimo come obiettivo e il carico iniziale suggerito;
  - le schede senza categoria diventano Generica;
  - gli esercizi che nella v2 sono a durata si convertono come in §8.6.
- **Esercizi sconosciuti:** un id che non esiste nel catalogo fa rifiutare il file, così non si perde nulla di nascosto.
- **Si unisce, non si sostituisce mai:**

| Dato | Regola di unione |
|---|---|
| Schede, sessioni, misure di peso | Per id; i dati già presenti hanno la precedenza. |
| Creatina | Per data. |
| Preferenze | Importate solo se non sono già impostate. |
| Allenamento attivo | Importato solo se non ce n'è già uno. |
| Check-in di recupero (solo backup v1) | Ignorati, senza errore. |

- **Tutto o niente:** se qualcosa va storto, non cambia nulla.
- **Alla fine:** quanti elementi sono stati aggiunti e quante voci sono state convertite (§8.6).

**8.5 Migrazione dalla v1 (obbligatoria).**
- La v2 sarà pubblicata allo stesso indirizzo, quindi sull'iPhone troverà i dati della v1: le chiavi `fittrack.*` in localStorage.
- Al primo avvio:
  - li converte nel nuovo archivio, check-in esclusi, senza cancellare gli originali;
  - controlla che i conteggi coincidano: se qualcosa non torna, non salva nulla e lo spiega.
- Agli avvii successivi non rifà il lavoro. Se i dati della v1 sono cambiati (per esempio per una vecchia pagina rimasta aperta), aggiunge solo gli elementi nuovi: quelli già migrati e poi eliminati nella v2 non ricompaiono.
- Il backup demo `fitbro-demo-year.json` deve importarsi senza errori.

**8.6 Conversione degli esercizi diventati a durata.** Nella v1 plank e camminata su tapis roulant si registravano a "ripetizioni". La lettura più plausibile:
- **plank:** le "ripetizioni" erano secondi;
- **camminata su tapis roulant:** le "ripetizioni" erano minuti, e il carico (inutile) si scarta.

La regola vale sia per gli obiettivi delle schede sia per le serie delle sessioni.
- Negli obiettivi delle schede la durata si riporta nei limiti di §5.2: plank tra 5 e 3600 s, tapis roulant tra 1 minuto e 3 ore.
- Nelle sessioni la camminata non ha distanza: nella v1 non si registrava.
- Un esercizio dello storico che non esiste più nel catalogo resta a ripetizioni.

## 9. Errori e casi limite

- **Archivio pieno o non disponibile:** avviso chiaro; nessun dato perso o sovrascritto a metà.
- **Dati salvati illeggibili:** non vanno sovrascritti. L'app spiega il problema e permette di esportarli così come sono.
- **Scheda eliminata** con sessioni nello storico o un allenamento in corso: storico e sessione restano intatti, perché usano la loro copia.
- **Esercizio non più nel catalogo:** lo storico mostra il nome salvato nella sessione.
- **Ora legale e mezzanotte:** le date di calendario sono sempre locali. Una sessione iniziata alle 23:50 appartiene a quel giorno.
- **Allenamento senza serie completate:** non si salva (§6.6).
- **Prima apertura, senza dati:** ogni sezione spiega cosa fare per iniziare.
- **Messaggio con un foglio aperto:** compare sopra il foglio, o sopra i suoi pulsanti se il foglio è alto, così «Annulla» resta visibile e si può toccare.

## 10. Cosa cambia rispetto alla v1

- **Da rifare completamente:** interfaccia, stile, navigazione e disposizione.
- **Check-in di recupero:** eliminato. I check-in della v1 restano nella vecchia chiave e nei vecchi backup, ma non vengono importati.
- **Contrasto elevato e riduzione dei movimenti:** seguono le impostazioni del sistema invece di avere interruttori propri.
- **Colore d'accento:** lo decide il nuovo design; non è più un'opzione.
- **Percentuale di completamento:** ora ogni serie pesa uguale; prima pesavano le ripetizioni. Le sessioni della v1 mantengono la percentuale salvata.
- **Novità:**
  - esercizi a tempo e distanza (M1);
  - allenamento flessibile e salvataggio di un allenamento libero come scheda (M2);
  - note sulla sessione e sugli esercizi (M6);
  - correggere ed eliminare le misure di peso, con data modificabile;
  - schermo acceso durante l'allenamento;
  - data dell'ultimo backup esportato.

## 11. Fuori ambito

- Account e sincronizzazione cloud.
- Funzioni social.
- Notifiche push.
- Apple Salute: una web app non può accedervi.
- Pagamenti e pubblicità.
- Statistiche d'uso.

## 12. Rimandati (dopo la v2)

| Idea | Nota |
|---|---|
| Mappa del corpo | Per scegliere il gruppo muscolare nelle statistiche. Ti piaceva: la riprendiamo più avanti. |
| M3 Esercizi personalizzati | Oltre ai 35 del catalogo. |
| M4 Strumenti per il bilanciere | Dischi da caricare per lato e massimale stimato (1RM). |
| M5 Serie di riscaldamento | Escluse da percentuale e volume. |
| M7 Superserie | Due esercizi alternati con un solo recupero. |

---

## Appendice A — Catalogo esercizi (35)

| Gruppo | id | Nome | Misura | Carico iniziale | Corpo libero |
|---|---|---|---|---|---|
| Petto | `distensioni-manubri-panca-piana` | Distensioni manubri su panca piana | ripetizioni | 2 kg |  |
| Petto | `distensioni-manubri-panca-inclinata` | Distensioni manubri su panca inclinata | ripetizioni | 2 kg |  |
| Petto | `piegamenti-sulle-braccia` | Piegamenti sulle braccia | ripetizioni | 0 kg | sì |
| Petto | `panca-piana-bilanciere` | Panca piana con bilanciere | ripetizioni | 10 kg |  |
| Petto | `panca-inclinata-bilanciere` | Panca inclinata con bilanciere | ripetizioni | 10 kg |  |
| Petto | `aperture-manubri-panca-piana` | Aperture manubri su panca piana | ripetizioni | 2 kg |  |
| Schiena | `trazioni-prone` | Trazioni alla sbarra | ripetizioni | 0 kg | sì |
| Schiena | `trazioni-supine` | Trazioni alla sbarra a presa supina | ripetizioni | 0 kg | sì |
| Schiena | `rematore-bilanciere` | Rematore con bilanciere | ripetizioni | 10 kg |  |
| Schiena | `rematore-manubrio-appoggiato` | Rematore a un braccio con appoggio | ripetizioni | 2 kg |  |
| Schiena | `pullover-manubrio-panca` | Pullover con manubrio su panca | ripetizioni | 2 kg |  |
| Spalle | `spinta-manubri-sopra-testa` | Spinta manubri sopra la testa | ripetizioni | 2 kg |  |
| Spalle | `alzate-laterali` | Alzate laterali | ripetizioni | 2 kg |  |
| Spalle | `aperture-posteriori-panca-inclinata` | Aperture posteriori su panca inclinata | ripetizioni | 2 kg |  |
| Spalle | `arnold-press-manubri` | Arnold press con manubri | ripetizioni | 2 kg |  |
| Bicipiti | `curl-manubri` | Curl con manubri | ripetizioni | 2 kg |  |
| Bicipiti | `curl-bilanciere` | Curl con bilanciere | ripetizioni | 10 kg |  |
| Bicipiti | `curl-martello-manubri` | Curl a martello con manubri | ripetizioni | 2 kg |  |
| Tricipiti | `piegamenti-presa-stretta` | Piegamenti a presa stretta | ripetizioni | 0 kg | sì |
| Tricipiti | `estensione-tricipiti-sopra-testa` | Estensione tricipiti sopra la testa | ripetizioni | 2 kg |  |
| Addome | `plank` | Plank sugli avambracci | durata | 0 kg | sì |
| Addome | `dead-bug` | Dead bug | ripetizioni | 0 kg | sì |
| Addome | `sollevamento-ginocchia-appeso` | Sollevamento ginocchia alla sbarra | ripetizioni | 0 kg | sì |
| Quadricipiti | `squat-corpo-libero` | Squat a corpo libero | ripetizioni | 0 kg | sì |
| Quadricipiti | `bulgarian-split-squat` | Split squat con piede posteriore su panca | ripetizioni | 2 kg | sì |
| Quadricipiti | `affondo-indietro-corpo-libero` | Affondo indietro a corpo libero | ripetizioni | 0 kg | sì |
| Quadricipiti | `squat-sumo-corpo-libero` | Squat sumo a corpo libero | ripetizioni | 0 kg | sì |
| Femorali | `stacco-rumeno-bilanciere` | Stacco rumeno con bilanciere | ripetizioni | 10 kg |  |
| Femorali | `stacco-rumeno-monopodalico` | Stacco rumeno a una gamba | ripetizioni | 2 kg |  |
| Femorali | `stacco-da-terra-bilanciere` | Stacco da terra con bilanciere | ripetizioni | 10 kg |  |
| Glutei | `hip-thrust-corpo-libero` | Hip thrust su panca | ripetizioni | 2 kg | sì |
| Glutei | `ponte-glutei` | Ponte glutei | ripetizioni | 0 kg | sì |
| Polpacci | `sollevamento-polpacci` | Sollevamento polpacci in piedi | ripetizioni | 0 kg | sì |
| Polpacci | `sollevamento-polpacci-monopodalico` | Sollevamento polpaccio a una gamba | ripetizioni | 0 kg | sì |
| Condizionamento | `camminata-tapis-roulant` | Camminata su tapis roulant | cardio | — |  |

## Appendice B — Formati

### File di schede v1 (esempio)

```json
{
  "format": "fittrack-workout-plans",
  "version": 1,
  "plans": [
    {
      "id": "scheda-esempio",
      "name": "Full body",
      "description": "",
      "iconId": "full-body",
      "exercises": [
        {
          "id": "esercizio-esempio-1",
          "exerciseId": "distensioni-manubri-panca-piana",
          "sets": 3,
          "reps": 10,
          "weightKg": 2,
          "restSeconds": 90
        }
      ]
    }
  ]
}
```

Valori validi di `iconId`: `chest`, `back`, `shoulders`, `arms`, `core`, `legs`, `full-body`, `cardio`, `generic`.

### File di schede v2 (esempio)

```json
{
  "format": "fittrack-workout-plans",
  "version": 2,
  "plans": [
    {
      "id": "scheda-esempio",
      "name": "Full body",
      "description": "",
      "category": "full-body",
      "exercises": [
        { "id": "esercizio-esempio-1", "exerciseId": "distensioni-manubri-panca-piana", "sets": 3, "reps": 10, "weightKg": 2, "restSeconds": 90 },
        { "id": "esercizio-esempio-2", "exerciseId": "plank", "sets": 3, "durationSeconds": 30, "weightKg": 0, "restSeconds": 60 },
        { "id": "esercizio-esempio-3", "exerciseId": "camminata-tapis-roulant", "sets": 1, "durationSeconds": 1200, "restSeconds": 0 }
      ]
    }
  ]
}
```

- `category` è facoltativa, con gli stessi valori di `iconId` (predefinita: `generic`).
- Gli esercizi `time` e `cardio` usano `durationSeconds` al posto di `reps`. Gli esercizi `cardio` non hanno `weightKg`; per `time` è facoltativo (predefinito: 0).
- Il tipo di misura non compare nel file, perché lo dà il catalogo. Se un file lo riporta (`measure`), deve coincidere.

### Backup v1

Il backup v1 (`fittrack-backup`, versione 1) ha questi campi:
- `plans`;
- `sessions`: `{ version: 1, activeSession, history }`;
- `bodyWeight`: `{ version: 1, entries }`;
- `recovery`: `{ version: 1, entries }`, facoltativo, ignorato dalla v2;
- `creatine`: `{ version: 1, dates }`, facoltativo;
- `preferences`, facoltativo:
  - `{ version: 1, accentTheme, colorMode?, weeklyGoal?, restAlert?, highContrast, reduceMotion, restDays }`;
  - `restDays` usa i numeri di `Date.getDay()`: 0 = domenica … 6 = sabato.

### Backup v2

Il backup v2 (`fittrack-backup`, versione 2) ha questi campi:
- `exportedAt`: istante dell'esportazione;
- `plans`: schede, nel formato del file di schede v2;
- `activeSession`: allenamento in corso, oppure `null`;
- `sessions`: storico delle sessioni concluse, nel modello di §5.3. Ogni esercizio ha un `id` univoco nella sessione e il tipo di misura (`measure`); le serie hanno i campi del proprio tipo;
- `bodyWeight`: misure `{ id, measuredAt, weightKg }`;
- `creatine`: giorni `AAAA-MM-GG`;
- `preferences`: solo le preferenze impostate (`appearance`, `weeklyGoal`, `restDays`, `restAlert`, `keepScreenOn`). La data dell'ultimo backup riguarda il dispositivo e non si esporta.

### Catalogo per l'AI v2

Il catalogo (`fittrack-exercise-catalog`, versione 2) ha questi campi:
- `exercises`: per ogni esercizio id, nome, gruppo, tipo di misura (`measure`), carico iniziale suggerito (`suggestedStartingWeightKg`, tranne per `cardio`), muscoli, attrezzatura, descrizione, tecnica, errori comuni e nota;
- `planImportGuide`: le istruzioni per l'AI (`aiPrompt`), i campi con i loro limiti (`fields`), le categorie valide (`availableCategories`) e un esempio importabile (`example`: il file di schede v2 qui sopra).

### Nomi dei file esportati

- backup: `fittrack-backup-AAAA-MM-GG.json`;
- schede: `fittrack-schede.json`;
- catalogo: `fittrack-catalogo-esercizi.json`.

### Chiavi localStorage della v1

| Chiave | Contenuto | Nella v2 |
|---|---|---|
| `fittrack.workoutPlans` | Schede | Migrata |
| `fittrack.workoutSessions` | Storico e allenamento attivo | Migrata |
| `fittrack.bodyWeightEntries` | Peso corporeo | Migrata |
| `fittrack.creatineLog` | Creatina | Migrata |
| `fittrack.weeklyGoal` | Obiettivo settimanale | Migrata |
| `fittrack.restDays` | Giorni di riposo: `{ version: 1, days: [0–6] }` | Migrata |
| `fittrack.restAlert` | Avviso di fine recupero | Migrata |
| `fittrack.colorMode` | Aspetto | Migrata |
| `fittrack.recoveryCheckins` | Check-in | Ignorata (funzione eliminata) |
| `fittrack.accentTheme`, `fittrack.highContrast`, `fittrack.reduceMotion` | Preferenze di stile | Ignorate |
