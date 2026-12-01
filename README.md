# Dinner Menu Card

A clean, minimalist Home Assistant Lovelace card that displays dinner plans from a Home Assistant calendar.

No icons, emojis, images, or external dependencies.

## Features

- Displays the current calendar week in **Sunday–Saturday** order.
- Uses calendar event titles as dinner entries.
- Supports multiple events on the same day.
- Automatically highlights the current day.
- Optional setting to hide days with no scheduled events.
- Configurable card title.
- Visual editor with a calendar entity selector.
- Refreshes calendar data periodically while the dashboard is open.
- Adapts to Home Assistant themes and card colors.

## Installation

### HACS

1. Open **HACS → Frontend**.
2. Open the three-dot menu and select **Custom repositories**.
3. Add `https://github.com/anazario93/ha-dinner-menu-card`.
4. Select **Dashboard** as the category.
5. Add the repository, find **Dinner Menu Card**, and download it.
6. Refresh your browser.

### Manual

1. Download `dinner-menu-card.js` from this repository.
2. Copy it to `config/www/dinner-menu-card.js`.
3. Go to **Settings → Dashboards → Resources**.
4. Add `/local/dinner-menu-card.js` as a **JavaScript Module** resource.
5. Refresh your browser.

## Calendar setup

Create or use a Home Assistant calendar for dinner plans. Add each dinner as a calendar event and use the meal name as the event title (for example, "Chicken Parmesan"). The card uses the event's start date to place it under the correct day.

The card requests events for the current Sunday at midnight through the following Sunday at midnight, then displays Sunday through Saturday.

## Configuration

Add the card through the dashboard card picker, select your calendar in the visual editor, or use YAML:

```yaml
type: custom:dinner-menu-card
title: Weekly Dinner Menu
calendar: calendar.dinner_menu
hide_empty_days: false
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `title` | string | `Dinner Menu` | Card heading |
| `calendar` | entity | — | Home Assistant calendar entity containing dinner events |
| `hide_empty_days` | boolean | `false` | Hide days with no calendar events |

## License

MIT
