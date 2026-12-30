/* Settings from config.js (public values only), and what kind of place the app runs in. */
export const config = window.SHARP_CONFIG || {};
export const NATIVE = !!(
  window.Capacitor &&
  window.Capacitor.isNativePlatform &&
  window.Capacitor.isNativePlatform()
);
export const LIBRARY_URL = config.LIB || (NATIVE ? "library/" : "../library/");
export const ONLINE = !!(config.SUPABASE_URL && config.SUPABASE_ANON_KEY);
export const FREE = config.FREE || { books: ["phy-11"], uploads: 1, cards: 30 };

/** Where to upgrade, once payments are open. Google allows this as plain text with no link. Apple allows no
    such words outside the United States, so the iPhone app says nothing. */
export const UPGRADE_HINT =
  NATIVE && window.Capacitor.getPlatform() === "android" && config.RAZORPAY_KEY_ID
    ? "Go to getsharpapp.com to upgrade."
    : "";

/** Address of a page on the website. The phone apps do not carry these pages, so they open the live site,
    where #in-app hides the menu: the stores do not allow a path from the app to our checkout. */
export const sitePage = (name) => (NATIVE ? `${config.SITE || ""}/${name}/#in-app` : `../${name}/`);
