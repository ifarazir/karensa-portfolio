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


/* ------------------------- brand logos, project icons ------------------------- */

const IMAGE_TYPES: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/avif": ".avif",
  "image/svg+xml": ".svg",
  "image/x-icon": ".ico",
};
// Browsers often send .ico (and sometimes .svg) with an odd or empty type.
const TYPE_BY_EXT: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};
const IMAGE_MAX_BYTES = 2 * 1024 * 1024;

export class LogoError extends Error {
  constructor(public code: "logo_type" | "logo_large") {
    super(code);
  }
}

/**
 * Saves a logo or icon image (PNG, JPG, WebP, GIF, AVIF, SVG or ICO, up to
 * 2 MB) under `folder`. SVG can carry script, so the routes that serve these
 * files send a sandboxing CSP.
 */
export async function saveImage(file: File, folder: "brands" | "projects") {
  const type = IMAGE_TYPES[file.type] ? file.type : TYPE_BY_EXT[path.extname(file.name).toLowerCase()];
  if (!type) throw new LogoError("logo_type");
  if (file.size > IMAGE_MAX_BYTES) throw new LogoError("logo_large");
  const data = Buffer.from(await file.arrayBuffer());
  if (type === "image/svg+xml" && !/<svg[\s>]/i.test(data.subarray(0, 4096).toString("utf8"))) {
    throw new LogoError("logo_type");
  }
  await mkdir(path.join(uploadDir(), folder), { recursive: true });
  const key = `${folder}/${randomUUID()}${IMAGE_TYPES[type]}`;
  await writeFile(path.join(uploadDir(), key), data);
  return { key, type };
}

/** Response for a stored logo or icon; SVG is sandboxed so it can never run script. */
export async function imageResponse(key: string, type: string) {
  let data: Buffer;
  try {
    data = await readStored(key);
  } catch {
    return new Response("Not found", { status: 404 });
  }
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": type,
      "Content-Length": String(data.length),
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      "Cache-Control": "private, max-age=3600",
    },
  });
}

/* ------------------------------ resource files ------------------------------ */

/** Saves one file of a project or brand resource under UPLOAD_DIR/resources. */
export async function saveResourceFile(file: File) {
  checkFiles([file]);
  await mkdir(path.join(uploadDir(), "resources"), { recursive: true });
  const key = `resources/${randomUUID()}${path.extname(file.name).toLowerCase().slice(0, 12)}`;
  await writeFile(path.join(uploadDir(), key), Buffer.from(await file.arrayBuffer()));
  return {
    fileKey: key,
    fileName: file.name.slice(0, 200) || "file",
    fileType: file.type || "application/octet-stream",
    fileSize: file.size,
  };
}
