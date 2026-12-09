import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { BEGIN, manifestEntries, readState, slugify, type Profile } from "./scaffold.ts";

// Read-only health check for an adopted repo. Never writes, never touches the network.

export interface DoctorReport {
  dir: string;
  profile: Profile;
  oks: string[];
  warnings: string[];
  errors: string[];
}

function encodingProblem(buf: Buffer, dest: string): string | null {
  if (buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) return `BOM UTF-8 en ${dest}`;
  if ((buf[0] === 0xff && buf[1] === 0xfe) || (buf[0] === 0xfe && buf[1] === 0xff)) return `UTF-16 (BOM) en ${dest}`;
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(buf);
  } catch {
    return `UTF-8 inválido en ${dest}`;
  }
  if (!/\.(cmd|bat)$/i.test(dest) && buf.includes(0x0d)) return `CRLF en ${dest} (usá LF; ver .gitattributes)`;
  return null;
}

export function runDoctor(dirArg: string): DoctorReport {
  const dir = resolve(dirArg);
  const state = readState(dir);
  const profile: Profile = state?.profile ?? "lite";
  const name = state?.projectName ?? basename(dir);
  const r: DoctorReport = { dir, profile, oks: [], warnings: [], errors: [] };
  if (state) r.oks.push(`Perfil ${state.profile} (harness ${state.harnessVersion})`);
  else if (existsSync(join(dir, "AGENTS.md")) && existsSync(join(dir, "docs", "harness")))
    r.warnings.push("Falta .harness/state.json: harness armado a mano, sin adoptar con init");
  else r.errors.push("Falta .harness/state.json: el repo no fue adoptado con harness init");

  const entries = manifestEntries(profile, { name, slug: state?.projectSlug ?? slugify(name) });
  const toCheck = new Set<string>();
  let missingCore = 0;
  for (const e of entries) {
    const p = join(dir, e.dest);
    if (!existsSync(p)) {
      if (e.mode === "seed") r.warnings.push(`Falta ${e.dest} (seed del proyecto)`);
      else {
        r.errors.push(`Falta archivo core ${e.dest}`);
        missingCore++;
      }
      continue;
    }
    toCheck.add(e.dest);
    if (e.mode === "block" && !readFileSync(p, "utf8").includes(BEGIN))
      r.warnings.push(`${e.dest} no tiene bloque harness:core: sync no lo puede actualizar`);
  }
  if (!missingCore) r.oks.push("Archivos core presentes");

  const docsDir = join(dir, "docs", "harness");
  if (existsSync(docsDir))
    for (const f of readdirSync(docsDir)) if (f.endsWith(".md")) toCheck.add(`docs/harness/${f}`);

  let badEncoding = 0;
  for (const dest of toCheck) {
    const problem = encodingProblem(readFileSync(join(dir, dest)), dest);
    if (problem) {
      r.errors.push(problem);
      badEncoding++;
    }
  }
  if (!badEncoding) r.oks.push(`Encoding UTF-8 sin BOM y LF (${toCheck.size} archivos)`);

  const agents = join(dir, "AGENTS.md");
  if (profile === "lite") {
    const txt = existsSync(agents) ? readFileSync(agents, "utf8") : "";
    if (!/^## Gate/m.test(txt) || txt.includes("TODO: comando de gate"))
      r.warnings.push("Gate sin configurar: completá la sección Gate de AGENTS.md");
    else r.oks.push("Gate configurado en AGENTS.md");
  } else {
    const cfgPath = join(dir, "harness.config.json");
    const cfg = existsSync(cfgPath) ? (JSON.parse(readFileSync(cfgPath, "utf8")) as { init?: { command?: string; args?: string[] } }) : {};
    const script = cfg.init?.args?.[0];
    if (!cfg.init?.command) r.warnings.push("Gate sin configurar: init vacío en harness.config.json");
    else if (script && /\.(m?js|sh|ps1)$/.test(script) && !existsSync(join(dir, script)))
      r.warnings.push(`Gate apunta a ${script}, que no existe`);
    else r.oks.push(`Gate configurado: ${cfg.init.command} ${(cfg.init.args ?? []).join(" ")}`);
  }

  for (const e of entries)
    if (e.dest.startsWith(".cursor/agents/") && toCheck.has(e.dest) && /^model:\s*TODO/m.test(readFileSync(join(dir, e.dest), "utf8")))
      r.warnings.push(`${e.dest}: pineá un modelo en "model:"`);

  const ga = join(dir, ".gitattributes");
  if (!existsSync(ga) || !/eol=lf/.test(readFileSync(ga, "utf8")))
    r.warnings.push(".gitattributes sin eol=lf: con core.autocrlf=true git puede meter CRLF");
  const ec = join(dir, ".editorconfig");
  if (!existsSync(ec) || !/end_of_line\s*=\s*lf/.test(readFileSync(ec, "utf8")))
    r.warnings.push(".editorconfig sin end_of_line = lf: en Windows los editores pueden guardar CRLF");

  return r;
}
