<?php
// medidas.php: conversão de medidas caseiras para gramas.
const COLHER_SOPA_ML = 15;  // 1 colher de sopa = 15 ml
const XICARA_ML      = 240; // 1 xícara de chá = 240 ml

function unidadesMedida() {
    return [
        'g'           => 'g (gramas)',
        'ml'          => 'ml (mililitros)',
        'colher_sopa' => 'colher(es) de sopa',
        'xicara'      => 'xícara(s) de chá',
    ];
}

// Gramas em 1 unidade de cada medida, para este alimento (null = medida indisponível)
function fatoresAlimento(array $a) {
    $dens = (isset($a['densidade_g_ml']) && $a['densidade_g_ml'] !== null) ? (float)$a['densidade_g_ml'] : null;

    $colher = (isset($a['g_colher_sopa']) && $a['g_colher_sopa'] !== null)
        ? (float)$a['g_colher_sopa']
        : ($dens !== null ? $dens * COLHER_SOPA_ML : null);

    $xicara = (isset($a['g_xicara']) && $a['g_xicara'] !== null)
        ? (float)$a['g_xicara']
        : ($dens !== null ? $dens * XICARA_ML : null);

    return ['g' => 1.0, 'ml' => $dens, 'colher_sopa' => $colher, 'xicara' => $xicara];
}

// Converte a quantidade informada para gramas (null se a medida não existir para o alimento)
function paraGramas(array $alimento, $unidade, $quantidade) {
    $f = fatoresAlimento($alimento);
    if (!array_key_exists($unidade, $f) || $f[$unidade] === null) {
        return null;
    }
    return $quantidade * $f[$unidade];
}