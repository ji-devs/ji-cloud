// Loads what the scene is made of: pictures for its surfaces, and the 3D files of the artifacts and the tools.
//
// A 3D file is JSON: v = positions, normals and texture places, packed as Int16; i = triangles, of w bytes a number; and
// c, n, r = pictures for the color, the surface and the shine. All in base64.
// Consumers: ./scene.ts and the parts it makes.
import { rethrowIfCrash } from "../../../../../lib/crash";
import { model3dUrl, pictureUrl, type ModelName, type Tool } from "../../common/models";
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  InterleavedBuffer,
  InterleavedBufferAttribute,
  RepeatWrapping,
  SRGBColorSpace,
  TextureLoader,
  type Texture,
} from "./three";

export interface Model {
  readonly geometry: BufferGeometry;
  readonly color: Texture;
  /** null for a photo, which is a flat tile. */
  readonly surface: { readonly normal: Texture; readonly shine: Texture } | null;
  /** Stands up, such as a jar; anything else lies flat. */
  readonly stands: boolean;
  readonly isGlass: boolean;
}

interface TextureKind {
  readonly isColor?: boolean;
  readonly repeats?: boolean;
}

const loader = new TextureLoader();

export async function loadTexture(url: string, { isColor = false, repeats = false }: TextureKind = {}): Promise<Texture> {
  const texture = await loader.loadAsync(url);
  if (isColor) texture.colorSpace = SRGBColorSpace;
  if (repeats) texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

function bytesOf(base64: string): ArrayBuffer {
  const text = atob(base64);
  const bytes = new Uint8Array(text.length);
  for (let index = 0; index < text.length; index += 1) bytes[index] = text.charCodeAt(index);
  return bytes.buffer;
}

function textIn(file: object, key: string): string {
  const value: unknown = Reflect.get(file, key);
  if (typeof value !== "string") throw new Error(`a 3D file without ${key}`);
  return value;
}

const loaded = new Map<string, Promise<Model>>();

/** The same model again is the same promise, except after it failed. */
export function loadModel(name: ModelName | Tool): Promise<Model> {
  const known = loaded.get(name);
  if (known !== undefined) return known;
  const model = fetchModel(name);
  loaded.set(name, model);
  model.catch((error: unknown) => {
    rethrowIfCrash(error);
    loaded.delete(name);
  });
  return model;
}

async function fetchModel(name: ModelName | Tool): Promise<Model> {
  const response = await fetch(model3dUrl(name));
  if (!response.ok) throw new Error(`no 3D file for ${name}: ${response.status}`);
  const file: unknown = await response.json();
  if (typeof file !== "object" || file === null) throw new Error(`the 3D file for ${name} is no object`);
  const [color, normal, shine] = await Promise.all([loadTexture(textIn(file, "c"), { isColor: true }), loadTexture(textIn(file, "n")), loadTexture(textIn(file, "r"))]);
  const geometry = new BufferGeometry();
  const packed = new InterleavedBuffer(new Int16Array(bytesOf(textIn(file, "v"))), 8);
  geometry.setAttribute("position", new InterleavedBufferAttribute(packed, 3, 0, true));
  geometry.setAttribute("normal", new InterleavedBufferAttribute(packed, 3, 3, true));
  geometry.setAttribute("uv", new InterleavedBufferAttribute(packed, 2, 6, true));
  const triangles = bytesOf(textIn(file, "i"));
  geometry.setIndex(new BufferAttribute(Reflect.get(file, "w") === 2 ? new Uint16Array(triangles) : new Uint32Array(triangles), 1));
  geometry.computeBoundingBox();
  return { geometry, color, surface: { normal, shine }, stands: Reflect.get(file, "stand") === true, isGlass: name === "bottle" };
}

/** A picture as a tile, in its own shape. */
export async function loadPhoto(url: string): Promise<Model> {
  const color = await loadTexture(url, { isColor: true });
  const image: unknown = color.image;
  const shape = image instanceof HTMLImageElement && image.naturalHeight > 0 ? image.naturalWidth / image.naturalHeight : 1;
  return { geometry: new BoxGeometry(Math.min(1, shape), 0.05, Math.min(1, 1 / shape)), color, surface: null, stands: false, isGlass: false };
}

/** Its picture as a tile when the 3D file doesn't load. */
export const loadModelOrPicture = (name: ModelName): Promise<Model> =>
  loadModel(name).catch((error: unknown) => {
    rethrowIfCrash(error);
    return loadPhoto(pictureUrl(name));
  });

export function canvas2d(width: number, height: number): { readonly canvas: HTMLCanvasElement; readonly context: CanvasRenderingContext2D } {
  const canvas = document.createElement("canvas");
  Object.assign(canvas, { width, height });
  const context = canvas.getContext("2d");
  if (context === null) throw new Error("no 2D canvas");
  return { canvas, context };
}

/** A soft round spot, for lamps, dust and light. */
export function glowTexture(): Texture {
  const { canvas, context } = canvas2d(64, 64);
  const light = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  light.addColorStop(0, "rgba(255,255,255,1)");
  light.addColorStop(0.25, "rgba(255,255,255,.45)");
  light.addColorStop(1, "rgba(255,255,255,0)");
  context.fillStyle = light;
  context.fillRect(0, 0, 64, 64);
  return new CanvasTexture(canvas);
}
