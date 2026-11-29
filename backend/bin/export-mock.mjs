import { readFile } from "node:fs/promises";
import ts from "typescript";

const projectRoot = new URL("../../", import.meta.url);
const mockUrl = new URL("src/data/mock.ts", projectRoot);
let source = await readFile(mockUrl, "utf8");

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
const imageImport = /import\s*\{\s*IMG\s*\}\s*from\s*["']\.\/images["'];/;
if (!imageImport.test(source)) {
  throw new Error("The expected IMG import was not found in src/data/mock.ts.");
}
const imageObject = `const IMG = { ${Object.entries(imageNames)
  .map(([name, file]) => `${name}: ${JSON.stringify(`/demo/${file}`)}`)
  .join(", ")} };`;
source = source.replace(imageImport, imageObject);

const typeImport = /import\s+type\s+\{[\s\S]*?\}\s*from\s*["']\.\/types["'];/;
if (!typeImport.test(source)) {
  throw new Error("The expected type-only import was not found in src/data/mock.ts.");
}
source = source.replace(typeImport, "");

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
if (errors.length > 0) {
  throw new Error(
    ts.formatDiagnostics(errors, {
      getCanonicalFileName: (fileName) => fileName,
      getCurrentDirectory: () => process.cwd(),
      getNewLine: () => "\n",
    }),
  );
}

const module = { exports: {} };
const execute = new Function("exports", "module", "require", compiled.outputText);
execute(module.exports, module, () => {
  throw new Error("Unexpected runtime import in src/data/mock.ts.");
});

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
for (const key of requiredExports) {
  if (!Array.isArray(module.exports[key])) {
    throw new Error(`Expected ${key} to be an array export in src/data/mock.ts.`);
  }
}

process.stdout.write(
  JSON.stringify(
    Object.fromEntries(requiredExports.map((key) => [key, module.exports[key]])),
    null,
    2,
  ),
);
