// js/components/ErrorState.js

class ErrorState {
    constructor(container, props = {}) {
        this.container = container;
        this.title = props.title || "Ocurrió un problema";
        this.message = props.message || "No se pudo completar la operación.";
        this.onRetry = typeof props.onRetry === "function" ? props.onRetry : null;
        this.showHomeLink = Boolean(props.showHomeLink);
        this.element = null;

        this.render();
        this.container.appendChild(this.element);
    }

    render() {
        this.element = document.createElement("div");
        this.element.className = "state-box state-error vista-animada";
        this.element.setAttribute("role", "alert");

        const h3 = document.createElement("h3");
        h3.className = "state-title";
        h3.textContent = this.title;

        const p = document.createElement("p");
        p.className = "state-text";
        p.textContent = this.message;

        this.element.append(h3, p);

        const actions = document.createElement("div");
        actions.className = "state-actions";

        if (this.onRetry) {
            const btnRetry = document.createElement("button");
            btnRetry.type = "button";
            btnRetry.className = "btn btn-primary";
            btnRetry.textContent = "Reintentar";
            btnRetry.onclick = () => this.onRetry();
            actions.appendChild(btnRetry);
        }

        if (this.showHomeLink) {
            const linkHome = document.createElement("a");
            linkHome.href = "#dashboard";
            linkHome.className = "btn btn-secondary";
            linkHome.textContent = "Volver al Resumen";
            actions.appendChild(linkHome);
        }

        if (actions.childNodes.length > 0) {
            this.element.appendChild(actions);
        }
    }

    destroy() {
        if (this.element && this.element.parentNode) {
            this.element.parentNode.removeChild(this.element);
        }
        this.element = null;
    }
}
