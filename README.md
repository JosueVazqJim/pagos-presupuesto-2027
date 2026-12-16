# Plataforma de Solicitudes de Pago y Control Presupuestal 2027

Aplicación web que reemplaza el flujo actual de solicitudes de pago (hoja de Excel + correo electrónico) por un proceso centralizado, trazable y seguro, con control del presupuesto por departamento en tiempo real.

- **Aplicación en línea:** `https://pagos-presupuesto-2027.vercel.app`
- **Repositorio:** `https://github.com/JosueVazqJim/pagos-presupuesto-2027`
- **Accesos de prueba:** se comparten por privado (un usuario por perfil).

---

## 1. Problema

Hoy, cuando un colaborador necesita pagar a un proveedor, llena manualmente un Excel y lo envía por correo a Finanzas. Al analizar el formato actual se identificaron estos problemas:

| Hallazgo | Impacto |
| --- | --- |
| Los totales del formato no suman todas las filas: 13 solicitudes quedan fuera de ambas sumatorias | Cifras de gasto incorrectas sin que nadie lo note |
| La mayoría de las filas no tiene número ni fecha de factura, o dice "PENDIENTE" | No hay control fiscal ni de comprobación |
| La columna "Partida Presupuestal" está vacía en todas las filas | Es imposible saber cuánto ha gastado cada área |
| Datos bancarios en texto libre, con formatos distintos y mezclados en varias columnas | Errores de captura y pagos a cuentas equivocadas |
| Proveedores capturados varias veces con sus datos repetidos | Información duplicada e inconsistente |
| IVA calculado a mano dentro de fórmulas | Riesgo de errores en montos |
| Números de tarjeta y cuentas bancarias enviados por correo | Riesgo de seguridad y de fuga de información |
| El solicitante no sabe en qué estatus va su pago | Seguimiento por correo o mensajes, sin trazabilidad |

> Este repositorio es público, por lo que **no contiene ningún dato real** del formato original. Todos los datos de prueba son ficticios.

## 2. Solución

### Funcionalidades por perfil

**Colaborador (solicitante)**
- Inicia sesión; su cuenta está asociada automáticamente a un departamento y a un supervisor directo.
- Registra solicitudes de pago en un formulario validado, indicando el estatus de la factura (registrada, pendiente o no aplica).
- Consulta el estatus y el historial de cada solicitud, y descarga el comprobante cuando se paga.
- Recibe notificaciones dentro de la plataforma.

**Supervisor directo**
- Recibe una notificación cuando una solicitud de su equipo excede el presupuesto disponible del departamento.
- Autoriza la solicitud (pasa a Finanzas) o la rechaza indicando el motivo.

**Finanzas**
- Recibe una notificación por cada nueva solicitud.
- Revisa la bandeja de solicitudes con filtros por estatus y departamento.
- Marca una solicitud como pagada subiendo el comprobante, o la rechaza indicando el motivo.
- Consulta el dashboard presupuestal de todos los departamentos.

**Dashboard Presupuesto 2027**
- Por departamento: **Asignado**, **Comprometido** (solicitudes por autorizar o pendientes de pago), **Ejercido** (pagadas) y **Disponible**.
- Disponible = Asignado − Ejercido − Comprometido. Incluir lo comprometido evita aprobar gastos que ya no caben en el presupuesto.

### Flujo de una solicitud

```mermaid
stateDiagram-v2
    [*] --> PENDIENTE: Dentro del presupuesto disponible
    [*] --> POR_AUTORIZAR: Excede el presupuesto disponible
    POR_AUTORIZAR --> PENDIENTE: El supervisor directo autoriza
    POR_AUTORIZAR --> RECHAZADA: El supervisor rechaza con motivo
    PENDIENTE --> PAGADA: Finanzas paga y sube el comprobante
    PENDIENTE --> RECHAZADA: Finanzas rechaza con motivo
    PAGADA --> [*]: El gasto se refleja como ejercido
    RECHAZADA --> [*]
```

- Al registrar la solicitud, el sistema compara su total contra el disponible del departamento. Si cabe, va directo a Finanzas (`PENDIENTE` de pago); si no, se notifica al supervisor directo (`POR_AUTORIZAR`).
- El cálculo del disponible y el registro de la solicitud ocurren en una misma transacción, para que dos solicitudes simultáneas no consuman el mismo presupuesto.
- Cada cambio de estatus queda registrado en una bitácora (quién, cuándo y comentario) y genera una notificación para quien debe actuar o para el solicitante.

