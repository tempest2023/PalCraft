import { z } from "zod";

const GltfDocumentSchema = z.object({
  asset: z.object({ version: z.string() }),
  nodes: z.array(z.unknown()).optional(),
  meshes: z.array(z.object({ primitives: z.array(z.object({
    mode: z.number().int().optional(),
    indices: z.number().int().optional(),
    attributes: z.record(z.string(), z.number().int()).optional(),
  })) })).optional(),
  accessors: z.array(z.object({ count: z.number().int().nonnegative() }).passthrough()).optional(),
  materials: z.array(z.unknown()).optional(),
  textures: z.array(z.unknown()).optional(),
  skins: z.array(z.object({ joints: z.array(z.number().int()) })).optional(),
  animations: z.array(z.object({ name: z.string().optional() }).passthrough()).optional(),
}).passthrough();

export const ModelInspectionSchema = z.object({
  format: z.enum(["glb", "gltf"]),
  gltfVersion: z.string(),
  byteLength: z.number().int().nonnegative(),
  triangleCount: z.number().int().nonnegative(),
  nodeCount: z.number().int().nonnegative(),
  meshCount: z.number().int().nonnegative(),
  materialCount: z.number().int().nonnegative(),
  textureCount: z.number().int().nonnegative(),
  boneCount: z.number().int().nonnegative(),
  animationNames: z.array(z.string()),
});

export const ModelBudgetSchema = z.object({
  maxBytes: z.number().int().positive(),
  maxTriangles: z.number().int().positive(),
  maxNodes: z.number().int().positive(),
  maxMaterials: z.number().int().positive(),
  maxTextures: z.number().int().positive(),
  maxBones: z.number().int().positive(),
  maxAnimations: z.number().int().positive(),
});

export const defaultModelBudget = ModelBudgetSchema.parse({
  maxBytes: 25 * 1024 * 1024,
  maxTriangles: 100_000,
  maxNodes: 320,
  maxMaterials: 32,
  maxTextures: 32,
  maxBones: 160,
  maxAnimations: 48,
});

export type ModelInspection = z.infer<typeof ModelInspectionSchema>;

function inspectDocument(input: unknown, format: "glb" | "gltf", byteLength: number): ModelInspection {
  const document = GltfDocumentSchema.parse(input);
  const accessors = document.accessors ?? [];
  let triangleCount = 0;
  for (const mesh of document.meshes ?? []) {
    for (const primitive of mesh.primitives) {
      if ((primitive.mode ?? 4) !== 4) continue;
      const indexedCount = primitive.indices === undefined ? undefined : accessors[primitive.indices]?.count;
      const positionAccessor = primitive.attributes?.POSITION;
      const vertexCount = positionAccessor === undefined ? 0 : (accessors[positionAccessor]?.count ?? 0);
      triangleCount += Math.floor((indexedCount ?? vertexCount) / 3);
    }
  }
  return ModelInspectionSchema.parse({
    format,
    gltfVersion: document.asset.version,
    byteLength,
    triangleCount,
    nodeCount: document.nodes?.length ?? 0,
    meshCount: document.meshes?.length ?? 0,
    materialCount: document.materials?.length ?? 0,
    textureCount: document.textures?.length ?? 0,
    boneCount: Math.max(0, ...(document.skins ?? []).map((skin) => skin.joints.length)),
    animationNames: (document.animations ?? []).map((animation, index) => animation.name?.trim() || `animation-${index}`),
  });
}

export function inspectGlb(bytes: Uint8Array): ModelInspection {
  if (bytes.byteLength < 20) throw new Error("GLB is too small");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, true) !== 0x46546c67) throw new Error("Invalid GLB magic");
  if (view.getUint32(4, true) !== 2) throw new Error("Only GLB version 2 is supported");
  if (view.getUint32(8, true) !== bytes.byteLength) throw new Error("GLB declared length does not match file length");

  let offset = 12;
  let json: unknown;
  while (offset + 8 <= bytes.byteLength) {
    const chunkLength = view.getUint32(offset, true);
    const chunkType = view.getUint32(offset + 4, true);
    offset += 8;
    if (offset + chunkLength > bytes.byteLength) throw new Error("GLB chunk exceeds file length");
    if (chunkType === 0x4e4f534a && json === undefined) {
      const text = new TextDecoder().decode(bytes.subarray(offset, offset + chunkLength)).replace(/[\u0000\u0020]+$/g, "");
      json = JSON.parse(text) as unknown;
    }
    offset += chunkLength;
  }
  if (json === undefined) throw new Error("GLB has no JSON chunk");
  return inspectDocument(json, "glb", bytes.byteLength);
}

export function inspectGltfJson(text: string, byteLength = new TextEncoder().encode(text).byteLength): ModelInspection {
  return inspectDocument(JSON.parse(text) as unknown, "gltf", byteLength);
}

export function modelBudgetErrors(inspection: ModelInspection, budget = defaultModelBudget) {
  const errors: string[] = [];
  if (inspection.byteLength > budget.maxBytes) errors.push(`file bytes ${inspection.byteLength} > ${budget.maxBytes}`);
  if (inspection.triangleCount > budget.maxTriangles) errors.push(`triangles ${inspection.triangleCount} > ${budget.maxTriangles}`);
  if (inspection.nodeCount > budget.maxNodes) errors.push(`nodes ${inspection.nodeCount} > ${budget.maxNodes}`);
  if (inspection.materialCount > budget.maxMaterials) errors.push(`materials ${inspection.materialCount} > ${budget.maxMaterials}`);
  if (inspection.textureCount > budget.maxTextures) errors.push(`textures ${inspection.textureCount} > ${budget.maxTextures}`);
  if (inspection.boneCount > budget.maxBones) errors.push(`bones ${inspection.boneCount} > ${budget.maxBones}`);
  if (inspection.animationNames.length > budget.maxAnimations) errors.push(`animations ${inspection.animationNames.length} > ${budget.maxAnimations}`);
  return errors;
}
