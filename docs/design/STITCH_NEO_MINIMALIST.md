---
name: Neo-Minimalist Mono
colors:
  surface: '#fbf9f8'
  surface-dim: '#dbd9d9'
  surface-bright: '#fbf9f8'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f5f3f3'
  surface-container: '#efeded'
  surface-container-high: '#eae8e7'
  surface-container-highest: '#e4e2e2'
  on-surface: '#1b1c1c'
  on-surface-variant: '#444748'
  inverse-surface: '#303030'
  inverse-on-surface: '#f2f0f0'
  outline: '#747878'
  outline-variant: '#c4c7c7'
  surface-tint: '#5f5e5e'
  primary: '#000000'
  on-primary: '#ffffff'
  primary-container: '#1c1b1b'
  on-primary-container: '#858383'
  inverse-primary: '#c8c6c5'
  secondary: '#b71511'
  on-secondary: '#ffffff'
  secondary-container: '#db3327'
  on-secondary-container: '#fffbff'
  tertiary: '#000000'
  on-tertiary: '#ffffff'
  tertiary-container: '#001551'
  on-tertiary-container: '#537aff'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#e5e2e1'
  primary-fixed-dim: '#c8c6c5'
  on-primary-fixed: '#1c1b1b'
  on-primary-fixed-variant: '#474746'
  secondary-fixed: '#ffdad5'
  secondary-fixed-dim: '#ffb4a9'
  on-secondary-fixed: '#410001'
  on-secondary-fixed-variant: '#930004'
  tertiary-fixed: '#dce1ff'
  tertiary-fixed-dim: '#b6c4ff'
  on-tertiary-fixed: '#001551'
  on-tertiary-fixed-variant: '#0039b3'
  background: '#fbf9f8'
  on-background: '#1b1c1c'
  surface-variant: '#e4e2e2'
typography:
  headline-lg:
    fontFamily: Space Grotesk
    fontSize: 32px
    fontWeight: '700'
    lineHeight: '1.2'
  headline-md:
    fontFamily: Space Grotesk
    fontSize: 24px
    fontWeight: '600'
    lineHeight: '1.3'
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: '1.6'
  label-md:
    fontFamily: Space Grotesk
    fontSize: 14px
    fontWeight: '500'
    lineHeight: '1'
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  base: 8px
  xs: 4px
  sm: 12px
  md: 24px
  lg: 48px
  xl: 64px
---

# Design System: Neo-Minimalist Mono

## Brand & Style
The brand identity has shifted from a warm, organic personality to a high-contrast, "Neo-Minimalist" aesthetic. It prioritizes clarity, precision, and architectural rigor. The target audience is professionals who value efficiency and a modern, tech-forward interface. 

The design style is a mix of Minimalism and Brutalism-lite: it utilizes heavy whitespace and a restricted color palette, but employs sharp edges and bold, pure blacks to create a sense of structural integrity and authority. The emotional response should be one of sophisticated reliability and modern technical excellence.

## Colors
The palette is anchored by a deep neutral primary (#1a1a1a), creating a nearly monochromatic foundation that feels intentional and grounded. 

*   **Primary:** A charcoal-black (#1a1a1a) used for core branding, typography, and primary actions.
*   **Secondary:** A vibrant, high-energy red (#e63b2e) used sparingly for critical alerts, error states, or high-priority calls to action.
*   **Tertiary:** A digital blue (#0055ff) used for interactive highlights and secondary feedback loops.
*   **Neutral:** A medium-gray (#4a4a4a) used for secondary text and borders to maintain hierarchy without the harshness of pure black.

## Typography
The typography system pairs **Space Grotesk** for headlines and labels with **Inter** for body text. 

Space Grotesk provides a geometric, tech-oriented character that reinforces the modern aesthetic. It should be used in bold weights for headlines to create strong visual anchors. Inter is utilized for body copy to ensure maximum legibility and a clean, neutral feel for long-form content. Use tight line heights for headlines and generous leading for body text to maintain a professional editorial feel.

## Layout & Spacing
The layout follows a strict **Fixed Grid** philosophy on desktop and a fluid system on mobile. A 12-column grid is used with 24px gutters to create a sense of order. 

Spacing follows a linear scale based on 8px increments. White space is used aggressively to separate functional groups rather than relying on lines or shadows. Large margins (48px+) are encouraged between major sections to prevent visual clutter and emphasize the minimalist brand.

## Elevation & Depth
Depth is conveyed through **Bold Borders** and high-contrast layering rather than realistic shadows. Surfaces are generally flat. To indicate elevation or "lift," the design uses a secondary border or a slight shift in the neutral background color (e.g., from white to a very light gray). Interactive elements may use a 2px solid border in the primary color to create a "pressed" or "active" feel, emphasizing the tactile nature of a flat, grid-based UI.

## Shapes
The shape language is "Soft-Mechanical." With a roundedness setting of 1, elements utilize a subtle 0.25rem (4px) corner radius. This provides just enough softness to make the interface feel modern and approachable without losing the precision and structural rigidity of the minimalist aesthetic. Buttons and cards should follow this uniform radius strictly.

## Components
*   **Buttons:** Solid primary (#1a1a1a) background with white text for main actions. Secondary buttons use a 1px border.
*   **Inputs:** High-contrast borders (1px solid #4a4a4a) with sharp or slightly rounded corners. Focus states use the tertiary blue (#0055ff).
*   **Cards:** White backgrounds with a subtle border or a very light gray fill. No heavy shadows.
*   **Chips:** Monochromatic backgrounds with Space Grotesk labels in bold.
*   **Lists:** Clean dividers using the neutral color at low opacity, emphasizing a vertical, structured flow.