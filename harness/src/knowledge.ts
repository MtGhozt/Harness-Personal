import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import {
  PATHS,
  KNOWLEDGE_FILES,
  agentKbPath,
  knowledgeEntryFiles,
  type KnowledgeEntry,
  type Category,
  type Confidence,
  type KStatus,
} from "./config.ts";

const ENTRY_RE =
  /<!--\s*knowledge-entry\s*\n([\s\S]*?)\n-->\s*\n##\s*(.*)\n([\s\S]*?)(?=\n<!--\s*knowledge-entry\s*\n|$)/g;

function parseMeta(block: string): Record<string, string> {
  const meta: Record<string, string> = {};
  for (const line of block.split("\n")) {
    const m = line.match(/^([A-Za-z_]+):\s*(.*)$/);
    if (m) meta[m[1]] = m[2].trim();
  }
  return meta;
}

function parseTags(s: string): string[] {
  return s
    .replace(/^\[|\]$/g, "")
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
}

export function parseEntries(file: string): KnowledgeEntry[] {
  if (!existsSync(file)) return [];
  const txt = readFileSync(file, "utf8");
  const out: KnowledgeEntry[] = [];
  let m: RegExpExecArray | null;
  ENTRY_RE.lastIndex = 0;
  while ((m = ENTRY_RE.exec(txt))) {
    const meta = parseMeta(m[1]);
    out.push({
      id: meta.id,
      category: meta.category as Category,
      agent: meta.agent || undefined,
      feature: meta.feature || undefined,
      domain: meta.domain || undefined,
      tags: parseTags(meta.tags || ""),
      globalImpact: meta.globalImpact === "true",
      confidence: (meta.confidence as Confidence) || "low",
      status: (meta.status as KStatus) || "UNVALIDATED",
      source: meta.source || "",
      created: meta.created || "",
      validated: meta.validated || undefined,
      title: m[2].trim(),
      body: m[3].trim(),
    });
  }
  return out;
}

export function formatEntry(e: KnowledgeEntry): string {
  const lines: string[] = [];
  lines.push("<!-- knowledge-entry");
  lines.push(`id: ${e.id}`);
  lines.push(`category: ${e.category}`);
  if (e.agent) lines.push(`agent: ${e.agent}`);
  if (e.feature) lines.push(`feature: ${e.feature}`);
  if (e.domain) lines.push(`domain: ${e.domain}`);
  if (e.tags.length) lines.push(`tags: [${e.tags.join(", ")}]`);
  if (e.globalImpact) lines.push("globalImpact: true");
  lines.push(`confidence: ${e.confidence}`);
  lines.push(`status: ${e.status}`);
  lines.push(`source: ${e.source}`);
  lines.push(`created: ${e.created}`);
  if (e.validated) lines.push(`validated: ${e.validated}`);
  lines.push("-->");
  lines.push(`## ${e.title}`);
  lines.push(e.body);
  lines.push("");
  return lines.join("\n");
}

function fileHeader(file: string): string {
  const base = file.split(/[\\/]/).pop() || "";
  const map: Record<string, string> = {
    "global.md": "# Global Project Knowledge\n\n> Reglas y hechos de proyecto en los que los agentes pueden confiar.\n",
    "domain.md": "# Domain Knowledge\n\n> Conceptos de dominio/producto extraídos de la documentación del proyecto.\n",
    "architecture.md":
      "# Architecture Knowledge\n\n> Decisiones técnicas extraídas (estructura, sincronización, esquemas).\n",
    "failures.md": "# Failure & Prevention Memory\n\n> failure → cause → resolution/prevention recurrente. No es historia: es memoria operacional.\n",
  };
  if (map[base]) return map[base];
  if (base.endsWith("_kb.md")) {
    const agent = base.replace("_kb.md", "");
    return `# ${agent} Knowledge Base\n\n> Conocimiento reutilizable específico del agente ${agent}.\n`;
  }
  if (base === "unvalidated.md")
    return "# Unvalidated Knowledge\n\n> Entradas nuevas (confianza baja/media). NO son reglas autoritativas hasta que un humano/revisor las valide (`harness learn validate <id>`).\n";
  if (base.startsWith("knowledge_") && base.endsWith(".md"))
    return `# Task-Local Knowledge (${base})\n\n> Conocimiento efímero de una tarea; no se promueve.\n`;
  return "";
}

