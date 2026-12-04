import React, { useEffect, useState, useRef } from 'react';
import { Timing } from './Timing';
import { ConfirmDialog } from './ConfirmDialog';

// ==========================================
// PROCESAMIENTO DE CARTELES
// ==========================================

async function preparePoster(
  data: Record<string, FormDataEntryValue>
) {
  const file = data.posterFile;

  delete data.posterFile;

  if (!(file instanceof File) || !file.size) {
    return data;
  }

  if (
    !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
    file.size > 10 * 1024 * 1024
  ) {
    throw Error(
      'Selecciona una imagen JPG, PNG o WEBP de hasta 10 MB.'
    );
  }

  const url = URL.createObjectURL(file);

  try {
    const img = new Image();

    img.src = url;

    await img.decode();

    const canvas = document.createElement('canvas');

    const scale = Math.min(
      1,
      1200 / Math.max(img.width, img.height)
    );

    canvas.width = Math.max(
      1,
      Math.round(img.width * scale)
    );

    canvas.height = Math.max(
      1,
      Math.round(img.height * scale)
    );

    const ctx = canvas.getContext('2d');

    if (!ctx) {
      throw Error('No se pudo procesar la imagen');
    }

    ctx.fillStyle = '#ffffff';

    ctx.fillRect(
      0,
      0,
      canvas.width,
      canvas.height
    );

    ctx.drawImage(
      img,
      0,
      0,
      canvas.width,
      canvas.height
    );

    for (const quality of [0.85, 0.7, 0.5, 0.3]) {
      const poster = canvas.toDataURL(
        'image/jpeg',
        quality
      );

      if (poster.length <= 600000) {
        data.poster = poster;

        return data;
      }
    }

    throw Error(
      'La imagen es demasiado compleja. Selecciona una imagen más pequeña.'
    );

  } finally {
    URL.revokeObjectURL(url);
  }
}

// ==========================================
// COMPONENTE PARA SUBIR CARTELES
// ==========================================

function PosterField({
  current = ''
}: {
  current?: string;
}) {

  const [preview, setPreview] = useState(current);

  const [choice, setChoice] = useState(current);

  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {

    setChoice(current);
    setPreview(current);

    const form = input.current?.form;

    const reset = () => {
      setChoice(current);
      setPreview(current);
    };

    form?.addEventListener('reset', reset);

    return () =>
      form?.removeEventListener('reset', reset);

  }, [current]);

  useEffect(() => {

    return () => {

      if (preview.startsWith('blob:')) {
        URL.revokeObjectURL(preview);
      }

    };

  }, [preview]);

  return (

    <div className="poster-upload">

      <label>

        Cartel del evento

        <select
          name="poster"
          value={choice}
          onChange={e => {

            const value = e.target.value;

            setChoice(value);

            if (input.current) {
              input.current.value = '';
            }

            setPreview(value);

          }}
        >

          <option value="">
            Sin cartel
          </option>

          <option value="/events/5k.jpg">
            Cartel 5K
          </option>

          <option value="/events/vida.jpg">
            Cartel Vida y Muerte
          </option>

          {current &&
            ![
              '/events/5k.jpg',
              '/events/vida.jpg'
            ].includes(current) && (

              <option value={current}>
                Conservar cartel actual
              </option>

            )}

        </select>

      </label>

      <label>

        Subir imagen personalizada

        <input
          ref={input}
          name="posterFile"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={e => {

            const file = e.target.files?.[0];

            setPreview(
              file
                ? URL.createObjectURL(file)
                : choice
            );

          }}
        />

      </label>

      <small>
        JPG, PNG o WEBP · máximo 10 MB.
        La imagen subida sustituye al cartel seleccionado.
      </small>

      {preview && (

        <img
          className="poster-preview"
          src={preview}
          alt="Vista previa del cartel"
        />

      )}

    </div>

  );

}

// ==========================================
// PATROCINADORES PREDETERMINADOS
// ==========================================

const sponsors = [

  'Sin patrocinador',
  'Club Runners Xicotepec (ejemplo)',
  'Deportes Sierra Norte (ejemplo)',
  'Café de la Sierra (ejemplo)',
  'UTXJ (ejemplo)'

];

// ==========================================
// NOMBRES DE ROLES
// ==========================================

const roleLabels: Record<string, string> = {

  superadmin: 'Superadministrador',
  organizador: 'Organizador',
  recepcion: 'Recepción',
  cajero: 'Cajero',
  juez: 'Juez'

};

// ==========================================
// ESTADOS DE LAS CARRERAS
// ==========================================

const raceStatusLabels: Record<string, string> = {

  abierta: 'Inscripciones abiertas',
  cerrada: 'Inscripciones cerradas',
  finalizada: 'Finalizada',
  cancelada: 'Cancelada'

};

// ==========================================
// ESTADOS DE ASISTENCIA
// ==========================================

const attendanceLabels: Record<string, string> = {

  pendiente: 'Pendiente',
  presente: 'Presente',
  ausente: 'Ausente'

};

