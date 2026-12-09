import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// ---------------------------------------------------------------------------
// Adoption (`harness init`) and core updates (`harness sync --core-only`).
//
// templates/manifest.json declares every file with a mode:
//   managed  whole file belongs to the harness
//   block    only the <!-- harness:core:begin/end --> block belongs to the harness
//   seed     copied once by init, owned by the project afterwards; sync never writes it
//
// The adopting repo records what the harness last wrote in .harness/state.json
// (sha256 per managed file / block). sync only rewrites content whose current
// hash still matches that record, so user edits are never overwritten.
// ---------------------------------------------------------------------------

export type Profile = "lite" | "sdd";
export type Mode = "managed" | "block" | "seed";
export const PROFILES: Profile[] = ["lite", "sdd"];

interface ManifestEntry {
  src: string;
  dest: string;
  profiles: Profile[];
  mode: Mode;
}

export interface AdoptionState {
  harnessVersion: string;
  profile: Profile;
  projectName: string;
  projectSlug: string;
  managed: Record<string, string>;
}

export type Action =
  | "create"
  | "update"
  | "force-update"
  | "up-to-date"
  | "skip-exists"
  | "skip-edited"
  | "skip-no-block"
  | "skip-protected";

export interface PlanItem {
  dest: string;
  mode: Mode;
  action: Action;
}

const HARNESS_ROOT = fileURLToPath(new URL("../../", import.meta.url));
const TEMPLATES = join(HARNESS_ROOT, "templates");
export const BEGIN = "<!-- harness:core:begin -->";
export const END = "<!-- harness:core:end -->";
const STATE_FILE = ".harness/state.json";

/** Project-owned paths that sync must never write, whatever the manifest says. */
const PROTECTED = [
  /^docs\/harness\/LESSONS\.md$/,
  /^docs\/harness\/ERRORS\.md$/,
  /^knowledge\//,
  /^specs\//,
  /^feature_list\.json$/,
  /^\.harness\//,
];

export function harnessVersion(): string {
  return (JSON.parse(readFileSync(join(HARNESS_ROOT, "package.json"), "utf8")) as { version: string }).version;
}

export function slugify(name: string): string {
  const s = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return s || "project";
}

export function toLf(s: string): string {
  return s.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
}

export function sha(s: string): string {
  return createHash("sha256").update(s, "utf8").digest("hex");
}

interface Vars {
  name: string;
  slug: string;
}

function fill(s: string, v: Vars): string {
  return s.replace(/\{\{PROJECT_NAME\}\}/g, v.name).replace(/\{\{PROJECT_SLUG\}\}/g, v.slug);
}

function renderTemplate(src: string, v: Vars): string {
  const txt = toLf(readFileSync(join(TEMPLATES, src), "utf8"));
  const expanded = txt.replace(/^\{\{include ([^}]+)\}\}\n/gm, (_m, inc: string) => renderTemplate(inc.trim(), v));
  return fill(expanded, v);
}

export function manifestEntries(profile: Profile, v: Vars): (ManifestEntry & { content: () => string })[] {
  const m = JSON.parse(readFileSync(join(TEMPLATES, "manifest.json"), "utf8")) as { entries: ManifestEntry[] };
  return m.entries
    .filter((e) => e.profiles.includes(profile))
    .map((e) => ({ ...e, dest: fill(e.dest, v), content: () => renderTemplate(e.src, v) }));
}

export function extractBlock(txt: string): { start: number; end: number; body: string } | null {
  const start = txt.indexOf(BEGIN);
  if (start === -1) return null;
  const endMarker = txt.indexOf(END, start);
  if (endMarker === -1) return null;
  const end = endMarker + END.length;
  return { start, end, body: txt.slice(start, end) };
}

function stateKey(dest: string, mode: Mode): string {
  return mode === "block" ? `${dest}#core` : dest;
}

function writeLf(file: string, txt: string): void {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, toLf(txt), "utf8");
}

export function readState(dir: string): AdoptionState | null {
  const p = join(dir, STATE_FILE);
  if (!existsSync(p)) return null;
  return JSON.parse(readFileSync(p, "utf8")) as AdoptionState;
}

function writeState(dir: string, state: AdoptionState): void {
  writeLf(join(dir, STATE_FILE), JSON.stringify(state, null, 2) + "\n");
}

export interface InitOptions {
  profile: Profile;
  name?: string;
  dryRun: boolean;
}

