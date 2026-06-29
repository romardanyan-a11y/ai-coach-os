import type { Metadata, Viewport } from "next";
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

const criticalCss = `
  :root {
    color-scheme: dark;
    --background: #0e0e0e;
    --foreground: #e5e2e1;
    --surface: #131313;
    --surface-soft: #1e2127;
    --surface-bright: #353534;
    --muted: #8e8e93;
    --muted-strong: #c5c9ac;
    --border: #2c2c2e;
    --border-strong: #444932;
    --primary: #d4ff00;
    --primary-foreground: #171e00;
    --ai: #00e5ff;
    --danger-soft: #251615;
    --danger-border: #5f2724;
    --danger-text: #ffb4ab;
    --shadow-border: 0 0 0 1px rgba(255, 255, 255, 0.08);
    --shadow-border-hover: 0 0 0 1px rgba(255, 255, 255, 0.13);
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
    background:
      radial-gradient(circle at top left, rgba(212, 255, 0, 0.09), transparent 30rem),
      linear-gradient(135deg, #0e0e0e 0%, #131313 48%, #101115 100%);
    color: var(--foreground);
    font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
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
    border: 1px solid var(--border);
    border-radius: 28px;
    background: var(--surface);
    padding: 12px 20px 16px;
    box-shadow: 0 24px 80px rgba(0, 0, 0, 0.5);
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
      border: 1px solid var(--border);
      border-radius: 28px;
      background: rgba(19, 19, 19, 0.95);
      padding: 32px;
    }
  }
  h1, h2, h3 {
    margin: 0;
    letter-spacing: 0;
    line-height: 1.12;
    text-wrap: balance;
  }
  h1 { font-size: 30px; font-weight: 650; }
  h2 { font-size: 20px; font-weight: 650; }
  h3 { font-size: 16px; font-weight: 650; }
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
    border: 1px solid var(--surface-bright);
    border-radius: 14px;
    background: #0e0e0e;
    color: var(--foreground);
    padding: 12px 14px;
    outline: none;
    transition-duration: 160ms;
    transition-property: border-color, box-shadow;
    transition-timing-function: cubic-bezier(0.2, 0, 0, 1);
  }
  input:focus, textarea:focus, select:focus {
    box-shadow: 0 0 0 3px rgba(212, 255, 0, 0.12);
  }
  input::placeholder, textarea::placeholder {
    color: var(--muted);
  }
  button {
    min-height: 44px;
    border: 0;
    border-radius: 14px;
    background: var(--primary);
    color: var(--primary-foreground);
    padding: 0 14px;
    font-weight: 750;
    transition-duration: 160ms;
    transition-property: background-color, border-color, box-shadow, color, opacity, transform;
    transition-timing-function: cubic-bezier(0.2, 0, 0, 1);
  }
  button:active:not(:disabled) {
    transform: scale(0.96);
  }
  button:disabled {
    cursor: not-allowed;
    opacity: 0.72;
  }
  button[type="button"] {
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
    border-radius: 14px;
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
    border-radius: 14px;
  }
  [class*="text-[#8e8e93]"] { color: var(--muted); }
  [class*="text-[#c5c9ac]"] { color: var(--muted-strong); }
  [class*="text-[#d4ff00]"] { color: var(--primary); }
  [class*="text-[#ffb4ab]"] { color: var(--danger-text); }
  [class*="bg-[#d4ff00]"] {
    background: var(--primary);
    color: var(--primary-foreground);
  }
  [class*="bg-[#131313]"] { background: var(--surface); }
  [class*="bg-[#1e2127]"] { background: var(--surface-soft); }
  [class*="border-[#5f2724]"] { border-color: var(--danger-border); }
  [class*="bg-[#251615]"] { background: var(--danger-soft); }
  .coach-data { font-variant-numeric: tabular-nums; }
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
    <html lang="ru">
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
