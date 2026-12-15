# Changelog

Ogni versione ha un tag git (`v0.1.0`…). Numerazione `MAGGIORE.MINORE.PATCH`:

- **PATCH**: correzione di un difetto, le pagine esistenti non cambiano;
- **MINORE**: componente o opzione nuova, le pagine esistenti funzionano come prima;
- **MAGGIORE**: cambia qualcosa che può rompere le pagine esistenti (classe rinominata, attributo tolto):
  si legge qui prima di aggiornare un progetto.

Un progetto che copia `css/app.css`, `js/jqm.js` e `js/alpine.min.js` si segna da quale versione.
Si modificano `input.css` e `js/jqm.js`, mai `css/app.css` (si ricompila con `npm run build`).

## Non rilasciato

(niente per ora)

## 0.5.1 — 2026-12-15

`ui-li-thumb` è sempre 80×80 come in jQM (prima si allungava all'altezza della riga e veniva ritagliata): in una
riga più alta sotto la foto resta lo sfondo. Le facce di `img/utenti/` sono ora 80×80 (stesso disegno). Cambia solo
l'aspetto delle miniature nelle righe più alte di 80 px: si aggiorna copiando `css/app.css`.

## 0.5.0 — 2026-12-15

Toast che non coprono header e footer: `position: 'top'` (il default) sta sotto l'header, `'bottom'` sopra il
footer fisso della pagina attiva; le posizioni d'angolo seguono la stessa regola. Cambia solo dove compaiono i
toast già esistenti (più in basso di un header): si aggiorna copiando `css/app.css` e `js/jqm.js`.

## 0.4.2 — 2026-12-12

Due correzioni, nessun cambio di aspetto: le pagine esistenti si aggiornano copiando `css/app.css` e `js/jqm.js`.

- `jqm.prompt` e la select con ricerca ignorano Invio e frecce mentre si compone con una tastiera IME
  (cinese, giapponese, coreano): prima l'Invio che conferma il carattere chiudeva il prompt o sceglieva
  l'opzione. Con le tastiere italiane non cambia niente.
- Con un dialog (`jqm.alert/confirm/prompt`) o un foglio aperto la pagina sotto non scorre più, né col
  dito né con la rotella, sul velo o dentro il riquadro (`overscroll-behavior` su `.ui-dialog`,
  `.ui-sheet` e i loro `::backdrop`). Su Safari resta come prima.

## 0.4.1 — 2026-12-04

Nessun cambio di aspetto né di comportamento: solo avvisi di licenza e strumenti.

- **Avvisi di licenza che viaggiano con le copie**: `css/app.css` ha in testa una riga di attribuzione (jqm2twa MIT,
  icone jQM MIT, glifi Material Design Icons Apache-2.0 modificati, rimando a `THIRD-PARTY.md`). `THIRD-PARTY.md` ora
  ha la tabella dei materiali di terzi (jQuery Mobile, Tailwind, Alpine, Material Design Icons) e in fondo i quattro
  testi di licenza: **un solo file**. `tools/copia.js` lo copia come `jqm2twa-THIRD-PARTY.md`, lo registra con
  l'impronta in `jqm2twa.versione` e lo tratta come gli altri file (si ferma se qualcuno l'ha toccato; un tag vecchio
  che non lo ha si copia comunque). La cartella `licenses/` non c'è più.

## 0.4.0 — 2026-12-04

Aggiunte, più una correzione di comportamento sul collapsible (la prima voce): leggerla prima di aggiornare.

- **Cambia (leggere prima di aggiornare)**: `ui-collapsible` (e `ui-collapsible-set` senza `ui-corner-all`) non ha più
  `margin: 0 -1em` ovunque: sbordava di 1em per lato e, in una griglia o in un contenitore con larghezza massima,
  usciva dal contenitore e si sovrapponeva alla colonna accanto. Ora sborda solo come figlio diretto di `.ui-content`
  o del pannello (come la listview); altrove sta a filo del suo contenitore. Le pagine con un collapsible semplice
  dentro un wrapper lo vedranno più stretto di 1em per lato; chi lo voleva a filo pagina lo metta figlio diretto
  di `.ui-content`, chi vuole il box con bordo usi `ui-collapsible-inset`.
