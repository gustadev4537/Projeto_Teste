<?php
require 'seguranca.php';
iniciarSessaoSegura();
date_default_timezone_set('America/Sao_Paulo');
require 'conexao.php';

// Só entra quem fez login
if (!isset($_SESSION['id_Tutor'])) {
    header('Location: Login.php');
    exit;
}
$id_tutor = (int)$_SESSION['id_Tutor'];

function e($texto) { return htmlspecialchars((string)$texto, ENT_QUOTES, 'UTF-8'); }

function rotuloData($data) {
    if ($data === date('Y-m-d')) return 'Hoje';
    if ($data === date('Y-m-d', strtotime('-1 day'))) return 'Ontem';
    return date('d/m/Y', strtotime($data));
}

function gramas($valor) {
    return rtrim(rtrim(number_format((float)$valor, 2, ',', ''), '0'), ',');
}


function textoQuantidade($r) {
    $gramas = gramas($r['quantidade_g']);
    $rotulos = ['ml' => 'ml', 'colher_sopa' => 'colher(es) de sopa', 'xicara' => 'xícara(s)'];
    if (!empty($r['unidade']) && isset($rotulos[$r['unidade']])) {
        return gramas($r['quantidade_informada']) . ' ' . $rotulos[$r['unidade']] . ' (' . $gramas . ' g)';
    }
    return $gramas . ' g';
}

