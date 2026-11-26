/**
 * dnd.js · Drag & Drop
 *
 *  - refreshSortables()   : crea (o recrea) SortableJS en `sortableList`
 *                           y en cada `.folder-group__items` para que las
 *                           imágenes puedan moverse DENTRO y ENTRE grupos.
 *  - initFileDrop()       : arrastrar archivos del explorador a la ventana
 */

import { state, pushHistory } from './state.js';
import { dom } from './dom.js';
import { showToast } from './ui.js';
import { renderCanvas } from './canvas.js';
import { pad } from './utils.js';
import { handleFiles } from './importer.js';

// Callbacks inyectados
let onCommitReorder = () => {};
let onRebuildList   = () => {};

/** Inicializa los callbacks que dnd.js puede invocar. */
export function initDnd(cfg = {}) {
    if (cfg.onCommitReorder) onCommitReorder = cfg.onCommitReorder;
    if (cfg.onRebuildList)   onRebuildList   = cfg.onRebuildList;
}

// ── SORTABLEJS (reordenar dentro y entre grupos) ──────────────
let sortableInstances = [];

/** Destruye todas las instancias Sortable y libera memoria. */
function destroySortables() {
    sortableInstances.forEach(s => { try { s.destroy(); } catch (_) {} });
    sortableInstances = [];
}

/**
 * Handler único de fin de drag, compartido por todos los Sortables.
 */
function handleSortEnd(movedId) {
    if (!state.images.length) return;

    const root = dom.sortableList();
    if (!root) return;

    const imagesById = new Map(state.images.map(item => [item.id, item]));
    const newOrder = new Map();
    const groupContainers = Array.from(root.children).filter(el => el.classList.contains('folder-group'));
    const hasGroups = groupContainers.length > 0;

    if (hasGroups) {
        // 1. Recorrer cada grupo y sus tarjetas
        groupContainers.forEach(groupEl => {
            const folderName = groupEl.dataset.folderName || '__root__';
            const container = groupEl.querySelector('.folder-group__items');
            if (container) {
                Array.from(container.children)
                    .filter(el => el.classList.contains('item-card'))
                    .forEach(card => {
                        const id = card.dataset.id;
                        const item = imagesById.get(id);
                        if (item) newOrder.set(item, folderName === '__root__' ? '' : folderName);
                    });
            }
        });
        // 2. Tarjetas sueltas fuera de carpetas (en la raíz)
        Array.from(root.children)
            .filter(el => el.classList.contains('item-card'))
            .forEach(card => {
                const id = card.dataset.id;
                const item = imagesById.get(id);
                if (item) newOrder.set(item, '');
            });
    } else {
        // Sin grupos definidos: todo está en sortableList directamente
        Array.from(root.children)
            .filter(el => el.classList.contains('item-card'))
            .forEach(card => {
                const id = card.dataset.id;
                const item = imagesById.get(id);
                if (item) newOrder.set(item, item.folder);
            });
    }

    // Puede haber imágenes recién importadas que aún no tienen tarjeta.
    if (newOrder.size !== state.images.length || !newOrder.has(imagesById.get(movedId))) {
        onRebuildList();
        return;
    }
    pushHistory();
    for (const [item, folder] of newOrder) item.folder = folder;
    state.images = Array.from(newOrder.keys());

    // Actualizar selIdx
    const newIdx = state.images.findIndex(it => it.id === movedId);
    if (newIdx >= 0) state.selIdx = newIdx;

    onCommitReorder();
    onRebuildList();
    renderCanvas();

    const moved = state.images[state.selIdx];
    if (moved) {
        const dest = moved.folder ? `carpeta "${moved.folder}"` : 'raíz';
        showToast(`"${moved.name}" en ${dest} (#${pad(state.selIdx + 1)})`, 'move');
    }
}

/** Crea una instancia Sortable sobre un contenedor dado. */
function makeSortable(containerEl) {
    if (typeof Sortable === 'undefined') {
        console.warn('[dnd] SortableJS no está cargado');
        return null;
    }
    const inst = new Sortable(containerEl, {
        animation: 160,
        easing: 'cubic-bezier(0.25, 1, 0.5, 1)',
        ghostClass:  'sortable-ghost',
        chosenClass: 'sortable-chosen',
        dragClass:   'sortable-drag',
        handle:      '.drag-handle',
        filter:      '.folder-empty-placeholder, .root-items-header',
        preventOnFilter: false,
        forceFallback: false,
        delay: 0,
        delayOnTouchOnly: true,
        group: {
            name: 'shared-list',
            pull: true,
            put: true
        },

        onStart() { state.isDragging = true; },
        onEnd(evt) {
            state.isDragging = false;
            if (evt.oldIndex === evt.newIndex && evt.from === evt.to) return;
            const movedId = evt.item.dataset.id;
            queueMicrotask(() => handleSortEnd(movedId));
        }
    });
    sortableInstances.push(inst);
    return inst;
}

/**
 * (Re)crea SortableJS en el contenedor principal y en cada
 * `.folder-group__items` que exista en el DOM.
 */
export function refreshSortables() {
    destroySortables();
    const root = dom.sortableList();
    if (!root) return;
    makeSortable(root);
    root.querySelectorAll('.folder-group__items').forEach(container => {
        makeSortable(container);
    });
}

// ── DROP DE ARCHIVOS DEL EXPLORADOR ───────────────────────────
let _fileDropBound = false;

function hasFilePayload(e) {
    if (!e || !e.dataTransfer) return false;
    const types = e.dataTransfer.types;
    if (!types) return true;
    for (let i = 0; i < types.length; i++) {
        const t = String(types[i]).toLowerCase();
        if (t === 'files' || t === 'application/x-moz-file') return true;
    }
    return false;
}

export function initFileDrop() {
    if (_fileDropBound) return;
    _fileDropBound = true;

    const dropZone = dom.dropZone();

    window.addEventListener('dragenter', (e) => {
        if (state.isDragging) return;
        if (hasFilePayload(e)) {
            e.preventDefault();
            if (dropZone) dropZone.style.display = 'flex';
        }
    });

    window.addEventListener('dragover', (e) => {
        if (state.isDragging) return;
        if (hasFilePayload(e)) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
            if (dropZone && dropZone.style.display !== 'flex') {
                dropZone.style.display = 'flex';
            }
        }
    });

    window.addEventListener('dragleave', (e) => {
        if (state.isDragging) return;
        if (e.clientX <= 0 || e.clientY <= 0 ||
            e.clientX >= window.innerWidth || e.clientY >= window.innerHeight) {
            if (dropZone) dropZone.style.display = 'none';
        }
    });

    window.addEventListener('drop', (e) => {
        if (state.isDragging) return;
        e.preventDefault();
        e.stopPropagation();
        if (dropZone) dropZone.style.display = 'none';
        const files = Array.from(e.dataTransfer?.files || []);
        if (files.length > 0) {
            handleFiles(files);
        }
    });
}
