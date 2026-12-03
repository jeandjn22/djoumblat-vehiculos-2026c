
// js/views/VehicleDetailView.js

class VehicleDetailView {
    constructor(container, props = {}) {
        this.container = container;
        this.router = props.router;
        this.vehicleId = Number(props.vehicleId);
        this.prefs = StorageService.getPreferences();

        this.stateComp = null;
        this.element = null;

        this.renderBase();
        this.container.appendChild(this.element);
        this.loadDetail();
    }

    renderBase() {
        this.element = document.createElement("div");
        this.element.className = "vista-animada";

        const topBar = document.createElement("div");
        topBar.className = "view-header";

        const btnBack = document.createElement("button");
        btnBack.type = "button";
        btnBack.className = "btn btn-secondary";
        btnBack.textContent = "← Volver";
        btnBack.onclick = () => this.router.back("#vehicles");

        topBar.appendChild(btnBack);

        const contentSlot = document.createElement("div");
        contentSlot.className = "vehicle-detail-slot";

        this.element.append(topBar, contentSlot);
    }

    async loadDetail() {
        const slot = this.element.querySelector(".vehicle-detail-slot");

        this.clearSlot();

        this.stateComp = new LoadingState(slot, {
            message: "Cargando ficha del vehículo..."
        });

        try {
            const vehicle = await dbService.getById("vehicles", this.vehicleId);

            if (!vehicle) {
                this.clearSlot();

                this.stateComp = new ErrorState(slot, {
                    title: "Vehículo no encontrado",
                    message: `No existe ningún vehículo registrado con el ID #${this.vehicleId}.`,
                    showHomeLink: true
                });

                return;
            }

            const [allServices, allParts, allFuel] = await Promise.all([
                dbService.getAll("services"),
                dbService.getAll("parts"),
                dbService.getAll("fuelLogs")
            ]);

            const partsMap = new Map(allParts.map(p => [p.id, p]));

            const vServices = allServices.filter(
                s => s.vehicleId === vehicle.id
            );

            const vFuel = allFuel.filter(
                f => f.vehicleId === vehicle.id
            );

            const completedServices = vServices.filter(
                s => s.status === "completed"
            );

            const servicesCost = completedServices.reduce(
                (acc, s) => acc + DomainService.calculateServiceTotal(s, partsMap),
                0
            );

            const fuelCost = vFuel.reduce(
                (acc, f) => acc + (Number(f.totalCost) || 0),
                0
            );

            const totalSpent = DomainService.round2(servicesCost + fuelCost);

            this.clearSlot();

            this.renderVehicleContent(
                slot,
                vehicle,
                vServices,
                vFuel,
                partsMap,
                {
                    servicesCost,
                    fuelCost,
                    totalSpent,
                    completedCount: completedServices.length,
                    pendingCount: vServices.length - completedServices.length
                }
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

    renderVehicleContent(slot, v, vServices, vFuel, partsMap, stats) {
        const { distanceUnit, currency, dateFormat } = this.prefs;

        // Ficha principal
        const hero = document.createElement("section");
        hero.className = "surface-card";

        const header = document.createElement("div");
        header.className = "view-header";

        const titleWrap = document.createElement("div");

        const h1 = document.createElement("h1");
        h1.className = "view-title";
        h1.textContent = `${v.alias} (${v.brand} ${v.model} ${v.year})`;

        const sub = document.createElement("p");
        sub.className = "vehicle-card-sub";
        sub.textContent = `Tipo: ${v.type} • Combustible: ${v.fuelType} • Placa: ${v.plate || "No registrada"} • Estado: ${v.active ? "Activo" : "Archivado"}`;

        titleWrap.append(h1, sub);

        const actions = document.createElement("div");
        actions.className = "view-actions";

        if (v.active) {
            const btnSrv = document.createElement("a");
            btnSrv.href = "#service/new";
            btnSrv.className = "btn btn-primary btn-sm";
            btnSrv.textContent = "+ Registrar servicio";

            const btnFuel = document.createElement("a");
            btnFuel.href = "#fuel";
            btnFuel.className = "btn btn-secondary btn-sm";
            btnFuel.textContent = "+ Registrar carga";

            actions.append(btnSrv, btnFuel);
        }

        header.append(titleWrap, actions);
        hero.appendChild(header);

        if (v.notes) {
            const pNotes = document.createElement("p");
            pNotes.textContent = `Notas: ${v.notes}`;

            hero.appendChild(pNotes);
        }

        // KPIs del vehículo
        const kpiGrid = document.createElement("section");
        kpiGrid.className = "kpi-grid";

        const kpis = [
            {
                label: "Odómetro actual",
                value: DomainService.formatDistance(v.odometer, distanceUnit)
            },
            {
                label: "Gasto acumulado",
                value: DomainService.formatCurrency(stats.totalSpent, currency)
            },
            {
                label: "Servicios completados",
                value: `${stats.completedCount} (${DomainService.formatCurrency(stats.servicesCost, currency)})`,
                sub: `${stats.pendingCount} pendiente(s)`
            },
            {
                label: "Cargas de combustible",
                value: `${vFuel.length} (${DomainService.formatCurrency(stats.fuelCost, currency)})`
            }
        ];

        kpis.forEach(k => {
            const card = document.createElement("div");
            card.className = "kpi-card";

            const lbl = document.createElement("div");
            lbl.className = "kpi-label";
            lbl.textContent = k.label;

            const val = document.createElement("div");
            val.className = "kpi-value";
            val.textContent = k.value;

            card.append(lbl, val);

            if (k.sub) {
                const s = document.createElement("div");
                s.className = "kpi-sub";
                s.textContent = k.sub;

                card.appendChild(s);
            }

            kpiGrid.appendChild(card);
        });

        // Historial unificado del vehículo ordenado por fecha descendente
        const timeline = [
            ...vServices.map(s => ({
                kind: "Servicio",
                date: s.date,
                createdAt: s.createdAt || "",
                odometer: s.odometer,
                detail: `${s.type === "repair" ? "Reparación" : "Mantenimiento"} • ${s.category}${s.status === "pending" ? " [Pendiente]" : ""}`,
                cost: s.status === "completed"
                    ? DomainService.calculateServiceTotal(s, partsMap)
                    : 0,
                href: `#service/${s.id}`
            })),

            ...vFuel.map(f => ({
                kind: "Combustible",
                date: f.date,
                createdAt: f.createdAt || "",
                odometer: f.odometer,
                detail: `${DomainService.formatNumber(f.liters, 2)} L ${f.fullTank ? "(Tanque lleno)" : "(Parcial)"}`,
                cost: Number(f.totalCost) || 0,
                href: "#fuel"
            }))
        ].sort((a, b) =>
            b.date.localeCompare(a.date) ||
            b.createdAt.localeCompare(a.createdAt)
        );

        const secHist = document.createElement("section");

        const h2 = document.createElement("h2");
        h2.className = "chart-card-title";
        h2.textContent = `Historial del vehículo (${timeline.length} registros)`;

        secHist.appendChild(h2);

        if (timeline.length === 0) {
            new EmptyState(secHist, {
                title: "Sin movimientos registrados",
                message: "Este vehículo aún no tiene servicios ni cargas de combustible."
            });
        } else {
            const wrap = document.createElement("div");
            wrap.className = "table-wrap";

            const table = document.createElement("table");
            table.className = "data-table";

            const thead = document.createElement("thead");

            const trH = document.createElement("tr");

            ["Fecha", "Tipo", "Detalle", "Odómetro", "Costo"].forEach(t => {
                const th = document.createElement("th");
                th.textContent = t;

                trH.appendChild(th);
            });

            thead.appendChild(trH);

            const tbody = document.createElement("tbody");

            timeline.forEach(item => {
                const tr = document.createElement("tr");

                const tdDate = document.createElement("td");
                tdDate.textContent = DomainService.formatDateTime(
                    item.date,
                    dateFormat
                );

                const tdKind = document.createElement("td");

                const badge = document.createElement("span");
                badge.className = `badge-pill ${item.kind === "Servicio" ? "badge-service" : "badge-fuel"}`;
                badge.textContent = item.kind;

                tdKind.appendChild(badge);

                const tdDet = document.createElement("td");

                const link = document.createElement("a");
                link.href = item.href;
                link.textContent = item.detail;

                tdDet.appendChild(link);

                const tdOdo = document.createElement("td");
                tdOdo.textContent = DomainService.formatDistance(
                    item.odometer,
                    distanceUnit
                );

                const tdCost = document.createElement("td");
                tdCost.textContent = DomainService.formatCurrency(
                    item.cost,
                    currency
                );

                tr.append(tdDate, tdKind, tdDet, tdOdo, tdCost);

                tbody.appendChild(tr);
            });

            table.append(thead, tbody);

            wrap.appendChild(table);
            secHist.appendChild(wrap);
        }

        slot.append(hero, kpiGrid, secHist);
    }

    clearSlot() {
        if (this.stateComp) {
            this.stateComp.destroy();
            this.stateComp = null;
        }

        const slot = this.element?.querySelector(".vehicle-detail-slot");

        if (slot) {
            while (slot.firstChild) {
                slot.removeChild(slot.firstChild);
            }
        }
    }

    destroy() {
        this.clearSlot();

        if (this.element && this.element.parentNode) {
            this.element.parentNode.removeChild(this.element);
        }

        this.element = null;
    }
}