### Estatus de la factura

El formato actual mezcla pagos con factura, facturas que llegan después y pagos que no la requieren. En lugar de obligar la factura o dejar texto libre como "PENDIENTE", cada solicitud tiene un estatus explícito:

| Estatus | Significado | Regla |
| --- | --- | --- |
| Registrada | La factura ya existe | Número y fecha de factura obligatorios |
| Pendiente | La factura llegará después | Queda visible para darle seguimiento |
| No aplica | El pago no requiere factura | Sin datos de factura |

### Reglas de negocio confirmadas con el área

| Pregunta | Decisión |
| --- | --- |
| ¿Qué pasa si una solicitud excede el presupuesto disponible? | Requiere la autorización del supervisor directo del colaborador antes de llegar a Finanzas |
| ¿Se incluyen anticipos y viáticos? | No: se gestionan con un formulario independiente |
| ¿La factura es obligatoria? | No: se maneja un estatus de factura (registrada, pendiente o no aplica); la carga del archivo de factura queda para una siguiente iteración |

### Normalización del formato actual

El Excel es una tabla plana: cada fila mezcla datos del proveedor, del banco, de la factura y del pago. El modelo de datos se obtuvo normalizándolo:

**1. Valores atómicos (1FN).** Cada campo guarda un solo dato:
- Los datos bancarios en texto libre se separaron en banco, titular y CLABE.
- Los montos con fórmulas (`=20000*1.16`) se separaron en subtotal e IVA.

**2. Cada dato en la entidad de la que depende (2FN y 3FN):**

| Dato del formato | ¿De qué depende? | Destino |
| --- | --- | --- |
| Proveedor y datos bancarios | Del proveedor, no del pago | `suppliers` (elimina proveedores duplicados) |
| Departamento (no existía) | Del colaborador | `profiles` → `departments` |
| Partida presupuestal | Del departamento y del ejercicio fiscal | `budgets` |
| Factura, concepto y montos | De la solicitud | `payment_requests` |
| Estatus y seguimiento (antes por correo) | De cada cambio de la solicitud | `request_events` |

**3. Desnormalización deliberada:**
- **El total se almacena** aunque sea calculable: es un registro financiero y el monto solicitado no debe cambiar si cambia la lógica de cálculo. Una restricción `CHECK (total = subtotal + tax)` garantiza su consistencia.
- **El departamento se copia en la solicitud** aunque se pueda obtener del perfil: es una foto histórica. Si el colaborador cambia de área, el gasto permanece en el presupuesto del área donde se generó.

## 3. Arquitectura y decisiones técnicas

| Decisión | Elección | Motivo |
| --- | --- | --- |
| Framework | Next.js (App Router) + TypeScript | Requerido; permite renderizado en servidor y Server Actions sin una API separada |
| Base de datos | PostgreSQL en Supabase | Relacional por naturaleza (usuarios, departamentos, presupuestos, solicitudes); alojada en la nube |
| ORM y migraciones | Prisma | Esquema tipado, migraciones versionadas en el repositorio y tipos generados para todo el código |
| Autenticación | Supabase Auth | Manejo seguro de sesiones y contraseñas sin implementarlo desde cero |
| Archivos | Supabase Storage (bucket privado) | Los comprobantes se sirven con URLs firmadas y temporales |
| Validación | Zod | Un mismo esquema valida en el cliente y en el servidor |
| UI | Tailwind CSS + shadcn/ui | Componentes accesibles y consistentes con poco tiempo de desarrollo |
| Despliegue | Vercel | Integración nativa con Next.js y despliegue continuo desde GitHub |

### Estilo arquitectónico

**Monolito modular** desplegado en infraestructura **serverless** con servicios gestionados:

```mermaid
flowchart TB
    Browser["Navegador<br/>HTML renderizado + formularios"]
    subgraph Vercel["Vercel · funciones serverless"]
        subgraph App["Next.js · una sola aplicación desplegable"]
            P["Presentación<br/>app/, components/"]
            A["Aplicación<br/>Server Actions: validan, autorizan, orquestan"]
            S["Casos de uso<br/>servicios con transacciones"]
            D["Dominio<br/>reglas puras: estatus, presupuesto, dinero, CLABE"]
            I["Infraestructura<br/>Prisma, clientes de Supabase"]
        end
    end
    DB[("PostgreSQL<br/>Supabase")]
    BaaS["Supabase Auth + Storage"]

    Browser -->|HTTPS| P
    P --> A --> S --> D
    S --> I
    I -->|TCP vía pooler| DB
    I -->|HTTPS| BaaS
```

