<?php
require 'seguranca.php';
iniciarSessaoSegura();
require 'conexao.php';
require 'motor_sensorial.php';

if (!isset($_SESSION['id_Tutor'])) {
    header('Location: Login.php');
    exit;
}

$id_tutelado = filter_input(INPUT_GET, 'id_tutelado', FILTER_VALIDATE_INT) ?: 0;
$dias        = filter_input(INPUT_GET, 'dias', FILTER_VALIDATE_INT) ?: 30;
if ($dias < 1 || $dias > 365) {
    http_response_code(400);
    exit('Informe um período entre 1 e 365 dias.');
}

// Só mostra tutelados que pertencem ao tutor logado
$stmt = $pdo->prepare("SELECT 1 FROM Tutela WHERE id_Tutor = ? AND id_Tutelado = ?");
$stmt->execute([$_SESSION['id_Tutor'], $id_tutelado]);
if (!$stmt->fetchColumn()) {
    http_response_code(403);
    exit('Você não tem acesso a este perfil.');
}

$contagem = contarAtributos($pdo, $id_tutelado, $dias);

$situacoes = [
    'tende_recusar'   => 'Tende a recusar',
    'costuma_aceitar' => 'Costuma aceitar',
    'varia'           => 'Varia',
    'observando'      => 'Ainda observando',
];
?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <title>Teste do Motor Sensorial</title>
    <link rel="stylesheet" href="css/style.css">
</head>
<body>
  <div class="main-container">
    <h2 class="section-title">Teste do motor: últimos <?= $dias ?> dias</h2>
    <div class="card">
      <table>
        <tr>
          <th>Atributo</th><th>Valor</th><th>Ofertas</th><th>Aceitou</th>
          <th>Parcial</th><th>Recusa</th><th>Índice</th><th>Situação</th>
        </tr>
        <?php foreach ($contagem as $c): ?>
        <tr>
          <td><?= htmlspecialchars($c['atributo']) ?></td>
          <td><?= htmlspecialchars($c['valor']) ?></td>
          <td><?= $c['ofertas'] ?></td>
          <td><?= $c['aceitou'] ?></td>
          <td><?= $c['parcial'] ?></td>
          <td><?= $c['recusa'] ?></td>
          <td><?= $c['indice'] ?></td>
          <td><?= $situacoes[$c['status']] ?></td>
        </tr>
        <?php endforeach; ?>
        <?php if (!$contagem): ?>
        <tr><td colspan="8">Nenhuma refeição registrada no período.</td></tr>
        <?php endif; ?>
      </table>
    </div>
  </div>
  <script src="js/acessibilidade.js"></script>
</body>
</html>