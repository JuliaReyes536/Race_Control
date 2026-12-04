import React, {
  useEffect,
  useRef,
  useState
} from 'react';

export function Awards({
  api,
  user
}: {
  api: any;
  user: any;
}) {

  // ==========================================
  // ESTADOS DEL COMPONENTE
  // ==========================================

  const [races, R] = useState<any[]>([]);
  const [id, I] = useState('');
  const [data, D] = useState<any>(null);
  const [error, E] = useState('');
  const [notice, N] = useState('');
  const [busy, B] = useState(false);
  const [modal, M] = useState<any>(null);
  const [logo, L] = useState('');

  const dialog = useRef<HTMLDialogElement>(null);

  // ==========================================
  // PERMISOS DE USUARIO
  // ==========================================

  const role = user.role;

  const isSuperadmin = role === 'superadmin';

  const admin = [
    'superadmin',
    'organizador'
  ].includes(role);

  const deliver = [
    'superadmin',
    'organizador'
  ].includes(role);

  const judge = [
    'superadmin',
    'juez'
  ].includes(role);

  const canPreview = [
    'superadmin',
    'organizador',
    'juez'
  ].includes(role);

  const canView = [
    'superadmin',
    'organizador',
    'recepcion',
    'juez'
  ].includes(role);

  // ==========================================
  // FORMATO MONETARIO
  // ==========================================

  const money = (n: number) =>
    new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN'
    }).format(n / 100);

  // ==========================================
  // CARGAR CARRERAS
  // ==========================================

  useEffect(() => {

    if (!canView) return;

    let active = true;

    api('races')

      .then((r: any[]) => {

        if (!active) return;

        R(r);

        I(String(r[0]?.id || ''));

      })

      .catch((e: any) => {

        if (active) E(e.message);

      });

    return () => {
      active = false;
    };

  }, [canView]);

  // ==========================================
  // CARGAR PREMIACIÓN
  // ==========================================

  useEffect(() => {

    D(null);
    E('');
    N('');

    if (!id || !canView) return;

    let active = true;

    api(`races/${id}/awards`)

      .then((d: any) => {

        if (active) D(d);

      })

      .catch((e: any) => {

        if (active) E(e.message);

      });

    return () => {
      active = false;
    };

  }, [id, canView]);

  // ==========================================
  // CONTROL DE VENTANAS MODALES
  // ==========================================

  useEffect(() => {

    const currentDialog = dialog.current;

    if (modal && currentDialog && !currentDialog.open) {

      currentDialog.showModal();

    }

    return () => {

      if (currentDialog?.open) {

        currentDialog.close();

      }

    };

  }, [modal]);

  // ==========================================
  // VALIDAR PERMISOS DE OPERACIÓN
  // ==========================================

  function canOperate(type: string) {

    if (!data || !canView) return false;

    if (
      ['sponsor', 'award', 'delete'].includes(type)
    ) {

      return admin && !data.validated;

    }

    if (type === 'validate') {

      return (
        judge &&
        data.ready &&
        !data.validated
      );

    }

    if (type === 'deliver') {

      return deliver && data.validated;

    }

    return false;

  }

  // ==========================================
  // ABRIR MODAL
  // ==========================================

  const open = (
    type: string,
    row: any = {}
  ) => {

    if (busy || !canOperate(type)) {

      E('No tienes permiso para realizar esta operación.');

      return;

    }

    if (
      type === 'deliver' &&
      (!row.winner || row.delivered_at)
    ) {

      E('Este premio no está disponible para entrega.');

      return;

    }

    E('');
    N('');

    L(row.logo || '');

    M({
      type,
      row
    });

  };

  // ==========================================
  // CERRAR MODAL
  // ==========================================

  const close = () => {

    if (busy) return;

    dialog.current?.close();

    M(null);

    E('');

    L('');

  };

  // ==========================================
  // EJECUTAR OPERACIONES
  // ==========================================

  async function run(
    path: string,
    method = 'POST',
    body: any = {},
    successMessage = 'Operación completada correctamente'
  ) {

    if (busy || !id || !modal) return;

    if (!canOperate(modal.type)) {

      E('No tienes permiso para realizar esta operación.');

      return;

    }

    B(true);

    E('');

    N('');

    try {

      await api(
        `races/${id}/${path}`,
        method,
        body
      );

      const updated = await api(
        `races/${id}/awards`
      );

      D(updated);

      dialog.current?.close();

      M(null);

      L('');

      N(successMessage);

    } catch (e: any) {

      E(
        e.message ||
        'No se pudo completar la operación.'
      );

    } finally {

      B(false);

    }

  }

  // ==========================================
  // PROCESAR LOGOTIPO
  // ==========================================

  async function image(file?: File) {

    if (!file || !admin || busy) return;

    if (
      ![
        'image/jpeg',
        'image/png',
        'image/webp'
      ].includes(file.type) ||
      file.size > 10 * 1024 * 1024
    ) {

      E(
        'Selecciona JPG, PNG o WEBP de hasta 10 MB'
      );

      return;

    }

    B(true);

    E('');

    let bitmap: ImageBitmap | null = null;

    try {

      bitmap = await createImageBitmap(file);

      const scale = Math.min(
        1,
        500 / Math.max(
          bitmap.width,
          bitmap.height
        )
      );

      const c = document.createElement('canvas');

      c.width = Math.max(
        1,
        Math.round(bitmap.width * scale)
      );

      c.height = Math.max(
        1,
        Math.round(bitmap.height * scale)
      );

      const ctx = c.getContext('2d');

      if (!ctx) {

        throw Error(
          'No se pudo procesar el logotipo'
        );

      }

      ctx.drawImage(
        bitmap,
        0,
        0,
        c.width,
        c.height
      );

      const value = c.toDataURL(
        'image/webp',
        0.8
      );

      if (value.length > 800000) {

        throw Error('Logo demasiado grande');

      }

      L(value);

      E('');

    } catch (e: any) {

      E(
        e.message ||
        'No se pudo cargar el logotipo'
      );

    } finally {

      bitmap?.close();

      B(false);

    }

  }

  // ==========================================
  // INFORMACIÓN DE PREMIACIÓN
  // ==========================================

  const rows = data?.rows || [];

  const sponsors = data?.sponsors || [];

  const preview = data?.preview || [];

  const totalValue = rows.reduce(
    (n: number, a: any) =>
      n + Number(a.value || 0),
    0
  );

  const deliveredCount = rows.filter(
    (a: any) => a.delivered_at
  ).length;

  const pendingCount = rows.filter(
    (a: any) => !a.delivered_at
  ).length;

  const modalTitles: Record<string, string> = {
    sponsor: 'Patrocinador',
    award: 'Configurar premio',
    deliver: 'Confirmar entrega',
    delete: 'Eliminar premio',
    validate: 'Validar resultados'
  };

  // ==========================================
  // ENVIAR FORMULARIOS
  // ==========================================

  function submitModal(
    e: React.FormEvent<HTMLFormElement>
  ) {

    e.preventDefault();

    if (
      !modal ||
      busy ||
      !canOperate(modal.type)
    ) {
      return;
    }

    const b: any = Object.fromEntries(
      new FormData(e.currentTarget)
    );

    const a = modal.row;

    switch (modal.type) {

      case 'sponsor':

        run(
          'award-sponsors',
          'POST',
          {
            ...b,
            id: a.id,
            logo
          },
          a.id
            ? 'Patrocinador actualizado correctamente'
            : 'Patrocinador registrado correctamente'
        );

        break;

      case 'award':

        run(
          'awards',
          'POST',
          {
            ...b,
            id: a.id
          },
          a.id
            ? 'Premio actualizado correctamente'
            : 'Premio registrado correctamente'
        );

        break;

      case 'deliver':

        if (!a.winner || a.delivered_at) {

          E('Este premio no está disponible para entrega.');

          return;

        }

        run(
          `awards/${a.id}/deliver`,
          'POST',
          b,
          'Entrega del premio confirmada correctamente'
        );

        break;

      case 'delete':

        run(
          `awards/${a.id}`,
          'DELETE',
          {},
          'Premio eliminado correctamente'
        );

        break;

      case 'validate':

        run(
          'awards/validate',
          'POST',
          {},
          'Resultados oficiales validados correctamente'
        );

        break;

      default:

        E('Operación no reconocida');

    }

  }

  // ==========================================
  // ACCESO RESTRINGIDO
  // ==========================================

  if (!canView) {

    return (

      <section className="awards-page">

        <article className="panel">

          <h2>Acceso restringido</h2>

          <p>
            No tienes permisos para acceder
            al módulo de premiación.
          </p>

        </article>

      </section>

    );

  }

  // ==========================================
  // INTERFAZ PRINCIPAL
  // ==========================================

  return (

    <section className="awards-page">

      {/* ======================================
          ENCABEZADO Y SELECTOR DE CARRERA
      ====================================== */}

      <div className="panel">

        <span className="eyebrow">

          GESTIÓN DE RECONOCIMIENTOS

        </span>

        <h2>

          Premios y patrocinadores

        </h2>

        {admin && (

          <p>

            Administra los patrocinadores oficiales,
            configura los premios y confirma
            su entrega a los ganadores.

          </p>

        )}

        {role === 'juez' && (

          <p>

            Consulta la clasificación y valida
            los resultados oficiales de la competencia.

          </p>

        )}

        {role === 'recepcion' && (

          <p>

            Consulta los premios, patrocinadores
            y ganadores de las carreras asignadas.

          </p>

        )}

        <label>

          Carrera

          <select
            value={id}
            disabled={busy || !!modal}

            onChange={e =>
              I(e.target.value)
            }
          >

            {races.length === 0 && (

              <option value="">

                Sin carreras disponibles

              </option>

            )}

            {races.map(r => (

              <option
                key={r.id}
                value={r.id}
              >

                {r.name}

              </option>

            ))}

          </select>

        </label>

      </div>

      {/* ======================================
          MENSAJES DEL SISTEMA
      ====================================== */}

      {!modal && error && (

        <p
          className="error"
          role="alert"
        >

          {error}

        </p>

      )}

      {notice && (

        <p
          className="notice"
          role="status"
        >

          {notice}

        </p>

      )}

      {!id && !error && (

        <article className="panel">

          <h2>

            No hay carreras disponibles

          </h2>

          <p>

            {admin

              ? 'Crea una carrera para configurar su premiación.'

              : 'No tienes carreras asignadas. Contacta con el administrador.'}

          </p>

        </article>

      )}

      {id && !data && !error && (

        <p>

          Cargando premiación…

        </p>

      )}

      {data && (

        <>

          {/* ==================================
              INDICADORES DE PREMIACIÓN
          ================================== */}

          <div className="pro-kpis">

            <article>

              <small>Premios</small>

              <strong>
                {rows.length}
              </strong>

            </article>

            <article>

              <small>Patrocinadores</small>

              <strong>
                {sponsors.length}
              </strong>

            </article>

            <article>

              <small>Valor total</small>

              <strong>
                {money(totalValue)}
              </strong>

            </article>

            <article>

              <small>Entregados</small>

              <strong>
                {deliveredCount}
              </strong>

            </article>

            <article>

              <small>Pendientes</small>

              <strong>
                {pendingCount}
              </strong>

            </article>

          </div>

          {/* ==================================
              PATROCINADORES OFICIALES
          ================================== */}

          <div className="pro-section">

            <h2>

              Patrocinadores oficiales

            </h2>

            {admin && !data.validated && (

              <button
                disabled={busy}

                onClick={() =>
                  open('sponsor')
                }
              >

                + Patrocinador

              </button>

            )}

          </div>

          <div className="pro-races">

            {sponsors.map((s: any) => (

              <article key={s.id}>

                {s.logo && (

                  <img
                    className="award-logo"
                    src={s.logo}
                    alt={`Logo de ${s.name}`}
                  />

                )}

                <h3>

                  {s.name}

                </h3>

                {admin && (

                  <>

                    {s.representative && (

                      <p>

                        Representante: {s.representative}

                      </p>

                    )}

                    {s.phone && (

                      <p>

                        Teléfono: {s.phone}

                      </p>

                    )}

                    {s.email && (

                      <p>

                        Correo: {s.email}

                      </p>

                    )}

                  </>

                )}

                {admin && !data.validated && (

                  <button
                    disabled={busy}

                    onClick={() =>
                      open('sponsor', s)
                    }
                  >

                    Editar

                  </button>

                )}

              </article>

            ))}

          </div>

          {!sponsors.length && (

            <p>

              Sin patrocinadores registrados.

            </p>

          )}

          {/* ==================================
              PREMIOS POR POSICIÓN
          ================================== */}

          <div className="pro-section">

            <h2>

              Premios por posición

            </h2>

            {admin && !data.validated && (

              <button

                disabled={
                  busy ||
                  !sponsors.length
                }

                title={
                  !sponsors.length

                    ? 'Registra primero un patrocinador'

                    : 'Configurar nuevo premio'
                }

                onClick={() =>
                  open('award')
                }
              >

                + Premio

              </button>

            )}

          </div>

          {/* ==================================
              ESTADO DE LOS RESULTADOS
          ================================== */}

          <p>

            {data.validated

              ? 'Resultados oficiales validados.'

              : data.ready

                ? 'Competencia finalizada; pendiente de validación.'

                : 'Los ganadores se asignarán al finalizar el cronómetro.'}

          </p>

          {data.validated && (

            <p className="notice">

              La configuración de premios y
              patrocinadores está bloqueada porque
              los resultados ya fueron validados.

            </p>

          )}

          {/* ==================================
              CLASIFICACIÓN PRELIMINAR
          ================================== */}

          {canPreview &&
            data.ready &&
            !data.validated && (

            <>

              <article>

                <h3>

                  Clasificación preliminar

                </h3>

                {preview.length === 0 && (

                  <p>

                    No hay corredores finalistas
                    disponibles.

                  </p>

                )}

                {preview.map(
                  (w: any, i: number) => (

                    <p key={w.id}>

                      {i + 1}. {w.name}

                      {' · '}

                      Dorsal {w.bib}

                      {' · '}

                      {(w.time / 1000).toFixed(2)} s

                    </p>

                  )
                )}

              </article>

              {/* ==============================
                  VALIDACIÓN OFICIAL
              ============================== */}

              {judge && (

                <button

                  disabled={
                    busy ||
                    !preview.length ||
                    !rows.length
                  }

                  onClick={() =>
                    open('validate')
                  }
                >

                  Validar resultados oficiales

                </button>

              )}

              {role === 'organizador' && (

                <p className="notice">

                  El juez asignado debe validar
                  los resultados antes de realizar
                  la entrega de premios.

                </p>

              )}

            </>

          )}

          {/* ==================================
              TABLA DE PREMIACIÓN
          ================================== */}

          <div className="table">

            <table>

              <thead>

                <tr>

                  <th>Lugar</th>

                  <th>Premio</th>

                  <th>Otorgado por</th>

                  <th>Ganador</th>

                  <th>Entrega</th>

                  {admin && (

                    <th>Acciones</th>

                  )}

                </tr>

              </thead>

              <tbody>

                {rows.map((a: any) => (

                  <tr key={a.id}>

                    <td>

                      {a.position}.º

                    </td>

                    <td>

                      {a.name}

                      <small>

                        {a.kind}

                        {' · '}

                        {money(a.value)}

                      </small>

                    </td>

                    <td>

                      {a.sponsor_name}

                    </td>

                    <td>

                      {a.winner_name || 'Por definir'}

                    </td>

                    <td>

                      {a.delivered_at ? (

                        <>

                          <span className="race-status paid">

                            Entregado

                          </span>

                          {admin && a.delivered_name && (

                            <small>

                              Entregó: {a.delivered_name}

                            </small>

                          )}

                          <small>

                            {a.delivered_at} UTC

                          </small>

                        </>

                      ) : (

                        <span className="race-status pending">

                          Pendiente

                        </span>

                      )}

                    </td>

                    {admin && (

                      <td>

                        {/* EDITAR Y ELIMINAR */}

                        {!data.validated && (

                          <>

                            <button
                              disabled={busy}

                              onClick={() =>
                                open('award', a)
                              }
                            >

                              Editar

                            </button>

                            {' '}

                            <button
                              className="btn-delete-runner"
                              disabled={busy}

                              onClick={() =>
                                open('delete', a)
                              }
                            >

                              Eliminar

                            </button>

                          </>

                        )}

                        {/* CONFIRMAR ENTREGA */}

                        {deliver &&
                          data.validated &&
                          a.winner &&
                          !a.delivered_at && (

                          <button
                            disabled={busy}

                            onClick={() =>
                              open('deliver', a)
                            }
                          >

                            Confirmar entrega

                          </button>

                        )}

                        {data.validated &&
                          a.delivered_at && (

                          <span>

                            Entrega registrada

                          </span>

                        )}

                        {data.validated &&
                          !a.winner && (

                          <span>

                            Sin ganador

                          </span>

                        )}

                      </td>

                    )}

                  </tr>

                ))}

                {!rows.length && (

                  <tr>

                    <td
                      colSpan={admin ? 6 : 5}

                      style={{
                        textAlign: 'center',
                        padding: '30px'
                      }}
                    >

                      Sin premios registrados.

                    </td>

                  </tr>

                )}

              </tbody>

            </table>

          </div>

        </>

      )}

      {/* ======================================
          VENTANA MODAL
      ====================================== */}

      {modal && (

        <dialog
          ref={dialog}
          className="race-confirm award-dialog"
          aria-labelledby="award-dialog-title"

          onCancel={e => {

            e.preventDefault();

            close();

          }}
        >

          <form
            className="race-confirm-body"
            onSubmit={submitModal}
          >

            <button
              type="button"
              className="race-confirm-close"
              onClick={close}
              disabled={busy}
              aria-label="Cerrar ventana"
            >

              ×

            </button>

            <h2 id="award-dialog-title">

              {modalTitles[modal.type]}

            </h2>

            {/* ==================================
                REGISTRAR PATROCINADOR
            ================================== */}

            {modal.type === 'sponsor' &&
              admin && (

              <>

                <label>

                  Nombre del patrocinador

                  <input
                    name="name"
                    required
                    maxLength={120}
                    defaultValue={modal.row.name}
                  />

                </label>

                <label>

                  Representante

                  <input
                    name="representative"
                    maxLength={120}

                    defaultValue={
                      modal.row.representative
                    }
                  />

                </label>

                <label>

                  Teléfono

                  <input
                    name="phone"
                    type="tel"
                    maxLength={40}

                    defaultValue={
                      modal.row.phone
                    }
                  />

                </label>

                <label>

                  Correo electrónico

                  <input
                    name="email"
                    type="email"
                    maxLength={254}

                    defaultValue={
                      modal.row.email
                    }
                  />

                </label>

                <label>

                  Logo del patrocinador

                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={busy}

                    onChange={e =>
                      image(e.target.files?.[0])
                    }
                  />

                </label>

                <small>

                  JPG, PNG o WEBP · Máximo 10 MB.

                </small>

                {logo && (

                  <>

                    <img
                      className="award-logo"
                      src={logo}
                      alt="Vista previa del logotipo"
                    />

                    <button
                      type="button"
                      disabled={busy}

                      onClick={() =>
                        L('')
                      }
                    >

                      Quitar logo

                    </button>

                  </>

                )}

              </>

            )}

            {/* ==================================
                CONFIGURAR PREMIO
            ================================== */}

            {modal.type === 'award' &&
              admin && (

              <>

                <label>

                  Posición

                  <input
                    name="position"
                    type="number"
                    min="1"
                    max="1000"
                    required

                    defaultValue={
                      modal.row.position || 1
                    }
                  />

                </label>

                <label>

                  Descripción del premio

                  <input
                    name="name"
                    maxLength={120}
                    required

                    defaultValue={
                      modal.row.name
                    }
                  />

                </label>

                <label>

                  Tipo de premio

                  <select
                    name="kind"

                    defaultValue={
                      modal.row.kind || 'Dinero'
                    }
                  >

                    {[
                      'Dinero',
                      'Trofeo',
                      'Medalla',
                      'Producto',
                      'Reconocimiento',
                      'Otro'
                    ].map(k => (

                      <option
                        key={k}
                        value={k}
                      >

                        {k}

                      </option>

                    ))}

                  </select>

                </label>

                <label>

                  Valor del premio (MXN)

                  <input
                    name="value"
                    type="number"
                    min="0"
                    max="1000000"
                    step=".01"
                    required

                    defaultValue={
                      (modal.row.value || 0) / 100
                    }
                  />

                </label>

                <label>

                  Otorgado por

                  <select
                    name="sponsor"
                    required

                    defaultValue={
                      modal.row.sponsor || ''
                    }
                  >

                    <option value="">

                      Seleccionar patrocinador

                    </option>

                    {sponsors.map((s: any) => (

                      <option
                        key={s.id}
                        value={s.id}
                      >

                        {s.name}

                      </option>

                    ))}

                  </select>

                </label>

              </>

            )}

            {/* ==================================
                CONFIRMAR ENTREGA
            ================================== */}

            {modal.type === 'deliver' &&
              deliver && (

              <>

                <p>

                  Confirma que el premio fue
                  entregado físicamente al ganador.

                </p>

                <article className="panel">

                  <p>

                    <strong>Ganador:</strong>

                    {' '}

                    {modal.row.winner_name}

                  </p>

                  <p>

                    <strong>Posición:</strong>

                    {' '}

                    {modal.row.position}.º

                  </p>

                  <p>

                    <strong>Premio:</strong>

                    {' '}

                    {modal.row.name}

                  </p>

                  <p>

                    <strong>Patrocinador:</strong>

                    {' '}

                    {modal.row.sponsor_name}

                  </p>

                </article>

                <label>

                  Persona que entrega físicamente

                  <input
                    name="delivered_name"
                    required
                    maxLength={120}
                    defaultValue={user.name}
                  />

                </label>

                <small>

                  La confirmación quedará registrada
                  bajo la cuenta del usuario autorizado.

                </small>

              </>

            )}

            {/* ==================================
                ELIMINAR PREMIO
            ================================== */}

            {modal.type === 'delete' &&
              admin && (

              <>

                <p>

                  ¿Estás seguro de eliminar
                  el siguiente premio?

                </p>

                <article className="panel">

                  <strong>

                    {modal.row.name}

                  </strong>

                  <p>

                    Posición: {modal.row.position}.º

                  </p>

                  <p>

                    Valor: {money(modal.row.value)}

                  </p>

                </article>

                <p>

                  Esta acción no se puede deshacer.

                </p>

              </>

            )}

            {/* ==================================
                VALIDAR RESULTADOS OFICIALES
            ================================== */}

            {modal.type === 'validate' &&
              judge && (

              <>

                <p>

                  Se asignarán los ganadores
                  de acuerdo con su tiempo final.

                </p>

                <p>

                  Una vez validados los resultados,
                  la configuración de premios y
                  patrocinadores quedará bloqueada.

                </p>

                <article className="panel">

                  <strong>

                    Responsable de la validación

                  </strong>

                  <p>

                    {user.name}

                  </p>

                  <small>

                    {isSuperadmin

                      ? 'Superadministrador'

                      : 'Juez'}

                  </small>

                </article>

                <p>

                  Verifica la clasificación antes
                  de continuar.

                </p>

              </>

            )}

            {/* ==================================
                MENSAJES DE ERROR
            ================================== */}

            {error && (

              <p
                className="error"
                role="alert"
              >

                {error}

              </p>

            )}

            {/* ==================================
                BOTONES DEL MODAL
            ================================== */}

            <div className="race-confirm-actions">

              <button
                type="button"
                className="race-confirm-cancel"
                disabled={busy}
                onClick={close}
              >

                Cancelar

              </button>

              <button

                type="submit"

                disabled={
                  busy ||
                  !canOperate(modal.type)
                }
              >

                {busy

                  ? 'Procesando…'

                  : modal.type === 'delete'

                    ? 'Eliminar premio'

                    : modal.type === 'validate'

                      ? 'Validar resultados'

                      : modal.type === 'deliver'

                        ? 'Confirmar entrega'

                        : 'Guardar'}

              </button>

            </div>

          </form>

        </dialog>

      )}

    </section>

  );

}