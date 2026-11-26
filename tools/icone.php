<?php
/**
 * Estrae le icone da jQuery Mobile 1.4.5 (licenza MIT) e scrive src/icone.css.
 *
 * In jQM ogni icona esisteva due volte (glifo bianco e, con .ui-alt-icon,
 * glifo nero) come immagine di sfondo. Qui diventa UNA maschera in una
 * variabile (--ui-icon): il colore del glifo e il disco grigio li decide il
 * tema in input.css, così una nuova variante di colore non chiede una terza
 * copia di 49 SVG.
 *
 * Uso: php tools/icone.php   (poi npm run build)
 * src/icone.css è generato: non modificarlo a mano, rilancia questo script.
 */

$sorgente = __DIR__ . '/jquery.mobile-1.4.5.min.css';
$destinazione = __DIR__ . '/../src/icone.css';

$css = file_get_contents($sorgente);
if ($css === false) {
    fwrite(STDERR, "Non trovo $sorgente\n");
    exit(1);
}

// Solo le versioni "bianche" (selettore secco .ui-icon-NOME:after): le
// .ui-alt-icon sono lo stesso disegno in nero, con la maschera non servono.
// Il lookbehind non è un vezzo: con (?:^|\}) la "}" che chiude una regola
// viene consumata dalla precedente e si perde un'icona sì e una no.
preg_match_all(
    // (?:,[^{]*)? perché alcune icone condividono la regola con altri
    // selettori (".ui-icon-check:after,html .ui-btn.ui-checkbox-on:after{"):
    // senza, "check" spariva dall'elenco e restava un quadrato bianco.
    '/(?<=\}|\n)\.ui-icon-([a-z0-9-]+):after(?:,[^{]*)?\{background-image:url\("data:image\/svg\+xml;charset=US-ASCII,([^"]+)"\)\}/',
    $css,
    $trovate,
    PREG_SET_ORDER
);

$righe = [];
$variabili = [];
foreach ($trovate as [$tutto, $nome, $dati]) {
    $svg = rawurldecode($dati);

    if (!preg_match('/viewBox="([^"]+)"/', $svg, $vb)) {
        fwrite(STDERR, "[icone] $nome: viewBox mancante, salto\n");
        continue;
    }
    if (!preg_match('/<svg[^>]*>(.*)<\/svg>/s', $svg, $corpo)) {
        fwrite(STDERR, "[icone] $nome: corpo svg non riconosciuto, salto\n");
        continue;
    }

    // Per una maschera conta solo l'opacità: via colori e stili, il nero
    // predefinito dei riempimenti basta.
    $interno = preg_replace('/\s+style="[^"]*"/', '', $corpo[1]);
    $interno = preg_replace('/\s+fill="[^"]*"/', '', $interno);
    $interno = preg_replace('/<g>\s*<\/g>/', '', $interno); // residui di Illustrator
    $interno = preg_replace('/\s+/', ' ', trim($interno));
    $interno = str_replace('"', "'", $interno);

    $pulito = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='{$vb[1]}'>{$interno}</svg>";
    // Codifica minima: solo ciò che rompe un url("...") in CSS.
    $codificato = strtr($pulito, ['%' => '%25', '#' => '%23', '<' => '%3C', '>' => '%3E', '"' => '%22']);

    // Due forme: la variabile globale serve a chi cambia icona da solo in CSS
    // (il collapsible aperto passa da plus a minus), la classe a chi la
    // sceglie nel markup come in jQM.
    $variabili[] = "  --ui-icon-{$nome}: url(\"data:image/svg+xml,{$codificato}\");";
    $righe[] = ".ui-icon-{$nome} { --ui-icon: var(--ui-icon-{$nome}); }";
}

$testa = "/* GENERATO da tools/icone.php dalle icone di jQuery Mobile 1.4.5 (MIT,\n"
       . " * jQuery Foundation). Non modificare a mano: rilancia lo script. */\n";

file_put_contents(
    $destinazione,
    $testa . ":root {\n" . implode("\n", $variabili) . "\n}\n" . implode("\n", $righe) . "\n"
);
echo "[icone] " . count($righe) . " icone scritte in src/icone.css\n";
