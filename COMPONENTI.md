# Catalogo dei componenti

**Prima di scrivere una classe di layout in un progetto, cerca qui il bisogno.** Se c'è, si usa quello:
niente copie con un nome proprio (è successo con `ui-table-reflow` e `.bl-schede` in Blauer).

Il catalogo è ordinato **per bisogno**, non per nome: nessuno cerca una classe che non sa che esiste.
La demo (`index.html`, ogni pagina ha un id `#p-…`) è il catalogo visivo; i commenti di `js/jqm.js`
sono la documentazione dell'API. Questo file dice *dove guardare* e *cosa scegliere*.

Un controllo automatico (`node tools/catalogo.js`) fallisce se una classe `ui-*` di `input.css`,
un componente Alpine o una funzione `jqm.*` non compare qui. Va lanciato prima di ogni tag.

## Come si usa in un progetto

1. Cerca il bisogno qui sotto (cerca anche una parola: "scheda", "tab", "paginazione").
2. Usa le classi `ui-*` e i componenti indicati; il codice e i commenti di `jqm.js` dicono le opzioni.
3. Se il bisogno **non c'è**: non inventare per analogia con jQuery Mobile. Decidi:
   - **generico** (servirebbe anche ad altri progetti) → si aggiunge a jqm2twa (vedi sotto);
   - **specifico** del progetto → resta nel suo CSS con un prefisso proprio (`bl-` per Blauer),
     e se è una **variante** di un componente esistente si scrive come modificatore di quello
     (`ui-table-reflow bl-schede-bordo`), non come componente nuovo.
4. Non modificare mai le copie nei progetti (`assets/jqm.js`, `assets/jqm2twa.css`): si cambia
   qui e si ricopia con `node tools/copia.js <cartella-assets> [--da vX.Y.Z | --lavoro]`. Lo script scrive
   `jqm2twa.versione` nel progetto (versione, commit, impronte dei file) e **si ferma** se una copia è
   stata modificata a mano: la modifica va portata qui. `--controlla` dice solo se il progetto è allineato.

## Come si aggiunge o si modifica un componente

1. Si lavora **solo** in `input.css` (stile) e `js/jqm.js` (comportamento). `css/app.css` si
   rigenera con `npm run build`, non si modifica a mano.
2. Se serve una utility Tailwind nuova, o si scrive in `input.css`, o il file che la usa va in
   `@source` di `input.css`: nel CSS compilato esistono solo le utility trovate nei file elencati,
   e una nuova **non fa niente senza dare errori**.
3. Ogni componente nuovo ha: un esempio nella demo (`index.html` e `index.en.html`; il riquadro
   "Codice" in fondo alla pagina si aggiunge da solo, `js/demo-codice.js` rilegge il sorgente), un commento
   in `jqm.js` se ha comportamento, una voce **in questo file**, una riga in `CHANGELOG.md`.
4. `node tools/catalogo.js` deve passare. Poi `npm run build`.
5. Versione: aggiunta = MINORE (0.2.0), correzione = PATCH (0.1.2), rinomina o rimozione che può
   rompere le pagine = MAGGIORE. Commit, tag annotato `vX.Y.Z`, e i progetti si aggiornano uno
   alla volta, ognuno con le sue prove.
6. Una regola di `input.css` nata da un bug porta il commento "non fare X: ribalta Y". Non
   toglierlo.

Gli stili del progetto (non layered) **vincono su tutto quello della libreria**, a prescindere dalla
specificità (i componenti di jqm2twa stanno in `@layer components`): una regola come
`.mia-tabella td { text-align: left }` annulla `ui-num`. Dopo aver adottato un componente, togli le
regole del progetto che lo contraddicono. Per lo stesso motivo, le utility Tailwind:
in un progetto non si nasconde con `md:hidden` un elemento che ha una classe propria che gli
dà `display`. Meglio una media query nel CSS del progetto.

Breakpoint: telefono sotto `48rem` (768 px), desktop da lì.

**Margini: ogni componente ha i suoi, ma le classi gestiscono i casi noti: niente CSS correttivo nel progetto.**
Margini esterni dei componenti:

