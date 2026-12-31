import { NextRequest, NextResponse } from "next/server";
import { access, mkdir, readdir, readFile, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { getEffectiveQuotaMbForUser, getRequestUser, getWorkspaceFileForUser, type PublicUser } from "@/lib/auth";
import { externalizeWorkspaceMedia, getDataDir, getMediaDir } from "@/lib/media";
import {
  atomicWriteWorkspaceFile,
  estimateIncomingWorkspaceBytes,
  getWorkspaceCache,
  makeVersionTag,
  normalizeWorkspacePayload as normalizeWorkspace,
  setWorkspaceCache,
} from "@/lib/workspace-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const dataDir = getDataDir();

function getBackupFileForUser(user: PublicUser, dataFile: string) {
  if (user.id === "user-wangwenzhi" || user.username.toLowerCase() === "wangwenzhi") {
    return path.join(dataDir, "workspace.pre-media.json");
  }
  return `${dataFile}.pre-media.json`;
}

function createWelcomeSeed(user: PublicUser) {
  return {
    activeProjectId: "",
    defaultBrandName: user.displayName || user.username || "MediaStory",
    brandLibrary: [],
    projects: [{
      id: `project-welcome-${Date.now().toString(36)}`,
      name: "示例 · 春日气泡水广告",
      client: "青屿气泡水",
      format: "16:9",
      dueDate: new Date().toISOString().slice(0, 10),
      script: "清晨，阳光穿过窗帘。一罐冰镇气泡水被打开，气泡声唤醒整个房间。主人公带着它走进夏日街头。旁白：轻一点，世界就近一点。",
      shots: [
        { id: "shot-1", no: 1, scene: "场景 1 · 室内清晨", title: "阳光入场", description: "晨光透过白色窗帘，在桌面缓慢移动，产品处于画面暗部。", shotSize: "全景", movement: "前推", duration: 3, dialogue: "", status: "已完成", color: "#d9c9a7" },
        { id: "shot-2", no: 2, scene: "场景 1 · 室内清晨", title: "冰汽凝结", description: "水珠沿着罐身滑落，品牌标识逐渐清晰。", shotSize: "特写", movement: "固定", duration: 2, dialogue: "嘶——", status: "待拍摄", color: "#bad8d4" },
        { id: "shot-3", no: 3, scene: "场景 1 · 室内清晨", title: "开启瞬间", description: "手指拉开拉环，气泡和水雾迸发，逆光拍摄。", shotSize: "特写", movement: "固定", duration: 2, dialogue: "", status: "待拍摄", color: "#c8d9c1" },
        { id: "shot-4", no: 4, scene: "场景 2 · 街道日景", title: "走进夏天", description: "主人公拿着气泡水走出门，镜头从侧后方跟随。", shotSize: "中景", movement: "跟随", duration: 4, dialogue: "轻一点，世界就近一点。", status: "待拍摄", color: "#e2bc91" },
        { id: "shot-5", no: 5, scene: "场景 2 · 街道日景", title: "产品定格", description: "产品置于画面中央，背景人物虚化掠过，落版品牌口号。", shotSize: "近景", movement: "环绕", duration: 3, dialogue: "青屿气泡水", status: "待拍摄", color: "#a9c9c1" },
      ],
    }],
    folders: [],
    trash: [],
    updatedAt: new Date().toISOString(),
  };
}

async function ensureData(dataFile: string, user: PublicUser) {
  await mkdir(path.dirname(dataFile), { recursive: true });
  try {
    await access(dataFile);
  } catch {
    await writeFile(dataFile, JSON.stringify(createWelcomeSeed(user)), "utf8");
  }
}

function attachMediaCookieIfNeeded(request: NextRequest, response: NextResponse) {
  const key = request.headers.get("x-access-key") || "";
  if (key && request.cookies.get("mediastory-key")?.value !== key) {
    response.cookies.set("mediastory-key", key, {
      path: "/",
      maxAge: 31536000,
      sameSite: "lax",
      httpOnly: false,
    });
  }
  return response;
}

const atomicWriteWorkspace = atomicWriteWorkspaceFile;

export async function GET(request: NextRequest) {
  const user = await getRequestUser(request);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const dataFile = getWorkspaceFileForUser(user);
  const preMediaBackupFile = getBackupFileForUser(user, dataFile);
  await ensureData(dataFile, user);
  const st = await stat(dataFile);
  let version = makeVersionTag(st);

  if (request.headers.get("x-workspace-version") === version) {
    return attachMediaCookieIfNeeded(
      request,
      NextResponse.json(
        { unchanged: true, version },
        {
          headers: {
            "Cache-Control": "private, no-store",
            "X-Workspace-Version": version,
            Vary: "Cookie, x-access-key",
          },
        },
      ),
    );
  }

  if (request.headers.get("if-none-match") === version) {
    return attachMediaCookieIfNeeded(
      request,
      new NextResponse(null, {
        status: 304,
        headers: {
          ETag: version,
          "X-Workspace-Version": version,
          "Cache-Control": "private, no-cache",
          Vary: "Cookie, x-access-key",
        },
      }),
    );
  }

  const cachedJson = getWorkspaceCache(user.id, version);
  if (cachedJson) {
    return attachMediaCookieIfNeeded(
      request,
      new NextResponse(cachedJson, {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          ETag: version,
          "X-Workspace-Version": version,
          "Server-Timing": 'ws;desc="ram-hit"',
          "Cache-Control": "private, no-cache",
          Vary: "Cookie, x-access-key, Accept-Encoding",
        },
      }),
    );
  }
  const rawText = await readFile(dataFile, "utf8");
  const normalized = normalizeWorkspace(JSON.parse(rawText));
  const hasInlineMedia = rawText.includes("data:image/") || rawText.includes("data:image\\/");
  const { changed } = hasInlineMedia
    ? await externalizeWorkspaceMedia(normalized)
    : { changed: false };
  let finalJson = rawText;
  if (changed) {
    try {
      await access(preMediaBackupFile);
    } catch {
      await writeFile(preMediaBackupFile, rawText, "utf8").catch(() => {});
    }
    finalJson = JSON.stringify(normalized);
    await atomicWriteWorkspace(dataFile, finalJson);
    version = makeVersionTag(await stat(dataFile));
  } else {
    finalJson = JSON.stringify(normalized);
  }
  setWorkspaceCache(user.id, version, finalJson);

  return attachMediaCookieIfNeeded(
    request,
    new NextResponse(finalJson, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        ETag: version,
        "X-Workspace-Version": version,
        "Server-Timing": 'ws;desc="disk-read"',
        "Cache-Control": "private, no-cache",
        Vary: "Cookie, x-access-key, Accept-Encoding",
      },
    }),
  );
}

