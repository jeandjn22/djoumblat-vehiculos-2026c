// js/services/storage.js

const STORAGE_PREFIX = "vm.";

const DEFAULT_PREFERENCES = {
    theme: "light",           // "light" | "dark"
    distanceUnit: "km",       // "km" | "mi"
    currency: "USD",          // "USD" | "VES" | "EUR"
    dateFormat: "DD/MM/YYYY", // "DD/MM/YYYY" | "YYYY-MM-DD"
    defaultVehicleId: null,   // number | null
    lastPeriod: {
        preset: "month",      // "month" | "quarter" | "year" | "custom"
        startDate: "",
        endDate: ""
    },
    lastRoute: "#dashboard",
    dismissedPwaBanner: false
};

const StorageService = {
    getKey(name) {
        return `${STORAGE_PREFIX}${name}`;
    },

    getPreferences() {
        try {
            const raw = localStorage.getItem(this.getKey("preferences"));
            if (!raw) return structuredClone(DEFAULT_PREFERENCES);

            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== "object") {
                return structuredClone(DEFAULT_PREFERENCES);
            }

            return {
                theme: ["light", "dark"].includes(parsed.theme) ? parsed.theme : DEFAULT_PREFERENCES.theme,
                distanceUnit: ["km", "mi"].includes(parsed.distanceUnit) ? parsed.distanceUnit : DEFAULT_PREFERENCES.distanceUnit,
                currency: typeof parsed.currency === "string" && parsed.currency.trim() ? parsed.currency.trim() : DEFAULT_PREFERENCES.currency,
                dateFormat: ["DD/MM/YYYY", "YYYY-MM-DD"].includes(parsed.dateFormat) ? parsed.dateFormat : DEFAULT_PREFERENCES.dateFormat,
                defaultVehicleId: typeof parsed.defaultVehicleId === "number" ? parsed.defaultVehicleId : null,
                lastPeriod: (parsed.lastPeriod && typeof parsed.lastPeriod === "object")
                    ? {
                        preset: ["month", "quarter", "year", "custom"].includes(parsed.lastPeriod.preset) ? parsed.lastPeriod.preset : "month",
                        startDate: typeof parsed.lastPeriod.startDate === "string" ? parsed.lastPeriod.startDate : "",
                        endDate: typeof parsed.lastPeriod.endDate === "string" ? parsed.lastPeriod.endDate : ""
                    }
                    : structuredClone(DEFAULT_PREFERENCES.lastPeriod),
                lastRoute: typeof parsed.lastRoute === "string" && parsed.lastRoute.startsWith("#") ? parsed.lastRoute : "#dashboard",
                dismissedPwaBanner: Boolean(parsed.dismissedPwaBanner)
            };
        } catch (_) {
            // Lectura tolerante a JSON corrupto en localStorage (Requerimiento 6.2)
            return structuredClone(DEFAULT_PREFERENCES);
        }
    },

    savePreferences(partialPrefs) {
        const current = this.getPreferences();
        const updated = {
            ...current,
            ...partialPrefs,
            lastPeriod: partialPrefs.lastPeriod
                ? { ...current.lastPeriod, ...partialPrefs.lastPeriod }
                : current.lastPeriod
        };
        try {
            localStorage.setItem(this.getKey("preferences"), JSON.stringify(updated));
        } catch (err) {
            console.warn("No se pudieron guardar las preferencias en LocalStorage:", err);
        }
        this.applyTheme(updated.theme);
        return updated;
    },

    resetPreferences() {
        try {
            localStorage.removeItem(this.getKey("preferences"));
        } catch (_) { /* Ignorar */ }
        this.applyTheme(DEFAULT_PREFERENCES.theme);
        return structuredClone(DEFAULT_PREFERENCES);
    },

    applyTheme(theme) {
        const validTheme = theme === "dark" ? "dark" : "light";
        document.documentElement.setAttribute("data-theme", validTheme);
    }
};