| Componente | Margine esterno | Nota |
|---|---|---|
| `ui-callout` | `.75em 0` | |
| `ui-collapsible-inset` | `.5em 0` | il box con bordo: quello da usare in griglie e contenitori |
| `ui-collapsible` (senza `-inset`) | `0`; `0 -1em` se è figlio diretto di `.ui-content` o del pannello | a filo della **pagina** solo lì (come la listview); altrove a filo del suo contenitore, senza sporgere |
| `ui-listview` (senza `-inset`) | `0`; `0 -1em` se figlio diretto di `.ui-content` o del pannello | un wrapper (`mx-auto max-w-*`) tra `.ui-content` e la lista toglie lo sbordo: per una lista a filo pagina non metterlo |
| `ui-grid-a..d` | `column-gap: .625em` | niente `padding` a mano sulle colonne: si somma al gap |

**Colonne di contenuto: `ui-grid-content`.** Aggiunto a `ui-grid-a..d` dà `row-gap` uguale al `column-gap` (impilate
sul telefono lo stacco è lo stesso) e toglie il margine sopra al primo e sotto all'ultimo elemento di ogni colonna,
così callout, box e collapsible partono dalla stessa riga. Non serve alle griglie di soli bottoni. Il `:first-child`
non salta un elemento nascosto con `x-show`/`hidden`: il primo elemento della colonna va tenuto visibile.

---

## 1. Struttura della pagina

| Serve | Classi / API | Demo |
|---|---|---|
| Più "pagine" nello stesso HTML, indietro del browser | `ui-page` (+ `id`, `data-title`, `data-default`), `ui-page-active`, `ui-page-in`; `jqm.go`, `jqm.back`, `jqm.page`, `jqm.onPage`; eventi `page-create` `page-show` `page-hide` | tutta |
| Transizione fra pagine | `data-transition="fade\|slide\|slideup\|pop\|none"`; classi interne `ui-tr-fade` `ui-tr-slide` `ui-tr-slideup` `ui-tr-pop` `ui-tr-reverse` | `#home` |
| Barra in alto / in basso | `ui-header`, `ui-footer`, `ui-header-fixed`, `ui-footer-fixed`, `ui-title`, `ui-btn-left`, `ui-btn-right` | `#home` |
| Bottoni d'azione nel footer, a griglia, tutta larghezza | `ui-toolbar-actions` con `ui-btn` dentro | `#p-form` |
| **Tasti grandi per palmare nel footer** (icona sopra, una riga da ~60 px, guanti; compatti a destra da 768 px) | `ui-footer ui-footer-fixed ui-toolbar-actions ui-toolbar-actions-big` con `ui-btn ui-btn-icon-top ui-icon-<nome> ui-corner-all`; `ui-btn-danger` per il rosso | `#p-navbar` |
| Contenuto della pagina | `ui-content`; testo con liste `ui-prose`; colonne di larghezza `mx-auto max-w-5xl` | `#p-form` |
| Menu laterale (fisso su desktop, a scomparsa sul telefono) | `ui-panel`, `ui-panel-docked`, `ui-panel-inner`, `ui-panel-open`, `ui-panel-is-open`, `ui-panel-position-right`, `ui-panel-display-push`, `ui-panel-display-reveal`, `ui-panel-dismiss`, `ui-panel-dismiss-open`; `ui-hide-docked` nasconde il bottone menu quando è fisso; `jqm.panel`, `jqm.closePanels` | `#p-panels` |
| Colori e tema | `ui-bar-a` `ui-bar-b`, `ui-body-a` `ui-body-b`, `ui-btn-a` `ui-btn-b`, `ui-swatch-a` `ui-swatch-b`, `ui-group-theme-a` `ui-group-theme-b`, `ui-bar`, `ui-body`; `jqm.theme` cambia fra `a` e `b` | `#home` |
| Ombre e angoli | `ui-corner-all`, `ui-shadow`, `ui-shadow-inset`, `ui-overlay-shadow` | `#p-buttons` |
| Nascondere, disabilitare | `ui-hidden-accessible` (visibile solo al lettore di schermo), `ui-disabled`, `ui-state-disabled`, `ui-focus` | |

## 2. Bottoni e griglie

