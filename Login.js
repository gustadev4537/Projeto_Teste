<?php
require 'seguranca.php';
iniciarSessaoSegura();

if (isset($_SESSION['id_Tutor'])) {
    header('Location: principal.php');
    exit;
}
$erro = $_SESSION['flash_error'] ?? '';
$sucesso = $_SESSION['flash_success'] ?? '';
unset($_SESSION['flash_error'], $_SESSION['flash_success']);
?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Login - NutriTea</title>
    <link rel="stylesheet" href="css/style.css">
    <link rel="manifest" href="manifest.json">
</head>
<body>
    <header><div class="header-title">NutriTea</div></header>
    <main class="main-container">
        <h2 class="section-title">Acesse sua conta</h2>
        <?php if ($erro !== ''): ?><p role="alert" class="form-message form-message-error"><?= htmlspecialchars($erro, ENT_QUOTES, 'UTF-8') ?></p><?php endif; ?>
        <?php if ($sucesso !== ''): ?><p role="status" class="form-message"><?= htmlspecialchars($sucesso, ENT_QUOTES, 'UTF-8') ?></p><?php endif; ?>
        <div class="welcome-card">
            <form action="login_action.php" method="POST">
                <?= campoCsrf() ?>
                <div class="form-group">
                    <label for="login">E-mail ou login</label>
                    <input type="text" id="login" name="login" autocomplete="username" required>
                </div>
                <div class="form-group">
                    <label for="senha">Senha</label>
                    <input type="password" id="senha" name="senha" autocomplete="current-password" required>
                </div>
                <div class="actions-grid" style="margin-top:20px;">
                    <button type="submit" class="btn-action">Entrar</button>
                    <a class="btn-secondary" href="cadastrodeusuario.php">Cadastrar-se</a>
                </div>
            </form>
        </div>
        <div class="disclaimer-banner">
            <strong>Aviso importante:</strong> O NutriTea auxilia na organização sensorial e nutricional, mas não substitui orientações profissionais.
        </div>
    </main>
    <script>
      if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');
    </script>
    <script src="js/acessibilidade.js"></script>
</body>
</html>
