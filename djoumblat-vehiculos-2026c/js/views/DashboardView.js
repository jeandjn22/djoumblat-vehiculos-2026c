
// js/views/DashboardView.js

class DashboardView {
    constructor(container, props = {}) {
        this.container = container;
        this.router = props.router;
        this.prefs = StorageService.getPreferences();

        this.state = {
            vehicleId: this.prefs.defaultVehicleId
                ? String(this.prefs.defaultVehicleId)
                : "",
            preset: this.prefs.lastPeriod?.preset || "month",
            startDate: this.prefs.lastPeriod?.startDate || "",
            endDate: this.prefs.lastPeriod?.endDate || ""
        };

        this.data = {
            vehicles: [],
            services: [],
            parts: [],
            fuelLogs: []
        };

        this.chartCards = [];
        this.stateComp = null;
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
        h1.textContent = "Resumen de flota y gastos";

        header.appendChild(h1);

        const controlsSlot = document.createElement("div");
        controlsSlot.className = "dashboard-controls-slot";

        const bodySlot = document.createElement("div");
        bodySlot.className = "dashboard-body-slot";

        this.element.append(header, controlsSlot, bodySlot);
    }

    async loadData() {
        const bodySlot = this.element.querySelector(".dashboard-body-slot");

        this.clearBody();

        this.stateComp = new LoadingState(bodySlot, {
            message: "Calculando indicadores y gráficos..."
        });

        try {
            this.prefs = StorageService.getPreferences();

            const [vehicles, services, parts, fuelLogs] = await Promise.all([
                dbService.getAll("vehicles"),
                dbService.getAll("services"),
                dbService.getAll("parts"),
                dbService.getAll("fuelLogs")
            ]);

            this.data = {
                vehicles,
                services,
                parts,
                fuelLogs
            };

            if (vehicles.length === 0) {
                this.clearBody();

                this.stateComp = new EmptyState(bodySlot, {
                    title: "Bienvenido a RendiCar",
                    message: "No hay vehículos registrados todavía. Agrega tu primer vehículo para comenzar a monitorear gastos y rendimiento.",
                    actionLabel: "Agregar vehículo",
                    onAction: () => this.router.navigate("#vehicles")
                });

                return;
            }

            this.renderFilterControls();
            this.renderDashboardContent();
        } catch (err) {
            this.clearBody();

            this.stateComp = new ErrorState(bodySlot, {
                message: err.message,
                onRetry: () => this.loadData()
            });
        }
    }

