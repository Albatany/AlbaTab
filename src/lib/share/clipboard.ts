/**
 * Copies text that may still be on its way. Safari only accepts that when the promise itself is
 * handed over inside the tap, hence ClipboardItem first and the older routes after it.
 */
export async function copyText(text: string | Promise<string>): Promise<boolean> {
  try {
    const data = Promise.resolve(text).then((value) => new Blob([value], { type: "text/plain" }));
    await navigator.clipboard.write([new ClipboardItem({ "text/plain": data })]);
    return true;
  } catch {
    // Not supported here, or `text` failed. Awaiting it below tells the two apart.
  }
  const value = await text;
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    return legacyCopy(value);
  }
}

/** In-app browsers without the Clipboard API. An open modal makes everything outside it inert. */
function legacyCopy(value: string): boolean {
  const area = document.createElement("textarea");
  area.value = value;
  area.readOnly = true;
  area.className = "sr-only";
  (document.querySelector("dialog[open]") ?? document.body).append(area);
  area.select();
  const copied = document.execCommand("copy");
  area.remove();
  return copied;
}
