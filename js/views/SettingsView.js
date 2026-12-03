
// js/views/SettingsView.js

class SettingsView {

    // =========================================================
    // CONSTRUCTOR
    // =========================================================

    constructor(container, props = {}) {
        this.container = container;
        this.router = props.router;
        this.prefs = StorageService.getPreferences();
        this.vehicles = [];
        this.activeModal = null;
        this.element = null;

        this.renderBase();
        this.container.appendChild(this.element);
        this.loadInitialData();
    }


    // =========================================================
    // ESTRUCTURA BASE
    // =========================================================

    renderBase() {
        this.element = document.createElement("div");
        this.element.className = "vista-animada";

        const header = document.createElement("div");
        header.className = "view-header";

        const h1 = document.createElement("h1");
        h1.className = "view-title";
        h1.textContent = "Ajustes y respaldo";

        header.appendChild(h1);

        const contentSlot = document.createElement("div");
        contentSlot.className = "settings-content-slot";

        this.element.append(header, contentSlot);
    }


    // =========================================================
    // CARGA DE DATOS
    // =========================================================

    async loadInitialData() {
        const slot = this.element.querySelector(".settings-content-slot");

        while (slot.firstChild) {
            slot.removeChild(slot.firstChild);
        }

        this.prefs = StorageService.getPreferences();

        try {
            this.vehicles = await dbService.getAll("vehicles");
        } catch (_) {
            this.vehicles = [];
        }

        this.renderPreferencesCard(slot);
        this.renderBackupCard(slot);

        await this.renderStorageAndPwaCard(slot);
    }


    // =========================================================
    // TARJETA DE PREFERENCIAS
    // =========================================================

    renderPreferencesCard(slot) {
        const card = document.createElement("section");
        card.className = "surface-card";

        const h2 = document.createElement("h2");
        h2.className = "chart-card-title";
        h2.textContent = "Preferencias de visualización";

        const grid = document.createElement("div");
        grid.className = "form-grid";

        // Tema de interfaz
        const selTheme = this.makeSelect(
            "pref-theme",
            "Tema de interfaz",
            [
                { value: "light", label: "Claro" },
                { value: "dark", label: "Oscuro" }
            ],
            this.prefs.theme
        );

        // Unidad de distancia
        const selUnit = this.makeSelect(
            "pref-unit",
            "Unidad de distancia (captura y vista)",
            [
                { value: "km", label: "Kilómetros (km)" },
                { value: "mi", label: "Millas (mi)" }
            ],
            this.prefs.distanceUnit
        );

        // Moneda
        const selCurrency = this.makeSelect(
            "pref-currency",
            "Moneda de presentación",
            [
                { value: "USD", label: "Dólar estadounidense (USD)" },
                { value: "VES", label: "Bolívar (VES)" },
                { value: "EUR", label: "Euro (EUR)" }
            ],
            this.prefs.currency
        );

        // Formato de fecha
        const selDate = this.makeSelect(
            "pref-date",
            "Formato de fecha",
            [
                { value: "DD/MM/YYYY", label: "DD/MM/YYYY" },
                { value: "YYYY-MM-DD", label: "YYYY-MM-DD" }
            ],
            this.prefs.dateFormat
        );

        // Vehículo predeterminado
        const selDefVeh = this.makeSelect(
            "pref-veh",
            "Vehículo por defecto en Resumen",
            [
                { value: "", label: "Todos los vehículos" },
                ...this.vehicles.map(v => ({
                    value: String(v.id),
                    label: v.alias
                }))
            ],
            this.prefs.defaultVehicleId
                ? String(this.prefs.defaultVehicleId)
                : ""
        );

        // Guardar preferencias
        const savePrefs = () => {
            this.prefs = StorageService.savePreferences({
                theme: selTheme.input.value,
                distanceUnit: selUnit.input.value,
                currency: selCurrency.input.value,
                dateFormat: selDate.input.value,
                defaultVehicleId: selDefVeh.input.value
                    ? Number(selDefVeh.input.value)
                    : null
            });

            Toast.show("Preferencias guardadas.", "success");
        };

        // Eventos y montaje de controles
        [
            selTheme,
            selUnit,
            selCurrency,
            selDate,
            selDefVeh
        ].forEach(select => {
            select.input.onchange = savePrefs;
            grid.appendChild(select.wrap);
        });

        card.append(h2, grid);
        slot.appendChild(card);
    }


    // =========================================================
    // TARJETA DE RESPALDO E IMPORTACIÓN
    // =========================================================

