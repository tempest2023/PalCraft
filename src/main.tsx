import React from "react";
import ReactDOM from "react-dom/client";
import { isTauri } from "@tauri-apps/api/core";
import "./App.css";
import { loadRuntimeContent } from "./content/runtimeContent";
import { hydratePlatformPersistence } from "./persistence/bootstrap";
import { loadProfile, saveProfile } from "./persistence/profile";
import { languageFromSeoPath } from "./seoLocalization";

async function bootstrap() {
  const [, runtimeContent] = await Promise.all([hydratePlatformPersistence(), loadRuntimeContent()]);
  if (!isTauri()) {
    const routeLanguage = languageFromSeoPath(window.location.pathname);
    if (routeLanguage) {
      const profile = loadProfile();
      if (profile.settings.language !== routeLanguage) {
        saveProfile({ ...profile, settings: { ...profile.settings, language: routeLanguage } });
      }
    }
  }
  const { default: App } = await import("./App");
  ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
    <React.StrictMode>
      <App runtimeContent={runtimeContent} />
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
