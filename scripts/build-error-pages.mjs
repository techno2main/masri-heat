import { mkdir, writeFile, readFile } from "node:fs/promises";
import { renderErrorPage, errorCodes } from "../src/lib/error-page.ts";

const output = new URL("../dist/client/", import.meta.url);
await mkdir(new URL("errors/", output), { recursive: true });
for (const code of errorCodes) {
  await writeFile(new URL("errors/" + code + ".html", output), renderErrorPage(code));
}
const shellUrl = new URL("_shell.html", output);
const shell = await readFile(shellUrl, "utf8");
// Only failed application modules trigger this fallback. Images/fonts never redirect the page.
const fallback =
  '<script>function mhModuleFailed(){location.replace("/errors/startup.html"+(navigator.language.startsWith("en")?"#en":"#fr"))}window.addEventListener("error",function(e){var s=e.target;if(s instanceof HTMLScriptElement&&s.type==="module"&&s.src)mhModuleFailed()},true);window.addEventListener("vite:preloadError",function(e){e.preventDefault();mhModuleFailed()});</script>';
if (!shell.includes("</head>")) throw new Error("Missing SPA shell head");
await writeFile(
  shellUrl,
  shell
    .replace("<head>", "<head>" + fallback)
    .replace(
      "</head>",
      '<noscript><meta http-equiv="refresh" content="0;url=/errors/startup.html"></noscript></head>',
    ),
);
