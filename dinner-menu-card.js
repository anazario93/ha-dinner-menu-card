const VERSION = "2.0.2";

const DAYS = [
  { key: "sunday", label: "Sunday" },
  { key: "monday", label: "Monday" },
  { key: "tuesday", label: "Tuesday" },
  { key: "wednesday", label: "Wednesday" },
  { key: "thursday", label: "Thursday" },
  { key: "friday", label: "Friday" },
  { key: "saturday", label: "Saturday" },
];

const DEFAULT_CONFIG = {
  type: "custom:dinner-menu-card",
  title: "Dinner Menu",
  hide_empty_days: false,
};

const pad = (value) => String(value).padStart(2, "0");

function localDateTime(date) {
  const offset = -date.getTimezoneOffset();
  const sign = offset >= 0 ? "+" : "-";
  const hours = pad(Math.floor(Math.abs(offset) / 60));
  const minutes = pad(Math.abs(offset) % 60);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}${sign}${hours}:${minutes}`;
}

function weekBounds(now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  start.setDate(start.getDate() - start.getDay());
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  return { start, end };
}

function parseLocalDate(value) {
  if (typeof value !== "string") return null;
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function eventStartDate(event) {
  const value = event?.start ?? event?.start_date ?? event?.start_time;
  // Home Assistant REST returns all-day events as { date: "YYYY-MM-DD" }
  // and timed events as { dateTime: "ISO timestamp" }.
  if (value && typeof value === "object") {
    if (typeof value.date === "string") return parseLocalDate(value.date);
    if (typeof value.dateTime === "string") return new Date(value.dateTime);
    if (typeof value.datetime === "string") return new Date(value.datetime);
  }
  if (typeof value === "string") {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return parseLocalDate(value);
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? parseLocalDate(value) : parsed;
  }
  return null;
}

class DinnerMenuCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = null;
    this._hass = null;
    this._events = [];
    this._error = "";
    this._loadedKey = "";
    this._loadingKey = "";
    this._lastFetch = 0;
    this._requestId = 0;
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
    this._loadedKey = "";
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
    return 4;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6, rows: "auto" };
  }

  async _loadEvents(calendar, start, end, key) {
    if (!this._hass || !calendar || this._loadingKey === key) return;
    this._loadingKey = key;
    const requestId = ++this._requestId;
    try {
      const query = new URLSearchParams({
        start: start.toISOString(),
        end: end.toISOString(),
      });
      const result = await this._hass.callApi(
        "GET",
        `calendars/${encodeURIComponent(calendar)}?${query.toString()}`
      );
      if (requestId !== this._requestId) return;
      this._events = Array.isArray(result)
        ? result
        : Array.isArray(result?.events)
          ? result.events
          : Array.isArray(result?.[calendar]?.events)
            ? result[calendar].events
            : [];
      this._error = "";
      this._loadedKey = key;
    } catch (error) {
      console.warn("Dinner Menu Card: unable to load calendar events", error);
      if (requestId === this._requestId) {
        this._events = [];
        this._error = error?.message || "Unable to load calendar events.";
        this._loadedKey = key;
      }
    } finally {
      this._lastFetch = Date.now();
      if (this._loadingKey === key) this._loadingKey = "";
      this._render();
    }
  }

  _render() {
    if (!this.shadowRoot || !this._config || !this._hass) return;

    const calendar = this._config.calendar;
    const { start, end } = weekBounds();
    const key = `${calendar || ""}|${start.toDateString()}`;
    if (calendar && this._loadedKey !== key) {
      this._renderLoading();
      if (this._loadingKey !== key) this._loadEvents(calendar, start, end, key);
      return;
    }

    // Refresh periodically so edits made in the calendar appear without reloading the dashboard.
    if (calendar && this._loadedKey === key && Date.now() - this._lastFetch > 300000) {
      this._loadedKey = "";
      this._render();
      return;
    }

    const today = new Date();
    const mealsByDay = Object.fromEntries(DAYS.map((day) => [day.key, []]));
    for (const event of this._events) {
      const date = eventStartDate(event);
      if (!date || Number.isNaN(date.getTime())) continue;
      const dayKey = DAYS[date.getDay()].key;
      const title = String(event.summary || event.message || event.title || "").trim();
      if (title) mealsByDay[dayKey].push(title);
    }

    const entries = DAYS.map((day) => ({
      ...day,
      meals: mealsByDay[day.key],
      isToday: day.key === DAYS[today.getDay()].key,
    })).filter((day) => !this._config.hide_empty_days || day.meals.length > 0);

    const rangeEnd = new Date(end);
    rangeEnd.setDate(rangeEnd.getDate() - 1);
    const dateRange = `${start.toLocaleDateString(undefined, { month: "short", day: "numeric" })} – ${rangeEnd.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`;
    const parsedEventCount = DAYS.reduce((total, day) => total + mealsByDay[day.key].length, 0);
    const rows = entries.map((day) => `
      <div class="day-row ${day.isToday ? "today" : ""}">
        <div class="day-name">${day.label}${day.isToday ? '<span class="today-label">TODAY</span>' : ""}</div>
        <div class="meals">${day.meals.length
          ? day.meals.map((meal) => `<div class="meal">${this._escape(meal)}</div>`).join("")
          : '<div class="meal empty">No dinner planned</div>'}</div>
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
          align-items: baseline;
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
          letter-spacing: .04em;
          white-space: nowrap;
        }
        .day-row { padding: 11px 12px; border-top: 1px solid var(--divider-color); }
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
        .today-label { color: var(--primary-color); font-size: .65rem; letter-spacing: .04em; }
        .meal { font-size: .95rem; line-height: 1.45; overflow-wrap: anywhere; }
        .meal + .meal { margin-top: 4px; }
        .empty { color: var(--secondary-text-color); font-style: italic; }
        .message { padding: 12px; color: var(--secondary-text-color); font-size: .9rem; }
        .message.error { color: var(--error-color, #db4437); }
        .diagnostic { margin: -4px 0 10px; color: var(--secondary-text-color); font-size: .72rem; }
        .diagnostic { margin: -4px 0 10px; color: var(--secondary-text-color); font-size: .72rem; }
      </style>
      <ha-card>
        <div class="content">
          <div class="header">
            <span>${this._escape(this._config.title || "Dinner Menu")}</span>
            <span class="week-label">${dateRange}</span>
          </div>
          ${parsedEventCount === 0 && !this._error
            ? `<div class="diagnostic">Calendar returned ${this._events.length} event(s) for this week.</div>`
            : ""}
          <div class="days">${this._error
        ? `<div class="message error">Unable to load calendar events: ${this._escape(this._error)}</div>`
        : (rows || `<div class="message">No dinners scheduled for this week. (${this._events.length} calendar events received; ${parsedEventCount} matched.)</div>')}</div>
        </div>
      </ha-card>
    `;
  }

  _renderLoading() {
    this.shadowRoot.innerHTML = `
      <style>
        :host { display:block; }
        ha-card { color:var(--primary-text-color); }
        .content { padding:16px; }
        .header { display:flex; justify-content:space-between; gap:12px; margin-bottom:12px; font-size:1.15rem; font-weight:600; }
        .message { color:var(--secondary-text-color); font-size:.9rem; }
      </style>
      <ha-card><div class="content">
        <div class="header"><span>${this._escape(this._config.title || "Dinner Menu")}</span></div>
        <div class="message">Loading this week's dinner menu…</div>
      </div></ha-card>
    `;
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
      { name: "calendar", selector: { entity: { filter: [{ domain: "calendar" }] } },
        required: true },
      { name: "hide_empty_days", selector: { boolean: {} } },
    ];
  }

  _label(schema) {
    if (schema.name === "title") return "Card title";
    if (schema.name === "calendar") return "Dinner calendar";
    if (schema.name === "hide_empty_days") return "Hide days with no scheduled events";
    return schema.name;
  }

  _ensureForm() {
    if (!this.shadowRoot || this._form) return;
    this.shadowRoot.innerHTML = `
      <style>
        :host { display:block; }
        .hint { color:var(--secondary-text-color); font-size:12px; line-height:1.5; margin:0 0 12px; }
        ha-form { display:block; }
      </style>
      <div class="hint">
        Choose a Home Assistant calendar containing your dinner plans. Event titles will appear
        under their scheduled day, in Sunday–Saturday order.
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
  description: "A minimalist weekly dinner menu using a Home Assistant calendar.",
  preview: true,
  documentationURL: "https://github.com/anazario93/ha-dinner-menu-card",
});

console.info(
  `%c DINNER-MENU-CARD %c ${VERSION} `,
  "color: white; background: #555; font-weight: bold;",
  "color: var(--primary-color); font-weight: bold;"
);
