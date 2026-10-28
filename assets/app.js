/**
 * app.js · Entry point de la versión Web del Organizador de Imágenes
 *
 * Estructura modular (ver /assets/modules):
 *   state · dom · utils · ui · list · dnd · canvas · canvas-interactions
 *   adjustments · selection · items · importer · exporter · keyboard
 */

import { state, undo, redo, pushHistory } from './modules/state.js';
import { dom } from './modules/dom.js';
import { toggleFullscreen } from './modules/utils.js';
import { initList, rebuildList, updateStatus } from './modules/list.js';
import { initDnd, initFileDrop } from './modules/dnd.js';
import { renderCanvas } from './modules/canvas.js';
import { initCanvasInteractions } from './modules/canvas-interactions.js';
import { initKeyboard } from './modules/keyboard.js';
import { updateHistoryButtons, showToast, askName } from './modules/ui.js';
import { selectItem, prevImg, nextImg } from './modules/selection.js';
import {
    moveItem, deleteItem, clearList,
    createFolder, renameFolder, deleteFolder, moveItemToFolder
} from './modules/items.js';
import {
    changeZoom, changeFitMode, rotateImg, resetAdjustments, changeGlobalMargin,
    syncAdjustmentControls
} from './modules/adjustments.js';
import { handleFiles } from './modules/importer.js';
import { openSaveFolderDlg, openExportZipDlg } from './modules/exporter.js';

// ── 0. Configurar PDF.js Worker de forma segura ───────────────
if (typeof window !== 'undefined' && window.pdfjsLib) {
    try {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('assets/vendor/pdf.worker.min.js', window.location.href).href;
    } catch (_) {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'assets/vendor/pdf.worker.min.js';
    }
}

// ── 1. Guard: si se abre por file:// los módulos no cargan ─────
if (location.protocol === 'file:') {
    showFileProtocolOverlay();
}

function showFileProtocolOverlay() {
    const overlay = document.createElement('div');
    overlay.style.cssText = `
        position: fixed; inset: 0; background: rgba(15,15,23,0.96);
        display: flex; align-items: center; justify-content: center;
        z-index: 99999; color: #cdd6f4; font-family: 'Segoe UI', system-ui, sans-serif;
        padding: 24px; text-align: center;
    `;
    overlay.innerHTML = `
        <div style="max-width:520px;background:#161622;border:1px solid #89b4fa;border-radius:14px;padding:32px 28px;line-height:1.55;">
            <div style="font-size:48px;margin-bottom:12px;">⚠️</div>
            <h2 style="color:#89b4fa;margin:0 0 12px;font-size:20px;">Esta app debe servirse por HTTP</h2>
            <p style="margin:0 0 18px;color:#9399b2;">
                Los módulos de JavaScript no funcionan cuando abres
                <code style="background:#1e1e2e;padding:2px 6px;border-radius:4px;">index.html</code>
                directamente con doble clic (protocolo <code>file://</code>).
            </p>
            <p style="margin:0 0 22px;color:#cdd6f4;">
                Ejecuta <code style="background:#1e1e2e;padding:3px 8px;border-radius:4px;color:#a6e3a1;font-weight:700;">scripts\\iniciar_web.bat</code>
                o el acceso directo en el Escritorio para abrir la app.
            </p>
        </div>
    `;
    document.body.appendChild(overlay);
    return;
}

// ── 2. Wiring de callbacks entre módulos (desacoplado sin ciclos) ──
initList({
    onSelect:          selectItem,
    onMove:            moveItem,
    onDelete:          deleteItem,
    onRenameFolder:    renameFolder,
    onDeleteFolder:    deleteFolder,
    onMoveToFolder:    moveItemToFolder,
    onCreateFolder:    createFolder,
    onSyncAdjustments: syncAdjustmentControls
});

initDnd({
    onCommitReorder: () => {},
    onRebuildList:   rebuildList
});

// El botón "Cargar" usa el <input type="file"> de forma segura
const fileInput = dom.fileInput();
if (fileInput) {
    fileInput.addEventListener('change', e => {
        const files = Array.from(e.target?.files || []);
        if (files.length > 0) {
            handleFiles(files);
        }
    });
}

// ── 3. Exponer handlers globales que el HTML invoca con onclick="..." ─
window.undo                = () => { doHistory(undo,  'deshecha',  'Nada que deshacer'); };
window.redo                = () => { doHistory(redo,  'rehecha',   'Nada que rehacer');  };
window.prevImg             = prevImg;
window.nextImg             = nextImg;
window.clearList           = clearList;
window.toggleFS            = toggleFullscreen;
window.changeZoom          = changeZoom;
window.changeGlobalMargin  = changeGlobalMargin;
window.changeFitMode       = changeFitMode;
window.rotateImg           = rotateImg;
window.resetAdjustments    = resetAdjustments;
window.openSaveFolderDlg   = openSaveFolderDlg;
window.openExportZipDlg    = openExportZipDlg;
window.handleFiles         = handleFiles;

// Gestión de Carpetas
window.createFolder        = createFolder;
window.renameFolder        = renameFolder;
window.deleteFolder        = deleteFolder;
window.moveItemToFolder    = moveItemToFolder;

window.openNewFolderPrompt = async () => {
    const name = await askName(
        'Nueva Carpeta / Unidad',
        'Ingresa el nombre para agrupar o separar las imágenes (ej. Unidad 1, Tema 2):',
        ''
    );
    if (name && name.trim()) {
        createFolder(name.trim());
    }
};

function doHistory(fn, okMsg, emptyMsg) {
    const beforeImages = state.images.length;
    const snap = fn();
    if (!snap) { showToast(emptyMsg, 'warn'); return; }
    rebuildList();
    renderCanvas();
    updateStatus();
    updateHistoryButtons();
    showToast(`Acción ${okMsg}`, 'ok');
    if (state.images.length !== beforeImages) {
        if (state.selIdx >= state.images.length) {
            state.selIdx = Math.max(0, state.images.length - 1);
        }
    }
}

// ── 4. Inicialización de subsistemas ──────────────────────────
initFileDrop();
initCanvasInteractions();
initKeyboard();

// ── 5. Render inicial ─────────────────────────────────────────
rebuildList();
renderCanvas();
updateHistoryButtons();
updateStatus();

if (typeof document !== 'undefined') {
    document.body.setAttribute('data-build', '5.2.5');
    console.log('%c[Organizador] build = v5.2.5',
        'background:#89b4fa;color:#0c0c14;padding:2px 6px;border-radius:3px;font-weight:700');
}
