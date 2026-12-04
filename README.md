# jqm2twa

**The jQuery Mobile layout, rebuilt with Tailwind CSS v4 and Alpine.js.**

[Italiano](README.it.md) · **English**

Live demo: <https://fproperzi.github.io/jqm2twa/index.en.html> ([in Italian](https://fproperzi.github.io/jqm2twa/))

## Why

[jQuery Mobile](https://jquerymobile.com/) was deprecated in 2021, but many
business applications (warehouse handhelds, back-office tools) still look and
work like it, and their users know that layout by heart.

jqm2twa keeps that layout and drops the rest:

- the **final class names** jQuery Mobile used to generate (`ui-btn`,
  `ui-listview`, `ui-li-count`, `ui-panel`…) are now written directly in your
  HTML — no `data-*` enhancement step;
- the colours of themes `a` and `b` and the 50 icons come from jQuery Mobile 1.4.5;
- no jQuery: a small `js/jqm.js` plus Alpine.js;
- it is **not** a framework clone with its own look: it aims at continuity.

It is not a drop-in replacement: existing jQuery Mobile pages need their markup
rewritten.

## From jQuery Mobile to jqm2twa

| jQuery Mobile | jqm2twa |
|---|---|
| `data-role="page"` | `class="ui-page"` + `id`; events `page-create`, `page-show`, `page-hide` |
| `data-role="header" data-position="fixed"` | `ui-header ui-header-fixed` |
| `data-role="button" data-icon="gear"` | `ui-btn ui-corner-all ui-shadow ui-btn-icon-left ui-icon-gear` |
| `data-role="listview" data-inset="true"` | `ui-listview ui-listview-inset ui-corner-all ui-shadow` |
| `data-filter="true"` | `<input data-filter="#list">`, plus `data-filtertext`, `data-filter-reveal` |
| `data-role="collapsible"` | native `<details class="ui-collapsible">` |
| `data-role="popup"` | `<div popover class="ui-popup">` + `data-popup="id"` |
| `data-role="panel"` | `ui-panel` with `ui-panel-display-overlay\|push\|reveal` |
| `data-role="fieldcontain"` | `ui-field` |
| `data-native-menu="false"` | `<select data-search>` (searchable) |
| `$.mobile.loading()` | `jqm.loading()` (automatic during requests) |
| `$.getJSON(…).fail(…)` | `await jqm.get(…)`, `jqm.resource(…)`, `jqmForm` |
| `alert()`, `confirm()` | `await jqm.alert()`, `await jqm.confirm()`, `await jqm.prompt()` |
| `data-theme="b"` | `ui-bar-b`, `ui-btn-b`, or `theme-b` on `<html>` |

## Additions

Action sheets (from top and bottom), floating action button with speed dial,
single and range sliders (also with letters), server-paged tables, server
autocomplete, tables that become cards on phones, toasts, forms that put server
errors under each field.

## Quick start

```bash
git clone https://github.com/fproperzi/jqm2twa.git
cd jqm2twa
php -S localhost:8000      # the demo backend (api.php) needs PHP 8.1+
```

Open <http://localhost:8000/index.en.html>. Compiled CSS and Alpine are in the
repository: Node is only needed to change the styles.

A minimal page:

```html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="css/app.css">
<script defer src="js/jqm.js"></script>        <!-- before Alpine -->
<script defer src="js/alpine.min.js"></script>
</head>
<body>

<div class="ui-page" id="home" data-default>
  <header class="ui-header ui-header-fixed">
    <h1 class="ui-title">Home</h1>
  </header>
  <main class="ui-content">
    <ul class="ui-listview ui-listview-inset ui-corner-all ui-shadow">
      <li><a href="#second" class="ui-btn ui-btn-icon-right ui-icon-carat-r">Second page</a></li>
    </ul>
  </main>
</div>

<div class="ui-page" id="second">
  <header class="ui-header ui-header-fixed">
    <a href="#" data-rel="back" class="ui-btn ui-corner-all ui-btn-icon-left ui-icon-carat-l ui-btn-left">Back</a>
    <h1 class="ui-title">Second</h1>
  </header>
  <main class="ui-content" x-data>
    <button type="button" class="ui-btn ui-corner-all ui-shadow"
            @click="if (await jqm.confirm('Save?')) jqm.toast.success('Saved')">Save</button>
  </main>
</div>

</body>
</html>
```

## JavaScript in short

```js
const res = await jqm.get('api.php', { action: 'items' });   // errors show up by themselves
await jqm.post('api.php', { action: 'save', qty: 3 });
if (!await jqm.confirm('Delete?', { danger: true })) return;
jqm.toast.success('Done');
const choice = await jqm.actions({ title: 'Parcel', items: [{ label: 'Reprint', value: 'reprint' }] });
```

Alpine components: `jqmForm`, `jqmTable`, `jqmAutocomplete`, `jqmFab`, `jqmRange`.
Each is documented in the comments of [`js/jqm.js`](js/jqm.js) (in Italian).

**Server contract** used by `jqm.js`: `200` JSON (`{message}` after a save);
`422` `{error, errors: {field: message}}` for validation; any other `4xx`/`5xx`
with `{error}`.

**Language**: the library's own labels follow `<html lang>` (English or
Italian), and requests carry it in `Accept-Language`.

## Building

```bash
npm install
npm run build      # input.css -> css/app.css  (npm run watch while editing)
npm run icons      # regenerate the icons from the jQuery Mobile stylesheet
npm run vendor     # copy Alpine into js/
```

Tailwind only generates the utility classes it finds in the files listed with
`@source` in `input.css`: add your own pages there.

## Files

| File | What it is |
|---|---|
| `input.css` | CSS source: themes and `ui-*` components |
| `js/jqm.js` | router, panels, popups, dialogs, toasts, ajax, components |
| `index.html` | the demo, in Italian |
| `index.en.html` | the demo in English, **generated**: `php tools/en.php` (dictionary `tools/en.txt`) |
| `api.php` | fake backend with made-up data |
| `js/demo-api.js` | demo only: answers instead of PHP on GitHub Pages (`?finto` to try it locally) |
| `tools/` | generators (icons, avatars, English page, demo data) |

Identifiers and code comments are in Italian.

## Browser support

Recent browsers only (Popover API, `<dialog>`, Tailwind CSS v4): roughly
Chrome/Edge 114+, Safari 17+, Firefox 125+. Tested with Chromium; not yet tested
on a real iOS device or on industrial handheld terminals.

## Credits and licence

[MIT](LICENSE). Colours and icons come from
[jQuery Mobile](https://github.com/jquery-archive/jquery-mobile) 1.4.5 (MIT,
© jQuery Foundation). The extra work icons (warehouse, shipping, codes, office) are from
[Material Design Icons](https://pictogrammers.com/library/mdi/) (Apache-2.0), modified:
see [THIRD-PARTY.md](THIRD-PARTY.md). Built with [Tailwind CSS](https://tailwindcss.com/) and
[Alpine.js](https://alpinejs.dev/). Not affiliated with or endorsed by the
jQuery project. All names and data in the demo are made up.
