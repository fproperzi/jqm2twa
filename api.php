<?php
/**
 * Backend finto per le pagine di esempio. Dati inventati, niente database:
 * niente da ripulire dopo le prove.
 *
 * Il contratto è quello che jqm.js si aspetta:
 *  - 200 + JSON se va bene ({message: '...'} per i salvataggi);
 *  - 422 + {error: '...', errors: {campo: 'messaggio'}} per gli errori di
 *    validazione, che jqmForm mette sotto i campi;
 *  - 4xx/5xx + {error: '...'} per il resto, che jqm.js mostra in un dialog.
 *
 * Lingua: italiano, o inglese se la pagina chiede Accept-Language: en.
 * I dati stanno SOLO qui: tools/demo-dati.php li copia in js/demo-dati.js
 * per la demo senza PHP (GitHub Pages). Cambiandoli, rilanciarlo.
 */
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

$EN = str_starts_with(strtolower($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? 'it'), 'en');

function t(string $it, string $en): string
{
    global $EN;
    return $EN ? $en : $it;
}

function rispondi(array $dati, int $codice = 200): never
{
    http_response_code($codice);
    echo json_encode($dati, JSON_UNESCAPED_UNICODE);
    exit;
}

/** Locazioni di magazzino inventate: abbastanza da rendere inusabile una select senza ricerca. */
function locazioni(): array
{
    $out = [];
    foreach (['A', 'B', 'C', 'D'] as $corsia) {
        for ($campata = 1; $campata <= 6; $campata++) {
            foreach ([t('Terra', 'Ground floor'), t('Primo piano', 'First floor'), t('Secondo piano', 'Second floor')] as $p => $piano) {
                $codice = sprintf('%s-%02d-%d', $corsia, $campata, $p);
                $out[] = ['id' => $codice, 'nome' => t('Corsia', 'Aisle') . " $corsia · " . t('campata', 'bay') . " $campata · $piano"];
            }
        }
    }
    return $out;
}

/** Articoli inventati, sempre uguali tra una chiamata e l'altra (seme fisso). */
function articoli(): array
{
    global $EN;
    mt_srand(42);
    $capi = ['Felpa girocollo', 'Pantalone cargo', 'Camicia Oxford', 'Giacca imbottita', 'Maglia a costine',
        'Jeans regular', 'Polo piquet', 'Gonna midi', 'Cardigan lana', 'Bermuda chino', 'Abito in lino',
        'T-shirt basic', 'Piumino corto', 'Blazer sfoderato', 'Dolcevita', 'Parka lungo', 'Tuta felpata',
        'Camicia di jeans', 'Pullover scollo V', 'Shorts sportivi', 'Trench classico', 'Leggings',
        'Gilet trapuntato', 'Sciarpa in lana'];
    $colori = ['Blu notte', 'Grigio melange', 'Bianco ottico', 'Verde salvia', 'Nero', 'Cammello', 'Bordeaux', 'Écru'];
    $taglie = ['XS', 'S', 'M', 'L', 'XL'];
    if ($EN) { // stesso ordine: col seme fisso escono gli stessi articoli
        $capi = ['Crew-neck sweatshirt', 'Cargo trousers', 'Oxford shirt', 'Padded jacket', 'Ribbed jumper',
            'Regular jeans', 'Piqué polo', 'Midi skirt', 'Wool cardigan', 'Chino shorts', 'Linen dress',
            'Basic T-shirt', 'Short down jacket', 'Unlined blazer', 'Turtleneck', 'Long parka', 'Fleece tracksuit',
            'Denim shirt', 'V-neck pullover', 'Sports shorts', 'Classic trench', 'Leggings',
            'Quilted gilet', 'Wool scarf'];
        $colori = ['Midnight blue', 'Heather grey', 'Optical white', 'Sage green', 'Black', 'Camel', 'Burgundy', 'Ecru'];
    }
    $out = [];
    foreach ($capi as $i => $capo) {
        $out[] = [
            'id' => 1001 + $i,
            'codice' => 'ART-' . (1001 + $i),
            'descrizione' => $capo,
            'colore' => $colori[mt_rand(0, count($colori) - 1)],
            'taglia' => $taglie[mt_rand(0, count($taglie) - 1)],
            'qta' => mt_rand(0, 140),
            'prezzo' => mt_rand(990, 18990) / 100,
        ];
    }
    return $out;
}

