/**
 * Zenith Tarefas - Núcleo da Aplicação (pt-BR)
 * Gerenciamento completo de estado, sintetizador de som Web Audio API,
 * Temporizador Pomodoro, subtarefas, busca instantânea, atalhos de teclado e sincronização com LocalStorage.
 */

(() => {
  'use strict';

  // ==========================================
  // DADOS PADRÃO E EXEMPLOS EM PORTUGUÊS
  // ==========================================
  const DEFAULT_CATEGORIES = [
    { id: 'cat-work', name: 'Trabalho', color: '#3b82f6' },
    { id: 'cat-personal', name: 'Pessoal', color: '#10b981' },
    { id: 'cat-projects', name: 'Projetos', color: '#8b5cf6' },
    { id: 'cat-shopping', name: 'Compras', color: '#f59e0b' },
    { id: 'cat-health', name: 'Saúde', color: '#ec4899' }
  ];

  const getSampleDueDate = (offsetDays) => {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return d.toISOString().split('T')[0];
  };

  const SAMPLE_TASKS = [
    {
      id: 'task-1',
      title: 'Revisar planejamento trimestral e metas (OKRs)',
      completed: false,
      priority: 'urgent',
      categoryId: 'cat-work',
      dueDate: getSampleDueDate(0), // Hoje
      notes: 'Preparar apresentação para a reunião de liderança.\nFoco nos marcos do 3º trimestre e alocação de recursos.',
      starred: true,
      subtasks: [
        { id: 'sub-1', text: 'Reunir métricas dos líderes de equipe', completed: true },
        { id: 'sub-2', text: 'Montar slides da apresentação', completed: true },
        { id: 'sub-3', text: 'Enviar prévia para alinhamento', completed: false }
      ],
      createdAt: Date.now() - 3600000 * 5,
      updatedAt: Date.now()
    },
    {
      id: 'task-2',
      title: 'Compras no mercado: Preparação de refeições saudáveis',
      completed: false,
      priority: 'medium',
      categoryId: 'cat-shopping',
      dueDate: getSampleDueDate(1), // Amanhã
      notes: 'Filé de frango, iogurte natural, frutas vermelhas, azeite de oliva, espinafre e ovos.',
      starred: false,
      subtasks: [
        { id: 'sub-4', text: 'Verificar despensa e geladeira', completed: true },
        { id: 'sub-5', text: 'Separar sacolas ecológicas', completed: false }
      ],
      createdAt: Date.now() - 3600000 * 12,
      updatedAt: Date.now()
    },
    {
      id: 'task-3',
      title: 'Design do sistema visual e componentes da interface',
      completed: true,
      priority: 'high',
      categoryId: 'cat-projects',
      dueDate: getSampleDueDate(-1), // Ontem
      notes: 'Definir paleta de cores HSL, tipografia responsiva e estados de foco acessíveis.',
      starred: true,
      subtasks: [
        { id: 'sub-6', text: 'Auditoria de contraste de cores (WCAG AA)', completed: true },
        { id: 'sub-7', text: 'Exportar conjunto de ícones SVG', completed: true }
      ],
      createdAt: Date.now() - 3600000 * 48,
      updatedAt: Date.now() - 3600000 * 2
    },
    {
      id: 'task-4',
      title: 'Treino de cardio de alta intensidade (30 min)',
      completed: false,
      priority: 'low',
      categoryId: 'cat-health',
      dueDate: getSampleDueDate(0),
      notes: 'Hidratar bem antes de começar. Seguir os intervalos de corrida.',
      starred: false,
      subtasks: [],
      createdAt: Date.now() - 3600000 * 2,
      updatedAt: Date.now()
    }
  ];

  // ==========================================
  // ESTADO DA APLICAÇÃO
  // ==========================================
  const state = {
    tasks: [],
    categories: [],
    currentView: { type: 'view', value: 'all' },
    statusFilter: 'all', // 'all' | 'active' | 'completed'
    sortBy: 'createdAt-desc',
    searchQuery: '',
    theme: 'light',
    soundEnabled: true,
    editingTaskId: null,
    modalSubtasks: [],
    focusTimer: {
      mode: 'pomodoro', // 'pomodoro' (25m) | 'shortBreak' (5m) | 'longBreak' (15m)
      initialSeconds: 25 * 60,
      remainingSeconds: 25 * 60,
      isRunning: false,
      intervalId: null,
      activeTaskId: null
    }
  };

  // ==========================================
  // SINTETIZADOR DE ÁUDIO (Web Audio API)
  // ==========================================
  class SoundManager {
    constructor() {
      this.audioCtx = null;
    }

    initCtx() {
      if (!this.audioCtx) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (AudioContext) {
          this.audioCtx = new AudioContext();
        }
      }
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        this.audioCtx.resume();
      }
    }

    playCheck(completed) {
      if (!state.soundEnabled) return;
      this.initCtx();
      if (!this.audioCtx) return;

      const now = this.audioCtx.currentTime;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();

      osc.type = 'sine';
      if (completed) {
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.12);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      } else {
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(330, now + 0.1);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      }

      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    }

    playAdd() {
      if (!state.soundEnabled) return;
      this.initCtx();
      if (!this.audioCtx) return;

      const now = this.audioCtx.currentTime;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(350, now);
      osc.frequency.exponentialRampToValueAtTime(550, now + 0.08);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.16);
    }

    playDelete() {
      if (!state.soundEnabled) return;
      this.initCtx();
      if (!this.audioCtx) return;

      const now = this.audioCtx.currentTime;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.12);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.16);
    }

    playTimerAlarm() {
      if (!state.soundEnabled) return;
      this.initCtx();
      if (!this.audioCtx) return;

      const notes = [523.25, 659.25, 783.99, 1046.50];
      notes.forEach((freq, idx) => {
        const now = this.audioCtx.currentTime + idx * 0.15;
        const osc = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

        osc.connect(gain);
        gain.connect(this.audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.3);
      });
    }
  }

  const soundManager = new SoundManager();

  // ==========================================
  // SELETORES DO DOM
  // ==========================================
  const el = {
    app: document.getElementById('app'),
    sidebar: document.getElementById('sidebar'),
    openSidebarBtn: document.getElementById('openSidebarBtn'),
    closeSidebarBtn: document.getElementById('closeSidebarBtn'),
    sidebarNewTaskBtn: document.getElementById('sidebarNewTaskBtn'),

    // Navegação
    navLinks: document.querySelectorAll('.sidebar-nav .nav-link'),
    categoryList: document.getElementById('categoryList'),
    addCategoryBtn: document.getElementById('addCategoryBtn'),
    priorityNavList: document.getElementById('priorityNavList'),

    // Contadores
    countAll: document.getElementById('count-all'),
    countToday: document.getElementById('count-today'),
    countUpcoming: document.getElementById('count-upcoming'),
    countImportant: document.getElementById('count-important'),
    countCompleted: document.getElementById('count-completed'),
    countUrgent: document.getElementById('count-priority-urgent'),
    countHigh: document.getElementById('count-priority-high'),
    countMedium: document.getElementById('count-priority-medium'),
    countLow: document.getElementById('count-priority-low'),

    // Progresso Lateral
    sidebarProgressPercent: document.getElementById('sidebarProgressPercent'),
    sidebarProgressBar: document.getElementById('sidebarProgressBar'),
    sidebarProgressRatio: document.getElementById('sidebarProgressRatio'),

    // Pomodoro Lateral
    sidebarFocusWidget: document.getElementById('sidebarFocusWidget'),
    focusModeLabel: document.getElementById('focusModeLabel'),
    focusTimerDisplay: document.getElementById('focusTimerDisplay'),
    focusActiveTaskTitle: document.getElementById('focusActiveTaskTitle'),
    focusToggleBtn: document.getElementById('focusToggleBtn'),
    focusToggleText: document.getElementById('focusToggleText'),
    focusPlayIcon: document.getElementById('focusPlayIcon'),
    focusResetBtn: document.getElementById('focusResetBtn'),
    focusOpenModalBtn: document.getElementById('focusOpenModalBtn'),

    // Cabeçalho
    searchInput: document.getElementById('searchInput'),
    clearSearchBtn: document.getElementById('clearSearchBtn'),
    soundToggleBtn: document.getElementById('soundToggleBtn'),
    soundOnIcon: document.getElementById('soundOnIcon'),
    soundOffIcon: document.getElementById('soundOffIcon'),
    shortcutsModalBtn: document.getElementById('shortcutsModalBtn'),
    backupModalBtn: document.getElementById('backupModalBtn'),
    themeToggleBtn: document.getElementById('themeToggleBtn'),

    // Cabeçalho da Lista
    currentViewTitle: document.getElementById('currentViewTitle'),
    currentViewSubtitle: document.getElementById('currentViewSubtitle'),
    filterPills: document.querySelectorAll('.filter-pill'),
    sortMenuBtn: document.getElementById('sortMenuBtn'),
    sortLabel: document.getElementById('sortLabel'),
    sortDropdownMenu: document.getElementById('sortDropdownMenu'),
    batchMenuBtn: document.getElementById('batchMenuBtn'),
    batchDropdownMenu: document.getElementById('batchDropdownMenu'),
    markAllCompletedBtn: document.getElementById('markAllCompletedBtn'),
    clearCompletedBtn: document.getElementById('clearCompletedBtn'),
    loadSampleDataBtn: document.getElementById('loadSampleDataBtn'),

    // Entrada Rápida
    quickAddForm: document.getElementById('quickAddForm'),
    quickTaskInput: document.getElementById('quickTaskInput'),
    quickDueDate: document.getElementById('quickDueDate'),
    quickPriority: document.getElementById('quickPriority'),
    quickCategory: document.getElementById('quickCategory'),
    openDetailedCreateBtn: document.getElementById('openDetailedCreateBtn'),

    // Lista de Tarefas & Estado Vazio
    taskList: document.getElementById('taskList'),
    emptyState: document.getElementById('emptyState'),
    emptyStateTitle: document.getElementById('emptyStateTitle'),
    emptyStateDesc: document.getElementById('emptyStateDesc'),
    emptyStateAddBtn: document.getElementById('emptyStateAddBtn'),
    activeFilterBanner: document.getElementById('activeFilterBanner'),
    activeFilterText: document.getElementById('activeFilterText'),
    resetFilterBtn: document.getElementById('resetFilterBtn'),

    // Modal de Tarefa
    taskModal: document.getElementById('taskModal'),
    modalTitle: document.getElementById('modalTitle'),
    taskDetailForm: document.getElementById('taskDetailForm'),
    modalTaskId: document.getElementById('modalTaskId'),
    modalTaskTitle: document.getElementById('modalTaskTitle'),
    modalDueDate: document.getElementById('modalDueDate'),
    modalPriority: document.getElementById('modalPriority'),
    modalCategory: document.getElementById('modalCategory'),
    modalStarred: document.getElementById('modalStarred'),
    modalNotes: document.getElementById('modalNotes'),
    modalSubtaskCount: document.getElementById('modalSubtaskCount'),
    modalNewSubtaskInput: document.getElementById('modalNewSubtaskInput'),
    modalAddSubtaskBtn: document.getElementById('modalAddSubtaskBtn'),
    modalSubtaskList: document.getElementById('modalSubtaskList'),
    deleteModalTaskBtn: document.getElementById('deleteModalTaskBtn'),
    closeTaskModalBtn: document.getElementById('closeTaskModalBtn'),
    cancelTaskModalBtn: document.getElementById('cancelTaskModalBtn'),

    // Modal de Categoria
    categoryModal: document.getElementById('categoryModal'),
    categoryForm: document.getElementById('categoryForm'),
    categoryNameInput: document.getElementById('categoryNameInput'),
    closeCategoryModalBtn: document.getElementById('closeCategoryModalBtn'),
    cancelCategoryModalBtn: document.getElementById('cancelCategoryModalBtn'),

    // Modal de Foco / Pomodoro
    focusModal: document.getElementById('focusModal'),
    closeFocusModalBtn: document.getElementById('closeFocusModalBtn'),
    modalFocusTabs: document.querySelectorAll('.focus-tab'),
    modalFocusTimerDisplay: document.getElementById('modalFocusTimerDisplay'),
    modalFocusTaskTitle: document.getElementById('modalFocusTaskTitle'),
    modalFocusToggleBtn: document.getElementById('modalFocusToggleBtn'),
    modalFocusResetBtn: document.getElementById('modalFocusResetBtn'),

    // Modal de Atalhos
    shortcutsModal: document.getElementById('shortcutsModal'),
    closeShortcutsModalBtn: document.getElementById('closeShortcutsModalBtn'),
    gotItShortcutsBtn: document.getElementById('gotItShortcutsBtn'),

    // Modal de Backup
    backupModal: document.getElementById('backupModal'),
    closeBackupModalBtn: document.getElementById('closeBackupModalBtn'),
    closeBackupFooterBtn: document.getElementById('closeBackupFooterBtn'),
    exportJsonBtn: document.getElementById('exportJsonBtn'),
    importJsonInput: document.getElementById('importJsonInput'),
    resetAllDataBtn: document.getElementById('resetAllDataBtn'),

    // Container Toast
    toastContainer: document.getElementById('toastContainer')
  };

  // ==========================================
  // ARMAZENAMENTO E INICIALIZAÇÃO
  // ==========================================
  const STORAGE_KEYS = {
    TASKS: 'zenith_tarefas_v2',
    CATEGORIES: 'zenith_categorias_v2',
    THEME: 'zenith_tema',
    SOUND: 'zenith_som'
  };

  function init() {
    loadTheme();
    loadSoundSetting();
    loadStorageData();
    setupEventListeners();
    renderApp();
  }

  function loadStorageData() {
    // Limpar chaves legadas se existirem
    localStorage.removeItem('zenith_tasks_data');
    localStorage.removeItem('zenith_categories_data');

    const savedCategories = localStorage.getItem(STORAGE_KEYS.CATEGORIES);
    if (savedCategories) {
      try {
        state.categories = JSON.parse(savedCategories);
      } catch (e) {
        state.categories = [...DEFAULT_CATEGORIES];
      }
    } else {
      state.categories = [...DEFAULT_CATEGORIES];
    }

    const savedTasks = localStorage.getItem(STORAGE_KEYS.TASKS);
    if (savedTasks) {
      try {
        state.tasks = JSON.parse(savedTasks);
      } catch (e) {
        state.tasks = [...SAMPLE_TASKS];
      }
    } else {
      state.tasks = [...SAMPLE_TASKS];
      saveTasks();
      saveCategories();
    }
  }

  function saveTasks() {
    localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(state.tasks));
  }

  function saveCategories() {
    localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(state.categories));
  }

  function loadTheme() {
    const savedTheme = localStorage.getItem(STORAGE_KEYS.THEME) || 'light';
    state.theme = savedTheme;
    document.body.setAttribute('data-theme', savedTheme);
  }

  function toggleTheme() {
    state.theme = state.theme === 'light' ? 'dark' : 'light';
    document.body.setAttribute('data-theme', state.theme);
    localStorage.setItem(STORAGE_KEYS.THEME, state.theme);
    showToast(state.theme === 'dark' ? 'Modo escuro ativado' : 'Modo claro ativado', 'info');
  }

  function loadSoundSetting() {
    const saved = localStorage.getItem(STORAGE_KEYS.SOUND);
    state.soundEnabled = saved !== 'false';
    updateSoundButtonUI();
  }

  function toggleSound() {
    state.soundEnabled = !state.soundEnabled;
    localStorage.setItem(STORAGE_KEYS.SOUND, state.soundEnabled ? 'true' : 'false');
    updateSoundButtonUI();
    showToast(state.soundEnabled ? 'Efeitos sonoros ativados' : 'Efeitos sonoros silenciados', 'info');
  }

  function updateSoundButtonUI() {
    if (state.soundEnabled) {
      el.soundOnIcon.style.display = 'block';
      el.soundOffIcon.style.display = 'none';
    } else {
      el.soundOnIcon.style.display = 'none';
      el.soundOffIcon.style.display = 'block';
    }
  }

  // ==========================================
  // SISTEMA DE NOTIFICAÇÕES (TOAST)
  // ==========================================
  function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let iconSvg = '';
    if (type === 'success') {
      iconSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
    } else if (type === 'danger') {
      iconSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>`;
    } else {
      iconSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>`;
    }

    toast.innerHTML = `${iconSvg}<span>${escapeHtml(message)}</span>`;
    el.toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      setTimeout(() => toast.remove(), 250);
    }, 2800);
  }

  // ==========================================
  // FUNÇÕES AUXILIARES
  // ==========================================
  function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>'"]/g, tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag));
  }

  function generateId(prefix = 'id') {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`;
  }

  function getTodayDateString() {
    return new Date().toISOString().split('T')[0];
  }

  function formatDisplayDate(dateStr) {
    if (!dateStr) return '';
    const today = getTodayDateString();
    const taskDate = new Date(dateStr + 'T00:00:00');
    const todayDate = new Date(today + 'T00:00:00');
    const diffTime = taskDate - todayDate;
    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return { label: 'Hoje', status: 'today' };
    if (diffDays === 1) return { label: 'Amanhã', status: 'tomorrow' };
    if (diffDays === -1) return { label: 'Ontem', status: 'overdue' };
    if (diffDays < -1) return { label: `${Math.abs(diffDays)}d atrasada`, status: 'overdue' };

    const options = { month: 'short', day: 'numeric' };
    return { label: taskDate.toLocaleDateString('pt-BR', options), status: 'future' };
  }

  function getCategoryById(id) {
    return state.categories.find(c => c.id === id) || { name: 'Geral', color: '#64748b' };
  }

  // ==========================================
  // MOTOR DE RENDERIZAÇÃO
  // ==========================================
  function renderApp() {
    renderCategoryNav();
    populateCategoryDropdowns();
    updateSidebarCounters();
    updateProgressCard();
    renderViewHeader();
    renderTasks();
    updateFocusTimerWidgetUI();
  }

  function renderCategoryNav() {
    el.categoryList.innerHTML = '';
    state.categories.forEach(cat => {
      const count = state.tasks.filter(t => t.categoryId === cat.id && !t.completed).length;
      const isActive = state.currentView.type === 'category' && state.currentView.value === cat.id;

      const li = document.createElement('li');
      li.className = 'nav-item';
      li.innerHTML = `
        <button class="nav-link ${isActive ? 'active' : ''}" data-cat-id="${cat.id}">
          <span class="category-dot" style="background-color: ${cat.color}"></span>
          <span class="nav-text">${escapeHtml(cat.name)}</span>
          <span class="nav-count">${count}</span>
        </button>
      `;

      li.querySelector('.nav-link').addEventListener('click', () => {
        setView({ type: 'category', value: cat.id });
      });

      el.categoryList.appendChild(li);
    });
  }

  function populateCategoryDropdowns() {
    const options = state.categories.map(cat => 
      `<option value="${cat.id}">${escapeHtml(cat.name)}</option>`
    ).join('');

    el.quickCategory.innerHTML = options;
    el.modalCategory.innerHTML = options;
  }

  function updateSidebarCounters() {
    const todayStr = getTodayDateString();
    
    // Contadores de visualização
    const activeTasks = state.tasks.filter(t => !t.completed);
    el.countAll.textContent = activeTasks.length;
    el.countToday.textContent = activeTasks.filter(t => t.dueDate === todayStr).length;
    
    // Próximas (7 dias)
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    const nextWeekStr = nextWeek.toISOString().split('T')[0];
    el.countUpcoming.textContent = activeTasks.filter(t => t.dueDate && t.dueDate > todayStr && t.dueDate <= nextWeekStr).length;

    el.countImportant.textContent = activeTasks.filter(t => t.starred).length;
    el.countCompleted.textContent = state.tasks.filter(t => t.completed).length;

    // Contadores de prioridade
    el.countUrgent.textContent = activeTasks.filter(t => t.priority === 'urgent').length;
    el.countHigh.textContent = activeTasks.filter(t => t.priority === 'high').length;
    el.countMedium.textContent = activeTasks.filter(t => t.priority === 'medium').length;
    el.countLow.textContent = activeTasks.filter(t => t.priority === 'low').length;
  }

  function updateProgressCard() {
    const todayStr = getTodayDateString();
    const todayTasks = state.tasks.filter(t => t.dueDate === todayStr);
    
    if (todayTasks.length === 0) {
      const allTodayCreatedOrDone = state.tasks.filter(t => {
        const createdDate = new Date(t.createdAt).toISOString().split('T')[0];
        return createdDate === todayStr || t.dueDate === todayStr;
      });

      if (allTodayCreatedOrDone.length > 0) {
        const completedCount = allTodayCreatedOrDone.filter(t => t.completed).length;
        const total = allTodayCreatedOrDone.length;
        const percent = Math.round((completedCount / total) * 100);
        el.sidebarProgressPercent.textContent = `${percent}%`;
        el.sidebarProgressBar.style.width = `${percent}%`;
        el.sidebarProgressRatio.textContent = `${completedCount} de ${total} tarefas concluídas`;
        return;
      }

      el.sidebarProgressPercent.textContent = '0%';
      el.sidebarProgressBar.style.width = '0%';
      el.sidebarProgressRatio.textContent = 'Nenhuma tarefa para hoje';
      return;
    }

    const completedCount = todayTasks.filter(t => t.completed).length;
    const total = todayTasks.length;
    const percent = Math.round((completedCount / total) * 100);

    el.sidebarProgressPercent.textContent = `${percent}%`;
    el.sidebarProgressBar.style.width = `${percent}%`;
    el.sidebarProgressRatio.textContent = `${completedCount} de ${total} tarefas concluídas`;
  }

  function renderViewHeader() {
    let title = 'Todas as Tarefas';
    let subtitle = 'Gerencie todas as suas tarefas ativas e pendentes';

    const { type, value } = state.currentView;

    if (type === 'view') {
      if (value === 'today') {
        title = 'Hoje';
        const hojeFormatado = new Date().toLocaleDateString('pt-BR', { weekday: 'long', month: 'short', day: 'numeric' });
        subtitle = `Tarefas programadas para hoje, ${hojeFormatado}`;
      } else if (value === 'upcoming') {
        title = 'Próximas (7 dias)';
        subtitle = 'Planeje-se com antecedência para os próximos compromissos';
      } else if (value === 'important') {
        title = 'Tarefas Favoritas';
        subtitle = 'Itens de alta prioridade que requerem sua atenção especial';
      } else if (value === 'completed') {
        title = 'Tarefas Concluídas';
        subtitle = 'Acompanhe seu histórico de conquistas e itens finalizados';
      }
    } else if (type === 'category') {
      const cat = getCategoryById(value);
      title = cat.name;
      subtitle = `Tarefas organizadas na categoria ${cat.name}`;
    } else if (type === 'priority') {
      const pLabels = {
        urgent: 'Prioridade Urgente',
        high: 'Prioridade Alta',
        medium: 'Prioridade Média',
        low: 'Prioridade Baixa'
      };
      title = pLabels[value] || 'Prioridade';
      subtitle = `Filtrando tarefas com nível de prioridade ${value}`;
    }

    el.currentViewTitle.textContent = title;
    el.currentViewSubtitle.textContent = subtitle;

    document.querySelectorAll('.sidebar-nav .nav-link').forEach(link => {
      link.classList.remove('active');
    });

    if (type === 'view') {
      const activeLink = document.getElementById(`view-${value}`);
      if (activeLink) activeLink.classList.add('active');
    } else if (type === 'priority') {
      const activeLink = document.getElementById(`priority-${value}`);
      if (activeLink) activeLink.classList.add('active');
    }
  }

  function getFilteredAndSortedTasks() {
    let result = [...state.tasks];
    const todayStr = getTodayDateString();

    // 1. Filtrar por Visualização Ativa
    const { type, value } = state.currentView;
    if (type === 'view') {
      if (value === 'today') {
        result = result.filter(t => t.dueDate === todayStr);
      } else if (value === 'upcoming') {
        const nextWeek = new Date();
        nextWeek.setDate(nextWeek.getDate() + 7);
        const nextWeekStr = nextWeek.toISOString().split('T')[0];
        result = result.filter(t => t.dueDate && t.dueDate > todayStr && t.dueDate <= nextWeekStr);
      } else if (value === 'important') {
        result = result.filter(t => t.starred);
      } else if (value === 'completed') {
        result = result.filter(t => t.completed);
      }
    } else if (type === 'category') {
      result = result.filter(t => t.categoryId === value);
    } else if (type === 'priority') {
      result = result.filter(t => t.priority === value);
    }

    // 2. Filtrar por Status
    if (value !== 'completed') {
      if (state.statusFilter === 'active') {
        result = result.filter(t => !t.completed);
      } else if (state.statusFilter === 'completed') {
        result = result.filter(t => t.completed);
      }
    }

    // 3. Filtrar por Busca
    if (state.searchQuery.trim()) {
      const q = state.searchQuery.toLowerCase().trim();
      result = result.filter(t => {
        const titleMatch = t.title.toLowerCase().includes(q);
        const notesMatch = t.notes && t.notes.toLowerCase().includes(q);
        const subtasksMatch = t.subtasks && t.subtasks.some(st => st.text.toLowerCase().includes(q));
        const cat = getCategoryById(t.categoryId);
        const catMatch = cat && cat.name.toLowerCase().includes(q);
        return titleMatch || notesMatch || subtasksMatch || catMatch;
      });
    }

    // 4. Ordenação
    result.sort((a, b) => {
      if (state.statusFilter === 'all' && state.currentView.value !== 'completed') {
        if (a.completed !== b.completed) {
          return a.completed ? 1 : -1;
        }
      }

      switch (state.sortBy) {
        case 'createdAt-desc':
          return b.createdAt - a.createdAt;
        case 'createdAt-asc':
          return a.createdAt - b.createdAt;
        case 'title-asc':
          return a.title.localeCompare(b.title);
        case 'dueDate-asc':
          if (!a.dueDate) return 1;
          if (!b.dueDate) return -1;
          return a.dueDate.localeCompare(b.dueDate);
        case 'priority-desc': {
          const pOrder = { urgent: 4, high: 3, medium: 2, low: 1 };
          return (pOrder[b.priority] || 0) - (pOrder[a.priority] || 0);
        }
        default:
          return b.createdAt - a.createdAt;
      }
    });

    return result;
  }

  function renderTasks() {
    const tasks = getFilteredAndSortedTasks();
    el.taskList.innerHTML = '';

    if (state.searchQuery.trim()) {
      el.activeFilterBanner.style.display = 'flex';
      el.activeFilterText.textContent = `${tasks.length} tarefa${tasks.length === 1 ? '' : 's'} encontrada${tasks.length === 1 ? '' : 's'} para "${state.searchQuery}"`;
    } else {
      el.activeFilterBanner.style.display = 'none';
    }

    if (tasks.length === 0) {
      el.emptyState.style.display = 'flex';
      if (state.searchQuery.trim()) {
        el.emptyStateTitle.textContent = 'Nenhuma tarefa encontrada';
        el.emptyStateDesc.textContent = `Nenhum resultado corresponde à busca "${state.searchQuery}". Tente outra palavra-chave ou limpe a pesquisa.`;
      } else if (state.currentView.value === 'completed') {
        el.emptyStateTitle.textContent = 'Nenhuma tarefa concluída';
        el.emptyStateDesc.textContent = 'As tarefas que você finalizar serão arquivadas e exibidas aqui.';
      } else {
        el.emptyStateTitle.textContent = 'Tudo em dia!';
        el.emptyStateDesc.textContent = 'Você não possui tarefas pendentes nesta visualização. Aproveite o seu tempo ou adicione uma nova tarefa.';
      }
      return;
    }

    el.emptyState.style.display = 'none';

    tasks.forEach(task => {
      const taskCard = createTaskElement(task);
      el.taskList.appendChild(taskCard);
    });
  }

  function getPriorityLabel(priority) {
    switch (priority) {
      case 'urgent': return 'URGENTE';
      case 'high': return 'ALTA';
      case 'medium': return 'MÉDIA';
      case 'low': return 'BAIXA';
      default: return priority.toUpperCase();
    }
  }

  function createTaskElement(task) {
    const item = document.createElement('div');
    item.className = `task-item ${task.completed ? 'completed' : ''}`;
    item.dataset.taskId = task.id;

    const cat = getCategoryById(task.categoryId);
    const dateInfo = task.dueDate ? formatDisplayDate(task.dueDate) : null;
    const subtaskTotal = task.subtasks ? task.subtasks.length : 0;
    const subtaskDone = task.subtasks ? task.subtasks.filter(s => s.completed).length : 0;

    let subtasksDrawerHtml = '';
    if (subtaskTotal > 0) {
      const subtaskItems = task.subtasks.map(st => `
        <div class="subtask-item ${st.completed ? 'done' : ''}" data-subtask-id="${st.id}">
          <input type="checkbox" class="subtask-checkbox" ${st.completed ? 'checked' : ''}>
          <span class="subtask-text">${escapeHtml(st.text)}</span>
          <button class="icon-btn-sm subtask-remove-btn" title="Excluir item da lista">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>
      `).join('');

      subtasksDrawerHtml = `
        <div class="task-subtasks-drawer">
          ${subtaskItems}
          <div class="inline-add-subtask">
            <input type="text" class="inline-subtask-input" placeholder="Adicionar subtarefa...">
            <button class="btn btn-sm btn-outline inline-subtask-add-btn">Adicionar</button>
          </div>
        </div>
      `;
    }

    item.innerHTML = `
      <div class="task-main-row">
        <!-- Checkbox de Conclusão -->
        <label class="task-checkbox-wrap" aria-label="Marcar tarefa como concluída">
          <input type="checkbox" class="task-checkbox-input" ${task.completed ? 'checked' : ''}>
          <span class="task-checkbox-custom">
            <svg class="task-checkbox-icon" viewBox="0 0 24 24">
              <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
          </span>
        </label>

        <!-- Conteúdo Principal da Tarefa -->
        <div class="task-content-wrap">
          <div class="task-title-line">
            <span class="task-title">${escapeHtml(task.title)}</span>
          </div>

          ${task.notes ? `<div class="task-notes-preview">${escapeHtml(task.notes)}</div>` : ''}

          <!-- Badges de Metadados -->
          <div class="task-meta-row">
            <!-- Badge de Prioridade -->
            <span class="meta-badge badge-priority-${task.priority}">
              <span class="priority-dot priority-${task.priority}"></span>
              ${getPriorityLabel(task.priority)}
            </span>

            <!-- Badge de Categoria -->
            <span class="meta-badge badge-category">
              <span class="category-dot" style="background-color: ${cat.color}"></span>
              ${escapeHtml(cat.name)}
            </span>

            <!-- Badge de Vencimento -->
            ${dateInfo ? `
              <span class="meta-badge badge-due-date ${dateInfo.status}">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
                ${dateInfo.label}
              </span>
            ` : ''}

            <!-- Contador de Subtarefas -->
            ${subtaskTotal > 0 ? `
              <span class="meta-badge badge-subtask-counter" title="Ver subtarefas">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"></path><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path></svg>
                ${subtaskDone}/${subtaskTotal} subtarefas
              </span>
            ` : ''}
          </div>
        </div>

        <!-- Barra de Ações Rápidas -->
        <div class="task-actions-group">
          <!-- Favoritar -->
          <button class="star-btn ${task.starred ? 'starred' : ''}" title="${task.starred ? 'Remover dos favoritos' : 'Favoritar tarefa'}" aria-label="Favoritar">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="${task.starred ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
            </svg>
          </button>

          <!-- Foco Pomodoro -->
          <button class="icon-btn-sm focus-select-btn" title="Focar nesta tarefa no Pomodoro" aria-label="Focar nesta tarefa">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10"></circle>
              <polyline points="12 6 12 12 16 14"></polyline>
            </svg>
          </button>

          <!-- Editar -->
          <button class="icon-btn-sm edit-task-btn" title="Editar detalhes da tarefa" aria-label="Editar">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
            </svg>
          </button>

          <!-- Excluir -->
          <button class="icon-btn-sm delete-task-btn" title="Excluir tarefa" aria-label="Excluir">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6"></polyline>
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
            </svg>
          </button>
        </div>
      </div>

      <!-- Gaveta de Subtarefas -->
      ${subtasksDrawerHtml}
    `;

    // Eventos do Card de Tarefa
    const checkbox = item.querySelector('.task-checkbox-input');
    checkbox.addEventListener('change', (e) => {
      toggleTaskCompleted(task.id, e.target.checked);
    });

    const starBtn = item.querySelector('.star-btn');
    starBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleTaskStarred(task.id);
    });

    const focusBtn = item.querySelector('.focus-select-btn');
    focusBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setFocusActiveTask(task.id);
    });

    const editBtn = item.querySelector('.edit-task-btn');
    editBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openTaskModal(task.id);
    });

    const taskTitle = item.querySelector('.task-title');
    taskTitle.addEventListener('click', () => {
      openTaskModal(task.id);
    });

    const deleteBtn = item.querySelector('.delete-task-btn');
    deleteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      deleteTask(task.id);
    });

    // Checkboxes e remoção de subtarefa
    item.querySelectorAll('.subtask-item').forEach(subItem => {
      const subId = subItem.dataset.subtaskId;
      const subCb = subItem.querySelector('.subtask-checkbox');
      const subDel = subItem.querySelector('.subtask-remove-btn');

      subCb.addEventListener('change', (e) => {
        toggleSubtask(task.id, subId, e.target.checked);
      });

      subDel.addEventListener('click', (e) => {
        e.stopPropagation();
        deleteSubtask(task.id, subId);
      });
    });

    // Adição rápida de subtarefa no próprio card
    const inlineAddBtn = item.querySelector('.inline-subtask-add-btn');
    const inlineInput = item.querySelector('.inline-subtask-input');
    if (inlineAddBtn && inlineInput) {
      const handleAddInline = () => {
        const text = inlineInput.value.trim();
        if (text) {
          addSubtask(task.id, text);
          inlineInput.value = '';
        }
      };

      inlineAddBtn.addEventListener('click', handleAddInline);
      inlineInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleAddInline();
        }
      });
    }

    return item;
  }

  // ==========================================
  // OPERAÇÕES E AÇÕES DE TAREFA
  // ==========================================
  function addTask({ title, dueDate = '', priority = 'medium', categoryId = '', notes = '', starred = false, subtasks = [] }) {
    if (!title.trim()) return;

    const newTask = {
      id: generateId('task'),
      title: title.trim(),
      completed: false,
      priority: priority || 'medium',
      categoryId: categoryId || (state.categories[0] ? state.categories[0].id : 'cat-work'),
      dueDate: dueDate || '',
      notes: notes.trim(),
      starred: !!starred,
      subtasks: Array.isArray(subtasks) ? subtasks : [],
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    state.tasks.unshift(newTask);
    saveTasks();
    soundManager.playAdd();
    renderApp();
    showToast('Tarefa adicionada com sucesso', 'success');
  }

  function updateTask(id, updates) {
    const index = state.tasks.findIndex(t => t.id === id);
    if (index === -1) return;

    state.tasks[index] = {
      ...state.tasks[index],
      ...updates,
      updatedAt: Date.now()
    };

    saveTasks();
    renderApp();
    showToast('Tarefa atualizada', 'success');
  }

  function deleteTask(id) {
    const task = state.tasks.find(t => t.id === id);
    if (!task) return;

    state.tasks = state.tasks.filter(t => t.id !== id);
    if (state.focusTimer.activeTaskId === id) {
      state.focusTimer.activeTaskId = null;
      updateFocusTimerWidgetUI();
    }

    saveTasks();
    soundManager.playDelete();
    renderApp();
    showToast('Tarefa excluída', 'danger');
  }

  function toggleTaskCompleted(id, completed) {
    const task = state.tasks.find(t => t.id === id);
    if (!task) return;

    task.completed = completed;
    task.updatedAt = Date.now();
    saveTasks();
    soundManager.playCheck(completed);
    renderApp();

    if (completed) {
      showToast('Tarefa concluída! Parabéns pelo progresso 🎉', 'success');
    }
  }

  function toggleTaskStarred(id) {
    const task = state.tasks.find(t => t.id === id);
    if (!task) return;

    task.starred = !task.starred;
    task.updatedAt = Date.now();
    saveTasks();
    renderApp();
    showToast(task.starred ? 'Tarefa adicionada aos favoritos' : 'Removida dos favoritos', 'info');
  }

  function addSubtask(taskId, text) {
    const task = state.tasks.find(t => t.id === taskId);
    if (!task) return;

    if (!task.subtasks) task.subtasks = [];
    task.subtasks.push({
      id: generateId('sub'),
      text: text.trim(),
      completed: false
    });

    task.updatedAt = Date.now();
    saveTasks();
    soundManager.playAdd();
    renderApp();
  }

  function toggleSubtask(taskId, subId, completed) {
    const task = state.tasks.find(t => t.id === taskId);
    if (!task || !task.subtasks) return;

    const sub = task.subtasks.find(s => s.id === subId);
    if (!sub) return;

    sub.completed = completed;
    task.updatedAt = Date.now();
    saveTasks();
    soundManager.playCheck(completed);
    renderApp();
  }

  function deleteSubtask(taskId, subId) {
    const task = state.tasks.find(t => t.id === taskId);
    if (!task || !task.subtasks) return;

    task.subtasks = task.subtasks.filter(s => s.id !== subId);
    task.updatedAt = Date.now();
    saveTasks();
    soundManager.playDelete();
    renderApp();
  }

  function markAllCompleted() {
    let modified = 0;
    state.tasks.forEach(t => {
      if (!t.completed) {
        t.completed = true;
        t.updatedAt = Date.now();
        modified++;
      }
    });

    if (modified > 0) {
      saveTasks();
      soundManager.playCheck(true);
      renderApp();
      showToast(`${modified} tarefas marcadas como concluídas`, 'success');
    } else {
      showToast('Todas as tarefas já estão concluídas', 'info');
    }
  }

  function clearCompleted() {
    const initialCount = state.tasks.length;
    state.tasks = state.tasks.filter(t => !t.completed);
    const deletedCount = initialCount - state.tasks.length;

    if (deletedCount > 0) {
      saveTasks();
      soundManager.playDelete();
      renderApp();
      showToast(`${deletedCount} tarefas concluídas foram limpas`, 'info');
    } else {
      showToast('Nenhuma tarefa concluída para limpar', 'info');
    }
  }

  function loadSampleData() {
    state.tasks = JSON.parse(JSON.stringify(SAMPLE_TASKS));
    state.categories = JSON.parse(JSON.stringify(DEFAULT_CATEGORIES));
    saveTasks();
    saveCategories();
    renderApp();
    showToast('Tarefas e categorias de exemplo recarregadas', 'success');
  }

  // ==========================================
  // NAVEGAÇÃO E VISUALIZAÇÕES
  // ==========================================
  function setView(viewObj) {
    state.currentView = viewObj;
    renderApp();

    if (window.innerWidth <= 900) {
      el.sidebar.classList.remove('open');
    }
  }

  // ==========================================
  // GERENCIAMENTO DE MODAIS
  // ==========================================
  function openTaskModal(taskId = null) {
    state.editingTaskId = taskId;
    
    if (taskId) {
      const task = state.tasks.find(t => t.id === taskId);
      if (!task) return;

      el.modalTitle.textContent = 'Editar Tarefa';
      el.modalTaskId.value = task.id;
      el.modalTaskTitle.value = task.title;
      el.modalDueDate.value = task.dueDate || '';
      el.modalPriority.value = task.priority || 'medium';
      el.modalCategory.value = task.categoryId || (state.categories[0] ? state.categories[0].id : '');
      el.modalStarred.checked = !!task.starred;
      el.modalNotes.value = task.notes || '';
      state.modalSubtasks = task.subtasks ? JSON.parse(JSON.stringify(task.subtasks)) : [];
      el.deleteModalTaskBtn.style.display = 'inline-flex';
    } else {
      el.modalTitle.textContent = 'Criar Nova Tarefa';
      el.modalTaskId.value = '';
      el.modalTaskTitle.value = el.quickTaskInput.value.trim() || '';
      el.modalDueDate.value = el.quickDueDate.value || '';
      el.modalPriority.value = el.quickPriority.value || 'medium';
      el.modalCategory.value = el.quickCategory.value || (state.categories[0] ? state.categories[0].id : '');
      el.modalStarred.checked = false;
      el.modalNotes.value = '';
      state.modalSubtasks = [];
      el.deleteModalTaskBtn.style.display = 'none';
    }

    renderModalSubtasks();
    el.taskModal.classList.add('open');
    setTimeout(() => el.modalTaskTitle.focus(), 50);
  }

  function closeTaskModal() {
    el.taskModal.classList.remove('open');
    state.editingTaskId = null;
    state.modalSubtasks = [];
  }

  function renderModalSubtasks() {
    el.modalSubtaskList.innerHTML = '';
    el.modalSubtaskCount.textContent = `${state.modalSubtasks.length} ${state.modalSubtasks.length === 1 ? 'item' : 'itens'}`;

    state.modalSubtasks.forEach((st, index) => {
      const li = document.createElement('li');
      li.className = 'subtask-builder-item';
      li.innerHTML = `
        <input type="checkbox" class="subtask-builder-cb" ${st.completed ? 'checked' : ''}>
        <span class="subtask-text ${st.completed ? 'text-dim' : ''}">${escapeHtml(st.text)}</span>
        <button type="button" class="icon-btn-sm subtask-builder-del" aria-label="Remover item">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </button>
      `;

      li.querySelector('.subtask-builder-cb').addEventListener('change', (e) => {
        state.modalSubtasks[index].completed = e.target.checked;
        renderModalSubtasks();
      });

      li.querySelector('.subtask-builder-del').addEventListener('click', () => {
        state.modalSubtasks.splice(index, 1);
        renderModalSubtasks();
      });

      el.modalSubtaskList.appendChild(li);
    });
  }

  // Modal de Categoria
  function openCategoryModal() {
    el.categoryNameInput.value = '';
    el.categoryModal.classList.add('open');
    setTimeout(() => el.categoryNameInput.focus(), 50);
  }

  function closeCategoryModal() {
    el.categoryModal.classList.remove('open');
  }

  // Modal de Atalhos
  function openShortcutsModal() {
    el.shortcutsModal.classList.add('open');
  }

  function closeShortcutsModal() {
    el.shortcutsModal.classList.remove('open');
  }

  // Modal de Backup
  function openBackupModal() {
    el.backupModal.classList.add('open');
  }

  function closeBackupModal() {
    el.backupModal.classList.remove('open');
  }

  // Modal de Foco
  function openFocusModal() {
    updateFocusModalUI();
    el.focusModal.classList.add('open');
  }

  function closeFocusModal() {
    el.focusModal.classList.remove('open');
  }

  // ==========================================
  // MOTOR POMODORO / FOCO
  // ==========================================
  function setFocusMode(mode) {
    state.focusTimer.mode = mode;
    let seconds = 25 * 60;
    let modeText = 'Pomodoro';

    if (mode === 'shortBreak') {
      seconds = 5 * 60;
      modeText = 'Pausa Curta';
    } else if (mode === 'longBreak') {
      seconds = 15 * 60;
      modeText = 'Pausa Longa';
    }

    state.focusTimer.initialSeconds = seconds;
    state.focusTimer.remainingSeconds = seconds;
    el.focusModeLabel.textContent = modeText;
    
    if (state.focusTimer.isRunning) {
      stopFocusTimer();
    }

    updateFocusTimerWidgetUI();
    updateFocusModalUI();
  }

  function startFocusTimer() {
    if (state.focusTimer.isRunning) return;

    soundManager.initCtx();
    state.focusTimer.isRunning = true;
    state.focusTimer.intervalId = setInterval(() => {
      if (state.focusTimer.remainingSeconds > 0) {
        state.focusTimer.remainingSeconds--;
        updateFocusTimerWidgetUI();
        updateFocusModalUI();
      } else {
        stopFocusTimer();
        soundManager.playTimerAlarm();
        showToast('Sessão de foco concluída! Faça uma pausa merecida ☕', 'success');
      }
    }, 1000);

    updateFocusTimerWidgetUI();
    updateFocusModalUI();
  }

  function stopFocusTimer() {
    state.focusTimer.isRunning = false;
    if (state.focusTimer.intervalId) {
      clearInterval(state.focusTimer.intervalId);
      state.focusTimer.intervalId = null;
    }
    updateFocusTimerWidgetUI();
    updateFocusModalUI();
  }

  function toggleFocusTimer() {
    if (state.focusTimer.isRunning) {
      stopFocusTimer();
    } else {
      startFocusTimer();
    }
  }

  function resetFocusTimer() {
    stopFocusTimer();
    state.focusTimer.remainingSeconds = state.focusTimer.initialSeconds;
    updateFocusTimerWidgetUI();
    updateFocusModalUI();
  }

  function setFocusActiveTask(taskId) {
    state.focusTimer.activeTaskId = taskId;
    const task = state.tasks.find(t => t.id === taskId);
    if (task) {
      showToast(`Alvo de foco definido: "${task.title}"`, 'info');
    }
    updateFocusTimerWidgetUI();
    updateFocusModalUI();
  }

  function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }

  function updateFocusTimerWidgetUI() {
    const timeStr = formatTime(state.focusTimer.remainingSeconds);
    el.focusTimerDisplay.textContent = timeStr;

    if (state.focusTimer.isRunning) {
      el.focusToggleText.textContent = 'Pausar';
      el.focusPlayIcon.innerHTML = `<rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect>`;
    } else {
      el.focusToggleText.textContent = 'Iniciar';
      el.focusPlayIcon.innerHTML = `<polygon points="5 3 19 12 5 21 5 3"></polygon>`;
    }

    if (state.focusTimer.activeTaskId) {
      const activeTask = state.tasks.find(t => t.id === state.focusTimer.activeTaskId);
      el.focusActiveTaskTitle.textContent = activeTask ? activeTask.title : 'Nenhuma tarefa selecionada';
      el.focusActiveTaskTitle.style.color = 'var(--text-main)';
      el.focusActiveTaskTitle.style.fontWeight = '600';
    } else {
      el.focusActiveTaskTitle.textContent = 'Clique no ícone de timer em qualquer tarefa';
      el.focusActiveTaskTitle.style.color = 'var(--text-dim)';
      el.focusActiveTaskTitle.style.fontWeight = 'normal';
    }
  }

  function updateFocusModalUI() {
    const timeStr = formatTime(state.focusTimer.remainingSeconds);
    el.modalFocusTimerDisplay.textContent = timeStr;

    el.modalFocusTabs.forEach(tab => {
      tab.classList.toggle('active', tab.dataset.mode === state.focusTimer.mode);
    });

    if (state.focusTimer.activeTaskId) {
      const activeTask = state.tasks.find(t => t.id === state.focusTimer.activeTaskId);
      el.modalFocusTaskTitle.textContent = activeTask ? activeTask.title : 'Nenhuma tarefa selecionada';
    } else {
      el.modalFocusTaskTitle.textContent = 'Selecione uma tarefa para manter o foco total';
    }

    if (state.focusTimer.isRunning) {
      el.modalFocusToggleBtn.textContent = 'Pausar Sessão';
      el.modalFocusToggleBtn.classList.remove('btn-primary');
      el.modalFocusToggleBtn.classList.add('btn-outline');
    } else {
      el.modalFocusToggleBtn.textContent = 'Iniciar Sessão';
      el.modalFocusToggleBtn.classList.add('btn-primary');
      el.modalFocusToggleBtn.classList.remove('btn-outline');
    }
  }

  // ==========================================
  // BACKUP E RESTAURAÇÃO DE DADOS
  // ==========================================
  function exportDataAsJson() {
    const exportPayload = {
      versao: '1.0',
      exportadoEm: new Date().toISOString(),
      tarefas: state.tasks,
      categorias: state.categories
    };

    const dataBlob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `zenith-tarefas-backup-${getTodayDateString()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Backup exportado com sucesso em JSON', 'success');
  }

  function importDataFromJson(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target.result);
        const tarefas = data.tarefas || data.tasks;
        const categorias = data.categorias || data.categories;

        if (tarefas && Array.isArray(tarefas)) {
          state.tasks = tarefas;
          saveTasks();
        }
        if (categorias && Array.isArray(categorias)) {
          state.categories = categorias;
          saveCategories();
        }
        renderApp();
        closeBackupModal();
        showToast('Backup restaurado com sucesso!', 'success');
      } catch (err) {
        showToast('Formato de arquivo JSON inválido', 'danger');
      }
    };
    reader.readAsText(file);
  }

  function resetAllData() {
    if (confirm('Tem certeza de que deseja redefinir todas as tarefas e categorias? Esta ação não pode ser desfeita.')) {
      localStorage.clear();
      state.tasks = [];
      state.categories = [...DEFAULT_CATEGORIES];
      saveTasks();
      saveCategories();
      renderApp();
      closeBackupModal();
      showToast('Todas as tarefas foram apagadas', 'info');
    }
  }

  // ==========================================
  // CONFIGURAÇÃO DE EVENTOS
  // ==========================================
  function setupEventListeners() {
    // Menu mobile
    el.openSidebarBtn.addEventListener('click', () => el.sidebar.classList.add('open'));
    el.closeSidebarBtn.addEventListener('click', () => el.sidebar.classList.remove('open'));

    // Navegação lateral
    el.navLinks.forEach(link => {
      link.addEventListener('click', () => {
        const view = link.dataset.view;
        const priority = link.dataset.priority;
        if (view) setView({ type: 'view', value: view });
        else if (priority) setView({ type: 'priority', value: priority });
      });
    });

    // Tema e Sons
    el.themeToggleBtn.addEventListener('click', toggleTheme);
    el.soundToggleBtn.addEventListener('click', toggleSound);

    // Barra de Pesquisa
    el.searchInput.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      el.clearSearchBtn.style.display = state.searchQuery ? 'flex' : 'none';
      renderTasks();
    });

    el.clearSearchBtn.addEventListener('click', () => {
      state.searchQuery = '';
      el.searchInput.value = '';
      el.clearSearchBtn.style.display = 'none';
      renderTasks();
    });

    el.resetFilterBtn.addEventListener('click', () => {
      state.searchQuery = '';
      el.searchInput.value = '';
      el.clearSearchBtn.style.display = 'none';
      state.statusFilter = 'all';
      el.filterPills.forEach(p => p.classList.toggle('active', p.dataset.status === 'all'));
      renderTasks();
    });

    // Filtros de Status (Todas / Ativas / Concluídas)
    el.filterPills.forEach(pill => {
      pill.addEventListener('click', () => {
        el.filterPills.forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        state.statusFilter = pill.dataset.status;
        renderTasks();
      });
    });

    // Menu de Ordenação
    el.sortMenuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      el.sortDropdownMenu.classList.toggle('show');
      el.batchDropdownMenu.classList.remove('show');
    });

    el.sortDropdownMenu.querySelectorAll('.dropdown-item').forEach(item => {
      item.addEventListener('click', () => {
        el.sortDropdownMenu.querySelectorAll('.dropdown-item').forEach(i => i.classList.remove('active'));
        item.classList.add('active');
        state.sortBy = item.dataset.sort;
        el.sortLabel.textContent = `Ordenar: ${item.textContent}`;
        el.sortDropdownMenu.classList.remove('show');
        renderTasks();
      });
    });

    // Menu de Ações em Lote
    el.batchMenuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      el.batchDropdownMenu.classList.toggle('show');
      el.sortDropdownMenu.classList.remove('show');
    });

    el.markAllCompletedBtn.addEventListener('click', () => {
      el.batchDropdownMenu.classList.remove('show');
      markAllCompleted();
    });

    el.clearCompletedBtn.addEventListener('click', () => {
      el.batchDropdownMenu.classList.remove('show');
      clearCompleted();
    });

    el.loadSampleDataBtn.addEventListener('click', () => {
      el.batchDropdownMenu.classList.remove('show');
      loadSampleData();
    });

    // Fechar dropdowns ao clicar fora
    document.addEventListener('click', () => {
      el.sortDropdownMenu.classList.remove('show');
      el.batchDropdownMenu.classList.remove('show');
    });

    // Formulário de Adição Rápida
    el.quickAddForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const title = el.quickTaskInput.value.trim();
      if (!title) return;

      addTask({
        title,
        dueDate: el.quickDueDate.value,
        priority: el.quickPriority.value,
        categoryId: el.quickCategory.value
      });

      el.quickTaskInput.value = '';
    });

    el.sidebarNewTaskBtn.addEventListener('click', () => openTaskModal(null));
    el.openDetailedCreateBtn.addEventListener('click', () => openTaskModal(null));
    el.emptyStateAddBtn.addEventListener('click', () => {
      el.quickTaskInput.focus();
    });

    // Eventos do Modal de Tarefa
    el.closeTaskModalBtn.addEventListener('click', closeTaskModal);
    el.cancelTaskModalBtn.addEventListener('click', closeTaskModal);
    el.taskModal.addEventListener('click', (e) => {
      if (e.target === el.taskModal) closeTaskModal();
    });

    el.modalAddSubtaskBtn.addEventListener('click', handleModalAddSubtask);
    el.modalNewSubtaskInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleModalAddSubtask();
      }
    });

    function handleModalAddSubtask() {
      const text = el.modalNewSubtaskInput.value.trim();
      if (!text) return;
      state.modalSubtasks.push({
        id: generateId('sub'),
        text,
        completed: false
      });
      el.modalNewSubtaskInput.value = '';
      renderModalSubtasks();
    }

    el.taskDetailForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const title = el.modalTaskTitle.value.trim();
      if (!title) return;

      const payload = {
        title,
        dueDate: el.modalDueDate.value,
        priority: el.modalPriority.value,
        categoryId: el.modalCategory.value,
        starred: el.modalStarred.checked,
        notes: el.modalNotes.value.trim(),
        subtasks: state.modalSubtasks
      };

      if (state.editingTaskId) {
        updateTask(state.editingTaskId, payload);
      } else {
        addTask(payload);
      }

      closeTaskModal();
    });

    el.deleteModalTaskBtn.addEventListener('click', () => {
      if (state.editingTaskId) {
        deleteTask(state.editingTaskId);
        closeTaskModal();
      }
    });

    // Eventos do Modal de Categoria
    el.addCategoryBtn.addEventListener('click', openCategoryModal);
    el.closeCategoryModalBtn.addEventListener('click', closeCategoryModal);
    el.cancelCategoryModalBtn.addEventListener('click', closeCategoryModal);
    el.categoryModal.addEventListener('click', (e) => {
      if (e.target === el.categoryModal) closeCategoryModal();
    });

    el.categoryForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = el.categoryNameInput.value.trim();
      if (!name) return;

      const color = document.querySelector('input[name="catColor"]:checked')?.value || '#3b82f6';
      const newCategory = {
        id: generateId('cat'),
        name,
        color
      };

      state.categories.push(newCategory);
      saveCategories();
      renderApp();
      closeCategoryModal();
      showToast(`Categoria "${name}" criada com sucesso`, 'success');
    });

    // Eventos Pomodoro Lateral
    el.focusToggleBtn.addEventListener('click', toggleFocusTimer);
    el.focusResetBtn.addEventListener('click', resetFocusTimer);
    el.focusOpenModalBtn.addEventListener('click', openFocusModal);

    // Eventos Modal de Foco
    el.closeFocusModalBtn.addEventListener('click', closeFocusModal);
    el.focusModal.addEventListener('click', (e) => {
      if (e.target === el.focusModal) closeFocusModal();
    });

    el.modalFocusTabs.forEach(tab => {
      tab.addEventListener('click', () => {
        setFocusMode(tab.dataset.mode);
      });
    });

    el.modalFocusToggleBtn.addEventListener('click', toggleFocusTimer);
    el.modalFocusResetBtn.addEventListener('click', resetFocusTimer);

    // Eventos Modal de Atalhos
    el.shortcutsModalBtn.addEventListener('click', openShortcutsModal);
    el.closeShortcutsModalBtn.addEventListener('click', closeShortcutsModal);
    el.gotItShortcutsBtn.addEventListener('click', closeShortcutsModal);
    el.shortcutsModal.addEventListener('click', (e) => {
      if (e.target === el.shortcutsModal) closeShortcutsModal();
    });

    // Eventos Modal de Backup
    el.backupModalBtn.addEventListener('click', openBackupModal);
    el.closeBackupModalBtn.addEventListener('click', closeBackupModal);
    el.closeBackupFooterBtn.addEventListener('click', closeBackupModal);
    el.backupModal.addEventListener('click', (e) => {
      if (e.target === el.backupModal) closeBackupModal();
    });

    el.exportJsonBtn.addEventListener('click', exportDataAsJson);
    el.importJsonInput.addEventListener('change', importDataFromJson);
    el.resetAllDataBtn.addEventListener('click', resetAllData);

    // Atalhos Globais do Teclado
    document.addEventListener('keydown', (e) => {
      const targetTag = e.target.tagName.toLowerCase();
      const isInput = targetTag === 'input' || targetTag === 'textarea' || targetTag === 'select';

      if (e.key === 'Escape') {
        if (el.taskModal.classList.contains('open')) closeTaskModal();
        else if (el.categoryModal.classList.contains('open')) closeCategoryModal();
        else if (el.focusModal.classList.contains('open')) closeFocusModal();
        else if (el.shortcutsModal.classList.contains('open')) closeShortcutsModal();
        else if (el.backupModal.classList.contains('open')) closeBackupModal();
        else if (state.searchQuery) {
          state.searchQuery = '';
          el.searchInput.value = '';
          el.clearSearchBtn.style.display = 'none';
          renderTasks();
        }
        return;
      }

      if (isInput) return;

      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        openTaskModal(null);
      } else if (e.key === '/') {
        e.preventDefault();
        el.searchInput.focus();
      } else if (e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        toggleTheme();
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        toggleSound();
      } else if (e.key === '?') {
        e.preventDefault();
        openShortcutsModal();
      } else if (e.key === '1') {
        setView({ type: 'view', value: 'all' });
      } else if (e.key === '2') {
        setView({ type: 'view', value: 'today' });
      } else if (e.key === '3') {
        setView({ type: 'view', value: 'upcoming' });
      } else if (e.key === '4') {
        setView({ type: 'view', value: 'important' });
      }
    });
  }

  // Inicializar aplicação
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