- **Cliente-servidor con cliente delgado:** con React Server Components, la mayor parte se renderiza y decide en el servidor. El navegador solo ejecuta JavaScript donde hay interacción, y ninguna regla de negocio ni dato sensible vive en el cliente.
- **Monolito modular:** un solo despliegue, organizado **por funcionalidad** (`features/payment-requests`, `features/auth`, …) y no por tipo de archivo. Cada módulo contiene sus propias capas.
- **Serverless + BaaS:** no se administran servidores. Vercel escala las funciones y Supabase provee Postgres, autenticación y almacenamiento gestionados.

**¿Por qué no microservicios?** El dominio es pequeño y lo mantiene un equipo reducido. Los microservicios agregan comunicación por red, despliegues independientes, consistencia distribuida y observabilidad compleja, para resolver problemas de escala organizacional que aquí no existen. Un monolito bien modularizado puede dividirse después si el sistema crece.

### Capas y regla de dependencias

| Capa | Ubicación | Responsabilidad |
| --- | --- | --- |
| Presentación | `app/`, `components/` | Mostrar datos y capturar la entrada del usuario |
| Aplicación | `features/*/actions.ts` | Validar la entrada (Zod), verificar sesión y permisos, invocar el caso de uso y refrescar la vista |
| Casos de uso | `features/*/service.ts` | Operaciones completas dentro de transacciones: registrar, autorizar, pagar, rechazar |
| Lecturas | `features/*/queries.ts` | Consultas optimizadas para pantallas y para el dashboard |
| Dominio | `features/*/domain/` | Reglas de negocio puras, sin dependencias de base de datos ni de framework |
| Infraestructura | `lib/prisma.ts`, `lib/supabase/` | Acceso a la base de datos, autenticación y archivos |

Las dependencias van en una sola dirección: `actions → service → domain`. **El dominio no importa nada externo**, por lo que sus reglas se prueban de forma aislada y rápida.

**Concesión pragmática:** una Clean Architecture estricta agregaría interfaces de repositorio entre los casos de uso y Prisma. Aquí los servicios usan Prisma directamente, porque ya funciona como un repositorio tipado y las interfaces añadirían ceremonia sin beneficio a esta escala. El costo es que los casos de uso se prueban contra una base de datos y no con dobles de prueba; si el sistema creciera, ese sería el siguiente paso.

```
src/
├── app/
│   ├── (auth)/login/           # Inicio de sesión
│   └── (app)/                  # Área privada (exige sesión)
│       ├── solicitudes/        # Colaborador
│       ├── autorizaciones/     # Supervisor
│       ├── finanzas/           # Finanzas
│       └── presupuesto/        # Dashboard 2027
├── components/                 # UI compartida (shadcn/ui, layout)
├── features/
│   ├── auth/                   # Acciones de inicio y cierre de sesión
│   └── payment-requests/
│       ├── domain/             # Reglas puras + pruebas unitarias
│       ├── schemas.ts          # Validación de entrada (Zod)
│       ├── service.ts          # Casos de uso transaccionales
│       ├── queries.ts          # Lecturas
│       ├── actions.ts          # Server Actions
│       └── components/         # UI del módulo
├── lib/
│   ├── auth.ts                 # Autorización centralizada
│   ├── prisma.ts               # Cliente de Prisma
│   └── supabase/               # Clientes de Supabase
├── proxy.ts                    # Refresco de sesión y protección de rutas
└── generated/prisma/           # Cliente generado (no se versiona)
prisma/
├── schema.prisma
├── migrations/
└── seed.ts                     # Datos ficticios y usuarios de prueba
```

### Diseño orientado al dominio (DDD ligero)

No se aplica DDD completo, que sería excesivo para este alcance, pero sí sus prácticas más útiles:
- **Lenguaje ubicuo:** el código usa los términos del área: folio, estatus, comprometido, ejercido, supervisor directo.
- **Agregado:** la solicitud de pago es la raíz; su bitácora y sus notificaciones solo cambian a través de ella.
- **Objetos de valor:** dinero (en centavos, nunca con punto flotante) y CLABE (validada con su dígito verificador).
- **Invariantes en dos niveles:** en el dominio y en la base de datos (`CHECK`).
- **Contexto delimitado:** "Pagos y presupuesto". Los viáticos pertenecen a otro contexto y se gestionan fuera de esta plataforma.

