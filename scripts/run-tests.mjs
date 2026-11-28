import { spawn } from "node:child_process";
import { realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// The workspace can be opened through a Windows junction (MyWebsites -> Other Sites).
// Vitest resolves module ids to the real path, so it must run from the real project root
// or every project file is treated as an external /@fs/ module.
const projectRoot = realpathSync(path.join(path.dirname(fileURLToPath(import.meta.url)), ".."));
const vitestBin = path.join(projectRoot, "node_modules", "vitest", "vitest.mjs");

const watch = process.argv.includes("--watch");
const args = [vitestBin, ...(watch ? [] : ["run"]), ...process.argv.slice(2)];

const child = spawn(process.execPath, args, { cwd: projectRoot, stdio: "inherit" });

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 1);
});
