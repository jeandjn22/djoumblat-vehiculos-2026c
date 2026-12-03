
// js/views/PartsView.js

class PartsView {

    // =========================================================
    // CONSTRUCTOR
    // =========================================================

    constructor(container, props = {}) {
        this.container = container;
        this.router = props.router;
        this.openCreateOnInit = Boolean(props.openCreate);
        this.prefs = StorageService.getPreferences();

        this.data = {
            vehicles: [],
            services: [],
            parts: []
        };

        this.filters = {
            vehicleId: "",
            category: "",
            date: "",
            supplier: "",
            status: "",
            search: ""
        };

        this.filterBar = null;
        this.stateComp = null;
        this.activeModal = null;
        this.element = null;

        this.renderBase();
        this.container.appendChild(this.element);

        this.loadData();
    }

    // =========================================================
    // ESTRUCTURA BASE DE LA VISTA
    // =========================================================

    renderBase() {
        this.element = document.createElement("div");
        this.element.className = "vista-animada";

        // Encabezado

        const header = document.createElement("div");
        header.className = "view-header";

        const h1 = document.createElement("h1");
        h1.className = "view-title";
        h1.textContent = "Repuestos e insumos";

        const btnNew = document.createElement("button");
        btnNew.type = "button";
        btnNew.className = "btn btn-primary";
        btnNew.textContent = "+ Registrar repuesto";
        btnNew.onclick = () => this.openPartModal(null);

        header.append(h1, btnNew);

        // Contenedores de contenido

        const summarySlot = document.createElement("div");
        summarySlot.className = "parts-summary-slot";

        const filterSlot = document.createElement("div");
        filterSlot.className = "parts-filter-slot";

        const listSlot = document.createElement("div");
        listSlot.className = "parts-list-slot";

        this.element.append(
            header,
            summarySlot,
            filterSlot,
            listSlot
        );
    }

    // =========================================================
    // CARGA DE DATOS
    // =========================================================

    async loadData() {
        const slot = this.element.querySelector(".parts-list-slot");

        this.clearList();

        this.stateComp = new LoadingState(slot, {
            message: "Cargando repuestos..."
        });

        try {
            this.prefs = StorageService.getPreferences();

            const [vehicles, services, parts] = await Promise.all([
                dbService.getAll("vehicles"),
                dbService.getAll("services"),
                dbService.getAll("parts")
            ]);

            // Ordenar por fecha y fecha de creación

            parts.sort((a, b) =>
                b.date.localeCompare(a.date) ||
                (b.createdAt || "").localeCompare(a.createdAt || "")
            );

            this.data = {
                vehicles,
                services,
                parts
            };

            // Crear filtros solamente una vez

            if (!this.filterBar) {
                this.mountFilterBar();
            }

            this.renderPendingSummary();
            this.renderList();

            // Abrir modal automáticamente si fue solicitado

            if (this.openCreateOnInit) {
                this.openCreateOnInit = false;
                this.openPartModal(null);
            }

        } catch (err) {
            this.clearList();

            this.stateComp = new ErrorState(slot, {
                message: err.message,
                onRetry: () => this.loadData()
            });
        }
    }

    // =========================================================
    // MAPA DE SERVICIOS ASOCIADOS
    // =========================================================

    getLinkedServiceMap() {
        const map = new Map();

        this.data.services.forEach(srv => {
            (srv.partIds || []).forEach(pId => {
                map.set(pId, srv);
            });
        });

        return map;
    }

    // =========================================================
    // RESUMEN DE REPUESTOS PENDIENTES
    // =========================================================

    renderPendingSummary() {
        const slot = this.element.querySelector(".parts-summary-slot");

        while (slot.firstChild) {
            slot.removeChild(slot.firstChild);
        }

        const linkedMap = this.getLinkedServiceMap();

        const pending = this.data.parts.filter(
            p => !linkedMap.has(p.id)
        );

        const pendingTotal = DomainService.round2(
            pending.reduce(
                (acc, p) => acc + (Number(p.totalCost) || 0),
                0
            )
        );

        const card = document.createElement("div");
        card.className = "kpi-card";
        card.style.marginBottom = "1.25rem";

        const lbl = document.createElement("div");
        lbl.className = "kpi-label";
        lbl.textContent =
            "Repuestos pendientes por asociar (Informativo — no suma al Resumen)";

        const val = document.createElement("div");
        val.className = "kpi-value";

        val.textContent = `
            ${pending.length} repuesto(s) •
            ${DomainService.formatCurrency(
                pendingTotal,
                this.prefs.currency
            )}
        `.replace(/\s+/g, " ").trim();

        card.append(lbl, val);
        slot.appendChild(card);
    }

