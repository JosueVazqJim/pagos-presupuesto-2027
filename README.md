# Plataforma de Solicitudes de Pago y Control Presupuestal 2027
 
Aplicación web que reemplaza el flujo actual de solicitudes de pago (hoja de Excel + correo electrónico) por un proceso centralizado, trazable y seguro, con control del presupuesto por departamento en tiempo real.
 
- **Aplicación en línea:** `https://<tu-app>.vercel.app`
- **Repositorio:** `https://github.com/<usuario>/pagos-presupuesto-2027`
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
- Inicia sesión; su cuenta está asociada automáticamente a un departamento.
- Registra solicitudes de pago en un formulario validado.
- Consulta el estatus y el historial de cada solicitud, y descarga el comprobante cuando se paga.
- Recibe notificaciones dentro de la plataforma.
 
**Finanzas**
- Recibe una notificación por cada nueva solicitud.
- Revisa la bandeja de solicitudes con filtros por estatus y departamento.
- Marca una solicitud como pagada subiendo el comprobante, o la rechaza indicando el motivo.
- Consulta el dashboard presupuestal de todos los departamentos.
 
**Dashboard Presupuesto 2027**
- Por departamento: **Asignado**, **Comprometido** (solicitudes pendientes), **Ejercido** (pagadas) y **Disponible**.
- Disponible = Asignado − Ejercido − Comprometido. Incluir lo comprometido evita aprobar gastos que ya no caben en el presupuesto.
 
### Flujo de una solicitud
 
```mermaid
stateDiagram-v2
    [*] --> PENDIENTE: Colaborador registra la solicitud
    PENDIENTE --> PAGADA: Finanzas paga y sube el comprobante
    PENDIENTE --> RECHAZADA: Finanzas rechaza con motivo
    PAGADA --> [*]: El gasto se refleja en el presupuesto
    RECHAZADA --> [*]
```
 
Cada cambio de estatus queda registrado en una bitácora (quién, cuándo y comentario) y genera una notificación para el solicitante.
 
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
 
### Capas
 
```
src/
├── app/                  # Rutas y páginas (App Router)
│   ├── (auth)/login
│   ├── solicitudes/      # Colaborador: crear y consultar
│   ├── finanzas/         # Bandeja de Finanzas
│   └── presupuesto/      # Dashboard 2027
├── components/           # UI (shadcn/ui) y componentes de la aplicación
├── features/             # Lógica por dominio
│   ├── payment-requests/ # schemas (Zod), actions, services, queries
│   ├── budgets/
│   └── notifications/
├── lib/                  # Cliente de Prisma, Supabase, utilidades y autorización
└── generated/prisma/     # Cliente generado por Prisma (no se versiona)
prisma/
├── schema.prisma
├── migrations/
└── seed.ts               # Datos ficticios y usuarios de prueba
```
 
Las Server Actions solo validan la entrada y verifican permisos; la lógica de negocio vive en servicios por dominio. Así la lógica se puede probar y reutilizar sin depender de la interfaz.
 
### Modelo de datos
 
```mermaid
erDiagram
    DEPARTMENT ||--o{ PROFILE : tiene
    DEPARTMENT ||--o{ BUDGET : tiene
    DEPARTMENT ||--o{ PAYMENT_REQUEST : registra
    PROFILE ||--o{ PAYMENT_REQUEST : solicita
    SUPPLIER ||--o{ PAYMENT_REQUEST : recibe
    PAYMENT_REQUEST ||--o{ REQUEST_EVENT : historial
    PROFILE ||--o{ NOTIFICATION : recibe
 
    DEPARTMENT { uuid id string name }
    PROFILE { uuid id string fullName enum role uuid departmentId }
    BUDGET { uuid id uuid departmentId int fiscalYear decimal assignedAmount }
    SUPPLIER { uuid id string name string rfc string bank string accountHolder string clabe }
    PAYMENT_REQUEST { uuid id int folio enum type enum status decimal subtotal decimal tax decimal total string invoiceNumber date invoiceDate }
    REQUEST_EVENT { uuid id enum fromStatus enum toStatus string comment datetime createdAt }
    NOTIFICATION { uuid id string message datetime readAt }
```
 
