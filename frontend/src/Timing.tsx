import React, { useEffect, useState } from 'react';
import { ConfirmDialog } from './ConfirmDialog';

export function Timing({ race, api, user }: any) {

  const [data, D] = useState<any>(null);
  const [error, E] = useState('');
  const [notice, N] = useState('');

  const [lapError, setLapError] = useState('');
  const [lapNotice, setLapNotice] = useState('');
  const [connectionError, setConnectionError] = useState('');

  const [bib, B] = useState('');
  const [busy, S] = useState(false);

  const [confirmFinish, setConfirmFinish] = useState(false);

  const path = `races/${race.id}`;
  const role = user.role;

  // ==========================================
  // PERMISOS DE USUARIO
  // ==========================================

  const canView = [
    'superadmin',
    'organizador',
    'recepcion',
    'juez'
  ].includes(role);

  const canControl = [
    'superadmin',
    'juez'
  ].includes(role);

  const canRegisterLap = [
    'superadmin',
    'juez'
  ].includes(role);

  // ==========================================
  // ESTADOS DEL CRONÓMETRO
  // ==========================================

  const stateLabels: Record<string, string> = {
    idle: 'Sin iniciar',
    running: 'En competencia',
    paused: 'En pausa',
    finished: 'Competencia finalizada'
  };

  // ==========================================
  // ESTADOS DE ASISTENCIA
  // ==========================================

  const attendanceLabels: Record<string, string> = {
    presente: 'Presente',
    ausente: 'Ausente',
    pendiente: 'Pendiente'
  };

  // ==========================================
  // ACTUALIZAR INFORMACIÓN
  // ==========================================

  async function refresh() {

    if (!canView) return;

    const result = await api(`${path}/timing`);

    D(result);

    setConnectionError('');

  }

  // ==========================================
  // ACTUALIZACIÓN AUTOMÁTICA
  // ==========================================

  useEffect(() => {

    D(null);

    E('');

    N('');

    B('');

    setLapError('');

    setLapNotice('');

    setConnectionError('');

    setConfirmFinish(false);

    if (!canView) return;

    let active = true;

    let pending = false;

    const tick = async () => {

      if (!active || pending) return;

      pending = true;

      try {

        const result = await api(`${path}/timing`);

        if (active) {

          D(result);

          setConnectionError('');

        }

      } catch (e: any) {

        if (active) {

          setConnectionError(
            e.message ||
            'No se pudo actualizar la competencia.'
          );

        }

      } finally {

        pending = false;

      }

    };

    tick();

    const timer = setInterval(tick, 500);

    return () => {

      active = false;

      clearInterval(timer);

    };

  }, [path, canView]);

  // ==========================================
  // EJECUTAR OPERACIONES
  // ==========================================

  async function act(route: string, body: any) {

    if (busy) return;

    const isLap = route === 'laps';

    const showError = (message: string) => {

      if (isLap) {

        setLapError(message);

      } else {

        E(message);

      }

    };

    E('');

    N('');

    setLapError('');

    setLapNotice('');

    // Verificar permisos del cronómetro.

    if (route === 'clock' && !canControl) {

      showError(
        'No tienes permiso para controlar el cronómetro.'
      );

      return;

    }

    // Verificar permisos de registro de vueltas.

    if (isLap && !canRegisterLap) {

      showError(
        'No tienes permiso para registrar vueltas.'
      );

      return;

    }

    // ==========================================
    // VALIDACIONES DEL REGISTRO DE VUELTAS
    // ==========================================

    if (isLap) {

      if (data?.state !== 'running') {

        showError(
          'El cronómetro debe estar en marcha para registrar vueltas.'
        );

        return;

      }

      const dorsal = String(body.bib ?? '').trim();

      if (!dorsal) {

        showError(
          'Ingresa el número de dorsal.'
        );

        return;

      }

      if (dorsal.length > 30) {

        showError(
          'El número de dorsal no puede superar los 30 caracteres.'
        );

        return;

      }

      // Conservar los ceros iniciales del dorsal.

      body = {

        ...body,

        bib: dorsal

      };

    }

    // ==========================================
    // ENVIAR SOLICITUD AL BACKEND
    // ==========================================

    S(true);

    try {

      const result = await api(
        `${path}/${route}`,
        'POST',
        body
      );

      // ==========================================
      // CONFIRMACIÓN DE VUELTA REGISTRADA
      // ==========================================

      if (isLap) {

        B('');

        if (result?.finished) {

          setLapNotice(

            result.message ||

            `${result?.runner?.name || 'El corredor'} ha finalizado la competencia correctamente.`

          );

        } else {

          setLapNotice(

            result?.message ||

            `Vuelta registrada correctamente para el dorsal ${body.bib}.`

          );

        }

      }

      // ==========================================
      // CONFIRMACIONES DEL CRONÓMETRO
      // ==========================================

      if (route === 'clock') {

        switch (body.action) {

          case 'start':

            N(

              data?.state === 'paused'

                ? 'Competencia reanudada correctamente.'

                : 'Competencia iniciada correctamente.'

            );

            break;

          case 'pause':

            N(
              'Cronómetro pausado correctamente.'
            );

            break;

          case 'finish':

            N(
              'Competencia finalizada. Los tiempos registrados se han conservado.'
            );

            break;

        }

      }

      // Actualizar la clasificación después de la operación.

      try {

        await refresh();

      } catch {

        setConnectionError(
          'La operación se realizó correctamente, pero no se pudo actualizar la clasificación.'
        );

      }

    } catch (e: any) {

      showError(

        e.message ||

        'No se pudo completar la operación.'

      );

    } finally {

      S(false);

    }

  }

  // ==========================================
  // FORMATO DEL CRONÓMETRO
  // ==========================================

  const fmt = (n: number) => {

    const milliseconds = Math.max(

      0,

      Math.floor(Number(n) || 0)

    );

    const seconds = Math.floor(
      milliseconds / 1000
    );

    const hours = String(

      Math.floor(seconds / 3600)

    ).padStart(2, '0');

    const minutes = String(

      Math.floor(seconds / 60) % 60

    ).padStart(2, '0');

    const secs = String(

      seconds % 60

    ).padStart(2, '0');

    const ms = String(

      milliseconds % 1000

    ).padStart(3, '0');

    return `${hours}:${minutes}:${secs}.${ms}`;

  };

  // ==========================================
  // INFORMACIÓN DE CORREDORES
  // ==========================================

  const rows: any[] = Array.isArray(data?.rows)

    ? data.rows

    : [];

  const totalRunners = rows.length;

  // Corredores presentes.

  const presentRunners = rows.filter(

    (x: any) =>

      x.attendance === 'presente'

  );

  // Corredores ausentes.

  const absentRunners = rows.filter(

    (x: any) =>

      x.attendance === 'ausente'

  );

  // Corredores pendientes de asistencia.

  const pendingAttendance = rows.filter(

    (x: any) =>

      x.attendance === 'pendiente'

  );

  // Corredores que completaron todas las vueltas.

  const finishedRunners = rows.filter(

    (x: any) =>

      Number(x.laps) === Number(race.laps)

  );

  // Corredores con vueltas registradas.

  const activeRunners = rows.filter(

    (x: any) =>

      Number(x.laps) > 0 &&

      Number(x.laps) < Number(race.laps)

  );

  // Corredores sin vueltas registradas.

  const pendingRunners = rows.filter(

    (x: any) =>

      Number(x.laps) === 0

  );

  // ==========================================
  // IDENTIFICAR DORSAL INGRESADO
  // ==========================================

  const selectedRunner = rows.find(

    (x: any) =>

      String(x.bib) === bib.trim()

  );

  // ==========================================
  // CLASIFICACIÓN DE FINALISTAS
  // ==========================================

  const rankedFinishers = finishedRunners

    .filter(

      (x: any) =>

        x.time != null &&

        x.attendance === 'presente'

    )

    .sort((a: any, b: any) => {

      return (

        Number(a.time) - Number(b.time) ||

        Number(a.id) - Number(b.id)

      );

    });

  // Tipado explícito para evitar errores de TypeScript.

  const positions = new Map<number, number>(

    rankedFinishers.map(

      (x: any, index: number): [number, number] => [

        Number(x.id),

        index + 1

      ]

    )

  );

  // ==========================================
  // ACCESO RESTRINGIDO
  // ==========================================

  if (!canView) {

    return (

      <article className="panel">

        <h2>Acceso restringido</h2>

        <p>

          Tu cuenta no tiene permisos para acceder

          al módulo de competencia.

        </p>

      </article>

    );

  }

  // ==========================================
  // INTERFAZ PRINCIPAL
  // ==========================================

  return (

    <article>

      <span className="eyebrow">

        CONTROL DE TIEMPOS Y RESULTADOS

      </span>

      <h2>

        Control de competencia · {race.name}

      </h2>

      {canControl ? (

        <p>

          Administra el cronómetro oficial,

          registra las vueltas y supervisa

          el desempeño de los corredores.

        </p>

      ) : (

        <p className="notice">

          Modo de consulta. Puedes visualizar

          el cronómetro y la clasificación,

          pero únicamente el juez o el

          superadministrador pueden modificar

          los tiempos de la competencia.

        </p>

      )}

      {/* =====================================
          MENSAJES GENERALES DEL SISTEMA
          ===================================== */}

      {error && (

        <p role="alert" className="error">

          {error}

        </p>

      )}

      {notice && (

        <p role="status" className="notice">

          {notice}

        </p>

      )}

      {connectionError && (

        <p role="alert" className="error">

          {connectionError}

        </p>

      )}

      {!data && !error && !connectionError && (

        <p>

          Cargando información de la competencia…

        </p>

      )}

      {data && (

        <>

          {/* =====================================
              INDICADORES DE COMPETENCIA
              ===================================== */}

          <div className="pro-kpis">

            <article>

              <small>

                Corredores registrados

              </small>

              <strong>

                {totalRunners}

              </strong>

            </article>

            <article>

              <small>

                Corredores presentes

              </small>

              <strong>

                {presentRunners.length}

              </strong>

            </article>

            <article>

              <small>

                Corredores ausentes

              </small>

              <strong>

                {absentRunners.length}

              </strong>

            </article>

            <article>

              <small>

                Asistencia pendiente

              </small>

              <strong>

                {pendingAttendance.length}

              </strong>

            </article>

            <article>

              <small>

                En recorrido con vueltas registradas

              </small>

              <strong>

                {activeRunners.length}

              </strong>

            </article>

            <article>

              <small>

                Finalistas

              </small>

              <strong>

                {finishedRunners.length}

              </strong>

            </article>

            <article>

              <small>

                Sin vueltas registradas

              </small>

              <strong>

                {pendingRunners.length}

              </strong>

            </article>

          </div>

          {/* =====================================
              CRONÓMETRO OFICIAL
              ===================================== */}

          <div

            style={{

              textAlign: 'center',

              padding: 24

            }}

          >

            <span className="badge">

              {stateLabels[data.state] || data.state}

            </span>

            <p>

              Cronómetro oficial · {race.laps} vuelta(s)

            </p>

            <h2

              style={{

                fontSize: 48,

                fontVariantNumeric: 'tabular-nums'

              }}

            >

              {fmt(data.elapsed)}

            </h2>

            {/* =====================================
                CONTROLES DEL CRONÓMETRO
                ===================================== */}

            {canControl && (

              <div className="race-clock-actions">

                <button

                  type="button"

                  disabled={

                    busy ||

                    !['idle', 'paused'].includes(data.state)

                  }

                  onClick={() =>

                    act('clock', {

                      action: 'start'

                    })

                  }

                >

                  {data.state === 'paused'

                    ? 'Reanudar'

                    : 'Iniciar'}

                </button>

                <button

                  type="button"

                  disabled={

                    busy ||

                    data.state !== 'running'

                  }

                  onClick={() =>

                    act('clock', {

                      action: 'pause'

                    })

                  }

                >

                  Pausar

                </button>

                <button

                  type="button"

                  disabled={

                    busy ||

                    !['running', 'paused'].includes(data.state)

                  }

                  onClick={() =>

                    setConfirmFinish(true)

                  }

                >

                  Finalizar

                </button>

              </div>

            )}

            {data.state === 'finished' && (

              <p className="notice">

                La competencia ha finalizado.

                Los tiempos registrados se encuentran

                disponibles para su consulta y validación.

              </p>

            )}

          </div>

          {/* =====================================
              REGISTRO DE VUELTAS
              ===================================== */}

          {canRegisterLap && (

            <form

              className="panel"

              onSubmit={e => {

                e.preventDefault();

                if (busy) {

                  return;

                }

                act('laps', {

                  bib: bib.trim()

                });

              }}

            >

              <h2>

                Registro de vueltas

              </h2>

              <p>

                Ingresa el dorsal del corredor

                cuando complete una vuelta.

              </p>

              {data.state !== 'running' && (

                <small>

                  El registro de vueltas únicamente

                  está disponible cuando el cronómetro

                  está en marcha.

                </small>

              )}

              <label>

                Número de dorsal

                <input

                  type="text"

                  value={bib}

                  placeholder="Ejemplo: 001"

                  maxLength={30}

                  autoComplete="off"

                  disabled={

                    busy ||

                    data.state !== 'running'

                  }

                  onChange={e => {

                    B(e.target.value);

                    setLapError('');

                    setLapNotice('');

                  }}

                  required

                />

              </label>

              {/* =====================================
                  INFORMACIÓN DEL DORSAL INGRESADO
                  ===================================== */}

              {bib.trim() && selectedRunner && (

                <div

                  className="panel"

                  style={{

                    marginTop: 12,

                    marginBottom: 12

                  }}

                >

                  <strong>

                    {selectedRunner.name}

                  </strong>

                  <p>

                    Dorsal: {selectedRunner.bib}

                  </p>

                  <p>

                    Patrocinador: {

                      selectedRunner.sponsor ||

                      'Sin patrocinador'

                    }

                  </p>

                  <p>

                    Vueltas registradas: {

                      selectedRunner.laps

                    }/{race.laps}

                  </p>

                  <p>

                    Asistencia: {

                      attendanceLabels[

                        selectedRunner.attendance

                      ] || 'Sin información'

                    }

                  </p>

                  {selectedRunner.attendance === 'presente' && (

                    <span className="race-status paid">

                      Asistencia confirmada

                    </span>

                  )}

                  {selectedRunner.attendance === 'ausente' && (

                    <p className="error">

                      Este corredor está marcado como ausente.

                      Solicita a Recepción que verifique su asistencia.

                    </p>

                  )}

                  {selectedRunner.attendance === 'pendiente' && (

                    <p className="error">

                      El corredor todavía no tiene

                      su asistencia confirmada.

                    </p>

                  )}

                  {Number(selectedRunner.laps) >= Number(race.laps) && (

                    <p className="notice">

                      Este corredor ya completó todas

                      las vueltas de la competencia.

                    </p>

                  )}

                </div>

              )}

              {bib.trim() && !selectedRunner && (

                <p className="error">

                  El dorsal {bib.trim()} no aparece

                  en la clasificación actual.

                  Verifica el número ingresado.

                </p>

              )}

              {/* =====================================
                  BOTÓN REGISTRAR VUELTA
                  ===================================== */}

              <button

                type="submit"

                disabled={

                  busy ||

                  data.state !== 'running' ||

                  !bib.trim()

                }

              >

                {busy

                  ? 'Procesando…'

                  : 'Registrar vuelta'}

              </button>

              {/* =====================================
                  ERRORES DEL REGISTRO DE VUELTAS
                  ===================================== */}

              {lapError && (

                <p

                  role="alert"

                  className="error"

                  style={{

                    marginTop: 15

                  }}

                >

                  {lapError}

                </p>

              )}

              {/* =====================================
                  CONFIRMACIÓN DE VUELTA REGISTRADA
                  ===================================== */}

              {lapNotice && (

                <p

                  role="status"

                  className="notice"

                  style={{

                    marginTop: 15

                  }}

                >

                  {lapNotice}

                </p>

              )}

            </form>

          )}

          {/* =====================================
              CLASIFICACIÓN GENERAL
              ===================================== */}

          <div className="pro-section">

            <h2>

              Clasificación general

            </h2>

            <span className="badge">

              {totalRunners} corredores

            </span>

          </div>

          <div className="table">

            <table>

              <thead>

                <tr>

                  <th>Posición</th>

                  <th>Dorsal</th>

                  <th>Corredor</th>

                  <th>Patrocinador</th>

                  <th>Asistencia</th>

                  <th>Vueltas</th>

                  <th>Tiempo</th>

                  <th>Estado</th>

                </tr>

              </thead>

              <tbody>

                {rows.map((x: any) => {

                  const completed =

                    Number(x.laps) === Number(race.laps);

                  const started =

                    Number(x.laps) > 0;

                  const isPresent =

                    x.attendance === 'presente';

                  const isAbsent =

                    x.attendance === 'ausente';

                  const isPending =

                    x.attendance === 'pendiente';

                  return (

                    <tr key={x.id}>

                      {/* Posición oficial */}

                      <td>

                        {positions.get(Number(x.id)) ?? '—'}

                      </td>

                      {/* Número de dorsal */}

                      <td>

                        <strong>

                          {x.bib}

                        </strong>

                      </td>

                      {/* Nombre del corredor */}

                      <td>

                        {x.name}

                      </td>

                      {/* Patrocinador */}

                      <td>

                        {x.sponsor || 'Sin patrocinador'}

                      </td>

                      {/* Estado de asistencia */}

                      <td>

                        {isPresent ? (

                          <span className="race-status paid">

                            Presente

                          </span>

                        ) : isAbsent ? (

                          <span className="race-status pending">

                            Ausente

                          </span>

                        ) : isPending ? (

                          <span className="badge">

                            Pendiente

                          </span>

                        ) : (

                          <span className="badge">

                            Sin información

                          </span>

                        )}

                      </td>

                      {/* Vueltas registradas */}

                      <td>

                        {x.laps}/{race.laps}

                        <progress

                          aria-label={`Vueltas de ${x.name}`}

                          max={Math.max(

                            1,

                            Number(race.laps)

                          )}

                          value={Number(x.laps || 0)}

                        />

                      </td>

                      {/* Tiempo registrado */}

                      <td>

                        {x.time == null

                          ? '—'

                          : fmt(x.time)}

                      </td>

                      {/* Estado de competencia */}

                      <td>

                        {isAbsent ? (

                          <span className="race-status pending">

                            Ausente

                          </span>

                        ) : isPending ? (

                          <span className="race-status pending">

                            Asistencia pendiente

                          </span>

                        ) : !isPresent ? (

                          <span className="badge">

                            Asistencia sin confirmar

                          </span>

                        ) : completed ? (

                          <span className="race-status paid">

                            Finalizado

                          </span>

                        ) : data.state === 'finished' ? (

                          <span className="race-status pending">

                            No finalizó

                          </span>

                        ) : started ? (

                          <span className="badge">

                            En recorrido

                          </span>

                        ) : (

                          <span className="race-status pending">

                            Sin vueltas

                          </span>

                        )}

                      </td>

                    </tr>

                  );

                })}

                {!rows.length && (

                  <tr>

                    <td

                      colSpan={8}

                      style={{

                        textAlign: 'center',

                        padding: '30px'

                      }}

                    >

                      No hay corredores disponibles

                      en la clasificación.

                    </td>

                  </tr>

                )}

              </tbody>

            </table>

          </div>

        </>

      )}

      {/* =====================================
          MODAL DE FINALIZACIÓN
          ===================================== */}

      {confirmFinish && canControl && (

        <ConfirmDialog

          title="¿Finalizar la carrera?"

          description="Se detendrá el cronómetro oficial y ya no podrán registrarse nuevas vueltas. Los tiempos registrados se conservarán y los resultados estarán disponibles para su validación en el módulo de Premiación."

          context={race.name}

          confirmLabel="Finalizar carrera"

          danger={true}

          onCancel={() =>

            setConfirmFinish(false)

          }

          onConfirm={() => {

            if (

              busy ||

              !canControl ||

              !['running', 'paused'].includes(data?.state)

            ) {

              setConfirmFinish(false);

              return;

            }

            setConfirmFinish(false);

            act('clock', {

              action: 'finish'

            });

          }}

        />

      )}

    </article>

  );

}