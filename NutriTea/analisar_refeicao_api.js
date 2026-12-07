<?php
require 'seguranca.php';
iniciarSessaoSegura();
require 'conexao.php';
require 'nutrientes.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function responderJson($status, array $dados) {
    http_response_code($status);
    echo json_encode($dados, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function validarDataHora($data, $hora) {
    if (!is_string($data) || !is_string($hora)) {
        return false;
    }

    $data_obj = DateTime::createFromFormat('!Y-m-d', $data);
    $erros_data = DateTime::getLastErrors();
    $hora_obj = DateTime::createFromFormat('!H:i', $hora);
    $erros_hora = DateTime::getLastErrors();

    return $data_obj
        && $data_obj->format('Y-m-d') === $data
        && (!$erros_data || ($erros_data['warning_count'] === 0 && $erros_data['error_count'] === 0))
        && $hora_obj
        && $hora_obj->format('H:i') === $hora
        && (!$erros_hora || ($erros_hora['warning_count'] === 0 && $erros_hora['error_count'] === 0));
}

if (!isset($_SESSION['id_Tutor'])) {
    responderJson(401, ['erro' => 'Sua sessão expirou. Entre novamente no sistema.']);
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    responderJson(405, ['erro' => 'Método não permitido.']);
}

$content_type = $_SERVER['CONTENT_TYPE'] ?? '';
$input = $_POST;
if (stripos($content_type, 'application/json') !== false) {
    $json = json_decode(file_get_contents('php://input'), true);
    if (!is_array($json)) {
        responderJson(400, ['erro' => 'Não foi possível ler os dados enviados.']);
    }
    $input = $json;
}

$csrf = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? ($input['csrf_token'] ?? '');
if (!is_string($csrf) || !isset($_SESSION['csrf_token']) || !hash_equals($_SESSION['csrf_token'], $csrf)) {
    responderJson(403, ['erro' => 'A página expirou. Atualize e tente novamente.']);
}

$action = $input['action'] ?? '';
$id_tutor = (int)$_SESSION['id_Tutor'];

if ($action === 'analisar') {
    $descricao_input = $_POST['descricao'] ?? '';
    $descricao = is_string($descricao_input) ? trim($descricao_input) : '';
    if (!is_string($descricao_input)) {
        responderJson(422, ['erro' => 'A descrição enviada é inválida.']);
    }
    if (strlen($descricao) > 2000) {
        responderJson(422, ['erro' => 'A descrição é muito longa.']);
    }

    $image_data = null;
    $image_mime = null;
    $foto = $_FILES['foto'] ?? null;

    if ($foto && $foto['error'] !== UPLOAD_ERR_NO_FILE) {
        if ($foto['error'] !== UPLOAD_ERR_OK) {
            $status = $foto['error'] === UPLOAD_ERR_INI_SIZE || $foto['error'] === UPLOAD_ERR_FORM_SIZE ? 413 : 422;
            responderJson($status, ['erro' => 'Não foi possível receber a foto. Verifique o limite de tamanho do servidor e tente novamente.']);
        }
        if ($foto['size'] <= 0 || $foto['size'] > 5 * 1024 * 1024 || !is_uploaded_file($foto['tmp_name'])) {
            responderJson(422, ['erro' => 'A foto deve ter até 5 MB.']);
        }

        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $image_mime = $finfo->file($foto['tmp_name']);
        $tipos_permitidos = ['image/jpeg', 'image/png', 'image/webp'];
        if (!in_array($image_mime, $tipos_permitidos, true) || !getimagesize($foto['tmp_name'])) {
            responderJson(422, ['erro' => 'Envie uma imagem JPG, PNG ou WebP válida.']);
        }
        $image_contents = file_get_contents($foto['tmp_name']);
        if ($image_contents === false) {
            responderJson(422, ['erro' => 'Não foi possível ler a foto enviada.']);
        }
        $image_data = base64_encode($image_contents);
    }

    if ($descricao === '' && $image_data === null) {
        responderJson(422, ['erro' => 'Envie uma foto ou descreva a refeição.']);
    }

    if (!function_exists('curl_init')) {
        responderJson(500, ['erro' => 'A extensão cURL do PHP não está habilitada no servidor.']);
    }

    $gemini_api_key = trim((string)getenv('NUTRITEA_GEMINI_API_KEY'));
    if ($gemini_api_key === '') {
        responderJson(503, ['erro' => 'A chave da API do Gemini não está configurada no servidor.']);
    }

    $nutrient_names = array_keys(nutrientes());
    $category_options = [
        'Fruta', 'Legume', 'Verdura', 'Tubérculo', 'Cereal', 'Pão e massa', 'Leguminosa',
        'Carne', 'Peixe', 'Ovo', 'Laticínio', 'Oleaginosa', 'Doce', 'Biscoito e snack',
        'Bebida', 'Prato misto', 'Outro',
    ];
    $prompt = "Analise a refeição mostrada e/ou descrita. Identifique o alimento, estime o peso comestível total da porção em gramas e estime os nutrientes para essa porção completa (não por 100 g). Se for um prato misto, estime todos os componentes visíveis. Use a descrição para contar unidades e estimar a quantidade. Retorne valores aproximados, sem inventar precisão; use null para nutrientes impossíveis de estimar. A confiança deve ficar entre 0 e 1. Siga exatamente o esquema JSON fornecido. Estime estes nutrientes, quando possível: "
        . implode(', ', $nutrient_names)
        . ". Refeição: "
        . ($descricao !== '' ? $descricao : 'Não informada.');

    $gemini_model = trim((string)(getenv('NUTRITEA_GEMINI_MODEL') ?: 'gemini-3.1-flash-lite'));
    $gemini_api_url = 'https://generativelanguage.googleapis.com/v1beta/models/'
        . rawurlencode($gemini_model) . ':generateContent';

    $parts = [['text' => $prompt]];
    if ($image_data !== null) {
        $parts[] = [
            'inlineData' => [
                'mimeType' => $image_mime,
                'data' => $image_data,
            ],
        ];
    }
    $payload = [
        'contents' => [['role' => 'user', 'parts' => $parts]],
        'generationConfig' => [
            'responseMimeType' => 'application/json',
            'responseSchema' => [
                'type' => 'OBJECT',
                'properties' => [
                    'alimento' => ['type' => 'STRING'],
                    'categoria' => ['type' => 'STRING', 'enum' => $category_options],
                    'porcao_g' => ['type' => 'NUMBER'],
                    'confianca' => ['type' => 'NUMBER', 'nullable' => true],
                    'observacao' => ['type' => 'STRING'],
                    'nutrientes' => [
                        'type' => 'OBJECT',
                        'properties' => array_combine(
                            $nutrient_names,
                            array_fill(0, count($nutrient_names), ['type' => 'NUMBER', 'nullable' => true])
                        ),
                        'required' => $nutrient_names,
                    ],
                ],
                'required' => ['alimento', 'categoria', 'porcao_g', 'confianca', 'observacao', 'nutrientes'],
            ],
            'temperature' => 0.2,
            'maxOutputTokens' => 2048,
        ],
    ];

    $url = $gemini_api_url . '?key=' . rawurlencode($gemini_api_key);
    $request_body = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    if ($request_body === false) {
        error_log('Não foi possível preparar a solicitação para o Gemini.');
        responderJson(500, ['erro' => 'Não foi possível preparar a análise. Tente novamente.']);
    }

    $curl = curl_init($url);
    curl_setopt_array($curl, [
        CURLOPT_POST => true,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
        CURLOPT_POSTFIELDS => $request_body,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_TIMEOUT => 60,
    ]);
    $response = curl_exec($curl);
    $http_status = (int)curl_getinfo($curl, CURLINFO_HTTP_CODE);
    $curl_error = curl_error($curl);
    curl_close($curl);

    if ($response === false) {
        error_log('Falha ao conectar ao Gemini: ' . $curl_error);
        responderJson(503, ['erro' => 'O serviço do Gemini não respondeu. Verifique a conexão com a internet e tente novamente.']);
    }
    if ($http_status < 200 || $http_status >= 300) {
        error_log('Falha na API Gemini ao analisar refeição. HTTP ' . $http_status);
        if ($http_status === 400 || $http_status === 403) {
            responderJson(502, ['erro' => 'A API do Gemini rejeitou a solicitação. Confira a chave e as permissões configuradas no servidor.']);
        }
        if ($http_status === 404) {
            responderJson(503, ['erro' => 'O modelo do Gemini configurado não foi encontrado. Confira NUTRITEA_GEMINI_MODEL no servidor.']);
        }
        responderJson(502, ['erro' => 'Não foi possível analisar a refeição agora. Verifique sua conexão e tente novamente.']);
    }

    $provider_result = json_decode($response, true);
    $model_text = '';
    $gemini_parts = $provider_result['candidates'][0]['content']['parts'] ?? [];
    foreach ((is_array($gemini_parts) ? $gemini_parts : []) as $gemini_part) {
        if (isset($gemini_part['text']) && is_string($gemini_part['text'])) {
            $model_text .= $gemini_part['text'];
        }
    }
    $analysis = json_decode(trim((string)$model_text), true);
    if (!is_array($analysis)) {
        error_log('A resposta do Gemini não continha o JSON esperado para análise nutricional.');
        responderJson(502, ['erro' => 'A IA não retornou uma estimativa válida. Tente outra foto ou descrição mais clara.']);
    }

    $food_name = $analysis['alimento'] ?? '';
    $food_name = is_string($food_name) ? trim($food_name) : '';
    $portion_g = $analysis['porcao_g'] ?? null;
    if ($food_name === '' || strlen($food_name) > 255 || !is_numeric($portion_g)
        || !is_finite((float)$portion_g) || (float)$portion_g < 1 || (float)$portion_g > 4000) {
        responderJson(422, ['erro' => 'Não foi possível identificar uma porção válida. Informe os alimentos e uma quantidade aproximada.']);
    }

    $category = (string)($analysis['categoria'] ?? 'Prato misto');
    if (!in_array($category, $category_options, true)) {
        $category = 'Prato misto';
    }

    $nutrient_values = [];
    $raw_nutrients = is_array($analysis['nutrientes'] ?? null) ? $analysis['nutrientes'] : [];
    foreach (nutrientes() as $key => $definition) {
        $value = $raw_nutrients[$key] ?? null;
        if ($value !== null && (!is_numeric($value) || !is_finite((float)$value) || (float)$value < 0 || (float)$value > 1000000)) {
            responderJson(502, ['erro' => 'A IA retornou valores nutricionais inválidos. Tente novamente.']);
        }
        $nutrient_values[$key] = $value === null ? null : (float)$value;
    }

    $confidence = $analysis['confianca'] ?? null;
    if (!is_numeric($confidence) || !is_finite((float)$confidence)) {
        $confidence = null;
    } else {
        $confidence = max(0, min(1, (float)$confidence));
    }
    $observation = $analysis['observacao'] ?? '';
    $observation = is_string($observation) ? trim($observation) : '';
    if (strlen($observation) > 500) {
        $observation = substr($observation, 0, 500);
    }

    $token = bin2hex(random_bytes(16));
    $_SESSION['meal_analysis'] = [
        'token' => $token,
        'created_at' => time(),
        'food_name' => $food_name,
        'category' => $category,
        'portion_g' => (float)$portion_g,
        'confidence' => $confidence,
        'observation' => $observation,
        'nutrients' => $nutrient_values,
    ];

    responderJson(200, [
        'token' => $token,
        'alimento' => $food_name,
        'categoria' => $category,
        'porcao_g' => (float)$portion_g,
        'confianca' => $confidence,
        'observacao' => $observation,
        'nutrientes' => $nutrient_values,
    ]);
}

if ($action === 'salvar') {
    $saved_analysis = $_SESSION['meal_analysis'] ?? null;
    $token = $input['analysis_token'] ?? '';
    if (!is_array($saved_analysis) || !is_string($token)
        || !hash_equals($saved_analysis['token'], $token)
        || time() - $saved_analysis['created_at'] > 900) {
        unset($_SESSION['meal_analysis']);
        responderJson(409, ['erro' => 'A análise expirou. Analise a refeição novamente antes de salvar.']);
    }

    $food_name = $input['alimento'] ?? $saved_analysis['food_name'];
    $food_name = is_string($food_name) ? trim($food_name) : '';
    $portion_g = $input['porcao_g'] ?? null;
    $id_tutelado = (int)($input['id_tutelado'] ?? 0);
    $data = $input['data'] ?? '';
    $hora = $input['hora'] ?? '';
    $reaction = $input['reacao'] ?? '';

    if ($food_name === '' || strlen($food_name) > 255) {
        responderJson(422, ['erro' => 'Informe um nome de alimento válido.']);
    }
    if (!is_numeric($portion_g) || !is_finite((float)$portion_g) || (float)$portion_g < 1 || (float)$portion_g > 4000) {
        responderJson(422, ['erro' => 'A porção deve estar entre 1 e 4000 gramas.']);
    }
    if (!validarDataHora($data, $hora)) {
        responderJson(422, ['erro' => 'Informe uma data e horário válidos.']);
    }
    if (!in_array($reaction, ['Aceitou', 'Parcial', 'Recusa'], true)) {
        responderJson(422, ['erro' => 'Selecione uma reação válida.']);
    }

    $stmt = $pdo->prepare('SELECT 1 FROM Tutela WHERE id_Tutor = ? AND id_Tutelado = ?');
    $stmt->execute([$id_tutor, $id_tutelado]);
    if (!$stmt->fetchColumn()) {
        responderJson(403, ['erro' => 'A pessoa assistida selecionada não pertence à sua conta.']);
    }

    $nutrient_columns = array_keys(nutrientes());
    $nutrient_per_100g = [];
    foreach ($nutrient_columns as $column) {
        $value = $saved_analysis['nutrients'][$column];
        $nutrient_per_100g[] = $value === null
            ? null
            : round(((float)$value / (float)$saved_analysis['portion_g']) * 100, 2);
    }

    $save_error = null;
    try {
        $pdo->beginTransaction();
        $food_columns = array_merge(['nome', 'categoria', 'quantidade'], $nutrient_columns, ['id_Tutor']);
        $placeholders = implode(', ', array_fill(0, count($food_columns), '?'));
        $sql = 'INSERT INTO Alimento (' . implode(', ', $food_columns) . ') VALUES (' . $placeholders . ')';
        $food_values = array_merge(
            [$food_name, $saved_analysis['category'], 100],
            $nutrient_per_100g,
            [$id_tutor]
        );
        $stmt = $pdo->prepare($sql);
        $stmt->execute($food_values);
        $id_alimento = (int)$pdo->lastInsertId();
        if ($id_alimento <= 0) {
            throw new RuntimeException('O banco não retornou o identificador do alimento.');
        }

        $stmt = $pdo->prepare("
            INSERT INTO Registro
                (data, hora, quantidade_g, quantidade_informada, unidade, reacao,
                 origem_estimativa, confianca_estimativa, observacao_estimativa,
                 id_Tutelado, id_Alimento)
            VALUES (?, ?, ?, ?, 'g', ?, 'gemini', ?, ?, ?, ?)
        ");
        $stmt->execute([
            $data,
            $hora,
            (float)$portion_g,
            (float)$portion_g,
            $reaction,
            $saved_analysis['confidence'],
            $saved_analysis['observation'],
            $id_tutelado,
            $id_alimento,
        ]);
        $pdo->commit();
    } catch (Throwable $exception) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        error_log('Falha ao salvar análise nutricional no histórico: ' . $exception->getMessage());
        $save_error = 'Não foi possível salvar no histórico. Verifique a configuração do banco de dados e tente novamente.';
    }

    if ($save_error !== null) {
        responderJson(500, ['erro' => $save_error]);
    }

    unset($_SESSION['meal_analysis']);
    responderJson(200, [
        'sucesso' => true,
        'redirect' => 'historico.php?id_tutelado=' . $id_tutelado,
    ]);
}

responderJson(400, ['erro' => 'Ação inválida.']);
