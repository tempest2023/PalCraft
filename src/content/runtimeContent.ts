import { z } from "zod";
import { RouteSchema, SceneSchema } from "./schemas";
import { canonicalJson } from "./canonicalJson";

export const RuntimeContentPayloadSchema = z.object({
  schemaVersion: z.literal(1),
  contentVersion: z.string().min(1),
  routes: z.array(RouteSchema).min(1),
  scenes: z.array(SceneSchema).min(1),
});

export const RuntimeContentSchema = RuntimeContentPayloadSchema.extend({
  contentHash: z.string().regex(/^[a-f0-9]{64}$/),
});

export type RuntimeContent = z.infer<typeof RuntimeContentSchema>;

export async function hashRuntimeContentPayload(payload: z.infer<typeof RuntimeContentPayloadSchema>) {
  const bytes = new TextEncoder().encode(canonicalJson(payload));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((value) => value.toString(16).padStart(2, "0")).join("");
}

export async function verifyRuntimeContent(input: unknown): Promise<RuntimeContent> {
  const artifact = RuntimeContentSchema.parse(input);
  const { contentHash, ...payload } = artifact;
  const actualHash = await hashRuntimeContentPayload(RuntimeContentPayloadSchema.parse(payload));
  if (actualHash !== contentHash) throw new Error("Runtime content integrity check failed");
  return artifact;
}

export async function loadRuntimeContent() {
  const response = await fetch("/content/runtime-content.json", { cache: "no-cache" });
  if (!response.ok) throw new Error(`Runtime content returned ${response.status}`);
  return verifyRuntimeContent(await response.json());
}
