import React, { useEffect, useState, useRef } from 'react';
import { Timing } from './Timing';
import { ConfirmDialog } from './ConfirmDialog';

async function preparePoster(data: Record<string, FormDataEntryValue>) {
  const file = data.posterFile;
  delete data.posterFile;
  if (!(file instanceof File) || !file.size) return data;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
    throw Error('Selecciona una imagen JPG, PNG o WEBP de hasta 10 MB.');
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1200 / Math.max(img.width, img.height));
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw Error('No se pudo procesar la imagen');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.85, 0.7, 0.5, 0.3]) {
      const poster = canvas.toDataURL('image/jpeg', quality);
      if (poster.length <= 600000) { data.poster = poster; return data; }
    }
    throw Error('La imagen es demasiado compleja. Selecciona una imagen más pequeña.');
  } finally { URL.revokeObjectURL(url); }
}

function PosterField({ current = '' }: { current?: string }) {
  const [preview, setPreview] = useState(current);
  const [choice, setChoice] = useState(current);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const form = input.current?.form;
    const reset = () => { setChoice(current); setPreview(current); };
    form?.addEventListener('reset', reset);
    return () => form?.removeEventListener('reset', reset);
  }, [current]);
  useEffect(() => () => { if (preview.startsWith('blob:')) URL.revokeObjectURL(preview); }, [preview]);
  return <div className="poster-upload">
    <label>Cartel del evento
      <select name="poster" value={choice} onChange={e => {
        const value = e.target.value;
        setChoice(value);
        if (input.current) input.current.value = '';
        setPreview(value);
      }}>
        <option value="">Sin cartel</option>
        <option value="/events/5k.jpg">Cartel 5K</option>
        <option value="/events/vida.jpg">Cartel Vida y Muerte</option>
        {current && !['/events/5k.jpg', '/events/vida.jpg'].includes(current) && <option value={current}>Conservar cartel actual</option>}
      </select>
    </label>
    <label>Subir imagen personalizada
      <input ref={input} name="posterFile" type="file" accept="image/jpeg,image/png,image/webp" onChange={e => {
        const file = e.target.files?.[0];
        setPreview(file ? URL.createObjectURL(file) : choice);
      }} />
    </label>
    <small>JPG, PNG o WEBP · máximo 10 MB. La imagen subida sustituye al cartel seleccionado.</small>
    {preview && <img className="poster-preview" src={preview} alt="Vista previa del cartel" />}
  </div>;
}

const sponsors = [
  'Sin patrocinador',
  'Club Runners Xicotepec (ejemplo)',
  'Deportes Sierra Norte (ejemplo)',
  'Café de la Sierra (ejemplo)',
  'UTXJ (ejemplo)'
];

export function Events({
  user,
  api,
  page
}: {
  user: any;
  api: any;
  page: string;
}) {

  const [races, R] = useState<any[]>([]);
  const [selected, I] = useState(0);
  const [entries, E] = useState<any[]>([]);
  const [staff, S] = useState<any[]>([]);
  const [assigned, A] = useState<any[]>([]);
  const [payments, P] = useState<any[]>([]);
  const [msg, M] = useState('');
  const [busy, B] = useState(false);
  const [isError, setIsError] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [selectedRunner, setSelectedRunner] = useState<any>(null);

  const [confirmDeleteRace, setConfirmDeleteRace] = useState(false);
  const [selectedRaceForDelete, setSelectedRaceForDelete] = useState<any>(null);
  const [editingRace, setEditingRace] = useState<any>(null);
  const editDialog = useRef<HTMLDialogElement>(null);

  const role = user.role;
  const isSuperadmin = role === 'superadmin';

  const admin = [
    'superadmin',
    'organizador'
  ].includes(role);

  const can = (...rs: string[]) =>
    isSuperadmin || rs.includes(role);

  const r = races.find(
  x => Number(x.id) === Number(selected)
);

  const money = (n: number) =>
    new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN'
    }).format(n / 100);

  // ==========================================
  // CARGAR CARRERAS
  // ==========================================

  async function load() {
  const list = await api('races');

  R(list);

  if (!list.some((x: any) => Number(x.id) === Number(selected))) {
    I(Number(list[0]?.id || 0));
  }
}

