<div align="center">

# 🏁 UTXJ RACE CONTROL PROFESSIONAL

### Sistema integral de gestión de competencias deportivas

*Desde la inscripción hasta la premiación.*

![Version](https://img.shields.io/badge/Versión-2.0-2563EB?style=for-the-badge)
![Status](https://img.shields.io/badge/Estado-En_desarrollo-16A34A?style=for-the-badge)
![Platform](https://img.shields.io/badge/Plataforma-Web-0F172A?style=for-the-badge)
![Roles](https://img.shields.io/badge/Roles-5-F59E0B?style=for-the-badge)

---

![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![NodeJS](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-000000?style=for-the-badge&logo=express&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white)

---

[Descripción](#-descripción-del-proyecto) •
[Funcionalidades](#-funcionalidades-principales) •
[Roles](#-roles-del-sistema) •
[Instalación](#-instalación) •
[Equipo](#-equipo-de-desarrollo)

</div>

---

## 📖 Descripción del proyecto

**UTXJ Race Control Professional** es una aplicación web desarrollada para facilitar la organización, administración y seguimiento de competencias deportivas.

El sistema centraliza los procesos de inscripción, asistencia, cobros, entrega de dorsales, cronometraje, clasificación y premiación, permitiendo que cada integrante del personal tenga responsabilidades específicas.

Su objetivo es reducir errores administrativos, evitar registros duplicados y mantener un control organizado de cada evento deportivo.

> [!NOTE]
> El sistema está orientado a la gestión real de competencias deportivas. No utiliza mapas de simulación ni recorridos GPS.

---

## 🎯 Objetivos

- Centralizar la información de las competencias.
- Distribuir responsabilidades mediante cinco roles.
- Facilitar el registro y control de corredores.
- Administrar pagos, adeudos y recaudación.
- Controlar la asistencia y entrega de dorsales.
- Registrar tiempos y vueltas durante la competencia.
- Gestionar resultados, patrocinadores y premios.
- Mantener la trazabilidad de las operaciones.

---

## 📑 Índice

| Sección | Contenido |
| :--- | :--- |
| 🚀 [Funcionalidades](#-funcionalidades-principales) | Módulos disponibles |
| 👥 [Roles](#-roles-del-sistema) | Responsabilidades y permisos |
| 🔄 [Flujo de trabajo](#-flujo-de-trabajo) | Proceso completo de una carrera |
| 🏗️ [Arquitectura](#-arquitectura-del-sistema) | Organización tecnológica |
| 💻 [Tecnologías](#-tecnologías-utilizadas) | Herramientas de desarrollo |
| ⚙️ [Instalación](#-instalación) | Configuración del proyecto |
| ▶️ [Ejecución](#-ejecución-del-sistema) | Inicio de los servidores |
| 🔐 [Seguridad](#-seguridad-del-sistema) | Protección de información |
| 🛠️ [Solución de problemas](#-solución-de-problemas) | Errores frecuentes |
| 👨‍💻 [Equipo](#-equipo-de-desarrollo) | Integrantes del proyecto |

---

## 🚀 Funcionalidades principales

<table>
<tr>
<td width="50%" valign="top">

### 🏠 Panel de control

- Indicadores generales.
- Carreras disponibles.
- Corredores inscritos.
- Control de asistencia.
- Recaudación según permisos.

</td>
<td width="50%" valign="top">

### 🏁 Gestión de carreras

- Crear nuevas carreras.
- Editar información.
- Eliminar carreras bajo restricciones.
- Configurar cuotas y vueltas.
- Cargar carteles personalizados.

</td>
</tr>

<tr>
<td valign="top">

### 👥 Administración de usuarios

- Creación de cuentas.
- Asignación de roles.
- Activación y desactivación.
- Eliminación lógica de usuarios.
- Conservación del historial.

</td>
<td valign="top">

### 📋 Inscripciones

- Registro de corredores.
- Matrícula o identificador.
- Número de dorsal.
- Patrocinador.
- Validación de registros duplicados.

</td>
</tr>

<tr>
<td valign="top">

### ✅ Asistencia y dorsales

- Corredores presentes.
- Corredores ausentes.
- Asistencia pendiente.
- Validación del pago.
- Control de entrega de dorsales.

</td>
<td valign="top">

### 💰 Caja y pagos

- Registro de cobros.
- Efectivo, tarjeta y transferencia.
- Control de adeudos.
- Historial de pagos.
- Recaudación por carrera.

</td>
</tr>

<tr>
<td valign="top">

### ⏱️ Competencia

- Cronómetro independiente por carrera.
- Inicio, pausa y reanudación.
- Registro de vueltas por dorsal.
- Control de tiempos individuales.
- Clasificación de corredores.

</td>
<td valign="top">

### 🏆 Premiación

- Registro de patrocinadores.
- Configuración de premios.
- Validación de resultados.
- Identificación de ganadores.
- Control de entrega de premios.

</td>
</tr>

<tr>
<td valign="top">

### 🛡️ Auditoría

- Registro de operaciones.
- Identificación del responsable.
- Fecha de las acciones.
- Seguimiento administrativo.

</td>
<td valign="top">

### 👤 Perfil de usuario

- Consulta de información personal.
- Actualización de datos.
- Acceso según el rol.
- Cierre de sesión.

</td>
</tr>
</table>

---

## 👥 Roles del sistema

<div align="center">

![Superadmin](https://img.shields.io/badge/Superadministrador-7C3AED?style=for-the-badge)
![Organizador](https://img.shields.io/badge/Organizador-2563EB?style=for-the-badge)
![Recepcion](https://img.shields.io/badge/Recepción-0891B2?style=for-the-badge)
![Cajero](https://img.shields.io/badge/Cajero-16A34A?style=for-the-badge)
![Juez](https://img.shields.io/badge/Juez-EA580C?style=for-the-badge)

</div>

El sistema cuenta con cinco roles definitivos. Cada uno dispone de funciones específicas de acuerdo con sus responsabilidades dentro del evento.

### 👑 Superadministrador

> Identificador: `superadmin`

Responsable del control general del sistema.

- Administrar cuentas de usuarios.
- Crear, editar y eliminar carreras.
- Asignar roles y permisos.
- Activar, desactivar y eliminar usuarios.
- Asignar responsables a las competencias.
- Consultar la auditoría.
- Acceder a todos los módulos.

### 📋 Organizador

> Identificador: `organizador`

Responsable de coordinar la administración de las competencias.

- Crear y gestionar carreras.
- Configurar cuotas, vueltas y carteles.
- Asignar personal.
- Supervisar inscripciones.
- Controlar asistencia y dorsales.
- Consultar información financiera.
- Administrar patrocinadores.
- Configurar y entregar premios.

### 🪪 Recepción

> Identificador: `recepcion`

Responsable del registro y recepción de corredores.

- Registrar participantes.
- Asignar números de dorsal.
- Registrar patrocinadores de corredores.
- Confirmar asistencia.
- Consultar el estado de pago.
- Entregar dorsales.
- Consultar resultados y premiación autorizados.

### 💵 Cajero

> Identificador: `cajero`

Responsable de las operaciones financieras.

- Registrar pagos.
- Seleccionar métodos de pago.
- Consultar adeudos.
- Consultar el historial de cobros.
- Verificar la recaudación.

### ⏱️ Juez

> Identificador: `juez`

Responsable del control deportivo de la competencia.

- Iniciar el cronómetro.
- Pausar y reanudar la competencia.
- Registrar vueltas mediante el dorsal.
- Consultar tiempos individuales.
- Verificar la clasificación.
- Finalizar la competencia.
- Validar resultados para la premiación.

---

## 🔑 Matriz de permisos

| Módulo | 👑 Superadmin | 📋 Organizador | 🪪 Recepción | 💵 Cajero | ⏱️ Juez |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Inicio | ✅ | ✅ | ✅ | ✅ | ✅ |
| Carreras | ✏️ | ✏️ | 👁️ | 👁️ | 👁️ |
| Personal | ✅ | ✅ | ❌ | ❌ | ❌ |
| Inscripciones | ✏️ | ✏️ | ✏️ | ❌ | ❌ |
| Asistencia | ✏️ | ✏️ | ✏️ | ❌ | ❌ |
| Entrega de dorsales | ✅ | ✅ | ✅ | ❌ | ❌ |
| Caja | ✏️ | 👁️ | ❌ | ✏️ | ❌ |
| Competencia | ✏️ | 👁️ | 👁️ | ❌ | ✏️ |
| Premiación | ✏️ | ✏️ | 👁️ | ❌ | Validación |
| Usuarios | ✅ | ❌ | ❌ | ❌ | ❌ |
| Auditoría | ✅ | ❌ | ❌ | ❌ | ❌ |
| Mi perfil | ✅ | ✅ | ✅ | ✅ | ✅ |

**Simbología:**

- ✅ Acceso autorizado.
- ✏️ Administración u operación.
- 👁️ Acceso de consulta.
- ❌ Sin acceso al módulo.

> [!IMPORTANT]
> Recepción, Cajero y Juez únicamente pueden operar sobre las carreras que tengan asignadas. Los permisos se validan desde el backend.

---

## 🔄 Flujo de trabajo

El sistema permite gestionar una competencia desde su creación hasta la entrega de premios.

```mermaid
flowchart TD
    A["👑 Superadministrador"] --> B["Crear usuarios y asignar roles"]
    B --> C["📋 Organizador"]
    C --> D["Crear y configurar carrera"]
    D --> E["Asignar personal"]
    E --> F["🪪 Recepción"]
    F --> G["Registrar corredores"]
    G --> H["💵 Caja: registrar pago"]
    H --> I["Confirmar asistencia"]
    I --> J{"¿Pago completo y presente?"}
    J -->|No| K["Resolver requisitos pendientes"]
    K --> J
    J -->|Sí| L["Entregar dorsal"]
    L --> M["⏱️ Juez"]
    M --> N["Iniciar competencia"]
    N --> O["Registrar vueltas y tiempos"]
    O --> P["Finalizar competencia"]
    P --> Q["Validar resultados"]
    Q --> R["🏆 Organizador: entregar premios"]
    R --> S["Evento concluido"]

    style A fill:#7C3AED,color:#fff,stroke:#7C3AED
    style C fill:#2563EB,color:#fff,stroke:#2563EB
    style F fill:#0891B2,color:#fff,stroke:#0891B2
    style H fill:#16A34A,color:#fff,stroke:#16A34A
    style M fill:#EA580C,color:#fff,stroke:#EA580C
    style J fill:#F59E0B,color:#111,stroke:#F59E0B
    style S fill:#15803D,color:#fff,stroke:#15803D
```

---

## 🎫 Proceso de entrega de dorsales

```mermaid
flowchart TD
    A["Corredor registrado"] --> B{"¿Asistencia confirmada?"}
    B -->|No| C["Confirmar asistencia"]
    C --> B
    B -->|Sí| D{"¿Cuota cubierta?"}
    D -->|No| E["Completar pago en caja"]
    E --> D
    D -->|Sí| F{"¿Dorsal entregado anteriormente?"}
    F -->|Sí| G["Impedir entrega duplicada"]
    F -->|No| H["Registrar entrega"]
    H --> I["Dorsal entregado correctamente"]

    style I fill:#16A34A,color:#fff
    style G fill:#DC2626,color:#fff
    style B fill:#F59E0B,color:#111
    style D fill:#F59E0B,color:#111
    style F fill:#F59E0B,color:#111
```

> [!TIP]
> Para entregar un dorsal, el corredor debe estar presente, haber cubierto su cuota de inscripción y no tener una entrega registrada anteriormente.

---

## ⏱️ Control de competencia

El cronómetro permite administrar los tiempos de manera independiente para cada carrera.

```mermaid
stateDiagram-v2
    [*] --> Preparada
    Preparada --> EnCurso: Iniciar
    EnCurso --> Pausada: Pausar
    Pausada --> EnCurso: Reanudar
    EnCurso --> Finalizada: Finalizar
    Pausada --> Finalizada: Finalizar
    Finalizada --> ResultadosValidados: Validar resultados
    ResultadosValidados --> Premiacion: Entregar premios
    Premiacion --> [*]
```

### Validaciones deportivas

- El cronómetro debe estar en funcionamiento para registrar vueltas.
- El dorsal debe pertenecer a la carrera seleccionada.
- El corredor debe estar marcado como presente.
- No se permite superar el número de vueltas establecido.
- Se controlan los registros de vueltas duplicados.
- La clasificación considera las vueltas y los tiempos registrados.
- Los resultados deben validarse antes de entregar premios.

---

## 🏗️ Arquitectura del sistema

```mermaid
flowchart LR
    U["👤 Usuario"] --> F["Frontend<br/>React + TypeScript"]
    F <-->|HTTP / JSON| P["Proxy Vite"]
    P <-->|API REST| B["Backend<br/>Node.js + Express"]
    B --> S["Autenticación y permisos"]
    B --> M["Módulos de gestión"]
    S --> D[("SQLite")]
    M --> D

    style U fill:#475569,color:#fff
    style F fill:#2563EB,color:#fff
    style P fill:#7C3AED,color:#fff
    style B fill:#16A34A,color:#fff
    style S fill:#EA580C,color:#fff
    style M fill:#0891B2,color:#fff
    style D fill:#003B57,color:#fff
```

### Frontend

Responsable de mostrar las interfaces, formularios, tablas, indicadores y módulos disponibles según el rol del usuario.

### Backend

Responsable de procesar las solicitudes, validar permisos, ejecutar operaciones y controlar las reglas del sistema.

### Base de datos

SQLite conserva la información de usuarios, carreras, inscripciones, pagos, asistencia, vueltas, premios y auditoría.

---

## 💻 Tecnologías utilizadas

| Tecnología | Implementación |
| :--- | :--- |
| ![React](https://img.shields.io/badge/React-20232A?logo=react&logoColor=61DAFB) | Interfaces de usuario |
| ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white) | Desarrollo frontend tipado |
| ![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white) | Servidor de desarrollo y compilación |
| ![CSS](https://img.shields.io/badge/CSS-1572B6?logo=css&logoColor=white) | Diseño y estilos visuales |
| ![NodeJS](https://img.shields.io/badge/Node.js-339933?logo=nodedotjs&logoColor=white) | Entorno de ejecución |
| ![Express](https://img.shields.io/badge/Express-000000?logo=express&logoColor=white) | API REST |
| ![SQLite](https://img.shields.io/badge/SQLite-003B57?logo=sqlite&logoColor=white) | Persistencia de información |
| ![Git](https://img.shields.io/badge/Git-F05032?logo=git&logoColor=white) | Control de versiones |
| ![GitHub](https://img.shields.io/badge/GitHub-181717?logo=github&logoColor=white) | Repositorio del proyecto |
| ![VSCode](https://img.shields.io/badge/VS_Code-007ACC?logo=visualstudiocode&logoColor=white) | Entorno de desarrollo |

---

## 📂 Estructura principal del proyecto

```text
UTXJ_Race_Control_Professional/
│
├── backend/
│   ├── data/
│   ├── server.js
│   ├── events.js
│   ├── dashboard.js
│   └── awards.js
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── main.tsx
│   │   ├── Events.tsx
│   │   ├── Dashboard.tsx
│   │   ├── Timing.tsx
│   │   ├── Awards.tsx
│   │   ├── ConfirmDialog.tsx
│   │   └── style.css
│   │
│   ├── vite.config.ts
│   └── package.json
│
├── .gitignore
├── package.json
├── README.md
└── README_UTXJ_Race_Control_Professional.html
```

---

## 📋 Requisitos del sistema

Antes de instalar el proyecto, verifica que tengas las siguientes herramientas:

| Requisito | Versión o descripción |
| :--- | :--- |
| Node.js | 24.x recomendado |
| npm | Compatible con Node.js |
| Git | Versión estable |
| Visual Studio Code | Recomendado |
| Navegador | Chrome, Edge o Firefox |
| Sistema operativo | Windows o Linux compatible |

Comprueba las versiones instaladas:

```bash
node -v
npm -v
git --version
```

---

## ⚙️ Instalación

### 1. Clonar el repositorio

```bash
git clone https://github.com/JuliaReyes536/Race_Control.git
```

### 2. Entrar a la carpeta

```bash
cd Race_Control
```

### 3. Abrir el proyecto en Visual Studio Code

```bash
code .
```

### 4. Instalar dependencias

```bash
npm install
```

Si existe un archivo `package-lock.json` válido y actualizado:

```bash
npm ci
```

> [!NOTE]
> También puedes descargar el proyecto como archivo ZIP, descomprimirlo y ejecutar los comandos desde la carpeta donde se encuentra el `package.json` principal.

---

## ▶️ Ejecución del sistema

Para utilizar la aplicación es necesario iniciar el backend y el frontend.

### Terminal 1 — Backend

```bash
npm run dev:backend
```

Dirección del servidor:

```text
http://localhost:3001
```

### Terminal 2 — Frontend

```bash
npm run dev:frontend
```

Dirección de la aplicación:

```text
http://localhost:5173
```

<div align="center">

[![Abrir aplicación](https://img.shields.io/badge/ABRIR_APLICACIÓN-localhost:5173-16A34A?style=for-the-badge&logo=googlechrome&logoColor=white)](http://localhost:5173)

</div>

> [!IMPORTANT]
> Mantén ambas terminales abiertas mientras utilizas el sistema. El botón anterior funciona únicamente cuando el proyecto se está ejecutando en tu computadora.

---

## 🔧 Configuración inicial

En una instalación nueva:

1. Inicia el backend y el frontend.
2. Abre la aplicación en el navegador.
3. Completa la configuración inicial.
4. Crea la cuenta de superadministrador.
5. Inicia sesión.
6. Registra las cuentas del personal.
7. Asigna los roles correspondientes.
8. Crea una carrera de prueba.
9. Asigna los responsables.
10. Verifica el funcionamiento de los módulos.

> [!WARNING]
> No existen credenciales predeterminadas documentadas. Utiliza la cuenta creada durante la configuración inicial.

---

## 🗃️ Base de datos

El sistema utiliza SQLite mediante el módulo `node:sqlite`.

La base de datos permite conservar información incluso después de reiniciar la aplicación.

### Entidades principales

```mermaid
erDiagram
    USERS ||--o{ STAFF : asignacion
    RACES ||--o{ STAFF : tiene
    RACES ||--o{ ENTRIES : registra
    ENTRIES ||--o{ PAYMENTS : recibe
    ENTRIES ||--o{ LAP_MARKS : completa
    ENTRIES ||--o| BIB_DELIVERY : recibe
    RACES ||--o| CLOCKS : controla
    RACES ||--o{ AWARDS : configura
    AWARDS ||--o| AWARD_RESULTS : asigna
```

### Respaldos

Antes de realizar modificaciones importantes:

1. Detén el backend.
2. Localiza la base de datos dentro de `backend/data/`.
3. Copia los archivos de la base de datos a una ubicación segura.
4. Realiza los cambios necesarios.
5. Inicia nuevamente la aplicación.
6. Comprueba la integridad de los registros.

> [!CAUTION]
> No elimines la base de datos para solucionar errores sin realizar previamente un respaldo. Tampoco publiques bases de datos con información personal o financiera.

---

## 🔐 Seguridad del sistema

El proyecto contempla mecanismos de protección para controlar el acceso y conservar la integridad de la información.

| Mecanismo | Finalidad |
| :--- | :--- |
| Autenticación | Identificar a los usuarios |
| Contraseñas protegidas | Evitar almacenar contraseñas directamente |
| Control de roles | Restringir operaciones |
| Sesiones | Mantener el acceso autenticado |
| Validaciones del servidor | Impedir operaciones incorrectas |
| Consultas parametrizadas | Reducir riesgos de inyección SQL |
| Auditoría | Identificar operaciones y responsables |
| Eliminación lógica | Conservar el historial de usuarios eliminados |
| Transacciones | Proteger operaciones críticas |

### Eliminación de usuarios

La eliminación de una cuenta debe impedir que el usuario vuelva a acceder al sistema, cerrar sus sesiones y conservar los registros históricos asociados.

El sistema también contempla restricciones para evitar que un superadministrador elimine su propia cuenta o deje la aplicación sin un administrador activo.

### Recomendaciones para producción

- Utilizar HTTPS.
- Configurar cookies seguras.
- Restringir los orígenes permitidos.
- Proteger archivos de configuración.
- Realizar respaldos periódicos.
- Verificar los permisos desde el servidor.
- Ejecutar pruebas antes de publicar cambios.

---

## 🛠️ Solución de problemas

<details>
<summary><b>🔴 Error ECONNREFUSED 127.0.0.1:3001</b></summary>

El backend no está disponible.

Ejecuta:

```bash
npm run dev:backend
```

Comprueba que el puerto 3001 esté disponible.

</details>

<details>
<summary><b>🔴 Error ENOENT: package.json</b></summary>

La terminal se encuentra en una carpeta incorrecta.

Ubícate en la raíz del proyecto y ejecuta:

```bash
npm install
```

</details>

<details>
<summary><b>🔴 Error 401 — Sesión no autorizada</b></summary>

La sesión pudo haber expirado o las credenciales no son válidas.

Cierra sesión e inicia nuevamente.

</details>

<details>
<summary><b>🔴 Error 403 — Acceso denegado</b></summary>

Verifica que el usuario tenga el rol adecuado y esté asignado a la carrera correspondiente.

</details>

<details>
<summary><b>🔴 Error 404 — Ruta no encontrada</b></summary>

Comprueba que el endpoint exista en el backend y que se utilice el método HTTP correcto.

</details>

<details>
<summary><b>🔴 Error 409 — Conflicto de registro</b></summary>

Puede existir un registro duplicado o una operación que ya fue realizada.

Verifica los datos antes de repetir la solicitud.

</details>

<details>
<summary><b>🔴 Error 500 — Error interno del servidor</b></summary>

Consulta la terminal del backend para identificar el origen del error.

No elimines la base de datos como primera solución.

</details>

<details>
<summary><b>🔴 El sistema no permite entregar un dorsal</b></summary>

Comprueba que:

- El corredor esté registrado.
- Su asistencia sea presente.
- Su cuota esté completamente cubierta.
- El dorsal no haya sido entregado anteriormente.

</details>

<details>
<summary><b>🔴 El juez no puede registrar vueltas</b></summary>

Comprueba que:

- El cronómetro esté en funcionamiento.
- El dorsal pertenezca a la carrera.
- El corredor esté presente.
- No haya completado todas sus vueltas.

</details>

---

## 🧪 Pruebas y compilación

Ejecutar las pruebas disponibles:

```bash
npm test
```

Compilar el proyecto:

```bash
npm run build
```

Verificar la sintaxis de los archivos principales del backend:

```bash
node --check backend/server.js
node --check backend/events.js
node --check backend/dashboard.js
node --check backend/awards.js
```

Los comandos de pruebas y compilación requieren que los scripts correspondientes estén definidos en el proyecto.

---

## 📊 Estado del proyecto

| Módulo | Estado de desarrollo |
| :--- | :--- |
| Autenticación | 🟢 Implementado |
| Administración de usuarios | 🟢 Implementado |
| Gestión de carreras | 🟢 Implementado |
| Asignación de personal | 🟢 Implementado |
| Inscripciones | 🟢 Implementado |
| Asistencia | 🟢 Implementado |
| Caja y pagos | 🟢 Implementado |
| Entrega de dorsales | 🟢 Implementado |
| Cronometraje | 🟢 Implementado |
| Registro de vueltas | 🟢 Implementado |
| Clasificación | 🟢 Implementado |
| Patrocinadores | 🟢 Implementado |
| Premiación | 🟢 Implementado |
| Auditoría | 🟢 Implementado |
| Pruebas integrales | 🟡 Pendiente de verificación |
| Despliegue en producción | ⚪ Pendiente |

---

## 📚 Documentación

El proyecto incluye documentación relacionada con:

- Requerimientos funcionales.
- Requerimientos no funcionales.
- Historias de usuario.
- Roles y responsabilidades.
- Criterios de aceptación.
- Manual de instalación.
- Manual de configuración y uso.

Consulta también el manual visual:

[📘 Manual visual UTXJ Race Control Professional](README_UTXJ_Race_Control_Professional.html)

Para visualizar el manual con sus estilos completos, descarga el archivo HTML y ábrelo en un navegador.

---

## 👨‍💻 Equipo de desarrollo

<div align="center">

### Universidad Tecnológica de Xicotepec de Juárez

![UTXJ](https://img.shields.io/badge/UTXJ-Proyecto_Integrador-166534?style=for-the-badge)

</div>

| Integrante | Participación en la presentación |
| :--- | :--- |
| **Luis David Cruz Flores** | Superadministrador y administración general |
| **Bryan Javier Gonzáles Paredes** | Organizador, Recepción y Cajero |
| **Jael Adrian Gonzáles Cruz** | Juez, competencia y resultados |

---

## 🎓 Propósito académico

Este proyecto integra conocimientos relacionados con el desarrollo de aplicaciones web, bases de datos, seguridad informática, administración de usuarios y gestión de procesos.

UTXJ Race Control Professional busca ofrecer una solución organizada para la administración de eventos deportivos, aplicando herramientas tecnológicas a una necesidad real.

---

<div align="center">

# 🏁 UTXJ RACE CONTROL PROFESSIONAL

### Organización · Control · Seguridad · Competencia

**Desarrollado por estudiantes de la UTXJ**

![MadeWith](https://img.shields.io/badge/Desarrollado_con-React_y_Node.js-2563EB?style=for-the-badge)
![Academic](https://img.shields.io/badge/Proyecto-Académico-166534?style=for-the-badge)
![Year](https://img.shields.io/badge/Año-2026-0F172A?style=for-the-badge)

---

*Desde la primera inscripción hasta el último reconocimiento.*

⭐ Si te interesa este proyecto, puedes apoyar el repositorio con una estrella.

[⬆ Volver al inicio](#-utxj-race-control-professional)

</div>