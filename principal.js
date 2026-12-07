<?php
require 'seguranca.php';
iniciarSessaoSegura();
require 'conexao.php';

function e($texto) { return htmlspecialchars((string)$texto, ENT_QUOTES, 'UTF-8'); }

// Só entra quem fez login
if (!isset($_SESSION['id_Tutor'])) {
    header('Location: Login.php');
    exit;
}

$id_tutor   = (int)$_SESSION['id_Tutor'];
$nome_tutor = $_SESSION['nome_Tutor'] ?? 'Cuidador';

try {
    $stmtFotoTutor = $pdo->prepare('SELECT foto FROM Tutor WHERE id_Tutor = ?');
    $stmtFotoTutor->execute([$id_tutor]);
    $foto_tutor = $stmtFotoTutor->fetchColumn();
} catch (PDOException $e) {
    $foto_tutor = false;
}
$foto_tutor = is_string($foto_tutor) && $foto_tutor !== ''
    ? $foto_tutor
    : 'img/Gemini_Generated_Image_oeneijoeneijoene.png';

// Tutelados deste tutor
try {
    $stmt = $pdo->prepare("
        SELECT t.id_Tutelado, t.nome, t.foto
        FROM Tutelado t
        JOIN Tutela tl ON tl.id_Tutelado = t.id_Tutelado
        WHERE tl.id_Tutor = ?
        ORDER BY t.nome
    ");
    $stmt->execute([$id_tutor]);
} catch (PDOException $e) {
    $stmt = $pdo->prepare("
        SELECT t.id_Tutelado, t.nome
        FROM Tutelado t
        JOIN Tutela tl ON tl.id_Tutelado = t.id_Tutelado
        WHERE tl.id_Tutor = ?
        ORDER BY t.nome
    ");
    $stmt->execute([$id_tutor]);
}
$tutelados = $stmt->fetchAll(PDO::FETCH_ASSOC);
foreach ($tutelados as &$tutelado) {
    $tutelado['foto'] = is_string($tutelado['foto'] ?? null) && $tutelado['foto'] !== ''
        ? $tutelado['foto']
        : 'img/Gemini_Generated_Image_oeneijoeneijoene.png';
}
unset($tutelado);

// Tutelado exibido: o escolhido na URL (se for deste tutor) ou o primeiro da lista
$tutelado_atual = $tutelados[0] ?? null;
$pedido = (int)($_GET['id_tutelado'] ?? 0);
foreach ($tutelados as $t) {
    if ((int)$t['id_Tutelado'] === $pedido) {
        $tutelado_atual = $t;
        break;
    }
}
$id_tutelado   = $tutelado_atual ? (int)$tutelado_atual['id_Tutelado'] : 0;
$nome_tutelado = $tutelado_atual ? $tutelado_atual['nome'] : 'Nenhum tutelado cadastrado';
$foto_tutelado = $tutelado_atual ? $tutelado_atual['foto'] : 'img/Gemini_Generated_Image_oeneijoeneijoene.png';
require 'sugestoes.php';
require 'alimentos_visual.php';
$sug = sugestoesParaTutelado($pdo, $id_tutelado, $id_tutor, 4);
?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Dashboard - NutriTea</title>
    <link rel="stylesheet" href="css/style.css">
    <link rel="manifest" href="manifest.json">
    <meta name="theme-color" content="#89CFF0">
    <meta name="csrf-token" content="<?= e(tokenCsrf()) ?>">
</head>
<body>

  <header>
    <div class="header-title">NutriTea</div>
    <div class="header-user">
      <span>Olá, <?= e($nome_tutor) ?></span>
      <div class="header-logo">
        <img src="img/Gemini_Generated_Image_oeneijoeneijoene.png" width="24" height="24" alt="Logo">
      </div>
    </div>
  </header>

  <div class="main-container">
    <h2 class="section-title">Painel de Acompanhamento</h2>

    <div class="welcome-card">
      <div class="profiles-wrapper">
        <div class="profile-box">
          <div class="avatar-container">
            <img src="<?= e($foto_tutor) ?>" alt="Foto do Cuidador" class="avatar-img" id="imgCaregiver">
            <label class="edit-badge" title="Alterar foto do cuidador">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="white" aria-hidden="true"><path d="M9 2L7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2H9zm3 15c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5z"/></svg>
              <input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Alterar foto do cuidador" onchange="uploadFoto(event, 'tutor', <?= $id_tutor ?>, 'imgCaregiver')">
            </label>
          </div>
          <div class="profile-name"><?= e($nome_tutor) ?> <span>(Tutor)</span></div>
        </div>

        <div class="profile-box">
          <div class="avatar-container">
            <img src="<?= e($foto_tutelado) ?>" alt="Foto do Tutelado" class="avatar-img" id="imgChild">
            <label class="edit-badge" title="Alterar foto do tutelado">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="white" aria-hidden="true"><path d="M9 2L7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2H9zm3 15c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5z"/></svg>
              <input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Alterar foto do tutelado" onchange="uploadFoto(event, 'tutelado', <?= $id_tutelado ?>, 'imgChild')">
            </label>
          </div>
          <div class="profile-name"><?= e($nome_tutelado) ?> <span>(Tutelado)</span></div>

          <?php if (count($tutelados) > 1): ?>
            <form method="GET" action="principal.php" style="margin-top:5px;">
              <select name="id_tutelado" onchange="this.form.submit()" style="font-size:0.8rem;">
                <?php foreach ($tutelados as $t): ?>
                  <option value="<?= (int)$t['id_Tutelado'] ?>" <?= (int)$t['id_Tutelado'] === $id_tutelado ? 'selected' : '' ?>>
                    <?= e($t['nome']) ?>
                  </option>
                <?php endforeach; ?>
              </select>
            </form>
          <?php endif; ?>
        </div>
      </div>

      <div class="actions-grid">
        <button class="btn-action" onclick="window.location.href='registrar_refeicao.php'">🍽️ Registrar Refeição</button>
        <button class="btn-action" onclick="window.location.href='analisar_refeicao.php?id_tutelado=<?= $id_tutelado ?>'">📷 Analisar refeição com IA</button>
        <button class="btn-secondary" onclick="window.location.href='historico.php'">📜 Histórico & Linha do Tempo</button>
        <button class="btn-action" onclick="window.location.href='relatorios.php?id_tutelado=<?= $id_tutelado ?>'">📊 Relatórios & Alertas</button>
        <button class="btn-secondary" onclick="window.location.href='cadastrar_alimento.php'">🍎 Cadastrar Alimento</button>
        <button class="btn-secondary" onclick="window.location.href='cadastrotutelado.php'">👤 Cadastrar Tutelado</button>
        <form action="logout.php" method="POST">
          <?= campoCsrf() ?>
          <button type="submit" class="btn-outline">🚪 Sair</button>
        </form>
      </div>
    </div>


        <div class="card">
      <h2>Sugestões de alimentos<?= $tutelado_atual ? ' para ' . e($nome_tutelado) : '' ?></h2>

      <?php if (!$tutelado_atual): ?>
        <p style="font-size:0.9rem; color:#595959;">Cadastre uma pessoa assistida para receber sugestões.</p>

      <?php elseif (!$sug['dados_suficientes']): ?>
        <p style="font-size:0.9rem; color:#595959;">
          Ainda há poucos registros (<?= (int)$sug['total'] ?>) para sugerir alimentos com segurança.
          Registre mais refeições, com alimentos variados.
        </p>

      <?php elseif (!$sug['itens']): ?>
        <p style="font-size:0.9rem; color:#595959;">
          Nenhum alimento novo combina com os padrões encontrados. Cadastre mais alimentos para ampliar as opções.
        </p>

      <?php else: ?>
        <p style="font-size:0.85rem; color:#595959; margin-bottom:12px;">
          Alimentos ainda não oferecidos, sem as características que costumam ser recusadas.
        </p>
        <div class="sug-grid">
          <?php foreach ($sug['itens'] as $s): ?>
            <div class="sug-card">
              <div class="sug-img"><?= htmlImagemAlimento($s['nome'], $s['categoria']) ?></div>
              <strong><?= e($s['nome']) ?></strong>
              <?php if ($s['atributos']): ?>
                <small><?= e(implode(', ', $s['atributos'])) ?></small>
              <?php endif; ?>
              <?php if ($s['combina']): ?>
                <small class="sug-motivo">Combina com o que já aceita: <?= e(implode(', ', $s['combina'])) ?></small>
              <?php endif; ?>
              <?php if ($s['ajuda']): ?>
                <small class="sug-motivo">Pode ajudar com: <?= e(implode(', ', $s['ajuda'])) ?></small>
              <?php endif; ?>
            </div>
          <?php endforeach; ?>
        </div>
        <p style="margin-top:12px; font-size:0.9rem;">
          <a href="relatorios.php?id_tutelado=<?= $id_tutelado ?>">Ver relatório completo</a>
        </p>
      <?php endif; ?>
    </div>

    <!-- RF13: Aviso visível -->
    <div class="disclaimer-banner">
      <strong>Aviso Importante:</strong> O NutriTeia auxilia no mapeamento sensorial e nutricional, mas <u>não emite diagnósticos e não substitui o acompanhamento profissional</u> de nutricionistas, terapeutas ocupacionais ou médicos.
    </div>
  </div>

  <script>
    async function uploadFoto(event, tipo, idPerfil, targetId) {
      const file = event.target.files[0];
      if (!file) return;

      const formData = new FormData();
      formData.append('foto', file);
      formData.append('tipo', tipo);
      if (tipo === 'tutelado') formData.append('id_tutelado', idPerfil);

      const imagem = document.getElementById(targetId);
      const input = event.target;
      input.disabled = true;

      try {
        const resposta = await fetch('upload_foto.php', {
          method: 'POST',
          headers: { 'X-CSRF-Token': document.querySelector('meta[name="csrf-token"]').content },
          body: formData
        });
        const resultado = await resposta.json();

        if (!resposta.ok || !resultado.sucesso) {
          throw new Error(resultado.erro || 'Não foi possível salvar a foto.');
        }

        imagem.src = resultado.foto + '?v=' + Date.now();
        alert('Foto salva com sucesso!');
      } catch (erro) {
        alert(erro.message);
      } finally {
        input.disabled = false;
        input.value = '';
      }
    }

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js');
    }
  </script>
  <script src="js/acessibilidade.js"></script>
</body>
</html>