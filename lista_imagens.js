<?php
require 'seguranca.php';
iniciarSessaoSegura();
require 'conexao.php';
require 'alimentos_visual.php';

if (!isset($_SESSION['id_Tutor'])) {
    header('Location: Login.php');
    exit;
}
$stmt = $pdo->prepare('SELECT nome, categoria FROM Alimento WHERE id_Tutor = ? OR is_shared = 1 ORDER BY categoria, nome');
$stmt->execute([(int)$_SESSION['id_Tutor']]);
$alimentos = $stmt->fetchAll(PDO::FETCH_ASSOC);
$com_foto = 0;
foreach ($alimentos as $a) { if (urlImagemAlimento($a['nome'])) $com_foto++; }
?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Imagens dos alimentos</title>
  <link rel="stylesheet" href="css/style.css">
</head>
<body>
  <header><div class="header-title">NutriTea</div><a href="principal.php" style="color:white;">Voltar</a></header>
  <div class="main-container">
    <h2 class="section-title">Imagens dos alimentos (<?= $com_foto ?> de <?= count($alimentos) ?>)</h2>
    <div class="card" style="overflow-x:auto;">
      <table>
        <thead><tr><th>Alimento</th><th>Nome do arquivo (em img/alimentos/)</th><th>Situação</th></tr></thead>
        <tbody>
        <?php foreach ($alimentos as $a): $url = urlImagemAlimento($a['nome']); ?>
          <tr>
            <td><?= htmlspecialchars($a['nome']) ?></td>
            <td><?= htmlspecialchars(slugAlimento($a['nome'])) ?>.jpg</td>
            <td><?= $url ? '✅ foto encontrada' : htmlspecialchars(emojiAlimento($a['nome'], $a['categoria'])) . ' usando emoji' ?></td>
          </tr>
        <?php endforeach; ?>
        </tbody>
      </table>
    </div>
  </div>
  <script src="js/acessibilidade.js"></script>
</body>
</html>