
// js/views/ServiceDetailView.js

class ServiceDetailView {

    constructor(container, props = {}) {
        this.container = container;
        this.router = props.router;
        this.serviceId = Number(props.serviceId);
        this.prefs = StorageService.getPreferences();

        this.stateComp = null;
        this.activeModal = null;
        this.element = null;

        this.renderBase();
        this.container.appendChild(this.element);

        this.loadDetail();
    }

    // =========================================================
    // ESTRUCTURA BASE
    // =========================================================

    renderBase() {
        this.element = document.createElement("div");
        this.element.className = "vista-animada";

        const topBar = document.createElement("div");
        topBar.className = "view-header";

        const btnBack = document.createElement("button");
        btnBack.type = "button";
        btnBack.className = "btn btn-secondary";
        btnBack.textContent = "← Volver";
        btnBack.onclick = () => this.router.back("#services");

        topBar.appendChild(btnBack);

        const slot = document.createElement("div");
        slot.className = "service-detail-slot";

        this.element.append(topBar, slot);
    }

    // =========================================================
    // CARGA DEL DETALLE
    // =========================================================

    async loadDetail() {
        const slot = this.element.querySelector(".service-detail-slot");

        this.clearSlot();

        this.stateComp = new LoadingState(slot, {
            message: "Cargando detalle del servicio..."
        });

        try {
            const service = await dbService.getById("services", this.serviceId);

            if (!service) {
                this.clearSlot();

                this.stateComp = new ErrorState(slot, {
                    title: "Servicio no encontrado",
                    message: `No existe ningún servicio con el ID #${this.serviceId}.`,
                    showHomeLink: true
                });

                return;
            }

            const [vehicle, allParts, allServices] = await Promise.all([
                dbService.getById("vehicles", service.vehicleId),
                dbService.getAll("parts"),
                dbService.getAll("services")
            ]);

            this.clearSlot();

            this.renderContent(
                slot,
                service,
                vehicle,
                allParts,
                allServices
            );

        } catch (err) {
            this.clearSlot();

            this.stateComp = new ErrorState(slot, {
                message: err.message,
                onRetry: () => this.loadDetail(),
                showHomeLink: true
            });
        }
    }

    // =========================================================
    // RENDERIZADO DEL CONTENIDO
    // =========================================================

