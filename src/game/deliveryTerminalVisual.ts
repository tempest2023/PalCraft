import * as THREE from "three";
import type { SceneDefinition, SensorZone } from "../content/schemas";

type ScenePointAdapter = (x: number, y: number) => THREE.Vector3;

export interface DeliveryTerminalVisual {
  group: THREE.Group;
  trigger: () => void;
  update: (elapsedSeconds: number, reducedMotion: boolean) => void;
}

const vertexShader = /* glsl */`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */`
  uniform vec3 uAccent;
  uniform vec3 uBoundary;
  uniform float uTime;
  uniform float uPulse;
  uniform float uMotion;
  varying vec2 vUv;

  void main() {
    vec2 centered = vUv - 0.5;
    float nearestEdge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
    float edge = 1.0 - smoothstep(0.015, 0.085, nearestEdge);
    float laneWave = sin((vUv.x * 8.0 - vUv.y * 1.8 - uTime * 0.42 * uMotion) * 6.28318) * 0.5 + 0.5;
    laneWave = smoothstep(0.77, 1.0, laneWave) * smoothstep(0.02, 0.26, vUv.y) * smoothstep(0.98, 0.72, vUv.y);
    float scanPosition = fract(uTime * 0.24 * uMotion);
    float scan = 1.0 - smoothstep(0.0, 0.18, abs(vUv.x - scanPosition));
    float pulseRing = 1.0 - smoothstep(0.03, 0.11, abs(length(centered * vec2(1.0, 3.2)) - uPulse * 0.72));
    vec3 color = mix(uBoundary, uAccent, 0.42 + edge * 0.48 + laneWave * 0.2);
    float alpha = 0.19 + edge * 0.4 + laneWave * 0.11 + scan * 0.08 + pulseRing * uPulse * 0.46;
    gl_FragColor = vec4(color, min(alpha, 0.88));
  }
`;

function zoneSize(zone: SensorZone) {
  return zone.geometry.shape === "rectangle"
    ? { width: zone.geometry.width, height: zone.geometry.height }
    : { width: zone.geometry.radius * 2, height: zone.geometry.radius * 2 };
}

export function buildDeliveryTerminalVisual(
  zone: SensorZone,
  palette: SceneDefinition["palette"],
  toScene: ScenePointAdapter,
): DeliveryTerminalVisual {
  const { width, height } = zoneSize(zone);
  const group = new THREE.Group();
  group.name = "delivery-terminal:energy-gate";
  group.position.copy(toScene(zone.geometry.x, zone.geometry.y));
  group.position.z = -1.28;
  group.rotation.z = zone.geometry.shape === "rectangle" ? -zone.geometry.angle : 0;

  const uniforms = {
    uAccent: { value: new THREE.Color(palette.accent) },
    uBoundary: { value: new THREE.Color(palette.boundary) },
    uTime: { value: 0 },
    uPulse: { value: 0 },
    uMotion: { value: 1 },
  };
  const field = new THREE.Mesh(
    zone.geometry.shape === "rectangle"
      ? new THREE.PlaneGeometry(width, height)
      : new THREE.CircleGeometry(width / 2, 64),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
    }),
  );
  field.name = "delivery-terminal:shader-field";
  group.add(field);

  const railMaterial = new THREE.MeshBasicMaterial({
    color: palette.accent,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  for (const railY of [-height / 2 + 4, height / 2 - 4]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(width - 14, 5, 3), railMaterial);
    rail.name = "delivery-terminal:3d-rail";
    rail.position.set(0, railY, 1.4);
    group.add(rail);
  }

  const nodeMaterial = new THREE.MeshStandardMaterial({
    color: palette.accent,
    emissive: new THREE.Color(palette.accent).multiplyScalar(0.24),
    roughness: 0.36,
    metalness: 0.22,
    depthWrite: false,
  });
  for (const x of [-width / 2 + 18, width / 2 - 18]) {
    for (const y of [-height / 2 + 12, height / 2 - 12]) {
      const node = new THREE.Mesh(new THREE.OctahedronGeometry(8, 0), nodeMaterial);
      node.name = "delivery-terminal:beacon-node";
      node.position.set(x, y, 4);
      group.add(node);
    }
  }

  const arrowGeometry = new THREE.BufferGeometry();
  arrowGeometry.setAttribute("position", new THREE.Float32BufferAttribute([
    0, 13, 0,
    -10, -8, 0,
    10, -8, 0,
  ], 3));
  arrowGeometry.setIndex([0, 1, 2]);
  arrowGeometry.computeVertexNormals();
  const arrows: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  const arrowCount = Math.max(5, Math.min(9, Math.floor(width / 84)));
  for (let index = 0; index < arrowCount; index += 1) {
    const material = new THREE.MeshBasicMaterial({ color: palette.accent, transparent: true, opacity: 0.32, depthWrite: false });
    const arrow = new THREE.Mesh(arrowGeometry, material);
    arrow.name = "delivery-terminal:flow-chevron";
    arrow.position.set(-width * 0.38 + index * (width * 0.76 / Math.max(1, arrowCount - 1)), -5, 2);
    group.add(arrow);
    arrows.push(arrow);
  }

  let lastTime = 0;
  let triggeredAt = Number.NEGATIVE_INFINITY;
  return {
    group,
    trigger: () => {
      triggeredAt = lastTime;
      uniforms.uPulse.value = 1;
    },
    update: (elapsedSeconds, reducedMotion) => {
      lastTime = elapsedSeconds;
      uniforms.uTime.value = elapsedSeconds;
      uniforms.uMotion.value = reducedMotion ? 0 : 1;
      const pulseAge = Math.max(0, elapsedSeconds - triggeredAt);
      uniforms.uPulse.value = triggeredAt > 0 && pulseAge < 0.72 ? 1 - pulseAge / 0.72 : 0;
      arrows.forEach((arrow, index) => {
        const wave = reducedMotion ? 0 : Math.sin(elapsedSeconds * 3.2 - index * 0.62);
        arrow.position.y = -5 + wave * 7;
        arrow.material.opacity = 0.28 + (wave + 1) * 0.11 + uniforms.uPulse.value * 0.24;
        arrow.scale.setScalar(1 + uniforms.uPulse.value * 0.22);
      });
      group.children.forEach((child) => {
        if (child.name !== "delivery-terminal:beacon-node") return;
        child.rotation.z = reducedMotion ? 0 : elapsedSeconds * 0.46;
        child.scale.setScalar(1 + uniforms.uPulse.value * 0.36);
      });
    },
  };
}
