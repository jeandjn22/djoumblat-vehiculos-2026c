// js/services/domain.js

const KM_TO_MI = 0.621371;

const DomainService = {
    round2(num) {
        return Math.round((Number(num) + Number.EPSILON) * 100) / 100;
    },

    toDisplayDistance(km, unit = "km") {
        const val = Number(km) || 0;
        return unit === "mi" ? Math.round(val * KM_TO_MI) : Math.round(val);
    },

    toStorageKm(inputDistance, unit = "km") {
        const val = Number(inputDistance) || 0;
        return unit === "mi" ? Math.round(val / KM_TO_MI) : Math.round(val);
    },

    formatDistance(km, unit = "km") {
        const converted = this.toDisplayDistance(km, unit);
        const formatted = new Intl.NumberFormat("es-ES").format(converted);
        return `${formatted} ${unit}`;
    },

    formatCurrency(amount, currency = "USD") {
        const val = Number(amount) || 0;
        try {
            return new Intl.NumberFormat("es-ES", {
                style: "currency",
                currency: currency,
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
            }).format(val);
        } catch (_) {
            return `${currency} ${val.toFixed(2)}`;
        }
    },

    formatNumber(num, decimals = 2) {
        return new Intl.NumberFormat("es-ES", {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals
        }).format(Number(num) || 0);
    },

    formatDate(isoStr, format = "DD/MM/YYYY") {
        if (!isoStr) return "—";
        const date = new Date(isoStr);
        if (isNaN(date.getTime())) return isoStr;

        if (format === "YYYY-MM-DD") {
            return isoStr.slice(0, 10);
        }
        return new Intl.DateTimeFormat("es-ES", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric"
        }).format(date);
    },

    formatDateTime(isoStr, format = "DD/MM/YYYY") {
        if (!isoStr) return "—";
        const datePart = this.formatDate(isoStr, format);
        const timePart = isoStr.includes("T") ? isoStr.slice(11, 16) : "";
        return timePart ? `${datePart} ${timePart}` : datePart;
    },

    nowLocalIso() {
        const now = new Date();
        const offsetMs = now.getTimezoneOffset() * 60000;
        return new Date(now.getTime() - offsetMs).toISOString().slice(0, 16);
    },

    calculateServiceTotal(service, allPartsMap) {
        const tasksSum = (service.tasks || []).reduce((acc, t) => acc + (Number(t.cost) || 0), 0);
        const labor = Number(service.laborCost) || 0;
        const uniquePartIds = Array.from(new Set(service.partIds || []));
        const partsSum = uniquePartIds.reduce((acc, pId) => {
            const part = allPartsMap.get(Number(pId));
            return acc + (part ? (Number(part.totalCost) || 0) : 0);
        }, 0);
        return this.round2(tasksSum + labor + partsSum);
    },

    recalculateVehicleOdometer(vehicle, vehicleServices, vehicleFuelLogs) {
        const base = Number(vehicle.baseOdometer ?? vehicle.odometer) || 0;
        const maxSrv = vehicleServices.reduce((m, s) => Math.max(m, Number(s.odometer) || 0), 0);
        const maxFuel = vehicleFuelLogs.reduce((m, f) => Math.max(m, Number(f.odometer) || 0), 0);
        return Math.max(base, maxSrv, maxFuel);
    },

    /**
     * Método tanque a tanque (Requerimiento 3.4):
     * Devuelve un Map<fuelLogId, number|null> con el rendimiento en km/l.
     */
    calculateFuelEfficiency(fuelLogs) {
        const sorted = [...fuelLogs].sort((a, b) => {
            if (a.date !== b.date) return a.date.localeCompare(b.date);
            return (a.odometer || 0) - (b.odometer || 0);
        });

        const efficiencyMap = new Map();
        let lastFullLog = null;
        let accumulatedLiters = 0;

        for (const log of sorted) {
            const liters = Number(log.liters) || 0;

            if (!log.fullTank) {
                efficiencyMap.set(log.id, null);
                if (lastFullLog) {
                    accumulatedLiters += liters;
                }
                continue;
            }

            if (!lastFullLog) {
                efficiencyMap.set(log.id, null);
                lastFullLog = log;
                accumulatedLiters = 0;
            } else {
                const totalLiters = accumulatedLiters + liters;
                const deltaKm = (Number(log.odometer) || 0) - (Number(lastFullLog.odometer) || 0);

                if (totalLiters > 0 && deltaKm > 0) {
                    efficiencyMap.set(log.id, deltaKm / totalLiters);
                } else {
                    efficiencyMap.set(log.id, null);
                }

                lastFullLog = log;
                accumulatedLiters = 0;
            }
        }

        return efficiencyMap;
    },

    resolvePeriodBounds(periodConfig) {
        const now = new Date();
        const year = now.getFullYear();
        const month = now.getMonth();

        if (periodConfig.preset === "month") {
            const start = new Date(year, month, 1, 0, 0);
            const end = new Date(year, month + 1, 0, 23, 59);
            return { start: this.toLocalIsoString(start), end: this.toLocalIsoString(end) };
        }

        if (periodConfig.preset === "quarter") {
            const qStartMonth = Math.floor(month / 3) * 3;
            const start = new Date(year, qStartMonth, 1, 0, 0);
            const end = new Date(year, qStartMonth + 3, 0, 23, 59);
            return { start: this.toLocalIsoString(start), end: this.toLocalIsoString(end) };
        }

        if (periodConfig.preset === "year") {
            const start = new Date(year, 0, 1, 0, 0);
            const end = new Date(year, 11, 31, 23, 59);
            return { start: this.toLocalIsoString(start), end: this.toLocalIsoString(end) };
        }

        return {
            start: periodConfig.startDate ? `${periodConfig.startDate}T00:00` : "1950-01-01T00:00",
            end: periodConfig.endDate ? `${periodConfig.endDate}T23:59` : "2099-12-31T23:59"
        };
    },

    toLocalIsoString(dateObj) {
        const offsetMs = dateObj.getTimezoneOffset() * 60000;
        return new Date(dateObj.getTime() - offsetMs).toISOString().slice(0, 16);
    },

    calculatePeriodDistance(vehicleId, allServices, allFuelLogs, startIso, endIso) {
        const readingsIn = [];
        const readingsBefore = [];

        const process = (item) => {
            if (vehicleId && item.vehicleId !== vehicleId) return;
            const odo = Number(item.odometer);
            if (isNaN(odo)) return;
            if (item.date >= startIso && item.date <= endIso) {
                readingsIn.push({ date: item.date, odo });
            } else if (item.date < startIso) {
                readingsBefore.push({ date: item.date, odo });
            }
        };

        allServices.forEach(process);
        allFuelLogs.forEach(process);

        if (readingsIn.length === 0 || readingsBefore.length === 0) return null;

        readingsIn.sort((a, b) => a.date.localeCompare(b.date) || a.odo - b.odo);
        readingsBefore.sort((a, b) => a.date.localeCompare(b.date) || a.odo - b.odo);

        const lastInPeriod = readingsIn[readingsIn.length - 1].odo;
        const lastBeforePeriod = readingsBefore[readingsBefore.length - 1].odo;
        const diff = lastInPeriod - lastBeforePeriod;
        return diff >= 0 ? diff : null;
    }
};
