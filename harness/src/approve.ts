import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { PATHS } from "./config.ts";

function ensureProgressDir(): void {
  if (!existsSync(PATHS.progressDir)) mkdirSync(PATHS.progressDir, { recursive: true });
}

export function approvalPath(name: string): string {
  return resolve(PATHS.progressDir, `approval_${name}.md`);
}

export function hasApproval(name: string): boolean {
  return existsSync(approvalPath(name));
}

export function recordApproval(name: string): void {
  ensureProgressDir();
  const p = approvalPath(name);
  const ts = new Date().toISOString();
  const content = `# Aprobación humana — ${name}\n\n- Feature: ${name}\n- Aprobado por: humano\n- Fecha: ${ts}\n- Transición: spec_ready → in_progress autorizada (puerta de aprobación humana)\n`;
  writeFileSync(p, content, "utf8");
}

export function readApproval(name: string): string | null {
  return hasApproval(name) ? readFileSync(approvalPath(name), "utf8") : null;
}