    renderBackupCard(slot) {
        const card = document.createElement("section");
        card.className = "surface-card";

        const h2 = document.createElement("h2");
        h2.className = "chart-card-title";
        h2.textContent = "Respaldo de datos (JSON)";

        const desc = document.createElement("p");
        desc.className = "vehicle-card-sub";
        desc.style.marginBottom = "1rem";
        desc.textContent =
            "Exporta todos tus vehículos, servicios, repuestos y cargas a un archivo JSON o restaura un respaldo previo validado.";

        const actions = document.createElement("div");
        actions.className = "view-actions";


        // -----------------------------------------------------
        // Exportar respaldo
        // -----------------------------------------------------

        const btnExport = document.createElement("button");
        btnExport.type = "button";
        btnExport.className = "btn btn-primary";
        btnExport.textContent = "Exportar respaldo JSON";

        btnExport.onclick = async () => {
            try {
                await BackupService.exportBackup();

                Toast.show(
                    "Respaldo exportado correctamente.",
                    "success"
                );
            } catch (err) {
                Toast.show(err.message, "error");
            }
        };


        // -----------------------------------------------------
        // Importar respaldo
        // -----------------------------------------------------

        const fileInput = document.createElement("input");
        fileInput.type = "file";
        fileInput.accept = ".json,application/json";
        fileInput.className = "hidden";

        const btnImport = document.createElement("button");
        btnImport.type = "button";
        btnImport.className = "btn btn-secondary";
        btnImport.textContent = "Importar respaldo JSON";

        btnImport.onclick = () => {
            fileInput.value = "";
            fileInput.click();
        };

        fileInput.onchange = async () => {
            const file = fileInput.files?.[0];

            if (!file) return;

            try {
                const text = await file.text();

                const { parsed, summary } =
                    BackupService.validateBackupObject(text);

                this.openImportConfirmModal(parsed, summary);

            } catch (err) {
                Toast.show(err.message, "error");
            }
        };


        // -----------------------------------------------------
        // Cargar datos de ejemplo
        // -----------------------------------------------------

        const btnDemo = document.createElement("button");
        btnDemo.type = "button";
        btnDemo.className = "btn btn-secondary";
        btnDemo.textContent = "Cargar datos de ejemplo";
        btnDemo.onclick = () => this.loadSampleData();


        // Montaje de acciones
        actions.append(
            btnExport,
            btnImport,
            fileInput,
            btnDemo
        );

        card.append(h2, desc, actions);
        slot.appendChild(card);
    }


    // =========================================================
    // MODAL DE CONFIRMACIÓN DE IMPORTACIÓN
    // =========================================================

    openImportConfirmModal(parsedBackup, summary) {
        this.activeModal = new Modal({
            title: "Confirmar importación de respaldo",
            onClose: () => {
                this.activeModal = null;
            }
        });

        const box = document.createElement("div");

        const pIntro = document.createElement("p");
        pIntro.textContent =
            "El archivo superó la validación de esquema e integridad referencial. Al confirmar, se reemplazarán todos los datos actuales por los siguientes registros:";


        // -----------------------------------------------------
        // Resumen de registros que serán importados
        // -----------------------------------------------------

        const ul = document.createElement("ul");
        ul.className = "confirm-impact-list";
        ul.style.color = "var(--text-main)";

        [
            `Vehículos: ${summary.vehicles}`,
            `Servicios: ${summary.services}`,
            `Repuestos: ${summary.parts}`,
            `Cargas de combustible: ${summary.fuelLogs}`
        ].forEach(line => {
            const li = document.createElement("li");
            li.textContent = line;
            ul.appendChild(li);
        });

        box.append(pIntro, ul);


        // -----------------------------------------------------
        // Opción para importar preferencias
        // -----------------------------------------------------

        let chkPrefs = null;

        if (summary.hasPreferences) {
            const chkRow = document.createElement("div");
            chkRow.className = "checkbox-row";
            chkRow.style.paddingTop = "0.5rem";

            chkPrefs = document.createElement("input");
            chkPrefs.type = "checkbox";
            chkPrefs.id = "imp-prefs";
            chkPrefs.checked = true;

            const lbl = document.createElement("label");
            lbl.htmlFor = "imp-prefs";
            lbl.className = "form-label";
            lbl.textContent =
                "Aplicar también las preferencias guardadas en el respaldo";

            chkRow.append(chkPrefs, lbl);
            box.appendChild(chkRow);
        }


        // -----------------------------------------------------
        // Botones del modal
        // -----------------------------------------------------

        const actions = document.createElement("div");
        actions.className = "modal-actions-row";

        const btnC = document.createElement("button");
        btnC.type = "button";
        btnC.className = "btn btn-secondary";
        btnC.textContent = "Cancelar";
        btnC.onclick = () => this.activeModal.close();

        const btnOk = document.createElement("button");
        btnOk.type = "button";
        btnOk.className = "btn btn-primary";
        btnOk.textContent = "Reemplazar e importar";

        btnOk.onclick = async () => {
            btnOk.disabled = true;

            try {
                await BackupService.applyValidatedBackup(
                    parsedBackup,
                    Boolean(chkPrefs?.checked)
                );

                Toast.show(
                    "Respaldo restaurado exitosamente.",
                    "success"
                );

                this.activeModal.close();
                await this.loadInitialData();

            } catch (err) {
                btnOk.disabled = false;
                Toast.show(err.message, "error");
            }
        };

        actions.append(btnC, btnOk);
        box.appendChild(actions);

        this.activeModal.setContent(box);
    }


