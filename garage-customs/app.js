'use strict';

const FILE_FORMAT = 'garage-customs';
const FILE_VERSION = 2;
const MAX_IMPORT_SIZE = 1024 * 1024;
const MAX_PROJECTS = 100;
const DEFAULT_GARAGE_NAME = 'Minha Garagem';

const palette = [
  { name: 'Laranja', hex: '#e85b25' },
  { name: 'Vermelho', hex: '#e53945' },
  { name: 'Azul', hex: '#2469bd' },
  { name: 'Prata', hex: '#dedede' },
  { name: 'Preto', hex: '#24262b' },
  { name: 'Amarelo', hex: '#f0c94b' },
  { name: 'Verde', hex: '#2a9b69' },
  { name: 'Branco', hex: '#f0eee9' },
  { name: 'Cinza', hex: '#777d86' },
  { name: 'Roxo', hex: '#7849ad' },
  { name: 'Rosa', hex: '#e77eaa' },
  { name: 'Grafite', hex: '#555a63' },
  { name: 'Azul claro', hex: '#5eb8d8' }
];

const wheelNames = {
  multi: 'Multi-raios',
  five: '5 pontas',
  mesh: 'Mesh',
  black: 'Black edition'
};

const styles = {
  esportivo: 'Esportivo',
  classico: 'Clássico',
  elegante: 'Elegante',
  urbano: 'Urbano'
};

const defaultBuild = {
  color: '#e85b25',
  colorName: 'Laranja',
  wheel: 'multi',
  suspension: 50,
  spoiler: false,
  stripes: false,
  neon: false,
  bodykit: false
};

const achievementDefinitions = [
  {
    id: 'first-project',
    name: 'Primeiro Projeto',
    description: 'Registre seu primeiro carro na garagem.',
    icon: '🏁',
    condition: () => projects.length >= 1
  },
  {
    id: 'collector',
    name: 'Colecionador',
    description: 'Tenha três projetos registrados.',
    icon: '🚘',
    condition: () => projects.length >= 3
  },
  {
    id: 'varied-garage',
    name: 'Garagem Variada',
    description: 'Use três estilos diferentes nos seus projetos.',
    icon: '🎨',
    condition: () => new Set(projects.map(project => project.style)).size >= 3
  },
  {
    id: 'favorites',
    name: 'Favoritos',
    description: 'Favorite três projetos.',
    icon: '⭐',
    condition: () => projects.filter(project => project.favorite).length >= 3
  }
];

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];

let projects = [];
let build = { ...defaultBuild };
let currentProjectName = '';
let currentStyle = 'esportivo';
let editingProjectId = null;
let settings = { garageName: DEFAULT_GARAGE_NAME, theme: 'dark' };
let unlockedAchievements = [];
let toastTimer = null;

function normalizeBuild(rawBuild = {}) {
  const source = rawBuild && typeof rawBuild === 'object' && !Array.isArray(rawBuild)
    ? rawBuild
    : {};
  const colorByHex = palette.find(color => color.hex.toLowerCase() === String(source.color || '').toLowerCase());
  const colorByName = palette.find(color => color.name.toLowerCase() === String(source.colorName || '').toLowerCase());
  const paint = colorByHex || colorByName || palette[0];
  const rawSuspension = Number(source.suspension ?? source.alturaSuspensao);
  const suspension = Number.isFinite(rawSuspension)
    ? Math.min(100, Math.max(0, Math.round(rawSuspension)))
    : defaultBuild.suspension;

  return {
    color: paint.hex,
    colorName: paint.name,
    wheel: Object.hasOwn(wheelNames, source.wheel) ? source.wheel : defaultBuild.wheel,
    suspension,
    spoiler: source.spoiler === true,
    stripes: source.stripes === true,
    neon: source.neon === true,
    bodykit: source.bodykit === true
  };
}

function cleanText(value, maxLength) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

