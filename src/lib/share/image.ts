import type { Bill } from "@/lib/calculator/types";

const SCALE = 2;
/** Older iPhones refuse a canvas above 16.7 million pixels, and no browser draws one 20,000 tall. */
const MAX_PIXELS = 16_000_000;
const MAX_SIDE = 16_000;
/** The tallest receipt that still comes out sharp. */
export const MAX_HEIGHT = MAX_SIDE / SCALE;

export async function renderPng(node: HTMLElement): Promise<Blob> {
  const { toBlob } = await import("html-to-image");
  const { offsetWidth: width, offsetHeight: height } = node;
  const blob = await toBlob(node, {
    pixelRatio: Math.min(SCALE, Math.sqrt(MAX_PIXELS / (width * height)), MAX_SIDE / height),
    waitForFonts: true,
    // WebKit paints embedded images only from the second pass on.
    stabilizationAttempts: 3,
  });
  if (!blob) throw new Error("The browser returned an empty image");
  return blob;
}

export function imageName({ title, date }: Pick<Bill, "title" | "date">): string {
  const slug = title
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${["albatab", slug, date].filter(Boolean).join("-")}.png`;
}

/** Phones get their own share sheet, which reaches WhatsApp and the photo library. */
export async function saveImage(blob: Blob, name: string): Promise<"shared" | "downloaded"> {
  const file = new File([blob], name, { type: "image/png" });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "shared";
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return "downloaded";
}
