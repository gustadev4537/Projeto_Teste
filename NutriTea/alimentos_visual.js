<?php
// alimentos_visual.php: imagem do alimento (arquivo em img/alimentos/) ou emoji como alternativa.

function normalizarTexto($t) {
    $t = mb_strtolower((string)$t, 'UTF-8');
    return strtr($t, [
        'á'=>'a','à'=>'a','â'=>'a','ã'=>'a','ä'=>'a','é'=>'e','è'=>'e','ê'=>'e','ë'=>'e',
        'í'=>'i','ì'=>'i','î'=>'i','ï'=>'i','ó'=>'o','ò'=>'o','ô'=>'o','õ'=>'o','ö'=>'o',
        'ú'=>'u','ù'=>'u','û'=>'u','ü'=>'u','ç'=>'c','ñ'=>'n',
    ]);
}

// "Brócolis Cozido" -> "brocolis-cozido"
function slugAlimento($nome) {
    $s = preg_replace('/[^a-z0-9]+/', '-', normalizarTexto($nome));
    return trim($s, '-');
}

// Caminho da foto (relativo ao site) ou null se o arquivo não existir
function urlImagemAlimento($nome) {
    $slug = slugAlimento($nome);
    if ($slug === '') return null;
    foreach (['jpg', 'jpeg', 'png', 'webp'] as $ext) {
        $rel = 'img/alimentos/' . $slug . '.' . $ext;
        if (is_file(__DIR__ . '/' . $rel)) {
            return $rel;
        }
    }
    return null;
}

// Emoji de reserva, por palavra do nome (a ordem importa: o primeiro que casar vence)
function emojiAlimento($nome, $categoria = '') {
    $n = normalizarTexto($nome);
    $palavras = [
        'agua de coco'=>'🥥', 'suco'=>'🥤', 'vitamina'=>'🥤', 'refrigerante'=>'🥤', 'achocolatado'=>'🥤', 'bebida'=>'🥤',
        'biscoito'=>'🍪', 'bolo'=>'🍰', 'chocolate'=>'🍫', 'sorvete'=>'🍨', 'pipoca'=>'🍿', 'chips'=>'🥔',
        'pao de queijo'=>'🍞', 'pizza'=>'🍕', 'lasanha'=>'🍝', 'macarrao'=>'🍝', 'strogonoff'=>'🍲',
        'panqueca'=>'🥞', 'omelete'=>'🍳', 'sopa'=>'🍲', 'caldo'=>'🍲', 'arroz'=>'🍚', 'cuscuz'=>'🌽',
        'tapioca'=>'🥞', 'aveia'=>'🌾', 'feijao'=>'🍲', 'lentilha'=>'🍲', 'grao-de-bico'=>'🍲', 'soja'=>'🍲',
        'ervilha seca'=>'🍲', 'tofu'=>'🍲', 'pasta de amendoim'=>'🥜',
        'iogurte'=>'🥛', 'leite'=>'🥛', 'queijo'=>'🧀', 'ricota'=>'🧀', 'requeijao'=>'🧀', 'pao'=>'🍞',
        'hamburguer'=>'🍔', 'nuggets'=>'🍗', 'frango'=>'🍗', 'peru'=>'🍗', 'presunto'=>'🥩', 'carne'=>'🥩',
        'lombo'=>'🥩', 'tilapia'=>'🐟', 'salmao'=>'🐟', 'atum'=>'🐟', 'sardinha'=>'🐟', 'ovo'=>'🍳',
        'batata-doce'=>'🍠', 'batata'=>'🥔', 'mandioca'=>'🥔', 'inhame'=>'🥔',
        'banana'=>'🍌', 'maca'=>'🍎', 'laranja'=>'🍊', 'tangerina'=>'🍊', 'pera'=>'🍐', 'morango'=>'🍓',
        'uva'=>'🍇', 'melancia'=>'🍉', 'melao'=>'🍈', 'mamao'=>'🍈', 'manga'=>'🥭', 'abacaxi'=>'🍍',
        'kiwi'=>'🥝', 'pessego'=>'🍑', 'ameixa'=>'🍑', 'goiaba'=>'🍐', 'abacate'=>'🥑', 'acerola'=>'🍒',
        'tomate'=>'🍅', 'cenoura'=>'🥕', 'beterraba'=>'🥕', 'brocolis'=>'🥦', 'couve-flor'=>'🥦', 'milho'=>'🌽',
        'pepino'=>'🥒', 'abobrinha'=>'🥒', 'chuchu'=>'🥒', 'alface'=>'🥬', 'couve'=>'🥬', 'espinafre'=>'🥬',
        'repolho'=>'🥬', 'pimentao'=>'🌶️', 'berinjela'=>'🍆', 'abobora'=>'🎃', 'ervilha'=>'🌱',
    ];
    foreach ($palavras as $chave => $emoji) {
        if (strpos($n, $chave) !== false) return $emoji;
    }

    $por_categoria = [
        'Fruta'=>'🍎', 'Legume'=>'🥕', 'Verdura'=>'🥬', 'Tubérculo'=>'🥔', 'Cereal'=>'🌾', 'Pão e massa'=>'🍞',
        'Leguminosa'=>'🍲', 'Carne'=>'🥩', 'Peixe'=>'🐟', 'Ovo'=>'🍳', 'Laticínio'=>'🥛', 'Oleaginosa'=>'🥜',
        'Doce'=>'🍰', 'Biscoito e snack'=>'🍪', 'Bebida'=>'🥤', 'Prato misto'=>'🍽️',
    ];
    return $por_categoria[$categoria] ?? '🍽️';
}

// HTML da imagem do alimento: foto se existir, senão emoji
function htmlImagemAlimento($nome, $categoria = '') {
    $url = urlImagemAlimento($nome);
    if ($url !== null) {
        return '<img src="' . htmlspecialchars($url, ENT_QUOTES, 'UTF-8') . '" alt="'
             . htmlspecialchars($nome, ENT_QUOTES, 'UTF-8') . '" loading="lazy">';
    }
    return '<span class="sug-emoji" aria-hidden="true">' . emojiAlimento($nome, $categoria) . '</span>';
}