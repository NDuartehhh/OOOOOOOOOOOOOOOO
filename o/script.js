/*
  script.js — lógica interativa para a página de chat.

  Este script inicializa animações com GSAP/ScrollTrigger,
  gerencia o estado do chat em memória e realiza chamadas
  à API PHP para armazenar e recuperar mensagens. Quando
  integrado a um backend real, substitua os métodos em
  Transport por chamadas que retornem respostas geradas
  por IA.
*/

// Registrar o plugin ScrollTrigger
gsap.registerPlugin(ScrollTrigger);

// Animações de entrada
gsap.to('.fade-up', { y: 0, opacity: 1, duration: 0.9, ease: 'power2.out', delay: 0.1 });
gsap.to('.hero-mockup', {
  scrollTrigger: { trigger: '.hero-mockup', start: 'top bottom' },
  opacity: 1,
  scale: 1,
  duration: 1.1,
  ease: 'power2.out',
  delay: 0.15
});
gsap.to('.cards .card', {
  scrollTrigger: { trigger: '.cards', start: 'top 85%' },
  y: 0,
  opacity: 1,
  stagger: 0.12,
  duration: 0.9,
  ease: 'power2.out'
});
gsap.to('.parallax-img', {
  scrollTrigger: { scrub: true, start: 'top bottom', end: 'bottom top' },
  y: -120,
  ease: 'none'
});

/*
  ChatStore — armazena mensagens e notifica listeners ao mudar.
  Uma sessão de chat é mantida em memória; adapte para persistir
  em banco de dados conforme necessário. Mensagens possuem id,
  role ('user' | 'assistant'), conteúdo e indicador de streaming
  (não utilizado aqui, mas útil para SSE).
*/
const ChatStore = (() => {
  const state = { messages: [], mode: 'automatic', sessionId: null };
  const listeners = new Set();
  function notify() {
    listeners.forEach(fn => fn({ ...state }));
  }
  return {
    get() {
      return { ...state };
    },
    addMessage(msg) {
      state.messages.push(msg);
      notify();
    },
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    }
  };
})();

/*
  UI — responsável por renderizar as mensagens no DOM e por
  atualizações incrementais. Se desejar suporte a streaming,
  expanda o método appendStreamChunk.
*/
const UI = (() => {
  const thread = document.getElementById('chat-thread');
  function template({ id, role, content }) {
    const isUser = role === 'user';
    const bubble = `
      <div class="max-w-[85%] ${isUser ? 'ml-auto' : ''}">
        <div class="${isUser ? 'bg-white/10' : 'bg-white/5'} bd rounded-2xl px-4 py-3">
          <p class="text-[15px] leading-relaxed">${content}</p>
        </div>
      </div>
    `;
    return `<div class="flex ${isUser ? 'justify-end' : ''}">${bubble}</div>`;
  }
  function render(state) {
    if (!state.messages.length) {
      thread.classList.add('hidden');
      return;
    }
    thread.classList.remove('hidden');
    thread.innerHTML = state.messages.map(m => template(m)).join('');
    thread.scrollTo({ top: thread.scrollHeight });
  }
  ChatStore.onChange(render);
  return {
    addAssistantMessage(content) {
      const id = crypto.randomUUID();
      ChatStore.addMessage({ id, role: 'assistant', content });
    }
  };
})();

/*
  Transport — módulo responsável por enviar prompts e receber
  respostas. Utiliza fetch para fazer POST na API PHP.
  Substitua a URL 'api.php' conforme o caminho do backend.
*/
const Transport = (() => {
  async function sendPrompt(prompt) {
    try {
      const response = await fetch('api.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt })
      });
      if (!response.ok) {
        throw new Error('Erro na requisição: ' + response.status);
      }
      const data = await response.json();
      return data;
    } catch (e) {
      console.error(e);
      return { reply: 'Desculpe, ocorreu um erro ao buscar a resposta.' };
    }
  }
  return { sendPrompt };
})();

