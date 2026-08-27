import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { PATHS, VALID_STATUS, type FeatureStatus } from "./config.ts";

export interface Feature {
  id: number;
  name: string;
  title?: string;
  description?: string;
  acceptance?: string[];
  sdd?: boolean;
  status: FeatureStatus;
}

export interface FeatureList {
  project?: string;
  description?: string;
  rules?: Record<string, unknown>;
  features: Feature[];
}

export function readFeatures(): FeatureList {
  if (!existsSync(PATHS.features)) throw new Error(`No se encuentra ${PATHS.features}`);
  return JSON.parse(readFileSync(PATHS.features, "utf8")) as FeatureList;
}

export function writeFeatures(data: FeatureList): void {
  writeFileSync(PATHS.features, JSON.stringify(data, null, 2) + "\n", "utf8");
}

export function findFeature(data: FeatureList, name: string): Feature | undefined {
  return data.features.find((f) => f.name === name);
}

export function checkInvariants(data: FeatureList): string[] {
  const errors: string[] = [];
  const inProgress = data.features.filter((f) => f.status === "in_progress");
  if (inProgress.length > 1) errors.push(`Hay ${inProgress.length} features en in_progress (máximo 1)`);
  for (const f of data.features) {
    if (!VALID_STATUS.includes(f.status)) errors.push(`Estado inválido en feature ${f.id}: ${f.status}`);
    if (f.sdd && !VALID_STATUS.includes(f.status))
      errors.push(`Feature ${f.id} tiene estado no válido`);
  }
  return errors;
}

export type NextAction =
  | { kind: "spec_author"; feature: string }
  | { kind: "await_approval"; feature: string }
  | { kind: "implementer"; feature: string }
  | { kind: "reviewer"; feature: string }
  | { kind: "idle" };

export function decideNext(data: FeatureList): NextAction {
  const pending = data.features.find((f) => f.status === "pending" && f.sdd);
  if (pending) return { kind: "spec_author", feature: pending.name };
  const specReady = data.features.find((f) => f.status === "spec_ready");
  if (specReady) return { kind: "await_approval", feature: specReady.name };
  const inProgress = data.features.find((f) => f.status === "in_progress");
  if (inProgress) {
    const impl = resolve(PATHS.progressDir, `impl_${inProgress.name}.md`);
    const review = resolve(PATHS.progressDir, `review_${inProgress.name}.md`);
    if (existsSync(review)) return { kind: "reviewer", feature: inProgress.name };
    if (existsSync(impl)) return { kind: "reviewer", feature: inProgress.name };
    return { kind: "implementer", feature: inProgress.name };
  }
  return { kind: "idle" };
}