    // =========================================================
    // BARRA DE FILTROS
    // =========================================================

    mountFilterBar() {
        const slot = this.element.querySelector(".parts-filter-slot");

        this.filterBar = new FilterBar(slot, {
            values: this.filters,

            fields: [

                // Filtro por vehículo

                {
                    key: "vehicleId",
                    label: "Vehículo",
                    type: "select",

                    options: [
                        { value: "", label: "Todos" },
                        { value: "none", label: "Sin vehículo asignado" },

                        ...this.data.vehicles.map(v => ({
                            value: String(v.id),
                            label: v.alias
                        }))
                    ]
                },

                // Filtro por categoría

                {
                    key: "category",
                    label: "Categoría",
                    type: "select",

                    options: [
                        { value: "", label: "Todas" },

                        ...PART_CATEGORIES.map(c => ({
                            value: c,
                            label: c
                        }))
                    ]
                },

                // Filtro por fecha

                {
                    key: "date",
                    label: "Fecha",
                    type: "date"
                },

                // Filtro por proveedor

                {
                    key: "supplier",
                    label: "Proveedor",
                    type: "text",
                    placeholder: "Filtrar proveedor..."
                },

                // Filtro por estado

                {
                    key: "status",
                    label: "Estado",
                    type: "select",

                    options: [
                        { value: "", label: "Todos" },
                        { value: "associated", label: "Asociado a servicio" },
                        { value: "pending", label: "Pendiente" }
                    ]
                },

                // Búsqueda general

                {
                    key: "search",
                    label: "Buscar",
                    type: "text",
                    placeholder: "Nombre, marca, N° parte..."
                }
            ],

            onChange: (newFilters) => {
                this.filters = newFilters;
                this.renderList();
            }
        });
    }

    // =========================================================
    // RENDERIZADO Y FILTRADO DE REPUESTOS
    // =========================================================

