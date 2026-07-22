import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { PalVisualPool } from "./palVisualPool";

describe("PalVisualPool", () => {
  it("reuses a released mesh and shared visual resources", () => {
    const pool = new PalVisualPool();
    const texture = new THREE.Texture();
    const first = pool.acquire({ key: "lamball", size: 96, texture });
    const second = pool.acquire({ key: "lamball", size: 96, texture });

    expect(first).not.toBe(second);
    expect(first.geometry).toBe(second.geometry);
    expect(first.material).toBe(second.material);
    expect(pool.release("lamball", first)).toBe(true);
    expect(pool.release("lamball", first)).toBe(false);

    const reused = pool.acquire({ key: "lamball", size: 96, texture });
    expect(reused).toBe(first);
    expect(reused.visible).toBe(true);
    expect(reused.scale.toArray()).toEqual([1, 1, 1]);
    pool.dispose();
    texture.dispose();
  });

  it("updates the shared material and disposes one resource per species", () => {
    const pool = new PalVisualPool();
    const generated = new THREE.Texture();
    const atlas = new THREE.Texture();
    const lamball = pool.acquire({ key: "lamball", size: 96, texture: generated });
    const cattiva = pool.acquire({ key: "cattiva", size: 112, texture: generated });
    const lamballGeometryDispose = vi.spyOn(lamball.geometry, "dispose");
    const lamballMaterialDispose = vi.spyOn(lamball.material, "dispose");
    const cattivaGeometryDispose = vi.spyOn(cattiva.geometry, "dispose");
    const cattivaMaterialDispose = vi.spyOn(cattiva.material, "dispose");

    expect(pool.update("lamball", atlas)).toBe(true);
    expect(lamball.material.map).toBe(atlas);
    expect(pool.update("missing", atlas)).toBe(false);
    expect(pool.dispose()).toEqual({ resources: 2, meshes: 2 });

    for (const spy of [
      lamballGeometryDispose,
      lamballMaterialDispose,
      cattivaGeometryDispose,
      cattivaMaterialDispose,
    ]) expect(spy).toHaveBeenCalledTimes(1);
    generated.dispose();
    atlas.dispose();
  });

  it("uses a 0.5px outline by default and updates existing and future materials", () => {
    const pool = new PalVisualPool();
    const texture = new THREE.Texture();
    const lamball = pool.acquire({ key: "lamball", size: 96, texture });

    expect(lamball.material.userData.palOutlineWidth.value).toBe(0.5);
    expect(pool.setOutlineWidth(2.4)).toBe(2.4);
    expect(lamball.material.userData.palOutlineWidth.value).toBe(2.4);

    const cattiva = pool.acquire({ key: "cattiva", size: 96, texture });
    expect(cattiva.material.userData.palOutlineWidth.value).toBe(2.4);
    expect(pool.setOutlineWidth(99)).toBe(6);
    expect(cattiva.material.userData.palOutlineWidth.value).toBe(6);
    pool.dispose();
    texture.dispose();
  });
});
