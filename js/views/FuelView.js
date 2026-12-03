
// js/views/FuelView.js

class FuelView {

    // =========================================================
    // 1. CONSTRUCTOR
    // =========================================================

    constructor(container, props = {}) {
        this.container = container;
        this.router = props.router;
        this.prefs = StorageService.getPreferences();

        this.data = {
            vehicles: [],
            fuelLogs: []
        };

        this.filters = {
            vehicleId: "",
            from: "",
            to: ""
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
    // 2. ESTRUCTURA BASE DE LA VISTA
    // =========================================================

    renderBase() {
        this.element = document.createElement("div");
        this.element.className = "vista-animada";

        // Header
        const header = document.createElement("div");
        header.className = "view-header";

        const h1 = document.createElement("h1");
        h1.className = "view-title";
        h1.textContent = "Cargas de combustible";

        const btnNew = document.createElement("button");
        btnNew.type = "button";
        btnNew.className = "btn btn-primary";
        btnNew.textContent = "+ Registrar carga";
        btnNew.onclick = () => this.openFuelModal(null);

        header.append(h1, btnNew);

        // Contenedores de contenido
        const summarySlot = document.createElement("div");
        summarySlot.className = "fuel-summary-slot";

        const filterSlot = document.createElement("div");
        filterSlot.className = "fuel-filter-slot";

        const listSlot = document.createElement("div");
        listSlot.className = "fuel-list-slot";

        this.element.append(
            header,
            summarySlot,
            filterSlot,
            listSlot
        );
    }


    // =========================================================
    // 3. CARGA DE DATOS
    // =========================================================

    async loadData() {
        const slot = this.element.querySelector(".fuel-list-slot");

        this.clearList();

        this.stateComp = new LoadingState(slot, {
            message: "Cargando cargas de combustible..."
        });

        try {
            this.prefs = StorageService.getPreferences();

            const [vehicles, fuelLogs] = await Promise.all([
                dbService.getAll("vehicles"),
                dbService.getAll("fuelLogs")
            ]);

            // Ordenar registros por fecha y creación
            fuelLogs.sort((a, b) =>
                b.date.localeCompare(a.date) ||
                (b.createdAt || "").localeCompare(a.createdAt || "")
            );

            this.data = {
                vehicles,
                fuelLogs
            };

            // Crear filtros una sola vez
            if (!this.filterBar) {
                this.mountFilterBar();
            }

            this.renderContent();

        } catch (err) {
            this.clearList();

            this.stateComp = new ErrorState(slot, {
                message: err.message,
                onRetry: () => this.loadData()
            });
        }
    }


    // =========================================================
    // 4. BARRA DE FILTROS
    // =========================================================

    mountFilterBar() {
        const slot = this.element.querySelector(".fuel-filter-slot");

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
                    key: "from",
                    label: "Desde",
                    type: "date"
                },
                {
                    key: "to",
                    label: "Hasta",
                    type: "date"
                }
            ],

            onChange: (newFilters) => {
                this.filters = newFilters;
                this.renderContent();
            }
        });
    }


    // =========================================================
    // 5. CÁLCULO DE RENDIMIENTO
    // =========================================================

    buildEfficiencyMapAllVehicles() {
        const combined = new Map();

        this.data.vehicles.forEach(v => {
            const vLogs = this.data.fuelLogs.filter(
                f => f.vehicleId === v.id
            );

            const effMap = DomainService.calculateFuelEfficiency(vLogs);

            effMap.forEach((val, key) => {
                combined.set(key, val);
            });
        });

        return combined;
    }


    // =========================================================
    // 6. RENDERIZADO DEL CONTENIDO
    // =========================================================

    renderContent() {
        const slot = this.element.querySelector(".fuel-list-slot");
        const sumSlot = this.element.querySelector(".fuel-summary-slot");

        this.clearList();

        // Limpiar resumen anterior
        while (sumSlot.firstChild) {
            sumSlot.removeChild(sumSlot.firstChild);
        }

        // Estado vacío: no existen registros
        if (this.data.fuelLogs.length === 0) {
            this.stateComp = new EmptyState(slot, {
                title: "Sin cargas registradas",
                message: "Registra las cargas de combustible para calcular el rendimiento tanque a tanque.",
                actionLabel: "Registrar carga",
                onAction: () => this.openFuelModal(null)
            });

            return;
        }

        // Aplicar filtros
        const filtered = this.data.fuelLogs.filter(f => {
            if (
                this.filters.vehicleId &&
                String(f.vehicleId) !== this.filters.vehicleId
            ) {
                return false;
            }

            if (
                this.filters.from &&
                f.date < `${this.filters.from}T00:00`
            ) {
                return false;
            }

            if (
                this.filters.to &&
                f.date > `${this.filters.to}T23:59`
            ) {
                return false;
            }

            return true;
        });

        const effMap = this.buildEfficiencyMapAllVehicles();

        const {
            currency,
            distanceUnit,
            dateFormat
        } = this.prefs;


        // -----------------------------------------------------
        // 6.1. CÁLCULO DE TOTALES DEL PERÍODO
        // -----------------------------------------------------

        const totalLiters = DomainService.round2(
            filtered.reduce(
                (acc, f) => acc + (Number(f.liters) || 0),
                0
            )
        );

        const totalCost = DomainService.round2(
            filtered.reduce(
                (acc, f) => acc + (Number(f.totalCost) || 0),
                0
            )
        );

        const validEffs = filtered
            .map(f => effMap.get(f.id))
            .filter(val =>
                val !== null &&
                val !== undefined &&
                Number.isFinite(val)
            );

        let avgEffText = "—";

        if (validEffs.length > 0) {
            const avgKmPerL =
                validEffs.reduce((a, b) => a + b, 0) /
                validEffs.length;

            const displayAvg = distanceUnit === "mi"
                ? avgKmPerL * 0.621371
                : avgKmPerL;

            avgEffText =
                `${DomainService.formatNumber(displayAvg, 2)} ${distanceUnit}/l`;
        }


        // -----------------------------------------------------
        // 6.2. TARJETAS KPI
        // -----------------------------------------------------

        const kpiGrid = document.createElement("section");
        kpiGrid.className = "kpi-grid";

        [
            {
                label: "Litros del período",
                value: `${DomainService.formatNumber(totalLiters, 2)} L`
            },
            {
                label: "Costo total",
                value: DomainService.formatCurrency(totalCost, currency)
            },
            {
                label: "Rendimiento promedio",
                value: avgEffText
            }
        ].forEach(k => {
            const c = document.createElement("div");
            c.className = "kpi-card";

            const l = document.createElement("div");
            l.className = "kpi-label";
            l.textContent = k.label;

            const v = document.createElement("div");
            v.className = "kpi-value";
            v.textContent = k.value;

            c.append(l, v);
            kpiGrid.appendChild(c);
        });

        sumSlot.appendChild(kpiGrid);


        // -----------------------------------------------------
        // 6.3. ESTADO SIN COINCIDENCIAS
        // -----------------------------------------------------

        if (filtered.length === 0) {
            this.stateComp = new EmptyState(slot, {
                title: "Sin coincidencias",
                message: "Ninguna carga de combustible coincide con los filtros aplicados."
            });

            return;
        }


        // -----------------------------------------------------
        // 6.4. PREPARACIÓN DE LA TABLA
        // -----------------------------------------------------

        const vehMap = new Map(
            this.data.vehicles.map(v => [v.id, v.alias])
        );

        const wrap = document.createElement("div");
        wrap.className = "table-wrap";

        const table = document.createElement("table");
        table.className = "data-table";

        // Encabezados
        const thead = document.createElement("thead");
        const trH = document.createElement("tr");

        [
            "Fecha",
            "Vehículo",
            "Odómetro",
            "Litros",
            "Tanque",
            "Costo total",
            `Rendimiento (${distanceUnit}/l)`,
            "Acciones"
        ].forEach(col => {
            const th = document.createElement("th");
            th.textContent = col;
            trH.appendChild(th);
        });

        thead.appendChild(trH);


        // -----------------------------------------------------
        // 6.5. FILAS DE REGISTROS
        // -----------------------------------------------------

        const tbody = document.createElement("tbody");

        filtered.forEach(log => {
            const tr = document.createElement("tr");

            // Rendimiento
            const rawEff = effMap.get(log.id);

            let effStr = "—";

            if (
                rawEff !== null &&
                rawEff !== undefined &&
                Number.isFinite(rawEff)
            ) {
                const converted = distanceUnit === "mi"
                    ? rawEff * 0.621371
                    : rawEff;

                effStr =
                    `${DomainService.formatNumber(converted, 2)} ${distanceUnit}/l`;
            }

            // Fecha
            const tdDate = document.createElement("td");
            tdDate.textContent = DomainService.formatDateTime(
                log.date,
                dateFormat
            );

            // Vehículo
            const tdVeh = document.createElement("td");
            tdVeh.textContent = vehMap.get(log.vehicleId) || "—";

            // Odómetro
            const tdOdo = document.createElement("td");
            tdOdo.textContent = DomainService.formatDistance(
                log.odometer,
                distanceUnit
            );

            // Litros
            const tdLit = document.createElement("td");
            tdLit.textContent =
                `${DomainService.formatNumber(log.liters, 2)} L`;

            // Tipo de carga
            const tdTank = document.createElement("td");

            const badge = document.createElement("span");
            badge.className = `badge-pill ${
                log.fullTank ? "badge-completed" : "badge-pending"
            }`;

            badge.textContent = log.fullTank ? "Lleno" : "Parcial";

            tdTank.appendChild(badge);

            // Costo
            const tdCost = document.createElement("td");
            tdCost.textContent = DomainService.formatCurrency(
                log.totalCost,
                currency
            );

            // Rendimiento
            const tdEff = document.createElement("td");
            tdEff.style.fontWeight = "700";
            tdEff.textContent = effStr;

            // Acciones
            const tdAct = document.createElement("td");
            tdAct.className = "view-actions";

            const btnEdit = document.createElement("button");
            btnEdit.type = "button";
            btnEdit.className = "btn btn-secondary btn-sm";
            btnEdit.textContent = "Editar";
            btnEdit.onclick = () => this.openFuelModal(log);

            const btnDel = document.createElement("button");
            btnDel.type = "button";
            btnDel.className = "btn btn-danger btn-sm";
            btnDel.textContent = "Eliminar";
            btnDel.onclick = () => this.confirmDelete(log);

            tdAct.append(btnEdit, btnDel);

            tr.append(
                tdDate,
                tdVeh,
                tdOdo,
                tdLit,
                tdTank,
                tdCost,
                tdEff,
                tdAct
            );

            tbody.appendChild(tr);
        });

        // Montar tabla
        table.append(thead, tbody);
        wrap.appendChild(table);
        slot.appendChild(wrap);
    }


    // =========================================================
    // 7. MODAL DE REGISTRO Y EDICIÓN
    // =========================================================

    openFuelModal(existingLog) {
        const isEdit = Boolean(existingLog);

        const activeVehicles = this.data.vehicles.filter(
            v => v.active || v.id === existingLog?.vehicleId
        );

        if (activeVehicles.length === 0) {
            Toast.show(
                "Debes tener al menos un vehículo activo para registrar una carga.",
                "error"
            );

            return;
        }

        const unit = this.prefs.distanceUnit;

        // Crear modal
        this.activeModal = new Modal({
            title: isEdit
                ? `Editar carga #${existingLog.id}`
                : "Registrar carga de combustible",

            onClose: () => {
                this.activeModal = null;
            }
        });

        const form = document.createElement("form");
        form.noValidate = true;

        const grid = document.createElement("div");
        grid.className = "form-grid";


        // -----------------------------------------------------
        // 7.1. CAMPOS DEL FORMULARIO
        // -----------------------------------------------------

        // Vehículo
        const grpVeh = this.makeSelect(
            "vehicleId",
            "Vehículo *",
            activeVehicles.map(v => ({
                value: String(v.id),
                label: v.alias
            })),
            String(existingLog?.vehicleId || activeVehicles[0].id)
        );

        if (isEdit) {
            grpVeh.input.disabled = true;
        }

        // Fecha y hora
        const grpDate = this.makeInput(
            "date",
            "Fecha y hora *",
            "datetime-local",
            existingLog?.date || DomainService.nowLocalIso()
        );

        // Odómetro
        const initVeh = activeVehicles.find(
            v => v.id === Number(grpVeh.input.value)
        );

        const initOdo = existingLog
            ? DomainService.toDisplayDistance(existingLog.odometer, unit)
            : DomainService.toDisplayDistance(initVeh?.odometer || 0, unit);

        const grpOdo = this.makeInput(
            "odometer",
            `Odómetro (${unit}) *`,
            "number",
            initOdo
        );

        // Litros
        const grpLiters = this.makeInput(
            "liters",
            "Litros *",
            "number",
            existingLog?.liters ?? ""
        );

        grpLiters.input.step = "0.01";

        // Precio por litro
        const grpPrice = this.makeInput(
            "pricePerLiter",
            "Precio por litro *",
            "number",
            existingLog?.pricePerLiter ?? 0
        );

        grpPrice.input.step = "0.01";

        // Costo total
        const grpTotal = this.makeInput(
            "totalCost",
            "Costo total (editable) *",
            "number",
            existingLog?.totalCost ?? 0
        );

        grpTotal.input.step = "0.01";


        // -----------------------------------------------------
        // 7.2. RECÁLCULO AUTOMÁTICO DEL COSTO
        // -----------------------------------------------------

        const recalc = () => {
            const l = Number(grpLiters.input.value) || 0;
            const p = Number(grpPrice.input.value) || 0;

            grpTotal.input.value = DomainService.round2(l * p);
        };

        grpLiters.input.oninput = recalc;
        grpPrice.input.oninput = recalc;


        // -----------------------------------------------------
        // 7.3. ESTACIÓN Y TANQUE LLENO
        // -----------------------------------------------------

        const grpStation = this.makeInput(
            "station",
            "Estación (opcional)",
            "text",
            existingLog?.station || ""
        );

        const chkWrap = document.createElement("div");
        chkWrap.className = "checkbox-row";

        const chkFull = document.createElement("input");
        chkFull.type = "checkbox";
        chkFull.id = "fuel-fullTank";
        chkFull.checked = existingLog
            ? Boolean(existingLog.fullTank)
            : true;

        const lblFull = document.createElement("label");
        lblFull.htmlFor = "fuel-fullTank";
        lblFull.className = "form-label";
        lblFull.textContent = "Tanque lleno";

        chkWrap.append(chkFull, lblFull);


        // -----------------------------------------------------
        // 7.4. NOTAS Y BOTONES
        // -----------------------------------------------------

        grid.append(
            grpVeh.wrap,
            grpDate.wrap,
            grpOdo.wrap,
            grpLiters.wrap,
            grpPrice.wrap,
            grpTotal.wrap,
            grpStation.wrap,
            chkWrap
        );

        const grpNotes = this.makeInput(
            "notes",
            "Notas (opcional)",
            "text",
            existingLog?.notes || ""
        );

        grpNotes.wrap.style.marginTop = "0.75rem";

        const actions = document.createElement("div");
        actions.className = "modal-actions-row";

        const btnC = document.createElement("button");
        btnC.type = "button";
        btnC.className = "btn btn-secondary";
        btnC.textContent = "Cancelar";
        btnC.onclick = () => this.activeModal.close();

        const btnS = document.createElement("button");
        btnS.type = "submit";
        btnS.className = "btn btn-primary";
        btnS.textContent = isEdit
            ? "Guardar cambios"
            : "Registrar carga";

        actions.append(btnC, btnS);

        form.append(
            grid,
            grpNotes.wrap,
            actions
        );


        // -----------------------------------------------------
        // 7.5. VALIDACIÓN Y ENVÍO DEL FORMULARIO
        // -----------------------------------------------------

        form.onsubmit = async (e) => {
            e.preventDefault();

            // Limpiar errores anteriores
            [
                grpDate,
                grpOdo,
                grpLiters,
                grpPrice,
                grpTotal
            ].forEach(f => {
                f.errorEl.textContent = "";
            });

            // Obtener valores
            const vehicleId = Number(grpVeh.input.value);

            const vehicle = this.data.vehicles.find(
                v => v.id === vehicleId
            );

            const date = grpDate.input.value;

            const rawOdo = Number(grpOdo.input.value);
            const odoKm = DomainService.toStorageKm(rawOdo, unit);

            const liters = Number(grpLiters.input.value);
            const pricePerLiter = Number(grpPrice.input.value);
            const totalCost = Number(grpTotal.input.value);

            let valid = true;


            // Validar fecha
            if (!date || date > DomainService.nowLocalIso()) {
                grpDate.errorEl.textContent =
                    "La fecha es obligatoria y no puede ser futura.";

                valid = false;
            }

            // Validar odómetro
            if (!Number.isFinite(rawOdo) || odoKm < 0) {
                grpOdo.errorEl.textContent = "Odómetro inválido.";
                valid = false;

            } else if (
                !isEdit &&
                vehicle &&
                odoKm < vehicle.odometer
            ) {
                grpOdo.errorEl.textContent =
                    `El odómetro no puede ser menor al actual (${DomainService.formatDistance(vehicle.odometer, unit)}).`;

                valid = false;
            }

            // Validar litros
            if (
                !Number.isFinite(liters) ||
                liters <= 0 ||
                liters > 500
            ) {
                grpLiters.errorEl.textContent =
                    "Los litros deben ser mayores a 0 y máximo 500.";

                valid = false;
            }

            // Validar precio y costo
            if (
                !Number.isFinite(pricePerLiter) ||
                pricePerLiter < 0 ||
                !Number.isFinite(totalCost) ||
                totalCost < 0
            ) {
                grpTotal.errorEl.textContent =
                    "El precio y el costo total deben ser ≥ 0.";

                valid = false;
            }

            if (!valid) return;


            // -------------------------------------------------
            // 7.6. GUARDAR REGISTRO
            // -------------------------------------------------

            btnS.disabled = true;

            try {
                const payload = {
                    ...(existingLog || {}),

                    vehicleId,
                    date,
                    odometer: odoKm,
                    liters: DomainService.round2(liters),
                    pricePerLiter: DomainService.round2(pricePerLiter),
                    totalCost: DomainService.round2(totalCost),
                    station: grpStation.input.value.trim(),
                    fullTank: chkFull.checked,
                    notes: grpNotes.input.value.trim()
                };

                if (isEdit) {
                    await dbService.update("fuelLogs", payload);
                } else {
                    await dbService.add("fuelLogs", payload);
                }


                // -------------------------------------------------
                // 7.7. RECALCULAR ODÓMETRO DEL VEHÍCULO
                // -------------------------------------------------

                if (vehicle) {
                    const [allSrvs, allFuel] = await Promise.all([
                        dbService.getAll("services"),
                        dbService.getAll("fuelLogs")
                    ]);

                    const newMaxOdo =
                        DomainService.recalculateVehicleOdometer(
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
                    isEdit ? "Carga actualizada." : "Carga registrada.",
                    "success"
                );

                this.activeModal.close();

                await this.loadData();

            } catch (err) {
                btnS.disabled = false;
                Toast.show(err.message, "error");
            }
        };

        this.activeModal.setContent(form);
    }


    // =========================================================
    // 8. ELIMINACIÓN DE REGISTROS
    // =========================================================

    async confirmDelete(log) {
        const confirmed = await ConfirmDialog.ask({
            title: `Eliminar carga #${log.id}`,
            message: "¿Confirmas eliminar este registro de combustible? Se recalculará el odómetro del vehículo y el rendimiento tanque a tanque.",
            confirmText: "Eliminar carga"
        });

        if (!confirmed) return;

        try {
            await dbService.deleteSingle("fuelLogs", log.id);

            const vehicle = this.data.vehicles.find(
                v => v.id === log.vehicleId
            );

            if (vehicle) {
                const [allSrvs, allFuel] = await Promise.all([
                    dbService.getAll("services"),
                    dbService.getAll("fuelLogs")
                ]);

                const recalc =
                    DomainService.recalculateVehicleOdometer(
                        vehicle,
                        allSrvs.filter(s => s.vehicleId === vehicle.id),
                        allFuel.filter(f => f.vehicleId === vehicle.id)
                    );

                await dbService.update("vehicles", {
                    ...vehicle,
                    odometer: recalc
                });
            }

            Toast.show("Carga eliminada.", "success");

            await this.loadData();

        } catch (err) {
            Toast.show(err.message, "error");
        }
    }


    // =========================================================
    // 9. HELPERS: CAMPOS DEL FORMULARIO
    // =========================================================

    makeInput(name, labelText, type, value) {
        const wrap = document.createElement("div");
        wrap.className = "form-group";

        const label = document.createElement("label");
        label.className = "form-label";
        label.htmlFor = `fuel-${name}`;
        label.textContent = labelText;

        const input = document.createElement("input");
        input.type = type;
        input.id = `fuel-${name}`;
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
        label.htmlFor = `fuel-${name}`;
        label.textContent = labelText;

        const input = document.createElement("select");
        input.id = `fuel-${name}`;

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
    // 10. LIMPIEZA Y DESTRUCCIÓN
    // =========================================================

    clearList() {
        if (this.stateComp) {
            this.stateComp.destroy();
            this.stateComp = null;
        }

        const slot = this.element?.querySelector(".fuel-list-slot");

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
