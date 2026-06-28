"use client";

import { Trash2 } from "lucide-react";
import { ReactNode, PointerEvent as ReactPointerEvent, useRef, useState } from "react";

/**
 * iOS-style swipe-to-delete row. Drag the content left to reveal a destructive
 * action; release past the threshold to keep it open, tap the action to fire
 * onDelete. Uses pointer events (touch + mouse) and keeps vertical scrolling
 * via `touch-action: pan-y`.
 */
export function SwipeToDelete({
  children,
  onDelete,
  actionLabel = "Удалить",
  disabled = false,
}: {
  children: ReactNode;
  onDelete: () => void;
  actionLabel?: string;
  disabled?: boolean;
}) {
  const ACTION_WIDTH = 96;
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startX = useRef(0);
  const baseOffset = useRef(0);
  const moved = useRef(false);

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (disabled) return;
    startX.current = event.clientX;
    baseOffset.current = offset;
    moved.current = false;
    setDragging(true);
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!dragging) return;
    const delta = event.clientX - startX.current;
    if (Math.abs(delta) > 6) moved.current = true;
    const next = Math.max(-ACTION_WIDTH - 28, Math.min(0, baseOffset.current + delta));
    setOffset(next);
  }

  function endDrag() {
    if (!dragging) return;
    setDragging(false);
    setOffset(offset < -ACTION_WIDTH / 2 ? -ACTION_WIDTH : 0);
  }

  function handleDelete() {
    setOffset(0);
    onDelete();
  }

  return (
    <div className="relative overflow-hidden rounded-xl">
      <button
        type="button"
        aria-label={actionLabel}
        tabIndex={offset === 0 ? -1 : 0}
        onClick={handleDelete}
        className="absolute inset-y-0 right-0 flex flex-col items-center justify-center gap-1 bg-[#ff3b30] text-[11px] font-bold uppercase tracking-[0.1em] text-white"
        style={{ width: ACTION_WIDTH }}
      >
        <Trash2 className="h-5 w-5" aria-hidden />
        {actionLabel}
      </button>
      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerLeave={endDrag}
        style={{
          transform: `translateX(${offset}px)`,
          transition: dragging ? "none" : "transform 220ms cubic-bezier(0.2, 0, 0, 1)",
          touchAction: "pan-y",
        }}
        className="relative"
      >
        {children}
      </div>
    </div>
  );
}
