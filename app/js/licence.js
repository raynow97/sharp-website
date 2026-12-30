/* Institute codes: one code opens Pro for a year, for a fixed number of students (supabase: redeem_code).
   Web only. The app stores do not allow codes that unlock content inside an app. */
import { startPro } from "./plan.js";
import { saveNow } from "./state.js";
import { client, pull } from "./sync.js";

const JOIN_KEY = "sharp-join";
const MESSAGES = {
  unknown: "That code does not exist. Check it with your institute.",
  closed: "This code is no longer active. Ask your institute for a new one.",
  used: "You have used this code, and its year has ended. Ask your institute for a new one.",
  full: "Every seat on this code is taken. Ask your institute for more seats.",
};

/** Returns { name } of the institute, or { error } to show. */
export async function redeemCode(code) {
  let result = null;
  try {
    const { data, error } = await client.rpc("redeem_code", { p_code: code });
    if (error) {
      throw error;
    }
    result = data;
  } catch (e) {
    console.warn("redeem", e);
    return { error: "Could not check the code. Check your connection and try again." };
  }
  if (!result || !result.ok) {
    return { error: MESSAGES[result && result.reason] || MESSAGES.unknown };
  }
  startPro(result.until, result.name);
  saveNow();
  pull();
  return { name: result.name };
}

/* A join link may open before the student has signed in, so the code waits here. */
export function holdCode(code) {
  try {
    sessionStorage.setItem(JOIN_KEY, code);
  } catch (e) {
    // the student can still type the code
  }
}

export function takeCode() {
  try {
    const code = sessionStorage.getItem(JOIN_KEY) || "";
    sessionStorage.removeItem(JOIN_KEY);
    return code;
  } catch (e) {
    return "";
  }
}
