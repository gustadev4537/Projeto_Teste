<?php
require 'seguranca.php';
iniciarSessaoSegura();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    exit('Método não permitido.');
}
exigirCsrf();
require 'conexao.php';

$login = $_POST['login'] ?? '';
$senha = $_POST['senha'] ?? '';
if (!is_string($login) || !is_string($senha)) {
    $login = '';
    $senha = '';
}
$login = trim($login);
if ($login === '' || strlen($login) > 255 || $senha === '' || strlen($senha) > 1024) {
    $_SESSION['flash_error'] = 'E-mail/login ou senha incorretos.';
    header('Location: Login.php');
    exit;
}

try {
    $stmt = $pdo->prepare('
        SELECT id_Tutor, nome, senha
        FROM Tutor
        WHERE email = :email OR login = :login
        LIMIT 1
    ');
    $stmt->execute([':email' => $login, ':login' => $login]);
    $tutor = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$tutor || !password_verify($senha, $tutor['senha'])) {
        $_SESSION['flash_error'] = 'E-mail/login ou senha incorretos.';
        header('Location: Login.php');
        exit;
    }

    if (!session_regenerate_id(true)) {
        error_log('Não foi possível renovar o identificador da sessão após o login.');
        $_SESSION['flash_error'] = 'Não foi possível entrar agora. Tente novamente.';
        header('Location: Login.php');
        exit;
    }
    $_SESSION['id_Tutor'] = (int)$tutor['id_Tutor'];
    $_SESSION['nome_Tutor'] = $tutor['nome'];
    unset($_SESSION['csrf_token']);
    tokenCsrf();
    header('Location: principal.php');
    exit;
} catch (PDOException $exception) {
    error_log('Falha ao autenticar conta NutriTea: ' . $exception->getMessage());
    $_SESSION['flash_error'] = 'Não foi possível entrar agora. Tente novamente.';
    header('Location: Login.php');
    exit;
}
