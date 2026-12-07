<?php
require 'seguranca.php';
iniciarSessaoSegura();

if (!isset($_SESSION['id_Tutor'])) {
    header('Location: Login.php');
    exit;
}

$idTutelado = filter_input(INPUT_GET, 'id_Tutelado', FILTER_VALIDATE_INT);
$dataInicio = $_GET['data_inicio'] ?? '';
$dataFim = $_GET['data_fim'] ?? '';
if (!$idTutelado || !dataIsoValida($dataInicio) || !dataIsoValida($dataFim) || $dataInicio > $dataFim) {
    http_response_code(400);
    exit('Informe uma pessoa e um período válidos.');
}

require 'conexao.php';
$stmt = $pdo->prepare('
    SELECT 1
    FROM Tutela
    WHERE id_Tutor = :tutor AND id_Tutelado = :tutelado
');
$stmt->execute([
    ':tutor' => (int)$_SESSION['id_Tutor'],
    ':tutelado' => $idTutelado,
]);
if (!$stmt->fetchColumn()) {
    http_response_code(403);
    exit('Você não tem acesso a este perfil.');
}

try {
    $stmt = $pdo->prepare('
        SELECT r.data, r.hora, r.quantidade_g, r.reacao,
               a.nome AS alimento_nome, a.textura, a.sabor, a.cor, a.temperatura,
               a.kcal, a.proteina_g, a.carboidrato_g, a.gordura_g
        FROM Registro r
        JOIN Alimento a ON r.id_Alimento = a.id_Alimento
        WHERE r.id_Tutelado = :id_tutelado
          AND r.data BETWEEN :data_inicio AND :data_fim
        ORDER BY r.data ASC, r.hora ASC
    ');
    $stmt->execute([
        ':id_tutelado' => $idTutelado,
        ':data_inicio' => $dataInicio,
        ':data_fim' => $dataFim,
    ]);
    $historico = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $total_kcal = 0;
    $total_proteina = 0;
    $padroes_rejeicao_textura = [];
    foreach ($historico as $registo) {
        $fator = (float)$registo['quantidade_g'] / 100;
        $total_kcal += (float)$registo['kcal'] * $fator;
        $total_proteina += (float)$registo['proteina_g'] * $fator;

        if (stripos((string)$registo['reacao'], 'recus') !== false
            || stripos((string)$registo['reacao'], 'cuspiu') !== false) {
            $textura = (string)($registo['textura'] ?? 'Não informada');
            $padroes_rejeicao_textura[$textura] = ($padroes_rejeicao_textura[$textura] ?? 0) + 1;
        }
    }
} catch (PDOException $exception) {
    error_log('Falha ao gerar relatório NutriTea: ' . $exception->getMessage());
    http_response_code(500);
    exit('Não foi possível gerar o relatório agora.');
}
?>

<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Relatório Processado</title>
    <link rel="stylesheet" href="css/style.css">
    <style>
        table { width: 100%; border-collapse: collapse; margin-top: 20px; }
        th, td { padding: 10px; border: 1px solid #ddd; text-align: left; }
        th { background-color: #f4f4f4; }
        .print-btn { margin-top: 20px; background-color: #0056b3; color: white; padding: 10px 20px; border: none; cursor: pointer; }
    </style>
</head>
<body>
    <div class="main-container">
        <h2>Relatório Nutricional e Sensorial</h2>
        <p><strong>Período:</strong> <?= date('d/m/Y', strtotime($dataInicio)) ?> a <?= date('d/m/Y', strtotime($dataFim)) ?></p>

        <div class="card">
            <h3>Totais Nutricionais</h3>
            <ul>
                <li><strong>Energia (Kcal):</strong> <?= number_format($total_kcal, 2, ',', '.') ?> kcal</li>
                <li><strong>Proteínas:</strong> <?= number_format($total_proteina, 2, ',', '.') ?> g</li>
            </ul>
        </div>

        <div class="card">
            <h3>Padrões Sensoriais - Rejeições por Textura</h3>
            <?php if (!$padroes_rejeicao_textura): ?>
                <p>Nenhum padrão de rejeição identificado neste período.</p>
            <?php else: ?>
                <ul>
                    <?php foreach ($padroes_rejeicao_textura as $textura => $quantidade): ?>
                        <li>Textura <strong><?= htmlspecialchars($textura, ENT_QUOTES, 'UTF-8') ?></strong>: recusada <?= $quantidade ?> vez(es).</li>
                    <?php endforeach; ?>
                </ul>
            <?php endif; ?>
        </div>

        <div class="card">
            <h3>Histórico de Refeições</h3>
            <table>
                <tr>
                    <th>Data/Hora</th><th>Alimento</th><th>Textura</th><th>Sabor</th><th>Qtd (g)</th><th>Reação</th>
                </tr>
                <?php foreach ($historico as $h): ?>
                <tr>
                    <td><?= date('d/m', strtotime($h['data'])) ?> às <?= htmlspecialchars(substr((string)$h['hora'], 0, 5), ENT_QUOTES, 'UTF-8') ?></td>
                    <td><?= htmlspecialchars($h['alimento_nome'], ENT_QUOTES, 'UTF-8') ?></td>
                    <td><?= htmlspecialchars((string)$h['textura'], ENT_QUOTES, 'UTF-8') ?></td>
                    <td><?= htmlspecialchars((string)$h['sabor'], ENT_QUOTES, 'UTF-8') ?></td>
                    <td><?= htmlspecialchars((string)$h['quantidade_g'], ENT_QUOTES, 'UTF-8') ?> g</td>
                    <td><?= htmlspecialchars((string)$h['reacao'], ENT_QUOTES, 'UTF-8') ?></td>
                </tr>
                <?php endforeach; ?>
            </table>
        </div>
        <button class="print-btn" onclick="window.print()">Exportar para PDF / Imprimir</button>
    </div>
    <script src="js/acessibilidade.js"></script>
</body>
</html>
