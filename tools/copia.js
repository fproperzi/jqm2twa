#!/usr/bin/env node
// Copia jqm2twa in un progetto e ne registra la versione.
//
//   node tools/copia.js <cartella-assets-del-progetto> [--da v0.1.1 | --lavoro] [--controlla] [--forza]
//
// Copia css/app.css -> jqm2twa.css, js/jqm.js -> jqm.js, js/alpine.min.js -> alpine.min.js e scrive
// jqm2twa.versione (versione, commit, impronte sha256) nella stessa cartella.
//   --da <tag>   i file di quel tag (di base l'ultimo tag): il progetto resta su una versione precisa;
//   --lavoro     i file della cartella di lavoro, per provare una modifica non ancora rilasciata;
//   --controlla  non scrive: dice se il progetto e' allineato alla sorgente e se qualcuno ha toccato le copie.
//
// Si ferma, senza scrivere niente, se le copie nel progetto non sono quelle registrate in
// jqm2twa.versione (qualcuno le ha modificate a mano: la modifica si perderebbe, e va portata qui,
// in input.css / js/jqm.js, non nel progetto). --forza salta questo controllo.
// Non copia demo-api.js e demo-codice.js: sono solo della demo.
// Copia anche gli avvisi di licenza, in un solo file (THIRD-PARTY.md -> jqm2twa-THIRD-PARTY.md): MIT e Apache-2.0
// chiedono che l'avviso accompagni le copie, e il CSS compilato da solo non basta. Un tag che non lo ha si salta.
// Dopo la copia: alzare il ?v= degli asset in TUTTE le pagine del progetto (la cache del browser).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const radice = path.join(__dirname, '..');
const BASE = [
    { sorgente: 'css/app.css', nome: 'jqm2twa.css' },
    { sorgente: 'js/jqm.js', nome: 'jqm.js' },
    { sorgente: 'js/alpine.min.js', nome: 'alpine.min.js' },
];
const LICENZE = { sorgente: 'THIRD-PARTY.md', nome: 'jqm2twa-THIRD-PARTY.md' }; // vedi l'intestazione
let FILE = BASE; // base + licenze, se la sorgente scelta le ha (si completa sotto)
const VERSIONE = 'jqm2twa.versione';

const git = (...a) => execFileSync('git', ['-C', radice, ...a], { maxBuffer: 64 * 1024 * 1024 });
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const esci = (msg, codice = 1) => { console.error(msg); process.exit(codice); };

// Argomenti
const arg = process.argv.slice(2);
const flag = (n) => arg.includes(n);
const valore = (n) => { const i = arg.indexOf(n); return i >= 0 ? arg[i + 1] : null; };
const dest = arg.find((a, i) => !a.startsWith('--') && arg[i - 1] !== '--da');
if (!dest) esci('Uso: node tools/copia.js <cartella-assets-del-progetto> [--da vX.Y.Z | --lavoro] [--controlla] [--forza]', 2);
const cartella = path.resolve(dest);
if (!fs.existsSync(cartella)) esci('La cartella non esiste: ' + cartella + ' (non la creo: potrebbe essere un errore di percorso).', 2);

// Sorgente: tag oppure cartella di lavoro
let origine, contenuti = {};
if (flag('--lavoro')) {
    FILE = fs.existsSync(path.join(radice, LICENZE.sorgente)) ? BASE.concat(LICENZE) : BASE;
    const sporco = git('status', '--porcelain', '--', ...FILE.map((f) => f.sorgente)).toString().trim() !== '';
    origine = { tipo: 'lavoro', versione: 'lavoro' + (sporco ? ' (modifiche non committate)' : ''), commit: git('rev-parse', '--short', 'HEAD').toString().trim() };
    for (const f of FILE) contenuti[f.nome] = fs.readFileSync(path.join(radice, f.sorgente));
} else {
    const tag = valore('--da') || git('describe', '--tags', '--abbrev=0').toString().trim();
    try { git('rev-parse', '--verify', '--quiet', 'refs/tags/' + tag); } catch { esci('Il tag non esiste: ' + tag); }
    origine = { tipo: 'tag', versione: tag, commit: git('rev-list', '-n1', '--abbrev-commit', tag).toString().trim() };
    // Un tag vecchio può non avere il file delle licenze: ls-tree non stampa niente e si copiano solo i tre file.
    FILE = git('ls-tree', '--name-only', tag, '--', LICENZE.sorgente).toString().trim() ? BASE.concat(LICENZE) : BASE;
    for (const f of FILE) contenuti[f.nome] = git('show', tag + ':' + f.sorgente);
}
const impronte = Object.fromEntries(FILE.map((f) => [f.nome, sha(contenuti[f.nome])]));

// Stato del progetto
const pVers = path.join(cartella, VERSIONE);
const registrato = fs.existsSync(pVers) ? JSON.parse(fs.readFileSync(pVers, 'utf8')) : null;
const attuali = {};
for (const f of FILE) {
    const p = path.join(cartella, f.nome);
    attuali[f.nome] = fs.existsSync(p) ? sha(fs.readFileSync(p)) : null;
}

// Copie toccate a mano: diverse da quelle registrate. Senza registro, "toccate" = diverse dalla
// sorgente che stiamo per copiare (non si sa cosa ci fosse prima: si dice e ci si ferma).
const toccate = FILE.filter((f) => {
    if (attuali[f.nome] === null) return false;
    return registrato ? attuali[f.nome] !== registrato.file?.[f.nome] : attuali[f.nome] !== impronte[f.nome];
}).map((f) => f.nome);

console.log('Progetto : ' + cartella);
console.log('Registrato: ' + (registrato ? `${registrato.versione} (${registrato.commit})` : 'nessun ' + VERSIONE));
console.log('Sorgente : ' + origine.versione + ' (' + origine.commit + ')');
for (const f of FILE) {
    const s = attuali[f.nome] === null ? 'manca' : attuali[f.nome] === impronte[f.nome] ? 'identico' : 'diverso dalla sorgente';
    console.log('  ' + f.nome.padEnd(24) + s);
}
if (toccate.length) {
    console.log('\n' + (registrato ? 'Modificati a mano rispetto a ' + registrato.versione : 'Senza registro e diversi dalla sorgente') + ': ' + toccate.join(', '));
}

if (flag('--controlla')) process.exit(toccate.length ? 1 : 0);
if (toccate.length && !flag('--forza')) {
    esci('\nNon scrivo niente. Se le differenze sono modifiche utili, vanno portate in jqm2twa (input.css / js/jqm.js) prima;\nse sono vecchie versioni, rilancia con --forza.');
}

for (const f of FILE) fs.writeFileSync(path.join(cartella, f.nome), contenuti[f.nome]);
// UTF-8 senza BOM, LF: come il resto del repo.
fs.writeFileSync(pVers, JSON.stringify({ versione: origine.versione, commit: origine.commit, file: impronte }, null, 4) + '\n');
console.log('\nCopiati ' + FILE.length + ' file e scritto ' + VERSIONE + '.');
console.log('Ricorda: alza il ?v= degli asset in tutte le pagine del progetto.');