    renderFilterControls() {
        const slot = this.element.querySelector(".dashboard-controls-slot");

        while (slot.firstChild) {
            slot.removeChild(slot.firstChild);
        }

        const card = document.createElement("section");
        card.className = "filter-bar-card";

        const grid = document.createElement("div");
        grid.className = "filter-bar-grid";

        // Selector de Vehículo
        const grpVeh = document.createElement("div");
        grpVeh.className = "form-group";

        const lblVeh = document.createElement("label");
        lblVeh.className = "form-label";
        lblVeh.htmlFor = "dash-veh";
        lblVeh.textContent = "Vehículo";

        const selVeh = document.createElement("select");
        selVeh.id = "dash-veh";

        const optAll = document.createElement("option");
        optAll.value = "";
        optAll.textContent = "Todos los vehículos";

        selVeh.appendChild(optAll);

        this.data.vehicles.forEach(v => {
            const opt = document.createElement("option");

            opt.value = String(v.id);
            opt.textContent = `${v.alias} (${v.brand} ${v.model})${v.active ? "" : " [Archivado]"}`;

            if (String(v.id) === this.state.vehicleId) {
                opt.selected = true;
            }

            selVeh.appendChild(opt);
        });

        grpVeh.append(lblVeh, selVeh);

        // Selector de Período
        const grpPer = document.createElement("div");
        grpPer.className = "form-group";

        const lblPer = document.createElement("label");
        lblPer.className = "form-label";
        lblPer.htmlFor = "dash-period";
        lblPer.textContent = "Período";

        const selPer = document.createElement("select");
        selPer.id = "dash-period";

        [
            { value: "month", label: "Mes en curso" },
            { value: "quarter", label: "Trimestre calendario" },
            { value: "year", label: "Año en curso" },
            { value: "custom", label: "Rango personalizado" }
        ].forEach(p => {
            const opt = document.createElement("option");

            opt.value = p.value;
            opt.textContent = p.label;

            if (p.value === this.state.preset) {
                opt.selected = true;
            }

            selPer.appendChild(opt);
        });

        grpPer.append(lblPer, selPer);

        // Fechas personalizadas
        const grpStart = document.createElement("div");
        grpStart.className = `form-group ${this.state.preset === "custom" ? "" : "hidden"}`;

        const lblStart = document.createElement("label");
        lblStart.className = "form-label";
        lblStart.htmlFor = "dash-start";
        lblStart.textContent = "Desde";

        const inpStart = document.createElement("input");
        inpStart.type = "date";
        inpStart.id = "dash-start";
        inpStart.value = this.state.startDate;

        grpStart.append(lblStart, inpStart);

        const grpEnd = document.createElement("div");
        grpEnd.className = `form-group ${this.state.preset === "custom" ? "" : "hidden"}`;

        const lblEnd = document.createElement("label");
        lblEnd.className = "form-label";
        lblEnd.htmlFor = "dash-end";
        lblEnd.textContent = "Hasta";

        const inpEnd = document.createElement("input");
        inpEnd.type = "date";
        inpEnd.id = "dash-end";
        inpEnd.value = this.state.endDate;

        grpEnd.append(lblEnd, inpEnd);

        const applyUpdate = () => {
            this.state.vehicleId = selVeh.value;
            this.state.preset = selPer.value;
            this.state.startDate = inpStart.value;
            this.state.endDate = inpEnd.value;

            grpStart.classList.toggle(
                "hidden",
                this.state.preset !== "custom"
            );

            grpEnd.classList.toggle(
                "hidden",
                this.state.preset !== "custom"
            );

            StorageService.savePreferences({
                lastPeriod: {
                    preset: this.state.preset,
                    startDate: this.state.startDate,
                    endDate: this.state.endDate
                }
            });

            this.renderDashboardContent();
        };

        selVeh.onchange = applyUpdate;
        selPer.onchange = applyUpdate;
        inpStart.onchange = applyUpdate;
        inpEnd.onchange = applyUpdate;

        grid.append(grpVeh, grpPer, grpStart, grpEnd);
        card.appendChild(grid);
        slot.appendChild(card);
    }

