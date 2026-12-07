<?php
require 'seguranca.php';
iniciarSessaoSegura();
require 'conexao.php';

if(!isset($_SESSION['id_Tutor'])) {
    header('Location: Login.php');
    exit;
}

$id_Tutor = $_SESSION['id_Tutor'];

// Buscar os Tutelados do Tutor para popular a caixa de seleção
$sqlTutelados = "SELECT t.id_Tutelado, t.nome 
                 FROM Tutelado t 
                 INNER JOIN Tutela tu ON t.id_Tutelado = tu.id_Tutelado 
                 WHERE tu.id_Tutor = :id_tutor";
$stmt = $pdo->prepare($sqlTutelados);
$stmt->bindParam(':id_tutor', $id_Tutor);
$stmt->execute();
$tutelados = $stmt->fetchAll(PDO::FETCH_ASSOC);
?>

<!DOCTYPE html>
<html lang="pt-PT">
<head>
    <meta charset="UTF-8">
    <title>Gerar Relatório - NutriTeia</title>
    <link rel="stylesheet" href="css/style.css">
</head>
<body>
  <div class="main-container">
    <h2 class="section-title">Relatório de Padrões Sensoriais e Nutricionais</h2>

    <div class="card">
        <!-- O formulário envia o pedido para o motor de geração -->
        <form action="gerar_relatorio.php" method="GET">
            <div class="form-group">
                <label for="id_Tutelado">Tutelado (Criança)</label>
                <select id="id_Tutelado" name="id_Tutelado" required>
                    <option value="">Selecione...</option>
                    <?php foreach ($tutelados as $t): ?>
                        <option value="<?= $t['id_Tutelado'] ?>"><?= htmlspecialchars($t['nome']) ?></option>
                    <?php endforeach; ?>
                </select>
            </div>

            <div class="grid-2">
                <div class="form-group">
                    <label for="data_inicio">Data Início</label>
                    <input type="date" id="data_inicio" name="data_inicio" required>
                </div>
                <div class="form-group">
                    <label for="data_fim">Data Fim</label>
                    <input type="date" id="data_fim" name="data_fim" required>
                </div>
            </div>

            <div class="grid-2" style="margin-top: 20px;">
                <button type="button" class="btn" style="background:#888;" onclick="window.location.href='principal.php'">Cancelar</button>
                <button type="submit" class="btn-action">Gerar Relatório</button>
            </div>
        </form>
    </div>
  </div>
  <script src="js/acessibilidade.js"></script>
</body>
</html>