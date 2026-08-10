import { describe, expect, it } from "vitest";
import { resolveAcquisitionChannel } from "./attribution";

describe("acquisition attribution", () => {
  it("prefers explicit campaign parameters over the referrer", () => {
    expect(resolveAcquisitionChannel(
      "https://palcraft.example/?utm_source=bilibili&utm_campaign=launch",
      "https://github.com/tempest2023/PalCraft",
    )).toBe("bilibili");
  });

  it("supports compact source links", () => {
    expect(resolveAcquisitionChannel("https://palcraft.example/?src=xhs")).toBe("xiaohongshu");
  });

  it("falls back to a recognized referring domain", () => {
    expect(resolveAcquisitionChannel(
      "https://palcraft.example/",
      "https://www.bilibili.com/video/BV1example",
    )).toBe("bilibili");
  });

  it("uses the packaged distribution channel for desktop builds", () => {
    expect(resolveAcquisitionChannel("tauri://localhost", "", "github_release")).toBe("github");
  });

  it("does not invent an attribution when the source is unknown", () => {
    expect(resolveAcquisitionChannel("https://palcraft.example/", "https://example.net/post"))
      .toBe("direct_unknown");
  });
});
