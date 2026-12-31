import { access, mkdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const workspaceCache = new Map<string, { version: string; json: string }>();
let writeChain: Promise<void> = Promise.resolve();

export function getWorkspaceCache(userId: string, version: string) {
  const entry = workspaceCache.get(userId);
  return entry && entry.version === version ? entry.json : "";
}

export function setWorkspaceCache(userId: string, version: string, json: string) {
  workspaceCache.set(userId, { version, json });
}

export function invalidateWorkspaceCache(userId: string) {
  workspaceCache.delete(userId);
}

export function makeVersionTag(st: { mtimeMs: number; size: number }) {
  return `"${Math.floor(st.mtimeMs)}-${st.size}"`;
}

export function normalizeWorkspacePayload(payload: any) {
  if (!payload || !Array.isArray(payload.projects)) return payload;
  return {
    ...payload,
    projects: payload.projects.map((project: any) => ({
      ...project,
      shots: Array.isArray(project.shots)
        ? project.shots.map((shot: any) => ({
            ...shot,
            shotSize: String(shot.shotSize || ""),
          }))
        : [],
    })),
  };
}

export async function atomicWriteWorkspaceFile(dataFile: string, serialized: string) {
  const op = writeChain.then(async () => {
    await mkdir(path.dirname(dataFile), { recursive: true });
    const tmp = `${dataFile}.tmp-${process.pid}-${Math.random().toString(36).slice(2, 8)}`;
    await writeFile(tmp, serialized, "utf8");
    await rename(tmp, dataFile);
  });
  writeChain = op.catch(() => {});
  return op;
}

export async function computeMediaBytesForRawText(rawText: string, mediaDir: string, extraRef?: string): Promise<number> {
  const refs = new Set<string>();
  for (const m of rawText.matchAll(/\/api\/media\/([a-zA-Z0-9._-]+)/g)) {
    if (m[1]) refs.add(path.basename(m[1]));
  }
  if (extraRef && extraRef.startsWith("/api/media/")) {
    const base = path.basename(extraRef.split("?")[0] || "");
    if (base) refs.add(base);
  }
  if (refs.size === 0) return 0;
  const sizes = await Promise.all(
    [...refs].map(async (name) => {
      try {
        const st = await stat(path.join(mediaDir, name));
        return st.isFile() ? st.size : 0;
      } catch {
        return 0;
      }
    }),
  );
  return sizes.reduce((sum, n) => sum + n, 0);
}

export async function estimateIncomingWorkspaceBytes(payload: unknown, mediaDir: string, avatar?: string): Promise<number> {
  const raw = JSON.stringify(payload);
  const existingMediaBytes = await computeMediaBytesForRawText(raw, mediaDir, avatar);
  // Count any not-yet-externalized inline base64 images (decoded binary size ~ 0.75 * base64 length)
  let inlineBinaryBytes = 0;
  let strippedJsonBytes = Buffer.byteLength(raw, "utf8");
  for (const m of raw.matchAll(/data:image\/[a-zA-Z0-9+.-]+;base64,([A-Za-z0-9+/=]+)/g)) {
    const b64Len = m[1]?.length || 0;
    inlineBinaryBytes += Math.floor(b64Len * 0.75);
    strippedJsonBytes -= m[0].length;
  }
  return Math.max(0, strippedJsonBytes) + existingMediaBytes + inlineBinaryBytes;
}

export async function readWorkspaceStats(
  dataFile: string,
  mediaDir?: string,
  avatar?: string,
): Promise<{
  exists: boolean;
  projectCount: number;
  shotCount: number;
  folderCount: number;
  trashCount: number;
  brandCount: number;
  storageBytes: number;
  workspaceBytes: number;
  mediaBytes: number;
  updatedAt: string;
}> {
  try {
    await access(dataFile);
    const [st, raw] = await Promise.all([stat(dataFile), readFile(dataFile, "utf8")]);
    const parsed = JSON.parse(raw) as any;
    const projects = Array.isArray(parsed?.projects) ? parsed.projects : [];
    const shotCount = projects.reduce(
      (sum: number, p: any) => sum + (Array.isArray(p?.shots) ? p.shots.length : 0),
      0,
    );
    const folderCount = Array.isArray(parsed?.groups) ? parsed.groups.length : 0;
    const trashCount = Array.isArray(parsed?.trash) ? parsed.trash.length : 0;
    const brandCount = Array.isArray(parsed?.brandLibrary) ? parsed.brandLibrary.length : 0;
    const mediaBytes = mediaDir ? await computeMediaBytesForRawText(raw, mediaDir, avatar) : 0;
    return {
      exists: true,
      projectCount: projects.length,
      shotCount,
      folderCount,
      trashCount,
      brandCount,
      workspaceBytes: st.size,
      mediaBytes,
      storageBytes: st.size + mediaBytes,
      updatedAt: String(parsed?.updatedAt || st.mtime.toISOString()),
    };
  } catch {
    const mediaBytes = mediaDir && avatar ? await computeMediaBytesForRawText("", mediaDir, avatar) : 0;
    return {
      exists: false,
      projectCount: 0,
      shotCount: 0,
      folderCount: 0,
      trashCount: 0,
      brandCount: 0,
      workspaceBytes: 0,
      mediaBytes,
      storageBytes: mediaBytes,
      updatedAt: "",
    };
  }
}
