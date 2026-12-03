
// js/views/VehiclesView.js

class VehiclesView {
    constructor(container, props = {}) {
        this.container = container;
        this.router = props.router;
        this.prefs = StorageService.getPreferences();

        this.vehicles = [];
        this.filters = {
            search: "",
            type: "",
            fuelType: "",
            status: "active"
        };

        this.filterBar = null;
        this.cards = [];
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
        h1.textContent = "Vehículos";

        const btnNew = document.createElement("button");
        btnNew.type = "button";
        btnNew.className = "btn btn-primary";
        btnNew.textContent = "+ Agregar vehículo";
        btnNew.onclick = () => this.openVehicleModal(null);

        header.append(h1, btnNew);

        const filterSlot = document.createElement("div");
        filterSlot.className = "vehicles-filter-slot";

        const listSlot = document.createElement("div");
        listSlot.className = "vehicles-list-slot";

        this.element.append(header, filterSlot, listSlot);

        this.mountFilterBar(filterSlot);
    }

    mountFilterBar(slot) {
        this.filterBar = new FilterBar(slot, {
            values: this.filters,
            fields: [
                {
                    key: "search",
                    label: "Buscar",
                    type: "text",
                    placeholder: "Alias, marca, modelo o placa..."
                },
                {
                    key: "type",
                    label: "Tipo",
                    type: "select",
                    options: [
                        { value: "", label: "Todos" },
                        ...VEHICLE_TYPES.map(t => ({
                            value: t,
                            label: t
                        }))
                    ]
                },
                {
                    key: "fuelType",
                    label: "Combustible",
                    type: "select",
                    options: [
                        { value: "", label: "Todos" },
                        ...FUEL_TYPES.map(f => ({
                            value: f,
                            label: f
                        }))
                    ]
                },
                {
                    key: "status",
                    label: "Estado",
                    type: "select",
                    defaultValue: "active",
                    options: [
                        { value: "active", label: "Activos" },
                        { value: "archived", label: "Archivados" },
                        { value: "all", label: "Todos" }
                    ]
                }
            ],
            onChange: (newFilters) => {
                this.filters = newFilters;
                this.renderList();
            }
        });
    }

    async loadData() {
        const slot = this.element.querySelector(".vehicles-list-slot");

        this.clearList();

        this.stateComp = new LoadingState(slot, {
            message: "Cargando flota de vehículos..."
        });

        try {
            this.prefs = StorageService.getPreferences();

            this.vehicles = await dbService.getAll("vehicles");

            this.vehicles.sort((a, b) =>
                (b.createdAt || "").localeCompare(a.createdAt || "")
            );

            this.renderList();
        } catch (err) {
            this.clearList();

            this.stateComp = new ErrorState(slot, {
                message: err.message,
                onRetry: () => this.loadData()
            });
        }
    }

    renderList() {
        const slot = this.element.querySelector(".vehicles-list-slot");

        this.clearList();

        if (this.vehicles.length === 0) {
            this.stateComp = new EmptyState(slot, {
                title: "Aún no tienes vehículos registrados",
                message: "Registra tu primer vehículo para comenzar a llevar el control de servicios, repuestos y combustible.",
                actionLabel: "Agregar vehículo",
                onAction: () => this.openVehicleModal(null)
            });

            return;
        }

        const q = this.filters.search.trim().toLowerCase();

        const filtered = this.vehicles.filter(v => {
            if (this.filters.status === "active" && !v.active) return false;
            if (this.filters.status === "archived" && v.active) return false;
            if (this.filters.type && v.type !== this.filters.type) return false;
            if (this.filters.fuelType && v.fuelType !== this.filters.fuelType) return false;

            if (q) {
                const hay = `${v.alias} ${v.brand} ${v.model} ${v.plate || ""}`.toLowerCase();

                if (!hay.includes(q)) return false;
            }

            return true;
        });

        if (filtered.length === 0) {
            this.stateComp = new EmptyState(slot, {
                title: "Sin coincidencias",
                message: "Ningún vehículo coincide con los filtros aplicados."
            });

            return;
        }

        const grid = document.createElement("div");
        grid.className = "cards-grid";

        slot.appendChild(grid);

        filtered.forEach(vehicle => {
            const card = new VehicleCard(grid, {
                vehicle,
                distanceUnit: this.prefs.distanceUnit,
                onView: (v) => this.router.navigate(`#vehicle/${v.id}`),
                onEdit: (v) => this.openVehicleModal(v),
                onToggleArchive: (v) => this.toggleArchive(v),
                onDelete: (v) => this.confirmDelete(v)
            });

            this.cards.push(card);
        });
    }

