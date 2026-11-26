/**
 * SOLO PER LA DEMO dove PHP non c'è (GitHub Pages): risponde al posto di
 * api.php intercettando fetch(). In un server PHP non fa niente; per provarlo
 * lì si apre la pagina con ?finto
 *
 * La logica ricalca api.php (stessi parametri, stessi codici, stessi
 * messaggi): se cambia là, cambia anche qui. I dati invece NON sono copiati a
 * mano: li estrae tools/demo-dati.php in demo-dati.json.
 *
 * Non fa parte di jqm2twa: nei progetti veri non si include.
 */
(function () {
    'use strict';

    const attivo = location.hostname.endsWith('.github.io') || new URLSearchParams(location.search).has('finto');
    if (!attivo) return;

    const vero = window.fetch.bind(window);
    let dati = null; // promise: si scarica alla prima chiamata
    const carica = () => (dati ??= vero('js/demo-dati.json?v=1').then((r) => r.json()));

    const attesa = (ms, signal) => new Promise((ok, no) => {
        if (signal?.aborted) return no(signal.reason);
        const t = setTimeout(ok, ms);
        signal?.addEventListener('abort', () => { clearTimeout(t); no(signal.reason); }, { once: true });
    });

    const json = (corpo, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });
    const html = (corpo, status = 200) => new Response(corpo, { status, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    const piatto = (s) => String(s).toLowerCase().replace(/[àèéìòù']/g, (c) => ({ à: 'a', è: 'e', é: 'e', ì: 'i', ò: 'o', ù: 'u', "'": ' ' })[c]);
    const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' })[c]);
    const ora = () => new Date().toLocaleTimeString('it-IT');
    const intero = (v, base) => { const n = parseInt(v, 10); return Number.isNaN(n) ? base : n; };

    async function rispondi(url, opt) {
        const lingua = String(opt.headers?.['Accept-Language'] ?? 'it').toLowerCase().startsWith('en') ? 'en' : 'it';
        const t = (it, en) => (lingua === 'en' ? en : it);
        const D = (await carica())[lingua];
        const q = url.searchParams;
        const post = new URLSearchParams();
        if (opt.body instanceof URLSearchParams || opt.body instanceof FormData) {
            for (const [k, v] of opt.body) post.append(k, v);
        }
        const azione = q.get('action') ?? post.get('action') ?? '';
        const signal = opt.signal;
        await attesa(120, signal); // un minimo di rete, per vedere i loader

        switch (azione) {
            case 'articoli': {
                await attesa(Math.max(0, Math.min(3000, intero(q.get('ritardo'), 0))), signal);
                const cerca = (q.get('q') ?? '').trim().toLowerCase();
                const righe = D.articoli.filter((a) => `${a.codice} ${a.descrizione} ${a.colore}`.toLowerCase().includes(cerca));
                return json({ articoli: righe, q: cerca, ora: ora() });
            }
            case 'locazioni':
                return json({ locazioni: D.locazioni });
            case 'utenti':
                return json({ utenti: D.utenti });
            case 'utenti_html': {
                const per = 4;
                const pagina = Math.max(1, intero(q.get('pagina'), 1));
                let out = D.utenti.slice((pagina - 1) * per, pagina * per).map((u) =>
                    `<li class="ui-li-has-thumb${u.nuovi ? ' ui-li-has-count' : ''}">`
                    + `<a href="#" class="ui-btn ui-btn-icon-right ui-icon-carat-r" data-nome="${esc(u.nome)}" @click.prevent="jqm.toast.info('${t('Dal frammento server: ', 'From the server fragment: ')}' + $el.dataset.nome)">`
                    + `<img class="ui-li-thumb" src="${esc(u.foto)}" alt=""><h2>${esc(u.nome)}</h2><p>${esc(u.ruolo)} · ${t('turno', 'shift')} ${esc(u.turno)}</p>`
                    + (u.nuovi ? `<span class="ui-li-count">${esc(u.nuovi)}</span>` : '')
                    + '</a></li>\n').join('');
                if (pagina * per >= D.utenti.length) {
                    out += `<li class="ui-li-divider" data-fine>${t('Fine elenco', 'End of list')} · ${D.utenti.length} ${t('persone', 'people')}</li>\n`;
                }
                return html(out);
            }
            case 'comuni': {
                const cerca = piatto((q.get('q') ?? '').trim());
                if (cerca.length < 2) return json({ comuni: [], q: cerca, totale: 0 });
                const inizio = [], dentro = [];
                for (const c of D.comuni) {
                    const n = piatto(c.nome);
                    if (n.startsWith(cerca)) inizio.push(c);
                    else if (n.includes(cerca) || piatto(c.regione) === cerca || c.sigla.toLowerCase() === cerca) dentro.push(c);
                }
                const tutti = inizio.concat(dentro);
                return json({ comuni: tutti.slice(0, 10), q: cerca, totale: tutti.length });
            }
            case 'articoli_pagina': {
                const parole = piatto((q.get('q') ?? '').trim()).split(/\s+/).filter(Boolean);
                const righe = D.catalogo.filter((a) => {
                    const testo = piatto(`${a.codice} ${a.descrizione} ${a.categoria}`);
                    return parole.every((p) => testo.includes(p));
                });
                const colonne = ['codice', 'descrizione', 'categoria', 'qta', 'prezzo', 'aggiornato'];
                const ordina = colonne.includes(q.get('ordina')) ? q.get('ordina') : 'codice';
                const verso = q.get('dir') === 'desc' ? -1 : 1;
                righe.sort((a, b) => (a[ordina] > b[ordina] ? 1 : a[ordina] < b[ordina] ? -1 : 0) * verso || a.id - b.id);
                let per = intero(q.get('per'), 10);
                if (![10, 25, 50, 100].includes(per)) per = 10;
                const totale = righe.length;
                const pagine = Math.max(1, Math.ceil(totale / per));
                const pagina = Math.min(pagine, Math.max(1, intero(q.get('pagina'), 1)));
                return json({ righe: righe.slice((pagina - 1) * per, pagina * per), totale, pagina, pagine, per, ordina, dir: verso > 0 ? 'asc' : 'desc' });
            }
            case 'salva': {
                if ((opt.method ?? 'GET') !== 'POST') return json({ error: t('Per salvare serve una richiesta POST', 'Saving needs a POST request') }, 405);
                const errori = {};
                const rif = (post.get('riferimento') ?? '').trim();
                if (rif.length < 3) errori.riferimento = t('Il riferimento deve avere almeno 3 caratteri', 'The reference needs at least 3 characters');
                else if (rif.toUpperCase() === 'DDT-100') errori.riferimento = t('Il riferimento DDT-100 è già stato registrato il 12/11', 'Reference DDT-100 was already recorded on 12/11');
                const loc = post.get('locazione') ?? '';
                if (!D.locazioni.some((l) => l.id === loc)) errori.locazione = t("Scegli una locazione dall'elenco", 'Pick a location from the list');
                if (!['scarico', 'reso', 'rettifica'].includes(post.get('causale'))) errori.causale = t('Causale non valida', 'Invalid reason');
                const qta = Number(post.get('qta'));
                if (!Number.isInteger(qta) || qta < 1 || qta > 999) errori.qta = t('La quantità va da 1 a 999', 'Quantity goes from 1 to 999');
                const prezzo = (post.get('prezzo') ?? '').trim();
                if (prezzo && Number.isNaN(Number(prezzo.replace(',', '.')))) errori.prezzo = t('Prezzo non valido (esempio: 12,50)', 'Invalid price (example: 12.50)');
                const email = (post.get('email') ?? '').trim();
                if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errori.email = t('Indirizzo email non valido', 'Invalid email address');
                const n = Object.keys(errori).length;
                if (n) return json({ error: n === 1 ? t('Il server ha trovato un errore', 'The server found one error') : t(`Il server ha trovato ${n} errori`, `The server found ${n} errors`), errors: errori }, 422);
                const id = 1000 + Math.floor(Math.random() * 9000);
                return json({ message: t(`Movimento n. ${id} salvato (${qta} pz in ${loc})`, `Movement no. ${id} saved (${qta} pcs in ${loc})`), id });
            }
            case 'lento':
                await attesa(2000, signal);
                return json({ message: t('Risposta arrivata dopo 2 secondi', 'The answer arrived after 2 seconds'), ora: ora() });
            case 'errore':
                return json({ error: t('Errore simulato del server: la tabella "movimenti" è bloccata da un altro utente', 'Simulated server error: table "movements" is locked by another user') }, 500);
            case 'fatal':
                return html('<br />\n<b>Fatal error</b>:  Uncaught Error: Call to undefined function calcola_giacenza() in /var/www/demo/api.php:87', 500);
            default:
                return json({ error: `${t('Azione sconosciuta', 'Unknown action')}: '${azione}'` }, 400);
        }
    }

    window.fetch = (input, opt = {}) => {
        const url = new URL(input instanceof Request ? input.url : input, location.href);
        return url.pathname.endsWith('/api.php') ? rispondi(url, opt) : vero(input, opt);
    };
})();
