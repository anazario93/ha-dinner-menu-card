# Dinner Menu Card

A simple, clean Home Assistant Lovelace card that displays a dinner menu for each day of the week using seven `input_text` helpers.

No icons, emojis, images, or external dependencies.

## Features

- Monday through Sunday menu.
- Automatically highlights the current day.
- Select each day's `input_text` helper in the visual editor.
- Optional setting to hide days with an empty menu.
- Configurable card title.
- Adapts to Home Assistant themes and card colors.
- HACS-compatible dashboard card.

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

## Helpers

Create one Text helper for each day under **Settings → Devices & services → Helpers → Create helper → Text**.

Suggested entity IDs:

| Day | Entity |
| --- | --- |
| Monday | `input_text.dinner_monday` |
| Tuesday | `input_text.dinner_tuesday` |
| Wednesday | `input_text.dinner_wednesday` |
| Thursday | `input_text.dinner_thursday` |
| Friday | `input_text.dinner_friday` |
| Saturday | `input_text.dinner_saturday` |
| Sunday | `input_text.dinner_sunday` |

The entity IDs are suggestions only. You can select any `input_text` entity for each day in the card editor.

## Configuration

Add the card through the dashboard card picker, or use YAML:

```yaml
type: custom:dinner-menu-card
title: Weekly Dinner Menu
monday: input_text.dinner_monday
tuesday: input_text.dinner_tuesday
wednesday: input_text.dinner_wednesday
thursday: input_text.dinner_thursday
friday: input_text.dinner_friday
saturday: input_text.dinner_saturday
sunday: input_text.dinner_sunday
hide_empty_days: false
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `title` | string | `Dinner Menu` | Card heading |
| `monday` … `sunday` | entity | — | The `input_text` helper for that day |
| `hide_empty_days` | boolean | `false` | Hide days whose helper is blank or not selected |

## License

MIT
