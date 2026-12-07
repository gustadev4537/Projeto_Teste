<?php
require 'seguranca.php';
iniciarSessaoSegura();
require 'conexao.php';

function e($texto) { return htmlspecialchars((string)$texto, ENT_QUOTES, 'UTF-8'); }

// Só entra quem fez login
if (!isset($_SESSION['id_Tutor'])) {
    header('Location: Login.php');
    exit;
}
$id_tutor = (int)$_SESSION['id_Tutor'];

$id = filter_var($_GET['id'] ?? $_POST['id_registro'] ?? null, FILTER_VALIDATE_INT) ?: 0;

// Carrega o registro (só se o tutelado for deste tutor)
$stmt = $pdo->prepare("
    SELECT * FROM Registro
    WHERE id_Registro = ?
      AND id_Tutelado IN (SELECT id_Tutelado FROM Tutela WHERE id_Tutor = ?)
");
$stmt->execute([$id, $id_tutor]);
$registro = $stmt->fetch(PDO::FETCH_ASSOC);

if (!$registro) {
    header('Location: historico.php');
    exit;
}

// Listas para os selects
$stmt = $pdo->prepare("
    SELECT t.id_Tutelado, t.nome FROM Tutelado t
    JOIN Tutela tl ON tl.id_Tutelado = t.id_Tutelado
    WHERE tl.id_Tutor = ? ORDER BY t.nome
");
$stmt->execute([$id_tutor]);
$tutelados = $stmt->fetchAll(PDO::FETCH_ASSOC);
$ids_tutelados_permitidos = array_map('intval', array_column($tutelados, 'id_Tutelado'));

$stmt = $pdo->prepare('
    SELECT id_Alimento, nome, textura, sabor, cor
    FROM Alimento
    WHERE id_Tutor = ? OR is_shared = 1
    ORDER BY nome
');
$stmt->execute([$id_tutor]);
$alimentos = $stmt->fetchAll(PDO::FETCH_ASSOC);
$ids_alimentos_permitidos = array_map('intval', array_column($alimentos, 'id_Alimento'));

$reacoes = [
    'Aceitou' => 'Aceitou Totalmente',
    'Parcial' => 'Aceitação Parcial',
    'Recusa'  => 'Recusa Total',
];
$motivos = [
    'Textura'     => 'Textura (Ex: muito pastoso, crocante demais)',
    'Cor'         => 'Cor (Ex: rejeitou a cor do alimento)',
    'Aroma'       => 'Aroma (Ex: cheiro muito forte)',
    'Temperatura' => 'Temperatura (Ex: frio / quente demais)',
    'Duvida'      => 'Não sabe o motivo',
];

$erro = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    exigirCsrf();
    $data = $_POST['data'] ?? '';
    $hora = $_POST['hora'] ?? '';
    $data = is_string($data) ? $data : '';
    $hora = is_string($hora) ? $hora : '';
    $quantidade_input = $_POST['quantidade'] ?? '';
    $quantidade_raw = is_string($quantidade_input) ? str_replace(',', '.', $quantidade_input) : '';
    $quantidade = is_numeric($quantidade_raw) ? (float)$quantidade_raw : 0;
    $reacao = $_POST['reacao'] ?? '';
    $motivo = $_POST['motivo_sensorial'] ?? '';
    $reacao = is_string($reacao) ? $reacao : '';
    $motivo = is_string($motivo) ? $motivo : '';
    $id_tutelado = filter_var($_POST['id_tutelado'] ?? null, FILTER_VALIDATE_INT) ?: 0;
    $id_alimento = filter_var($_POST['id_alimento'] ?? null, FILTER_VALIDATE_INT) ?: 0;

    // Se der erro, o formulário continua com o que foi digitado
    $registro = array_merge($registro, [
        'data' => $data, 'hora' => $hora, 'quantidade_g' => $quantidade,
        'reacao' => $reacao, 'motivo_sensorial' => $motivo,
        'id_Tutelado' => $id_tutelado, 'id_Alimento' => $id_alimento,
    ]);

    if (!isset($reacoes[$reacao])) {
        $erro = 'Selecione uma reação válida.';
    } elseif (!is_finite($quantidade) || $quantidade <= 0 || $quantidade > 10000) {
        $erro = 'Informe uma quantidade maior que zero.';
    } elseif (!in_array($id_tutelado, $ids_tutelados_permitidos, true)) {
        $erro = 'Pessoa assistida inválida.';
    } elseif (!in_array($id_alimento, $ids_alimentos_permitidos, true)) {
        $erro = 'Alimento inválido.';
    } elseif (!dataIsoValida($data) || !horaIsoValida(substr($hora, 0, 5))) {
        $erro = 'Data ou hora inválida.';
    } else {
        // Motivo só vale quando houve recusa total ou parcial
        if ($reacao === 'Aceitou' || !isset($motivos[$motivo])) {
            $motivo = null;
        }

        try {
           $stmt = $pdo->prepare("
    UPDATE Registro
    SET data = ?, hora = ?, quantidade_g = ?, quantidade_informada = ?, unidade = 'g',
        reacao = ?, motivo_sensorial = ?, id_Tutelado = ?, id_Alimento = ?
    WHERE id_Registro = ?
      AND id_Tutelado IN (SELECT id_Tutelado FROM Tutela WHERE id_Tutor = ?)
");
$stmt->execute([$data, $hora, $quantidade, $quantidade, $reacao, $motivo, $id_tutelado, $id_alimento, $id, $id_tutor]);
            header('Location: historico.php');
            exit;
        } catch (PDOException $ex) {
            error_log('Falha ao editar registro de refeição: ' . $ex->getMessage());
            $erro = 'Não foi possível salvar. Confira se o alimento e o tutelado existem no banco.';
        }
    }
}

$mostrar_motivo = in_array($registro['reacao'], ['Parcial', 'Recusa'], true);
?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Editar Registro - NutriTeia</title>
    <link rel="stylesheet" href="css/style.css">
</head>
<body>
  <header>
    <div class="header-title">NutriTeia</div>
    <a href="historico.php" style="color:white; text-decoration:none;">Voltar</a>
  </header>

  <div class="main-container">
    <h2 class="section-title">Editar Registro de Refeição</h2>

    <?php if ($erro): ?>
      <p style="color:#c62828;"><?= e($erro) ?></p>
    <?php endif; ?>

    <div class="card">
        <form method="POST" action="editar_registro.php">
            <?= campoCsrf() ?>
            <input type="hidden" name="id_registro" value="<?= (int)$registro['id_Registro'] ?>">

            <div class="form-group">
                <label for="tutelado">Pessoa Assistida</label>
                <select id="tutelado" name="id_tutelado" required>
                    <?php foreach ($tutelados as $t): ?>
                        <option value="<?= (int)$t['id_Tutelado'] ?>"
                            <?= (int)$t['id_Tutelado'] === (int)$registro['id_Tutelado'] ? 'selected' : '' ?>>
                            <?= e($t['nome']) ?>
                        </option>
                    <?php endforeach; ?>
                </select>
            </div>

            <div class="form-group">
                <label for="alimento">Alimento</label>
                <select id="alimento" name="id_alimento" required>
                    <?php foreach ($alimentos as $a):
                        $atributos = array_filter([$a['textura'], $a['sabor'], $a['cor']]);
                        $rotulo = $a['nome'] . ($atributos ? ' (' . implode(', ', $atributos) . ')' : '');
                    ?>
                        <option value="<?= (int)$a['id_Alimento'] ?>"
                            <?= (int)$a['id_Alimento'] === (int)$registro['id_Alimento'] ? 'selected' : '' ?>>
                            <?= e($rotulo) ?>
                        </option>
                    <?php endforeach; ?>
                </select>
            </div>

            <div class="grid-2">
                <div class="form-group">
                    <label for="data">Data</label>
                    <input type="date" id="data" name="data" value="<?= e($registro['data']) ?>" required>
                </div>
                <div class="form-group">
                    <label for="hora">Hora</label>
                    <input type="time" id="hora" name="hora" value="<?= e(substr($registro['hora'], 0, 5)) ?>" required>
                </div>
            </div>

            <div class="form-group">
                <label for="quantidade">Quantidade Oferecida / Consumida (g)</label>
                <input type="number" id="quantidade" name="quantidade" min="0.01" step="any"
                       value="<?= e($registro['quantidade_g']) ?>" required>
            </div>

            <div class="form-group">
                <label for="reacao">Reação Comportamental (RF02)</label>
                <select id="reacao" name="reacao" required onchange="toggleMotivoSensorial(this.value)">
                    <?php foreach ($reacoes as $valor => $rotulo): ?>
                        <option value="<?= e($valor) ?>" <?= $registro['reacao'] === $valor ? 'selected' : '' ?>>
                            <?= e($rotulo) ?>
                        </option>
                    <?php endforeach; ?>
                </select>
            </div>

           

            <div class="grid-2" style="margin-top: 20px;">
                <button type="button" class="btn" style="background:#888;" onclick="window.location.href='historico.php'">Cancelar</button>
                <button type="submit" class="btn-action">Salvar Alterações</button>
            </div>
        </form>
    </div>
  </div>

  <script>
    function toggleMotivoSensorial(valor) {
      const box = document.getElementById('box-sensorial');
      box.style.display = (valor === 'Parcial' || valor === 'Recusa') ? 'block' : 'none';
    }
  </script>
  <script src="js/acessibilidade.js"></script>
</body>
</html>