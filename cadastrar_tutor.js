<?php
require 'seguranca.php';
iniciarSessaoSegura();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    exit('Método não permitido.');
}
exigirCsrf();

$nome = $_POST['nome'] ?? '';
$email = $_POST['email'] ?? '';
$nome = is_string($nome) ? trim($nome) : '';
$email = is_string($email) ? trim($email) : '';
$cpf = cpfValido($_POST['cpf'] ?? '');
$senha = $_POST['senha'] ?? '';
$confirmarSenha = $_POST['confirmar_senha'] ?? '';
if (!is_string($senha) || !is_string($confirmarSenha)) {
    $senha = '';
    $confirmarSenha = '';
}

if ($nome === '' || strlen($nome) > 255 || strlen($email) > 100
    || !filter_var($email, FILTER_VALIDATE_EMAIL) || $cpf === false
    || strlen($senha) < 8 || strlen($senha) > 72 || $senha !== $confirmarSenha) {
    $_SESSION['flash_error'] = 'Confira nome, e-mail, CPF e senha. A senha deve ter de 8 a 72 caracteres e as confirmações devem coincidir.';
    header('Location: cadastrodeusuario.php');
    exit;
}

require 'conexao.php';
try {
    $stmt = $pdo->prepare('
        INSERT INTO Tutor (email, nome, cpf, login, senha, data_cadastro)
        VALUES (:email, :nome, :cpf, :login, :senha, :data_cadastro)
    ');
    $stmt->execute([
        ':email' => $email,
        ':nome' => $nome,
        ':cpf' => $cpf,
        ':login' => $email,
        ':senha' => password_hash($senha, PASSWORD_DEFAULT),
        ':data_cadastro' => date('Y-m-d'),
    ]);

    $_SESSION['flash_success'] = 'Cadastro realizado com sucesso. Entre com seu e-mail e senha.';
    header('Location: Login.php');
    exit;
} catch (PDOException $exception) {
    error_log('Falha ao cadastrar tutor: ' . $exception->getMessage());
    if ($exception->getCode() === '23000') {
        $_SESSION['flash_error'] = 'Não foi possível cadastrar. Verifique se o e-mail ou CPF já está em uso.';
    } else {
        $_SESSION['flash_error'] = 'Não foi possível concluir o cadastro agora. Tente novamente.';
    }
    header('Location: cadastrodeusuario.php');
    exit;
}
