import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const cache = new Map();
const imageNames = {
  templeHero: "temple-hero.jpg",
  elleneStage: "ellene-stage.jpg",
  sanctuary: "sanctuary.jpg",
  anubis: "art-anubis.jpg",
  queen: "art-queen.jpg",
  pyramidCity: "art-pyramid-city.jpg",
  scarab: "art-scarab.jpg",
  eventLive: "event-live.jpg",
  merch: "shop-merch.jpg",
};
const imageModule = {
  IMG: Object.fromEntries(
    Object.entries(imageNames).map(([name, file]) => [name, `/demo/${file}`]),
  ),
};

function modulePath(base) {
  for (const candidate of [base, `${base}.ts`, resolve(base, "index.ts")]) {
    try {
      readFileSync(candidate);
      return candidate;
    } catch {
      // Try the next supported TypeScript module path.
    }
  }
  throw new Error(`Could not resolve mock module: ${base}`);
}

function loadModule(filename) {
  const absolute = resolve(filename);
  if (cache.has(absolute)) return cache.get(absolute).exports;
  const source = readFileSync(absolute, "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: false,
    },
    reportDiagnostics: true,
  });
  const errors = (compiled.diagnostics ?? []).filter(
    (item) => item.category === ts.DiagnosticCategory.Error,
  );
  if (errors.length) {
    throw new Error(
      ts.formatDiagnostics(errors, {
        getCanonicalFileName: (file) => file,
        getCurrentDirectory: () => process.cwd(),
        getNewLine: () => "\n",
      }),
    );
  }

  const module = { exports: {} };
  cache.set(absolute, module);
  const requireMock = (specifier) => {
    if (specifier.endsWith("/images") || specifier === "./images") return imageModule;
    return loadModule(modulePath(resolve(dirname(absolute), specifier)));
  };
  new Function("exports", "module", "require", compiled.outputText)(
    module.exports,
    module,
    requireMock,
  );
  return module.exports;
}

const mock = loadModule(resolve(root, "src/data/mock.ts"));
const requiredExports = [
  "MEMBERS",
  "POSTS",
  "ANNOUNCEMENTS",
  "EVENTS",
  "POLLS",
  "NOTIFICATIONS",
  "GALLERY",
  "PREMIUM",
  "PRODUCTS",
  "NEWSLETTERS",
  "INITIAL_NEWSLETTER_SUBSCRIBERS",
];
for (const name of requiredExports) {
  if (!Array.isArray(mock[name])) throw new Error(`Expected ${name} to be an array export.`);
}

process.stdout.write(
  JSON.stringify(Object.fromEntries(requiredExports.map((key) => [key, mock[key]])), null, 2),
);
