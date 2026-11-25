# FinTracker Theme Selector & Theming System Specification

---

## 1. Executive Architecture Overview

FinTracker implements a **dual-tier, reactive theming architecture** designed for sub-millisecond theme switching with zero layout shifts or flashing (FOUC).

```mermaid
flowchart TD
    subgraph Storage ["1. Storage & Hardware Layer"]
        LS["localStorage ('fintracker_theme')"]
        MQ["OS Media Query: prefers-color-scheme"]
    end

    subgraph State ["2. React State Controller (App.tsx)"]
        RawState["themePreference State ('phonepe' | 'light' | 'dark' | 'system')"]
        Resolver["resolvedThemeName (useMemo)\nResolves 'system' -> 'phonepe' or 'light'"]
        ThemeObj["SEMANTIC_THEMES[resolvedThemeName]"]
    end

    subgraph DOM ["3. DOM & Hardware Synchronization"]
        DataTheme["document.documentElement.setAttribute('data-theme', resolved)"]
        MetaColor["meta[name='theme-color'].setAttribute('content', hex)"]
    end

    subgraph Views ["4. UI Presentation Consumers"]
        CSSVars["CSS Custom Properties\n--ios-bg, --ios-surface-card, --ios-text-primary"]
        ReactViews["React Component Tree\n(BentoDashboard, Ledger, Debts, Modals)"]
    end

    LS --> RawState
    RawState --> Resolver
    MQ -.->|When preference is 'system'| Resolver
    Resolver --> ThemeObj
    Resolver --> DataTheme
    Resolver --> MetaColor
    DataTheme --> CSSVars
    ThemeObj --> ReactViews
    CSSVars --> ReactViews
```

---

## 2. Source Code Locations

| Component / Concern | Exact File Location | Key Functions / Constants |
| :--- | :--- | :--- |
| **Theme Design Tokens** | `client/src/theme/tokens.ts` | `PRIMITIVES`, `SEMANTIC_THEMES`, `ThemeName`, `SemanticTheme` |
| **Theme Service & OS Sync** | `client/src/services/theme.ts` | `THEME_OPTIONS`, `getSavedTheme()`, `applyTheme()`, `THEME_STORAGE_KEY` |
| **Theme State & Cycle Hook** | `client/src/App.tsx` (Lines 180–223) | `themePreference`, `resolvedThemeName`, `setThemePreference`, `handleToggleTheme` |
| **Settings 4-Way Segmented Control** | `client/src/components/Settings/AppearanceSettingsView.tsx` (Lines 914–962) | 4-tab interactive selector grid |
| **Desktop Header 1-Tap Toggle** | `client/src/App.tsx` (Lines 1104–1115) | Top bar quick-action button |
| **Desktop Sidebar Theme Pill** | `client/src/App.tsx` (Lines 922–935) | Bottom sidebar status pill |
| **Global CSS Variables & Overrides** | `client/src/index.css` (Lines 43–180) | `[data-theme="phonepe"]`, `[data-theme="light"]`, `[data-theme="dark"]` |

---

## 3. Theme Palettes & Semantic Color Matrix

FinTracker supports three core theme palettes, plus hardware-level OLED Black and automatic OS matching:

### 3.1 Palette Token Breakdown

