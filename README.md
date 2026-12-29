# Sesiones del H. Ayuntamiento de León · Plataforma de Reportes

Plataforma estática (**presupuesto $0 MXN**, sin API keys de pago ni backend) para consultar, leer y descargar reportes estructurados de las sesiones del **Pleno del H. Ayuntamiento de León** y sus **18 Comisiones Oficiales (I a XVIII)** a partir de las transmisiones públicas del canal oficial [`@secretariadelayuntamientol6940`](https://www.youtube.com/@secretariadelayuntamientol6940/streams).

Cada sesión incluye **2 archivos independientes**:
1. **Archivo 1 · Transcripción y Resumen Integral:** ficha técnica, resumen ejecutivo, orden del día con enlaces al segundo exacto de YouTube y transcripción completa depurada.
2. **Archivo 2 · Asuntos Importantes Detallados:** fichas técnicas por acuerdo/tema relevante (antecedentes, debate, votación, montos, dependencias, etiqueta de impacto IMPLAN y ancla al minuto exacto del video).

---

## Flujo operativo semanal (Vía 1 · $0 MXN)

### 1. Revisar qué sesiones nuevas publicó el canal (RSS gratuito)
```bash
npm run revisar-canal
```

### 2. Extraer metadatos y transcripción de un video de YouTube
```bash
npm run extraer -- "https://www.youtube.com/watch?v=VIDEO_ID"
```
Esto crea `data/sesiones/<slug>/raw-transcript.json` y `data/sesiones/<slug>/bloques-analisis.txt` con marcas de tiempo y clasificación automática en el catálogo oficial (Pleno + Comisiones I–XVIII).

### 3. Generar `sesion.json`, compilar los 2 archivos, PDFs y verificar en local
Una vez generado `data/sesiones/<slug>/sesion.json`:
```bash
npm run pdf
npm run verify
npm run preview
```
Abre `http://127.0.0.1:4173/` para revisar en escritorio y móvil antes de subir a GitHub.

---

## Configuración en Cloudflare Pages ($0 MXN)

- **Repositorio GitHub:** `sesiones-ayuntamiento-leon`
- **Rama de producción:** `main`
- **Build command:** `npm run build`
- **Build output directory:** `dist`
- **Variables de entorno / API keys:** ninguna
- **Acceso interno opcional:** activar **Cloudflare Zero Trust Access** (hasta 50 usuarios gratis por correo institucional).
