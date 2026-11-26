/**
 * list.js · Render de la barra lateral (lista de imágenes con cards y carpetas)
 *
 * Funciones:
 *   - rebuildList()             : reconstruye toda la lista (carga, clear, undo)
 *   - createCard()              : crea un nodo .item-card con soporte de acciones y mover a carpeta
 *   - patchBadges()             : actualiza solo los números de posición (drag-sort)
 *   - updateActiveClass()       : marca la card seleccionada
 *   - toggleGroup()             : colapsa/expande un grupo de carpeta
 *   - updateStatus()            : texto de la status bar
 *   - updateImgCount()          : contador "N imágenes"
 *   - showEmptyState()          : pinta el estado vacío
 */

import { state, getAllFolders } from './state.js';
import { dom, svgIcon } from './dom.js';
import { truncate, pad } from './utils.js';
import { updateHistoryButtons, askName } from './ui.js';
import { refreshSortables } from './dnd.js';
// Callbacks inyectados por el entry point (desacoplados para evitar ciclos de importación)
let onSelect          = () => {};
let onMove            = () => {};
let onDelete          = () => {};
let onRenameFolder    = () => {};
let onDeleteFolder    = () => {};
let onMoveToFolder    = () => {};
let onCreateFolder    = () => {};
let onSyncAdjustments = () => {};

/** Inicializa los callbacks que la lista debe invocar. */
export function initList(cfg = {}) {
    if (cfg.onSelect)          onSelect          = cfg.onSelect;
    if (cfg.onMove)            onMove            = cfg.onMove;
    if (cfg.onDelete)          onDelete          = cfg.onDelete;
    if (cfg.onRenameFolder)    onRenameFolder    = cfg.onRenameFolder;
    if (cfg.onDeleteFolder)    onDeleteFolder    = cfg.onDeleteFolder;
    if (cfg.onMoveToFolder)    onMoveToFolder    = cfg.onMoveToFolder;
    if (cfg.onCreateFolder)    onCreateFolder    = cfg.onCreateFolder;
    if (cfg.onSyncAdjustments) onSyncAdjustments = cfg.onSyncAdjustments;
}

