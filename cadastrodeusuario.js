<?php
require 'seguranca.php';
iniciarSessaoSegura();
?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Cadastro de tutor - NutriTea</title>
    <link rel="stylesheet" href="css/style.css">
</head>
<body>
  <header>
    <div class="header-title">NutriTea</div>
    <a href="Login.php" style="color:white;text-decoration:none;">Já tenho conta</a>
  </header>
  <main class="main-container">
    <h2 class="section-title">Cadastro de tutor</h2>
    <?php if (!empty($_SESSION['flash_error'])): ?>
      <p role="alert" class="form-message form-message-error"><?= htmlspecialchars($_SESSION['flash_error'], ENT_QUOTES, 'UTF-8') ?></p>
      <?php unset($_SESSION['flash_error']); ?>
    <?php endif; ?>
    <div class="card">
      <form action="cadastrar_tutor.php" method="POST" id="cadastro-tutor">
        <?= campoCsrf() ?>
        <div class="form-group">
          <label for="nome">Nome completo</label>
          <input type="text" id="nome" name="nome" maxlength="255" autocomplete="name" required>
        </div>
        <div class="form-group">
          <label for="email">E-mail</label>
          <input type="email" id="email" name="email" maxlength="100" autocomplete="email" required>
        </div>
        <div class="form-group">
          <label for="cpf">CPF</label>
          <input type="text" id="cpf" name="cpf" maxlength="14" inputmode="numeric" placeholder="000.000.000-00" required>
        </div>
        <div class="grid-2">
          <div class="form-group">
            <label for="senha">Senha (mínimo 8 caracteres)</label>
            <input type="password" id="senha" name="senha" minlength="8" autocomplete="new-password" required>
          </div>
          <div class="form-group">
            <label for="confirmar-senha">Confirmar senha</label>
            <input type="password" id="confirmar-senha" name="confirmar_senha" minlength="8" autocomplete="new-password" required>
          </div>
        </div>
        <button type="submit" class="btn-action">Cadastrar</button>
      </form>
    </div>
  </main>
  <script>
    document.getElementById('cadastro-tutor').addEventListener('submit', function (event) {
      if (document.getElementById('senha').value !== document.getElementById('confirmar-senha').value) {
        event.preventDefault();
        alert('As senhas não coincidem.');
      }
    });
  </script>
  <script src="js/acessibilidade.js"></script>
</body>
</html>
