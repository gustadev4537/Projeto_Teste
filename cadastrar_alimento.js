<?php
require 'seguranca.php';
iniciarSessaoSegura();
require 'conexao.php';
require 'nutrientes.php';

function e($texto) { return htmlspecialchars((string)$texto, ENT_QUOTES, 'UTF-8'); }

// Só entra quem fez login
if (!isset($_SESSION['id_Tutor'])) {
    header('Location: Login.php');
    exit;
}
$id_tutor = (int)$_SESSION['id_Tutor'];

$nutrientes = nutrientes();
$grupos = array_values(array_unique(array_column($nutrientes, 'grupo')));

// Listas padronizadas. Pode acrescentar ou remover opções à vontade.
// Importante: a análise de padrões do relatório só funciona se os valores forem sempre escritos igual.
$atributos = [
    'categoria' => ['Categoria', [
        'Fruta', 'Legume', 'Verdura', 'Tubérculo', 'Cereal', 'Pão e massa', 'Leguminosa',
        'Carne', 'Peixe', 'Ovo', 'Laticínio', 'Oleaginosa', 'Doce', 'Biscoito e snack',
        'Bebida', 'Prato misto', 'Outro',
    ]],
    'textura' => ['Textura', [
        'Crocante', 'Macio', 'Pastoso', 'Cremoso', 'Líquido', 'Firme', 'Duro', 'Granulado',
        'Fibroso', 'Elástico', 'Esfarelento', 'Escorregadio', 'Com pedaços (misto)',
    ]],
    'sabor' => ['Sabor', [
        'Doce', 'Salgado', 'Azedo', 'Amargo', 'Agridoce', 'Picante', 'Umami (saboroso)',
        'Adstringente', 'Neutro',
    ]],
    'aroma' => ['Aroma', [
        'Sem cheiro', 'Suave', 'Forte', 'Frutado', 'Adocicado', 'Defumado', 'Terroso', 'Condimentado',
    ]],
    'cor' => ['Cor', [
        'Branco', 'Bege', 'Amarelo', 'Laranja', 'Vermelho', 'Rosa', 'Roxo', 'Verde',
        'Marrom', 'Preto', 'Colorido (misto)',
    ]],
    'temperatura' => ['Temperatura', [
        'Gelado', 'Frio', 'Ambiente', 'Morno', 'Quente',
    ]],
];

function texto($chave) {
    $valor = $_POST[$chave] ?? '';
    if (!is_string($valor)) {
        return null;
    }
    $v = trim($valor);
    return $v === '' ? null : $v;
}
function escolha($chave, $lista) {
    $v = $_POST[$chave] ?? '';
    return is_string($v) && in_array($v, $lista, true) ? $v : null;
}
function numero($chave) {
    $valor = $_POST[$chave] ?? '';
    if (!is_string($valor)) {
        return null;
    }
    $v = trim($valor);
    return $v === '' ? null : (float)str_replace(',', '.', $v);
}

// Referências por 100 g (se a tabela não existir, segue sem autopreenchimento)
try {
    $referencias = $pdo->query("SELECT * FROM AlimentoReferencia ORDER BY nome")
                       ->fetchAll(PDO::FETCH_ASSOC);
} catch (PDOException $ex) {
    $referencias = [];
}

$erro = '';
$ok = isset($_GET['ok']);

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    exigirCsrf();
    $nome = texto('nome');

    if ($nome === null || strlen($nome) > 255) {
        $erro = 'Informe o nome do alimento.';
    } else {
        $valoresNutricionaisValidos = true;
        foreach (array_keys($nutrientes) as $coluna) {
            $valorBruto = $_POST[$coluna] ?? '';
            if (!is_string($valorBruto)) {
                $valoresNutricionaisValidos = false;
                break;
            }
            $bruto = trim($valorBruto);
            if ($bruto !== '') {
                $numero = str_replace(',', '.', $bruto);
                if (!is_numeric($numero) || !is_finite((float)$numero) || (float)$numero < 0 || (float)$numero > 1000000) {
                    $valoresNutricionaisValidos = false;
                    break;
                }
            }
        }
        if (!$valoresNutricionaisValidos) {
            $erro = 'Informe valores nutricionais numéricos entre 0 e 1.000.000.';
        }
        if ($erro === '') {
        try {
            // As colunas dos nutrientes vêm da lista fixa de nutrientes.php (não do usuário)
            $cols_nut = array_keys($nutrientes);
            $sql = "INSERT INTO Alimento
                        (nome, categoria, textura, quantidade, cor, aroma, temperatura, sabor, "
                        . implode(', ', $cols_nut) . ", id_Tutor)
                    VALUES (" . implode(', ', array_fill(0, 9 + count($cols_nut), '?')) . ")";

            $valores = [
                $nome,
                escolha('categoria',   $atributos['categoria'][1]),
                escolha('textura',     $atributos['textura'][1]),
                100, // os nutrientes são sempre por 100 g
                escolha('cor',         $atributos['cor'][1]),
                escolha('aroma',       $atributos['aroma'][1]),
                escolha('temperatura', $atributos['temperatura'][1]),
                escolha('sabor',       $atributos['sabor'][1]),
            ];
            foreach ($cols_nut as $col) {
                $valores[] = numero($col);
            }
            $valores[] = $id_tutor;

            $stmt = $pdo->prepare($sql);
            $stmt->execute($valores);
            header('Location: cadastrar_alimento.php?ok=1');
            exit;
        } catch (PDOException $ex) {
            error_log('Falha ao cadastrar alimento: ' . $ex->getMessage());
            $erro = 'Não foi possível salvar. Confira se o tutor existe no banco.';
        }
        }
    }
}
?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Cadastrar Alimento - NutriTea</title>
    <link rel="stylesheet" href="css/style.css">
