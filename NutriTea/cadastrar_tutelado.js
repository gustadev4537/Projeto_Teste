<?php
require 'seguranca.php';
iniciarSessaoSegura();

if (!isset($_SESSION['id_Tutor'])) {
    header('Location: Login.php');
    exit;
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    exit('Método não permitido.');
}
exigirCsrf();

$nome = $_POST['nome_tutelado'] ?? '';
$nome = is_string($nome) ? trim($nome) : '';
$nascimento = $_POST['data_nascimento'] ?? '';
$sexo = $_POST['sexo'] ?? '';
$nivel = $_POST['nivel_suporte'] ?? '';
$sexo = is_string($sexo) ? $sexo : '';
$nivel = is_string($nivel) ? $nivel : '';
$preferencias = $_POST['preferencias'] ?? '';
$preferencias = is_string($preferencias) ? trim($preferencias) : '';
$dataAtual = date('Y-m-d');

if ($nome === '' || strlen($nome) > 255 || !dataIsoValida($nascimento)
    || $nascimento > $dataAtual || !in_array($sexo, ['M', 'F'], true)
    || !in_array((string)$nivel, ['1', '2', '3'], true) || strlen($preferencias) > 2000) {
    $_SESSION['flash_error'] = 'Confira os dados informados e tente novamente.';
    header('Location: cadastrotutelado.php');
    exit;
}

require 'conexao.php';
try {
    $pdo->beginTransaction();
    $stmt = $pdo->prepare('
        INSERT INTO Tutelado (nivel_suporte, nome, data_Nascimento, sexo, data_Cadastro, preferencias)
        VALUES (:nivel, :nome, :nascimento, :sexo, :cadastro, :preferencias)
    ');
    $stmt->execute([
        ':nivel' => (int)$nivel,
        ':nome' => $nome,
        ':nascimento' => $nascimento,
        ':sexo' => $sexo,
        ':cadastro' => $dataAtual,
        ':preferencias' => $preferencias,
    ]);

    $idTutelado = (int)$pdo->lastInsertId();
    $stmt = $pdo->prepare('INSERT INTO Tutela (id_Tutor, id_Tutelado) VALUES (:tutor, :tutelado)');
    $stmt->execute([
        ':tutor' => (int)$_SESSION['id_Tutor'],
        ':tutelado' => $idTutelado,
    ]);
    $pdo->commit();

    $_SESSION['flash_success'] = 'Perfil cadastrado com sucesso.';
    header('Location: principal.php');
    exit;
} catch (PDOException $exception) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Falha ao cadastrar pessoa assistida: ' . $exception->getMessage());
    $_SESSION['flash_error'] = 'Não foi possível salvar o perfil agora. Tente novamente.';
    header('Location: cadastrotutelado.php');
    exit;
}
