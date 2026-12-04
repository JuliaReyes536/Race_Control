export function dashboard(app, db, auth) {

  app.get('/api/dashboard', auth, (req, res) => {

    const role = req.user.role;
    const uid = req.user.id;

    // ==========================================
    // ROLES AUTORIZADOS
    // ==========================================

    const validRoles = [
      'superadmin',
      'organizador',
      'recepcion',
      'cajero',
      'juez'
    ];

    if (!validRoles.includes(role)) {
      return res.status(403).json({
        error: 'No tienes permiso para acceder al panel principal'
      });
    }

    // ==========================================
    // PERMISOS DE ACCESO GLOBAL
    // ==========================================

    const global = [
      'superadmin',
      'organizador'
    ].includes(role);

    // ==========================================
    // OBTENER CARRERAS AUTORIZADAS
    // ==========================================

    const races = db.prepare(`
      SELECT *
      FROM races
      ORDER BY id DESC
    `).all().filter(r =>

      global ||

      db.prepare(`
        SELECT 1
        FROM staff
        WHERE race = ?
        AND uid = ?
      `).get(r.id, uid)

    );

    // ==========================================
    // PERMISOS FINANCIEROS
    // ==========================================

    const financial = [
      'superadmin',
      'organizador',
      'cajero'
    ].includes(role);

    // ==========================================
    // PERMISOS OPERATIVOS
    // ==========================================

    const operational = [
      'superadmin',
      'organizador',
      'recepcion',
      'cajero',
      'juez'
    ].includes(role);

    // ==========================================
    // ESTADÍSTICAS POR CARRERA
    // ==========================================

    const items = races.map(r => {

      // Estadísticas de corredores.

      const stats = operational

        ? db.prepare(`
            SELECT
              COUNT(*) AS runners,

              COALESCE(
                SUM(attendance = 'presente'),
                0
              ) AS present

            FROM entries
            WHERE race = ?
          `).get(r.id)

        : {};

      // Información financiera.

      const paid = financial

        ? db.prepare(`
            SELECT
              COALESCE(SUM(p.amount), 0) AS paid

            FROM payments p

            JOIN entries e
              ON e.id = p.entry

            WHERE e.race = ?
          `).get(r.id).paid

        : null;

      // Información general de la carrera.

      return {
        id: r.id,
        name: r.name,
        date: r.date,
        place: r.place,
        status: r.status,
        poster: r.poster,
        ...stats,
        paid
      };

    });

    // ==========================================
    // RESPUESTA DEL PANEL PRINCIPAL
    // ==========================================

    res.json({
      items,
      financial,
      operational
    });

  });

}