    renderDashboardContent() {
        const bodySlot = this.element.querySelector(".dashboard-body-slot");

        this.clearBody();

        const { vehicles, services, parts, fuelLogs } = this.data;
        const { currency, distanceUnit, dateFormat } = this.prefs;

        const partsMap = new Map(parts.map(p => [p.id, p]));
        const selectedVehId = this.state.vehicleId
            ? Number(this.state.vehicleId)
            : null;

        const bounds = DomainService.resolvePeriodBounds(this.state);

        // Filtrar por vehículo y período
        const inRange = (d) => d >= bounds.start && d <= bounds.end;
        const matchVeh = (vId) => !selectedVehId || vId === selectedVehId;

        const periodServices = services.filter(
            s => matchVeh(s.vehicleId) && inRange(s.date)
        );

        const completedServices = periodServices.filter(
            s => s.status === "completed"
        );

        const periodFuel = fuelLogs.filter(
            f => matchVeh(f.vehicleId) && inRange(f.date)
        );

        let maintCost = 0;
        let repairCost = 0;
        let associatedPartsCost = 0;

        completedServices.forEach(s => {
            const total = DomainService.calculateServiceTotal(s, partsMap);

            if (s.type === "repair") {
                repairCost += total;
            } else {
                maintCost += total;
            }

            (s.partIds || []).forEach(pId => {
                const pt = partsMap.get(pId);

                if (pt) {
                    associatedPartsCost += Number(pt.totalCost) || 0;
                }
            });
        });

        const fuelCost = periodFuel.reduce(
            (acc, f) => acc + (Number(f.totalCost) || 0),
            0
        );

        const totalExpense = DomainService.round2(
            maintCost + repairCost + fuelCost
        );

        // Repuestos pendientes (sin ningún servicio asociado)
        const allLinkedPartIds = new Set(
            services.flatMap(s => s.partIds || [])
        );

        const pendingParts = parts.filter(
            p => !allLinkedPartIds.has(p.id) &&
                (!selectedVehId || p.vehicleId === selectedVehId)
        );

        const pendingPartsCost = DomainService.round2(
            pendingParts.reduce(
                (acc, p) => acc + (Number(p.totalCost) || 0),
                0
            )
        );

        // Kilómetros recorridos y costo por km
        let periodKm = null;

        if (selectedVehId) {
            periodKm = DomainService.calculatePeriodDistance(
                selectedVehId,
                services,
                fuelLogs,
                bounds.start,
                bounds.end
            );
        } else {
            let sumKm = 0;
            let hasAny = false;

            vehicles.forEach(v => {
                const km = DomainService.calculatePeriodDistance(
                    v.id,
                    services,
                    fuelLogs,
                    bounds.start,
                    bounds.end
                );

                if (km !== null) {
                    sumKm += km;
                    hasAny = true;
                }
            });

            periodKm = hasAny ? sumKm : null;
        }

        const costPerKm = (
            periodKm !== null && periodKm > 0
        )
            ? (totalExpense / periodKm)
            : null;

        // Vehículo con mayor gasto en el período (empate -> alias alfabético)
        const expenseByVehicle = new Map(
            vehicles.map(v => [v.id, 0])
        );

        completedServices.forEach(s => {
            expenseByVehicle.set(
                s.vehicleId,
                (expenseByVehicle.get(s.vehicleId) || 0) +
                DomainService.calculateServiceTotal(s, partsMap)
            );
        });

        periodFuel.forEach(f => {
            expenseByVehicle.set(
                f.vehicleId,
                (expenseByVehicle.get(f.vehicleId) || 0) +
                (Number(f.totalCost) || 0)
            );
        });

        let topVehicleText = "—";

        const sortedVehs = [...vehicles].sort((a, b) => {
            const diff =
                (expenseByVehicle.get(b.id) || 0) -
                (expenseByVehicle.get(a.id) || 0);

            return diff !== 0
                ? diff
                : a.alias.localeCompare(b.alias);
        });

        if (
            sortedVehs.length > 0 &&
            (expenseByVehicle.get(sortedVehs[0].id) || 0) > 0
        ) {
            topVehicleText = `${sortedVehs[0].alias} (${DomainService.formatCurrency(expenseByVehicle.get(sortedVehs[0].id), currency)})`;
        }

        // 1. Tarjetas KPI
        const kpiGrid = document.createElement("section");
        kpiGrid.className = "kpi-grid";

        const kpis = [
            {
                label: "Gasto total del período",
                value: DomainService.formatCurrency(totalExpense, currency)
            },
            {
                label: "Mantenimiento / Reparación",
                value: `${DomainService.formatCurrency(maintCost, currency)} / ${DomainService.formatCurrency(repairCost, currency)}`,
                sub: `Incluye ${DomainService.formatCurrency(associatedPartsCost, currency)} en repuestos`
            },
            {
                label: "Gasto en combustible",
                value: DomainService.formatCurrency(fuelCost, currency),
                sub: `${periodFuel.length} carga(s)`
            },
            {
                label: "Kilómetros recorridos",
                value: periodKm !== null
                    ? DomainService.formatDistance(periodKm, distanceUnit)
                    : "—"
            },
            {
                label: "Costo por kilómetro",
                value: costPerKm !== null
                    ? `${DomainService.formatCurrency(costPerKm, currency)}/${distanceUnit}`
                    : "—"
            },
            {
                label: "Repuestos pendientes",
                value: DomainService.formatCurrency(pendingPartsCost, currency),
                sub: `${pendingParts.length} sin asociar (no suma al total)`
            },
            {
                label: "Mayor gasto del período",
                value: topVehicleText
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
                const sub = document.createElement("div");
                sub.className = "kpi-sub";
                sub.textContent = k.sub;

                card.appendChild(sub);
            }

            kpiGrid.appendChild(card);
        });

