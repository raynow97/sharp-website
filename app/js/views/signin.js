/* Sign in with a one-time code by email. New addresses get an account in the same step. */
import { NATIVE, config } from "../config.js";
import { client } from "../sync.js";
import { shell, toast, view } from "../ui.js";
import { $, esc, now, pad2, html } from "../util.js";

// Kept on one line: a line break inside SVG text would show as a gap between the letters.
const WORDMARK = `Sh<tspan fill="var(--focus)">a</tspan>rp`;

let otpEmail = "";
let resendAt = 0;
let resendTimer = null;
const waitSecs = (e) => {
  const m = /after (\d+) second/.exec((e && e.message) || "");
  return m ? +m[1] : 0;
};
const CODE_LENGTH = +config.OTP_LEN || 6; /* must match Supabase > Auth > Email > Email OTP length */
export function signinView(step) {
  shell("", true);
  if (step !== "code") {
    view(
      html`<div class="auth stack-16" style="display:flex;gap:var(--s6)">
        <div class="auth__hero">
          <a href="${NATIVE ? "#home" : "/"}" aria-label="Sharp home page" class="auth__home"
            ><svg viewBox="0 0 120 60" width="180" aria-hidden="true">
              <text
                x="60"
                y="40"
                text-anchor="middle"
                font-family="Geist,Inter,sans-serif"
                font-weight="300"
                font-size="34"
                letter-spacing="-1.5"
                fill="currentColor"
              >
                ${WORDMARK}
              </text>
              <path d="M60 2v8M60 50v8" stroke="currentColor" stroke-width="1" /></svg
          ></a>
        </div>
        <div class="stack-8">
          <h1 class="display">Sign in</h1>
          <p class="sub">
            We will email you a${CODE_LENGTH === 8 || CODE_LENGTH === 11 ? "n" : ""} ${CODE_LENGTH}-digit
            code. No password.
          </p>
        </div>
        <form id="ef" class="stack-12">
          <div class="field">
            <label class="label" for="em">Email</label
            ><input
              id="em"
              type="email"
              autocomplete="email"
              inputmode="email"
              required
              value="${esc(otpEmail)}"
              placeholder="you@gmail.com"
            />
          </div>
          <p class="err" id="eerr" role="alert"></p>
          <button class="btn btn--primary btn--block btn--lg" id="esend">Send code</button>
        </form>
        <p class="sub sub--sm">New here? The same step creates your account.</p>
      </div>`,
      "view--narrow",
    );
    $("ef").onsubmit = async (e) => {
      e.preventDefault();
      const v = $("em").value.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
        $("eerr").textContent = "Enter a valid email.";
        return;
      }
      if (config.REVIEW_EMAIL && v === config.REVIEW_EMAIL.toLowerCase()) {
        /* app store review account: password sign-in, since reviewers cannot read our emails */
        const pw = $("pw");
        if (!pw) {
          $("em")
            .closest(".field")
            .insertAdjacentHTML(
              "afterend",
              html`<div class="field">
                <label class="label" for="pw">Password</label
                ><input id="pw" type="password" autocomplete="current-password" />
              </div>`,
            );
          $("pw").focus();
          return;
        }
        $("esend").disabled = true;
        const { error } = await client.auth.signInWithPassword({ email: v, password: pw.value });
        $("esend").disabled = false;
        if (error) {
          $("eerr").textContent = "Wrong password.";
          return;
        }
        /* the router moves on when Supabase reports the sign-in */
        return;
      }
      $("esend").disabled = true;
      $("eerr").textContent = "";
      const { error } = await client.auth.signInWithOtp({ email: v, options: { shouldCreateUser: true } });
      $("esend").disabled = false;
      if (error) {
        if (/email_domain_not_allowed/.test(error.message)) {
          $("eerr").textContent = "Temporary email addresses do not work here. Use your regular email.";
          return;
        }
        const w = waitSecs(error);
        if (w && error.code === "over_email_send_rate_limit") {
          otpEmail = v;
          resendAt = now() + w * 1000;
          signinView("code");
          toast("A code was sent a moment ago. Use that one.");
          return;
        }
        $("eerr").textContent = w
          ? `Too many tries. Wait ${w} seconds, then try again.`
          : error.status === 429
            ? "Too many tries. Wait a few minutes, then try again."
            : "Could not send the code. Check the email and try again.";
        return;
      }
      otpEmail = v;
      resendAt = now() + 60000;
      signinView("code");
    };
    return;
  }
  view(
    html`<div class="auth stack-16" style="display:flex;gap:var(--s6)">
      <div class="stack-8">
        <h1 class="display">Enter the code</h1>
        <p class="sub">Sent to ${esc(otpEmail)}</p>
      </div>
      <div class="otp" id="otp" style="--n:${CODE_LENGTH}">
        ${Array.from({ length: CODE_LENGTH }, (_, k) => k)
          .map((k) => html`<span class="otp__box" data-k="${k}"></span>`)
          .join("")}<input
          id="code"
          inputmode="numeric"
          autocomplete="one-time-code"
          maxlength="${CODE_LENGTH}"
          aria-label="${CODE_LENGTH}-digit code"
        />
      </div>
      <p class="err" id="cerr" role="alert"></p>
      <button class="btn btn--primary btn--block btn--lg" id="cgo" disabled>Verify code</button>
      <div class="meta">
        <button class="textlink textlink--quiet" id="resend" disabled>Resend</button
        ><button class="textlink" id="diff">Use a different email</button>
      </div>
    </div>`,
    "view--narrow",
  );
  const inp = $("code");
  const boxes = [...document.querySelectorAll(".otp__box")];
  const paint = () => {
    const v = inp.value;
    boxes.forEach((b, k) => {
      b.textContent = v[k] || "";
      b.classList.toggle("is-filled", !!v[k]);
      b.classList.toggle(
        "is-active",
        k === Math.min(v.length, CODE_LENGTH - 1) && document.activeElement === inp,
      );
    });
    $("cgo").disabled = v.length !== CODE_LENGTH;
  };
  let busy = false;
  const go = async () => {
    if (busy || inp.value.length !== CODE_LENGTH) {
      return;
    }
    busy = true;
    $("cgo").disabled = true;
    $("cerr").textContent = "";
    const { error } = await client.auth.verifyOtp({ email: otpEmail, token: inp.value, type: "email" });
    busy = false;
    if (error) {
      $("cerr").textContent =
        error.status === 429
          ? "Too many tries. Wait a few minutes, then try again."
          : "That code did not work. Check it, or ask for a new one.";
      inp.value = "";
      paint();
      inp.focus();
      return;
    }
    /* the router moves on when Supabase reports the sign-in */
  };
  inp.addEventListener("input", () => {
    inp.value = inp.value.replace(/\D/g, "").slice(0, CODE_LENGTH);
    paint();
    if (inp.value.length === CODE_LENGTH) {
      go();
    }
  });
  inp.addEventListener("focus", paint);
  inp.addEventListener("blur", paint);
  $("otp").onclick = () => inp.focus();
  $("cgo").onclick = go;
  $("diff").onclick = () => signinView();
  const tick = () => {
    const r = $("resend");
    if (!r) {
      return clearInterval(resendTimer);
    }
    const s = Math.ceil((resendAt - now()) / 1000);
    r.disabled = s > 0;
    r.textContent = s > 0 ? `Resend in ${Math.floor(s / 60)}:${pad2(s % 60)}` : "Resend code";
  };
  clearInterval(resendTimer);
  resendTimer = setInterval(tick, 1000);
  tick();
  $("resend").onclick = async () => {
    const { error } = await client.auth.signInWithOtp({
      email: otpEmail,
      options: { shouldCreateUser: true },
    });
    const w = error && waitSecs(error);
    if (error && !w) {
      $("cerr").textContent = "Could not send a new code. Try again in a few minutes.";
      return;
    }
    resendAt = now() + (w ? w * 1000 : 60000);
    tick();
    if (!error) {
      toast("New code sent");
    }
  };
  inp.focus();
}
