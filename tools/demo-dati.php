<?php
/**
 * Copia i dati inventati di api.php in js/demo-dati.json, per la demo senza
 * PHP (js/demo-api.js). Da rilanciare quando cambiano i dati in api.php.
 *   php tools/demo-dati.php
 */
declare(strict_types=1);

define('SOLO_DATI', true);
require dirname(__DIR__) . '/api.php';

$tutto = [];
foreach (['it' => false, 'en' => true] as $lingua => $inglese) {
    $EN = $inglese; // la leggono t() e le funzioni dei dati
    $tutto[$lingua] = [
        'locazioni' => locazioni(),
        'articoli' => articoli(),
        'utenti' => utenti(),
        'comuni' => comuni(),
        'catalogo' => catalogo(),
    ];
}
$json = json_encode($tutto, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
file_put_contents(dirname(__DIR__) . '/js/demo-dati.json', $json . "\n");
echo 'js/demo-dati.json: ' . strlen($json) . " byte\n";
