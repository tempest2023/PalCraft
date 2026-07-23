import { useEffect } from "react";

const DESKTOP_LAYOUT_WIDTH = 480;
const DESKTOP_LAYOUT_HEIGHT = 844;
const DESKTOP_SCALE_BREAKPOINT = 960;
const MAX_DESKTOP_SCALE = 2;

type NavigatorPlatformInfo = Pick<Navigator, "maxTouchPoints" | "platform" | "userAgent">;

export function isIOSDevice(device: NavigatorPlatformInfo) {
  return /iPad|iPhone|iPod/i.test(device.userAgent)
    || /iPad|iPhone|iPod/i.test(device.platform)
    || (device.platform === "MacIntel" && device.maxTouchPoints > 1);
}

export function useResponsiveViewport() {
  useEffect(() => {
    const root = document.documentElement;
    let animationFrame = 0;

    const syncViewport = () => {
      window.cancelAnimationFrame(animationFrame);
      animationFrame = window.requestAnimationFrame(() => {
        const viewport = window.visualViewport;
        const viewportWidth = viewport?.width ?? window.innerWidth;
        const viewportHeight = viewport?.height ?? window.innerHeight;
        if (viewportWidth <= 0 || viewportHeight <= 0) return;

        const desktopScale = viewportWidth >= DESKTOP_SCALE_BREAKPOINT
          ? Math.min(
            MAX_DESKTOP_SCALE,
            viewportWidth / DESKTOP_LAYOUT_WIDTH,
            viewportHeight / DESKTOP_LAYOUT_HEIGHT,
          )
          : 1;

        root.style.setProperty("--app-viewport-height", `${viewportHeight}px`);
        root.style.setProperty("--app-desktop-scale", desktopScale.toFixed(4));
        root.style.setProperty("--app-desktop-layout-height", `${viewportHeight / desktopScale}px`);
      });
    };

    syncViewport();
    window.addEventListener("resize", syncViewport);
    window.visualViewport?.addEventListener("resize", syncViewport);

    return () => {
      window.cancelAnimationFrame(animationFrame);
      window.removeEventListener("resize", syncViewport);
      window.visualViewport?.removeEventListener("resize", syncViewport);
      root.style.removeProperty("--app-viewport-height");
      root.style.removeProperty("--app-desktop-scale");
      root.style.removeProperty("--app-desktop-layout-height");
    };
  }, []);
}
