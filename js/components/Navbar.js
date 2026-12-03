// js/components/Navbar.js

class Navbar {
    constructor(container, props = {}) {
        this.container = container;
        this.state = {
            activeRoute: props.activeRoute || "#dashboard",
            menuOpen: false
        };

        this.element = null;
        this.render();
        this.container.appendChild(this.element);
    }

    update(newProps) {
        this.state = { ...this.state, ...newProps };
        this.renderContent();
    }

    render() {
        this.element = document.createElement("nav");
        this.element.className = "navbar";
        this.element.setAttribute("aria-label", "Navegación principal");
        this.renderContent();
    }

    renderContent() {
        while (this.element.firstChild) {
            this.element.removeChild(this.element.firstChild);
        }

        const inner = document.createElement("div");
        inner.className = "container navbar-inner";

        // Logo que vuelve al Resumen (#dashboard)
        const brand = document.createElement("a");
        brand.href = "#dashboard";
        brand.className = "navbar-brand";
        brand.textContent = "RendiCar";
        brand.onclick = () => {
            this.state.menuOpen = false;
        };

        // Botón hamburguesa colapsable en móvil (Requerimiento 7 y 8)
        const toggleBtn = document.createElement("button");
        toggleBtn.type = "button";
        toggleBtn.className = "navbar-toggle";
        toggleBtn.setAttribute("aria-label", "Abrir o cerrar menú");
        toggleBtn.setAttribute("aria-expanded", String(this.state.menuOpen));
        toggleBtn.textContent = this.state.menuOpen ? "✕" : "☰";
        toggleBtn.onclick = () => {
            this.state.menuOpen = !this.state.menuOpen;
            this.renderContent();
        };

        const linksContainer = document.createElement("div");
        linksContainer.className = `navbar-links ${this.state.menuOpen ? "open" : ""}`;

        const navItems = [
            { hash: "#dashboard", label: "Resumen", matchPrefixes: ["#dashboard"] },
            { hash: "#vehicles", label: "Vehículos", matchPrefixes: ["#vehicles", "#vehicle/"] },
            { hash: "#services", label: "Servicios", matchPrefixes: ["#services", "#service/"] },
            { hash: "#parts", label: "Repuestos", matchPrefixes: ["#parts", "#part/"] },
            { hash: "#fuel", label: "Combustible", matchPrefixes: ["#fuel"] },
            { hash: "#history", label: "Historial", matchPrefixes: ["#history"] },
            { hash: "#settings", label: "Ajustes", matchPrefixes: ["#settings"] }
        ];

        navItems.forEach(item => {
            const a = document.createElement("a");
            a.href = item.hash;
            a.className = "nav-link";
            a.textContent = item.label;

            const isActive = item.matchPrefixes.some(prefix => this.state.activeRoute.startsWith(prefix));
            if (isActive) {
                a.classList.add("active");
                a.setAttribute("aria-current", "page");
            }

            a.onclick = () => {
                if (this.state.menuOpen) {
                    this.state.menuOpen = false;
                }
            };

            linksContainer.appendChild(a);
        });

        inner.append(brand, toggleBtn, linksContainer);
        this.element.appendChild(inner);
    }

    destroy() {
        if (this.element && this.element.parentNode) {
            this.element.parentNode.removeChild(this.element);
        }
        this.element = null;
    }
}