    renderList() {
        const slot = this.element.querySelector(".parts-list-slot");

        this.clearList();

        // Comprobar si existen repuestos

        if (this.data.parts.length === 0) {
            this.stateComp = new EmptyState(slot, {
                title: "Sin repuestos registrados",
                message: "Registra piezas, consumibles o accesorios comprados para tus vehículos.",
                actionLabel: "Registrar repuesto",
                onAction: () => this.openPartModal(null)
            });

            return;
        }

        const linkedMap = this.getLinkedServiceMap();

        const q = this.filters.search.trim().toLowerCase();
        const supQ = this.filters.supplier.trim().toLowerCase();

        // Aplicar filtros

        const filtered = this.data.parts.filter(p => {

            const isLinked = linkedMap.has(p.id);

            // Vehículo

            if (this.filters.vehicleId === "none" && p.vehicleId) {
                return false;
            }

            if (
                this.filters.vehicleId &&
                this.filters.vehicleId !== "none" &&
                String(p.vehicleId) !== this.filters.vehicleId
            ) {
                return false;
            }

            // Categoría

            if (
                this.filters.category &&
                p.category !== this.filters.category
            ) {
                return false;
            }

            // Fecha

            if (
                this.filters.date &&
                p.date !== this.filters.date
            ) {
                return false;
            }

            // Proveedor

            if (
                supQ &&
                !(p.supplier || "").toLowerCase().includes(supQ)
            ) {
                return false;
            }

            // Estado

            if (
                this.filters.status === "associated" &&
                !isLinked
            ) {
                return false;
            }

            if (
                this.filters.status === "pending" &&
                isLinked
            ) {
                return false;
            }

            // Búsqueda general

            if (q) {
                const hay = `
                    ${p.name}
                    ${p.brand || ""}
                    ${p.partNumber || ""}
                    ${p.supplier || ""}
                `.toLowerCase();

                if (!hay.includes(q)) {
                    return false;
                }
            }

            return true;
        });

        // Estado sin coincidencias

        if (filtered.length === 0) {
            this.stateComp = new EmptyState(slot, {
                title: "Sin coincidencias",
                message: "Ningún repuesto cumple con los filtros seleccionados."
            });

            return;
        }

        // Preparar datos auxiliares

        const vehMap = new Map(
            this.data.vehicles.map(v => [v.id, v.alias])
        );

        const { currency, dateFormat } = this.prefs;

        // Crear tabla

        const wrap = document.createElement("div");
        wrap.className = "table-wrap";

        const table = document.createElement("table");
        table.className = "data-table";

        // Encabezado de tabla

        const thead = document.createElement("thead");
        const trH = document.createElement("tr");

        [
            "Nombre",
            "Vehículo",
            "Categoría",
            "Fecha",
            "Cantidad",
            "Costo total",
            "Estado",
            "Acciones"
        ].forEach(col => {

            const th = document.createElement("th");
            th.textContent = col;

            trH.appendChild(th);
        });

        thead.appendChild(trH);

        // Cuerpo de tabla

        const tbody = document.createElement("tbody");

        filtered.forEach(part => {

            const tr = document.createElement("tr");

            const linkedSrv = linkedMap.get(part.id);

            // Nombre

            const tdName = document.createElement("td");
            tdName.textContent = part.name;

            // Vehículo

            const tdVeh = document.createElement("td");

            tdVeh.textContent = part.vehicleId
                ? (vehMap.get(part.vehicleId) || "—")
                : "Sin asignar";

            // Categoría

            const tdCat = document.createElement("td");
            tdCat.textContent = part.category;

            // Fecha

            const tdDate = document.createElement("td");
            tdDate.textContent = DomainService.formatDate(
                part.date,
                dateFormat
            );

            // Cantidad

            const tdQty = document.createElement("td");
            tdQty.textContent = String(part.quantity);

            // Costo total

            const tdCost = document.createElement("td");

            tdCost.textContent = DomainService.formatCurrency(
                part.totalCost,
                currency
            );

            // Estado

            const tdStatus = document.createElement("td");

            const badge = document.createElement("span");

            badge.className = `
                badge-pill
                ${linkedSrv ? "badge-completed" : "badge-pending"}
            `.replace(/\s+/g, " ").trim();

            badge.textContent = linkedSrv
                ? `Asociado (Srv #${linkedSrv.id})`
                : "Pendiente";

            tdStatus.appendChild(badge);

            // Acciones

            const tdAct = document.createElement("td");
            tdAct.className = "view-actions";

            // Botón detalle

            const btnDet = document.createElement("a");
            btnDet.href = `#part/${part.id}`;
            btnDet.className = "btn btn-primary btn-sm";
            btnDet.textContent = "Detalle";

            // Botón editar

            const btnEdit = document.createElement("button");
            btnEdit.type = "button";
            btnEdit.className = "btn btn-secondary btn-sm";
            btnEdit.textContent = "Editar";
            btnEdit.onclick = () => this.openPartModal(part);

            // Botón eliminar

            const btnDel = document.createElement("button");
            btnDel.type = "button";
            btnDel.className = "btn btn-danger btn-sm";
            btnDel.textContent = "Eliminar";

            btnDel.onclick = () => {
                this.confirmDelete(part, linkedSrv);
            };

            tdAct.append(btnDet, btnEdit, btnDel);

            // Agregar fila

            tr.append(
                tdName,
                tdVeh,
                tdCat,
                tdDate,
                tdQty,
                tdCost,
                tdStatus,
                tdAct
            );

            tbody.appendChild(tr);
        });

        table.append(thead, tbody);
        wrap.appendChild(table);

        slot.appendChild(wrap);
    }

    // =========================================================
    // MODAL: REGISTRAR / EDITAR REPUESTO
    // =========================================================

