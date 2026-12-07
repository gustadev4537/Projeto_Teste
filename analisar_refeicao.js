<?php
require 'seguranca.php';
iniciarSessaoSegura();
require 'conexao.php';
require 'nutrientes.php';

if (!isset($_SESSION['id_Tutor'])) {
    header('Location: Login.php');
    exit;
}

function e($texto) {
    return htmlspecialchars((string)$texto, ENT_QUOTES, 'UTF-8');
}

$id_tutor = (int)$_SESSION['id_Tutor'];
$stmt = $pdo->prepare("
    SELECT t.id_Tutelado, t.nome
    FROM Tutelado t
    JOIN Tutela tl ON tl.id_Tutelado = t.id_Tutelado
    WHERE tl.id_Tutor = ?
    ORDER BY t.nome
");
$stmt->execute([$id_tutor]);
$tutelados = $stmt->fetchAll(PDO::FETCH_ASSOC);

$ids_permitidos = array_map('intval', array_column($tutelados, 'id_Tutelado'));
$id_tutelado = (int)($_GET['id_tutelado'] ?? 0);
if (!in_array($id_tutelado, $ids_permitidos, true)) {
    $id_tutelado = $ids_permitidos[0] ?? 0;
}

$agora = new DateTimeImmutable('now', new DateTimeZone('America/Sao_Paulo'));
$nutrientes_config = [];
foreach (nutrientes() as $chave => $nutriente) {
    $nutrientes_config[] = [
        'chave' => $chave,
        'rotulo' => $nutriente['rotulo'],
        'unidade' => $nutriente['un'],
        'grupo' => $nutriente['grupo'],
    ];
}
?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Analisar refeição - NutriTea</title>
    <link rel="stylesheet" href="css/style.css">
</head>
<body>
  <header>
    <div class="header-title">NutriTea</div>
    <a href="principal.php?id_tutelado=<?= $id_tutelado ?>" style="color:white; text-decoration:none;">Voltar</a>
  </header>

  <main class="main-container">
    <h2 class="section-title">Analisar refeição</h2>

    <?php if (!$tutelados): ?>
      <div class="card">
        <p>Cadastre uma pessoa assistida antes de registrar uma refeição.</p>
        <p><a href="cadastrotutelado.php">Cadastrar tutelado</a></p>
      </div>
    <?php else: ?>
      <div class="card">
        <p class="ai-intro">Envie uma foto ou descreva o que foi consumido. A estimativa pode ser revisada antes de salvar.</p>
        <form id="meal-form" enctype="multipart/form-data">
          <input type="hidden" id="csrf-token" value="<?= e(tokenCsrf()) ?>">

          <div class="form-group">
            <label for="id_tutelado">Pessoa assistida</label>
            <select id="id_tutelado" name="id_tutelado" required>
              <?php foreach ($tutelados as $t): ?>
                <option value="<?= (int)$t['id_Tutelado'] ?>" <?= (int)$t['id_Tutelado'] === $id_tutelado ? 'selected' : '' ?>>
                  <?= e($t['nome']) ?>
                </option>
              <?php endforeach; ?>
            </select>
          </div>

          <div class="form-group">
            <label for="foto">Foto da refeição</label>
            <input type="file" id="foto" name="foto" accept="image/jpeg,image/png,image/webp">
            <small>JPG, PNG ou WebP, até 5 MB. Se a porção ou quantidade não estiver clara, informe abaixo.</small>
          </div>

          <div class="form-group">
            <label for="descricao">Descrição ou quantidade (opcional quando enviar uma foto)</label>
            <textarea id="descricao" name="descricao" maxlength="500" rows="3"
              placeholder="Ex.: 5 biscoitos cream cracker; ou arroz, feijão e frango, uma porção média"></textarea>
          </div>

          <div class="grid-2">
            <div class="form-group">
              <label for="data">Data da refeição</label>
              <input type="date" id="data" name="data" value="<?= e($agora->format('Y-m-d')) ?>" required>
            </div>
            <div class="form-group">
              <label for="hora">Horário</label>
              <input type="time" id="hora" name="hora" value="<?= e($agora->format('H:i')) ?>" required>
            </div>
          </div>

          <div class="form-group">
            <label for="reacao">Reação</label>
            <select id="reacao" name="reacao" required>
              <option value="Aceitou">Aceitou totalmente</option>
              <option value="Parcial">Aceitou parcialmente</option>
              <option value="Recusa">Recusou</option>
            </select>
          </div>

          <button type="submit" class="btn-action" id="analyze-button">Analisar refeição</button>
        </form>

        <p id="analysis-status" class="ai-status" role="status" aria-live="polite"></p>
      </div>

      <section id="analysis-result" class="card ai-result" hidden aria-labelledby="result-title">
        <h2 id="result-title">Estimativa nutricional</h2>
        <p id="estimate-note" class="ai-disclaimer"></p>

        <div class="form-group">
          <label for="food-name">Alimento ou refeição (pode editar)</label>
          <input type="text" id="food-name" maxlength="255">
        </div>

        <div class="form-group">
          <label for="portion-g">Porção estimada (gramas; pode editar)</label>
          <input type="number" id="portion-g" min="1" max="4000" step="1">
        </div>

        <p id="confidence" class="ai-confidence"></p>
        <dl id="nutrient-list" class="ai-nutrients"></dl>
        <button type="button" class="btn-action" id="save-button">Salvar no histórico</button>
      </section>
    <?php endif; ?>

    <p class="ai-privacy">As fotos são enviadas ao Gemini configurado no servidor para análise e não são armazenadas pelo NutriTea. Os valores são aproximados, podem conter erros e não substituem avaliação de nutricionista.</p>
  </main>

  <script type="application/json" id="nutrient-config"><?= json_encode($nutrientes_config, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?></script>
  <script src="js/analisar_refeicao.js"></script>
  <script src="js/acessibilidade.js"></script>
</body>
</html>
