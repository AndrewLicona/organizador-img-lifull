/**
 * adjustments.js · Controles de ajuste por imagen
 *
 *  - syncAdjustmentControls()  : lee del item actual → actualiza UI
 *  - changeZoom(val)           : zoom por slider/rango
 *  - changeFitMode(val)        : 'contain' | 'cover'
 *  - rotateImg(deg)            : 90 / -90
 *  - resetAdjustments()        : todo a defaults
 *  - changeGlobalMargin(val)   : margen del lienzo (afecta el render)
 */

import { state, pushHistory } from './state.js';
import { dom } from './dom.js';
import { renderCanvas } from './canvas.js';
import { showToast } from './ui.js';
import { setZoomChangedCallback } from './canvas-interactions.js';

// Sincroniza la UI con el item actual
export function syncAdjustmentControls() {
    if (!state.images.length || state.selIdx >= state.images.length) return;
    const cur = state.images[state.selIdx];
    if (!cur) return;
    const zoom = Math.round((cur.zoom || 1) * 100);
    const range = dom.zoomRange();
    const val   = dom.zoomVal();
    const fit   = dom.fitModeSelect();
    if (range) range.value = zoom;
    if (val)   val.textContent = zoom + '%';
    if (fit)   fit.value = cur.fitMode || 'contain';
}

// Handlers expuestos al HTML (atributos oninput / onclick → window.*)
export function changeZoom(val) {
    if (!state.images.length || state.selIdx >= state.images.length) return;
    const cur = state.images[state.selIdx];
    cur.zoom = parseFloat(val) / 100;
    const v = dom.zoomVal();
    if (v) v.textContent = val + '%';
    renderCanvas();
}

export function changeFitMode(val) {
    if (!state.images.length || state.selIdx >= state.images.length) return;
    pushHistory();
    state.images[state.selIdx].fitMode = val;
    renderCanvas();
    showToast(`Modo: ${val === 'cover' ? 'Llenar lienzo' : 'Contener completo'}`, 'ok');
}

export function rotateImg(deltaDeg = 90) {
    if (!state.images.length || state.selIdx >= state.images.length) return;
    pushHistory();
    const cur = state.images[state.selIdx];
    cur.rotation = ((cur.rotation || 0) + deltaDeg) % 360;
    renderCanvas();
    showToast(`Rotado a ${cur.rotation}°`, 'ok');
}

export function resetAdjustments() {
    if (!state.images.length || state.selIdx >= state.images.length) return;
    pushHistory();
    const cur = state.images[state.selIdx];
    cur.zoom     = 1;
    cur.panX     = 0;
    cur.panY     = 0;
    cur.rotation = 0;
    cur.fitMode  = 'contain';
    syncAdjustmentControls();
    renderCanvas();
    showToast('Posición y zoom restablecidos', 'ok');
}

export function changeGlobalMargin(val) {
    const n = Math.max(0, Math.min(400, parseInt(val) || 0));
    const input = dom.marginInput();
    if (input) input.value = n;
    renderCanvas();
}

// Escuchar cambios de zoom originados en el canvas (rueda del ratón)
setZoomChangedCallback((newZoom) => {
    const range = dom.zoomRange();
    const val   = dom.zoomVal();
    if (range) range.value = Math.round(newZoom * 100);
    if (val)   val.textContent = Math.round(newZoom * 100) + '%';
});