export async function PUT(request: NextRequest) {
  const user = await getRequestUser(request);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const dataFile = getWorkspaceFileForUser(user);
  const payload = normalizeWorkspace(await request.json());
  if (!payload || !Array.isArray(payload.projects)) return NextResponse.json({ error: "Invalid workspace" }, { status: 400 });
  await ensureData(dataFile, user);

  const clientVersion = request.headers.get("x-workspace-version") || "";
  const forceSave = request.headers.get("x-force-save") === "1";
  if (clientVersion && !forceSave) {
    const currentSt = await stat(dataFile);
    const currentVersion = makeVersionTag(currentSt);
    if (clientVersion !== currentVersion) {
      let serverUpdatedAt = "";
      try {
        const parsed = JSON.parse(await readFile(dataFile, "utf8"));
        serverUpdatedAt = String(parsed?.updatedAt || "");
      } catch {}
      return attachMediaCookieIfNeeded(
        request,
        NextResponse.json(
          { error: "Workspace conflict", conflict: true, serverVersion: currentVersion, serverUpdatedAt },
          { status: 409, headers: { "X-Workspace-Version": currentVersion } },
        ),
      );
    }
  }

  const quotaMb = await getEffectiveQuotaMbForUser(user);
  if (quotaMb > 0) {
    const maxBytes = quotaMb * 1024 * 1024;
    const estimatedBytes = await estimateIncomingWorkspaceBytes(payload, getMediaDir(), user.avatar);
    if (estimatedBytes > maxBytes) {
      const usedMb = (estimatedBytes / (1024 * 1024)).toFixed(1);
      return attachMediaCookieIfNeeded(
        request,
        NextResponse.json(
          {
            error: `存储空间超出上限（当前约 ${usedMb} MB / 配额 ${quotaMb} MB），请精简图片或项目，或联系管理员扩容`,
            code: "QUOTA_EXCEEDED",
            usedBytes: estimatedBytes,
            quotaBytes: maxBytes,
            quotaMb,
          },
          { status: 413 },
        ),
      );
    }
  }

  const { replaced } = await externalizeWorkspaceMedia(payload);
  payload.updatedAt = new Date().toISOString();
  const serialized = JSON.stringify(payload);
  await atomicWriteWorkspace(dataFile, serialized);
  const version = makeVersionTag(await stat(dataFile));
  setWorkspaceCache(user.id, version, serialized);
  return attachMediaCookieIfNeeded(
    request,
    NextResponse.json(
      { ok: true, updatedAt: payload.updatedAt, version, replacedMedia: replaced },
      { headers: { "X-Workspace-Version": version } },
    ),
  );
}

