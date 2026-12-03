
// js/views/HistoryView.js

const HISTORY_PAGE_SIZE = 50;


class HistoryView {

    // =========================================================
    // 1. CONSTRUCTOR
    // =========================================================

    constructor(container, props = {}) {
        this.container = container;
        this.router = props.router;
        this.prefs = StorageService.getPreferences();

        this.data = {
            vehicles: [],
            services: [],
            parts: [],
            fuelLogs: []
        };

        this.filters = {
            vehicleId: "",
            kind: "",
            from: "",
            to: "",
            search: ""
        };

        this.visibleLimit = HISTORY_PAGE_SIZE;

        this.filterBar = null;
        this.stateComp = null;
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
        h1.textContent = "Historial cronológico";

        header.appendChild(h1);

        // Contenedores de contenido
        const summarySlot = document.createElement("div");
        summarySlot.className = "history-summary-slot";

        const filterSlot = document.createElement("div");
        filterSlot.className = "history-filter-slot";

        const listSlot = document.createElement("div");
        listSlot.className = "history-list-slot";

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
        const slot = this.element.querySelector(".history-list-slot");

        this.clearList();

        this.stateComp = new LoadingState(slot, {
            message: "Construyendo línea de tiempo..."
        });

        try {
            this.prefs = StorageService.getPreferences();

            const [
                vehicles,
                services,
                parts,
                fuelLogs
            ] = await Promise.all([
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
        const slot = this.element.querySelector(".history-filter-slot");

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
                    key: "kind",
                    label: "Tipo de registro",
                    type: "select",
                    options: [
                        { value: "", label: "Todos" },
                        { value: "service", label: "Servicios" },
                        { value: "fuel", label: "Combustible" }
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
                    placeholder: "Descripción, taller, estación..."
                }
            ],

            onChange: (newFilters) => {
                this.filters = newFilters;
                this.visibleLimit = HISTORY_PAGE_SIZE;

                this.renderContent();
            }
        });
    }


    // =========================================================
    // 5. CONSTRUCCIÓN DE LA LÍNEA DE TIEMPO UNIFICADA
    // =========================================================

    buildUnifiedTimeline() {
        const vehMap = new Map(
            this.data.vehicles.map(v => [v.id, v.alias])
        );

        const partsMap = new Map(
            this.data.parts.map(p => [p.id, p])
        );


        // -----------------------------------------------------
        // 5.1. REGISTROS DE SERVICIOS
        // -----------------------------------------------------

        const serviceItems = this.data.services.map(s => {
            const linkedParts = (s.partIds || [])
                .map(id => partsMap.get(id))
                .filter(Boolean);

            const partsNames = linkedParts
                .map(p => p.name)
                .join(", ");

            const computedCost = DomainService.calculateServiceTotal(
                s,
                partsMap
            );

            return {
                kind: "service",
                kindLabel: "Servicio",

                id: s.id,
                vehicleId: s.vehicleId,
                vehicleName: vehMap.get(s.vehicleId) || "—",

                date: s.date,
                createdAt: s.createdAt || "",

                odometer: s.odometer,

                status: s.status,
                statusLabel: s.status === "completed"
                    ? "Completado"
                    : "Pendiente",

                cost: s.status === "completed"
                    ? computedCost
                    : 0,

                rawCost: computedCost,

                title: `${
                    s.type === "repair"
                        ? "Reparación"
                        : "Mantenimiento"
                } • ${s.category}`,

                subDetail: [
                    s.description || "",
                    s.workshop ? `Taller: ${s.workshop}` : "",
                    partsNames ? `Repuestos: ${partsNames}` : ""
                ]
                    .filter(Boolean)
                    .join(" | "),

                searchText: `
                    ${s.description || ""}
                    ${s.workshop || ""}
                    ${s.notes || ""}
                    ${partsNames}
                `.toLowerCase(),

                href: `#service/${s.id}`
            };
        });


        // -----------------------------------------------------
        // 5.2. REGISTROS DE COMBUSTIBLE
        // -----------------------------------------------------

        const fuelItems = this.data.fuelLogs.map(f => ({
            kind: "fuel",
            kindLabel: "Combustible",

            id: f.id,
            vehicleId: f.vehicleId,
            vehicleName: vehMap.get(f.vehicleId) || "—",

            date: f.date,
            createdAt: f.createdAt || "",

            odometer: f.odometer,

            status: "completed",
            statusLabel: f.fullTank
                ? "Tanque lleno"
                : "Carga parcial",

            cost: Number(f.totalCost) || 0,
            rawCost: Number(f.totalCost) || 0,

            title: `Carga de ${DomainService.formatNumber(f.liters, 2)} L`,

            subDetail: [
                f.station ? `Estación: ${f.station}` : "",
                f.notes || ""
            ]
                .filter(Boolean)
                .join(" | "),

            searchText: `
                ${f.station || ""}
                ${f.notes || ""}
            `.toLowerCase(),

            href: "#fuel"
        }));


        // -----------------------------------------------------
        // 5.3. UNIFICAR Y ORDENAR REGISTROS
        // -----------------------------------------------------

        return [...serviceItems, ...fuelItems].sort(
            (a, b) =>
                b.date.localeCompare(a.date) ||
                b.createdAt.localeCompare(a.createdAt)
        );
    }


