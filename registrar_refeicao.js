<?php
require 'seguranca.php';
iniciarSessaoSegura();
require 'conexao.php';
require 'medidas.php';

function e($texto) { return htmlspecialchars((string)$texto, ENT_QUOTES, 'UTF-8'); }

// Só entra quem fez login
if (!isset($_SESSION['id_Tutor'])) {
    header('Location: Login.php');
    exit;
}
$id_tutor = (int)$_SESSION['id_Tutor'];

// Pessoas assistidas deste tutor
$stmt = $pdo->prepare("
    SELECT t.id_Tutelado, t.nome FROM Tutelado t
    JOIN Tutela tl ON tl.id_Tutelado = t.id_Tutelado
    WHERE tl.id_Tutor = ? ORDER BY t.nome
");
$stmt->execute([$id_tutor]);
$tutelados = $stmt->fetchAll(PDO::FETCH_ASSOC);
$ids_tutelados_permitidos = array_map('intval', array_column($tutelados, 'id_Tutelado'));

// Alimentos com as medidas, agrupados por categoria
$stmt = $pdo->prepare("
    SELECT id_Alimento, nome, categoria, textura, sabor, cor, densidade_g_ml, g_colher_sopa, g_xicara
    FROM Alimento
    WHERE id_Tutor = ? OR is_shared = 1
    ORDER BY categoria, nome
");
$stmt->execute([$id_tutor]);
$alimentos = $stmt->fetchAll(PDO::FETCH_ASSOC);

$alimentos_por_id = [];
$mapa_medidas = [];
$por_categoria = [];
foreach ($alimentos as $a) {
    $id = (int)$a['id_Alimento'];
    $alimentos_por_id[$id] = $a;
    $mapa_medidas[$id] = fatoresAlimento($a);
    $por_categoria[$a['categoria'] ?: 'Outros'][] = $a;
}

$unidades        = unidadesMedida();
$reacoes_validas = ['Aceitou', 'Parcial', 'Recusa'];
$motivos_validos = ['Textura', 'Cor', 'Aroma', 'Sabor', 'Temperatura', 'Duvida'];

$erro = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    exigirCsrf();
    $reacao = $_POST['reacao'] ?? '';
    $motivo = $_POST['motivo_sensorial'] ?? '';
    $reacao = is_string($reacao) ? $reacao : '';
    $motivo = is_string($motivo) ? $motivo : '';
    $id_tutelado = filter_var($_POST['id_tutelado'] ?? null, FILTER_VALIDATE_INT) ?: 0;
    $id_alimento = filter_var($_POST['id_alimento'] ?? null, FILTER_VALIDATE_INT) ?: 0;
    $unidade = $_POST['unidade'] ?? 'g';
    $unidade = is_string($unidade) ? $unidade : '';
    $quantidade_input = $_POST['quantidade'] ?? '';
    $quantidade_raw = is_string($quantidade_input) ? str_replace(',', '.', $quantidade_input) : '';
    $quantidade  = is_numeric($quantidade_raw) ? (float)$quantidade_raw : 0;
    $data        = $_POST['data'] ?? '';
    $hora        = $_POST['hora'] ?? '';
    $data = is_string($data) ? $data : '';
    $hora = is_string($hora) ? $hora : '';

    if (!in_array($reacao, $reacoes_validas, true)) {
        $erro = 'Selecione uma reação válida.';
    } elseif (!in_array($id_tutelado, $ids_tutelados_permitidos, true)) {
        $erro = 'Pessoa assistida inválida.';
    } elseif (!isset($alimentos_por_id[$id_alimento])) {
        $erro = 'Selecione um alimento.';
    } elseif (!isset($unidades[$unidade])) {
        $erro = 'Selecione uma medida válida.';
    } elseif (!is_finite($quantidade) || $quantidade <= 0 || $quantidade > 10000) {
        $erro = 'Informe uma quantidade maior que zero.';
    } elseif (!dataIsoValida($data) || !horaIsoValida(substr($hora, 0, 5))) {
        $erro = 'Data ou hora inválida.';
    } else {
        // Converte a medida informada para gramas (o relatório trabalha em gramas)
        $gramas = paraGramas($alimentos_por_id[$id_alimento], $unidade, $quantidade);

        if ($gramas === null || $gramas <= 0) {
            $erro = 'Essa medida não está disponível para este alimento. Use gramas ou escolha outra medida.';
        } elseif ($gramas > 10000) {
            $erro = 'A quantidade convertida não pode exceder 10.000 g.';
        } else {
            // Motivo só vale quando houve recusa total ou parcial
            if ($reacao === 'Aceitou' || !in_array($motivo, $motivos_validos, true)) {
                $motivo = null;
            }

            try {
                $stmt = $pdo->prepare("
                    INSERT INTO Registro
                        (data, hora, quantidade_g, quantidade_informada, unidade, reacao, motivo_sensorial, id_Tutelado, id_Alimento)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ");
                $stmt->execute([$data, $hora, round($gramas, 2), $quantidade, $unidade, $reacao, $motivo, $id_tutelado, $id_alimento]);
                header('Location: historico.php?id_tutelado=' . $id_tutelado);
                exit;
            } catch (PDOException $ex) {
                error_log('Falha ao registrar refeição: ' . $ex->getMessage());
                $erro = 'Não foi possível salvar o registro. Confira se o alimento existe no banco.';
            }
        }
    }
}

// Valores que continuam no formulário se der erro
$sel_tutelado = (int)($_POST['id_tutelado'] ?? 0);
$sel_alimento = (int)($_POST['id_alimento'] ?? 0);
$sel_unidade  = $_POST['unidade'] ?? 'g';
$sel_reacao   = $_POST['reacao'] ?? '';
$sel_motivo   = $_POST['motivo_sensorial'] ?? '';
$mostrar_motivo = in_array($sel_reacao, ['Parcial', 'Recusa'], true);
?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Registrar Refeição - NutriTea</title>
    <link rel="stylesheet" href="css/style.css">
</head>
<body>
  <header>
    <div class="header-title">NutriTea</div>
    <a href="principal.php" style="color:white; text-decoration:none;">Voltar</a>
  </header>

  <div class="main-container">
    <h2 class="section-title">Registro de Refeição</h2>

    <?php if ($erro): ?>
      <p role="alert" style="color:#c62828;"><?= e($erro) ?></p>
    <?php endif; ?>

    <?php if (!$tutelados): ?>
      <div class="card">
        <p>Você ainda não tem nenhuma pessoa assistida cadastrada.</p>
        <p><a href="cadastrotutelado.php">Cadastrar tutelado</a></p>
      </div>
    <?php else: ?>
    <div class="card">
        <form method="POST" action="registrar_refeicao.php">
            <?= campoCsrf() ?>

            <div class="form-group">
                <label for="tutelado">Selecione a Pessoa Assistida</label>
                <select id="tutelado" name="id_tutelado" required>
                    <?php foreach ($tutelados as $t): ?>
                        <option value="<?= (int)$t['id_Tutelado'] ?>"
                            <?= (int)$t['id_Tutelado'] === $sel_tutelado ? 'selected' : '' ?>>
                            <?= e($t['nome']) ?>
                        </option>
                    <?php endforeach; ?>
                </select>
            </div>

            <div class="form-group">
                <label for="alimento">Selecione o Alimento</label>
                <select id="alimento" name="id_alimento" required>
                    <option value="">Escolha um alimento...</option>
                    <?php foreach ($por_categoria as $cat => $lista): ?>
                        <optgroup label="<?= e($cat) ?>">
                        <?php foreach ($lista as $a):
                            $atributos = array_filter([$a['textura'], $a['sabor'], $a['cor']]);
                            $rotulo = $a['nome'] . ($atributos ? ' (' . implode(', ', $atributos) . ')' : '');
                        ?>
                            <option value="<?= (int)$a['id_Alimento'] ?>"
                                <?= (int)$a['id_Alimento'] === $sel_alimento ? 'selected' : '' ?>>
                                <?= e($rotulo) ?>
                            </option>
                        <?php endforeach; ?>
                        </optgroup>
                    <?php endforeach; ?>
                </select>
            </div>

            <div class="grid-2">
                <div class="form-group">
                    <label for="data">Data</label>
                    <input type="date" id="data" name="data" value="<?= e($_POST['data'] ?? '') ?>" required>
                </div>
                <div class="form-group">
                    <label for="hora">Hora</label>
                    <input type="time" id="hora" name="hora" value="<?= e($_POST['hora'] ?? '') ?>" required>
                </div>
            </div>

            <div class="grid-2">
                <div class="form-group">
                    <label for="quantidade">Quantidade oferecida / consumida</label>
                    <input type="number" id="quantidade" name="quantidade" placeholder="Ex: 2" min="0.01" step="any"
                           value="<?= e($_POST['quantidade'] ?? '') ?>" required>
                </div>
                <div class="form-group">
                    <label for="unidade">Medida</label>
                    <select id="unidade" name="unidade">
                        <?php foreach ($unidades as $valor => $rotulo): ?>
                            <option value="<?= e($valor) ?>" <?= $sel_unidade === $valor ? 'selected' : '' ?>><?= e($rotulo) ?></option>
                        <?php endforeach; ?>
                    </select>
                </div>
            </div>
            <p id="equivalente" role="status" style="font-size:0.85rem; color:#595959; margin-bottom:10px;"></p>

            <div class="form-group">
                <label for="reacao">Reação Comportamental (RF02)</label>
                <select id="reacao" name="reacao" required onchange="toggleMotivoSensorial(this.value)">
                    <option value="">Selecione...</option>
                    <option value="Aceitou" <?= $sel_reacao === 'Aceitou' ? 'selected' : '' ?>>Aceitou Totalmente</option>
                    <option value="Parcial" <?= $sel_reacao === 'Parcial' ? 'selected' : '' ?>>Aceitação Parcial</option>
                    <option value="Recusa"  <?= $sel_reacao === 'Recusa'  ? 'selected' : '' ?>>Recusa Total</option>
                </select>
            </div>


            <div class="grid-2" style="margin-top: 20px;">
                <button type="button" class="btn" style="background:#888;" onclick="window.location.href='principal.php'">Cancelar</button>
                <button type="submit" class="btn-action">Salvar Registro</button>
            </div>
        </form>
    </div>
    <?php endif; ?>
  </div>

  <script>
    // Gramas em 1 unidade de cada medida, por alimento (null = indisponível)
    const medidas = <?= json_encode($mapa_medidas, JSON_FORCE_OBJECT) ?>;

    const selAlimento = document.getElementById('alimento');
    const selUnidade  = document.getElementById('unidade');
    const campoQtd    = document.getElementById('quantidade');
    const aviso       = document.getElementById('equivalente');

    function atualizarEquivalente() {
      const f = medidas[selAlimento.value];
      const q = parseFloat(campoQtd.value);
      if (!f || !(q > 0)) { aviso.textContent = ''; return; }

      const fator = f[selUnidade.value];
      if (fator === null || fator === undefined) {
        aviso.textContent = 'Medida indisponível para este alimento.';
        return;
      }
      if (selUnidade.value === 'g') { aviso.textContent = ''; return; }

      const g = q * fator;
      aviso.textContent = 'Equivale a cerca de ' + g.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' g.';
    }

    function atualizarMedidas() {
      const f = medidas[selAlimento.value] || { g: 1 };
      Array.from(selUnidade.options).forEach(function (o) {
        const fator = f[o.value];
        o.disabled = (fator === null || fator === undefined);
      });
      if (selUnidade.options[selUnidade.selectedIndex].disabled) {
        selUnidade.value = 'g';
      }
      atualizarEquivalente();
    }

    selAlimento.addEventListener('change', atualizarMedidas);
    selUnidade.addEventListener('change', atualizarEquivalente);
    campoQtd.addEventListener('input', atualizarEquivalente);
    if (selAlimento) atualizarMedidas();

    // Data e hora atuais por padrão (só se o campo estiver vazio)
    const agora = new Date();
    const campoData = document.getElementById('data');
    const campoHora = document.getElementById('hora');
    if (campoData && !campoData.value) campoData.value = agora.toLocaleDateString('en-CA');
    if (campoHora && !campoHora.value) campoHora.value = agora.toTimeString().substring(0, 5);

    function toggleMotivoSensorial(valor) {
      const box = document.getElementById('box-sensorial');
      box.style.display = (valor === 'Parcial' || valor === 'Recusa') ? 'block' : 'none';
    }
  </script>
  <script src="js/acessibilidade.js"></script>
</body>
</html>