    // =========================================================
    // ALMACENAMIENTO LOCAL Y ESTADO PWA
    // =========================================================

    async renderStorageAndPwaCard(slot) {
        const card = document.createElement("section");
        card.className = "surface-card";

        const h2 = document.createElement("h2");
        h2.className = "chart-card-title";
        h2.textContent = "Almacenamiento local y estado PWA";


        // -----------------------------------------------------
        // Estimación de almacenamiento
        // -----------------------------------------------------

        const pStorage = document.createElement("p");
        pStorage.style.marginBottom = "0.6rem";

        if (navigator.storage && navigator.storage.estimate) {
            try {
                const est = await navigator.storage.estimate();

                const usedKb = (
                    (est.usage || 0) / 1024
                ).toFixed(1);

                const quotaMb = (
                    (est.quota || 0) / (1024 * 1024)
                ).toFixed(0);

                pStorage.textContent =
                    `Uso estimado en navegador: ${usedKb} KB de ~${quotaMb} MB disponibles.`;

            } catch (_) {
                pStorage.textContent =
                    "Estimación de almacenamiento no disponible en este navegador.";
            }

        } else {
            pStorage.textContent =
                "API de estimación de almacenamiento no soportada.";
        }


        // -----------------------------------------------------
        // Estado del Service Worker
        // -----------------------------------------------------

        const pSw = document.createElement("p");
        pSw.style.marginBottom = "1rem";

        const swSupported = "serviceWorker" in navigator;

        const swActive =
            swSupported && Boolean(navigator.serviceWorker.controller);

        pSw.textContent =
            `Estado de Service Worker (PWA): ${
                swActive
                    ? "Activo y cacheado para uso sin conexión"
                    : (
                        swSupported
                            ? "Registrado (recarga si es la primera visita)"
                            : "No soportado"
                    )
            }.`;


        // -----------------------------------------------------
        // Acciones de almacenamiento y mantenimiento
        // -----------------------------------------------------

        const actions = document.createElement("div");
        actions.className = "view-actions";


        // Solicitar almacenamiento persistente
        if (navigator.storage && navigator.storage.persist) {
            const btnPersist = document.createElement("button");
            btnPersist.type = "button";
            btnPersist.className = "btn btn-secondary";
            btnPersist.textContent =
                "Solicitar almacenamiento persistente";

            btnPersist.onclick = async () => {
                const granted = await navigator.storage.persist();

                Toast.show(
                    granted
                        ? "Almacenamiento persistente concedido."
                        : "El navegador mantiene almacenamiento estándar.",
                    "info"
                );
            };

            actions.appendChild(btnPersist);
        }


        // -----------------------------------------------------
        // Eliminar todos los datos
        // -----------------------------------------------------

        const btnClearAll = document.createElement("button");
        btnClearAll.type = "button";
        btnClearAll.className = "btn btn-danger";
        btnClearAll.textContent = "Eliminar todos los datos";

        btnClearAll.onclick = async () => {
            const confirmed = await ConfirmDialog.ask({
                title: "Eliminar todos los datos",
                message:
                    "Se borrarán permanentemente todos los vehículos, servicios, repuestos y cargas de IndexedDB.",
                requireKeyword: "ELIMINAR",
                confirmText: "Borrar base de datos"
            });

            if (!confirmed) return;

            try {
                await dbService.clearAllData();
                StorageService.resetPreferences();

                Toast.show(
                    "Todos los datos fueron eliminados.",
                    "success"
                );

                await this.loadInitialData();

            } catch (err) {
                Toast.show(err.message, "error");
            }
        };

        actions.appendChild(btnClearAll);

        card.append(h2, pStorage, pSw, actions);
        slot.appendChild(card);
    }


