import { access, readFile, stat, unlink } from "node:fs/promises";
import { NextRequest, NextResponse } from "next/server";
import {
  adminCreateUser,
  adminDeleteUser,
  adminResetUserPassword,
  adminSetUserQuota,
  adminSetUserStatus,
  adminUpdateUser,
  findUserById,
  getActiveSessionCounts,
  getEffectiveQuotaMbForUser,
  getRegistrationQuota,
  getRequestUser,
  getSystemSettings,
  getWorkspaceFileForUser,
  isOwnerUser,
  loadUsers,
  revokeAllSessionsForUser,
  toPublicUser,
  updateDefaultStorageQuotaMb,
  type AuthRole,
  type UserStatus,
} from "@/lib/auth";
import { externalizeWorkspaceMedia, getMediaDir } from "@/lib/media";
import {
  atomicWriteWorkspaceFile,
  invalidateWorkspaceCache,
  makeVersionTag,
  normalizeWorkspacePayload,
  readWorkspaceStats,
  setWorkspaceCache,
} from "@/lib/workspace-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function requireAdmin(request: NextRequest) {
  const user = await getRequestUser(request);
  if (!user) {
    return { error: NextResponse.json({ error: "请先登录" }, { status: 401 }) };
  }
  if (user.role !== "admin") {
    return { error: NextResponse.json({ error: "仅管理员可访问用户管理" }, { status: 403 }) };
  }
  return { user };
}

function safeDownloadName(raw: string) {
  return raw.replace(/[^a-zA-Z0-9_\u4e00-\u9fa5-]/g, "_").slice(0, 40) || "user";
}