function selectRace(id: number) {
  I(Number(id));
  M('');
  setIsError(false);
}
  // ==========================================
  // CARGAR INFORMACIÓN
  // ==========================================

  async function details() {

    E([]);
    P([]);
    A([]);

    if (!selected) return;

    if (role !== 'observador') {
      E(await api(`races/${selected}/entries`));
    }

    if (admin) {

      S(await api('staff'));

      A(await api(`races/${selected}/staff`));

    }

    if (can('organizador', 'cajero')) {

      P(await api(`races/${selected}/payments`));

    }

  }

  // ==========================================
  // EJECUTAR OPERACIONES
  // ==========================================

  async function run(
    fn: () => Promise<any>,
    successMessage = 'Operación completada'
  ) {

    B(true);
    M('');
    setIsError(false);

    try {

      await fn();

      M(successMessage);

      return true;

    } catch (e: any) {

      setIsError(true);

      M(e.message || 'No se pudo completar la operación.');

      return false;

    } finally {

      B(false);

    }

  }

  // ==========================================
  // PERMISOS DE ELIMINACIÓN
  // ==========================================

  function canDeleteRunner(runner: any) {

    if (busy || !admin) return false;

    if (isSuperadmin) return true;

    if (runner.paid > 0) return false;

    if (runner.delivered) return false;

    if (r?.status === 'finalizada') return false;

    return true;

  }

  function deleteButtonTitle(runner: any) {

    if (isSuperadmin) {
      return 'Eliminar corredor';
    }

    if (runner.paid > 0) {
      return 'El corredor tiene pagos registrados';
    }

    if (runner.delivered) {
      return 'El corredor ya recibió su dorsal';
    }

    if (r?.status === 'finalizada') {
      return 'La carrera ya finalizó';
    }

    return 'Eliminar corredor';

  }

  // ==========================================
  // ELIMINAR CORREDOR
  // ==========================================

  async function deleteRunner(id: number) {

    await run(async () => {

      await api(`entries/${id}`, 'DELETE');

      await details();

    }, 'Corredor eliminado correctamente');

  }

  // ==========================================
  // MODAL DE ELIMINACIÓN DE CORREDOR
  // ==========================================

  function openDeleteModal(runner: any) {

    if (!canDeleteRunner(runner)) return;

    setSelectedRunner(runner);

    setConfirmDelete(true);

  }

  function closeDeleteModal() {

    setConfirmDelete(false);

    setSelectedRunner(null);

  }

  function getDeleteDescription() {

    if (!selectedRunner) return '';

    let description =
      'Se eliminará la inscripción de este corredor. Esta acción no se puede deshacer.';

    if (selectedRunner.paid > 0) {

      description +=
        ` Atención: este corredor tiene ${money(selectedRunner.paid)} en pagos registrados. La eliminación está sujeta a las validaciones del servidor y no implica una devolución automática.`;

    }

    if (selectedRunner.delivered) {

      description +=
        ' El corredor ya recibió su dorsal.';

    }

    if (r?.status === 'finalizada') {

      description +=
        ' Esta competencia ya ha finalizado y puede contener resultados oficiales.';

    }

    return description;

  }

  // ==========================================
  // EDICIÓN DE CARRERA
  // ==========================================

  function openEditRace(race: any) {
    if (busy || !admin) return;
    setEditingRace({ ...race });
    M('');
    setIsError(false);
  }

  function closeEditRace() {
    setEditingRace(null);
    M('');
    setIsError(false);
  }

  async function saveRaceChanges(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editingRace || busy) return;

    const formData = new FormData(e.currentTarget);
    const data = Object.fromEntries(formData.entries());
    if (!data.date && !editingRace.date) delete data.date;

    const success = await run(async () => {
      await api(`races/${editingRace.id}`, 'PATCH', await preparePoster(data));
      await load();
      setEditingRace(null);
      }, 'Carrera actualizada correctamente');

    if (!success) return;
  }

  // ==========================================
  // ELIMINAR CARRERA
  // ==========================================

  function openDeleteRaceModal(race: any) {

    if (busy || !admin) return;

    setSelectedRaceForDelete(race);
    setConfirmDeleteRace(true);

  }

  function closeDeleteRaceModal() {

    setConfirmDeleteRace(false);
    setSelectedRaceForDelete(null);

  }

  async function deleteRace(id: number) {

    const success = await run(async () => {

      await api(`races/${id}`, 'DELETE');

      await load();

    }, 'Carrera eliminada correctamente');

    if (success) {
      closeDeleteRaceModal();
    }

  }

  function getDeleteRaceDescription() {

    if (!selectedRaceForDelete) return '';

    return (
      'Se eliminará esta carrera y sus asignaciones de personal. ' +
      'El servidor impedirá la eliminación si existen corredores inscritos ' +
      'o si la competencia está en curso. Esta acción no se puede deshacer.'
    );

  }

  // ==========================================
  // EFECTOS
  // ==========================================

  useEffect(() => {

    load().catch(e => {

      setIsError(true);

      M(e.message);

    });

  }, []);

  useEffect(() => {

    closeDeleteModal();

    details().catch(e => {

      setIsError(true);

      M(e.message);

    });

  }, [selected]);

  useEffect(() => {
    if (page !== 'Carreras') setEditingRace(null);
  }, [page]);

  useEffect(() => {
    const dialog = editDialog.current;
    if (!editingRace || !dialog || page !== 'Carreras') return;
    const previous = document.activeElement as HTMLElement | null;
    if (!dialog.open) dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
      previous?.focus();
    };
  }, [editingRace, page]);

  // ==========================================
  // ENVÍO DE FORMULARIOS
  // ==========================================

  const form = (
    e: React.FormEvent<HTMLFormElement>,
    path: string
  ) => {

    e.preventDefault();

    const f = e.currentTarget;

    const d = Object.fromEntries(
      new FormData(f)
    );

    run(async () => {

      await api(path, 'POST', path === 'races' ? await preparePoster(d) : d);

      f.reset();

      await load();

      await details();

    });

  };

  return (

    <section>

      {page === 'Carreras' && editingRace && admin && (
        <dialog ref={editDialog} className="race-edit-dialog" aria-labelledby="race-edit-title"
          onCancel={e => { e.preventDefault(); if (!busy) closeEditRace(); }}>
          {msg && <p role={isError ? 'alert' : 'status'} className={isError ? 'error' : 'notice'}>{msg}</p>}
            <form
              key={editingRace.id}
              className="panel grid race-edit-form"
              onSubmit={saveRaceChanges}
            >
              <div className="race-edit-heading">
                <div>
                  <span className="eyebrow">ADMINISTRACIÓN DE COMPETENCIAS</span>
                  <h2 id="race-edit-title">Editar carrera</h2>
                  <p>Modifica los datos del evento seleccionado.</p>
                </div>
                <button
                  type="button"
                  className="race-edit-close"
                  onClick={closeEditRace}
                  disabled={busy}
                  aria-label="Cerrar edición"
                >
                  ×
                </button>
              </div>

              <label>
                Nombre de la carrera
                <input name="name" defaultValue={editingRace.name || ''} maxLength={120} required />
              </label>

              <label>
                Fecha
                <input name="date" type="date" defaultValue={editingRace.date || ''} required={!!editingRace.date} />
              </label>

              <label>
                Lugar
                <input name="place" defaultValue={editingRace.place || ''} maxLength={160} required />
              </label>

              <label>
                Cuota de inscripción (MXN)
                <input
                  name="fee"
                  type="number"
                  min="0"
                  step="0.01"
                  defaultValue={(Number(editingRace.fee || 0) / 100).toFixed(2)}
                  required
                />
              </label>

              <label>
                Número de vueltas
                <input name="laps" type="number" min="1" max="100" defaultValue={editingRace.laps || 1} required />
              </label>

              <PosterField current={editingRace.poster || ''} />

              <label>
                Estado de la carrera
                <select name="status" defaultValue={editingRace.status || 'abierta'}>
                  {['abierta', 'cerrada', 'finalizada', 'cancelada'].map(status => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
              </label>

              <div className="race-edit-actions">
                <button type="button" className="race-edit-cancel" onClick={closeEditRace} disabled={busy}>
                  Cancelar
                </button>
                <button type="submit" disabled={busy}>
                  {busy ? 'Guardando…' : 'Guardar cambios'}
                </button>
              </div>
            </form>
        </dialog>
      )}

      {/* MENSAJES DEL SISTEMA */}

      {msg && !editingRace && (

        <p
          role={isError ? 'alert' : 'status'}
          className={isError ? 'error' : 'notice'}
        >
          {msg}
        </p>

      )}

      {/* ======================================
          CARRERAS
      ====================================== */}

      {page === 'Carreras' && (

        <>

          <div className="eventcards">

            {races.map(x => (

              <article
                key={x.id}
                className="eventcard"
              >

                {x.poster ? (

                  <img
                    src={x.poster}
                    alt={`Cartel de ${x.name}`}
                  />

                ) : (

                  <div className="posterblank">
                    UTXJ / RACE
                  </div>

                )}

                <div>

                  <small>{x.status}</small>

                  <h2>{x.name}</h2>

                  <p>
                    {x.date || 'Fecha por definir'}
                    {' · '}
                    {x.place}
                  </p>

                  <p>
                    {money(x.fee)}
                    {' · '}
                    {x.laps} vuelta(s)
                  </p>

                  <div className="eventcard-actions">

                    <button
                      type="button"
                      disabled={busy || !admin}
                      className="edit-race-btn"
                      onClick={() => openEditRace(x)}
                      title="Modificar nombre, fecha, lugar, cuota, vueltas y cartel"
                    >
                      ✎ Editar carrera
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      className={
                        Number(selected) === Number(x.id)
                          ? 'selected-race-btn'
                          : 'select-race-btn'
                      }
                      aria-pressed={Number(selected) === Number(x.id)}
                      onClick={() => selectRace(Number(x.id))}
                    >
                      {Number(selected) === Number(x.id)
                        ? '✓ Carrera activa'
                        : 'Usar esta carrera'}
                    </button>

                    {admin && (
                      <button
                        type="button"
                        className="btn-delete-runner"
                        disabled={busy}
                        onClick={() => openDeleteRaceModal(x)}
                        title="Eliminar carrera"
                      >
                        <svg
                          width="17"
                          height="17"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M3 6h18" />
                          <path d="M19 6v14H5V6" />
                          <path d="M9 6V3h6v3" />
                          <path d="M10 10v6" />
                          <path d="M14 10v6" />
                        </svg>
                        Eliminar carrera
                      </button>
                    )}

                  </div>

                </div>

              </article>

            ))}

          </div>

          {admin && (

            <form
              className="panel grid"
              onSubmit={e => form(e, 'races')}
            >

              <h2>Nueva carrera</h2>

              <label>
                Nombre
                <input name="name" required />
              </label>

              <label>
                Fecha
                <input
                  name="date"
                  type="date"
                  required
                />
              </label>

              <label>
                Lugar
                <input name="place" required />
              </label>

              <label>
                Cuota MXN
                <input
                  name="fee"
                  type="number"
                  min="0"
                  step=".01"
                  required
                />
              </label>

              <label>
                Vueltas
                <input
                  name="laps"
                  type="number"
                  min="1"
                  max="100"
                  defaultValue="1"
                  required
                />
              </label>

              <PosterField />

              <button disabled={busy}>
                Crear carrera
              </button>

            </form>

          )}

        </>

      )}

      {/* ======================================
          SELECTOR DE CARRERAS
      ====================================== */}

      {races.length > 0 && (

        <label>
          Carrera seleccionada
          <select
            value={selected}
            disabled={busy}
            onChange={e => selectRace(Number(e.target.value))}
          >
            {races.map(x => (
              <option
                key={x.id}
                value={x.id}
              >
                {x.name}
              </option>
            ))}
          </select>
        </label>

      )}

      {/* ======================================
          SIN CARRERAS DISPONIBLES
      ====================================== */}

      {races.length === 0 && (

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

          <h2>No hay carreras disponibles</h2>

          <p>
            {admin
              ? 'Crea una carrera para comenzar a gestionar el evento.'
              : 'Actualmente no tienes carreras disponibles. Contacta con el administrador para verificar tus asignaciones.'}
          </p>

          <button
            disabled={busy}
            onClick={() => run(load)}
          >
            Actualizar carreras
          </button>

        </article>

      )}

      {r && (

        <>

          {/* ======================================
              COMPETENCIA
          ====================================== */}

          {page === 'Competencia' && (
            <Timing
              key={r.id}
              race={r}
              api={api}
              user={user}
            />
          )}

          {/* ======================================
              ESTADO DE INSCRIPCIONES
          ====================================== */}

          {page === 'Carreras' && admin && (

            <article>

              <h2>Estado de inscripciones</h2>

              <select
                value={r.status}
                disabled={busy}
                onChange={e => {

                  const status = e.target.value;

                  run(async () => {

                    await api(
                      `races/${selected}`,
                      'PATCH',
                      { status }
                    );

                    await load();

                  });

                }}
              >
                {[
                  'abierta',
                  'cerrada',
                  'finalizada',
                  'cancelada'
                ].map(x => (
                  <option key={x}>
                    {x}
                  </option>
                ))}
              </select>

            </article>

          )}

          {/* ======================================
              PERSONAL
          ====================================== */}

          {page === 'Personal' && admin && (

            <>

              <form
                className="panel"
                onSubmit={e =>
                  form(e, `races/${selected}/staff`)
                }
              >

                <h2>Asignar responsable</h2>

                <select name="uid" required>
                  <option value="">
                    Seleccionar usuario
                  </option>

                  {staff.map(x => (
                    <option
                      key={x.id}
                      value={x.id}
                    >
                      {x.name} · {x.role}
                    </option>
                  ))}
                </select>

                <button disabled={busy}>
                  Asignar
                </button>

              </form>

              <article>

                <h2>Personal asignado</h2>

                {assigned.length === 0 && (
                  <p>No hay personal asignado.</p>
                )}

                {assigned.map(x => (
                  <p key={x.uid}>
                    {x.name} · {x.role}
                  </p>
                ))}

              </article>

            </>

          )}

          {/* ======================================
              REGISTRO DE CORREDORES
          ====================================== */}

          {page === 'Inscripciones' &&
            can(
              'organizador',
              'inscripciones',
              'participante'
            ) && (

            <form
              className="panel grid"
              onSubmit={e =>
                form(e, `races/${selected}/entries`)
              }
            >

              <h2>
                {role === 'participante'
                  ? 'Mi inscripción'
                  : 'Registrar corredor'}
              </h2>

              {role !== 'participante' && (
                <>
                  <label>
                    Nombre
                    <input
                      name="name"
                      required
                    />
                  </label>

                  <label>
                    Dorsal
                    <input
                      name="bib"
                      required
                    />
                  </label>
                </>
              )}

              <label>
                Matrícula o identificador
                <input
                  name="matricula"
                  required
                />
              </label>

              <label>
                Patrocinador
                <input
                  name="sponsor"
                  list="sponsors"
                  defaultValue="Sin patrocinador"
                  required
                />

                <datalist id="sponsors">
                  {sponsors.map(x => (
                    <option
                      key={x}
                      value={x}
                    />
                  ))}
                </datalist>
              </label>

              <button
                disabled={
                  busy || r.status !== 'abierta'
                }
              >
                Inscribir
              </button>

            </form>

          )}

          {/* ======================================
              ESTADÍSTICAS
          ====================================== */}

          {[
            'Inscripciones',
            'Asistencia',
            'Caja'
          ].includes(page) && (

            <>

              <div className="tiles">

                <article>
                  Inscritos
                  <h2>{entries.length}</h2>
                </article>

                <article>
                  Presentes / ausentes
                  <h2>
                    {
                      entries.filter(
                        x => x.attendance === 'presente'
                      ).length
                    }
                    {' / '}
                    {
                      entries.filter(
                        x => x.attendance === 'ausente'
                      ).length
                    }
                  </h2>
                </article>

                <article>
                  Recaudación
                  <h2>
                    {money(
                      entries.reduce(
                        (n, x) => n + x.paid,
                        0
                      )
                    )}
                  </h2>
                </article>

              </div>

              {/* ======================================
                  TABLA DE CORREDORES
              ====================================== */}

              <div className="table">

                <table>

                  <thead>
                    <tr>
                      <th>Corredor / dorsal</th>
                      <th>Patrocinador</th>
                      <th>Registró</th>
                      <th>Asistencia / recibió</th>
                      <th>Pagado / adeudo</th>
                      <th>Acción</th>
                    </tr>
                  </thead>

                  <tbody>

                    {entries.length === 0 && (
                      <tr>
                        <td
                          colSpan={6}
                          style={{
                            textAlign: 'center',
                            padding: '30px'
                          }}
                        >
                          No hay corredores registrados.
                        </td>
                      </tr>
                    )}

                    {entries.map(x => (

                      <tr key={x.id}>

                        <td>
                          {x.name}
                          <small>
                            {x.bib} · {x.matricula}
                          </small>
                        </td>

                        <td>{x.sponsor}</td>

                        <td>{x.registrar}</td>

                        <td>
                          {x.attendance}
                          <small>
                            {x.receptor || '—'}
                          </small>
                        </td>

                        <td>
                          {money(x.paid)}
                          {' / '}
                          {money(
                            Math.max(0, r.fee - x.paid)
                          )}
                        </td>

                        <td>

                          {/* BOTÓN ELIMINAR CORREDOR */}

                          {page === 'Inscripciones' &&
                            admin && (

                            <button
                              type="button"
                              className="btn-delete-runner"
                              disabled={!canDeleteRunner(x)}
                              title={deleteButtonTitle(x)}
                              onClick={() =>
                                openDeleteModal(x)
                              }
                            >
                              <svg
                                width="17"
                                height="17"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.8"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              >
                                <path d="M3 6h18" />
                                <path d="M19 6v14H5V6" />
                                <path d="M9 6V3h6v3" />
                                <path d="M10 10v6" />
                                <path d="M14 10v6" />
                              </svg>
                              Eliminar
                            </button>

                          )}

                          {/* CONTROL DE ASISTENCIA */}

                          {page === 'Asistencia' &&
                            can(
                              'organizador',
                              'recepcion'
                            ) && (

                            <select
                              disabled={busy}
                              value={x.attendance}
                              onChange={e => {

                                const attendance =
                                  e.target.value;

                                run(async () => {

                                  await api(
                                    `entries/${x.id}/attendance`,
                                    'PATCH',
                                    { attendance }
                                  );

                                  await details();

                                }, 'Asistencia actualizada correctamente');

                              }}
                            >
                              {[
                                'pendiente',
                                'presente',
                                'ausente'
                              ].map(v => (
                                <option key={v}>
                                  {v}
                                </option>
                              ))}
                            </select>

                          )}

                          {/* ENTREGA DE DORSAL */}

                          {page === 'Asistencia' &&
                            can(
                              'organizador',
                              'recepcion'
                            ) && (

                            <button
                              disabled={
                                busy ||
                                !!x.delivered ||
                                x.attendance !== 'presente' ||
                                x.paid < r.fee
                              }
                              title={
                                x.delivered
                                  ? 'Dorsal entregado'
                                  : x.attendance !== 'presente'
                                  ? 'Confirma primero la asistencia'
                                  : x.paid < r.fee
                                  ? 'El corredor tiene un adeudo'
                                  : 'Entregar dorsal'
                              }
                              onClick={() =>

                                run(async () => {

                                  await api(
                                    `entries/${x.id}/bib`,
                                    'POST',
                                    {}
                                  );

                                  await details();

                                }, 'Dorsal entregado correctamente')

                              }
                            >
                              {x.delivered
                                ? 'Entregado'
                                : 'Entregar dorsal'}
                            </button>

                          )}

                          {/* CAJA Y COBROS */}

                          {page === 'Caja' &&
                            can('cajero') && (

                            <>
                              {r.fee === 0 ? (
                                <span className="race-status free">
                                  Inscripción gratuita
                                </span>
                              ) : x.paid >= r.fee ? (
                                <span className="race-status paid">
                                  Pago completado
                                </span>
                              ) : (
                                <form
                                  key={`${x.id}-${x.paid}-${r.fee}`}
                                  onSubmit={e =>
                                    form(
                                      e,
                                      `entries/${x.id}/payments`
                                    )
                                  }
                                >
                                  <input
                                    aria-label="Importe"
                                    name="amount"
                                    type="number"
                                    min=".01"
                                    step=".01"
                                    max={
                                      (r.fee - x.paid) / 100
                                    }
                                    defaultValue={
                                      (r.fee - x.paid) / 100
                                    }
                                    required
                                  />

                                  <select name="method">
                                    <option>
                                      efectivo
                                    </option>
                                    <option>
                                      transferencia
                                    </option>
                                    <option>
                                      tarjeta
                                    </option>
                                  </select>

                                  <button disabled={busy}>
                                    Cobrar
                                  </button>
                                </form>
                              )}
                            </>

                          )}

                        </td>

                      </tr>

                    ))}

                  </tbody>

                </table>

              </div>

            </>

          )}

          {/* ======================================
              HISTORIAL DE COBROS
          ====================================== */}

          {page === 'Caja' && (

            <article>

              <h2>Historial de cobros</h2>

              {payments.length === 0 && (
                <p>
                  Todavía no hay cobros registrados.
                </p>
              )}

              {payments.map(x => (
                <p key={x.id}>
                  {x.name}
                  {' · '}
                  {money(x.amount)}
                  {' · '}
                  {x.method}
                  {' · '}
                  Recibió: {x.cashier}
                  {' · '}
                  {x.created}
                </p>
              ))}

            </article>

          )}

        </>

      )}

      {/* MODAL PERSONALIZADO DE ELIMINACIÓN DE CORREDOR */}

      {confirmDelete && selectedRunner && (

        <ConfirmDialog
          title="¿Eliminar corredor?"
          description={getDeleteDescription()}
          context={`${selectedRunner.name} · Dorsal ${selectedRunner.bib}`}
          confirmLabel="Eliminar corredor"
          danger={true}
          onCancel={closeDeleteModal}
          onConfirm={() => {

            if (!canDeleteRunner(selectedRunner)) return;

            const id = selectedRunner.id;

            closeDeleteModal();

            deleteRunner(id);

          }}
        />

      )}

      {/* MODAL PERSONALIZADO DE ELIMINACIÓN DE CARRERA */}

      {confirmDeleteRace && selectedRaceForDelete && (

        <ConfirmDialog
          title="¿Eliminar carrera?"
          description={getDeleteRaceDescription()}
          context={selectedRaceForDelete.name}
          confirmLabel="Eliminar carrera"
          danger={true}
          onCancel={closeDeleteRaceModal}
          onConfirm={() => {
            if (busy) return;
            deleteRace(selectedRaceForDelete.id);
          }}
        />

      )}

    </section>

  );

}