### Patrones de diseño

| Patrón | Dónde | Para qué |
| --- | --- | --- |
| Máquina de estados | `domain/status-machine.ts` | Tabla única de transiciones permitidas y de quién puede ejecutarlas; evita estados imposibles y condiciones dispersas |
| Unit of Work | `prisma.$transaction` | Cambio de estatus, bitácora y notificación se guardan juntos o no se guarda nada |
| Bloqueo optimista | Actualización condicionada al estatus esperado | Si dos personas actúan sobre la misma solicitud a la vez, solo una lo logra |
| Bloqueo pesimista | `SELECT … FOR UPDATE` sobre el presupuesto | Dos solicitudes simultáneas no consumen el mismo disponible |
| Separación de comandos y consultas | `service.ts` / `queries.ts` | Escrituras con reglas y transacciones; lecturas optimizadas con agregaciones en SQL |
| Guard / Policy | `lib/auth.ts` y máquina de estados | Autorización centralizada y reutilizable |
| Registro de auditoría | `request_events` | Trazabilidad de cada cambio: quién, cuándo y por qué |
| Base para Outbox | `notifications` | Hoy son notificaciones en la plataforma; un proceso posterior puede leerlas para enviar correos sin modificar el flujo principal |
| Singleton | `lib/prisma.ts` | Una sola instancia del cliente de base de datos |
| Factory | `createSupabaseServerClient()` | Crea el cliente de Supabase con las cookies de cada petición |

### Principios SOLID

- **Responsabilidad única:** las acciones validan y autorizan, los servicios ejecutan casos de uso, el dominio decide las reglas y las consultas solo leen.
- **Abierto/cerrado:** la máquina de estados y la navegación por rol son tablas de configuración: agregar una transición o un rol es agregar una fila, no modificar lógica.
- **Inversión de dependencias:** aplicada al dominio, que no depende de la infraestructura; con la concesión descrita arriba para los casos de uso.

### Registro de decisiones de arquitectura (ADR)

| # | Decisión | Alternativas consideradas | Motivo |
| --- | --- | --- | --- |
| 1 | Monolito modular | Microservicios | Dominio pequeño y equipo reducido; se puede dividir después |
| 2 | Prisma para datos y Supabase solo para Auth y Storage | supabase-js con políticas RLS para todo | Esquema tipado, migraciones versionadas y lógica de negocio en un solo lugar |
| 3 | Autorización en el servidor + RLS sin políticas | Autorización con políticas RLS | Prisma omite RLS como dueño de las tablas; RLS cierra la API pública como defensa adicional |
| 4 | Restricciones `CHECK` en la base de datos | Validar solo en la aplicación | La base protege la integridad aunque exista un error en el código |
| 5 | Dinero en centavos y `Decimal(14,2)` | Números de punto flotante | Evitar errores de redondeo en montos |
| 6 | Total y departamento almacenados en la solicitud | Calcularlos en cada consulta | Registro financiero inmutable y foto histórica del área |
| 7 | Server Actions sin API REST separada | API REST + cliente | Menos código y superficie de ataque; una API se agrega si aparecen otros consumidores |
| 8 | Estatus de factura en lugar de factura obligatoria | Factura obligatoria | Refleja el proceso real confirmado con el área |
| 9 | Segregación de funciones | Permitir actuar sobre solicitudes propias | Nadie autoriza, paga ni rechaza su propia solicitud |

### Modelo de datos

