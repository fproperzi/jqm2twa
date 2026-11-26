/**
 * Copia in js/ le librerie di terze parti prese da node_modules.
 *
 * Perché non servirle da node_modules: quella cartella non si pubblica sul
 * server, js/ sì. Perché non un bundler: Alpine si usa come global
 * (window.Alpine) e non c'è nulla da risolvere.
 */
const fs = require('fs');
const path = require('path');

const files = [
    ['node_modules/alpinejs/dist/cdn.min.js', 'js/alpine.min.js'],
];

let copied = 0;
for (const [from, to] of files) {
    const src = path.join(__dirname, from);
    const dst = path.join(__dirname, to);
    if (!fs.existsSync(src)) {
        console.error(`[vendor] MANCA ${from} — hai lanciato npm install?`);
        process.exitCode = 1;
        continue;
    }
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
    console.log(`[vendor] ${to} <- ${from}`);
    copied++;
}
console.log(`[vendor] ${copied}/${files.length} file copiati.`);