    openPartModal(existingPart) {

        const isEdit = Boolean(existingPart);

        // Vehículos activos o vehículo actual del repuesto

        const activeVehicles = this.data.vehicles.filter(v =>
            v.active || v.id === existingPart?.vehicleId
        );

        this.activeModal = new Modal({
            title: isEdit
                ? `Editar: ${existingPart.name}`
                : "Registrar repuesto",

            onClose: () => {
                this.activeModal = null;
            }
        });

        const form = document.createElement("form");
        form.noValidate = true;

        const grid = document.createElement("div");
        grid.className = "form-grid";

        // -----------------------------------------------------
        // CAMPOS DEL FORMULARIO
        // -----------------------------------------------------

        const fName = this.makeInput(
            "name",
            "Nombre del repuesto *",
            "text",
            existingPart?.name || ""
        );

        const fVeh = this.makeSelect(
            "vehicleId",
            "Vehículo (opcional)",

            [
                {
                    value: "",
                    label: "Sin vehículo asignado"
                },

                ...activeVehicles.map(v => ({
                    value: String(v.id),
                    label: v.alias
                }))
            ],

            existingPart?.vehicleId
                ? String(existingPart.vehicleId)
                : ""
        );

        const fCat = this.makeSelect(
            "category",
            "Categoría *",

            PART_CATEGORIES.map(c => ({
                value: c,
                label: c
            })),

            existingPart?.category || "Repuesto"
        );

        const fDate = this.makeInput(
            "date",
            "Fecha de compra *",
            "date",
            existingPart?.date || new Date().toISOString().slice(0, 10)
        );

        const fBrand = this.makeInput(
            "brand",
            "Marca (opcional)",
            "text",
            existingPart?.brand || ""
        );

        const fPartNum = this.makeInput(
            "partNumber",
            "N° de parte (opcional)",
            "text",
            existingPart?.partNumber || ""
        );

        const fQty = this.makeInput(
            "quantity",
            "Cantidad *",
            "number",
            existingPart?.quantity ?? 1
        );

        const fUnit = this.makeInput(
            "unitCost",
            "Costo unitario *",
            "number",
            existingPart?.unitCost ?? 0
        );

        fUnit.input.step = "0.01";

        const fTot = this.makeInput(
            "totalCost",
            "Costo total (editable) *",
            "number",
            existingPart?.totalCost ?? 0
        );

        fTot.input.step = "0.01";

        const fSup = this.makeInput(
            "supplier",
            "Proveedor (opcional)",
            "text",
            existingPart?.supplier || ""
        );

        const fNotes = this.makeInput(
            "notes",
            "Notas (opcional)",
            "text",
            existingPart?.notes || ""
        );

        fNotes.wrap.style.marginTop = "0.75rem";

        // -----------------------------------------------------
        // RECÁLCULO AUTOMÁTICO DEL COSTO TOTAL
        // -----------------------------------------------------

        const recalc = () => {

            const q = Number(fQty.input.value) || 0;
            const u = Number(fUnit.input.value) || 0;

            fTot.iValue = DomainService.round2(q * u);
            fTot.input.value = fTot.iValue;
        };

        fQty.input.oninput = recalc;
        fUnit.input.oninput = recalc;

        // Organizar campos

        grid.append(
            fName.wrap,
            fVeh.wrap,
            fCat.wrap,
            fDate.wrap,
            fBrand.wrap,
            fPartNum.wrap,
            fQty.wrap,
            fUnit.wrap,
            fTot.wrap,
            fSup.wrap
        );

        // -----------------------------------------------------
        // BOTONES DEL MODAL
        // -----------------------------------------------------

        const actions = document.createElement("div");
        actions.className = "modal-actions-row";

        const btnCancel = document.createElement("button");
        btnCancel.type = "button";
        btnCancel.className = "btn btn-secondary";
        btnCancel.textContent = "Cancelar";
        btnCancel.onclick = () => this.activeModal.close();

        const btnSave = document.createElement("button");
        btnSave.type = "submit";
        btnSave.className = "btn btn-primary";

        btnSave.textContent = isEdit
            ? "Guardar cambios"
            : "Guardar repuesto";

        actions.append(btnCancel, btnSave);

        form.append(grid, fNotes.wrap, actions);

        // -----------------------------------------------------
        // VALIDACIÓN Y ENVÍO DEL FORMULARIO
        // -----------------------------------------------------

        form.onsubmit = async (e) => {

            e.preventDefault();

            // Limpiar errores anteriores

            [fName, fDate, fQty, fUnit, fTot].forEach(f => {
                f.errorEl.textContent = "";
            });

            // Obtener valores

            const name = fName.input.value.trim();

            const vehicleId = fVeh.input.value
                ? Number(fVeh.input.value)
                : null;

            const date = fDate.input.value;

            const quantity = Number(fQty.input.value);
            const unitCost = Number(fUnit.input.value);
            const totalCost = Number(fTot.input.value);

            let valid = true;

            // Validar nombre

            if (name.length < 1 || name.length > 60) {
                fName.errorEl.textContent =
                    "El nombre es obligatorio (1 a 60 caracteres).";

                valid = false;
            }

            // Validar fecha

            if (
                !date ||
                date > new Date().toISOString().slice(0, 10)
            ) {
                fDate.errorEl.textContent =
                    "La fecha es obligatoria y no puede ser futura.";

                valid = false;
            }

            // Validar cantidad

            if (!Number.isInteger(quantity) || quantity < 1) {
                fQty.errorEl.textContent =
                    "La cantidad debe ser un entero ≥ 1.";

                valid = false;
            }

            // Validar costos

            if (
                !Number.isFinite(unitCost) ||
                unitCost < 0 ||
                !Number.isFinite(totalCost) ||
                totalCost < 0
            ) {
                fTot.errorEl.textContent =
                    "Los costos deben ser ≥ 0.";

                valid = false;
            }

            if (!valid) return;

            btnSave.disabled = true;

            try {

                // Preparar información del repuesto

                const payload = {
                    ...(existingPart || {}),

                    vehicleId,
                    date,
                    name,

                    category: fCat.input.value,
                    brand: fBrand.input.value.trim(),
                    partNumber: fPartNum.input.value.trim(),

                    quantity,

                    unitCost: DomainService.round2(unitCost),
                    totalCost: DomainService.round2(totalCost),

                    supplier: fSup.input.value.trim(),
                    notes: fNotes.input.value.trim()
                };

                // Guardar o actualizar

                if (isEdit) {

                    await dbService.update("parts", payload);

                    Toast.show(
                        "Repuesto actualizado.",
                        "success"
                    );

                } else {

                    await dbService.add("parts", payload);

                    Toast.show(
                        "Repuesto registrado.",
                        "success"
                    );
                }

                this.activeModal.close();

                await this.loadData();

            } catch (err) {

                btnSave.disabled = false;

                Toast.show(err.message, "error");
            }
        };

        this.activeModal.setContent(form);
    }

