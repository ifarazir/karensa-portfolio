import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { db, schema } from "./db";

export function uploadDir() {
  return path.resolve(process.env.UPLOAD_DIR ?? "./uploads");
}

export function maxUploadBytes() {
  const mb = Number(process.env.UPLOAD_MAX_MB ?? 20);
  return (Number.isFinite(mb) && mb > 0 ? mb : 20) * 1024 * 1024;
}

// Executable and markup types are refused so a download can never run in the browser.
const BLOCKED_EXT = new Set([
  ".html", ".htm", ".svg", ".xhtml", ".js", ".mjs", ".exe", ".bat", ".cmd", ".sh", ".php", ".msi",
]);

export class UploadError extends Error {
  constructor(public code: "too_large" | "blocked_type") {
    super(code);
  }
}

/** Real files from a FormData field; browsers send an empty File when nothing is picked. */
export function filesFrom(form: FormData, field: string): File[] {
  return form
    .getAll(field)
    .filter((v): v is File => typeof v === "object" && v !== null && "size" in v && v.size > 0);
}

export function checkFiles(files: File[]) {
  const max = maxUploadBytes();
  for (const f of files) {
    if (f.size > max) throw new UploadError("too_large");
    if (BLOCKED_EXT.has(path.extname(f.name).toLowerCase())) throw new UploadError("blocked_type");
  }
}

type Owner = {
  projectId: string;
  requestId?: string | null;
  taskId?: string | null;
  eventId?: string | null;
  roundId?: string | null;
  uploadedById: string;
};

export async function saveFiles(files: File[], owner: Owner) {
  if (files.length === 0) return [];
  checkFiles(files);
  const now = new Date();
  const sub = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  await mkdir(path.join(uploadDir(), sub), { recursive: true });

  const rows = [];
  for (const f of files) {
    const key = `${sub}/${randomUUID()}${path.extname(f.name).toLowerCase().slice(0, 12)}`;
    await writeFile(path.join(uploadDir(), key), Buffer.from(await f.arrayBuffer()));
    rows.push({
      ...owner,
      fileName: f.name.slice(0, 200) || "file",
      mimeType: f.type || "application/octet-stream",
      size: f.size,
      storageKey: key,
    });
  }
  return db.insert(schema.attachment).values(rows).returning();
}

export async function readStored(storageKey: string) {
  const full = path.resolve(uploadDir(), storageKey);
  if (!full.startsWith(uploadDir() + path.sep)) throw new Error("invalid key");
  return readFile(full);
}

export async function removeStored(storageKey: string) {
  try {
    await unlink(path.resolve(uploadDir(), storageKey));
  } catch {
    /* already gone */
  }
}


/* ------------------------------ brand logos ------------------------------ */

const LOGO_TYPES: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/avif": ".avif",
};
const LOGO_MAX_BYTES = 2 * 1024 * 1024;

export class LogoError extends Error {
  constructor(public code: "logo_type" | "logo_large") {
    super(code);
  }
}

/** Raster images only (no SVG, which can carry script), up to 2 MB. */
export async function saveLogo(file: File) {
  const ext = LOGO_TYPES[file.type];
  if (!ext) throw new LogoError("logo_type");
  if (file.size > LOGO_MAX_BYTES) throw new LogoError("logo_large");
  await mkdir(path.join(uploadDir(), "brands"), { recursive: true });
  const key = `brands/${randomUUID()}${ext}`;
  await writeFile(path.join(uploadDir(), key), Buffer.from(await file.arrayBuffer()));
  return { key, type: file.type };
}
