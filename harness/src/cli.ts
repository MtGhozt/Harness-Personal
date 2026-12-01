import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import {
  PATHS,
  KNOWN_AGENTS,
  REPO,
  ok,
  warn,
  fail,
  info,
  die,
  type FeatureStatus,
  type Category,
  type Confidence,
  type KStatus,
} from "./config.ts";
import {
  readFeatures,
  writeFeatures,
  findFeature,
  checkInvariants,
  decideNext,
} from "./state.ts";
import { readSpec } from "./specs.ts";
import { runInit } from "./init.ts";
import { recordApproval, hasApproval } from "./approve.ts";
import { writeReview } from "./checkpoints.ts";
import {
  parseEntries,
  promoteEntry,
  supersedeEntry,
  collectAll,
  filterEntries,
} from "./knowledge.ts";
import { buildContext } from "./context.ts";
import { runLearn } from "./learn.ts";
import { initProject, syncCore, PROFILES, type Action, type PlanItem, type Profile } from "./scaffold.ts";
import { runDoctor } from "./doctor.ts";

const HELP = `harness — core compartido + perfiles lite (TDD) y sdd (control-plane SDD)

Adopción (cualquier perfil):
  init <dir> [--profile lite|sdd] [--name <n>] [--dry-run]
                                      Copia core + perfil (default lite); nunca pisa archivos existentes
  sync <dir> --core-only [--write] [--force]
                                      Actualiza solo lo core; dry-run salvo --write; backup en .harness/backup/
  doctor [dir]                        Chequeo de solo lectura: archivos core, encoding, gate

Perfil sdd:
  status [--json]                     Estado del workflow y violaciones de invariantes
  next [--json]                       Próxima transición según la tabla del leader
  promote <name> <state>              Transición de estado (con guardas)
  approve <name>                      Marca de aprobación humana (puerta)
  validate [--feature <n>]            Ejecuta el init del proyecto + chequeos SDD
  tasks <name> [complete <Tn>]        Checklist de tasks; marca [x]
  review <name>                       Genera progress/review_<name>.md
  context <agent> [--feature <n>]     Bundle de contexto (escribe progress/context_<agent>.md)
  learn --category <cat> ... "<body>" Persiste conocimiento (siempre UNVALIDATED)
  learn validate <id> [--by who]      Promueve a TRUSTED
  learn supersede <id> [--by id2]     Marca obsoleto (UNVALIDATED o TRUSTED)
  learn list [--status --category --agent --confidence]
  learn query --agent <x> [--tag t] [--feature f]

Categorías de learn: global | domain | architecture | failure | agent:<name>? usa --category agent --agent <name> | task:<feat>? usa --category task --feature <feat>
Flags de calidad: --reusable --relevant --non-obvious (ausentes => confidence:low)
Scope failure: el body debe seguir failure → cause → resolution/prevention
`;

function printFeatures(): void {
  const data = readFeatures();
  info("Features:");
  for (const f of data.features) {
    info(`  #${f.id} ${f.name} [${f.status}]${f.sdd ? " sdd" : ""}`);
  }
  const errors = checkInvariants(data);
  if (errors.length) {
    for (const e of errors) fail(e);
  } else {
    ok("Invariantes de estado OK");
  }
}

function printNext(): void {
  const data = readFeatures();
  const a = decideNext(data);
  const map: Record<string, string> = {
    spec_author: `spec_author debe redactar specs/<feature>/ para "${a.kind === "spec_author" ? a.feature : ""}"`,
    await_approval: `Feature "${a.kind === "await_approval" ? a.feature : ""}" en spec_ready: ESPERANDO aprobación humana (harness approve)`,
    implementer: `implementer debe implementar "${a.kind === "implementer" ? a.feature : ""}"`,
    reviewer: `reviewer debe revisar "${a.kind === "reviewer" ? a.feature : ""}"`,
    idle: "Sin acción pendiente (todo done / bloqueado)",
  };
  info(map[a.kind]);
}

