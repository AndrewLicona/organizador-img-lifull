# 📖 Guía de Uso Oficial: Organizador de Imágenes

Bienvenido a la guía completa del **Organizador de Imágenes (Lienzo Individual 1980x980 px)**. Esta herramienta permite procesar lotes de fotos y documentos PDF, ordenarlos mediante arrastrar y soltar (Drag & Drop), clasificarlos en carpetas/unidades dinámicas, adaptarlos a un lienzo con fondo blanco de **1980 x 980 px** y exportarlos garantizando que cada foto pese **máximo 1.5 MB**.

---

## 🗂️ 1. Resumen de Archivos Ejecutables

Los lanzadores están en la carpeta `scripts/`. En ella dispones de los siguientes según tu necesidad:

| Archivo | ¿Para qué sirve? | ¿Cuándo usarlo? |
| :--- | :--- | :--- |
| **`scripts/Crear_Acceso_Directo.bat`** | Crea los accesos directos en tu Escritorio de Windows. | Ejecútalo una vez para tener acceso rápido en el Escritorio. |
| **`scripts/iniciar_web.bat`** | Lanza la versión **Web** (arranca servidor local + abre navegador en http://localhost:8080). | Úsalo para acceder a todas las funciones avanzadas (PDF, carpetas, zoom, etc.). |
| **`scripts/iniciar.bat`** | Lanza la versión nativa de **Python** (Tkinter). | Úsalo si prefieres la versión de escritorio clásica. |
| **`scripts/actualizar.bat`** | Actualiza el proyecto con cambios nuevos y relanza la versión Web. | Úsalo cuando haya actualizaciones. |

---

## 🚀 2. Cómo empezar a usar el programa

### Opción A (Recomendada y Más Fácil): Usar el Icono del Escritorio
1. Entra en la carpeta del proyecto: `C:\Users\Andrew_Licona\Desktop\OrganizadorImagenes\scripts\`.
2. Haz doble clic en **`Crear_Acceso_Directo.bat`**.
3. Verás que en tu Escritorio aparecen dos iconos:
   - **`Organizador de Imagenes (Web)`** → versión Web completa (con soporte de PDF y carpetas)
   - **`Organizador de Imagenes`** → versión Python de escritorio
4. ¡Listo! Haz doble clic en el icono que prefieras.

---

## 🖼️ 3. Nuevas Funcionalidades y Flujo de Trabajo

### Paso 1: Cargar Fotos, PDFs o Archivos ZIP
- Haz clic en el botón superior: **`📂 Cargar Fotos / PDF / ZIP`** (o arrastra los archivos directamente a la ventana).
- **Formatos admitidos**:
  - **Documentos PDF**: Extrae automáticamente todas las páginas como imágenes de alta definición. Si cargas un archivo como `Unidad_1.pdf`, se crea automáticamente la carpeta `Unidad_1` con sus páginas.
  - **Imágenes**: `PNG`, `JPG`, `JPEG`, `WEBP`, `BMP`, `GIF`, `SVG`, `AVIF`, `TIFF / TIF` (incluye TIFF multipágina) e `ICO`.
  - **Archivos ZIP**: Extrae imágenes y PDFs contenidos, preservando las subcarpetas del ZIP.

### Paso 2: Crear Carpetas para Separar Unidades
- Si tus imágenes no venían separadas en carpetas o necesitas agruparlas por temas/unidades:
  1. Haz clic en el botón **`+ Carpeta`** en la parte superior de la barra lateral.
  2. Escribe el nombre de la carpeta (ej. `Unidad 1`, `Unidad 2`, `Exámenes`, etc.).
  3. La carpeta aparecerá en la lista lateral.

### Paso 3: Mover Imágenes entre Carpetas
Tienes dos formas muy sencillas de mover imágenes:
- **Arrastrar y Soltar (Drag & Drop)**: Arrastra la tarjeta de la foto (desde su icono de agarre `⠿`) y suéltala dentro de cualquier carpeta (incluso si la carpeta está vacía).
- **Botón de Carpeta en la Tarjeta**: En cada imagen, haz clic en el botón de carpeta (`📁`) y selecciona a cuál carpeta deseas moverla (o selecciona `Sin carpeta (Raíz)` o `+ Nueva carpeta...`).

### Paso 4: Renombrar o Eliminar Carpetas
- Cada carpeta en la barra lateral tiene dos botones:
  - **✏️ Renombrar**: Modifica el nombre de la carpeta (todas las imágenes se actualizan al instante).
  - **🗑️ Eliminar**: Elimina la carpeta y te permite elegir si deseas conservar las imágenes devolviéndolas a la raíz o borrarlas.

### Paso 5: Lista con Scroll Fluido (Sin compresión)
- Puedes agregar decenas o cientos de imágenes fuera o dentro de carpetas. La lista mantiene el tamaño de las tarjetas y activa un scroll lateral vertical suave sin aplastar ni comprimir las fotos.

### Paso 6: Ajustar Lienzo (1980 x 980 px)
- Ajuste: Modo `Contener` (ajustar sin cortar) o `Llenar`.
- Zoom y Rotación individual de cada foto.
- Márgenes globales configurables en píxeles.
- Deshacer y Rehacer ilimitados (`Ctrl+Z` / `Ctrl+Y`).

### Paso 7: Exportación respetando las Carpetas
- **Guardar en Carpeta**: Crea automáticamente la carpeta principal y las subcarpetas de cada unidad (`Unidad 1/01.jpg`, `Unidad 2/01.jpg`, etc.).
- **Exportar ZIP**: Genera un archivo `.zip` comprimido con la estructura exacta de subcarpetas que creaste en la aplicación.
- **Límite garantizado**: Cada imagen exportada pesa **máximo 1.5 MB**.

---

## ⌨️ 4. Atajos de Teclado
- **`←` / `→`**: Navegar a la foto anterior / siguiente.
- **`↑` / `↓`**: Reordenar la foto actual una posición arriba o abajo.
- **`Ctrl + Z`**: Deshacer última acción.
- **`Ctrl + Y`**: Rehacer última acción.
- **`Supr`**: Eliminar la imagen seleccionada.
- **`F11`**: Pantalla completa.
