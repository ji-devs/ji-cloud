// Draws a photo again at a sensible size, the right way up. Phone photos are large, and only say which way up they are
// in a note that the server doesn't read (frontend/apps/crates/entry/kids/src/kidzone/studio/pictures.rs:290-326).
//
// Consumer: actions.ts. Cases: pictures.test.tsx.

/** Longest side of a picture that's sent. Nothing shows one larger (pictures.rs:23). */
const MAX_SIDE = 1440;

/** Rejects for a file that is not a picture. */
export async function shrink(file: File): Promise<Blob> {
  const image = await decoded(file);
  const scale = Math.min(MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight), 1);
  const width = Math.max(image.naturalWidth * scale, 1);
  const height = Math.max(image.naturalHeight * scale, 1);
  const canvas = document.createElement("canvas");
  canvas.width = Math.trunc(width);
  canvas.height = Math.trunc(height);
  const context = canvas.getContext("2d");
  if (context === null) throw new Error("no canvas");
  context.drawImage(image, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve));
  if (blob === null) throw new Error("no picture");
  return blob;
}

async function decoded(file: File): Promise<HTMLImageElement> {
  const address = URL.createObjectURL(file);
  const image = new Image();
  image.src = address;
  try {
    await image.decode();
  } finally {
    URL.revokeObjectURL(address);
  }
  return image;
}