function createId() {
  if (window.crypto && typeof window.crypto.randomUUID === 'function') {
    return window.crypto.randomUUID();
  }
  return `project-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function normalizeProject(rawProject, index) {
  if (!rawProject || typeof rawProject !== 'object' || Array.isArray(rawProject)) {
    throw new Error(`O projeto ${index + 1} não é válido.`);
  }

  const id = String(rawProject.id ?? createId());
  if (!/^[a-zA-Z0-9_-]{1,100}$/.test(id)) {
    throw new Error(`O identificador do projeto ${index + 1} é inválido.`);
  }

  const name = cleanText(rawProject.name ?? rawProject.nome, 60);
  if (!name) throw new Error(`O projeto ${index + 1} precisa ter um nome.`);

  const style = Object.hasOwn(styles, rawProject.style ?? rawProject.estilo)
    ? (rawProject.style ?? rawProject.estilo)
    : 'urbano';

  return {
    id,
    name,
    model: 'Sedan',
    style,
    customization: normalizeBuild(rawProject.customization ?? rawProject.customizacao),
    favorite: rawProject.favorite === true || rawProject.favorito === true,
    rarity: 'comum',
    status: 'na_garagem',
    createdAt: typeof rawProject.createdAt === 'string' ? rawProject.createdAt : new Date().toISOString(),
    updatedAt: typeof rawProject.updatedAt === 'string' ? rawProject.updatedAt : new Date().toISOString()
  };
}

function getProject(id) {
  return projects.find(project => project.id === id);
}

function notify(message, type = 'success') {
  const toast = $('#toast');
  toast.textContent = message;
  toast.dataset.type = type;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3000);
}

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

function wheelSvg(cx, cy, style) {
  const black = style === 'black';
  const metal = black ? '#24262b' : '#c6ccd4';
  const highlight = black ? '#535963' : '#f0f2f5';
  let spokes = '';
  const count = style === 'five' ? 5 : style === 'mesh' ? 12 : style === 'black' ? 8 : 10;

  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i / count) - Math.PI / 2;
    const inner = style === 'mesh' ? 13 : 10;
    const x1 = cx + Math.cos(angle) * inner;
    const y1 = cy + Math.sin(angle) * inner;
    const x2 = cx + Math.cos(angle) * 29;
    const y2 = cy + Math.sin(angle) * 29;

    if (style === 'five') {
      const a2 = angle + .16;
      const x3 = cx + Math.cos(a2) * 29;
      const y3 = cy + Math.sin(a2) * 29;
      spokes += `<path d="M ${x1} ${y1} L ${x2} ${y2} L ${x3} ${y3}" stroke="${highlight}" stroke-width="5" stroke-linecap="round" fill="none"/>`;
    } else {
      spokes += `<path d="M ${x1} ${y1} L ${x2} ${y2}" stroke="${highlight}" stroke-width="${style === 'mesh' ? 2 : 3.5}" stroke-linecap="round"/>`;
    }
  }

  return `<g>
    <circle cx="${cx}" cy="${cy}" r="48" fill="#101114" stroke="#555b64" stroke-width="5"/>
    <circle cx="${cx}" cy="${cy}" r="37" fill="${metal}" stroke="#17191d" stroke-width="3"/>
    ${spokes}
    <circle cx="${cx}" cy="${cy}" r="10" fill="#858b94" stroke="#252930" stroke-width="3"/>
    <circle cx="${cx}" cy="${cy}" r="4" fill="#252930"/>
  </g>`;
}

function carSvg(rawConfig) {
  const config = normalizeBuild(rawConfig);
  const color = config.color;
  const wheelStyle = config.wheel;
  const bodyOffset = ((50 - config.suspension) / 50) * 12;
  const spoiler = config.spoiler
    ? '<path d="M148 142 L207 142 L218 151 L144 151 Z" fill="#24272d" stroke="#090a0c" stroke-width="3"/><path d="M160 150 L164 170 M200 150 L198 171" stroke="#30343b" stroke-width="6"/>'
    : '';
  const stripes = config.stripes
    ? '<path d="M285 191 L475 191 L445 202 L268 202 Z" fill="#f7f7f7" opacity=".86"/><path d="M300 207 L465 207 L448 213 L292 213 Z" fill="#24262b" opacity=".8"/>'
    : '';
  const neon = config.neon
    ? '<path d="M145 294 Q390 311 661 294" stroke="#32dff2" stroke-width="8" opacity=".85" filter="url(#neonGlow)"/><path d="M145 294 Q390 311 661 294" stroke="#9af6ff" stroke-width="2"/>'
    : '';
  const bodykit = config.bodykit
    ? '<path d="M95 263 L170 270 L165 282 L91 278 Z M617 269 L711 260 L739 275 L634 284 Z" fill="#15171c" stroke="#08090b" stroke-width="3"/><path d="M105 278 L183 280 M625 280 L716 278" stroke="#f1f1f1" stroke-width="3" opacity=".5"/>'
    : '';
  const uniqueId = `paint-${createId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const glassId = `glass-${uniqueId}`;
  const glowId = `glow-${uniqueId}`;

  return `<svg viewBox="0 0 800 380" role="img" aria-label="Prévia lateral do Sedan personalizado">
    <defs>
      <linearGradient id="${uniqueId}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ffffff" stop-opacity=".48"/>
        <stop offset=".32" stop-color="${color}"/>
        <stop offset="1" stop-color="#090a0e" stop-opacity=".48"/>
      </linearGradient>
      <linearGradient id="${glassId}" x1="0" y1="0" x2="0" y2="1">
        <stop stop-color="#8db7d0"/><stop offset="1" stop-color="#192c3a"/>
      </linearGradient>
      <filter id="${glowId}"><feGaussianBlur stdDeviation="7"/></filter>
    </defs>
    <ellipse cx="404" cy="303" rx="310" ry="25" fill="#000" opacity=".38"/>
    ${neon.replaceAll('neonGlow', glowId)}
    <g transform="translate(0 ${bodyOffset.toFixed(1)})">
    <path d="M88 259 L105 218 Q119 190 184 179 L273 170 L340 111 Q357 96 391 94 L504 94 Q547 95 575 132 L621 177 L694 190 Q724 196 739 223 L755 258 L742 278 L78 278 Z" fill="url(#${uniqueId})" stroke="#111318" stroke-width="7" stroke-linejoin="round"/>
    <path d="M287 166 L350 116 Q362 106 391 105 L423 105 L423 166 Z" fill="url(#${glassId})" stroke="#242a30" stroke-width="5"/>
    <path d="M433 105 L502 105 Q535 107 560 141 L581 166 L433 166 Z" fill="url(#${glassId})" stroke="#242a30" stroke-width="5"/>
    <path d="M423 107 L423 169" stroke="#252a31" stroke-width="5"/>
    <path d="M110 220 Q135 205 188 204 L218 204 L212 215 L125 230 Z" fill="#e9edf0" opacity=".55"/>
    <path d="M660 214 L716 222 L731 239 L666 236 Z" fill="#f9eee0" opacity=".72"/>
    <path d="M250 178 L244 260 M590 174 L611 263" stroke="#171a20" stroke-width="4" opacity=".7"/>
    <path d="M275 255 Q402 268 595 255" stroke="#ffffff" stroke-opacity=".36" stroke-width="3" fill="none"/>
    ${stripes}${spoiler}${bodykit}
    </g>
    ${wheelSvg(226, 266, wheelStyle)}${wheelSvg(610, 266, wheelStyle)}
    <path d="M89 256 L116 256 M726 252 L745 252" stroke="#e9ecf1" stroke-width="6" stroke-linecap="round"/>
    <path d="M330 279 L510 279" stroke="#0a0b0d" stroke-width="5"/>
  </svg>`;
}

function syncControls() {
  $$('.color-option').forEach(button => {
    const selected = button.dataset.color === build.color;
    button.classList.toggle('selected', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
  $('#selectedColorName').textContent = build.colorName;
  $('#suspensionSlider').value = String(build.suspension);
  $('#suspensionValue').textContent = `${build.suspension}%`;

  $$('.wheel-option').forEach(button => {
    const selected = button.dataset.wheel === build.wheel;
    button.classList.toggle('selected', selected);
    button.setAttribute('aria-pressed', String(selected));
  });

  $('#spoilerToggle').checked = build.spoiler;
  $('#stripesToggle').checked = build.stripes;
  $('#neonToggle').checked = build.neon;
  $('#bodykitToggle').checked = build.bodykit;
}

function renderPreview() {
  $('#previewCarName').textContent = 'Sedan';
  $('#carPreview').innerHTML = carSvg(build);
  $('#editorStatus').textContent = editingProjectId ? 'EDITANDO' : 'RASCUNHO';
  $('#previewHint').textContent = editingProjectId
    ? 'Você está editando um projeto salvo. Clique em Atualizar projeto para gravar as mudanças.'
    : 'Escolha as opções e registre o projeto na sua garagem.';
}

function applyBuildChange(key, value) {
  build[key] = value;
  syncControls();
  renderPreview();
}

function resetEditorForm() {
  editingProjectId = null;
  currentProjectName = '';
  currentStyle = 'esportivo';
  $('#projectNameInput').value = '';
  $('#projectStyleSelect').value = currentStyle;
  $('#projectFormTitle').textContent = 'Identifique seu projeto';
  $('#saveProjectBtn').textContent = '＋ Adicionar à Garagem';
  $('#cancelEditBtn').hidden = true;
  renderPreview();
}

function startEditingProject(project) {
  if (!project) return;
  editingProjectId = project.id;
  build = normalizeBuild(project.customization);
  currentProjectName = project.name;
  currentStyle = project.style;
  $('#projectNameInput').value = project.name;
  $('#projectStyleSelect').value = project.style;
  $('#projectFormTitle').textContent = 'Editando projeto';
  $('#saveProjectBtn').textContent = '✓ Atualizar projeto';
  $('#cancelEditBtn').hidden = false;
  syncControls();
  renderPreview();
  $('#editor').scrollIntoView({ behavior: 'smooth', block: 'start' });
  notify(`Projeto "${project.name}" carregado para edição.`);
}

function saveProject() {
  const name = cleanText($('#projectNameInput').value, 60);
  const style = Object.hasOwn(styles, $('#projectStyleSelect').value)
    ? $('#projectStyleSelect').value
    : 'urbano';

  if (!name) {
    $('#projectNameInput').focus();
    notify('Digite um nome para o projeto antes de salvar.', 'error');
    return;
  }

  const timestamp = new Date().toISOString();
  if (editingProjectId) {
    const project = getProject(editingProjectId);
    if (!project) {
      resetEditorForm();
      notify('Esse projeto não está mais na garagem. Registre-o novamente.', 'error');
      return;
    }
    project.name = name;
    project.style = style;
    project.customization = normalizeBuild(build);
    project.updatedAt = timestamp;
    evaluateAchievements();
    resetEditorForm();
    renderAll();
    notify('Projeto atualizado na garagem.');
    return;
  }

  if (projects.length >= MAX_PROJECTS) {
    notify(`A garagem atingiu o limite de ${MAX_PROJECTS} projetos.`, 'error');
    return;
  }

  const project = {
    id: createId(),
    name,
    model: 'Sedan',
    style,
    customization: normalizeBuild(build),
    favorite: false,
    rarity: 'comum',
    status: 'na_garagem',
    createdAt: timestamp,
    updatedAt: timestamp
  };
  projects.push(project);
  evaluateAchievements();
  resetEditorForm();
  renderAll();
  notify(`"${name}" foi adicionado à garagem.`);
}

function removeProject(id) {
  const project = getProject(id);
  if (!project) return;
  const confirmed = window.confirm(`Tem certeza de que deseja remover "${project.name}" da garagem?`);
  if (!confirmed) return;

  projects = projects.filter(item => item.id !== id);
  if (editingProjectId === id) {
    build = { ...defaultBuild };
    resetEditorForm();
    syncControls();
  }
  renderAll();
  notify('Projeto removido da garagem.');
}

function toggleFavorite(id) {
  const project = getProject(id);
  if (!project) return;
  project.favorite = !project.favorite;
  project.updatedAt = new Date().toISOString();
  evaluateAchievements();
  renderAll();
  notify(project.favorite ? 'Projeto adicionado aos favoritos.' : 'Projeto removido dos favoritos.');
}

function getFilteredProjects() {
  const term = cleanText($('#searchProjects').value, 60).toLocaleLowerCase('pt-BR');
  const style = $('#filterStyle').value;
  const color = $('#filterColor').value;
  const wheel = $('#filterWheel').value;
  const onlyFavorites = $('#onlyFavorites').checked;

  return projects.filter(project => {
    const custom = normalizeBuild(project.customization);
    const matchesName = !term || project.name.toLocaleLowerCase('pt-BR').includes(term);
    const matchesStyle = style === 'all' || project.style === style;
    const matchesColor = color === 'all' || custom.color === color;
    const matchesWheel = wheel === 'all' || custom.wheel === wheel;
    const matchesFavorite = !onlyFavorites || project.favorite;
    return matchesName && matchesStyle && matchesColor && matchesWheel && matchesFavorite;
  });
}

function projectCard(project) {
  const custom = normalizeBuild(project.customization);
  const isFavorite = project.favorite;
  return `<article class="project-card" data-project-id="${escapeHtml(project.id)}">
    <div class="project-card-preview" aria-hidden="true">${carSvg(custom)}</div>
    <div class="project-card-content">
      <div class="project-card-title-row">
        <div><span class="project-model">SEDAN · ${escapeHtml(styles[project.style])}</span><h3>${escapeHtml(project.name)}</h3></div>
        <button class="favorite-button ${isFavorite ? 'is-favorite' : ''}" type="button" data-action="favorite" data-id="${escapeHtml(project.id)}" aria-label="${isFavorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}" aria-pressed="${isFavorite}">★</button>
      </div>
      <div class="project-tags">
        <span><i class="color-dot" style="--swatch:${custom.color}"></i>${escapeHtml(custom.colorName)}</span>
        <span>${escapeHtml(wheelNames[custom.wheel])}</span>
        <span>Suspensão ${custom.suspension}%</span>
        <span>${[custom.spoiler, custom.stripes, custom.neon, custom.bodykit].filter(Boolean).length} acessório(s)</span>
      </div>
      <div class="project-card-actions">
        <button class="button button-outline" type="button" data-action="edit" data-id="${escapeHtml(project.id)}">Editar</button>
        <button class="button button-danger" type="button" data-action="delete" data-id="${escapeHtml(project.id)}">Excluir</button>
      </div>
    </div>
  </article>`;
}

function renderGarage() {
  const filtered = getFilteredProjects();
  $('#garageCount').textContent = String(projects.length);
  $('#statProjects').textContent = String(projects.length);
  $('#statFavorites').textContent = String(projects.filter(project => project.favorite).length);
  $('#projectGrid').innerHTML = filtered.map(projectCard).join('');

  if (filtered.length === 0) {
    $('#projectGrid').innerHTML = `<div class="empty-state"><span class="empty-icon">${projects.length ? '⌕' : '🚘'}</span><strong>${projects.length ? 'Nenhum projeto encontrado' : 'Sua garagem ainda está vazia'}</strong><p>${projects.length ? 'Tente alterar ou limpar os filtros para ver outros projetos.' : 'Personalize o Sedan e clique em “Adicionar à Garagem” para registrar o primeiro projeto.'}</p></div>`;
  }
  $('#resultsNote').textContent = projects.length
    ? `Exibindo ${filtered.length} de ${projects.length} projeto(s).`
    : 'Os projetos registrados aparecerão aqui.';
}

function renderStyleStats() {
  const counts = Object.keys(styles).map(key => ({ key, count: projects.filter(project => project.style === key).length }));
  $('#styleStats').innerHTML = `<div class="style-stats-title">Projetos por estilo</div>${counts.map(item => `
    <div class="style-stat-row"><span>${escapeHtml(styles[item.key])}</span><strong>${item.count}</strong><div class="style-stat-track"><i style="width:${projects.length ? (item.count / projects.length) * 100 : 0}%"></i></div></div>`).join('')}`;
}

function renderAchievements() {
  $('#statAchievements').textContent = `${unlockedAchievements.length}/${achievementDefinitions.length}`;
  $('#achievementList').innerHTML = achievementDefinitions.map(item => {
    const unlocked = unlockedAchievements.includes(item.id);
    return `<article class="achievement-item ${unlocked ? 'unlocked' : ''}">
      <span class="achievement-icon">${item.icon}</span>
      <span class="achievement-copy"><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.description)}</small></span>
      <span class="achievement-status">${unlocked ? 'Desbloqueada' : 'Bloqueada'}</span>
    </article>`;
  }).join('');
}

function renderSettings(syncNameInput = true) {
  $('#garageTitle').textContent = settings.garageName.toLocaleUpperCase('pt-BR');
  if (syncNameInput) $('#garageNameInput').value = settings.garageName;
  document.body.dataset.theme = settings.theme;
  const nextTheme = settings.theme === 'dark' ? 'claro' : 'escuro';
  $('#themeToggle').innerHTML = `${settings.theme === 'dark' ? '☼' : '☾'} <span>Tema ${nextTheme}</span>`;
  $('#settingsThemeToggle').textContent = `Alternar para tema ${nextTheme}`;
}

function renderAll() {
  renderPreview();
  renderGarage();
  renderStyleStats();
  renderAchievements();
  renderSettings();
}

function evaluateAchievements() {
  const newlyUnlocked = achievementDefinitions.filter(item => item.condition() && !unlockedAchievements.includes(item.id));
  if (newlyUnlocked.length) {
    unlockedAchievements = [...unlockedAchievements, ...newlyUnlocked.map(item => item.id)];
    newlyUnlocked.forEach(item => notify(`Conquista desbloqueada: ${item.name}!`));
  }
}

function changeTheme() {
  settings.theme = settings.theme === 'dark' ? 'light' : 'dark';
  renderSettings();
}

function saveJson() {
  const data = {
    format: FILE_FORMAT,
    version: FILE_VERSION,
    savedAt: new Date().toISOString(),
    settings: { ...settings },
    projects: projects.map(project => ({
      ...project,
      customization: normalizeBuild(project.customization)
    })),
    achievements: [...unlockedAchievements],
    currentDraft: {
      name: cleanText($('#projectNameInput').value, 60),
      style: $('#projectStyleSelect').value,
      customization: normalizeBuild(build),
      editingProjectId
    }
  };

  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const date = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `garage-customs-${date}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  notify('Garagem, configurações e conquistas exportadas em JSON.');
}

function normalizeSettings(rawSettings = {}) {
  const source = rawSettings && typeof rawSettings === 'object' && !Array.isArray(rawSettings) ? rawSettings : {};
  return {
    garageName: cleanText(source.garageName, 30) || DEFAULT_GARAGE_NAME,
    theme: source.theme === 'light' ? 'light' : 'dark'
  };
}

function parseProjectFile(data) {
  if (Array.isArray(data)) {
    const firstCar = data[0];
    return {
      projects: [],
      settings: normalizeSettings(),
      achievements: [],
      currentDraft: { name: '', style: 'esportivo', customization: normalizeBuild(firstCar?.customization), editingProjectId: null },
      legacy: true
    };
  }

  if (!data || typeof data !== 'object') throw new Error('O arquivo não contém um projeto válido.');
  if (data.format && data.format !== FILE_FORMAT) throw new Error('Este arquivo não é um projeto do Garage Customs.');
  if (data.version && Number(data.version) > FILE_VERSION) throw new Error('Este JSON foi criado por uma versão mais recente do editor.');

  // Compatibilidade com o formato anterior: o Sedan importado volta como rascunho.
  if (Array.isArray(data.cars) && !Array.isArray(data.projects)) {
    const selected = data.cars.find(car => String(car.id) === String(data.selectedCarId)) || data.cars[0];
    if (!selected) throw new Error('O JSON antigo não contém uma configuração de veículo.');
    return {
      projects: [],
      settings: normalizeSettings(),
      achievements: [],
      currentDraft: { name: '', style: 'esportivo', customization: normalizeBuild(selected.customization), editingProjectId: null },
      legacy: true
    };
  }

  if (!Array.isArray(data.projects)) throw new Error('O JSON não contém uma lista de projetos.');
  if (data.projects.length > MAX_PROJECTS) throw new Error(`O arquivo ultrapassa o limite de ${MAX_PROJECTS} projetos.`);

  const normalizedProjects = data.projects.map(normalizeProject);
  const ids = new Set(normalizedProjects.map(project => project.id));
  if (ids.size !== normalizedProjects.length) throw new Error('O arquivo contém identificadores de projetos repetidos.');

  const allowedAchievements = new Set(achievementDefinitions.map(item => item.id));
  const achievements = Array.isArray(data.achievements)
    ? [...new Set(data.achievements.filter(id => allowedAchievements.has(id)))]
    : [];
  const draft = data.currentDraft && typeof data.currentDraft === 'object' ? data.currentDraft : {};
  const draftEditId = ids.has(String(draft.editingProjectId)) ? String(draft.editingProjectId) : null;

  return {
    projects: normalizedProjects,
    settings: normalizeSettings(data.settings),
    achievements,
    currentDraft: {
      name: cleanText(draft.name, 60),
      style: Object.hasOwn(styles, draft.style) ? draft.style : 'esportivo',
      customization: normalizeBuild(draft.customization),
      editingProjectId: draftEditId
    },
    legacy: false
  };
}

async function loadJson(event) {
  const input = event.currentTarget;
  const file = input.files?.[0];
  if (!file) return;

  try {
    if (file.size > MAX_IMPORT_SIZE) throw new Error('O arquivo é muito grande. O limite é 1 MB.');
    const parsed = JSON.parse(await file.text());
    const imported = parseProjectFile(parsed);

    // Os dados só substituem a sessão depois que todo o arquivo é validado.
    projects = imported.projects;
    settings = imported.settings;
    unlockedAchievements = imported.achievements;
    build = normalizeBuild(imported.currentDraft.customization);
    currentProjectName = imported.currentDraft.name;
    currentStyle = imported.currentDraft.style;
    editingProjectId = imported.currentDraft.editingProjectId;

    $('#projectNameInput').value = currentProjectName;
    $('#projectStyleSelect').value = currentStyle;
    $('#projectFormTitle').textContent = editingProjectId ? 'Editando projeto' : 'Identifique seu projeto';
    $('#saveProjectBtn').textContent = editingProjectId ? '✓ Atualizar projeto' : '＋ Adicionar à Garagem';
    $('#cancelEditBtn').hidden = !editingProjectId;
    syncControls();
    renderAll();
    evaluateAchievements();
    renderAll();
    notify(imported.legacy
      ? 'Configuração antiga carregada no editor. Registre-a para colocá-la na garagem.'
      : 'Garagem carregada com sucesso.');
  } catch (error) {
    console.error('Falha ao carregar JSON:', error);
    notify(error instanceof SyntaxError ? 'O arquivo não contém um JSON válido.' : error.message, 'error');
  } finally {
    input.value = '';
  }
}

function clearFilters() {
  $('#searchProjects').value = '';
  $('#filterStyle').value = 'all';
  $('#filterColor').value = 'all';
  $('#filterWheel').value = 'all';
  $('#onlyFavorites').checked = false;
  renderGarage();
}

$('#colorOptions').addEventListener('click', event => {
  const button = event.target.closest('[data-color]');
  if (!button) return;
  applyBuildChange('color', button.dataset.color);
  build.colorName = button.dataset.colorname;
  syncControls();
});

$('#wheelOptions').addEventListener('click', event => {
  const button = event.target.closest('[data-wheel]');
  if (!button) return;
  applyBuildChange('wheel', button.dataset.wheel);
});

$('#suspensionSlider').addEventListener('input', event => {
  applyBuildChange('suspension', Number(event.currentTarget.value));
});

[
  ['spoilerToggle', 'spoiler'],
  ['stripesToggle', 'stripes'],
  ['neonToggle', 'neon'],
  ['bodykitToggle', 'bodykit']
].forEach(([id, key]) => {
  $('#' + id).addEventListener('change', event => applyBuildChange(key, event.currentTarget.checked));
});

$('#saveProjectBtn').addEventListener('click', saveProject);
$('#cancelEditBtn').addEventListener('click', () => {
  resetEditorForm();
  syncControls();
  notify('Edição cancelada.');
});
$('#projectGrid').addEventListener('click', event => {
  const button = event.target.closest('[data-action][data-id]');
  if (!button) return;
  const { action, id } = button.dataset;
  if (action === 'favorite') toggleFavorite(id);
  if (action === 'edit') startEditingProject(getProject(id));
  if (action === 'delete') removeProject(id);
});

['searchProjects', 'filterStyle', 'filterColor', 'filterWheel', 'onlyFavorites'].forEach(id => {
  const element = $('#' + id);
  element.addEventListener('input', renderGarage);
  element.addEventListener('change', renderGarage);
});
$('#clearFiltersBtn').addEventListener('click', clearFilters);
$('#garageNameInput').addEventListener('input', event => {
  settings.garageName = cleanText(event.currentTarget.value, 30) || DEFAULT_GARAGE_NAME;
  renderSettings(false);
  event.currentTarget.value = cleanText(event.currentTarget.value, 30);
});
$('#garageNameInput').addEventListener('blur', event => {
  settings.garageName = cleanText(event.currentTarget.value, 30) || DEFAULT_GARAGE_NAME;
  event.currentTarget.value = settings.garageName;
  renderSettings();
});
$('#themeToggle').addEventListener('click', changeTheme);
$('#settingsThemeToggle').addEventListener('click', changeTheme);
$('#saveJsonBtn').addEventListener('click', saveJson);
$('#loadJsonBtn').addEventListener('click', () => $('#jsonFileInput').click());
$('#jsonFileInput').addEventListener('change', loadJson);

// Começa com um rascunho vazio; nenhum projeto é criado sem a ação do jogador.
syncControls();
renderAll();
