import { execFile } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import {
  classifyVideo,
  formatSeconds,
  loadComisionesCatalog,
} from './lib/classifier.mjs';

const execFileAsync = promisify(execFile);
const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));

function buildAnalysisBlocks(segments, blockMinutes = 20) {
  if (!segments || segments.length === 0) return '';
  const blockSec = blockMinutes * 60;
  const blocks = new Map();

  for (const seg of segments) {
    const idx = Math.floor((seg.start || 0) / blockSec);
    if (!blocks.has(idx)) blocks.set(idx, []);
    blocks.get(idx).push(seg);
  }

  const lines = [];
  for (const [idx, segs] of [...blocks.entries()].sort((a, b) => a[0] - b[0])) {
    const startLabel = formatSeconds(idx * blockSec);
    const endLabel = formatSeconds(segs[segs.length - 1].start || (idx + 1) * blockSec);
    lines.push(`\n=== BLOQUE ${idx + 1} (${startLabel} – ${endLabel}) ===\n`);

    // Agrupar cada ~45 segundos para lectura fluida sin saturar timestamps
    let chunkStart = segs[0].start;
    let chunkWords = [];
    for (const seg of segs) {
      if (seg.start - chunkStart >= 45 && chunkWords.length > 0) {
        lines.push(`[${formatSeconds(chunkStart)} | t=${Math.floor(chunkStart)}] ${chunkWords.join(' ')}`);
        chunkStart = seg.start;
        chunkWords = [];
      }
      chunkWords.push(seg.text);
    }
    if (chunkWords.length > 0) {
      lines.push(`[${formatSeconds(chunkStart)} | t=${Math.floor(chunkStart)}] ${chunkWords.join(' ')}`);
    }
  }
  return lines.join('\n').trim() + '\n';
}

async function main() {
  const url = process.argv[2];
  const customSlug = process.argv[3];

  if (!url) {
    console.error('Uso: npm run extraer -- "https://www.youtube.com/watch?v=VIDEO_ID" [slug-opcional]');
    process.exit(2);
  }

  const pythonBin = resolve(ROOT, '.venv/bin/python');
  const scriptPath = resolve(ROOT, 'scripts/extract_yt.py');

  console.log(`\nExtrayendo metadatos y transcripción gratuita de: ${url}`);
  const { stdout, stderr } = await execFileAsync(pythonBin, [scriptPath, url], {
    maxBuffer: 64 * 1024 * 1024,
  });

  if (stderr && stderr.trim()) {
    console.warn(stderr.trim());
  }

  const raw = JSON.parse(stdout);
  const catalog = await loadComisionesCatalog();
  const classification = classifyVideo(catalog, {
    titulo: raw.titulo,
    descripcion: raw.descripcion,
    fechaFallback: raw.uploadDate,
  });

  const slug = customSlug || classification.slugSugerido;
  const sessionDir = resolve(ROOT, 'data/sesiones', slug);
  await mkdir(sessionDir, { recursive: true });

  const enriched = {
    slug,
    extraidoEn: new Date().toISOString(),
    clasificacion: classification,
    ...raw,
  };

  await writeFile(
    resolve(sessionDir, 'raw-transcript.json'),
    JSON.stringify(enriched, null, 2),
    'utf8',
  );

  const glosario = JSON.parse(await readFile(resolve(ROOT, 'data/glosario-leon.json'), 'utf8'));
  const header = [
    `# INSUMO DE SESIÓN PARA ANÁLISIS`,
    `Slug: ${slug}`,
    `Título YouTube: ${raw.titulo}`,
    `Descripción: ${raw.descripcion}`,
    `URL: ${raw.url}`,
    `Fecha detectada: ${classification.fecha}`,
    `Tipo de sesión: ${classification.tipoSesion}`,
    `Duración: ${formatSeconds(raw.duracionSegundos)} (${raw.duracionSegundos} s)`,
    `Comisiones detectadas: ${classification.comisionesIds.join(', ')}`,
    `Requiere revisión de título: ${classification.requiereRevisionTitulo ? 'SÍ' : 'No'}`,
    `Fuente transcripción: ${raw.transcripcion.fuente} (${raw.transcripcion.idioma}) · ${raw.transcripcion.totalSegmentos} segmentos`,
    `Glosario base: ${Object.keys(glosario.dependenciasYSiglas).join(', ')}`,
    '---',
  ].join('\n');

  const blocksText = buildAnalysisBlocks(raw.transcripcion.segmentos, 20);
  await writeFile(resolve(sessionDir, 'bloques-analisis.txt'), `${header}\n${blocksText}`, 'utf8');

  console.log(`\nExtracción completada:`);
  console.log(`  Carpeta:       data/sesiones/${slug}`);
  console.log(`  Título:        ${raw.titulo}`);
  console.log(`  Fecha / Tipo:  ${classification.fecha} · ${classification.tipoSesion}`);
  console.log(`  Duración:      ${formatSeconds(raw.duracionSegundos)}`);
  console.log(`  Comisiones:    ${classification.comisionesIds.join(', ')}`);
  console.log(`  Transcripción: ${raw.transcripcion.disponible ? `${raw.transcripcion.totalSegmentos} segmentos (${raw.transcripcion.fuente})` : 'NO DISPONIBLE'}`);
  if (!raw.transcripcion.disponible) {
    console.warn(`  Aviso: ${raw.transcripcion.error || 'El video no expuso transcripción automática en YouTube.'}`);
  }
  console.log(`  Siguiente paso: generar data/sesiones/${slug}/sesion.json y correr npm run compilar-datos\n`);
}

main().catch((err) => {
  console.error('Error al extraer la sesión:', err.message);
  process.exit(1);
});
