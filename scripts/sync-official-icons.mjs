import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const OUT = resolve(ROOT, 'public/iconos');

const BASE_COM = 'https://leon.gob.mx/modulos/sesionesenlinea/iconos_comisiones';
const ASSETS = [
  ['pleno.svg', 'https://leon.gob.mx/img-v2/video-sesion-prin.svg'],
  ['patrimonio.svg', `${BASE_COM}/com-patrimonio_2021.svg`],
  ['gobierno-seguridad.svg', `${BASE_COM}/com-seguridad_2021.svg`],
  ['desarrollo-urbano-implan.svg', `${BASE_COM}/com-ordenamiento_2021.svg`],
  ['desarrollo-social.svg', `${BASE_COM}/com-rural_2021.svg`],
  ['desarrollo-economico.svg', `${BASE_COM}/com-turismo_2021.svg`],
  ['contraloria.svg', `${BASE_COM}/com-contraloria_2021.svg`],
  ['igualdad-genero.svg', `${BASE_COM}/com-genero_2021.svg`],
  ['servicios-publicos-movilidad.svg', `${BASE_COM}/com-movilidad_2021.svg`],
  ['educacion-cultura.svg', `${BASE_COM}/com-educacion_2021.svg`],
  ['proteccion-nna.svg', `${BASE_COM}/com-der-ninos_2021.svg`],
  ['derechos-humanos.svg', `${BASE_COM}/com-der-hum_2021.svg`],
  ['salud-deporte.svg', `${BASE_COM}/salud-comision_2021.svg`],
  ['medio-ambiente.svg', `${BASE_COM}/com-medio-ambiente_2021.svg`],
  ['presupuesto-participativo.svg', `${BASE_COM}/com-presupuesto-participativo.svg`],
  ['comite-adquisiciones.svg', `${BASE_COM}/com-adquisiciones_2021.svg`],
  ['comisiones-unidas.svg', `${BASE_COM}/com-unidas_2021.svg`],
];

// Íconos monocromáticos sobrios en el mismo estilo gris (#767676) para XVI y XVII
// (en leon.gob.mx usan com-default.svg vacío)
const FALLBACK_SVGS = {
  'comision-tecnica-especializada.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" fill="none"><rect x="7" y="6" width="26" height="28" rx="3" stroke="#767676" stroke-width="2.4"/><path d="M13 14h14M13 20h10M13 26h7" stroke="#767676" stroke-width="2.4" stroke-linecap="round"/><circle cx="27.5" cy="25.5" r="4.5" fill="#fff" stroke="#767676" stroke-width="2.2"/><path d="M25.6 25.5l1.3 1.4 2.5-2.6" stroke="#767676" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  'comision-seleccion.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" fill="none"><circle cx="15" cy="14" r="4.5" stroke="#767676" stroke-width="2.3"/><path d="M7.5 29c0-4.2 3.4-7 7.5-7s7.5 2.8 7.5 7" stroke="#767676" stroke-width="2.3" stroke-linecap="round"/><circle cx="27" cy="15" r="3.4" stroke="#767676" stroke-width="2.1"/><path d="M25 26.5l2.5 2.5 5-5.5" stroke="#767676" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
};

await mkdir(OUT, { recursive: true });

for (const [filename, url] of ASSETS) {
  const res = await fetch(url, { headers: { 'User-Agent': 'sesiones-ayuntamiento-leon/0.1' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} al descargar ${url}`);
  const text = await res.text();
  await writeFile(resolve(OUT, filename), text, 'utf8');
  console.log(`OK ${filename}`);
}

for (const [filename, svg] of Object.entries(FALLBACK_SVGS)) {
  await writeFile(resolve(OUT, filename), svg, 'utf8');
  console.log(`OK ${filename} (generado estilo institucional)`);
}