// ── RENDER PRINCIPAL ──────────────────────────────────────────
export function rebuildList() {
    const list = dom.sortableList();
    if (!list) return;

    closeAnyFolderDropdown();

    if (state.images.length === 0 && state.folders.length === 0) {
        showEmptyState(list);
        dom.placeholder().style.display = 'flex';
        dom.mainCanvas().style.display  = 'none';
        dom.canvasTitle().innerHTML     = svgIcon('image') + ' Ninguna imagen seleccionada';
        dom.navCounter().textContent    = '0 / 0';
        dom.imgCount().textContent      = '0 imágenes';
        dom.statusText().innerHTML      = '<span class="status-dot"></span>Listo para cargar imágenes o crear carpetas';
        return;
    }

    const existingCards = new Map(
        Array.from(list.querySelectorAll('.item-card'), card => [card.dataset.id, card])
    );
    const imageIndices = new Map(state.images.map((item, index) => [item.id, index]));
    const content = document.createDocumentFragment();

    if (state.images.length > 0) {
        dom.placeholder().style.display = 'none';
        dom.mainCanvas().style.display  = 'block';
    } else {
        dom.placeholder().style.display = 'flex';
        dom.mainCanvas().style.display  = 'none';
        dom.canvasTitle().innerHTML     = svgIcon('folder') + ' Carpetas creadas · Esperando imágenes';
        dom.navCounter().textContent    = '0 / 0';
    }

    const allFolders = getAllFolders();
    const folderMap = new Map();
    folderMap.set('__root__', []);
    allFolders.forEach(f => folderMap.set(f, []));

    state.images.forEach(item => {
        const k = (item.folder && item.folder.trim()) ? item.folder.trim() : '__root__';
        if (!folderMap.has(k)) folderMap.set(k, []);
        folderMap.get(k).push(item);
    });

    // 1) Renderizar grupos de carpetas
    allFolders.forEach(folder => {
        const items = folderMap.get(folder) || [];
        const gh = document.createElement('div');
        gh.className = 'folder-group';
        gh.dataset.folderName = folder;

        gh.innerHTML =
            `<div class="folder-group__header">` +
                `<div class="folder-group__title-area" data-toggle="1" title="Clic para colapsar/expandir">` +
                    `${svgIcon('folder')}` +
                    `<span class="folder-name-label">${folder}</span>` +
                    `<span class="folder-group__count">${items.length}</span>` +
                    `${svgIcon('chevron-down')}` +
                `</div>` +
                `<div class="folder-group__actions">` +
                    `<button class="btn-mini btn-folder-act" data-fact="rename" title="Renombrar carpeta">` +
                        `<svg class="icon icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>` +
                    `</button>` +
                    `<button class="btn-mini btn-folder-act btn-danger-soft" data-fact="delete" title="Eliminar carpeta">` +
                        `<svg class="icon icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>` +
                    `</button>` +
                `</div>` +
            `</div>` +
            `<div class="folder-group__items"></div>`;

        // Toggle colapsar
        gh.querySelector('[data-toggle]').addEventListener('click', () => toggleGroup(gh));

        // Acciones de carpeta (renombrar / eliminar)
        gh.querySelectorAll('.btn-folder-act').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const act = btn.dataset.fact;
                if (act === 'rename') handleRenameFolder(folder);
                if (act === 'delete') handleDeleteFolder(folder, items.length);
            });
        });

        const container = gh.querySelector('.folder-group__items');
        if (items.length === 0) {
            const emptyEl = document.createElement('div');
            emptyEl.className = 'folder-empty-placeholder';
            emptyEl.textContent = 'Carpeta vacía · Arrastra imágenes aquí';
            container.appendChild(emptyEl);
        } else {
            items.forEach(item => {
                container.appendChild(getCard(item, existingCards, imageIndices));
            });
        }

        content.appendChild(gh);
    });

    // 2) Renderizar imágenes sueltas (raíz)
    const rootItems = folderMap.get('__root__') || [];
    if (rootItems.length > 0) {
        if (allFolders.length > 0) {
            const rootHeader = document.createElement('div');
            rootHeader.className = 'root-items-header';
            rootHeader.innerHTML =
                `<svg class="icon icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>` +
                `<span>Imágenes sin carpeta (${rootItems.length})</span>`;
            content.appendChild(rootHeader);
        }
        rootItems.forEach(item => {
            content.appendChild(getCard(item, existingCards, imageIndices));
        });
    }

    list.replaceChildren(content);
    patchBadges();
    updateActiveClass();
    updateStatus();
    onSyncAdjustments();
    updateImgCount();
    refreshSortables();
}

// ── DIÁLOGOS DE CARPETA ───────────────────────────────────────
async function handleRenameFolder(currentName) {
    const newName = await askName(
        'Renombrar Carpeta',
        `Ingresa el nuevo nombre para la carpeta "${currentName}":`,
        currentName
    );
    if (newName && newName.trim() && newName.trim() !== currentName) {
        onRenameFolder(currentName, newName.trim());
    }
}

function handleDeleteFolder(folderName, itemCount) {
    if (itemCount > 0) {
        const opt = confirm(
            `La carpeta "${folderName}" contiene ${itemCount} imágenes.\n\n` +
            `• Haz clic en ACEPTAR para eliminar la carpeta y MOVER las imágenes a la raíz (no se pierden).\n` +
            `• Haz clic en CANCELAR para no hacer nada.\n\n` +
            `(Si deseas borrarlas por completo, puedes vaciarlas o usar Eliminar individualmente).`
        );
        if (opt) {
            onDeleteFolder(folderName, false);
        }
    } else {
        if (confirm(`¿Eliminar la carpeta vacía "${folderName}"?`)) {
            onDeleteFolder(folderName, false);
        }
    }
}

