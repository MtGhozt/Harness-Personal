import { resolve } from "node:path";
import { PATHS, ID_PREFIX, type Category, type Confidence, type KnowledgeEntry } from "./config.ts";
import { appendEntry, parseEntries, trustedFileFor } from "./knowledge.ts";

export interface LearnOpts {
  category: Category;
  agent?: string;
  feature?: string;
  domain?: string;
  tags: string[];
  reusable: boolean;
  relevant: boolean;
  nonObvious: boolean;
  globalImpact: boolean;
  source: string;
  body: string;
}

function firstLine(s: string): string {
  const l = s.trim().split("\n")[0].trim();
  return l.length > 80 ? l.slice(0, 77) + "..." : l;
}

export function runLearn(opts: LearnOpts): { entry: KnowledgeEntry; file: string; warning: string | null } {
  if (opts.category === "agent" && !opts.agent) throw new Error("--category agent requiere --agent <name>");
  if (opts.category === "task" && !opts.feature) throw new Error("--category task requiere --feature <name>");
  const confidence: Confidence = opts.reusable && opts.relevant && opts.nonObvious ? "medium" : "low";
  const file =
    opts.category === "task"
      ? resolve(PATHS.progressDir, `knowledge_${opts.feature}.md`)
      : PATHS.unvalidated;
  const prefix = opts.category === "agent" ? "AGENT" : ID_PREFIX[opts.category];
  // Scan both the holding file and the trusted target so IDs never collide after promotion.
  const searchFiles =
    opts.category === "task" ? [file] : [PATHS.unvalidated, trustedFileFor(opts.category, opts.agent)];
  let max = 0;
  for (const sf of searchFiles) {
    for (const e of parseEntries(sf)) {
      const mm = e.id.match(new RegExp(`^${prefix}-(\\d+)$`));
      if (mm) max = Math.max(max, parseInt(mm[1], 10));
    }
  }
  const id = `${prefix}-${String(max + 1).padStart(3, "0")}`;
  const entry: KnowledgeEntry = {
    id,
    category: opts.category,
    agent: opts.category === "agent" ? opts.agent : undefined,
    feature: opts.category === "task" ? opts.feature : undefined,
    domain: opts.domain,
    tags: opts.tags,
    globalImpact: opts.globalImpact,
    confidence,
    status: "UNVALIDATED",
    source: opts.source || "desconocido",
    created: new Date().toISOString(),
    title: firstLine(opts.body),
    body: opts.body.trim(),
  };
  appendEntry(file, entry);
  const warning =
    confidence === "low"
      ? "Persistido como UNVALIDATED / confidence:low (faltan --reusable --relevant --non-obvious). No es regla autoritativa hasta validarse."
      : null;
  return { entry, file, warning };
}
