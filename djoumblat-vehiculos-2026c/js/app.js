// js/app.js

class RendiCarApp {
    constructor() {
        this.headerEl = document.getElementById("app-header");
        this.mainEl = document.getElementById("app-main");
        this.navbar = null;
        this.currentView = null;
        this.router = null;

        this.init();
    }

    init() {
        // Aplicar tema guardado desde LocalStorage (vm.preferences)
        const prefs = StorageService.getPreferences();
        StorageService.applyTheme(prefs.theme);

        // Montar barra de navegación permanente
        this.navbar = new Navbar(this.headerEl, {
            activeRoute: window.location.hash || "#dashboard"
        });

        // Escuchar avisos de concurrencia en IndexedDB (Requerimiento 6.1)
        document.addEventListener("db-blocked", (e) => Toast.show(e.detail.message, "error", 6000));
        document.addEventListener("db-versionchange", (e) => Toast.show(e.detail.message, "error", 6000));

        // Configurar las 11 rutas exactas de la Sección 8
        const routes = [
            { pattern: /^#dashboard$/, title: "Resumen", create: (c, r) => new DashboardView(c, { router: r }) },
            { pattern: /^#vehicles$/, title: "Vehículos", create: (c, r) => new VehiclesView(c, { router: r }) },
            { pattern: /^#vehicle\/(\d+)$/, title: "Detalle de Vehículo", create: (c, r, p) => new VehicleDetailView(c, { router: r, vehicleId: p[0] }) },
            { pattern: /^#services$/, title: "Servicios", create: (c, r) => new ServicesView(c, { router: r }) },
            { pattern: /^#service\/new$/, title: "Nuevo Servicio", create: (c, r) => new ServicesView(c, { router: r, openCreate: true }) },
            { pattern: /^#service\/(\d+)$/, title: "Detalle de Servicio", create: (c, r, p) => new ServiceDetailView(c, { router: r, serviceId: p[0] }) },
            { pattern: /^#parts$/, title: "Repuestos", create: (c, r) => new PartsView(c, { router: r }) },
            { pattern: /^#part\/new$/, title: "Nuevo Repuesto", create: (c, r) => new PartsView(c, { router: r, openCreate: true }) },
            { pattern: /^#part\/(\d+)$/, title: "Detalle de Repuesto", create: (c, r, p) => new PartDetailView(c, { router: r, partId: p[0] }) },
            { pattern: /^#fuel$/, title: "Combustible", create: (c, r) => new FuelView(c, { router: r }) },
            { pattern: /^#history$/, title: "Historial", create: (c, r) => new HistoryView(c, { router: r }) },
            { pattern: /^#settings$/, title: "Ajustes", create: (c, r) => new SettingsView(c, { router: r }) }
        ];

        this.router = new Router(routes, (route, params, rawHash) => {
            this.mountRoute(route, params, rawHash);
        });

        this.router.start();
        this.registerServiceWorker();
    }

    mountRoute(route, params, rawHash) {
        // Destruir vista anterior (limpia gráficos de Chart.js y escuchadores)
        if (this.currentView && typeof this.currentView.destroy === "function") {
            this.currentView.destroy();
            this.currentView = null;
        }

        while (this.mainEl.firstChild) {
            this.mainEl.removeChild(this.mainEl.firstChild);
        }

        this.navbar.update({ activeRoute: rawHash });

        if (!route) {
            this.currentView = new ErrorState(this.mainEl, {
                title: "Ruta no encontrada (404)",
                message: `La dirección "${rawHash}" no corresponde a ninguna sección de RendiCar.`,
                showHomeLink: true
            });
            return;
        }

        this.currentView = route.create(this.mainEl, this.router, params);
    }

    registerServiceWorker() {
        if (!("serviceWorker" in navigator)) return;

        // Los Service Workers solo funcionan bajo HTTPS o localhost
        if (window.location.protocol === "file:") return;

        navigator.serviceWorker.register("./sw.js")
            .then((registration) => {
                registration.addEventListener("updatefound", () => {
                    const newWorker = registration.installing;
                    if (!newWorker) return;
                    newWorker.addEventListener("statechange", () => {
                        if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
                            Toast.show("Nueva versión de RendiCar disponible. Recarga la página para actualizar.", "info", 6000);
                        }
                    });
                });
            })
            .catch((err) => {
                console.warn("No se pudo registrar el Service Worker:", err);
            });
    }
}

document.addEventListener("DOMContentLoaded", () => {
    window.rendiCarApp = new RendiCarApp();
});
