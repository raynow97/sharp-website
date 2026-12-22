/* Further reading: CC BY copies of OpenStax books, read live from Pressbooks and stripped to plain text. */
import { getJson } from "./dom.js";

/** Fetches one OpenStax section. `e` is its entry in library/index.json. */
export async function openstaxChapter(e) {
  const b = e && OPENSTAX_BOOKS[e.b];
  if (!b || !/^\d+$/.test(String(e.p))) {
    throw new Error("os");
  }
  const c = await getJson(`${b.u}/wp-json/pressbooks/v2/chapters/${e.p}`);
  const x = cleanOpenstax((c && c.content && c.content.rendered) || "");
  if (x.split(" ").length < 100) {
    throw new Error("empty");
  }
  return {
    t: e.t,
    x,
    a: `From ${b.n} by OpenStax, Rice University (${b.y}), CC BY 4.0. Free at ${
      b.o
    }. Adapted by Sharp: figures, equations, tables and exercises removed.`,
    l: String(c.link || ""),
  };
}
const OPENSTAX_BOOKS = {
  up1: {
    u: "https://pressbooks.online.ucf.edu/osuniversityphysics",
    n: "University Physics Volume 1",
    y: 2016,
    o: "openstax.org/details/books/university-physics-volume-1",
  },
  up2: {
    u: "https://pressbooks.online.ucf.edu/osuniversityphysics2",
    n: "University Physics Volume 2",
    y: 2016,
    o: "cnx.org/contents/7a0f9770-1c44-4acd-9920-1cd9a99f2a1e@16.7",
  },
  che: {
    u: "https://pressbooks.openedmb.ca/chemistry2e2019",
    n: "Chemistry 2e",
    y: 2019,
    o: "openstax.org/details/books/chemistry-2e",
  },
  bio: {
    u: "https://bccampusbiology.pressbooks.tru.ca",
    n: "Biology 2e",
    y: 2018,
    o: "cnx.org/contents/8d50a0af-948b-4204-a71d-4826cba765b8@14.24",
  },
};
function cleanOpenstax(html) {
  const d = new DOMParser().parseFromString(html, "text/html");
  d.querySelectorAll(
    "figure,.bc-figure,.wp-caption,table,math,script,style,.textbox,.interactive,.summary,.multiple-choice,.critical-thinking,.free-response,.review-questions,.exercises,.problems,.conceptual-questions,.key-equations,.glossary,img,sup,sub,.footnote,.MathJax,mjx-container",
  ).forEach((e) => e.remove());
  const out = [];
  d.querySelectorAll("h2,h3,h4,p,li").forEach((el) => {
    if (el.tagName !== "LI" && el.closest("li")) {
      return;
    }
    let t = el.textContent.replace(/\s+/g, " ");
    t = t
      .replace(/\((?:see |as shown in |as in )?(?:Figure|Table|Example|Equation)[^)]*\)/g, "")
      .replace(/\s+([,.;:])/g, "$1")
      .trim();
    const h = /^H/.test(el.tagName);
    if (!h && t.split(" ").length < 4) {
      return;
    }
    if (/[=<>^\\]|\b[a-z]\s*\/\s*[a-z]\b/.test(t)) {
      return;
    }
    if (h) {
      if (
        /^(learning objectives|check your understanding|example|strategy|solution|significance|link to learning|interactive)/i.test(
          t,
        )
      ) {
        return;
      }
      t = `${t.replace(/\.$/, "")}.`;
    } else {
      t = (t.match(/[^.!?]+[.!?]+["”')]*|[^.!?]+$/g) || [t])
        .filter((x) => !/\b(Figure|Table|Example)\b/.test(x))
        .join(" ")
        .trim();
    }
    if (t) {
      out.push(t);
    }
  });
  let w = 0;
  const keep = [];
  for (const t of out) {
    const n = t.split(" ").length;
    if (w + n > 2500 && w > 400) {
      break;
    }
    keep.push(t);
    w += n;
  }
  return keep
    .join(" ")
    .replace(/\u2014/g, ", ")
    .replace(/\u2013/g, " to ")
    .replace(/\s+/g, " ")
    .trim();
}
