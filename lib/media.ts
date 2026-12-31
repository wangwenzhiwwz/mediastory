import { createHash, timingSafeEqual } from "node:crypto";
import { access, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { NextRequest } from "next/server";
import { getRequestUser } from "@/lib/auth";

const SAFE_MEDIA_FILE_RE = /^([a-f0-9]{20,64})\.(png|jpg|jpeg|webp|gif)$/i;
const DATA_URL_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=\s]+)$/i;
const knownMediaFiles = new Set<string>();

export type ReplacedMediaEntry = {
  projectId: string;
  shotId?: string;
  field: "cover.heroImage" | "cover.brandLogoImage" | "shot.image" | "shot.images" | "brandLibrary.logoImage";
  index?: number;
  len: number;
  url: string;
};

export function getDataDir() {
  return process.env.DATA_DIR || path.join(process.cwd(), "data");
}

export function getMediaDir() {
  return path.join(getDataDir(), "media");
}

export function getThumbDir() {
  return path.join(getMediaDir(), "_thumbs");
}

export function getAccessKey() {
  return process.env.ACCESS_KEY || "wangwenzhi";
}

export function isAuthorizedRequest(request: NextRequest) {
  const expected = getAccessKey();
  const given = request.headers.get("x-access-key") || request.cookies.get("mediastory-key")?.value || "";
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function isAuthorizedRequestAsync(request: NextRequest) {
  const user = await getRequestUser(request);
  return Boolean(user);
}

export function parseSafeMediaFileName(fileName: string) {
  const clean = path.basename(fileName.split("?")[0] || "");
  const match = clean.match(SAFE_MEDIA_FILE_RE);
  if (!match) return null;
  const hash = match[1].toLowerCase();
  const rawExt = match[2].toLowerCase();
  const ext = rawExt === "jpeg" ? "jpg" : rawExt;
  return { fileName: `${hash}.${ext}`, rawFileName: clean, hash, ext };
}

export function resolveLocalMediaPath(source?: string) {
  if (!source || !source.startsWith("/api/media/")) return null;
  const rel = source.slice("/api/media/".length);
  const parsed = parseSafeMediaFileName(rel);
  if (!parsed) return null;
  // Support exact file on disk matching hash + rawExt (jpeg or jpg)
  return path.join(getMediaDir(), parsed.rawFileName);
}

export async function readMediaFileBuffer(source?: string): Promise<Buffer | null> {
  const directPath = resolveLocalMediaPath(source);
  if (!directPath) return null;
  try {
    return await readFile(directPath);
  } catch {
    const rel = source!.slice("/api/media/".length);
    const parsed = parseSafeMediaFileName(rel);
    if (!parsed) return null;
    try {
      return await readFile(path.join(getMediaDir(), parsed.fileName));
    } catch {
      return null;
    }
  }
}

export async function persistDataUrlToMedia(dataUrl: string): Promise<string | null> {
  if (!dataUrl || dataUrl.length < 300 || !dataUrl.startsWith("data:image/") || dataUrl.startsWith("data:image/svg")) {
    return null;
  }
  const match = dataUrl.match(DATA_URL_RE);
  if (!match) return null;
  const rawExt = match[1].toLowerCase();
  const ext = rawExt === "jpeg" ? "jpg" : rawExt;
  const base64Body = match[2].replace(/\s+/g, "");
  const buf = Buffer.from(base64Body, "base64");
  if (!buf.length) return null;

  const hash = createHash("sha256").update(buf).digest("hex").slice(0, 24);
  const fileName = `${hash}.${ext}`;
  const mediaDir = getMediaDir();
  const targetPath = path.join(mediaDir, fileName);

  if (!knownMediaFiles.has(fileName)) {
    await mkdir(mediaDir, { recursive: true });
    let exists = false;
    try {
      await access(targetPath);
      exists = true;
    } catch {
      exists = false;
    }
    if (!exists) {
      const tmp = `${targetPath}.tmp-${process.pid}-${Math.random().toString(36).slice(2, 8)}`;
      await writeFile(tmp, buf);
      await rename(tmp, targetPath);
    }
    knownMediaFiles.add(fileName);
  }

  return `/api/media/${fileName}`;
}

export async function externalizeWorkspaceMedia(payload: any): Promise<{
  changed: boolean;
  replaced: ReplacedMediaEntry[];
}> {
  const replaced: ReplacedMediaEntry[] = [];
  if (!payload || !Array.isArray(payload.projects)) {
    return { changed: false, replaced };
  }

  let changed = false;
  if (Array.isArray(payload.brandLibrary)) {
    for (const brand of payload.brandLibrary) {
      if (!brand || typeof brand !== "object") continue;
      if (typeof brand.logoImage === "string" && brand.logoImage.startsWith("data:image/")) {
        const origLen = brand.logoImage.length;
        const url = await persistDataUrlToMedia(brand.logoImage);
        if (url) {
          brand.logoImage = url;
          changed = true;
          replaced.push({ projectId: "__brandLibrary__", shotId: String(brand.id || ""), field: "brandLibrary.logoImage", len: origLen, url });
        }
      }
    }
  }
  const projectLists = [payload.projects, Array.isArray(payload.trash) ? payload.trash : []];
  for (const list of projectLists) {
    for (const project of list) {
      if (!project || typeof project !== "object") continue;
      const projectId = String(project.id || "");

      if (project.cover && typeof project.cover === "object") {
        if (typeof project.cover.heroImage === "string" && project.cover.heroImage.startsWith("data:image/")) {
          const origLen = project.cover.heroImage.length;
          const url = await persistDataUrlToMedia(project.cover.heroImage);
          if (url) {
            project.cover.heroImage = url;
            changed = true;
            replaced.push({ projectId, field: "cover.heroImage", len: origLen, url });
          }
        }
        if (typeof project.cover.brandLogoImage === "string" && project.cover.brandLogoImage.startsWith("data:image/")) {
          const origLen = project.cover.brandLogoImage.length;
          const url = await persistDataUrlToMedia(project.cover.brandLogoImage);
          if (url) {
            project.cover.brandLogoImage = url;
            changed = true;
            replaced.push({ projectId, field: "cover.brandLogoImage", len: origLen, url });
          }
        }
      }

      if (Array.isArray(project.shots)) {
        for (const shot of project.shots) {
          if (!shot || typeof shot !== "object") continue;
          const shotId = String(shot.id || "");
          if (typeof shot.image === "string" && shot.image.startsWith("data:image/")) {
            const origLen = shot.image.length;
            const url = await persistDataUrlToMedia(shot.image);
            if (url) {
              shot.image = url;
              changed = true;
              replaced.push({ projectId, shotId, field: "shot.image", len: origLen, url });
            }
          }
          if (Array.isArray(shot.images)) {
            for (let i = 0; i < shot.images.length; i++) {
              const img = shot.images[i];
              if (typeof img === "string" && img.startsWith("data:image/")) {
                const origLen = img.length;
                const url = await persistDataUrlToMedia(img);
                if (url) {
                  shot.images[i] = url;
                  changed = true;
                  replaced.push({ projectId, shotId, field: "shot.images", index: i, len: origLen, url });
                }
              }
            }
          }
        }
      }
    }
  }

  return { changed, replaced };
}