- `ui-grid-content` (da aggiungere a `ui-grid-a..d`): colonne di contenuto (callout, box, collapsible, form) che
  partono dalla stessa riga e hanno lo stesso stacco accanto e impilate sul telefono (`row-gap` = `column-gap`,
  niente margine sopra al primo e sotto all'ultimo elemento di ogni colonna). Le griglie di soli bottoni non cambiano.
- `COMPONENTI.md`: tabella dei margini esterni dei componenti; `ui-block-a..e` nel catalogo.
- **79 icone del mestiere** (magazzino, spedizioni, codici, ufficio, documenti, cancelleria, persone) come `ui-icon-<nome>`,
  oltre alle 50 di jQM: usabili in bottoni, liste (`ui-li-icon`) e footer. Le stesse come **miniature colorate**
  `img/thumb/<nome>.svg` per `ui-li-thumb`. Generate da Material Design Icons (Apache-2.0, `THIRD-PARTY.md`)
  con `node tools/icone-lavoro.js` dall'elenco `tools/icone-lavoro.json` (nuova devDependency `@mdi/svg`).
  `css/app.css` cresce di ~41 KB (maschere in data-URI). Demo: pagina "Icone e miniature".

## 0.3.0 — 2026-12-04

Solo aggiunte: le pagine scritte per 0.2.x funzionano come prima.

- `ui-callout` (+ `-info`, `-success`, `-warning`, `-error`, `ui-callout-title`): riquadro che resta nella pagina,
  con colore e icona del tipo e contenuto libero. Mancava: nei progetti veniva rifatto a mano come `msg-box msg-*`.
- Demo: traduzioni inglesi arretrate in `tools/en.txt` (campo stacked, footer a tasti grandi, tabelle a schede).

## 0.2.0 — 2026-12-03

Solo aggiunte: le pagine scritte per 0.1.x funzionano come prima.

- `COMPONENTI.md`: catalogo dei componenti per bisogno, con le regole per aggiungere e modificare.
- Demo: in fondo a ogni pagina un riquadro "Codice" con il sorgente originale e il tasto Copia
  (`js/demo-codice.js`, solo per la demo, non si copia nei progetti). Esempio di `ui-field-stacked`.
- Tabelle: `ui-table-cards` (variante schede con bordo di `ui-table-reflow`, titolo = `<th>` senza etichetta) e
  `ui-hide-phone` / `ui-hide-desktop` (visibilità per larghezza, anche fuori dalle tabelle). Nate in Blauer, dove
  erano state riscritte come `.bl-schede` e `.bl-solo-pc`.
- `ui-toolbar-actions-big`: footer con tasti grandi per palmare (icona sopra, una riga da ~60 px, compatti a destra da 768 px),
  variante di `ui-toolbar-actions`. Nata in Blauer come `.bl-azioni`.
- `tools/copia.js`: copia la libreria in un progetto da un tag o dal lavoro, scrive `jqm2twa.versione` e
  si ferma se le copie sono state toccate a mano.
- `tools/catalogo.js`: fallisce se una classe `ui-*`, un componente Alpine o una funzione `jqm.*`
  manca nel catalogo (da lanciare prima di ogni tag).

## 0.1.1 — 2026-12-03

- Select con ricerca: la voce scelta tiene i colori di selezione anche sotto il cursore
  (prima, aprendo il menu, risultava grigia con il testo bianco, quasi illeggibile).
  Non ridurre la specificità delle due regole di `.ui-select-list` in `input.css` (commit `02c4ead`).

## 0.1.0 — 2026-11-26

Prima versione: il layout di jQuery Mobile in Tailwind CSS v4 e Alpine.js, senza jQuery.

- Classi finali di jQuery Mobile (`ui-btn`, `ui-listview`, `ui-panel`…) scritte direttamente nell'HTML.
- Temi `a` e `b` e 50 icone da jQuery Mobile 1.4.5.
- `js/jqm.js` (pagine, pannelli, popup, dialog `alert`/`confirm`/`prompt`, select con ricerca, filtri, `jqm.get`/`jqm.post`)
  e componenti Alpine `jqmForm`, `jqmTable`, `jqmAutocomplete`, `jqmFab`, `jqmRange`.
- Demo in italiano (`index.html`) e in inglese (`index.en.html`).