Decisiones relevantes del modelo:
- **Montos con `Decimal(12,2)`**, nunca con punto flotante, para evitar errores de redondeo.
- **Subtotal + IVA**: el total se calcula en el sistema, no se captura a mano.
- **El departamento se copia en la solicitud** al crearla: si un colaborador cambia de área, sus gastos históricos siguen en el presupuesto correcto.
- **Catálogo de proveedores** con datos bancarios estructurados: la CLABE se valida (18 dígitos y dígito verificador). No se almacenan números de tarjeta.
- **Tipo de solicitud**: pago a proveedor (factura obligatoria) o anticipo/viáticos (factura posterior).
 
## 4. Seguridad
 
- Autenticación con Supabase Auth; las rutas privadas se protegen en el servidor.
- **Autorización por rol en el servidor**: cada acción verifica el rol y la propiedad del recurso. Un colaborador solo puede ver sus solicitudes; solo Finanzas puede cambiar estatus.
- Row Level Security activado en todas las tablas como defensa adicional: la API pública de Supabase no expone datos.
- Comprobantes en un bucket privado, accesibles solo mediante URLs firmadas de corta duración.
- Validación de toda entrada con Zod en el servidor, aunque ya se haya validado en el cliente.
- Las llaves privadas viven solo en variables de entorno del servidor.
 
## 5. Escalabilidad
 
- Los totales del dashboard se calculan en la base de datos con agregaciones, no trayendo todas las filas a la aplicación.
- Paginación del lado del servidor en las bandejas.
- Índices en los campos de consulta frecuente: estatus, departamento, solicitante y fecha.
- Conexiones a la base de datos mediante el pooler de Supabase, adecuado para funciones serverless.
- Los archivos se guardan en Storage, fuera de la base de datos.
 
## 6. Priorización
 
La prueba sugiere de 6 a 8 horas. Se priorizó **el ciclo completo de punta a punta** (solicitud → pago → presupuesto) sobre funciones adicionales, porque es lo que reemplaza el proceso actual y genera valor desde el primer día.
 
### Plan por hitos
 
| Hito | Entregable | Estado |
| --- | --- | --- |
| 0. Arranque | Repositorio, proyecto base y despliegue inicial en Vercel | ☑️ |
| 1. Datos | Esquema Prisma, migraciones, seguridad y datos ficticios | ☑️ |
| 2. Acceso | Inicio de sesión, roles y navegación por perfil | ☐ |
| 3. Solicitud | Formulario validado, "Mis solicitudes" con estatus e historial | ☐ |
| 4. Finanzas | Bandeja, pago con comprobante, rechazo y notificaciones | ☐ |
| 5. Presupuesto | Dashboard por departamento | ☐ |
| 6. Cierre | Documentación y pruebas de punta a punta | ☐ |
 
### Fuera de alcance (siguientes iteraciones)
 
| Funcionalidad | Por qué se pospuso |
| --- | --- |
| Notificaciones por correo electrónico | Las notificaciones dentro de la plataforma cubren el flujo; el correo se agrega con un servicio transaccional |
| Aprobación previa por el jefe de área | Requiere definir reglas de negocio con Finanzas (montos, niveles de autorización) |
| Validación del XML de la factura (CFDI) ante el SAT | Requiere integración externa |
| Solicitudes en dólares | El formato actual las contempla; requiere manejo de tipo de cambio |
| Integración con el ERP | Exportar los pagos registrados para evitar doble captura |
| Gestión de usuarios y presupuestos desde la interfaz | Por ahora se cargan mediante el script de datos iniciales |
 
## 7. Cómo ejecutar el proyecto
 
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
 
```bash
npx prisma migrate deploy   # crea las tablas
npx prisma db seed          # carga datos ficticios y usuarios de prueba
npm run dev                 # http://localhost:3000
```
 
### Despliegue en Vercel
1. Importa el repositorio en Vercel.
2. Agrega las mismas variables de entorno.
3. Despliega. El cliente de Prisma se genera en la instalación (`postinstall`).
 
## 8. Cómo probarlo
 
1. Inicia sesión como **colaborador** y registra una solicitud de pago.
2. Inicia sesión como **Finanzas**: verás la notificación y la solicitud en la bandeja.
3. Márcala como pagada subiendo un comprobante (cualquier PDF o imagen).
4. Revisa el **dashboard**: el monto pasa de Comprometido a Ejercido en el departamento del solicitante.
5. Regresa como colaborador: la solicitud aparece como pagada y puedes descargar el comprobante.
 
## 9. Uso de inteligencia artificial
 
Se utilizó IA como apoyo para analizar el formato actual, revisar decisiones de arquitectura y acelerar la escritura de código repetitivo. Las decisiones de diseño, la priorización y la revisión del código son propias.