import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import { isTauri } from "@tauri-apps/api/core";
import "./App.css";
import type { RuntimeContent } from "./content/runtimeContent";
import { loadRuntimeContent } from "./content/runtimeContent";
import type { Language } from "./i18n";
import { LoadingScreen } from "./loading/LoadingScreen";
import { MINIMUM_BOOT_LOADING_MS, pacedBootProgress } from "./loading/progressPacing";
import { preloadGameResources, type ResourceLoadingStage } from "./loading/resourcePreloader";
import { hydratePlatformPersistence } from "./persistence/bootstrap";
import { createDefaultProfile, loadProfile, saveProfile, tryMigrateProfile } from "./persistence/profile";
import { readPersistenceRecord } from "./platform/persistence";
import { useResponsiveViewport } from "./responsiveViewport";
import { languageFromSeoPath } from "./seoLocalization";

type AppModule = typeof import("./App");
type BootStage = ResourceLoadingStage | "preparing" | "content";

interface ReadyPayload {
  App: AppModule["default"];
  runtimeContent: RuntimeContent;
}

function cachedProfile() {
  try {
    const raw = readPersistenceRecord("profile");
    return raw ? tryMigrateProfile(JSON.parse(raw)) ?? createDefaultProfile() : createDefaultProfile();
  } catch {
    return createDefaultProfile();
  }
}

function initialLanguage(): Language {
  if (!isTauri()) {
    const routeLanguage = languageFromSeoPath(window.location.pathname);
    if (routeLanguage) return routeLanguage;
  }
  return cachedProfile().settings.language;
}

function stageForProgress(progress: number): BootStage {
  if (progress < 8) return "preparing";
  if (progress < 14) return "content";
  if (progress < 86) return "images";
  if (progress < 96) return "audio";
  return "finishing";
}

function Bootstrap() {
  useResponsiveViewport();
  const [reducedMotion, setReducedMotion] = useState(() => cachedProfile().settings.reducedMotion);
  const [language, setLanguage] = useState<Language>(initialLanguage);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState<BootStage>("preparing");
  const [error, setError] = useState(false);
  const [ready, setReady] = useState<ReadyPayload | null>(null);
  const [entering, setEntering] = useState(false);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    let active = true;
    let animationFrame = 0;
    let resourceProgress = 0;
    const startedAt = performance.now();
    const setResourceProgress = (nextProgress: number) => {
      resourceProgress = Math.max(resourceProgress, nextProgress);
    };
    const animateProgress = (now: number) => {
      if (!active) return;
      const nextProgress = pacedBootProgress(resourceProgress, now - startedAt);
      setProgress(nextProgress);
      setStage(stageForProgress(nextProgress));
      animationFrame = window.requestAnimationFrame(animateProgress);
    };
    const stopProgressAnimation = () => {
      window.cancelAnimationFrame(animationFrame);
      animationFrame = 0;
    };
    animationFrame = window.requestAnimationFrame(animateProgress);

    const run = async () => {
      setError(false);
      setReady(null);
      resourceProgress = 0;
      setProgress(0);
      setStage("preparing");

      const minimumLoadingTime = new Promise((resolve) => window.setTimeout(resolve, MINIMUM_BOOT_LOADING_MS));
      const persistencePromise = hydratePlatformPersistence();
      const appModulePromise = persistencePromise.then(() => import("./App"));
      const contentPromise = loadRuntimeContent();

      await persistencePromise;
      if (!active) return;
      const routeLanguage = !isTauri() ? languageFromSeoPath(window.location.pathname) : null;
      if (routeLanguage) {
        const profile = loadProfile();
        if (profile.settings.language !== routeLanguage) {
          saveProfile({ ...profile, settings: { ...profile.settings, language: routeLanguage } });
        }
      }
      const currentProfile = loadProfile();
      setLanguage(currentProfile.settings.language);
      setReducedMotion(currentProfile.settings.reducedMotion);
      setResourceProgress(8);

      const runtimeContent = await contentPromise;
      setResourceProgress(14);
      await preloadGameResources(runtimeContent, ({ progress: loadedRatio }) => {
        setResourceProgress(14 + loadedRatio * 84);
      });

      const appModule = await appModulePromise;
      setResourceProgress(100);
      await minimumLoadingTime;
      if (active) {
        stopProgressAnimation();
        setProgress(100);
        setStage("finishing");
        setReady({ App: appModule.default, runtimeContent });
      }
    };

    void run().catch(() => {
      if (active) {
        stopProgressAnimation();
        setError(true);
      }
    });
    return () => {
      active = false;
      stopProgressAnimation();
    };
  }, []);

  const enterGame = async () => {
    if (!ready || entering) return;
    setEntering(true);
    await new Promise((resolve) => window.setTimeout(resolve, reducedMotion ? 20 : 240));
    setEntered(true);
  };

  if (ready && entered) {
    const App = ready.App;
    return (
      <React.StrictMode>
        <App runtimeContent={ready.runtimeContent} />
      </React.StrictMode>
    );
  }

  return (
    <div className="loading-shell">
      <LoadingScreen
        progress={progress}
        stage={stage}
        language={language}
        reducedMotion={reducedMotion}
        error={error}
        readyToEnter={Boolean(ready)}
        entering={entering}
        onRetry={() => window.location.reload()}
        onEnter={() => void enterGame()}
      />
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(<Bootstrap />);
