export function events(app, db, auth, log) {
  function validatePoster(value) {
    if (['', '/events/5k.jpg', '/events/vida.jpg'].includes(value)) return value;
    if (typeof value === 'string' && value.length <= 600000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value)) {
      const bytes = Buffer.from(value.slice(23), 'base64');
      if (bytes.length > 4 && bytes[0] === 255 && bytes[1] === 216 && bytes.at(-2) === 255 && bytes.at(-1) === 217) return value;
    }
    throw Error('Cartel inválido');
  }


  // ==========================================
  // BASE DE DATOS
  // ==========================================

  db.exec(`
    CREATE TABLE IF NOT EXISTS races (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      date TEXT NOT NULL,
      place TEXT NOT NULL,
      fee INTEGER NOT NULL CHECK(fee >= 0),
      laps INTEGER NOT NULL CHECK(laps > 0),
      poster TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'abierta'
    );

    CREATE TABLE IF NOT EXISTS entries (
      id INTEGER PRIMARY KEY,
      race INTEGER NOT NULL REFERENCES races(id),
      uid INTEGER REFERENCES users(id),
      name TEXT NOT NULL,
      matricula TEXT NOT NULL,
      bib TEXT NOT NULL,
      sponsor TEXT NOT NULL,
      attendance TEXT NOT NULL DEFAULT 'pendiente',
      registered_by INTEGER REFERENCES users(id),
      received_by INTEGER REFERENCES users(id),
      UNIQUE(race, bib),
      UNIQUE(race, matricula)
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY,
      entry INTEGER NOT NULL REFERENCES entries(id),
      amount INTEGER NOT NULL CHECK(amount > 0),
      method TEXT NOT NULL,
      actor INTEGER REFERENCES users(id),
      created TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS staff (
      race INTEGER REFERENCES races(id),
      uid INTEGER REFERENCES users(id),
      PRIMARY KEY(race, uid)
    );

    CREATE TABLE IF NOT EXISTS race_seed (
      id INTEGER PRIMARY KEY
    );

    CREATE TABLE IF NOT EXISTS clocks (
      race INTEGER PRIMARY KEY REFERENCES races(id),
      state TEXT NOT NULL DEFAULT 'idle',
      elapsed INTEGER NOT NULL DEFAULT 0,
      started INTEGER
    );

    CREATE TABLE IF NOT EXISTS lap_marks (
      id INTEGER PRIMARY KEY,
      entry INTEGER REFERENCES entries(id),
      elapsed INTEGER NOT NULL,
      actor INTEGER REFERENCES users(id),
      created TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS bib_delivery (
      entry INTEGER PRIMARY KEY REFERENCES entries(id),
      actor INTEGER REFERENCES users(id),
      created TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // ==========================================
  // CARRERAS PREDETERMINADAS
  // ==========================================

  if (!db.prepare(
    'SELECT id FROM race_seed WHERE id = 1'
  ).get()) {

    db.exec('BEGIN');

    try {

      const s = db.prepare(`
        INSERT INTO races (
          name, date, place, fee, laps, poster
        )
        VALUES (?, ?, ?, ?, ?, ?)
      `);

      s.run(
        'Corre hacia el Futuro 5K',
        '',
        'UTXJ',
        0,
        1,
        '/events/5k.jpg'
      );

      s.run(
        'Entre la Vida y la Muerte',
        '',
        'UTXJ',
        0,
        3,
        '/events/vida.jpg'
      );

      db.exec(`
        INSERT INTO race_seed VALUES (1);
        COMMIT;
      `);

    } catch (e) {

      db.exec('ROLLBACK');
      throw e;

    }
  }

  // ==========================================
  // PERMISOS DE USUARIO
  // ==========================================

  const allow = (...roles) => (req, res, next) => {

    if (
      req.user.role === 'superadmin' ||
      roles.includes(req.user.role)
    ) {
      return next();
    }

    return res.status(403).json({
      error: 'Sin permiso'
    });

  };

  // ==========================================
  // VALIDACIÓN DE TEXTOS
  // ==========================================

  const text = (v, max = 120) => {

    const s = String(v ?? '').trim();

    if (!s || s.length > max) {
      throw Error('Campo obligatorio o demasiado largo');
    }

    return s;

  };

  // ==========================================
  // VALIDACIÓN DE IMPORTES
  // ==========================================

  const money = v => {

    const n = Number(v);

    if (
      !Number.isFinite(n) ||
      n < 0 ||
      n > 1000000
    ) {
      throw Error('Importe inválido');
    }

    return Math.round(n * 100);

  };

  // ==========================================
  // BUSCAR CARRERA
  // ==========================================

  const race = id => {

    const r = db.prepare(`
      SELECT *
      FROM races
      WHERE id = ?
    `).get(Number(id));

    if (!r) {
      throw Error('Carrera no encontrada');
    }

    return r;

  };

  // ==========================================
  // VALIDAR ASIGNACIÓN A CARRERA
  // ==========================================

  const scoped = (req, id) => {

    if ([
      'superadmin',
      'organizador',
      'participante',
      'observador'
    ].includes(req.user.role)) {
      return;
    }

    const assigned = db.prepare(`
      SELECT 1
      FROM staff
      WHERE race = ?
      AND uid = ?
    `).get(id, req.user.id);

    if (!assigned) {
      throw Error('No estás asignado a esta carrera');
    }

  };

  // ==========================================
  // BUSCAR INSCRIPCIÓN
  // ==========================================

  const entry = (req, id) => {

    const e = db.prepare(`
      SELECT *
      FROM entries
      WHERE id = ?
    `).get(Number(id));

    if (!e) {
      throw Error('Inscripción no encontrada');
    }

    scoped(req, e.race);

    return e;

  };

  // ==========================================
  // OBTENER CARRERAS
  // ==========================================

  app.get(
    '/api/races',
    auth,
    (req, res) => {

      const rows = db.prepare(`
        SELECT *
        FROM races
        ORDER BY id DESC
      `).all();

      const result = rows.filter(r =>

        [
          'superadmin',
          'organizador',
          'participante',
          'observador'
        ].includes(req.user.role)

        ||

        db.prepare(`
          SELECT 1
          FROM staff
          WHERE race = ?
          AND uid = ?
        `).get(r.id, req.user.id)

      );

      res.json(result);

    }
  );

  // ==========================================
  // CREAR CARRERA
  // ==========================================

  app.post(
    '/api/races',
    auth,
    allow('organizador'),
    (req, res) => {

      const b = req.body;
      const l = Number(b.laps);

      if (
        !Number.isInteger(l) ||
        l < 1 ||
        l > 100
      ) {
        throw Error('Vueltas inválidas');
      }

      if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date)) {
        throw Error('Fecha requerida');
      }

      const poster = validatePoster(b.poster ?? '');

      const id = Number(

        db.prepare(`
          INSERT INTO races (
            name,
            date,
            place,
            fee,
            laps,
            poster
          )
          VALUES (?, ?, ?, ?, ?, ?)
        `).run(
          text(b.name),
          b.date,
          text(b.place),
          money(b.fee),
          l,
          poster
        ).lastInsertRowid

      );

      log(req.user.id, `Carrera creada #${id}`);

      res.status(201).json({ id });

    }
  );

  // ==========================================
  // ACTUALIZAR DATOS Y ESTADO DE CARRERA
  // ==========================================

  app.patch(
    '/api/races/:id',
    auth,
    allow('organizador'),
    (req, res) => {

      const r = race(req.params.id);
      const b = req.body || {};

      const validStatuses = [
        'abierta',
        'cerrada',
        'finalizada',
        'cancelada'
      ];

      const validPosters = [
        '',
        '/events/5k.jpg',
        '/events/vida.jpg'
      ];

      // Permite actualizar solamente el estado, como hacía
      // la versión anterior, o editar todos los datos del evento.
      const name = b.name !== undefined
        ? text(b.name, 120)
        : r.name;

      const date = b.date !== undefined
        ? String(b.date).trim()
        : r.date;

      if (b.date !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        throw Error('Fecha inválida. Utiliza el formato AAAA-MM-DD');
      }

      const place = b.place !== undefined
        ? text(b.place, 160)
        : r.place;

      const fee = b.fee !== undefined
        ? money(b.fee)
        : r.fee;

      const laps = b.laps !== undefined
        ? Number(b.laps)
        : r.laps;

      const poster = b.poster !== undefined
        ? String(b.poster)
        : r.poster;

      const status = b.status !== undefined
        ? String(b.status)
        : r.status;

      if (!Number.isInteger(laps) || laps < 1 || laps > 100) {
        throw Error('El número de vueltas debe estar entre 1 y 100');
      }

      validatePoster(poster);

      if (!validStatuses.includes(status)) {
        throw Error('Estado de carrera inválido');
      }

      const changesEventData =
        b.name !== undefined ||
        b.date !== undefined ||
        b.place !== undefined ||
        b.fee !== undefined ||
        b.laps !== undefined ||
        b.poster !== undefined;

      const currentClock = db.prepare(`
        SELECT state
        FROM clocks
        WHERE race = ?
      `).get(r.id);

      if (changesEventData && currentClock?.state === 'running') {
        throw Error('No puedes editar los datos de una carrera mientras está en curso. Pausa o finaliza el cronómetro primero.');
      }

      // Evita que la cuota quede por debajo de lo que ya pagaron
      // los corredores inscritos.
      const totalPaid = db.prepare(`
        SELECT COALESCE(MAX(total), 0) AS amount FROM (SELECT SUM(p.amount) AS total FROM payments p JOIN entries e ON e.id = p.entry WHERE e.race = ? GROUP BY p.entry)
      `).get(r.id).amount;

      if (fee !== r.fee && fee < totalPaid && db.prepare(`
        SELECT 1
        FROM entries
        WHERE race = ?
      `).get(r.id)) {
        throw Error('La nueva cuota no puede ser menor que el mayor pago acumulado por un corredor.');
      }

      // No permite reducir las vueltas por debajo de las ya registradas.
      const maxRecordedLaps = db.prepare(`
        SELECT COALESCE(MAX(total), 0) AS total
        FROM (
          SELECT COUNT(*) AS total
          FROM lap_marks m
          JOIN entries e ON e.id = m.entry
          WHERE e.race = ?
          GROUP BY e.id
        )
      `).get(r.id).total;

      if (laps < maxRecordedLaps) {
        throw Error(`No puedes establecer ${laps} vueltas: ya existe un corredor con ${maxRecordedLaps} vueltas registradas.`);
      }

      db.prepare(`
        UPDATE races
        SET
          name = ?,
          date = ?,
          place = ?,
          fee = ?,
          laps = ?,
          poster = ?,
          status = ?
        WHERE id = ?
      `).run(
        name,
        date,
        place,
        fee,
        laps,
        poster,
        status,
        r.id
      );

      log(
        req.user.id,
        `Carrera actualizada #${r.id}: ${name} | Fecha: ${date} | Lugar: ${place} | Cuota: $${(fee / 100).toFixed(2)} MXN | Vueltas: ${laps} | Estado: ${status}`
      );

      const updated = race(r.id);

      res.json({
        ok: true,
        race: updated,
        message: 'Carrera actualizada correctamente'
      });

    }
  );

  // ==========================================