export function initProject(dirArg: string, opts: InitOptions): { dir: string; state: AdoptionState; plan: PlanItem[] } {
  const dir = resolve(dirArg);
  if (readState(dir)) throw new Error(`${dir} ya tiene ${STATE_FILE}: usá "harness sync ${dirArg} --core-only"`);
  const name = opts.name || basename(dir);
  const v = { name, slug: slugify(name) };
  const state: AdoptionState = {
    harnessVersion: harnessVersion(),
    profile: opts.profile,
    projectName: v.name,
    projectSlug: v.slug,
    managed: {},
  };
  const plan: PlanItem[] = [];
  for (const e of manifestEntries(opts.profile, v)) {
    const target = join(dir, e.dest);
    const content = e.content();
    const record = (body: string) => {
      if (e.mode !== "seed") state.managed[stateKey(e.dest, e.mode)] = sha(body);
    };
    const tracked = (txt: string) => (e.mode === "block" ? extractBlock(txt)?.body : txt);
    if (existsSync(target)) {
      const cur = tracked(toLf(readFileSync(target, "utf8")));
      const fresh = tracked(content);
      if (cur !== undefined && cur === fresh) {
        record(fresh);
        plan.push({ dest: e.dest, mode: e.mode, action: "up-to-date" });
      } else {
        plan.push({ dest: e.dest, mode: e.mode, action: "skip-exists" });
      }
      continue;
    }
    if (!opts.dryRun) writeLf(target, content);
    const body = tracked(content);
    if (body !== undefined) record(body);
    plan.push({ dest: e.dest, mode: e.mode, action: "create" });
  }
  if (!opts.dryRun) {
    writeState(dir, state);
    writeLf(join(dir, ".harness/.gitignore"), "backup/\n");
  }
  return { dir, state, plan };
}

export interface SyncOptions {
  write: boolean;
  force: boolean;
}

export function syncCore(dirArg: string, opts: SyncOptions): { dir: string; plan: PlanItem[]; backupDir: string | null } {
  const dir = resolve(dirArg);
  const state = readState(dir);
  if (!state) throw new Error(`${dir} no tiene ${STATE_FILE}: adoptalo primero con "harness init ${dirArg}"`);
  const v = { name: state.projectName, slug: state.projectSlug };
  const next: AdoptionState = { ...state, managed: { ...state.managed } };
  const plan: PlanItem[] = [];
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  let backupDir: string | null = null;

  const backup = (dest: string) => {
    const from = join(dir, dest);
    if (!existsSync(from)) return;
    backupDir = join(dir, ".harness", "backup", stamp);
    const to = join(backupDir, dest);
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(from, to);
  };

  for (const e of manifestEntries(state.profile, v)) {
    if (e.mode === "seed") continue;
    if (PROTECTED.some((re) => re.test(e.dest))) {
      plan.push({ dest: e.dest, mode: e.mode, action: "skip-protected" });
      continue;
    }
    const key = stateKey(e.dest, e.mode);
    const target = join(dir, e.dest);
    const content = e.content();

    if (!existsSync(target)) {
      if (opts.write) {
        writeLf(target, content);
        next.managed[key] = sha(e.mode === "block" ? extractBlock(content)!.body : content);
      }
      plan.push({ dest: e.dest, mode: e.mode, action: "create" });
      continue;
    }

    const cur = toLf(readFileSync(target, "utf8"));
    let curBody: string;
    let newBody: string;
    let apply: () => string;
    if (e.mode === "block") {
      const cb = extractBlock(cur);
      const nb = extractBlock(content);
      if (!cb || !nb) {
        plan.push({ dest: e.dest, mode: e.mode, action: "skip-no-block" });
        continue;
      }
      curBody = cb.body;
      newBody = nb.body;
      apply = () => cur.slice(0, cb.start) + nb.body + cur.slice(cb.end);
    } else {
      curBody = cur;
      newBody = content;
      apply = () => content;
    }

    let action: Action;
    if (curBody === newBody) action = "up-to-date";
    else if (state.managed[key] === sha(curBody)) action = "update";
    else if (opts.force) action = "force-update";
    else action = "skip-edited";

    if (opts.write && (action === "update" || action === "force-update")) {
      backup(e.dest);
      writeLf(target, apply());
    }
    if (opts.write && action !== "skip-edited") next.managed[key] = sha(newBody);
    plan.push({ dest: e.dest, mode: e.mode, action });
  }

  if (opts.write) {
    next.harnessVersion = harnessVersion();
    if (JSON.stringify(next) !== JSON.stringify(state)) writeState(dir, next);
  }
  return { dir, plan, backupDir };
}
