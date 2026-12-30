# Contract: Persisted Configuration Schema (`config.json` v5)

**File Path**: `%APPDATA%\custom-themia\config.json`

## Root Contract

```json
{
  "version": 5,
  "general": {
    "language": "pl",
    "autostart": false,
    "defaultViewId": "home",
    "pinMode": "desktop",
    "editMode": false,
    "widgetsVisible": true,
    "reduceEffects": false
  },
  "style": {
    "preset": "custom",
    "accentColor": "#22c55e",
    "uiScale": 100,
    "fontFamily": "JetBrains Mono",
    "fontSizePercent": 110,
    "cardBgColor": "#181818",
    "cardBgOpacity": 97,
    "headerBgColor": "#0c890c",
    "headerBgOpacity": 97,
    "headerTextColor": "#f4f4f5",
    "borderStyle": "none",
    "borderWidth": 1,
    "borderColor": "#22c55e",
    "borderOpacity": 45,
    "borderRadius": 0,
    "widgetGap": 8,
    "positiveColor": "#16c656",
    "negativeColor": "#ef4444",
    "textColor": "#ececec",
    "mutedTextColor": "#8e939a"
  },
  "displays": {
    "display-ABC1234_5_1a2b3c4d_0_UID45315": {
      "enabled": true,
      "viewId": "home",
      "widgetScale": 100,
      "showViewBar": false,
      "viewBarPosition": "bottom-left",
      "viewBarSize": "M",
      "viewBarShowLabels": true
    }
  },
  "views": [
    {
      "id": "home",
      "name": "Home",
      "icon": "home",
      "groups": [],
      "standaloneWidgets": []
    }
  ]
}
```

## Schema Invariants

1. **CamelCase Serialization**: Rust structs use `#[serde(rename_all = "camelCase")]` with `#[serde(default)]` on optional/evolutionary fields (`width`, `height`, `standaloneWidgets`, `customSnapshot`) for backward compatibility.
2. **Default Card Dimensions**: `width: None` resolves to `360 px`; `height: None` resolves to `210 px`.
3. **Default Group Widths**: 2-column groups default to `736 px` (`2 × 360 + 8 gap + 6 chrome + 2 margin`); 1-column groups default to `368 px`.
4. **Idempotent Migration (`migrate_config`)**: Loading any `version < 5` config deterministically upgrades legacy defaults to `version: 5` and persists once; subsequent loads return `changed = false`.
