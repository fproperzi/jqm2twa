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
