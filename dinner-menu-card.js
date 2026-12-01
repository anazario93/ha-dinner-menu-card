const VERSION = "1.0.1";

const DAYS = [
  { key: "monday", label: "Monday" },
  { key: "tuesday", label: "Tuesday" },
  { key: "wednesday", label: "Wednesday" },
  { key: "thursday", label: "Thursday" },
  { key: "friday", label: "Friday" },
  { key: "saturday", label: "Saturday" },
  { key: "sunday", label: "Sunday" },
];

const DEFAULT_CONFIG = {
  type: "custom:dinner-menu-card",
  title: "Dinner Menu",
  hide_empty_days: false,
};

class DinnerMenuCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = null;
    this._hass = null;
    this._lastRender = "";
  }

  static getConfigElement() {
    return document.createElement("dinner-menu-card-editor");
  }

  static getStubConfig() {
    return { ...DEFAULT_CONFIG };
  }

  setConfig(config) {
    if (!config) throw new Error("Invalid configuration");
    this._config = { ...DEFAULT_CONFIG, ...config };
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  get hass() {
    return this._hass;
  }

  getCardSize() {
    return 3;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6, rows: "auto" };
  }

  _render() {
    if (!this.shadowRoot || !this._config || !this._hass) return;

    const today = new Date().getDay();
    const todayKey = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"][today];
    const entries = DAYS.map((day) => {
      const entityId = this._config[day.key];
      const state = entityId ? this._hass.states[entityId] : null;
      const meal = state && state.state !== "unknown" && state.state !== "unavailable"
        ? state.state.trim()
        : "";
      return { ...day, meal, isToday: day.key === todayKey };
    }).filter((day) => !this._config.hide_empty_days || day.meal);

    const signature = JSON.stringify({
      title: this._config.title,
      hide: this._config.hide_empty_days,
      entries,
    });
    if (signature === this._lastRender) return;
    this._lastRender = signature;

    const rows = entries.map((day) => `
      <div class="day-row ${day.isToday ? "today" : ""}">
        <div class="day-name">${day.label}${day.isToday ? '<span class="today-label">TODAY</span>' : ""}</div>
        <div class="meal">${this._escape(day.meal || "No dinner planned")}</div>
      </div>
    `).join("");

    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; }
        ha-card {
          overflow: hidden;
          color: var(--primary-text-color);
          background: var(--ha-card-background, var(--card-background-color, white));
        }
        .content { padding: 16px; }
        .header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin: 0 0 12px;
          font-size: 1.15rem;
          line-height: 1.4;
          font-weight: 600;
        }
        .week-label {
          color: var(--secondary-text-color);
          font-size: 0.7rem;
          font-weight: 500;
          letter-spacing: .06em;
          white-space: nowrap;
        }
        .day-row {
          padding: 11px 12px;
          border-top: 1px solid var(--divider-color);
        }
        .day-row.today {
          background: var(--secondary-background-color);
          border-radius: 8px;
          border-top-color: transparent;
        }
        .day-name {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          margin-bottom: 4px;
          color: var(--secondary-text-color);
          font-size: .72rem;
          font-weight: 600;
          letter-spacing: .055em;
          text-transform: uppercase;
        }
        .today-label {
          color: var(--primary-color);
          font-size: .65rem;
          letter-spacing: .04em;
        }
        .meal { font-size: .95rem; line-height: 1.45; overflow-wrap: anywhere; }
        .empty { color: var(--secondary-text-color); font-style: italic; }
      </style>
      <ha-card>
        <div class="content">
          <div class="header">
            <span>${this._escape(this._config.title || "Dinner Menu")}</span>
            <span class="week-label">THIS WEEK</span>
          </div>
          <div class="days">${rows || '<div class="day-row empty">No dinners entered for this week.</div>'}</div>
        </div>
      </ha-card>
    `;

    this.shadowRoot.querySelectorAll(".meal").forEach((node) => {
      if (node.textContent === "No dinner planned") node.classList.add("empty");
    });
  }

  _escape(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[char]);
  }
}

class DinnerMenuCardEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = { ...DEFAULT_CONFIG };
    this._hass = null;
    this._form = null;
  }

  setConfig(config) {
    this._config = { ...DEFAULT_CONFIG, ...config };
    this._ensureForm();
    if (this._form) this._form.data = this._config;
  }

  set hass(hass) {
    this._hass = hass;
    this._ensureForm();
    if (this._form) this._form.hass = hass;
  }

  get hass() {
    return this._hass;
  }

  _schema() {
    return [
      { name: "title", selector: { text: {} } },
      ...DAYS.map((day) => ({
        name: day.key,
        selector: {
          entity: {
            filter: [{ domain: "input_text" }],
          },
        },
      })),
      { name: "hide_empty_days", selector: { boolean: {} } },
    ];
  }

  _label(schema) {
    if (schema.name === "title") return "Card title";
    if (schema.name === "hide_empty_days") return "Hide days with no dinner entered";
    const day = DAYS.find((item) => item.key === schema.name);
    return day ? `${day.label} dinner helper` : schema.name;
  }

  _ensureForm() {
    if (!this.shadowRoot || this._form) return;

    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; }
        .hint {
          color: var(--secondary-text-color);
          font-size: 12px;
          line-height: 1.5;
          margin: 0 0 12px;
        }
        ha-form { display: block; }
      </style>
      <div class="hint">
        Select the input_text helper that contains each day's dinner. You can leave
        a day blank if you do not want to use it.
      </div>
      <ha-form></ha-form>
    `;

    this._form = this.shadowRoot.querySelector("ha-form");
    this._form.schema = this._schema();
    this._form.computeLabel = (schema) => this._label(schema);
    this._form.addEventListener("value-changed", (event) => {
      event.stopPropagation();
      this._config = { ...this._config, ...event.detail.value };
      this.dispatchEvent(new CustomEvent("config-changed", {
        detail: { config: this._config },
        bubbles: true,
        composed: true,
      }));
    });

    if (this._hass) this._form.hass = this._hass;
    this._form.data = this._config;
  }
}

if (!customElements.get("dinner-menu-card")) {
  customElements.define("dinner-menu-card", DinnerMenuCard);
}
if (!customElements.get("dinner-menu-card-editor")) {
  customElements.define("dinner-menu-card-editor", DinnerMenuCardEditor);
}

window.customCards = window.customCards || [];
window.customCards.push({
  type: "dinner-menu-card",
  name: "Dinner Menu Card",
  description: "A simple weekly dinner menu using input_text helpers.",
  preview: true,
  documentationURL: "https://github.com/anazario93/ha-dinner-menu-card",
});

console.info(
  `%c DINNER-MENU-CARD %c ${VERSION} `,
  "color: white; background: #555; font-weight: bold;",
  "color: var(--primary-color); font-weight: bold;"
);
