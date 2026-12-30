// Public settings only. Never put a secret key here: this file is public.
// Leave SUPABASE_URL empty to run in local mode (no accounts, data stays on this device).
window.SHARP_CONFIG = {
  SUPABASE_URL: "https://qqmtwvjyvylodtyrsfmq.supabase.co",
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFxbXR3dmp5dnlsb2R0eXJzZm1xIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY3NTcxODksImV4cCI6MjExMjMzMzE4OX0.-_g4KCA-liZClGQSFN6F6DmE1V9IxmS2L1vhiq7aT7w", // public anon key
  OTP_LEN: 8, // Supabase "Email OTP length"
  RAZORPAY_KEY_ID: "",          // rzp_live_... (public key id only)
  PRICE: 999, MRP: 1499,          // display only; the server sets the real amount
  SITE: "https://www.getsharpapp.com",
  CONTACT: "getsharpapp@gmail.com",
  REVIEW_EMAIL: "review@getsharpapp.com", // App Store / Play review account; signs in with a password instead of a code
  // What a free account can open. Pro (one year) unlocks everything.
  FREE: { books: ["phy-11"], uploads: 1, cards: 30 },
  // true: the homepage library opens only FREE.books. false: it opens every chapter with no account.
  HOMEPAGE_LIMIT: true
};
