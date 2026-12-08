// Public settings only. Never put a secret key here: this file is public.
// Leave SUPABASE_URL empty to run in local mode (no accounts, data stays on this device).
window.SHARP_CONFIG = {
  SUPABASE_URL: "",
  SUPABASE_ANON_KEY: "",
  RAZORPAY_KEY_ID: "",          // rzp_live_... (public key id only)
  PRICE: 500, MRP: 999,          // display only; the server sets the real amount
  SITE: "https://www.getsharpapp.com",
  CONTACT: "getsharpapp@gmail.com",
  // What a free account can open. Lifetime unlocks everything.
  FREE: { books: ["phy-11"], uploads: 1, cards: 30 }
};
