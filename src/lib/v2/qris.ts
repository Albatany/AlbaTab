import type { Bill } from "@/lib/calculator/types";

/** Long side in pixels. A whole QRIS poster still scans at this size. */
const SIDE = 900;
/** As text. Browsers keep about 5 million characters per site, and the bill needs some as well. */
const MAX_LENGTH = 500_000;
/** Only what a canvas writes. An SVG could carry more than a picture. */
const PICTURE = /^data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/;

const isPicture = (value: unknown): value is string =>
  typeof value === "string" && value.length <= MAX_LENGTH && PICTURE.test(value);

/**
 * Puts the picture back into a bill read from this device. `sanitizeBill` leaves it out, because it
 * also reads links from other people, and the picture is in none of those.
 */
export function restoreQris(bill: Bill | null, saved: unknown): Bill | null {
  const { qrisDataUrl } = (saved ?? {}) as Partial<Bill>;
  return bill && isPicture(qrisDataUrl) ? { ...bill, qrisDataUrl } : bill;
}

/** Makes a small picture of the chosen file, on the device. Throws when it is not a picture. */
export async function shrinkPicture(file: Blob): Promise<string> {
  const image = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const context = canvas.getContext("2d")!;
  // JPEG knows no transparency and would print it black, which no phone can scan.
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();

  // A plain code is smaller and sharper as PNG, a photo of a poster is far smaller as JPEG.
  const sizes = [canvas.toDataURL("image/png"), ...[0.85, 0.6].map((q) => canvas.toDataURL("image/jpeg", q))];
  const picture = sizes.slice(0, 2).sort((a, b) => a.length - b.length).concat(sizes[2]).find(isPicture);
  if (!picture) throw new Error("The picture stays too large");
  return picture;
}