/** Persone inventate (nomi e facce: le foto le genera tools/facce.php). */
function utenti(): array
{
    $elenco = [
        ['Giulia Ferravecchi', 'Responsabile magazzino', 'A', 3, '09:40'],
        ['Marco Belvedrini', 'Carrellista', 'A', 0, '09:12'],
        ['Anna Coltrinelli', 'Ufficio spedizioni', 'A', 12, '08:55'],
        ['Luca Desideratti', 'Controllo qualità', 'B', 1, '08:31'],
        ['Sara Montebrizzi', 'Ricevimento merci', 'A', 0, 'ieri'],
        ['Paolo Strambelli', 'Inventario', 'B', 5, 'ieri'],
        ['Elena Gualtierotti', 'Amministrazione', 'A', 0, 'lun'],
        ['Davide Ruspantini', 'Carrellista', 'B', 2, 'lun'],
        ['Chiara Pellivoni', 'Etichettatura', 'B', 0, '18/11'],
        ['Tommaso Falcheri', 'Manutenzione', 'N', 7, '17/11'],
        ['Irene Bonsignorati', 'Resi', 'A', 0, '15/11'],
        ['Matteo Carzanelli', 'Capoturno notte', 'N', 1, '14/11'],
    ];
    global $EN;
    $inglese = ['Responsabile magazzino' => 'Warehouse manager', 'Carrellista' => 'Forklift driver',
        'Ufficio spedizioni' => 'Shipping office', 'Controllo qualità' => 'Quality control',
        'Ricevimento merci' => 'Goods receiving', 'Inventario' => 'Stocktaking', 'Amministrazione' => 'Accounts',
        'Etichettatura' => 'Labelling', 'Manutenzione' => 'Maintenance', 'Resi' => 'Returns',
        'Capoturno notte' => 'Night shift lead', 'ieri' => 'yesterday', 'lun' => 'Mon'];
    $out = [];
    foreach ($elenco as $i => [$nome, $ruolo, $turno, $nuovi, $ultimo]) {
        if ($EN) {
            $ruolo = $inglese[$ruolo] ?? $ruolo;
            $ultimo = $inglese[$ultimo] ?? $ultimo;
        }
        $out[] = [
            'id' => $i + 1, 'nome' => $nome, 'ruolo' => $ruolo, 'turno' => $turno,
            'nuovi' => $nuovi, 'ultimo' => $ultimo,
            'foto' => sprintf('img/utenti/u%02d.svg', $i + 1),
        ];
    }
    return $out;
}

