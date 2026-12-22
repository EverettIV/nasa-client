import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { clampZoom, pinchZoom, pointerDistance, stepZoom, ZOOM_MAX, ZOOM_MIN } from "./apodZoom.js";

describe("APOD lightbox zoom helpers", () => {
  it("clamps zoom to the fit-to-screen range", () => {
    assert.equal(clampZoom(0.2), ZOOM_MIN);
    assert.equal(clampZoom(9), ZOOM_MAX);
    assert.equal(clampZoom("nope"), ZOOM_MIN);
    assert.equal(clampZoom(1.25), 1.25);
  });

  it("steps zoom in and out without leaving the allowed range", () => {
    assert.equal(stepZoom(1, 1), 1.5);
    assert.equal(stepZoom(1, -1), 1);
    assert.equal(stepZoom(4, 1), 4);
    assert.equal(stepZoom(3.8, 1), 4);
  });

  it("scales pinch gestures from the starting zoom and finger distance", () => {
    assert.equal(pinchZoom(1, 100, 200), 2);
    assert.equal(pinchZoom(2, 80, 40), 1);
    assert.equal(pinchZoom(1.5, 0, 40), 1.5);
    assert.equal(pointerDistance({ x: 0, y: 0 }, { x: 3, y: 4 }), 5);
  });
});
