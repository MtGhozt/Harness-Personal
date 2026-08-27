import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  REPO,
  PATHS,
  KNOWLEDGE_FILES,
  agentKbPath,
  CONTEXT_MANIFESTS,
  type Category,
} from "./config.ts";
import { parseEntries, formatEntry } from "./knowledge.ts";

export function buildContext(agent: string, feature?: string): string {
  const manifest = CONTEXT_MANIFESTS[agent];
  if (!manifest) throw new Error(`No hay manifest de contexto para el agente: ${agent}`);
  const out: string[] = [];
  out.push(`# Context bundle — agente: ${agent}${feature ? ` (feature: ${feature})` : ""}`);
  out.push("");
  out.push("> Generado por `harness context`. Bundle determinista; no editar este archivo directamente.");
  out.push("");

  out.push("## A. Instrucciones core");
  for (const f of manifest.core) {
    const p = resolve(REPO, f);
    if (existsSync(p)) out.push(`\n---\n### ${f}\n\n${readFileSync(p, "utf8").trim()}`);
  }
  if (feature) {
    for (const sf of ["requirements.md", "design.md", "tasks.md"]) {
      const p = resolve(PATHS.specsDir, feature, sf);
      if (existsSync(p)) out.push(`\n---\n### specs/${feature}/${sf}\n\n${readFileSync(p, "utf8").trim()}`);
    }
  }

  out.push("");
  out.push("## B. Knowledge (por categoría)");
  for (const cat of manifest.knowledge) {
    if (cat === "agent") {
      const p = agentKbPath(agent);
      if (existsSync(p)) out.push(`\n---\n### ${p} [TRUSTED]\n\n${readFileSync(p, "utf8").trim()}`);
      continue;
    }
    const p = KNOWLEDGE_FILES[cat as Exclude<Category, "task" | "agent">];
    if (existsSync(p)) out.push(`\n---\n### ${p} [TRUSTED]\n\n${readFileSync(p, "utf8").trim()}`);
  }

  const unval = PATHS.unvalidated;
  if (existsSync(unval)) {
    const entries = parseEntries(unval);
    if (entries.length) {
      out.push(`\n---\n### knowledge/unvalidated.md [⚠ UNVALIDATED — NO es regla autoritativa]\n`);
      for (const e of entries) out.push(formatEntry(e));
    }
  }

  if (feature) {
    const tp = resolve(PATHS.progressDir, `knowledge_${feature}.md`);
    if (existsSync(tp)) out.push(`\n---\n### progress/knowledge_${feature}.md [TASK-LOCAL]\n\n${readFileSync(tp, "utf8").trim()}`);
  }

  return out.join("\n");
}