// ── ESTADO VACÍO ──────────────────────────────────────────────
function showEmptyState(list) {
    list.innerHTML =
        `<div class="no-items-msg">` +
            `<svg style="width:34px;height:34px;color:var(--border)" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">` +
                `<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>` +
            `</svg>` +
            `<strong>Ninguna imagen cargada</strong>` +
            `<p>Carga un archivo ZIP, PDF o imágenes sueltas.<br>También puedes pulsar <strong>+ Carpeta</strong> para crear unidades.</p>` +
        `</div>`;
}

// ── CREACIÓN DE UNA CARD ──────────────────────────────────────
function getCard(item, existingCards, imageIndices) {
    const card = existingCards.get(item.id) || createCard(item);
    const index = imageIndices.get(item.id);
    const up = card.querySelector('[data-act="up"]');
    const down = card.querySelector('[data-act="down"]');
    up.style.display = index > 0 ? '' : 'none';
    down.style.display = index < state.images.length - 1 ? '' : 'none';
    return card;
}

function createCard(item) {
    const card = document.createElement('div');
    card.className = 'item-card';
    card.dataset.id = item.id;

    card.addEventListener('click', (e) => {
        if (state.isDragging) return;
        if (e.target.closest('.item-btns') || e.target.closest('.folder-dropdown-menu')) return;
        const i = state.images.findIndex(x => x.id === item.id);
        if (i >= 0) onSelect(i);
    });

    const shortName = truncate(item.name, 26);

    card.innerHTML =
        `<span class="drag-handle" title="Arrastra para reordenar o mover de carpeta">` +
            `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">` +
                `<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>` +
            `</svg>` +
        `</span>` +
        `<span class="pos-badge"></span>` +
        `<div class="item-thumb"><img src="${item.dataUrl}" alt="${item.name}" loading="lazy"></div>` +
        `<div class="item-details"><div class="item-name" title="${item.name}">${shortName}</div></div>` +
        `<div class="item-btns">` +
            `<button class="btn-mini btn-move-folder" title="Mover a carpeta..." data-act="folder">` +
                `<svg class="icon icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z"/></svg>` +
            `</button>` +
            `<button class="btn-mini" title="Subir (↑)" data-act="up">` +
                    `<svg class="icon icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><polyline points="18 15 12 9 6 15"/></svg>` +
            `</button>` +
            `<button class="btn-mini" title="Bajar (↓)" data-act="down">` +
                    `<svg class="icon icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><polyline points="6 9 12 15 18 9"/></svg>` +
            `</button>` +
            `<button class="btn-danger" title="Eliminar (Supr)" data-act="del">` +
                `<svg class="icon icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">` +
                    `<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/>` +
                `</svg>` +
            `</button>` +
        `</div>`;

    // Botones ↑/↓/✕/📁
    card.querySelectorAll('.item-btns button').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const act = btn.dataset.act;
            if (act === 'up')     onMove(item.id, -1);
            if (act === 'down')   onMove(item.id, +1);
            if (act === 'del')    onDelete(item.id);
            if (act === 'folder') {
                const current = state.images.find(image => image.id === item.id);
                if (current) showFolderSelectMenu(btn, current);
            }
        });
    });

    return card;
}

// ── MENÚ CONTEXTUAL: MOVER A CARPETA ──────────────────────────
let activeDropdown = null;

function closeAnyFolderDropdown() {
    if (activeDropdown) {
        activeDropdown.remove();
        activeDropdown = null;
    }
}

document.addEventListener('click', (e) => {
    if (!e.target.closest('.folder-dropdown-menu') && !e.target.closest('.btn-move-folder')) {
        closeAnyFolderDropdown();
    }
});

