"use client";

import { PlayCircle } from "lucide-react";
import { useState } from "react";

type TechniqueMedia = {
  title: string | null;
  externalUrl: string | null;
  telegramMessageUrl: string | null;
};

/** Public channel post (t.me/<name>/<id>) → embeddable; private (t.me/c/...) is not. */
function publicTelegramEmbedUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname !== "t.me" && parsed.hostname !== "telegram.me") return null;
    const parts = parsed.pathname.split("/").filter(Boolean);
    if (parts.length === 2 && parts[0] !== "c") {
      return `https://t.me/${parts[0]}/${parts[1]}?embed=1`;
    }
    return null;
  } catch {
    return null;
  }
}

function isDirectVideo(url: string): boolean {
  return /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(url);
}

/**
 * In-app technique player. Direct video files play natively; public Telegram
 * posts embed inline (loaded on tap); anything else (private channels, other
 * hosts) falls back to an "open" button. Telegram is fine as a lightweight
 * host for public posts — reliable large/private playback needs object storage.
 */
export function TechniqueVideo({ media }: { media: TechniqueMedia | null }) {
  const [open, setOpen] = useState(false);
  if (!media) return null;

  const url = media.telegramMessageUrl ?? media.externalUrl;
  if (!url) return null;

  const directVideo = media.externalUrl && isDirectVideo(media.externalUrl) ? media.externalUrl : null;
  const embedUrl = media.telegramMessageUrl
    ? publicTelegramEmbedUrl(media.telegramMessageUrl)
    : null;
  const label = media.title ?? "Эталон техники";

  if (directVideo) {
    return (
      <video
        className="w-full rounded-2xl border border-[#2c2c2e] bg-black"
        controls
        playsInline
        preload="metadata"
        src={directVideo}
      />
    );
  }

  if (embedUrl) {
    if (!open) {
      return (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex min-h-11 items-center gap-2 rounded-2xl bg-[#071417] px-3 text-xs font-semibold text-[#00e5ff] shadow-[0_0_0_1px_rgba(0,229,255,0.14)] active:scale-[0.97]"
        >
          <PlayCircle className="h-4 w-4" aria-hidden />
          Смотреть в приложении
        </button>
      );
    }
    return (
      <div className="overflow-hidden rounded-2xl border border-[#2c2c2e] bg-black">
        <iframe
          src={embedUrl}
          title={label}
          className="h-[460px] w-full"
          loading="lazy"
          allow="encrypted-media; fullscreen"
          allowFullScreen
        />
      </div>
    );
  }

  return (
    <a
      className="flex min-h-11 items-center gap-2 rounded-2xl bg-[#071417] px-3 text-xs font-semibold text-[#00e5ff] shadow-[0_0_0_1px_rgba(0,229,255,0.14)] active:scale-[0.97]"
      href={url}
      rel="noreferrer"
      target="_blank"
    >
      <PlayCircle className="h-4 w-4" aria-hidden />
      {label} · открыть в Telegram
    </a>
  );
}
