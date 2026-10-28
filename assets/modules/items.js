/**
 * items.js · Operaciones sobre items y carpetas de la lista
 *
 *  - moveItem(id, delta)          : mueve ±1 posición
 *  - deleteItem(id)               : elimina un item
 *  - clearList()                  : vacía todo
 *  - createFolder(name)           : crea una nueva carpeta
 *  - renameFolder(oldName, new)   : renombra una carpeta
 *  - deleteFolder(name, delImgs)  : elimina una carpeta (conservando o borrando imágenes)
 *  - moveItemToFolder(id, folder) : mueve un item a una carpeta específica
 *
 * Cada acción registra un snapshot en el historial (undo/redo).
 */

import { state, pushHistory, registerFolder } from './state.js';
import { rebuildList, updateStatus } from './list.js';
import { renderCanvas } from './canvas.js';
import { showToast } from './ui.js';
import { pad, sanitizeName } from './utils.js';
import { selectItem } from './selection.js';

export function moveItem(id, delta) {
    const from = state.images.findIndex(x => x.id === id);
    const to   = from + delta;
    if (from < 0 || to < 0 || to >= state.images.length) return;

    pushHistory();
    const item = state.images.splice(from, 1)[0];
    state.images.splice(to, 0, item);
    state.selIdx = to;
    rebuildList();
    renderCanvas();
    showToast(`Movido: "${item.name}" → #${pad(to + 1)}`, 'move');
}

export function deleteItem(id) {
    const idx = state.images.findIndex(x => x.id === id);
    if (idx < 0) return;
    pushHistory();
    const removed = state.images.splice(idx, 1)[0];
    if (state.selIdx >= state.images.length) {
        state.selIdx = Math.max(0, state.images.length - 1);
    }
    rebuildList();
    renderCanvas();
    showToast(`Eliminada: "${removed.name}"`, 'delete');
}

export function clearList() {
    if (!state.images.length && !state.folders.length) return;
    if (!confirm('¿Deseas vaciar todas las imágenes y carpetas de la lista?')) return;
    pushHistory();
    state.images = [];
    state.folders = [];
    state.selIdx = 0;
    rebuildList();
    renderCanvas();
    showToast('Lista vaciada', 'clear');
}

export function createFolder(folderName) {
    if (!folderName) return;
    const clean = sanitizeName(folderName.trim());
    if (!clean) return;

    if (state.folders.includes(clean)) {
        showToast(`La carpeta "${clean}" ya existe`, 'warn');
        return;
    }

    pushHistory();
    registerFolder(clean);
    rebuildList();
    updateStatus();
    showToast(`Carpeta "${clean}" creada`, 'ok');
}

export function renameFolder(oldName, newName) {
    if (!oldName || !newName) return;
    const cleanNew = sanitizeName(newName.trim());
    if (!cleanNew || cleanNew === oldName) return;

    pushHistory();
    // Actualizar lista de carpetas
    const fIdx = state.folders.indexOf(oldName);
    if (fIdx >= 0) {
        state.folders[fIdx] = cleanNew;
    } else {
        registerFolder(cleanNew);
    }

    // Actualizar items en esa carpeta
    let count = 0;
    state.images.forEach(it => {
        if (it.folder === oldName) {
            it.folder = cleanNew;
            count++;
        }
    });

    rebuildList();
    renderCanvas();
    updateStatus();
    showToast(`Carpeta renombrada a "${cleanNew}" (${count} imágenes actualizadas)`, 'ok');
}

export function deleteFolder(folderName, removeImages = false) {
    if (!folderName) return;

    pushHistory();
    // Eliminar de state.folders
    state.folders = state.folders.filter(f => f !== folderName);

    if (removeImages) {
        const before = state.images.length;
        state.images = state.images.filter(it => it.folder !== folderName);
        const removedCount = before - state.images.length;
        if (state.selIdx >= state.images.length) {
            state.selIdx = Math.max(0, state.images.length - 1);
        }
        rebuildList();
        renderCanvas();
        updateStatus();
        showToast(`Carpeta "${folderName}" eliminada junto con ${removedCount} imágenes`, 'delete');
    } else {
        let count = 0;
        state.images.forEach(it => {
            if (it.folder === folderName) {
                it.folder = '';
                count++;
            }
        });
        rebuildList();
        renderCanvas();
        updateStatus();
        showToast(`Carpeta "${folderName}" eliminada (${count} imágenes movidas a la raíz)`, 'ok');
    }
}

export function moveItemToFolder(itemId, targetFolder) {
    const item = state.images.find(x => x.id === itemId);
    if (!item) return;

    const newFolder = targetFolder === '__root__' ? '' : (targetFolder || '');
    if (item.folder === newFolder) return;

    pushHistory();
    item.folder = newFolder;
    if (newFolder) {
        registerFolder(newFolder);
    }

    rebuildList();
    renderCanvas();
    updateStatus();
    showToast(`"${item.name}" movido a ${newFolder ? `"${newFolder}"` : 'raíz'}`, 'move');
}
