// team-layer: with a Windows taskbar that hides itself, a maximized Elbo leaves a sliver at the
// screen's edge where the app behind it shows through. A thin window owned by Elbo's covers it.
// Making Elbo's own window taller would cover it too, but Windows then keeps the taskbar hidden.
import * as Electron from "electron";

import { taskbarGap } from "./taskbarGap.logic.ts";

const pageColors = new WeakMap<Electron.WebContents, string>();

function openStrip(owner: Electron.BrowserWindow): Electron.BaseWindow {
  const strip = new Electron.BaseWindow({
    parent: owner,
    show: false,
    frame: false,
    thickFrame: false,
    hasShadow: false,
    roundedCorners: false,
    resizable: false,
    focusable: false,
    skipTaskbar: true,
  });
  strip.setIgnoreMouseEvents(true);
  return strip;
}

/** `page` draws the window's content and so knows its color; for a pop-out it is the main page. */
export function coverTaskbarGap(window: Electron.BrowserWindow, page: Electron.WebContents): void {
  let strip: Electron.BaseWindow | null = null;

  const sync = () => {
    if (window.isDestroyed()) return;
    const covers = window.isMaximized() && !window.isFullScreen() && window.isVisible();
    const display = covers ? Electron.screen.getDisplayMatching(window.getBounds()) : null;
    const gap =
      display === null ? null : taskbarGap({ ...display, content: window.getContentBounds() });
    if (gap === null) {
      strip?.destroy();
      strip = null;
      return;
    }
    strip ??= openStrip(window);
    strip.setBackgroundColor(pageColors.get(page) ?? window.getBackgroundColor());
    strip.setBounds(gap);
    // Windows makes no window this thin, so the rest of it is cut away.
    strip.setShape([{ x: 0, y: 0, width: gap.width, height: gap.height }]);
    strip.showInactive();
  };
  const recolor = (_event: Electron.Event, color: string | null) => {
    if (color !== null) pageColors.set(page, color);
    sync();
  };

  window.on("maximize", sync);
  window.on("unmaximize", sync);
  window.on("enter-full-screen", sync);
  window.on("leave-full-screen", sync);
  window.on("resize", sync);
  window.on("move", sync);
  window.on("show", sync);
  window.on("hide", sync);
  window.on("restore", sync);
  page.on("did-change-theme-color", recolor);
  window.once("closed", () => {
    if (!page.isDestroyed()) page.off("did-change-theme-color", recolor);
  });
}
