import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AndroidApp } from "./AndroidApp";

const rootEl = document.getElementById("root");
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <AndroidApp />
    </StrictMode>
  );
}
