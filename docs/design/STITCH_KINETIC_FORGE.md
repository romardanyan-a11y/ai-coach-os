---
name: Kinetic Forge
colors:
  surface: '#131313'
  surface-dim: '#131313'
  surface-bright: '#393939'
  surface-container-lowest: '#0e0e0e'
  surface-container-low: '#1c1b1b'
  surface-container: '#201f1f'
  surface-container-high: '#2a2a2a'
  surface-container-highest: '#353534'
  on-surface: '#e5e2e1'
  on-surface-variant: '#c5c9ac'
  inverse-surface: '#e5e2e1'
  inverse-on-surface: '#313030'
  outline: '#8f9378'
  outline-variant: '#444932'
  surface-tint: '#b0d500'
  primary: '#ffffff'
  on-primary: '#2a3400'
  primary-container: '#caf300'
  on-primary-container: '#596c00'
  inverse-primary: '#536600'
  secondary: '#c3c6cf'
  on-secondary: '#2d3138'
  secondary-container: '#454951'
  on-secondary-container: '#b5b8c1'
  tertiary: '#ffffff'
  on-tertiary: '#00363d'
  tertiary-container: '#9cf0ff'
  on-tertiary-container: '#006f7c'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#caf300'
  primary-fixed-dim: '#b0d500'
  on-primary-fixed: '#171e00'
  on-primary-fixed-variant: '#3e4c00'
  secondary-fixed: '#dfe2ec'
  secondary-fixed-dim: '#c3c6cf'
  on-secondary-fixed: '#181c22'
  on-secondary-fixed-variant: '#43474e'
  tertiary-fixed: '#9cf0ff'
  tertiary-fixed-dim: '#00daf3'
  on-tertiary-fixed: '#001f24'
  on-tertiary-fixed-variant: '#004f58'
  background: '#131313'
  on-background: '#e5e2e1'
  surface-variant: '#353534'
  surface-slate: '#1E2127'
  surface-glass: rgba(30, 33, 39, 0.7)
  status-ready: '#D4FF00'
  status-fatigued: '#FF3B30'
  status-partial: '#FFD600'
  text-dim: '#8E8E93'
typography:
  display-lg:
    fontFamily: Oswald
    fontSize: 40px
    fontWeight: '700'
    lineHeight: 48px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Oswald
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 36px
    letterSpacing: 0.01em
  headline-md:
    fontFamily: Oswald
    fontSize: 24px
    fontWeight: '500'
    lineHeight: 28px
  headline-lg-mobile:
    fontFamily: Oswald
    fontSize: 28px
    fontWeight: '600'
    lineHeight: 32px
  body-lg:
    fontFamily: Hanken Grotesk
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 26px
  body-md:
    fontFamily: Hanken Grotesk
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  label-caps:
    fontFamily: Hanken Grotesk
    fontSize: 12px
    fontWeight: '700'
    lineHeight: 16px
    letterSpacing: 0.1em
  data-mono:
    fontFamily: JetBrains Mono
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 20px
  data-lg-mono:
    fontFamily: JetBrains Mono
    fontSize: 20px
    fontWeight: '700'
    lineHeight: 24px
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  base: 4px
  xs: 8px
  sm: 12px
  md: 16px
  lg: 24px
  xl: 32px
  container-margin: 16px
  gutter: 12px
---

## Brand & Style

The design system is engineered for the high-intensity environment of a gym floor. It prioritizes speed, authority, and data precision. The brand personality is **Athletic, Decisive, and High-Performance**, functioning as a sophisticated "OS" for professional coaches who need information at a glance while managing clients.

The visual style is a hybrid of **Modern Corporate** and **Tactile Glassmorphism**. It utilizes a deep dark mode to minimize eye strain in varied lighting and leverages high-contrast neon accents to highlight critical action paths. The aesthetic feels "engineered" rather than "decorated," reflecting the scientific nature of AI-driven coaching.

**Key visual principles:**
- **High Contrast:** Essential for legibility in bright gym environments or under heavy physical exertion.
- **Data Density:** Efficient use of screen real estate to show history, RPE, and e1RM without excessive scrolling.
- **Kinetic Energy:** Subtle gradients and sharp angles that evoke movement and progress.

## Colors