// ELIMINAR CARRERA DEFINITIVAMENTE
// ==========================================

app.delete(
  '/api/races/:id',
  auth,
  allow('organizador'),
  (req, res) => {

    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        error: 'Identificador de carrera inválido'
      });
    }

    let transaction = false;

    try {

      db.exec('BEGIN IMMEDIATE');
      transaction = true;

      const r = race(id);

      const clock = db.prepare(`
        SELECT state
        FROM clocks
        WHERE race = ?
      `).get(id);

      if (clock?.state === 'running') {
        throw Error(
          'No puedes eliminar una carrera que está en curso.'
        );
      }

      const entries = db.prepare(`
        SELECT COUNT(*) AS total
        FROM entries
        WHERE race = ?
      `).get(id).total;

      if (entries > 0) {
        throw Error(
          `Esta carrera tiene ${entries} corredores registrados. ` +
          'No se puede eliminar porque contiene información histórica. ' +
          'Cancela o archiva la carrera para conservar sus registros.'
        );
      }

      db.prepare(`
        DELETE FROM staff
        WHERE race = ?
      `).run(id);

      db.prepare(`
        DELETE FROM clocks
        WHERE race = ?
      `).run(id);

      db.prepare(`
        DELETE FROM races
        WHERE id = ?
      `).run(id);

      log(
        req.user.id,
        `Carrera eliminada definitivamente #${id}: ${r.name}`
      );

      db.exec('COMMIT');
      transaction = false;

      return res.json({
        ok: true,
        message: 'Carrera eliminada correctamente'
      });

    } catch (error) {

      if (transaction) {
        db.exec('ROLLBACK');
      }

      return res.status(400).json({
        error: error.message
      });

    }

  }
);

  // ==========================================
  // OBTENER PERSONAL DISPONIBLE
  // ==========================================

  app.get(
    '/api/staff',
    auth,
    allow('organizador'),
    (_, res) => {

      const rows = db.prepare(`
        SELECT id, name, role
        FROM users
        WHERE status = 'activo'
        AND role IN (
          'inscripciones',
          'recepcion',
          'cajero',
          'juez',
          'premiacion'
        )
      `).all();

      res.json(rows);

    }
  );

  // ==========================================
  // PERSONAL ASIGNADO A CARRERA
  // ==========================================

  app.get(
    '/api/races/:id/staff',
    auth,
    allow('organizador'),
    (req, res) => {

      const r = race(req.params.id);

      const rows = db.prepare(`
        SELECT
          s.uid,
          u.name,
          u.role
        FROM staff s
        JOIN users u ON u.id = s.uid
        WHERE s.race = ?
      `).all(r.id);

      res.json(rows);

    }
  );

  // ==========================================
  // ASIGNAR PERSONAL
  // ==========================================

  app.post(
    '/api/races/:id/staff',
    auth,
    allow('organizador'),
    (req, res) => {

      const r = race(req.params.id);

      const u = db.prepare(`
        SELECT id
        FROM users
        WHERE id = ?
        AND status = 'activo'
        AND role IN (
          'inscripciones',
          'recepcion',
          'cajero',
          'juez',
          'premiacion'
        )
      `).get(Number(req.body.uid));

      if (!u) {
        throw Error('Personal inválido');
      }

      db.prepare(`
        INSERT OR IGNORE INTO staff
        VALUES (?, ?)
      `).run(r.id, u.id);

      log(
        req.user.id,
        `Personal #${u.id} asignado a carrera #${r.id}`
      );

      res.json({ ok: true });

    }
  );

  // ==========================================
  // OBTENER CORREDORES INSCRITOS
  // ==========================================

  app.get(
    '/api/races/:id/entries',
    auth,
    allow(
      'organizador',
      'inscripciones',
      'recepcion',
      'cajero',
      'juez',
      'participante'
    ),
    (req, res) => {

      const r = race(req.params.id);

      scoped(req, r.id);

      const rows = db.prepare(`
        SELECT
          e.*,

          (
            SELECT created
            FROM bib_delivery
            WHERE entry = e.id
          ) AS delivered,

          u.name AS registrar,

          v.name AS receptor,

          COALESCE(
            (
              SELECT SUM(amount)
              FROM payments
              WHERE entry = e.id
            ),
            0
          ) AS paid,

          (
            SELECT COUNT(*)
            FROM lap_marks
            WHERE entry = e.id
          ) AS registered_laps

        FROM entries e

        LEFT JOIN users u
          ON u.id = e.registered_by

        LEFT JOIN users v
          ON v.id = e.received_by

        WHERE e.race = ?
      `).all(r.id);

      res.json(

        req.user.role === 'participante'

          ? rows.filter(e => e.uid === req.user.id)

          : rows

      );

    }
  );

  // ==========================================
  // REGISTRAR CORREDOR
  // ==========================================

  app.post(
    '/api/races/:id/entries',
    auth,
    allow(
      'organizador',
      'inscripciones',
      'participante'
    ),
    (req, res) => {

      const r = race(req.params.id);

      scoped(req, r.id);

      if (r.status !== 'abierta') {
        throw Error('Inscripciones cerradas');
      }

      const b = req.body;

      const self =
        req.user.role === 'participante';

      if (

        self &&

        db.prepare(`
          SELECT id
          FROM entries
          WHERE race = ?
          AND uid = ?
        `).get(r.id, req.user.id)

      ) {
        throw Error('Ya estás inscrito');
      }

      const bib = self

        ? `P-${req.user.id}`

        : text(b.bib, 30);

      const id = Number(

        db.prepare(`
          INSERT INTO entries (
            race,
            uid,
            name,
            matricula,
            bib,
            sponsor,
            registered_by
          )
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(
          r.id,
          self ? req.user.id : null,
          self ? req.user.name : text(b.name),
          text(b.matricula, 40),
          bib,
          text(b.sponsor || 'Sin patrocinador'),
          req.user.id
        ).lastInsertRowid

      );

      log(req.user.id, `Inscripción #${id}`);

      res.status(201).json({ id });

    }
  );

  // ==========================================
  // ELIMINAR CORREDOR DEFINITIVAMENTE
  // ==========================================

  app.delete(
    '/api/entries/:id',
    auth,
    allow('organizador'),
    (req, res) => {

      const id = Number(req.params.id);

      if (!Number.isSafeInteger(id) || id <= 0) {

        return res.status(400).json({
          error: 'Identificador de corredor inválido'
        });

      }

      let transaction = false;

      try {

        db.exec('BEGIN IMMEDIATE');

        transaction = true;

        // Buscar corredor.

        const e = db.prepare(`
          SELECT *
          FROM entries
          WHERE id = ?
        `).get(id);

        if (!e) {

          db.exec('ROLLBACK');

          transaction = false;

          return res.status(404).json({
            error: 'Corredor no encontrado'
          });

        }

        scoped(req, e.race);

        const r = race(e.race);

        const isSuperadmin =
          req.user.role === 'superadmin';

        // Consultar pagos registrados.

        const payments = db.prepare(`
          SELECT
            COUNT(*) AS total,
            COALESCE(SUM(amount), 0) AS amount
          FROM payments
          WHERE entry = ?
        `).get(e.id);

        // Consultar vueltas registradas.

        const laps = db.prepare(`
          SELECT COUNT(*) AS total
          FROM lap_marks
          WHERE entry = ?
        `).get(e.id);

        // Consultar entrega de dorsal.

        const delivered = db.prepare(`
          SELECT entry
          FROM bib_delivery
          WHERE entry = ?
        `).get(e.id);

        // Consultar estado del cronómetro.

        const currentClock = db.prepare(`
          SELECT state
          FROM clocks
          WHERE race = ?
        `).get(r.id);

        // Bloquear eliminación durante la competencia.

        if (currentClock?.state === 'running') {

          throw Error(
            'No puedes eliminar corredores mientras la carrera está en curso.'
          );

        }

        // Restricciones exclusivas del organizador.
        // El superadministrador puede eliminar
        // registros relacionados.

        if (!isSuperadmin) {

          if (payments.total > 0) {

            throw Error(
              'El corredor tiene pagos registrados. Solo el superadministrador puede eliminarlo definitivamente.'
            );

          }

          if (laps.total > 0) {

            throw Error(
              'El corredor tiene vueltas registradas. Solo el superadministrador puede eliminarlo definitivamente.'
            );

          }

          if (delivered) {

            throw Error(
              'El corredor ya recibió su dorsal.'
            );

          }

          if (r.status === 'finalizada') {

            throw Error(
              'La carrera ya ha finalizado.'
            );

          }

        }

        // Eliminar pagos asociados.

        db.prepare(`
          DELETE FROM payments
          WHERE entry = ?
        `).run(e.id);

        // Eliminar vueltas registradas.

        db.prepare(`
          DELETE FROM lap_marks
          WHERE entry = ?
        `).run(e.id);

        // Eliminar registro de entrega de dorsal.

        db.prepare(`
          DELETE FROM bib_delivery
          WHERE entry = ?
        `).run(e.id);

        // Eliminar inscripción del corredor.

        db.prepare(`
          DELETE FROM entries
          WHERE id = ?
        `).run(e.id);

        // Registrar todos los detalles en auditoría.

        log(
          req.user.id,

          `Eliminación definitiva de corredor #${e.id} | ` +

          `Nombre: ${e.name} | ` +

          `Dorsal: ${e.bib} | ` +

          `Carrera: ${r.name} | ` +

          `Patrocinador: ${e.sponsor} | ` +

          `Pagos eliminados: $${(payments.amount / 100).toFixed(2)} MXN | ` +

          `Cantidad de pagos: ${payments.total} | ` +

          `Vueltas eliminadas: ${laps.total} | ` +

          `Dorsal entregado: ${delivered ? 'Sí' : 'No'}`

        );

        // Confirmar eliminación.

        db.exec('COMMIT');

        transaction = false;

        return res.json({

          ok: true,

          id: e.id,

          message: 'Corredor eliminado correctamente',

          deletedPayments: payments.total,

          deletedAmount: payments.amount,

          deletedLaps: laps.total

        });

      } catch (error) {

        if (transaction) {
          db.exec('ROLLBACK');
        }

        return res.status(400).json({

          error:
            error.message ||
            'No se pudo eliminar el corredor'

        });

      }

    }
  );

  // ==========================================
  // REGISTRAR ASISTENCIA
  // ==========================================

  app.patch(
    '/api/entries/:id/attendance',
    auth,
    allow('organizador', 'recepcion'),
    (req, res) => {

      const e = entry(req, req.params.id);

      if (![
        'pendiente',
        'presente',
        'ausente'
      ].includes(req.body.attendance)) {

        throw Error('Asistencia inválida');

      }

      db.prepare(`
        UPDATE entries
        SET attendance = ?,
            received_by = ?
        WHERE id = ?
      `).run(
        req.body.attendance,
        req.user.id,
        e.id
      );

      log(
        req.user.id,
        `Asistencia #${e.id}: ${req.body.attendance}`
      );

      res.json({ ok: true });

    }
  );

  // ==========================================
  // REGISTRAR PAGO
  // ==========================================

  app.post(
    '/api/entries/:id/payments',
    auth,
    allow('cajero'),
    (req, res) => {

      const e = entry(req, req.params.id);

      const a = money(req.body.amount);

      const r = race(e.race);

      const paid = db.prepare(`
        SELECT
          COALESCE(SUM(amount), 0) AS n
        FROM payments
        WHERE entry = ?
      `).get(e.id).n;

      if (a <= 0 || paid + a > r.fee) {

        throw Error(
          'Pago superior al adeudo o inválido'
        );

      }

      if (![
        'efectivo',
        'transferencia',
        'tarjeta'
      ].includes(req.body.method)) {

        throw Error('Método inválido');

      }

      db.prepare(`
        INSERT INTO payments (
          entry,
          amount,
          method,
          actor
        )
        VALUES (?, ?, ?, ?)
      `).run(
        e.id,
        a,
        req.body.method,
        req.user.id
      );

      log(
        req.user.id,
        `Pago de inscripción #${e.id}`
      );

      res.status(201).json({ ok: true });

    }
  );

  // ==========================================
  // HISTORIAL DE PAGOS
  // ==========================================

  app.get(
    '/api/races/:id/payments',
    auth,
    allow('organizador', 'cajero'),
    (req, res) => {

      const r = race(req.params.id);

      scoped(req, r.id);

      const rows = db.prepare(`
        SELECT
          p.*,
          e.name,
          u.name AS cashier

        FROM payments p

        JOIN entries e
          ON e.id = p.entry

        JOIN users u
          ON u.id = p.actor

        WHERE e.race = ?

        ORDER BY p.id DESC
      `).all(r.id);

      res.json(rows);

    }
  );

  // ==========================================
  // OBTENER CRONÓMETRO
  // ==========================================

  const clock = id => {

    db.prepare(`
      INSERT OR IGNORE INTO clocks (race)
      VALUES (?)
    `).run(id);

    return db.prepare(`
      SELECT *
      FROM clocks
      WHERE race = ?
    `).get(id);

  };

  // ==========================================
  // CALCULAR TIEMPO TRANSCURRIDO
  // ==========================================

  const elapsed = c =>

    c.elapsed +

    (
      c.state === 'running'

        ? Math.max(
            0,
            Date.now() - c.started
          )

        : 0
    );

  // ==========================================
  // OBTENER TIEMPOS Y CLASIFICACIÓN
  // ==========================================

  app.get(
    '/api/races/:id/timing',
    auth,
    (req, res) => {

      const r = race(req.params.id);

      scoped(req, r.id);

      const c = clock(r.id);

      const rows = db.prepare(`
        SELECT
          e.id,
          e.name,
          e.bib,
          e.sponsor,
          COUNT(m.id) AS laps,
          MAX(m.elapsed) AS time

        FROM entries e

        LEFT JOIN lap_marks m
          ON m.entry = e.id

        WHERE e.race = ?

        GROUP BY e.id

        ORDER BY
          laps DESC,
          time ASC,
          e.id
      `).all(r.id);

      res.json({
        state: c.state,
        elapsed: elapsed(c),
        rows
      });

    }
  );

  // ==========================================
  // CONTROLAR CRONÓMETRO
  // ==========================================

  app.post(
    '/api/races/:id/clock',
    auth,
    allow('juez', 'organizador'),
    (req, res) => {

      const r = race(req.params.id);

      scoped(req, r.id);

      const c = clock(r.id);

      const a = req.body.action;

      let state;

      let started = null;

      const n = elapsed(c);

      // Iniciar o reanudar.

      if (
        a === 'start' &&
        ['idle', 'paused'].includes(c.state)
      ) {

        if (
          r.status === 'cancelada' ||
          r.status === 'finalizada'
        ) {

          throw Error('Carrera no disponible');

        }

        state = 'running';

        started = Date.now();

      }

      // Pausar.

      else if (
        a === 'pause' &&
        c.state === 'running'
      ) {

        state = 'paused';

      }

      // Finalizar.

      else if (
        a === 'finish' &&
        ['running', 'paused'].includes(c.state)
      ) {

        state = 'finished';

      }

      // Validar acción.

      else {

        throw Error('Transición inválida');

      }

      // Actualizar cronómetro.

      db.prepare(`
        UPDATE clocks
        SET
          state = ?,
          elapsed = ?,
          started = ?
        WHERE race = ?
      `).run(
        state,
        n,
        started,
        r.id
      );

      // Cerrar inscripciones.

      if (state === 'running') {

        db.prepare(`
          UPDATE races
          SET status = 'cerrada'
          WHERE id = ?
        `).run(r.id);

      }

      // Finalizar competencia.

      if (state === 'finished') {

        db.prepare(`
          UPDATE races
          SET status = 'finalizada'
          WHERE id = ?
        `).run(r.id);

      }

      log(
        req.user.id,
        `Cronómetro #${r.id}: ${a}`
      );

      res.json({ ok: true });

    }
  );

  // ==========================================
  // REGISTRAR VUELTAS
  // ==========================================

  app.post(
    '/api/races/:id/laps',
    auth,
    allow('juez', 'organizador'),
    (req, res) => {

      const r = race(req.params.id);

      scoped(req, r.id);

      const c = clock(r.id);

      if (c.state !== 'running') {

        throw Error('Cronómetro detenido');

      }

      const e = db.prepare(`
        SELECT *
        FROM entries
        WHERE race = ?
        AND bib = ?
      `).get(
        r.id,
        text(req.body.bib, 30)
      );

      if (
        !e ||
        e.attendance !== 'presente'
      ) {

        throw Error(
          'Dorsal no encontrado o corredor no presente'
        );

      }

      const m = db.prepare(`
        SELECT
          COUNT(*) AS n,
          MAX(elapsed) AS last
        FROM lap_marks
        WHERE entry = ?
      `).get(e.id);

      const n = elapsed(c);

      if (m.n >= r.laps) {

        throw Error('Corredor ya finalizó');

      }

      if (
        m.last !== null &&
        n - m.last < 1000
      ) {

        throw Error('Marca duplicada');

      }

      db.prepare(`
        INSERT INTO lap_marks (
          entry,
          elapsed,
          actor
        )
        VALUES (?, ?, ?)
      `).run(
        e.id,
        n,
        req.user.id
      );

      log(
        req.user.id,
        `Vuelta registrada #${e.id}`
      );

      res.json({ ok: true });

    }
  );

  // ==========================================
  // ENTREGAR DORSAL
  // ==========================================

  app.post(
    '/api/entries/:id/bib',
    auth,
    allow('recepcion', 'organizador'),
    (req, res) => {

      const e = entry(req, req.params.id);

      const r = race(e.race);

      const paid = db.prepare(`
        SELECT
          COALESCE(SUM(amount), 0) AS n
        FROM payments
        WHERE entry = ?
      `).get(e.id).n;

      if (
        e.attendance !== 'presente' ||
        paid < r.fee
      ) {

        throw Error(
          'Requiere asistencia y pago completo'
        );

      }

      db.prepare(`
        INSERT OR IGNORE INTO bib_delivery (
          entry,
          actor
        )
        VALUES (?, ?)
      `).run(
        e.id,
        req.user.id
      );

      log(
        req.user.id,
        `Dorsal entregado #${e.id}`
      );

      res.json({ ok: true });

    }
  );

}