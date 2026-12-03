// js/components/VehicleCard.js

class VehicleCard {
    constructor(container, props = {}) {
        this.container = container;
        this.vehicle = props.vehicle;
        this.distanceUnit = props.distanceUnit || "km";
        this.callbacks = {
            onView: props.onView || (() => {}),
            onEdit: props.onEdit || (() => {}),
            onToggleArchive: props.onToggleArchive || (() => {}),
            onDelete: props.onDelete || (() => {})
        };

        this.element = null;
        this.render();
        this.container.appendChild(this.element);
    }

    render() {
        const v = this.vehicle;
        this.element = document.createElement("article");
        this.element.className = `vehicle-card vista-animada ${v.active ? "" : "vehicle-card-archived"}`;

        const imgWrap = document.createElement("div");
        imgWrap.className = "vehicle-card-img-wrap";

        const img = document.createElement("img");
        img.className = "vehicle-card-img";
        img.src = v.image || VEHICLE_TYPE_IMAGES[v.type] || "assets/vehicles/sedan.svg";
        img.alt = `${v.type} ${v.brand} ${v.model}`;

        const badge = document.createElement("span");
        badge.className = `status-pill ${v.active ? "status-active" : "status-archived"}`;
        badge.textContent = v.active ? "Activo" : "Archivado";

        imgWrap.append(img, badge);

        const body = document.createElement("div");
        body.className = "vehicle-card-body";

        const title = document.createElement("h3");
        title.className = "vehicle-card-alias";
        title.textContent = v.alias;

        const subtitle = document.createElement("p");
        subtitle.className = "vehicle-card-sub";
        subtitle.textContent = `${v.brand} ${v.model} (${v.year})`;

        const metaRow = document.createElement("div");
        metaRow.className = "vehicle-card-meta";

        const pillFuel = document.createElement("span");
        pillFuel.className = "meta-chip";
        pillFuel.textContent = v.fuelType;

        if (v.plate) {
            const pillPlate = document.createElement("span");
            pillPlate.className = "meta-chip";
            pillPlate.textContent = `Placa: ${v.plate}`;
            metaRow.appendChild(pillPlate);
        }
        metaRow.appendChild(pillFuel);

        const odoText = document.createElement("p");
        odoText.className = "vehicle-card-odo";
        odoText.textContent = `Odómetro: ${DomainService.formatDistance(v.odometer, this.distanceUnit)}`;

        body.append(title, subtitle, metaRow, odoText);

        const footer = document.createElement("div");
        footer.className = "vehicle-card-footer";

        const btnView = document.createElement("button");
        btnView.type = "button";
        btnView.className = "btn btn-primary btn-sm";
        btnView.textContent = "Ver ficha";
        btnView.onclick = () => this.callbacks.onView(v);

        const btnEdit = document.createElement("button");
        btnEdit.type = "button";
        btnEdit.className = "btn btn-secondary btn-sm";
        btnEdit.textContent = "Editar";
        btnEdit.onclick = () => this.callbacks.onEdit(v);

        const btnArchive = document.createElement("button");
        btnArchive.type = "button";
        btnArchive.className = "btn btn-secondary btn-sm";
        btnArchive.textContent = v.active ? "Archivar" : "Reactivar";
        btnArchive.onclick = () => this.callbacks.onToggleArchive(v);

        const btnDelete = document.createElement("button");
        btnDelete.type = "button";
        btnDelete.className = "btn btn-danger btn-sm";
        btnDelete.textContent = "Eliminar";
        btnDelete.onclick = () => this.callbacks.onDelete(v);

        footer.append(btnView, btnEdit, btnArchive, btnDelete);
        this.element.append(imgWrap, body, footer);
    }

    destroy() {
        if (this.element && this.element.parentNode) {
            this.element.parentNode.removeChild(this.element);
        }
        this.element = null;
    }
}
