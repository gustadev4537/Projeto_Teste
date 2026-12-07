<?php
// nutrientes.php: lista única de nutrientes e valores de referência.
// Para acrescentar um nutriente: crie a coluna em Alimento e AlimentoReferencia
// e inclua uma linha em nutrientes() e nos valores de referenciaDiaria().
//
// tipo: 'info'   = só mostra o valor (sem referência diária)
//       'faixa'  = avaliado pela % das calorias (carboidrato e gordura)
//       'minimo' = precisa atingir a referência diária
//       'limite' = não deve passar da referência diária (sódio)

function nutrientes() {
    return [
        'kcal'            => ['rotulo' => 'Calorias',        'un' => 'kcal', 'grupo' => 'Macronutrientes', 'tipo' => 'info'],
        'proteina_g'      => ['rotulo' => 'Proteína',        'un' => 'g',    'grupo' => 'Macronutrientes', 'tipo' => 'minimo'],
        'carboidrato_g'   => ['rotulo' => 'Carboidrato',     'un' => 'g',    'grupo' => 'Macronutrientes', 'tipo' => 'faixa'],
        'gordura_g'       => ['rotulo' => 'Gordura',         'un' => 'g',    'grupo' => 'Macronutrientes', 'tipo' => 'faixa'],
        'fibra_g'         => ['rotulo' => 'Fibra',           'un' => 'g',    'grupo' => 'Macronutrientes', 'tipo' => 'minimo'],
        'calcio_mg'       => ['rotulo' => 'Cálcio',          'un' => 'mg',   'grupo' => 'Minerais',        'tipo' => 'minimo'],
        'ferro_mg'        => ['rotulo' => 'Ferro',           'un' => 'mg',   'grupo' => 'Minerais',        'tipo' => 'minimo'],
        'magnesio_mg'     => ['rotulo' => 'Magnésio',        'un' => 'mg',   'grupo' => 'Minerais',        'tipo' => 'minimo'],
        'sodio_mg'        => ['rotulo' => 'Sódio',           'un' => 'mg',   'grupo' => 'Minerais',        'tipo' => 'limite'],
        'zinco_mg'        => ['rotulo' => 'Zinco',           'un' => 'mg',   'grupo' => 'Minerais',        'tipo' => 'minimo'],
        'vitamina_a_mcg'  => ['rotulo' => 'Vitamina A',      'un' => 'mcg',  'grupo' => 'Vitaminas',       'tipo' => 'minimo'],
        'vitamina_b9_mcg' => ['rotulo' => 'Vitamina B9 (folato)', 'un' => 'mcg', 'grupo' => 'Vitaminas',   'tipo' => 'minimo'],
        'vitamina_b12'    => ['rotulo' => 'Vitamina B12',    'un' => 'mcg',  'grupo' => 'Vitaminas',       'tipo' => 'minimo'],
        'vitamina_c_mg'   => ['rotulo' => 'Vitamina C',      'un' => 'mg',   'grupo' => 'Vitaminas',       'tipo' => 'minimo'],
        'vitamina_d_mcg'  => ['rotulo' => 'Vitamina D',      'un' => 'mcg',  'grupo' => 'Vitaminas',       'tipo' => 'minimo'],
    ];
}

