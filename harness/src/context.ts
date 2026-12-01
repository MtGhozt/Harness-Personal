import { existsSync, readFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import {
  REPO,
  PATHS,
  KNOWLEDGE_FILES,
  agentKbPath,
  CONTEXT_MANIFESTS,
  DOC_TIERS,
  config,
  type Category,
  type DocTier,
} from "./config.ts";
import { parseEntries, formatEntry, preambleOf } from "./knowledge.ts";

const DOC_LABEL: Record<DocTier, string> = {
  current: "VIGENTE — autoridad 1",
  domain: "DOMINIO — autoridad 2",
  historical: "HISTÓRICO — no autoritativo; solo contexto",
};

function rel(p: string): string {
  return relative(REPO, p).replace(/\\/g, "/");
}

/**
 * A trusted layer contributes only its TRUSTED entries; SUPERSEDED (or misplaced
 * UNVALIDATED) entries are dropped. Files without structured entries are
 * hand-written and included as-is.
 */
function appendTrustedLayer(out: string[], file: string): void {
  if (!existsSync(file)) return;
  const txt = readFileSync(file, "utf8");
  const entries = parseEntries(file);
  if (!entries.length) {
    out.push(`\n---\n### ${rel(file)} [TRUSTED]\n\n${txt.trim()}`);
    return;
  }
  const trusted = entries.filter((e) => e.status === "TRUSTED");
  const preamble = preambleOf(txt).trim();
  if (!trusted.length && !preamble) return;
  out.push(`\n---\n### ${rel(file)} [TRUSTED]\n`);
  if (preamble) out.push(preamble + "\n");
  for (const e of trusted) out.push(formatEntry(e));
}

function appendProjectDocs(out: string[], tiers: DocTier[]): void {
  const wanted = DOC_TIERS.filter((t) => tiers.includes(t));
  const docs = wanted.flatMap((t) => config.projectDocs[t].map((f) => ({ tier: t, file: f })));
  const present = docs.filter((d) => existsSync(resolve(REPO, d.file)));
  if (!present.length) return;
  out.push("");
  out.push("## A2. Docs del proyecto (autoridad: vigentes > dominio > histórico)");
  out.push("\n> Si dos docs se contradicen, gana el de mayor autoridad. Lo histórico nunca es regla.");
  for (const d of present) {
    const txt = readFileSync(resolve(REPO, d.file), "utf8").trim();
    out.push(`\n---\n### ${d.file} [${DOC_LABEL[d.tier]}]\n\n${txt}`);
  }
}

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

  appendProjectDocs(out, manifest.docs ?? ["current", "domain"]);

  if (feature) {
    for (const sf of ["requirements.md", "design.md", "tasks.md"]) {
      const p = resolve(PATHS.specsDir, feature, sf);
      if (existsSync(p)) out.push(`\n---\n### specs/${feature}/${sf}\n\n${readFileSync(p, "utf8").trim()}`);
    }
  }

  out.push("");
  out.push("## B. Knowledge (por categoría)");
  for (const cat of manifest.knowledge) {
    const p = cat === "agent" ? agentKbPath(agent) : KNOWLEDGE_FILES[cat as Exclude<Category, "task" | "agent">];
    appendTrustedLayer(out, p);
  }

  const pending = parseEntries(PATHS.unvalidated).filter((e) => e.status === "UNVALIDATED");
  if (pending.length) {
    out.push(`\n---\n### ${rel(PATHS.unvalidated)} [⚠ UNVALIDATED — NO es regla autoritativa]\n`);
    for (const e of pending) out.push(formatEntry(e));
  }

  if (feature) {
    const tp = resolve(PATHS.progressDir, `knowledge_${feature}.md`);
    if (existsSync(tp)) out.push(`\n---\n### progress/knowledge_${feature}.md [TASK-LOCAL]\n\n${readFileSync(tp, "utf8").trim()}`);
  }

  return out.join("\n");
}
