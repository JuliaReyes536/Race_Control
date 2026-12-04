import React, { useEffect, useState } from 'react';

// ==========================================
// INFORMACIÓN DE CADA ROL
// ==========================================

const roleInfo: Record<
  string,
  {
    title: string;
    description: string;
    action: string;
    page: string;
  }
> = {

  superadmin: {
    title: 'Control total de tus competencias.',
    description:
      'Supervisa las carreras, usuarios, operaciones y recursos del sistema.',
    action: 'Administrar carreras',
    page: 'Carreras'
  },

  organizador: {
    title: 'Cada evento cuenta.',
    description:
      'Organiza tus competencias, coordina al personal y supervisa los resultados.',
    action: 'Gestionar carreras',
    page: 'Carreras'
  },

  recepcion: {
    title: 'Todo comienza en recepción.',
    description:
      'Registra corredores, confirma su asistencia y realiza la entrega de dorsales.',
    action: 'Registrar corredores',
    page: 'Inscripciones'
  },

  cajero: {
    title: 'Control financiero de competencias.',
    description:
      'Administra los cobros, consulta los adeudos y supervisa los ingresos registrados.',
    action: 'Abrir caja',
    page: 'Caja'
  },

  juez: {
    title: 'Cada segundo cuenta.',
    description:
      'Controla el cronómetro, registra las vueltas y valida los resultados oficiales.',
    action: 'Abrir competencia',
    page: 'Competencia'
  }

};

// ==========================================
// COMPONENTE PRINCIPAL
// ==========================================

