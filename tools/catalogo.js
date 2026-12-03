#!/usr/bin/env node
// Controllo del catalogo: ogni classe ui-* di input.css, ogni componente Alpine.data() e ogni
// funzione esportata in window.jqm (js/jqm.js) deve comparire in COMPONENTI.md.
// Serve a non avere componenti che esistono ma che nessuno trova (e quindi si riscrivono):
// va lanciato prima di ogni tag. Uso: node tools/catalogo.js   (esce con 1 se manca qualcosa)
// Per "togliere" una voce dal controllo non cancellarla da qui: scrivila nel catalogo.
const fs = require('fs');
const path = require('path');

const radice = path.join(__dirname, '..');
const leggi = (f) => fs.readFileSync(path.join(radice, f), 'utf8');

const css = leggi('input.css');
const js = leggi('js/jqm.js');
const catalogo = leggi('COMPONENTI.md');

const manca = [];
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Classi: la parola intera (ui-btn non deve essere "trovata" dentro ui-btn-left).
const classi = [...new Set([...css.matchAll(/\.(ui-[a-z0-9]+(?:-[a-z0-9]+)*)/g)].map((m) => m[1]))];
for (const c of classi) {
    if (!new RegExp('(?<![a-z0-9-])' + esc(c) + '(?![a-z0-9-])').test(catalogo)) manca.push('classe ' + c);
}

// Componenti Alpine registrati con Alpine.data('nome', …).
const alpine = [...new Set([...js.matchAll(/Alpine\.data\('([A-Za-z0-9_]+)'/g)].map((m) => m[1]))];
for (const a of alpine) {
    if (!new RegExp('(?<![A-Za-z0-9_])' + esc(a) + '(?![A-Za-z0-9_])').test(catalogo)) manca.push('componente Alpine ' + a);
}

// Funzioni dell'API: i nomi dentro `window.jqm = { … }`, getter compresi.
const blocco = js.match(/window\.jqm = \{([\s\S]*?)\n\s*\};/);
if (!blocco) {
    console.error('window.jqm = {…} non trovato in js/jqm.js: il controllo va aggiornato.');
    process.exit(2);
}
const api = [...new Set(blocco[1].split('\n').map((r) => r.replace(/\/\/.*$/, '').replace(/^\s*get\s+(\w+)\(\).*$/, '$1'))
    .join(',').split(',').map((s) => s.trim()).filter((s) => /^\w+$/.test(s)))];
for (const f of api) {
    // Si accetta jqm.nome oppure, per le classi/errori, il nome solo.
    if (!new RegExp('jqm\\.' + esc(f) + '(?![A-Za-z0-9_])').test(catalogo) && !new RegExp('(?<![A-Za-z0-9_.])' + esc(f) + '(?![A-Za-z0-9_])').test(catalogo)) {
        manca.push('API jqm.' + f);
    }
}

console.log(`${classi.length} classi ui-*, ${alpine.length} componenti Alpine, ${api.length} funzioni jqm.*`);
if (manca.length) {
    console.error('\nNon sono in COMPONENTI.md:\n  - ' + manca.join('\n  - '));
    console.error('\nAggiungi una voce al catalogo (per bisogno: quando serve, classi, esempio, demo) e rilancia.');
    process.exit(1);
}
console.log('Catalogo completo.');
