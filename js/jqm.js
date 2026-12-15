/**
 * jqm.js — quello che faceva jQuery Mobile (pagine multiple in un HTML,
 * pannelli, popup, loader) più le chiamate ajax e i messaggi del vecchio
 * jqm.js, senza jQuery. JavaScript puro: funziona anche nelle pagine senza
 * Alpine; se Alpine c'è, la pagina attiva è anche in $store.jqm.page.
 *
 * Si carica PRIMA di Alpine, entrambi con defer:
 *   <script defer src="js/jqm.js"></script>
 *   <script defer src="js/alpine.min.js"></script>
 * Gli script defer girano prima di DOMContentLoaded, quindi al primo
 * page-show i componenti Alpine hanno già i loro @page-show.
 *
 * L'idea centrale: ogni attesa è una Promise.
 *   const res = await jqm.get('api.php', {action: 'articoli'});
 *   if (!await jqm.confirm('Confermi il salvataggio?')) return;
 *   await jqm.alert('Fatto');
 * Un errore ajax mostra da solo il messaggio del server (come vfFail) e
 * interrompe la funzione, esattamente come prima .fail() saltava il success.
 */
(function () {
    'use strict';

    const DESKTOP = window.matchMedia('(min-width: 48rem)');
    const $ = (sel, root = document) => root.querySelector(sel);
    const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
    const byId = (x) => (typeof x === 'string' ? document.getElementById(x.replace(/^#/, '')) : x);
    const fire = (el, name, detail) => el.dispatchEvent(new CustomEvent(name, { bubbles: true, detail }));
    // Confronto "da persona": senza accenti e maiuscole (Città = citta).
    const norm = (s) => String(s ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
    // Le scritte della libreria seguono <html lang>: italiano, o inglese con lang="en".
    const LANG = (document.documentElement.lang || 'it').toLowerCase();
    const T = (it, en) => (LANG.startsWith('en') ? en : it);

    /* =====================================================================
     * ROUTER: più pagine nello stesso HTML, una per volta, come jQM.
     * <div class="ui-page" id="p-form" data-title="Form"> ... </div>
     * Si cambia pagina con un normale <a href="#p-form">: l'indirizzo cambia,
     * il tasto indietro del browser funziona.
     *
     * Eventi (bubbling, sulla pagina): page-create (solo la prima volta),
     * page-show, page-hide. In Alpine: <div class="ui-page" x-data="..."
     * @page-show="carica()">. Nomi col trattino apposta: "pageshow" e
     * "pagehide" sono eventi nativi di window, e un nostro evento che risale
     * fino a window li farebbe scattare a chi gestisce la cache del browser.
     * ===================================================================== */
    let active = null;
    const created = new WeakSet();
    const stack = [];          // pagine visitate, per riconoscere "indietro"
    const scrolls = {};        // posizione di scorrimento per pagina
    let nextTransition = null; // data-transition del link appena cliccato

    function pageFromHash() {
        const id = decodeURIComponent(location.hash.slice(1));
        const el = id && document.getElementById(id);
        return el && el.classList.contains('ui-page') ? el : null;
    }

    function defaultPage() {
        return $('.ui-page[data-default]') || $('.ui-page');
    }

    function show(page, { reverse = false } = {}) {
        if (!page || page === active) return;
        const prev = active;
        if (prev) {
            scrolls[prev.id] = window.scrollY;
            prev.classList.remove('ui-page-active', 'ui-page-in');
            fire(prev, 'page-hide', { to: page.id });
            // Il tasto "indietro" con un action sheet aperto: la pagina se ne
            // va e il foglio modale resterebbe invisibile a bloccare tutto.
            $$('dialog.ui-sheet[open]').forEach((d) => closeSheet(d, null));
        }
        active = page;

        const tr = nextTransition || page.dataset.transition || 'fade';
        nextTransition = null;
        page.classList.remove('ui-page-in', 'ui-tr-fade', 'ui-tr-slide', 'ui-tr-slideup', 'ui-tr-pop', 'ui-tr-reverse');
        page.classList.add('ui-page-active');
        if (prev && tr !== 'none') {
            page.classList.add('ui-page-in', 'ui-tr-' + tr);
            if (reverse) page.classList.add('ui-tr-reverse');
            // Il timer di riserva non è un vezzo: in una scheda in secondo
            // piano le animazioni sono congelate e animationend non arriva.
            const done = () => page.classList.remove('ui-page-in', 'ui-tr-' + tr, 'ui-tr-reverse');
            page.addEventListener('animationend', done, { once: true });
            setTimeout(done, 600);
        }

        // Indietro: torno dov'ero. Avanti: dall'alto.
        window.scrollTo(0, reverse ? (scrolls[page.id] || 0) : 0);

        if (page.dataset.title) document.title = page.dataset.title;
        markCurrent(page.id);
        if (window.Alpine && Alpine.store('jqm')) Alpine.store('jqm').page = page.id;

        if (!created.has(page)) {
            created.add(page);
            fire(page, 'page-create');
        }
        fire(page, 'page-show', { from: prev ? prev.id : null, reverse });
        closePanels();
    }

    // aria-current sui link di pannello e navbar: li accende il CSS
    // (.ui-btn[aria-current=page]), senza ripetere la regola in ogni pagina.
    function markCurrent(id) {
        $$('.ui-panel a[href^="#"], .ui-navbar a[href^="#"]').forEach((a) => {
            if (a.getAttribute('href') === '#' + id) a.setAttribute('aria-current', 'page');
            else a.removeAttribute('aria-current');
        });
    }

    function onHashChange() {
        const page = pageFromHash();
        if (!page) {
            // Hash vuoto (tornati all'inizio) => pagina predefinita; hash di
            // un'ancora dentro la pagina => non è un cambio pagina.
            if (!location.hash) show(defaultPage(), { reverse: true });
            return;
        }
        const reverse = stack.length > 1 && stack[stack.length - 2] === page.id;
        if (reverse) stack.pop();
        else stack.push(page.id);
        show(page, { reverse });
    }

    function go(id, { transition, replace = false } = {}) {
        if (transition) nextTransition = transition;
        const hash = '#' + String(id).replace(/^#/, '');
        if (replace) {
            history.replaceState(null, '', hash);
            onHashChange();
        } else if (location.hash === hash) {
            onHashChange();
        } else {
            location.hash = hash;
        }
    }

    function back() {
        // Se la pagina precedente è nostra torno con la cronologia (il tasto
        // indietro resta coerente); se si è entrati da un link diretto non c'è
        // un "prima" nostro e si va alla pagina iniziale.
        if (stack.length > 1) history.back();
        else go(defaultPage().id, { transition: 'slide' });
    }

    /* =====================================================================
     * PANNELLI: <nav id="nav" class="ui-panel ui-panel-docked">, aperti da un
     * <a href="#nav"> come in jQM. Con .ui-panel-docked sul desktop restano
     * fissi e il link non fa niente.
     * ===================================================================== */
    let panelOpener = null;

    function dismissLayer() {
        let d = $('.ui-panel-dismiss');
        if (!d) {
            d = document.createElement('div');
            d.className = 'ui-panel-dismiss';
            d.addEventListener('click', () => closePanels());
            document.body.appendChild(d);
        }
        return d;
    }

    /* Come in jQM (classi finali di jQM):
     *   ui-panel-display-overlay (predefinito) — scorre SOPRA la pagina;
     *   ui-panel-display-push    — pannello e pagina scorrono insieme;
     *   ui-panel-display-reveal  — la pagina scorre via e scopre il pannello sotto;
     *   ui-panel-position-left / -right;
     *   data-dismissible="false" — il tocco fuori non lo chiude e la pagina
     *   resta usabile (si chiude col suo bottone o con Esc).
     * Per push/reveal la pagina si sposta con un transform deciso da
     * html[data-panel-shift]: per questo i pannelli stanno FUORI dalle pagine
     * (un fixed dentro un antenato trasformato si sposterebbe con lui). */
    function panelDisplay(p) {
        if (p.classList.contains('ui-panel-display-push')) return 'push';
        if (p.classList.contains('ui-panel-display-reveal')) return 'reveal';
        return 'overlay';
    }

    function panel(id, open) {
        const p = byId(id);
        if (!p) return;
        if (p.classList.contains('ui-panel-docked') && DESKTOP.matches) return;
        const willOpen = open ?? !p.classList.contains('ui-panel-open');
        const html = document.documentElement;
        if (willOpen) {
            closePanels(p);
            panelOpener = document.activeElement;
            p.classList.add('ui-panel-open');
            p.setAttribute('aria-hidden', 'false');
            if (panelDisplay(p) !== 'overlay') html.dataset.panelShift = p.classList.contains('ui-panel-position-right') ? 'right' : 'left';
            if (p.dataset.dismissible !== 'false') {
                dismissLayer().classList.add('ui-panel-dismiss-open');
                html.classList.add('ui-panel-is-open');
            }
            // Due query e non una lista di selettori: querySelector('a, b')
            // restituisce il primo nell'ordine del documento, non il primo della lista.
            const first = $('[aria-current="page"]', p) || $('a, button, input, select, textarea', p);
            if (first) setTimeout(() => first.focus({ preventScroll: true }), 50);
            fire(p, 'panel-open');
        } else {
            if (!p.classList.contains('ui-panel-open')) return;
            p.classList.remove('ui-panel-open');
            if (!(p.classList.contains('ui-panel-docked') && DESKTOP.matches)) p.setAttribute('aria-hidden', 'true');
            if (!$('.ui-panel-open')) {
                dismissLayer().classList.remove('ui-panel-dismiss-open');
                html.classList.remove('ui-panel-is-open');
                delete html.dataset.panelShift;
            }
            if (panelOpener && document.contains(panelOpener) && p.contains(document.activeElement)) panelOpener.focus({ preventScroll: true });
            fire(p, 'panel-close');
        }
    }

    /* Chiusura col dito: trascinando verso il bordo da cui è uscito.
     * Solo tocco/penna (col mouse si clicca fuori), solo se il gesto è
     * chiaramente orizzontale: uno scorrimento verticale dell'elenco nel
     * pannello non deve chiuderlo. Il CSS dà al pannello touch-action: pan-y,
     * se no il browser si prende il gesto e manda pointercancel. */
    let swipe = null;
    document.addEventListener('pointerdown', (e) => {
        const p = e.pointerType !== 'mouse' && e.target.closest('.ui-panel-open');
        swipe = p ? { p, x: e.clientX, y: e.clientY } : null;
    }, { passive: true });
    document.addEventListener('pointercancel', () => { swipe = null; });
    document.addEventListener('pointerup', (e) => {
        if (!swipe) return;
        const dx = e.clientX - swipe.x;
        const dy = e.clientY - swipe.y;
        const right = swipe.p.classList.contains('ui-panel-position-right');
        if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy) && (right ? dx > 0 : dx < 0)) panel(swipe.p, false);
        swipe = null;
    });

    function closePanels(except) {
        $$('.ui-panel-open').forEach((p) => { if (p !== except) panel(p, false); });
    }

    function syncDocked() {
        $$('.ui-panel').forEach((p) => {
            const docked = p.classList.contains('ui-panel-docked') && DESKTOP.matches;
            p.setAttribute('aria-hidden', docked || p.classList.contains('ui-panel-open') ? 'false' : 'true');
            if (docked) panel(p, false);
        });
    }

    /* =====================================================================
     * LOADER: il $.mobile.loading. Conta le richieste aperte: con tre ajax in
     * parallelo sparisce alla fine dell'ultima, non della prima.
     * ===================================================================== */
    let loadCount = 0;
    let loadTimer = null;

    function loaderEl() {
        let el = $('.ui-loader');
        if (!el) {
            el = document.createElement('div');
            el.className = 'ui-loader';
            el.setAttribute('role', 'status');
            el.setAttribute('aria-live', 'polite');
            el.innerHTML = '<span class="ui-loader-spinner"></span><h1></h1>';
            document.body.appendChild(el);
        }
        return el;
    }

    function loading(on = true, text = '') {
        const el = loaderEl();
        if (on) {
            loadCount++;
            if (text) $('h1', el).textContent = text;
            // 150 ms di attesa: le risposte rapide non fanno lampeggiare niente.
            if (!el.classList.contains('is-on') && !loadTimer) {
                loadTimer = setTimeout(() => { loadTimer = null; if (loadCount) el.classList.add('is-on'); }, 150);
            }
        } else {
            loadCount = Math.max(0, loadCount - 1);
            if (!loadCount) loading.reset();
        }
    }
    loading.reset = function () {
        loadCount = 0;
        clearTimeout(loadTimer);
        loadTimer = null;
        const el = loaderEl();
        el.classList.remove('is-on');
        $('h1', el).textContent = '';
    };

    /* =====================================================================
     * DIALOG: alert / confirm / prompt che si aspettano con await.
     *   await jqm.alert('Salvato');
     *   if (await jqm.confirm('Cancello la riga?', {danger: true})) ...
     *   const qta = await jqm.prompt('Quantità', {type: 'number', value: 1});
     * Rispetto ad alert()/confirm() del browser: non bloccano la pagina, hanno
     * il look dell'app, e i bottoni restano inerti 350 ms dopo l'apertura —
     * un tocco o un Invio dello scanner partito prima non conferma per sbaglio.
     * ===================================================================== */
    const INERT_MS = 350;

    function dialog({ title = '', message = '', html = '', type = '', buttons = [], input = null, cancelValue = null } = {}) {
        return new Promise((resolve) => {
            const dlg = document.createElement('dialog');
            dlg.className = 'ui-dialog' + (type ? ' ui-dialog-' + type : '');
            const titleId = uniqId('dlg-t');
            dlg.setAttribute('aria-labelledby', titleId);
            dlg.innerHTML =
                '<div class="ui-header"><h1 class="ui-title"></h1></div>' +
                '<div class="ui-content"><p class="ui-dialog-msg"></p></div>' +
                '<div class="ui-dialog-actions"></div>';
            const h1 = $('.ui-title', dlg);
            h1.id = titleId;
            h1.textContent = title || ' ';
            const msg = $('.ui-dialog-msg', dlg);
            if (html) msg.innerHTML = html; else msg.textContent = message;
            if (!title) $('.ui-header', dlg).remove();

            let field = null;
            if (input) {
                field = document.createElement(input.type === 'textarea' ? 'textarea' : 'input');
                field.className = 'ui-input';
                if (input.type !== 'textarea') field.type = input.type || 'text';
                if (input.inputmode) field.inputMode = input.inputmode;
                field.value = input.value ?? '';
                if (input.placeholder) field.placeholder = input.placeholder;
                field.setAttribute('aria-label', title || message);
                $('.ui-content', dlg).appendChild(field);
            }

            const bar = $('.ui-dialog-actions', dlg);
            let def = null;
            buttons.forEach((b) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'ui-btn ui-corner-all ' + (b.cls || '');
                btn.textContent = b.label;
                btn.disabled = true;
                btn.addEventListener('click', () => finish(typeof b.value === 'function' ? b.value() : b.value));
                bar.appendChild(btn);
                if (b.default) def = btn;
            });

            let done = false;
            function finish(value) {
                if (done) return;
                done = true;
                dlg.close();
                dlg.remove();
                resolve(value);
            }
            // Esc = annulla (evento "cancel" del <dialog> nativo).
            dlg.addEventListener('cancel', (e) => { e.preventDefault(); finish(cancelValue); });
            if (field && input.type !== 'textarea') {
                field.addEventListener('keydown', (e) => {
                    // Tastiere a composizione (cinese, giapponese, coreano): quell'Invio
                    // conferma il carattere, non il prompt. keyCode 229 per Safari.
                    if (e.isComposing || e.keyCode === 229) return;
                    if (e.key === 'Enter' && !bar.querySelector('button:disabled')) { e.preventDefault(); def && def.click(); }
                });
            }

            document.body.appendChild(dlg);
            dlg.showModal();
            if (field) field.focus();
            setTimeout(() => {
                $$('button', bar).forEach((b) => { b.disabled = false; });
                if (!field && def) def.focus();
            }, INERT_MS);
        });
    }

    function alert(message, opt = {}) {
        if (opt.type === 'error') playIfAlertSound();
        return dialog({
            title: opt.title ?? (opt.type === 'error' ? T('Errore', 'Error') : ''),
            message, html: opt.html, type: opt.type,
            buttons: [{ label: opt.ok || 'OK', value: undefined, cls: 'ui-btn-primary', default: true }],
            cancelValue: undefined,
        });
    }

    function confirm(message, opt = {}) {
        return dialog({
            title: opt.title ?? T('Conferma', 'Confirm'),
            message, html: opt.html,
            buttons: [
                // Su una conferma pericolosa il bottone di partenza è Annulla.
                { label: opt.cancel || T('Annulla', 'Cancel'), value: false, default: !!opt.danger },
                { label: opt.ok || T('Conferma', 'Confirm'), value: true, cls: opt.danger ? 'ui-btn-danger' : 'ui-btn-primary', default: !opt.danger },
            ],
            cancelValue: false,
        });
    }

    function prompt(message, opt = {}) {
        let read = () => null;
        const p = dialog({
            title: opt.title ?? '',
            message,
            input: { type: opt.type || 'text', value: opt.value, placeholder: opt.placeholder, inputmode: opt.inputmode },
            buttons: [
                { label: opt.cancel || T('Annulla', 'Cancel'), value: null },
                { label: opt.ok || 'OK', value: () => read(), cls: 'ui-btn-primary', default: true },
            ],
            cancelValue: null,
        });
        const dlg = $$('dialog.ui-dialog').pop();
        read = () => $('.ui-input', dlg).value;
        return p;
    }

    /* =====================================================================
     * TOAST: messaggi che spariscono da soli. Impilati, si fermano col mouse
     * sopra, hanno la X. Restituiscono una Promise che si risolve alla
     * chiusura (await jqm.toast(...) aspetta che sparisca).
     *   jqm.toast.success('Salvato')   jqm.toast.error('Codice non valido')
     *   jqm.toast('Testo', {type: 'warning', position: 'bottom', duration: 5000})
     * position: 'top' (default, sotto l'header) | 'bottom' (sopra il footer) | 'center'
     * | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'.
     * ===================================================================== */
    const TOAST_ICONS = { success: 'check', info: 'info', warning: 'alert', error: 'alert' };

    function toastBox(position) {
        let box = $(`.ui-toasts[data-pos="${position}"]`);
        if (!box) {
            box = document.createElement('div');
            box.className = 'ui-toasts';
            box.dataset.pos = position;
            document.body.appendChild(box);
        }
        return box;
    }

    // 'top' sta sotto l'header e 'bottom' sopra il footer della pagina attiva: si misurano
    // al momento (sono sticky, e l'altezza cambia con navbar, safe-area e zoom) invece di
    // fissare un'altezza nel CSS. Un header/footer non visibile in viewport vale 0.
    function toastInsets(box) {
        const page = $('.ui-page-active');
        const h = page && $(':scope > .ui-header', page);
        const f = page && $(':scope > .ui-footer', page);
        const top = h ? Math.max(0, h.getBoundingClientRect().bottom) : 0;
        const bot = f ? Math.max(0, window.innerHeight - f.getBoundingClientRect().top) : 0;
        box.style.setProperty('--ui-toast-top', top + 'px');
        box.style.setProperty('--ui-toast-bottom', bot + 'px');
    }

    function toast(message, opt = {}) {
        if (empty(message)) return Promise.resolve();
        const type = opt.type || 'info';
        const o = { position: 'top', duration: type === 'error' ? 5000 : 3000, ...opt };
        const box = toastBox(o.position);
        toastInsets(box);
        // Più di 4 insieme non si leggono: via il più vecchio.
        const old = $$('.ui-toast:not(.is-out)', box);
        if (old.length >= 4) old[0]._close && old[0]._close();

        const el = document.createElement('div');
        el.className = 'ui-toast ui-toast-' + type;
        el.setAttribute('role', type === 'error' ? 'alert' : 'status');
        if (o.bg) {
            el.style.setProperty('--ui-toast-bg', o.bg);
            el.style.setProperty('--ui-toast-fg', getContrastYIQ(o.bg));
        }
        const icon = TOAST_ICONS[type] && !o.bg ? `<span class="ui-icon ui-icon-${TOAST_ICONS[type]}" aria-hidden="true"></span>` : '';
        el.innerHTML = icon + '<span class="ui-toast-msg"></span>' +
            '<button type="button" class="ui-toast-close" aria-label="' + T('Chiudi', 'Close') + '"><span class="ui-icon ui-icon-delete"></span></button>';
        const span = $('.ui-toast-msg', el);
        // Testo, non HTML: un messaggio del server con "<" non rompe niente.
        // Chi vuole HTML (fidato) lo chiede con {html: true}.
        if (o.html) span.innerHTML = message; else span.textContent = message;
        box.appendChild(el);

        return new Promise((resolve) => {
            let timer = null;
            let left = o.duration;
            let started = 0;
            const close = () => {
                if (el.classList.contains('is-out')) return;
                clearTimeout(timer);
                el.classList.add('is-out');
                setTimeout(() => { el.remove(); resolve(); }, 200);
            };
            const run = () => { if (left > 0) { started = Date.now(); timer = setTimeout(close, left); } };
            const pause = () => { clearTimeout(timer); left -= Date.now() - started; };
            el._close = close;
            $('.ui-toast-close', el).addEventListener('click', close);
            el.addEventListener('mouseenter', pause);
            el.addEventListener('mouseleave', run);
            run();
        });
    }
    toast.success = (m, o) => toast(m, { ...o, type: 'success' });
    toast.info = (m, o) => toast(m, { ...o, type: 'info' });
    toast.warning = (m, o) => toast(m, { ...o, type: 'warning' });
    toast.error = (m, o) => toast(m, { ...o, type: 'error' });

    /* =====================================================================
     * AJAX con le Promise (fetch). Al posto di $.getJSON/$.post + .fail(vfFail).
     *
     *   const res = await jqm.get(url, {action: 'init'});
     *   const res = await jqm.post(url, {action: 'salva', righe: JSON.stringify(righe)});
     *
     * - POST come $.post: application/x-www-form-urlencoded, quindi in PHP
     *   resta $_POST. Un oggetto annidato viene mandato come JSON.stringify
     *   (come facevi a mano); un array diventa nome[]=...; FormData e <form>
     *   passano così come sono. {json: true} manda invece un corpo JSON.
     * - Errore (rete, timeout, HTTP 4xx/5xx): mostra da sé il messaggio del
     *   server (json.error, json.message o il testo, ripulito dall'HTML di un
     *   Fatal error PHP) e RIFIUTA la promise: il codice dopo l'await non gira,
     *   come il success di jQuery dopo un .fail.
     * - {silent: true} non mostra niente: l'errore lo gestisci tu nel catch.
     *   {silent: [422]} tace solo su quei codici (gli errori di validazione
     *   del form) e continua a mostrare i 500.
     * - {loader: false} niente rotella; {timeout: ms} (30 s di base).
     * ===================================================================== */
    class JqmError extends Error {
        constructor(message, { status = 0, data = null, url = '' } = {}) {
            super(message);
            this.name = 'JqmError';
            this.status = status;
            this.data = data;   // il JSON del server, per esempio {errors: {campo: 'msg'}}
            this.url = url;
            this.handled = false;
        }
    }

    function toParams(data, params = new URLSearchParams()) {
        if (!data) return params;
        Object.entries(data).forEach(([k, v]) => {
            if (v === undefined) return;
            if (Array.isArray(v)) v.forEach((x) => params.append(k + '[]', x ?? ''));
            else if (v !== null && typeof v === 'object' && !(v instanceof Date)) params.append(k, JSON.stringify(v));
            else params.append(k, v ?? '');
        });
        return params;
    }

    function stripHtml(text) {
        if (!/<[a-z][\s\S]*>/i.test(text)) return text.trim();
        const d = document.createElement('div');
        d.innerHTML = text;
        return (d.textContent || '').replace(/\s+\n/g, '\n').trim();
    }

    async function ajax(url, opt = {}) {
        // cache 'no-store' di base, non per pignoleria: con la cache attiva
        // Chrome mette IN FILA le GET identiche contemporanee (aspetta la
        // prima per vedere se può riusarla) e tre richieste "in parallelo"
        // da 1,4 s diventavano 4,3 s. I dati di un'API non vanno in cache.
        const { method = 'GET', data = null, json = false, loader = true, silent = false, timeout = 30000, headers = {}, signal, cache = 'no-store' } = opt;
        const m = method.toUpperCase();
        const u = new URL(url, location.href);
        // Accept-Language dice al server la lingua della PAGINA, non quella del browser.
        const h = { 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/json, text/plain, */*', 'Accept-Language': LANG, ...headers };
        let body;

        if (m === 'GET' || m === 'HEAD') toParams(data, u.searchParams);
        else if (data instanceof HTMLFormElement) body = new FormData(data);
        else if (data instanceof FormData || data instanceof URLSearchParams || data instanceof Blob) body = data;
        else if (json) { body = JSON.stringify(data ?? {}); h['Content-Type'] = 'application/json'; }
        else if (data) body = toParams(data);

        const signals = [AbortSignal.timeout(timeout)];
        if (signal) signals.push(signal);
        const sig = signals.length > 1 && AbortSignal.any ? AbortSignal.any(signals) : signals[0];

        if (loader) loading(true, typeof loader === 'string' ? loader : '');
        try {
            let res;
            try {
                res = await fetch(u, { method: m, body, headers: h, credentials: 'same-origin', signal: sig, cache });
            } catch (e) {
                if (signal && signal.aborted) throw e; // annullata da chi chiama: niente messaggi
                const sec = Math.round(timeout / 1000);
                const msg = e.name === 'TimeoutError'
                    ? T(`Il server non ha risposto entro ${sec === 1 ? 'un secondo' : sec + ' secondi'}`, `The server did not answer within ${sec === 1 ? 'one second' : sec + ' seconds'}`)
                    : T('Connessione non riuscita: controlla la rete', 'Connection failed: check the network');
                throw report(new JqmError(msg, { status: 0, url: u.href }), silent);
            }

            const text = await res.text();
            let payload = text;
            const ct = res.headers.get('content-type') || '';
            if (ct.includes('json') || /^\s*[[{]/.test(text)) {
                try { payload = text ? JSON.parse(text) : null; } catch (e) { payload = text; }
            }

            if (!res.ok) {
                const msg = (payload && typeof payload === 'object' && (payload.error || payload.message))
                    || stripHtml(String(text)) || `${res.status} ${res.statusText}`;
                throw report(new JqmError(msg, { status: res.status, data: payload, url: u.href }), silent);
            }
            return payload;
        } finally {
            if (loader) loading(false);
        }
    }

    function report(err, silent) {
        const quiet = silent === true || (Array.isArray(silent) && silent.includes(err.status));
        if (!quiet) {
            err.handled = true;
            alert(err.message, { type: 'error', title: err.status ? `${T('Errore', 'Error')} ${err.status}` : T('Errore di rete', 'Network error') });
        }
        return err;
    }

    // Un errore già mostrato all'utente non deve anche sporcare la console
    // con "Uncaught (in promise)": chi fa await senza try/catch è il caso
    // normale, non una dimenticanza.
    window.addEventListener('unhandledrejection', (e) => {
        if (e.reason instanceof JqmError && e.reason.handled) e.preventDefault();
    });

    const get = (url, data, opt) => ajax(url, { ...opt, method: 'GET', data });
    const post = (url, data, opt) => ajax(url, { ...opt, method: 'POST', data });
    const postJSON = (url, data, opt) => ajax(url, { ...opt, method: 'POST', data, json: true });

    /* =====================================================================
     * POPUP (Popover API) e TOOLTIP.
     *   <button data-popup="menu1">…</button>
     *   <div id="menu1" popover class="ui-popup">…</div>
     * Il popup si apre accanto a chi l'ha aperto; .ui-popup-center al centro.
     * ===================================================================== */
    function place(pop, anchor, { gap = 6, matchWidth = false } = {}) {
        const r = anchor.getBoundingClientRect();
        const vw = document.documentElement.clientWidth;
        const vh = window.innerHeight;
        pop.style.position = 'fixed';
        pop.style.margin = '0';
        if (matchWidth) pop.style.width = r.width + 'px';
        const pw = pop.offsetWidth;
        const below = vh - r.bottom - gap - 8;
        const above = r.top - gap - 8;
        let left = Math.min(Math.max(8, r.left), vw - pw - 8);
        pop.style.left = left + 'px';
        pop.style.right = 'auto';
        // Sotto se ci sta, altrimenti dalla parte con più spazio.
        const wantUp = pop.offsetHeight > below && above > below;
        pop.style.maxHeight = Math.max(120, wantUp ? above : below) + 'px';
        if (wantUp) { pop.style.top = 'auto'; pop.style.bottom = (vh - r.top + gap) + 'px'; }
        else { pop.style.bottom = 'auto'; pop.style.top = (r.bottom + gap) + 'px'; }
    }

    function popup(id, anchor) {
        const pop = byId(id);
        if (!pop) return;
        if (!pop.hasAttribute('popover')) pop.setAttribute('popover', 'auto');
        if (pop.matches(':popover-open')) { pop.hidePopover(); return; }
        pop.showPopover();
        if (anchor && !pop.classList.contains('ui-popup-center')) place(pop, anchor);
        const first = $('a, button, input, select, textarea', pop);
        if (first) first.focus({ preventScroll: true });
    }

    function tooltip(target, text, { duration = 3500 } = {}) {
        const anchor = byId(target);
        if (!anchor) return;
        const tip = document.createElement('div');
        tip.setAttribute('popover', 'manual');
        tip.className = 'ui-popup ui-tooltip';
        tip.setAttribute('role', 'tooltip');
        tip.textContent = text;
        document.body.appendChild(tip);
        tip.showPopover();
        place(tip, anchor);
        const close = () => { if (tip.isConnected) { tip.hidePopover(); tip.remove(); } document.removeEventListener('pointerdown', close, true); };
        setTimeout(() => document.addEventListener('pointerdown', close, true), 0);
        setTimeout(close, duration);
    }

    /* =====================================================================
     * ACTION SHEET (in jQM non c'erano): un pannello che sale dal basso
     * (.ui-sheet-bottom) o scende dall'alto (.ui-sheet-top).
     *   <dialog id="sh-stampa" class="ui-sheet ui-sheet-bottom">…
     *     <button data-value="pdf">PDF</button> … <button data-rel="close">Annulla</button>
     *   <button data-sheet="sh-stampa">  oppure  const v = await jqm.sheet('sh-stampa')
     * La Promise si risolve col data-value del bottone toccato, o null se si
     * chiude (velo, Esc, Annulla, trascinamento della maniglia).
     * È un <dialog> modale: sta nello strato più alto, quindi i transform
     * delle pagine (transizioni, pannelli push/reveal) non lo spostano.
     * ===================================================================== */
    function sheet(id) {
        const d = el(typeof id === 'string' && id[0] !== '#' ? '#' + id : id);
        if (!d) return Promise.resolve(null);
        if (d.open) return d._promise;
        // NON togliere: un dialog modale dentro una pagina nascosta si "apre"
        // ma non si vede, e tutto il resto resta bloccato (pagina congelata).
        const pg = d.closest('.ui-page');
        if (pg && pg !== active) {
            console.error(`jqm.sheet: #${d.id} sta nella pagina #${pg.id}, che non è quella visibile. Un <dialog> usato da più pagine va scritto fuori dalle pagine.`);
            return Promise.resolve(null);
        }
        d.classList.remove('is-closing');
        d.style.transform = '';
        d.showModal();
        inertFor(d);
        d._promise = new Promise((resolve) => { d._resolve = resolve; });
        fire(d, 'sheet-open');
        return d._promise;
    }

    function closeSheet(d, value = null) {
        if (!d || !d.open || d.classList.contains('is-closing') || d.classList.contains('is-closing-drag')) return;
        // Trascinato a metà: esce da lì con la transizione del CSS. Con
        // l'animazione ripartirebbe da fermo, con un salto indietro visibile.
        const fromDrag = /translateY\((?!0px)/.test(d.style.transform);
        if (fromDrag) {
            d.classList.add('is-closing-drag');
            d.style.transform = d.classList.contains('ui-sheet-top') ? 'translateY(-105%)' : 'translateY(105%)';
        } else {
            d.classList.add('is-closing');
        }
        let done = false;
        const finish = () => {
            if (done) return;
            done = true;
            d.classList.remove('is-closing', 'is-closing-drag');
            d.style.transform = '';
            d.close();
            const r = d._resolve;
            d._resolve = null;
            if (r) r(value);
            fire(d, 'sheet-close', { value });
            if (d._temp) d.remove();
        };
        d.addEventListener(fromDrag ? 'transitionend' : 'animationend', finish, { once: true });
        setTimeout(finish, 320); // scheda in secondo piano: animationend non arriva
    }

    // Bottoni inerti per un attimo dopo l'apertura, come nei dialog: il
    // secondo tocco di un doppio tocco non sceglie un'azione per sbaglio.
    function inertFor(root) {
        const bs = $$('button:not([disabled]), [data-value]', root).filter((b) => !b.matches('[data-rel="close"]'));
        bs.forEach((b) => { b.disabled = true; b.dataset.inert = '1'; });
        setTimeout(() => bs.forEach((b) => { if (b.dataset.inert) { b.disabled = false; delete b.dataset.inert; } }), INERT_MS);
    }

    /* Menu di azioni costruito al volo:
     *   const v = await jqm.actions({ title: 'Collo 4471/12',
     *       items: [{ label: 'Ristampa etichetta', value: 'stampa', icon: 'tag' },
     *               { label: 'Elimina', value: 'del', icon: 'delete', danger: true }] });
     *   if (v === 'del') …   (null = annullato) */
    function actions({ title = '', message = '', items = [], cancel = T('Annulla', 'Cancel'), top = false } = {}) {
        const d = document.createElement('dialog');
        d.className = 'ui-sheet ' + (top ? 'ui-sheet-top' : 'ui-sheet-bottom');
        d._temp = true;
        const head = (title || message)
            ? `<div class="ui-sheet-head">${title ? `<h1 class="ui-sheet-title">${hesc(title)}</h1>` : ''}${message ? `<p class="ui-sheet-msg">${hesc(message)}</p>` : ''}</div>` : '';
        const list = items.map((it) =>
            `<li><button type="button" class="ui-btn${it.icon ? ' ui-btn-icon-left ui-icon-' + hesc(it.icon) : ''}${it.danger ? ' ui-sheet-danger' : ''}" data-value="${hesc(it.value)}"${it.disabled ? ' disabled' : ''}>${hesc(it.label)}</button></li>`).join('');
        d.innerHTML = (top ? '' : '<div class="ui-sheet-handle" aria-hidden="true"></div>') + head +
            `<div class="ui-sheet-body"><ul class="ui-listview ui-listview-inset ui-corner-all">${list}</ul>` +
            (cancel ? `<button type="button" class="ui-btn ui-corner-all ui-sheet-cancel" data-rel="close">${hesc(cancel)}</button>` : '') + '</div>' +
            (top ? '<div class="ui-sheet-handle" aria-hidden="true"></div>' : '');
        if (title) d.setAttribute('aria-label', title);
        document.body.appendChild(d);
        return sheet(d);
    }

    // Trascinare la maniglia (o la testa) verso il bordo chiude il foglio;
    // poco trascinamento lo rimette a posto. Trascinare ≠ toccare: dopo un
    // trascinamento il click che il browser manda comunque viene ignorato,
    // se no finendo sul velo chiuderebbe un foglio che doveva tornare su.
    let drag = null;
    document.addEventListener('pointerdown', (e) => {
        const h = e.target.closest('.ui-sheet-handle, .ui-sheet-head');
        const d = h && h.closest('.ui-sheet');
        if (!d || !d.open) return;
        drag = { d, y: e.clientY, dy: 0, top: d.classList.contains('ui-sheet-top'), id: e.pointerId };
        d.style.transition = 'none';
    });
    document.addEventListener('pointermove', (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        let dy = e.clientY - drag.y;
        dy = drag.top ? Math.min(0, dy) : Math.max(0, dy); // solo verso il bordo
        drag.dy = dy;
        if (Math.abs(dy) > 4) drag.d._dragged = true;
        drag.d.style.transform = `translateY(${dy}px)`;
    });
    const endDrag = () => {
        if (!drag) return;
        const { d, dy } = drag;
        drag = null;
        d.style.transition = '';
        if (Math.abs(dy) > Math.min(100, d.offsetHeight * 0.3)) closeSheet(d, null);
        else d.style.transform = '';
        setTimeout(() => { d._dragged = false; }, 0);
    };
    document.addEventListener('pointerup', endDrag);
    document.addEventListener('pointercancel', endDrag);

    // Esc su un foglio: con l'animazione d'uscita e la Promise risolta a null.
    // "cancel" non risale il DOM: lo si prende in fase di cattura.
    document.addEventListener('cancel', (e) => {
        if (e.target.classList && e.target.classList.contains('ui-sheet')) { e.preventDefault(); closeSheet(e.target, null); }
    }, true);

    /* =====================================================================
     * SELECT CON RICERCA: <select class="ui-input" data-search> diventa un
     * bottone con un elenco filtrabile (come data-native-menu="false" di jQM,
     * ma con la ricerca). Il <select> vero resta, nascosto: i form, FormData,
     * x-model e i "required" funzionano su di lui come prima.
     * ===================================================================== */
    let watchingOptions = false;

    function watchOptionSelected() {
        // TRAPPOLA: x-model di Alpine non scrive select.value, accende le
        // <option> una per una (option.selected = ...). Per accorgerci del
        // cambio intercettiamo quel setter, solo per le select potenziate.
        if (watchingOptions) return;
        watchingOptions = true;
        const d = Object.getOwnPropertyDescriptor(HTMLOptionElement.prototype, 'selected');
        Object.defineProperty(HTMLOptionElement.prototype, 'selected', {
            configurable: true, enumerable: d.enumerable,
            get() { return d.get.call(this); },
            set(v) {
                d.set.call(this, v);
                const s = this.parentElement && this.parentElement.closest('select');
                if (s && s._jqm) s._jqm.schedule();
            },
        });
    }

    function enhanceSelect(sel) {
        if (sel._jqm) return;
        watchOptionSelected();

        const wrap = document.createElement('div');
        wrap.className = 'ui-select';
        sel.parentNode.insertBefore(wrap, sel);
        wrap.appendChild(sel);
        sel.classList.remove('ui-input');
        sel.classList.add('ui-select-native');
        sel.tabIndex = -1;
        sel.setAttribute('aria-hidden', 'true');

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ui-input ui-select-btn';
        btn.setAttribute('aria-haspopup', 'listbox');
        btn.setAttribute('aria-expanded', 'false');
        wrap.appendChild(btn);

        // L'etichetta del <select> ora deve portare al bottone.
        const label = sel.id && $(`label[for="${CSS.escape(sel.id)}"]`);
        if (label) {
            if (!label.id) label.id = uniqId('lbl-');
            btn.setAttribute('aria-labelledby', label.id + ' ' + (btn.id = uniqId('sb-')));
            label.addEventListener('click', (e) => { e.preventDefault(); btn.focus(); });
        }

        const menu = document.createElement('div');
        menu.className = 'ui-popup ui-select-menu';
        menu.setAttribute('popover', 'auto');
        menu.innerHTML =
            '<div class="ui-select-search"><input type="search" class="ui-input" autocomplete="off" placeholder="' + T('Cerca…', 'Search…') + '" aria-label="' + T('Cerca', 'Search') + '"></div>' +
            '<ul class="ui-listview ui-select-list" role="listbox"></ul>' +
            '<p class="ui-select-empty" hidden>' + T('Nessun risultato', 'No results') + '</p>';
        document.body.appendChild(menu);
        const search = $('input', menu);
        const list = $('ul', menu);
        const emptyMsg = $('.ui-select-empty', menu);
        const listId = uniqId('sl-');
        list.id = listId;
        btn.setAttribute('aria-controls', listId);
        search.setAttribute('aria-controls', listId);

        let items = [];
        let focusIdx = -1;
        let pending = false;

        function refresh() {
            pending = false;
            const o = sel.selectedOptions[0];
            const isPlaceholder = !o || o.value === '';
            btn.textContent = o ? o.textContent : (sel.dataset.placeholder || T('Scegli…', 'Choose…'));
            btn.classList.toggle('is-placeholder', isPlaceholder);
            btn.disabled = sel.disabled;
            if (sel.hasAttribute('aria-invalid')) btn.setAttribute('aria-invalid', sel.getAttribute('aria-invalid'));
            else btn.removeAttribute('aria-invalid');
            if (menu.matches(':popover-open')) render();
        }
        const schedule = () => { if (!pending) { pending = true; queueMicrotask(refresh); } };

        function render() {
            const q = norm(search.value).split(/\s+/).filter(Boolean);
            list.innerHTML = '';
            items = [];
            Array.from(sel.options).forEach((o) => {
                if (o.value === '' && !sel.dataset.allowEmpty) return;
                const t = norm(o.textContent);
                if (q.length && !q.every((w) => t.includes(w))) return;
                const li = document.createElement('li');
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'ui-btn';
                b.id = listId + '-' + items.length;
                b.setAttribute('role', 'option');
                b.setAttribute('aria-selected', o.selected ? 'true' : 'false');
                b.tabIndex = -1;
                b.disabled = o.disabled;
                b.textContent = o.textContent;
                b.addEventListener('click', () => choose(o));
                li.appendChild(b);
                list.appendChild(li);
                items.push({ o, b });
            });
            emptyMsg.hidden = items.length > 0;
            const sIdx = items.findIndex((x) => x.o.selected);
            setFocus(q.length ? 0 : Math.max(0, sIdx), !q.length);
        }

        function setFocus(i, center) {
            if (!items.length) { focusIdx = -1; search.removeAttribute('aria-activedescendant'); return; }
            focusIdx = Math.max(0, Math.min(items.length - 1, i));
            items.forEach((x, k) => x.b.classList.toggle('is-focus', k === focusIdx));
            const b = items[focusIdx].b;
            search.setAttribute('aria-activedescendant', b.id);
            b.scrollIntoView({ block: center ? 'center' : 'nearest' });
        }

        function choose(o) {
            const changed = sel.value !== o.value;
            o.selected = true;
            menu.hidePopover();
            btn.focus();
            if (changed) {
                // input + change: x-model sulla select ascolta "change".
                sel.dispatchEvent(new Event('input', { bubbles: true }));
                sel.dispatchEvent(new Event('change', { bubbles: true }));
            }
            refresh();
        }

        function open(prefill = '') {
            if (sel.disabled) return;
            search.value = prefill;
            menu.showPopover();
            render();
            reposition();
            // Sul telefono un elenco corto si sceglie col dito: la tastiera
            // che sale coprirebbe metà delle voci. La ricerca va a fuoco solo
            // se l'elenco è lungo o se si è iniziato a scrivere.
            if (DESKTOP.matches || prefill || sel.options.length > 12) search.focus();
            else list.focus && items[focusIdx] && items[focusIdx].b.focus();
        }

        function reposition() {
            if (!menu.matches(':popover-open')) return;
            if (DESKTOP.matches) {
                place(menu, btn, { gap: 4, matchWidth: true });
                menu.style.maxHeight = Math.min(parseFloat(menu.style.maxHeight), 360) + 'px';
            } else {
                menu.removeAttribute('style'); // il foglio dal basso lo fa il CSS
            }
        }

        // Il menu "auto" si chiude da solo al pointerdown fuori: se quel
        // pointerdown era sul nostro bottone, il click che segue lo
        // riaprirebbe subito. Ce ne ricordiamo e il click non fa niente.
        let wasOpen = false;
        btn.addEventListener('pointerdown', () => { wasOpen = menu.matches(':popover-open'); });
        btn.addEventListener('click', () => { if (wasOpen) { wasOpen = false; return; } open(); });
        btn.addEventListener('keydown', (e) => {
            if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); open(); }
            else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); open(e.key); }
        });
        search.addEventListener('input', render);
        menu.addEventListener('keydown', (e) => {
            // Mentre si compone con una tastiera IME, frecce e Invio scelgono il
            // carattere nella casella di ricerca: non devono muovere né scegliere l'opzione.
            if (e.isComposing || e.keyCode === 229) return;
            if (e.key === 'ArrowDown') { e.preventDefault(); setFocus(focusIdx + 1); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setFocus(focusIdx - 1); }
            else if (e.key === 'Enter' && items[focusIdx]) { e.preventDefault(); choose(items[focusIdx].o); }
        });
        menu.addEventListener('toggle', (e) => {
            btn.setAttribute('aria-expanded', e.newState === 'open' ? 'true' : 'false');
        });
        window.addEventListener('resize', reposition);
        window.addEventListener('scroll', reposition, { passive: true, capture: true });

        // Opzioni aggiunte/tolte (per esempio dopo una chiamata ajax).
        new MutationObserver(schedule).observe(sel, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'label', 'aria-invalid'] });
        sel.addEventListener('change', schedule);
        if (sel.form) sel.form.addEventListener('reset', () => setTimeout(refresh, 0));

        // Anche chi scrive sel.value = ... dal codice deve aggiornare il bottone.
        const vd = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
        Object.defineProperty(sel, 'value', { configurable: true, get() { return vd.get.call(this); }, set(v) { vd.set.call(this, v); schedule(); } });

        sel._jqm = { btn, menu, refresh, schedule, open };
        refresh();
    }

    /* =====================================================================
     * TABELLE REFLOW: copia il titolo di colonna in data-label di ogni cella
     * (sul telefono il CSS lo mostra accanto al valore). Le righe disegnate
     * dopo (x-for, ajax) sono prese da un MutationObserver.
     * ===================================================================== */
    function reflow(table) {
        const heads = $$('thead th', table).map((th) => (th.dataset.label || th.textContent).trim());
        $$('tbody tr', table).forEach((tr) => {
            Array.from(tr.children).forEach((cell, i) => { if (heads[i] && !cell.hasAttribute('data-label')) cell.setAttribute('data-label', heads[i]); });
        });
        if (!table._jqmReflow) {
            table._jqmReflow = true;
            new MutationObserver(() => reflow(table)).observe(table, { childList: true, subtree: true });
        }
    }

    /* =====================================================================
     * FILTRO DELLE LISTE: <input data-filter="#lista"> come data-filter di jQM.
     * Nasconde le righe che non contengono tutte le parole e i divisori
     * rimasti senza righe.
     * - data-filtertext="..." su un <li>: si cerca in QUEL testo invece che in
     *   quello visibile (come in jQM): codici a barre, sinonimi, sigle.
     * - data-filter-reveal sulla lista: righe nascoste finché non si scrive
     *   (l'autocomplete "locale" delle demo jQM).
     * ===================================================================== */
    function filterList(input) {
        const list = $(input.dataset.filter);
        if (!list) return;
        const q = norm(input.value).split(/\s+/).filter(Boolean);
        const reveal = list.hasAttribute('data-filter-reveal');
        if (reveal && !q.length) {
            Array.from(list.children).forEach((li) => { li.hidden = true; });
            return;
        }
        let lastDivider = null;
        let dividerHasItems = false;
        let shown = 0;
        Array.from(list.children).forEach((li) => {
            if (li.classList.contains('ui-li-divider')) {
                if (lastDivider) lastDivider.hidden = !dividerHasItems;
                lastDivider = li;
                dividerHasItems = false;
                return;
            }
            if (li.classList.contains('ui-listview-empty')) return;
            const t = norm(li.dataset.filtertext || li.textContent);
            const ok = q.every((w) => t.includes(w));
            li.hidden = !ok;
            if (ok) { dividerHasItems = true; shown++; }
        });
        if (lastDivider) lastDivider.hidden = !dividerHasItems;
        let none = $(':scope > .ui-listview-empty', list);
        if (!none) {
            none = document.createElement('li');
            none.className = 'ui-li-static ui-listview-empty';
            none.textContent = input.dataset.filterEmpty || T('Nessun risultato', 'No results');
            list.appendChild(none);
        }
        none.hidden = shown > 0;
    }

    /* =====================================================================
     * TEMA a/b. La classe su <html> la mette già lo script sincrono nel
     * <head> (se no la pagina lampeggia chiara a ogni caricamento); qui si
     * cambia e si ricorda.
     * ===================================================================== */
    function theme(t) {
        if (t === undefined) return document.documentElement.classList.contains('theme-b') ? 'b' : 'a';
        document.documentElement.classList.toggle('theme-b', t === 'b');
        localStorage.setItem('jqm-theme', t);
        fire(document.documentElement, 'theme-change', { theme: t });
        return t;
    }

    /* =====================================================================
     * CLICK DELEGATI: valgono per tutto il documento, anche per l'HTML
     * aggiunto dopo (x-for, ajax), come i .on() delegati di jQuery.
     * ===================================================================== */
    document.addEventListener('click', (e) => {
        const t = e.target;

        // Fogli: il velo (il click cade sul <dialog> stesso, fuori dal
        // contenuto), un data-value, un data-rel="close". Si chiude al CLICK,
        // non al pointerdown: chiudendo prima, il resto del tocco cadrebbe
        // sulla pagina sotto e farebbe partire quello che c'è lì.
        const sh = t.closest('.ui-sheet');
        if (sh) {
            if (sh._dragged) { e.preventDefault(); return; }
            if (t === sh) { closeSheet(sh, null); return; }
            const v = t.closest('[data-value]');
            if (v && !v.disabled) { e.preventDefault(); closeSheet(sh, v.dataset.value); return; }
            if (t.closest('[data-rel="close"]')) { e.preventDefault(); closeSheet(sh, null); return; }
        }
        const so = t.closest('[data-sheet]');
        if (so) { e.preventDefault(); sheet(so.dataset.sheet); return; }

        const a = t.closest('a[href^="#"], [data-rel]');
        if (a) {
            const rel = a.dataset.rel;
            if (rel === 'back') { e.preventDefault(); back(); return; }
            if (rel === 'close') {
                e.preventDefault();
                const p = a.closest('.ui-panel');
                if (p) { panel(p, false); return; }
                const pop = a.closest('[popover]');
                if (pop) { pop.hidePopover(); return; }
            }
            const href = a.getAttribute('href') || '';
            if (href.length > 1 && href[0] === '#') {
                const target = document.getElementById(href.slice(1));
                if (target && target.classList.contains('ui-panel')) { e.preventDefault(); panel(target); return; }
                if (target && target.classList.contains('ui-page')) {
                    if (a.dataset.transition) nextTransition = a.dataset.transition;
                    if (target === active) { e.preventDefault(); closePanels(); }
                    // Un link di un popup porta via: il popup si chiude.
                    const pop = a.closest('[popover]');
                    if (pop && pop.matches(':popover-open')) pop.hidePopover();
                }
            }
        }

        const pp = t.closest('[data-popup]');
        if (pp) { e.preventDefault(); popup(pp.dataset.popup, pp); return; }

        const step = t.closest('[data-step]');
        if (step) {
            const input = $('input', step.parentElement);
            if (!input) return;
            const d = parseFloat(step.dataset.step) || 1;
            const min = input.min !== '' ? parseFloat(input.min) : -Infinity;
            const max = input.max !== '' ? parseFloat(input.max) : Infinity;
            const v = Math.min(max, Math.max(min, (parseFloat(input.value) || 0) + d));
            input.value = String(v);
            input.dispatchEvent(new Event('input', { bubbles: true }));
            input.dispatchEvent(new Event('change', { bubbles: true }));
            return;
        }

        const clr = t.closest('[data-clear]');
        if (clr) {
            const input = $('input', clr.parentElement);
            if (input) {
                input.value = '';
                input.dispatchEvent(new Event('input', { bubbles: true }));
                input.focus();
            }
            return;
        }

        const rev = t.closest('[data-reveal]');
        if (rev) {
            const input = $('input', rev.parentElement);
            if (input) {
                const show = input.type === 'password';
                input.type = show ? 'text' : 'password';
                rev.setAttribute('aria-pressed', show ? 'true' : 'false');
                rev.setAttribute('aria-label', show ? T('Nascondi password', 'Hide password') : T('Mostra password', 'Show password'));
                $('.ui-icon', rev) && $('.ui-icon', rev).classList.toggle('ui-icon-eye', !show);
                $('.ui-icon', rev) && $('.ui-icon', rev).classList.toggle('ui-icon-forbidden', show);
            }
        }
    });

    document.addEventListener('input', (e) => {
        if (e.target.matches && e.target.matches('[data-filter]')) filterList(e.target);
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && $('.ui-panel-open')) closePanels();
    });

    /* Potenzia quello che c'è sotto root: select con ricerca e tabelle. Si
     * richiama a mano dopo aver aggiunto HTML con innerHTML. */
    function enhance(root = document) {
        $$('select[data-search]', root).forEach(enhanceSelect);
        $$('table.ui-table-reflow', root).forEach(reflow);
        // Le liste "reveal" partono chiuse; un filtro già scritto (il browser
        // lo ricorda tornando indietro) va riapplicato alle righe nuove.
        $$('input[data-filter]').forEach((i) => {
            const list = $(i.dataset.filter);
            if (list && (root === document || root.contains(list) || list.contains(root) || list === root)) filterList(i);
        });
    }

    function start() {
        enhance();
        syncDocked();
        DESKTOP.addEventListener('change', syncDocked);
        window.addEventListener('hashchange', onHashChange);
        const first = pageFromHash() || defaultPage();
        if (first) {
            stack.push(first.id);
            nextTransition = 'none';
            show(first);
        }
    }

    /* =====================================================================
     * RESOURCE: un dato che arriva dal server, già pronto per i template.
     *   x-data="{ art: jqm.resource('api.php', {action: 'articoli'}) }"
     *   @page-show="art.load()"          @input.debounce="art.load({q})"
     *   x-show="art.loading"   x-for="a in art.data?.articoli"   x-text="art.error"
     * Niente promise da gestire nella pagina. E una cosa che a mano quasi
     * nessuno fa: una richiesta nuova ANNULLA quella ancora in corso, così con
     * la ricerca mentre scrivi una risposta vecchia e lenta non sovrascrive la
     * più recente.
     * ===================================================================== */
    function resource(url, params = {}, opt = {}) {
        let ctrl = null;
        return {
            data: opt.initial ?? null,
            loading: false,
            error: null,
            loaded: false,
            // Restituisce i dati nuovi; null se è andata male (l'errore l'ha già
            // mostrato ajax(), in pagina basta .error); undefined se è stata
            // superata da una richiesta più nuova. NON restituire this.data in
            // quel caso: chi legge la risposta (la tabella paginata legge
            // .pagina) si riallineerebbe alla richiesta vecchia.
            async load(extra = {}) {
                if (ctrl) ctrl.abort();
                const mine = (ctrl = new AbortController());
                this.loading = true;
                this.error = null;
                try {
                    const res = await ajax(url, { loader: false, ...opt, method: opt.method || 'GET', data: { ...params, ...extra }, signal: mine.signal });
                    if (mine.signal.aborted) return undefined;
                    this.data = res;
                    this.loaded = true;
                    return res;
                } catch (e) {
                    if (mine.signal.aborted) return undefined;
                    this.error = e.message;
                    return null;
                } finally {
                    if (ctrl === mine) { this.loading = false; ctrl = null; }
                }
            },
            abort() {
                if (ctrl) ctrl.abort();
                ctrl = null;
                this.loading = false;
            },
        };
    }

    /* =====================================================================
     * FORM: il giro che si ripeteva in ogni pagina (controlla i campi →
     * conferma → POST → toast → svuota), con gli errori del server sotto il
     * campo giusto. In pagina solo dichiarazioni:
     *
     *   <form x-data="jqmForm({url: 'api.php?action=salva',
     *                          confirm: 'Confermi il salvataggio?',
     *                          fields: {riferimento: '', qta: 1}})"
     *         @submit.prevent="send()" novalidate>
     *     <input name="riferimento" x-model="f.riferimento" required>
     *     <p class="ui-field-error" x-show="errors.riferimento" x-text="errors.riferimento" x-cloak></p>
     *     <button type="submit" :disabled="busy">Salva</button>
     *
     * Il server risponde 422 con {error: '...', errors: {campo: 'messaggio'}}
     * per gli errori di validazione, 200 con {message: '...'} se va bene.
     * Gli altri errori (500, rete) li mostra ajax() come sempre.
     * Opzioni: url, fields, confirm (testo o funzione), danger, success (testo
     * se il server non manda message), reset (true), onSuccess(res).
     * ===================================================================== */
    function jqmForm(opt = {}) {
        const blank = JSON.parse(JSON.stringify(opt.fields || {}));
        return {
            f: JSON.parse(JSON.stringify(blank)),
            errors: {},
            busy: false,
            init() {
                // Correggere un campo ne spegne l'errore: chi lo sta
                // sistemando non deve rileggere il rosso a ogni tasto.
                this.$root.addEventListener('input', (e) => this.clear(e.target.name));
                this.$root.addEventListener('change', (e) => this.clear(e.target.name));
            },
            clear(name) {
                if (!name || !this.errors[name]) return;
                delete this.errors[name];
                this.mark();
            },
            get dirty() { return JSON.stringify(this.f) !== JSON.stringify(blank); },
            // aria-invalid sui campi con errore: lo usa il CSS (bordo rosso) e
            // il lettore di schermo. Lo mette il form, non il markup di ogni campo.
            mark() {
                $$('[name]', this.$root).forEach((el) => {
                    if (this.errors[el.name]) el.setAttribute('aria-invalid', 'true');
                    else el.removeAttribute('aria-invalid');
                });
            },
            focusFirst() {
                const el = $$('[name]', this.$root).find((x) => this.errors[x.name]);
                if (!el) return;
                const target = el._jqm ? el._jqm.btn : el;
                target.focus({ preventScroll: true });
                target.scrollIntoView({ block: 'center', behavior: 'smooth' });
            },
            validate() {
                // I controlli del browser (required, type=email, min/max,
                // pattern) con i suoi messaggi già tradotti, ma mostrati sotto
                // il campo invece che nel fumetto che sparisce.
                const errs = {};
                $$('[name]', this.$root).forEach((el) => {
                    if (el.willValidate && !el.checkValidity() && !errs[el.name]) errs[el.name] = el.dataset.error || el.validationMessage;
                });
                return errs;
            },
            async send() {
                if (this.busy) return; // doppio tocco su Salva = un solo invio
                this.errors = this.validate();
                this.mark();
                if (Object.keys(this.errors).length) {
                    toast.error(T('Controlla i campi evidenziati', 'Check the highlighted fields'));
                    this.focusFirst();
                    return;
                }
                const q = typeof opt.confirm === 'function' ? opt.confirm.call(this) : opt.confirm;
                if (q && !(await confirm(q, { danger: opt.danger }))) return;

                this.busy = true;
                try {
                    const res = await post(opt.url, this.f, { silent: [422], loader: opt.loader ?? T('Salvataggio…', 'Saving…') });
                    toast.success((res && res.message) || opt.success || T('Salvato', 'Saved'));
                    if (opt.onSuccess) opt.onSuccess.call(this, res);
                    if (opt.reset !== false) this.reset(true);
                    return res;
                } catch (e) {
                    if (e.status === 422) {
                        this.errors = (e.data && e.data.errors) || {};
                        this.mark();
                        toast.error(e.message);
                        this.focusFirst();
                    }
                    // gli altri errori li ha già mostrati ajax()
                } finally {
                    this.busy = false;
                }
            },
            async reset(force = false) {
                if (!force && this.dirty && !(await confirm('Svuoto il modulo? Le modifiche andranno perse.', { danger: true, ok: 'Svuota' }))) return;
                this.f = JSON.parse(JSON.stringify(blank));
                this.errors = {};
                this.$nextTick(() => this.mark());
            },
        };
    }

    /* Esegue fn quando la pagina che contiene el si mostra la prima volta
     * (subito, se è già quella attiva). Così i componenti delle pagine non
     * ancora aperte non partono tutti con le loro richieste all'avvio. */
    function onPage(el, fn) {
        const page = el.closest('.ui-page');
        if (!page || page === active) { fn(); return; }
        page.addEventListener('page-show', () => fn(), { once: true });
    }

    /* =====================================================================
     * TABELLA PAGINATA DAL SERVER (non c'era in jQM).
     *   <div x-data="jqmTable({url: 'api.php', params: {action: 'articoli_pagina'}, per: 10, sort: 'codice'})">
     *     <template x-for="r in rows">…   <button @click="go(page + 1)">…
     * Al server vanno pagina, per, ordina, dir, q; deve rispondere
     * {righe, totale, pagina, pagine}. Pagina, ordinamento e ricerca li
     * decide il server: il client mostra solo quello che gli arriva, e si
     * allinea alla "pagina" della risposta (se cerchi stando a pagina 9 e i
     * risultati sono 2 pagine, il server risponde 2 e la tabella va a 2).
     * ===================================================================== */
    function jqmTable(opt = {}) {
        const key = opt.rows || 'righe';
        return {
            r: resource(opt.url, opt.params || {}, { loader: false }),
            page: 1,
            per: opt.per || 10,
            sort: opt.sort || '',
            dir: opt.dir || 'asc',
            q: '',
            init() { onPage(this.$root, () => this.load()); },
            get rows() { return (this.r.data && this.r.data[key]) || []; },
            get total() { return (this.r.data && this.r.data.totale) || 0; },
            get pages() { return (this.r.data && this.r.data.pagine) || 1; },
            get from() { return this.total ? (this.page - 1) * this.per + 1 : 0; },
            get to() { return Math.min(this.page * this.per, this.total); },
            async load() {
                const d = await this.r.load({ pagina: this.page, per: this.per, ordina: this.sort, dir: this.dir, q: this.q });
                if (d && d.pagina) this.page = d.pagina;
            },
            go(n) {
                n = Math.max(1, Math.min(this.pages, n));
                if (n === this.page) return;
                this.page = n;
                this.load();
                // Si è cliccato sul paginatore in fondo: si torna a leggere dall'alto.
                if (this.$root.getBoundingClientRect().top < 0) this.$root.scrollIntoView({ block: 'start' });
            },
            sortBy(c) {
                this.dir = this.sort === c && this.dir === 'asc' ? 'desc' : 'asc';
                this.sort = c;
                this.page = 1;
                this.load();
            },
            // Per la select "Ordina per" del telefono, dove le intestazioni da
            // cliccare non ci sono (tabella a schede): valore "colonna:asc|desc".
            setSort(v) {
                const [c, d] = String(v).split(':');
                this.sort = c;
                this.dir = d === 'desc' ? 'desc' : 'asc';
                this.page = 1;
                this.load();
            },
            aria(c) { return this.sort === c ? (this.dir === 'asc' ? 'ascending' : 'descending') : 'none'; },
            search() { this.page = 1; this.load(); },
            setPer(n) { this.per = +n; this.page = 1; this.load(); },
            // 1 … 4 5 [6] 7 8 … 24: sempre prima e ultima, due per lato.
            pageList() {
                const p = this.page, n = this.pages, out = [];
                for (let i = 1; i <= n; i++) {
                    if (i === 1 || i === n || Math.abs(i - p) <= 2) out.push(i);
                    else if (out[out.length - 1] !== '…') out.push('…');
                }
                return out;
            },
        };
    }

    /* =====================================================================
     * AUTOCOMPLETE dal server (il "listview autocomplete" delle demo jQM):
     *   x-data="jqmAutocomplete({url: 'api.php', params: {action: 'comuni'},
     *                            list: d => d.comuni, label: c => c.nome, min: 2})"
     * Suggerimenti sotto il campo (in linea, come in jQM: niente tendine
     * tagliate dai contenitori), frecce/Invio/Esc, parte cercata evidenziata.
     * La scelta arriva in `scelto` e come evento ac-select (detail = voce).
     * ===================================================================== */
    function jqmAutocomplete(opt = {}) {
        const min = opt.min ?? 2;
        const list = opt.list || ((d) => d);
        const label = opt.label || ((x) => String(x));
        return {
            q: '',
            open: false,
            idx: -1,
            scelto: null,
            r: resource(opt.url, opt.params || {}, { loader: false }),
            get items() { return (this.r.data && list(this.r.data)) || []; },
            label,
            search() {
                this.scelto = null;
                this.idx = -1;
                if (this.q.trim().length < min) {
                    this.r.abort();
                    this.r.data = null;
                    this.open = false;
                    return;
                }
                this.open = true;
                this.r.load({ q: this.q.trim() });
            },
            move(d) {
                if (!this.open || !this.items.length) return;
                this.idx = (this.idx + d + this.items.length) % this.items.length;
            },
            enter() { if (this.open && this.idx >= 0) this.choose(this.items[this.idx]); },
            choose(it) {
                if (!it) return;
                this.scelto = it;
                this.q = label(it);
                this.open = false;
                this.$dispatch('ac-select', it);
            },
            // Testo con le parole cercate in <mark>. Si usa con x-html: tutto
            // passa da hesc, solo i <mark> sono nostri.
            hl(text) {
                const words = this.q.trim().split(/\s+/).filter(Boolean).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
                if (!words.length) return hesc(text);
                const re = new RegExp('(' + words.join('|') + ')', 'gi');
                return String(text).split(re).map((part, i) => (i % 2 ? '<mark>' + hesc(part) + '</mark>' : hesc(part))).join('');
            },
        };
    }

    /* =====================================================================
     * FAB con ventaglio (speed dial). Il FAB semplice è un <button class=
     * "ui-fab-btn"> dentro .ui-fab e non ha bisogno di questo.
     *   <div x-data="jqmFab()" class="ui-fab" @click.outside="close()" @keydown.escape.window="close()">
     *     <div class="ui-fab-actions" x-show="open"> <button @click="run(() => …)"> …
     *     <button class="ui-fab-btn" @click="toggle()" :aria-expanded="open">
     *   <div class="ui-fab-veil" x-show="open" @click="close()"></div>  (fratello, dentro lo stesso x-data)
     * Le trappole del tocco, tutte pagate altrove:
     * - @click.outside sul CONTENITORE (.ui-fab), non sul ventaglio: sul
     *   ventaglio il tocco che lo apre verrebbe riletto come "fuori" e lo
     *   richiuderebbe subito;
     * - il velo chiude al click (non al pointerdown) e il click se lo prende
     *   lui: niente "tocco che passa sotto" e apre la riga dietro;
     * - le azioni restano inerti 350 ms dopo l'apertura (il secondo tocco di
     *   un doppio tocco sul FAB non deve sceglierne una);
     * - run() chiude il ventaglio e ignora un secondo tocco mentre l'azione
     *   (anche asincrona) è in corso: niente doppio salvataggio.
     * ===================================================================== */
    function jqmFab() {
        return {
            open: false,
            ready: false,
            busy: false,
            toggle() { this.open ? this.close() : this.show(); },
            show() {
                this.open = true;
                this.ready = false;
                setTimeout(() => { this.ready = true; }, INERT_MS);
            },
            close() { this.open = false; this.ready = false; },
            async run(fn) {
                if (this.busy || (this.open && !this.ready)) return;
                this.close();
                this.busy = true;
                try { await fn(); } finally { this.busy = false; }
            },
        };
    }

    /* =====================================================================
     * RANGE SLIDER DOPPIO (il rangeslider di jQM), con numeri o con etichette.
     *   x-data="jqmRange({ min: 0, max: 500, step: 10, lo: 100, hi: 350 })"
     *   x-data="jqmRange({ labels: ['XS','S','M','L','XL'], lo: 1, hi: 3 })"
     * Con labels i valori sono le posizioni 0..n-1 e text() dà la lettera.
     * Due <input type=range> sovrapposti: tastiera, lettori di schermo e tocco
     * li dà il browser; noi teniamo lo <= hi. --lo/--hi (0..1) colorano il
     * tratto scelto e posizionano le etichette.
     * ===================================================================== */
    function jqmRange(opt = {}) {
        const labels = opt.labels || null;
        const min = labels ? 0 : (opt.min ?? 0);
        const max = labels ? labels.length - 1 : (opt.max ?? 100);
        return {
            min, max,
            step: labels ? 1 : (opt.step ?? 1),
            lo: opt.lo ?? min,
            hi: opt.hi ?? max,
            labels,
            frac(v) { return max === min ? 0 : (v - min) / (max - min); },
            text(v) { return labels ? labels[v] : (opt.format ? opt.format(v) : v); },
            // Etichette sotto il binario. Sul telefono, con tante lettere
            // (A–Z) si toccherebbero: lì una ogni opt.tickEvery, più l'ultima.
            ticks() {
                if (!labels) return [];
                const k = !DESKTOP.matches && opt.tickEvery ? opt.tickEvery : 1;
                return labels.map((l, i) => i).filter((i) => i % k === 0 || i === labels.length - 1);
            },
            vars() { return `--lo:${this.frac(this.lo)};--hi:${this.frac(this.hi)}`; },
            // Il valore si scrive a mano e non con x-model: va corretto (lo
            // non supera hi) e riscritto nell'input nello stesso giro.
            setLo(e) { this.lo = Math.min(Number(e.target.value), this.hi); e.target.value = this.lo; },
            setHi(e) { this.hi = Math.max(Number(e.target.value), this.lo); e.target.value = this.hi; },
            // Tocco su un'etichetta: si muove il cursore più vicino.
            pick(v) {
                if (Math.abs(v - this.lo) <= Math.abs(v - this.hi) && v <= this.hi) this.lo = v;
                else this.hi = Math.max(v, this.lo);
            },
            // Con i due cursori in fondo a destra quello basso finirebbe sotto
            // l'alto e non si potrebbe più prendere: sopra va quello basso.
            loOnTop() { return this.lo >= max - (max - min) * 0.02 || this.lo === this.hi && this.lo > min; },
        };
    }

    /* =====================================================================
     * TEMPLATE SENZA ALPINE (per le pagine vecchie, o dove Alpine non c'è).
     *   <template id="tpl-utente"><li>…<h2>{{nome}}</h2><img src="{{foto}}">…</li></template>
     *   jqm.render('#lista', '#tpl-utente', res.utenti)            // sostituisce
     *   jqm.render('#lista', '#tpl-utente', res.utenti, {append: true})
     * Ogni {{campo}} (anche {{a.b}}) passa da hesc: un dato con < o " non
     * rompe l'HTML. È il vecchio _e() reso sicuro.
     * ===================================================================== */
    const el = (x) => (typeof x === 'string' ? document.querySelector(x) : x);

    function render(target, tpl, items, { append = false } = {}) {
        const t = el(target);
        const src = el(tpl).innerHTML;
        const html = [].concat(items || []).map((it) => src.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (m, k) => {
            const v = k.split('.').reduce((o, p) => (o == null ? o : o[p]), it);
            return hesc(v ?? '');
        })).join('');
        if (append) t.insertAdjacentHTML('beforeend', html);
        else t.innerHTML = html;
        enhance(t);
        return t;
    }

    /* HTML GIÀ PRONTO DAL SERVER: lo chiede, lo mette in target, potenzia
     * select e tabelle. Gli attributi Alpine dentro il frammento li accende
     * Alpine da solo. L'escape dei dati è compito del server.
     *   await jqm.load('#lista', 'api.php', {action: 'utenti_html', pagina: 2}, {append: true}) */
    async function load(target, url, data, opt = {}) {
        const html = await ajax(url, { ...opt, data, headers: { Accept: 'text/html', ...(opt.headers || {}) } });
        const t = el(target);
        if (opt.append) t.insertAdjacentHTML('beforeend', html);
        else t.innerHTML = html;
        enhance(t);
        return t;
    }

    document.addEventListener('alpine:init', () => {
        Alpine.store('jqm', { page: active ? active.id : '', theme: theme() });
        document.addEventListener('theme-change', (e) => { Alpine.store('jqm').theme = e.detail.theme; });
        Alpine.data('jqmForm', jqmForm);
        Alpine.data('jqmTable', jqmTable);
        Alpine.data('jqmAutocomplete', jqmAutocomplete);
        Alpine.data('jqmFab', jqmFab);
        Alpine.data('jqmRange', jqmRange);
    });

    // NON "if (readyState === 'loading') ... else start()": uno script defer
    // gira con readyState già 'interactive', start() partirebbe qui, prima
    // che esista window.jqm, prima delle funzioni in fondo al file (uniqId…)
    // e prima di Alpine, che così perderebbe il primo page-create.
    if (document.readyState === 'complete') queueMicrotask(start);
    else document.addEventListener('DOMContentLoaded', start);

    window.jqm = {
        go, back, panel, closePanels, popup, tooltip, enhance, reflow, theme, sheet, closeSheet, actions,
        loading, toast, dialog, alert, confirm, prompt,
        ajax, get, post, postJSON, JqmError, resource, render, load, onPage,
        get page() { return active ? active.id : null; },
    };
})();

