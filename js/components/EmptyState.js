// js/components/EmptyState.js

class EmptyState {
    constructor(container, props = {}) {
        this.container = container;
        this.title = props.title || "Sin registros";
        this.message = props.message || "Aún no hay elementos para mostrar.";
        this.actionLabel = props.actionLabel || "";
        this.onAction = typeof props.onAction === "function" ? props.onAction : null;
        this.element = null;

        this.render();
        this.container.appendChild(this.element);
    }

    render() {
        this.element = document.createElement("div");
        this.element.className = "state-box state-empty vista-animada";

        const h3 = document.createElement("h3");
        h3.className = "state-title";
        h3.textContent = this.title;

        const p = document.createElement("p");
        p.className = "state-text";
        p.textContent = this.message;

        this.element.append(h3, p);

        if (this.actionLabel && this.onAction) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "btn btn-primary";
            btn.textContent = this.actionLabel;
            btn.onclick = () => this.onAction();
            this.element.appendChild(btn);
        }
    }

    destroy() {
        if (this.element && this.element.parentNode) {
            this.element.parentNode.removeChild(this.element);
        }
        this.element = null;
    }
}
