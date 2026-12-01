import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

// ---------------------------------------------------------------------------
// Generic SDD harness configuration.
//
// This module is the SINGLE SOURCE OF TRUTH for project layout. Nothing in the
// harness assumes a specific project (gym or otherwise). All paths, agent
// names, knowledge locations and context manifests are resolved from a
// `harness.config.json` file rooted in the project directory.
//
// If `harness.config.json` is absent, the DEFAULT_CONFIG below applies. The
// defaults are generic framework conventions, not any specific project layout.
// ---------------------------------------------------------------------------

export type Confidence = "low" | "medium" | "high";
export type KStatus = "UNVALIDATED" | "TRUSTED" | "SUPERSEDED";

export type Category = "global" | "domain" | "architecture" | "failure" | "agent" | "task";

export type FeatureStatus = "pending" | "spec_ready" | "in_progress" | "done" | "blocked";

export interface KnowledgeEntry {
  id: string;
  category: Category;
  agent?: string;
  feature?: string;
  domain?: string;
  tags: string[];
  globalImpact?: boolean;
  confidence: Confidence;
  status: KStatus;
  source: string;
  created: string;
  validated?: string;
  title: string;
  body: string;
}

/** Authority tiers for project docs: current > domain > historical. */
export type DocTier = "current" | "domain" | "historical";

export const DOC_TIERS: DocTier[] = ["current", "domain", "historical"];

export interface AgentContextManifest {
  /** Project files (relative to project root) injected into the agent context bundle. */
  core: string[];
  /** Knowledge categories surfaced to the agent. `agent` resolves to that agent's KB. */
  knowledge: Exclude<Category, "task">[];
  /** Project doc tiers surfaced to the agent (always rendered in authority order). Default: current + domain. */
  docs?: DocTier[];
}

export interface HarnessConfig {
  /** Project root, relative to the directory containing harness.config.json. */
  root: string;
  /** Entry-point instructions file (any markdown). */
  agentsFile: string;
  /** Feature/state list (JSON). */
  featuresFile: string;
  /** Directory holding per-feature specs (requirements/design/tasks). */
  specsDir: string;
  /** Directory for ephemeral session/progress artifacts. */
  progressDir: string;
  /** Directory for persistent trusted knowledge. */
  knowledgeDir: string;
  /** Directory for agent role definitions and per-agent knowledge bases. */
  agentsDir: string;
  /** Review acceptance checkpoints file. */
  checkpointsFile: string;
  /** Command executed by `validate` / the `done` gate. Empty = disabled. */
  init: { command: string; args: string[] };
  /** Agent role names. */
  agents: string[];
  /** Trusted knowledge files per category (relative to project root). */
  knowledgeFiles: Record<"global" | "domain" | "architecture" | "failure", string>;
  /** Per-agent knowledge base path template; `{agent}` is replaced with the role name. */
  agentKnowledgePattern: string;
  /** Per-agent context bundle manifests. */
  contextManifests: Record<string, AgentContextManifest>;
  /** Project-owned docs by authority tier (paths relative to project root). */
  projectDocs: Record<DocTier, string[]>;
}

const DEFAULT_CONFIG: HarnessConfig = {
  root: ".",
  agentsFile: "AGENTS.md",
  featuresFile: "feature_list.json",
  specsDir: "specs",
  progressDir: "progress",
  knowledgeDir: "knowledge",
  agentsDir: "agents",
  checkpointsFile: "CHECKPOINTS.md",
  init: { command: "bash", args: ["init.sh"] },
  agents: ["leader", "spec_author", "implementer", "reviewer"],
  knowledgeFiles: {
    global: "knowledge/global.md",
    domain: "knowledge/domain.md",
    architecture: "knowledge/architecture.md",
    failure: "knowledge/failures.md",
  },
  agentKnowledgePattern: "agents/{agent}_kb.md",
  contextManifests: {
    leader: {
      core: ["AGENTS.md", "feature_list.json", "progress/current.md"],
      knowledge: ["global", "architecture", "failure", "agent"],
    },
    spec_author: {
      core: ["AGENTS.md", "docs/architecture.md", "docs/conventions.md", "docs/specs.md", "feature_list.json"],
      knowledge: ["domain", "global", "architecture", "failure", "agent"],
    },
    implementer: {
      core: ["AGENTS.md", "docs/architecture.md", "docs/conventions.md", "docs/specs.md", "progress/current.md"],
      knowledge: ["domain", "architecture", "failure", "agent"],
    },
    reviewer: {
      core: ["docs/architecture.md", "docs/conventions.md", "docs/specs.md", "CHECKPOINTS.md", "feature_list.json"],
      knowledge: ["domain", "architecture", "failure", "agent"],
    },
  },
  projectDocs: { current: [], domain: [], historical: [] },
};