/* =========================================================================
 * Funzioni del vecchio jqm.js. Le pure (stringhe, colori, uuid) sono le
 * stesse; quelle che usavano jQuery Mobile ora passano dalle nuove, così una
 * pagina vecchia si porta senza riscriverla tutta.
 * ========================================================================= */
Storage.prototype.set = function (key, value) { this.setItem(key, JSON.stringify(value)); };
Storage.prototype.get = function (key) { const value = this.getItem(key); return value && JSON.parse(value); };

const _e = (s, ...args) => (s || '').toString().replace(/{(\d+).*?}/g, (match, number) => (args[number] !== undefined ? args[number] : match));
const empty = (n) => !(!!n ? (typeof n === 'object' ? (Array.isArray(n) ? !!n.length : !!Object.keys(n).length) : true) : false);
const isset = (v) => typeof v !== 'undefined' && v !== null;
const hesc = (s) => (s || '').toString().replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
const hunesc = (s) => (s || '').toString().replaceAll('&amp;', '&').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&apos;', "'");
const uniqId = (prefix) => (prefix || '') + Math.round(new Date().getTime() + (Math.random() * 100)) + Math.random().toString(36).slice(2, 6);
const jsonParse = (str, r = []) => { if (typeof str !== 'string' || !str.trim()) return r; try { return JSON.parse(str); } catch (e) { return r; } };

