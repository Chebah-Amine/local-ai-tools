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

export type NotifyResult =
  | { ok: true }
  | { ok: false; error: { code: "notify-failed"; message: string } };

export interface Notifier {
  /** Shows one notification to the student. */
  notify(title: string, text: string): Promise<NotifyResult>;
}
