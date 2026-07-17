import { describe, expect, it } from "vitest";
import { defaultModelBudget, inspectGlb, inspectGltfJson, modelBudgetErrors } from "./modelInspector";

function makeGlb(document: unknown) {
  const source = new TextEncoder().encode(JSON.stringify(document));
  const paddedLength = Math.ceil(source.length / 4) * 4;
  const bytes = new Uint8Array(20 + paddedLength);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, bytes.length, true);
  view.setUint32(12, paddedLength, true);
  view.setUint32(16, 0x4e4f534a, true);
  bytes.fill(0x20, 20);
  bytes.set(source, 20);
  return bytes;
}

const sample = {
  asset: { version: "2.0" },
  nodes: [{ mesh: 0 }, { name: "root" }],
  accessors: [{ count: 300 }, { count: 12 }],
  meshes: [{ primitives: [{ attributes: { POSITION: 0 } }, { indices: 1 }] }],
  materials: [{}],
  textures: [{ source: 0 }],
  skins: [{ joints: [0, 1] }],
  animations: [{ name: "Idle" }],
};

describe("model inspector", () => {
  it("reads GLB v2 structure and estimates triangle count", () => {
    const result = inspectGlb(makeGlb(sample));
    expect(result.triangleCount).toBe(104);
    expect(result.nodeCount).toBe(2);
    expect(result.boneCount).toBe(2);
    expect(result.animationNames).toEqual(["Idle"]);
  });

  it("reads textual glTF and reports budget failures", () => {
    const result = inspectGltfJson(JSON.stringify(sample));
    expect(result.format).toBe("gltf");
    expect(modelBudgetErrors({ ...result, triangleCount: defaultModelBudget.maxTriangles + 1 })).toContain(`triangles ${defaultModelBudget.maxTriangles + 1} > ${defaultModelBudget.maxTriangles}`);
  });

  it("rejects malformed GLB files", () => {
    expect(() => inspectGlb(new Uint8Array(24))).toThrow(/magic/);
  });
});
