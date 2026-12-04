export function awards(app, db, auth, log) {

  // ==========================================
  // BASE DE DATOS
  // ==========================================

  db.exec(`
    CREATE TABLE IF NOT EXISTS award_sponsors (
      id INTEGER PRIMARY KEY,
      race INTEGER NOT NULL REFERENCES races(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      representative TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      logo TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS awards (
      id INTEGER PRIMARY KEY,
      race INTEGER NOT NULL REFERENCES races(id) ON DELETE CASCADE,
      position INTEGER NOT NULL CHECK(position > 0),
      name TEXT NOT NULL,
      kind TEXT NOT NULL,
      value INTEGER NOT NULL CHECK(value >= 0),
      sponsor INTEGER NOT NULL REFERENCES award_sponsors(id) ON DELETE CASCADE,
      winner INTEGER REFERENCES entries(id),
      delivered_by INTEGER REFERENCES users(id),
      delivered_at TEXT,
      delivered_name TEXT,
      UNIQUE(race, position)
    );

    CREATE TABLE IF NOT EXISTS award_results (
      race INTEGER PRIMARY KEY REFERENCES races(id) ON DELETE CASCADE,
      validated_by INTEGER REFERENCES users(id),
      validated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // ==========================================
  // PERMISOS DE ADMINISTRACIÓN
  // ==========================================

  const admin = req =>
    ['superadmin', 'organizador'].includes(req.user.role);

  const canValidate = req =>
    ['superadmin', 'juez'].includes(req.user.role);

  const canDeliver = req =>
    ['superadmin', 'organizador'].includes(req.user.role);

  // ==========================================
  // VALIDAR ACCESO A LA CARRERA
  // ==========================================

  const access = (req, write = false) => {

    const id = Number(req.params.id);

    const r = db.prepare(`
      SELECT *
      FROM races
      WHERE id = ?
    `).get(id);

    if (!r) {
      throw Error('Carrera no encontrada');
    }

    if (write && !admin(req)) {
      throw Error('Sin permiso de administración');
    }

    if (admin(req)) {
      return r;
    }

    if (!['recepcion', 'juez'].includes(req.user.role)) {
      throw Error('Sin acceso al módulo de premiación');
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

    return r;
  };

  // ==========================================
  // VALIDACIÓN DE CAMPOS
  // ==========================================

  const str = (v, max = 120, required = true) => {

    const s = String(v ?? '').trim();

    if (s.length > max || (required && !s)) {
      throw Error('Campo inválido');
    }

    return s;
  };

  // ==========================================
  // VALIDAR ESTADO DE PREMIACIÓN
  // ==========================================

  const unlocked = r => {

    const validated = db.prepare(`
      SELECT 1
      FROM award_results
      WHERE race = ?
    `).get(r.id);

    if (validated) {
      throw Error(
        'Premiación validada: configuración bloqueada'
      );
    }
  };

  // ==========================================
  // OBTENER GANADORES
  // ==========================================

  const winners = r => db.prepare(`
    SELECT
      e.id,
      e.uid,
      e.name,
      e.bib,
      MAX(m.elapsed) AS time

    FROM entries e

    JOIN lap_marks m
      ON m.entry = e.id

    WHERE e.race = ?
    AND e.attendance = 'presente'

    GROUP BY e.id

    HAVING COUNT(m.id) = ?

    ORDER BY time ASC, e.id ASC

  `).all(r.id, r.laps);

  // ==========================================
  // TRANSACCIONES
  // ==========================================

  const tx = fn => {

    db.exec('BEGIN IMMEDIATE');

    try {

      fn();

      db.exec('COMMIT');

    } catch (e) {

      db.exec('ROLLBACK');

      throw e;
    }
  };

  // ==========================================
  // CONSULTAR PREMIACIÓN
  // ==========================================

  app.get(
    '/api/races/:id/awards',
    auth,
    (req, res) => {

      const r = access(req);

      const validated = db.prepare(`
        SELECT *
        FROM award_results
        WHERE race = ?
      `).get(r.id);

      const privateView = admin(req);

      const rows = db.prepare(`
        SELECT
          a.*,
          s.name AS sponsor_name,
          e.name AS winner_name,
          e.uid AS winner_uid

        FROM awards a

        JOIN award_sponsors s
          ON s.id = a.sponsor

        LEFT JOIN entries e
          ON e.id = a.winner

        WHERE a.race = ?

        ORDER BY position

      `).all(r.id).map(a => {

        if (!privateView) {

          delete a.delivered_by;
          delete a.delivered_name;
          delete a.winner_uid;
        }

        return a;
      });

      const sponsors = db.prepare(`
        SELECT *
        FROM award_sponsors
        WHERE race = ?
        ORDER BY name
      `).all(r.id).map(s => {

        if (privateView) {
          return s;
        }

        return {
          id: s.id,
          name: s.name,
          logo: s.logo
        };
      });

      const clock = db.prepare(`
        SELECT state
        FROM clocks
        WHERE race = ?
      `).get(r.id);

      const ready =
        r.status === 'finalizada' &&
        clock?.state === 'finished';

      const preview =
        !validated &&
        ['superadmin', 'organizador', 'juez']
          .includes(req.user.role)

          ? winners(r).map(({ uid, ...w }) => w)

          : [];

      res.json({
        rows,
        sponsors,
        validated: !!validated,
        ready,
        preview
      });
    }
  );

  // ==========================================
  // REGISTRAR O EDITAR PATROCINADORES
  // ==========================================

  app.post(
    '/api/races/:id/award-sponsors',
    auth,
    (req, res) => {

      const r = access(req, true);

      unlocked(r);

      const b = req.body;

      const logo = String(b.logo || '');

      if (
        logo &&
        (
          !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/
            .test(logo) ||
          logo.length > 800000
        )
      ) {
        throw Error('Logo inválido');
      }

      const data = [
        str(b.name),
        str(b.representative, 120, false),
        str(b.phone, 40, false),
        str(b.email, 254, false),
        logo
      ];

      if (b.id) {

        const updated = db.prepare(`
          UPDATE award_sponsors

          SET
            name = ?,
            representative = ?,
            phone = ?,
            email = ?,
            logo = ?

          WHERE id = ?
          AND race = ?

        `).run(
          ...data,
          Number(b.id),
          r.id
        );

        if (!updated.changes) {
          throw Error('Patrocinador no encontrado');
        }

      } else {

        db.prepare(`
          INSERT INTO award_sponsors (
            race,
            name,
            representative,
            phone,
            email,
            logo
          )

          VALUES (?, ?, ?, ?, ?, ?)

        `).run(
          r.id,
          ...data
        );
      }

      log(
        req.user.id,
        `Patrocinador de premiación actualizado en carrera #${r.id}`
      );

      res.json({
        ok: true
      });
    }
  );

  // ==========================================
  // REGISTRAR O EDITAR PREMIOS
  // ==========================================

  app.post(
    '/api/races/:id/awards',
    auth,
    (req, res) => {

      const r = access(req, true);

      unlocked(r);

      const b = req.body;

      const p = Number(b.position);
      const v = Number(b.value);
      const s = Number(b.sponsor);

      const kinds = [
        'Dinero',
        'Trofeo',
        'Medalla',
        'Producto',
        'Reconocimiento',
        'Otro'
      ];

      const sponsor = db.prepare(`
        SELECT 1
        FROM award_sponsors
        WHERE id = ?
        AND race = ?
      `).get(s, r.id);

      if (
        !Number.isInteger(p) ||
        p < 1 ||
        p > 1000 ||
        !Number.isFinite(v) ||
        v < 0 ||
        v > 1000000 ||
        !kinds.includes(b.kind) ||
        !sponsor
      ) {
        throw Error('Datos del premio inválidos');
      }

      const duplicate = db.prepare(`
        SELECT 1
        FROM awards
        WHERE race = ?
        AND position = ?
        AND id <> ?
      `).get(
        r.id,
        p,
        Number(b.id || 0)
      );

      if (duplicate) {
        throw Error(
          'Ya existe un premio para esa posición'
        );
      }

      const data = [
        p,
        str(b.name),
        b.kind,
        Math.round(v * 100),
        s
      ];

      if (b.id) {

        const updated = db.prepare(`
          UPDATE awards

          SET
            position = ?,
            name = ?,
            kind = ?,
            value = ?,
            sponsor = ?

          WHERE id = ?
          AND race = ?

        `).run(
          ...data,
          Number(b.id),
          r.id
        );

        if (!updated.changes) {
          throw Error('Premio no encontrado');
        }

      } else {

        db.prepare(`
          INSERT INTO awards (
            race,
            position,
            name,
            kind,
            value,
            sponsor
          )

          VALUES (?, ?, ?, ?, ?, ?)

        `).run(
          r.id,
          ...data
        );
      }

      log(
        req.user.id,
        `Premio actualizado en carrera #${r.id}`
      );

      res.json({
        ok: true
      });
    }
  );

  // ==========================================
  // ELIMINAR PREMIO
  // ==========================================

  app.delete(
    '/api/races/:id/awards/:award',
    auth,
    (req, res) => {

      const r = access(req, true);

      unlocked(r);

      const deleted = db.prepare(`
        DELETE FROM awards
        WHERE id = ?
        AND race = ?
      `).run(
        Number(req.params.award),
        r.id
      );

      if (!deleted.changes) {
        return res.status(404).json({
          error: 'Premio no encontrado'
        });
      }

      log(
        req.user.id,
        `Premio eliminado en carrera #${r.id}`
      );

      res.json({
        ok: true
      });
    }
  );

  // ==========================================
  // VALIDAR RESULTADOS OFICIALES
  // JUEZ Y SUPERADMINISTRADOR
  // ==========================================

  app.post(
    '/api/races/:id/awards/validate',
    auth,
    (req, res) => {

      if (!canValidate(req)) {
        return res.status(403).json({
          error: 'Solo el juez o superadministrador pueden validar los resultados'
        });
      }

      const r = access(req);

      unlocked(r);

      const clock = db.prepare(`
        SELECT state
        FROM clocks
        WHERE race = ?
      `).get(r.id);

      if (
        r.status !== 'finalizada' ||
        clock?.state !== 'finished'
      ) {
        throw Error(
          'Finaliza primero el cronómetro'
        );
      }

      const w = winners(r);

      const a = db.prepare(`
        SELECT *
        FROM awards
        WHERE race = ?
      `).all(r.id);

      if (!a.length || !w.length) {
        throw Error(
          'Se requieren premios y corredores finalistas'
        );
      }

      tx(() => {

        for (const x of a) {

          db.prepare(`
            UPDATE awards
            SET winner = ?
            WHERE id = ?
          `).run(
            w[x.position - 1]?.id ?? null,
            x.id
          );
        }

        db.prepare(`
          INSERT INTO award_results (
            race,
            validated_by
          )
          VALUES (?, ?)
        `).run(
          r.id,
          req.user.id
        );

        log(
          req.user.id,
          `Resultados de premiación validados #${r.id}`
        );
      });

      res.json({
        ok: true
      });
    }
  );

  // ==========================================
  // CONFIRMAR ENTREGA DE PREMIO
  // ORGANIZADOR Y SUPERADMINISTRADOR
  // ==========================================

  app.post(
    '/api/races/:id/awards/:award/deliver',
    auth,
    (req, res) => {

      if (!canDeliver(req)) {
        return res.status(403).json({
          error: 'Solo el organizador o superadministrador pueden entregar premios'
        });
      }

      const r = access(req, true);

      const validated = db.prepare(`
        SELECT 1
        FROM award_results
        WHERE race = ?
      `).get(r.id);

      if (!validated) {
        throw Error(
          'Valida primero los resultados'
        );
      }

      const name = str(req.body.delivered_name);

      tx(() => {

        const delivered = db.prepare(`
          UPDATE awards

          SET
            delivered_by = ?,
            delivered_name = ?,
            delivered_at = CURRENT_TIMESTAMP

          WHERE id = ?
          AND race = ?
          AND winner IS NOT NULL
          AND delivered_at IS NULL

        `).run(
          req.user.id,
          name,
          Number(req.params.award),
          r.id
        );

        if (!delivered.changes) {
          throw Error(
            'Premio sin ganador, inexistente o ya entregado'
          );
        }

        log(
          req.user.id,
          `Premio #${req.params.award} entregado por ${name}`
        );
      });

      res.json({
        ok: true
      });
    }
  );

}