import { readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { classifyVideo, loadComisionesCatalog } from './lib/classifier.mjs';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));

function extractTag(xml, tagName) {
  const re = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)</${tagName}>`, 'i');
  const m = xml.match(re);
  if (!m) return '';
  return m[1]
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

async function getProcessedVideoIds() {
  const dir = resolve(ROOT, 'data/sesiones');
  const ids = new Set();
  try {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      try {
        const sesionPath = resolve(dir, entry.name, 'sesion.json');
        const data = JSON.parse(await readFile(sesionPath, 'utf8'));
        if (data.videoId) ids.add(data.videoId);
      } catch {
        // Sesión aún sin procesar
      }
    }
  } catch {
    // Carpeta vacía
  }
  return ids;
}

async function main() {
  const catalog = await loadComisionesCatalog();
  const rssUrl = catalog.canalYouTube.rssUrl;
  const processed = await getProcessedVideoIds();

  console.log(`\nConsultando RSS público: ${catalog.canalYouTube.nombre}`);
  console.log(`URL: ${rssUrl}\n`);

  const response = await fetch(rssUrl, {
    headers: { 'User-Agent': 'sesiones-ayuntamiento-leon/0.1 (RSS monitor)' },
  });
  if (!response.ok) {
    throw new Error(`No se pudo consultar el RSS de YouTube (HTTP ${response.status})`);
  }
  const xml = await response.text();
  const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/gi)].map((m) => m[1]);

  if (entries.length === 0) {
    console.log('No se encontraron videos en el feed RSS.');
    return;
  }

  let nuevas = 0;
  for (const entry of entries) {
    const videoId = extractTag(entry, 'yt:videoId');
    const titulo = extractTag(entry, 'title');
    const published = extractTag(entry, 'published');
    const descripcion = extractTag(entry, 'media:description');
    const url = `https://www.youtube.com/watch?v=${videoId}`;

    const info = classifyVideo(catalog, {
      titulo,
      descripcion,
      fechaFallback: published,
    });

    const yaProcesada = processed.has(videoId);
    if (!yaProcesada) nuevas += 1;

    const estado = yaProcesada ? '[PROCESADA]' : '[NUEVA]    ';
    const revision = info.requiereRevisionTitulo ? ' (revisar título)' : '';
    console.log(`${estado} ${info.fecha} | ${titulo}${revision}`);
    console.log(`            Comisiones: ${info.comisionesIds.join(', ') || 'por definir'} · ${info.tipoSesion}`);
    console.log(`            Link: ${url}\n`);
  }

  console.log(`Resumen: ${entries.length} videos recientes en RSS · ${nuevas} pendientes de procesar.`);
  console.log(`Para extraer una sesión usa: npm run extraer -- "https://www.youtube.com/watch?v=VIDEO_ID"\n`);
}

main().catch((err) => {
  console.error('Error al revisar el canal:', err.message);
  process.exit(1);
});
