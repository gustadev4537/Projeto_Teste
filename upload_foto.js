<?php
require 'seguranca.php';
iniciarSessaoSegura();
require 'conexao.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function respostaErro($mensagem, $codigo = 400) {
    http_response_code($codigo);
    echo json_encode(['sucesso' => false, 'erro' => $mensagem], JSON_UNESCAPED_UNICODE);
    exit;
}

if (!isset($_SESSION['id_Tutor'])) {
    respostaErro('Sessão expirada.', 401);
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    respostaErro('Método inválido.', 405);
}
exigirCsrf();

$idTutor = (int)$_SESSION['id_Tutor'];
$tipo = $_POST['tipo'] ?? '';
$arquivo = $_FILES['foto'] ?? null;
if (!$arquivo || $arquivo['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($arquivo['tmp_name'])) {
    respostaErro('Nenhuma foto válida foi enviada.');
}
if ($arquivo['size'] <= 0 || $arquivo['size'] > 2 * 1024 * 1024) {
    respostaErro('A foto deve ter no máximo 2 MB.');
}

$finfo = new finfo(FILEINFO_MIME_TYPE);
$mime = $finfo->file($arquivo['tmp_name']);
$formatos = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
$dimensoes = getimagesize($arquivo['tmp_name']);
if (!isset($formatos[$mime]) || !$dimensoes || ($dimensoes['mime'] ?? '') !== $mime) {
    respostaErro('Use uma imagem JPG, PNG ou WebP válida.');
}
if ($dimensoes[0] > 6000 || $dimensoes[1] > 6000) {
    respostaErro('A imagem excede as dimensões permitidas.');
}

$idTutelado = 0;
if ($tipo === 'tutelado') {
    $idTutelado = filter_var($_POST['id_tutelado'] ?? null, FILTER_VALIDATE_INT);
    if (!$idTutelado) {
        respostaErro('Perfil inválido.');
    }
    $stmt = $pdo->prepare('
        SELECT 1 FROM Tutela
        WHERE id_Tutor = :tutor AND id_Tutelado = :tutelado
    ');
    $stmt->execute([':tutor' => $idTutor, ':tutelado' => $idTutelado]);
    if (!$stmt->fetchColumn()) {
        respostaErro('Você não pode alterar este perfil.', 403);
    }
} elseif ($tipo !== 'tutor') {
    respostaErro('Tipo de perfil inválido.');
}

$prefixo = $tipo === 'tutor' ? 'tutor_' . $idTutor : 'tutelado_' . $idTutelado;
$coluna = $tipo === 'tutor' ? 'Tutor' : 'Tutelado';
$idColuna = $tipo === 'tutor' ? 'id_Tutor' : 'id_Tutelado';
$idPerfil = $tipo === 'tutor' ? $idTutor : $idTutelado;
$stmt = $pdo->prepare("SELECT foto FROM $coluna WHERE $idColuna = ?");
$stmt->execute([$idPerfil]);
$fotoAnterior = $stmt->fetchColumn();
if ($fotoAnterior === false) {
    respostaErro('Perfil não encontrado.', 404);
}

$pasta = __DIR__ . DIRECTORY_SEPARATOR . 'img' . DIRECTORY_SEPARATOR . 'perfis';
if (!is_dir($pasta) && !mkdir($pasta, 0755, true)) {
    respostaErro('Não foi possível preparar a pasta de fotos.', 500);
}
$nomeArquivo = $prefixo . '_' . bin2hex(random_bytes(12)) . '.' . $formatos[$mime];
$destino = $pasta . DIRECTORY_SEPARATOR . $nomeArquivo;
if (!move_uploaded_file($arquivo['tmp_name'], $destino)) {
    respostaErro('Não foi possível salvar a foto.', 500);
}

try {
    $stmt = $pdo->prepare("UPDATE $coluna SET foto = ? WHERE $idColuna = ?");
    $stmt->execute(['img/perfis/' . $nomeArquivo, $idPerfil]);
} catch (PDOException $exception) {
    if (is_file($destino)) {
        unlink($destino);
    }
    error_log('Falha ao atualizar foto de perfil: ' . $exception->getMessage());
    respostaErro('Não foi possível salvar a foto no banco. Confira se a migração de fotos foi aplicada.', 500);
}

if (is_string($fotoAnterior) && strpos($fotoAnterior, 'img/perfis/') === 0) {
    $caminhoAnterior = __DIR__ . DIRECTORY_SEPARATOR
        . str_replace('/', DIRECTORY_SEPARATOR, $fotoAnterior);
    $pastaReal = realpath($pasta);
    $arquivoReal = realpath($caminhoAnterior);
    if ($pastaReal && $arquivoReal && dirname($arquivoReal) === $pastaReal && is_file($arquivoReal)) {
        unlink($arquivoReal);
    }
}

echo json_encode([
    'sucesso' => true,
    'foto' => 'img/perfis/' . $nomeArquivo,
], JSON_UNESCAPED_UNICODE);