| Token Key | PhonePe Purple (`phonepe`) | Clean Daylight (`light`) | Obsidian Dark (`dark`) |
| :--- | :--- | :--- | :--- |
| **`bgCanvas`** | `#0B071A` (Deep Indigo-Black) | `#F7F8FA` (Soft Light Grey) | `#090D16` (Obsidian) |
| **`surfaceCard`** | `#140E2E` (Royal Purple Card) | `#FFFFFF` (Pure White) | `#111827` (Graphite Slate) |
| **`surfaceSubtle`** | `#1E173D` | `#F1F5F9` | `#1E293B` |
| **`borderHairline`**| `#34296B` | `#E2E8F0` | `#1F2937` |
| **`textPrimary`** | `#FFFFFF` | `#0F172A` | `#F8FAFC` |
| **`textSecondary`** | `#B8B0D6` | `#475569` | `#94A3B8` |
| **`textMuted`** | `#7C71A3` | `#94A3B8` | `#64748B` |
| **`accentPrimary`** | `#6739B7` (UPI Signature Purple) | `#5F259F` | `#6366F1` (Indigo Blue) |
| **`accentSoft`** | `rgba(103, 57, 183, 0.22)` | `rgba(95, 37, 159, 0.10)` | `rgba(99, 102, 241, 0.16)` |
| **`statusSuccess`** | `#00B386` (PhonePe Emerald) | `#00B386` | `#10B981` |
| **`statusWarning`** | `#FF9800` (PhonePe Amber) | `#FF9800` | `#F59E0B` |
| **`statusDanger`** | `#FA3E54` (PhonePe Coral Red) | `#FA3E54` | `#F43F5E` |
| **`cardShadow`** | `0 8px 24px rgba(11, 7, 26, 0.6)`| `0 2px 10px rgba(15, 23, 42, 0.04)` | `none` |

---

## 4. End-to-End Execution Lifecycle

### Step 1: Hydration & Local Storage Retrieval
Upon initial page load in `client/src/App.tsx`:
```typescript
const [themePreference, setThemePreferenceState] = useState<string>(() => {
  return localStorage.getItem('fintracker_theme') || 
         localStorage.getItem('fintracker_theme_pref') || 'phonepe';
});
```

### Step 2: Dynamic System Media Query Resolution
When `themePreference === 'system'`, the app resolves the target theme via native browser matchers:
```typescript
const resolvedThemeName = useMemo<'phonepe' | 'light' | 'dark'>(() => {
  if (themePreference === 'phonepe') return 'phonepe';
  if (themePreference === 'light') return 'light';
  if (themePreference === 'dark') return 'dark';
  if (themePreference === 'system') {
    return typeof window !== 'undefined' && 
           window.matchMedia('(prefers-color-scheme: dark)').matches 
             ? 'phonepe' 
             : 'light';
  }
  return 'phonepe';
}, [themePreference]);
```

### Step 3: DOM Synchronization & Mobile Status Bar Adaptation
Whenever `resolvedThemeName` changes, an effect synchronizes the DOM and OS status bars:
```typescript
useEffect(() => {
  document.documentElement.setAttribute('data-theme', resolvedThemeName);
  localStorage.setItem('fintracker_theme', resolvedThemeName);
  localStorage.setItem('fintracker_theme_pref', themePreference);

  // Update browser address bar and iOS Safari status bar
  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (metaThemeColor) {
    const statusColors: Record<string, string> = {
      phonepe: '#0B071A',
      light: '#F7F8FA',
      dark: '#090D16'
    };
    metaThemeColor.setAttribute('content', statusColors[resolvedThemeName] || '#0B071A');
  }
}, [resolvedThemeName, themePreference]);
```

---

## 5. User Interaction Points & Selectors

### 5.1 Interactive Settings Segmented Control
In `client/src/components/Settings/AppearanceSettingsView.tsx`:
```tsx
<div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
  {[
    { id: 'phonepe', label: 'PhonePe', icon: Sparkles },
    { id: 'light',   label: 'Light',   icon: Sun },
    { id: 'dark',    label: 'Dark',    icon: Moon },
    { id: 'system',  label: 'System',  icon: Monitor },
  ].map((opt) => {
    const Icon = opt.icon;
    const active = themePreference === opt.id;
    return (
      <button
        key={opt.id}
        type="button"
        onClick={() => {
          haptics.light();
          setThemePreference(opt.id);
        }}
        style={{
          backgroundColor: active ? theme.surfaceCard : 'transparent',
          color: active ? theme.accentPrimary : theme.textSecondary,
        }}
      >
        <Icon size={13} />
        <span>{opt.label}</span>
      </button>
    );
  })}
</div>
```