function showFolderSelectMenu(anchorBtn, item) {
    closeAnyFolderDropdown();

    const menu = document.createElement('div');
    menu.className = 'folder-dropdown-menu';

    const folders = getAllFolders();
    const currentFolder = item.folder || '';

    let html = `<div class="folder-dropdown-header">Mover a carpeta:</div>`;
    
    // Opción: Raíz
    html += `<div class="folder-dropdown-item ${!currentFolder ? 'active' : ''}" data-target="">` +
            `<span>🏠 Sin carpeta (Raíz)</span>` +
            `</div>`;

    // Carpetas existentes
    folders.forEach(f => {
        const isCur = f === currentFolder;
        html += `<div class="folder-dropdown-item ${isCur ? 'active' : ''}" data-target="${f}">` +
                `<span>📁 ${f}</span>` +
                `</div>`;
    });

    // Opción: Crear nueva y mover ahí
    html += `<div class="folder-dropdown-divider"></div>` +
            `<div class="folder-dropdown-item folder-dropdown-add" data-target="__new__">` +
            `<span>➕ Nueva carpeta...</span>` +
            `</div>`;

    menu.innerHTML = html;
    document.body.appendChild(menu);
    activeDropdown = menu;

    // Posicionamiento flotante
    const rect = anchorBtn.getBoundingClientRect();
    menu.style.top = `${rect.bottom + window.scrollY + 4}px`;
    menu.style.left = `${Math.min(rect.left + window.scrollX, window.innerWidth - 220)}px`;

    menu.querySelectorAll('.folder-dropdown-item').forEach(opt => {
        opt.addEventListener('click', async (e) => {
            e.stopPropagation();
            const target = opt.dataset.target;
            closeAnyFolderDropdown();

            if (target === '__new__') {
                const name = await askName('Nueva Carpeta', 'Nombre para la nueva carpeta donde se moverá la imagen:');
                if (name && name.trim()) {
                    onCreateFolder(name.trim());
                    onMoveToFolder(item.id, name.trim());
                }
            } else {
                onMoveToFolder(item.id, target);
            }
        });
    });
}

// ── PATCH (sin reconstruir todo) ──────────────────────────────
export function patchBadges() {
    const cards = dom.sortableList().querySelectorAll('.item-card');
    cards.forEach((card, i) => {
        const badge = card.querySelector('.pos-badge');
        if (badge) badge.textContent = '#' + pad(i + 1);
    });
    updateImgCount();
}

export function updateActiveClass() {
    const cards = dom.sortableList().querySelectorAll('.item-card');
    const selectedId = state.images[state.selIdx]?.id;
    cards.forEach(card => {
        card.classList.toggle('active', card.dataset.id === selectedId);
    });
    const active = dom.sortableList().querySelector('.item-card.active');
    if (active) active.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function toggleGroup(groupEl) {
    const items = groupEl.querySelector('.folder-group__items');
    const isOpen = items.style.display !== 'none';
    items.style.display = isOpen ? 'none' : 'flex';
    const chevron = groupEl.querySelector('.icon-chevron');
    if (chevron) chevron.style.transform = isOpen ? 'rotate(-90deg)' : '';
}

// ── STATUS / CONTADORES ───────────────────────────────────────
export function updateStatus() {
    if (!state.images.length) {
        dom.statusText().innerHTML = '<span class="status-dot"></span>Listo para cargar imágenes';
    } else {
        const item = state.images[state.selIdx];
        if (item) {
            const loc  = item.folder ? `${item.folder}/` : '';
            dom.statusText().innerHTML =
                `<span class="status-dot"></span>${state.images.length} imágenes &nbsp;|&nbsp; ` +
                `#${pad(state.selIdx + 1)}: ${loc}${item.name}`;
        }
    }
    updateHistoryButtons();
}

function updateImgCount() {
    const foldersCount = state.folders.length;
    let text = `${state.images.length} imágenes`;
    if (foldersCount > 0) {
        text += ` · ${foldersCount} carpeta${foldersCount > 1 ? 's' : ''}`;
    }
    dom.imgCount().textContent = text;
}
