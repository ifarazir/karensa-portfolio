/** Attachment rules shared by the file picker (checked before upload) and the server. */

// Executable and markup types are refused so a download can never run in the browser.
export const BLOCKED_EXT: readonly string[] = [
  ".html", ".htm", ".svg", ".xhtml", ".js", ".mjs", ".exe", ".bat", ".cmd", ".sh", ".php", ".msi",
];

/** Lower-cased extension with its dot, like path.extname: "" for "README" or ".env". */
export function extOf(name: string): string {
  const i = name.lastIndexOf(".");
  return i > 0 ? name.slice(i).toLowerCase() : "";
}

export function isBlockedFile(name: string): boolean {
  return BLOCKED_EXT.includes(extOf(name));
}
