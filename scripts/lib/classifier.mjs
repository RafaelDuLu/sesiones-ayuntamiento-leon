import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));

const MESES = {
  enero: '01',
  febrero: '02',
  marzo: '03',
  abril: '04',
  mayo: '05',
  junio: '06',
  julio: '07',
  agosto: '08',
  septiembre: '09',
  setiembre: '09',
  octubre: '10',
  noviembre: '11',
  diciembre: '12',
};

export function normalizeText(str = '') {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function slugify(str = '') {
  return normalizeText(str)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export async function loadComisionesCatalog() {
  const raw = await readFile(resolve(ROOT, 'data/comisiones.json'), 'utf8');
  return JSON.parse(raw);
}

export function parseSpanishDate(text = '', fallbackIsoDate = '') {
  const norm = normalizeText(text);
  const match = norm.match(/(\d{1,2})\s+de\s+([a-z]+)\s+de\s+(\d{4})/);
  if (match) {
    const day = match[1].padStart(2, '0');
    const month = MESES[match[2]];
    const year = match[3];
    if (month) return `${year}-${month}-${day}`;
  }
  const slash = norm.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (slash) {
    return `${slash[3]}-${slash[2].padStart(2, '0')}-${slash[1].padStart(2, '0')}`;
  }
  if (fallbackIsoDate && /^\d{4}-\d{2}-\d{2}/.test(fallbackIsoDate)) {
    return fallbackIsoDate.slice(0, 10);
  }
  if (fallbackIsoDate && /^\d{8}$/.test(fallbackIsoDate)) {
    return `${fallbackIsoDate.slice(0, 4)}-${fallbackIsoDate.slice(4, 6)}-${fallbackIsoDate.slice(6, 8)}`;
  }
  return new Date().toISOString().slice(0, 10);
}

export function detectTipoSesion(titulo = '', descripcion = '') {
  const combined = normalizeText(`${titulo} ${descripcion}`);
  if (combined.includes('extraordinaria')) return 'Sesión Extraordinaria';
  if (combined.includes('solemne')) return 'Sesión Solemne';
  if (combined.includes('permanente')) return 'Sesión Permanente';
  return 'Sesión Ordinaria';
}

export function classifyVideo(catalog, { titulo = '', descripcion = '', fechaFallback = '' }) {
  const normTitle = normalizeText(titulo);
  const normDesc = normalizeText(descripcion);
  const titleBeforePipe = normalizeText(titulo.split('|')[0] ?? titulo);
  const fecha = parseSpanishDate(titulo, fechaFallback);
  const tipoSesion = detectTipoSesion(titulo, descripcion);

  // Detectar streams con título genérico sin editar
  const esTituloGenerico =
    normTitle.includes('emision en directo de secretaria del ayuntamiento') ||
    normTitle === 'secretaria del ayuntamiento leon';

  if (esTituloGenerico) {
    return {
      organoTipo: 'por_definir',
      organoPrincipalId: 'comisiones-unidas',
      comisionesIds: [],
      esComisionesUnidas: false,
      requiereRevisionTitulo: true,
      fecha,
      tipoSesion,
      slugSugerido: `${fecha}-sesion-sin-titulo`,
    };
  }

  // 1. Verificar si es Pleno del H. Ayuntamiento
  const esPleno =
    titleBeforePipe.includes('sesion de ayuntamiento') ||
    titleBeforePipe.includes('sesion ordinaria del h. ayuntamiento') ||
    titleBeforePipe.includes('sesion extraordinaria del h. ayuntamiento') ||
    titleBeforePipe.includes('sesion solemne del h. ayuntamiento') ||
    (normDesc.includes('h. ayuntamiento') && !titleBeforePipe.includes('comision') && !titleBeforePipe.includes('comite'));

  if (esPleno) {
    return {
      organoTipo: 'pleno',
      organoPrincipalId: 'pleno',
      comisionesIds: ['pleno'],
      esComisionesUnidas: false,
      requiereRevisionTitulo: false,
      fecha,
      tipoSesion,
      slugSugerido: `${fecha}-pleno-ayuntamiento`,
    };
  }

  // 2. Buscar coincidencias contra comisiones I..XVII (excluyendo XVIII inicialmente)
  const matched = new Set();
  const baseComisiones = catalog.comisiones.filter((c) => c.id !== 'comisiones-unidas');

  const matchInText = (text) => {
    for (const c of baseComisiones) {
      for (const alias of c.aliases) {
        if (text.includes(normalizeText(alias))) {
          matched.add(c.id);
          break;
        }
      }
    }
  };

  // Primero buscar sobre el título (antes del separador |)
  matchInText(titleBeforePipe);

  // Si no hubo coincidencia en el título, revisar la descripción
  if (matched.size === 0 && normDesc) {
    matchInText(normDesc);
  }

  const tieneGuionUnidas =
    titleBeforePipe.includes(' - ') ||
    titleBeforePipe.startsWith('comisiones de ') ||
    normTitle.includes('comisiones unidas') ||
    normDesc.includes('comisiones unidas');

  const ids = [...matched];
  const esComisionesUnidas = ids.length > 1 || (tieneGuionUnidas && ids.length >= 1 && titleBeforePipe.includes(' - '));

  if (esComisionesUnidas && !ids.includes('comisiones-unidas')) {
    ids.push('comisiones-unidas');
  }

  const organoPrincipalId = esComisionesUnidas
    ? 'comisiones-unidas'
    : ids[0] ?? 'comisiones-unidas';

  const slugBase =
    esComisionesUnidas
      ? `unidas-${ids.filter((id) => id !== 'comisiones-unidas').join('-') || 'varias'}`
      : organoPrincipalId;

  return {
    organoTipo: 'comision',
    organoPrincipalId,
    comisionesIds: ids.length > 0 ? ids : ['comisiones-unidas'],
    esComisionesUnidas,
    requiereRevisionTitulo: ids.length === 0,
    fecha,
    tipoSesion,
    slugSugerido: `${fecha}-${slugify(slugBase)}`,
  };
}

export function formatSeconds(totalSeconds = 0) {
  const s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
