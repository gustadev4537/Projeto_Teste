<?php
$MODO_DEV = true; // true: mostra o motivo do erro na tela. Troque para false quando tudo estiver funcionando.

$host = getenv('NUTRITEA_DB_HOST') ?: '127.0.0.1';
$port = getenv('NUTRITEA_DB_PORT') ?: '3307';
$dbname = getenv('NUTRITEA_DB_NAME') ?: 'nutritea';
$user = getenv('NUTRITEA_DB_USER') ?: 'root';
$pass = getenv('NUTRITEA_DB_PASSWORD') ?: 'alunolab';

if (!preg_match('/^[A-Za-z0-9_]+$/', $dbname) || !ctype_digit((string)$port)
    || (int)$port < 1 || (int)$port > 65535) {
    error_log('Configuração inválida de conexão do NutriTea.');
    http_response_code(500);
    exit('Serviço temporariamente indisponível.');
}

try {
    $pdo = new PDO(
        "mysql:host=$host;port=$port;dbname=$dbname;charset=utf8mb4",
        $user,
        $pass,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]
    );
} catch (PDOException $exception) {
    error_log('Falha ao conectar ao banco de dados do NutriTea: ' . $exception->getMessage());
    http_response_code(500);
    exit($MODO_DEV
        ? 'Erro de conexão: ' . htmlspecialchars($exception->getMessage())
        : 'Serviço temporariamente indisponível.');
}