type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K];
};

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function deepMerge<T>(base: T, patch: DeepPartial<T>): T {
  if (!isPlainObject(base) || !isPlainObject(patch)) return (patch as T) ?? base;
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const k of Object.keys(patch)) {
    const bv = (base as Record<string, unknown>)[k];
    const pv = (patch as Record<string, unknown>)[k];
    out[k] = isPlainObject(bv) && isPlainObject(pv) ? deepMerge(bv, pv as DeepPartial<typeof bv>) : pv;
  }
  return out as T;
}

export function loadConfig(): HarnessConfig {
  const cfgPath = resolve(process.cwd(), "harness.config.json");
  if (!existsSync(cfgPath)) return DEFAULT_CONFIG;
  try {
    const user = JSON.parse(readFileSync(cfgPath, "utf8")) as DeepPartial<HarnessConfig>;
    return deepMerge(DEFAULT_CONFIG, user);
  } catch {
    // Corrupt config: fall back to defaults rather than crash the control-plane.
    return DEFAULT_CONFIG;
  }
}

export const config: HarnessConfig = loadConfig();

export const REPO = resolve(process.cwd(), config.root);

export const PATHS = {
  agentsFile: resolve(REPO, config.agentsFile),
  features: resolve(REPO, config.featuresFile),
  specsDir: resolve(REPO, config.specsDir),
  progressDir: resolve(REPO, config.progressDir),
  knowledgeDir: resolve(REPO, config.knowledgeDir),
  agentsDir: resolve(REPO, config.agentsDir),
  checkpoints: resolve(REPO, config.checkpointsFile),
  unvalidated: resolve(REPO, config.knowledgeDir, "unvalidated.md"),
};

export const KNOWLEDGE_FILES: Record<"global" | "domain" | "architecture" | "failure", string> = {
  global: resolve(REPO, config.knowledgeFiles.global),
  domain: resolve(REPO, config.knowledgeFiles.domain),
  architecture: resolve(REPO, config.knowledgeFiles.architecture),
  failure: resolve(REPO, config.knowledgeFiles.failure),
};

export function agentKbPath(agent: string): string {
  return resolve(REPO, config.agentKnowledgePattern.replace("{agent}", agent));
}

/** Every file that may hold knowledge entries: unvalidated + trusted layers + per-agent KBs. */
export function knowledgeEntryFiles(): string[] {
  return [
    PATHS.unvalidated,
    KNOWLEDGE_FILES.global,
    KNOWLEDGE_FILES.domain,
    KNOWLEDGE_FILES.architecture,
    KNOWLEDGE_FILES.failure,
    ...config.agents.map((a) => agentKbPath(a)),
  ];
}

export const KNOWN_AGENTS: string[] = config.agents;
export const CONTEXT_MANIFESTS = config.contextManifests;

export const VALID_STATUS: FeatureStatus[] = ["pending", "spec_ready", "in_progress", "done", "blocked"];

export const ID_PREFIX: Record<Category, string> = {
  global: "GLOB",
  domain: "DOM",
  architecture: "ARCH",
  failure: "FAIL",
  agent: "AGENT",
  task: "TASK",
};

export const C = {
  reset: "\x1b[0m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  dim: "\x1b[2m",
};

export function ok(s: string): void {
  console.log(`${C.green}[OK]${C.reset}   ${s}`);
}
export function warn(s: string): void {
  console.log(`${C.yellow}[WARN]${C.reset} ${s}`);
}
export function fail(s: string): void {
  console.log(`${C.red}[FAIL]${C.reset} ${s}`);
}
export function info(s: string): void {
  console.log(s);
}
export function err(s: string): void {
  console.error(`${C.red}[ERROR]${C.reset} ${s}`);
}

export function die(msg: string, code = 1): never {
  err(msg);
  process.exit(code);
}
