import { NATIVE, ONLINE, UPGRADE_HINT, sitePage } from "../config.js";
import { icon } from "../icons.js";
import { state } from "../state.js";
import { client, deleteAccount, pull, signOut } from "../sync.js";
import { confirmBox, shell, toast, view } from "../ui.js";
import { forgetUploads } from "../uploads.js";
import { $, esc, html } from "../util.js";

export function accountView() {
  shell("profile");
  const { plan, licence } = state.profile;
  const paid = plan === "lifetime";
  view(
    html`<div class="topbar topbar--nav">
        <a class="iconbtn" href="#profile" aria-label="Back">${icon("back")}</a
        ><span class="label">Account</span><span class="iconbtn-spacer"></span>
      </div>
      <h1 class="display">Account</h1>
      ${
        ONLINE
          ? html`<div class="card rows">
                <div class="row">
                  <span class="row__k">Email</span><span class="row__v">${esc(state.profile.email)}</span>
                </div>
                <div class="row">
                  <span class="row__k">Plan</span
                  ><span class="row__v"
                    >${paid ? html`Lifetime <span class="tag">${licence ? "Institute" : "Paid"}</span>` : "Free"}</span
                  >
                </div>
                ${
                  licence
                    ? html`<div class="row">
                        <span class="row__k">Given by</span><span class="row__v">${esc(licence)}</span>
                      </div>`
                    : ""
                }
                ${
                  paid && state.profile.paid_at && !licence
                    ? html`<div class="row">
                        <span class="row__k">Purchased</span
                        ><span class="row__v"
                          >${esc(
                            new Date(state.profile.paid_at).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            }),
                          )}</span
                        >
                      </div>`
                    : ""
                }
              </div>
              ${
                !paid && !NATIVE
                  ? html`<a class="btn btn--primary btn--block" href="#unlock">Unlock lifetime</a>`
                  : ""
              }${!paid && UPGRADE_HINT ? html`<p class="sub">${UPGRADE_HINT}</p>` : ""}${
                NATIVE
                  ? ""
                  : html`<button class="btn btn--ghost btn--block" id="restore">
                      ${icon("restore")}Restore purchase
                    </button>`
              }<button class="btn btn--ghost btn--block" id="signout">${icon("out")}Sign out</button>
              <div class="danger">
                <button class="textlink textlink--quiet" id="del">Delete account</button>
                <p class="sub sub--sm">Permanent. Removes your profile, progress, flashcards and files.</p>
                <a
                  class="textlink textlink--quiet"
                  href="${sitePage("privacy")}"
                  target="_blank"
                  rel="noopener"
                  >Privacy policy</a
                >
                <a class="textlink textlink--quiet" href="${sitePage("terms")}" target="_blank" rel="noopener"
                  >Terms and refunds</a
                >
              </div>`
          : html`<div class="banner">
              <span>Accounts are not switched on yet. Everything is saved on this device.</span>
            </div>`
      }`,
    "view--narrow",
  );
  if (!ONLINE) {
    return;
  }
  const restore = $("restore") || {}; // the phone apps sell nothing, so they have nothing to restore
  restore.onclick = async () => {
    try {
      await client.functions.invoke("pay", { body: { action: "restore" } });
    } catch (e) {
      console.warn("restore", e);
    }
    await pull();
    toast(
      state.profile.plan === "lifetime"
        ? "Lifetime is active"
        : `No purchase found for ${state.profile.email}`,
    );
    accountView();
  };
  $("signout").onclick = async () => {
    await signOut();
    location.hash = "#signin";
  };
  $("del").onclick = () =>
    confirmBox(
      "Delete your account?",
      "This removes your profile, reading progress and flashcards on every device, and the files you added on this one.",
      "Delete account",
      async () => {
        const files = state.uploads.map((u) => u.id);
        if (await deleteAccount()) {
          await forgetUploads(files);
          location.hash = "#signin";
          toast("Account deleted");
        } else {
          toast("Could not delete. Try again.");
        }
      },
    );
}
