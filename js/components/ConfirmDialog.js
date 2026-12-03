// js/components/ConfirmDialog.js

class ConfirmDialog {
    static ask(options = {}) {
        return new Promise((resolve) => {
            const {
                title = "Confirmar acción",
                message = "¿Estás seguro de continuar?",
                impactDetails = [],
                confirmText = "Confirmar",
                cancelText = "Cancelar",
                danger = true,
                requireKeyword = ""
            } = options;

            let resolved = false;
            const finish = (result) => {
                if (resolved) return;
                resolved = true;
                modal.destroy();
                resolve(result);
            };

            const modal = new Modal({
                title,
                onClose: () => finish(false)
            });

            const container = document.createElement("div");
            container.className = "confirm-dialog-content";

            const pMsg = document.createElement("p");
            pMsg.className = "confirm-message";
            pMsg.textContent = message;
            container.appendChild(pMsg);

            if (impactDetails.length > 0) {
                const ul = document.createElement("ul");
                ul.className = "confirm-impact-list";
                impactDetails.forEach(item => {
                    const li = document.createElement("li");
                    li.textContent = item;
                    ul.appendChild(li);
                });
                container.appendChild(ul);
            }

            let inputKeyword = null;
            if (requireKeyword) {
                const label = document.createElement("label");
                label.className = "form-label";
                label.textContent = `Escribe "${requireKeyword}" para habilitar la confirmación:`;

                inputKeyword = document.createElement("input");
                inputKeyword.type = "text";
                inputKeyword.placeholder = requireKeyword;
                inputKeyword.autocomplete = "off";

                container.append(label, inputKeyword);
            }

            const actions = document.createElement("div");
            actions.className = "modal-actions-row";

            const btnCancel = document.createElement("button");
            btnCancel.type = "button";
            btnCancel.className = "btn btn-secondary";
            btnCancel.textContent = cancelText;
            btnCancel.onclick = () => finish(false);

            const btnConfirm = document.createElement("button");
            btnConfirm.type = "button";
            btnConfirm.className = danger ? "btn btn-danger" : "btn btn-primary";
            btnConfirm.textContent = confirmText;
            if (requireKeyword) btnConfirm.disabled = true;

            if (inputKeyword) {
                inputKeyword.oninput = () => {
                    btnConfirm.disabled = inputKeyword.value.trim() !== requireKeyword;
                };
            }

            btnConfirm.onclick = () => finish(true);

            actions.append(btnCancel, btnConfirm);
            container.appendChild(actions);

            modal.setContent(container);
        });
    }
}
