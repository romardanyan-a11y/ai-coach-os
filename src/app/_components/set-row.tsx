"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { SwipeToDelete } from "./swipe-to-delete";

type SetMedia = {
  id: string;
  externalUrl: string | null;
  caption: string | null;
  coachNote: string | null;
};

type SetItem = {
  id: string;
  setIndex: number;
  actualWeightKg: number | null;
  actualReps: number | null;
  rpe: number | null;
  media?: SetMedia[];
};

export type SetPatch = {
  actualWeightKg: number | null;
  actualReps: number | null;
  rpe: number | null;
};

function toStr(value: number | null): string {
  return value === null || value === undefined ? "" : String(value);
}

function NumberCell({
  value,
  onChange,
  prefix,
  suffix,
  ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  prefix?: string;
  suffix?: string;
  ariaLabel: string;
}) {
  return (
    <label className="flex min-w-0 flex-1 items-center justify-center gap-1 rounded-xl bg-[#0e0e0e] px-1.5">
      {prefix ? <span className="text-[10px] text-[#8e8e93]">{prefix}</span> : null}
      <input
        aria-label={ariaLabel}
        className="min-h-9 w-full border-0 bg-transparent px-0 py-1 text-center text-sm text-[#e5e2e1] outline-none coach-data"
        inputMode="decimal"
        onChange={(event) => onChange(event.target.value)}
        value={value}
      />
      {suffix ? <span className="text-[10px] text-[#8e8e93]">{suffix}</span> : null}
    </label>
  );
}

/** Inline-editable workout set row: edit weight/reps/RPE, save, swipe to delete. */
export function SetRow({
  set,
  disabled = false,
  onSave,
  onDelete,
}: {
  set: SetItem;
  disabled?: boolean;
  onSave: (patch: SetPatch) => void;
  onDelete: () => void;
}) {
  const [weight, setWeight] = useState(toStr(set.actualWeightKg));
  const [reps, setReps] = useState(toStr(set.actualReps));
  const [rpe, setRpe] = useState(toStr(set.rpe));

  const dirty =
    weight !== toStr(set.actualWeightKg) ||
    reps !== toStr(set.actualReps) ||
    rpe !== toStr(set.rpe);

  function save() {
    onSave({
      actualWeightKg: weight.trim() === "" ? null : Number(weight),
      actualReps: reps.trim() === "" ? null : Number(reps),
      rpe: rpe.trim() === "" ? null : Number(rpe),
    });
  }

  return (
    <SwipeToDelete onDelete={onDelete} disabled={disabled}>
      <div className="rounded-xl border border-[#2c2c2e] bg-[#1e2127] px-3 py-2">
        <div className="flex items-center gap-1.5">
          <span className="coach-data w-7 shrink-0 text-xs text-[#8e8e93]">
            #{set.setIndex}
          </span>
          <NumberCell value={weight} onChange={setWeight} suffix="кг" ariaLabel="Вес" />
          <span className="shrink-0 text-[#5f6350]">×</span>
          <NumberCell value={reps} onChange={setReps} suffix="повт" ariaLabel="Повторы" />
          <NumberCell value={rpe} onChange={setRpe} prefix="RPE" ariaLabel="RPE" />
          <button
            type="button"
            aria-label="Сохранить подход"
            disabled={!dirty || disabled}
            onClick={save}
            className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border-0 transition-colors ${
              dirty ? "bg-[#d4ff00] text-[#171e00]" : "bg-[#23261d] text-[#5f6350]"
            }`}
          >
            <Check className="h-4 w-4" aria-hidden />
          </button>
        </div>
        {set.media?.length ? (
          <div className="mt-2 space-y-2 border-t border-[#2c2c2e] pt-2">
            {set.media.map((media) => (
              <div key={media.id} className="rounded-lg bg-[#0e0e0e] px-3 py-2">
                {media.externalUrl ? (
                  <a
                    className="text-xs font-semibold text-[#00e5ff] underline-offset-4 hover:underline"
                    href={media.externalUrl}
                    rel="noreferrer"
                    target="_blank"
                  >
                    Открыть видео техники
                  </a>
                ) : (
                  <span className="text-xs font-semibold text-[#00e5ff]">Видео техники</span>
                )}
                {media.caption ? (
                  <p className="mt-1 text-xs text-[#c5c9ac]">{media.caption}</p>
                ) : null}
                {media.coachNote ? (
                  <p className="mt-1 text-xs leading-5 text-[#8e8e93]">{media.coachNote}</p>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </SwipeToDelete>
  );
}
