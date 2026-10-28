/**
 * importer.js · Carga de imágenes, extracción de ZIPs y extracción de PDFs
 *
 *  - handleFiles(fileList)        : entry point (desde input o file drop)
 *  - processZip(file)             : extrae imágenes y PDFs dentro de un ZIP
 *  - processPdf(blob, name, fldr) : extrae cada página de un PDF como imagen HD
 *  - processTiff(blob, name, fldr): decodifica imágenes TIFF / TIF
 *  - addImage(blob, name, folder) : añade un item al estado
 *
 * Formatos aceptados:
 *   - Imágenes: PNG, JPG/JPEG, WEBP, BMP, GIF, SVG, AVIF, TIFF/TIF, ICO, JFIF
 *   - Documentos: PDF (renderiza cada página a imagen de alta resolución)
 *   - Contenedores: ZIP (con carpetas preservadas e imágenes/PDFs internos)
 */

import { state, genId, pushHistory, registerFolder } from './state.js';
import { rebuildList, updateStatus } from './list.js';
import { renderCanvas } from './canvas.js';
import { dom } from './dom.js';
import { showProgress, updateProgress, hideProgress, showToast } from './ui.js';
import { tick, blobToDataURL, loadImage, pad } from './utils.js';

export const SUPPORTED_IMAGES_RE = /\.(png|jpe?g|webp|bmp|gif|svg|avif|ico|tiff?|jfif)$/i;
export const TIFF_RE = /\.(tiff?)$/i;
export const PDF_RE  = /\.pdf$/i;

export async function handleFiles(files) {
    if (!files || !files.length) return;

    showProgress('Cargando archivos...', 'Procesando imágenes y documentos');
    pushHistory();
    const countBefore = state.images.length;

    try {
        for (let i = 0; i < files.length; i++) {
            const f = files[i];
            updateProgress(i + 1, files.length, `Leyendo ${f.name}...`);
            const lowerName = (f.name || '').toLowerCase();

            if (lowerName.endsWith('.zip')) {
                state.zipBase = f.name.replace(/\.zip$/i, '');
                await processZip(f);
            } else if (lowerName.endsWith('.pdf') || f.type === 'application/pdf') {
                const autoFolder = f.name.replace(/\.pdf$/i, '').trim();
                await processPdf(f, f.name, autoFolder);
            } else if (TIFF_RE.test(lowerName) || f.type === 'image/tiff') {
                await processTiff(f, f.name, '');
            } else {
                // Cualquier formato de imagen (PNG, JPG, WebP, GIF, SVG, etc.)
                await addImage(f, f.name, '');
            }
            await tick(4);
        }
    } catch (err) {
        console.error('[importer] Error general en handleFiles:', err);
        showToast(`Error al procesar: ${err.message}`, 'error');
    } finally {
        hideProgress();
        try {
            const fi = dom.fileInput();
            if (fi) fi.value = '';
        } catch (_) {}
    }

    const added = state.images.length - countBefore;
    if (added > 0) {
        if (countBefore === 0) {
            state.selIdx = 0;
        }
        try {
            rebuildList();
            renderCanvas();
            showToast(`${added} imagen${added > 1 ? 'es' : ''} cargada${added > 1 ? 's' : ''}`, 'ok');
        } catch (err) {
            console.error('[importer] Error en render:', err);
            showToast(`Error al mostrar: ${err.message}`, 'error');
        }
    } else if (state.images.length === 0) {
        showToast('No se pudieron procesar las imágenes seleccionadas', 'warn');
    }
}

async function processZip(file) {
    try {
        const zip     = await JSZip.loadAsync(file);
        const entries = Object.keys(zip.files).sort();
        for (let i = 0; i < entries.length; i++) {
            const key   = entries[i];
            const entry = zip.files[key];
            if (entry.dir) continue;

            const lowerKey = key.toLowerCase();
            const parts    = key.split('/');
            const name     = parts.pop();
            const folder   = parts.join('/') || '';

            if (folder) {
                registerFolder(folder);
            }

            if (lowerKey.endsWith('.pdf')) {
                updateProgress(i + 1, entries.length, `Extrayendo PDF: ${name}...`);
                const blob = await entry.async('blob');
                const pdfFolder = folder ? `${folder}/${name.replace(/\.pdf$/i, '')}` : name.replace(/\.pdf$/i, '');
                await processPdf(blob, name, pdfFolder);
            } else if (TIFF_RE.test(lowerKey)) {
                updateProgress(i + 1, entries.length, `Extrayendo TIFF: ${name}...`);
                const blob = await entry.async('blob');
                await processTiff(blob, name, folder);
            } else if (SUPPORTED_IMAGES_RE.test(lowerKey) || !lowerKey.includes('.')) {
                updateProgress(i + 1, entries.length, `Extrayendo ${name}...`);
                const blob = await entry.async('blob');
                await addImage(blob, name, folder);
            }
            await tick(2);
        }
    } catch (err) {
        showToast('Error en ZIP: ' + err.message, 'error');
    }
}