    // =========================================================
    // ELIMINAR REPUESTO
    // =========================================================

    async confirmDelete(part, linkedSrv) {

        const confirmed = await ConfirmDialog.ask({

            title: `Eliminar "${part.name}"`,

            message: "¿Confirmas eliminar este repuesto?",

            impactDetails: linkedSrv
                ? [
                    `Está asociado al servicio #${linkedSrv.id}. Al eliminarlo se quitará su referencia y se recalculará el servicio.`
                ]
                : [],

            confirmText: "Eliminar repuesto"
        });

        if (!confirmed) return;

        try {

            await dbService.deletePartAndUnlink(part.id);

            Toast.show(
                "Repuesto eliminado.",
                "success"
            );

            await this.loadData();

        } catch (err) {

            Toast.show(err.message, "error");
        }
    }

    // =========================================================
    // GENERADOR REUTILIZABLE DE INPUTS
    // =========================================================

    makeInput(name, labelText, type, value) {

        const wrap = document.createElement("div");
        wrap.className = "form-group";

        const label = document.createElement("label");
        label.className = "form-label";
        label.htmlFor = `part-${name}`;
        label.textContent = labelText;

        const input = document.createElement("input");
        input.type = type;
        input.id = `part-${name}`;
        input.value = value;

        const errorEl = document.createElement("span");
        errorEl.className = "field-error";

        wrap.append(label, input, errorEl);

        return {
            wrap,
            input,
            errorEl
        };
    }

    // =========================================================
    // GENERADOR REUTILIZABLE DE SELECTS
    // =========================================================

    makeSelect(name, labelText, options, selectedValue) {

        const wrap = document.createElement("div");
        wrap.className = "form-group";

        const label = document.createElement("label");
        label.className = "form-label";
        label.htmlFor = `part-${name}`;
        label.textContent = labelText;

        const input = document.createElement("select");
        input.id = `part-${name}`;

        options.forEach(o => {

            const opt = document.createElement("option");

            opt.value = o.value;
            opt.textContent = o.label;

            if (o.value === selectedValue) {
                opt.selected = true;
            }

            input.appendChild(opt);
        });

        wrap.append(label, input);

        return {
            wrap,
            input
        };
    }

    // =========================================================
    // LIMPIEZA DE LA LISTA
    // =========================================================

    clearList() {

        if (this.stateComp) {
            this.stateComp.destroy();
            this.stateComp = null;
        }

        const slot = this.element?.querySelector(".parts-list-slot");

        if (slot) {
            while (slot.firstChild) {
                slot.removeChild(slot.firstChild);
            }
        }
    }

    // =========================================================
    // DESTRUCCIÓN DE LA VISTA
    // =========================================================

    destroy() {

        if (this.activeModal) {
            this.activeModal.destroy();
        }

        if (this.filterBar) {
            this.filterBar.destroy();
        }

        this.clearList();

        if (this.element && this.element.parentNode) {
            this.element.parentNode.removeChild(this.element);
        }

        this.element = null;
    }
}
