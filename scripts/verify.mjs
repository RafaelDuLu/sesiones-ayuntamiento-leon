import { access, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const DIST = resolve(ROOT, 'dist');

async function mustExist(relPath) {
  const full = resolve(DIST, relPath);
  try {
    await access(full);
  } catch {
    throw new Error(`Falta archivo esperado en dist/: ${relPath}`);
  }
  return full;
}

async function main() {
  const indexHtmlPath = await mustExist('index.html');
  const html = await readFile(indexHtmlPath, 'utf8');
  if (!/<title>[^<]+<\/title>/i.test(html) || !/<html\b[^>]*\blang="es"/i.test(html)) {
    throw new Error('dist/index.html debe incluir <title> y lang="es".');
  }

  const comisionesPath = await mustExist('data/comisiones.json');
  const indexJsonPath = await mustExist('data/index.json');
  const comisiones = JSON.parse(await readFile(comisionesPath, 'utf8'));
  const indexData = JSON.parse(await readFile(indexJsonPath, 'utf8'));

  if (!comisiones.pleno || !Array.isArray(comisiones.comisiones) || comisiones.comisiones.length !== 18) {
    throw new Error('El catálogo debe contener el Pleno y exactamente 18 comisiones oficiales (I a XVIII).');
  }

  for (const sesion of indexData.sesiones) {
    await mustExist(`data/sesiones/${sesion.slug}.json`);
    await mustExist(sesion.archivos.transcripcionMd.replace(/^\.\//, ''));
    await mustExist(sesion.archivos.asuntosMd.replace(/^\.\//, ''));
    if (sesion.archivos.transcripcionPdf) {
      await mustExist(sesion.archivos.transcripcionPdf.replace(/^\.\//, ''));
    }
    if (sesion.archivos.asuntosPdf) {
      await mustExist(sesion.archivos.asuntosPdf.replace(/^\.\//, ''));
    }
  }

  console.log(
    `Verificación OK: dist/ íntegro (${indexData.totalSesiones} sesiones, 18 comisiones + Pleno, todos los archivos enlazados existen).`,
  );
}

main().catch((err) => {
  console.error('Error en verificación:', err.message);
  process.exit(1);
});
