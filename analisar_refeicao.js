(function () {
  const form = document.getElementById('meal-form');
  if (!form) return;

  const status = document.getElementById('analysis-status');
  const result = document.getElementById('analysis-result');
  const fileInput = document.getElementById('foto');
  const descriptionInput = document.getElementById('descricao');
  const nameInput = document.getElementById('food-name');
  const portionInput = document.getElementById('portion-g');
  const nutrientList = document.getElementById('nutrient-list');
  const config = JSON.parse(document.getElementById('nutrient-config').textContent);
  let analysisToken = '';
  let originalPortion = 0;
  let nutrients = {};

  function clearAnalysis() {
    analysisToken = '';
    result.hidden = true;
  }

  function showStatus(message, isError) {
    status.textContent = message;
    status.classList.toggle('is-error', Boolean(isError));
  }

  function renderNutrients() {
    nutrientList.replaceChildren();
    const portion = Number(portionInput.value);
    config.forEach(function (item) {
      const term = document.createElement('dt');
      const value = document.createElement('dd');
      const perServing = nutrients[item.chave];
      term.textContent = item.rotulo;
      if (perServing === null || perServing === undefined || !originalPortion || !portion) {
        value.textContent = 'Não estimado';
      } else {
        const adjusted = Number(perServing) * portion / originalPortion;
        value.textContent = adjusted.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' ' + item.unidade;
      }
      nutrientList.append(term, value);
    });
  }

  fileInput.addEventListener('change', clearAnalysis);
  descriptionInput.addEventListener('input', clearAnalysis);
  portionInput.addEventListener('input', renderNutrients);

  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    clearAnalysis();

    if (!fileInput.files.length && !descriptionInput.value.trim()) {
      showStatus('Envie uma foto ou descreva a refeição.', true);
      return;
    }

    const button = document.getElementById('analyze-button');
    button.disabled = true;
    showStatus('Analisando a refeição. Isso pode levar alguns segundos...', false);

    try {
      const data = new FormData(form);
      data.append('action', 'analisar');
      const response = await fetch('https://your-supabase-edge-function-url/analisar_refeicao_api', {
        method: 'POST',
        headers: { 'X-CSRF-Token': document.getElementById('csrf-token').value },
        body: data
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.erro || 'Não foi possível analisar a refeição.');

      analysisToken = payload.token;
      originalPortion = Number(payload.porcao_g);
      nutrients = payload.nutrientes || {};
      nameInput.value = payload.alimento;
      portionInput.value = Math.round(originalPortion);
      document.getElementById('estimate-note').textContent =
        payload.observacao || 'Estimativa feita a partir da imagem e/ou descrição enviada.';
      document.getElementById('confidence').textContent = payload.confianca !== null
        && payload.confianca !== undefined
        && Number.isFinite(Number(payload.confianca))
        ? 'Confiança estimada pela IA: ' + Math.round(Number(payload.confianca) * 100) + '%'
        : 'A IA não informou um nível de confiança.';
      renderNutrients();
      result.hidden = false;
      showStatus('Revise o nome e a porção estimada antes de salvar.', false);
      result.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (error) {
      showStatus(error.message || 'Não foi possível analisar a refeição.', true);
    } finally {
      button.disabled = false;
    }
  });

  document.getElementById('save-button').addEventListener('click', async function () {
    if (!analysisToken) {
      showStatus('Faça uma nova análise antes de salvar.', true);
      return;
    }

    const button = this;
    button.disabled = true;
    showStatus('Salvando no histórico...', false);

    try {
      const response = await fetch('https://your-supabase-edge-function-url/analisar_refeicao_api', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': document.getElementById('csrf-token').value
        },
        body: JSON.stringify({
          action: 'salvar',
          analysis_token: analysisToken,
          alimento: nameInput.value.trim(),
          porcao_g: portionInput.value,
          id_tutelado: document.getElementById('id_tutelado').value,
          data: document.getElementById('data').value,
          hora: document.getElementById('hora').value,
          reacao: document.getElementById('reacao').value
        })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.erro || 'Não foi possível salvar no histórico.');
      window.location.href = payload.redirect;
    } catch (error) {
      showStatus(error.message || 'Não foi possível salvar no histórico.', true);
      button.disabled = false;
    }
  });
})();
