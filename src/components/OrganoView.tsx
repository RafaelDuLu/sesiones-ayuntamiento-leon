import { ArrowLeft, ExternalLink, FileText, Play, Sparkles } from 'lucide-react';
import type { ComisionConfig, PlenoConfig, SesionIndexItem } from '../data/types';
import { formatLongDate } from '../utils/format';

interface OrganoViewProps {
  organo: PlenoConfig | ComisionConfig;
  esPleno: boolean;
  sesiones: SesionIndexItem[];
  onBack: () => void;
  onOpenSesion: (slug: string, archivo: '1' | '2') => void;
}

export function OrganoView({
  organo,
  esPleno,
  sesiones,
  onBack,
  onOpenSesion,
}: OrganoViewProps) {
  return (
    <div className="container reading-container page-enter">
      <div className="clean-top-nav">
        <button type="button" className="text-nav-btn" onClick={onBack}>
          <ArrowLeft size={16} />
          <span>Volver a apartados</span>
        </button>

        <a
          href={organo.urlOficial}
          target="_blank"
          rel="noopener noreferrer"
          className="text-ext-link"
        >
          <span>leon.gob.mx</span>
          <ExternalLink size={13} />
        </a>
      </div>

      <header className="clean-organo-head">
        <img
          src={`./iconos/${organo.id}.svg`}
          alt=""
          className="clean-organo-icon"
          width={42}
          height={42}
        />
        <div>
          <span className="clean-kicker">
            {esPleno ? 'Pleno del H. Ayuntamiento' : 'Comisión Oficial'}
          </span>
          <h1>{organo.nombre}</h1>
          <p className="clean-subtitle">
            {sesiones.length === 0
              ? 'Sin sesiones cargadas todavía.'
              : `${sesiones.length} ${sesiones.length === 1 ? 'sesión disponible' : 'sesiones disponibles'}`}
          </p>
        </div>
      </header>

      {sesiones.length === 0 ? (
        <div className="clean-empty">
          <p>
            Aún no hay reportes registrados en <strong>{organo.nombreCorto}</strong>.
          </p>
          <p className="clean-empty-hint">
            Cuando quieras agregar una sesión, extrae su link de YouTube con:
          </p>
          <code className="clean-code">
            npm run extraer -- &quot;https://www.youtube.com/watch?v=VIDEO_ID&quot;
          </code>
        </div>
      ) : (
        <div className="clean-session-list">
          {sesiones.map((sesion) => (
            <article key={sesion.slug} className="clean-session-row">
              <div className="clean-session-meta">
                <span>{formatLongDate(sesion.fecha)}</span>
                <span className="meta-dot">·</span>
                <span>{sesion.tipoSesion}</span>
                <span className="meta-dot">·</span>
                <span>{sesion.duracionTexto}</span>
              </div>

              <h2 className="clean-session-title">
                <button
                  type="button"
                  className="clean-title-trigger"
                  onClick={() => onOpenSesion(sesion.slug, '2')}
                >
                  {sesion.titulo}
                </button>
              </h2>

              <div className="clean-session-actions">
                <button
                  type="button"
                  className="action-btn solid"
                  onClick={() => onOpenSesion(sesion.slug, '2')}
                >
                  <Sparkles size={15} />
                  <span>Asuntos importantes ({sesion.totalAsuntos})</span>
                </button>

                <button
                  type="button"
                  className="action-btn outline"
                  onClick={() => onOpenSesion(sesion.slug, '1')}
                >
                  <FileText size={15} />
                  <span>Resumen y transcripción</span>
                </button>

                <a
                  href={sesion.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="quiet-yt-link"
                >
                  <Play size={13} />
                  <span>YouTube</span>
                </a>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