/*
  Controle do formulário — envia a pergunta, adiciona a mensagem
  do usuário ao estado e chama a API. Assim que a resposta
  retornar, adiciona uma mensagem do assistente. Se quiser
  suportar streaming SSE/WebSockets, adapte este controle.
*/
(function () {
  const form = document.getElementById('chat-form');
  const input = document.getElementById('chat-input');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const prompt = (input.value || '').trim();
    if (!prompt) {
      form.classList.add('ring-2', 'ring-red-400/50');
      setTimeout(() => form.classList.remove('ring-2', 'ring-red-400/50'), 450);
      return;
    }
    // Limpar campo
    input.value = '';
    // Adicionar mensagem do usuário
    ChatStore.addMessage({ id: crypto.randomUUID(), role: 'user', content: prompt });
    // Chamar API
    const data = await Transport.sendPrompt(prompt);
    const reply = data.reply || data.message || 'Resposta não encontrada.';
    UI.addAssistantMessage(reply);
  });

  // Alternância de tema: adiciona/remova classe 'active' no botão
  const themeToggle = document.getElementById('theme-toggle');
  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      themeToggle.classList.toggle('active');
    });
  }
  // ============================== Menu de Seleção de Modo ==============================
  // Quando o usuário clicar no botão de modo (Rápido/Automático/etc.), exibe um menu
  // suspenso com opções. A opção selecionada atualiza o texto do botão e mostra um
  // ícone de check ao lado da opção escolhida. O menu é fechado ao selecionar uma
  // opção ou ao clicar fora dele. Cores e estilo combinam com a paleta azul.
  const modeBtnEl = document.getElementById('mode-btn');
  const modeMenuEl = document.getElementById('mode-menu');
  if (modeBtnEl && modeMenuEl) {
    // Alternar a visibilidade do menu ao clicar no botão
    modeBtnEl.addEventListener('click', (ev) => {
      ev.stopPropagation();
      modeMenuEl.classList.toggle('hidden');
    });
    // Fechar menu ao clicar fora
    document.addEventListener('click', (ev) => {
      if (!modeMenuEl.contains(ev.target) && !modeBtnEl.contains(ev.target)) {
        modeMenuEl.classList.add('hidden');
      }
    });
    // Atualizar seleção
    const optionButtons = modeMenuEl.querySelectorAll('button[data-mode]');
    optionButtons.forEach((btn) => {
      btn.addEventListener('click', (ev) => {
        ev.preventDefault();
        // Texto da opção selecionada
        const newLabel = btn.dataset.label || btn.textContent.trim();
        const span = modeBtnEl.querySelector('span');
        if (span) span.textContent = newLabel;
        // Ocultar menu
        modeMenuEl.classList.add('hidden');
        // Remover check de todas as opções
        modeMenuEl.querySelectorAll('i.fa-check').forEach((icon) => icon.classList.add('hidden'));
        // Mostrar check na opção selecionada
        const checkIcon = btn.querySelector('i.fa-check');
        if (checkIcon) checkIcon.classList.remove('hidden');
        // Atualizar modo no estado (se existir propriedade)
        try {
          ChatStore.mode = btn.dataset.mode;
        } catch (_) {
          // ignore if ChatStore doesn't expose setter
        }
      });
    });
  }

  // ============================== Menu de Anexos ==============================
  // O botão com ícone de + (attach) exibe um menu com opções de upload de
  // arquivos, texto, serviços em nuvem etc. O menu fica ancorado sob o
  // botão e é fechado ao selecionar uma opção ou ao clicar fora. Este
  // menu utiliza a mesma paleta e comportamentos de foco dos demais
  // componentes.
  const attachBtnEl = document.getElementById('attach-btn');
  const attachMenuEl = document.getElementById('attach-menu');
  if (attachBtnEl && attachMenuEl) {
    attachBtnEl.addEventListener('click', (ev) => {
      ev.stopPropagation();
      attachMenuEl.classList.toggle('hidden');
    });
    // Fechar ao clicar fora
    document.addEventListener('click', (ev) => {
      if (!attachMenuEl.contains(ev.target) && !attachBtnEl.contains(ev.target)) {
        attachMenuEl.classList.add('hidden');
      }
    });
    // Fechar ao selecionar qualquer item (pode ser estendido para executar ações)
    attachMenuEl.querySelectorAll('button[data-action]').forEach((btn) => {
      btn.addEventListener('click', (ev) => {
        ev.preventDefault();
        // Aqui você pode adicionar lógica para lidar com cada ação específica.
        // Por enquanto, apenas fechamos o menu.
        attachMenuEl.classList.add('hidden');
      });
    });
  }
  // ============================== Modal de Planos (SuperGrok e Grok Business) ==============================
  // Elementos relacionados ao modal de planos
  const plansModal = document.getElementById('plans-modal');
  const openPlanButtons = document.querySelectorAll('.open-plans');
  const plansCloseBtn = document.getElementById('plans-close');
  const tabIndividualBtn = document.getElementById('tab-individual');
  const tabBusinessBtn = document.getElementById('tab-business');
  const sectionIndividual = document.getElementById('plans-individual');
  const sectionBusiness = document.getElementById('plans-business');
  const headerTitle = document.getElementById('plans-title');
  const headerSubtitle = document.getElementById('plans-subtitle');

  /**
   * Exibe a seção de plano selecionada (individual ou business) e ajusta
   * as classes das abas para refletir a seleção. Também atualiza o
   * conteúdo do cabeçalho (título e subtítulo) conforme a aba ativa.
   * @param {string} type 'individual' ou 'business'
   */
  function showPlansTab(type) {
    if (!plansModal) return;
    if (type === 'individual') {
      // Individual ativo
      if (tabIndividualBtn) {
        tabIndividualBtn.classList.add('bg-white/10', 'text-white');
        tabIndividualBtn.classList.remove('text-white/70');
      }
      if (tabBusinessBtn) {
        tabBusinessBtn.classList.remove('bg-white/10');
        tabBusinessBtn.classList.add('text-white/70');
      }
      // Mostrar e ocultar seções
      if (sectionIndividual) sectionIndividual.classList.remove('hidden');
      if (sectionBusiness) sectionBusiness.classList.add('hidden');
      // Atualizar título e subtítulo
      if (headerTitle) headerTitle.textContent = 'SuperGrok';
      if (headerSubtitle) headerSubtitle.innerHTML = 'Apresentando o Grok\u00a04<br />O modelo de IA mais poderoso';
    } else {
      // Empresas ativo
      if (tabBusinessBtn) {
        tabBusinessBtn.classList.add('bg-white/10', 'text-white');
        tabBusinessBtn.classList.remove('text-white/70');
      }
      if (tabIndividualBtn) {
        tabIndividualBtn.classList.remove('bg-white/10');
        tabIndividualBtn.classList.add('text-white/70');
      }
      if (sectionBusiness) sectionBusiness.classList.remove('hidden');
      if (sectionIndividual) sectionIndividual.classList.add('hidden');
      if (headerTitle) headerTitle.textContent = 'Grok\u00a0Business';
      if (headerSubtitle) headerSubtitle.innerHTML = 'Desperte o gênio coletivo<br />Amplie a inteligência por toda a sua organização';
    }
  }

  // Inicializar modal de planos
  if (plansModal) {
    // Abrir modal ao clicar em qualquer botão com classe open-plans
    openPlanButtons.forEach((btn) => {
      btn.addEventListener('click', (ev) => {
        ev.preventDefault();
        plansModal.classList.remove('hidden');
        showPlansTab('individual');
      });
    });
    // Fechar modal
    if (plansCloseBtn) {
      plansCloseBtn.addEventListener('click', () => {
        plansModal.classList.add('hidden');
      });
    }
    // Alternância de abas
    if (tabIndividualBtn) {
      tabIndividualBtn.addEventListener('click', (ev) => {
        ev.preventDefault();
        showPlansTab('individual');
      });
    }
    if (tabBusinessBtn) {
      tabBusinessBtn.addEventListener('click', (ev) => {
        ev.preventDefault();
        showPlansTab('business');
      });
    }
  }
})();