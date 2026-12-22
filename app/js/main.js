/* Starts the app and shows the screen named in the address: #home, #book/phy-11, #read/phy-11-01 ... */
import { books, buildBooks, canOpen, libraryIndex, loadIndex } from "./books.js";
import { ONLINE } from "./config.js";
import { holdCode, takeCode } from "./licence.js";
import { keepOffline, startOffline } from "./offline.js";
import { close as closePlayer, player, stop } from "./player.js";
import { setCourse } from "./shelves.js";
import { saveNow } from "./state.js";
import { initAuth, user } from "./sync.js";
import "./theme.js";
import { goUnlock } from "./ui.js";
import { $ } from "./util.js";
import { accountView } from "./views/account.js";
import { bookView } from "./views/book.js";
import { cardsView, deckView, studyView } from "./views/cards.js";
import { homeView } from "./views/home.js";
import { libraryView } from "./views/library.js";
import { missingView, profileView } from "./views/profile.js";
import { readerView } from "./views/reader.js";
import { settingsView } from "./views/settings.js";
import { signinView } from "./views/signin.js";
import { unlockView } from "./views/unlock.js";

const SCREENS = {
  home: homeView,
  library: libraryView,
  book: bookView,
  read: readerView,
  cards: cardsView,
  deck: deckView,
  study: (deck, chapter) => studyView(deck || "all", chapter),
  profile: profileView,
  settings: settingsView,
  account: accountView,
  unlock: unlockView,
  join: unlockView,
};
const NEEDS_LIBRARY = ["home", "library", "book", "read", "cards", "deck", "study"];
/* Screens that only show data. They are drawn again when sync brings news. */
const REFRESHABLE = ["home", "library", "book", "cards", "deck", "profile", "account"];

const currentRoute = () => (location.hash || "#home").slice(1).split("/");

async function route() {
  closePlayer();
  $("layer").innerHTML = "";
  $("main").onclick = null; // a handler from the screen before
  const [name, ...args] = currentRoute();

  if (ONLINE && !user) {
    if (name === "join" && args[0]) {
      holdCode(args[0]);
    }
    if (name !== "signin") {
      history.replaceState(null, "", "#signin");
    }
    signinView();
    return;
  }
  if (name === "signin") {
    const code = takeCode();
    location.replace(code ? `#join/${encodeURIComponent(code)}` : "#home");
    return;
  }
  if (!libraryIndex && NEEDS_LIBRARY.includes(name)) {
    const asked = location.hash;
    try {
      await loadIndex();
    } catch (e) {
      console.warn("library", e);
      buildBooks(); // uploads still open
    }
    if (location.hash !== asked) {
      return; // another route has started
    }
  }
  (SCREENS[name] || missingView)(...args.map(decodeURIComponent));
  $("main").focus({ preventScroll: true });
  keepOffline();
}

/** Sync finished or the account changed. Never redraws under someone who is reading or typing. */
function refresh() {
  const [name] = currentRoute();
  const busy = $("layer").firstChild || /INPUT|TEXTAREA/.test(document.activeElement.tagName);
  if ((ONLINE && !user) || name === "signin" || (REFRESHABLE.includes(name) && !busy)) {
    const y = window.scrollY;
    Promise.resolve(route()).then(() => window.scrollTo(0, y));
  }
}

document.addEventListener("click", (e) => {
  const chip = e.target.closest("[data-course]");
  if (chip) {
    setCourse(chip.dataset.course);
    return;
  }
  const cover = e.target.closest("[data-book]");
  if (cover) {
    const book = books[cover.dataset.book];
    if (book && !canOpen(book) && !cover.closest(".list")) {
      goUnlock();
    } else {
      location.hash = `#book/${cover.dataset.book}`;
    }
  }
});
window.addEventListener("hashchange", route);
window.addEventListener("pagehide", () => {
  if (player.on) {
    stop();
  }
  saveNow();
});

try {
  await initAuth(refresh);
} catch (e) {
  console.warn("auth", e);
}
await route();
startOffline();
