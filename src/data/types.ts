export interface CanalYouTube {
  nombre: string;
  handle: string;
  channelId: string;
  streamsUrl: string;
  rssUrl: string;
}

export interface PlenoConfig {
  id: string;
  numero: string;
  nombre: string;
  nombreCorto: string;
  urlOficial: string;
  color: string;
  aliases: string[];
}

export interface ComisionConfig {
  id: string;
  romano: string;
  orden: number;
  oficialId: number;
  nombre: string;
  nombreCorto: string;
  urlOficial: string;
  color: string;
  destacadaImplan?: boolean;
  aliases: string[];
}

export interface ComisionesCatalog {
  fuenteOficial: string;
  canalYouTube: CanalYouTube;
  pleno: PlenoConfig;
  comisiones: ComisionConfig[];
}

export interface ArchivosSesion {
  transcripcionMd: string;
  asuntosMd: string;
  transcripcionPdf: string | null;
  asuntosPdf: string | null;
}

export interface AsuntoPreview {
  id: string;
  titulo: string;
  ejeTematico: string;
  relevancia: 'Alta' | 'Media' | 'Baja';
  resolucion: string;
  impactoImplan: boolean;
  inicioSegundos: number;
  porQueImporta: string;
  dependencias: string[];
}

export interface SesionIndexItem {
  slug: string;
  videoId: string;
  url: string;
  titulo: string;
  fecha: string;
  tipoSesion: string;
  duracionSegundos: number;
  duracionTexto: string;
  organoPrincipalId: string;
  comisionesIds: string[];
  resumenCorto: string;
  totalPuntosOrden: number;
  totalAsuntos: number;
  asuntosAlta: number;
  impactoImplan: boolean;
  archivos: ArchivosSesion;
  asuntosPreview: AsuntoPreview[];
  textoBusqueda: string;
}

export interface StatsOrgano {
  totalSesiones: number;
  ultimaFecha: string | null;
  totalAsuntos: number;
}

export interface IndexPayload {
  generadoEn: string;
  totalSesiones: number;
  totalHoras: number;
  totalAsuntos: number;
  totalAsuntosAlta: number;
  statsPorOrgano: Record<string, StatsOrgano>;
  sesiones: SesionIndexItem[];
}

export interface PuntoOrdenDia {
  numero: number;
  titulo: string;
  inicioSegundos: number;
  resumen: string;
  estatus?: string;
}

export interface AsuntoImportante {
  id: string;
  titulo: string;
  ejeTematico: string;
  relevancia: 'Alta' | 'Media' | 'Baja';
  impactoImplan: boolean;
  resolucion: string;
  inicioSegundos: number;
  porQueImporta: string;
  detalleTecnico: string;
  debateYPosturas: string;
  votacionDetalle?: string;
  cifrasYMontos?: string[];
  dependencias?: string[];
  zonasOProyectos?: string[];
  seguimiento?: string;
}

export interface BloqueTranscripcion {
  id: string;
  inicioSegundos: number;
  finSegundos: number;
  tema: string;
  participantes?: string[];
  texto: string;
}

export interface ParrafoLiteral {
  inicioSegundos: number;
  tiempo: string;
  texto: string;
}

export interface SesionCompleta {
  slug: string;
  videoId: string;
  url: string;
  titulo: string;
  tituloOriginal?: string;
  fecha: string;
  tipoSesion: string;
  duracionSegundos: number;
  duracionTexto: string;
  organoPrincipalId: string;
  comisionesIds: string[];
  fuenteTranscripcion: string;
  resumenIntegral: {
    resumenCorto: string;
    parrafos: string[];
  };
  ordenDelDia: PuntoOrdenDia[];
  asuntosImportantes: AsuntoImportante[];
  transcripcionBloques: BloqueTranscripcion[];
  transcripcionLiteral?: ParrafoLiteral[];
  archivos: ArchivosSesion;
}