### 5.2 Header & Sidebar Quick Cycle Toggle
In `client/src/App.tsx`, triggering `handleToggleTheme()` advances sequentially:
$$\text{PhonePe Purple} \longrightarrow \text{Clean Daylight} \longrightarrow \text{Obsidian Dark} \longrightarrow \text{PhonePe Purple}$$

```typescript
const handleToggleTheme = useCallback(() => {
  haptics.light();
  const nextTheme: 'phonepe' | 'light' | 'dark' =
    resolvedThemeName === 'phonepe'
      ? 'light'
      : resolvedThemeName === 'light'
      ? 'dark'
      : 'phonepe';
  setThemePreference(nextTheme);
}, [resolvedThemeName, setThemePreference]);
```

---

## 6. CSS Engine Mapping (`client/src/index.css`)

```css
/* 1. PhonePe Purple */
[data-theme="phonepe"] {
  --ios-bg: #0B071A;
  --ios-bg-canvas: #0B071A;
  --ios-surface-card: #140E2E;
  --ios-surface-subtle: #1E173D;
  --ios-border-hairline: #34296B;
  --ios-text-primary: #FFFFFF;
  --ios-text-secondary: #B8B0D6;
  --ios-accent-primary: #5F259F;
  --ios-status-success: #00B386;
  --ios-status-warning: #FF9800;
  --ios-status-danger: #FA3E54;
  --ios-dock-bg: rgba(20, 14, 46, 0.96);
  --ios-card-shadow: 0 8px 24px rgba(11, 7, 26, 0.6);
}

/* 2. Clean Daylight Light */
[data-theme="light"] {
  --ios-bg: #F7F8FA;
  --ios-bg-canvas: #F7F8FA;
  --ios-surface-card: #FFFFFF;
  --ios-surface-subtle: #F1F5F9;
  --ios-border-hairline: #E2E8F0;
  --ios-text-primary: #0F172A;
  --ios-text-secondary: #475569;
  --ios-accent-primary: #5F259F;
  --ios-status-success: #00B386;
  --ios-status-warning: #FF9800;
  --ios-status-danger: #FA3E54;
  --ios-dock-bg: rgba(255, 255, 255, 0.94);
  --ios-card-shadow: 0 2px 10px rgba(15, 23, 42, 0.04), 0 1px 3px rgba(15, 23, 42, 0.02);
}

/* 3. Obsidian Dark */
[data-theme="dark"],
[data-theme="midnight"],
[data-theme="slate"] {
  --ios-bg: #090D16;
  --ios-bg-canvas: #090D16;
  --ios-surface-card: #111827;
  --ios-surface-subtle: #1E293B;
  --ios-border-hairline: #1F2937;
  --ios-text-primary: #F8FAFC;
  --ios-text-secondary: #94A3B8;
  --ios-accent-primary: #6366F1;
  --ios-status-success: #10B981;
  --ios-status-warning: #F59E0B;
  --ios-status-danger: #F43F5E;
  --ios-dock-bg: rgba(17, 24, 39, 0.92);
  --ios-card-shadow: none;
}
```

---

## 7. Developer Guide: How to Add a New Theme

To register an additional custom theme (e.g. `"emerald"`):

1. **Add Token Object**: Open `client/src/theme/tokens.ts` and add `emerald` under `SEMANTIC_THEMES`.
2. **Add Type Union**: Update `export type ThemeName = 'phonepe' | 'light' | 'dark' | 'emerald';`
3. **Add CSS Selector**: Open `client/src/index.css` and define `[data-theme="emerald"] { ... }`.
4. **Register in Segmented Control**: Open `client/src/components/Settings/AppearanceSettingsView.tsx` and append `{ id: 'emerald', label: 'Emerald', icon: Gem }` to the option array.