| Serve | Classi | Demo |
|---|---|---|
| Bottone, con o senza icona | `ui-btn`, `ui-icon` e `ui-icon-<nome>` (50 di jQM + 79 del mestiere, vedi la riga sotto), `ui-btn-icon-left`, `ui-btn-icon-right`, `ui-btn-icon-top`, `ui-btn-icon-bottom`, `ui-btn-icon-notext`, `ui-btn-inline`, `ui-mini` | `#p-buttons` |
| **Icone del mestiere** (magazzino, spedizioni, codici, ufficio, documenti, cancelleria, persone: `pallet`, `forklift`, `warehouse`, `barcode-scan`, `truck`, `pc`, `printer`, `paperclip`…) come icona di bottone, di lista (`ui-li-icon`) o di footer | `ui-icon-<nome>` come le native (elenco completo nella demo e in `tools/icone-lavoro.json`) | `#p-icone` |
| **Miniatura colorata per una voce di lista** (le stesse icone su una tessera 80×80, per `ui-li-thumb`) | `<img class="ui-li-thumb" src="img/thumb/<nome>.svg">` dentro `ui-li-has-thumb` | `#p-icone` |
| Aggiungere un'icona del mestiere | una riga in `tools/icone-lavoro.json` + `node tools/icone-lavoro.js` + `npm run build`: genera `src/icone-lavoro.css` e `img/thumb/` (non modificarli a mano). Fonte: Material Design Icons, Apache-2.0 (`THIRD-PARTY.md`) | `#p-icone` |
| Bottone principale / pericoloso / attivo | `ui-btn-primary`, `ui-btn-danger`, `ui-btn-active` | `#p-buttons` |
| Stile delle icone | `ui-disc-icon` (disco grigio come jQM), `ui-nodisc-icon`, `ui-alt-icon` | `#p-buttons` |
| Bottoni attaccati (anche segmented) | `ui-controlgroup`, `ui-controlgroup-horizontal`, `ui-fill` (celle uguali) | `#p-buttons` |
| Colonne | `ui-grid-solo`, `ui-grid-a`, `ui-grid-b`, `ui-grid-c`, `ui-grid-d`; `ui-responsive` le impila sotto 768 px; i blocchi `ui-block-a`, `ui-block-b`, `ui-block-c`, `ui-block-d`, `ui-block-e` | `#p-buttons` |
| Colonne di contenuto (callout, box, collapsible, form: partono dalla stessa riga, stesso stacco accanto e impilate) | `ui-grid-content` insieme a `ui-grid-a..d` | `#p-buttons` |

## 3. Tab e navigazione

| Serve | Come | Demo |
|---|---|---|
| **Tab nell'header fisso** (restano in cima scorrendo) | `<div class="ui-navbar" role="tablist">` **dentro** `ui-header-fixed`, bottoni `role="tab"` con `:aria-selected`; i pannelli con `x-show` | `#p-navbar` |
| Fila di bottoni uguali con icona sopra (anche nel footer) | `ui-navbar` + `ui-btn-icon-top ui-icon-<nome>` | `#p-navbar` |

## 4. Liste

| Serve | Classi / attributi | Demo |
|---|---|---|
| Elenco di voci con freccia | `ui-listview`, `ui-listview-inset` (con bordo), `ui-listview-empty` (messaggio "nessun risultato") | `#p-list` |
| Intestazioni, righe non cliccabili, nota a lato, contatore, miniatura, icona | `ui-li-divider`, `ui-li-static`, `ui-li-aside`, `ui-li-count`, `ui-li-has-count`, `ui-li-thumb`, `ui-li-has-thumb`, `ui-li-icon`, `ui-li-has-icon`, `ui-wrap` (testo a capo) | `#p-list` |
| Riga con secondo bottone a destra | `ui-li-has-alt` | `#p-list` |
| **Filtro** (ricerca locale) | `<input data-filter="#lista">`, `data-filter-empty`, `data-filtertext` sul `<li>`, `data-filter-reveal` | `#p-list` |
| Autocomplete dal server | `jqmAutocomplete` | `#p-autocomplete` |
| Sezioni che si aprono (a filo del contenitore; `ui-collapsible-inset` per il box con bordo) | `ui-collapsible`, `ui-collapsible-heading`, `ui-collapsible-content`, `ui-collapsible-inset`, `ui-collapsible-set` (accordion: `<details name="…">`) | `#p-collapsible` |

## 5. Tabelle

