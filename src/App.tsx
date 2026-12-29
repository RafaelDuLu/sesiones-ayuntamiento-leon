import { useCallback, useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import type { ComisionesCatalog, IndexPayload, SesionCompleta } from './data/types';
import { OrganoView } from './components/OrganoView';
import { SessionView } from './components/SessionView';

type RouteState =
  | { view: 'home' }
  | { view: 'organo'; organoId: string }
  | { view: 'sesion'; slug: string; archivo: '1' | '2' };

function parseHashRoute(): RouteState {
  const raw = window.location.hash.replace(/^#/, '') || '/';
  const [pathPart, queryPart = ''] = raw.split('?');
  const params = new URLSearchParams(queryPart);

  const organoMatch = pathPart.match(/^\/organo\/([^/]+)$/);
  if (organoMatch) {
    return { view: 'organo', organoId: decodeURIComponent(organoMatch[1]) };
  }
  const sesionMatch = pathPart.match(/^\/sesion\/([^/]+)$/);
  if (sesionMatch) {
    const archivo = params.get('archivo') === '1' ? '1' : '2';
    return { view: 'sesion', slug: decodeURIComponent(sesionMatch[1]), archivo };
  }
  return { view: 'home' };
}

function writeHashRoute(route: RouteState) {
  let target = '#/';
  if (route.view === 'organo') {
    target = `#/organo/${encodeURIComponent(route.organoId)}`;
  } else if (route.view === 'sesion') {
    target = `#/sesion/${encodeURIComponent(route.slug)}?archivo=${route.archivo}`;
  }
  if (window.location.hash !== target) {
    window.location.hash = target;
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

export default function App() {
  const [catalog, setCatalog] = useState<ComisionesCatalog | null>(null);
  const [indexData, setIndexData] = useState<IndexPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [route, setRoute] = useState<RouteState>(() => parseHashRoute());
  const [sesionCache, setSesionCache] = useState<Record<string, SesionCompleta>>({});
  const [loadingSesion, setLoadingSesion] = useState(false);

  useEffect(() => {
    const onHashChange = () => setRoute(parseHashRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('./data/comisiones.json').then((r) => {
        if (!r.ok) throw new Error('No se pudo cargar el catálogo oficial de comisiones.');
        return r.json();
      }),
      fetch('./data/index.json').then((r) => {
        if (!r.ok) throw new Error('No se pudo cargar el índice de sesiones.');
        return r.json();
      }),
    ])
      .then(([cat, idx]) => {
        if (!active) return;
        setCatalog(cat);
        setIndexData(idx);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (route.view !== 'sesion') return;
    if (sesionCache[route.slug]) return;

    let active = true;
    setLoadingSesion(true);
    fetch(`./data/sesiones/${encodeURIComponent(route.slug)}.json`)
      .then((r) => {
        if (!r.ok) throw new Error('No se encontró el archivo de la sesión solicitada.');
        return r.json();
      })
      .then((data: SesionCompleta) => {
        if (!active) return;
        setSesionCache((prev) => ({ ...prev, [route.slug]: data }));
        setLoadingSesion(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message);
        setLoadingSesion(false);
      });

    return () => {
      active = false;
    };
  }, [route, sesionCache]);

  const navigate = useCallback((next: RouteState) => {
    setRoute(next);
    writeHashRoute(next);
  }, []);

  if (error) {
    return (
      <div className="container loading-box">
        <h2>Error al cargar la plataforma</h2>
        <p>{error}</p>
      </div>
    );
  }

  if (!catalog || !indexData) {
    return (
      <div className="container loading-box">
        <p>Cargando sesiones y comisiones del H. Ayuntamiento de León…</p>
      </div>
    );
  }

  const leftComisiones = catalog.comisiones.slice(0, 9);
  const rightComisiones = catalog.comisiones.slice(9, 18);

  const activeOrgano =
    route.view === 'organo'
      ? route.organoId === 'pleno'
        ? catalog.pleno
        : catalog.comisiones.find((c) => c.id === route.organoId) ?? catalog.pleno
      : null;

  const activeOrganoSesiones =
    route.view === 'organo'
      ? indexData.sesiones.filter((s) => s.comisionesIds.includes(route.organoId))
      : [];

  return (
    <div className={`app-shell ${route.view === 'home' ? 'is-home' : ''}`}>
      <header className="institutional-top-header">
        <div className="container header-logos-bar">
          <button
            type="button"
            className="header-logo-btn"
            onClick={() => navigate({ view: 'home' })}
            aria-label="Ir al inicio"
          >
            <img
              src="./img/logo-nucleo-white.png"
              alt="Núcleo de Inteligencia"
              className="header-logo-nucleo"
            />
          </button>

          <button
            type="button"
            className="header-logo-btn"
            onClick={() => navigate({ view: 'home' })}
            aria-label="IMPLAN León"
          >
            <img
              src="./img/logo-implan-white.png"
              alt="IMPLAN León · Instituto Municipal de Planeación"
              className="header-logo-implan"
            />
          </button>
        </div>
      </header>

      <main className="main-content">
        {/* MENÚ PRINCIPAL LIMPIO: SOLO APARTADOS CON SUS IMÁGENES (FORMATO AYUNTAMIENTO) */}
        {route.view === 'home' && (
          <div className="container home-directory page-enter">
            {/* APARTADO SUPERIOR: SESIONES DEL H. AYUNTAMIENTO */}
            <section className="ayto-section" aria-labelledby="pleno-heading">
              <h1 id="pleno-heading" className="ayto-section-title">
                <strong>SESIONES DEL</strong> H. AYUNTAMIENTO
              </h1>

              <button
                type="button"
                className="ayto-pleno-item"
                onClick={() => navigate({ view: 'organo', organoId: 'pleno' })}
              >
                <img
                  src="./iconos/pleno.svg"
                  alt=""
                  className="ayto-pleno-icon"
                  width={42}
                  height={42}
                />
                <span className="ayto-pleno-name">{catalog.pleno.nombre}</span>
                {(indexData.statsPorOrgano.pleno?.totalSesiones ?? 0) > 0 && (
                  <span
                    className="ayto-count"
                    aria-label={`${indexData.statsPorOrgano.pleno.totalSesiones} sesiones`}
                  >
                    {indexData.statsPorOrgano.pleno.totalSesiones}
                  </span>
                )}
                <ChevronRight size={20} className="ayto-chevron" />
              </button>
            </section>

            {/* APARTADO PRINCIPAL: SESIONES DE LAS COMISIONES (I A XVIII EN 2 COLUMNAS) */}
            <section className="ayto-section" aria-labelledby="comisiones-heading">
              <h2 id="comisiones-heading" className="ayto-section-title">
                <strong>SESIONES DE LAS</strong> COMISIONES
              </h2>

              <div className="ayto-comisiones-columns">
                <div className="ayto-comisiones-col">
                  {leftComisiones.map((comision) => {
                    const count = indexData.statsPorOrgano[comision.id]?.totalSesiones ?? 0;
                    return (
                      <button
                        key={comision.id}
                        type="button"
                        className="ayto-comision-item"
                        onClick={() => navigate({ view: 'organo', organoId: comision.id })}
                      >
                        <img
                          src={`./iconos/${comision.id}.svg`}
                          alt=""
                          className="ayto-comision-icon"
                          width={34}
                          height={34}
                        />
                        <span className="ayto-comision-name">{comision.nombre}</span>
                        {count > 0 && (
                          <span className="ayto-count" aria-label={`${count} sesiones`}>
                            {count}
                          </span>
                        )}
                        <ChevronRight size={17} className="ayto-chevron" />
                      </button>
                    );
                  })}
                </div>

                <div className="ayto-comisiones-col">
                  {rightComisiones.map((comision) => {
                    const count = indexData.statsPorOrgano[comision.id]?.totalSesiones ?? 0;
                    return (
                      <button
                        key={comision.id}
                        type="button"
                        className="ayto-comision-item"
                        onClick={() => navigate({ view: 'organo', organoId: comision.id })}
                      >
                        <img
                          src={`./iconos/${comision.id}.svg`}
                          alt=""
                          className="ayto-comision-icon"
                          width={34}
                          height={34}
                        />
                        <span className="ayto-comision-name">{comision.nombre}</span>
                        {count > 0 && (
                          <span className="ayto-count" aria-label={`${count} sesiones`}>
                            {count}
                          </span>
                        )}
                        <ChevronRight size={17} className="ayto-chevron" />
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>
        )}

        {/* VISTA 2: LISTADO DE SESIONES Y ARCHIVOS DEL APARTADO SELECCIONADO */}
        {route.view === 'organo' && activeOrgano && (
          <OrganoView
            organo={activeOrgano}
            esPleno={route.organoId === 'pleno'}
            sesiones={activeOrganoSesiones}
            onBack={() => navigate({ view: 'home' })}
            onOpenSesion={(slug, archivo) => navigate({ view: 'sesion', slug, archivo })}
          />
        )}

        {/* VISTA 3: LECTOR DE LOS 2 ARCHIVOS DE UNA SESIÓN */}
        {route.view === 'sesion' && (
          <>
            {loadingSesion || !sesionCache[route.slug] ? (
              <div className="container loading-box">
                <p>Cargando archivos de la sesión…</p>
              </div>
            ) : (
              <SessionView
                sesion={sesionCache[route.slug]}
                catalog={catalog}
                archivoActivo={route.archivo}
                onChangeArchivo={(archivo) =>
                  navigate({ view: 'sesion', slug: route.slug, archivo })
                }
                onBackToOrgano={(organoId) => navigate({ view: 'organo', organoId })}
                onGoHome={() => navigate({ view: 'home' })}
              />
            )}
          </>
        )}
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <div>
            <strong>IMPLAN León · Núcleo de Inteligencia</strong>
            <p>
              Seguimiento de sesiones públicas del H. Ayuntamiento de León con base en el canal oficial{' '}
              <a
                href={catalog.canalYouTube.streamsUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Secretaría del Ayuntamiento León
              </a>{' '}
              y{' '}
              <a href={catalog.fuenteOficial} target="_blank" rel="noopener noreferrer">
                leon.gob.mx
              </a>
              .
            </p>
          </div>
          <div className="footer-right">
            <span>Para efectos jurídicos consúltese el acta oficial aprobada.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
