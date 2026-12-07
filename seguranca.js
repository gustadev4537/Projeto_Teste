<?php

function iniciarSessaoSegura() {
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    ini_set('session.use_strict_mode', '1');
    $https = isset($_SERVER['HTTPS']) && strtolower((string)$_SERVER['HTTPS']) !== 'off';
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'secure' => $https,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}

function tokenCsrf() {
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

function campoCsrf() {
    return '<input type="hidden" name="csrf_token" value="'
        . htmlspecialchars(tokenCsrf(), ENT_QUOTES, 'UTF-8')
        . '">';
}

function csrfValido($token) {
    return is_string($token)
        && isset($_SESSION['csrf_token'])
        && hash_equals($_SESSION['csrf_token'], $token);
}

function exigirCsrf($token = null) {
    if ($token === null) {
        $token = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? ($_POST['csrf_token'] ?? '');
    }
    if (!csrfValido($token)) {
        http_response_code(403);
        exit('A solicitação expirou. Atualize a página e tente novamente.');
    }
}

function dataIsoValida($valor) {
    if (!is_string($valor)) {
        return false;
    }
    $data = DateTime::createFromFormat('!Y-m-d', $valor);
    $erros = DateTime::getLastErrors();
    return $data !== false
        && $data->format('Y-m-d') === $valor
        && (!$erros || ($erros['warning_count'] === 0 && $erros['error_count'] === 0));
}

function horaIsoValida($valor) {
    if (!is_string($valor)) {
        return false;
    }
    $hora = DateTime::createFromFormat('!H:i', $valor);
    $erros = DateTime::getLastErrors();
    return $hora !== false
        && $hora->format('H:i') === $valor
        && (!$erros || ($erros['warning_count'] === 0 && $erros['error_count'] === 0));
}

function cpfValido($valor) {
    if (!is_string($valor)) {
        return false;
    }
    $cpf = preg_replace('/\D/', '', $valor);
    if (strlen($cpf) !== 11 || preg_match('/^(\d)\1{10}$/', $cpf)) {
        return false;
    }

    for ($tamanho = 9; $tamanho <= 10; $tamanho++) {
        $soma = 0;
        for ($i = 0; $i < $tamanho; $i++) {
            $soma += (int)$cpf[$i] * (($tamanho + 1) - $i);
        }
        $digito = (10 * $soma) % 11;
        $digito = $digito === 10 ? 0 : $digito;
        if ((int)$cpf[$tamanho] !== $digito) {
            return false;
        }
    }
    return $cpf;
}
