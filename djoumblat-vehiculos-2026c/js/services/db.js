
// js/services/db.js

const DB_NAME = "rendicar_db";
const DB_VERSION = 1;

class DatabaseService {
    constructor() {
        this.db = null;
    }

    open() {
        if (this.db) return Promise.resolve(this.db);

        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onblocked = () => {
                document.dispatchEvent(new CustomEvent("db-blocked", {
                    detail: {
                        message: "Otra pestaña tiene una versión anterior abierta. Por favor, recarga la página."
                    }
                }));
            };

            request.onupgradeneeded = (event) => {
                const db = event.target.result;

                if (!db.objectStoreNames.contains("vehicles")) {
                    const vStore = db.createObjectStore("vehicles", {
                        keyPath: "id",
                        autoIncrement: true
                    });

                    vStore.createIndex("alias", "alias", { unique: false });
                    vStore.createIndex("type", "type", { unique: false });
                    vStore.createIndex("fuelType", "fuelType", { unique: false });
                    vStore.createIndex("active", "active", { unique: false });
                }

                if (!db.objectStoreNames.contains("services")) {
                    const sStore = db.createObjectStore("services", {
                        keyPath: "id",
                        autoIncrement: true
                    });

                    sStore.createIndex("vehicleId", "vehicleId", { unique: false });
                    sStore.createIndex("date", "date", { unique: false });
                    sStore.createIndex("type", "type", { unique: false });
                    sStore.createIndex("category", "category", { unique: false });
                    sStore.createIndex("status", "status", { unique: false });
                    sStore.createIndex("partIds", "partIds", {
                        unique: false,
                        multiEntry: true
                    });
                }

                if (!db.objectStoreNames.contains("parts")) {
                    const pStore = db.createObjectStore("parts", {
                        keyPath: "id",
                        autoIncrement: true
                    });

                    pStore.createIndex("vehicleId", "vehicleId", { unique: false });
                    pStore.createIndex("date", "date", { unique: false });
                    pStore.createIndex("category", "category", { unique: false });
                }

                if (!db.objectStoreNames.contains("fuelLogs")) {
                    const fStore = db.createObjectStore("fuelLogs", {
                        keyPath: "id",
                        autoIncrement: true
                    });

                    fStore.createIndex("vehicleId", "vehicleId", { unique: false });
                    fStore.createIndex("date", "date", { unique: false });
                    fStore.createIndex("fullTank", "fullTank", { unique: false });
                }
            };

            request.onsuccess = (event) => {
                this.db = event.target.result;

                this.db.onversionchange = () => {
                    this.db.close();
                    this.db = null;

                    document.dispatchEvent(new CustomEvent("db-versionchange", {
                        detail: {
                            message: "La base de datos se actualizó en otra pestaña. Recarga para continuar."
                        }
                    }));
                };

                resolve(this.db);
            };

            request.onerror = (event) => {
                reject(
                    this.formatError(
                        event.target.error,
                        "No se pudo abrir la base de datos local."
                    )
                );
            };
        });
    }

    formatError(domError, fallbackMsg) {
        if (domError && domError.name === "QuotaExceededError") {
            return new Error(
                "Almacenamiento lleno (QuotaExceededError). Te recomendamos exportar un respaldo JSON en Ajustes y liberar espacio."
            );
        }

        return new Error(domError?.message || fallbackMsg);
    }

    reqToPromise(request) {
        return new Promise((resolve, reject) => {
            request.onsuccess = () => resolve(request.result);

            request.onerror = () => {
                reject(
                    this.formatError(
                        request.error,
                        "Error en operación de base de datos."
                    )
                );
            };
        });
    }

    txDone(tx) {
        return new Promise((resolve, reject) => {
            tx.oncomplete = () => resolve();

            tx.onerror = () => {
                reject(
                    this.formatError(
                        tx.error,
                        "La transacción falló y fue revertida."
                    )
                );
            };

            tx.onabort = () => {
                reject(
                    this.formatError(
                        tx.error,
                        "La transacción fue abortada."
                    )
                );
            };
        });
    }

    async getAll(storeName) {
        const db = await this.open();
        const tx = db.transaction(storeName, "readonly");

        return this.reqToPromise(
            tx.objectStore(storeName).getAll()
        );
    }

    async getById(storeName, id) {
        const db = await this.open();
        const tx = db.transaction(storeName, "readonly");

        return this.reqToPromise(
            tx.objectStore(storeName).get(Number(id))
        );
    }

    async add(storeName, record) {
        const db = await this.open();
        const now = new Date().toISOString().slice(0, 16);

        const payload = {
            ...record,
            createdAt: now,
            updatedAt: now
        };

        delete payload.id;

        const tx = db.transaction(storeName, "readwrite");

        const id = await this.reqToPromise(
            tx.objectStore(storeName).add(payload)
        );

        await this.txDone(tx);

        return { ...payload, id };
    }

    async update(storeName, record) {
        const db = await this.open();
        const now = new Date().toISOString().slice(0, 16);

        const payload = {
            ...record,
            updatedAt: now
        };

        const tx = db.transaction(storeName, "readwrite");

        await this.reqToPromise(
            tx.objectStore(storeName).put(payload)
        );

        await this.txDone(tx);

        return payload;
    }

    async deleteSingle(storeName, id) {
        const db = await this.open();
        const tx = db.transaction(storeName, "readwrite");

        await this.reqToPromise(
            tx.objectStore(storeName).delete(Number(id))
        );

        await this.txDone(tx);
    }

    // --- OPERACIONES ATÓMICAS MULTI-STORE EN UNA SOLA TRANSACCIÓN ---

    async deleteVehicleCascade(vehicleId) {
        const vId = Number(vehicleId);
        const db = await this.open();

        const tx = db.transaction(
            ["vehicles", "services", "parts", "fuelLogs"],
            "readwrite"
        );

        const vStore = tx.objectStore("vehicles");
        const sStore = tx.objectStore("services");
        const pStore = tx.objectStore("parts");
        const fStore = tx.objectStore("fuelLogs");

        const [services, parts, fuelLogs] = await Promise.all([
            this.reqToPromise(sStore.index("vehicleId").getAll(vId)),
            this.reqToPromise(pStore.index("vehicleId").getAll(vId)),
            this.reqToPromise(fStore.index("vehicleId").getAll(vId))
        ]);

        services.forEach(s => sStore.delete(s.id));
        parts.forEach(p => pStore.delete(p.id));
        fuelLogs.forEach(f => fStore.delete(f.id));

        vStore.delete(vId);

        await this.txDone(tx);
    }

    async deleteServiceKeepPartsPending(serviceId) {
        const sId = Number(serviceId);
        const db = await this.open();

        const tx = db.transaction("services", "readwrite");

        await this.reqToPromise(
            tx.objectStore("services").delete(sId)
        );

        await this.txDone(tx);
    }

    async deletePartAndUnlink(partId) {
        const pId = Number(partId);
        const db = await this.open();

        const tx = db.transaction(["parts", "services"], "readwrite");

        const pStore = tx.objectStore("parts");
        const sStore = tx.objectStore("services");

        const linkedServices = await this.reqToPromise(
            sStore.index("partIds").getAll(pId)
        );

        const now = new Date().toISOString().slice(0, 16);

        linkedServices.forEach(srv => {
            srv.partIds = (srv.partIds || []).filter(id => id !== pId);
            srv.updatedAt = now;

            sStore.put(srv);
        });

        pStore.delete(pId);

        await this.txDone(tx);
    }

    async associatePartToService(partId, serviceId) {
        const pId = Number(partId);
        const sId = Number(serviceId);
        const db = await this.open();

        const tx = db.transaction(["parts", "services"], "readwrite");

        const pStore = tx.objectStore("parts");
        const sStore = tx.objectStore("services");

        const [part, service, existingLinks] = await Promise.all([
            this.reqToPromise(pStore.get(pId)),
            this.reqToPromise(sStore.get(sId)),
            this.reqToPromise(sStore.index("partIds").getAll(pId))
        ]);

        if (!part || !service) {
            throw new Error(
                "El servicio o el repuesto seleccionado no existe."
            );
        }

        const otherService = existingLinks.find(s => s.id !== sId);

        if (otherService) {
            throw new Error(
                `Este repuesto ya está asociado al servicio #${otherService.id}. Desasócialo primero.`
            );
        }

        if (part.vehicleId && part.vehicleId !== service.vehicleId) {
            throw new Error(
                "El repuesto pertenece a un vehículo distinto al del servicio."
            );
        }

        const now = new Date().toISOString().slice(0, 16);

        if (!part.vehicleId) {
            part.vehicleId = service.vehicleId;
            part.updatedAt = now;

            pStore.put(part);
        }

        const currentIds = new Set(service.partIds || []);

        currentIds.add(pId);

        service.partIds = Array.from(currentIds);
        service.updatedAt = now;

        sStore.put(service);

        await this.txDone(tx);
    }

    async disassociatePartFromService(partId, serviceId) {
        const pId = Number(partId);
        const sId = Number(serviceId);
        const db = await this.open();

        const tx = db.transaction("services", "readwrite");
        const sStore = tx.objectStore("services");

        const service = await this.reqToPromise(
            sStore.get(sId)
        );

        if (service) {
            service.partIds = (service.partIds || []).filter(id => id !== pId);
            service.updatedAt = new Date().toISOString().slice(0, 16);

            sStore.put(service);
        }

        await this.txDone(tx);
    }

    async replaceAllFromBackup(data) {
        const db = await this.open();

        const tx = db.transaction(
            ["vehicles", "services", "parts", "fuelLogs"],
            "readwrite"
        );

        const stores = ["vehicles", "services", "parts", "fuelLogs"];

        for (const name of stores) {
            const store = tx.objectStore(name);

            await this.reqToPromise(store.clear());

            const items = [...(data[name] || [])].sort(
                (a, b) => a.id - b.id
            );

            for (const item of items) {
                await this.reqToPromise(store.add(item));
            }
        }

        await this.txDone(tx);
    }

    async clearAllData() {
        const db = await this.open();

        const tx = db.transaction(
            ["vehicles", "services", "parts", "fuelLogs"],
            "readwrite"
        );

        ["vehicles", "services", "parts", "fuelLogs"].forEach(name => {
            tx.objectStore(name).clear();
        });

        await this.txDone(tx);
    }
}

const dbService = new DatabaseService();
