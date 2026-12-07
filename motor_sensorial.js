<?php
// motor_sensorial.php
// Coração do NutriTea: conta as reações da criança por atributo sensorial.
// Não existe tabela de contadores: tudo é calculado a partir da tabela Registro.
// Assim, editar ou excluir um registro corrige os números automaticamente.

const MIN_OFERTAS   = 5;     // abaixo disso, ainda não há conclusão
const LIMITE_RECUSA = 0.40;  // índice abaixo disso: tende a recusar
const LIMITE_ACEITA = 0.70;  // índice a partir disso: costuma aceitar

// Colunas da tabela Alimento que entram na contagem.
// Os nomes vêm desta lista fixa e nunca do usuário, porque
// nome de coluna não pode ser passado como parâmetro no PDO.
const ATRIBUTOS = [
    'textura'     => 'Textura',
    'cor'         => 'Cor',
    'aroma'       => 'Aroma',
    'sabor'       => 'Sabor',
    'temperatura' => 'Temperatura',
];

function contarAtributos(PDO $pdo, int $id_tutelado, int $dias = 30): array
{
    $desde = date('Y-m-d', strtotime("-{$dias} days"));
    $resultado = [];

    foreach (ATRIBUTOS as $coluna => $rotulo) {
        $sql = "SELECT a.$coluna AS valor,
                       COUNT(*)                  AS ofertas,
                       SUM(r.reacao = 'Aceitou') AS aceitou,
                       SUM(r.reacao = 'Parcial') AS parcial,
                       SUM(r.reacao = 'Recusa')  AS recusa
                FROM Registro r
                JOIN Alimento a ON a.id_Alimento = r.id_Alimento
                WHERE r.id_Tutelado = ?
                  AND r.data >= ?
                  AND a.$coluna IS NOT NULL AND a.$coluna <> ''
                GROUP BY a.$coluna";

        $stmt = $pdo->prepare($sql);
        $stmt->execute([$id_tutelado, $desde]);

        foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $linha) {
            $resultado[] = classificar($rotulo, $linha);
        }
    }

    // Conclusões primeiro (as recusas mais fortes no topo); "observando" no fim
    usort($resultado, function ($x, $y) {
        $ox = $x['status'] === 'observando';
        $oy = $y['status'] === 'observando';
        return [$ox, $x['indice']] <=> [$oy, $y['indice']];
    });

    return $resultado;
}

function classificar(string $atributo, array $l): array
{
    $ofertas = (int)$l['ofertas'];
    $aceitou = (int)$l['aceitou'];
    $parcial = (int)$l['parcial'];
    $recusa  = (int)$l['recusa'];

    // Aceitação total vale 1 ponto, parcial vale 0,5 e recusa vale 0
    $indice = ($aceitou + 0.5 * $parcial) / $ofertas;

    if ($ofertas < MIN_OFERTAS) {
        $status = 'observando';
    } elseif ($indice < LIMITE_RECUSA) {
        $status = 'tende_recusar';
    } elseif ($indice >= LIMITE_ACEITA) {
        $status = 'costuma_aceitar';
    } else {
        $status = 'varia';
    }

    return [
        'atributo'    => $atributo,
        'valor'       => $l['valor'],
        'ofertas'     => $ofertas,
        'aceitou'     => $aceitou,
        'parcial'     => $parcial,
        'recusa'      => $recusa,
        'indice'      => round($indice, 2),
        'taxa_recusa' => round($recusa / $ofertas, 2),
        'status'      => $status,
    ];
}