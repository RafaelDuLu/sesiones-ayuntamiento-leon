import { access, copyFile, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatSeconds, loadComisionesCatalog } from './lib/classifier.mjs';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));

async function fileExists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

function ytLink(videoId, seconds = 0) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  return `https://youtu.be/${videoId}?t=${s}`;
}

function applyGlossaryFixes(text, fixesMap) {
  let out = text
    .replace(/\[música\]/gi, '')
    .replace(/\[canto\]/gi, '')
    .replace(/\[aplausos\]/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  for (const [wrong, right] of Object.entries(fixesMap || {})) {
    const escaped = wrong.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), right);
  }
  return out;
}

function buildCleanLiteralTranscript(rawTranscript, startAtSeconds, fixesMap) {
  const segs = rawTranscript?.transcripcion?.segmentos || [];
  if (segs.length === 0) return [];
  const threshold = Math.max(0, (Number(startAtSeconds) || 0) - 5);
  const filtered = segs.filter((s) => (s.start || 0) >= threshold);
  const source = filtered.length > 0 ? filtered : segs;

  const paragraphs = [];
  let pStart = source[0].start || 0;
  let buffer = [];

  for (const seg of source) {
    const cleaned = applyGlossaryFixes(seg.text || '', fixesMap);
    if (!cleaned || cleaned === '¡Ah!' || cleaned === 'spk:') continue;
    if (seg.start - pStart >= 60 && buffer.length > 0) {
      paragraphs.push({
        inicioSegundos: Math.floor(pStart),
        tiempo: formatSeconds(pStart),
        texto: buffer.join(' '),
      });
      pStart = seg.start;
      buffer = [];
    }
    buffer.push(cleaned);
  }
  if (buffer.length > 0) {
    paragraphs.push({
      inicioSegundos: Math.floor(pStart),
      tiempo: formatSeconds(pStart),
      texto: buffer.join(' '),
    });
  }
  return paragraphs;
}

function renderArchivo1Markdown(sesion, catalogMap) {
  const comisionesNombres = sesion.comisionesIds
    .map((id) => catalogMap.get(id)?.nombre ?? id)
    .join(' · ');

  const lines = [
    `# Archivo 1 · Transcripción y Resumen Integral`,
    ``,
    `## ${sesion.titulo}`,
    ``,
    `| Campo | Detalle |`,
    `| :--- | :--- |`,
    `| **Órgano / Comisión** | ${comisionesNombres} |`,
    `| **Tipo de sesión** | ${sesion.tipoSesion} |`,
    `| **Fecha** | ${sesion.fecha} |`,
    `| **Duración** | ${formatSeconds(sesion.duracionSegundos)} |`,
    `| **Fuente oficial (YouTube)** | [${sesion.url}](${sesion.url}) |`,
    `| **Base de transcripción** | ${sesion.fuenteTranscripcion} |`,
    ``,
    `> **Nota metodológica:** Documento de análisis interno elaborado a partir de la transmisión pública del canal oficial *Secretaría del Ayuntamiento León*. Los enlaces de tiempo remiten al segundo exacto del video original para verificación. Para efectos jurídicos o normativos, consúltese el acta oficial aprobada por el H. Ayuntamiento.`,
    ``,
    `---`,
    ``,
    `## 1. Resumen Ejecutivo Integral`,
    ``,
    ...sesion.resumenIntegral.parrafos.flatMap((p) => [p, '']),
    `---`,
    ``,
    `## 2. Orden del Día y Desarrollo Cronológico`,
    ``,
  ];

  for (const punto of sesion.ordenDelDia) {
    const tiempo = formatSeconds(punto.inicioSegundos);
    const link = ytLink(sesion.videoId, punto.inicioSegundos);
    lines.push(`### ${punto.numero}. ${punto.titulo} ([${tiempo}](${link}))`);
    lines.push(``);
    lines.push(punto.resumen);
    if (punto.estatus) {
      lines.push(``);
      lines.push(`- **Estatus / Resolución:** ${punto.estatus}`);
    }
    lines.push(``);
  }

  lines.push(`---`, ``, `## 3. Síntesis Detallada por Bloques Temáticos`, ``);

  for (const bloque of sesion.transcripcionBloques) {
    const inicio = formatSeconds(bloque.inicioSegundos);
    const fin = formatSeconds(bloque.finSegundos);
    const link = ytLink(sesion.videoId, bloque.inicioSegundos);
    lines.push(`### [${inicio} – ${fin}](${link}) · ${bloque.tema}`);
    if (bloque.participantes && bloque.participantes.length > 0) {
      lines.push(`*Intervenciones identificadas: ${bloque.participantes.join(', ')}*`);
    }
    lines.push(``);
    lines.push(bloque.texto);
    lines.push(``);
  }

  if (Array.isArray(sesion.transcripcionLiteral) && sesion.transcripcionLiteral.length > 0) {
    lines.push(`---`, ``, `## 4. Transcripción Literal Completa con Marcas de Tiempo`, ``);
    for (const par of sesion.transcripcionLiteral) {
      const link = ytLink(sesion.videoId, par.inicioSegundos);
      lines.push(`**[${par.tiempo}](${link})** ${par.texto}`);
      lines.push(``);
    }
  }

  return lines.join('\n').trim() + '\n';
}

