import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  server: {
    // `npm run dev` reads content/ through the local server (`npm start`)
    proxy: {
      "/content": { target: "http://127.0.0.1:4317", changeOrigin: true },
    },
  },
  test: {
    include: ["tests/**/*.test.ts"],
  },
});
