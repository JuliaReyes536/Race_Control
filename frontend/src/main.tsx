import { Awards } from './Awards';
import { Dashboard } from './Dashboard';
import { Events } from './Events';
import React, { useEffect, useState, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

// ==========================================
// ROLES DEL SISTEMA
// ==========================================

const labels: Record<string, string> = {
  superadmin: 'Superadministrador',
  organizador: 'Organizador',
  recepcion: 'Recepción',
  cajero: 'Cajero',
  juez: 'Juez'
};

// ==========================================
// PERMISOS DE NAVEGACIÓN
// ==========================================

const permissions: Record<string, string[]> = {
  superadmin: [
    'Inicio',
    'Carreras',
    'Personal',
    'Inscripciones',
    'Asistencia',
    'Caja',
    'Competencia',
    'Premiación',
    'Mi perfil',
    'Usuarios',
    'Auditoría'
  ],

  organizador: [
    'Inicio',
    'Carreras',
    'Personal',
    'Inscripciones',
    'Asistencia',
    'Caja',
    'Competencia',
    'Premiación',
    'Mi perfil'
  ],

  recepcion: [
    'Inicio',
    'Carreras',
    'Inscripciones',
    'Asistencia',
    'Competencia',
    'Premiación',
    'Mi perfil'
  ],

  cajero: [
    'Inicio',
    'Carreras',
    'Caja',
    'Mi perfil'
  ],

  juez: [
    'Inicio',
    'Carreras',
    'Competencia',
    'Premiación',
    'Mi perfil'
  ]
};

// ==========================================
// ICONOS DE NAVEGACIÓN
// ==========================================

const icons: Record<string, string> = {
  Inicio: '▦',
  Carreras: '⚑',
  Personal: '♙',
  Inscripciones: '＋',
  Asistencia: '✓',
  Caja: '$',
  Competencia: '◷',
  Premiación: '★',
  'Mi perfil': '◎',
  Usuarios: '♟',
  Auditoría: '≡'
};

// ==========================================
// VALIDAR ROL
// ==========================================

function validRole(role: unknown): role is string {

  return (
    typeof role === 'string' &&
    Object.prototype.hasOwnProperty.call(
      permissions,
      role
    )
  );

}

// ==========================================
// ERROR PERSONALIZADO DE LA API
// ==========================================

class ApiError extends Error {

  status: number;

  data: any;

  constructor(
    message: string,
    status = 0,
    data: any = null
  ) {

    super(message);

    this.name = 'ApiError';

    this.status = status;

    this.data = data;

  }

}

// ==========================================
// CONTROL DE SESIONES
// ==========================================

let sessionGeneration = 0;

function changeSessionGeneration() {

  sessionGeneration++;

}

// ==========================================
// CONEXIÓN CON LA API
// ==========================================

async function api(
  path: string,
  method = 'GET',
  body?: any
) {

  const cleanPath = path.replace(/^\/+/, '');

  const requestGeneration = sessionGeneration;

  const requestMethod = method.toUpperCase();

  const controller = new AbortController();

  const timeout = window.setTimeout(() => {

    controller.abort();

  }, 30000);

  let response: Response;

  let raw: string;

  try {

    response = await fetch(
      '/api/' + cleanPath,
      {
        method: requestMethod,

        credentials: 'same-origin',

        cache: 'no-store',

        signal: controller.signal,

        headers: {
          Accept: 'application/json',

          ...(body !== undefined
            ? {
                'Content-Type': 'application/json'
              }
            : {})
        },

        body: body !== undefined
          ? JSON.stringify(body)
          : undefined
      }
    );

    raw = await response.text();

  } catch (e: any) {

    if (e?.name === 'AbortError') {

      throw new ApiError(
        'El servidor tardó demasiado en responder. Verifica el resultado antes de repetir la operación.'
      );

    }

    throw new ApiError(
      'No se pudo conectar con el servidor. Verifica que el backend esté ejecutándose en el puerto 3001.'
    );

  } finally {

    window.clearTimeout(timeout);

  }

  // ==========================================
  // PROCESAR RESPUESTA DEL SERVIDOR
  // ==========================================

  let data: any = null;

  let invalidJson = false;

  if (raw.trim()) {

    try {

      data = JSON.parse(raw);

    } catch {

      invalidJson = true;

    }

  }

  // ==========================================
  // CONTROLAR ERRORES HTTP
  // ==========================================

  if (!response.ok) {

    const serverMessage =
      typeof data?.error === 'string' &&
      data.error.trim()

        ? data.error.trim()

        : typeof data?.message === 'string' &&
          data.message.trim()

          ? data.message.trim()

          : '';

    let message = serverMessage;

    switch (response.status) {

      case 400:

        message = serverMessage ||
          'La solicitud contiene datos inválidos. Verifica la información ingresada.';

        break;

      case 401:

        if (cleanPath === 'login') {

          message = serverMessage ||
            'Correo electrónico o contraseña incorrectos.';

        } else {

          message =
            'Tu sesión ha expirado o ya no es válida. Inicia sesión nuevamente.';

          if (
            cleanPath !== 'setup' &&
            cleanPath !== 'logout' &&
            requestGeneration === sessionGeneration
          ) {

            window.dispatchEvent(
              new CustomEvent(
                'race:session-expired',
                {
                  detail: {
                    generation: requestGeneration
                  }
                }
              )
            );

          }

        }

        break;

      case 403:

        message = serverMessage ||
          'No tienes permiso para realizar esta operación.';

        break;

      case 404:

        message = serverMessage ||
          'El recurso solicitado no existe o ya fue eliminado.';

        break;

      case 409:

        message = serverMessage ||
          'Existe un conflicto con la información registrada.';

        break;

      case 413:

        message = serverMessage ||
          'El archivo o la información enviada supera el tamaño permitido.';

        break;

      case 429:

        message = serverMessage ||
          'Se realizaron demasiadas solicitudes. Espera un momento e inténtalo nuevamente.';

        break;

      case 500:

        message =
          'Ocurrió un error interno en el servidor. Consulta la terminal del backend.';

        break;

      case 502:
      case 503:
      case 504:

        message =
          'El servidor no está disponible temporalmente. Verifica que el backend esté ejecutándose.';

        break;

      default:

        message = serverMessage ||
          `No se pudo completar la solicitud. Código HTTP ${response.status}.`;

    }

    throw new ApiError(
      message,
      response.status,
      data
    );

  }

  // ==========================================
  // VALIDAR RESPUESTA EXITOSA
  // ==========================================

  if (response.status === 204) {

    return { ok: true };

  }

  if (invalidJson || !raw.trim()) {

    throw new ApiError(
      `El servidor devolvió una respuesta inválida (${response.status}).`,
      response.status
    );

  }

  return data;

}

// ==========================================
// USUARIO SELECCIONADO PARA ELIMINACIÓN
// ==========================================

type DeleteUserTarget = {
  id: number;
  name: string;
  email: string;
};

// ==========================================
// VENTANA DE CONFIRMACIÓN
// ==========================================

function DeleteUserDialog({
  target,
  busy,
  error,
  canDeactivate,
  onCancel,
  onConfirm,
  onDeactivate
}: {
  target: DeleteUserTarget;
  busy: boolean;
  error: string;
  canDeactivate: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  onDeactivate: () => void;
}) {

  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {

    const dialog = dialogRef.current;

    if (dialog && !dialog.open) {

      dialog.showModal();

    }

    return () => {

      if (dialog?.open) {

        dialog.close();

      }

    };

  }, []);

  return (

    <dialog
      ref={dialogRef}
      aria-labelledby="delete-user-title"
      aria-describedby="delete-user-description"
      onCancel={e => {

        e.preventDefault();

        if (!busy) {

          onCancel();

        }

      }}
      style={{
        border: '1px solid #e2e8f0',
        borderRadius: '20px',
        padding: 0,
        width: 'min(460px, calc(100% - 32px))',
        maxHeight: '90vh',
        overflowY: 'auto',
        margin: 'auto',
        background: '#ffffff',
        color: '#172033',
        boxShadow: '0 24px 80px rgba(0,0,0,0.28)'
      }}
    >

      <style>
        {`
          dialog::backdrop {
            background: rgba(15, 23, 42, 0.65);
            backdrop-filter: blur(3px);
          }
        `}
      </style>

      <div
        style={{
          padding: '30px',
          textAlign: 'center'
        }}
      >

        <div
          aria-hidden="true"
          style={{
            width: '70px',
            height: '70px',
            margin: '0 auto 18px',
            borderRadius: '50%',
            background: '#fee2e2',
            color: '#dc2626',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '34px',
            fontWeight: 700
          }}
        >

          !

        </div>

        <h2
          id="delete-user-title"
          style={{
            margin: '0 0 12px',
            fontSize: '25px',
            color: '#172033'
          }}
        >

          ¿Eliminar usuario?

        </h2>

        <p
          id="delete-user-description"
          style={{
            color: '#64748b',
            lineHeight: 1.6,
            marginBottom: '18px'
          }}
        >

          Estás a punto de eliminar permanentemente
          la siguiente cuenta.

        </p>

        <div
          style={{
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '12px',
            padding: '16px',
            marginBottom: '18px',
            overflowWrap: 'anywhere'
          }}
        >

          <strong
            style={{
              display: 'block',
              fontSize: '17px'
            }}
          >

            {target.name}

          </strong>

          <small
            style={{
              display: 'block',
              marginTop: '5px',
              color: '#64748b'
            }}
          >

            {target.email}

          </small>

          <small
            style={{
              display: 'block',
              marginTop: '5px',
              color: '#64748b'
            }}
          >

            Usuario #{target.id}

          </small>

        </div>

        {!error && (

          <p
            style={{
              color: '#b91c1c',
              fontSize: '13px',
              lineHeight: 1.5
            }}
          >

            Esta acción no se puede deshacer.
            Las cuentas con historial de operaciones
            deberán conservarse y podrán desactivarse.

          </p>

        )}

        {error && (

          <div
            role="alert"
            style={{
              background: '#fef2f2',
              border: '1px solid #fecaca',
              borderRadius: '10px',
              padding: '13px',
              color: '#b91c1c',
              textAlign: 'left',
              fontSize: '14px',
              lineHeight: 1.5,
              marginTop: '15px'
            }}
          >

            {error}

          </div>

        )}

        <div
          style={{
            display: 'flex',
            gap: '10px',
            flexWrap: 'wrap',
            marginTop: '25px'
          }}
        >

          <button
            type="button"
            autoFocus
            disabled={busy}
            onClick={onCancel}
            style={{
              flex: '1 1 120px',
              background: '#e2e8f0',
              color: '#334155',
              border: 'none',
              borderRadius: '10px',
              padding: '12px',
              fontWeight: 600
            }}
          >

            Cancelar

          </button>

          {!canDeactivate && (

            <button
              type="button"
              disabled={busy}
              onClick={onConfirm}
              style={{
                flex: '1 1 120px',
                background: '#dc2626',
                color: '#ffffff',
                border: 'none',
                borderRadius: '10px',
                padding: '12px',
                fontWeight: 600
              }}
            >

              {busy
                ? 'Eliminando…'
                : 'Sí, eliminar'}

            </button>

          )}

          {canDeactivate && (

            <button
              type="button"
              disabled={busy}
              onClick={onDeactivate}
              style={{
                flex: '1 1 120px',
                background: '#b45309',
                color: '#ffffff',
                border: 'none',
                borderRadius: '10px',
                padding: '12px',
                fontWeight: 600
              }}
            >

              {busy
                ? 'Procesando…'
                : 'Desactivar cuenta'}

            </button>

          )}

        </div>

      </div>

    </dialog>

  );

}