function renderArchivo2Markdown(sesion, catalogMap) {
  const comisionesNombres = sesion.comisionesIds
    .map((id) => catalogMap.get(id)?.nombre ?? id)
    .join(' · ');

  const alta = sesion.asuntosImportantes.filter((a) => a.relevancia === 'Alta').length;
  const media = sesion.asuntosImportantes.filter((a) => a.relevancia === 'Media').length;
  const implan = sesion.asuntosImportantes.filter((a) => a.impactoImplan).length;

  const lines = [
    `# Archivo 2 · Reporte de Asuntos Importantes Detallados`,
    ``,
    `## ${sesion.titulo}`,
    ``,
    `| Campo | Detalle |`,
    `| :--- | :--- |`,
    `| **Órgano / Comisión** | ${comisionesNombres} |`,
    `| **Tipo de sesión** | ${sesion.tipoSesion} |`,
    `| **Fecha** | ${sesion.fecha} |`,
    `| **Duración** | ${formatSeconds(sesion.duracionSegundos)} |`,
    `| **Asuntos relevantes detectados** | ${sesion.asuntosImportantes.length} (${alta} Alta · ${media} Media · ${implan} con impacto IMPLAN) |`,
    `| **Video original** | [${sesion.url}](${sesion.url}) |`,
    ``,
    `> **Nota metodológica:** Selección analítica de los acuerdos, debates, cifras y definiciones de mayor relevancia municipal e institucional registrados en la transmisión pública. Cada ficha incluye ancla directa al minuto exacto del video en YouTube para verificación literal.`,
    ``,
    `---`,
    ``,
  ];

  sesion.asuntosImportantes.forEach((asunto, index) => {
    const tiempo = formatSeconds(asunto.inicioSegundos);
    const link = ytLink(sesion.videoId, asunto.inicioSegundos);
    const etiquetaImplan = asunto.impactoImplan ? ' · **Impacto IMPLAN**' : '';

    lines.push(`## ${index + 1}. ${asunto.titulo}`);
    lines.push(``);
    lines.push(
      `**Relevancia:** ${asunto.relevancia} · **Eje:** ${asunto.ejeTematico} · **Resolución:** ${asunto.resolucion}${etiquetaImplan} · **Video:** [${tiempo}](${link})`,
    );
    lines.push(``);
    lines.push(`### Por qué importa`);
    lines.push(asunto.porQueImporta);
    lines.push(``);
    lines.push(`### Detalle técnico y antecedentes`);
    lines.push(asunto.detalleTecnico);
    lines.push(``);
    lines.push(`### Debate, observaciones y posturas`);
    lines.push(asunto.debateYPosturas);
    lines.push(``);
    lines.push(`### Datos clave verificables`);
    if (asunto.votacionDetalle) {
      lines.push(`- **Votación:** ${asunto.votacionDetalle}`);
    }
    if (asunto.cifrasYMontos && asunto.cifrasYMontos.length > 0) {
      lines.push(`- **Cifras / Montos:** ${asunto.cifrasYMontos.join('; ')}`);
    }
    if (asunto.dependencias && asunto.dependencias.length > 0) {
      lines.push(`- **Dependencias / Organismos:** ${asunto.dependencias.join(', ')}`);
    }
    if (asunto.zonasOProyectos && asunto.zonasOProyectos.length > 0) {
      lines.push(`- **Zonas / Proyectos / Normatividad:** ${asunto.zonasOProyectos.join('; ')}`);
    }
    if (asunto.seguimiento) {
      lines.push(`- **Seguimiento / Acuerdos:** ${asunto.seguimiento}`);
    }
    lines.push(`- **Momento exacto en video:** [Escuchar en YouTube (${tiempo})](${link})`);
    lines.push(``);
    lines.push(`---`);
    lines.push(``);
  });

  return lines.join('\n').trim() + '\n';
}