export async function GET(request: NextRequest) {
  const gate = await requireAdmin(request);
  if (gate.error) return gate.error;

  const targetUserId = request.nextUrl.searchParams.get("userId") || "";
  const wantsDownload = request.nextUrl.searchParams.get("download") === "1";

  if (targetUserId) {
    const target = await findUserById(targetUserId);
    if (!target) {
      return NextResponse.json({ error: "用户不存在" }, { status: 404 });
    }
    const pub = toPublicUser(target);
    const dataFile = getWorkspaceFileForUser(pub);

    if (wantsDownload) {
      let json = JSON.stringify({ projects: [], activeProjectId: "", groups: [], trash: [], brandLibrary: [] }, null, 2);
      try {
        await access(dataFile);
        json = await readFile(dataFile, "utf8");
      } catch {
        // empty workspace
      }
      const dateStr = new Date().toISOString().slice(0, 10);
      const fileName = `mediastory-backup-${safeDownloadName(target.username)}-${dateStr}.json`;
      return new NextResponse(json, {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
          "Cache-Control": "private, no-store",
        },
      });
    }

    const stats = await readWorkspaceStats(dataFile, getMediaDir(), pub.avatar);
    let projects: Array<{
      id: string;
      name: string;
      client: string;
      format: string;
      dueDate: string;
      shotCount: number;
      groupId?: string;
    }> = [];
    let groups: Array<{ id: string; name: string }> = [];
    let defaultBrandName = "";

    try {
      const raw = await readFile(dataFile, "utf8");
      const parsed = JSON.parse(raw) as any;
      if (Array.isArray(parsed?.projects)) {
        projects = parsed.projects.map((p: any) => ({
          id: String(p?.id || ""),
          name: String(p?.name || "未命名项目"),
          client: String(p?.client || ""),
          format: String(p?.format || ""),
          dueDate: String(p?.dueDate || ""),
          shotCount: Array.isArray(p?.shots) ? p.shots.length : 0,
          groupId: p?.groupId ? String(p.groupId) : undefined,
        }));
      }
      if (Array.isArray(parsed?.groups)) {
        groups = parsed.groups.map((g: any) => ({
          id: String(g?.id || ""),
          name: String(g?.name || "未命名文件夹"),
        }));
      }
      defaultBrandName = String(parsed?.defaultBrandName || "");
    } catch {
      projects = [];
    }

    return NextResponse.json(
      {
        user: { ...pub, isOwner: isOwnerUser(pub) },
        stats,
        defaultBrandName,
        groups,
        projects,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const [users, sessionCounts, registration, settings] = await Promise.all([
    loadUsers(),
    getActiveSessionCounts(),
    getRegistrationQuota(),
    getSystemSettings(),
  ]);
  const mediaDir = getMediaDir();
  const enriched = await Promise.all(
    users.map(async (u) => {
      const pub = toPublicUser(u);
      const [stats, effectiveQuotaMb] = await Promise.all([
        readWorkspaceStats(getWorkspaceFileForUser(pub), mediaDir, pub.avatar),
        getEffectiveQuotaMbForUser(pub),
      ]);
      return {
        ...pub,
        isOwner: isOwnerUser(pub),
        activeSessions: sessionCounts.get(u.id) || 0,
        effectiveQuotaMb,
        usesCustomQuota: typeof u.storageQuotaMb === "number",
        stats,
      };
    }),
  );

  // Owner first, then pending approval users, then newest first
  enriched.sort((a, b) => {
    if (a.isOwner !== b.isOwner) return a.isOwner ? -1 : 1;
    const aPending = a.status === "pending";
    const bPending = b.status === "pending";
    if (aPending !== bPending) return aPending ? -1 : 1;
    return (b.createdAt || "").localeCompare(a.createdAt || "");
  });

  const totals = enriched.reduce(
    (acc, item) => {
      acc.users += 1;
      acc.projects += item.stats.projectCount;
      acc.shots += item.stats.shotCount;
      acc.storageBytes += item.stats.storageBytes;
      acc.activeSessions += item.activeSessions;
      if (item.status === "pending") acc.pending += 1;
      return acc;
    },
    { users: 0, projects: 0, shots: 0, storageBytes: 0, activeSessions: 0, pending: 0 },
  );

  return NextResponse.json(
    { users: enriched, totals, registration, defaultQuotaMb: settings.defaultStorageQuotaMb },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(request: NextRequest) {
  const gate = await requireAdmin(request);
  if (gate.error) return gate.error;

  try {
    const body = (await request.json().catch(() => ({}))) as {
      action?: string;
      userId?: string;
      username?: string;
      password?: string;
      newPassword?: string;
      displayName?: string;
      role?: AuthRole;
      status?: UserStatus;
      quotaMb?: number | null;
      defaultQuotaMb?: number;
      deleteData?: boolean;
      projectId?: string;
      workspace?: unknown;
    };
    const action = body.action || "";

    if (action === "create-user") {
      const created = await adminCreateUser(
        String(body.username || ""),
        String(body.password || ""),
        String(body.displayName || ""),
        body.role === "admin" ? "admin" : "member",
      );
      return NextResponse.json({ ok: true, user: toPublicUser(created) }, { status: 201 });
    }

    if (action === "reset-password") {
      const targetId = String(body.userId || "");
      const updated = await adminResetUserPassword(targetId, String(body.newPassword || ""));
      return NextResponse.json({ ok: true, user: toPublicUser(updated) });
    }

    if (action === "update-user") {
      const targetId = String(body.userId || "");
      const updated = await adminUpdateUser(targetId, {
        displayName: body.displayName,
        role: body.role === "admin" || body.role === "member" ? body.role : undefined,
      });
      return NextResponse.json({ ok: true, user: toPublicUser(updated) });
    }

    if (action === "set-quota") {
      const targetId = String(body.userId || "");
      const updated = await adminSetUserQuota(
        targetId,
        body.quotaMb === null || body.quotaMb === undefined ? null : Number(body.quotaMb),
      );
      const effectiveQuotaMb = await getEffectiveQuotaMbForUser(toPublicUser(updated));
      return NextResponse.json({ ok: true, user: toPublicUser(updated), effectiveQuotaMb });
    }

    if (action === "set-default-quota") {
      const updated = await updateDefaultStorageQuotaMb(Number(body.defaultQuotaMb));
      return NextResponse.json({ ok: true, defaultQuotaMb: updated.defaultStorageQuotaMb });
    }

    if (action === "set-status") {
      const targetId = String(body.userId || "");
      const nextStatus = body.status;
      if (nextStatus !== "approved" && nextStatus !== "pending" && nextStatus !== "rejected") {
        return NextResponse.json({ error: "无效的授权状态" }, { status: 400 });
      }
      const updated = await adminSetUserStatus(targetId, nextStatus);
      return NextResponse.json({ ok: true, user: toPublicUser(updated) });
    }

    if (action === "revoke-sessions") {
      const targetId = String(body.userId || "");
      const target = await findUserById(targetId);
      if (!target) {
        return NextResponse.json({ error: "用户不存在" }, { status: 404 });
      }
      const removed = await revokeAllSessionsForUser(targetId);
      return NextResponse.json({ ok: true, removed });
    }

    if (action === "delete-user") {
      const targetId = String(body.userId || "");
      if (targetId === gate.user.id) {
        return NextResponse.json({ error: "不能删除当前正在登录的账号" }, { status: 400 });
      }
      const deleted = await adminDeleteUser(targetId);
      let deletedFile = false;
      if (body.deleteData !== false) {
        const filePath = getWorkspaceFileForUser(toPublicUser(deleted));
        try {
          await unlink(filePath);
          deletedFile = true;
        } catch {
          // file may not exist yet
        }
      }
      invalidateWorkspaceCache(targetId);
      return NextResponse.json({ ok: true, deletedUser: toPublicUser(deleted), deletedFile });
    }

    if (action === "delete-project") {
      const targetId = String(body.userId || "");
      const projectId = String(body.projectId || "");
      if (!targetId || !projectId) {
        return NextResponse.json({ error: "缺少参数" }, { status: 400 });
      }
      const target = await findUserById(targetId);
      if (!target) {
        return NextResponse.json({ error: "用户不存在" }, { status: 404 });
      }
      const dataFile = getWorkspaceFileForUser(toPublicUser(target));
      const raw = await readFile(dataFile, "utf8");
      const parsed = normalizeWorkspacePayload(JSON.parse(raw)) as any;
      const before = Array.isArray(parsed?.projects) ? parsed.projects.length : 0;
      const nextProjects = (Array.isArray(parsed?.projects) ? parsed.projects : []).filter(
        (p: any) => String(p?.id || "") !== projectId,
      );
      if (nextProjects.length === before) {
        return NextResponse.json({ error: "项目不存在" }, { status: 404 });
      }
      parsed.projects = nextProjects;
      if (parsed.activeProjectId === projectId) {
        parsed.activeProjectId = nextProjects[0]?.id || "";
      }
      parsed.updatedAt = new Date().toISOString();
      const serialized = JSON.stringify(parsed);
      await atomicWriteWorkspaceFile(dataFile, serialized);
      const version = makeVersionTag(await stat(dataFile));
      setWorkspaceCache(targetId, version, serialized);
      return NextResponse.json({ ok: true, projectCount: nextProjects.length });
    }

    if (action === "clear-workspace") {
      const targetId = String(body.userId || "");
      const target = await findUserById(targetId);
      if (!target) {
        return NextResponse.json({ error: "用户不存在" }, { status: 404 });
      }
      if (isOwnerUser(toPublicUser(target))) {
        return NextResponse.json({ error: "主管理员空间已受保护，请通过备份/逐项管理操作" }, { status: 400 });
      }
      const dataFile = getWorkspaceFileForUser(toPublicUser(target));
      const empty = {
        activeProjectId: "",
        defaultBrandName: target.displayName || target.username,
        brandLibrary: [],
        projects: [],
        groups: [],
        trash: [],
        updatedAt: new Date().toISOString(),
      };
      const serialized = JSON.stringify(empty);
      await atomicWriteWorkspaceFile(dataFile, serialized);
      const version = makeVersionTag(await stat(dataFile));
      setWorkspaceCache(targetId, version, serialized);
      return NextResponse.json({ ok: true });
    }

    if (action === "restore-workspace") {
      const targetId = String(body.userId || "");
      const target = await findUserById(targetId);
      if (!target) {
        return NextResponse.json({ error: "用户不存在" }, { status: 404 });
      }
      const payload = normalizeWorkspacePayload(body.workspace as any);
      if (!payload || !Array.isArray(payload.projects)) {
        return NextResponse.json({ error: "备份文件格式无效（缺少 projects 数组）" }, { status: 400 });
      }
      await externalizeWorkspaceMedia(payload);
      payload.updatedAt = new Date().toISOString();
      const dataFile = getWorkspaceFileForUser(toPublicUser(target));
      const serialized = JSON.stringify(payload);
      await atomicWriteWorkspaceFile(dataFile, serialized);
      const version = makeVersionTag(await stat(dataFile));
      setWorkspaceCache(targetId, version, serialized);
      return NextResponse.json({ ok: true, projectCount: payload.projects.length });
    }

    return NextResponse.json({ error: "不支持的操作" }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "操作失败";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