// Il vecchio controllava Crypto.randomUUID (la classe, non l'istanza): non
// lo trovava mai e ripiegava su un formato senza la versione. Ora prova
// davvero crypto.randomUUID (che però esiste solo in https o su localhost).
function generateUUID() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function playIfAlertSound() {
    // Nel DOM: <audio id="alertSound" src="police.wav" preload="auto"></audio>
    const sound = document.getElementById('alertSound');
    if (sound) {
        sound.currentTime = 0;
        sound.play().catch((error) => console.error("Impossibile riprodurre l'audio:", error));
    }
}

const getContrastYIQ = (hexcolor) => {
    hexcolor = hexcolor.replace('#', '');
    if (hexcolor.length === 3) hexcolor = hexcolor.split('').map((c) => c + c).join('');
    const r = parseInt(hexcolor.substring(0, 2), 16);
    const g = parseInt(hexcolor.substring(2, 4), 16);
    const b = parseInt(hexcolor.substring(4, 6), 16);
    const yiq = ((r * 299) + (g * 587) + (b * 114)) / 1000;
    return (yiq >= 128) ? '#000000' : '#FFFFFF';
};

// solution to change color to png leaflet Marker: https://stackoverflow.com/a/76906250/6941109
const huechange = (color) => {
    let c = parseInt(color.substring(1), 16);
    c = { hex: c.toString(16), r: ((c & 0xff0000) >> 16) / 255, g: ((c & 0x00ff00) >> 8) / 255, b: (c & 0x0000ff) / 255 };
    c.v = Math.max(c.r, c.g, c.b);
    c.c = c.v - Math.min(c.r, c.g, c.b);
    c.h = c.c && ((c.v == c.r) ? (c.g - c.b) / c.c : ((c.v == c.g) ? 2 + (c.b - c.r) / c.c : 4 + (c.r - c.g) / c.c));
    c.h = 60 * (c.h < 0 ? c.h + 6 : c.h);
    c.s = c.v && c.c / c.v;
    delete c.c;
    const o = { h: 205.9, s: 0.719, v: 0.839 };
    return 'hue-rotate(' + (c.h - o.h) + 'deg)' + ' saturate(' + (c.s / o.s) + ')' + ' brightness(' + Math.max(c.v / o.v, 0.3) + ')';
};

