
// js/views/ServicesView.js

class ServicesView {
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
            type: "",
            category: "",
            status: "",
            from: "",
            to: "",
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

    renderBase() {
        this.element = document.createElement("div");
        this.element.className = "vista-animada";

        const header = document.createElement("div");
        header.className = "view-header";

        const h1 = document.createElement("h1");
        h1.className = "view-title";
        h1.textContent = "Servicios (Mantenimientos y Reparaciones)";

        const btnNew = document.createElement("button");
        btnNew.type = "button";
        btnNew.className = "btn btn-primary";
        btnNew.textContent = "+ Registrar servicio";
        btnNew.onclick = () => this.openServiceModal(null);

        header.append(h1, btnNew);

        const filterSlot = document.createElement("div");
        filterSlot.className = "services-filter-slot";

        const listSlot = document.createElement("div");
        listSlot.className = "services-list-slot";

        this.element.append(header, filterSlot, listSlot);
    }

    async loadData() {
        const slot = this.element.querySelector(".services-list-slot");

        this.clearList();

        this.stateComp = new LoadingState(slot, {
            message: "Cargando servicios..."
        });

        try {
            this.prefs = StorageService.getPreferences();

            const [vehicles, services, parts] = await Promise.all([
                dbService.getAll("vehicles"),
                dbService.getAll("services"),
                dbService.getAll("parts")
            ]);

            services.sort(
                (a, b) =>
                    b.date.localeCompare(a.date) ||
                    (b.createdAt || "").localeCompare(a.createdAt || "")
            );

            this.data = {
                vehicles,
                services,
                parts
            };

            if (!this.filterBar) {
                this.mountFilterBar();
            }

            this.renderList();

            if (this.openCreateOnInit) {
                this.openCreateOnInit = false;
                this.openServiceModal(null);
            }
        } catch (err) {
            this.clearList();

            this.stateComp = new ErrorState(slot, {
                message: err.message,
                onRetry: () => this.loadData()
            });
        }
    }

    mountFilterBar() {
        const slot = this.element.querySelector(".services-filter-slot");

        this.filterBar = new FilterBar(slot, {
            values: this.filters,
            fields: [
                {
                    key: "vehicleId",
                    label: "Vehículo",
                    type: "select",
                    options: [
                        { value: "", label: "Todos" },
                        ...this.data.vehicles.map(v => ({
                            value: String(v.id),
                            label: v.alias
                        }))
                    ]
                },
                {
                    key: "type",
                    label: "Tipo",
                    type: "select",
                    options: [
                        { value: "", label: "Todos" },
                        { value: "maintenance", label: "Mantenimiento" },
                        { value: "repair", label: "Reparación" }
                    ]
                },
                {
                    key: "category",
                    label: "Categoría",
                    type: "select",
                    options: [
                        { value: "", label: "Todas" },
                        ...SERVICE_CATEGORIES.map(c => ({
                            value: c,
                            label: c
                        }))
                    ]
                },
                {
                    key: "status",
                    label: "Estado",
                    type: "select",
                    options: [
                        { value: "", label: "Todos" },
                        { value: "completed", label: "Completado" },
                        { value: "pending", label: "Pendiente" }
                    ]
                },
                {
                    key: "from",
                    label: "Desde",
                    type: "date"
                },
                {
                    key: "to",
                    label: "Hasta",
                    type: "date"
                },
                {
                    key: "search",
                    label: "Buscar texto",
                    type: "text",
                    placeholder: "Descripción, taller o notas..."
                }
            ],
            onChange: (newFilters) => {
                this.filters = newFilters;
                this.renderList();
            }
        });
    }

