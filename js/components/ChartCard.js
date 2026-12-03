// js/components/ChartCard.js

class ChartCard {
    constructor(container, props = {}) {
        this.container = container;
        this.title = props.title || "Gráfico";
        this.emptyMessage = props.emptyMessage || "No hay datos suficientes en el período seleccionado.";
        this.chartInstance = null;
        this.element = null;
        this.canvasWrap = null;

        this.render();
        this.container.appendChild(this.element);
    }

    render() {
        this.element = document.createElement("article");
        this.element.className = "chart-card vista-animada";

        const header = document.createElement("h3");
        header.className = "chart-card-title";
        header.textContent = this.title;

        this.canvasWrap = document.createElement("div");
        this.canvasWrap.className = "chart-canvas-wrap";

        this.element.append(header, this.canvasWrap);
    }

    setChartData(hasData, chartConfig) {
        this.destroyChartOnly();
        while (this.canvasWrap.firstChild) {
            this.canvasWrap.removeChild(this.canvasWrap.firstChild);
        }

        if (!hasData || typeof Chart === "undefined") {
            const pEmpty = document.createElement("p");
            pEmpty.className = "chart-empty-msg";
            pEmpty.textContent = this.emptyMessage;
            this.canvasWrap.appendChild(pEmpty);
            return;
        }

        const canvas = document.createElement("canvas");
        canvas.setAttribute("role", "img");
        canvas.setAttribute("aria-label", this.title);
        this.canvasWrap.appendChild(canvas);

        this.chartInstance = new Chart(canvas.getContext("2d"), chartConfig);
    }

    destroyChartOnly() {
        if (this.chartInstance) {
            this.chartInstance.destroy();
            this.chartInstance = null;
        }
    }

    destroy() {
        this.destroyChartOnly();
        if (this.element && this.element.parentNode) {
            this.element.parentNode.removeChild(this.element);
        }
        this.element = null;
    }
}
