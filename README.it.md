# jqm2twa

**Il layout di jQuery Mobile, rifatto con Tailwind CSS v4 e Alpine.js.**

**Italiano** · [English](README.md)

Demo online: <https://fproperzi.github.io/jqm2twa/> ([in inglese](https://fproperzi.github.io/jqm2twa/index.en.html))

## Perché

[jQuery Mobile](https://jquerymobile.com/) è stato dichiarato obsoleto nel
2021, ma molti gestionali (palmari di magazzino, strumenti d'ufficio) hanno
ancora quell'aspetto e quel modo di funzionare, e chi li usa conosce il layout
a memoria.

jqm2twa tiene il layout e lascia il resto:

- le **classi finali** che jQuery Mobile generava (`ui-btn`, `ui-listview`,
  `ui-li-count`, `ui-panel`…) si scrivono direttamente nell'HTML, senza la
  trasformazione dei `data-*`;
- i colori dei temi `a` e `b` e le 50 icone vengono da jQuery Mobile 1.4.5;
- niente jQuery: un piccolo `js/jqm.js` più Alpine.js;
- **non** è un framework con un aspetto suo: punta alla continuità.

Non è un sostituto da infilare al posto del vecchio: le pagine jQuery Mobile
esistenti vanno riscritte nel markup.

## Da jQuery Mobile a jqm2twa

| jQuery Mobile | jqm2twa |
|---|---|
| `data-role="page"` | `class="ui-page"` + `id`; eventi `page-create`, `page-show`, `page-hide` |
| `data-role="header" data-position="fixed"` | `ui-header ui-header-fixed` |
| `data-role="button" data-icon="gear"` | `ui-btn ui-corner-all ui-shadow ui-btn-icon-left ui-icon-gear` |
| `data-role="listview" data-inset="true"` | `ui-listview ui-listview-inset ui-corner-all ui-shadow` |
| `data-filter="true"` | `<input data-filter="#lista">`, più `data-filtertext`, `data-filter-reveal` |
| `data-role="collapsible"` | `<details class="ui-collapsible">` nativo |
| `data-role="popup"` | `<div popover class="ui-popup">` + `data-popup="id"` |
| `data-role="panel"` | `ui-panel` con `ui-panel-display-overlay\|push\|reveal` |
| `data-role="fieldcontain"` | `ui-field` |
| `data-native-menu="false"` | `<select data-search>` (con ricerca) |
| `$.mobile.loading()` | `jqm.loading()` (automatico nelle chiamate) |
| `$.getJSON(…).fail(…)` | `await jqm.get(…)`, `jqm.resource(…)`, `jqmForm` |
| `alert()`, `confirm()` | `await jqm.alert()`, `await jqm.confirm()`, `await jqm.prompt()` |
| `data-theme="b"` | `ui-bar-b`, `ui-btn-b`, o `theme-b` su `<html>` |

## In più rispetto a jQuery Mobile

Action sheet (dall'alto e dal basso), pulsante flottante (FAB) con ventaglio,
slider singoli e doppi (anche con le lettere), tabelle paginate dal server,
autocomplete dal server, tabelle che sul telefono diventano schede, toast, form
che mettono gli errori del server sotto il campo giusto.

## Avvio rapido

```bash
git clone https://github.com/fproperzi/jqm2twa.git
cd jqm2twa
php -S localhost:8000      # il backend della demo (api.php) vuole PHP 8.1+
```

Poi apri <http://localhost:8000/>. CSS compilato e Alpine sono nel repository:
Node serve solo per cambiare gli stili.

Una pagina minima:

```html
<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="css/app.css">
<script defer src="js/jqm.js"></script>        <!-- prima di Alpine -->
<script defer src="js/alpine.min.js"></script>
</head>
<body>

<div class="ui-page" id="home" data-default>
  <header class="ui-header ui-header-fixed">
    <h1 class="ui-title">Inizio</h1>
  </header>
  <main class="ui-content">
    <ul class="ui-listview ui-listview-inset ui-corner-all ui-shadow">
      <li><a href="#seconda" class="ui-btn ui-btn-icon-right ui-icon-carat-r">Seconda pagina</a></li>
    </ul>
  </main>
</div>

<div class="ui-page" id="seconda">
  <header class="ui-header ui-header-fixed">
    <a href="#" data-rel="back" class="ui-btn ui-corner-all ui-btn-icon-left ui-icon-carat-l ui-btn-left">Indietro</a>
    <h1 class="ui-title">Seconda</h1>
  </header>
  <main class="ui-content" x-data>
    <button type="button" class="ui-btn ui-corner-all ui-shadow"
            @click="if (await jqm.confirm('Salvo?')) jqm.toast.success('Salvato')">Salva</button>
  </main>
</div>

</body>
</html>
```

## Il JavaScript in breve

```js
const res = await jqm.get('api.php', { action: 'articoli' });   // gli errori si mostrano da soli
await jqm.post('api.php', { action: 'salva', qta: 3 });
if (!await jqm.confirm('Elimino?', { danger: true })) return;
jqm.toast.success('Fatto');
const scelta = await jqm.actions({ title: 'Collo', items: [{ label: 'Ristampa', value: 'stampa' }] });
```

Componenti Alpine: `jqmForm`, `jqmTable`, `jqmAutocomplete`, `jqmFab`,
`jqmRange`. Ognuno è documentato nei commenti di [`js/jqm.js`](js/jqm.js).

**Cosa si aspetta `jqm.js` dal server**: `200` con JSON (`{message}` dopo un
salvataggio); `422` `{error, errors: {campo: messaggio}}` per la validazione;
ogni altro `4xx`/`5xx` con `{error}`.

**Lingua**: le scritte della libreria seguono `<html lang>` (italiano o
inglese), e le richieste la dichiarano in `Accept-Language`.

## Compilare

```bash
npm install
npm run build      # input.css -> css/app.css  (npm run watch mentre si lavora)
npm run icons      # rigenera le icone dal CSS di jQuery Mobile
npm run vendor     # copia Alpine in js/
```

Tailwind genera solo le classi utility che trova nei file elencati con
`@source` in `input.css`: aggiungi lì le tue pagine.

## I file

| File | Cos'è |
|---|---|
| `input.css` | sorgente del CSS: temi e componenti `ui-*` |
| `js/jqm.js` | router, pannelli, popup, dialog, toast, ajax, componenti |
| `index.html` | la demo, in italiano |
| `index.en.html` | la demo in inglese, **generata**: `php tools/en.php` (dizionario `tools/en.txt`) |
| `api.php` | backend finto con dati inventati |
| `js/demo-api.js` | solo demo: risponde al posto di PHP su GitHub Pages (`?finto` per provarlo in locale) |
| `tools/` | generatori (icone, facce, pagina inglese, dati della demo) |

## Browser

Solo browser recenti (Popover API, `<dialog>`, Tailwind CSS v4): indicativamente
Chrome/Edge 114+, Safari 17+, Firefox 125+. Provato con Chromium; non ancora su
un iPhone vero né su terminali industriali.

## Crediti e licenza

[MIT](LICENSE). Colori e icone vengono da
[jQuery Mobile](https://github.com/jquery-archive/jquery-mobile) 1.4.5 (MIT,
© jQuery Foundation). Le icone di lavoro in più (magazzino, spedizioni, codici, ufficio) sono di
[Material Design Icons](https://pictogrammers.com/library/mdi/) (Apache-2.0), modificate:
vedi [THIRD-PARTY.md](THIRD-PARTY.md). Costruito con [Tailwind CSS](https://tailwindcss.com/) e
[Alpine.js](https://alpinejs.dev/). Non è affiliato al progetto jQuery né da
questo approvato. Tutti i nomi e i dati della demo sono inventati.