    renderList() {
        const slot = this.element.querySelector(".services-list-slot");

        this.clearList();

        if (this.data.services.length === 0) {
            this.stateComp = new EmptyState(slot, {
                title: "Sin servicios registrados",
                message: "Registra mantenimientos preventivos o reparaciones de tus vehículos.",
                actionLabel: "Registrar servicio",
                onAction: () => this.openServiceModal(null)
            });

            return;
        }

        const q = this.filters.search.trim().toLowerCase();

        const filtered = this.data.services.filter(s => {
            if (
                this.filters.vehicleId &&
                String(s.vehicleId) !== this.filters.vehicleId
            ) {
                return false;
            }

            if (this.filters.type && s.type !== this.filters.type) {
                return false;
            }

            if (
                this.filters.category &&
                s.category !== this.filters.category
            ) {
                return false;
            }

            if (this.filters.status && s.status !== this.filters.status) {
                return false;
            }

            if (
                this.filters.from &&
                s.date < `${this.filters.from}T00:00`
            ) {
                return false;
            }

            if (
                this.filters.to &&
                s.date > `${this.filters.to}T23:59`
            ) {
                return false;
            }

            if (q) {
                const hay = `${s.description || ""} ${s.workshop || ""} ${s.notes || ""}`.toLowerCase();

                if (!hay.includes(q)) {
                    return false;
                }
            }

            return true;
        });

        if (filtered.length === 0) {
            this.stateComp = new EmptyState(slot, {
                title: "Sin resultados",
                message: "Ningún servicio coincide con los filtros seleccionados."
            });

            return;
        }

        const vehMap = new Map(
            this.data.vehicles.map(v => [v.id, v.alias])
        );

        const partsMap = new Map(
            this.data.parts.map(p => [p.id, p])
        );

        const { currency, distanceUnit, dateFormat } = this.prefs;

        const wrap = document.createElement("div");
        wrap.className = "table-wrap";

        const table = document.createElement("table");
        table.className = "data-table";

        const thead = document.createElement("thead");
        const trH = document.createElement("tr");

        [
            "Fecha",
            "Vehículo",
            "Tipo / Categoría",
            "Odómetro",
            "Estado",
            "Costo total",
            "Acciones"
        ].forEach(t => {
            const th = document.createElement("th");
            th.textContent = t;

            trH.appendChild(th);
        });

        thead.appendChild(trH);

        const tbody = document.createElement("tbody");

        filtered.forEach(srv => {
            const tr = document.createElement("tr");
            const total = DomainService.calculateServiceTotal(srv, partsMap);

            const tdDate = document.createElement("td");
            tdDate.textContent = DomainService.formatDateTime(
                srv.date,
                dateFormat
            );

            const tdVeh = document.createElement("td");
            tdVeh.textContent = vehMap.get(srv.vehicleId) || "—";

            const tdType = document.createElement("td");
            tdType.textContent = `${srv.type === "repair" ? "Reparación" : "Mantenimiento"} • ${srv.category}`;

            const tdOdo = document.createElement("td");
            tdOdo.textContent = DomainService.formatDistance(
                srv.odometer,
                distanceUnit
            );

            const tdStatus = document.createElement("td");

            const badge = document.createElement("span");
            badge.className = `badge-pill ${srv.status === "completed" ? "badge-completed" : "badge-pending"}`;
            badge.textContent = srv.status === "completed"
                ? "Completado"
                : "Pendiente";

            tdStatus.appendChild(badge);

            const tdCost = document.createElement("td");
            tdCost.textContent = srv.status === "completed"
                ? DomainService.formatCurrency(total, currency)
                : `${DomainService.formatCurrency(total, currency)} (No suma)`;

            const tdAct = document.createElement("td");
            tdAct.className = "view-actions";

            const btnDet = document.createElement("a");
            btnDet.href = `#service/${srv.id}`;
            btnDet.className = "btn btn-primary btn-sm";
            btnDet.textContent = "Detalle";

            const btnEdit = document.createElement("button");
            btnEdit.type = "button";
            btnEdit.className = "btn btn-secondary btn-sm";
            btnEdit.textContent = "Editar";
            btnEdit.onclick = () => this.openServiceModal(srv);

            const btnDel = document.createElement("button");
            btnDel.type = "button";
            btnDel.className = "btn btn-danger btn-sm";
            btnDel.textContent = "Eliminar";
            btnDel.onclick = () => this.confirmDelete(srv);

            tdAct.append(btnDet, btnEdit, btnDel);

            tr.append(
                tdDate,
                tdVeh,
                tdType,
                tdOdo,
                tdStatus,
                tdCost,
                tdAct
            );

            tbody.appendChild(tr);
        });

        table.append(thead, tbody);
        wrap.appendChild(table);
        slot.appendChild(wrap);
    }

