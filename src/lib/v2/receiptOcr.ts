/*
 * Reads a photo of a receipt inside the browser. The reader and its dictionary are files of this very
 * site, fetched the first time somebody picks a photo. The photo itself is never sent anywhere.
 */

/*
 * Measured on photographed test receipts: between these sizes the reader gets the most prices right.
 * Larger pictures only take longer.
 */
const MIN_SIDE = 1_200;
const MAX_SIDE = 1_800;

/** Brings the photo to a good size, and upright. */
async function prepare(photo: Blob): Promise<HTMLCanvasElement> {
  const image = await createImageBitmap(photo, { imageOrientation: "from-image" });
  const side = Math.max(image.width, image.height);
  const scale = Math.min(MAX_SIDE, Math.max(MIN_SIDE, side)) / side;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const context = canvas.getContext("2d")!;
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return canvas;
}

/** The text of a receipt, line by line. `onProgress` gets 0 to 1, aborting stops the work at once. */
export async function readPhoto(
  photo: Blob,
  onProgress: (share: number) => void,
  signal: AbortSignal,
): Promise<string> {
  const [{ createWorker, OEM, PSM }, canvas] = await Promise.all([
    import("tesseract.js"),
    prepare(photo),
  ]);
  signal.throwIfAborted();

  const words = new URL("@tesseract.js-data/ind/4.0.0_best_int/ind.traineddata.gz", import.meta.url);
  // Without a connection the reader never gets its files, and by itself it would wait for ever.
  let giveUp: (reason: unknown) => void;
  const failed = new Promise<never>((_, reject) => (giveUp = reject));
  const starting = createWorker("ind", OEM.LSTM_ONLY, {
    workerPath: new URL("tesseract.js/dist/worker.min.js", import.meta.url).href,
    workerBlobURL: false,
    // Every browser this site supports has SIMD, so one build of the reader is enough.
    corePath: new URL("tesseract.js-core/tesseract-core-simd-lstm.wasm.js", import.meta.url).href,
    // The reader adds "/ind.traineddata.gz" on its own. Behind a question mark that changes nothing.
    langPath: `${words.href}?`,
    // The browser keeps these files anyway, there is no need to store them a second time.
    cacheMethod: "none",
    logger: ({ status, progress }) => status === "recognizing text" && onProgress(progress),
    errorHandler: (reason) => giveUp(reason),
  });
  const worker = await Promise.race([starting, failed]);
  try {
    await worker.setParameters({
      // One block of text. On receipts that found far more prices than looking for columns did.
      tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
      preserve_interword_spaces: "1",
      user_defined_dpi: "300",
    });
    const stopped = new Promise<never>((_, reject) => {
      signal.throwIfAborted();
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    });
    return (await Promise.race([worker.recognize(canvas), stopped, failed])).data.text;
  } finally {
    // Ends the thread itself. The reader's own way of ending trips over work it is still handing out.
    (worker as unknown as { worker: globalThis.Worker }).worker.terminate();
  }
}
