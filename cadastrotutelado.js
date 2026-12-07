<?php
require 'seguranca.php';
iniciarSessaoSegura();
if (!isset($_SESSION['id_Tutor'])) {
    header('Location: Login.php');
    exit;
}
$erro = $_SESSION['flash_error'] ?? '';
unset($_SESSION['flash_error']);
?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Cadastrar pessoa assistida - NutriTea</title>
    <link rel="stylesheet" href="css/style.css">
</head>
<body>
  <header>
    <div class="header-title">NutriTea</div>
    <a href="principal.php" style="color:white;text-decoration:none;">Voltar</a>
  </header>
  <main class="main-container">
    <h2 class="section-title">Cadastrar pessoa assistida</h2>
    <?php if ($erro !== ''): ?><p role="alert" class="form-message form-message-error"><?= htmlspecialchars($erro, ENT_QUOTES, 'UTF-8') ?></p><?php endif; ?>
    <div class="card">
      <form action="cadastrar_tutelado.php" method="POST">
        <?= campoCsrf() ?>
        <div class="form-group">
          <label for="nome_tutelado">Nome</label>
          <input type="text" id="nome_tutelado" name="nome_tutelado" maxlength="255" required>
        </div>
        <div class="grid-2">
          <div class="form-group">
            <label for="data_nascimento">Data de nascimento</label>
            <input type="date" id="data_nascimento" name="data_nascimento" required>
          </div>
          <div class="form-group">
            <label for="sexo">Sexo</label>
            <select id="sexo" name="sexo" required>
              <option value="">Selecione...</option>
              <option value="M">Masculino</option>
              <option value="F">Feminino</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label for="nivel_suporte">Nível de suporte TEA</label>
          <select id="nivel_suporte" name="nivel_suporte" required>
            <option value="1">Nível 1</option>
            <option value="2">Nível 2</option>
            <option value="3">Nível 3</option>
          </select>
        </div>
        <div class="form-group">
          <label for="preferencias">Preferências / aversões iniciais conhecidas</label>
          <textarea id="preferencias" name="preferencias" maxlength="2000" rows="3"></textarea>
        </div>
        <button type="submit" class="btn-action">Salvar perfil</button>
      </form>
    </div>
  </main>
  <script src="js/acessibilidade.js"></script>
</body>
</html>
