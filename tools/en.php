<?php
/**
 * Genera index.en.html da index.html con il dizionario tools/en.txt.
 *   php tools/en.php
 *
 * La pagina si scrive UNA volta, in italiano: l'inglese non si modifica a mano.
 * Si ferma senza scrivere niente se:
 *  - una voce del dizionario non c'è più in index.html (testo cambiato);
 *  - nel risultato è rimasto dell'italiano (testo nuovo non tradotto).
 */
declare(strict_types=1);

$radice = dirname(__DIR__);
$errore = function (string $m): never {
    fwrite(STDERR, $m . "\n");
    exit(1);
};

$sorgente = str_replace("\r\n", "\n", (string)file_get_contents("$radice/index.html"));
// I commenti spiegano il codice a chi lavora sulla fonte: fuori dalla copia.
$sorgente = preg_replace('/^[ \t]*<!--.*?-->[ \t]*\n/ms', '', $sorgente);
$sorgente = preg_replace('/<!--.*?-->/s', '', $sorgente);
// Non togliere i "//": quelli dentro i <pre> sono testo che si vede in pagina.

// Dizionario: righe "< italiano" seguite da "> inglese". Righe vuote e "#" ignorate.
$voci = [];
$it = null;
foreach (explode("\n", str_replace("\r\n", "\n", (string)file_get_contents(__DIR__ . '/en.txt'))) as $n => $riga) {
    if ($riga === '' || $riga[0] === '#') continue;
    $testo = substr($riga, 2);
    if (str_starts_with($riga, '< ') && $it === null) {
        $it = $testo;
        if (isset($voci[$it])) $errore('en.txt riga ' . ($n + 1) . ": voce ripetuta: $it");
    } elseif (str_starts_with($riga, '> ') && $it !== null) {
        $voci[$it] = $testo;
        $it = null;
    } else {
        $errore('en.txt riga ' . ($n + 1) . ': mi aspettavo ' . ($it === null ? '"< italiano"' : '"> inglese"'));
    }
}

$mancanti = array_filter(array_keys($voci), fn($k) => !str_contains($sorgente, (string)$k));
if ($mancanti) {
    $errore("Voci di en.txt che in index.html non ci sono più (aggiornale):\n  " . implode("\n  ", $mancanti));
}

$out = strtr($sorgente, $voci);

// Parole che in inglese non esistono: se ci sono, manca una voce.
$spie = '/(?<![-\w.#$=])(il|gli|che|nel|nella|della|dei|sono|più|anche|qui|sul|sulla|dal|dalla|alla|una|questo|questa|quando|senza|ogni|nuovo|scrivi|lettere|salva|elimina|chiudi|annulla|cerca|scegli|nessun|tutte|con|non)(?![-\w(:.=])/iu';
$rimaste = [];
foreach (explode("\n", $out) as $n => $riga) {
    if (preg_match($spie, $riga, $m)) $rimaste[] = ($n + 1) . " [{$m[1]}] " . trim($riga);
}
if ($rimaste) {
    $errore("Italiano rimasto nella pagina inglese (" . count($rimaste) . " righe, aggiungi le voci a en.txt):\n  " . implode("\n  ", $rimaste));
}

$out = str_replace("<!doctype html>\n", "<!doctype html>\n<!-- GENERATO da tools/en.php: modificare index.html e tools/en.txt. -->\n", $out);
file_put_contents("$radice/index.en.html", $out);
echo 'index.en.html: ' . count($voci) . " voci tradotte\n";
