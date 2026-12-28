// The street under Jerusalem, after the stonework of the Western Wall Tunnels and the City of David.
//
// It was modeled and lit in Blender and rendered from two places. The two pictures are projected here on simple walls of the
// same shape, so it keeps the light of the render while the camera goes from the one place to the other.
// Consumers: ./scene.ts.
import { sceneTextureUrl } from "../../common/models";
import { random } from "../../../../../lib/random";
import { loadTexture } from "./assets";
import type { Common, Landscape } from "./landscape";
import { at, HALF_SITE, smooth } from "./math";
import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  EquirectangularReflectionMapping,
  Float32BufferAttribute,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  PMREMGenerator,
  PointLight,
  ShaderMaterial,
  Sprite,
  SpriteMaterial,
  type Scene,
  type Vector3,
  type WebGLRenderer,
} from "./three";

type Point = readonly [number, number, number];

/** The steps up the street: where each begins and ends, and its height. */
const STEPS: readonly { readonly from: number; readonly to: number; readonly height: number }[] = (() => {
  const steps = [];
  let [from, height] = [3.2, 0];
  for (let index = 0; from < 23; index += 1) {
    const to = from + (index % 2 === 0 ? 0.42 : 1.25);
    height += 0.175;
    steps.push({ from, to, height });
    from = to;
  }
  return steps;
})();
const streetHeight = (depth: number): number => STEPS.findLast(({ from }) => depth >= from)?.height ?? 0;

/** One of the two cameras of the render: its place, what it looks at, and half its height and width at a distance of 1. */
function projector(place: Vector3, target: Vector3, halfHeight: number, halfWidth: number): Matrix4 {
  const camera = new PerspectiveCamera((2 * Math.atan(halfHeight) * 180) / Math.PI, halfWidth / halfHeight, 0.05, 80);
  camera.position.copy(place);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  return new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
}

const HALF_STREET = 3.6;
const NEAR = 9;
const FAR = -22.4;
/** Where the walls end and the arch begins. */
const ARCH = 5.15;
const ARCH_PARTS = 40;
const RIBS = [-3.4, 5.2, 11.2, 17.2];
const RIB_DEPTH = 1.15;
const RIB_RADIUS = 3.3;

function walls(): BufferGeometry {
  const points: number[] = [];
  const quad = (a: Point, b: Point, c: Point, d: Point): void => void points.push(...a, ...b, ...c, ...a, ...c, ...d);
  const floor = (left: number, right: number, z0: number, z1: number, y: number): void => quad([left, y, z0], [right, y, z0], [right, y, z1], [left, y, z1]);
  const onArch = (part: number, radius: number, z: number): Point => {
    const angle = (Math.PI * part) / ARCH_PARTS;
    return [-radius * Math.cos(angle), ARCH + radius * Math.sin(angle) * 0.86, z];
  };
  const vault = (radius: number, z0: number, z1: number): void => {
    for (let part = 0; part < ARCH_PARTS; part += 1) quad(onArch(part, radius, z0), onArch(part + 1, radius, z0), onArch(part + 1, radius, z1), onArch(part, radius, z1));
  };
  const ring = (inner: number, outer: number, z: number): void => {
    for (let part = 0; part < ARCH_PARTS; part += 1) quad(onArch(part, inner, z), onArch(part + 1, inner, z), onArch(part + 1, outer, z), onArch(part, outer, z));
  };
  const [site, edge] = [HALF_SITE, HALF_STREET + 0.1];

  // The street around the site, and the site's bottom and sides.
  floor(-edge, edge, NEAR, site, 0);
  floor(-edge, edge, -site, -3.2, 0);
  floor(-edge, -site, site, -site, 0);
  floor(site, edge, site, -site, 0);
  floor(-site, site, site, -site, -0.36);
  for (const side of [-1, 1]) {
    quad([side * site, 0, -site], [side * site, 0, site], [side * site, -0.4, site], [side * site, -0.4, -site]);
    quad([-site, 0, side * site], [site, 0, side * site], [site, -0.4, side * site], [-site, -0.4, side * site]);
    quad([side * HALF_STREET, -0.3, NEAR], [side * HALF_STREET, -0.3, FAR], [side * HALF_STREET, ARCH, FAR], [side * HALF_STREET, ARCH, NEAR]);
  }
  let below = 0;
  for (const { from, to, height } of STEPS) {
    quad([-edge, below, -from], [edge, below, -from], [edge, height, -from], [-edge, height, -from]);
    floor(-edge, edge, -from, -to, height);
    below = height;
  }
  vault(HALF_STREET + 0.12, NEAR, FAR);
  for (const rib of RIBS) {
    const [front, back, foot] = [-rib, -rib - RIB_DEPTH, streetHeight(rib) - 0.2];
    vault(RIB_RADIUS, front, back);
    for (const z of [front, back]) {
      ring(RIB_RADIUS, HALF_STREET + 0.15, z);
      for (const side of [-1, 1]) quad([side * RIB_RADIUS, foot, z], [side * edge, foot, z], [side * edge, ARCH, z], [side * RIB_RADIUS, ARCH, z]);
    }
    for (const side of [-1, 1]) quad([side * RIB_RADIUS, foot, front], [side * RIB_RADIUS, foot, back], [side * RIB_RADIUS, ARCH, back], [side * RIB_RADIUS, ARCH, front]);
  }
  quad([-HALF_STREET - 1, 3, FAR], [HALF_STREET + 1, 3, FAR], [HALF_STREET + 1, 10, FAR], [-HALF_STREET - 1, 10, FAR]);
  return new BufferGeometry().setAttribute("position", new Float32BufferAttribute(points, 3));
}

