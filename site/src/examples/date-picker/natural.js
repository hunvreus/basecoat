import { parseDate } from "chrono-node/en";

export function setup() {
  const phrase = document.getElementById("schedule-phrase");
  const field = document.getElementById("schedule-value");
  const output = document.querySelector('output[for="schedule-phrase"]');
  const format = new Intl.DateTimeFormat("en-US", {
    day: "2-digit", month: "long", year: "numeric", timeZone: "UTC",
  });
  function parse() {
    const date = parseDate(phrase.value);
    field.value = date ? [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("-") : "";
    field.dispatchEvent(new Event("change", { bubbles: true }));
  }
  field.addEventListener("change", () => {
    output.parentElement.hidden = !field.value;
    output.value = field.value ? format.format(field.valueAsDate) : "";
  });
  field.addEventListener("input", () => {
    phrase.value = field.value ? format.format(field.valueAsDate) : "";
  });
  phrase.addEventListener("input", parse);
  phrase.addEventListener("keydown", event => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      const trigger = document.getElementById("schedule-trigger");
      if (trigger.getAttribute("aria-expanded") === "false") trigger.click();
    }
  });
  parse();
}
