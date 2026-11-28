#!/usr/bin/env node
// Fails when a Tailwind class in src/ is not written in its canonical v4 form.
// Mirrors the Tailwind IntelliSense `suggestCanonicalClasses` diagnostic, so those
// warnings are caught by `npm run lint` instead of showing up in the editor.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { __unstable__loadDesignSystem } from "tailwindcss";

const SOURCE_DIR = "src";
const SOURCE_EXTENSIONS = /\.(ts|tsx|css)$/;
const LINE_LENGTH_LIMIT = 300;
// Tailwind IntelliSense normalizes px values against the root font size (16px default).
const ROOT_FONT_SIZE = 16;

const require = createRequire(import.meta.url);
const tailwindEntry = require.resolve("tailwindcss");
const tailwindRoot = path.dirname(path.dirname(tailwindEntry));

const designSystem = await __unstable__loadDesignSystem('@import "tailwindcss";', {
  base: tailwindRoot,
  loadStylesheet: async (id, base) => {
    const file = path.resolve(base, id === "tailwindcss" ? "index.css" : id);
    return { path: file, base: path.dirname(file), content: fs.readFileSync(file, "utf8") };
  },
});

function* walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(file);
    else yield file;
  }
}

const cache = new Map();
function canonicalForm(className) {
  if (!cache.has(className)) {
    const printed = designSystem.canonicalizeCandidates([className], { rem: ROOT_FONT_SIZE })[0];
    cache.set(className, printed && printed.trim() !== className ? printed : null);
  }
  return cache.get(className);
}

const LITERAL_PATTERN = /"([^"\n]*)"|'([^'\n]*)'|`([^`]*)`/g;
const problems = [];
let checked = 0;

for (const file of walk(SOURCE_DIR)) {
  if (!SOURCE_EXTENSIONS.test(file)) continue;
  const text = fs.readFileSync(file, "utf8");
  for (const literalMatch of text.matchAll(LITERAL_PATTERN)) {
    const literal = literalMatch[1] ?? literalMatch[2] ?? literalMatch[3] ?? "";
    if (literal.length > LINE_LENGTH_LIMIT) continue;
    for (const tokenMatch of literal.matchAll(/\S+/g)) {
      const token = tokenMatch[0];
      if (!token.includes("-")) continue;
      checked++;
      const suggestion = canonicalForm(token);
      if (!suggestion) continue;
      const offset = literalMatch.index + 1 + tokenMatch.index;
      const line = text.slice(0, offset).split("\n").length;
      problems.push({ file, line, token, suggestion });
    }
  }
}

if (problems.length === 0) {
  console.log(`Tailwind canonical classes: OK (${checked} classes checked)`);
  process.exit(0);
}

for (const { file, line, token, suggestion } of problems) {
  console.log(`${file}:${line}: ${token} -> ${suggestion}`);
}
console.error(
  `\nTailwind canonical classes: ${problems.length} non-canonical class(es) found.` +
    "\nRewrite them with the suggested form (Tailwind CSS v4).",
);
process.exit(1);
