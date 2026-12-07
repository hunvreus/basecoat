import Chart from "chart.js/auto";
import "basecoat-css/chart";

import { charts } from "../examples/chart/configs.js";

function initChartExamples() {
  for (const [name, config] of Object.entries(charts)) {
    const canvas = document.getElementById("chart-example-" + name);
    if (canvas && !canvas.chart) window.basecoat.chart(canvas, { ...config, Chart });
  }
}

initChartExamples();
document.addEventListener("htmx:afterSettle", initChartExamples);
document.addEventListener("htmx:historyRestore", initChartExamples);
document.addEventListener("htmx:beforeHistorySave", () => {
  for (const canvas of document.querySelectorAll('canvas[id^="chart-example-"]')) {
    canvas._destroy?.();
  }
});
