import type { z } from "zod";
import type { ClaudeCall } from "../format/status.ts";

export type RenderError = {
  code: "powerpoint-absent" | "render-failed";
  message: string;
};

export type RenderResult =
  { ok: true; value: string[] } | { ok: false; error: RenderError };

export interface SlideRenderer {
  /**
   * Renders every slide of a presentation, hidden ones included, as PNG files
   * in `outputDir`. Returns their paths in slide order.
   */
  render(pptxPath: string, outputDir: string): Promise<RenderResult>;
}

/** One written line of a diagram, in the units of its frame. */
export type TextBox = {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type DiagramRenderResult =
  | {
      ok: true;
      /** The size of the frame and one box per written line. */
      value: { width: number; height: number; boxes: TextBox[] };
    }
  | {
      ok: false;
      error: { code: "edge-absent" | "render-failed"; message: string };
    };

export interface DiagramRenderer {
  /** Renders a standalone SVG to a PNG file and measures its texts. */
  render(svg: string, pngPath: string): Promise<DiagramRenderResult>;
}

export type NotifyResult =
  | { ok: true }
  | { ok: false; error: { code: "notify-failed"; message: string } };

export interface Notifier {
  /** Shows one notification to the student. */
  notify(title: string, text: string): Promise<NotifyResult>;
}

export type ClaudeRequest<T> = {
  step: string;
  /** A support name, or `course` for the chapter detection. */
  support: string;
  /** The only folder Claude can read. */
  cwd: string;
  systemPrompt: string;
  input: string;
  /** Shape of the expected answer. */
  schema: z.ZodType<T>;
  settings: {
    model: string;
    effort: string;
    maxTurns: number;
    timeoutMs: number;
  };
};

export type ClaudeError = {
  code:
    | "claude-not-found"
    | "claude-timeout"
    /** This request failed; another one may still succeed. */
    | "claude-failed"
    /** Quota, outage or broken install: no further request can succeed. */
    | "claude-unavailable"
    | "invalid-output";
  message: string;
};

/** The call record is there on success and on failure, to count its tokens. */
export type ClaudeResult<T> = { call: ClaudeCall } & (
  | { ok: true; value: T }
  | { ok: false; error: ClaudeError }
);

export interface ClaudeClient {
  /** Asks Claude for one structured answer; never throws. */
  ask<T>(request: ClaudeRequest<T>): Promise<ClaudeResult<T>>;
}

export type CodeVersion = {
  /** Fingerprint of the interface and data format code; `null` if unknown. */
  fingerprint(): Promise<string | null>;
};
