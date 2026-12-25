import { NATIVE } from "./config.js";
import { saveNow, state } from "./state.js";

const THEME_COLORS = { light: "#f1efea", dark: "#0e0e0d" };

/** Applies the theme. The key is read by app/index.html before the app loads, so the page never flashes. */
export function setTheme() {
  const m = state.settings.theme;
  const t = m === "system" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : m;
  document.documentElement.dataset.theme = t;
  try {
    localStorage.setItem("sharp-app-theme", m);
  } catch (e) {
    // the theme is applied, only not remembered
  }
  const mt = document.querySelector("meta[name=theme-color]");
  if (mt) {
    mt.content = THEME_COLORS[t];
  }
}
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", setTheme);
setTheme();
/* native shell (Capacitor): status bar follows the theme, Android back button walks back */
const nativePlugins = (NATIVE && window.Capacitor.Plugins) || {};
function nativeBar() {
  try {
    nativePlugins.StatusBar &&
      nativePlugins.StatusBar.setStyle({
        style: document.documentElement.dataset.theme === "dark" ? "DARK" : "LIGHT",
      });
  } catch {
    // The plugin is missing on older builds; the app works without it.
  }
}
if (NATIVE) {
  new MutationObserver(nativeBar).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  nativeBar();
  try {
    nativePlugins.App &&
      nativePlugins.App.addListener("backButton", () => {
        const h = location.hash;
        if (document.querySelector("#layer .dialog")) {
          document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); // closes the dialog only
        } else if (!h || h === "#home" || h === "#signin") {
          nativePlugins.App.exitApp();
        } else {
          history.back();
        }
      });
  } catch {
    // The plugin is missing on older builds; the app works without it.
  }
  try {
    nativePlugins.App &&
      nativePlugins.App.addListener("appStateChange", (st) => {
        if (!st.isActive) {
          saveNow();
        }
      });
  } catch {
    // The plugin is missing on older builds; the app works without it.
  }
}
