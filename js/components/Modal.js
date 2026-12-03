// js/components/Modal.js

class Modal {
    constructor(props = {}) {
        this.root = document.getElementById("app-modal-root");
        this.title = props.title || "Ventana";
        this.onClose = typeof props.onClose === "function" ? props.onClose : null;
        this.previousFocus = document.activeElement;

        this.backdrop = null;
        this.dialog = null;
        this.bodyEl = null;
        this.handleKeyDown = this.onKeyDown.bind(this);

        this.render();
        this.bindEvents();
    }

    render() {
        this.backdrop = document.createElement("div");
        this.backdrop.className = "modal-backdrop vista-animada";

        this.dialog = document.createElement("div");
        this.dialog.className = "modal-card";
        this.dialog.setAttribute("role", "dialog");
        this.dialog.setAttribute("aria-modal", "true");

        const titleId = `modal-title-${Date.now()}`;
        this.dialog.setAttribute("aria-labelledby", titleId);

        const header = document.createElement("div");
        header.className = "modal-header";

        const h2 = document.createElement("h2");
        h2.id = titleId;
        h2.className = "modal-title";
        h2.textContent = this.title;

        const btnClose = document.createElement("button");
        btnClose.type = "button";
        btnClose.className = "btn-icon-close";
        btnClose.setAttribute("aria-label", "Cerrar ventana");
        btnClose.textContent = "×";
        btnClose.onclick = () => this.close();

        header.append(h2, btnClose);

        this.bodyEl = document.createElement("div");
        this.bodyEl.className = "modal-body";

        this.dialog.append(header, this.bodyEl);
        this.backdrop.appendChild(this.dialog);
        this.root.appendChild(this.backdrop);
    }

    setContent(nodeOrList) {
        while (this.bodyEl.firstChild) {
            this.bodyEl.removeChild(this.bodyEl.firstChild);
        }
        if (Array.isArray(nodeOrList)) {
            nodeOrList.forEach(n => this.bodyEl.appendChild(n));
        } else if (nodeOrList) {
            this.bodyEl.appendChild(nodeOrList);
        }
        this.focusFirstElement();
    }

    focusFirstElement() {
        const focusables = this.getFocusableElements();
        if (focusables.length > 0) {
            focusables[0].focus();
        }
    }

    getFocusableElements() {
        const selector = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
        return Array.from(this.dialog.querySelectorAll(selector));
    }

    onKeyDown(e) {
        if (e.key === "Escape") {
            e.preventDefault();
            this.close();
            return;
        }

        if (e.key === "Tab") {
            const focusables = this.getFocusableElements();
            if (focusables.length === 0) return;

            const first = focusables[0];
            const last = focusables[focusables.length - 1];

            if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first.focus();
            }
        }
    }

    bindEvents() {
        document.addEventListener("keydown", this.handleKeyDown);
        this.backdrop.addEventListener("click", (e) => {
            if (e.target === this.backdrop) this.close();
        });
    }

    close() {
        const cb = this.onClose;
        this.destroy();
        if (cb) cb();
    }

    destroy() {
        document.removeEventListener("keydown", this.handleKeyDown);
        if (this.backdrop && this.backdrop.parentNode) {
            this.backdrop.parentNode.removeChild(this.backdrop);
        }
        this.backdrop = null;
        if (this.previousFocus && typeof this.previousFocus.focus === "function") {
            this.previousFocus.focus();
        }
    }
}
