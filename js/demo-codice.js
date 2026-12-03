/**
 * SOLO PER LA DEMO: in fondo a ogni pagina aggiunge "Codice", un collapsible con l'HTML
 * di quella pagina, da copiare.
 *
 * Il codice NON è il DOM di adesso (Alpine l'ha già trasformato: x-for espansi, attributi
 * aggiunti) ma il sorgente originale: la pagina si rilegge con fetch() e se ne taglia il
 * blocco <div class="ui-page" id="…"> … </div>. Così quello che si copia è quello che si
 * scrive davvero, e la resa e il codice non possono divergere: sono lo stesso file.
 *
 * Il taglio si basa sulla forma del file: ogni pagina comincia con `<div class="ui-page"`
 * a inizio riga e finisce al primo `</div>` a inizio riga. Se si cambia quella forma il
 * taglio non trova la pagina e il collapsible non compare (nessun errore da cercare).
 *
 * Da file:// fetch() non funziona: lì non si aggiunge niente. Non fa parte di jqm2twa: nei
 * progetti veri non si include (come demo-api.js).
 */
(function () {
    if (location.protocol === 'file:') return;

    const it = document.documentElement.lang !== 'en';
    const T = it
        ? { titolo: 'Codice', copia: 'Copia', copiato: 'Copiato', errore: 'Codice non disponibile' }
        : { titolo: 'Code', copia: 'Copy', copiato: 'Copied', errore: 'Code unavailable' };

    let sorgente = null; // una sola richiesta per tutte le pagine
    function carica() {
        if (!sorgente) {
            sorgente = fetch(location.href.split('#')[0].split('?')[0], { cache: 'no-cache' })
                .then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); });
        }
        return sorgente;
    }

    // Il blocco di una pagina, tagliato per righe: dall'apertura al primo </div> a inizio riga.
    function blocco(testo, id) {
        const righe = testo.split(/\r?\n/);
        const apre = '<div class="ui-page" id="' + id + '"';
        const da = righe.findIndex((r) => r.startsWith(apre));
        if (da < 0) return null;
        let a = da;
        while (a < righe.length && !righe[a].startsWith('</div>')) a++;
        return a < righe.length ? righe.slice(da, a + 1).join('\n') : null;
    }

    document.querySelectorAll('.ui-page[id]').forEach((pagina) => {
        const main = pagina.querySelector(':scope > main');
        if (!main) return;

        const det = document.createElement('details');
        det.className = 'ui-collapsible';
        det.innerHTML = '<summary class="ui-collapsible-heading ui-btn"></summary>' +
            '<div class="ui-collapsible-content"></div>';
        det.querySelector('summary').textContent = T.titolo;
        const corpo = det.querySelector('.ui-collapsible-content');

        const riquadro = document.createElement('div');
        riquadro.className = 'mx-auto max-w-5xl';
        riquadro.style.marginTop = '2em';
        riquadro.appendChild(det);
        main.appendChild(riquadro);

        // Si legge solo alla prima apertura: la maggior parte delle pagine non lo apre mai.
        det.addEventListener('toggle', async () => {
            if (!det.open || corpo.dataset.pronto) return;
            corpo.dataset.pronto = '1';
            try {
                const codice = blocco(await carica(), pagina.id);
                if (!codice) throw new Error('pagina non trovata nel sorgente');

                const copia = document.createElement('button');
                copia.type = 'button';
                copia.className = 'ui-btn ui-btn-inline ui-mini ui-corner-all';
                copia.textContent = T.copia;
                copia.addEventListener('click', async () => {
                    await navigator.clipboard.writeText(codice);
                    copia.textContent = T.copiato;
                    setTimeout(() => { copia.textContent = T.copia; }, 1500);
                });

                // textContent: il sorgente resta testo, nessun x-data o <script> si attiva.
                const pre = document.createElement('pre');
                pre.style.cssText = 'margin:.5em 0 0;padding:.75em;overflow:auto;max-height:32em;' +
                    'font-size:.8125em;line-height:1.45;tab-size:4;background:var(--ui-body);' +
                    'border:1px solid var(--ui-body-border);border-radius:.4em;';
                pre.tabIndex = 0;
                pre.textContent = codice;

                corpo.append(copia, pre);
            } catch (e) {
                corpo.dataset.pronto = '';
                corpo.textContent = T.errore;
            }
        });
    });
})();