    openVehicleModal(existingVehicle) {
        const isEdit = Boolean(existingVehicle);
        const unit = this.prefs.distanceUnit;
        const maxYear = new Date().getFullYear() + 1;

        this.activeModal = new Modal({
            title: isEdit
                ? `Editar: ${existingVehicle.alias}`
                : "Registrar nuevo vehículo",
            onClose: () => {
                this.activeModal = null;
            }
        });

        const form = document.createElement("form");
        form.noValidate = true;

        const grid = document.createElement("div");
        grid.className = "form-grid";

        const fAlias = this.makeInput(
            "alias",
            "Alias *",
            "text",
            existingVehicle?.alias || "",
            "Ej: El Corolla"
        );

        const fBrand = this.makeDatalistInput(
            "brand",
            "Marca *",
            existingVehicle?.brand || "",
            Object.keys(VEHICLE_BRANDS_CATALOG)
        );

        const fModel = this.makeDatalistInput(
            "model",
            "Modelo *",
            existingVehicle?.model || "",
            VEHICLE_BRANDS_CATALOG[existingVehicle?.brand] || []
        );

        const fYear = this.makeInput(
            "year",
            "Año *",
            "number",
            existingVehicle?.year || new Date().getFullYear()
        );

        const fPlate = this.makeInput(
            "plate",
            "Placa (opcional)",
            "text",
            existingVehicle?.plate || "",
            "Ej: ABC123D"
        );

        const fType = this.makeSelect(
            "type",
            "Tipo *",
            VEHICLE_TYPES,
            existingVehicle?.type || "Sedán"
        );

        const fFuel = this.makeSelect(
            "fuelType",
            "Combustible *",
            FUEL_TYPES,
            existingVehicle?.fuelType || "Gasolina"
        );

        const displayOdo = existingVehicle
            ? DomainService.toDisplayDistance(existingVehicle.odometer, unit)
            : 0;

        const fOdo = this.makeInput(
            "odometer",
            `Odómetro actual (${unit}) *`,
            "number",
            displayOdo
        );

        // Actualizar sugerencias de modelos cuando cambia la marca
        fBrand.input.oninput = () => {
            const models = VEHICLE_BRANDS_CATALOG[fBrand.input.value.trim()] || [];

            while (fModel.datalist.firstChild) {
                fModel.datalist.removeChild(fModel.datalist.firstChild);
            }

            models.forEach(m => {
                const opt = document.createElement("option");
                opt.value = m;

                fModel.datalist.appendChild(opt);
            });
        };

        grid.append(
            fAlias.wrap,
            fBrand.wrap,
            fModel.wrap,
            fYear.wrap,
            fPlate.wrap,
            fType.wrap,
            fFuel.wrap,
            fOdo.wrap
        );

        const fNotes = this.makeInput(
            "notes",
            "Notas (opcional)",
            "text",
            existingVehicle?.notes || ""
        );

        fNotes.wrap.style.marginTop = "0.85rem";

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
            : "Registrar vehículo";

        actions.append(btnCancel, btnSave);

        form.append(grid, fNotes.wrap, actions);

        form.onsubmit = async (e) => {
            e.preventDefault();

            const fields = [
                fAlias,
                fBrand,
                fModel,
                fYear,
                fPlate,
                fOdo
            ];

            fields.forEach(f => {
                f.errorEl.textContent = "";
            });

            const alias = fAlias.input.value.trim();
            const brand = fBrand.input.value.trim();
            const model = fModel.input.value.trim();
            const year = Number(fYear.input.value);
            const plate = fPlate.input.value.trim().toUpperCase();
            const type = fType.input.value;
            const fuelType = fFuel.input.value;
            const rawOdo = Number(fOdo.input.value);
            const notes = fNotes.input.value.trim();

            let valid = true;

            if (alias.length < 1 || alias.length > 40) {
                fAlias.errorEl.textContent = "El alias es obligatorio (1 a 40 caracteres).";
                valid = false;
            }

            if (brand.length < 1 || brand.length > 40) {
                fBrand.errorEl.textContent = "La marca es obligatoria (1 a 40 caracteres).";
                valid = false;
            }

            if (model.length < 1 || model.length > 40) {
                fModel.errorEl.textContent = "El modelo es obligatorio (1 a 40 caracteres).";
                valid = false;
            }

            if (!Number.isInteger(year) || year < 1950 || year > maxYear) {
                fYear.errorEl.textContent = `Ingresa un año entero entre 1950 y ${maxYear}.`;
                valid = false;
            }

            if (plate && !/^[A-Z0-9-]{1,12}$/i.test(plate)) {
                fPlate.errorEl.textContent = "La placa admite hasta 12 caracteres alfanuméricos.";
                valid = false;
            }

            if (plate) {
                const duplicate = this.vehicles.find(v =>
                    v.active &&
                    v.plate === plate &&
                    v.id !== existingVehicle?.id
                );

                if (duplicate) {
                    fPlate.errorEl.textContent = `La placa ${plate} ya está registrada en el vehículo activo "${duplicate.alias}".`;
                    valid = false;
                }
            }

            const odoKm = DomainService.toStorageKm(rawOdo, unit);

            if (!Number.isFinite(rawOdo) || rawOdo < 0 || odoKm > 9999999) {
                fOdo.errorEl.textContent = "El odómetro debe ser un número entre 0 y 9.999.999 km.";
                valid = false;
            } else if (isEdit && odoKm < existingVehicle.odometer) {
                const currentFormatted = DomainService.formatDistance(
                    existingVehicle.odometer,
                    unit
                );

                fOdo.errorEl.textContent = `El odómetro no puede ser menor al actual (${currentFormatted}).`;
                valid = false;
            }

            if (!valid) return;

            btnSave.disabled = true;

            try {
                if (isEdit) {
                    const updated = {
                        ...existingVehicle,
                        alias,
                        brand,
                        model,
                        year,
                        plate,
                        type,
                        fuelType,
                        odometer: odoKm,
                        baseOdometer: Math.max(
                            existingVehicle.baseOdometer || 0,
                            odoKm
                        ),
                        image: VEHICLE_TYPE_IMAGES[type] || "assets/vehicles/sedan.svg",
                        notes
                    };

                    await dbService.update("vehicles", updated);

                    Toast.show("Vehículo actualizado correctamente.", "success");
                } else {
                    await dbService.add("vehicles", {
                        alias,
                        brand,
                        model,
                        year,
                        plate,
                        type,
                        fuelType,
                        odometer: odoKm,
                        baseOdometer: odoKm,
                        image: VEHICLE_TYPE_IMAGES[type] || "assets/vehicles/sedan.svg",
                        notes,
                        active: true
                    });

                    Toast.show("Vehículo registrado correctamente.", "success");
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

    async toggleArchive(vehicle) {
        try {
            await dbService.update("vehicles", {
                ...vehicle,
                active: !vehicle.active
            });

            Toast.show(
                vehicle.active
                    ? "Vehículo archivado."
                    : "Vehículo reactivado.",
                "info"
            );

            await this.loadData();
        } catch (err) {
            Toast.show(err.message, "error");
        }
    }

    async confirmDelete(vehicle) {
        try {
            const [services, parts, fuelLogs] = await Promise.all([
                dbService.getAll("services"),
                dbService.getAll("parts"),
                dbService.getAll("fuelLogs")
            ]);

            const srvCount = services.filter(
                s => s.vehicleId === vehicle.id
            ).length;

            const partCount = parts.filter(
                p => p.vehicleId === vehicle.id
            ).length;

            const fuelCount = fuelLogs.filter(
                f => f.vehicleId === vehicle.id
            ).length;

            const confirmed = await ConfirmDialog.ask({
                title: `Eliminar "${vehicle.alias}"`,
                message: "Esta acción eliminará el vehículo y todo su historial asociado de forma irreversible:",
                impactDetails: [
                    `${srvCount} servicio(s) registrado(s)`,
                    `${partCount} repuesto(s) asociado(s) al vehículo`,
                    `${fuelCount} carga(s) de combustible`
                ],
                confirmText: "Eliminar todo definitivamente"
            });

            if (!confirmed) return;

            await dbService.deleteVehicleCascade(vehicle.id);

            Toast.show("Vehículo e historial eliminados.", "success");

            await this.loadData();
        } catch (err) {
            Toast.show(err.message, "error");
        }
    }

    makeInput(name, labelText, type, value, placeholder = "") {
        const wrap = document.createElement("div");
        wrap.className = "form-group";

        const label = document.createElement("label");
        label.className = "form-label";
        label.htmlFor = `veh-${name}`;
        label.textContent = labelText;

        const input = document.createElement("input");
        input.type = type;
        input.id = `veh-${name}`;
        input.value = value;

        if (placeholder) {
            input.placeholder = placeholder;
        }

        const errorEl = document.createElement("span");
        errorEl.className = "field-error";

        wrap.append(label, input, errorEl);

        return { wrap, input, errorEl };
    }

    makeDatalistInput(name, labelText, value, optionsList) {
        const base = this.makeInput(name, labelText, "text", value);

        const listId = `dl-${name}`;

        base.input.setAttribute("list", listId);

        const datalist = document.createElement("datalist");
        datalist.id = listId;

        optionsList.forEach(item => {
            const opt = document.createElement("option");
            opt.value = item;

            datalist.appendChild(opt);
        });

        base.wrap.appendChild(datalist);

        return { ...base, datalist };
    }

    makeSelect(name, labelText, optionsList, selectedValue) {
        const wrap = document.createElement("div");
        wrap.className = "form-group";

        const label = document.createElement("label");
        label.className = "form-label";
        label.htmlFor = `veh-${name}`;
        label.textContent = labelText;

        const input = document.createElement("select");
        input.id = `veh-${name}`;

        optionsList.forEach(item => {
            const opt = document.createElement("option");

            opt.value = item;
            opt.textContent = item;

            if (item === selectedValue) {
                opt.selected = true;
            }

            input.appendChild(opt);
        });

        wrap.append(label, input);

        return { wrap, input };
    }

    clearList() {
        if (this.stateComp) {
            this.stateComp.destroy();
            this.stateComp = null;
        }

        this.cards.forEach(c => c.destroy());
        this.cards = [];

        const slot = this.element?.querySelector(".vehicles-list-slot");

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
