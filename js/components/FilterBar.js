// js/components/FilterBar.js

class FilterBar {
    constructor(container, props = {}) {
        this.container = container;
        this.fields = props.fields || []; // [{ key, label, type: "select"|"text"|"date", options: [{value, label}], placeholder }]
        this.values = { ...(props.values || {}) };
        this.onChange = typeof props.onChange === "function" ? props.onChange : () => {};

        this.element = null;
        this.render();
        this.container.appendChild(this.element);
    }

    render() {
        this.element = document.createElement("section");
        this.element.className = "filter-bar-card vista-animada";
        this.element.setAttribute("aria-label", "Filtros de búsqueda");

        const grid = document.createElement("div");
        grid.className = "filter-bar-grid";

        this.fields.forEach(field => {
            const group = document.createElement("div");
            group.className = "form-group";

            const id = `filter-${field.key}`;
            const label = document.createElement("label");
            label.className = "form-label";
            label.htmlFor = id;
            label.textContent = field.label;

            let control;
            if (field.type === "select") {
                control = document.createElement("select");
                control.id = id;
                (field.options || []).forEach(opt => {
                    const optionEl = document.createElement("option");
                    optionEl.value = opt.value;
                    optionEl.textContent = opt.label;
                    if (String(this.values[field.key] ?? "") === String(opt.value)) {
                        optionEl.selected = true;
                    }
                    control.appendChild(optionEl);
                });
                control.onchange = () => {
                    this.values[field.key] = control.value;
                    this.onChange({ ...this.values });
                };
            } else {
                control = document.createElement("input");
                control.type = field.type || "text";
                control.id = id;
                if (field.placeholder) control.placeholder = field.placeholder;
                control.value = this.values[field.key] ?? "";
                control.oninput = () => {
                    this.values[field.key] = control.value;
                    this.onChange({ ...this.values });
                };
            }

            group.append(label, control);
            grid.appendChild(group);
        });

        const actions = document.createElement("div");
        actions.className = "filter-bar-actions";

        const btnReset = document.createElement("button");
        btnReset.type = "button";
        btnReset.className = "btn btn-secondary btn-sm";
        btnReset.textContent = "Limpiar filtros";
        btnReset.onclick = () => {
            this.fields.forEach(f => {
                this.values[f.key] = f.defaultValue ?? "";
            });
            this.rebuild();
            this.onChange({ ...this.values });
        };

        actions.appendChild(btnReset);
        this.element.append(grid, actions);
    }

    rebuild() {
        const parent = this.element.parentNode;
        if (!parent) return;
        const next = this.element.nextSibling;
        this.destroy();
        this.render();
        parent.insertBefore(this.element, next);
    }

    destroy() {
        if (this.element && this.element.parentNode) {
            this.element.parentNode.removeChild(this.element);
        }
        this.element = null;
    }
}
