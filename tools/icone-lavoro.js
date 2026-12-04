#!/usr/bin/env node
// Icone del mestiere (magazzino, spedizioni, codici, ufficio, documenti, cancelleria, persone).
//
//   node tools/icone-lavoro.js     (poi npm run build)
//
// Legge tools/icone-lavoro.json: per ogni icona [nome qui, nome in Material Design Icons, gruppo].
// Da @mdi/svg (Pictogrammers, Apache-2.0: vedi THIRD-PARTY.md e licenses/) scrive:
//   - src/icone-lavoro.css : una MASCHERA per icona, come src/icone.css (--ui-icon-NOME e .ui-icon-NOME),
//                            per i bottoni, le liste (ui-li-icon) e ovunque serva un'icona del colore del testo;
//   - img/thumb/NOME.svg   : la stessa icona su una tessera colorata 80x80, per <img class="ui-li-thumb">.
// Sono file GENERATI: non modificarli a mano, si cambia l'elenco e si rilancia. Per aggiungere un'icona
// basta una riga nel JSON (il nome MDI si cerca in node_modules/@mdi/svg/svg/).
//
// Il viewBox è ritagliato a "1 1 22 22": i glifi MDI hanno ~2 px di margine nella griglia 24 e, con la
// griglia intera, nei bottoni risultano più piccoli dei glifi jQM (che riempiono il loro riquadro).
// Non riportarlo a 0 0 24 24; non va sotto 1 1 22 22 senza controllare che nessun glifo venga tagliato.
const fs = require('fs');
const path = require('path');

const radice = path.join(__dirname, '..');
const dirSvg = path.join(radice, 'node_modules', '@mdi', 'svg', 'svg');
const elenco = JSON.parse(fs.readFileSync(path.join(__dirname, 'icone-lavoro.json'), 'utf8'));
const VIEWBOX = '1 1 22 22';
const SPESSORE = 0.7;
const esci = (m) => { console.error('[icone-lavoro] ' + m); process.exit(1); };

if (!fs.existsSync(dirSvg)) esci('manca @mdi/svg: lancia "npm install" (è una devDependency).');

// I nomi già presi da icone.css (le 50 di jQM) non si sovrascrivono: una classe, un'icona.
const giaPresenti = new Set([...fs.readFileSync(path.join(radice, 'src', 'icone.css'), 'utf8')
    .matchAll(/^\.ui-icon-([a-z0-9-]+) \{/gm)].map((m) => m[1]));

const variabili = [], regole = [], visti = new Set();
const dirThumb = path.join(radice, 'img', 'thumb');
fs.mkdirSync(dirThumb, { recursive: true });
for (const f of fs.readdirSync(dirThumb)) if (f.endsWith('.svg')) fs.unlinkSync(path.join(dirThumb, f)); // rigenerati: niente orfane

for (const [nome, mdi, gruppo] of elenco.icone) {
    if (!/^[a-z0-9-]+$/.test(nome)) esci('nome non valido: ' + nome);
    if (visti.has(nome)) esci('nome ripetuto nell\'elenco: ' + nome);
    if (giaPresenti.has(nome)) esci('"' + nome + '" esiste già tra le icone di jQM (src/icone.css): scegli un altro nome.');
    const colori = elenco.gruppi[gruppo];
    if (!colori) esci('gruppo sconosciuto per ' + nome + ': ' + gruppo);
    const file = path.join(dirSvg, mdi + '.svg');
    if (!fs.existsSync(file)) esci('"' + mdi + '" non esiste in @mdi/svg (per ' + nome + ')');
    const m = /<path d="([^"]+)"/.exec(fs.readFileSync(file, 'utf8'));
    if (!m) esci('nessun <path> in ' + mdi + '.svg');
    visti.add(nome);
    const d = m[1];

    // Maschera: codifica minima, solo ciò che rompe un url("...") in CSS.
    // Il bordo (stroke) ingrossa il tratto: i glifi MDI sono più sottili di quelli jQM (copertura 33-49% contro
    // 52-67%) e a 14-16 px sembravano piccoli e leggeri. Non toglierlo senza rimisurare accanto a quelli nativi.
    const svg = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='" + VIEWBOX + "'><path d='" + d + "' stroke='black' stroke-width='" + SPESSORE + "' stroke-linejoin='round'/></svg>";
    const cod = svg.replace(/%/g, '%25').replace(/#/g, '%23').replace(/</g, '%3C').replace(/>/g, '%3E');
    variabili.push('  --ui-icon-' + nome + ': url("data:image/svg+xml,' + cod + '");');
    regole.push('.ui-icon-' + nome + ' { --ui-icon: var(--ui-icon-' + nome + '); }');

    // Tessera: glifo 44 px al centro di un quadrato 80x80 (il thumb è ritagliato con object-fit: cover,
    // quindi il disegno sta al centro e lontano dai bordi).
    const k = 44 / 24, off = (80 - 24 * k) / 2;
    fs.writeFileSync(path.join(dirThumb, nome + '.svg'),
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" width="80" height="80">' +
        '<rect width="80" height="80" fill="' + colori.sfondo + '"/>' +
        '<path transform="translate(' + off.toFixed(2) + ' ' + off.toFixed(2) + ') scale(' + k.toFixed(4) + ')" fill="' + colori.glifo + '" d="' + d + '"/>' +
        '</svg>\n');
}

const testa = '/* GENERATO da tools/icone-lavoro.js da Material Design Icons (Pictogrammers, Apache-2.0, vedi\n'
    + ' * THIRD-PARTY.md). Glifi con viewBox ritagliato e ridotti a maschera. Non modificare a mano. */\n';
fs.writeFileSync(path.join(radice, 'src', 'icone-lavoro.css'),
    testa + ':root {\n' + variabili.join('\n') + '\n}\n' + regole.join('\n') + '\n');
console.log('[icone-lavoro] ' + regole.length + ' icone in src/icone-lavoro.css e img/thumb/');