The palette is anchored by **Deep Charcoal (#121212)** to create a true-black immersion suitable for OLED screens, which reduces power consumption and maximizes contrast. 

- **Primary (Electric Lime):** Used exclusively for primary actions (Start Workout, Save), active states, and critical progress indicators. 
- **Secondary (Slate Gray):** Provides structural definition. Used for card backgrounds and inactive UI elements to separate them from the pure black backdrop.
- **Tertiary (Cyan):** Reserved for AI-driven insights and recommendations to distinguish human-input data from system-generated suggestions.
- **Functional Colors:** A strict traffic-light system is used for muscle recovery and readiness scores (Ready, Partial, Fatigued).

## Typography

The typographic system uses a high-impact hierarchy to ensure readability during movement.

- **Headlines (Oswald):** A condensed, powerful sans-serif. Used for exercise names, client names, and section headers. The verticality suggests strength and saves horizontal space in the narrow Telegram Mini App viewport.
- **Body (Hanken Grotesk):** A modern, high-legibility sans-serif used for notes, settings, and general descriptions.
- **Data (JetBrains Mono):** Used for weights, reps, RPE, and e1RM calculations. The monospaced nature ensures that numbers align perfectly in logs and tables, making it easier for the coach to scan history quickly.

**Usage Note:** All labels for metrics (kg, reps, sets) should use `label-caps` in uppercase to create a clear distinction between the metric and the value.

## Layout & Spacing

This design system utilizes a **Fluid Grid** model optimized for the Telegram Mini App environment (typically 360px - 450px wide). 

- **Grid:** A 4-column layout for mobile, moving to an 8-column layout for tablets.
- **Rhythm:** An 8px linear scale is the primary driver of spacing. However, a 4px "half-step" is permitted for tight data clusters within exercise logs.
- **Margins:** A standard 16px horizontal margin is maintained on all screens to ensure content doesn't hit the edge of the phone's bezel.
- **Touch Targets:** Minimum touch target size is 44x44px, but 48x48px is preferred for logging buttons (+/- weight) to accommodate sweaty or shaking hands post-set.

## Elevation & Depth

Visual hierarchy is achieved through **Tonal Layering** and **Glassmorphism**, avoiding traditional heavy shadows which can look muddy on dark backgrounds.

- **Level 0 (Base):** Pure Black (#000000) or Deep Charcoal (#121212).
- **Level 1 (Cards):** Surface Slate (#1E2127). Used for client cards and exercise groups.
- **Level 2 (Active/Floating):** Semi-transparent glass (Surface-glass) with a 12px backdrop blur. Used for fixed headers, the "Add Exercise" floating bar, and the AI text-parser modal.
- **Outlines:** Instead of shadows, use 1px solid borders in a slightly lighter gray (#2C2C2E) to define card boundaries. For active or focused states, the border switches to the Primary Electric Lime.

## Shapes

The shape language is **Technical and Precise**. We use "Soft" roundedness (4px - 12px) to maintain a modern feel while avoiding the "bubbliness" of consumer social apps.

- **Inputs & Small Buttons:** 4px radius (Soft).
- **Cards & Modals:** 8px radius (Rounded-lg).
- **Status Pills:** Fully rounded (Pill) for categorical tags like "Resting" or "Ready".

The use of sharp corners on large container edges paired with subtle inner rounding for elements creates a "tooled" look reminiscent of high-end gym equipment.

## Components

### Buttons
- **Primary:** Background in Electric Lime, text in Black. High-impact, used for "Start Training" or "Confirm Log."
- **Secondary (Ghost):** Electric Lime border with transparent background. Used for "Add Set."
- **Data-Adjusters:** Small square buttons (+/-) with Slate backgrounds for weight and rep entry.

### Exercise Cards
Cards should group all sets for a specific exercise. Use a JetBrains Mono header for the "Previous Best" to anchor the coach’s expectations before the client starts the set.

### Text Parser Input
A specialized input area with a subtle Tertiary (Cyan) glow to indicate AI capabilities. It should support multi-line text and feature a "Process" button that transforms into a loading pulse.

### Readiness Indicators
Circular gauges or vertical bars using the functional status colors. These should be accompanied by a "Why?" link that opens a glassmorphism bottom sheet explaining the AI's recovery logic.

### Logging Rows
High-density rows containing:
1. Set Number (Label)
2. Weight Input (Number + Unit)
3. Reps Input (Number)
4. RPE (Dropdown/Selector)
5. Success/Fail Checkbox (Large tap area)