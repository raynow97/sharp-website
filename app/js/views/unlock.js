import { NATIVE, config, sitePage } from "../config.js";
import { icon } from "../icons.js";
import { redeemCode } from "../licence.js";
import { buy } from "../payments.js";
import { longDate, planNow } from "../plan.js";
import { shell, toast, view } from "../ui.js";
import { $, esc, html } from "../util.js";

const rupees = (n) => `₹${n.toLocaleString("en-IN")}`;

/** The paywall. `code` comes from an institute's join link (#join/CODE). */
export function unlockView(code = "") {
  if (NATIVE) {
    location.hash = "#account";
    return;
  }
  shell("", true);
  const { pro, until, renewable } = planNow();
  const paid = pro && !renewable;
  view(
    html`<div class="topbar">
        <a href="#home" class="wordmark" aria-label="Sharp home" style="font-size:22px;letter-spacing:-.04em"
          >Sh<span style="color:var(--focus)">a</span>rp</a
        ><a class="textlink textlink--quiet" href="#home">Not now</a>
      </div>
      <div class="paywrap">
        <div class="stack-16">
          <span class="label">One payment. One full year.</span>
          <h1 class="display display--xl">Every book, every device.</h1>
          <p class="sub" style="font-size:16px;max-width:30em">
            Read all the Sharp notes, add your own PDFs and EPUBs, keep your streak and make unlimited
            flashcards. Sign in on the web, iPhone or Android with the same email.
          </p>
          ${
            paid
              ? ""
              : html`<form class="card stack-12 code" id="codeform">
                    <label class="label" for="code">Have a code from your institute?</label>
                    <div class="code__row">
                      <input
                        id="code"
                        class="field__in"
                        type="text"
                        maxlength="20"
                        autocapitalize="characters"
                        autocomplete="off"
                        spellcheck="false"
                        placeholder="ABCD-EFGH-JK"
                        value="${esc(code)}"
                        required
                      />
                      <button class="btn btn--primary">Use code</button>
                    </div>
                    <p class="err" id="codemsg" role="alert"></p>
                  </form>
                  <p class="sub sub--sm">
                    Teaching a batch? Write to ${esc(config.CONTACT || "")} for one code for everyone.
                  </p>`
          }
        </div>
        <div class="card crop pay">
          <div class="pay__top">
            <span class="tile">S<i>.</i></span
            ><span class="label">Launch price</span>
          </div>
          <div class="stack-4 center" style="display:flex;flex-direction:column">
            <span class="sub">Sharp Pro, 1 year</span>
            <div class="pay__price">
              <span class="num num--xl">${rupees(config.PRICE || 999)}</span
              ><s class="pay__mrp">${rupees(config.MRP || 1499)}</s>
            </div>
          </div>
          <div class="card card--inset rows">
            <div class="row">
              <span class="row__k">Access</span><span class="row__v">All books and uploads</span>
            </div>
            <div class="row">
              <span class="row__k">Devices</span><span class="row__v">Web, iOS, Android</span>
            </div>
            <div class="row">
              <span class="row__k">Billing</span><span class="row__v">Once, no auto-renewal</span>
            </div>
            <div class="row">
              <span class="row__k">Pay with</span><span class="row__v">UPI, cards, netbanking</span>
            </div>
          </div>
          ${
            paid
              ? html`<p class="btn btn--ghost btn--block btn--lg">
                  ${icon("check")}Pro is active${until ? ` until ${longDate(until)}` : ""}
                </p>`
              : config.RAZORPAY_KEY_ID
                ? html`<button class="btn btn--primary btn--block btn--lg" id="buy">
                    Pay ${rupees(config.PRICE || 999)}
                  </button>`
                : html`<button class="btn btn--primary btn--block btn--lg" disabled>
                    Payments open soon
                  </button>`
          }
          ${
            pro && renewable
              ? html`<p class="sub sub--sm" style="text-align:center">
                  Your new year starts on ${longDate(until)}, when this one ends.
                </p>`
              : ""
          }
          <p class="sub sub--sm center" id="bmsg" role="status" style="text-align:center">
            Secure checkout by Razorpay.
          </p>
          <p class="sub sub--sm" style="text-align:center">
            <a class="textlink textlink--quiet" href="${sitePage("terms")}" target="_blank" rel="noopener"
              >Terms and refunds</a
            >
          </p>
        </div>
      </div>`,
  );
  const b = $("buy");
  if (b) {
    b.onclick = () => buy(b, $("bmsg"));
  }
  const form = $("codeform");
  if (form) {
    form.onsubmit = async (e) => {
      e.preventDefault();
      const button = form.querySelector("button");
      button.disabled = true;
      const { error, name } = await redeemCode($("code").value);
      button.disabled = false;
      if (error) {
        $("codemsg").textContent = error;
        return;
      }
      toast(`Pro is on, from ${name}`);
      location.hash = "#home";
    };
  }
}