const WALL_VERTEX = `
varying vec4 onStreet, onSite;
uniform mat4 streetCamera, siteCamera;
void main() {
  vec4 place = modelMatrix * vec4(position, 1.);
  onStreet = streetCamera * place;
  onSite = siteCamera * place;
  gl_Position = projectionMatrix * viewMatrix * place;
}`;

/** The picture of the street, then that of the site, and each where the other shows nothing. */
const WALL_FRAGMENT = `
varying vec4 onStreet, onSite;
uniform sampler2D street, site;
uniform float arrived, flicker;
vec4 seen(sampler2D picture, vec4 p) {
  vec2 u = p.xy / p.w * .5 + .5;
  vec2 edge = smoothstep(vec2(-.02), vec2(.01), u) * smoothstep(vec2(-.02), vec2(.01), 1. - u);
  return vec4(texture2D(picture, clamp(u, .001, .999)).rgb, (p.w > 0. ? 1. : 0.) * edge.x * edge.y);
}
void main() {
  vec4 a = seen(street, onStreet), b = seen(site, onSite);
  float part = clamp(arrived + (1. - a.a) * step(.02, arrived) - (1. - b.a) * step(arrived, .98), 0., 1.);
  gl_FragColor = vec4(mix(a.rgb * a.a, b.rgb * mix(.35, 1., b.a), part) * flicker, 1.);
  #include <colorspace_fragment>
}`;

const BEAM_VERTEX = `
varying vec3 facing, towards;
varying float height;
void main() {
  height = uv.y;
  facing = normalMatrix * normal;
  vec4 place = modelViewMatrix * vec4(position, 1.);
  towards = -place.xyz;
  gl_Position = projectionMatrix * place;
}`;
const BEAM_FRAGMENT = `
varying vec3 facing, towards;
varying float height;
void main() {
  float edge = pow(abs(dot(normalize(facing), normalize(towards))), 2.4);
  gl_FragColor = vec4(vec3(.82, .90, 1.) * edge * .10 * smoothstep(0., .35, height) * (.35 + .65 * height), 1.);
}`;

