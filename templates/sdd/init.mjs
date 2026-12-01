#!/usr/bin/env node
// init.mjs — gate del proyecto (perfil sdd). Solo necesita Node: ni bash ni python3.
//
// El harness lo corre en `harness validate` y antes de marcar una feature `done`.
// Si sale con código distinto de 0, la sesión no avanza.
//
// PERSONALIZÁ las secciones 1 (toolchain) y 4 (tests).

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const c = { red: "\x1b[31m", green: "\x1b[32m", yellow: "\x1b[33m", reset: "\x1b[0m" };
const ok = (s) => console.log(`${c.green}[OK]${c.reset}    ${s}`);
const warn = (s) => console.log(`${c.yellow}[WARN]${c.reset}  ${s}`);
const fail = (s) => console.log(`${c.red}[FAIL]${c.reset}  ${s}`);
let exitCode = 0;

// shell: true para que los shims .cmd de Windows (pnpm, npm) resuelvan.
function sh(cmd, args) {
  return spawnSync([cmd, ...args].join(" "), { stdio: "inherit", shell: true }).status === 0;
}

console.log("── 1. Toolchain ───────────────────────────────────");
// PERSONALIZÁ: verificá la toolchain del proyecto. Ejemplos:
//   if (!sh("pnpm", ["--version"])) { fail("pnpm no instalado"); process.exit(1); }
//   if (!sh("cargo", ["--version"])) { fail("cargo no instalado"); process.exit(1); }
ok(`node ${process.version}`);

console.log("\n── 2. Archivos base del harness ───────────────────");
for (const f of ["AGENTS.md", "feature_list.json", "progress/current.md", "CHECKPOINTS.md"]) {
  if (existsSync(f)) ok(`Existe ${f}`);
  else {
    fail(`Falta archivo base: ${f}`);
    exitCode = 1;
  }
}

console.log("\n── 3. feature_list.json y specs ───────────────────");
try {
  const data = JSON.parse(readFileSync("feature_list.json", "utf8"));
  const valid = new Set(["pending", "spec_ready", "in_progress", "done", "blocked"]);
  const needsSpec = new Set(["spec_ready", "in_progress", "done"]);
  const errors = [];
  const inProgress = data.features.filter((f) => f.status === "in_progress");
  if (inProgress.length > 1) errors.push(`${inProgress.length} features en in_progress (máximo 1)`);
  for (const f of data.features) {
    if (!valid.has(f.status)) errors.push(`Estado inválido en feature ${f.id}: ${f.status}`);
    if (f.sdd && needsSpec.has(f.status)) {
      for (const name of ["requirements.md", "design.md", "tasks.md"]) {
        const p = join("specs", f.name, name);
        if (!existsSync(p)) errors.push(`feature ${f.id} (${f.name}) en ${f.status} sin ${p}`);
      }
    }
  }
  if (errors.length) {
    for (const e of errors) fail(e);
    exitCode = 1;
  } else {
    ok(`feature_list.json válido (${data.features.length} features)`);
    ok("Specs presentes para las features sdd que no están en pending");
  }
} catch (e) {
  fail(`feature_list.json inválido: ${e.message}`);
  exitCode = 1;
}

console.log("\n── 4. Tests ───────────────────────────────────────");
// PERSONALIZÁ: corré el comando de tests del proyecto. Ejemplos:
//   if (sh("pnpm", ["test", "--silent"])) ok("Tests en verde"); else { fail("Tests rotos"); exitCode = 1; }
//   if (sh("cargo", ["test", "-q"])) ok("Tests en verde"); else { fail("Tests rotos"); exitCode = 1; }
warn("Sección 4: agregá el comando de tests en init.mjs");

console.log("\n── 5. Resumen ─────────────────────────────────────");
if (exitCode === 0) ok("Entorno listo. Podés empezar.");
else fail("Entorno NO listo. Resolvé los errores antes de avanzar.");
process.exit(exitCode);