    openServiceModal(existingSrv) {
        const isEdit = Boolean(existingSrv);

        const activeVehicles = this.data.vehicles.filter(
            v => v.active || v.id === existingSrv?.vehicleId
        );

        if (activeVehicles.length === 0) {
            Toast.show(
                "Debes tener al menos un vehículo activo para registrar un servicio.",
                "error"
            );

            return;
        }

        const unit = this.prefs.distanceUnit;

        this.activeModal = new Modal({
            title: isEdit
                ? `Editar servicio #${existingSrv.id}`
                : "Registrar servicio",
            onClose: () => {
                this.activeModal = null;
            }
        });

        const form = document.createElement("form");
        form.noValidate = true;

        const grid = document.createElement("div");
        grid.className = "form-grid";

        // Vehículo
        const grpVeh = this.makeSelect(
            "vehicleId",
            "Vehículo *",
            activeVehicles.map(v => ({
                value: String(v.id),
                label: v.alias
            })),
            String(existingSrv?.vehicleId || activeVehicles[0].id)
        );

        if (isEdit) {
            grpVeh.input.disabled = true;
        }

        // Tipo
        const grpType = this.makeSelect(
            "type",
            "Tipo *",
            [
                { value: "maintenance", label: "Mantenimiento" },
                { value: "repair", label: "Reparación" }
            ],
            existingSrv?.type || "maintenance"
        );

        // Categoría
        const grpCat = this.makeSelect(
            "category",
            "Categoría *",
            SERVICE_CATEGORIES.map(c => ({
                value: c,
                label: c
            })),
            existingSrv?.category || "General"
        );

        // Estado
        const grpStatus = this.makeSelect(
            "status",
            "Estado *",
            [
                { value: "completed", label: "Completado" },
                { value: "pending", label: "Pendiente" }
            ],
            existingSrv?.status || "completed"
        );

        // Fecha
        const grpDate = this.makeInput(
            "date",
            "Fecha y hora *",
            "datetime-local",
            existingSrv?.date || DomainService.nowLocalIso()
        );

        // Odómetro
        const initVeh = activeVehicles.find(
            v => v.id === Number(grpVeh.input.value)
        );

        const initOdo = existingSrv
            ? DomainService.toDisplayDistance(existingSrv.odometer, unit)
            : DomainService.toDisplayDistance(initVeh?.odometer || 0, unit);

        const grpOdo = this.makeInput(
            "odometer",
            `Odómetro (${unit}) *`,
            "number",
            initOdo
        );

        // Taller y Mano de obra
        const grpShop = this.makeInput(
            "workshop",
            "Taller / Lugar (opcional)",
            "text",
            existingSrv?.workshop || ""
        );

        const grpLabor = this.makeInput(
            "laborCost",
            "Mano de obra (opcional)",
            "number",
            existingSrv?.laborCost ?? 0
        );

        grpLabor.input.step = "0.01";

        grid.append(
            grpVeh.wrap,
            grpType.wrap,
            grpCat.wrap,
            grpStatus.wrap,
            grpDate.wrap,
            grpOdo.wrap,
            grpShop.wrap,
            grpLabor.wrap
        );

        const grpDesc = this.makeInput(
            "description",
            "Descripción del trabajo o falla",
            "text",
            existingSrv?.description || ""
        );

        grpDesc.wrap.style.marginTop = "0.75rem";

        // Tareas realizadas dinámicas
        const tasksSection = document.createElement("div");
        tasksSection.style.marginTop = "1rem";

        const tasksHeader = document.createElement("div");
        tasksHeader.className = "view-header";
        tasksHeader.style.marginBottom = "0.5rem";

        const lblTasks = document.createElement("strong");
        lblTasks.textContent = "Tareas realizadas";

        const btnAddTask = document.createElement("button");
        btnAddTask.type = "button";
        btnAddTask.className = "btn btn-secondary btn-sm";
        btnAddTask.textContent = "+ Agregar tarea";

        tasksHeader.append(lblTasks, btnAddTask);

        const tasksContainer = document.createElement("div");
        tasksContainer.style.display = "flex";
        tasksContainer.style.flexDirection = "column";
        tasksContainer.style.gap = "0.5rem";

        const laborWarning = document.createElement("p");
        laborWarning.className = "field-error hidden";
        laborWarning.textContent = "Aviso: Registraste mano de obra tanto en el campo general como dentro de las tareas. Se recomienda usar solo uno para evitar duplicar cargos.";

        const checkLaborConflict = () => {
            const generalLabor = Number(grpLabor.input.value) || 0;

            const taskCosts = Array.from(
                tasksContainer.querySelectorAll(".task-cost-input")
            ).some(inp => (Number(inp.value) || 0) > 0);

            laborWarning.classList.toggle(
                "hidden",
                !(generalLabor > 0 && taskCosts)
            );
        };

        grpLabor.input.oninput = checkLaborConflict;

        const addTaskRow = (task = {
            name: "",
            cost: 0,
            notes: ""
        }) => {
            const row = document.createElement("div");
            row.className = "form-grid";
            row.style.padding = "0.5rem";
            row.style.border = "1px solid var(--border)";
            row.style.borderRadius = "6px";

            const inpName = document.createElement("input");
            inpName.type = "text";
            inpName.placeholder = "Nombre de tarea *";
            inpName.value = task.name || "";

            const inpCost = document.createElement("input");
            inpCost.type = "number";
            inpCost.step = "0.01";
            inpCost.placeholder = "Costo";
            inpCost.className = "task-cost-input";
            inpCost.value = task.cost ?? 0;
            inpCost.oninput = checkLaborConflict;

            const inpNotes = document.createElement("input");
            inpNotes.type = "text";
            inpNotes.placeholder = "Notas";
            inpNotes.value = task.notes || "";

            const btnRem = document.createElement("button");
            btnRem.type = "button";
            btnRem.className = "btn btn-danger btn-sm";
            btnRem.textContent = "Quitar";
            btnRem.onclick = () => {
                row.remove();
                checkLaborConflict();
            };

            row.append(inpName, inpCost, inpNotes, btnRem);
            tasksContainer.appendChild(row);

            checkLaborConflict();
        };

        (existingSrv?.tasks || []).forEach(t => addTaskRow(t));

        btnAddTask.onclick = () => addTaskRow();

        tasksSection.append(
            tasksHeader,
            tasksContainer,
            laborWarning
        );

        const globalErr = document.createElement("p");
        globalErr.className = "field-error";
        globalErr.style.marginTop = "0.6rem";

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
            : "Guardar servicio";

        actions.append(btnCancel, btnSave);

        form.append(
            grid,
            grpDesc.wrap,
            tasksSection,
            globalErr,
            actions
        );

        form.onsubmit = async (e) => {
            e.preventDefault();

            [grpDate, grpOdo, grpLabor, grpDesc].forEach(f => {
                f.errorEl.textContent = "";
            });

            globalErr.textContent = "";

            const vehicleId = Number(grpVeh.input.value);
            const vehicle = this.data.vehicles.find(
                v => v.id === vehicleId
            );

            const type = grpType.input.value;
            const category = grpCat.input.value;
            const status = grpStatus.input.value;
            const date = grpDate.input.value;
            const workshop = grpShop.input.value.trim();
            const description = grpDesc.input.value.trim();
            const laborCost = Number(grpLabor.input.value);
            const rawOdo = Number(grpOdo.input.value);
            const odoKm = DomainService.toStorageKm(rawOdo, unit);

            const tasks = [];
            let tasksValid = true;

            tasksContainer.querySelectorAll(".form-grid").forEach(row => {
                const inputs = row.querySelectorAll("input");

                const tName = inputs[0].value.trim();
                const tCost = Number(inputs[1].value);
                const tNotes = inputs[2].value.trim();

                if (!tName || !Number.isFinite(tCost) || tCost < 0) {
                    tasksValid = false;
                }

                tasks.push({
                    name: tName,
                    cost: DomainService.round2(tCost),
                    notes: tNotes
                });
            });

            let valid = true;

            if (!date) {
                grpDate.errorEl.textContent = "La fecha es obligatoria.";
                valid = false;
            } else if (
                status === "completed" &&
                date > DomainService.nowLocalIso()
            ) {
                grpDate.errorEl.textContent = "Un servicio completado no puede tener fecha futura.";
                valid = false;
            }

            if (!Number.isFinite(rawOdo) || odoKm < 0) {
                grpOdo.errorEl.textContent = "Odómetro inválido.";
                valid = false;
            } else if (!isEdit && vehicle && odoKm < vehicle.odometer) {
                grpOdo.errorEl.textContent = `El odómetro no puede ser menor al actual (${DomainService.formatDistance(vehicle.odometer, unit)}).`;
                valid = false;
            }

            if (!Number.isFinite(laborCost) || laborCost < 0) {
                grpLabor.errorEl.textContent = "El costo de mano de obra debe ser ≥ 0.";
                valid = false;
            }

            if (!tasksValid) {
                globalErr.textContent = "Todas las tareas agregadas deben tener nombre y costo ≥ 0.";
                valid = false;
            }

            if (tasks.length === 0 && !description) {
                globalErr.textContent = "El servicio debe tener al menos una tarea o una descripción.";
                valid = false;
            }

            if (!valid) {
                return;
            }

            btnSave.disabled = true;

            try {
                const partsMap = new Map(
                    this.data.parts.map(p => [p.id, p])
                );

                const baseRecord = {
                    ...(existingSrv || {}),
                    vehicleId,
                    type,
                    category,
                    date,
                    odometer: odoKm,
                    workshop,
                    description,
                    tasks,
                    partIds: existingSrv?.partIds || [],
                    laborCost: DomainService.round2(laborCost),
                    status,
                    completedAt: status === "completed"
                        ? (
                            existingSrv?.completedAt ||
                            DomainService.nowLocalIso()
                        )
                        : null,
                    notes: existingSrv?.notes || ""
                };

                baseRecord.totalCost = DomainService.calculateServiceTotal(
                    baseRecord,
                    partsMap
                );

                if (isEdit) {
                    await dbService.update("services", baseRecord);
                } else {
                    await dbService.add("services", baseRecord);
                }

                // Actualizar odómetro del vehículo (monotónico)
                if (vehicle) {
                    const allSrvs = await dbService.getAll("services");
                    const allFuel = await dbService.getAll("fuelLogs");

                    const newMaxOdo = DomainService.recalculateVehicleOdometer(
                        vehicle,
                        allSrvs.filter(s => s.vehicleId === vehicle.id),
                        allFuel.filter(f => f.vehicleId === vehicle.id)
                    );

                    if (newMaxOdo !== vehicle.odometer) {
                        await dbService.update("vehicles", {
                            ...vehicle,
                            odometer: newMaxOdo
                        });
                    }
                }

                Toast.show(
                    isEdit
                        ? "Servicio actualizado."
                        : "Servicio registrado.",
                    "success"
                );

                this.activeModal.close();
                await this.loadData();
            } catch (err) {
                btnSave.disabled = false;
                Toast.show(err.message, "error");
            }
        };

        this.activeModal.setContent(form);
    }

