// sw.js

const CACHE_NAME = "rendicar-shell-v1";

const APP_SHELL_ASSETS = [
    "./",
    "./index.html",
    "./manifest.webmanifest",
    "./css/variables.css",
    "./css/base.css",
    "./css/components.css",
    "./js/vendor/chart.umd.min.js",
    "./js/data/catalog.js",
    "./js/services/storage.js",
    "./js/services/db.js",
    "./js/services/domain.js",
    "./js/services/backup.js",
    "./js/components/Navbar.js",
    "./js/components/Modal.js",
    "./js/components/ConfirmDialog.js",
    "./js/components/Toast.js",
    "./js/components/LoadingState.js",
    "./js/components/EmptyState.js",
    "./js/components/ErrorState.js",
    "./js/components/VehicleCard.js",
    "./js/components/FilterBar.js",
    "./js/components/ChartCard.js",
    "./js/views/DashboardView.js",
    "./js/views/VehiclesView.js",
    "./js/views/VehicleDetailView.js",
    "./js/views/ServicesView.js",
    "./js/views/ServiceDetailView.js",
    "./js/views/PartsView.js",
    "./js/views/PartDetailView.js",
    "./js/views/FuelView.js",
    "./js/views/HistoryView.js",
    "./js/views/SettingsView.js",
    "./js/router.js",
    "./js/app.js",
    "./assets/icons/icon-192.svg",
    "./assets/icons/icon-512.svg",
    "./assets/vehicles/sedan.svg",
    "./assets/vehicles/hatchback.svg",
    "./assets/vehicles/suv.svg",
    "./assets/vehicles/camioneta.svg",
    "./assets/vehicles/van.svg",
    "./assets/vehicles/motocicleta.svg",
    "./assets/vehicles/deportivo.svg"
];

self.addEventListener("install", (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(APP_SHELL_ASSETS))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(
                keys
                    .filter((key) => key !== CACHE_NAME)
                    .map((oldKey) => caches.delete(oldKey))
            )
        ).then(() => self.clients.claim())
    );
});

self.addEventListener("fetch", (event) => {
    if (event.request.method !== "GET") return;

    event.respondWith(
        caches.match(event.request).then((cachedResponse) => {
            if (cachedResponse) {
                return cachedResponse;
            }
            return fetch(event.request).catch(() => {
                if (event.request.mode === "navigate") {
                    return caches.match("./index.html");
                }
            });
        })
    );
});
