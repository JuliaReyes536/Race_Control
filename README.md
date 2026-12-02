# UTXJ Race Control Professional

**Manual de instalación, configuración y uso**

UTXJ Race Control Professional es una aplicación web para gestionar carreras deportivas, participantes, personal, asistencia, dorsales, cobros y cronometraje.

> Consulta también el manual visual en [`README_UTXJ_Race_Control_Professional.html`](README_UTXJ_Race_Control_Professional.html). Ábrelo con un navegador para ver el índice, los estilos y las secciones adaptables.

## Tecnologías

- **Frontend:** React, TypeScript y Vite.
- **Backend:** Node.js y Express.
- **Base de datos:** SQLite mediante `node:sqlite`.

## Requisitos

- Node.js 24.x recomendado para el entorno actual.
- npm.
- Visual Studio Code (recomendado).
- Navegador moderno.

Comprueba las versiones:

```bash
node -v
npm -v
```

## Instalación

1. Descomprime el ZIP del proyecto.
2. Abre en Visual Studio Code la carpeta raíz, donde está el `package.json` principal.
3. Abre una terminal en esa carpeta.
4. Instala las dependencias:

```bash
npm install
```

Si existe un `package-lock.json` válido y actualizado, también puedes usar `npm ci`. Si no existe, utiliza `npm install`.

## Cómo iniciar la aplicación

Abre **dos terminales** en la carpeta raíz del proyecto.

**Terminal 1 — Backend:**

```bash
npm run dev:backend
```

El servidor debe mostrar:

```text
Backend listo: http://localhost:3001
```

**Terminal 2 — Frontend:**

```bash
npm run dev:frontend
```

Abre en el navegador:

```text
http://localhost:5173/
```

Mantén ambas terminales abiertas mientras utilizas la aplicación. El proxy de Vite debe dirigir `/api` al backend en el puerto `3001`; si cambias el puerto, revisa `frontend/vite.config.ts`.

## Primer uso

1. Abre la dirección local del frontend.
2. En una instalación nueva, completa la configuración inicial y crea la cuenta de superadministrador.
3. Inicia sesión con las credenciales que acabas de registrar.
4. Verifica que las opciones del menú correspondan a tu rol.
5. Prueba primero con carreras y participantes de prueba.

No hay credenciales predeterminadas documentadas. Utiliza la cuenta inicial creada durante la configuración o solicita acceso al administrador.

## Roles

| Rol | Responsabilidad general |
|---|---|
| `superadmin` | Administración general y usuarios. |
| `organizador` | Coordinación de carreras y personal. |
| `inscripciones` | Registro de participantes. |
| `recepcion` | Asistencia y entrega de dorsales. |
| `cajero` | Registro de cobros. |
| `juez` | Operación deportiva y cronometraje según permisos. |
| `participante` | Funciones habilitadas para su participación. |
| `observador` | Consulta autorizada. |

Los permisos efectivos se definen en las rutas del backend; esta tabla describe responsabilidades generales.

## Uso de los módulos

- **Carreras:** crea una carrera con nombre, fecha, lugar, cuota, vueltas y cartel. Selecciona la carrera para gestionar sus operaciones.
- **Personal:** asigna responsables cuando tu rol tenga autorización.
- **Inscripciones:** registra nombre, dorsal, matrícula o identificador y patrocinador.
- **Asistencia:** recepción marca al corredor como presente o ausente.
- **Dorsales:** verifica los requisitos del evento y registra la entrega.
- **Caja:** el cajero localiza al participante, captura el importe y el método de pago y confirma el cobro.
- **Competencia:** abre el cronometraje de la carrera seleccionada.

### Responsabilidades en el evento

| Actividad | Responsable |
|---|---|
| Registrar al participante | Inscripciones |
| Recibir el pago | Cajero |
| Confirmar asistencia | Recepción |
| Entregar dorsal | Recepción |
| Controlar tiempos y competencia | Juez |

## Eliminar una carrera

La interfaz puede mostrar la acción de eliminación, pero también debe existir en el backend la ruta `DELETE /api/races/:id`. Si aparece `404 Ruta no encontrada`, revisa que esa ruta esté implementada en `backend/events.js` y registrada antes del manejador final de rutas no encontradas.

Se recomienda impedir la eliminación definitiva de carreras con inscripciones, pagos, vueltas o resultados. En esos casos, cancela o archiva la carrera para conservar su historial.

## Base de datos y respaldos

La base SQLite suele encontrarse en `backend/data/race.sqlite`; confirma la ruta de tu configuración. Antes de modificar datos o el esquema:

1. Detén el backend.
2. Copia la base de datos a una ubicación segura.
3. Realiza los cambios.
4. Ejecuta pruebas y verifica los registros.

No publiques la base de datos si contiene información personal o financiera.

## Solución de problemas

| Mensaje | Qué revisar |
|---|---|
| `ECONNREFUSED 127.0.0.1:3001` | Inicia el backend con `npm run dev:backend`. |
| `ENOENT: package.json` | Ejecuta npm desde la raíz correcta del proyecto. |
| `npm ci` no encuentra lockfile | Ejecuta `npm install`. |
| `401 Inicia sesión` | Vuelve a iniciar sesión; la sesión pudo expirar. |
| `403 Acceso denegado` | Revisa el rol y los permisos del usuario. |
| `404 Ruta no encontrada` | Comprueba el endpoint y el método HTTP en el backend. |

## Seguridad antes de producción

- Utiliza HTTPS y cookies seguras.
- Configura el origen frontend permitido.
- No publiques contraseñas, tokens, cookies ni archivos `.env`.
- Restringe el acceso a datos personales.
- Mantén respaldos y prueba su restauración.
- Valida permisos en el backend, no solo ocultando botones.
- Ejecuta pruebas y compilación antes de publicar cambios.

## Comandos de referencia

```bash
npm install
npm run dev:backend
npm run dev:frontend
npm test
npm run build
```

`npm test` y `npm run build` dependen de que esos scripts estén definidos en los `package.json` de la versión instalada.

---

**UTXJ Race Control Professional** — Manual de instalación y uso.
