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

export async function readWorkspaceStats(dataFile: string): Promise<{
  exists: boolean;
  projectCount: number;
  shotCount: number;
  folderCount: number;
  trashCount: number;
  brandCount: number;
  storageBytes: number;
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
    return {
      exists: true,
      projectCount: projects.length,
      shotCount,
      folderCount,
      trashCount,
      brandCount,
      storageBytes: st.size,
      updatedAt: String(parsed?.updatedAt || st.mtime.toISOString()),
    };
  } catch {
    return {
      exists: false,
      projectCount: 0,
      shotCount: 0,
      folderCount: 0,
      trashCount: 0,
      brandCount: 0,
      storageBytes: 0,
      updatedAt: "",
    };
  }
}