/** I capoluoghi di provincia (luoghi veri: non sono dati personali). */
function comuni(): array
{
    $righe = "Torino|TO|Piemonte;Alessandria|AL|Piemonte;Asti|AT|Piemonte;Biella|BI|Piemonte;Cuneo|CN|Piemonte;Novara|NO|Piemonte;Verbania|VB|Piemonte;Vercelli|VC|Piemonte;"
        . "Aosta|AO|Valle d'Aosta;Milano|MI|Lombardia;Bergamo|BG|Lombardia;Brescia|BS|Lombardia;Como|CO|Lombardia;Cremona|CR|Lombardia;Lecco|LC|Lombardia;Lodi|LO|Lombardia;Mantova|MN|Lombardia;Monza|MB|Lombardia;Pavia|PV|Lombardia;Sondrio|SO|Lombardia;Varese|VA|Lombardia;"
        . "Trento|TN|Trentino-Alto Adige;Bolzano|BZ|Trentino-Alto Adige;Venezia|VE|Veneto;Belluno|BL|Veneto;Padova|PD|Veneto;Rovigo|RO|Veneto;Treviso|TV|Veneto;Verona|VR|Veneto;Vicenza|VI|Veneto;"
        . "Trieste|TS|Friuli-Venezia Giulia;Gorizia|GO|Friuli-Venezia Giulia;Pordenone|PN|Friuli-Venezia Giulia;Udine|UD|Friuli-Venezia Giulia;"
        . "Genova|GE|Liguria;Imperia|IM|Liguria;La Spezia|SP|Liguria;Savona|SV|Liguria;"
        . "Bologna|BO|Emilia-Romagna;Ferrara|FE|Emilia-Romagna;Forlì|FC|Emilia-Romagna;Modena|MO|Emilia-Romagna;Parma|PR|Emilia-Romagna;Piacenza|PC|Emilia-Romagna;Ravenna|RA|Emilia-Romagna;Reggio Emilia|RE|Emilia-Romagna;Rimini|RN|Emilia-Romagna;"
        . "Firenze|FI|Toscana;Arezzo|AR|Toscana;Grosseto|GR|Toscana;Livorno|LI|Toscana;Lucca|LU|Toscana;Massa|MS|Toscana;Pisa|PI|Toscana;Pistoia|PT|Toscana;Prato|PO|Toscana;Siena|SI|Toscana;"
        . "Perugia|PG|Umbria;Terni|TR|Umbria;Ancona|AN|Marche;Ascoli Piceno|AP|Marche;Fermo|FM|Marche;Macerata|MC|Marche;Pesaro|PU|Marche;"
        . "Roma|RM|Lazio;Frosinone|FR|Lazio;Latina|LT|Lazio;Rieti|RI|Lazio;Viterbo|VT|Lazio;"
        . "L'Aquila|AQ|Abruzzo;Chieti|CH|Abruzzo;Pescara|PE|Abruzzo;Teramo|TE|Abruzzo;Campobasso|CB|Molise;Isernia|IS|Molise;"
        . "Napoli|NA|Campania;Avellino|AV|Campania;Benevento|BN|Campania;Caserta|CE|Campania;Salerno|SA|Campania;"
        . "Bari|BA|Puglia;Barletta|BT|Puglia;Brindisi|BR|Puglia;Foggia|FG|Puglia;Lecce|LE|Puglia;Taranto|TA|Puglia;"
        . "Potenza|PZ|Basilicata;Matera|MT|Basilicata;"
        . "Catanzaro|CZ|Calabria;Cosenza|CS|Calabria;Crotone|KR|Calabria;Reggio Calabria|RC|Calabria;Vibo Valentia|VV|Calabria;"
        . "Palermo|PA|Sicilia;Agrigento|AG|Sicilia;Caltanissetta|CL|Sicilia;Catania|CT|Sicilia;Enna|EN|Sicilia;Messina|ME|Sicilia;Ragusa|RG|Sicilia;Siracusa|SR|Sicilia;Trapani|TP|Sicilia;"
        . "Cagliari|CA|Sardegna;Nuoro|NU|Sardegna;Oristano|OR|Sardegna;Sassari|SS|Sardegna;Carbonia|SU|Sardegna";
    return array_map(fn($r) => array_combine(['nome', 'sigla', 'regione'], explode('|', $r)), explode(';', $righe));
}

/** Per confrontare come una persona: senza accenti né maiuscole (Forlì = forli). */
function piatto(string $s): string
{
    $s = mb_strtolower($s);
    return strtr($s, ['à' => 'a', 'è' => 'e', 'é' => 'e', 'ì' => 'i', 'ò' => 'o', 'ù' => 'u', "'" => ' ']);
}