export function Dashboard({
  api,
  open,
  user
}: {
  api: any;
  open: (p: string) => void;
  user: any;
}) {

  // ==========================================
  // ESTADOS
  // ==========================================

  const [data, setData] = useState<any>(null);

  const [error, setError] = useState('');

  const [loading, setLoading] = useState(true);

  const [lastUpdate, setLastUpdate] = useState('');

  // ==========================================
  // PERMISOS
  // ==========================================

  const role = user.role;

  const validRoles = [
    'superadmin',
    'organizador',
    'recepcion',
    'cajero',
    'juez'
  ];

  const canView = validRoles.includes(role);

  const global = [
    'superadmin',
    'organizador'
  ].includes(role);

  const canFinancial = [
    'superadmin',
    'organizador',
    'cajero'
  ].includes(role);

  const info = roleInfo[role];

  // ==========================================
  // ACTUALIZAR INFORMACIÓN
  // ==========================================

  async function refresh() {

    if (!canView) return;

    setError('');

    setLoading(true);

    try {

      const result = await api('dashboard');

      setData(result);

      setLastUpdate(
        new Date().toLocaleTimeString('es-MX', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit'
        })
      );

    } catch (e: any) {

      setError(
        e.message ||
        'No se pudieron cargar los indicadores.'
      );

    } finally {

      setLoading(false);

    }

  }

  // ==========================================
  // ACTUALIZACIÓN AUTOMÁTICA
  // ==========================================

  useEffect(() => {

    if (!canView) return;

    refresh();

    const timer = setInterval(
      refresh,
      30000
    );

    return () => {

      clearInterval(timer);

    };

  }, [user.id, role]);

  // ==========================================
  // INFORMACIÓN DEL DASHBOARD
  // ==========================================

  const items = data?.items || [];

  const financial =
    canFinancial &&
    data?.financial === true;

  const operational =
    canView &&
    data?.operational === true;

  const sum = (key: string) =>

    items.reduce(

      (n: number, r: any) =>
        n + Number(r[key] || 0),

      0

    );

  // ==========================================
  // FORMATO MONETARIO
  // ==========================================

  const money = (n: number) =>

    new Intl.NumberFormat('es-MX', {

      style: 'currency',

      currency: 'MXN'

    }).format(n / 100);

  // ==========================================
  // INDICADORES GENERALES
  // ==========================================

  const totalRaces = items.length;

  const openRaces = items.filter(

    (r: any) =>
      r.status === 'abierta'

  ).length;

  const totalRunners = sum('runners');

  const totalPresent = sum('present');

  const totalPaid = sum('paid');

  // ==========================================
  // TARJETAS DE INDICADORES
  // ==========================================

  const indicators: {
    label: string;
    value: string | number;
    icon: string;
  }[] = [

    {
      label: global
        ? 'Carreras registradas'
        : 'Carreras asignadas',

      value: totalRaces,

      icon: '⚑'
    },

    {
      label: 'Inscripciones abiertas',

      value: openRaces,

      icon: '◷'
    }

  ];

  if (operational) {

    indicators.push(

      {
        label: 'Corredores inscritos',

        value: totalRunners,

        icon: '♙'
      },

      {
        label: 'Asistencias confirmadas',

        value: totalPresent,

        icon: '✓'
      }

    );

  }

  if (financial) {

    indicators.push({

      label: 'Recaudación',

      value: money(totalPaid),

      icon: '$'

    });

  }

  // ==========================================
  // ACCESO RESTRINGIDO
  // ==========================================

  if (!canView || !info) {

    return (

      <div className="pro-dashboard">

        <article className="panel">

          <h2>

            Acceso restringido

          </h2>

          <p>

            Tu cuenta no tiene permisos para
            acceder al panel principal.

          </p>

        </article>

      </div>

    );

  }

  // ==========================================
  // INTERFAZ PRINCIPAL
  // ==========================================

  return (

    <div className="pro-dashboard">

      {/* ======================================
          ENCABEZADO PERSONALIZADO
      ====================================== */}

      <section className="pro-hero">

        <div>

          <small>

            UTXJ / CENTRO DE OPERACIONES

          </small>

          <h2>

            {info.title}

          </h2>

          <p>

            {info.description}

          </p>

          <button

            onClick={() =>
              open(info.page)
            }

          >

            {info.action} →

          </button>

        </div>

        <div
          className="pro-hero-mark"
          aria-hidden="true"
        >

          01

          <span>

            RACE CONTROL

          </span>

        </div>

      </section>

      {/* ======================================
          MENSAJES DE ERROR
      ====================================== */}

      {error && (

        <p
          className="error"
          role="alert"
        >

          {error}

          {' '}

          <button
            onClick={refresh}
            disabled={loading}
          >

            Reintentar

          </button>

        </p>

      )}

      {/* ======================================
          ESTADO DE CARGA
      ====================================== */}

      {!data && !error && loading && (

        <p>

          Cargando indicadores…

        </p>

      )}

      {data && (

        <>

          {/* ==================================
              RESUMEN OPERATIVO
          ================================== */}

          <div className="pro-section">

            <h2>

              Resumen operativo

            </h2>

            <button
              className="pro-refresh"
              onClick={refresh}
              disabled={loading}
            >

              {loading

                ? 'Actualizando…'

                : '↻ Actualizar'}

            </button>

          </div>

          {lastUpdate && (

            <small>

              Última actualización: {lastUpdate}

              {' · '}

              Actualización automática cada 30 segundos

            </small>

          )}

          {/* ==================================
              INDICADORES
          ================================== */}

          <div className="pro-kpis">

            {indicators.map(indicator => (

              <article key={indicator.label}>

                <span
                  className="pro-kpi-icon"
                  aria-hidden="true"
                >

                  {indicator.icon}

                </span>

                <small>

                  {indicator.label}

                </small>

                <strong>

                  {indicator.value}

                </strong>

              </article>

            ))}

          </div>

          {/* ==================================
              COMPETENCIAS DISPONIBLES
          ================================== */}

          <div className="pro-section">

            <h2>

              {global

                ? 'Competencias registradas'

                : 'Mis competencias asignadas'}

            </h2>

            <span className="badge">

              {items.length} eventos

            </span>

          </div>

          {/* ==================================
              TARJETAS DE CARRERAS
          ================================== */}

          <div className="pro-races">

            {items.map((r: any) => (

              <article key={r.id}>

                <div className="pro-race-top">

                  <span className="badge">

                    {r.status}

                  </span>

                  <small>

                    {r.date || 'Fecha por definir'}

                  </small>

                </div>

                <h3>

                  {r.name}

                </h3>

                <p>

                  {r.place}

                </p>

                {/* ============================
                    CONTROL DE ASISTENCIA
                ============================ */}

                {operational && (

                  <>

                    <div className="pro-progress-label">

                      <span>

                        Asistencia

                      </span>

                      <b>

                        {Number(r.present || 0)}

                        /

                        {Number(r.runners || 0)}

                      </b>

                    </div>

                    <progress

                      aria-label={`Asistencia de ${r.name}`}

                      max={Math.max(
                        1,
                        Number(r.runners || 0)
                      )}

                      value={Number(
                        r.present || 0
                      )}

                    />

                    <small>

                      {Number(r.runners || 0) > 0

                        ? Math.round(

                            (
                              Number(r.present || 0) /
                              Number(r.runners)
                            ) * 100

                          )

                        : 0

                      }% de asistencia confirmada

                    </small>

                  </>

                )}

                {/* ============================
                    INFORMACIÓN FINANCIERA
                ============================ */}

                {financial && (

                  <p>

                    Recaudación:

                    {' '}

                    <b>

                      {money(Number(r.paid || 0))}

                    </b>

                  </p>

                )}

              </article>

            ))}

          </div>

          {/* ==================================
              SIN CARRERAS DISPONIBLES
          ================================== */}

          {!items.length && (

            <article className="race-empty">

              <div className="race-empty-icon">

                <svg
                  width="32"
                  height="32"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >

                  <path d="M5 21V3" />

                  <path d="M5 4c5-5 9 5 15 0v11c-6 5-10-5-15 0" />

                </svg>

              </div>

              <h2>

                No hay carreras disponibles

              </h2>

              <p>

                {global

                  ? 'Todavía no existen competencias registradas. Crea una carrera para comenzar.'

                  : 'Actualmente no tienes competencias asignadas. Contacta con el organizador o administrador.'}

              </p>

              {global ? (

                <button

                  onClick={() =>
                    open('Carreras')
                  }

                >

                  Gestionar carreras

                </button>

              ) : (

                <button
                  onClick={refresh}
                  disabled={loading}
                >

                  Actualizar asignaciones

                </button>

              )}

            </article>

          )}

        </>

      )}

    </div>

  );

}