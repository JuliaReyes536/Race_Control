export function events(app, db, auth, log) {

  function validatePoster(value) {

    if (['', '/events/5k.jpg', '/events/vida.jpg'].includes(value)) {
      return value;
    }

    if (
      typeof value === 'string' &&
      value.length <= 600000 &&
      /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value)
    ) {

      const bytes = Buffer.from(value.slice(23), 'base64');

      if (
        bytes.length > 4 &&
        bytes[0] === 255 &&
        bytes[1] === 216 &&
        bytes.at(-2) === 255 &&
        bytes.at(-1) === 217
      ) {
        return value;
      }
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
          name,
          date,
          place,
          fee,
          laps,
          poster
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

      throw Error(
        'Campo obligatorio o demasiado largo'
      );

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

    if (
      ['superadmin', 'organizador'].includes(
        req.user.role
      )
    ) {

      return;

    }

    const assigned = db.prepare(`
      SELECT 1
      FROM staff s
      JOIN users u
        ON u.id = s.uid
      WHERE s.race = ?
      AND s.uid = ?
      AND u.status = 'activo'
    `).get(
      id,
      req.user.id
    );

    if (!assigned) {

      throw Error(
        'No estás asignado a esta carrera'
      );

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

      throw Error(
        'Inscripción no encontrada'
      );

    }

    scoped(req, e.race);

    return e;

  };

  // ==========================================
  // OBTENER CARRERAS
  // ==========================================

  app.get('/api/races', auth, (req, res) => {

    const rows = db.prepare(`
      SELECT *
      FROM races
      ORDER BY id DESC
    `).all();

    const result = rows.filter(r =>

      ['superadmin', 'organizador'].includes(
        req.user.role
      )

      ||

      db.prepare(`
        SELECT 1
        FROM staff
        WHERE race = ?
        AND uid = ?
      `).get(
        r.id,
        req.user.id
      )

    );

    res.json(result);

  });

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

      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(b.date)
      ) {

        throw Error('Fecha requerida');

      }

      const poster = validatePoster(
        b.poster ?? ''
      );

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

      log(
        req.user.id,
        `Carrera creada #${id}`
      );

      res.status(201).json({
        id
      });

    }
  );

  // ==========================================
  // ACTUALIZAR CARRERA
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

      const name = b.name !== undefined
        ? text(b.name, 120)
        : r.name;

      const date = b.date !== undefined
        ? String(b.date).trim()
        : r.date;

      if (
        b.date !== undefined &&
        !/^\d{4}-\d{2}-\d{2}$/.test(date)
      ) {

        throw Error(
          'Fecha inválida. Utiliza el formato AAAA-MM-DD'
        );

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

      if (
        !Number.isInteger(laps) ||
        laps < 1 ||
        laps > 100
      ) {

        throw Error(
          'El número de vueltas debe estar entre 1 y 100'
        );

      }

      validatePoster(poster);

      if (!validStatuses.includes(status)) {

        throw Error(
          'Estado de carrera inválido'
        );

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

      if (
        changesEventData &&
        currentClock?.state === 'running'
      ) {

        throw Error(
          'No puedes editar los datos de una carrera mientras está en curso. Pausa o finaliza el cronómetro primero.'
        );

      }

      const maxPaid = db.prepare(`
        SELECT COALESCE(MAX(total), 0) AS n
        FROM (
          SELECT SUM(p.amount) AS total
          FROM payments p
          JOIN entries e
            ON e.id = p.entry
          WHERE e.race = ?
          GROUP BY e.id
        )
      `).get(r.id).n;

      if (fee < maxPaid) {

        throw Error(
          'La cuota no puede ser menor que los pagos ya registrados'
        );

      }

      const maxLaps = db.prepare(`
        SELECT COALESCE(MAX(total), 0) AS n
        FROM (
          SELECT COUNT(m.id) AS total
          FROM lap_marks m
          JOIN entries e
            ON e.id = m.entry
          WHERE e.race = ?
          GROUP BY e.id
        )
      `).get(r.id).n;

      if (laps < maxLaps) {

        throw Error(
          'El número de vueltas no puede ser menor que las vueltas ya registradas'
        );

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
        `Carrera actualizada #${r.id}`
      );

      res.json({
        ok: true,
        message: 'Carrera actualizada correctamente'
      });

    }
  );

  // ==========================================
  // ELIMINAR CARRERA
  // ==========================================

  app.delete(
    '/api/races/:id',
    auth,
    allow('organizador'),
    (req, res) => {

      const r = race(req.params.id);

      const currentClock = db.prepare(`
        SELECT state
        FROM clocks
        WHERE race = ?
      `).get(r.id);

      if (currentClock?.state === 'running') {

        throw Error(
          'No puedes eliminar una carrera mientras está en curso'
        );

      }

      const totalEntries = db.prepare(`
        SELECT COUNT(*) AS n
        FROM entries
        WHERE race = ?
      `).get(r.id).n;

      if (totalEntries > 0) {

        throw Error(
          'No puedes eliminar una carrera con corredores registrados'
        );

      }

      db.exec('BEGIN');

      try {

        db.prepare(`
          DELETE FROM staff
          WHERE race = ?
        `).run(r.id);

        db.prepare(`
          DELETE FROM clocks
          WHERE race = ?
        `).run(r.id);

        db.prepare(`
          DELETE FROM races
          WHERE id = ?
        `).run(r.id);

        log(
          req.user.id,
          `Carrera eliminada #${r.id}: ${r.name}`
        );

        db.exec('COMMIT');

      } catch (error) {

        db.exec('ROLLBACK');

        throw error;

      }

      res.json({
        ok: true,
        message: 'Carrera eliminada correctamente'
      });

    }
  );

  // ==========================================
  // PERSONAL DISPONIBLE
  // ==========================================

  app.get(
    '/api/staff',
    auth,
    allow('organizador'),
    (_, res) => {

      const rows = db.prepare(`
        SELECT
          id,
          name,
          role
        FROM users
        WHERE status = 'activo'
        AND role IN (
          'recepcion',
          'cajero',
          'juez'
        )
        ORDER BY name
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
          u.id,
          u.name,
          u.role
        FROM staff s
        JOIN users u
          ON u.id = s.uid
        WHERE s.race = ?
        AND u.status = 'activo'
        ORDER BY u.name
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

      const uid = Number(req.body.uid);

      const user = db.prepare(`
        SELECT
          id,
          name,
          role
        FROM users
        WHERE id = ?
        AND status = 'activo'
        AND role IN (
          'recepcion',
          'cajero',
          'juez'
        )
      `).get(uid);

      if (!user) {

        throw Error(
          'El usuario no está disponible para asignarse a esta carrera'
        );

      }

      db.prepare(`
        INSERT OR IGNORE INTO staff (
          race,
          uid
        )
        VALUES (?, ?)
      `).run(
        r.id,
        uid
      );

      log(
        req.user.id,
        `Personal asignado #${uid} a carrera #${r.id}`
      );

      res.json({
        ok: true,
        message: 'Personal asignado correctamente'
      });

    }
  );

  // ==========================================
  // CONSULTAR INSCRIPCIONES
  // ==========================================

  app.get(
    '/api/races/:id/entries',
    auth,
    allow(
      'organizador',
      'recepcion',
      'cajero',
      'juez'
    ),
    (req, res) => {

      const r = race(req.params.id);

      scoped(req, r.id);

      const rows = db.prepare(`
        SELECT
          e.*,

          CASE
            WHEN b.entry IS NOT NULL THEN 1
            ELSE 0
          END AS delivered,

          registrar.name AS registrar,

          receptor.name AS receptor,

          COALESCE((
            SELECT SUM(p.amount)
            FROM payments p
            WHERE p.entry = e.id
          ), 0) AS paid,

          (
            SELECT COUNT(*)
            FROM lap_marks m
            WHERE m.entry = e.id
          ) AS registered_laps

        FROM entries e

        LEFT JOIN bib_delivery b
          ON b.entry = e.id

        LEFT JOIN users registrar
          ON registrar.id = e.registered_by

        LEFT JOIN users receptor
          ON receptor.id = e.received_by

        WHERE e.race = ?

        ORDER BY e.id DESC
      `).all(r.id);

      res.json(rows);

    }
  );

  // ==========================================
  // REGISTRAR CORREDOR
  // ==========================================

  app.post(
    '/api/races/:id/entries',
    auth,
    allow('organizador', 'recepcion'),
    (req, res) => {

      const r = race(req.params.id);

      scoped(req, r.id);

      if (r.status !== 'abierta') {

        throw Error(
          'Las inscripciones de esta carrera no están abiertas'
        );

      }

      const b = req.body || {};

      const name = text(b.name, 120);

      const matricula = text(
        b.matricula,
        40
      );

      const bib = text(b.bib, 30);

      const sponsor = text(
        b.sponsor || 'Sin patrocinador',
        120
      );

      const existingBib = db.prepare(`
        SELECT id
        FROM entries
        WHERE race = ?
        AND bib = ?
      `).get(
        r.id,
        bib
      );

      if (existingBib) {

        return res.status(400).json({
          error:
            `El dorsal ${bib} ya está registrado en esta carrera.`
        });

      }

      const existingMatricula = db.prepare(`
        SELECT id
        FROM entries
        WHERE race = ?
        AND matricula = ?
      `).get(
        r.id,
        matricula
      );

      if (existingMatricula) {

        return res.status(400).json({
          error:
            `La matrícula o identificador ${matricula} ya está registrado en esta carrera.`
        });

      }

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
          null,
          name,
          matricula,
          bib,
          sponsor,
          req.user.id
        ).lastInsertRowid

      );

      log(
        req.user.id,
        `Corredor registrado #${id}: ${name}`
      );

      res.status(201).json({
        id,
        message: 'Corredor registrado correctamente'
      });

    }
  );

  // ==========================================
  // ELIMINAR CORREDOR
  // ==========================================

  app.delete(
    '/api/entries/:id',
    auth,
    allow('organizador'),
    (req, res) => {

      const e = entry(
        req,
        req.params.id
      );

      const r = race(e.race);

      const currentClock = db.prepare(`
        SELECT state
        FROM clocks
        WHERE race = ?
      `).get(r.id);

      if (currentClock?.state === 'running') {

        throw Error(
          'No puedes eliminar corredores mientras la competencia está en curso'
        );

      }

      const paymentCount = db.prepare(`
        SELECT COUNT(*) AS n
        FROM payments
        WHERE entry = ?
      `).get(e.id).n;

      const lapCount = db.prepare(`
        SELECT COUNT(*) AS n
        FROM lap_marks
        WHERE entry = ?
      `).get(e.id).n;

      const delivered = db.prepare(`
        SELECT entry
        FROM bib_delivery
        WHERE entry = ?
      `).get(e.id);

      if (
        req.user.role !== 'superadmin' &&
        (
          paymentCount > 0 ||
          lapCount > 0 ||
          delivered ||
          r.status === 'finalizada'
        )
      ) {

        throw Error(
          'El corredor tiene operaciones registradas y solo el superadministrador puede eliminarlo'
        );

      }

      db.exec('BEGIN');

      try {

        db.prepare(`
          DELETE FROM payments
          WHERE entry = ?
        `).run(e.id);

        db.prepare(`
          DELETE FROM lap_marks
          WHERE entry = ?
        `).run(e.id);

        db.prepare(`
          DELETE FROM bib_delivery
          WHERE entry = ?
        `).run(e.id);

        db.prepare(`
          DELETE FROM entries
          WHERE id = ?
        `).run(e.id);

        log(
          req.user.id,
          `Corredor eliminado #${e.id}: ${e.name}`
        );

        db.exec('COMMIT');

      } catch (error) {

        db.exec('ROLLBACK');

        throw error;

      }

      res.json({
        ok: true,
        message: 'Corredor eliminado correctamente'
      });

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

      const e = entry(
        req,
        req.params.id
      );

      const attendance = req.body.attendance;

      if (![
        'pendiente',
        'presente',
        'ausente'
      ].includes(attendance)) {

        throw Error(
          'Estado de asistencia inválido'
        );

      }

      db.prepare(`
        UPDATE entries
        SET
          attendance = ?,
          received_by = ?
        WHERE id = ?
      `).run(
        attendance,
        req.user.id,
        e.id
      );

      log(
        req.user.id,
        `Asistencia #${e.id}: ${attendance}`
      );

      res.json({
        ok: true,
        message: 'Asistencia actualizada correctamente'
      });

    }
  );

  // ==========================================
  // REGISTRAR PAGOS
  // ==========================================

  app.post(
    '/api/entries/:id/payments',
    auth,
    allow('cajero'),
    (req, res) => {

      const e = entry(
        req,
        req.params.id
      );

      const a = money(req.body.amount);

      const r = race(e.race);

      const paid = db.prepare(`
        SELECT COALESCE(SUM(amount), 0) AS n
        FROM payments
        WHERE entry = ?
      `).get(e.id).n;

      if (
        a <= 0 ||
        paid + a > r.fee
      ) {

        throw Error(
          'Pago superior al adeudo o inválido'
        );

      }

      if (![
        'efectivo',
        'transferencia',
        'tarjeta'
      ].includes(req.body.method)) {

        throw Error(
          'Método inválido'
        );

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

      res.status(201).json({
        ok: true
      });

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
      INSERT OR IGNORE INTO clocks (
        race
      )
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
    allow(
      'organizador',
      'recepcion',
      'juez'
    ),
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
          e.attendance,

          COUNT(m.id) AS laps,

          MAX(m.elapsed) AS time,

          CASE
            WHEN e.attendance = 'presente'
            THEN 1
            ELSE 0
          END AS eligible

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
    allow('juez'),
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

          throw Error(
            'Carrera no disponible'
          );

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

      else {

        throw Error(
          'Transición inválida'
        );

      }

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

      if (state === 'running') {

        db.prepare(`
          UPDATE races
          SET status = 'cerrada'
          WHERE id = ?
        `).run(r.id);

      }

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

      res.json({
        ok: true
      });

    }
  );

  // ==========================================
  // REGISTRAR VUELTAS
  // ==========================================

  app.post(
    '/api/races/:id/laps',
    auth,
    allow('juez'),
    (req, res) => {

      const r = race(req.params.id);

      scoped(req, r.id);

      const c = clock(r.id);

      if (c.state !== 'running') {

        return res.status(400).json({
          error:
            'El cronómetro debe estar en marcha para registrar vueltas.'
        });

      }

      const bib = String(
        req.body?.bib ?? ''
      ).trim();

      if (
        !bib ||
        bib.length > 30
      ) {

        return res.status(400).json({
          error:
            'Ingresa un número de dorsal válido.'
        });

      }

      const e = db.prepare(`
        SELECT *
        FROM entries
        WHERE race = ?
        AND bib = ?
      `).get(
        r.id,
        bib
      );

      if (!e) {

        return res.status(400).json({
          error:
            `El dorsal ${bib} no está registrado en esta carrera. Verifica el número ingresado.`
        });

      }

      if (e.attendance !== 'presente') {

        return res.status(400).json({

          error:
            `El corredor ${e.name}, con dorsal ${e.bib}, no está marcado como presente. Solicita a Recepción que confirme su asistencia.`,

          attendance: e.attendance,

          bib: e.bib

        });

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

        return res.status(400).json({
          error:
            `El corredor ${e.name} ya completó las ${r.laps} vueltas de la competencia.`
        });

      }

      if (
        m.last !== null &&
        n - m.last < 1000
      ) {

        return res.status(400).json({
          error:
            `Se detectó un registro duplicado para el dorsal ${e.bib}.`
        });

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

      const completedLaps =
        Number(m.n) + 1;

      const finished =
        completedLaps >= r.laps;

      log(
        req.user.id,
        `Vuelta registrada | ` +
        `Carrera: ${r.name} | ` +
        `Corredor: ${e.name} | ` +
        `Dorsal: ${e.bib} | ` +
        `Vueltas: ${completedLaps}/${r.laps} | ` +
        `Tiempo: ${n} ms`
      );

      return res.json({

        ok: true,

        message: finished

          ? `${e.name} ha finalizado la competencia.`

          : `Vuelta ${completedLaps} de ${r.laps} registrada correctamente.`,

        runner: {
          id: e.id,
          name: e.name,
          bib: e.bib,
          sponsor: e.sponsor
        },

        laps: completedLaps,

        totalLaps: r.laps,

        remainingLaps:
          r.laps - completedLaps,

        elapsed: n,

        finished

      });

    }
  );

  // ==========================================
  // ENTREGAR DORSAL - CORREGIDO
  // ==========================================

  app.post(
    '/api/entries/:id/bib',
    auth,
    allow('recepcion', 'organizador'),
    (req, res) => {

      // Iniciar transacción.

      db.exec('BEGIN IMMEDIATE');

      try {

        // Buscar inscripción.

        const e = entry(
          req,
          req.params.id
        );

        // Buscar carrera.

        const r = race(e.race);

        // Validar si el dorsal ya fue entregado.

        const existingDelivery = db.prepare(`
          SELECT
            entry,
            actor,
            created
          FROM bib_delivery
          WHERE entry = ?
        `).get(e.id);

        if (existingDelivery) {

          db.exec('ROLLBACK');

          return res.status(409).json({

            error:
              `El dorsal ${e.bib} ya fue entregado anteriormente.`,

            delivered: true

          });

        }

        // Validar asistencia del corredor.

        if (e.attendance !== 'presente') {

          db.exec('ROLLBACK');

          return res.status(400).json({

            error:
              `El corredor ${e.name} debe estar marcado como presente antes de recibir su dorsal.`,

            attendance: e.attendance

          });

        }

        // Consultar total pagado.

        const paid = db.prepare(`
          SELECT COALESCE(SUM(amount), 0) AS n
          FROM payments
          WHERE entry = ?
        `).get(e.id).n;

        // Validar pago completo.

        if (paid < r.fee) {

          const remaining =
            (r.fee - paid) / 100;

          db.exec('ROLLBACK');

          return res.status(400).json({

            error:
              `El corredor ${e.name} tiene un adeudo pendiente de $${remaining.toFixed(2)} MXN.`,

            remaining,

            paid: paid / 100,

            fee: r.fee / 100

          });

        }

        // Registrar entrega.
        // Se utilizan dos columnas y dos parámetros.
        // La fecha se genera automáticamente.

        const delivery = db.prepare(`
          INSERT INTO bib_delivery (
            entry,
            actor
          )
          VALUES (?, ?)
        `).run(
          e.id,
          req.user.id
        );

        if (delivery.changes !== 1) {

          throw Error(
            'No se pudo registrar la entrega del dorsal'
          );

        }

        // Registrar movimiento en auditoría.

        log(
          req.user.id,

          `Dorsal entregado | ` +
          `Carrera: ${r.name} | ` +
          `Corredor: ${e.name} | ` +
          `Dorsal: ${e.bib} | ` +
          `Responsable: ${req.user.name}`

        );

        // Confirmar transacción.

        db.exec('COMMIT');

        // Respuesta exitosa.

        return res.json({

          ok: true,

          message:
            `Dorsal ${e.bib} entregado correctamente a ${e.name}.`,

          delivered: true,

          runner: {

            id: e.id,

            name: e.name,

            bib: e.bib,

            sponsor: e.sponsor,

            attendance: e.attendance

          },

          deliveredBy: {

            id: req.user.id,

            name: req.user.name,

            role: req.user.role

          }

        });

      } catch (error) {

        if (db.isTransaction) {

          db.exec('ROLLBACK');

        }

        console.error(
          'Error al entregar dorsal:',
          error
        );

        throw error;

      }

    }
  );

}