function runPromote(name: string, state: FeatureStatus): void {
  const data = readFeatures();
  const f = findFeature(data, name);
  if (!f) die(`Feature ${name} no existe`);
  if (state === "spec_ready") {
    const spec = readSpec(name);
    if (!spec.exists) die(`No se puede promotion a spec_ready: faltan specs en specs/${name}/`);
  }
  if (state === "in_progress") {
    if (f.status !== "spec_ready") die(`in_progress requiere estado spec_ready (actual: ${f.status})`);
    if (!hasApproval(name)) die(`in_progress requiere aprobación humana: ejecuta "harness approve ${name}"`);
  }
  if (state === "done") {
    const spec = readSpec(name);
    if (!spec.allTasksDone) die(`done requiere todas las tasks [x] en specs/${name}/tasks.md`);
    const reviewPath = resolve(PATHS.progressDir, `review_${name}.md`);
    if (!existsSync(reviewPath)) die(`done requiere progress/review_${name}.md (reviewer)`);
    const reviewTxt = readFileSync(reviewPath, "utf8");
    if (!/APPROVED/.test(reviewTxt)) die(`done requiere veredicto APPROVED en review_${name}.md`);
    const init = runInit();
    if (!init.ok) die(`done requiere init del proyecto en verde.\n${init.output}`);
  }
  f.status = state;
  writeFeatures(data);
  ok(`Feature ${name} → ${state}`);
}

function markTask(name: string, tn: string): void {
  const spec = readSpec(name);
  if (!existsSync(spec.tasksPath)) die(`No existe specs/${name}/tasks.md`);
  let txt = readFileSync(spec.tasksPath, "utf8");
  const re = new RegExp(`- \\[ \\] (${tn}\\b)`);
  if (!re.test(txt)) die(`Task ${tn} no encontrada o ya completada en specs/${name}/tasks.md`);
  txt = txt.replace(re, `- [x] $1`);
  writeFileSync(spec.tasksPath, txt, "utf8");
  ok(`Task ${tn} marcada [x] en specs/${name}/tasks.md`);
}

function runValidate(): void {
  const init = runInit();
  if (init.skipped) warn(init.output);
  else if (init.ok) ok("init del proyecto en verde");
  else fail("init del proyecto en rojo");
  const data = readFeatures();
  const errors = checkInvariants(data);
  for (const f of data.features) {
    if (f.sdd && ["spec_ready", "in_progress", "done"].includes(f.status)) {
      const spec = readSpec(f.name);
      if (!spec.exists) errors.push(`Feature ${f.id} (${f.name}) en ${f.status} sin specs/`);
    }
  }
  if (errors.length) {
    for (const e of errors) fail(e);
    process.exitCode = 1;
  } else {
    ok("Validación SDD OK");
  }
}

function runContext(agent: string, feature: string | undefined): void {
  if (!KNOWN_AGENTS.includes(agent)) die(`Agente desconocido: ${agent}`);
  const bundle = buildContext(agent, feature);
  if (!existsSync(PATHS.progressDir)) mkdirSync(PATHS.progressDir, { recursive: true });
  const outPath = resolve(PATHS.progressDir, `context_${agent}.md`);
  writeFileSync(outPath, bundle, "utf8");
  const unval = parseEntries(PATHS.unvalidated).filter((e) => e.status === "UNVALIDATED").length;
  ok(`Contexto escrito en ${outPath}`);
  if (unval) warn(`${unval} entrada(s) UNVALIDATED incluidas (no son reglas autoritativas)`);
  info(`Bundle: ${bundle.length} caracteres`);
}

const ACTION_LABEL: Record<Action, string> = {
  create: "crear",
  update: "actualizar",
  "force-update": "actualizar (--force)",
  "up-to-date": "al día",
  "skip-exists": "existe, no se pisa",
  "skip-edited": "editado por el usuario, se omite",
  "skip-no-block": "sin bloque harness:core, se omite",
  "skip-protected": "del proyecto, nunca se toca",
};

function printPlan(plan: PlanItem[], hideUpToDate: boolean): void {
  for (const p of plan) {
    if (hideUpToDate && p.action === "up-to-date") continue;
    const line = `  [${ACTION_LABEL[p.action]}] ${p.dest} (${p.mode})`;
    if (p.action === "skip-edited" || p.action === "skip-no-block") warn(line.trim());
    else info(line);
  }
}