        bodySlot.appendChild(kpiGrid);

        // 2. Los 5 Gráficos de Chart.js (G-01 a G-05)
        this.renderCharts(
            bodySlot,
            completedServices,
            periodFuel,
            partsMap,
            selectedVehId,
            expenseByVehicle
        );

        // 3. Últimos 5 registros del período (incluidos pendientes con etiqueta)
        this.renderRecentRecords(
            bodySlot,
            periodServices,
            periodFuel,
            partsMap,
            dateFormat,
            currency
        );
    }

    renderCharts(
        container,
        completedServices,
        periodFuel,
        partsMap,
        selectedVehId,
        expenseByVehicle
    ) {
        const chartsGrid = document.createElement("section");
        chartsGrid.className = "charts-grid";

        container.appendChild(chartsGrid);

        // G-01: Gasto mensual por tipo (Barras apiladas)
        const monthMap = new Map();

        const ensureMonth = (ym) => {
            if (!monthMap.has(ym)) {
                monthMap.set(ym, {
                    maint: 0,
                    repair: 0,
                    fuel: 0
                });
            }

            return monthMap.get(ym);
        };

        completedServices.forEach(s => {
            const m = ensureMonth(s.date.slice(0, 7));
            const cost = DomainService.calculateServiceTotal(s, partsMap);

            if (s.type === "repair") {
                m.repair += cost;
            } else {
                m.maint += cost;
            }
        });

        periodFuel.forEach(f => {
            ensureMonth(f.date.slice(0, 7)).fuel += Number(f.totalCost) || 0;
        });

        const sortedMonths = Array.from(monthMap.keys()).sort();

        const g01 = new ChartCard(chartsGrid, {
            title: "G-01 • Gasto mensual por tipo"
        });

        g01.setChartData(sortedMonths.length > 0, {
            type: "bar",
            data: {
                labels: sortedMonths,
                datasets: [
                    {
                        label: "Mantenimiento",
                        data: sortedMonths.map(m => monthMap.get(m).maint),
                        backgroundColor: "#2563eb"
                    },
                    {
                        label: "Reparación",
                        data: sortedMonths.map(m => monthMap.get(m).repair),
                        backgroundColor: "#f59e0b"
                    },
                    {
                        label: "Combustible",
                        data: sortedMonths.map(m => monthMap.get(m).fuel),
                        backgroundColor: "#10b981"
                    }
                ]
            },
            options: {
                responsive: true,
                scales: {
                    x: { stacked: true },
                    y: { stacked: true }
                }
            }
        });

        // G-02: Distribución por categoría (Dona)
        const catMap = new Map();

        completedServices.forEach(s => {
            const cost = DomainService.calculateServiceTotal(s, partsMap);

            catMap.set(
                s.category,
                (catMap.get(s.category) || 0) + cost
            );
        });

        const catLabels = Array.from(catMap.keys());

        const g02 = new ChartCard(chartsGrid, {
            title: "G-02 • Distribución por categoría"
        });

        g02.setChartData(catLabels.length > 0, {
            type: "doughnut",
            data: {
                labels: catLabels,
                datasets: [
                    {
                        data: catLabels.map(c => catMap.get(c)),
                        backgroundColor: [
                            "#2563eb",
                            "#0ea5e9",
                            "#10b981",
                            "#f59e0b",
                            "#ef4444",
                            "#8b5cf6",
                            "#ec4899",
                            "#64748b"
                        ]
                    }
                ]
            },
            options: {
                responsive: true
            }
        });

        // G-03: Rendimiento de combustible (Líneas - tanque a tanque)
        const targetVehId = selectedVehId ||
            (this.data.vehicles[0]?.id ?? null);

        const vehFuelAll = this.data.fuelLogs.filter(
            f => f.vehicleId === targetVehId
        );

        const effMap = DomainService.calculateFuelEfficiency(vehFuelAll);

        const effPoints = periodFuel
            .filter(
                f => f.vehicleId === targetVehId &&
                    effMap.get(f.id) !== null &&
                    effMap.get(f.id) !== undefined
            )
            .sort((a, b) => a.date.localeCompare(b.date));

        const g03 = new ChartCard(chartsGrid, {
            title: "G-03 • Rendimiento de combustible (km/l)",
            emptyMessage: "Se requieren al menos dos cargas con tanque lleno en el período."
        });

        g03.setChartData(effPoints.length > 0, {
            type: "line",
            data: {
                labels: effPoints.map(p => p.date.slice(0, 10)),
                datasets: [
                    {
                        label: "Rendimiento (km/l)",
                        data: effPoints.map(
                            p => Number(effMap.get(p.id).toFixed(2))
                        ),
                        borderColor: "#10b981",
                        tension: 0.25
                    }
                ]
            },
            options: {
                responsive: true
            }
        });

        // G-04: Costo por kilómetro mes a mes (Líneas)
        const cpkMonths = [];
        const cpkValues = [];

        sortedMonths.forEach(ym => {
            const mStart = `${ym}-01T00:00`;
            const mEnd = `${ym}-31T23:59`;

            const kmMonth = DomainService.calculatePeriodDistance(
                selectedVehId,
                this.data.services,
                this.data.fuelLogs,
                mStart,
                mEnd
            );

            if (kmMonth && kmMonth > 0) {
                const mTot = monthMap.get(ym);
                const costM = mTot.maint + mTot.repair + mTot.fuel;

                cpkMonths.push(ym);
                cpkValues.push(Number((costM / kmMonth).toFixed(2)));
            }
        });

        const g04 = new ChartCard(chartsGrid, {
            title: "G-04 • Costo por kilómetro mensual",
            emptyMessage: "No hay meses con lecturas previas suficientes para calcular costo/km."
        });

        g04.setChartData(cpkMonths.length > 0, {
            type: "line",
            data: {
                labels: cpkMonths,
                datasets: [
                    {
                        label: `Costo / ${this.prefs.distanceUnit}`,
                        data: cpkValues,
                        borderColor: "#2563eb",
                        tension: 0.25
                    }
                ]
            },
            options: {
                responsive: true
            }
        });

        // G-05: Comparativa entre vehículos (Barras agrupadas)
        const vehsWithActivity = this.data.vehicles.filter(
            v => (expenseByVehicle.get(v.id) || 0) > 0 ||
                completedServices.some(s => s.vehicleId === v.id)
        );

        const g05 = new ChartCard(chartsGrid, {
            title: "G-05 • Comparativa entre vehículos"
        });

        g05.setChartData(vehsWithActivity.length > 0, {
            type: "bar",
            data: {
                labels: vehsWithActivity.map(v => v.alias),
                datasets: [
                    {
                        label: "Gasto total",
                        data: vehsWithActivity.map(
                            v => DomainService.round2(
                                expenseByVehicle.get(v.id) || 0
                            )
                        ),
                        backgroundColor: "#2563eb"
                    },
                    {
                        label: "Servicios completados",
                        data: vehsWithActivity.map(
                            v => completedServices.filter(
                                s => s.vehicleId === v.id
                            ).length
                        ),
                        backgroundColor: "#64748b"
                    }
                ]
            },
            options: {
                responsive: true
            }
        });

        this.chartCards.push(g01, g02, g03, g04, g05);
    }

    renderRecentRecords(
        container,
        periodServices,
        periodFuel,
        partsMap,
        dateFormat,
        currency
    ) {
        const vehMap = new Map(
            this.data.vehicles.map(v => [v.id, v.alias])
        );

        const recent = [
            ...periodServices.map(s => ({
                kind: "Servicio",
                date: s.date,
                createdAt: s.createdAt || "",
                vehicle: vehMap.get(s.vehicleId) || "—",
                label: `${s.type === "repair" ? "Reparación" : "Mantenimiento"} • ${s.category}`,
                pending: s.status === "pending",
                cost: s.status === "completed"
                    ? DomainService.calculateServiceTotal(s, partsMap)
                    : 0,
                href: `#service/${s.id}`
            })),

            ...periodFuel.map(f => ({
                kind: "Combustible",
                date: f.date,
                createdAt: f.createdAt || "",
                vehicle: vehMap.get(f.vehicleId) || "—",
                label: `Carga de ${DomainService.formatNumber(f.liters, 2)} L`,
                pending: false,
                cost: Number(f.totalCost) || 0,
                href: "#fuel"
            }))
        ]
            .sort(
                (a, b) =>
                    b.date.localeCompare(a.date) ||
                    b.createdAt.localeCompare(a.createdAt)
            )
            .slice(0, 5);

        const sec = document.createElement("section");

        const h2 = document.createElement("h2");
        h2.className = "chart-card-title";
        h2.textContent = "Últimos 5 registros del período";

        sec.appendChild(h2);

        if (recent.length === 0) {
            new EmptyState(sec, {
                title: "Sin movimientos en el período",
                message: "No hay servicios ni cargas registradas en el intervalo de fechas seleccionado."
            });

            container.appendChild(sec);
            return;
        }

        const wrap = document.createElement("div");
        wrap.className = "table-wrap";

        const table = document.createElement("table");
        table.className = "data-table";

        const thead = document.createElement("thead");
        const trH = document.createElement("tr");

        ["Fecha", "Vehículo", "Registro", "Estado", "Monto"].forEach(col => {
            const th = document.createElement("th");
            th.textContent = col;

            trH.appendChild(th);
        });

        thead.appendChild(trH);

        const tbody = document.createElement("tbody");

        recent.forEach(item => {
            const tr = document.createElement("tr");

            const tdDate = document.createElement("td");
            tdDate.textContent = DomainService.formatDateTime(
                item.date,
                dateFormat
            );

            const tdVeh = document.createElement("td");
            tdVeh.textContent = item.vehicle;

            const tdLink = document.createElement("td");

            const a = document.createElement("a");
            a.href = item.href;
            a.textContent = item.label;

            tdLink.appendChild(a);

            const tdStatus = document.createElement("td");

            const badge = document.createElement("span");
            badge.className = `badge-pill ${item.pending ? "badge-pending" : "badge-completed"}`;
            badge.textContent = item.pending
                ? "Pendiente"
                : "Completado";

            tdStatus.appendChild(badge);

            const tdCost = document.createElement("td");
            tdCost.textContent = DomainService.formatCurrency(
                item.cost,
                currency
            );

            tr.append(tdDate, tdVeh, tdLink, tdStatus, tdCost);
            tbody.appendChild(tr);
        });

        table.append(thead, tbody);
        wrap.appendChild(table);
        sec.appendChild(wrap);
        container.appendChild(sec);
    }

    clearBody() {
        if (this.stateComp) {
            this.stateComp.destroy();
            this.stateComp = null;
        }

        this.chartCards.forEach(c => c.destroy());
        this.chartCards = [];

        const bodySlot = this.element?.querySelector(".dashboard-body-slot");

        if (bodySlot) {
            while (bodySlot.firstChild) {
                bodySlot.removeChild(bodySlot.firstChild);
            }
        }
    }

    destroy() {
        this.clearBody();

        if (this.element && this.element.parentNode) {
            this.element.parentNode.removeChild(this.element);
        }

        this.element = null;
    }
}
