import React, { useEffect, useState } from 'react';
import { ConfirmDialog } from './ConfirmDialog';

export function Timing({ race, api, user }: any) {

  const [data, D] = useState<any>(null);
  const [error, E] = useState('');
  const [bib, B] = useState('');
  const [busy, S] = useState(false);

  const [confirmFinish, setConfirmFinish] = useState(false);

  const path = `races/${race.id}`;

  const can = [
    'superadmin',
    'organizador',
    'juez'
  ].includes(user.role);

  async function refresh() {
    D(await api(`${path}/timing`));
  }

  useEffect(() => {
    let active = true;

    const tick = () =>
      api(`${path}/timing`)
        .then((v: any) => {
          if (active) D(v);
        })
        .catch((e: any) => {
          if (active) E(e.message);
        });

    tick();

    const t = setInterval(tick, 500);

    return () => {
      active = false;
      clearInterval(t);
    };
  }, [path]);

  async function act(route: string, body: any) {
    S(true);
    E('');

    try {
      await api(`${path}/${route}`, 'POST', body);
      await refresh();

      if (route === 'laps') B('');

    } catch (e: any) {
      E(e.message);

    } finally {
      S(false);
    }
  }

  const fmt = (n: number) => {
    const s = Math.floor(n / 1000);

    return `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(
      Math.floor(s / 60) % 60
    ).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}.${String(
      n % 1000
    ).padStart(3, '0')}`;
  };

  return (
    <article>

      <h2>Control de competencia · {race.name}</h2>

      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}

      {data && (
        <>
          <div style={{ textAlign: 'center', padding: 24 }}>

            <small>
              {data.state} · {race.laps} vueltas
            </small>

            <h2
              style={{
                fontSize: 48,
                fontVariantNumeric: 'tabular-nums'
              }}
            >
              {fmt(data.elapsed)}
            </h2>

            {can && (
              <div className="race-clock-actions">
                {[
                  [
                    'start',
                    data.state === 'paused'
                      ? 'Reanudar'
                      : 'Iniciar',
                    ['idle', 'paused']
                  ],
                  ['pause', 'Pausar', ['running']],
                  ['finish', 'Finalizar', ['running', 'paused']]
                ].map(([a, label, states]: any) => (

                  <button
                    key={a}
                    disabled={
                      busy || !states.includes(data.state)
                    }
                    onClick={() => {
                      if (a === 'finish') {
                        setConfirmFinish(true);
                      } else {
                        act('clock', { action: a });
                      }
                    }}
                  >
                    {label}
                  </button>

                ))}
              </div>
            )}
          </div>

          {can && (
            <form
              onSubmit={e => {
                e.preventDefault();
                act('laps', { bib });
              }}
            >
              <label>
                Dorsal
                <input
                  value={bib}
                  onChange={e => B(e.target.value)}
                  required
                />
              </label>

              <button
                disabled={busy || data.state !== 'running'}
              >
                Registrar vuelta
              </button>
            </form>
          )}

          <h2>Clasificación</h2>

          <div className="table">
            <table>
              <thead>
                <tr>
                  <th>Posición</th>
                  <th>Dorsal</th>
                  <th>Corredor</th>
                  <th>Patrocinador</th>
                  <th>Vueltas</th>
                  <th>Tiempo</th>
                </tr>
              </thead>

              <tbody>
                {data.rows.map((x: any, i: number) => (
                  <tr key={x.id}>
                    <td>
                      {x.laps === race.laps ? i + 1 : '—'}
                    </td>
                    <td>{x.bib}</td>
                    <td>{x.name}</td>
                    <td>{x.sponsor}</td>
                    <td>{x.laps}/{race.laps}</td>
                    <td>
                      {x.time == null ? '—' : fmt(x.time)}
                    </td>
                  </tr>
                ))}
              </tbody>

            </table>
          </div>
        </>
      )}

      {confirmFinish && (
        <ConfirmDialog
          title="¿Finalizar la carrera?"
          description="Se detendrá el cronómetro y ya no podrás registrar nuevas vueltas en esta competencia. Los tiempos registrados se conservarán."
          context={race.name}
          confirmLabel="Finalizar carrera"
          onCancel={() => setConfirmFinish(false)}
          onConfirm={() => {
            setConfirmFinish(false);
            act('clock', { action: 'finish' });
          }}
        />
      )}

    </article>
  );
}