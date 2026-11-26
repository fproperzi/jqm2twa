<?php
/**
 * Genera le "foto utente" delle demo: ritratti SVG stilizzati, inventati.
 * Regola: nei dati di prova facce generate, mai foto di persone
 * vere. Seme fisso: rilanciandolo escono sempre le stesse facce.
 *
 * Uso: php tools/facce.php   → img/utenti/u01.svg … u12.svg
 */

$dir = __DIR__ . '/../img/utenti';
if (!is_dir($dir) && !mkdir($dir, 0777, true)) {
    fwrite(STDERR, "Non riesco a creare $dir\n");
    exit(1);
}

$sfondi = ['#dbeafe', '#fde68a', '#d9f99d', '#fecdd3', '#e9d5ff', '#bae6fd', '#fed7aa', '#ccfbf1'];
$pelli = ['#f5d0b5', '#e8b796', '#c98e6b', '#a86b4c', '#7a4a32', '#f1c7a3'];
$capelli = ['#2b1d14', '#5a3825', '#a0522d', '#d4a056', '#1a1a1a', '#8c8c8c', '#b5651d'];
$maglie = ['#3388cc', '#028a0f', '#d0312d', '#555', '#7c3aed', '#0e7490', '#c2410c', '#334155'];

mt_srand(2026);
$n = 12;
for ($i = 1; $i <= $n; $i++) {
    $bg = $sfondi[mt_rand(0, count($sfondi) - 1)];
    $pelle = $pelli[mt_rand(0, count($pelli) - 1)];
    $cap = $capelli[mt_rand(0, count($capelli) - 1)];
    $maglia = $maglie[mt_rand(0, count($maglie) - 1)];
    $stile = mt_rand(0, 4);          // 0 corti, 1 lunghi, 2 chignon, 3 ricci, 4 rasati
    $occhiali = mt_rand(0, 3) === 0;
    $barba = $stile !== 1 && $stile !== 2 && mt_rand(0, 3) === 0;

    $dietro = '';
    $sopra = '';
    switch ($stile) {
        case 0:
            $sopra = "<path d='M45 70 Q44 26 80 26 Q116 26 115 70 Q108 46 80 44 Q54 46 45 70Z' fill='$cap'/>";
            break;
        case 1:
            $dietro = "<path d='M38 74 Q36 20 80 20 Q124 20 122 74 L126 132 L34 132Z' fill='$cap'/>";
            $sopra = "<path d='M44 70 Q46 28 80 28 Q114 28 116 70 Q100 44 72 46 Q56 50 44 70Z' fill='$cap'/>";
            break;
        case 2:
            $dietro = "<circle cx='80' cy='22' r='15' fill='$cap'/>";
            $sopra = "<path d='M45 68 Q46 30 80 30 Q114 30 115 68 Q104 44 80 44 Q56 44 45 68Z' fill='$cap'/>";
            break;
        case 3:
            for ($k = 0; $k < 9; $k++) {
                $x = 48 + $k * 8;
                $y = 40 - (int)(14 * sin(M_PI * $k / 8));
                $sopra .= "<circle cx='$x' cy='$y' r='11' fill='$cap'/>";
            }
            break;
        case 4:
            $sopra = "<path d='M47 62 Q48 32 80 32 Q112 32 113 62 Q104 44 80 42 Q56 44 47 62Z' fill='$cap' opacity='.55'/>";
            break;
    }

    $viso = "<ellipse cx='80' cy='74' rx='33' ry='39' fill='$pelle'/>"
        . "<circle cx='47' cy='76' r='6' fill='$pelle'/><circle cx='113' cy='76' r='6' fill='$pelle'/>";
    $occhi = "<circle cx='67' cy='74' r='3.6' fill='#222'/><circle cx='93' cy='74' r='3.6' fill='#222'/>"
        . "<path d='M60 65 Q67 61 73 65 M87 65 Q93 61 100 65' stroke='$cap' stroke-width='2.6' fill='none' stroke-linecap='round'/>";
    $bocca = "<path d='M70 94 Q80 102 90 94' stroke='#8a3b2c' stroke-width='3' fill='none' stroke-linecap='round'/>";
    $extra = '';
    if ($barba) {
        $extra .= "<path d='M50 84 Q52 118 80 120 Q108 118 110 84 Q104 104 80 106 Q56 104 50 84Z' fill='$cap' opacity='.85'/>";
    }
    if ($occhiali) {
        $extra .= "<g stroke='#222' stroke-width='2.4' fill='none'><circle cx='67' cy='74' r='10'/><circle cx='93' cy='74' r='10'/><path d='M77 74 H83'/></g>";
    }

    $svg = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 160 160' width='160' height='160'>"
        . "<rect width='160' height='160' fill='$bg'/>"
        . $dietro
        . "<path d='M22 160 Q24 122 80 118 Q136 122 138 160Z' fill='$maglia'/>"
        . "<rect x='70' y='104' width='20' height='18' fill='$pelle'/>"
        . $viso . $sopra . $occhi . $bocca . $extra
        . "</svg>\n";

    file_put_contents(sprintf('%s/u%02d.svg', $dir, $i), $svg);
}
echo "[facce] $n ritratti inventati in img/utenti/\n";
