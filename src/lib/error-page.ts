import { translate, type Language } from "../i18n/languages.ts";

export const errorCodes = [
  400,
  401,
  403,
  404,
  405,
  408,
  410,
  413,
  429,
  500,
  502,
  503,
  504,
  "offline",
  "startup",
] as const;
export type PageError = (typeof errorCodes)[number];

export function pageCode(status: number): PageError {
  return errorCodes.find((code) => code === status) ?? 500;
}

// Every value interpolated here comes from the fixed catalogue and project translations.
export function errorCard(code: PageError, lang: Language) {
  const word = (key: string) => escapeHtml(translate(lang, key));
  const retry = typeof code !== "number" || code >= 500 || code === 408 || code === 429;
  const action =
    code === 401
      ? '<a href="/login">' + word("errorPage.login") + "</a>"
      : retry && code !== "startup"
        ? '<a href="">' + word("errorPage.retry") + "</a>"
        : "";
  return (
    '<main class="mh-fault" lang="' +
    lang +
    '"><article><header><span aria-hidden="true">☥</span> MASRI HEAT</header>' +
    (typeof code === "number" ? "<small>HTTP " + code + "</small>" : "") +
    "<h1>" +
    word(`errorPage.${code}.title`) +
    "</h1><p>" +
    word(`errorPage.${code}.text`) +
    "</p><nav>" +
    action +
    '<a href="/">' +
    word("errorPage.home") +
    "</a></nav></article></main>"
  );
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character] ?? character;
  });
}

export const errorStyle = `
.mh-fault{box-sizing:border-box;min-height:100vh;min-height:100svh;display:grid;place-items:center;padding:clamp(1rem,5vw,4rem);color:#fff3d4;font:1rem/1.6 system-ui,sans-serif}
.mh-fault{background:linear-gradient(90deg,#130e09ee,#130e0999),url('/demo/temple-hero.jpg') center/cover,#17100a}
.mh-fault article{box-sizing:border-box;width:min(100%,36rem);padding:clamp(1.3rem,5vw,3rem);background:#19120df5;border:1px solid #876738;border-top:4px double #ddb469}
.mh-fault header,.mh-fault small{color:#efc978;letter-spacing:.15em}.mh-fault header{font:bold 1rem Georgia,serif;margin-bottom:2rem}.mh-fault header span{font-size:1.75rem;vertical-align:middle}
.mh-fault h1{font:500 clamp(2rem,6vw,3rem)/1.12 Georgia,serif;margin:.6rem 0}.mh-fault p{margin:1rem 0 1.75rem;color:#e3d5bd}.mh-fault nav{display:flex;flex-wrap:wrap;gap:.75rem}
.mh-fault a{display:inline-grid;align-items:center;min-height:44px;padding:0 1rem;border:1px solid #9c7844;border-radius:.4rem;color:#ffe8b6;text-decoration:none}.mh-fault a:first-child{background:#e8bc69;color:#241708}.mh-fault a:focus-visible,.mh-lang:focus-visible{outline:3px solid #fff;outline-offset:3px}
`;

export function renderErrorPage(code: PageError = 500) {
  const frenchTitle = escapeHtml(translate("fr", `errorPage.${code}.title`));
  return (
    '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>MASRI HEAT · ' +
    frenchTitle +
    "</title><style>body{margin:0;background:#17100a}" +
    errorStyle +
    '.mh-lang{position:absolute;top:.5rem;right:.8rem;background:#19120d;color:#ffe8b6;padding:.5rem}#en{display:none}#en:target{display:block}#en:target~#fr{display:none}</style></head><body><div id="en" lang="en"><a class="mh-lang" href="#fr" lang="fr">Français</a>' +
    errorCard(code, "en") +
    '</div><div id="fr"><a class="mh-lang" href="#en" lang="en">English</a>' +
    errorCard(code, "fr") +
    "</div></body></html>"
  );
}
