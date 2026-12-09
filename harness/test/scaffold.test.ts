import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";

const RUN = resolve(import.meta.dirname, "..", "run.ts");

function harness(cwd: string, ...args: string[]) {
  const r = spawnSync(process.execPath, ["--experimental-strip-types", RUN, ...args], { cwd, encoding: "utf8" });
  return { status: r.status, out: (r.stdout || "") + (r.stderr || "") };
}

function sandbox(): string {
  return mkdtempSync(join(tmpdir(), "harness-scaffold-"));
}

function walk(root: string, dir = root): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(root, p));
    else out.push(relative(root, p).replace(/\\/g, "/"));
  }
  return out.sort();
}

function snapshot(dir: string): Record<string, string> {
  const s: Record<string, string> = {};
  for (const f of walk(dir)) s[f] = readFileSync(join(dir, f), "utf8");
  return s;
}

const sha = (s: string) => createHash("sha256").update(s, "utf8").digest("hex");
const read = (dir: string, rel: string) => readFileSync(join(dir, rel), "utf8");
const BEGIN = "<!-- harness:core:begin -->";
const END = "<!-- harness:core:end -->";

function readState(dir: string) {
  return JSON.parse(read(dir, ".harness/state.json"));
}

function writeState(dir: string, state: object) {
  writeFileSync(join(dir, ".harness/state.json"), JSON.stringify(state, null, 2) + "\n", "utf8");
}

/** Pretend an older harness wrote `body` as the core block of `rel`. */
function ageBlock(dir: string, rel: string, body: string) {
  const txt = read(dir, rel);
  const start = txt.indexOf(BEGIN);
  const end = txt.indexOf(END) + END.length;
  const block = `${BEGIN}\n${body}\n${END}`;
  writeFileSync(join(dir, rel), txt.slice(0, start) + block + txt.slice(end), "utf8");
  const state = readState(dir);
  state.managed[`${rel}#core`] = sha(block);
  writeState(dir, state);
}