export async function POST(request: NextRequest) {
  const user = await getRequestUser(request);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "admin") {
    return NextResponse.json({ error: "仅管理员可执行缓存图片清理" }, { status: 403 });
  }
  const dataFile = getWorkspaceFileForUser(user);
  await ensureData(dataFile, user);
  const body = await request.json().catch(() => ({})) as { action?: string };
  if (body.action !== "cleanup-media") {
    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  }

  // Collect media references across ALL workspaces & user avatars so cleanup never deletes active images
  const referenced = new Set<string>();
  const filesToScan = [dataFile, path.join(dataDir, "users.json")];
  const wsDir = path.join(dataDir, "workspaces");
  try {
    const wsEntries = await readdir(wsDir);
    for (const f of wsEntries) {
      if (f.endsWith(".json")) filesToScan.push(path.join(wsDir, f));
    }
  } catch {
    // no extra workspaces directory yet
  }
  for (const f of filesToScan) {
    try {
      const txt = await readFile(f, "utf8");
      for (const m of txt.matchAll(/\/api\/media\/([a-zA-Z0-9._-]+)/g)) {
        if (m[1]) referenced.add(path.basename(m[1]));
      }
    } catch {
      // skip unreadable file
    }
  }

  const mediaDir = getMediaDir();
  let entries: string[] = [];
  try {
    entries = await readdir(mediaDir);
  } catch {
    return NextResponse.json({ ok: true, removed: 0, kept: 0, freedBytes: 0 });
  }

  let removed = 0;
  let kept = 0;
  let freedBytes = 0;
  for (const entry of entries) {
    const safeName = path.basename(entry);
    if (!safeName || safeName.startsWith(".")) continue;
    const full = path.join(mediaDir, safeName);
    try {
      const st = await stat(full);
      if (!st.isFile()) continue;
      if (referenced.has(safeName)) {
        kept++;
        continue;
      }
      // Only remove files older than 10 minutes to avoid racing with in-flight uploads
      if (Date.now() - st.mtimeMs < 10 * 60 * 1000) {
        kept++;
        continue;
      }
      await unlink(full);
      removed++;
      freedBytes += st.size;
    } catch {
      // skip unreadable entry
    }
  }
  return NextResponse.json({ ok: true, removed, kept, freedBytes });
}
