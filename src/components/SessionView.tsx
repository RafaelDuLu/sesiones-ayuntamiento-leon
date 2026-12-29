import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  Download,
  ExternalLink,
  Play,
  Search,
} from 'lucide-react';
import type { ComisionesCatalog, SesionCompleta } from '../data/types';
import { formatLongDate, formatSeconds, normalizeQuery, ytTimestampUrl } from '../utils/format';

interface SessionViewProps {
  sesion: SesionCompleta;
  catalog: ComisionesCatalog;
  archivoActivo: '1' | '2';
  onChangeArchivo: (archivo: '1' | '2') => void;
  onBackToOrgano: (organoId: string) => void;
  onGoHome: () => void;
}

export function SessionView({
  sesion,
  catalog,
  archivoActivo,
  onChangeArchivo,
  onBackToOrgano,
}: SessionViewProps) {
  const [soloImplan, setSoloImplan] = useState(false);
  const [abiertos, setAbiertos] = useState<Record<string, boolean>>({});
  const [verTranscripcion, setVerTranscripcion] = useState(false);
  const [busquedaInterna, setBusquedaInterna] = useState('');

  const organoMap = useMemo(() => {
    const map = new Map<string, { id: string; nombre: string; nombreCorto: string }>();
    map.set(catalog.pleno.id, catalog.pleno);
    for (const c of catalog.comisiones) map.set(c.id, c);
    return map;
  }, [catalog]);

  const principal = organoMap.get(sesion.organoPrincipalId) ?? catalog.pleno;
  const totalImplan = sesion.asuntosImportantes.filter((a) => a.impactoImplan).length;

  const asuntosVisibles = useMemo(() => {
    if (!soloImplan) return sesion.asuntosImportantes;
    return sesion.asuntosImportantes.filter((a) => a.impactoImplan);
  }, [sesion.asuntosImportantes, soloImplan]);

  const parrafosFiltrados = useMemo(() => {
    const list = sesion.transcripcionLiteral ?? [];
    const q = normalizeQuery(busquedaInterna);
    if (!q) return list;
    return list.filter((p) => normalizeQuery(p.texto).includes(q));
  }, [sesion.transcripcionLiteral, busquedaInterna]);

  const toggleAsunto = (id: string) => {
    setAbiertos((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const todosAbiertos =
    asuntosVisibles.length > 0 && asuntosVisibles.every((a) => Boolean(abiertos[a.id]));

  const toggleTodos = () => {
    if (todosAbiertos) {
      setAbiertos({});
    } else {
      const next: Record<string, boolean> = {};
      for (const a of asuntosVisibles) next[a.id] = true;
      setAbiertos(next);
    }
  };

  const activePdf =
    archivoActivo === '2' ? sesion.archivos.asuntosPdf : sesion.archivos.transcripcionPdf;
  const activeMd =
    archivoActivo === '2' ? sesion.archivos.asuntosMd : sesion.archivos.transcripcionMd;
  const activeFilenameBase =
    archivoActivo === '2'
      ? `${sesion.slug}-02-asuntos-importantes`
      : `${sesion.slug}-01-transcripcion-resumen`;

  return (
    <div className="container reading-container page-enter">
      {/* Navegación superior limpia */}
      <div className="clean-top-nav">
        <button
          type="button"
          className="text-nav-btn"
          onClick={() => onBackToOrgano(principal.id)}
        >
          <ArrowLeft size={16} />
          <span>Volver a {principal.nombreCorto}</span>
        </button>

        <a
          href={sesion.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-ext-link"
        >
          <Play size={13} />
          <span>Ver video en YouTube</span>
          <ExternalLink size={12} />
        </a>
      </div>

      {/* Cabecera sobria de documento */}
      <header className="doc-header">
        <div className="clean-session-meta">
          <span>{formatLongDate(sesion.fecha)}</span>
          <span className="meta-dot">·</span>
          <span>{sesion.tipoSesion}</span>
          <span className="meta-dot">·</span>
          <span>{sesion.duracionTexto}</span>
        </div>

        <h1>{sesion.titulo}</h1>

        {sesion.comisionesIds.length > 1 && (
          <div className="doc-organos-line">
            {sesion.comisionesIds.map((cid, idx) => {
              const info = organoMap.get(cid);
              return (
                <span key={cid}>
                  {idx > 0 && <span className="meta-dot"> · </span>}
                  <button
                    type="button"
                    className="inline-organo-link"
                    onClick={() => onBackToOrgano(cid)}
                  >
                    {info?.nombreCorto ?? cid}
                  </button>
                </span>
              );
            })}
          </div>
        )}
      </header>

      {/* Barra simple de 2 pestañas + descarga del archivo activo */}
      <div className="doc-tabs-bar" role="tablist" aria-label="Archivos de la sesión">
        <div className="doc-tabs-group">
          <button
            type="button"
            role="tab"
            aria-selected={archivoActivo === '2'}
            className={`doc-tab ${archivoActivo === '2' ? 'active' : ''}`}
            onClick={() => onChangeArchivo('2')}
          >
            Asuntos importantes ({sesion.asuntosImportantes.length})
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={archivoActivo === '1'}
            className={`doc-tab ${archivoActivo === '1' ? 'active' : ''}`}
            onClick={() => onChangeArchivo('1')}
          >
            Resumen y transcripción
          </button>
        </div>

        <div className="doc-download-group">
          {activePdf && (
            <a
              href={activePdf}
              download={`${activeFilenameBase}.pdf`}
              className="doc-dl-pdf"
            >
              <Download size={14} />
              <span>Descargar PDF</span>
            </a>
          )}
          <a
            href={activeMd}
            download={`${activeFilenameBase}.md`}
            className="doc-dl-md"
            title="Descargar en formato Markdown"
          >
            MD
          </a>
        </div>
      </div>

      {/* ARCHIVO 2: ASUNTOS IMPORTANTES (ACORDEÓN LIMPIO, 1 COLUMNA) */}
      {archivoActivo === '2' ? (
        <section className="doc-body">
          <div className="accordion-controls">
            <p className="accordion-hint">
              Haz clic en cualquier asunto para ver su detalle, votación y minuto exacto.
            </p>
            <div className="accordion-right-tools">
              {totalImplan > 0 && (
                <label className="quiet-checkbox">
                  <input
                    type="checkbox"
                    checked={soloImplan}
                    onChange={(e) => setSoloImplan(e.target.checked)}
                  />
                  <span>Solo temas IMPLAN ({totalImplan})</span>
                </label>
              )}
              <button type="button" className="quiet-link-btn" onClick={toggleTodos}>
                {todosAbiertos ? 'Contraer todo' : 'Expandir todo'}
              </button>
            </div>
          </div>

          <div className="asuntos-accordion">
            {asuntosVisibles.map((asunto, idx) => {
              const isOpen = Boolean(abiertos[asunto.id]);
              return (
                <article
                  key={asunto.id}
                  className={`asunto-row ${isOpen ? 'is-open' : ''} ${
                    asunto.impactoImplan ? 'is-implan-saber' : ''
                  }`}
                >
                  <button
                    type="button"
                    className="asunto-row-trigger"
                    aria-expanded={isOpen}
                    onClick={() => toggleAsunto(asunto.id)}
                  >
                    <span className="asunto-num">
                      {String(idx + 1).padStart(2, '0')}
                    </span>

                    <div className="asunto-row-summary">
                      <div className="asunto-row-topline">
                        <h2>{asunto.titulo}</h2>
                      </div>
                      <p className="asunto-takeaway">{asunto.porQueImporta}</p>
                      <div className="asunto-row-status">
                        <span className="status-text">{asunto.resolucion}</span>
                        {asunto.impactoImplan && (
                          <>
                            <span className="meta-dot">·</span>
                            <span className="implan-inline">IMPLAN</span>
                          </>
                        )}
                        <span className="meta-dot">·</span>
                        <span className="time-inline">
                          {formatSeconds(asunto.inicioSegundos)}
                        </span>
                      </div>
                    </div>

                    <ChevronDown
                      size={19}
                      className={`asunto-chevron ${isOpen ? 'rotated' : ''}`}
                    />
                  </button>

                  {isOpen && (
                    <div className="asunto-detail-panel">
                      <div className="detail-block">
                        <h3>Detalle del acuerdo o tema</h3>
                        <p className="preline">{asunto.detalleTecnico}</p>
                        {asunto.cifrasYMontos && asunto.cifrasYMontos.length > 0 && (
                          <ul className="clean-bullets">
                            {asunto.cifrasYMontos.map((c, i) => (
                              <li key={i}>{c}</li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="detail-block">
                        <h3>Discusión y votación</h3>
                        <p>{asunto.debateYPosturas}</p>
                        {asunto.votacionDetalle && (
                          <p className="vote-line">
                            <strong>Resolución:</strong> {asunto.votacionDetalle}
                          </p>
                        )}
                      </div>

                      <div className="detail-block detail-ref-row">
                        <div className="detail-refs">
                          {asunto.dependencias && asunto.dependencias.length > 0 && (
                            <p>
                              <strong>Áreas involucradas:</strong>{' '}
                              {asunto.dependencias.join(', ')}.
                            </p>
                          )}
                          {asunto.seguimiento && (
                            <p>
                              <strong>Seguimiento:</strong> {asunto.seguimiento}
                            </p>
                          )}
                        </div>

                        <a
                          href={ytTimestampUrl(sesion.videoId, asunto.inicioSegundos)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="yt-jump-btn"
                        >
                          <Play size={13} />
                          <span>
                            Escuchar en YouTube ({formatSeconds(asunto.inicioSegundos)})
                          </span>
                        </a>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      ) : (
        /* ARCHIVO 1: RESUMEN Y TRANSCRIPCIÓN (LECTURA EDITORIAL LIMPIA EN 1 COLUMNA) */
        <section className="doc-body">
          <div className="editorial-block">
            <h2>Resumen ejecutivo</h2>
            <div className="editorial-prose">
              {sesion.resumenIntegral.parrafos.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          </div>

          <div className="editorial-block">
            <h2>Orden del día</h2>
            <ol className="clean-orden-list">
              {sesion.ordenDelDia.map((pt) => (
                <li key={pt.numero} className="clean-orden-item">
                  <div className="clean-orden-head">
                    <strong>
                      {pt.numero}. {pt.titulo}
                    </strong>
                    <a
                      href={ytTimestampUrl(sesion.videoId, pt.inicioSegundos)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="clean-time-link"
                    >
                      {formatSeconds(pt.inicioSegundos)}
                    </a>
                  </div>
                  <p>{pt.resumen}</p>
                  {pt.estatus && <span className="orden-status-text">{pt.estatus}</span>}
                </li>
              ))}
            </ol>
          </div>

          {sesion.transcripcionLiteral && sesion.transcripcionLiteral.length > 0 && (
            <div className="editorial-block">
              <div className="transcript-toggle-bar">
                <div>
                  <h2>Transcripción completa</h2>
                  <p className="accordion-hint">
                    {sesion.transcripcionLiteral.length} fragmentos con marca de tiempo clicable a YouTube.
                  </p>
                </div>
                <button
                  type="button"
                  className="action-btn outline"
                  onClick={() => setVerTranscripcion((v) => !v)}
                >
                  <span>
                    {verTranscripcion ? 'Ocultar transcripción' : 'Ver transcripción completa'}
                  </span>
                  <ChevronDown
                    size={16}
                    className={`asunto-chevron ${verTranscripcion ? 'rotated' : ''}`}
                  />
                </button>
              </div>

              {verTranscripcion && (
                <div className="clean-transcript-panel">
                  <label className="clean-inline-search">
                    <Search size={15} />
                    <input
                      type="search"
                      value={busquedaInterna}
                      onChange={(e) => setBusquedaInterna(e.target.value)}
                      placeholder="Buscar palabra en la transcripción…"
                    />
                  </label>

                  <div className="clean-literal-list">
                    {parrafosFiltrados.length === 0 ? (
                      <p className="accordion-hint">
                        No se encontraron fragmentos con &ldquo;{busquedaInterna}&rdquo;.
                      </p>
                    ) : (
                      parrafosFiltrados.map((par, i) => (
                        <div key={`${par.inicioSegundos}-${i}`} className="clean-literal-row">
                          <a
                            href={ytTimestampUrl(sesion.videoId, par.inicioSegundos)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="clean-time-link"
                          >
                            {par.tiempo}
                          </a>
                          <p>{par.texto}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Nota metodológica discreta al pie */}
      <p className="doc-footnote">
        Nota metodológica: Insumo analítico elaborado a partir de la transmisión pública oficial ({sesion.fuenteTranscripcion}). Los enlaces de tiempo remiten al segundo exacto en YouTube; para efectos jurídicos consúltese el acta oficial aprobada.
      </p>
    </div>
  );
}