```mermaid
erDiagram
    DEPARTMENT ||--o{ PROFILE : tiene
    PROFILE ||--o{ PROFILE : supervisa
    DEPARTMENT ||--o{ BUDGET : tiene
    DEPARTMENT ||--o{ PAYMENT_REQUEST : registra
    PROFILE ||--o{ PAYMENT_REQUEST : solicita
    SUPPLIER ||--o{ PAYMENT_REQUEST : recibe
    PAYMENT_REQUEST ||--o{ REQUEST_EVENT : historial
    PROFILE ||--o{ NOTIFICATION : recibe

    DEPARTMENT { uuid id string name }
    PROFILE { uuid id string fullName enum role uuid departmentId uuid supervisorId }
    BUDGET { uuid id uuid departmentId int fiscalYear decimal assignedAmount }
    SUPPLIER { uuid id string name string rfc string bank string accountHolder string clabe string cardNumberEncrypted string cardLast4 }
    PAYMENT_REQUEST { uuid id int folio enum status enum invoiceStatus decimal subtotal decimal tax decimal total string invoiceNumber date invoiceDate }
    REQUEST_EVENT { uuid id enum fromStatus enum toStatus string comment datetime createdAt }
    NOTIFICATION { uuid id string message datetime readAt }
```

Decisiones relevantes del modelo:
- **Montos con `Decimal(12,2)`**, nunca con punto flotante, para evitar errores de redondeo.
- **Subtotal + IVA**: el total se calcula en el sistema, no se captura a mano.
- **El departamento se copia en la solicitud** al crearla: si un colaborador cambia de área, sus gastos históricos siguen en el presupuesto correcto.
- **Catálogo de proveedores** con datos bancarios estructurados: la CLABE se valida (18 dígitos y dígito verificador). Para los proveedores que cobran a tarjeta de débito, el número se valida con el algoritmo de Luhn y se guarda **cifrado**, nunca en texto plano (ver Seguridad).
- **Supervisor directo** como relación entre perfiles: la autorización depende de la relación con el solicitante, no solo del rol.
- **Restricciones en la base de datos** (`CHECK`) además de la validación del formulario: CLABE válida, montos que cuadran, factura registrada con número y fecha, pago con comprobante y rechazo con motivo. Aunque exista un error en el código, la base no acepta datos inválidos.

## 4. Seguridad

- Autenticación con Supabase Auth; las rutas privadas se protegen en el servidor.
- **Autorización en el servidor, centralizada en un módulo**: cada acción verifica el rol y la relación con el recurso. Un colaborador solo ve sus solicitudes; solo el supervisor directo del solicitante puede autorizar; solo Finanzas registra pagos.
- **Row Level Security** activado en todas las tablas, sin políticas. La aplicación accede con Prisma como dueña de las tablas, por lo que RLS no la afecta; en cambio, cierra por completo la API pública de Supabase, que no expone ningún dato.
- Las contraseñas de los usuarios de prueba no están en el código: el script de datos iniciales las lee de una variable de entorno.
- Comprobantes en un bucket privado, accesibles solo mediante URLs firmadas de corta duración.
- **Tarjetas de proveedores cifradas con AES-256-GCM.** La llave vive en una variable de entorno, no en la base de datos: un respaldo o una filtración de la base no expone las tarjetas. Se guardan aparte los últimos 4 dígitos para mostrarlas enmascaradas (`•••• 4444`). Solo Finanzas, que es quien paga, ve el número completo; se descifra en el servidor únicamente para esa vista.
- Validación de toda entrada con Zod en el servidor, aunque ya se haya validado en el cliente.
- Las llaves privadas viven solo en variables de entorno del servidor.

## 5. Escalabilidad

- Los totales del dashboard se calculan en la base de datos con agregaciones, no trayendo todas las filas a la aplicación.
- Paginación del lado del servidor en las bandejas.
- Índices en los campos de consulta frecuente: estatus, departamento, solicitante y fecha.
- Conexiones a la base de datos mediante el pooler de Supabase, adecuado para funciones serverless.
- Los archivos se guardan en Storage, fuera de la base de datos.

## 6. Calidad y pruebas

- **Pruebas unitarias del dominio con Vitest:** máquina de estados (incluida la segregación de funciones), cálculo del presupuesto disponible, manejo de dinero en centavos e IVA, validación de CLABE y de tarjeta (Luhn), y el cifrado de tarjetas (incluido que falle si el texto cifrado se altera o la llave no coincide). Son las reglas de negocio más críticas y, al ser funciones puras, se prueban en milisegundos.
- **Tipado estricto de extremo a extremo:** los tipos de Prisma y los esquemas de Zod detectan errores en tiempo de compilación.
- **Integridad en la base de datos:** restricciones `CHECK`, llaves foráneas con `Restrict` e índices únicos.

```bash
npm test             # ejecuta las pruebas una vez
npm run test:watch   # modo observación durante el desarrollo
```

## 7. Priorización

