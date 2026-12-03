// js/components/LoadingState.js

class LoadingState {
    constructor(container, props = {}) {
        this.container = container;
        this.message = props.message || "Cargando datos...";
        this.element = null;

        this.render();
        this.container.appendChild(this.element);
    }

    render() {
        this.element = document.createElement("div");
        this.element.className = "state-box state-loading vista-animada";
        this.element.setAttribute("role", "status");

        const spinner = document.createElement("div");
        spinner.className = "spinner-ring";

        const text = document.createElement("p");
        text.className = "state-text";
        text.textContent = this.message;

        this.element.append(spinner, text);
    }

    destroy() {
        if (this.element && this.element.parentNode) {
            this.element.parentNode.removeChild(this.element);
        }
        this.element = null;
    }
}
