import type { CSSProperties } from "react";

/** One segment per step, filled up to the current one; decorative. */
export function Steps({ total, reached }: { total: number; reached: number }) {
  return (
    <div
      className="steps"
      style={{ "--total": total } as CSSProperties}
      aria-hidden="true"
    >
      {Array.from({ length: total }, (_, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: static content
        <i key={index} className={index < reached ? "step on" : "step"} />
      ))}
    </div>
  );
}
