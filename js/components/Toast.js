// js/components/Toast.js

class Toast {
    static show(message, type = "info", duration = 3500) {
        const root = document.getElementById("app-toast-root");
        if (!root) return;

        const item = document.createElement("div");
        item.className = `toast-item toast-${type} vista-animada`;
        item.setAttribute("role", "status");

        const span = document.createElement("span");
        span.textContent = message;

        const btnClose = document.createElement("button");
        btnClose.type = "button";
        btnClose.className = "toast-close";
        btnClose.setAttribute("aria-label", "Cerrar notificación");
        btnClose.textContent = "×";

        const remove = () => {
            if (item.parentNode) item.parentNode.removeChild(item);
        };

        btnClose.onclick = remove;
        item.append(span, btnClose);
        root.appendChild(item);

        setTimeout(remove, duration);
    }
}