| Serve | Come | Demo |
|---|---|---|
| Tabella semplice | `ui-table`, `ui-table-stroke`, `ui-table-stripe`, `ui-num` (colonna numerica a destra) | `#p-table` |
| **Tabella che sul telefono diventa schede** (una per riga, l'etichetta davanti al valore) | `ui-table ui-table-reflow`: `jqm.js` copia le intestazioni del `thead` in `data-label` (anche per le righe fatte da Alpine, `jqm.reflow`); la prima cella può essere un `<th>` e fa da titolo. **Non scrivere `data-th` o altre etichette a mano** | `#p-table`, `#p-pager` |
| Colonne ordinabili con la freccia | `th` con `:aria-sort="…"` e `@click` (la freccia la disegna la libreria) | `#p-table` |
| **Schede con bordo** sul telefono (titolo grande, valore a destra: palmari, tocco) | `ui-table ui-table-reflow ui-table-cards`; la cella `<th>` è il titolo, senza etichetta | `#p-table` |
| Nascondere alcune colonne | `<table data-hide="3 5">` (fino alla 8), a **tutte** le larghezze | `#p-table` |
| Colonna visibile solo su desktop / solo su telefono | `ui-hide-phone` / `ui-hide-desktop` sulla `th` e su ogni `td` (anche altrove, non solo nelle tabelle) | `#p-table` |
| Tabella larga che scorre di lato | `ui-table-scroll` sul contenitore | `#home` |
| **Paginazione dal server** (pagina, ordinamento, ricerca) | `jqmTable({url, params, per, sort})` + `nav.ui-pager` con `ui-pager-info`, `ui-pager-now`, `ui-pager-gap` (telefono: ‹ 3/24 ›, desktop: i numeri) | `#p-pager` |

## 6. Form

| Serve | Classi / attributi | Demo |
|---|---|---|
| Riga etichetta + campo (sopra sul telefono, a lato sul desktop) | `ui-field`, `ui-field-label`, `ui-field-required`, `ui-field-help`, `ui-field-error`, `ui-field-stacked` (etichetta sopra anche su desktop: campi larghi o etichette lunghe), `ui-field-last` | `#p-form` (`#note-stacked`) |
| Campo di testo | `ui-input`, `ui-input-text`; gruppo con prefisso/suffisso: `ui-input-group`, `ui-input-addon`, `ui-input-addon-plain`, `ui-input-btn` (X per cancellare: `data-clear`) | `#p-form` |
| **Campo di ricerca con la lente** | `ui-input-group` con `<span class="ui-input-addon ui-input-addon-plain"><span class="ui-icon ui-icon-search"></span></span>` e `<input type="search">` | `#p-pager` |
| Etichetta che galleggia | `ui-float` (serve `placeholder=" "`) | `#p-form` |
| Numero con − e + | `ui-input-group ui-stepper` (`data-step`) | `#p-form` |
| Interruttore | `label.ui-switch` + `ui-switch-track` | `#p-form` |
| Checkbox, radio | `ui-checkbox`, `ui-radio` | `#p-form` |
| Menu a tendina **nativo** (poche voci) | `<select class="ui-input">`, anche con `md:max-w-[14em]` | `#p-form` (`#unita`) |
| **Select con ricerca** (elenco filtrabile, anche con molte opzioni) | `<select class="ui-input" data-search>`, `data-placeholder`, `data-allow-empty`; classi interne (le crea `jqm.js`, non si scrivono) `ui-select` (contenitore), `ui-select-btn`, `ui-select-menu`, `ui-select-search`, `ui-select-list`, `ui-select-empty`, `ui-select-native` | `#p-form` |
| Slider singolo, con casella del numero | `ui-slider`, `ui-range`, `ui-slider-row` | `#p-slider` |
| Slider doppio (da…a) | `jqmRange` con `ui-rangeslider`, `ui-rangeslider-track`, `ui-rangeslider-bubble`, `ui-rangeslider-ticks` | `#p-slider` |
| Form completo: controlli, conferma, POST, errori sotto il campo | `jqmForm({url, fields, confirm, …})` | `#p-form` |
| Etichetta con stato (esaurito, ok) | `ui-badge`, `ui-badge-success`, `ui-badge-warning`, `ui-badge-error` | `#p-table` |

## 7. Finestre, avvisi e messaggi

| Serve | API / classi | Demo |
|---|---|---|
| Messaggio / conferma / chiede un valore (con `await`, bottoni inerti 350 ms: protegge dal tocco involontario) | `jqm.alert`, `jqm.confirm`, `jqm.prompt`, `jqm.dialog`; classi interne `ui-dialog`, `ui-dialog-msg`, `ui-dialog-error`, `ui-dialog-actions` | `#p-popup` |
| Messaggio che sparisce da solo | `jqm.toast`, `jqm.toast.success` `.error`; classi `ui-toasts`, `ui-toast`, `ui-toast-success`, `ui-toast-info`, `ui-toast-warning`, `ui-toast-error`, `ui-toast-msg`, `ui-toast-close` | `#p-popup` |
| Messaggio che resta nella pagina (istruzioni, esito, avviso, errore da rileggere; contenuto libero) | classi `ui-callout` + `ui-callout-info`, `ui-callout-success`, `ui-callout-warning`, `ui-callout-error`; `ui-callout-title` per il titolo. Con `role="alert"` (errori) o `role="status"` | `#p-popup` |
| Rotella di attesa | `jqm.loading` (automatica in `jqm.get/post`); classi `ui-loader`, `ui-loader-spinner` | `#p-ajax` |
| Piccola finestra accanto al bottone | `<div popover class="ui-popup">` + `data-popup="id"`; `ui-popup-center`; `jqm.popup` | `#p-popup` |
| Suggerimento al passaggio | `ui-tooltip`, `jqm.tooltip` | `#p-popup` (`#btn-tip`: `jqm.tooltip($el, 'testo')`, si chiude da solo o al tocco) |
| Foglio che sale dal basso (scelta di un'azione) | `<dialog class="ui-sheet ui-sheet-bottom\|ui-sheet-top">`, `ui-sheet-handle`, `ui-sheet-head`, `ui-sheet-title`, `ui-sheet-msg`, `ui-sheet-body`, `ui-sheet-danger`, `ui-sheet-cancel`; `jqm.sheet`, `jqm.closeSheet`, `jqm.actions` | `#p-panels` |
| Bottone tondo fisso in basso a destra (anche a ventaglio) | `ui-fab`, `ui-fab-btn`, `ui-fab-left`, `ui-fab-extended`, `ui-fab-mini`, `ui-fab-actions`, `ui-fab-action`, `ui-fab-action-ico`, `ui-fab-veil`; `jqmFab` per il ventaglio | `#p-fab` |

## 8. Dati dal server

| Serve | API | Demo |
|---|---|---|
| GET / POST con messaggio d'errore automatico | `jqm.get`, `jqm.post`, `jqm.postJSON`, `jqm.ajax`, `jqm.JqmError` (`{silent: true}` per gestirlo tu) | `#p-ajax` |
| Un dato pronto per Alpine, con "richiesta nuova annulla la vecchia" | `jqm.resource(url, params)` → `.data`, `.loading`, `.error`, `.load()` | `#p-ajax` |
| Template senza Alpine | `jqm.render('#lista', '#tpl', righe)`, `jqm.load` | `#p-template` |
| HTML aggiunto con `innerHTML` | `jqm.enhance(elemento)`: attiva select con ricerca e tabelle | |

---

## Casi già visti (non rifarli)

- **Tabella a schede sul telefono**: `ui-table-reflow`, e con il bordo `ui-table-cards`. In Blauer era
  stata riscritta come `.bl-schede` con `data-th`: era un doppione (ora sostituito).
- **Colonne solo-desktop**: `ui-hide-phone` (e `ui-hide-desktop`). `data-hide` nasconde a tutte le larghezze.
- **Scorrimento orizzontale**: `ui-table-scroll`.
- **Footer con tre bottoni e icona sopra** (Blauer, `.bl-azioni`): `ui-toolbar-actions ui-toolbar-actions-big`.
  `ui-navbar` non è la base giusta: attacca i bottoni (niente spazio, angoli a zero), qui servono staccati.

## Per il controllo automatico

Le classi che seguono sono interne o di stato e non hanno una voce propria; sono elencate perché
`tools/catalogo.js` le trovi: `ui-focus` `ui-disabled` `ui-state-disabled` `ui-page-active` `ui-page-in`
`ui-panel-open` `ui-panel-is-open`.