    renderContent(slot, srv, vehicle, allParts, allServices) {

        const { currency, distanceUnit, dateFormat } = this.prefs;

        const partsMap = new Map(
            allParts.map(p => [p.id, p])
        );

        const totalCost = DomainService.calculateServiceTotal(
            srv,
            partsMap
        );

        // -----------------------------------------------------
        // FICHA PRINCIPAL DEL SERVICIO
        // -----------------------------------------------------

        const card = document.createElement("section");
        card.className = "surface-card";

        const header = document.createElement("div");
        header.className = "view-header";

        const titleBox = document.createElement("div");

        const h1 = document.createElement("h1");
        h1.className = "view-title";
        h1.textContent = `${
            srv.type === "repair" ? "Reparación" : "Mantenimiento"
        } #${srv.id} — ${srv.category}`;

        const meta = document.createElement("p");
        meta.className = "vehicle-card-sub";

        meta.textContent = `
            Vehículo: ${vehicle ? vehicle.alias : "—"} •
            Fecha: ${DomainService.formatDateTime(srv.date, dateFormat)} •
            Odómetro: ${DomainService.formatDistance(srv.odometer, distanceUnit)}
        `.replace(/\s+/g, " ").trim();

        titleBox.append(h1, meta);

        // Acciones del servicio

        const actions = document.createElement("div");
        actions.className = "view-actions";

        const btnStatus = document.createElement("button");
        btnStatus.type = "button";
        btnStatus.className = "btn btn-secondary btn-sm";

        btnStatus.textContent = srv.status === "completed"
            ? "Marcar como pendiente"
            : "Marcar como completado";

        btnStatus.onclick = async () => {
            const nextStatus = srv.status === "completed"
                ? "pending"
                : "completed";

            await dbService.update("services", {
                ...srv,
                status: nextStatus,
                completedAt: nextStatus === "completed"
                    ? DomainService.nowLocalIso()
                    : null
            });

            Toast.show(
                `Estado cambiado a ${
                    nextStatus === "completed" ? "Completado" : "Pendiente"
                }.`,
                "info"
            );

            this.loadDetail();
        };

        actions.appendChild(btnStatus);
        header.append(titleBox, actions);

        // Resumen económico

        const summary = document.createElement("p");
        summary.style.fontWeight = "700";

        summary.textContent = `
            Estado: ${
                srv.status === "completed"
                    ? "Completado"
                    : "Pendiente (no suma a totales)"
            } •
            Mano de obra: ${DomainService.formatCurrency(srv.laborCost, currency)} •
            Costo total: ${DomainService.formatCurrency(totalCost, currency)}
        `.replace(/\s+/g, " ").trim();

        card.append(header, summary);

        // Descripción opcional

        if (srv.description) {
            const pDesc = document.createElement("p");
            pDesc.style.marginTop = "0.5rem";
            pDesc.textContent = `Descripción: ${srv.description}`;

            card.appendChild(pDesc);
        }

        slot.appendChild(card);

        // -----------------------------------------------------
        // TAREAS REALIZADAS
        // -----------------------------------------------------

        const secTasks = document.createElement("section");
        secTasks.className = "surface-card";

        const h2Tasks = document.createElement("h2");
        h2Tasks.className = "chart-card-title";
        h2Tasks.textContent = `Tareas realizadas (${(srv.tasks || []).length})`;

        secTasks.appendChild(h2Tasks);

        if (!srv.tasks || srv.tasks.length === 0) {

            const pNoT = document.createElement("p");
            pNoT.className = "vehicle-card-sub";
            pNoT.textContent = "No se registraron tareas individuales en este servicio.";

            secTasks.appendChild(pNoT);

        } else {

            const ul = document.createElement("ul");
            ul.style.marginLeft = "1.25rem";

            srv.tasks.forEach(t => {
                const li = document.createElement("li");

                li.textContent = `
                    ${t.name} —
                    ${DomainService.formatCurrency(t.cost, currency)}
                    ${t.notes ? ` (${t.notes})` : ""}
                `.replace(/\s+/g, " ").trim();

                ul.appendChild(li);
            });

            secTasks.appendChild(ul);
        }

        slot.appendChild(secTasks);

        // -----------------------------------------------------
        // REPUESTOS ASOCIADOS
        // -----------------------------------------------------

        const secParts = document.createElement("section");
        secParts.className = "surface-card";

        const pHeader = document.createElement("div");
        pHeader.className = "view-header";
        pHeader.style.marginBottom = "0.75rem";

        const h2Parts = document.createElement("h2");
        h2Parts.className = "chart-card-title";
        h2Parts.style.marginBottom = "0";
        h2Parts.textContent = `Repuestos utilizados (${(srv.partIds || []).length})`;

        // Botones de gestión de repuestos

        const pBtns = document.createElement("div");
        pBtns.className = "view-actions";

        const btnRegPart = document.createElement("button");
        btnRegPart.type = "button";
        btnRegPart.className = "btn btn-primary btn-sm";
        btnRegPart.textContent = "+ Registrar repuesto";
        btnRegPart.onclick = () => this.openRegisterPartModal(srv);

        const btnLinkExisting = document.createElement("button");
        btnLinkExisting.type = "button";
        btnLinkExisting.className = "btn btn-secondary btn-sm";
        btnLinkExisting.textContent = "Asociar pendiente";

        btnLinkExisting.onclick = () => {
            this.openLinkExistingModal(srv, allParts, allServices);
        };

        pBtns.append(btnRegPart, btnLinkExisting);
        pHeader.append(h2Parts, pBtns);

        secParts.appendChild(pHeader);

        // Obtener repuestos asociados

        const associatedParts = (srv.partIds || [])
            .map(id => partsMap.get(id))
            .filter(Boolean);

        if (associatedParts.length === 0) {

            new EmptyState(secParts, {
                title: "Sin repuestos asociados",
                message: "Registra un repuesto nuevo o asocia uno pendiente de este vehículo.",
                actionLabel: "Registrar repuesto",
                onAction: () => this.openRegisterPartModal(srv)
            });

        } else {

            // Tabla de repuestos

            const wrap = document.createElement("div");
            wrap.className = "table-wrap";

            const table = document.createElement("table");
            table.className = "data-table";

            const thead = document.createElement("thead");
            const trH = document.createElement("tr");

            ["Repuesto", "Categoría", "Cantidad", "Costo total", "Acción"]
                .forEach(col => {
                    const th = document.createElement("th");
                    th.textContent = col;
                    trH.appendChild(th);
                });

            thead.appendChild(trH);

            const tbody = document.createElement("tbody");

            associatedParts.forEach(pt => {

                const tr = document.createElement("tr");

                const tdN = document.createElement("td");
                tdN.textContent = pt.name;

                const tdC = document.createElement("td");
                tdC.textContent = pt.category;

                const tdQ = document.createElement("td");
                tdQ.textContent = String(pt.quantity);

                const tdCost = document.createElement("td");
                tdCost.textContent = DomainService.formatCurrency(
                    pt.totalCost,
                    currency
                );

                // Acción: desasociar repuesto

                const tdAct = document.createElement("td");

                const btnUnlink = document.createElement("button");
                btnUnlink.type = "button";
                btnUnlink.className = "btn btn-danger btn-sm";
                btnUnlink.textContent = "Desasociar";

                btnUnlink.onclick = async () => {

                    const ok = await ConfirmDialog.ask({
                        title: "Desasociar repuesto",
                        message: `
                            ¿Desasociar "${pt.name}" de este servicio?
                            El repuesto volverá a estado pendiente y se
                            descontará su costo del servicio.
                        `.replace(/\s+/g, " ").trim(),
                        confirmText: "Desasociar"
                    });

                    if (!ok) return;

                    await dbService.disassociatePartFromService(
                        pt.id,
                        srv.id
                    );

                    Toast.show("Repuesto desasociado.", "info");

                    this.loadDetail();
                };

                tdAct.appendChild(btnUnlink);

                tr.append(tdN, tdC, tdQ, tdCost, tdAct);
                tbody.appendChild(tr);
            });

            table.append(thead, tbody);
            wrap.appendChild(table);

            secParts.appendChild(wrap);
        }

        slot.appendChild(secParts);
    }

