import { access, mkdir, readdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatSeconds, loadComisionesCatalog } from './lib/classifier.mjs';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));

async function fileExists(p) {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

async function fileToDataUri(filePath, mime) {
  const buf = await readFile(filePath);
  return `data:${mime};base64,${buf.toString('base64')}`;
}

function esc(str = '') {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function ytLink(videoId, seconds = 0) {
  return `https://youtu.be/${videoId}?t=${Math.max(0, Math.floor(Number(seconds) || 0))}`;
}

async function resolvePlaywright() {
  const candidates = [
    resolve(ROOT, 'package.json'),
    '/Users/rafaelduran/Projects/aroma-studio/package.json',
    '/Users/rafaelduran/Projects/Boletin-de-Remesas/package.json',
  ];
  for (const pkgPath of candidates) {
    try {
      const req = createRequire(pkgPath);
      return req('playwright');
    } catch {
      // Probar siguiente ubicación
    }
  }
  throw new Error('Playwright no encontrado localmente para generar los PDFs.');
}

async function loadBrandAssets() {
  const fontRegular = await fileToDataUri(resolve(ROOT, 'src/fonts/AzoSans-Regular.woff2'), 'font/woff2');
  const fontMedium = await fileToDataUri(resolve(ROOT, 'src/fonts/AzoSans-Medium.woff2'), 'font/woff2');
  const fontBold = await fileToDataUri(resolve(ROOT, 'src/fonts/AzoSans-Bold.woff2'), 'font/woff2');
  const logoImplanPath = resolve(ROOT, 'scripts/pdf-assets/logo-implan-white.png');
  const logoImplan = (await fileExists(logoImplanPath))
    ? await fileToDataUri(logoImplanPath, 'image/png')
    : null;
  return { fontRegular, fontMedium, fontBold, logoImplan };
}

function baseCss(assets) {
  return `
    @font-face { font-family: 'AzoSans'; src: url('${assets.fontRegular}') format('woff2'); font-weight: 400; font-style: normal; }
    @font-face { font-family: 'AzoSans'; src: url('${assets.fontMedium}') format('woff2'); font-weight: 500; font-style: normal; }
    @font-face { font-family: 'AzoSans'; src: url('${assets.fontBold}') format('woff2'); font-weight: 700; font-style: normal; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: 'AzoSans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      color: #162333;
      font-size: 9.8pt;
      line-height: 1.5;
      background: #fff;
    }
    .hero {
      background: linear-gradient(135deg, #0B2E52 0%, #0F3D6E 65%, #0F766E 100%);
      color: #fff;
      padding: 20px 24px;
      border-radius: 10px;
      margin-bottom: 16px;
    }
    .hero-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 10px;
    }
    .doc-badge {
      display: inline-block;
      font-size: 8pt;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      background: rgba(255,255,255,0.16);
      padding: 4px 10px;
      border-radius: 999px;
    }
    .hero img.logo { height: 24px; opacity: 0.95; }
    .hero h1 {
      margin: 0 0 6px;
      font-size: 16pt;
      line-height: 1.22;
      font-weight: 700;
    }
    .hero-sub {
      font-size: 9.5pt;
      opacity: 0.9;
      margin: 0;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
      margin-bottom: 14px;
    }
    .meta-box {
      border: 1px solid #D7E0EC;
      border-radius: 7px;
      padding: 8px 10px;
      background: #F7F9FC;
    }
    .meta-label { font-size: 7.4pt; text-transform: uppercase; letter-spacing: 0.05em; color: #546A78; font-weight: 700; }
    .meta-val { font-size: 9.2pt; font-weight: 700; color: #0F3D6E; margin-top: 2px; }
    .note-box {
      background: #F1F6FB;
      border-left: 3.5px solid #0F3D6E;
      padding: 9px 12px;
      border-radius: 0 6px 6px 0;
      font-size: 8.5pt;
      color: #334155;
      margin-bottom: 16px;
    }
    h2 {
      font-size: 12pt;
      color: #0F3D6E;
      border-bottom: 1.5px solid #D7E0EC;
      padding-bottom: 4px;
      margin: 18px 0 10px;
      page-break-after: avoid;
    }
    p { margin: 0 0 8px; text-align: justify; }
    .orden-item {
      border: 1px solid #E2E8F0;
      border-radius: 7px;
      padding: 9px 12px;
      margin-bottom: 8px;
      break-inside: avoid;
    }
    .orden-head {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 8px;
      margin-bottom: 4px;
    }
    .orden-title { font-weight: 700; color: #0F3D6E; font-size: 9.8pt; }
    .time-link {
      color: #0F766E;
      font-weight: 700;
      font-size: 8.4pt;
      text-decoration: none;
      white-space: nowrap;
    }
    .pill {
      display: inline-block;
      font-size: 7.6pt;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 999px;
      background: #E8F0FA;
      color: #0F3D6E;
      margin-right: 4px;
    }
    .pill-alta { background: #FEE2E2; color: #991B1B; }
    .pill-media { background: #FEF3C7; color: #92400E; }
    .pill-implan { background: #CCFBF1; color: #0F766E; }
    .pill-ok { background: #DCFCE7; color: #166534; }
    .card {
      border: 1px solid #CBD5E1;
      border-top: 3.5px solid #0F3D6E;
      border-radius: 8px;
      padding: 11px 14px;
      margin-bottom: 12px;
    }
    .card.implan { border-top-color: #0F766E; }
    .card h3 {
      margin: 0 0 6px;
      font-size: 10.6pt;
      color: #0F3D6E;
      line-height: 1.3;
      break-after: avoid;
    }
    .card-badges { margin-bottom: 7px; break-after: avoid; }
    .subhead {
      font-size: 7.9pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #475569;
      margin: 7px 0 3px;
      break-after: avoid;
    }
    .summary-table {
      width: 100%;
      border-collapse: collapse;
      margin: 6px 0 14px;
      font-size: 8.5pt;
    }
    .summary-table th {
      background: #EEF4FA;
      color: #0F3D6E;
      text-align: left;
      padding: 6px 8px;
      border-bottom: 1.5px solid #C6D5E6;
      font-weight: 700;
    }
    .summary-table td {
      padding: 5px 8px;
      border-bottom: 1px solid #E2E8F0;
      vertical-align: top;
    }
    .kv-list {
      margin: 4px 0 0;
      padding-left: 16px;
      font-size: 9pt;
    }
    .kv-list li { margin-bottom: 3px; }
    .block-card {
      border-left: 3px solid #94A3B8;
      padding: 6px 12px;
      margin-bottom: 10px;
      break-inside: avoid;
      background: #FAFCFF;
    }
    .block-meta { font-size: 8.2pt; color: #475569; margin-bottom: 4px; }
    .literal-p {
      font-size: 8.7pt;
      line-height: 1.46;
      margin-bottom: 6px;
      text-align: left;
    }
    .literal-ts {
      display: inline-block;
      font-weight: 700;
      color: #0F766E;
      text-decoration: none;
      margin-right: 6px;
    }
    .preline { white-space: pre-line; }
  `;
}

function renderArchivo1Html(sesion, catalogMap, assets) {
  const organos = sesion.comisionesIds.map((id) => catalogMap.get(id)?.nombre ?? id).join(' · ');
  const literalHtml = (sesion.transcripcionLiteral || [])
    .map(
      (p) =>
        `<p class="literal-p"><a class="literal-ts" href="${esc(ytLink(sesion.videoId, p.inicioSegundos))}">[${esc(p.tiempo)}]</a>${esc(p.texto)}</p>`,
    )
    .join('');

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<style>${baseCss(assets)}</style>
</head>
<body>
  <header class="hero">
    <div class="hero-top">
      <span class="doc-badge">Archivo 1 · Transcripción y Resumen Integral</span>
      ${assets.logoImplan ? `<img class="logo" src="${assets.logoImplan}" alt="IMPLAN León" />` : ''}
    </div>
    <h1>${esc(sesion.titulo)}</h1>
    <p class="hero-sub">${esc(organos)}</p>
  </header>

  <section class="meta-grid">
    <div class="meta-box"><div class="meta-label">Fecha</div><div class="meta-val">${esc(sesion.fecha)}</div></div>
    <div class="meta-box"><div class="meta-label">Tipo</div><div class="meta-val">${esc(sesion.tipoSesion)}</div></div>
    <div class="meta-box"><div class="meta-label">Duración</div><div class="meta-val">${esc(formatSeconds(sesion.duracionSegundos))}</div></div>
    <div class="meta-box"><div class="meta-label">Video oficial</div><div class="meta-val"><a class="time-link" href="${esc(sesion.url)}">youtu.be/${esc(sesion.videoId)}</a></div></div>
  </section>

  <div class="note-box">
    <strong>Nota metodológica:</strong> Reporte analítico elaborado a partir de la transmisión pública oficial del canal <em>Secretaría del Ayuntamiento León</em> (${esc(sesion.fuenteTranscripcion)}). Los enlaces de tiempo remiten al segundo exacto del video en YouTube. Para efectos jurídicos consúltese el acta oficial aprobada.
  </div>

  <h2>1. Resumen Ejecutivo Integral</h2>
  ${sesion.resumenIntegral.parrafos.map((p) => `<p>${esc(p)}</p>`).join('')}

  <h2>2. Orden del Día y Desarrollo Cronológico</h2>
  ${sesion.ordenDelDia
    .map(
      (pt) => `
    <div class="orden-item">
      <div class="orden-head">
        <span class="orden-title">${pt.numero}. ${esc(pt.titulo)}</span>
        <a class="time-link" href="${esc(ytLink(sesion.videoId, pt.inicioSegundos))}">▶ ${esc(formatSeconds(pt.inicioSegundos))}</a>
      </div>
      <p>${esc(pt.resumen)}</p>
      ${pt.estatus ? `<span class="pill pill-ok">${esc(pt.estatus)}</span>` : ''}
    </div>`,
    )
    .join('')}

  <h2>3. Síntesis por Bloques Temáticos</h2>
  ${sesion.transcripcionBloques
    .map(
      (b) => `
    <div class="block-card">
      <div class="orden-head">
        <span class="orden-title">${esc(b.tema)}</span>
        <a class="time-link" href="${esc(ytLink(sesion.videoId, b.inicioSegundos))}">▶ ${esc(formatSeconds(b.inicioSegundos))} – ${esc(formatSeconds(b.finSegundos))}</a>
      </div>
      ${b.participantes?.length ? `<div class="block-meta"><strong>Intervenciones:</strong> ${esc(b.participantes.join(', '))}</div>` : ''}
      <p>${esc(b.texto)}</p>
    </div>`,
    )
    .join('')}

  ${literalHtml ? `<h2>4. Transcripción Literal Completa con Marcas de Tiempo</h2>${literalHtml}` : ''}
</body>
</html>`;
}

function renderArchivo2Html(sesion, catalogMap, assets) {
  const organos = sesion.comisionesIds.map((id) => catalogMap.get(id)?.nombre ?? id).join(' · ');
  const alta = sesion.asuntosImportantes.filter((a) => a.relevancia === 'Alta').length;
  const implan = sesion.asuntosImportantes.filter((a) => a.impactoImplan).length;

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<style>${baseCss(assets)}</style>
</head>
<body>
  <header class="hero">
    <div class="hero-top">
      <span class="doc-badge">Archivo 2 · Asuntos Importantes Detallados</span>
      ${assets.logoImplan ? `<img class="logo" src="${assets.logoImplan}" alt="IMPLAN León" />` : ''}
    </div>
    <h1>${esc(sesion.titulo)}</h1>
    <p class="hero-sub">${esc(organos)}</p>
  </header>

  <section class="meta-grid">
    <div class="meta-box"><div class="meta-label">Fecha</div><div class="meta-val">${esc(sesion.fecha)}</div></div>
    <div class="meta-box"><div class="meta-label">Asuntos clave</div><div class="meta-val">${sesion.asuntosImportantes.length} (${alta} Alta)</div></div>
    <div class="meta-box"><div class="meta-label">Impacto IMPLAN</div><div class="meta-val">${implan} asunto(s)</div></div>
    <div class="meta-box"><div class="meta-label">Video oficial</div><div class="meta-val"><a class="time-link" href="${esc(sesion.url)}">youtu.be/${esc(sesion.videoId)}</a></div></div>
  </section>

  <div class="note-box">
    <strong>Alcance del reporte:</strong> Selección detallada de acuerdos, cifras, votaciones, reformas y debates relevantes registrados en la transmisión pública. Cada ficha incluye ancla directa al minuto exacto de YouTube para verificación literal.
  </div>

  <h2>Índice ejecutivo de asuntos relevantes</h2>
  <table class="summary-table">
    <thead>
      <tr>
        <th style="width:6%;">#</th>
        <th style="width:52%;">Asunto</th>
        <th style="width:14%;">Relevancia</th>
        <th style="width:18%;">Resolución</th>
        <th style="width:10%;">Video</th>
      </tr>
    </thead>
    <tbody>
      ${sesion.asuntosImportantes
        .map(
          (a, idx) => `
        <tr>
          <td><strong>${idx + 1}</strong></td>
          <td>${esc(a.titulo)}${a.impactoImplan ? ' <span class="pill pill-implan">IMPLAN</span>' : ''}</td>
          <td><span class="pill ${a.relevancia === 'Alta' ? 'pill-alta' : 'pill-media'}">${esc(a.relevancia)}</span></td>
          <td>${esc(a.resolucion)}</td>
          <td><a class="time-link" href="${esc(ytLink(sesion.videoId, a.inicioSegundos))}">${esc(formatSeconds(a.inicioSegundos))}</a></td>
        </tr>`,
        )
        .join('')}
    </tbody>
  </table>

  <h2>Fichas detalladas por asunto</h2>

  ${sesion.asuntosImportantes
    .map(
      (a, idx) => `
    <article class="card ${a.impactoImplan ? 'implan' : ''}">
      <div class="orden-head">
        <h3>${idx + 1}. ${esc(a.titulo)}</h3>
        <a class="time-link" href="${esc(ytLink(sesion.videoId, a.inicioSegundos))}">▶ ${esc(formatSeconds(a.inicioSegundos))}</a>
      </div>
      <div class="card-badges">
        <span class="pill pill-ok">${esc(a.resolucion)}</span>
        ${a.impactoImplan ? `<span class="pill pill-implan">Impacto IMPLAN</span>` : ''}
      </div>

      <p><strong>Síntesis:</strong> ${esc(a.porQueImporta)}</p>

      <div class="subhead">1. Detalle del acuerdo o tema</div>
      <p class="preline">${esc(a.detalleTecnico)}</p>
      ${
        a.cifrasYMontos?.length
          ? `<ul class="kv-list">${a.cifrasYMontos.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>`
          : ''
      }

      <div class="subhead">2. Discusión y votación</div>
      <p>${esc(a.debateYPosturas)}${a.votacionDetalle ? ` <strong>Resolución:</strong> ${esc(a.votacionDetalle)}` : ''}</p>

      <div class="subhead">3. Áreas involucradas y seguimiento</div>
      <ul class="kv-list">
        ${a.dependencias?.length ? `<li><strong>Dependencias:</strong> ${esc(a.dependencias.join(', '))}</li>` : ''}
        ${a.seguimiento ? `<li><strong>Seguimiento:</strong> ${esc(a.seguimiento)}</li>` : ''}
      </ul>
    </article>`,
    )
    .join('')}
</body>
</html>`;
}

async function generatePdf(page, html, outputPath, footerTitle) {
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({
    path: outputPath,
    format: 'Letter',
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: '<div></div>',
    footerTemplate: `
      <div style="width:100%;font-family:Helvetica,Arial,sans-serif;font-size:7.5pt;color:#64748B;padding:0 16mm;display:flex;justify-content:space-between;align-items:center;">
        <span>${esc(footerTitle)} · Seguimiento H. Ayuntamiento de León</span>
        <span>Página <span class="pageNumber"></span> de <span class="totalPages"></span></span>
      </div>`,
    margin: { top: '14mm', right: '14mm', bottom: '18mm', left: '14mm' },
  });
}

async function main() {
  const targetSlug = process.argv[2] || null;
  const catalog = await loadComisionesCatalog();
  const catalogMap = new Map();
  catalogMap.set(catalog.pleno.id, catalog.pleno);
  for (const c of catalog.comisiones) catalogMap.set(c.id, c);

  const assets = await loadBrandAssets();
  const publicSesionesRoot = resolve(ROOT, 'public/data/sesiones');
  const sesionesRoot = resolve(ROOT, 'data/sesiones');

  const files = (await readdir(publicSesionesRoot)).filter((f) => f.endsWith('.json'));
  const slugs = targetSlug ? [targetSlug] : files.map((f) => f.replace(/\.json$/, ''));

  const { chromium } = await resolvePlaywright();
  const browser = await chromium.launch({ headless: true });

  try {
    const page = await browser.newPage({ viewport: { width: 816, height: 1056 }, deviceScaleFactor: 2 });
    for (const slug of slugs) {
      const sesion = JSON.parse(await readFile(resolve(publicSesionesRoot, `${slug}.json`), 'utf8'));
      const outDir = resolve(sesionesRoot, slug);
      await mkdir(outDir, { recursive: true });

      const pdf1 = resolve(outDir, '01-transcripcion-resumen.pdf');
      const pdf2 = resolve(outDir, '02-asuntos-importantes.pdf');

      await generatePdf(page, renderArchivo1Html(sesion, catalogMap, assets), pdf1, `Archivo 1 · ${sesion.titulo}`);
      await generatePdf(page, renderArchivo2Html(sesion, catalogMap, assets), pdf2, `Archivo 2 · ${sesion.titulo}`);
      console.log(`PDFs generados para ${slug}: 01-transcripcion-resumen.pdf y 02-asuntos-importantes.pdf`);
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error('Error generando PDFs:', err.message);
  process.exit(1);
});