    async confirmDelete(srv) {
        const linkedCount = (srv.partIds || []).length;

        const confirmed = await ConfirmDialog.ask({
            title: `Eliminar servicio #${srv.id}`,
            message: "¿Confirmas eliminar este servicio?",
            impactDetails: linkedCount > 0
                ? [
                    `${linkedCount} repuesto(s) asociado(s) no se eliminarán: volverán a quedar pendientes.`
                ]
                : [],
            confirmText: "Eliminar servicio"
        });

        if (!confirmed) {
            return;
        }

        try {
            await dbService.deleteServiceKeepPartsPending(srv.id);

            const vehicle = this.data.vehicles.find(
                v => v.id === srv.vehicleId
            );

            if (vehicle) {
                const [allSrvs, allFuel] = await Promise.all([
                    dbService.getAll("services"),
                    dbService.getAll("fuelLogs")
                ]);

                const recalc = DomainService.recalculateVehicleOdometer(
                    vehicle,
                    allSrvs.filter(s => s.vehicleId === vehicle.id),
                    allFuel.filter(f => f.vehicleId === vehicle.id)
                );

                await dbService.update("vehicles", {
                    ...vehicle,
                    odometer: recalc
                });
            }

            Toast.show(
                "Servicio eliminado. Sus repuestos quedaron pendientes.",
                "success"
            );

            await this.loadData();
        } catch (err) {
            Toast.show(err.message, "error");
        }
    }

    makeInput(name, labelText, type, value) {
        const wrap = document.createElement("div");
        wrap.className = "form-group";

        const label = document.createElement("label");
        label.className = "form-label";
        label.htmlFor = `srv-${name}`;
        label.textContent = labelText;

        const input = document.createElement("input");
        input.type = type;
        input.id = `srv-${name}`;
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

    makeSelect(name, labelText, options, selectedValue) {
        const wrap = document.createElement("div");
        wrap.className = "form-group";

        const label = document.createElement("label");
        label.className = "form-label";
        label.htmlFor = `srv-${name}`;
        label.textContent = labelText;

        const input = document.createElement("select");
        input.id = `srv-${name}`;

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

    clearList() {
        if (this.stateComp) {
            this.stateComp.destroy();
            this.stateComp = null;
        }

        const slot = this.element?.querySelector(".services-list-slot");

        if (slot) {
            while (slot.firstChild) {
                slot.removeChild(slot.firstChild);
            }
        }
    }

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