/** The lamps in the pictures: x, y, z and size of the glow. */
const LAMPS: readonly (readonly [number, number, number, number])[] = [
  ...STEPS.flatMap(({ from, to, height }, index) => (index % 4 === 1 ? [-1, 1].map((side) => [side * 2.75, height + 0.13, -(from + to) / 2 + 0.06, 0.5] as const) : [])),
  ...([[-2, -1.75], [2.05, -1.8], [-1.9, 1.7], [1.95, 1.65]] as const).map(([x, z]) => [x, 0.13, z + 0.06, 0.5] as const),
  ...([[-1, 0.6, 2.25], [1, 1.3, 2.2], [-1, 8.4, 3.4], [1, 8.7, 3.4], [-1, 14.5, 4.7], [1, 14.5, 4.7]] as const).map(([side, depth, y]) => [side * 3.4, y + 0.13, -depth + 0.06, 0.9] as const),
];
/** Those around the site light it as well. */
const LIGHTS = [[-1.95, -1.75], [2.05, -1.8], [-1.9, 1.7], [1.95, 1.65]] as const;
const LIGHT_STRENGTH = 1.1;

export async function createTunnel(scene: Scene, renderer: WebGLRenderer, { glow }: Common, isStill: boolean): Promise<Landscape> {
  const [street, site, light] = await Promise.all([
    loadTexture(sceneTextureUrl("tunnel_street"), { isColor: true }),
    loadTexture(sceneTextureUrl("tunnel_dig"), { isColor: true }),
    loadTexture(sceneTextureUrl("tunnel_light"), { isColor: true }),
  ]);
  const uniforms = {
    street: { value: street },
    site: { value: site },
    streetCamera: { value: projector(at(0.25, 1.85, 6.6), at(-0.1, 2.75, -8), 0.66, 1.05) },
    siteCamera: { value: projector(at(0, 4, 2.9), at(0, 0, 2.9 - 4 / Math.tan((43 * Math.PI) / 180)), 0.76, 1.15) },
    arrived: { value: 0 },
    flicker: { value: 1 },
  };
  scene.add(new Mesh(walls(), new ShaderMaterial({ side: DoubleSide, uniforms, vertexShader: WALL_VERTEX, fragmentShader: WALL_FRAGMENT })));
  scene.background = new Color("#0b0705");
  const reflections = new PMREMGenerator(renderer);
  light.mapping = EquirectangularReflectionMapping;
  scene.environment = reflections.fromEquirectangular(light).texture;
  scene.environmentIntensity = 1.5;
  reflections.dispose();

  const lights = LIGHTS.map(([x, z]) => {
    const lamp = new PointLight("#ffac66", LIGHT_STRENGTH, 4.5, 1.8);
    lamp.position.set(x, 0.35, z);
    return lamp;
  });
  const glows = LAMPS.map(([x, y, z, size]) => {
    const sprite = new Sprite(new SpriteMaterial({ map: glow, color: "#ff8a30", blending: AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.5, toneMapped: false }));
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(size);
    return { sprite, size, shift: random.next() * 9 };
  });
  /** Daylight that falls in from above. */
  const beam = new Mesh(
    new CylinderGeometry(0.5, 1.9, 7.4, 48, 1, true),
    new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, vertexShader: BEAM_VERTEX, fragmentShader: BEAM_FRAGMENT }),
  );
  beam.position.set(-0.15, 3.7, 0.1);
  scene.add(beam, ...lights, ...glows.map(({ sprite }) => sprite));

  return {
    sun: { color: "#dfe9ff", strength: 3.4 },
    step: (arrived, time) => {
      uniforms.arrived.value = smooth(0.35, 0.8, arrived);
      if (isStill) return;
      uniforms.flicker.value = 0.985 * (1 + 0.035 * Math.sin(time * 9.1) * Math.sin(time * 5.3 + 1));
      for (const { sprite, size, shift } of glows) {
        const strength = 0.86 + 0.2 * Math.sin(time * 11 + shift) * Math.sin(time * 7.3 + shift * 2);
        sprite.material.opacity = 0.46 * strength;
        sprite.scale.setScalar(size * (0.9 + 0.1 * strength));
      }
      for (const [index, lamp] of lights.entries()) lamp.intensity = LIGHT_STRENGTH * (0.9 + 0.16 * Math.sin(time * 10 + index * 2) * Math.sin(time * 6.1 + index));
    },
  };
}
