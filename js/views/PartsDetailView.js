// js/views/PartDetailView.js

class PartDetailView {
    constructor(container, props = {}) {
        this.container = container;
        this.router = props.router;
        this.partId = Number(props.partId);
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
        btnBack.onclick = () => this.router.back("#parts");

        topBar.appendChild(btnBack);

        const slot = document.createElement("div");
        slot.className = "part-detail-slot";
        this.element.append(topBar, slot);
    }

    async loadDetail() {
        const slot = this.element.querySelector(".part-detail-slot");
        this.clearSlot();
        this.stateComp = new LoadingState(slot, { message: "Cargando detalle del repuesto..." });

        try {
            const part = await dbService.getById("parts", this.partId);
            if (!part) {
                this.clearSlot();
                this.stateComp = new ErrorState(slot, {
                    title: "Repuesto no encontrado",
                    message: `No existe ningún repuesto registrado con el ID #${this.partId}.`,
                    showHomeLink: true
                });
                return;
            }

            const [vehicle, allServices] = await Promise.all([
                part.vehicleId ? dbService.getById("vehicles", part.vehicleId) : Promise.resolve(null),
                dbService.getAll("services")
            ]);

            const linkedService = allServices.find(s => Array.isArray(s.partIds) && s.partIds.includes(part.id)) || null;

            this.clearSlot();
            this.renderContent(slot, part, vehicle, linkedService);
        } catch (err) {
            this.clearSlot();
            this.stateComp = new ErrorState(slot, {
                message: err.message,
                onRetry: () => this.loadDetail(),
                showHomeLink: true
            });
        }
    }

    renderContent(slot, part, vehicle, linkedService) {
        const { currency, dateFormat } = this.prefs;

        const card = document.createElement("section");
        card.className = "surface-card";

        const h1 = document.createElement("h1");
        h1.className = "view-title";
        h1.style.marginBottom = "1rem";
        h1.textContent = `${part.name} (#${part.id})`;

        const kpiGrid = document.createElement("div");
        kpiGrid.className = "kpi-grid";

        const items = [
            { label: "Categoría", value: part.category },
            { label: "Vehículo destino", value: vehicle ? vehicle.alias : "Sin vehículo asignado" },
            { label: "Fecha de compra", value: DomainService.formatDate(part.date, dateFormat) },
            { label: "Cantidad", value: String(part.quantity) },
            { label: "Costo unitario", value: DomainService.formatCurrency(part.unitCost, currency) },
            { label: "Costo total contabilizado", value: DomainService.formatCurrency(part.totalCost, currency) }
        ];

        items.forEach(it => {
            const box = document.createElement("div");
            box.className = "kpi-card";
            const l = document.createElement("div");
            l.className = "kpi-label";
            l.textContent = it.label;
            const v = document.createElement("div");
            v.className = "kpi-value";
            v.textContent = it.value;
            box.append(l, v);
            kpiGrid.appendChild(box);
        });

        card.append(h1, kpiGrid);

        // Estado de asociación y enlace al servicio
        const statusBox = document.createElement("div");
        statusBox.style.marginTop = "1rem";

        if (linkedService) {
            const pLink = document.createElement("p");
            pLink.textContent = "Estado: Asociado al servicio ";
            const a = document.createElement("a");
            a.href = `#service/${linkedService.id}`;
            a.style.fontWeight = "700";
            a.textContent = `#${linkedService.id} (${linkedService.type === "repair" ? "Reparación" : "Mantenimiento"} • ${linkedService.category})`;
            pLink.appendChild(a);
            statusBox.appendChild(pLink);
        } else {
            const pPend = document.createElement("p");
            pPend.textContent = "Estado: Pendiente (aún no está asociado a ningún servicio).";
            statusBox.appendChild(pPend);
        }

        if (part.brand || part.partNumber) {
            const pBrand = document.createElement("p");
            pBrand.style.marginTop = "0.5rem";
            pBrand.textContent = `Marca / N° de parte: ${part.brand || "—"} / ${part.partNumber || "—"}`;
            statusBox.appendChild(pBrand);
        }

        if (part.supplier) {
            const pSup = document.createElement("p");
            pSup.style.marginTop = "0.5rem";
            pSup.textContent = `Proveedor: ${part.supplier}`;
            statusBox.appendChild(pSup);
        }

        if (part.notes) {
            const pNotes = document.createElement("p");
            pNotes.style.marginTop = "0.5rem";
            pNotes.textContent = `Notas: ${part.notes}`;
            statusBox.appendChild(pNotes);
        }

        card.appendChild(statusBox);
        slot.appendChild(card);
    }

    clearSlot() {
        if (this.stateComp) { this.stateComp.destroy(); this.stateComp = null; }
        const slot = this.element?.querySelector(".part-detail-slot");
        if (slot) while (slot.firstChild) slot.removeChild(slot.firstChild);
    }

    destroy() {
        this.clearSlot();
        if (this.element && this.element.parentNode) this.element.parentNode.removeChild(this.element);
        this.element = null;
    }
}