/** 237 articoli per la tabella paginata, sempre uguali (seme fisso). */
function catalogo(): array
{
    global $EN;
    mt_srand(7);
    $capi = ['Felpa', 'Pantalone', 'Camicia', 'Giacca', 'Maglia', 'Jeans', 'Polo', 'Gonna', 'Cardigan', 'Bermuda',
        'Abito', 'T-shirt', 'Piumino', 'Blazer', 'Dolcevita', 'Parka', 'Tuta', 'Gilet', 'Sciarpa', 'Cappello'];
    $varianti = ['girocollo', 'regular', 'slim', 'oversize', 'in lino', 'in lana', 'imbottito', 'tecnico', 'basic', 'classico'];
    $categorie = ['Felpa' => 'Maglieria', 'Maglia' => 'Maglieria', 'Cardigan' => 'Maglieria', 'Dolcevita' => 'Maglieria', 'T-shirt' => 'Maglieria', 'Polo' => 'Maglieria',
        'Pantalone' => 'Pantaloni', 'Jeans' => 'Pantaloni', 'Bermuda' => 'Pantaloni', 'Tuta' => 'Pantaloni', 'Gonna' => 'Pantaloni',
        'Giacca' => 'Capispalla', 'Piumino' => 'Capispalla', 'Blazer' => 'Capispalla', 'Parka' => 'Capispalla', 'Gilet' => 'Capispalla',
        'Camicia' => 'Camicie', 'Abito' => 'Camicie', 'Sciarpa' => 'Accessori', 'Cappello' => 'Accessori'];
    $colori = ['blu notte', 'grigio', 'bianco', 'salvia', 'nero', 'cammello', 'bordeaux', 'écru', 'ruggine', 'petrolio'];
    if ($EN) {
        $nomi = ['Felpa' => 'Sweatshirt', 'Pantalone' => 'Trousers', 'Camicia' => 'Shirt', 'Giacca' => 'Jacket', 'Maglia' => 'Jumper',
            'Jeans' => 'Jeans', 'Polo' => 'Polo', 'Gonna' => 'Skirt', 'Cardigan' => 'Cardigan', 'Bermuda' => 'Bermudas', 'Abito' => 'Dress',
            'T-shirt' => 'T-shirt', 'Piumino' => 'Down jacket', 'Blazer' => 'Blazer', 'Dolcevita' => 'Turtleneck', 'Parka' => 'Parka',
            'Tuta' => 'Tracksuit', 'Gilet' => 'Gilet', 'Sciarpa' => 'Scarf', 'Cappello' => 'Hat'];
        $reparti = ['Maglieria' => 'Knitwear', 'Pantaloni' => 'Bottoms', 'Capispalla' => 'Outerwear', 'Camicie' => 'Shirts', 'Accessori' => 'Accessories'];
        $categorie = array_combine(array_map(fn($c) => $nomi[$c], array_keys($categorie)), array_map(fn($r) => $reparti[$r], $categorie));
        $capi = array_map(fn($c) => $nomi[$c], $capi);
        $varianti = ['crew neck', 'regular', 'slim', 'oversize', 'linen', 'wool', 'padded', 'technical', 'basic', 'classic'];
        $colori = ['navy', 'grey', 'white', 'sage', 'black', 'camel', 'burgundy', 'ecru', 'rust', 'teal'];
    }
    $base = strtotime('2026-11-25');
    $out = [];
    for ($i = 0; $i < 237; $i++) {
        $capo = $capi[mt_rand(0, count($capi) - 1)];
        $out[] = [
            'id' => 5001 + $i,
            'codice' => sprintf('CT-%04d', 5001 + $i),
            'descrizione' => "$capo " . $varianti[mt_rand(0, count($varianti) - 1)] . ' ' . $colori[mt_rand(0, count($colori) - 1)],
            'categoria' => $categorie[$capo],
            'qta' => mt_rand(0, 300),
            'prezzo' => mt_rand(490, 24990) / 100,
            'aggiornato' => date('Y-m-d', $base - mt_rand(0, 90) * 86400),
        ];
    }
    return $out;
}

if (defined('SOLO_DATI')) return; // incluso da tools/demo-dati.php

$azione = $_GET['action'] ?? $_POST['action'] ?? '';

