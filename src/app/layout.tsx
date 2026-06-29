import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import Script from "next/script";
import { TelemetryInit } from "./_components/telemetry-init";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Coach OS",
  description: "Coach-first workout logging and AI planning for personal trainers.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

// Stitch "Neo-Minimalist Mono" pairs Space Grotesk (headlines + labels) with
// Inter (body). Inter ships full Cyrillic so all Russian copy renders in it.
// Space Grotesk is Latin-only, so headings fall back to Inter for Cyrillic —
// Latin words and numbers get the true geometric grotesk, Russian gets Inter.
const inter = Inter({
  subsets: ["latin", "cyrillic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-display-src",
  display: "swap",
});

const criticalCss = `
  :root {
    color-scheme: light;
    /* Stitch "Neo-Minimalist Mono" tokens (light). Pure neutral mono palette:
       no warm/green tints, bold borders over shadows, 4px soft-mechanical radius. */
    --background: #fbf9f8;
    --foreground: #1b1c1c;
    --surface: #fbf9f8;
    --surface-soft: #ffffff;
    --surface-bright: #efeded;
    --muted: #747878;
    --muted-strong: #444748;
    --border: #e4e2e2;
    --border-strong: #c4c7c7;
    --primary: #000000;
    --primary-foreground: #ffffff;
    --ai: #0055ff;
    --danger-soft: #ffdad6;
    --danger-border: #f1b0ab;
    --danger-text: #ba1a1a;
    --warning: #444748;
    --radius: 0.25rem;
    --shadow-border: 0 0 0 1px rgba(0, 0, 0, 0.08);
    --shadow-border-hover: 0 0 0 1px rgba(0, 0, 0, 0.16);
    --font-display: var(--font-display-src, "Space Grotesk"), var(--font-sans), Inter, ui-sans-serif, system-ui, sans-serif;
    --font-mono: ui-monospace, "SF Mono", "JetBrains Mono", "Roboto Mono", Menlo, Consolas, monospace;
  }
  * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
  html {
    background: var(--background);
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
    overscroll-behavior-y: none;
    -webkit-overflow-scrolling: touch;
  }
  body {
    min-height: 100vh;
    margin: 0;
    background: var(--background);
    color: var(--foreground);
    font-family: var(--font-sans), Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }
  main {
    min-height: 100vh;
    padding: 16px;
    color: var(--foreground);
  }
  main > div {
    width: 100%;
    max-width: 72rem;
    margin: 0 auto;
  }
  section {
    border-color: var(--border);
  }
  main > div > section:first-child {
    width: 100%;
    max-width: 430px;
    min-height: calc(100vh - 32px);
    margin: 0 auto;
    overflow: hidden;
    border: 1px solid var(--border-strong);
    border-radius: 20px;
    background: var(--surface);
    padding: 12px 20px 16px;
    box-shadow: 0 0 0 1px var(--border);
  }
  @media (min-width: 1024px) {
    main > div {
      display: grid;
      grid-template-columns: 430px 1fr;
      gap: 20px;
    }
    main > div > section:nth-child(2) {
      display: flex;
      min-height: calc(100vh - 32px);
      flex-direction: column;
      justify-content: space-between;
      border: 1px solid var(--border-strong);
      border-radius: 20px;
      background: rgba(255, 255, 255, 0.9);
      padding: 32px;
    }
  }
  h1, h2, h3 {
    margin: 0;
    font-family: var(--font-display);
    letter-spacing: -0.01em;
    line-height: 1.16;
    text-wrap: balance;
  }
  h1 { font-size: 32px; font-weight: 700; }
  h2 { font-size: 22px; font-weight: 600; }
  h3 { font-size: 16px; font-weight: 600; }
  p {
    margin: 0;
    color: var(--muted);
    line-height: 1.45;
    text-wrap: pretty;
  }
  form {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  input, textarea, select, button {
    font: inherit;
  }
  input, textarea, select {
    width: 100%;
    min-height: 48px;
    border: 1px solid var(--border-strong);
    border-radius: var(--radius);
    background: var(--surface-soft);
    color: var(--foreground);
    padding: 12px 14px;
    outline: none;
    transition-duration: 160ms;
    transition-property: border-color, box-shadow;
    transition-timing-function: cubic-bezier(0.2, 0, 0, 1);
  }
  /* Neo-Minimalist: input focus uses the tertiary "digital blue". */
  input:focus, textarea:focus, select:focus {
    border-color: var(--ai);
    box-shadow: 0 0 0 3px rgba(0, 85, 255, 0.16);
  }
  input::placeholder, textarea::placeholder {
    color: var(--muted);
  }
  /* Wrapped in :where() so Tailwind color/border utilities always win. */
  :where(button) {
    min-height: 44px;
    border: 0;
    border-radius: var(--radius);
    background: var(--primary);
    color: var(--primary-foreground);
    padding: 0 14px;
    font-weight: 700;
    transition-duration: 160ms;
    transition-property: background-color, border-color, box-shadow, color, opacity, transform;
    transition-timing-function: cubic-bezier(0.2, 0, 0, 1);
  }
  button:active:not(:disabled) {
    transform: scale(0.96);
  }
  button:disabled {
    cursor: not-allowed;
    opacity: 0.5;
  }
  :where(button[type="button"]) {
    border: 1px solid var(--border-strong);
    background: transparent;
    color: var(--foreground);
  }
  svg {
    width: 20px;
    height: 20px;
  }
  .coach-phone,
  .coach-phone * {
    opacity: 1 !important;
    visibility: visible !important;
  }
  .coach-phone {
    display: flex !important;
    flex-direction: column !important;
    color: var(--foreground);
  }
  .coach-status,
  .coach-brand,
  .coach-auth-shell > div:first-child {
    display: flex !important;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .coach-brand {
    justify-content: flex-start;
    margin-top: 40px;
  }
  .coach-brand > div:first-child {
    display: grid;
    width: 40px;
    height: 40px;
    place-items: center;
    border-radius: var(--radius);
    background: var(--primary);
    color: var(--primary-foreground);
  }
  .coach-auth-shell {
    display: flex !important;
    flex: 1 1 auto;
    flex-direction: column !important;
    margin-top: 48px;
    color: var(--foreground);
  }
  .coach-auth-shell h1 {
    margin-top: 28px;
  }
  .coach-auth-shell p {
    margin-top: 12px;
  }
  .coach-auth-shell > div:nth-of-type(3),
  .coach-auth-shell form {
    display: grid !important;
    gap: 10px;
  }
  .coach-auth-shell form {
    margin-top: 20px;
  }
  article, form, main section section, main section > div[class*="border"] {
    border: 1px solid var(--border);
    background: var(--surface-soft);
    padding: 14px;
    border-radius: var(--radius);
  }
  /* Neo-Minimalist "Soft-Mechanical": collapse every rounded utility to the
     strict 4px radius the design system mandates for cards/inputs/buttons.
     rounded-full (pills, avatars) is intentionally left fully rounded. */
  [class*="rounded-2xl"], [class*="rounded-xl"], [class*="rounded-lg"],
  [class*="rounded-md"], [class*="rounded-sm"],
  [class~="rounded"], [class*=" rounded "], [class$=" rounded"] {
    border-radius: var(--radius) !important;
  }
  [class*="rounded-full"] { border-radius: 9999px !important; }
  /* ---- Minimalist light theme: remap legacy dark hex utility classes ---- */
  /* text */
  [class*="text-[#e5e2e1]"], [class*="text-[#2a2a24]"] { color: var(--foreground); }
  [class*="text-[#c5c9ac]"] { color: var(--muted-strong); }
  [class*="text-[#8e8e93]"], [class*="text-[#5a5a5e]"], [class*="text-[#5f6350]"] { color: var(--muted); }
  [class*="text-[#171e00]"] { color: var(--primary-foreground); }
  [class*="text-[#00e5ff]"], [class*="text-[#001f24]"] { color: var(--ai); }
  [class*="text-[#ffb4ab]"], [class*="text-[#ff3b30]"] { color: var(--danger-text); }
  [class*="text-[#3a0d0a]"] { color: #5f1411; }
  [class*="text-[#ffd600]"] { color: var(--warning); }
  /* surfaces (placed before accent rules so accent wins on shared elements) */
  [class*="bg-[#0e0e0e]"], [class*="bg-[#131313]"] { background-color: var(--surface); }
  [class*="bg-[#1e2127]"], [class*="bg-[#e5e2e1]"] { background-color: var(--surface-soft); }
  [class*="bg-[#1c1f14]"], [class*="bg-[#242817]"], [class*="bg-[#23261d]"],
  [class*="bg-[#071417]"], [class*="bg-[#353534]"], [class*="bg-[#5f6350]"] { background-color: var(--surface-bright); }
  [class*="bg-[#251615]"] { background-color: var(--danger-soft); }
  /* borders */
  [class*="border-[#2c2c2e]"], [class*="border-[#353534]"], [class*="border-[#31484d]"] { border-color: var(--border); }
  [class*="border-[#444932]"], [class*="border-[#5f6350]"] { border-color: var(--border-strong); }
  [class*="border-[#5f2724]"], [class*="border-[#ffb4ab]"], [class*="border-[#ff3b30]"] { border-color: var(--danger-border); }
  [class*="border-[#00e5ff]"] { border-color: var(--ai); }
  [class*="border-[#ffd600]"] { border-color: var(--warning); }
  /* accents (after surfaces) */
  [class*="text-[#d4ff00]"] { color: var(--primary); }
  [class*="border-[#d4ff00]"] { border-color: var(--primary); }
  [class*="bg-[#d4ff00]"] { background-color: var(--primary); color: var(--primary-foreground); }
  [class*="bg-[#00e5ff]"] { background-color: var(--ai); color: #fff; }
  [class*="bg-[#ff3b30]"], [class*="bg-[#ffb4ab]"] { background-color: var(--danger-text); color: #fff; }
  [class*="bg-[#ffd600]"] { background-color: var(--warning); color: #fff; }
  /* softer opacity tints (must come AFTER the solid accent rules above) */
  [class*="bg-[#d4ff00]/"] { background-color: rgba(0, 0, 0, 0.06); color: var(--foreground); }
  [class*="bg-[#00e5ff]/"] { background-color: rgba(0, 85, 255, 0.08); color: var(--ai); }
  [class*="bg-[#131313]/"] { background-color: rgba(251, 249, 248, 0.85); }
  [class*="border-[#d4ff00]/"] { border-color: rgba(0, 0, 0, 0.25); }
  [class*="border-[#00e5ff]/"] { border-color: rgba(0, 85, 255, 0.40); }
  /* neutralize lime/cyan glows */
  [class*="shadow-[#d4ff00]"] { --tw-shadow-color: rgba(0, 0, 0, 0.12); }
  /* ---- realign the previous light palette to neutral Neo-Minimalist tokens ---- */
  [class*="text-[#75786b]"], [class*="text-[#5c6052]"] { color: var(--muted); }
  [class*="text-[#44483d]"] { color: var(--muted-strong); }
  [class*="bg-[#efedec]"] { background-color: var(--surface-bright); }
  [class*="bg-[#75786b]"], [class*="bg-[#5c6052]"] { background-color: var(--muted); }
  [class*="border-[#e4e2e1]"] { border-color: var(--border); }
  [class*="border-[#c5c8ba]"], [class*="border-[#75786b]"] { border-color: var(--border-strong); }
  .coach-data { font-variant-numeric: tabular-nums; font-family: var(--font-mono); }
  .coach-surface { box-shadow: var(--shadow-border); }
  .coach-surface:hover { box-shadow: var(--shadow-border-hover); }
  .coach-auth-shell {
    animation: coach-enter 420ms cubic-bezier(0.2, 0, 0, 1) both;
  }
  @keyframes coach-enter {
    from {
      opacity: 0;
      filter: blur(4px);
      transform: translateY(12px);
    }
    to {
      opacity: 1;
      filter: blur(0);
      transform: translateY(0);
    }
  }
  @media (max-width: 480px) {
    main { padding: 0; }
    .coach-phone {
      min-height: 100vh;
      border-radius: 0;
      border: 0;
      padding: max(14px, env(safe-area-inset-top)) 16px max(16px, env(safe-area-inset-bottom));
    }
    /* On a real phone the OS already shows the status bar; hide the mock one. */
    .coach-status { display: none !important; }
  }
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru" className={`${inter.variable} ${spaceGrotesk.variable}`}>
      <body>
        <Script
          src="https://telegram.org/js/telegram-web-app.js"
          strategy="beforeInteractive"
        />
        <style dangerouslySetInnerHTML={{ __html: criticalCss }} />
        <TelemetryInit />
        {children}
      </body>
    </html>
  );
}
