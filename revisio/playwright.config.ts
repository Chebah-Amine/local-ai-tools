import { defineConfig } from "@playwright/test";

const url = "http://127.0.0.1:4317";

export default defineConfig({
  testDir: "e2e",
  forbidOnly: Boolean(process.env.CI),
  use: {
    baseURL: url,
    // Edge is already installed locally; CI installs Chromium.
    ...(process.env.CI ? {} : { channel: "msedge" }),
  },
  webServer: {
    command:
      "npm run build && npx vite preview --host 127.0.0.1 --port 4317 --strictPort",
    url,
    reuseExistingServer: false,
  },
});
