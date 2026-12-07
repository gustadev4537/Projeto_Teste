<?php
// sugestoes.php: sugere alimentos ainda não oferecidos, com base nos registros do tutelado.
require_once __DIR__ . '/nutrientes.php';

function sugestoesParaTutelado(PDO $pdo, $id_tutelado, $id_tutor, $limite = 4) {
    $id_tutelado = (int)$id_tutelado;
    $id_tutor = (int)$id_tutor;

    $ACEITA = 'Aceitou';
    $PARCIAL = 'Parcial';
    $RECUSA = 'Recusa';
    $FATOR_PARCIAL = 0.5;
    $DIAS_PADROES = 90;   // janela para descobrir aversões e preferências
    $DIAS_MEDIA = 7;      // janela para a ingestão média (lacunas)
    $MIN_REGISTROS = 6;
    $MIN_OFERTAS = 3;     // refeições com a característica
    $MIN_ALIMENTOS = 2;   // alimentos diferentes com a característica
    $atributos = ['textura', 'sabor', 'cor', 'aroma', 'temperatura'];

    if ($id_tutelado <= 0 || $id_tutor <= 0) {
        return ['dados_suficientes' => false, 'total' => 0, 'itens' => []];
    }

    // 1) Padrões de aversão e preferência
    $inicio = date('Y-m-d', strtotime('-' . ($DIAS_PADROES - 1) . ' days'));
    $stmt = $pdo->prepare("
        SELECT r.reacao, a.id_Alimento, a.textura, a.sabor, a.cor, a.aroma, a.temperatura
        FROM Registro r
        JOIN Alimento a ON a.id_Alimento = r.id_Alimento
        WHERE r.id_Tutelado = ? AND r.data >= ?
    ");
    $stmt->execute([$id_tutelado, $inicio]);

    $N = 0;
    $R = 0.0;
    $porValor = [];
    foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $l) {
        if ($l['reacao'] === $RECUSA)        $w = 1.0;
        elseif ($l['reacao'] === $PARCIAL)   $w = 0.5;
        elseif ($l['reacao'] === $ACEITA)    $w = 0.0;
        else continue;

        $N++;
        $R += $w;
        foreach ($atributos as $col) {
            $v = trim((string)$l[$col]);
            if ($v === '') continue;
            if (!isset($porValor[$col][$v])) {
                $porValor[$col][$v] = ['n' => 0, 'r' => 0.0, 'alim' => []];
            }
            $porValor[$col][$v]['n']++;
            $porValor[$col][$v]['r'] += $w;
            $porValor[$col][$v]['alim'][$l['id_Alimento']] = true;
        }
    }

    if ($N < $MIN_REGISTROS) {
        return ['dados_suficientes' => false, 'total' => $N, 'itens' => []];
    }

    $aversoes = [];
    $preferencias = [];
    foreach ($porValor as $col => $valores) {
        foreach ($valores as $v => $d) {
            $v = (string)$v;
            $fora = $N - $d['n'];
            if ($d['n'] < $MIN_OFERTAS || count($d['alim']) < $MIN_ALIMENTOS || $fora <= 0) continue;

            $recCom = $d['r'] / $d['n'];             // rejeição com a característica
            $recSem = ($R - $d['r']) / $fora;        // rejeição nas demais

            if ($recCom >= 0.5 && ($recCom - $recSem) >= 0.25) {
                $aversoes[] = ['col' => $col, 'valor' => $v];
            } elseif ((1 - $recCom) >= 0.7 && ($recSem - $recCom) >= 0.2) {
                $preferencias[] = ['col' => $col, 'valor' => $v];
            }
        }
    }

    // 2) Lacunas nutricionais (média dos últimos dias)
    $lacunas = []; // coluna => referência diária
    $stmt = $pdo->prepare("SELECT data_Nascimento, sexo FROM Tutelado WHERE id_Tutelado = ?");
    $stmt->execute([$id_tutelado]);
    $t = $stmt->fetch(PDO::FETCH_ASSOC);
    $idade = (!empty($t['data_Nascimento'])) ? (new DateTime($t['data_Nascimento']))->diff(new DateTime())->y : null;
    $ref = $t ? referenciaDiaria($idade, $t['sexo']) : null;

    if ($ref !== null) {
        $ini = date('Y-m-d', strtotime('-' . ($DIAS_MEDIA - 1) . ' days'));
        $fim = date('Y-m-d');

        $stmt = $pdo->prepare("SELECT COUNT(DISTINCT data) FROM Registro WHERE id_Tutelado = ? AND data BETWEEN ? AND ?");
        $stmt->execute([$id_tutelado, $ini, $fim]);
        $dias = (int)$stmt->fetchColumn();

        if ($dias > 0) {
            $qA = $pdo->quote($ACEITA);
            $qP = $pdo->quote($PARCIAL);
            $fator = number_format((float)$FATOR_PARCIAL, 2, '.', '');
            $peso = "CASE r.reacao WHEN $qA THEN 1 WHEN $qP THEN $fator ELSE 0 END";

            $cols = [];
            foreach (nutrientes() as $col => $info) { // $col vem da lista fixa de nutrientes.php
                if ($info['tipo'] === 'minimo' && isset($ref['minimo'][$col])) {
                    $cols[] = "COALESCE(SUM(a.$col * r.quantidade_g / 100 * $peso), 0) AS $col";
                }
            }
            if ($cols) {
                $stmt = $pdo->prepare("
                    SELECT " . implode(', ', $cols) . "
                    FROM Registro r
                    JOIN Alimento a ON a.id_Alimento = r.id_Alimento
                    WHERE r.id_Tutelado = ? AND r.data BETWEEN ? AND ?
                ");
                $stmt->execute([$id_tutelado, $ini, $fim]);
                $soma = $stmt->fetch(PDO::FETCH_ASSOC);
                foreach ($soma as $col => $total) {
                    $alvo = $ref['minimo'][$col];
                    if ($alvo > 0 && ($total / $dias) < $alvo) {
                        $lacunas[$col] = $alvo;
                    }
                }
            }
        }
    }

    // 3) Candidatos: alimentos dos tutores ligados ao tutelado que ainda não foram oferecidos
    $stmt = $pdo->prepare("
        SELECT * FROM Alimento
        WHERE (id_Tutor = ? OR is_shared = 1)
          AND id_Alimento NOT IN (SELECT id_Alimento FROM Registro WHERE id_Tutelado = ?)
    ");
    $stmt->execute([$id_tutor, $id_tutelado]);
    $candidatos = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $nut = nutrientes();
    $itens = [];
    foreach ($candidatos as $f) {
        // Descarta quem tem alguma característica de aversão
        $evitar = false;
        foreach ($aversoes as $a) {
            if (($f[$a['col']] ?? null) === $a['valor']) { $evitar = true; break; }
        }
        if ($evitar) continue;

        $combina = [];
        foreach ($preferencias as $p) {
            if (($f[$p['col']] ?? null) === $p['valor']) $combina[] = $p['valor'];
        }

        $ajuda = [];
        foreach ($lacunas as $col => $alvo) {
            if (isset($f[$col]) && $f[$col] !== null && $f[$col] >= 0.15 * $alvo) {
                $ajuda[] = $nut[$col]['rotulo'];
            }
        }

        $score = 2 * count($combina) + count($ajuda);
        if ($score === 0) continue;

        $itens[] = [
            'id'        => (int)$f['id_Alimento'],
            'nome'      => $f['nome'],
            'categoria' => $f['categoria'],
            'atributos' => array_values(array_filter([$f['textura'], $f['sabor'], $f['cor']])),
            'combina'   => $combina,
            'ajuda'     => $ajuda,
            'score'     => $score,
        ];
    }

    usort($itens, function ($a, $b) {
        return [$b['score'], $a['nome']] <=> [$a['score'], $b['nome']];
    });

    return [
        'dados_suficientes' => true,
        'total'             => $N,
        'itens'             => array_slice($itens, 0, $limite),
    ];
}