    // =========================================================
    // MODAL: REGISTRAR Y ASOCIAR REPUESTO
    // =========================================================

    openRegisterPartModal(srv) {

        this.activeModal = new Modal({
            title: "Registrar y asociar repuesto",
            onClose: () => {
                this.activeModal = null;
            }
        });

        const form = document.createElement("form");
        form.noValidate = true;

        const grid = document.createElement("div");
        grid.className = "form-grid";

        // Constructor reutilizable de campos

        const makeField = (id, lbl, type, val) => {

            const w = document.createElement("div");
            w.className = "form-group";

            const l = document.createElement("label");
            l.className = "form-label";
            l.htmlFor = id;
            l.textContent = lbl;

            const i = document.createElement("input");
            i.type = type;
            i.id = id;
            i.value = val;

            const e = document.createElement("span");
            e.className = "field-error";

            w.append(l, i, e);

            return { w, i, e };
        };

        // Campos del formulario

        const fName = makeField(
            "mp-name",
            "Nombre del repuesto *",
            "text",
            ""
        );

        // Categoría

        const fCatWrap = document.createElement("div");
        fCatWrap.className = "form-group";

        const lCat = document.createElement("label");
        lCat.className = "form-label";
        lCat.textContent = "Categoría *";

        const selCat = document.createElement("select");

        PART_CATEGORIES.forEach(c => {
            const o = document.createElement("option");
            o.value = c;
            o.textContent = c;

            selCat.appendChild(o);
        });

        fCatWrap.append(lCat, selCat);

        // Fecha y costos

        const fDate = makeField(
            "mp-date",
            "Fecha de compra *",
            "date",
            srv.date.slice(0, 10)
        );

        const fQty = makeField(
            "mp-qty",
            "Cantidad *",
            "number",
            1
        );

        const fUnit = makeField(
            "mp-unit",
            "Costo unitario *",
            "number",
            0
        );

        fUnit.i.step = "0.01";

        const fTot = makeField(
            "mp-tot",
            "Costo total (editable) *",
            "number",
            0
        );

        fTot.i.step = "0.01";

        // Recalcular costo total automáticamente

        const recalcTot = () => {
            const q = Number(fQty.i.value) || 0;
            const u = Number(fUnit.i.value) || 0;

            fTot.i.value = DomainService.round2(q * u);
        };

        fQty.i.oninput = recalcTot;
        fUnit.i.oninput = recalcTot;

        grid.append(
            fName.w,
            fCatWrap,
            fDate.w,
            fQty.w,
            fUnit.w,
            fTot.w
        );

        // Botones del formulario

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
        btnS.textContent = "Guardar y asociar";

        actions.append(btnC, btnS);

        form.append(grid, actions);

        // Validación y envío

        form.onsubmit = async (e) => {

            e.preventDefault();

            [fName, fDate, fQty, fUnit, fTot].forEach(f => {
                f.e.textContent = "";
            });

            const name = fName.i.value.trim();
            const qty = Number(fQty.i.value);
            const unitCost = Number(fUnit.i.value);
            const totalCost = Number(fTot.i.value);
            const date = fDate.i.value;

            let ok = true;

            if (name.length < 1 || name.length > 60) {
                fName.e.textContent = "Nombre obligatorio (1-60 caracteres).";
                ok = false;
            }

            if (!Number.isInteger(qty) || qty < 1) {
                fQty.e.textContent = "Cantidad entera ≥ 1.";
                ok = false;
            }

            if (unitCost < 0 || totalCost < 0) {
                fTot.e.textContent = "Los costos deben ser ≥ 0.";
                ok = false;
            }

            if (!date || date > new Date().toISOString().slice(0, 10)) {
                fDate.e.textContent = "Fecha obligatoria y no futura.";
                ok = false;
            }

            if (!ok) return;

            btnS.disabled = true;

            try {

                const newPart = await dbService.add("parts", {
                    vehicleId: srv.vehicleId,
                    date,
                    name,
                    category: selCat.value,
                    brand: "",
                    partNumber: "",
                    quantity: qty,
                    unitCost: DomainService.round2(unitCost),
                    totalCost: DomainService.round2(totalCost),
                    supplier: "",
                    notes: ""
                });

                await dbService.associatePartToService(
                    newPart.id,
                    srv.id
                );

                Toast.show(
                    "Repuesto registrado y asociado al servicio.",
                    "success"
                );

                this.activeModal.close();
                this.loadDetail();

            } catch (err) {

                btnS.disabled = false;

                Toast.show(err.message, "error");
            }
        };

        this.activeModal.setContent(form);
    }

