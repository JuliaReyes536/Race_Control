import { awards } from './awards.js';
import { dashboard } from './dashboard.js';
import { events } from './events.js';
import express from 'express';
import { DatabaseSync } from 'node:sqlite';

import {
    randomBytes,
    scryptSync,
    timingSafeEqual,
    createHash
} from 'node:crypto';

import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// ==========================================
// ROLES DEL SISTEMA
// ==========================================

export const roles = [
    'superadmin',
    'organizador',
    'recepcion',
    'cajero',
    'juez'
];

// ==========================================
// CREAR APLICACIÓN
// ==========================================

export function createApp(path = ':memory:') {

    const db = new DatabaseSync(path);

    db.exec(`
        PRAGMA foreign_keys = ON;

        CREATE TABLE IF NOT EXISTS users(
            id INTEGER PRIMARY KEY,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            hash TEXT NOT NULL,
            salt TEXT NOT NULL,
            role TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'activo'
        );

        CREATE TABLE IF NOT EXISTS sessions(
            token TEXT PRIMARY KEY,
            uid INTEGER REFERENCES users(id),
            expires INTEGER
        );

        CREATE TABLE IF NOT EXISTS audit(
            id INTEGER PRIMARY KEY,
            actor INTEGER,
            action TEXT,
            created TEXT DEFAULT CURRENT_TIMESTAMP
        );
    `);

    // ==========================================
    // CONFIGURACIÓN DE EXPRESS
    // ==========================================

    const app = express();

    app.use(express.json({
        limit: '1mb'
    }));

    // ==========================================
    // INFORMACIÓN PÚBLICA DEL USUARIO
    // ==========================================

    const publicUser = u => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        status: u.status
    });

    // ==========================================
    // PROTECCIÓN DE TOKENS
    // ==========================================

    const digest = t =>
        createHash('sha256')
            .update(t)
            .digest('hex');

    // ==========================================
    // REGISTRO DE AUDITORÍA
    // ==========================================

    const log = (id, action) =>
        db.prepare(`
            INSERT INTO audit(actor, action)
            VALUES (?, ?)
        `).run(id, action);

    // ==========================================
    // MIGRACIÓN DE ROLES ANTERIORES
    // ==========================================

    db.exec('BEGIN');

    try {

        const previousUsers = db.prepare(`
            SELECT id, role, status
            FROM users
            WHERE role IN (
                'inscripciones',
                'premiacion',
                'participante',
                'observador'
            )
            AND status <> 'eliminado'
        `).all();

        for (const user of previousUsers) {

            if (user.role === 'inscripciones') {

                db.prepare(`
                    UPDATE users
                    SET role = 'recepcion'
                    WHERE id = ?
                `).run(user.id);

                log(
                    null,
                    `Migración de usuario #${user.id}: inscripciones a recepción`
                );

            } else if (user.status === 'activo') {

                db.prepare(`
                    UPDATE users
                    SET status = 'inactivo'
                    WHERE id = ?
                `).run(user.id);

                log(
                    null,
                    `Acceso desactivado #${user.id}: rol ${user.role} eliminado`
                );

            }

            db.prepare(`
                DELETE FROM sessions
                WHERE uid = ?
            `).run(user.id);

        }

        db.exec('COMMIT');

    } catch (error) {

        db.exec('ROLLBACK');

        throw error;

    }

    // ==========================================
    // OBTENER TOKEN DE SESIÓN
    // ==========================================

    const token = req =>
        req.headers.cookie?.match(
            /(?:^|;\s*)race_session=([a-f0-9]{64})(?:;|$)/
        )?.[1];

    // ==========================================
    // VALIDACIÓN DEL ORIGEN
    // ==========================================

    app.use((req, res, next) => {

        if (
            !['GET', 'HEAD'].includes(req.method) &&
            req.headers.origin
        ) {

            const allowed =
                process.env.FRONTEND_ORIGIN ||
                'http://localhost:5173';

            if (req.headers.origin !== allowed) {

                return res.status(403).json({
                    error: 'Origen no permitido'
                });

            }

        }

        next();

    });

    // ==========================================
    // AUTENTICACIÓN DE USUARIOS
    // ==========================================

    function auth(req, res, next) {

        const t = token(req);

        const u = t && db.prepare(`
            SELECT u.*
            FROM users u
            JOIN sessions s ON s.uid = u.id
            WHERE s.token = ?
            AND s.expires > ?
            AND u.status = 'activo'
        `).get(
            digest(t),
            Date.now()
        );

        if (!u) {

            return res.status(401).json({
                error: 'Inicia sesión'
            });

        }

        if (!roles.includes(u.role)) {

            return res.status(403).json({
                error: 'El rol de esta cuenta ya no está disponible'
            });

        }

        req.user = u;

        next();

    }

    // ==========================================
    // VALIDACIÓN DEL SUPERADMINISTRADOR
    // ==========================================

    function admin(req, res, next) {

        if (req.user.role !== 'superadmin') {

            return res.status(403).json({
                error: 'Acceso denegado'
            });

        }

        next();

    }

    // ==========================================
    // CREACIÓN DE USUARIOS
    // ==========================================

    function create(body, role) {

        if (!roles.includes(role)) {

            throw Error('Rol inválido');

        }

        const name = String(
            body.name || ''
        ).trim();

        const email = String(
            body.email || ''
        ).trim().toLowerCase();

        const password = String(
            body.password || ''
        );

        if (
            !name ||
            name.length > 120 ||
            !/^\S+@\S+\.\S+$/.test(email) ||
            email.length > 254 ||
            password.length < 10 ||
            password.length > 128
        ) {

            throw Error(
                'Nombre, correo válido y contraseña de 10 a 128 caracteres requeridos'
            );

        }

        // Evitar correos reservados para cuentas eliminadas.

        if (email.endsWith('@deleted.invalid')) {

            throw Error(
                'El dominio del correo electrónico está reservado por el sistema'
            );

        }

        const existingUser = db.prepare(`
            SELECT id
            FROM users
            WHERE email = ?
        `).get(email);

        if (existingUser) {

            throw Error(
                'Ya existe un usuario registrado con ese correo electrónico'
            );

        }

        const salt = randomBytes(16)
            .toString('hex');

        const hash = scryptSync(
            password,
            salt,
            64
        ).toString('hex');

        return Number(

            db.prepare(`
                INSERT INTO users(
                    name,
                    email,
                    hash,
                    salt,
                    role
                )
                VALUES (?, ?, ?, ?, ?)
            `).run(
                name,
                email,
                hash,
                salt,
                role
            ).lastInsertRowid

        );

    }

    // ==========================================
    // CONTAR USUARIOS
    // ==========================================

    const count = () =>
        db.prepare(`
            SELECT COUNT(*) AS n
            FROM users
        `).get().n;

    // ==========================================
    // CONSULTAR CONFIGURACIÓN INICIAL
    // ==========================================

    app.get('/api/setup', (_, res) => {

        res.json({
            required: count() === 0
        });

    });

    // ==========================================
    // CREAR PRIMER SUPERADMINISTRADOR
    // ==========================================

    app.post('/api/setup', (req, res) => {

        if (count()) {

            return res.status(409).json({
                error: 'Ya configurado'
            });

        }

        const id = create(
            req.body,
            'superadmin'
        );

        log(
            id,
            'Configuración inicial'
        );

        res.status(201).json({
            ok: true
        });

    });

    // ==========================================
    // DESHABILITAR REGISTRO PÚBLICO
    // ==========================================

    app.post('/api/register', (_, res) => {

        res.status(403).json({
            error: 'El registro de cuentas está reservado al administrador'
        });

    });

    // ==========================================
    // CONTROL DE INTENTOS DE INICIO DE SESIÓN
    // ==========================================

    const attempts = new Map();

    // ==========================================
    // INICIAR SESIÓN
    // ==========================================

    app.post('/api/login', (req, res) => {

        const key = req.ip;

        const now = Date.now();

        let a = attempts.get(key);

        if (!a || a.until < now) {

            a = {
                n: 0,
                until: now + 600000
            };

        }

        if (a.n >= 10) {

            return res.status(429).json({
                error: 'Demasiados intentos'
            });

        }

        a.n++;

        attempts.set(key, a);

        const email = String(
            req.body.email || ''
        ).trim().toLowerCase();

        const u = db.prepare(`
            SELECT *
            FROM users
            WHERE email = ?
            AND status <> 'eliminado'
        `).get(email);

        const p = String(
            req.body.password || ''
        );

        if (
            !u ||
            p.length > 128 ||
            u.status !== 'activo' ||
            !roles.includes(u.role) ||
            !timingSafeEqual(
                Buffer.from(u.hash, 'hex'),
                scryptSync(p, u.salt, 64)
            )
        ) {

            return res.status(401).json({
                error: 'Credenciales incorrectas o cuenta no disponible'
            });

        }

        attempts.delete(key);

        const t = randomBytes(32)
            .toString('hex');

        db.prepare(`
            INSERT INTO sessions
            VALUES (?, ?, ?)
        `).run(
            digest(t),
            u.id,
            now + 28800000
        );

        res.cookie('race_session', t, {

            httpOnly: true,

            sameSite: 'strict',

            secure:
                process.env.COOKIE_SECURE === 'true',

            maxAge: 28800000,

            path: '/'

        });

        log(
            u.id,
            'Inicio de sesión'
        );

        res.json(publicUser(u));

    });

    // ==========================================
    // CONSULTAR SESIÓN ACTUAL
    // ==========================================

    app.get('/api/me', auth, (req, res) => {

        res.json(
            publicUser(req.user)
        );

    });

    // ==========================================
    // CERRAR SESIÓN
    // ==========================================

    app.post('/api/logout', auth, (req, res) => {

        db.prepare(`
            DELETE FROM sessions
            WHERE token = ?
        `).run(
            digest(token(req))
        );

        res.clearCookie('race_session', {
            path: '/'
        });

        res.json({
            ok: true
        });

    });

    // ==========================================
    // ACTUALIZAR PERFIL
    // ==========================================

    app.patch('/api/me', auth, (req, res) => {

        const name = String(
            req.body.name || ''
        ).trim();

        if (!name || name.length > 120) {

            throw Error('Nombre inválido');

        }

        db.prepare(`
            UPDATE users
            SET name = ?
            WHERE id = ?
            AND status <> 'eliminado'
        `).run(
            name,
            req.user.id
        );

        log(
            req.user.id,
            'Perfil actualizado'
        );

        res.json(

            publicUser({
                ...req.user,
                name
            })

        );

    });

    // ==========================================
    // CONSULTAR USUARIOS
    // ==========================================

    app.get('/api/users', auth, admin, (_, res) => {

        const users = db.prepare(`
            SELECT
                id,
                name,
                email,
                role,
                status
            FROM users
            WHERE status <> 'eliminado'
            ORDER BY id
        `).all();

        res.json(users);

    });

    // ==========================================
    // REGISTRAR NUEVO USUARIO
    // ==========================================

    app.post('/api/users', auth, admin, (req, res) => {

        if (!roles.includes(req.body.role)) {

            throw Error('Rol inválido');

        }

        const id = create(
            req.body,
            req.body.role
        );

        log(
            req.user.id,
            `Cuenta creada #${id}`
        );

        res.status(201).json({
            id,
            message: 'Usuario creado correctamente'
        });

    });

    // ==========================================
    // MODIFICAR USUARIO
    // ==========================================

    app.patch(
        '/api/users/:id',
        auth,
        admin,
        (req, res) => {

            const id = Number(req.params.id);

            const { role, status } = req.body;

            if (
                !Number.isSafeInteger(id) ||
                id <= 0
            ) {

                return res.status(400).json({
                    error: 'Identificador de usuario inválido'
                });

            }

            if (id === req.user.id) {

                return res.status(403).json({
                    error: 'No puedes cambiar tu propio acceso'
                });

            }

            if (
                !roles.includes(role) ||
                ![
                    'activo',
                    'inactivo',
                    'bloqueado'
                ].includes(status)
            ) {

                throw Error(
                    'Rol o estado inválido'
                );

            }

            db.exec('BEGIN IMMEDIATE');

            try {

                const user = db.prepare(`
                    SELECT
                        id,
                        name,
                        role,
                        status
                    FROM users
                    WHERE id = ?
                    AND status <> 'eliminado'
                `).get(id);

                if (!user) {

                    db.exec('ROLLBACK');

                    return res.status(404).json({
                        error: 'Usuario no encontrado o eliminado'
                    });

                }

                // Proteger al último administrador activo.

                if (
                    user.role === 'superadmin' &&
                    user.status === 'activo' &&
                    (
                        role !== 'superadmin' ||
                        status !== 'activo'
                    )
                ) {

                    const activeAdmins = db.prepare(`
                        SELECT COUNT(*) AS total
                        FROM users
                        WHERE role = 'superadmin'
                        AND status = 'activo'
                    `).get().total;

                    if (activeAdmins <= 1) {

                        db.exec('ROLLBACK');

                        return res.status(409).json({
                            error: 'No puedes modificar el acceso del último superadministrador activo'
                        });

                    }

                }

                db.prepare(`
                    UPDATE users
                    SET role = ?, status = ?
                    WHERE id = ?
                    AND status <> 'eliminado'
                `).run(
                    role,
                    status,
                    id
                );

                // Invalidar sesiones anteriores.

                db.prepare(`
                    DELETE FROM sessions
                    WHERE uid = ?
                `).run(id);

                log(
                    req.user.id,
                    `Acceso actualizado #${id}: ${user.name}`
                );

                db.exec('COMMIT');

                return res.json({
                    ok: true,
                    message: 'Usuario actualizado correctamente'
                });

            } catch (error) {

                db.exec('ROLLBACK');

                throw error;

            }

        }
    );

    // ==========================================
    // ELIMINAR USUARIO
    // ==========================================

    app.delete(
        '/api/users/:id',
        auth,
        admin,
        (req, res) => {

            const id = Number(req.params.id);

            // Validar identificador.

            if (
                !Number.isSafeInteger(id) ||
                id <= 0
            ) {

                return res.status(400).json({
                    error: 'Identificador de usuario inválido'
                });

            }

            // Impedir eliminar la cuenta propia.

            if (id === req.user.id) {

                return res.status(403).json({
                    error: 'No puedes eliminar tu propia cuenta'
                });

            }

            db.exec('BEGIN IMMEDIATE');

            try {

                // Consultar la cuenta seleccionada.

                const user = db.prepare(`
                    SELECT
                        id,
                        name,
                        email,
                        role,
                        status
                    FROM users
                    WHERE id = ?
                    AND status <> 'eliminado'
                `).get(id);

                if (!user) {

                    db.exec('ROLLBACK');

                    return res.status(404).json({
                        error: 'El usuario no existe o ya fue eliminado'
                    });

                }

                // Proteger al último superadministrador.

                if (
                    user.role === 'superadmin' &&
                    user.status === 'activo'
                ) {

                    const activeAdmins = db.prepare(`
                        SELECT COUNT(*) AS total
                        FROM users
                        WHERE role = 'superadmin'
                        AND status = 'activo'
                    `).get().total;

                    if (activeAdmins <= 1) {

                        db.exec('ROLLBACK');

                        return res.status(409).json({
                            error: 'No puedes eliminar al último superadministrador activo'
                        });

                    }

                }

                // ======================================
                // RETIRAR ASIGNACIONES A CARRERAS
                // ======================================

                let removedAssignments = 0;

                const staffTable = db.prepare(`
                    SELECT name
                    FROM sqlite_schema
                    WHERE type = 'table'
                    AND name = 'staff'
                `).get();

                if (staffTable) {

                    const removed = db.prepare(`
                        DELETE FROM staff
                        WHERE uid = ?
                    `).run(id);

                    removedAssignments = Number(
                        removed.changes
                    );

                }

                // ======================================
                // CERRAR SESIONES DEL USUARIO
                // ======================================

                const removedSessions = db.prepare(`
                    DELETE FROM sessions
                    WHERE uid = ?
                `).run(id);

                // ======================================
                // LIBERAR CORREO ELECTRÓNICO
                // ======================================

                const deletedEmail =
                    `deleted-${id}-${randomBytes(16).toString('hex')}@deleted.invalid`;

                // ======================================
                // INVALIDAR CONTRASEÑA ANTERIOR
                // ======================================

                const deletedSalt = randomBytes(16)
                    .toString('hex');

                const deletedHash = randomBytes(64)
                    .toString('hex');

                // ======================================
                // ELIMINACIÓN LÓGICA
                // ======================================

                /*
                    Se conserva el ID, nombre y rol
                    del usuario para mantener las
                    referencias históricas.

                    La cuenta desaparece del listado,
                    pierde su acceso y libera su correo.

                    No se eliminan:
                    - Inscripciones.
                    - Pagos.
                    - Asistencias.
                    - Vueltas.
                    - Resultados.
                    - Premiaciones.
                    - Auditoría.
                */

                const deleted = db.prepare(`
                    UPDATE users
                    SET
                        status = 'eliminado',
                        email = ?,
                        hash = ?,
                        salt = ?
                    WHERE id = ?
                    AND status <> 'eliminado'
                `).run(
                    deletedEmail,
                    deletedHash,
                    deletedSalt,
                    id
                );

                if (deleted.changes !== 1) {

                    throw Error(
                        'No se pudo eliminar la cuenta'
                    );

                }

                // ======================================
                // REGISTRAR ELIMINACIÓN EN AUDITORÍA
                // ======================================

                log(
                    req.user.id,
                    `Usuario eliminado: ${user.name} - Rol: ${user.role} - ID: #${user.id} - Asignaciones retiradas: ${removedAssignments}`
                );

                db.exec('COMMIT');

                // ======================================
                // RESPUESTA EXITOSA
                // ======================================

                return res.json({

                    ok: true,

                    message:
                        `El usuario ${user.name} fue eliminado correctamente. Su historial se ha conservado.`,

                    deletedUser: {
                        id: user.id,
                        name: user.name,
                        role: user.role
                    },

                    removedAssignments,

                    closedSessions: Number(
                        removedSessions.changes
                    ),

                    historyPreserved: true

                });

            } catch (error) {

                db.exec('ROLLBACK');

                console.error(
                    'Error al eliminar usuario:',
                    error
                );

                if (
                    String(error.message || '')
                        .includes(
                            'FOREIGN KEY constraint failed'
                        )
                ) {

                    return res.status(409).json({
                        error: 'No se pudo eliminar la cuenta debido a una restricción de información relacionada'
                    });

                }

                throw error;

            }

        }
    );

    // ==========================================
    // CONSULTAR HISTORIAL DE AUDITORÍA
    // ==========================================

    app.get('/api/audit', auth, admin, (_, res) => {

        const records = db.prepare(`
            SELECT
                a.*,
                u.name
            FROM audit a
            LEFT JOIN users u ON u.id = a.actor
            ORDER BY a.id DESC
            LIMIT 100
        `).all();

        res.json(records);

    });

    // ==========================================
    // MÓDULOS PRINCIPALES DEL SISTEMA
    // ==========================================

    events(
        app,
        db,
        auth,
        log
    );

    dashboard(
        app,
        db,
        auth
    );

    awards(
        app,
        db,
        auth,
        log
    );

    // ==========================================
    // RUTAS INEXISTENTES
    // ==========================================

    app.use('/api', (_, res) => {

        res.status(404).json({
            error: 'Ruta no encontrada'
        });

    });

    // ==========================================
    // MANEJO GENERAL DE ERRORES
    // ==========================================

    app.use((err, req, res, next) => {

        if (res.headersSent) {

            return next(err);

        }

        const message = String(
            err.message ||
            'Error inesperado'
        );

        // Correo electrónico duplicado.

        if (
            message.includes(
                'UNIQUE constraint failed: users.email'
            ) ||
            message.includes(
                'Ya existe un usuario registrado con ese correo electrónico'
            )
        ) {

            return res.status(409).json({
                error: 'Ya existe un usuario registrado con ese correo electrónico'
            });

        }

        // Restricciones de información relacionada.

        if (
            message.includes(
                'FOREIGN KEY constraint failed'
            )
        ) {

            return res.status(409).json({
                error: 'No se puede completar la operación porque existe información relacionada'
            });

        }

        // Errores internos de SQLite.

        if (
            String(err.code || '')
                .includes('SQLITE')
        ) {

            console.error(
                'Error SQLite:',
                err
            );

            return res.status(500).json({
                error: 'No se pudo completar la operación en la base de datos'
            });

        }

        // Error de validación.

        res.status(400).json({
            error: message
        });

    });

    // ==========================================
    // RETORNAR APLICACIÓN Y BASE DE DATOS
    // ==========================================

    return {
        app,
        db
    };

}

// ==========================================
// INICIAR SERVIDOR
// ==========================================

if (
    process.argv[1] &&
    fileURLToPath(import.meta.url) === process.argv[1]
) {

    const dir = fileURLToPath(
        new URL(
            './data/',
            import.meta.url
        )
    );

    mkdirSync(dir, {
        recursive: true
    });

    createApp(
        process.env.DB_PATH ||
        dir + 'race.sqlite'
    ).app.listen(

        Number(
            process.env.PORT || 3001
        ),

        '127.0.0.1',

        () => console.log(
            'Backend listo: http://localhost:3001'
        )

    );

}