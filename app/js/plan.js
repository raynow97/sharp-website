/* Sharp Pro: one year of access from one payment or one institute code. It does not renew by itself. */
import { state } from "./state.js";

const DAY = 864e5;
const RENEW_DAYS = 30; // the same number is in supabase/functions/pay

/** { pro, until, daysLeft, ended, renewable }. `until` is null for an account that never ends. */
export function planNow() {
  const { plan, plan_until: end } = state.profile;
  const until = plan === "pro" && end ? new Date(end) : null;
  const left = until ? (until - Date.now()) / DAY : Infinity;
  const pro = plan === "pro" && left > 0;
  return {
    pro,
    until,
    daysLeft: Math.ceil(left),
    ended: plan === "pro" && !pro,
    renewable: plan === "pro" && left <= RENEW_DAYS,
  };
}

/** Records what the server just confirmed, before the next sync. */
export function startPro(until, licence = "") {
  Object.assign(state.profile, { plan: "pro", plan_until: until || null, licence });
}

export const longDate = (d) =>
  new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** One line for the last 30 days of Pro and the first 30 days after it. Empty at other times. */
export function planNotice() {
  const { until, daysLeft, ended, renewable } = planNow();
  if (!renewable || daysLeft < -RENEW_DAYS) {
    return "";
  }
  return ended
    ? `Your Pro year ended on ${longDate(until)}. Your progress, cards and files are kept.`
    : `Your Pro year ends on ${longDate(until)}.`;
}