    // =========================================================
    // MODAL: ASOCIAR REPUESTO EXISTENTE
    // =========================================================

    openLinkExistingModal(srv, allParts, allServices) {

        // Identificar repuestos que ya están asociados

        const linkedInAny = new Set(
            allServices.flatMap(s => s.partIds || [])
        );

        // Filtrar repuestos pendientes compatibles

        const candidates = allParts.filter(p =>
            !linkedInAny.has(p.id) &&
            (!p.vehicleId || p.vehicleId === srv.vehicleId)
        );

        this.activeModal = new Modal({
            title: "Asociar repuesto pendiente",
            onClose: () => {
                this.activeModal = null;
            }
        });

        // Estado vacío

        if (candidates.length === 0) {

            const p = document.createElement("p");
            p.textContent = "No hay repuestos pendientes compatibles con este vehículo.";

            this.activeModal.setContent(p);

            return;
        }

        // Selector de repuestos

        const wrap = document.createElement("div");
        const sel = document.createElement("select");

        candidates.forEach(c => {

            const opt = document.createElement("option");

            opt.value = String(c.id);

            opt.textContent = `
                ${c.name} (
                    ${DomainService.formatCurrency(
                        c.totalCost,
                        this.prefs.currency
                    )}
                )
            `.replace(/\s+/g, " ").trim();

            sel.appendChild(opt);
        });

        // Acción de asociación

        const actions = document.createElement("div");
        actions.className = "modal-actions-row";

        const btnOk = document.createElement("button");
        btnOk.type = "button";
        btnOk.className = "btn btn-primary";
        btnOk.textContent = "Asociar seleccionado";

        btnOk.onclick = async () => {

            try {

                await dbService.associatePartToService(
                    Number(sel.value),
                    srv.id
                );

                Toast.show("Repuesto asociado.", "success");

                this.activeModal.close();
                this.loadDetail();

            } catch (err) {

                Toast.show(err.message, "error");
            }
        };

        actions.appendChild(btnOk);

        wrap.append(sel, actions);

        this.activeModal.setContent(wrap);
    }

    // =========================================================
    // LIMPIEZA DEL CONTENIDO
    // =========================================================

    clearSlot() {

        if (this.stateComp) {
            this.stateComp.destroy();
            this.stateComp = null;
        }

        const slot = this.element?.querySelector(".service-detail-slot");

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

        this.clearSlot();

        if (this.element && this.element.parentNode) {
            this.element.parentNode.removeChild(this.element);
        }

        this.element = null;
    }
}