// Tutelados deste tutor
$stmt = $pdo->prepare("
    SELECT t.id_Tutelado, t.nome FROM Tutelado t
    JOIN Tutela tl ON tl.id_Tutelado = t.id_Tutelado
    WHERE tl.id_Tutor = ? ORDER BY t.nome
");
$stmt->execute([$id_tutor]);
$tutelados = $stmt->fetchAll(PDO::FETCH_ASSOC);
$ids_permitidos = array_map('intval', array_column($tutelados, 'id_Tutelado'));

// Tutelado selecionado: o da URL (se for deste tutor) ou o primeiro da lista
$id_tutelado = (int)($_GET['id_tutelado'] ?? $_POST['id_tutelado'] ?? 0);
if (!in_array($id_tutelado, $ids_permitidos, true)) {
    $id_tutelado = $ids_permitidos[0] ?? 0;
}
$nome_tutelado = '';
foreach ($tutelados as $t) {
    if ((int)$t['id_Tutelado'] === $id_tutelado) {
        $nome_tutelado = $t['nome'];
        break;
    }
}

$erro_exclusao = '';
// Excluir registro (só se o tutelado for deste tutor)
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['excluir_id'])) {
    exigirCsrf();
    $excluirId = filter_var($_POST['excluir_id'], FILTER_VALIDATE_INT) ?: 0;
    try {
        $stmt = $pdo->prepare("
            DELETE FROM Registro
            WHERE id_Registro = ?
              AND id_Tutelado IN (SELECT id_Tutelado FROM Tutela WHERE id_Tutor = ?)
        ");
        $stmt->execute([$excluirId, $id_tutor]);
        header('Location: historico.php?id_tutelado=' . $id_tutelado);
        exit;
    } catch (PDOException $exception) {
        error_log('Falha ao excluir registro de refeição: ' . $exception->getMessage());
        $erro_exclusao = 'Não foi possível excluir o registro agora.';
    }
}

// Filtros
$reacoes_validas = ['Aceitou', 'Parcial', 'Recusa'];
$filtro_alimento = trim($_GET['alimento'] ?? '');
$filtro_reacao   = $_GET['reacao'] ?? '';

$registros = [];
if ($id_tutelado > 0) {
    // Só os registros da pessoa selecionada
    $where  = ['r.id_Tutelado = ?'];
    $params = [$id_tutelado];

    if ($filtro_alimento !== '') {
        $where[]  = 'a.nome LIKE ?';
        $params[] = '%' . $filtro_alimento . '%';
    }
    if (in_array($filtro_reacao, $reacoes_validas, true)) {
        $where[]  = 'r.reacao = ?';
        $params[] = $filtro_reacao;
    }

    $sql = "
       SELECT r.id_Registro, r.data, r.hora, r.quantidade_g, r.quantidade_informada, r.unidade,
       r.reacao, r.motivo_sensorial, r.origem_estimativa,
       r.confianca_estimativa, r.observacao_estimativa, a.nome AS alimento
        FROM Registro r
        JOIN Alimento a ON a.id_Alimento = r.id_Alimento
        WHERE " . implode(' AND ', $where) . "
        ORDER BY r.data DESC, r.hora DESC
        LIMIT 100
    ";
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $registros = $stmt->fetchAll(PDO::FETCH_ASSOC);
}

$badges = [
    'Aceitou' => ['badge badge-aceitou', 'Aceitou', ''],
    'Parcial' => ['badge', 'Aceitação Parcial', 'background:#fff3e0; color:#e65100;'],
    'Recusa'  => ['badge badge-recusa', 'Recusa Total', ''],
];
?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Histórico Alimentar - NutriTea</title>
    <link rel="stylesheet" href="css/style.css">
</head>
<body>
  <header>
    <div class="header-title">NutriTea</div>
    <a href="principal.php?id_tutelado=<?= $id_tutelado ?>" style="color:white; text-decoration:none;">Voltar</a>
  </header>

  <div class="main-container">
    <h2 class="section-title">Histórico de Refeições<?= $nome_tutelado !== '' ? ' - ' . e($nome_tutelado) : '' ?></h2>

    <?php if (!$tutelados): ?>
        <div class="card">
            <p>Você ainda não tem nenhuma pessoa assistida cadastrada.</p>
            <p><a href="cadastrotutelado.php">Cadastrar tutelado</a></p>
        </div>
    <?php else: ?>

    <div class="card">
        <?php if ($erro_exclusao !== ''): ?>
          <p role="alert" style="color:#c62828;"><?= e($erro_exclusao) ?></p>
        <?php endif; ?>
        <form method="GET" action="historico.php">
            <?php if (count($tutelados) > 1): ?>
                <div class="form-group">
                    <label for="tutelado">Pessoa Assistida</label>
                    <select id="tutelado" name="id_tutelado" onchange="this.form.submit()">
                        <?php foreach ($tutelados as $t): ?>
                            <option value="<?= (int)$t['id_Tutelado'] ?>"
                                <?= (int)$t['id_Tutelado'] === $id_tutelado ? 'selected' : '' ?>>
                                <?= e($t['nome']) ?>
                            </option>
                        <?php endforeach; ?>
                    </select>
                </div>
            <?php else: ?>
                <input type="hidden" name="id_tutelado" value="<?= $id_tutelado ?>">
            <?php endif; ?>

            <div class="grid-2">
                <input type="text" name="alimento" value="<?= e($filtro_alimento) ?>" placeholder="Filtrar por alimento...">
                <select name="reacao" onchange="this.form.submit()">
                    <option value="">Todas as reações</option>
                    <option value="Aceitou" <?= $filtro_reacao === 'Aceitou' ? 'selected' : '' ?>>Aceitação Total</option>
                    <option value="Parcial" <?= $filtro_reacao === 'Parcial' ? 'selected' : '' ?>>Aceitação Parcial</option>
                    <option value="Recusa"  <?= $filtro_reacao === 'Recusa'  ? 'selected' : '' ?>>Recusas</option>
                </select>
            </div>
        </form>
    </div>

    <div class="card">
        <?php foreach ($registros as $r):
            $b = $badges[$r['reacao']] ?? ['badge', $r['reacao'], ''];
        ?>
            <div class="timeline-item">
                <div style="display:flex; justify-content:space-between;">
                   <strong><?= e($r['alimento']) ?> (<?= e(textoQuantidade($r)) ?>)</strong>
                    <span class="<?= e($b[0]) ?>" <?= $b[2] ? 'style="' . e($b[2]) . '"' : '' ?>><?= e($b[1]) ?></span>
                </div>
                <p style="font-size:0.85rem; color:#666; margin-top:4px;">
                    <?= e(rotuloData($r['data'])) ?> às <?= e(substr($r['hora'], 0, 5)) ?>
                    <?php if (!empty($r['motivo_sensorial'])): ?>
                        • Motivo Sensorial: <strong><?= e($r['motivo_sensorial']) ?></strong>
                    <?php endif; ?>
                    <?php if ($r['origem_estimativa'] === 'gemini'): ?>
                        • Estimativa por IA<?= $r['confianca_estimativa'] !== null
                            ? ' (' . number_format((float)$r['confianca_estimativa'] * 100, 0, ',', '.') . '% de confiança estimada)'
                            : '' ?>
                    <?php endif; ?>
                </p>
                <?php if ($r['origem_estimativa'] === 'gemini' && !empty($r['observacao_estimativa'])): ?>
                    <p class="ai-disclaimer"><?= e($r['observacao_estimativa']) ?></p>
                <?php endif; ?>
                <div style="margin-top:5px; font-size:0.8rem;">
                    <a href="editar_registro.php?id=<?= (int)$r['id_Registro'] ?>" style="color:var(--azul-escuro);">Editar</a> |
                    <form method="POST" action="historico.php" style="display:inline;"
                          onsubmit="return confirm('Deseja excluir este registro?');">
                        <input type="hidden" name="excluir_id" value="<?= (int)$r['id_Registro'] ?>">
                        <input type="hidden" name="id_tutelado" value="<?= $id_tutelado ?>">
                        <?= campoCsrf() ?>
                        <button type="submit" style="background:none; border:none; padding:0; cursor:pointer; font-size:inherit; color:var(--perigo);">Excluir</button>
                    </form>
                </div>
            </div>
        <?php endforeach; ?>

        <?php if (!$registros): ?>
            <p style="color:#666;">Nenhuma refeição encontrada para esta pessoa.</p>
        <?php endif; ?>
    </div>

    <?php endif; ?>
  </div>

  <script src="js/acessibilidade.js"></script>
</body>
</html>