    // =========================================================
    // CARGA DE DATOS DE EJEMPLO
    // =========================================================

    async loadSampleData() {
        try {
            const now = new Date();

            const ym =
                `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;


            // -------------------------------------------------
            // Vehículo de ejemplo
            // -------------------------------------------------

            const v1 = await dbService.add("vehicles", {
                alias: "El Corolla",
                brand: "Toyota",
                model: "Corolla",
                year: 2020,
                plate: "ABC123D",
                type: "Sedán",
                fuelType: "Gasolina",
                odometer: 45800,
                baseOdometer: 45000,
                image: VEHICLE_TYPE_IMAGES["Sedán"],
                notes: "Uso diario",
                active: true
            });


            // -------------------------------------------------
            // Repuestos de ejemplo
            // -------------------------------------------------

            const p1 = await dbService.add("parts", {
                vehicleId: v1.id,
                date: `${ym}-04`,
                name: "Filtro de aceite Toyota",
                category: "Repuesto",
                brand: "Denso",
                partNumber: "90915-YZZF2",
                quantity: 1,
                unitCost: 14.5,
                totalCost: 14.5,
                supplier: "AutoPartes Norte",
                notes: ""
            });

            await dbService.add("parts", {
                vehicleId: v1.id,
                date: `${ym}-06`,
                name: "Pastillas de freno delanteras",
                category: "Repuesto",
                brand: "Brembo",
                partNumber: "P83102",
                quantity: 1,
                unitCost: 48,
                totalCost: 48,
                supplier: "Frenos Express",
                notes: "Para próximo servicio"
            });


            // -------------------------------------------------
            // Servicio de ejemplo
            // -------------------------------------------------

            await dbService.add("services", {
                vehicleId: v1.id,
                type: "maintenance",
                category: "Fluidos",
                date: `${ym}-05T10:00`,
                odometer: 45300,
                workshop: "Taller Central",
                description: "Cambio de aceite y filtro",
                tasks: [
                    {
                        name: "Cambio aceite sintético 5W-30",
                        cost: 35,
                        notes: ""
                    }
                ],
                partIds: [p1.id],
                laborCost: 15,
                totalCost: 64.5,
                status: "completed",
                completedAt: `${ym}-05T11:30`,
                notes: ""
            });


            // -------------------------------------------------
            // Cargas de combustible de ejemplo
            // -------------------------------------------------

            await dbService.add("fuelLogs", {
                vehicleId: v1.id,
                date: `${ym}-02T08:15`,
                odometer: 45100,
                liters: 38,
                pricePerLiter: 0.5,
                totalCost: 19,
                station: "Estación El Lago",
                fullTank: true,
                notes: ""
            });

            await dbService.add("fuelLogs", {
                vehicleId: v1.id,
                date: `${ym}-12T17:40`,
                odometer: 45800,
                liters: 44,
                pricePerLiter: 0.5,
                totalCost: 22,
                station: "Estación El Lago",
                fullTank: true,
                notes: ""
            });


            // -------------------------------------------------
            // Finalización
            // -------------------------------------------------

            Toast.show(
                "Datos de ejemplo cargados correctamente.",
                "success"
            );

            await this.loadInitialData();

        } catch (err) {
            Toast.show(err.message, "error");
        }
    }


    // =========================================================
    // HELPERS
    // =========================================================

    makeSelect(id, labelText, options, selectedVal) {
        const wrap = document.createElement("div");
        wrap.className = "form-group";

        const label = document.createElement("label");
        label.className = "form-label";
        label.htmlFor = id;
        label.textContent = labelText;

        const input = document.createElement("select");
        input.id = id;

        options.forEach(o => {
            const opt = document.createElement("option");

            opt.value = o.value;
            opt.textContent = o.label;

            if (o.value === selectedVal) {
                opt.selected = true;
            }

            input.appendChild(opt);
        });

        wrap.append(label, input);

        return { wrap, input };
    }


    // =========================================================
    // LIMPIEZA Y DESTRUCCIÓN
    // =========================================================

    destroy() {
        if (this.activeModal) {
            this.activeModal.destroy();
        }

        if (this.element && this.element.parentNode) {
            this.element.parentNode.removeChild(this.element);
        }

        this.element = null;
    }
}