/**
 * Extrae cada página de un documento PDF como una imagen nítida de alta resolución.
 */
async function processPdf(fileOrBlob, fileName, targetFolder) {
    if (typeof window.pdfjsLib === 'undefined') {
        showToast('Librería PDF.js no disponible', 'error');
        return;
    }

    try {
        const baseName = fileName.replace(/\.pdf$/i, '');
        const folder = targetFolder !== undefined ? targetFolder : baseName;
        if (folder) {
            registerFolder(folder);
        }

        const arrayBuffer = await fileOrBlob.arrayBuffer();
        const loadingTask = window.pdfjsLib.getDocument({
            data: arrayBuffer
        });
        const pdfDoc = await loadingTask.promise;
        const numPages = pdfDoc.numPages;

        for (let p = 1; p <= numPages; p++) {
            updateProgress(p, numPages, `Extrayendo pág. ${p}/${numPages} de "${fileName}"...`);
            const page = await pdfDoc.getPage(p);

            // Escala 2.0 para excelente definición al exportar y visualizar
            const viewport = page.getViewport({ scale: 2.0 });
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(viewport.width);
            canvas.height = Math.round(viewport.height);
            const ctx = canvas.getContext('2d', { alpha: false });

            // Fondo blanco para páginas transparentes
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            await page.render({ canvasContext: ctx, viewport }).promise;

            const pageBlob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.94));
            const pageName = `${baseName}_p${pad(p)}.jpg`;
            await addImage(pageBlob, pageName, folder);
            await tick(4);
        }
    } catch (err) {
        console.error('[importer] Error al procesar PDF:', err);
        showToast(`Error al procesar PDF "${fileName}": ${err.message}`, 'error');
    }
}

/**
 * Decodifica imágenes TIFF / TIF (soporta multipágina).
 */
async function processTiff(blob, name, folder) {
    if (typeof window.UTIF === 'undefined') {
        await addImage(blob, name, folder);
        return;
    }

    try {
        const buffer = await blob.arrayBuffer();
        const ifds = window.UTIF.decode(buffer);
        if (!ifds || !ifds.length) {
            await addImage(blob, name, folder);
            return;
        }

        window.UTIF.decodeImages(buffer, ifds);
        const baseName = name.replace(/\.(tiff?)$/i, '');

        for (let p = 0; p < ifds.length; p++) {
            const ifd = ifds[p];
            const rgba = window.UTIF.toRGBA8(ifd);
            const canvas = document.createElement('canvas');
            canvas.width = ifd.width;
            canvas.height = ifd.height;
            const ctx = canvas.getContext('2d');
            const imgData = ctx.createImageData(canvas.width, canvas.height);
            imgData.data.set(rgba);
            ctx.putImageData(imgData, 0, 0);

            const pageBlob = await new Promise(r => canvas.toBlob(r, 'image/png'));
            const pageName = ifds.length > 1 ? `${baseName}_p${pad(p + 1)}.png` : `${baseName}.png`;
            await addImage(pageBlob, pageName, folder);
        }
    } catch (err) {
        console.warn('[importer] Error con UTIF, intentando carga nativa:', err);
        await addImage(blob, name, folder);
    }
}

export async function addImage(blob, name, folder) {
    try {
        if (folder) {
            registerFolder(folder);
        }
        const dataUrl = await blobToDataURL(blob);
        const img     = await loadImage(dataUrl);
        state.images.push({
            id:       genId(),
            name,
            folder:   folder || '',
            blob,
            dataUrl,
            imgObj:   img,
            zoom:     1,
            panX:     0,
            panY:     0,
            rotation: 0,
            fitMode:  'contain'
        });
    } catch (err) {
        console.error('[importer] Fallo al decodificar imagen:', name, err);
    }
}
