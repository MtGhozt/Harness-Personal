import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { PATHS } from "./config.ts";

export interface Checkpoint {
  id: string;
  text: string;
}

export function parseCheckpoints(): Checkpoint[] {
  if (!existsSync(PATHS.checkpoints)) return [];
  const txt = readFileSync(PATHS.checkpoints, "utf8");
  return [...txt.matchAll(/^- \[[ xX]\]\s*(C\d+)\s*[—-]\s*(.+)$/gm)].map((m) => ({
    id: m[1],
    text: m[2].trim(),
  }));
}

export function renderReviewTemplate(featureId: string | number, featureName: string): string {
  const cps = parseCheckpoints();
  const lines: string[] = [];
  lines.push(`# Review — feature ${featureId}`);
  lines.push("");
  lines.push("**Veredicto:** APPROVED | CHANGES_REQUESTED");
  lines.push("");
  lines.push("## Trazabilidad requirements ↔ tests");
  lines.push("- R1: [ ]  ← Sin test que lo verifique");
  lines.push("");
  lines.push("## Tasks completas");
  lines.push("- T1: [ ]");
  lines.push("");
  lines.push("## Checkpoints");
  for (const c of cps) lines.push(`- ${c.id}: [ ]`);
  lines.push("");
  lines.push("## Cambios requeridos (si aplica)");
  lines.push("1. ");
  return lines.join("\n");
}

export function writeReview(featureName: string, featureId: string | number): string {
  if (!existsSync(PATHS.progressDir)) mkdirSync(PATHS.progressDir, { recursive: true });
  const p = resolve(PATHS.progressDir, `review_${featureName}.md`);
  writeFileSync(p, renderReviewTemplate(featureId, featureName), "utf8");
  return p;
}