function validateSession(sesion, validIds, slug) {
  const required = ['slug', 'videoId', 'url', 'titulo', 'fecha', 'tipoSesion', 'organoPrincipalId', 'comisionesIds'];
  for (const key of required) {
    if (!sesion[key]) {
      throw new Error(`Sesión "${slug}" sin campo obligatorio: ${key}`);
    }
  }
  if (!Array.isArray(sesion.comisionesIds) || sesion.comisionesIds.length === 0) {
    throw new Error(`Sesión "${slug}" debe tener al menos una comisión asignada.`);
  }
  for (const id of sesion.comisionesIds) {
    if (!validIds.has(id)) {
      throw new Error(`Sesión "${slug}" contiene comisión desconocida: ${id}`);
    }
  }
  if (!Array.isArray(sesion.ordenDelDia) || sesion.ordenDelDia.length === 0) {
    throw new Error(`Sesión "${slug}" requiere al menos 1 punto en ordenDelDia.`);
  }
  if (!Array.isArray(sesion.transcripcionBloques) || sesion.transcripcionBloques.length === 0) {
    throw new Error(`Sesión "${slug}" requiere al menos 1 bloque en transcripcionBloques.`);
  }
  if (!Array.isArray(sesion.asuntosImportantes) || sesion.asuntosImportantes.length === 0) {
    throw new Error(`Sesión "${slug}" requiere al menos 1 elemento en asuntosImportantes.`);
  }
}