// Referências diárias aproximadas (DRIs) por idade e sexo.
// Devem ser validadas por um(a) nutricionista antes de qualquer uso real.
function referenciaDiaria($idade, $sexo) {
    if ($idade === null || $idade < 1) return null;

    $s = strtolower(substr(trim((string)$sexo), 0, 1));
    $p = function ($m, $f) use ($s) {
        if ($s === 'f') return $f;
        if ($s === 'm') return $m;
        return ($m + $f) / 2; // sexo não identificado: média das duas referências
    };

    if ($idade <= 3) {
        $min = ['proteina_g' => 13, 'fibra_g' => 19, 'calcio_mg' => 700, 'ferro_mg' => 7, 'magnesio_mg' => 80,
                'zinco_mg' => 3, 'vitamina_a_mcg' => 300, 'vitamina_b9_mcg' => 150, 'vitamina_b12' => 0.9,
                'vitamina_c_mg' => 15, 'vitamina_d_mcg' => 15];
        $lim = ['sodio_mg' => 1200];
        $amdr = ['carboidrato_g' => [45, 65], 'gordura_g' => [30, 40], 'proteina_g' => [5, 20]];
    } elseif ($idade <= 8) {
        $min = ['proteina_g' => 19, 'fibra_g' => 25, 'calcio_mg' => 1000, 'ferro_mg' => 10, 'magnesio_mg' => 130,
                'zinco_mg' => 5, 'vitamina_a_mcg' => 400, 'vitamina_b9_mcg' => 200, 'vitamina_b12' => 1.2,
                'vitamina_c_mg' => 25, 'vitamina_d_mcg' => 15];
        $lim = ['sodio_mg' => 1500];
        $amdr = ['carboidrato_g' => [45, 65], 'gordura_g' => [25, 35], 'proteina_g' => [10, 30]];
    } elseif ($idade <= 13) {
        $min = ['proteina_g' => 34, 'fibra_g' => $p(31, 26), 'calcio_mg' => 1300, 'ferro_mg' => 8, 'magnesio_mg' => 240,
                'zinco_mg' => 8, 'vitamina_a_mcg' => 600, 'vitamina_b9_mcg' => 300, 'vitamina_b12' => 1.8,
                'vitamina_c_mg' => 45, 'vitamina_d_mcg' => 15];
        $lim = ['sodio_mg' => 1800];
        $amdr = ['carboidrato_g' => [45, 65], 'gordura_g' => [25, 35], 'proteina_g' => [10, 30]];
    } elseif ($idade <= 18) {
        $min = ['proteina_g' => $p(52, 46), 'fibra_g' => $p(38, 26), 'calcio_mg' => 1300, 'ferro_mg' => $p(11, 15),
                'magnesio_mg' => $p(410, 360), 'zinco_mg' => $p(11, 9), 'vitamina_a_mcg' => $p(900, 700),
                'vitamina_b9_mcg' => 400, 'vitamina_b12' => 2.4, 'vitamina_c_mg' => $p(75, 65), 'vitamina_d_mcg' => 15];
        $lim = ['sodio_mg' => 2300];
        $amdr = ['carboidrato_g' => [45, 65], 'gordura_g' => [25, 35], 'proteina_g' => [10, 30]];
    } elseif ($idade <= 50) {
        $min = ['proteina_g' => $p(56, 46), 'fibra_g' => $p(38, 25), 'calcio_mg' => 1000, 'ferro_mg' => $p(8, 18),
                'magnesio_mg' => $idade <= 30 ? $p(400, 310) : $p(420, 320), 'zinco_mg' => $p(11, 8),
                'vitamina_a_mcg' => $p(900, 700), 'vitamina_b9_mcg' => 400, 'vitamina_b12' => 2.4,
                'vitamina_c_mg' => $p(90, 75), 'vitamina_d_mcg' => 15];
        $lim = ['sodio_mg' => 2300];
        $amdr = ['carboidrato_g' => [45, 65], 'gordura_g' => [20, 35], 'proteina_g' => [10, 35]];
    } else {
        $min = ['proteina_g' => $p(56, 46), 'fibra_g' => $p(30, 21), 'calcio_mg' => $p(1000, 1200), 'ferro_mg' => 8,
                'magnesio_mg' => $p(420, 320), 'zinco_mg' => $p(11, 8), 'vitamina_a_mcg' => $p(900, 700),
                'vitamina_b9_mcg' => 400, 'vitamina_b12' => 2.4, 'vitamina_c_mg' => $p(90, 75),
                'vitamina_d_mcg' => $idade <= 70 ? 15 : 20];
        $lim = ['sodio_mg' => 2300];
        $amdr = ['carboidrato_g' => [45, 65], 'gordura_g' => [20, 35], 'proteina_g' => [10, 35]];
    }

    return ['minimo' => $min, 'limite' => $lim, 'amdr' => $amdr];
}