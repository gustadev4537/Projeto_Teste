<?php
require 'seguranca.php';
iniciarSessaoSegura();
date_default_timezone_set('America/Sao_Paulo');
require 'conexao.php';
require 'nutrientes.php';

// Só entra quem fez login
if (!isset($_SESSION['id_Tutor'])) {
    header('Location: Login.php');
    exit;
}
$id_tutor = (int)$_SESSION['id_Tutor'];

function e($texto) { return htmlspecialchars((string)$texto, ENT_QUOTES, 'UTF-8'); }
function num($v, $casas = 2) { return number_format((float)$v, $casas, ',', '.'); }

// Tutelados deste tutor
$stmt = $pdo->prepare("
    SELECT t.id_Tutelado, t.nome FROM Tutelado t
    JOIN Tutela tl ON tl.id_Tutelado = t.id_Tutelado
    WHERE tl.id_Tutor = ? ORDER BY t.nome
");
$stmt->execute([$id_tutor]);
$tutelados = $stmt->fetchAll(PDO::FETCH_ASSOC);
$ids_permitidos = array_map('intval', array_column($tutelados, 'id_Tutelado'));

if (!$ids_permitidos) {
    header('Location: principal.php'); // tutor sem nenhum tutelado
    exit;
}

$id_tutelado = (int)($_GET['id_tutelado'] ?? $ids_permitidos[0]);
if (!in_array($id_tutelado, $ids_permitidos, true)) {
    header('Location: principal.php');
    exit;
}

// ---------------------------------------------------------------
// Configurações
// ---------------------------------------------------------------
$REACAO_ACEITA  = 'Aceitou';
$REACAO_PARCIAL = 'Parcial';
$REACAO_RECUSA  = 'Recusa';
$FATOR_PARCIAL  = 0.5;   // quanto de uma refeição "Parcial" conta como consumida
$DIAS_PADROES   = 90;    // janela usada para descobrir aversões e preferências

$PERIODOS = [
    'hoje'   => ['Hoje', 1],
    'semana' => ['Últimos 7 dias', 7],
    'mes'    => ['Últimos 30 dias', 30],
];
$periodo = $_GET['periodo'] ?? 'semana';
if (!isset($PERIODOS[$periodo])) {
    $periodo = 'semana';
}
[$rotulo_periodo, $dias_periodo] = $PERIODOS[$periodo];
$fim            = date('Y-m-d');
$inicio         = date('Y-m-d', strtotime('-' . ($dias_periodo - 1) . ' days'));
$inicio_padroes = date('Y-m-d', strtotime('-' . ($DIAS_PADROES - 1) . ' days'));
$modo_dia       = ($periodo === 'hoje');

$nutrientes = nutrientes();
$grupos = array_values(array_unique(array_column($nutrientes, 'grupo')));

$ATRIBUTOS = [
    'textura'     => 'Textura',
    'sabor'       => 'Sabor',
    'cor'         => 'Cor',
    'aroma'       => 'Aroma',
    'temperatura' => 'Temperatura',
];
// Motivo marcado no registro -> coluna do alimento
$MOTIVO_PARA_ATRIBUTO = [
    'Textura' => 'textura', 'Sabor' => 'sabor', 'Cor' => 'cor',
    'Aroma' => 'aroma', 'Temperatura' => 'temperatura',
];

// ---------------------------------------------------------------
// Funções
// ---------------------------------------------------------------
function statusNutriente($pct, $modo_dia) {
    if ($pct >= 100) return ['ok', 'Dentro da referência'];
    if ($modo_dia)   return ['info', 'Abaixo da referência hoje'];
    if ($pct >= 70)  return ['atencao', 'Atenção: abaixo da referência'];
    return ['lacuna', 'Possível lacuna'];
}
function statusLimite($pct, $modo_dia) {
    if ($pct <= 100) return ['ok', 'Dentro do limite'];
    return $modo_dia ? ['info', 'Acima do limite hoje'] : ['atencao', 'Acima do limite recomendado'];
}
function estiloStatus($s) {
    switch ($s) {
        case 'ok':      return 'color:#2e7d32;';
        case 'info':    return 'color:#1565c0;';
        case 'atencao': return 'color:#b26a00;';
        case 'lacuna':  return 'color:var(--perigo);';
        default:        return 'color:#555;';
    }
}
function iconeStatus($s) {
    switch ($s) {
        case 'ok':   return '✅ ';
        case 'info': return 'ℹ️ ';
        case 'atencao':
        case 'lacuna': return '⚠️ ';
        default: return '';
    }
}

// Cruza recusas e aceitações com as características dos alimentos
function analisarPadroes(PDO $pdo, $id_tutelado, $inicio, array $atributos, array $mapaMotivo, $rA, $rP, $rR) {
    $MIN_OFERTAS   = 3;  // refeições com a característica
    $MIN_ALIMENTOS = 2;  // alimentos diferentes com a característica

    $stmt = $pdo->prepare("
        SELECT r.reacao, r.motivo_sensorial, a.id_Alimento, a.nome,
               a.textura, a.sabor, a.cor, a.aroma, a.temperatura
        FROM Registro r
        JOIN Alimento a ON a.id_Alimento = r.id_Alimento
        WHERE r.id_Tutelado = ? AND r.data >= ?
    ");
    $stmt->execute([$id_tutelado, $inicio]);
    $linhas = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $N = 0;
    $R = 0.0;
    $porValor = [];
    $porAlimento = [];

    foreach ($linhas as $l) {
        if ($l['reacao'] === $rR)      $w = 1.0;   // peso de rejeição
        elseif ($l['reacao'] === $rP)  $w = 0.5;
        elseif ($l['reacao'] === $rA)  $w = 0.0;
        else continue;

        $N++;
        $R += $w;

        $idA = $l['id_Alimento'];
        if (!isset($porAlimento[$idA])) {
            $porAlimento[$idA] = ['nome' => $l['nome'], 'n' => 0, 'r' => 0.0];
        }
        $porAlimento[$idA]['n']++;
        $porAlimento[$idA]['r'] += $w;

        foreach ($atributos as $col => $rotulo) {
            $v = trim((string)$l[$col]);
            if ($v === '') continue;
            if (!isset($porValor[$col][$v])) {
                $porValor[$col][$v] = ['n' => 0, 'r' => 0.0, 'alim' => [], 'conf' => 0];
            }
            $porValor[$col][$v]['n']++;
            $porValor[$col][$v]['r'] += $w;
            $porValor[$col][$v]['alim'][$idA] = true;
            // Motivo marcado pelo cuidador que aponta para este atributo
            if ($w > 0 && ($mapaMotivo[(string)$l['motivo_sensorial']] ?? null) === $col) {
                $porValor[$col][$v]['conf']++;
            }
        }
    }

    $aversoes = [];
    $preferencias = [];
    foreach ($porValor as $col => $valores) {
        foreach ($valores as $v => $d) {
            $v = (string)$v;
            $fora = $N - $d['n'];
            if ($d['n'] < $MIN_OFERTAS || count($d['alim']) < $MIN_ALIMENTOS || $fora <= 0) continue;

            $recCom = $d['r'] / $d['n'];                 // taxa de rejeição com a característica
            $recSem = ($R - $d['r']) / $fora;            // taxa de rejeição nas demais
            $ids = array_keys($d['alim']);
            sort($ids);

            $item = [
                'rotulo'    => $atributos[$col] . ': ' . $v,
                'itens'     => [['col' => $col, 'valor' => $v]],
                'rec_com'   => $recCom,
                'rec_sem'   => $recSem,
                'n'         => $d['n'],
                'alimentos' => count($ids),
                'conf'      => $d['conf'],
                'chave'     => implode(',', $ids),
            ];

            if ($recCom >= 0.5 && ($recCom - $recSem) >= 0.25) {
                $aversoes[] = $item;
            } elseif ((1 - $recCom) >= 0.7 && ($recSem - $recCom) >= 0.2) {
                $preferencias[] = $item;
            }
        }
    }

    // Junta características que aparecem sempre nos mesmos alimentos (não dá para separar o efeito)
    $agrupar = function (array $itens, $chaveOrdem) {
        $g = [];
        foreach ($itens as $i) {
            $k = $i['chave'];
            if (!isset($g[$k])) {
                $g[$k] = $i;
            } else {
                $g[$k]['rotulo'] .= ' + ' . $i['rotulo'];
                $g[$k]['itens'][] = $i['itens'][0];
                $g[$k]['conf'] += $i['conf'];
            }
        }
        $g = array_values($g);
        usort($g, function ($a, $b) use ($chaveOrdem) {
            $va = $chaveOrdem === 'aceitacao' ? 1 - $a['rec_com'] : $a['rec_com'];
            $vb = $chaveOrdem === 'aceitacao' ? 1 - $b['rec_com'] : $b['rec_com'];
            return $vb <=> $va;
        });
        return $g;
    };

    $alimentos = array_values($porAlimento);
    usort($alimentos, function ($a, $b) {
        return ($b['r'] / $b['n']) <=> ($a['r'] / $a['n']);
    });

    return [
        'total'        => $N,
        'aversoes'     => $agrupar($aversoes, 'rejeicao'),
        'preferencias' => $agrupar($preferencias, 'aceitacao'),
        'alimentos'    => array_slice($alimentos, 0, 8),
    ];
}

// ---------------------------------------------------------------
// 1) Tutelado
// ---------------------------------------------------------------
$stmt = $pdo->prepare("SELECT nome, data_Nascimento, sexo FROM Tutelado WHERE id_Tutelado = ?");
$stmt->execute([$id_tutelado]);
$tutelado = $stmt->fetch(PDO::FETCH_ASSOC);
if (!$tutelado) {
    $tutelado = ['nome' => 'Tutelado não encontrado', 'data_Nascimento' => null, 'sexo' => ''];
}
$idade = null;
if (!empty($tutelado['data_Nascimento'])) {
    $idade = (new DateTime($tutelado['data_Nascimento']))->diff(new DateTime())->y;
}
$ref = referenciaDiaria($idade, $tutelado['sexo']);

// ---------------------------------------------------------------
// 2) Resumo do período
// ---------------------------------------------------------------
$stmt = $pdo->prepare("
    SELECT COUNT(*) AS total,
           COALESCE(SUM(reacao = ?), 0) AS aceitas,
           COALESCE(SUM(reacao = ?), 0) AS parciais,
           COALESCE(SUM(reacao = ?), 0) AS recusas,
           COUNT(DISTINCT data) AS dias
    FROM Registro
    WHERE id_Tutelado = ? AND data BETWEEN ? AND ?
");
$stmt->execute([$REACAO_ACEITA, $REACAO_PARCIAL, $REACAO_RECUSA, $id_tutelado, $inicio, $fim]);
$resumo   = $stmt->fetch(PDO::FETCH_ASSOC);
$total    = (int)$resumo['total'];
$aceitas  = (int)$resumo['aceitas'];
$parciais = (int)$resumo['parciais'];
$dias     = (int)$resumo['dias']; // dias com algum registro (inclui dias só com recusas)
$taxa     = $total > 0 ? round(($aceitas + $parciais * $FATOR_PARCIAL) / $total * 100) : 0;

// ---------------------------------------------------------------
// 3) Ingestão média diária (nutrientes por 100 g x quantidade consumida)
// ---------------------------------------------------------------
$qA = $pdo->quote($REACAO_ACEITA);
$qP = $pdo->quote($REACAO_PARCIAL);
$fator = number_format((float)$FATOR_PARCIAL, 2, '.', '');
$peso_sql = "CASE r.reacao WHEN $qA THEN 1 WHEN $qP THEN $fator ELSE 0 END";

$cols = [];
foreach ($nutrientes as $col => $n) { // $col vem da lista fixa de nutrientes.php
    $cols[] = "COALESCE(SUM(a.$col * r.quantidade_g / 100 * $peso_sql), 0) AS $col";
    $cols[] = "COALESCE(SUM(CASE WHEN a.$col IS NULL THEN 1 ELSE 0 END), 0) AS falta_$col";
}
$sql = "SELECT " . implode(', ', $cols) . ", COUNT(*) AS consumidos
        FROM Registro r
        JOIN Alimento a ON a.id_Alimento = r.id_Alimento
        WHERE r.id_Tutelado = ? AND r.reacao IN ($qA, $qP)
          AND r.data BETWEEN ? AND ?";
$stmt = $pdo->prepare($sql);
$stmt->execute([$id_tutelado, $inicio, $fim]);
$somas = $stmt->fetch(PDO::FETCH_ASSOC);

$consumidos = (int)$somas['consumidos'];
$media = [];
$falta = [];
foreach ($nutrientes as $col => $n) {
    $media[$col] = $dias > 0 ? $somas[$col] / $dias : 0;
    $falta[$col] = (int)$somas["falta_$col"];
}

// Alertas: nutrientes com referência mínima ou limite
$analise = [];
if ($ref !== null && $dias > 0) {
    foreach ($nutrientes as $col => $n) {
        if ($n['tipo'] === 'minimo') {
            $alvo = $ref['minimo'][$col] ?? null;
        } elseif ($n['tipo'] === 'limite') {
            $alvo = $ref['limite'][$col] ?? null;
        } else {
            continue;
        }
        if ($alvo === null || $alvo <= 0) continue;

        $sem_dados  = $consumidos > 0 && $falta[$col] === $consumidos;
        $incompleto = !$sem_dados && $falta[$col] > 0;
        $pct = $sem_dados ? null : $media[$col] / $alvo * 100;

        if ($pct === null) {
            $status = ['semdados', 'Sem dados nos alimentos'];
        } elseif ($n['tipo'] === 'limite') {
            $status = statusLimite($pct, $modo_dia);
        } else {
            $status = statusNutriente($pct, $modo_dia);
        }
        $analise[$col] = [
            'pct' => $pct, 'status' => $status[0], 'texto' => $status[1],
            'incompleto' => $incompleto, 'alvo' => $alvo, 'tipo' => $n['tipo'],
        ];
    }
}

// Distribuição de macronutrientes (% das calorias) comparada à faixa recomendada
$macros = [];
$macros_incompletos = false;
$energia = 4 * $media['carboidrato_g'] + 4 * $media['proteina_g'] + 9 * $media['gordura_g'];
if ($ref !== null && $energia > 0) {
    $kcal_por_g = ['carboidrato_g' => 4, 'proteina_g' => 4, 'gordura_g' => 9];
    $rot_macro  = ['carboidrato_g' => 'Carboidrato', 'proteina_g' => 'Proteína', 'gordura_g' => 'Gordura'];
    foreach ($kcal_por_g as $col => $k) {
        $pct = $media[$col] * $k / $energia * 100;
        [$min, $max] = $ref['amdr'][$col];
        $st = $pct < $min ? 'abaixo' : ($pct > $max ? 'acima' : 'ok');
        $macros[] = ['rotulo' => $rot_macro[$col], 'pct' => $pct, 'min' => $min, 'max' => $max, 'status' => $st];
        if ($falta[$col] > 0) $macros_incompletos = true;
    }
}

// Nutrientes com dados faltando nos alimentos consumidos
$incompletos = [];
foreach ($nutrientes as $col => $n) {
    if ($consumidos > 0 && $falta[$col] > 0) {
        $incompletos[] = $n['rotulo'];
    }
}

// ---------------------------------------------------------------
// 4) Aversões e preferências (cruzamento de dados)
// ---------------------------------------------------------------
$padroes = analisarPadroes($pdo, $id_tutelado, $inicio_padroes, $ATRIBUTOS, $MOTIVO_PARA_ATRIBUTO,
                           $REACAO_ACEITA, $REACAO_PARCIAL, $REACAO_RECUSA);

// ---------------------------------------------------------------
// 5) Sugestões: combinam com o que aceita, evitam aversões e ajudam nas lacunas
// ---------------------------------------------------------------
$attrs_aversao = [];
$attrs_pref = [];
foreach ($padroes['aversoes'] as $g)     foreach ($g['itens'] as $it) $attrs_aversao[] = $it;
foreach ($padroes['preferencias'] as $g) foreach ($g['itens'] as $it) $attrs_pref[] = $it;

$cols_lacuna = [];
if (!$modo_dia) {
    foreach ($analise as $col => $a) {
        if ($a['tipo'] === 'minimo' && $a['pct'] !== null && $a['pct'] < 100) $cols_lacuna[] = $col;
    }
}

$stmt = $pdo->prepare("
    SELECT * FROM Alimento
    WHERE (id_Tutor = ? OR is_shared = 1)
      AND id_Alimento NOT IN (SELECT id_Alimento FROM Registro WHERE id_Tutelado = ?)
");
$stmt->execute([$id_tutor, $id_tutelado]);
$candidatos = $stmt->fetchAll(PDO::FETCH_ASSOC);

$sugestoes = [];
foreach ($candidatos as $f) {
    $evitar = false;
    foreach ($attrs_aversao as $it) {
        if (($f[$it['col']] ?? null) === $it['valor']) { $evitar = true; break; }
    }
    if ($evitar) continue;

    $combina = [];
    foreach ($attrs_pref as $it) {
        if (($f[$it['col']] ?? null) === $it['valor']) $combina[] = $it['valor'];
    }
    $ajuda = [];
    foreach ($cols_lacuna as $col) {
        $alvo = $analise[$col]['alvo'];
        if ($f[$col] !== null && $alvo > 0 && $f[$col] >= 0.15 * $alvo) {
            $ajuda[] = $nutrientes[$col]['rotulo'];
        }
    }
    $score = 2 * count($combina) + count($ajuda);
    if ($score === 0) continue;

    $sugestoes[] = [
        'nome' => $f['nome'], 'combina' => $combina, 'ajuda' => $ajuda,
        'atributos' => array_filter([$f['textura'], $f['sabor'], $f['cor'], $f['aroma']]),
        'score' => $score,
    ];
}
usort($sugestoes, function ($a, $b) { return $b['score'] <=> $a['score']; });
$sugestoes = array_slice($sugestoes, 0, 4);
?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Relatório Técnico - NutriTea</title>
    <link rel="stylesheet" href="css/style.css">
    <style>
      .rolagem { overflow-x: auto; }
      @media print {
        header, .no-print { display: none !important; }
        .main-container { width: 100%; max-width: 100%; margin: 0; }
      }
    </style>
</head>
<body>
  <header class="no-print">
    <div class="header-title">NutriTea</div>
    <a href="principal.php?id_tutelado=<?= $id_tutelado ?>" style="color:white; text-decoration:none;">Voltar</a>
  </header>

  <div class="main-container">
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:15px;" class="no-print">
        <h2 class="section-title" style="margin:0;">Relatório Sensorial e Nutricional</h2>
        <button class="btn-action" onclick="window.print()" style="width:auto; padding:8px 15px;">Exportar PDF</button>
    </div>

    <form method="GET" action="relatorios.php" class="no-print" style="margin-bottom:15px;">
        <div class="grid-2">
            <?php if (count($tutelados) > 1): ?>
                <select name="id_tutelado" onchange="this.form.submit()">
                    <?php foreach ($tutelados as $t): ?>
                        <option value="<?= (int)$t['id_Tutelado'] ?>" <?= (int)$t['id_Tutelado'] === $id_tutelado ? 'selected' : '' ?>>
                            <?= e($t['nome']) ?>
                        </option>
                    <?php endforeach; ?>
                </select>
            <?php else: ?>
                <input type="hidden" name="id_tutelado" value="<?= $id_tutelado ?>">
            <?php endif; ?>
            <select name="periodo" onchange="this.form.submit()">
                <?php foreach ($PERIODOS as $chave => $p): ?>
                    <option value="<?= e($chave) ?>" <?= $chave === $periodo ? 'selected' : '' ?>><?= e($p[0]) ?></option>
                <?php endforeach; ?>
            </select>
        </div>
    </form>

    <div class="disclaimer-banner">
       <strong>Relatório Técnico para Consulta Profissional:</strong> Este documento compila o histórico informado pelo cuidador. Não possui caráter prescritivo e destina-se ao apoio em consultas com Nutricionistas e Médicos.
    </div>

    <div class="card">
        <h2>Resumo do Período (<?= e($rotulo_periodo) ?>)</h2>
        <p><strong>Tutelado:</strong> <?= e($tutelado['nome']) ?></p>
        <p><strong>Período:</strong> <?= date('d/m/Y', strtotime($inicio)) ?><?= $inicio !== $fim ? ' a ' . date('d/m/Y', strtotime($fim)) : '' ?></p>
        <p><strong>Total de Refeições Registradas:</strong> <?= $total ?></p>
        <p><strong>Taxa de Aceitação:</strong> <?= $taxa ?>%</p>
        <p><strong>Dias com registro:</strong> <?= $dias ?> de <?= $dias_periodo ?></p>
        <?php if (!$modo_dia && $dias_periodo > 1 && $dias > 0 && $dias / $dias_periodo < 0.5): ?>
            <p style="font-size:0.85rem; color:#b26a00;">
                Há registros em menos da metade dos dias do período. As médias podem não representar a rotina real.
            </p>
        <?php endif; ?>
    </div>

    <div class="card">
        <h2>Ingestão Média Diária Estimada</h2>
        <?php if ($dias === 0): ?>
            <p style="font-size:0.9rem; color:#555;">Sem refeições registradas no período.</p>
        <?php else: ?>
            <p style="font-size:0.9rem; color:#555; margin-bottom:10px;">
                Média dos <?= $dias ?> dia(s) com registro, considerando os alimentos aceitos (refeições parciais contam <?= round($FATOR_PARCIAL * 100) ?>%).
            </p>
            <div class="rolagem">
            <table>
                <thead><tr><th>Nutriente</th><th>Média por dia</th></tr></thead>
                <tbody>
                <?php foreach ($grupos as $g): ?>
                    <tr><td colspan="2" style="background:#e8f1f6; font-weight:bold;"><?= e($g) ?></td></tr>
                    <?php foreach ($nutrientes as $col => $n): if ($n['grupo'] !== $g) continue; ?>
                        <tr>
                            <td><?= e($n['rotulo']) ?><?= $falta[$col] > 0 && $consumidos > 0 ? ' *' : '' ?></td>
                            <td><?= num($media[$col]) ?> <?= e($n['un']) ?></td>
                        </tr>
                    <?php endforeach; ?>
                <?php endforeach; ?>
                </tbody>
            </table>
            </div>
            <?php if ($incompletos): ?>
                <p style="font-size:0.8rem; color:#b26a00; margin-top:8px;">
                    * Alguns alimentos aceitos não têm dados de: <?= e(implode(', ', $incompletos)) ?>.
                    Esses valores podem estar subestimados.
                </p>
            <?php endif; ?>
        <?php endif; ?>
    </div>

    <div class="card">
        <h2>Alertas de Lacunas Nutricionais</h2>

        <?php if ($ref === null): ?>
            <p style="font-size:0.9rem;">
                Cadastre a data de nascimento do tutelado (a partir de 1 ano) para comparar com os valores de referência.
            </p>
        <?php elseif ($dias === 0): ?>
            <p style="font-size:0.9rem;">Dados insuficientes: não há refeições registradas no período.</p>
        <?php else: ?>
            <?php if ($modo_dia): ?>
                <p style="font-size:0.85rem; color:#1565c0; margin-bottom:10px;">
                    Um único dia não indica carência: o que importa é a média de vários dias.
                    Para alertas, use "Últimos 7 dias" ou "Últimos 30 dias".
                </p>
            <?php else: ?>
                <p style="font-size:0.9rem; color:#555; margin-bottom:10px;">
                    Média diária do período comparada à referência para a idade e o sexo informados.
                </p>
            <?php endif; ?>

            <div class="rolagem">
            <table>
                <thead>
                    <tr><th>Nutriente</th><th>Média/dia</th><th>Referência</th><th>%</th><th>Situação</th></tr>
                </thead>
                <tbody>
                <?php foreach ($analise as $col => $a): $n = $nutrientes[$col]; ?>
                    <tr>
                        <td><?= e($n['rotulo']) ?></td>
                        <td><?= num($media[$col]) ?> <?= e($n['un']) ?></td>
                        <td><?= $a['tipo'] === 'limite' ? 'até ' : 'mín. ' ?><?= num($a['alvo']) ?> <?= e($n['un']) ?></td>
                        <td><?= $a['pct'] === null ? '—' : round($a['pct']) . '%' ?></td>
                        <td style="<?= estiloStatus($a['status']) ?> font-weight:bold;">
                            <?= iconeStatus($a['status']) . e($a['texto']) ?><?= $a['incompleto'] ? ' (dados incompletos)' : '' ?>
                        </td>
                    </tr>
                <?php endforeach; ?>
                </tbody>
            </table>
            </div>
            <p style="font-size:0.8rem; color:#777; margin-top:8px;">
                Abaixo de 70% da referência é sinalizado como possível lacuna, e entre 70% e 100% como atenção.
                O sódio é avaliado como limite máximo. Alimentos sem dado de um nutriente contam como zero,
                o que pode gerar falsos alertas. O relatório considera só o que foi registrado como alimento:
                a vitamina D, por exemplo, também vem da exposição ao sol.
            </p>
        <?php endif; ?>
    </div>

    <div class="card">
        <h2>Distribuição de Macronutrientes</h2>
        <?php if (!$macros): ?>
            <p style="font-size:0.9rem; color:#555;">Sem dados suficientes para calcular a distribuição de calorias.</p>
        <?php else: ?>
            <p style="font-size:0.9rem; color:#555; margin-bottom:10px;">
                Percentual das calorias vindo de cada macronutriente, comparado à faixa recomendada para a idade.
            </p>
            <div class="rolagem">
            <table>
                <thead><tr><th>Macronutriente</th><th>% das calorias</th><th>Faixa recomendada</th><th>Situação</th></tr></thead>
                <tbody>
                <?php foreach ($macros as $m):
                    $st = $m['status'] === 'ok' ? 'ok' : 'atencao';
                    $txt = $m['status'] === 'ok' ? 'Dentro da faixa' : ($m['status'] === 'abaixo' ? 'Abaixo da faixa' : 'Acima da faixa');
                ?>
                    <tr>
                        <td><?= e($m['rotulo']) ?></td>
                        <td><?= round($m['pct']) ?>%</td>
                        <td><?= $m['min'] ?>% a <?= $m['max'] ?>%</td>
                        <td style="<?= estiloStatus($st) ?> font-weight:bold;"><?= iconeStatus($st) . e($txt) ?></td>
                    </tr>
                <?php endforeach; ?>
                </tbody>
            </table>
            </div>
            <?php if ($macros_incompletos): ?>
                <p style="font-size:0.8rem; color:#b26a00; margin-top:8px;">
                    Há alimentos sem dados de algum macronutriente, então esta distribuição pode estar distorcida.
                </p>
            <?php endif; ?>
            <p style="font-size:0.8rem; color:#777; margin-top:8px;">
                A necessidade total de calorias depende de peso, altura e atividade, e deve ser definida por um(a) profissional.
            </p>
        <?php endif; ?>
    </div>

    <div class="card">
        <h2>Mapeamento de Aversões Sensoriais</h2>

        <?php if ($padroes['total'] < 6): ?>
            <p style="font-size:0.9rem; color:#555;">
                Ainda há poucos registros (<?= (int)$padroes['total'] ?>) para identificar padrões com segurança.
                Continue registrando as refeições, com alimentos variados.
            </p>
        <?php else: ?>
            <p style="font-size:0.9rem; color:#555; margin-bottom:10px;">
                Análise dos últimos <?= $DIAS_PADROES ?> dias: compara a taxa de recusa nos alimentos que têm cada característica
                com a taxa nos demais (mínimo de 3 refeições e 2 alimentos diferentes por característica).
            </p>

            <h3 style="font-size:1rem;">O que provavelmente causa recusa</h3>
            <div class="rolagem">
            <table>
                <thead>
                    <tr><th>Característica</th><th>Recusa com ela</th><th>Recusa nas demais</th><th>Base</th><th>Confirmado pelo cuidador</th></tr>
                </thead>
                <tbody>
                <?php foreach ($padroes['aversoes'] as $g): ?>
                    <tr>
                        <td><?= e($g['rotulo']) ?></td>
                        <td><?= round($g['rec_com'] * 100) ?>%</td>
                        <td><?= round($g['rec_sem'] * 100) ?>%</td>
                        <td><?= $g['n'] ?> refeições, <?= $g['alimentos'] ?> alimentos</td>
                        <td><?= $g['conf'] > 0 ? 'Sim (' . $g['conf'] . ')' : '—' ?></td>
                    </tr>
                <?php endforeach; ?>
                <?php if (!$padroes['aversoes']): ?>
                    <tr><td colspan="5">Nenhum padrão de aversão identificado.</td></tr>
                <?php endif; ?>
                </tbody>
            </table>
            </div>

            <h3 style="font-size:1rem; margin-top:15px;">O que provavelmente leva à aceitação</h3>
            <div class="rolagem">
            <table>
                <thead>
                    <tr><th>Característica</th><th>Aceitação com ela</th><th>Aceitação nas demais</th><th>Base</th></tr>
                </thead>
                <tbody>
                <?php foreach ($padroes['preferencias'] as $g): ?>
                    <tr>
                        <td><?= e($g['rotulo']) ?></td>
                        <td><?= round((1 - $g['rec_com']) * 100) ?>%</td>
                        <td><?= round((1 - $g['rec_sem']) * 100) ?>%</td>
                        <td><?= $g['n'] ?> refeições, <?= $g['alimentos'] ?> alimentos</td>
                    </tr>
                <?php endforeach; ?>
                <?php if (!$padroes['preferencias']): ?>
                    <tr><td colspan="4">Nenhum padrão de preferência identificado.</td></tr>
                <?php endif; ?>
                </tbody>
            </table>
            </div>

            <p style="font-size:0.8rem; color:#777; margin-top:10px;">
                Quando aparecem características juntas (ex.: "Cor: Verde + Aroma: Forte"), elas surgem sempre nos mesmos alimentos
                e o sistema não consegue separar qual pesa mais. São padrões estatísticos, não causas confirmadas.
            </p>

            <?php if ($padroes['alimentos']): ?>
                <h3 style="font-size:1rem; margin-top:15px;">Resumo por alimento</h3>
                <div class="rolagem">
                <table>
                    <thead><tr><th>Alimento</th><th>Vezes oferecido</th><th>Aceitação</th></tr></thead>
                    <tbody>
                    <?php foreach ($padroes['alimentos'] as $al): ?>
                        <tr>
                            <td><?= e($al['nome']) ?></td>
                            <td><?= (int)$al['n'] ?></td>
                            <td><?= round((1 - $al['r'] / $al['n']) * 100) ?>%</td>
                        </tr>
                    <?php endforeach; ?>
                    </tbody>
                </table>
                </div>
            <?php endif; ?>
        <?php endif; ?>
    </div>

    <div class="card">
        <h2>Sugestões de Alimentos por Proximidade Sensorial</h2>
        <?php if ($padroes['total'] < 6): ?>
            <p style="font-size:0.9rem; color:#555;">Ainda não há registros suficientes para gerar sugestões.</p>
        <?php else: ?>
            <p style="font-size:0.9rem; color:#555; margin-bottom:10px;">
                Alimentos cadastrados e ainda não oferecidos, que não têm as características de aversão e combinam com o que é aceito
                <?= $cols_lacuna ? 'ou ajudam nas lacunas encontradas' : '' ?>.
            </p>
            <ul>
            <?php foreach ($sugestoes as $s): ?>
                <li style="margin-bottom:8px;">
                    <strong><?= e($s['nome']) ?></strong>
                    <?php if ($s['atributos']): ?>(<?= e(implode(', ', $s['atributos'])) ?>)<?php endif; ?>
                    <?php if ($s['combina']): ?><br><span style="font-size:0.85rem;">Combina com o que já aceita: <?= e(implode(', ', $s['combina'])) ?></span><?php endif; ?>
                    <?php if ($s['ajuda']): ?><br><span style="font-size:0.85rem;">Pode ajudar com: <?= e(implode(', ', $s['ajuda'])) ?></span><?php endif; ?>
                </li>
            <?php endforeach; ?>
            <?php if (!$sugestoes): ?>
                <li>Nenhum alimento novo cadastrado se encaixa nos padrões encontrados.</li>
            <?php endif; ?>
            </ul>
        <?php endif; ?>
    </div>
  </div>
  <script src="js/acessibilidade.js"></script>
</body>
</html>