function stringToColor(s) {
    let i, hash = 0;
    const rgb = [], str = (s || '*');
    for (i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
    for (i = 0; i < 3; i++) rgb[i] = (hash >> (i * 8)) & 0xFF;
    const brightness = Math.round(((rgb[0] * 299) + (rgb[1] * 587) + (rgb[2] * 114)) / 1000);
    return { bgColor: `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`, textColor: (brightness > 125) ? 'black' : 'white', str };
}

function str2svg(s, bSVGsquare = true) {
    const { bgColor, textColor, str } = stringToColor(s);
    let initials = Array.from(str.matchAll(/(\p{L}{1})\p{L}+/gu)) || [];
    initials = (
        (initials.length > 0 && initials[0][1] ? initials.shift()[1] : '') +
        (initials.length > 0 && initials[initials.length - 1][1] ? initials.pop()[1] : '')
    ).toUpperCase();
    const svg = bSVGsquare
        ? `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1 1'><rect width='1' height='1' fill='${bgColor}'/><text style='font-family:arial;font-size:0.5px;' x='50%' y='50%' fill='${textColor}' text-anchor='middle' dy='0.178'>${initials}</text></svg>`
        : `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><circle style='fill:${bgColor}' r='50' cy='50' cx='50'/><text style='font-family:arial;font-size:60px;fill:${textColor};' x='50' y='50' dominant-baseline='central' text-anchor='middle'>${initials}</text></svg>`;
    return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
}

function once(fn) {
    let hasBeenCalled = false;
    return function (...args) {
        if (!hasBeenCalled) { hasBeenCalled = true; return fn(...args); }
    };
}

/* Compatibilità con le pagine scritte per jQuery Mobile. Il messaggio dei
 * toast resta HTML come prima ({html: true}): erano già scritti così. */
function vfWaitOn() { jqm.loading(true); }
function vfWaitOff() { jqm.loading.reset(); }
function vfFail(jqxhr, textStatus, error) {
    jqm.loading.reset();
    const r = jqxhr && jqxhr.responseJSON;
    jqm.alert((r && (r.error || r.message)) || (jqxhr && jqxhr.responseText) || textStatus || '', { type: 'error', title: error || T('Errore', 'Error') });
}
function vfToast(msg, bgcolor = '#ecff9b') {
    const o = typeof bgcolor === 'object' ? bgcolor : { bg: bgcolor };
    if (o.bgcolor) o.bg = o.bgcolor;
    return jqm.toast(msg, { position: 'center', html: true, ...o });
}
function toast_error(msg) { return jqm.toast.error(msg, { html: true }); }
function toast_warning(msg) { return jqm.toast.warning(msg, { html: true }); }
// toast_info era verde (#028A0F) e si usava per "fatto": resta un successo.
function toast_info(msg) { return jqm.toast.success(msg, { html: true }); }
function vfTooltip(i, body) { jqm.tooltip(i, body); }
