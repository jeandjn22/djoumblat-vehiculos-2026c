// js/router.js

class Router {
    constructor(routes, onRouteResolved) {
        this.routes = routes; // [{ pattern: RegExp, name: string, title: string, handler: Function }]
        this.onRouteResolved = onRouteResolved;
        this.historyStack = [];
        this.currentHash = "";
        this.handleHashChange = this.resolve.bind(this);
    }

    start() {
        window.addEventListener("hashchange", this.handleHashChange);
        this.resolve();
    }

    navigate(hash) {
        if (window.location.hash === hash) {
            this.resolve();
        } else {
            window.location.hash = hash;
        }
    }

    back(fallbackHash = "#dashboard") {
        if (this.historyStack.length > 1) {
            this.historyStack.pop(); // Quitar ruta actual
            const previous = this.historyStack.pop();
            this.navigate(previous || fallbackHash);
        } else {
            this.navigate(fallbackHash);
        }
    }

    resolve() {
        const rawHash = window.location.hash || "#dashboard";
        if (this.currentHash !== rawHash) {
            this.historyStack.push(rawHash);
            if (this.historyStack.length > 30) this.historyStack.shift();
            this.currentHash = rawHash;
        }

        for (const route of this.routes) {
            const match = rawHash.match(route.pattern);
            if (match) {
                document.title = `${route.title} — RendiCar`;
                StorageService.savePreferences({ lastRoute: rawHash });
                window.scrollTo({ top: 0, behavior: "smooth" });
                this.onRouteResolved(route, match.slice(1), rawHash);
                return;
            }
        }

        // Ruta inexistente -> Estado de error con enlace al Resumen (Requerimiento 8)
        document.title = "Ruta no encontrada — RendiCar";
        this.onRouteResolved(null, [], rawHash);
    }

    destroy() {
        window.removeEventListener("hashchange", this.handleHashChange);
    }
}