export function appendEntry(file: string, entry: KnowledgeEntry): void {
  const dir = dirname(file);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  const header = existsSync(file) ? readFileSync(file, "utf8") : fileHeader(file);
  const content = (existsSync(file) ? header.replace(/\s*$/, "") : header.replace(/\s*$/, "")) + "\n" + formatEntry(entry);
  writeFileSync(file, content + "\n", "utf8");
}

/** Free text before the first structured entry (the file's own header/notes). */
export function preambleOf(txt: string): string {
  const i = txt.search(/<!--\s*knowledge-entry\s*\n/);
  return (i === -1 ? txt : txt.slice(0, i)).replace(/\s*$/, "") + "\n";
}

export function writeAll(file: string, entries: KnowledgeEntry[]): void {
  const dir = dirname(file);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  const header = existsSync(file) ? preambleOf(readFileSync(file, "utf8")) : fileHeader(file);
  const body = entries.map(formatEntry).join("\n");
  writeFileSync(file, header + (body ? "\n" + body : "") + "\n", "utf8");
}

export function unvalidatedEntries(): KnowledgeEntry[] {
  return parseEntries(PATHS.unvalidated);
}

export function nextIdFor(file: string, prefix: string): string {
  const existing = parseEntries(file)
    .map((e) => e.id)
    .concat([`${prefix}-000`]);
  let max = 0;
  for (const id of existing) {
    const mm = id.match(new RegExp(`^${prefix}-(\\d+)$`));
    if (mm) max = Math.max(max, parseInt(mm[1], 10));
  }
  return `${prefix}-${String(max + 1).padStart(3, "0")}`;
}

export function trustedFileFor(cat: Category, agent?: string): string {
  switch (cat) {
    case "global":
      return KNOWLEDGE_FILES.global;
    case "domain":
      return KNOWLEDGE_FILES.domain;
    case "architecture":
      return KNOWLEDGE_FILES.architecture;
    case "failure":
      return KNOWLEDGE_FILES.failure;
    case "agent":
      return agentKbPath(agent || "");
    case "task":
      throw new Error("task no se promueve");
  }
}

export function promoteEntry(id: string, by: string): { entry: KnowledgeEntry; to: string } {
  const entries = unvalidatedEntries();
  const idx = entries.findIndex((e) => e.id === id);
  if (idx === -1) throw new Error(`Entry ${id} no encontrado en knowledge/unvalidated.md`);
  const e = entries[idx];
  e.status = "TRUSTED";
  e.confidence = "high";
  e.validated = `${new Date().toISOString()} by:${by}`;
  const to = trustedFileFor(e.category, e.agent);
  entries.splice(idx, 1);
  writeAll(PATHS.unvalidated, entries);
  appendEntry(to, e);
  return { entry: e, to };
}

export function findEntryLocation(id: string): { file: string; entries: KnowledgeEntry[]; index: number } | null {
  for (const file of knowledgeEntryFiles()) {
    const entries = parseEntries(file);
    const index = entries.findIndex((x) => x.id === id);
    if (index !== -1) return { file, entries, index };
  }
  return null;
}

/** Marks an entry SUPERSEDED wherever it lives (unvalidated or a TRUSTED layer). */
export function supersedeEntry(id: string, byId: string): KnowledgeEntry {
  const loc = findEntryLocation(id);
  if (!loc) throw new Error(`Entry ${id} no encontrado en knowledge/ ni en las KB por agente`);
  const e = loc.entries[loc.index];
  e.status = "SUPERSEDED";
  e.validated = `${new Date().toISOString()} supersededBy:${byId}`;
  writeAll(loc.file, loc.entries);
  return e;
}

export interface KFilter {
  status?: KStatus;
  category?: Category;
  agent?: string;
  confidence?: Confidence;
}

export function collectAll(): KnowledgeEntry[] {
  return knowledgeEntryFiles().flatMap(parseEntries);
}

export function filterEntries(entries: KnowledgeEntry[], f: KFilter): KnowledgeEntry[] {
  return entries.filter(
    (e) =>
      (!f.status || e.status === f.status) &&
      (!f.category || e.category === f.category) &&
      (!f.agent || e.agent === f.agent) &&
      (!f.confidence || e.confidence === f.confidence),
  );
}