switch ($azione) {
    case 'articoli':
        // ?ritardo=ms per vedere il loader e l'annullamento delle richieste vecchie.
        $ritardo = max(0, min(3000, (int)($_GET['ritardo'] ?? 0)));
        usleep($ritardo * 1000);
        $q = mb_strtolower(trim((string)($_GET['q'] ?? '')));
        $righe = articoli();
        if ($q !== '') {
            $righe = array_values(array_filter($righe, fn($a) => str_contains(
                mb_strtolower($a['codice'] . ' ' . $a['descrizione'] . ' ' . $a['colore']), $q
            )));
        }
        rispondi(['articoli' => $righe, 'q' => $q, 'ora' => date('H:i:s')]);

    case 'locazioni':
        rispondi(['locazioni' => locazioni()]);

    case 'utenti':
        rispondi(['utenti' => utenti()]);

    case 'utenti_html':
        // HTML già pronto dal server, a pagine da 4: il client lo inserisce
        // con jqm.load(). Tutto ciò che viene dai dati passa da
        // htmlspecialchars: qui il server È il motore di template, e un nome
        // con "<" o '"' non deve rompere la pagina.
        header('Content-Type: text/html; charset=utf-8');
        $per = 4;
        $pagina = max(1, (int)($_GET['pagina'] ?? 1));
        $tutti = utenti();
        $fetta = array_slice($tutti, ($pagina - 1) * $per, $per);
        $h = fn($s) => htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8');
        foreach ($fetta as $u) {
            $conta = $u['nuovi'] ? "<span class=\"ui-li-count\">{$h($u['nuovi'])}</span>" : '';
            // Gli attributi Alpine nel frammento funzionano: Alpine inizializza
            // da sé ciò che viene aggiunto al DOM. Il dato passa da data-*,
            // non dentro l'espressione JS (lì l'escape HTML non basterebbe).
            echo "<li class=\"ui-li-has-thumb" . ($u['nuovi'] ? ' ui-li-has-count' : '') . "\">"
                . "<a href=\"#\" class=\"ui-btn ui-btn-icon-right ui-icon-carat-r\" data-nome=\"{$h($u['nome'])}\" @click.prevent=\"jqm.toast.info('" . t('Dal frammento server: ', 'From the server fragment: ') . "' + \$el.dataset.nome)\">"
                . "<img class=\"ui-li-thumb\" src=\"{$h($u['foto'])}\" alt=\"\">"
                . "<h2>{$h($u['nome'])}</h2><p>{$h($u['ruolo'])} · " . t('turno', 'shift') . " {$h($u['turno'])}</p>{$conta}"
                . "</a></li>\n";
        }
        if ($pagina * $per >= count($tutti)) {
            echo "<li class=\"ui-li-divider\" data-fine>" . t('Fine elenco', 'End of list') . " · " . count($tutti) . " " . t('persone', 'people') . "</li>\n";
        }
        exit;

    case 'comuni':
        // Autocomplete: prima chi INIZIA con quello che si è scritto, poi chi
        // lo contiene; al massimo 10, è un suggerimento e non un elenco.
        $q = piatto(trim((string)($_GET['q'] ?? '')));
        if (mb_strlen($q) < 2) {
            rispondi(['comuni' => [], 'q' => $q, 'totale' => 0]);
        }
        $inizio = $dentro = [];
        foreach (comuni() as $c) {
            $t = piatto($c['nome']);
            if (str_starts_with($t, $q)) $inizio[] = $c;
            elseif (str_contains($t, $q) || piatto($c['regione']) === $q || strtolower($c['sigla']) === $q) $dentro[] = $c;
        }
        $tutti = array_merge($inizio, $dentro);
        rispondi(['comuni' => array_slice($tutti, 0, 10), 'q' => $q, 'totale' => count($tutti)]);

    case 'articoli_pagina':
        // Paginazione, ordinamento e ricerca li fa il server: al client
        // arriva solo la pagina richiesta. Le colonne ordinabili sono in un
        // elenco chiuso: il nome arriva dall'utente.
        $righe = catalogo();
        $q = piatto(trim((string)($_GET['q'] ?? '')));
        if ($q !== '') {
            $parole = preg_split('/\s+/', $q);
            $righe = array_values(array_filter($righe, function ($a) use ($parole) {
                $t = piatto($a['codice'] . ' ' . $a['descrizione'] . ' ' . $a['categoria']);
                foreach ($parole as $p) if (!str_contains($t, $p)) return false;
                return true;
            }));
        }
        $colonne = ['codice', 'descrizione', 'categoria', 'qta', 'prezzo', 'aggiornato'];
        $ordina = in_array($_GET['ordina'] ?? '', $colonne, true) ? $_GET['ordina'] : 'codice';
        $verso = ($_GET['dir'] ?? 'asc') === 'desc' ? -1 : 1;
        usort($righe, fn($a, $b) => ($a[$ordina] <=> $b[$ordina]) * $verso ?: $a['id'] <=> $b['id']);

        // Letto UNA volta: rileggere $_GET['per'] dopo il controllo dava 0
        // (e una divisione per zero) quando il parametro mancava.
        $per = (int)($_GET['per'] ?? 10);
        if (!in_array($per, [10, 25, 50, 100], true)) $per = 10;
        $totale = count($righe);
        $pagine = max(1, (int)ceil($totale / $per));
        // Pagina fuori misura (si è cercato mentre si era a pagina 9): l'ultima
        // che esiste, e il client si allinea a quella che gli torna.
        $pagina = min($pagine, max(1, (int)($_GET['pagina'] ?? 1)));
        rispondi([
            'righe' => array_slice($righe, ($pagina - 1) * $per, $per),
            'totale' => $totale, 'pagina' => $pagina, 'pagine' => $pagine, 'per' => $per,
            'ordina' => $ordina, 'dir' => $verso > 0 ? 'asc' : 'desc',
        ]);

    case 'salva':
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            rispondi(['error' => t('Per salvare serve una richiesta POST', 'Saving needs a POST request')], 405);
        }
        $errori = [];
        $rif = trim((string)($_POST['riferimento'] ?? ''));
        if (mb_strlen($rif) < 3) {
            $errori['riferimento'] = t('Il riferimento deve avere almeno 3 caratteri', 'The reference needs at least 3 characters');
        } elseif (strtoupper($rif) === 'DDT-100') {
            // Un controllo che solo il server può fare: è il caso per cui gli
            // errori devono tornare dal server e finire sotto il campo.
            $errori['riferimento'] = t('Il riferimento DDT-100 è già stato registrato il 12/11', 'Reference DDT-100 was already recorded on 12/11');
        }
        $ids = array_column(locazioni(), 'id');
        if (!in_array($_POST['locazione'] ?? '', $ids, true)) {
            $errori['locazione'] = t('Scegli una locazione dall\'elenco', 'Pick a location from the list');
        }
        if (!in_array($_POST['causale'] ?? '', ['scarico', 'reso', 'rettifica'], true)) {
            $errori['causale'] = t('Causale non valida', 'Invalid reason');
        }
        $qta = filter_var($_POST['qta'] ?? null, FILTER_VALIDATE_INT);
        if ($qta === false || $qta < 1 || $qta > 999) {
            $errori['qta'] = t('La quantità va da 1 a 999', 'Quantity goes from 1 to 999');
        }
        $prezzo = trim((string)($_POST['prezzo'] ?? ''));
        if ($prezzo !== '' && !is_numeric(str_replace(',', '.', $prezzo))) {
            $errori['prezzo'] = t('Prezzo non valido (esempio: 12,50)', 'Invalid price (example: 12.50)');
        }
        $email = trim((string)($_POST['email'] ?? ''));
        if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $errori['email'] = t('Indirizzo email non valido', 'Invalid email address');
        }
        if ($errori) {
            $n = count($errori);
            rispondi(['error' => $n === 1 ? t('Il server ha trovato un errore', 'The server found one error') : t("Il server ha trovato $n errori", "The server found $n errors"), 'errors' => $errori], 422);
        }
        $n = random_int(1000, 9999);
        rispondi(['message' => t("Movimento n. $n salvato ($qta pz in {$_POST['locazione']})", "Movement no. $n saved ($qta pcs in {$_POST['locazione']})"), 'id' => $n]);

    case 'lento':
        sleep(2);
        rispondi(['message' => t('Risposta arrivata dopo 2 secondi', 'The answer arrived after 2 seconds'), 'ora' => date('H:i:s')]);

    case 'errore':
        rispondi(['error' => t('Errore simulato del server: la tabella "movimenti" è bloccata da un altro utente', 'Simulated server error: table "movements" is locked by another user')], 500);

    case 'fatal':
        // Come esce davvero un Fatal error di PHP: HTML, non JSON.
        header('Content-Type: text/html; charset=utf-8');
        http_response_code(500);
        echo "<br />\n<b>Fatal error</b>:  Uncaught Error: Call to undefined function calcola_giacenza() in C:\\xampp\\htdocs\\demo\\api.php:87\nStack trace:\n#0 {main}\n  thrown in <b>C:\\xampp\\htdocs\\demo\\api.php</b> on line <b>87</b><br />";
        exit;

    default:
        rispondi(['error' => t('Azione sconosciuta', 'Unknown action') . ": '$azione'"], 400);
}
