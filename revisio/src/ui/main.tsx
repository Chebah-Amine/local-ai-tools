import "./zod-config.ts";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { applyDesign } from "./theme.ts";
import "./fonts/fonts.css";
import "./styles/base.css";
import "./styles/message.css";
import "./styles/course-list.css";
import "./styles/chapters.css";
import "./styles/sheet.css";
import "./styles/derived.css";
import "./styles/transitions.css";
import "./styles/reduced-motion.css";

const root = document.getElementById("root");
if (!root) {
  throw new Error("Missing #root element in index.html");
}

applyDesign(document.documentElement);
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
