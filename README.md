# RendiCar — Sistema de Control de Mantenimiento de Vehículos (Web)

**Curso:** Desarrollo de Lenguajes para Clientes Web (Trimestre 2026C)  
**Autor:** Jean D'Joumblat  
**Profesor:** Ing. Victor Kneider  
**Despliegue en vivo (HTTPS / PWA):** [https://jeandjn22.github.io/djoumblat-vehiculos-2026c/](https://jeandjn22.github.io/djoumblat-vehiculos-2026c/)

---

## 1. Descripción y Funcionalidades
**RendiCar** es una aplicación web de página única (**SPA**) desarrollada íntegramente con **HTML5, CSS3 y JavaScript puro (Vanilla)**, diseñada bajo un enfoque *offline-first* para controlar el mantenimiento preventivo, las reparaciones, los repuestos e insumos y las cargas de combustible de uno o varios vehículos.

### Módulos principales
* **Resumen (`#dashboard`):** Indicadores clave del período (gasto total, mantenimiento vs. reparación, combustible, kilómetros recorridos, costo por kilómetro, repuestos pendientes y vehículo con mayor gasto), últimos 5 registros y **5 gráficos interactivos** con Chart.js (`G-01` a `G-05`).
* **Vehículos (`#vehicles` y `#vehicle/:id`):** CRUD completo con catálogo editable de marcas y modelos, validaciones de placa única y odómetro monotónico, archivado/reactivación, eliminación en cascada con confirmación de impacto y ficha detallada por vehículo.
* **Servicios (`#services`, `#service/new` y `#service/:id`):** Registro de mantenimientos y reparaciones con tareas embebidas, advertencia de duplicidad de mano de obra, gestión de estado (`completed` / `pending`) y modal de registro/asociación de repuestos en una sola transacción.
* **Repuestos (`#parts`, `#part/new` y `#part/:id`):** Gestión independiente de piezas e insumos, seguimiento de repuestos pendientes vs. asociados y recálculo automático al desvincular o eliminar.
* **Combustible (`#fuel`):** Registro de cargas con cálculo de rendimiento **tanque a tanque (`km/l`)**, soporte para cargas parciales y actualización automática del odómetro.
* **Historial (`#history`):** Línea de tiempo unificada y filtrable que reúne servicios (con sus repuestos) y cargas de combustible con carga incremental.
* **Ajustes y Respaldo (`#settings`):** Preferencias en `LocalStorage` (tema claro/oscuro, unidad `km`/`mi`, moneda `USD`/`VES`/`EUR`, formato de fecha), exportación/importación validada de respaldo JSON, estimación de cuota con `navigator.storage` y borrado total protegido por palabra clave.

---

## 2. Instalación y Ejecución Local
Al estar construida en JavaScript Vanilla sin dependencias ni compilación, no requiere Node.js ni servidores backend:

1. Clona o descarga este repositorio:
   ```bash
   git clone https://github.com
   ```
2. Abre la carpeta en Visual Studio Code e inicia un servidor local (por ejemplo, con la extensión **Live Server** sobre `index.html`) para que el navegador registre correctamente el Service Worker (`sw.js`).
3. También puedes acceder directamente desde la URL pública en GitHub Pages: [https://jeandjn22.github.io/djoumblat-vehiculos-2026c/](https://jeandjn22.github.io/djoumblat-vehiculos-2026c/).

---

## 3. Estructura del Proyecto y Pseudocomponentes
La interfaz está modularizada en **pseudocomponentes** (clases JavaScript propias que encapsulan estado, renderizado seguro mediante `document.createElement` y `.textContent`, eventos y limpieza mediante `.destroy()`):

```text
djoumblat-vehiculos-2026c/
├── index.html
├── manifest.webmanifest
├── sw.js
├── README.md
├── docs/screenshots/
├── assets/
│   ├── icons/ (icon-192.svg, icon-512.svg)
│   └── vehicles/ (sedan.svg, hatchback.svg, suv.svg, camioneta.svg, van.svg, motocicleta.svg, deportivo.svg)
├── css/
│   ├── variables.css
│   ├── base.css
│   └── components.css
└── js/
    ├── vendor/chart.umd.min.js
    ├── data/catalog.js
    ├── services/ (storage.js, db.js, domain.js, backup.js)
    ├── components/
    ├── views/
    ├── router.js
    └── app.js
```

### Lista de Pseudocomponentes
* **Comunes (`js/components/`):** `Navbar`, `Modal` (con foco atrapado, tecla `Esc` y retorno de foco), `ConfirmDialog`, `Toast`, `LoadingState`, `EmptyState`, `ErrorState`, `VehicleCard`, `FilterBar` y `ChartCard` (destruye instancias de Chart.js al actualizar o salir).
* **Vistas (`js/views/`):** `DashboardView`, `VehiclesView`, `VehicleDetailView`, `ServicesView`, `ServiceDetailView`, `PartsView`, `PartDetailView`, `FuelView`, `HistoryView` y `SettingsView`.
* **Enrutador (`js/router.js`):** `Router` SPA basado en `hashchange` con historial para navegación hacia atrás (`← Volver`) y detección de rutas inválidas.

---

## 4. Modelo de Datos (`IndexedDB` y `LocalStorage`)

### Base de datos principal: `rendicar_db` (IndexedDB v1)
Todas las entidades incluyen `createdAt` y `updatedAt` en formato ISO 8601 (`YYYY-MM-DDTHH:mm`) y claves primarias enteras autoincrementales (`autoIncrement: true`):

| Object Store | Clave Primaria | Índices | Descripción |
| :--- | :--- | :--- | :--- |
| **`vehicles`** | `id` | `alias`, `type`, `fuelType`, `active` | Vehículos registrados y su odómetro monotónico en km. |
| **`services`** | `id` | `vehicleId`, `date`, `type`, `category`, `status`, `partIds` (`multiEntry`) | Mantenimientos y reparaciones con tareas embebidas y referencias a repuestos. |
| **`parts`** | `id` | `vehicleId`, `date`, `category` | Repuestos, accesorios, consumibles y herramientas. |
| **`fuelLogs`** | `id` | `vehicleId`, `date`, `fullTank` | Cargas de combustible para cálculo tanque a tanque. |

### Preferencias: `LocalStorage`
Almacenadas exclusivamente bajo la clave `vm.preferences` con lectura tolerante a valores corruptos (`theme`, `distanceUnit`, `currency`, `dateFormat`, `defaultVehicleId`, `lastPeriod`, `lastRoute`).

---

## 5. Decisiones de Diseño
* **Identidad Visual:** *Taller Técnico Moderno*, empleando pizarra oscuro (`#0f172a`) y azul cobalto (`#2563eb`) con soporte completo para tema claro y oscuro mediante variables CSS.
* **Recursos Vectoriales Propios:** Se diseñaron ilustraciones SVG locales en `assets/vehicles/` para los 7 tipos de vehículos y en `assets/icons/` para la PWA, garantizando carga instantánea y cero dependencia de enlaces externos.
* **Integridad Transaccional:** Las operaciones multi-store (eliminación en cascada de vehículo, asociación/desvinculación de repuestos e importación de respaldos JSON) se ejecutan dentro de una única transacción de IndexedDB.

---

## 6. Tecnologías y Librerías
* **HTML5, CSS3 y JavaScript ES2023+ (Vanilla)**
* **Chart.js `v4.6.2`** (incluido localmente en `js/vendor/chart.umd.min.js` sin uso de CDN).
* **APIs Web Nativas:** `IndexedDB`, `LocalStorage`, `Intl.NumberFormat`, `Intl.DateTimeFormat`, `Service Worker`, `Cache Storage` y `StorageManager`.

---

## 7. Plus PWA y Funcionamiento Offline
* **Manifiesto (`manifest.webmanifest`):** Configurado con `display: standalone`, colores de tema e iconos vectoriales de `192x192` y `512x512`.
* **Service Worker (`sw.js`):** Precachea todo el *App Shell* (HTML, CSS, JS, Chart.js local e ilustraciones SVG) en el evento `install`, limpia versiones obsoletas en `activate` y sirve recursos desde caché en `fetch` para permitir la operación completa sin conexión a internet.

---

## 8. Capturas de Pantalla
* **Resumen (Dashboard):** `![Resumen](docs/screenshots/dashboard.png)`
* **Vehículos:** `![Vehículos](docs/screenshots/vehicles.png)`
* **Detalle de Vehículo:** `![Detalle de Vehículo](docs/screenshots/vehicle-detail.png)`
* **Servicios:** `![Servicios](docs/screenshots/services.png)`
* **Repuestos:** `![Repuestos](docs/screenshots/parts.png)`
* **Combustible:** `![Combustible](docs/screenshots/fuel.png)`
* **Historial:** `![Historial](docs/screenshots/history.png)`
* **Ajustes y Modo Offline PWA:** `![Ajustes y PWA](docs/screenshots/settings-pwa.png)`