La prueba sugiere de 6 a 8 horas. Se priorizó **el ciclo completo de punta a punta** (solicitud → pago → presupuesto) sobre funciones adicionales, porque es lo que reemplaza el proceso actual y genera valor desde el primer día.

### Plan por hitos

| Hito | Entregable | Estado |
| --- | --- | --- |
| 0. Arranque | Repositorio, proyecto base y despliegue inicial en Vercel | ☑ |
| 1. Datos | Esquema Prisma, migraciones, restricciones de integridad, seguridad y datos ficticios | ☑ |
| 2. Acceso | Inicio de sesión, roles, navegación por perfil y dominio con pruebas unitarias | ☑ |
| 3. Solicitud | Formulario validado, validación contra presupuesto, "Mis solicitudes" con estatus e historial | ☑ |
| 4. Autorización y pago | Autorización del supervisor; bandeja de Finanzas con pago, comprobante, rechazo y notificaciones | ☑ |
| 5. Presupuesto | Dashboard por departamento | ☑ |
| 6. Cierre | Documentación y pruebas de punta a punta | ☐ |

### Fuera de alcance (siguientes iteraciones)

| Funcionalidad | Por qué se pospuso |
| --- | --- |
| Notificaciones por correo electrónico | Las notificaciones dentro de la plataforma cubren el flujo; el correo se agrega con un servicio transaccional |
| Carga del archivo de factura (PDF/XML) | Acordado como siguiente iteración; el estatus de factura ya permite darle seguimiento |
| Validación del XML de la factura (CFDI) ante el SAT | Requiere integración externa |
| Anticipos y viáticos | Fuera del alcance por definición del área: se gestionan con otro formulario |
| Solicitudes en dólares | El formato actual las contempla; requiere manejo de tipo de cambio |
| Integración con el ERP | Exportar los pagos registrados para evitar doble captura |
| Gestión de usuarios, presupuestos y alta de proveedores desde la interfaz | Por ahora se cargan mediante el script de datos iniciales |

## 8. Cómo ejecutar el proyecto

### Requisitos
- Node.js 20 o superior
- Un proyecto en Supabase

### Pasos

```bash
git clone https://github.com/<usuario>/pagos-presupuesto-2027.git
cd pagos-presupuesto-2027
npm install
cp .env.example .env
```

Llena `.env` con los datos de tu proyecto de Supabase:

| Variable | Dónde se obtiene |
| --- | --- |
| `DATABASE_URL` | Supabase → Connect → Transaction pooler (puerto 6543, con `?pgbouncer=true`) |
| `DIRECT_URL` | Supabase → Connect → Session pooler (puerto 5432); la usan las migraciones |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase → Project Settings → API Keys (llave pública) |
| `SUPABASE_SECRET_KEY` | Supabase → Project Settings → API Keys (llave secreta, solo servidor) |
| `CARD_ENCRYPTION_KEY` | Se genera con `openssl rand -base64 32`. Cifra las tarjetas de proveedores: guárdala en un lugar seguro, si se pierde las tarjetas no se pueden recuperar |

```bash
npx prisma migrate deploy   # crea las tablas
npx prisma db seed          # carga datos ficticios y usuarios de prueba
npm test                    # pruebas unitarias
npm run dev                 # http://localhost:3000
```

### Despliegue en Vercel
1. Importa el repositorio en Vercel.
2. Agrega las mismas variables de entorno.
3. Despliega. El cliente de Prisma se genera en la instalación (`postinstall`).

## 9. Cómo probarlo

1. Inicia sesión como **colaborador** y registra una solicitud de pago dentro del presupuesto.
2. Inicia sesión como **Finanzas**: verás la notificación y la solicitud en la bandeja.
3. Márcala como pagada subiendo un comprobante (cualquier PDF o imagen).
4. Revisa el **dashboard**: el monto pasa de Comprometido a Ejercido en el departamento del solicitante.
5. Regresa como colaborador: la solicitud aparece como pagada y puedes descargar el comprobante.
6. Registra una solicitud que **exceda el disponible**: queda por autorizar. Inicia sesión como **supervisor**, autorízala y verás que llega a la bandeja de Finanzas.

## 10. Uso de inteligencia artificial

Se utilizó IA como apoyo para analizar el formato actual, revisar decisiones de arquitectura y acelerar la escritura de código repetitivo. Las decisiones de diseño, la priorización y la revisión del código son propias.