function runInitCmd(dir: string | undefined, profile: string | undefined, name: string | undefined, dryRun: boolean): void {
  if (!dir) die("uso: harness init <dir> [--profile lite|sdd] [--name <nombre>] [--dry-run]");
  const prof = (profile || "lite") as Profile;
  if (!PROFILES.includes(prof)) die(`Perfil desconocido: ${profile} (usá lite o sdd)`);
  const r = initProject(dir, { profile: prof, name, dryRun });
  printPlan(r.plan, false);
  if (dryRun) {
    info("Dry-run: no se escribió nada.");
    return;
  }
  ok(`Harness ${prof} inicializado en ${r.dir} (proyecto "${r.state.projectName}")`);
  info("Siguiente: completá los TODO de AGENTS.md (stack, mapa, gate), pineá el modelo en .cursor/agents/ y corré harness doctor.");
}

function runSyncCmd(dir: string | undefined, coreOnly: boolean, write: boolean, force: boolean): void {
  if (!dir) die("uso: harness sync <dir> --core-only [--write] [--force]");
  if (!coreOnly) die("harness sync solo soporta --core-only (nunca toca LESSONS.md, knowledge/ ni specs/)");
  const r = syncCore(dir, { write, force });
  printPlan(r.plan, true);
  const changes = r.plan.filter((p) => ["create", "update", "force-update"].includes(p.action)).length;
  if (!changes) ok("Core al día");
  if (!write) {
    if (changes) info(`Dry-run: ${changes} cambio(s) pendiente(s). Repetí con --write para aplicarlos.`);
    return;
  }
  if (r.backupDir) info(`Backup de lo reemplazado en ${r.backupDir}`);
  if (changes) ok(`${changes} archivo(s) core actualizados en ${r.dir}`);
}

function runDoctorCmd(dir: string): void {
  const r = runDoctor(dir);
  info(`harness doctor — ${r.dir}`);
  for (const s of r.oks) ok(s);
  for (const s of r.warnings) warn(s);
  for (const s of r.errors) fail(s);
  if (r.errors.length) process.exitCode = 1;
}

