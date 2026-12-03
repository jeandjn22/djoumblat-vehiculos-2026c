// js/services/backup.js

const BackupService = {
    async exportBackup() {
        const [vehicles, services, parts, fuelLogs] = await Promise.all([
            dbService.getAll("vehicles"),
            dbService.getAll("services"),
            dbService.getAll("parts"),
            dbService.getAll("fuelLogs")
        ]);

        const preferences = StorageService.getPreferences();

        const payload = {
            schemaVersion: 1,
            app: "vehicle-maintenance",
            exportedAt: DomainService.nowLocalIso(),
            preferences: {
                theme: preferences.theme,
                distanceUnit: preferences.distanceUnit,
                currency: preferences.currency,
                dateFormat: preferences.dateFormat
            },
            data: {
                vehicles,
                services,
                parts,
                fuelLogs
            }
        };

        const jsonStr = JSON.stringify(payload, null, 2);
        const blob = new Blob([jsonStr], { type: "application/json" });
        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");
        link.href = url;
        link.download = `rendicar-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);

        return payload;
    },

    validateBackupObject(rawText) {
        let parsed;
        try {
            parsed = JSON.parse(rawText);
        } catch (_) {
            throw new Error("El archivo seleccionado no es un JSON válido.");
        }

        if (!parsed || typeof parsed !== "object") {
            throw new Error("Estructura de respaldo inválida.");
        }

        if (parsed.app !== "vehicle-maintenance") {
            throw new Error("El archivo no pertenece a esta aplicación (campo 'app' inválido).");
        }

        if (parsed.schemaVersion !== 1) {
            throw new Error(`Versión de esquema no soportada (${parsed.schemaVersion}). Se esperaba schemaVersion: 1.`);
        }

        const data = parsed.data;
        if (!data || typeof data !== "object") {
            throw new Error("Falta el bloque 'data' en el respaldo.");
        }

        const requiredArrays = ["vehicles", "services", "parts", "fuelLogs"];
        for (const key of requiredArrays) {
            if (!Array.isArray(data[key])) {
                throw new Error(`El campo 'data.${key}' debe ser una lista.`);
            }
        }

        // Validar integridad referencial de IDs (Requerimiento 6.3)
        const vehicleIds = new Set();
        for (const v of data.vehicles) {
            if (typeof v.id !== "number" || !v.alias || !v.brand || !v.model) {
                throw new Error("Uno o más vehículos en el respaldo tienen campos obligatorios inválidos.");
            }
            vehicleIds.add(v.id);
        }

        const partIds = new Set();
        for (const p of data.parts) {
            if (typeof p.id !== "number" || !p.name) {
                throw new Error("Uno o más repuestos en el respaldo tienen campos inválidos.");
            }
            if (p.vehicleId !== null && p.vehicleId !== undefined && !vehicleIds.has(p.vehicleId)) {
                throw new Error(`Integridad referencial rota: el repuesto #${p.id} apunta a un vehículo inexistente (${p.vehicleId}).`);
            }
            partIds.add(p.id);
        }

        for (const s of data.services) {
            if (typeof s.id !== "number" || !vehicleIds.has(s.vehicleId)) {
                throw new Error(`Integridad referencial rota: el servicio #${s.id} apunta a un vehículo inexistente.`);
            }
            if (Array.isArray(s.partIds)) {
                for (const pId of s.partIds) {
                    if (!partIds.has(pId)) {
                        throw new Error(`Integridad referencial rota: el servicio #${s.id} referencia un repuesto inexistente (#${pId}).`);
                    }
                }
            }
        }

        for (const f of data.fuelLogs) {
            if (typeof f.id !== "number" || !vehicleIds.has(f.vehicleId)) {
                throw new Error(`Integridad referencial rota: la carga #${f.id} apunta a un vehículo inexistente.`);
            }
        }

        return {
            parsed,
            summary: {
                vehicles: data.vehicles.length,
                services: data.services.length,
                parts: data.parts.length,
                fuelLogs: data.fuelLogs.length,
                hasPreferences: Boolean(parsed.preferences && typeof parsed.preferences === "object")
            }
        };
    },

    async applyValidatedBackup(parsedBackup, applyPreferences = false) {
        await dbService.replaceAllFromBackup(parsedBackup.data);

        if (applyPreferences && parsedBackup.preferences) {
            const p = parsedBackup.preferences;
            StorageService.savePreferences({
                ...(p.theme ? { theme: p.theme } : {}),
                ...(p.distanceUnit ? { distanceUnit: p.distanceUnit } : {}),
                ...(p.currency ? { currency: p.currency } : {}),
                ...(p.dateFormat ? { dateFormat: p.dateFormat } : {})
            });
        }
    }
};