</head>
<body>
  <header>
    <div class="header-title">NutriTea</div>
    <a href="principal.php" style="color:white; text-decoration:none;">Voltar</a>
  </header>

  <div class="main-container">
    <h2 class="section-title">Cadastrar Alimento</h2>

    <?php if ($ok): ?>
      <p role="status" style="color:#2e7d32;">Alimento cadastrado com sucesso!</p>
    <?php endif; ?>
    <?php if ($erro): ?>
      <p role="alert" style="color:#c62828;"><?= e($erro) ?></p>
    <?php endif; ?>

    <div class="card">
      <form method="POST" action="cadastrar_alimento.php">
        <?= campoCsrf() ?>

        <div class="form-group">
          <label for="nome">Nome do alimento</label>
          <input type="text" id="nome" name="nome" list="lista-alimentos"
                 value="<?= e($_POST['nome'] ?? '') ?>" required>
          <datalist id="lista-alimentos">
            <?php foreach ($referencias as $r): ?>
              <option value="<?= e($r['nome']) ?>">
            <?php endforeach; ?>
          </datalist>
        </div>

        <p id="aviso-auto" role="status" style="font-size:0.85rem; color:#595959; margin-bottom:10px;"></p>

        <?php foreach ($atributos as $campo => [$rotulo, $opcoes]):
            $atual = $_POST[$campo] ?? '';
        ?>
          <div class="form-group">
            <label for="<?= $campo ?>"><?= e($rotulo) ?></label>
            <select id="<?= $campo ?>" name="<?= $campo ?>">
              <option value="">Selecione...</option>
              <?php foreach ($opcoes as $o): ?>
                <option value="<?= e($o) ?>" <?= $atual === $o ? 'selected' : '' ?>><?= e($o) ?></option>
              <?php endforeach; ?>
            </select>
          </div>
        <?php endforeach; ?>

        <?php foreach ($grupos as $g): ?>
          <p style="font-weight:bold; margin-top:20px; margin-bottom:10px;"><?= e($g) ?> (por 100 g do alimento)</p>
          <?php foreach ($nutrientes as $col => $n): if ($n['grupo'] !== $g) continue; ?>
            <div class="form-group">
              <label for="<?= $col ?>"><?= e($n['rotulo']) ?> (<?= e($n['un']) ?>)</label>
              <input type="number" id="<?= $col ?>" name="<?= $col ?>" min="0" step="0.01" inputmode="decimal"
                     value="<?= e($_POST[$col] ?? '') ?>">
            </div>
          <?php endforeach; ?>
        <?php endforeach; ?>

        <div class="grid-2" style="margin-top: 20px;">
          <button type="button" class="btn" style="background:#888;" onclick="window.location.href='principal.php'">Cancelar</button>
          <button type="submit" class="btn-action">Salvar Alimento</button>
        </div>
      </form>
    </div>
  </div>

  <script>
    const referencias = <?= json_encode($referencias, JSON_NUMERIC_CHECK) ?>;
    const campos = <?= json_encode(array_keys($nutrientes)) ?>;
    const aviso = document.getElementById('aviso-auto');

    // Ao escolher um alimento da lista, preenche os nutrientes (por 100 g)
    document.getElementById('nome').addEventListener('input', function () {
      const nome = this.value.trim().toLowerCase();
      const ref = referencias.find(r => r.nome.toLowerCase() === nome);
      if (!ref) { aviso.textContent = ''; return; }

      campos.forEach(c => {
        const campo = document.getElementById(c);
        if (campo) campo.value = (ref[c] === null || ref[c] === undefined) ? '' : ref[c];
      });
      aviso.textContent = 'Valores nutricionais preenchidos a partir da referência de ' + ref.nome + '. Você pode editá-los.';
    });
  </script>
  <script src="js/acessibilidade.js"></script>
</body>
</html>