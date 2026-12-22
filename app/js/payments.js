import { NATIVE, config } from "./config.js";
import { saveNow, state } from "./state.js";
import { client, user } from "./sync.js";
import { toast } from "./ui.js";
import { loadScript } from "./util.js";

/* ---------- payment (web only) ---------- */
export async function buy(btn, msg) {
  if (NATIVE) {
    return;
  }
  if (!client || !user) {
    location.hash = "#signin";
    return;
  }
  btn.disabled = true;
  msg.textContent = "Opening checkout...";
  try {
    if (!window.Razorpay) {
      await loadScript("https://checkout.razorpay.com/v1/checkout.js");
    }
    const { data, error } = await client.functions.invoke("pay", { body: { action: "order" } });
    if (error || !data || !data.order_id) {
      throw new Error("order");
    }
    const rz = new window.Razorpay({
      key: data.key || config.RAZORPAY_KEY_ID,
      order_id: data.order_id,
      amount: data.amount,
      currency: "INR",
      name: "Sharp",
      description: "Sharp Lifetime",
      prefill: { email: user.email || "" },
      theme: { color: "#151514" },
      modal: {
        ondismiss: () => {
          btn.disabled = false;
          msg.textContent = "";
        },
      },
      handler: async (r) => {
        msg.textContent = "Confirming payment...";
        const v = await client.functions.invoke("pay", { body: Object.assign({ action: "verify" }, r) });
        if (v.error || !v.data || !v.data.ok) {
          btn.disabled = false;
          msg.textContent =
            "We could not confirm the payment yet. If money left your account, press Restore purchase in a minute.";
          return;
        }
        state.profile.plan = "lifetime";
        state.profile.paid_at = new Date().toISOString();
        saveNow();
        toast("Lifetime unlocked. Thank you.");
        location.hash = "#home";
      },
    });
    rz.on("payment.failed", () => {
      btn.disabled = false;
      msg.textContent = "The payment did not go through. No money was taken. Try again.";
    });
    rz.open();
  } catch (e) {
    btn.disabled = false;
    msg.textContent = "Checkout could not open. Check your connection and try again.";
  }
}