// ==========================================
// APLICACIÓN PRINCIPAL
// ==========================================

function App() {

  const [user, U] = useState<any>(null);

  const [mode, M] = useState<'login' | 'setup'>(
    'login'
  );

  const [ready, R] = useState(false);

  const [error, E] = useState('');

  const [notice, N] = useState('');

  const [page, P] = useState('Inicio');

  const [rows, S] = useState<any[]>([]);

  const [busy, B] = useState(false);

  const [show, H] = useState(false);

  const [loadingRows, setLoadingRows] =
    useState(false);

  const [rowsError, setRowsError] =
    useState('');

  const [startupError, setStartupError] =
    useState('');

  const [userSearch, setUserSearch] =
    useState('');

  const [roleFilter, setRoleFilter] =
    useState('todos');

  const [statusFilter, setStatusFilter] =
    useState('todos');

  // ==========================================
  // ESTADOS PARA ELIMINAR USUARIOS
  // ==========================================

  const [deleteTarget, setDeleteTarget] =
    useState<DeleteUserTarget | null>(null);

  const [deleteError, setDeleteError] =
    useState('');

  const [canDeactivate, setCanDeactivate] =
    useState(false);

  const operationLock = useRef(false);

  const navigationRequest = useRef(0);

  const startupRequest = useRef(0);

  const userRef = useRef<any>(null);

  const currentPageRef = useRef('Inicio');

  // ==========================================
  // ACTUALIZAR USUARIO AUTENTICADO
  // ==========================================

  function setSession(session: any) {

    userRef.current = session;

    U(session);

  }

  // ==========================================
  // CAMBIAR PÁGINA ACTUAL
  // ==========================================

  function setPage(nextPage: string) {

    currentPageRef.current = nextPage;

    P(nextPage);

  }

  // ==========================================
  // LIMPIAR CONFIRMACIÓN DE ELIMINACIÓN
  // ==========================================

  function resetDeleteDialog() {

    setDeleteTarget(null);

    setDeleteError('');

    setCanDeactivate(false);

  }

  // ==========================================
  // LIMPIAR ESTADOS DE LA SESIÓN
  // ==========================================

  function clearSession(message = '') {

    changeSessionGeneration();

    navigationRequest.current++;

    startupRequest.current++;

    setSession(null);

    M('login');

    setPage('Inicio');

    S([]);

    H(false);

    E(message);

    N('');

    setRowsError('');

    setLoadingRows(false);

    setUserSearch('');

    setRoleFilter('todos');

    setStatusFilter('todos');

    resetDeleteDialog();

  }

  // ==========================================
  // EJECUTAR OPERACIONES
  // ==========================================

  const run = async (
    fn: () => Promise<void>
  ) => {

    if (operationLock.current) {

      return false;

    }

    operationLock.current = true;

    const generation = sessionGeneration;

    E('');

    N('');

    B(true);

    try {

      await fn();

      return true;

    } catch (e: any) {

      if (generation === sessionGeneration) {

        E(
          e?.message ||
          'No se pudo completar la operación.'
        );

      }

      return false;

    } finally {

      operationLock.current = false;

      B(false);

    }

  };

  // ==========================================
  // DETECTAR SESIONES EXPIRADAS
  // ==========================================

  useEffect(() => {

    const handleSessionExpired = (
      event: Event
    ) => {

      const detail = (
        event as CustomEvent
      ).detail;

      if (
        detail?.generation !== sessionGeneration
      ) {

        return;

      }

      if (!userRef.current) {

        return;

      }

      clearSession(
        'Tu sesión ha expirado. Inicia sesión nuevamente para continuar.'
      );

    };

    window.addEventListener(
      'race:session-expired',
      handleSessionExpired
    );

    return () => {

      window.removeEventListener(
        'race:session-expired',
        handleSessionExpired
      );

    };

  }, []);

  // ==========================================
  // VERIFICAR SESIÓN INICIAL
  // ==========================================

  async function initialize() {

    const request = ++startupRequest.current;

    R(false);

    E('');

    N('');

    setStartupError('');

    try {

      const setup = await api('setup');

      if (request !== startupRequest.current) {

        return;

      }

      if (setup.required) {

        setSession(null);

        M('setup');

      } else {

        M('login');

        try {

          const session = await api('me');

          if (request !== startupRequest.current) {

            return;

          }

          if (validRole(session?.role)) {

            changeSessionGeneration();

            setSession(session);

            setPage('Inicio');

          } else {

            await api('logout', 'POST');

            setSession(null);

            E(
              'Tu cuenta no tiene un rol autorizado.'
            );

          }

        } catch (e: any) {

          if (request !== startupRequest.current) {

            return;

          }

          setSession(null);

          if (e?.status !== 401) {

            throw e;

          }

        }

      }

    } catch (e: any) {

      if (request === startupRequest.current) {

        setStartupError(
          e?.message ||
          'No se pudo inicializar la aplicación.'
        );

      }

    } finally {

      if (request === startupRequest.current) {

        R(true);

      }

    }

  }

  useEffect(() => {

    initialize();

    return () => {

      startupRequest.current++;

    };

  }, []);

  // ==========================================
  // MÓDULOS AUTORIZADOS
  // ==========================================

  const allowedPages =
    user && validRole(user.role)
      ? permissions[user.role]
      : [];

  // ==========================================
  // CARGAR USUARIOS O AUDITORÍA
  // ==========================================

  async function loadRows(
    targetPage: string
  ) {

    if (
      !userRef.current ||
      userRef.current.role !== 'superadmin'
    ) {

      return false;

    }

    if (
      !['Usuarios', 'Auditoría'].includes(targetPage)
    ) {

      return false;

    }

    const request = ++navigationRequest.current;

    const generation = sessionGeneration;

    setLoadingRows(true);

    setRowsError('');

    try {

      const data = await api(
        targetPage === 'Usuarios'
          ? 'users'
          : 'audit'
      );

      if (
        request !== navigationRequest.current ||
        generation !== sessionGeneration ||
        currentPageRef.current !== targetPage
      ) {

        return false;

      }

      S(
        Array.isArray(data)
          ? data
          : []
      );

      return true;

    } catch (e: any) {

      if (
        request === navigationRequest.current &&
        generation === sessionGeneration &&
        currentPageRef.current === targetPage
      ) {

        setRowsError(
          e?.message ||
          'No se pudo cargar la información.'
        );

      }

      return false;

    } finally {

      if (
        request === navigationRequest.current &&
        generation === sessionGeneration
      ) {

        setLoadingRows(false);

      }

    }

  }

  // ==========================================
  // ABRIR SECCIÓN
  // ==========================================

  async function open(p: string) {

    if (!userRef.current) {

      return;

    }

    if (operationLock.current || deleteTarget) {

      return;

    }

    const currentPermissions =
      permissions[userRef.current.role] || [];

    if (!currentPermissions.includes(p)) {

      E(
        'No tienes permiso para acceder a esta sección.'
      );

      return;

    }

    navigationRequest.current++;

    E('');

    N('');

    S([]);

    setRowsError('');

    setLoadingRows(false);

    setPage(p);

    setUserSearch('');

    setRoleFilter('todos');

    setStatusFilter('todos');

    resetDeleteDialog();

    if (
      p === 'Usuarios' ||
      p === 'Auditoría'
    ) {

      await loadRows(p);

    }

  }

  // ==========================================
  // OBTENER DATOS DE FORMULARIO
  // ==========================================

  const fields = (
    e: React.FormEvent<HTMLFormElement>
  ) => Object.fromEntries(
    new FormData(e.currentTarget)
  );

  // ==========================================
  // CERRAR SESIÓN
  // ==========================================

  const logout = () => {

    run(async () => {

      try {

        await api('logout', 'POST');

      } catch (e: any) {

        if (e?.status !== 401) {

          throw e;

        }

      }

      clearSession();

      N('Sesión cerrada correctamente.');

    });

  };

  // ==========================================
  // INICIAR SESIÓN
  // ==========================================

  function submitAuth(
    e: React.FormEvent<HTMLFormElement>
  ) {

    e.preventDefault();

    if (operationLock.current) {

      return;

    }

    const form = e.currentTarget;

    const data = fields(e);

    const email = String(
      data.email ?? ''
    ).trim();

    const password = String(
      data.password ?? ''
    );

    run(async () => {

      if (!email || !password) {

        throw Error(
          'Completa el correo electrónico y la contraseña.'
        );

      }

      if (mode === 'login') {

        const session = await api(
          'login',
          'POST',
          {
            email,
            password
          }
        );

        if (!validRole(session?.role)) {

          await api('logout', 'POST');

          throw Error(
            'Tu cuenta no tiene un rol autorizado.'
          );

        }

        changeSessionGeneration();

        navigationRequest.current++;

        setSession(session);

        setPage('Inicio');

        S([]);

        H(false);

        setRowsError('');

        setLoadingRows(false);

        resetDeleteDialog();

        form.reset();

      } else {

        const name = String(
          data.name ?? ''
        ).trim();

        if (!name || name.length > 120) {

          throw Error(
            'Ingresa un nombre válido.'
          );

        }

        if (password.length < 10) {

          throw Error(
            'La contraseña debe contener al menos 10 caracteres.'
          );

        }

        await api(
          'setup',
          'POST',
          {
            name,
            email,
            password
          }
        );

        form.reset();

        M('login');

        H(false);

        N(
          'Administrador creado correctamente. Inicia sesión.'
        );

      }

    });

  }

  // ==========================================
  // ACTUALIZAR PERFIL
  // ==========================================

  function updateProfile(
    e: React.FormEvent<HTMLFormElement>
  ) {

    e.preventDefault();

    const data = fields(e);

    run(async () => {

      const name = String(
        data.name ?? ''
      ).trim();

      if (!name || name.length > 120) {

        throw Error(
          'Ingresa un nombre válido.'
        );

      }

      const generation = sessionGeneration;

      const updated = await api(
        'me',
        'PATCH',
        { name }
      );

      if (generation !== sessionGeneration) {

        return;

      }

      if (!validRole(updated?.role)) {

        throw Error(
          'El servidor devolvió un perfil inválido.'
        );

      }

      setSession(updated);

      N(
        'Perfil actualizado correctamente.'
      );

    });

  }

  // ==========================================
  // CREAR USUARIO
  // ==========================================

  function createUser(
    e: React.FormEvent<HTMLFormElement>
  ) {

    e.preventDefault();

    if (operationLock.current) {

      return;

    }

    const form = e.currentTarget;

    const data = fields(e);

    run(async () => {

      if (
        userRef.current?.role !== 'superadmin'
      ) {

        throw Error(
          'No tienes permiso para crear usuarios.'
        );

      }

      const name = String(
        data.name ?? ''
      ).trim();

      const email = String(
        data.email ?? ''
      ).trim();

      const password = String(
        data.password ?? ''
      );

      const role = String(
        data.role ?? ''
      );

      if (!name || name.length > 120) {

        throw Error(
          'Ingresa un nombre válido.'
        );

      }

      if (!email || email.length > 254) {

        throw Error(
          'Ingresa un correo electrónico válido.'
        );

      }

      if (
        password.length < 10 ||
        password.length > 128
      ) {

        throw Error(
          'La contraseña debe contener entre 10 y 128 caracteres.'
        );

      }

      if (!validRole(role)) {

        throw Error(
          'Selecciona un rol válido.'
        );

      }

      const generation = sessionGeneration;

      await api(
        'users',
        'POST',
        {
          name,
          email,
          password,
          role
        }
      );

      if (generation !== sessionGeneration) {

        return;

      }

      form.reset();

      const refreshed = await loadRows('Usuarios');

      if (generation !== sessionGeneration) {

        return;

      }

      N(
        refreshed
          ? 'Usuario creado correctamente.'
          : 'Usuario creado correctamente. Actualiza el listado para consultar la nueva cuenta.'
      );

    });

  }

  // ==========================================
  // MODIFICAR USUARIO
  // ==========================================

  async function saveUser(u: any) {

    await run(async () => {

      if (
        userRef.current?.role !== 'superadmin'
      ) {

        throw Error(
          'No tienes permiso para modificar usuarios.'
        );

      }

      if (
        Number(u.id) === Number(userRef.current.id)
      ) {

        throw Error(
          'No puedes modificar tu propio rol o estado desde este apartado.'
        );

      }

      if (!validRole(u.role)) {

        throw Error(
          'Selecciona un rol autorizado.'
        );

      }

      if (![
        'activo',
        'inactivo',
        'bloqueado'
      ].includes(u.status)) {

        throw Error(
          'Selecciona un estado válido.'
        );

      }

      const generation = sessionGeneration;

      const result = await api(
        'users/' + u.id,
        'PATCH',
        {
          role: u.role,
          status: u.status
        }
      );

      if (generation !== sessionGeneration) {

        return;

      }

      const refreshed = await loadRows('Usuarios');

      if (generation !== sessionGeneration) {

        return;

      }

      N(
        refreshed
          ? result?.message ||
            'Acceso actualizado correctamente.'
          : 'Acceso actualizado. Recarga el listado para verificar los cambios.'
      );

    });

  }

  // ==========================================
  // SOLICITAR ELIMINACIÓN DE USUARIO
  // ==========================================

  function requestDeleteUser(u: any) {

    if (
      operationLock.current ||
      loadingRows ||
      deleteTarget
    ) {

      return;

    }

    if (
      userRef.current?.role !== 'superadmin'
    ) {

      E(
        'No tienes permiso para eliminar usuarios.'
      );

      return;

    }

    const id = Number(u.id);

    if (!Number.isSafeInteger(id) || id <= 0) {

      E(
        'Identificador de usuario inválido.'
      );

      return;

    }

    if (
      id === Number(userRef.current.id)
    ) {

      E(
        'No puedes eliminar tu propia cuenta.'
      );

      return;

    }

    E('');

    N('');

    setDeleteError('');

    setCanDeactivate(false);

    setDeleteTarget({
      id,
      name: String(u.name || 'Usuario'),
      email: String(u.email || '')
    });

  }

  // ==========================================
  // CANCELAR ELIMINACIÓN
  // ==========================================

  function cancelDeleteUser() {

    if (operationLock.current) {

      return;

    }

    resetDeleteDialog();

  }

  // ==========================================
  // ELIMINAR USUARIO
  // ==========================================

  async function confirmDeleteUser() {

    if (
      !deleteTarget ||
      operationLock.current
    ) {

      return;

    }

    const target = deleteTarget;

    const generation = sessionGeneration;

    await run(async () => {

      setDeleteError('');

      setCanDeactivate(false);

      try {

        if (
          userRef.current?.role !== 'superadmin'
        ) {

          throw Error(
            'No tienes permiso para eliminar usuarios.'
          );

        }

        if (
          target.id === Number(userRef.current.id)
        ) {

          throw Error(
            'No puedes eliminar tu propia cuenta.'
          );

        }

        const result = await api(
          'users/' + target.id,
          'DELETE'
        );

        if (generation !== sessionGeneration) {

          return;

        }

        // Retirar inmediatamente al usuario eliminado.

        S(previous =>
          previous.filter(
            x => Number(x.id) !== target.id
          )
        );

        resetDeleteDialog();

        const refreshed = await loadRows('Usuarios');

        if (generation !== sessionGeneration) {

          return;

        }

        N(
          refreshed
            ? result?.message ||
              `El usuario ${target.name} fue eliminado correctamente.`
            : `El usuario ${target.name} fue eliminado. Actualiza el listado para verificar la información.`
        );

      } catch (e: any) {

        if (generation !== sessionGeneration) {

          return;

        }

        setDeleteError(
          e?.message ||
          'No se pudo eliminar al usuario.'
        );

        setCanDeactivate(
          e?.status === 409 &&
          e?.data?.canDeactivate === true
        );

      }

    });

  }

  // ==========================================
  // DESACTIVAR USUARIO CON HISTORIAL
  // ==========================================

  async function deactivateSelectedUser() {

    if (
      !deleteTarget ||
      operationLock.current ||
      !canDeactivate
    ) {

      return;

    }

    const target = deleteTarget;

    const generation = sessionGeneration;

    await run(async () => {

      setDeleteError('');

      try {

        if (
          userRef.current?.role !== 'superadmin'
        ) {

          throw Error(
            'No tienes permiso para desactivar usuarios.'
          );

        }

        if (
          target.id === Number(userRef.current.id)
        ) {

          throw Error(
            'No puedes desactivar tu propia cuenta.'
          );

        }

        // Consultar el rol realmente guardado en el servidor.
        // Evita aplicar cambios de rol que no se hayan guardado.

        const currentUsers = await api('users');

        if (generation !== sessionGeneration) {

          return;

        }

        const selectedUser = Array.isArray(currentUsers)
          ? currentUsers.find(
              x => Number(x.id) === target.id
            )
          : null;

        if (!selectedUser) {

          throw Error(
            'El usuario ya no se encuentra registrado.'
          );

        }

        if (!validRole(selectedUser.role)) {

          throw Error(
            'Esta cuenta tiene un rol anterior. Revisa su estado en el listado de usuarios.'
          );

        }

        if (selectedUser.status !== 'inactivo') {

          await api(
            'users/' + target.id,
            'PATCH',
            {
              role: selectedUser.role,
              status: 'inactivo'
            }
          );

        }

        if (generation !== sessionGeneration) {

          return;

        }

        S(previous =>
          previous.map(x =>
            Number(x.id) === target.id
              ? {
                  ...x,
                  role: selectedUser.role,
                  status: 'inactivo'
                }
              : x
          )
        );

        resetDeleteDialog();

        const refreshed = await loadRows('Usuarios');

        if (generation !== sessionGeneration) {

          return;

        }

        N(
          refreshed
            ? `${target.name} quedó inactivo. Su historial se conserva correctamente.`
            : `${target.name} quedó inactivo. Actualiza el listado para verificar los cambios.`
        );

      } catch (e: any) {

        if (generation !== sessionGeneration) {

          return;

        }

        setDeleteError(
          e?.message ||
          'No se pudo desactivar al usuario.'
        );

      }

    });

  }

  // ==========================================
  // FILTRAR USUARIOS
  // ==========================================

  const filteredUsers = rows.filter(u => {

    const query =
      userSearch.trim().toLowerCase();

    const matchesSearch =
      !query ||

      String(u.name || '')
        .toLowerCase()
        .includes(query) ||

      String(u.email || '')
        .toLowerCase()
        .includes(query);

    const matchesRole =
      roleFilter === 'todos' ||
      u.role === roleFilter;

    const matchesStatus =
      statusFilter === 'todos' ||
      u.status === statusFilter;

    return (
      matchesSearch &&
      matchesRole &&
      matchesStatus
    );

  });

  // ==========================================
  // PANTALLA DE CARGA
  // ==========================================

  if (!ready) {

    return (

      <main className="loading">

        Cargando UTXJ Race Control…

      </main>

    );

  }

  // ==========================================
  // INICIO DE SESIÓN
  // ==========================================

  if (!user) {

    return (

      <main className="auth">

        <section className="brand">

          <span className="mark">

            UTXJ / RACE

          </span>

          <h1>

            El control de cada carrera,
            en un solo lugar.

          </h1>

          <p>

            Plataforma de gestión de eventos deportivos.

          </p>

          <small>

            RACE CONTROL · 2.0

          </small>

        </section>

        <section className="formside">

          <form
            key={mode}
            className="card"
            onSubmit={submitAuth}
          >

            <span className="eyebrow">

              ACCESO A LA PLATAFORMA

            </span>

            <h2>

              {mode === 'setup'
                ? 'Configura tu administrador'
                : 'Bienvenido de nuevo'}

            </h2>

            {/* ERROR DE INICIALIZACIÓN */}

            {startupError && (

              <div>

                <p
                  className="error"
                  role="alert"
                >

                  {startupError}

                </p>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => initialize()}
                >

                  Reintentar conexión

                </button>

              </div>

            )}

            {/* CONFIGURACIÓN DEL ADMINISTRADOR */}

            {mode === 'setup' && (

              <label>

                Nombre completo

                <input
                  name="name"
                  required
                  maxLength={120}
                  autoComplete="name"
                  disabled={busy || !!startupError}
                />

              </label>

            )}

            {/* CORREO ELECTRÓNICO */}

            <label>

              Correo electrónico

              <input
                name="email"
                type="email"
                required
                maxLength={254}
                autoComplete="email"
                disabled={busy || !!startupError}
              />

            </label>

            {/* CONTRASEÑA */}

            <label>

              Contraseña

              <input
                name="password"
                type={
                  show
                    ? 'text'
                    : 'password'
                }
                required
                minLength={
                  mode === 'login'
                    ? 1
                    : 10
                }
                maxLength={128}
                autoComplete={
                  mode === 'login'
                    ? 'current-password'
                    : 'new-password'
                }
                disabled={busy || !!startupError}
              />

            </label>

            <label className="check">

              <input
                type="checkbox"
                checked={show}
                disabled={busy}
                onChange={e =>
                  H(e.target.checked)
                }
              />

              Mostrar contraseña

            </label>

            {/* MENSAJES DE AUTENTICACIÓN */}

            {error && (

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

            <button
              type="submit"
              disabled={
                busy ||
                !!startupError
              }
            >

              {busy
                ? 'Procesando…'
                : mode === 'login'
                  ? 'Iniciar sesión'
                  : 'Crear administrador'}

            </button>

            {mode === 'login' && (

              <p className="eyebrow">

                Acceso exclusivo para personal autorizado.
                Solicita tus credenciales al administrador.

              </p>

            )}

          </form>

        </section>

      </main>

    );

  }

  // ==========================================
  // VALIDAR PÁGINA ACTUAL
  // ==========================================

  const currentPage =
    allowedPages.includes(page)
      ? page
      : 'Inicio';

  // ==========================================
  // INTERFAZ PRINCIPAL
  // ==========================================

  return (

    <div className="shell">

      {/* MENÚ LATERAL */}

      <aside>

        <div className="mark">

          UTXJ / RACE

        </div>

        <small>

          PROFESSIONAL · ESPACIO DE TRABAJO

        </small>

        {allowedPages.map(p => (

          <button
            key={p}
            type="button"
            className={
              currentPage === p
                ? 'nav active'
                : 'nav'
            }
            aria-current={
              currentPage === p
                ? 'page'
                : undefined
            }
            disabled={busy || !!deleteTarget}
            onClick={() => open(p)}
          >

            <span
              className="nav-icon"
              aria-hidden="true"
            >

              {icons[p]}

            </span>

            {p}

          </button>

        ))}

        {/* INFORMACIÓN DEL USUARIO */}

        <div className="bottom">

          <strong>

            {user.name}

          </strong>

          <small>

            {labels[user.role] || user.role}

          </small>

          <button
            type="button"
            className="nav"
            onClick={logout}
            disabled={busy || !!deleteTarget}
          >

            {busy
              ? 'Procesando…'
              : 'Cerrar sesión'}

          </button>

        </div>

      </aside>

      {/* ÁREA DE TRABAJO */}

      <main className="workspace">

        <header>

          <span>

            UTXJ Race Control / {currentPage}

          </span>

          <span className="badge">

            {labels[user.role]}

          </span>

        </header>

        <h1>

          {currentPage === 'Inicio'
            ? `Bienvenido, ${user.name}`
            : currentPage}

        </h1>

        {/* MENSAJES GENERALES */}

        {error && (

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

        {/* PANEL PRINCIPAL */}

        {currentPage === 'Inicio' && (

          <Dashboard
            key={`dashboard-${user.id}`}
            api={api}
            open={open}
            user={user}
          />

        )}

        {/* MÓDULOS DE CARRERAS */}

        {[
          'Carreras',
          'Personal',
          'Inscripciones',
          'Asistencia',
          'Caja',
          'Competencia'
        ].includes(currentPage) && (

          <Events
            key={`events-${user.id}`}
            user={user}
            api={api}
            page={currentPage}
          />

        )}

        {/* PREMIACIÓN */}

        {currentPage === 'Premiación' && (

          <Awards
            key={`awards-${user.id}`}
            api={api}
            user={user}
          />

        )}

        {/* MI PERFIL */}

        {currentPage === 'Mi perfil' && (

          <form
            key={`profile-${user.id}`}
            className="panel"
            onSubmit={updateProfile}
          >

            <h2>

              Información personal

            </h2>

            <label>

              Nombre

              <input
                name="name"
                defaultValue={user.name}
                required
                maxLength={120}
                disabled={busy}
              />

            </label>

            <label>

              Correo electrónico

              <input
                value={user.email || ''}
                readOnly
              />

            </label>

            <p>

              Rol asignado: {labels[user.role]}

            </p>

            <small>

              El correo electrónico y el rol de tu cuenta
              son administrados por el superadministrador.

            </small>

            <button
              type="submit"
              disabled={busy}
            >

              {busy
                ? 'Guardando…'
                : 'Guardar cambios'}

            </button>

          </form>

        )}

        {/* ==================================
            ADMINISTRACIÓN DE USUARIOS
        ================================== */}

        {currentPage === 'Usuarios' &&
          user.role === 'superadmin' && (

            <>

              {/* CREAR NUEVA CUENTA */}

              <form
                className="panel grid"
                onSubmit={createUser}
              >

                <h2>

                  Crear cuenta

                </h2>

                <label>

                  Nombre completo

                  <input
                    name="name"
                    placeholder="Nombre"
                    aria-label="Nombre"
                    required
                    maxLength={120}
                    disabled={busy}
                  />

                </label>

                <label>

                  Correo electrónico

                  <input
                    name="email"
                    type="email"
                    placeholder="Correo"
                    aria-label="Correo"
                    required
                    maxLength={254}
                    disabled={busy}
                  />

                </label>

                <label>

                  Contraseña

                  <input
                    name="password"
                    type="password"
                    placeholder="Contraseña (mín. 10)"
                    aria-label="Contraseña"
                    minLength={10}
                    maxLength={128}
                    autoComplete="new-password"
                    required
                    disabled={busy}
                  />

                </label>

                <label>

                  Rol del usuario

                  <select
                    name="role"
                    aria-label="Rol"
                    defaultValue="recepcion"
                    disabled={busy}
                  >

                    {Object.entries(labels).map(
                      ([k, v]) => (

                        <option
                          key={k}
                          value={k}
                        >

                          {v}

                        </option>

                      )
                    )}

                  </select>

                </label>

                <button
                  type="submit"
                  disabled={busy}
                >

                  {busy
                    ? 'Procesando…'
                    : 'Crear usuario'}

                </button>

              </form>

              {/* BUSCADOR Y FILTROS */}

              <div className="panel grid">

                <h2>

                  Personal registrado

                </h2>

                <label>

                  Buscar usuario

                  <input
                    type="search"
                    placeholder="Nombre o correo electrónico"
                    value={userSearch}
                    onChange={e =>
                      setUserSearch(e.target.value)
                    }
                  />

                </label>

                <label>

                  Filtrar por rol

                  <select
                    value={roleFilter}
                    onChange={e =>
                      setRoleFilter(e.target.value)
                    }
                  >

                    <option value="todos">

                      Todos los roles

                    </option>

                    {Object.entries(labels).map(
                      ([k, v]) => (

                        <option
                          key={k}
                          value={k}
                        >

                          {v}

                        </option>

                      )
                    )}

                  </select>

                </label>

                <label>

                  Filtrar por estado

                  <select
                    value={statusFilter}
                    onChange={e =>
                      setStatusFilter(e.target.value)
                    }
                  >

                    <option value="todos">

                      Todos los estados

                    </option>

                    <option value="activo">

                      Activos

                    </option>

                    <option value="inactivo">

                      Inactivos

                    </option>

                    <option value="bloqueado">

                      Bloqueados

                    </option>

                  </select>

                </label>

                <button
                  type="button"
                  disabled={busy || loadingRows}
                  onClick={() =>
                    loadRows('Usuarios')
                  }
                >

                  {loadingRows
                    ? 'Actualizando…'
                    : 'Actualizar usuarios'}

                </button>

                <small>

                  Mostrando {filteredUsers.length}
                  {' de '}
                  {rows.length} usuarios.

                </small>

              </div>

              {/* INFORMACIÓN SOBRE ELIMINACIÓN */}

              <div
                className="panel"
                style={{
                  borderLeft: '4px solid #d97706'
                }}
              >

                <strong>

                  Administración de cuentas

                </strong>

                <p
                  style={{
                    fontSize: '14px',
                    lineHeight: 1.6,
                    marginBottom: 0
                  }}
                >

                  Puedes eliminar cuentas que no tengan
                  operaciones registradas. Si un usuario
                  tiene historial o está relacionado con
                  una competencia, puedes desactivar su
                  acceso para conservar la información.

                </p>

              </div>

              {/* ERRORES DE CONSULTA */}

              {rowsError && (

                <p
                  className="error"
                  role="alert"
                >

                  {rowsError}

                </p>

              )}

              {/* TABLA DE USUARIOS */}

              <div className="table">

                <table>

                  <thead>

                    <tr>

                      <th>Nombre / correo</th>

                      <th>Rol</th>

                      <th>Estado</th>

                      <th>Acciones</th>

                    </tr>

                  </thead>

                  <tbody>

                    {/* ESTADO DE CARGA */}

                    {loadingRows && (

                      <tr>

                        <td
                          colSpan={4}
                          style={{
                            textAlign: 'center',
                            padding: '30px'
                          }}
                        >

                          Cargando usuarios…

                        </td>

                      </tr>

                    )}

                    {/* SIN USUARIOS REGISTRADOS */}

                    {!loadingRows &&
                      !rowsError &&
                      rows.length === 0 && (

                        <tr>

                          <td
                            colSpan={4}
                            style={{
                              textAlign: 'center',
                              padding: '30px'
                            }}
                          >

                            No hay usuarios registrados.

                          </td>

                        </tr>

                      )}

                    {/* SIN RESULTADOS DE BÚSQUEDA */}

                    {!loadingRows &&
                      rows.length > 0 &&
                      filteredUsers.length === 0 && (

                        <tr>

                          <td
                            colSpan={4}
                            style={{
                              textAlign: 'center',
                              padding: '30px'
                            }}
                          >

                            No se encontraron usuarios
                            con los filtros seleccionados.

                          </td>

                        </tr>

                      )}

                    {/* LISTADO DE USUARIOS */}

                    {!loadingRows &&
                      filteredUsers.map(u => {

                        const isOwnAccount =
                          Number(u.id) === Number(user.id);

                        const disabled =
                          busy ||
                          loadingRows ||
                          !!deleteTarget ||
                          isOwnAccount;

                        return (

                          <tr key={u.id}>

                            <td>

                              <strong>

                                {u.name}

                              </strong>

                              <small>

                                {u.email}

                              </small>

                              {isOwnAccount && (

                                <small
                                  style={{
                                    color: '#2563eb',
                                    fontWeight: 600
                                  }}
                                >

                                  Tu cuenta

                                </small>

                              )}

                            </td>

                            {/* CAMBIAR ROL */}

                            <td>

                              <select
                                aria-label={`Rol de ${u.name}`}
                                disabled={disabled}
                                value={u.role}
                                onChange={e => {

                                  const role = e.target.value;

                                  S(previous =>
                                    previous.map(x =>
                                      Number(x.id) === Number(u.id)
                                        ? {
                                            ...x,
                                            role
                                          }
                                        : x
                                    )
                                  );

                                }}
                              >

                                {!validRole(u.role) && (

                                  <option
                                    value={u.role}
                                    disabled
                                  >

                                    Rol anterior (reasignar)

                                  </option>

                                )}

                                {Object.entries(labels).map(
                                  ([k, v]) => (

                                    <option
                                      key={k}
                                      value={k}
                                    >

                                      {v}

                                    </option>

                                  )
                                )}

                              </select>

                            </td>

                            {/* CAMBIAR ESTADO */}

                            <td>

                              <select
                                aria-label={`Estado de ${u.name}`}
                                disabled={disabled}
                                value={u.status}
                                onChange={e => {

                                  const status = e.target.value;

                                  S(previous =>
                                    previous.map(x =>
                                      Number(x.id) === Number(u.id)
                                        ? {
                                            ...x,
                                            status
                                          }
                                        : x
                                    )
                                  );

                                }}
                              >

                                {[
                                  'activo',
                                  'inactivo',
                                  'bloqueado'
                                ].map(x => (

                                  <option
                                    key={x}
                                    value={x}
                                  >

                                    {x}

                                  </option>

                                ))}

                              </select>

                            </td>

                            {/* ACCIONES DEL USUARIO */}

                            <td>

                              {isOwnAccount ? (

                                <span
                                  className="badge"
                                  title="No puedes modificar o eliminar tu propia cuenta"
                                >

                                  Cuenta protegida

                                </span>

                              ) : (

                                <div
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    flexWrap: 'wrap',
                                    gap: '8px'
                                  }}
                                >

                                  {/* GUARDAR CAMBIOS */}

                                  <button
                                    type="button"
                                    disabled={
                                      disabled ||
                                      !validRole(u.role)
                                    }
                                    onClick={() =>
                                      saveUser(u)
                                    }
                                  >

                                    Guardar

                                  </button>

                                  {/* ELIMINAR USUARIO */}

                                  <button
                                    type="button"
                                    disabled={disabled}
                                    aria-label={`Eliminar a ${u.name}`}
                                    title={`Eliminar a ${u.name}`}
                                    onClick={() =>
                                      requestDeleteUser(u)
                                    }
                                    style={{
                                      background: '#dc2626',
                                      color: '#ffffff',
                                      border: '1px solid #dc2626',
                                      borderRadius: '8px',
                                      padding: '9px 13px',
                                      fontWeight: 600,
                                      cursor: disabled
                                        ? 'not-allowed'
                                        : 'pointer',
                                      opacity: disabled
                                        ? 0.5
                                        : 1
                                    }}
                                  >

                                    Eliminar

                                  </button>

                                </div>

                              )}

                            </td>

                          </tr>

                        );

                      })}

                  </tbody>

                </table>

              </div>

            </>

          )}

        {/* ==================================
            AUDITORÍA
        ================================== */}

        {currentPage === 'Auditoría' &&
          user.role === 'superadmin' && (

            <>

              <div className="panel">

                <h2>

                  Historial de operaciones

                </h2>

                <p>

                  Consulta las acciones registradas
                  por el personal autorizado dentro
                  del sistema.

                </p>

                <button
                  type="button"
                  disabled={busy || loadingRows}
                  onClick={() =>
                    loadRows('Auditoría')
                  }
                >

                  {loadingRows
                    ? 'Actualizando…'
                    : 'Actualizar auditoría'}

                </button>

                <small>

                  {rows.length} registros disponibles.

                </small>

              </div>

              {rowsError && (

                <p
                  className="error"
                  role="alert"
                >

                  {rowsError}

                </p>

              )}

              <div className="table">

                <table>

                  <thead>

                    <tr>

                      <th>Responsable</th>

                      <th>Acción</th>

                      <th>Fecha UTC</th>

                    </tr>

                  </thead>

                  <tbody>

                    {loadingRows && (

                      <tr>

                        <td
                          colSpan={3}
                          style={{
                            textAlign: 'center',
                            padding: '30px'
                          }}
                        >

                          Cargando registros de auditoría…

                        </td>

                      </tr>

                    )}

                    {!loadingRows &&
                      !rowsError &&
                      rows.length === 0 && (

                        <tr>

                          <td
                            colSpan={3}
                            style={{
                              textAlign: 'center',
                              padding: '30px'
                            }}
                          >

                            Todavía no hay operaciones
                            registradas en la auditoría.

                          </td>

                        </tr>

                      )}

                    {!loadingRows &&
                      rows.map(a => (

                        <tr key={a.id}>

                          <td>

                            {a.name || 'Sistema'}

                          </td>

                          <td>

                            {a.action}

                          </td>

                          <td>

                            {a.created}

                          </td>

                        </tr>

                      ))}

                  </tbody>

                </table>

              </div>

            </>

          )}

      </main>

      {/* ==================================
          CONFIRMACIÓN PARA ELIMINAR USUARIO
      ================================== */}

      {deleteTarget &&
        currentPage === 'Usuarios' &&
        user.role === 'superadmin' && (

          <DeleteUserDialog
            target={deleteTarget}
            busy={busy}
            error={deleteError}
            canDeactivate={canDeactivate}
            onCancel={cancelDeleteUser}
            onConfirm={confirmDeleteUser}
            onDeactivate={deactivateSelectedUser}
          />

        )}

    </div>

  );

}

// ==========================================
// INICIAR APLICACIÓN
// ==========================================

createRoot(
  document.getElementById('root')!
).render(<App />);