export function run(argv: string[]): void {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    strict: false,
    options: {
      category: { type: "string" },
      agent: { type: "string" },
      feature: { type: "string" },
      domain: { type: "string" },
      tags: { type: "string" },
      source: { type: "string" },
      by: { type: "string" },
      tag: { type: "string" },
      status: { type: "string" },
      confidence: { type: "string" },
      "non-obvious": { type: "boolean" },
      "global-impact": { type: "boolean" },
      reusable: { type: "boolean" },
      relevant: { type: "boolean" },
      json: { type: "boolean" },
      profile: { type: "string" },
      name: { type: "string" },
      "dry-run": { type: "boolean" },
      "core-only": { type: "boolean" },
      write: { type: "boolean" },
      force: { type: "boolean" },
    },
  });

  const cmd = positionals[0];
  if (!cmd || cmd === "help" || cmd === "--help" || cmd === "-h") {
    info(HELP);
    return;
  }

  switch (cmd) {
    case "init": {
      runInitCmd(positionals[1], values.profile as string | undefined, values.name as string | undefined, !!values["dry-run"]);
      return;
    }
    case "sync": {
      runSyncCmd(positionals[1], !!values["core-only"], !!values.write && !values["dry-run"], !!values.force);
      return;
    }
    case "doctor": {
      runDoctorCmd(positionals[1] || ".");
      return;
    }
    case "status": {
      printFeatures();
      if (checkInvariants(readFeatures()).length) process.exitCode = 1;
      return;
    }
    case "next": {
      if (values.json) info(JSON.stringify(decideNext(readFeatures())));
      else printNext();
      return;
    }
    case "promote": {
      const name = positionals[1];
      const state = positionals[2] as FeatureStatus | undefined;
      if (!name || !state) die("uso: harness promote <name> <state>");
      runPromote(name, state);
      return;
    }
    case "approve": {
      const name = positionals[1];
      if (!name) die("uso: harness approve <name>");
      recordApproval(name);
      ok(`Aprobación humana registrada para ${name}`);
      return;
    }
    case "validate": {
      runValidate();
      return;
    }
    case "tasks": {
      const name = positionals[1];
      if (!name) die("uso: harness tasks <name> [complete <Tn>]");
      if (positionals[2] === "complete" && positionals[3]) {
        markTask(name, positionals[3]);
      } else {
        const spec = readSpec(name);
        if (!spec.exists) die(`No existe specs/${name}/`);
        for (const t of spec.tasks) info(`  ${t.done ? "[x]" : "[ ]"} ${t.id}`);
      }
      return;
    }
    case "review": {
      const name = positionals[1];
      if (!name) die("uso: harness review <name>");
      const data = readFeatures();
      const f = findFeature(data, name);
      const p = writeReview(name, f ? f.id : name);
      ok(`Plantilla de review escrita en ${p}`);
      return;
    }
    case "context": {
      const agent = positionals[1];
      if (!agent) die("uso: harness context <agent> [--feature <n>]");
      runContext(agent, values.feature as string | undefined);
      return;
    }
    case "learn": {
      const sub = positionals[1];
      if (sub === "validate" || sub === "promote") {
        const id = positionals[2];
        if (!id) die(`uso: harness learn ${sub} <id> [--by who]`);
        const r = promoteEntry(id, (values.by as string) || "human");
        ok(`Promovido ${id} → TRUSTED en ${r.to}`);
        return;
      }
      if (sub === "supersede") {
        const id = positionals[2];
        if (!id) die("uso: harness learn supersede <id> [--by <id2>]");
        const r = supersedeEntry(id, (values.by as string) || "unknown");
        ok(`Supersedido ${id} (${r.status})`);
        return;
      }
      if (sub === "list") {
        const all = collectAll();
        const filtered = filterEntries(all, {
          status: values.status as KStatus | undefined,
          category: values.category as Category | undefined,
          agent: values.agent as string | undefined,
          confidence: values.confidence as Confidence | undefined,
        });
        for (const e of filtered)
          info(`  ${e.id} [${e.status}/${e.confidence}] ${e.category}${e.agent ? ":" + e.agent : ""} :: ${e.title}`);
        info(`(${filtered.length} de ${all.length} entradas)`);
        return;
      }
      if (sub === "query") {
        const all = collectAll();
        const filtered = all.filter(
          (e) =>
            (!values.agent || e.agent === values.agent) &&
            (!values.feature || e.feature === values.feature) &&
            (!values.tag || e.tags.includes(values.tag as string)),
        );
        for (const e of filtered)
          info(`  ${e.id} [${e.status}] ${e.category} :: ${e.title} (tags: ${e.tags.join(", ")})`);
        info(`(${filtered.length} entradas)`);
        return;
      }
      // create
      const category = values.category as Category | undefined;
      if (!category) die("uso: harness learn --category <cat> [--agent X] [--feature Y] [--tags a,b] [--source doc] [--reusable] [--relevant] [--non-obvious] [--global-impact] \"<body>\"");
      const body = positionals.slice(1).join(" ").trim();
      if (!body) die("harness learn requiere un body entre comillas");
      const r = runLearn({
        category,
        agent: values.agent as string | undefined,
        feature: values.feature as string | undefined,
        domain: values.domain as string | undefined,
        tags: values.tags ? String(values.tags).split(",").map((t) => t.trim()).filter(Boolean) : [],
        reusable: !!values.reusable,
        relevant: !!values.relevant,
        nonObvious: !!values["non-obvious"],
        globalImpact: !!values["global-impact"],
        source: (values.source as string) || "desconocido",
        body,
      });
      ok(`Aprendido ${r.entry.id} → ${r.file} (${r.entry.confidence})`);
      if (r.warning) warn(r.warning);
      return;
    }
    default:
      die(`Comando desconocido: ${cmd}\n\n${HELP}`);
  }
}
