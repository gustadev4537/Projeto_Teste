(() => {
  const STORAGE_KEY = 'nutriteaAccessibility';
  const defaults = {
    fontSize: 16,
    contrast: 'normal',
    colorMode: 'normal',
    letterSpacing: false,
    lineHeight: false,
    highlightLinks: false,
    readingGuide: false,
    readAloud: false,
    voiceRate: 1
  };

  let settings = { ...defaults, ...JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') };

  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  }

  function apply() {
    const root = document.documentElement;
    root.style.fontSize = settings.fontSize + 'px';

    root.classList.toggle('a11y-high-contrast', settings.contrast === 'high');
    root.classList.remove('a11y-protanopia', 'a11y-deuteranopia', 'a11y-tritanopia');
    if (settings.colorMode !== 'normal') {
      root.classList.add('a11y-' + settings.colorMode);
    }

    root.classList.toggle('a11y-spacing', settings.letterSpacing);
    root.classList.toggle('a11y-line-height', settings.lineHeight);
    root.classList.toggle('a11y-highlight-links', settings.highlightLinks);
    root.classList.toggle('a11y-reading-guide', settings.readingGuide);

    if (!settings.readingGuide && guide) {
      guide.remove();
      guide = null;
    }

    document.querySelectorAll('[data-a11y-font]').forEach((button) => {
      if (button.dataset.a11yFont === 'reset') {
        button.disabled = false;
        return;
      }
      button.disabled = button.dataset.a11yFont === 'decrease'
        ? settings.fontSize <= 14
        : settings.fontSize >= 24;
    });

    const fontStatus = document.querySelector('[data-a11y-font-status]');
    if (fontStatus) fontStatus.textContent = settings.fontSize + 'px';

    document.querySelectorAll('[data-a11y-setting]').forEach((button) => {
      const key = button.dataset.a11ySetting;
      const value = button.dataset.a11yValue;
      const pressed = key === 'contrast' || key === 'colorMode'
        ? settings[key] === value
        : settings[key] === true;
      button.setAttribute('aria-pressed', String(pressed));
    });

    save();
  }

  function createPanel() {
    if (document.querySelector('.a11y-launcher')) return;

    const launcher = document.createElement('button');
    launcher.type = 'button';
    launcher.className = 'a11y-launcher';
    launcher.setAttribute('aria-label', 'Abrir painel de acessibilidade');
    launcher.setAttribute('aria-expanded', 'false');
    launcher.setAttribute('aria-controls', 'a11y-panel');
    launcher.innerHTML = '<span aria-hidden="true">♿</span><span class="a11y-launcher-text">Acessibilidade</span>';

    const panel = document.createElement('section');
    panel.id = 'a11y-panel';
    panel.className = 'a11y-panel';
    panel.hidden = true;
    panel.setAttribute('aria-label', 'Opções de acessibilidade');

    panel.innerHTML = `
      <div class="a11y-panel-header">
        <h2>Acessibilidade</h2>
        <button type="button" class="a11y-close" aria-label="Fechar painel">×</button>
      </div>

      <div class="a11y-section">
        <h3>Tamanho do texto</h3>
        <div class="a11y-font-row">
          <button type="button" data-a11y-font="decrease" aria-label="Diminuir fonte">A−</button>
          <button type="button" data-a11y-font="reset" aria-label="Restaurar fonte padrão">A</button>
          <button type="button" data-a11y-font="increase" aria-label="Aumentar fonte">A+</button>
          <output data-a11y-font-status aria-live="polite">16px</output>
        </div>
      </div>

      <div class="a11y-section">
        <h3>Contraste</h3>
        <div class="a11y-options">
          <button type="button" data-a11y-setting="contrast" data-a11y-value="normal" aria-pressed="true">Normal</button>
          <button type="button" data-a11y-setting="contrast" data-a11y-value="high" aria-pressed="false">Alto contraste</button>
        </div>
      </div>

      <div class="a11y-section">
        <h3>Visão de cores</h3>
        <div class="a11y-options">
          <button type="button" data-a11y-setting="colorMode" data-a11y-value="normal" aria-pressed="true">Normal</button>
          <button type="button" data-a11y-setting="colorMode" data-a11y-value="protanopia" aria-pressed="false">Protanopia</button>
          <button type="button" data-a11y-setting="colorMode" data-a11y-value="deuteranopia" aria-pressed="false">Deuteranopia</button>
          <button type="button" data-a11y-setting="colorMode" data-a11y-value="tritanopia" aria-pressed="false">Tritanopia</button>
        </div>
      </div>

      <div class="a11y-section">
        <h3>Leitura e espaço</h3>
        <div class="a11y-options">
          <button type="button" data-a11y-setting="letterSpacing" data-a11y-value="true">Espaçar letras</button>
          <button type="button" data-a11y-setting="lineHeight" data-a11y-value="true">Mais espaçamento</button>
          <button type="button" data-a11y-setting="highlightLinks" data-a11y-value="true">Destacar links</button>
          <button type="button" data-a11y-setting="readingGuide" data-a11y-value="true">Guia de leitura</button>
        </div>
      </div>

      <div class="a11y-section">
        <h3>Leitura em voz alta</h3>
        <div class="a11y-options">
          <button type="button" data-a11y-speech="page" aria-label="Ler o conteúdo principal da página">🔊 Ler página</button>
          <button type="button" data-a11y-speech="selection" aria-label="Ler o texto selecionado">Ler seleção</button>
          <button type="button" data-a11y-speech="stop" aria-label="Parar leitura em voz alta">Parar</button>
        </div>
        <label class="a11y-rate-label" for="a11y-speech-rate">Velocidade da voz</label>
        <select id="a11y-speech-rate" class="a11y-speech-rate">
          <option value="0.7">Mais lenta</option>
          <option value="1" selected>Normal</option>
          <option value="1.25">Mais rápida</option>
        </select>
      </div>

      <button type="button" class="a11y-reset">Restaurar todas as opções</button>
    `;

    document.body.append(launcher, panel);

    launcher.addEventListener('click', () => {
      panel.hidden = !panel.hidden;
      launcher.setAttribute('aria-expanded', String(!panel.hidden));
      if (!panel.hidden) panel.querySelector('.a11y-close').focus();
    });

    panel.querySelector('.a11y-close').addEventListener('click', () => {
      panel.hidden = true;
      launcher.setAttribute('aria-expanded', 'false');
      launcher.focus();
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !panel.hidden) {
        panel.hidden = true;
        launcher.setAttribute('aria-expanded', 'false');
        launcher.focus();
      }
    });

    panel.querySelectorAll('[data-a11y-font]').forEach((button) => {
      button.addEventListener('click', () => {
        const action = button.dataset.a11yFont;
        if (action === 'decrease') settings.fontSize -= 2;
        if (action === 'increase') settings.fontSize += 2;
        if (action === 'reset') settings.fontSize = 16;
        apply();
      });
    });

    panel.querySelectorAll('[data-a11y-setting]').forEach((button) => {
      button.addEventListener('click', () => {
        const key = button.dataset.a11ySetting;
        const value = button.dataset.a11yValue;

        if (key === 'contrast' || key === 'colorMode') {
          settings[key] = value;
        } else {
          settings[key] = settings[key] === true ? false : true;
          button.setAttribute('aria-pressed', String(settings[key]));
        }
        apply();
      });
    });

    const speechRate = panel.querySelector('#a11y-speech-rate');
    speechRate.value = String(settings.voiceRate || 1);
    speechRate.addEventListener('change', () => {
      settings.voiceRate = parseFloat(speechRate.value);
      save();
    });

    panel.querySelectorAll('[data-a11y-speech]').forEach((button) => {
      button.addEventListener('click', () => {
        const action = button.dataset.a11ySpeech;

        if (!('speechSynthesis' in window)) {
          alert('Leitura em voz alta não é suportada neste navegador. Use TalkBack ou outro leitor de tela do dispositivo.');
          return;
        }

        if (action === 'stop') {
          window.speechSynthesis.cancel();
          return;
        }

        let texto = '';
        if (action === 'selection') {
          texto = limparTextoParaVoz(window.getSelection()?.toString().trim() || '');
          if (!texto) {
            alert('Selecione o texto que deseja ouvir antes de tocar em Ler seleção.');
            return;
          }
        } else {
          const principal = document.querySelector('.main-container') || document.body;
          texto = limparTextoParaVoz(principal.innerText);
        }

        if (!texto) return;

        window.speechSynthesis.cancel();
        const voz = new SpeechSynthesisUtterance(limparTextoParaVoz(texto));
        voz.lang = 'pt-BR';
        voz.rate = settings.voiceRate || 1;
        window.speechSynthesis.speak(voz);
      });
    });

    panel.querySelector('.a11y-reset').addEventListener('click', () => {
      settings = { ...defaults };
      localStorage.removeItem(STORAGE_KEY);
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      apply();
      speechRate.value = '1';
    });

    apply();
  }

  let guide = null;

  function updateReadingGuide(event) {
    if (!document.documentElement.classList.contains('a11y-reading-guide')) return;
    if (!guide) {
      guide = document.createElement('div');
      guide.className = 'a11y-reading-guide-line';
      guide.setAttribute('aria-hidden', 'true');
      document.body.appendChild(guide);
    }
    guide.style.top = event.clientY + 'px';
  }

  document.addEventListener('DOMContentLoaded', createPanel);
  document.addEventListener('mousemove', updateReadingGuide);

  const accessibilityCss = document.createElement('link');
  accessibilityCss.rel = 'stylesheet';
  accessibilityCss.href = 'css/acessibilidade.css';
  accessibilityCss.id = 'nutritea-accessibility-css';
  document.head.appendChild(accessibilityCss);

  function limparTextoParaVoz(texto) {
    return texto
      .replace(/[\p{Extended_Pictographic}\p{Emoji_Presentation}]/gu, '')
      .replace(/\uFE0F|\uFE0E|\u200D/gu, '')
      .replace(/[\u{1F1E6}-\u{1F1FF}]{2}/gu, '')
      .replace(/[\u{1F3FB}-\u{1F3FF}]/gu, '')
      .replace(/[#*0-9]\uFE0F?\u20E3/gu, '')
      .replace(/\s+/g, ' ')
      .replace(/\s+([,.!?;])/g, '$1')
      .trim();
  }
})();
