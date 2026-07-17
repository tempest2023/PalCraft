import React from "react";
import ReactDOM from "react-dom/client";
import "./App.css";
import { loadRuntimeContent } from "./content/runtimeContent";
import { gameContent } from "./content/gameContent";
import { hydratePlatformPersistence } from "./persistence/bootstrap";

async function bootstrap() {
  const [, runtimeContent] = await Promise.all([hydratePlatformPersistence(), loadRuntimeContent()]);
  if (runtimeContent.contentVersion !== gameContent.version) throw new Error("Runtime content version does not match the application");
  const { default: App } = await import("./App");
  ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}

void bootstrap().catch((error) => {
  const root = document.getElementById("root");
  if (!root) return;
  const panel = document.createElement("main");
  const heading = document.createElement("h1");
  const message = document.createElement("p");
  heading.textContent = "调查资料无法载入";
  message.textContent = error instanceof Error ? error.message : "Unknown bootstrap error";
  panel.className = "bootstrap-error";
  panel.append(heading, message);
  root.replaceChildren(panel);
});