    // =========================================================
    // 6. RENDERIZADO DEL CONTENIDO
    // =========================================================

    renderContent() {
        const slot = this.element.querySelector(".history-list-slot");
        const sumSlot = this.element.querySelector(".history-summary-slot");

        this.clearList();

        // Limpiar resumen anterior
        while (sumSlot.firstChild) {
            sumSlot.removeChild(sumSlot.firstChild);
        }

        // Construir línea de tiempo
        const timeline = this.buildUnifiedTimeline();

        const q = this.filters.search.trim().toLowerCase();


        // -----------------------------------------------------
        // 6.1. APLICAR FILTROS
        // -----------------------------------------------------

        const filtered = timeline.filter(item => {
            if (
                this.filters.vehicleId &&
                String(item.vehicleId) !== this.filters.vehicleId
            ) {
                return false;
            }

            if (
                this.filters.kind &&
                item.kind !== this.filters.kind
            ) {
                return false;
            }

            if (
                this.filters.from &&
                item.date < `${this.filters.from}T00:00`
            ) {
                return false;
            }

            if (
                this.filters.to &&
                item.date > `${this.filters.to}T23:59`
            ) {
                return false;
            }

            if (
                q &&
                !item.searchText.includes(q) &&
                !item.title.toLowerCase().includes(q)
            ) {
                return false;
            }

            return true;
        });


        // -----------------------------------------------------
        // 6.2. CÁLCULO DE TOTALES DEL PERÍODO
        // -----------------------------------------------------

        // Los servicios pendientes aportan 0 al total general.
        const totalServices = DomainService.round2(
            filtered
                .filter(i => i.kind === "service")
                .reduce((acc, i) => acc + i.cost, 0)
        );

        const totalFuel = DomainService.round2(
            filtered
                .filter(i => i.kind === "fuel")
                .reduce((acc, i) => acc + i.cost, 0)
        );

        const totalGeneral = DomainService.round2(
            totalServices + totalFuel
        );

        const {
            currency,
            distanceUnit,
            dateFormat
        } = this.prefs;


        // -----------------------------------------------------
        // 6.3. TARJETAS KPI
        // -----------------------------------------------------

        const kpiGrid = document.createElement("section");
        kpiGrid.className = "kpi-grid";

        [
            {
                label: "Total general",
                value: DomainService.formatCurrency(totalGeneral, currency),
                sub: `${filtered.length} registro(s)`
            },
            {
                label: "Servicios completados",
                value: DomainService.formatCurrency(totalServices, currency)
            },
            {
                label: "Combustible",
                value: DomainService.formatCurrency(totalFuel, currency)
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

            if (k.sub) {
                const s = document.createElement("div");
                s.className = "kpi-sub";
                s.textContent = k.sub;

                c.appendChild(s);
            }

            kpiGrid.appendChild(c);
        });

        sumSlot.appendChild(kpiGrid);


        // -----------------------------------------------------
        // 6.4. ESTADO SIN COINCIDENCIAS
        // -----------------------------------------------------

        if (filtered.length === 0) {
            this.stateComp = new EmptyState(slot, {
                title: "Historial vacío",
                message: "No hay registros de servicios ni cargas de combustible para los filtros actuales."
            });

            return;
        }


        // -----------------------------------------------------
        // 6.5. PAGINACIÓN DE REGISTROS
        // -----------------------------------------------------

        const visibleItems = filtered.slice(
            0,
            this.visibleLimit
        );


        // -----------------------------------------------------
        // 6.6. ESTRUCTURA DE LA TABLA
        // -----------------------------------------------------

        const wrap = document.createElement("div");
        wrap.className = "table-wrap";

        const table = document.createElement("table");
        table.className = "data-table";

        // Encabezados
        const thead = document.createElement("thead");
        const trH = document.createElement("tr");

        [
            "Fecha",
            "Tipo",
            "Vehículo",
            "Detalle",
            "Odómetro",
            "Estado",
            "Costo"
        ].forEach(col => {
            const th = document.createElement("th");
            th.textContent = col;

            trH.appendChild(th);
        });

        thead.appendChild(trH);


        // -----------------------------------------------------
        // 6.7. FILAS DE LA TABLA
        // -----------------------------------------------------

        const tbody = document.createElement("tbody");

        visibleItems.forEach(item => {
            const tr = document.createElement("tr");


            // Fecha
            const tdDate = document.createElement("td");
            tdDate.textContent = DomainService.formatDateTime(
                item.date,
                dateFormat
            );


            // Tipo de registro
            const tdKind = document.createElement("td");

            const kBadge = document.createElement("span");
            kBadge.className = `badge-pill ${
                item.kind === "service"
                    ? "badge-service"
                    : "badge-fuel"
            }`;

            kBadge.textContent = item.kindLabel;

            tdKind.appendChild(kBadge);


            // Vehículo
            const tdVeh = document.createElement("td");
            tdVeh.textContent = item.vehicleName;


            // Detalle y enlace
            const tdDet = document.createElement("td");

            const link = document.createElement("a");
            link.href = item.href;
            link.style.fontWeight = "700";
            link.textContent = item.title;

            tdDet.appendChild(link);

            if (item.subDetail) {
                const sub = document.createElement("div");

                sub.style.fontSize = "0.8rem";
                sub.style.color = "var(--text-muted)";
                sub.textContent = item.subDetail;

                tdDet.appendChild(sub);
            }


            // Odómetro
            const tdOdo = document.createElement("td");
            tdOdo.textContent = DomainService.formatDistance(
                item.odometer,
                distanceUnit
            );


            // Estado
            const tdStatus = document.createElement("td");

            const sBadge = document.createElement("span");
            sBadge.className = `badge-pill ${
                item.status === "pending"
                    ? "badge-pending"
                    : "badge-completed"
            }`;

            sBadge.textContent = item.statusLabel;

            tdStatus.appendChild(sBadge);


            // Costo
            const tdCost = document.createElement("td");

            tdCost.textContent = item.status === "pending"
                ? `${DomainService.formatCurrency(item.rawCost, currency)} (Pendiente)`
                : DomainService.formatCurrency(item.cost, currency);


            // Montar fila
            tr.append(
                tdDate,
                tdKind,
                tdVeh,
                tdDet,
                tdOdo,
                tdStatus,
                tdCost
            );

            tbody.appendChild(tr);
        });


        // -----------------------------------------------------
        // 6.8. MONTAR TABLA
        // -----------------------------------------------------

        table.append(thead, tbody);
        wrap.appendChild(table);
        slot.appendChild(wrap);


        // -----------------------------------------------------
        // 6.9. CARGA INCREMENTAL
        // -----------------------------------------------------

        // Requerimiento 4: mostrar más registros progresivamente.
        if (filtered.length > visibleItems.length) {
            const moreWrap = document.createElement("div");

            moreWrap.style.marginTop = "1rem";
            moreWrap.style.textAlign = "center";

            const btnMore = document.createElement("button");
            btnMore.type = "button";
            btnMore.className = "btn btn-secondary";

            btnMore.textContent =
                `Cargar más (${visibleItems.length} de ${filtered.length})`;

            btnMore.onclick = () => {
                this.visibleLimit += HISTORY_PAGE_SIZE;
                this.renderContent();
            };

            moreWrap.appendChild(btnMore);
            slot.appendChild(moreWrap);
        }
    }


    // =========================================================
    // 7. LIMPIEZA DE COMPONENTES
    // =========================================================

    clearList() {
        if (this.stateComp) {
            this.stateComp.destroy();
            this.stateComp = null;
        }

        const slot = this.element?.querySelector(".history-list-slot");

        if (slot) {
            while (slot.firstChild) {
                slot.removeChild(slot.firstChild);
            }
        }
    }


    // =========================================================
    // 8. DESTRUCCIÓN DE LA VISTA
    // =========================================================

    destroy() {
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