// ==========================================
// COMPONENTE PRINCIPAL
// ==========================================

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

  const [loadingRaces, setLoadingRaces] = useState(true);

  const [loadingDetails, setLoadingDetails] = useState(false);

  const [detailsError, setDetailsError] = useState('');

  const [registrationError, setRegistrationError] = useState('');

  const [registrationNotice, setRegistrationNotice] = useState('');

  const [search, setSearch] = useState('');

  const [attendanceFilter, setAttendanceFilter] = useState('todos');

  const [confirmDelete, setConfirmDelete] =
    useState(false);

  const [selectedRunner, setSelectedRunner] =
    useState<any>(null);

  const [confirmDeleteRace, setConfirmDeleteRace] =
    useState(false);

  const [
    selectedRaceForDelete,
    setSelectedRaceForDelete
  ] = useState<any>(null);

  const [editingRace, setEditingRace] =
    useState<any>(null);

  const editDialog =
    useRef<HTMLDialogElement>(null);

  const operationLock = useRef(false);

  const detailsRequest = useRef(0);

  const racesRequest = useRef(0);

  // ==========================================
  // PERMISOS DE USUARIO
  // ==========================================

  const role = user.role;

  const isSuperadmin =
    role === 'superadmin';

  const admin = [
    'superadmin',
    'organizador'
  ].includes(role);

  const can = (...rs: string[]) =>
    isSuperadmin || rs.includes(role);

  const canRegister = can(
    'organizador',
    'recepcion'
  );

  const canAttendance = can(
    'organizador',
    'recepcion'
  );

  const canCollect = can('cajero');

  const canFinancial = can(
    'organizador',
    'cajero'
  );

  const canCompetition = can(
    'organizador',
    'recepcion',
    'juez'
  );

  const canViewEntries = can(
    'organizador',
    'recepcion',
    'cajero',
    'juez'
  );

  // ==========================================
  // CARRERA ACTIVA
  // ==========================================

  const r = races.find(
    x => Number(x.id) === Number(selected)
  );

  const registrationOpen =
    r?.status === 'abierta';

  const money = (n: number) =>
    new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN'
    }).format((Number(n) || 0) / 100);

  // ==========================================
  // CARGAR CARRERAS
  // ==========================================

  async function load() {

    const request = ++racesRequest.current;

    setLoadingRaces(true);

    try {

      const result = await api('races');

      if (request !== racesRequest.current) {
        return;
      }

      const list = Array.isArray(result)
        ? result
        : [];

      R(list);

      I(previous => {

        const exists = list.some(
          (x: any) =>
            Number(x.id) === Number(previous)
        );

        return exists
          ? previous
          : Number(list[0]?.id || 0);

      });

    } finally {

      if (request === racesRequest.current) {
        setLoadingRaces(false);
      }

    }

  }

  // ==========================================
  // LIMPIAR MENSAJES
  // ==========================================

  function clearMessages() {

    M('');
    setIsError(false);
    setRegistrationError('');
    setRegistrationNotice('');
    setDetailsError('');

  }

  // ==========================================
  // SELECCIONAR CARRERA
  // ==========================================

  function selectRace(id: number) {

    if (
      busy ||
      operationLock.current ||
      Number(id) === Number(selected)
    ) {
      return;
    }

    detailsRequest.current++;

    E([]);
    P([]);
    A([]);
    S([]);

    I(Number(id));

    setSearch('');
    setAttendanceFilter('todos');

    clearMessages();

    closeDeleteModal();
    closeDeleteRaceModal();

  }

  // ==========================================
  // CARGAR INFORMACIÓN DE LA CARRERA
  // ==========================================

  async function details(
    raceId = selected,
    currentPage = page
  ) {

    const request = ++detailsRequest.current;

    setDetailsError('');

    if (!raceId) {

      E([]);
      P([]);
      A([]);
      S([]);

      setLoadingDetails(false);

      return;

    }

    setLoadingDetails(true);

    const needsEntries =
      canViewEntries &&
      [
        'Inscripciones',
        'Asistencia',
        'Caja'
      ].includes(currentPage);

    const needsStaff =
      admin && currentPage === 'Personal';

    const needsPayments =
      canFinancial && currentPage === 'Caja';

    try {

      const [
        entryResult,
        staffResult,
        assignedResult,
        paymentResult
      ] = await Promise.all([

        needsEntries
          ? api(`races/${raceId}/entries`)
          : Promise.resolve([]),

        needsStaff
          ? api('staff')
          : Promise.resolve([]),

        needsStaff
          ? api(`races/${raceId}/staff`)
          : Promise.resolve([]),

        needsPayments
          ? api(`races/${raceId}/payments`)
          : Promise.resolve([])

      ]);

      if (request !== detailsRequest.current) {
        return;
      }

      E(
        Array.isArray(entryResult)
          ? entryResult
          : []
      );

      S(
        Array.isArray(staffResult)
          ? staffResult.filter(
              (x: any) => [
                'recepcion',
                'cajero',
                'juez'
              ].includes(x.role)
            )
          : []
      );

      // El backend devuelve id, no uid.

      A(
        Array.isArray(assignedResult)
          ? assignedResult.filter(
              (x: any) => [
                'recepcion',
                'cajero',
                'juez'
              ].includes(x.role)
            )
          : []
      );

      P(
        Array.isArray(paymentResult)
          ? paymentResult
          : []
      );

    } catch (e: any) {

      if (request === detailsRequest.current) {

        setDetailsError(
          e.message ||
          'No se pudo cargar la información de la carrera.'
        );

      }

    } finally {

      if (request === detailsRequest.current) {
        setLoadingDetails(false);
      }

    }

  }

  // ==========================================
  // EJECUTAR OPERACIONES
  // ==========================================

  async function run(
    fn: () => Promise<any>,
    successMessage = 'Operación completada',
    registration = false
  ) {

    if (operationLock.current) {
      return false;
    }

    operationLock.current = true;

    B(true);
    M('');
    setIsError(false);

    if (registration) {

      setRegistrationError('');
      setRegistrationNotice('');

    }

    try {

      const result = await fn();

      const message =
        result?.message ||
        successMessage;

      if (registration) {

        setRegistrationNotice(message);

      } else {

        M(message);

      }

      return true;

    } catch (e: any) {

      const message =
        e.message ||
        'No se pudo completar la operación.';

      if (registration) {

        setRegistrationError(message);

      } else {

        setIsError(true);
        M(message);

      }

      return false;

    } finally {

      operationLock.current = false;

      B(false);

    }

  }

  // ==========================================
  // PERMISOS DE ELIMINACIÓN
  // ==========================================

  function canDeleteRunner(runner: any) {

    if (
      busy ||
      !admin ||
      loadingDetails
    ) {
      return false;
    }

    if (isSuperadmin) {
      return true;
    }

    if (Number(runner.paid || 0) > 0) {
      return false;
    }

    if (
      Number(runner.registered_laps || 0) > 0
    ) {
      return false;
    }

    if (runner.delivered) {
      return false;
    }

    if (r?.status === 'finalizada') {
      return false;
    }

    return true;

  }

  function deleteButtonTitle(runner: any) {

    if (isSuperadmin) {
      return 'Eliminar corredor';
    }

    if (Number(runner.paid || 0) > 0) {
      return 'El corredor tiene pagos registrados';
    }

    if (
      Number(runner.registered_laps || 0) > 0
    ) {
      return 'El corredor tiene vueltas registradas';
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

      const result = await api(
        `entries/${id}`,
        'DELETE'
      );

      E(previous =>
        previous.filter(
          x => Number(x.id) !== Number(id)
        )
      );

      await details();

      return result;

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

    if (Number(selectedRunner.paid || 0) > 0) {

      description +=
        ` Atención: este corredor tiene ${money(
          selectedRunner.paid
        )} en pagos registrados. La eliminación está sujeta a las validaciones del servidor y no implica una devolución automática.`;

    }

    if (
      Number(
        selectedRunner.registered_laps || 0
      ) > 0
    ) {

      description +=
        ' El corredor tiene vueltas registradas.';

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

    clearMessages();

  }

  function closeEditRace() {

    setEditingRace(null);

    clearMessages();

  }

  async function saveRaceChanges(
    e: React.FormEvent<HTMLFormElement>
  ) {

    e.preventDefault();

    if (!editingRace || busy || !admin) {
      return;
    }

    const formData =
      new FormData(e.currentTarget);

    const data =
      Object.fromEntries(formData.entries());

    if (!data.date && !editingRace.date) {
      delete data.date;
    }

    await run(async () => {

      const result = await api(
        `races/${editingRace.id}`,
        'PATCH',
        await preparePoster(data)
      );

      setEditingRace(null);

      try {

        await load();

      } catch {

        setDetailsError(
          'La carrera fue actualizada, pero no se pudo recargar la información.'
        );

      }

      return result;

    }, 'Carrera actualizada correctamente');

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

    if (!admin || busy) return;

    const success = await run(async () => {

      const result = await api(
        `races/${id}`,
        'DELETE'
      );

      try {

        await load();

      } catch {

        setDetailsError(
          'La carrera fue eliminada, pero no se pudo actualizar el listado.'
        );

      }

      return result;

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
  // VALIDAR INSCRIPCIÓN
  // ==========================================

  function validateRegistration(
    data: Record<string, FormDataEntryValue>
  ) {

    if (!canRegister) {

      throw Error(
        'No tienes permiso para registrar corredores.'
      );

    }

    if (!r || !registrationOpen) {

      throw Error(
        'Las inscripciones de esta carrera están cerradas.'
      );

    }

    const name = String(
      data.name ?? ''
    ).trim();

    const bib = String(
      data.bib ?? ''
    ).trim();

    const matricula = String(
      data.matricula ?? ''
    ).trim();

    const sponsor = String(
      data.sponsor || 'Sin patrocinador'
    ).trim();

    if (!name || name.length > 120) {

      throw Error(
        'Ingresa un nombre válido para el corredor.'
      );

    }

    if (!bib || bib.length > 30) {

      throw Error(
        'Ingresa un número de dorsal válido.'
      );

    }

    if (!matricula || matricula.length > 40) {

      throw Error(
        'Ingresa una matrícula o identificador válido.'
      );

    }

    if (!sponsor || sponsor.length > 120) {

      throw Error(
        'El patrocinador no es válido.'
      );

    }

    const duplicateBib = entries.find(
      x => String(x.bib) === bib
    );

    if (duplicateBib) {

      throw Error(
        `El dorsal ${bib} ya está asignado a ${duplicateBib.name}.`
      );

    }

    const duplicateMatricula = entries.find(
      x => String(x.matricula) === matricula
    );

    if (duplicateMatricula) {

      throw Error(
        `La matrícula ${matricula} ya está registrada en esta carrera.`
      );

    }

    return {
      name,
      bib,
      matricula,
      sponsor
    };

  }

  // ==========================================
  // ACTUALIZAR ASISTENCIA
  // ==========================================

  async function updateAttendance(
    runner: any,
    attendance: string
  ) {

    if (
      !canAttendance ||
      busy ||
      loadingDetails ||
      operationLock.current
    ) {
      return;
    }

    if (![
      'pendiente',
      'presente',
      'ausente'
    ].includes(attendance)) {
      return;
    }

    await run(async () => {

      const result = await api(
        `entries/${runner.id}/attendance`,
        'PATCH',
        { attendance }
      );

      E(previous =>
        previous.map(x =>
          Number(x.id) === Number(runner.id)
            ? {
                ...x,
                attendance,
                receptor: user.name
              }
            : x
        )
      );

      await details();

      return result;

    }, `Asistencia de ${runner.name} actualizada correctamente`);

  }

  // ==========================================
  // ENTREGAR DORSAL - CORREGIDO
  // ==========================================

  async function deliverBib(runner: any) {

    if (
      !canAttendance ||
      busy ||
      loadingDetails ||
      operationLock.current ||
      !r
    ) {
      return;
    }

    await run(async () => {

      if (runner.delivered) {

        throw Error(
          'Este corredor ya recibió su dorsal.'
        );

      }

      if (runner.attendance !== 'presente') {

        throw Error(
          'Confirma primero la asistencia del corredor.'
        );

      }

      const paid = Number(runner.paid || 0);

      const fee = Number(r.fee || 0);

      if (paid < fee) {

        throw Error(
          `El corredor tiene un adeudo pendiente de ${money(fee - paid)}.`
        );

      }

      // Registrar entrega en el servidor.

      const result = await api(
        `entries/${runner.id}/bib`,
        'POST',
        {}
      );

      // Actualizar inmediatamente el corredor
      // después de recibir la confirmación del servidor.

      E(previous =>
        previous.map(x =>
          Number(x.id) === Number(runner.id)
            ? {
                ...x,
                delivered: 1
              }
            : x
        )
      );

      // Consultar nuevamente los datos oficiales.

      await details();

      return result;

    }, `Dorsal ${runner.bib} entregado correctamente a ${runner.name}.`);

  }

  // ==========================================
  // EFECTOS
  // ==========================================

  useEffect(() => {

    clearMessages();

    load().catch(e => {

      setIsError(true);

      M(
        e.message ||
        'No se pudieron cargar las carreras.'
      );

    });

    return () => {
      racesRequest.current++;
    };

  }, [page, user.id, role]);

  useEffect(() => {

    closeDeleteModal();

    E([]);
    P([]);
    A([]);
    S([]);

    setSearch('');
    setAttendanceFilter('todos');

    details(selected, page);

    return () => {
      detailsRequest.current++;
    };

  }, [selected, page, user.id, role]);

  useEffect(() => {

    if (page !== 'Carreras') {
      setEditingRace(null);
    }

    closeDeleteModal();
    closeDeleteRaceModal();

  }, [page]);

  useEffect(() => {

    const dialog = editDialog.current;

    if (
      !editingRace ||
      !dialog ||
      page !== 'Carreras'
    ) {
      return;
    }

    const previous =
      document.activeElement as HTMLElement | null;

    if (!dialog.open) {
      dialog.showModal();
    }

    return () => {

      if (dialog.open) {
        dialog.close();
      }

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

    if (busy || operationLock.current) {
      return;
    }

    const f = e.currentTarget;

    const d = Object.fromEntries(
      new FormData(f)
    );

    const isRegistration =
      /^races\/\d+\/entries$/.test(path);

    const isPayment =
      /^entries\/\d+\/payments$/.test(path);

    const isStaff =
      /^races\/\d+\/staff$/.test(path);

    run(async () => {

      let payload: any = d;

      if (path === 'races') {

        if (!admin) {

          throw Error(
            'No tienes permiso para crear carreras.'
          );

        }

        payload = await preparePoster(d);

      }

      if (isRegistration) {

        payload = validateRegistration(d);

      }

      if (isPayment) {

        if (!canCollect) {

          throw Error(
            'No tienes permiso para registrar pagos.'
          );

        }

        const amount = Number(d.amount);

        if (!Number.isFinite(amount) || amount <= 0) {

          throw Error(
            'Ingresa un importe válido.'
          );

        }

        if (![
          'efectivo',
          'transferencia',
          'tarjeta'
        ].includes(String(d.method))) {

          throw Error(
            'Selecciona un método de pago válido.'
          );

        }

      }

      // ======================================
      // ASIGNACIÓN DE PERSONAL - CORREGIDO
      // ======================================

      if (isStaff) {

        if (!admin) {

          throw Error(
            'No tienes permiso para asignar personal.'
          );

        }

        const uid = Number(d.uid);

        if (!Number.isSafeInteger(uid) || uid <= 0) {

          throw Error(
            'Selecciona un responsable.'
          );

        }

        // El identificador del usuario asignado
        // es id, no uid.

        if (assigned.some(
          x => Number(x.id) === uid
        )) {

          throw Error(
            'Este usuario ya está asignado a la carrera.'
          );

        }

        const availableUser = staff.find(
          x => Number(x.id) === uid
        );

        if (!availableUser) {

          throw Error(
            'El usuario seleccionado no está disponible.'
          );

        }

        payload = {
          uid
        };

      }

      const result = await api(
        path,
        'POST',
        payload
      );

      f.reset();

      if (path === 'races') {

        try {

          await load();

        } catch {

          setDetailsError(
            'La carrera fue creada, pero no se pudo actualizar el listado.'
          );

        }

      } else {

        await details();

      }

      return result;

    },

      isRegistration
        ? 'Corredor registrado correctamente'
        : isPayment
          ? 'Pago registrado correctamente'
          : isStaff
            ? 'Personal asignado correctamente'
            : 'Carrera creada correctamente',

      isRegistration

    );

  };

  // ==========================================
  // FILTRAR CORREDORES
  // ==========================================

  const filteredEntries = entries.filter(x => {

    const query = search.trim().toLowerCase();

    const matchesSearch =
      !query ||
      String(x.name || '').toLowerCase().includes(query) ||
      String(x.bib || '').toLowerCase().includes(query) ||
      String(x.matricula || '').toLowerCase().includes(query) ||
      String(x.sponsor || '').toLowerCase().includes(query);

    const matchesAttendance =
      attendanceFilter === 'todos' ||
      x.attendance === attendanceFilter;

    return matchesSearch && matchesAttendance;

  });

  // ==========================================
  // ESTADÍSTICAS
  // ==========================================

  const totalPresent = entries.filter(
    x => x.attendance === 'presente'
  ).length;

  const totalAbsent = entries.filter(
    x => x.attendance === 'ausente'
  ).length;

  const totalPending = entries.filter(
    x => x.attendance === 'pendiente'
  ).length;

  const totalDelivered = entries.filter(
    x => !!x.delivered
  ).length;

  const totalCollected = entries.reduce(
    (n, x) => n + Number(x.paid || 0),
    0
  );

  // ==========================================
  // INTERFAZ PRINCIPAL
  // ==========================================

  return (

    <section>

      {/* ======================================
          MODAL PARA EDITAR CARRERA
      ====================================== */}

      {page === 'Carreras' &&
        editingRace &&
        admin && (

        <dialog
          ref={editDialog}
          className="race-edit-dialog"
          aria-labelledby="race-edit-title"
          onCancel={e => {

            e.preventDefault();

            if (!busy) {
              closeEditRace();
            }

          }}
        >

          {msg && (

            <p
              role={isError ? 'alert' : 'status'}
              className={isError ? 'error' : 'notice'}
            >
              {msg}
            </p>

          )}

          <form
            key={editingRace.id}
            className="panel grid race-edit-form"
            onSubmit={saveRaceChanges}
          >

            <div className="race-edit-heading">

              <div>

                <span className="eyebrow">
                  ADMINISTRACIÓN DE COMPETENCIAS
                </span>

                <h2 id="race-edit-title">
                  Editar carrera
                </h2>

                <p>
                  Modifica los datos del evento seleccionado.
                </p>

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

              <input
                name="name"
                defaultValue={editingRace.name || ''}
                maxLength={120}
                required
              />

            </label>

            <label>

              Fecha

              <input
                name="date"
                type="date"
                defaultValue={editingRace.date || ''}
                required={!!editingRace.date}
              />

            </label>

            <label>

              Lugar

              <input
                name="place"
                defaultValue={editingRace.place || ''}
                maxLength={160}
                required
              />

            </label>

            <label>

              Cuota de inscripción (MXN)

              <input
                name="fee"
                type="number"
                min="0"
                max="1000000"
                step="0.01"
                defaultValue={
                  (
                    Number(editingRace.fee || 0) / 100
                  ).toFixed(2)
                }
                required
              />

            </label>

            <label>

              Número de vueltas

              <input
                name="laps"
                type="number"
                min="1"
                max="100"
                defaultValue={editingRace.laps || 1}
                required
              />

            </label>

            <PosterField
              current={editingRace.poster || ''}
            />

            <label>

              Estado de la carrera

              <select
                name="status"
                defaultValue={
                  editingRace.status || 'abierta'
                }
              >

                {[
                  'abierta',
                  'cerrada',
                  'finalizada',
                  'cancelada'
                ].map(status => (

                  <option
                    key={status}
                    value={status}
                  >
                    {raceStatusLabels[status]}
                  </option>

                ))}

              </select>

            </label>

            <div className="race-edit-actions">

              <button
                type="button"
                className="race-edit-cancel"
                onClick={closeEditRace}
                disabled={busy}
              >
                Cancelar
              </button>

              <button
                type="submit"
                disabled={busy}
              >
                {busy
                  ? 'Guardando…'
                  : 'Guardar cambios'}
              </button>

            </div>

          </form>

        </dialog>

      )}

      {/* ======================================
          MENSAJES DEL SISTEMA
      ====================================== */}

      {msg && !editingRace && (

        <p
          role={isError ? 'alert' : 'status'}
          className={isError ? 'error' : 'notice'}
        >
          {msg}
        </p>

      )}

      {detailsError && (

        <div className="panel">

          <p role="alert" className="error">
            {detailsError}
          </p>

          <button
            type="button"
            disabled={busy || loadingDetails}
            onClick={() => details()}
          >
            Reintentar consulta
          </button>

        </div>

      )}

      {loadingRaces && races.length === 0 && (

        <p>
          Cargando carreras disponibles…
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

                  <small>
                    {raceStatusLabels[x.status] || x.status}
                  </small>

                  <h2>
                    {x.name}
                  </h2>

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

                    {admin && (

                      <button
                        type="button"
                        disabled={busy}
                        className="edit-race-btn"
                        onClick={() => openEditRace(x)}
                        title="Modificar nombre, fecha, lugar, cuota, vueltas y cartel"
                      >
                        ✎ Editar carrera
                      </button>

                    )}

                    <button
                      type="button"
                      disabled={busy}
                      className={
                        Number(selected) === Number(x.id)
                          ? 'selected-race-btn'
                          : 'select-race-btn'
                      }
                      aria-pressed={
                        Number(selected) === Number(x.id)
                      }
                      onClick={() =>
                        selectRace(Number(x.id))
                      }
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
                        onClick={() =>
                          openDeleteRaceModal(x)
                        }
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

          {/* ==================================
              CREAR NUEVA CARRERA
          ================================== */}

          {admin && (

            <form
              className="panel grid"
              onSubmit={e => form(e, 'races')}
            >

              <h2>
                Nueva carrera
              </h2>

              <label>

                Nombre

                <input
                  name="name"
                  maxLength={120}
                  required
                />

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

                <input
                  name="place"
                  maxLength={120}
                  required
                />

              </label>

              <label>

                Cuota MXN

                <input
                  name="fee"
                  type="number"
                  min="0"
                  max="1000000"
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

                {busy
                  ? 'Procesando…'
                  : 'Crear carrera'}

              </button>

            </form>

          )}

        </>

      )}

      {/* ======================================
          SELECTOR DE CARRERAS
      ====================================== */}

      {races.length > 0 && (

        <div className="panel">

          <label>

            Carrera seleccionada

            <select
              value={selected}
              disabled={busy}
              onChange={e =>
                selectRace(Number(e.target.value))
              }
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

          {r && (

            <small>

              {raceStatusLabels[r.status] || r.status}
              {' · '}
              {r.laps} vuelta(s)
              {' · '}
              {money(r.fee)}

            </small>

          )}

          <button
            type="button"
            disabled={
              busy ||
              loadingRaces ||
              loadingDetails
            }
            onClick={() =>
              run(async () => {

                await load();
                await details();

              }, 'Información actualizada')
            }
          >
            Actualizar información
          </button>

        </div>

      )}

      {/* ======================================
          SIN CARRERAS DISPONIBLES
      ====================================== */}

      {!loadingRaces && races.length === 0 && (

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

          <h2>
            No hay carreras disponibles
          </h2>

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

          {/* ==================================
              COMPETENCIA
          ================================== */}

          {page === 'Competencia' &&
            canCompetition && (

              <Timing
                key={r.id}
                race={r}
                api={api}
                user={user}
              />

            )}

          {/* ==================================
              ESTADO DE INSCRIPCIONES
          ================================== */}

          {page === 'Carreras' &&
            admin && (

              <article>

                <h2>
                  Estado de inscripciones
                </h2>

                <select
                  value={r.status}
                  disabled={busy}
                  onChange={e => {

                    const status = e.target.value;

                    run(async () => {

                      const result = await api(
                        `races/${selected}`,
                        'PATCH',
                        { status }
                      );

                      R(previous =>
                        previous.map(x =>
                          Number(x.id) === Number(selected)
                            ? {
                                ...x,
                                status
                              }
                            : x
                        )
                      );

                      return result;

                    }, 'Estado de carrera actualizado');

                  }}
                >

                  {[
                    'abierta',
                    'cerrada',
                    'finalizada',
                    'cancelada'
                  ].map(x => (

                    <option
                      key={x}
                      value={x}
                    >
                      {raceStatusLabels[x]}
                    </option>

                  ))}

                </select>

              </article>

            )}

          {/* ==================================
              PERSONAL
          ================================== */}

          {page === 'Personal' &&
            admin && (

              <>

                <form
                  key={`staff-${selected}`}
                  className="panel"
                  onSubmit={e =>
                    form(
                      e,
                      `races/${selected}/staff`
                    )
                  }
                >

                  <h2>
                    Asignar responsable
                  </h2>

                  <select
                    name="uid"
                    required
                    disabled={busy || loadingDetails}
                  >

                    <option value="">
                      Seleccionar usuario
                    </option>

                    {staff.map(x => {

                      // CORRECCIÓN:
                      // Comparar id con id.

                      const alreadyAssigned =
                        assigned.some(
                          a =>
                            Number(a.id) === Number(x.id)
                        );

                      return (

                        <option
                          key={x.id}
                          value={x.id}
                          disabled={alreadyAssigned}
                        >

                          {x.name}
                          {' · '}
                          {roleLabels[x.role] || x.role}

                          {alreadyAssigned
                            ? ' · Ya asignado'
                            : ''}

                        </option>

                      );

                    })}

                  </select>

                  <button
                    disabled={busy || loadingDetails}
                  >
                    Asignar
                  </button>

                </form>

                <article>

                  <h2>
                    Personal asignado
                  </h2>

                  {loadingDetails && (

                    <p>
                      Cargando personal…
                    </p>

                  )}

                  {!loadingDetails &&
                    !detailsError &&
                    assigned.length === 0 && (

                      <p>
                        No hay personal asignado.
                      </p>

                    )}

                  {/* CORRECCIÓN DE KEY DE REACT */}

                  {!loadingDetails &&
                    assigned.map(x => (

                      <p key={`staff-${selected}-${x.id}`}>

                        {x.name}
                        {' · '}
                        {roleLabels[x.role] || x.role}

                      </p>

                    ))}

                </article>

              </>

            )}

          {/* ==================================
              REGISTRO DE CORREDORES
          ================================== */}

          {page === 'Inscripciones' &&
            canRegister && (

              <form
                key={`registration-${selected}`}
                className="panel grid"
                onSubmit={e =>
                  form(
                    e,
                    `races/${selected}/entries`
                  )
                }
              >

                <h2>
                  Registrar corredor
                </h2>

                {!registrationOpen && (

                  <p className="notice">

                    Las inscripciones de esta carrera
                    no se encuentran abiertas.

                  </p>

                )}

                <label>

                  Nombre completo del corredor

                  <input
                    name="name"
                    maxLength={120}
                    disabled={
                      busy ||
                      !registrationOpen
                    }
                    required
                  />

                </label>

                <label>

                  Número de dorsal

                  <input
                    name="bib"
                    type="text"
                    placeholder="Ejemplo: 090"
                    autoComplete="off"
                    maxLength={30}
                    disabled={
                      busy ||
                      !registrationOpen
                    }
                    required
                  />

                </label>

                <label>

                  Matrícula o identificador

                  <input
                    name="matricula"
                    type="text"
                    maxLength={40}
                    disabled={
                      busy ||
                      !registrationOpen
                    }
                    required
                  />

                </label>

                <label>

                  Patrocinador

                  <input
                    name="sponsor"
                    list="sponsors"
                    defaultValue="Sin patrocinador"
                    maxLength={120}
                    disabled={
                      busy ||
                      !registrationOpen
                    }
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
                  type="submit"
                  disabled={
                    busy ||
                    loadingDetails ||
                    !registrationOpen
                  }
                >

                  {busy
                    ? 'Registrando…'
                    : 'Inscribir'}

                </button>

                {registrationError && (

                  <p
                    role="alert"
                    className="error"
                  >
                    {registrationError}
                  </p>

                )}

                {registrationNotice && (

                  <p
                    role="status"
                    className="notice"
                  >
                    {registrationNotice}
                  </p>

                )}

              </form>

            )}

          {/* ==================================
              ESTADÍSTICAS Y CORREDORES
          ================================== */}

          {(

            (page === 'Inscripciones' && canRegister) ||

            (page === 'Asistencia' && canAttendance) ||

            (page === 'Caja' && canFinancial)

          ) && (

            <>

              <div className="tiles">

                <article>

                  Inscritos

                  <h2>
                    {entries.length}
                  </h2>

                </article>

                <article>

                  Presentes

                  <h2>
                    {totalPresent}
                  </h2>

                </article>

                <article>

                  Ausentes

                  <h2>
                    {totalAbsent}
                  </h2>

                </article>

                <article>

                  Asistencia pendiente

                  <h2>
                    {totalPending}
                  </h2>

                </article>

                {page === 'Asistencia' && (

                  <article>

                    Dorsales entregados

                    <h2>
                      {totalDelivered}
                    </h2>

                  </article>

                )}

                {canFinancial && (

                  <article>

                    Recaudación

                    <h2>
                      {money(totalCollected)}
                    </h2>

                  </article>

                )}

              </div>

              {/* ==============================
                  BUSCADOR Y FILTROS
              ============================== */}

              <div className="panel grid">

                <label>

                  Buscar corredor

                  <input
                    type="search"
                    value={search}
                    placeholder="Nombre, dorsal o matrícula"
                    onChange={e =>
                      setSearch(e.target.value)
                    }
                  />

                </label>

                <label>

                  Filtrar asistencia

                  <select
                    value={attendanceFilter}
                    onChange={e =>
                      setAttendanceFilter(e.target.value)
                    }
                  >

                    <option value="todos">
                      Todos los corredores
                    </option>

                    <option value="presente">
                      Presentes
                    </option>

                    <option value="ausente">
                      Ausentes
                    </option>

                    <option value="pendiente">
                      Pendientes
                    </option>

                  </select>

                </label>

                <small>

                  Mostrando {filteredEntries.length}
                  {' de '}
                  {entries.length} corredores.

                </small>

              </div>

              {/* ==============================
                  TABLA DE CORREDORES
              ============================== */}

              <div className="table">

                <table>

                  <thead>

                    <tr>

                      <th>
                        Corredor / dorsal
                      </th>

                      <th>
                        Patrocinador
                      </th>

                      <th>
                        Registró
                      </th>

                      <th>
                        Asistencia / recibió
                      </th>

                      <th>
                        Pagado / adeudo
                      </th>

                      <th>
                        Acción
                      </th>

                    </tr>

                  </thead>

                  <tbody>

                    {loadingDetails && (

                      <tr>

                        <td
                          colSpan={6}
                          style={{
                            textAlign: 'center',
                            padding: '30px'
                          }}
                        >
                          Cargando información de corredores…
                        </td>

                      </tr>

                    )}

                    {!loadingDetails &&
                      !detailsError &&
                      entries.length === 0 && (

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

                    {!loadingDetails &&
                      entries.length > 0 &&
                      filteredEntries.length === 0 && (

                        <tr>

                          <td
                            colSpan={6}
                            style={{
                              textAlign: 'center',
                              padding: '30px'
                            }}
                          >

                            No se encontraron corredores
                            con los filtros seleccionados.

                          </td>

                        </tr>

                      )}

                    {!loadingDetails &&
                      filteredEntries.map(x => (

                        <tr key={`entry-${x.id}`}>

                          <td>

                            <strong>
                              {x.name}
                            </strong>

                            <small>

                              Dorsal: {x.bib}
                              {' · '}
                              {x.matricula}

                            </small>

                          </td>

                          <td>

                            {x.sponsor || 'Sin patrocinador'}

                          </td>

                          <td>

                            {x.registrar || '—'}

                          </td>

                          <td>

                            <span
                              className={
                                x.attendance === 'presente'
                                  ? 'race-status paid'
                                  : x.attendance === 'ausente'
                                    ? 'race-status pending'
                                    : 'badge'
                              }
                            >

                              {attendanceLabels[x.attendance] ||
                                'Sin información'}

                            </span>

                            <small>
                              {x.receptor || '—'}
                            </small>

                            {!!x.delivered && (

                              <small
                                style={{
                                  color: '#15803d',
                                  fontWeight: 600
                                }}
                              >
                                ✓ Dorsal entregado
                              </small>

                            )}

                          </td>

                          <td>

                            {money(x.paid)}
                            {' / '}

                            {money(
                              Math.max(
                                0,
                                Number(r.fee) -
                                Number(x.paid || 0)
                              )
                            )}

                          </td>

                          <td>

                            {/* ==================
                                ELIMINAR CORREDOR
                            ================== */}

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

                            {/* ==================
                                CONTROL DE ASISTENCIA
                            ================== */}

                            {page === 'Asistencia' &&
                              canAttendance && (

                                <select
                                  aria-label={`Asistencia de ${x.name}`}
                                  disabled={
                                    busy ||
                                    loadingDetails
                                  }
                                  value={x.attendance}
                                  onChange={e =>
                                    updateAttendance(
                                      x,
                                      e.target.value
                                    )
                                  }
                                >

                                  {[
                                    'pendiente',
                                    'presente',
                                    'ausente'
                                  ].map(v => (

                                    <option
                                      key={v}
                                      value={v}
                                    >
                                      {attendanceLabels[v]}
                                    </option>

                                  ))}

                                </select>

                              )}

                            {/* ==================
                                ENTREGA DE DORSAL
                            ================== */}

                            {page === 'Asistencia' &&
                              canAttendance && (

                                <>

                                  <button
                                    type="button"
                                    disabled={
                                      busy ||
                                      loadingDetails ||
                                      !!x.delivered ||
                                      x.attendance !== 'presente' ||
                                      Number(x.paid || 0) < Number(r.fee)
                                    }
                                    title={
                                      x.delivered
                                        ? 'Dorsal entregado'
                                        : x.attendance !== 'presente'
                                          ? 'Confirma primero la asistencia'
                                          : Number(x.paid || 0) < Number(r.fee)
                                            ? 'El corredor tiene un adeudo'
                                            : 'Entregar dorsal'
                                    }
                                    onClick={() =>
                                      deliverBib(x)
                                    }
                                    style={
                                      x.delivered
                                        ? {
                                            backgroundColor: '#15803d',
                                            color: '#ffffff',
                                            opacity: 1,
                                            cursor: 'default'
                                          }
                                        : undefined
                                    }
                                  >

                                    {x.delivered
                                      ? '✓ Entregado'
                                      : 'Entregar dorsal'}

                                  </button>

                                  {!x.delivered &&
                                    x.attendance !== 'presente' && (

                                      <small>
                                        Requiere confirmar asistencia.
                                      </small>

                                    )}

                                  {!x.delivered &&
                                    x.attendance === 'presente' &&
                                    Number(x.paid || 0) < Number(r.fee) && (

                                      <small>

                                        Pago pendiente:
                                        {' '}
                                        {money(
                                          Number(r.fee) -
                                          Number(x.paid || 0)
                                        )}

                                      </small>

                                    )}

                                </>

                              )}

                            {/* ==================
                                CAJA Y COBROS
                            ================== */}

                            {page === 'Caja' &&
                              canCollect && (

                                <>

                                  {Number(r.fee) === 0 ? (

                                    <span className="race-status free">
                                      Inscripción gratuita
                                    </span>

                                  ) : Number(x.paid || 0) >= Number(r.fee) ? (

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
                                          (
                                            Number(r.fee) -
                                            Number(x.paid || 0)
                                          ) / 100
                                        }
                                        defaultValue={
                                          (
                                            Number(r.fee) -
                                            Number(x.paid || 0)
                                          ) / 100
                                        }
                                        disabled={busy}
                                        required
                                      />

                                      <select
                                        name="method"
                                        aria-label="Método de pago"
                                        disabled={busy}
                                      >

                                        <option value="efectivo">
                                          Efectivo
                                        </option>

                                        <option value="transferencia">
                                          Transferencia
                                        </option>

                                        <option value="tarjeta">
                                          Tarjeta
                                        </option>

                                      </select>

                                      <button
                                        type="submit"
                                        disabled={busy}
                                      >

                                        {busy
                                          ? 'Procesando…'
                                          : 'Cobrar'}

                                      </button>

                                    </form>

                                  )}

                                </>

                              )}

                            {/* ==================
                                CONSULTA FINANCIERA
                                DEL ORGANIZADOR
                            ================== */}

                            {page === 'Caja' &&
                              canFinancial &&
                              !canCollect && (

                                <span
                                  className={
                                    Number(r.fee) === 0
                                      ? 'race-status free'
                                      : Number(x.paid || 0) >= Number(r.fee)
                                        ? 'race-status paid'
                                        : 'race-status pending'
                                  }
                                >

                                  {Number(r.fee) === 0
                                    ? 'Inscripción gratuita'
                                    : Number(x.paid || 0) >= Number(r.fee)
                                      ? 'Pago completado'
                                      : 'Pago pendiente'}

                                </span>

                              )}

                            {/* ==================
                                RECEPCIÓN:
                                CONSULTA DE INSCRIPCIÓN
                            ================== */}

                            {page === 'Inscripciones' &&
                              canRegister &&
                              !admin && (

                                <span className="badge">
                                  Registrado
                                </span>

                              )}

                          </td>

                        </tr>

                      ))}

                  </tbody>

                </table>

              </div>

            </>

          )}

          {/* ==================================
              HISTORIAL DE COBROS
          ================================== */}

          {page === 'Caja' &&
            canFinancial && (

              <article>

                <h2>
                  Historial de cobros
                </h2>

                {loadingDetails && (

                  <p>
                    Cargando historial de pagos…
                  </p>

                )}

                {!loadingDetails &&
                  !detailsError &&
                  payments.length === 0 && (

                    <p>
                      Todavía no hay cobros registrados.
                    </p>

                  )}

                {!loadingDetails &&
                  payments.map(x => (

                    <p key={`payment-${x.id}`}>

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

      {/* ======================================
          MODAL DE ELIMINACIÓN DE CORREDOR
      ====================================== */}

      {confirmDelete &&
        selectedRunner &&
        admin && (

          <ConfirmDialog

            title="¿Eliminar corredor?"

            description={
              getDeleteDescription()
            }

            context={
              `${selectedRunner.name} · Dorsal ${selectedRunner.bib}`
            }

            confirmLabel="Eliminar corredor"

            danger={true}

            onCancel={closeDeleteModal}

            onConfirm={() => {

              if (
                !canDeleteRunner(selectedRunner)
              ) {
                return;
              }

              const id = selectedRunner.id;

              closeDeleteModal();

              deleteRunner(id);

            }}

          />

        )}

      {/* ======================================
          MODAL DE ELIMINACIÓN DE CARRERA
      ====================================== */}

      {confirmDeleteRace &&
        selectedRaceForDelete &&
        admin && (

          <ConfirmDialog

            title="¿Eliminar carrera?"

            description={
              getDeleteRaceDescription()
            }

            context={
              selectedRaceForDelete.name
            }

            confirmLabel="Eliminar carrera"

            danger={true}

            onCancel={closeDeleteRaceModal}

            onConfirm={() => {

              if (busy) return;

              deleteRace(
                selectedRaceForDelete.id
              );

            }}

          />

        )}

    </section>

  );

}