test("init defaults to the lite profile and fills the project name", () => {
  const box = sandbox();
  try {
    const r = harness(box, "init", "my-app", "--name", "My App");
    assert.equal(r.status, 0, r.out);
    const dir = join(box, "my-app");
    const files = walk(dir);
    for (const f of [
      "AGENTS.md",
      "CLAUDE.md",
      ".junie/guidelines.md",
      ".github/copilot-instructions.md",
      ".cursor/rules/my-app.mdc",
      ".cursor/agents/my-app-step.md",
      ".cursor/agents/my-app-hard.md",
      ".gitattributes",
      ".editorconfig",
      "docs/harness/LESSONS.md",
      "docs/harness/ERRORS.md",
      "docs/harness/ARCHITECTURE.md",
      "docs/harness/FEATURES.md",
      "docs/harness/TESTING.md",
      "docs/harness/ROADMAP.md",
      "docs/harness/CONVENTIONS.md",
      ".harness/state.json",
    ])
      assert.ok(files.includes(f), `falta ${f}`);
    assert.ok(!files.includes("feature_list.json"), "lite no trae feature_list.json");
    assert.ok(!files.some((f) => f.startsWith("knowledge/")), "lite no trae knowledge/");
    const agents = read(dir, "AGENTS.md");
    assert.match(agents, /^# AGENTS\.md — My App/);
    assert.match(agents, /## Reglas duras/);
    assert.match(agents, /my-app-step/);
    assert.match(read(dir, ".cursor/rules/my-app.mdc"), /alwaysApply: true/);
    for (const f of files) assert.doesNotMatch(read(dir, f), /\{\{/, `placeholder sin resolver en ${f}`);
    assert.equal(readState(dir).profile, "lite");
  } finally {
    rmSync(box, { recursive: true, force: true });
  }
});

test("init writes UTF-8 without BOM and LF only", () => {
  const box = sandbox();
  try {
    harness(box, "init", "enc");
    const dir = join(box, "enc");
    for (const f of walk(dir)) {
      const buf = readFileSync(join(dir, f));
      assert.ok(!(buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf), `BOM en ${f}`);
      if (!f.endsWith(".cmd")) assert.ok(!buf.includes(0x0d), `CR en ${f}`);
    }
  } finally {
    rmSync(box, { recursive: true, force: true });
  }
});

test("init --profile sdd seeds the control plane and passes harness validate", () => {
  const box = sandbox();
  try {
    const r = harness(box, "init", "big", "--profile", "sdd");
    assert.equal(r.status, 0, r.out);
    const dir = join(box, "big");
    for (const f of ["feature_list.json", "harness.config.json", "init.mjs", "knowledge/unvalidated.md", "docs/conventions.md", "CHECKPOINTS.md"])
      assert.ok(existsSync(join(dir, f)), `falta ${f}`);
    assert.match(read(dir, "AGENTS.md"), /## Flujo SDD/);
    const v = harness(dir, "validate");
    assert.equal(v.status, 0, v.out);
  } finally {
    rmSync(box, { recursive: true, force: true });
  }
});

test("init never overwrites existing files", () => {
  const box = sandbox();
  try {
    const dir = join(box, "existing");
    mkdirSync(dir);
    writeFileSync(join(dir, "AGENTS.md"), "# Mine\n", "utf8");
    const r = harness(box, "init", "existing");
    assert.equal(r.status, 0, r.out);
    assert.equal(read(dir, "AGENTS.md"), "# Mine\n");
    assert.match(r.out, /AGENTS\.md/);
  } finally {
    rmSync(box, { recursive: true, force: true });
  }
});

test("init --dry-run writes nothing", () => {
  const box = sandbox();
  try {
    const r = harness(box, "init", "ghost", "--dry-run");
    assert.equal(r.status, 0, r.out);
    assert.ok(!existsSync(join(box, "ghost")));
  } finally {
    rmSync(box, { recursive: true, force: true });
  }
});

test("sync requires --core-only", () => {
  const box = sandbox();
  try {
    harness(box, "init", "p");
    const r = harness(box, "sync", "p");
    assert.notEqual(r.status, 0);
    assert.match(r.out, /--core-only/);
  } finally {
    rmSync(box, { recursive: true, force: true });
  }
});

test("sync --core-only is a dry run by default", () => {
  const box = sandbox();
  try {
    harness(box, "init", "p");
    const dir = join(box, "p");
    ageBlock(dir, "AGENTS.md", "old core rules");
    const before = snapshot(dir);
    const r = harness(box, "sync", "p", "--core-only");
    assert.equal(r.status, 0, r.out);
    assert.match(r.out, /actualizar.*AGENTS\.md/);
    assert.deepEqual(snapshot(dir), before);
  } finally {
    rmSync(box, { recursive: true, force: true });
  }
});

test("sync --write updates an untouched core block, keeps the project's sections, backs up, and is idempotent", () => {
  const box = sandbox();
  try {
    harness(box, "init", "p");
    const dir = join(box, "p");
    writeFileSync(join(dir, "AGENTS.md"), read(dir, "AGENTS.md").replace("- Lenguaje / runtime: TODO", "- Lenguaje / runtime: Rust"), "utf8");
    ageBlock(dir, "AGENTS.md", "old core rules");
    const r = harness(box, "sync", "p", "--core-only", "--write");
    assert.equal(r.status, 0, r.out);
    const agents = read(dir, "AGENTS.md");
    assert.match(agents, /## Reglas duras/);
    assert.doesNotMatch(agents, /old core rules/);
    assert.match(agents, /- Lenguaje \/ runtime: Rust/);
    const backups = walk(join(dir, ".harness/backup"));
    assert.equal(backups.length, 1, backups.join(", "));
    assert.match(read(join(dir, ".harness/backup"), backups[0]), /old core rules/);

    const before = snapshot(dir);
    const again = harness(box, "sync", "p", "--core-only", "--write");
    assert.equal(again.status, 0, again.out);
    assert.doesNotMatch(again.out, /actualizar|crear/);
    assert.deepEqual(snapshot(dir), before);
  } finally {
    rmSync(box, { recursive: true, force: true });
  }
});

test("sync --write updates an untouched managed file", () => {
  const box = sandbox();
  try {
    harness(box, "init", "p");
    const dir = join(box, "p");
    writeFileSync(join(dir, "CLAUDE.md"), "old pointer\n", "utf8");
    const state = readState(dir);
    state.managed["CLAUDE.md"] = sha("old pointer\n");
    writeState(dir, state);
    harness(box, "sync", "p", "--core-only", "--write");
    assert.match(read(dir, "CLAUDE.md"), /AGENTS\.md/);
  } finally {
    rmSync(box, { recursive: true, force: true });
  }
});

test("sync never overwrites files the user edited", () => {
  const box = sandbox();
  try {
    harness(box, "init", "p");
    const dir = join(box, "p");
    writeFileSync(join(dir, "CLAUDE.md"), "my own pointer\n", "utf8");
    const r = harness(box, "sync", "p", "--core-only", "--write");
    assert.equal(r.status, 0, r.out);
    assert.equal(read(dir, "CLAUDE.md"), "my own pointer\n");
    assert.match(r.out, /editado.*CLAUDE\.md/);
  } finally {
    rmSync(box, { recursive: true, force: true });
  }
});

test("sync never touches LESSONS.md, ERRORS.md or knowledge/, even with --force", () => {
  const box = sandbox();
  try {
    harness(box, "init", "p");
    const dir = join(box, "p");
    writeFileSync(join(dir, "docs/harness/LESSONS.md"), "# my lessons\n", "utf8");
    writeFileSync(join(dir, "docs/harness/ERRORS.md"), "# my errors\n", "utf8");
    harness(box, "sync", "p", "--core-only", "--write", "--force");
    assert.equal(read(dir, "docs/harness/LESSONS.md"), "# my lessons\n");
    assert.equal(read(dir, "docs/harness/ERRORS.md"), "# my errors\n");

    harness(box, "init", "sdd-p", "--profile", "sdd");
    const sdd = join(box, "sdd-p");
    writeFileSync(join(sdd, "knowledge/global.md"), "# my knowledge\n", "utf8");
    rmSync(join(sdd, "knowledge/domain.md"));
    harness(box, "sync", "sdd-p", "--core-only", "--write", "--force");
    assert.equal(read(sdd, "knowledge/global.md"), "# my knowledge\n");
    assert.ok(!existsSync(join(sdd, "knowledge/domain.md")));
  } finally {
    rmSync(box, { recursive: true, force: true });
  }
});

test("doctor is read-only and flags missing core files, BOM, CRLF and an unconfigured gate", () => {
  const box = sandbox();
  try {
    harness(box, "init", "p");
    const dir = join(box, "p");
    const fresh = harness(box, "doctor", "p");
    assert.equal(fresh.status, 0, fresh.out);
    assert.match(fresh.out, /gate/i);

    writeFileSync(join(dir, "docs/harness/LESSONS.md"), "\uFEFF# lessons\n", "utf8");
    writeFileSync(join(dir, "AGENTS.md"), read(dir, "AGENTS.md").replace(/\n/g, "\r\n"), "utf8");
    rmSync(join(dir, "CLAUDE.md"));
    const before = snapshot(dir);
    const r = harness(box, "doctor", "p");
    assert.equal(r.status, 1, r.out);
    assert.match(r.out, /BOM.*LESSONS\.md|LESSONS\.md.*BOM/);
    assert.match(r.out, /CRLF.*AGENTS\.md|AGENTS\.md.*CRLF/);
    assert.match(r.out, /CLAUDE\.md/);
    assert.deepEqual(snapshot(dir), before);
  } finally {
    rmSync(box, { recursive: true, force: true });
  }
});

test("doctor warns (not errors) when state.json is missing but AGENTS.md and docs/harness/ exist", () => {
  const box = sandbox();
  try {
    harness(box, "init", "p");
    const dir = join(box, "p");
    rmSync(join(dir, ".harness/state.json"));
    const before = snapshot(dir);
    const r = harness(box, "doctor", "p");
    assert.equal(r.status, 0, r.out);
    assert.match(r.out, /\[WARN\].*armado a mano.*sin adoptar con init/);
    assert.doesNotMatch(r.out, /\[FAIL\].*state\.json/);
    assert.deepEqual(snapshot(dir), before);

    const empty = join(box, "empty");
    mkdirSync(empty);
    const bare = harness(box, "doctor", "empty");
    assert.equal(bare.status, 1, bare.out);
    assert.match(bare.out, /\[FAIL\].*state\.json.*no fue adoptado con harness init/);
  } finally {
    rmSync(box, { recursive: true, force: true });
  }
});
