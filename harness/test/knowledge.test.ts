import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const RUN = resolve(import.meta.dirname, "..", "run.ts");

function entry(id: string, category: string, status: string, title: string): string {
  return [
    "<!-- knowledge-entry",
    `id: ${id}`,
    `category: ${category}`,
    "confidence: high",
    `status: ${status}`,
    "source: test",
    "created: 2026-01-01T00:00:00.000Z",
    "-->",
    `## ${title}`,
    `${title} body.`,
    "",
  ].join("\n");
}

function project(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), "harness-knowledge-"));
  for (const [rel, txt] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), txt, "utf8");
  }
  return dir;
}

function harness(dir: string, ...args: string[]) {
  const r = spawnSync(process.execPath, ["--experimental-strip-types", RUN, ...args], { cwd: dir, encoding: "utf8" });
  return { status: r.status, out: (r.stdout || "") + (r.stderr || "") };
}

const read = (dir: string, rel: string) => readFileSync(join(dir, rel), "utf8");

test("learn supersede marks a TRUSTED entry SUPERSEDED in its own file", () => {
  const dir = project({
    "knowledge/global.md": "# Global\n\nPreámbulo propio del proyecto.\n\n" + entry("GLOB-001", "global", "TRUSTED", "Old rule"),
  });
  try {
    const r = harness(dir, "learn", "supersede", "GLOB-001", "--by", "GLOB-002");
    assert.equal(r.status, 0, r.out);
    const txt = read(dir, "knowledge/global.md");
    assert.match(txt, /id: GLOB-001[\s\S]*status: SUPERSEDED/);
    assert.match(txt, /supersededBy:GLOB-002/);
    assert.match(txt, /Preámbulo propio del proyecto\./);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("learn supersede still works for UNVALIDATED entries", () => {
  const dir = project({ "knowledge/unvalidated.md": "# Unvalidated\n\n" + entry("ARCH-001", "architecture", "UNVALIDATED", "Guess") });
  try {
    const r = harness(dir, "learn", "supersede", "ARCH-001", "--by", "ARCH-002");
    assert.equal(r.status, 0, r.out);
    assert.match(read(dir, "knowledge/unvalidated.md"), /status: SUPERSEDED/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("learn supersede finds entries in per-agent knowledge bases", () => {
  const dir = project({ "agents/reviewer_kb.md": "# reviewer\n\n" + entry("AGENT-001", "agent", "TRUSTED", "Reviewer habit") });
  try {
    const r = harness(dir, "learn", "supersede", "AGENT-001");
    assert.equal(r.status, 0, r.out);
    assert.match(read(dir, "agents/reviewer_kb.md"), /status: SUPERSEDED/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("context drops SUPERSEDED entries and never presents UNVALIDATED as trusted", () => {
  const dir = project({
    "knowledge/global.md":
      "# Global\n\n" + entry("GLOB-001", "global", "SUPERSEDED", "Stale rule") + "\n" + entry("GLOB-002", "global", "TRUSTED", "Current rule"),
    "knowledge/unvalidated.md":
      "# Unvalidated\n\n" +
      entry("ARCH-001", "architecture", "UNVALIDATED", "Pending guess") +
      "\n" +
      entry("ARCH-002", "architecture", "SUPERSEDED", "Dropped guess"),
  });
  try {
    const r = harness(dir, "context", "leader");
    assert.equal(r.status, 0, r.out);
    assert.match(r.out, /1 entrada\(s\) UNVALIDATED/);
    const bundle = read(dir, "progress/context_leader.md");
    assert.doesNotMatch(bundle, /Stale rule/);
    assert.doesNotMatch(bundle, /Dropped guess/);
    assert.match(bundle, /### knowledge\/global\.md \[TRUSTED\][\s\S]*Current rule/);
    const unvalIdx = bundle.indexOf("UNVALIDATED — NO es regla autoritativa");
    assert.ok(unvalIdx > 0, "falta la sección UNVALIDATED");
    assert.ok(bundle.indexOf("Pending guess") > unvalIdx, "Pending guess debe ir bajo la etiqueta UNVALIDATED");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("context keeps hand-written trusted files that have no structured entries", () => {
  const dir = project({ "knowledge/global.md": "# Global\n\nRegla escrita a mano.\n" });
  try {
    harness(dir, "context", "leader");
    assert.match(read(dir, "progress/context_leader.md"), /Regla escrita a mano\./);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("context lists project docs by authority and leaves historical out by default", () => {
  const config = {
    projectDocs: {
      current: ["docs/vigente.md"],
      domain: ["docs/dominio.md"],
      historical: ["docs/historico/viejo.md"],
    },
  };
  const dir = project({
    "harness.config.json": JSON.stringify(config),
    "docs/vigente.md": "VIGENTE-TXT\n",
    "docs/dominio.md": "DOMINIO-TXT\n",
    "docs/historico/viejo.md": "HISTORICO-TXT\n",
  });
  try {
    harness(dir, "context", "implementer");
    const bundle = read(dir, "progress/context_implementer.md");
    const cur = bundle.indexOf("VIGENTE-TXT");
    const dom = bundle.indexOf("DOMINIO-TXT");
    assert.ok(cur > 0 && dom > cur, "vigente debe ir antes que dominio");
    assert.doesNotMatch(bundle, /HISTORICO-TXT/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("context includes historical docs last and non-authoritative when a manifest asks", () => {
  const config = {
    projectDocs: { current: ["docs/vigente.md"], domain: [], historical: ["docs/historico/viejo.md"] },
    contextManifests: { leader: { docs: ["historical", "current"] } },
  };
  const dir = project({
    "harness.config.json": JSON.stringify(config),
    "docs/vigente.md": "VIGENTE-TXT\n",
    "docs/historico/viejo.md": "HISTORICO-TXT\n",
  });
  try {
    harness(dir, "context", "leader");
    const bundle = read(dir, "progress/context_leader.md");
    assert.ok(bundle.indexOf("HISTORICO-TXT") > bundle.indexOf("VIGENTE-TXT"), "histórico va al final");
    assert.match(bundle, /docs\/historico\/viejo\.md \[HISTÓRICO — no autoritativo/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