async function main() {
  const catalog = await loadComisionesCatalog();
  const glosario = JSON.parse(await readFile(resolve(ROOT, 'data/glosario-leon.json'), 'utf8'));
  const catalogMap = new Map();
  catalogMap.set(catalog.pleno.id, catalog.pleno);
  for (const c of catalog.comisiones) {
    catalogMap.set(c.id, c);
  }
  const validIds = new Set(catalogMap.keys());

  const sesionesRoot = resolve(ROOT, 'data/sesiones');
  const publicDataRoot = resolve(ROOT, 'public/data');
  const publicSesionesRoot = resolve(publicDataRoot, 'sesiones');
  const publicArchivosRoot = resolve(ROOT, 'public/archivos');

  await rm(publicSesionesRoot, { recursive: true, force: true });
  await rm(publicArchivosRoot, { recursive: true, force: true });
  await mkdir(publicSesionesRoot, { recursive: true });
  await mkdir(publicArchivosRoot, { recursive: true });

  const dirs = await readdir(sesionesRoot, { withFileTypes: true }).catch(() => []);
  const sesiones = [];

  for (const entry of dirs) {
    if (!entry.isDirectory()) continue;
    const dirLocal = resolve(sesionesRoot, entry.name);
    const sesionPath = resolve(dirLocal, 'sesion.json');
    if (!(await fileExists(sesionPath))) continue;

    const sesion = JSON.parse(await readFile(sesionPath, 'utf8'));
    validateSession(sesion, validIds, entry.name);

    // Integrar transcripción literal limpia desde raw-transcript.json si existe
    let transcripcionLiteral = Array.isArray(sesion.transcripcionLiteral) ? sesion.transcripcionLiteral : [];
    const rawPath = resolve(dirLocal, 'raw-transcript.json');
    if (transcripcionLiteral.length === 0 && (await fileExists(rawPath))) {
      const rawData = JSON.parse(await readFile(rawPath, 'utf8'));
      const inicioSesion = sesion.ordenDelDia[0]?.inicioSegundos ?? 0;
      transcripcionLiteral = buildCleanLiteralTranscript(
        rawData,
        inicioSesion,
        glosario.erroresFrecuentesYouTube,
      );
    }

    const sesionConLiteral = { ...sesion, transcripcionLiteral };

    // 1. Generar los 2 archivos Markdown dentro de data/sesiones/<slug>/ y copiar a public/archivos/<slug>/
    const md1 = renderArchivo1Markdown(sesionConLiteral, catalogMap);
    const md2 = renderArchivo2Markdown(sesionConLiteral, catalogMap);

    const dirPublic = resolve(publicArchivosRoot, entry.name);
    await mkdir(dirPublic, { recursive: true });

    const md1Name = '01-transcripcion-resumen.md';
    const md2Name = '02-asuntos-importantes.md';
    const pdf1Name = '01-transcripcion-resumen.pdf';
    const pdf2Name = '02-asuntos-importantes.pdf';

    await writeFile(resolve(dirLocal, md1Name), md1, 'utf8');
    await writeFile(resolve(dirLocal, md2Name), md2, 'utf8');
    await writeFile(resolve(dirPublic, md1Name), md1, 'utf8');
    await writeFile(resolve(dirPublic, md2Name), md2, 'utf8');

    const hasPdf1 = await fileExists(resolve(dirLocal, pdf1Name));
    const hasPdf2 = await fileExists(resolve(dirLocal, pdf2Name));
    if (hasPdf1) await copyFile(resolve(dirLocal, pdf1Name), resolve(dirPublic, pdf1Name));
    if (hasPdf2) await copyFile(resolve(dirLocal, pdf2Name), resolve(dirPublic, pdf2Name));

    const archivos = {
      transcripcionMd: `./archivos/${entry.name}/${md1Name}`,
      asuntosMd: `./archivos/${entry.name}/${md2Name}`,
      transcripcionPdf: hasPdf1 ? `./archivos/${entry.name}/${pdf1Name}` : null,
      asuntosPdf: hasPdf2 ? `./archivos/${entry.name}/${pdf2Name}` : null,
    };

    const sesionPublic = {
      ...sesionConLiteral,
      duracionTexto: formatSeconds(sesion.duracionSegundos),
      archivos,
    };

    await writeFile(
      resolve(publicSesionesRoot, `${entry.name}.json`),
      JSON.stringify(sesionPublic, null, 2),
      'utf8',
    );

    sesiones.push(sesionPublic);
  }

  // Ordenar más recientes primero
  sesiones.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '') || b.slug.localeCompare(a.slug));

  // Construir índice ligero para portada, comisiones y buscador instantáneo en cliente
  const indexItems = sesiones.map((s) => ({
    slug: s.slug,
    videoId: s.videoId,
    url: s.url,
    titulo: s.titulo,
    fecha: s.fecha,
    tipoSesion: s.tipoSesion,
    duracionSegundos: s.duracionSegundos,
    duracionTexto: s.duracionTexto,
    organoPrincipalId: s.organoPrincipalId,
    comisionesIds: s.comisionesIds,
    resumenCorto: s.resumenIntegral.resumenCorto || s.resumenIntegral.parrafos[0] || '',
    totalPuntosOrden: s.ordenDelDia.length,
    totalAsuntos: s.asuntosImportantes.length,
    asuntosAlta: s.asuntosImportantes.filter((a) => a.relevancia === 'Alta').length,
    impactoImplan: s.asuntosImportantes.some((a) => a.impactoImplan),
    archivos: s.archivos,
    asuntosPreview: s.asuntosImportantes.map((a) => ({
      id: a.id,
      titulo: a.titulo,
      ejeTematico: a.ejeTematico,
      relevancia: a.relevancia,
      resolucion: a.resolucion,
      impactoImplan: Boolean(a.impactoImplan),
      inicioSegundos: a.inicioSegundos,
      porQueImporta: a.porQueImporta,
      dependencias: a.dependencias || [],
    })),
    textoBusqueda: [
      s.titulo,
      s.resumenIntegral.resumenCorto,
      ...s.ordenDelDia.map((p) => `${p.titulo} ${p.resumen}`),
      ...s.asuntosImportantes.map(
        (a) =>
          `${a.titulo} ${a.ejeTematico} ${a.porQueImporta} ${a.detalleTecnico} ${(a.dependencias || []).join(' ')} ${(a.zonasOProyectos || []).join(' ')}`,
      ),
    ]
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim(),
  }));

  // Contadores por órgano
  const statsPorOrgano = {};
  for (const id of validIds) {
    const matching = indexItems.filter((item) => item.comisionesIds.includes(id));
    statsPorOrgano[id] = {
      totalSesiones: matching.length,
      ultimaFecha: matching[0]?.fecha ?? null,
      totalAsuntos: matching.reduce((acc, cur) => acc + cur.totalAsuntos, 0),
    };
  }

  const indexPayload = {
    generadoEn: new Date().toISOString(),
    totalSesiones: indexItems.length,
    totalHoras: Number(
      (indexItems.reduce((acc, cur) => acc + (cur.duracionSegundos || 0), 0) / 3600).toFixed(2),
    ),
    totalAsuntos: indexItems.reduce((acc, cur) => acc + cur.totalAsuntos, 0),
    totalAsuntosAlta: indexItems.reduce((acc, cur) => acc + cur.asuntosAlta, 0),
    statsPorOrgano,
    sesiones: indexItems,
  };

  await writeFile(resolve(ROOT, 'data/index.json'), JSON.stringify(indexPayload, null, 2), 'utf8');
  await writeFile(resolve(publicDataRoot, 'index.json'), JSON.stringify(indexPayload, null, 2), 'utf8');
  await writeFile(resolve(publicDataRoot, 'comisiones.json'), JSON.stringify(catalog, null, 2), 'utf8');

  console.log(
    `Datos compilados: ${indexPayload.totalSesiones} sesiones · ${indexPayload.totalAsuntos} asuntos importantes · archivos listos en public/data y public/archivos`,
  );
}

main().catch((err) => {
  console.error('Error compilando datos:', err.message);
  process.exit(1);
});
