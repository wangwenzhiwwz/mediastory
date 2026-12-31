import { readFile, stat } from "node:fs/promises";
import { NextRequest, NextResponse } from "next/server";
import {
  findUserById,
  findUserByUsername,
  getEffectiveQuotaMbForUser,
  getRequestUser,
  getWorkspaceFileForUser,
  loadUsers,
  toPublicUser,
} from "@/lib/auth";
import {
  addContactForUser,
  findShareRecord,
  getContactsForUser,
  getSharesForTarget,
  getSharesOwnedBy,
  removeContactForUser,
  removeProjectShare,
  updateContactAlias,
  updateProjectShareRole,
  upsertProjectShare,
  type ProjectShareRole,
} from "@/lib/collab";
import { externalizeWorkspaceMedia, getMediaDir } from "@/lib/media";
import {
  atomicWriteWorkspaceFile,
  estimateIncomingWorkspaceBytes,
  makeVersionTag,
  normalizeWorkspacePayload,
  setWorkspaceCache,
} from "@/lib/workspace-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function toMinimalUser(u: ReturnType<typeof toPublicUser>) {
  return {
    id: u.id,
    username: u.username,
    displayName: u.displayName,
    avatar: u.avatar || "",
    role: u.role,
  };
}

export async function GET(request: NextRequest) {
  const user = await getRequestUser(request);
  if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });

  // Fetch single live shared project for opening / polling
  const qOwnerId = request.nextUrl.searchParams.get("ownerId") || "";
  const qProjectId = request.nextUrl.searchParams.get("projectId") || "";
  if (qOwnerId && qProjectId) {
    let shareRole: ProjectShareRole = "editor";
    let shareId = "";
    if (qOwnerId !== user.id) {
      const share = await findShareRecord(qOwnerId, qProjectId, user.id);
      if (!share) return NextResponse.json({ error: "无权访问该共享项目" }, { status: 403 });
      shareRole = share.role;
      shareId = share.id;
    }
    const owner = await findUserById(qOwnerId);
    if (!owner) return NextResponse.json({ error: "项目所有者不存在" }, { status: 404 });
    const ownerPub = toPublicUser(owner);
    const ownerFile = getWorkspaceFileForUser(ownerPub);
    try {
      const [st, raw] = await Promise.all([stat(ownerFile), readFile(ownerFile, "utf8")]);
      const ownerVersion = makeVersionTag(st);
      const clientVer = request.headers.get("x-owner-version") || "";
      if (clientVer && clientVer === ownerVersion) {
        return NextResponse.json(
          { unchanged: true, ownerVersion, shareRole, shareId },
          { headers: { "Cache-Control": "private, no-store" } },
        );
      }
      const parsed = normalizeWorkspacePayload(JSON.parse(raw)) as any;
      const proj = (Array.isArray(parsed?.projects) ? parsed.projects : []).find(
        (p: any) => String(p?.id || "") === qProjectId,
      );
      if (!proj) return NextResponse.json({ error: "该项目已被所有者删除" }, { status: 404 });
      return NextResponse.json(
        {
          project: proj,
          owner: toMinimalUser(ownerPub),
          ownerVersion,
          shareRole,
          shareId,
        },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    } catch {
      return NextResponse.json({ error: "读取共享项目失败" }, { status: 500 });
    }
  }

  const search = (request.nextUrl.searchParams.get("search") || "").trim().toLowerCase();
  const allUsers = await loadUsers();
  const userMap = new Map(allUsers.map((u) => [u.id, toPublicUser(u)]));

  // User lookup endpoint for adding contacts / sharing projects
  if (search) {
    const matches = allUsers
      .map(toPublicUser)
      .filter(
        (u) =>
          u.id !== user.id &&
          u.status === "approved" &&
          (u.username.toLowerCase().includes(search) ||
            u.displayName.toLowerCase().includes(search)),
      )
      .slice(0, 12)
      .map(toMinimalUser);
    return NextResponse.json({ users: matches }, { headers: { "Cache-Control": "private, no-store" } });
  }

  const [rawContacts, outgoing, incoming] = await Promise.all([
    getContactsForUser(user.id),
    getSharesOwnedBy(user.id),
    getSharesForTarget(user.id),
  ]);

  const contacts = rawContacts
    .map((c) => {
      const target = userMap.get(c.contactUserId);
      if (!target || target.status !== "approved") return null;
      return {
        ...toMinimalUser(target),
        alias: c.alias || "",
        addedAt: c.addedAt,
      };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const sharesByProject: Record<
    string,
    Array<{
      shareId: string;
      role: ProjectShareRole;
      createdAt: string;
      user: ReturnType<typeof toMinimalUser>;
    }>
  > = {};

  for (const s of outgoing) {
    const target = userMap.get(s.targetUserId);
    if (!target || target.status !== "approved") continue;
    if (!sharesByProject[s.projectId]) sharesByProject[s.projectId] = [];
    sharesByProject[s.projectId].push({
      shareId: s.id,
      role: s.role,
      createdAt: s.createdAt,
      user: toMinimalUser(target),
    });
  }

  // Enrich incoming shares with real project name/shot count from owner workspace
  const ownerWsCache = new Map<string, { version: string; projects: any[] }>();
  const sharedWithMe = (
    await Promise.all(
      incoming.map(async (s) => {
        const owner = userMap.get(s.ownerId);
        if (!owner || owner.status !== "approved") return null;
        let cached = ownerWsCache.get(owner.id);
        if (!cached) {
          try {
            const file = getWorkspaceFileForUser(owner);
            const [st, raw] = await Promise.all([stat(file), readFile(file, "utf8")]);
            const parsed = JSON.parse(raw) as any;
            cached = {
              version: makeVersionTag(st),
              projects: Array.isArray(parsed?.projects) ? parsed.projects : [],
            };
          } catch {
            cached = { version: "", projects: [] };
          }
          ownerWsCache.set(owner.id, cached);
        }
        const proj = cached.projects.find((p: any) => String(p?.id || "") === s.projectId);
        if (!proj) return null;
        return {
          shareId: s.id,
          projectId: s.projectId,
          projectName: String(proj.name || "未命名项目"),
          format: String(proj.format || "16:9"),
          shotCount: Array.isArray(proj.shots) ? proj.shots.length : 0,
          role: s.role,
          owner: toMinimalUser(owner),
          ownerVersion: cached.version,
          updatedAt: s.updatedAt,
        };
      }),
    )
  ).filter((item): item is NonNullable<typeof item> => Boolean(item));

  return NextResponse.json(
    { contacts, sharesByProject, sharedWithMe },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(request: NextRequest) {
  const user = await getRequestUser(request);
  if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });

  try {
    const body = (await request.json().catch(() => ({}))) as {
      action?: string;
      username?: string;
      contactUserId?: string;
      alias?: string;
      projectId?: string;
      targetUserId?: string;
      role?: ProjectShareRole;
      shareId?: string;
    };
    const action = body.action || "";

    if (action === "add-contact") {
      const targetUsername = String(body.username || "").trim();
      const targetId = String(body.contactUserId || "").trim();
      const target = targetId
        ? await findUserById(targetId)
        : await findUserByUsername(targetUsername);
      if (!target) {
        return NextResponse.json({ error: "未找到该用户名对应的账号" }, { status: 404 });
      }
      const pub = toPublicUser(target);
      if (pub.id === user.id) {
        return NextResponse.json({ error: "不能添加自己为联系人" }, { status: 400 });
      }
      if (pub.status !== "approved") {
        return NextResponse.json({ error: "该账号尚未通过管理员授权，暂不可添加" }, { status: 400 });
      }
      const entry = await addContactForUser(user.id, pub.id, body.alias);
      return NextResponse.json({
        ok: true,
        contact: { ...toMinimalUser(pub), alias: entry.alias || "", addedAt: entry.addedAt },
      });
    }

    if (action === "update-contact-alias") {
      const contactUserId = String(body.contactUserId || "");
      const updated = await updateContactAlias(user.id, contactUserId, String(body.alias || ""));
      if (!updated) return NextResponse.json({ error: "联系人不存在" }, { status: 404 });
      return NextResponse.json({ ok: true, alias: updated.alias || "" });
    }

    if (action === "remove-contact") {
      const contactUserId = String(body.contactUserId || "");
      await removeContactForUser(user.id, contactUserId);
      return NextResponse.json({ ok: true });
    }

    if (action === "share-project") {
      const projectId = String(body.projectId || "");
      if (!projectId) return NextResponse.json({ error: "缺少项目 ID" }, { status: 400 });
      const role: ProjectShareRole = body.role === "viewer" ? "viewer" : "editor";

      // Verify caller actually owns this project
      const ownFile = getWorkspaceFileForUser(user);
      const raw = await readFile(ownFile, "utf8");
      const parsed = JSON.parse(raw) as any;
      const exists = Array.isArray(parsed?.projects) && parsed.projects.some((p: any) => String(p?.id || "") === projectId);
      if (!exists) {
        return NextResponse.json({ error: "仅项目所有者可分享此项目" }, { status: 403 });
      }

      const target = body.targetUserId
        ? await findUserById(String(body.targetUserId))
        : await findUserByUsername(String(body.username || "").trim());
      if (!target) return NextResponse.json({ error: "未找到该用户账号" }, { status: 404 });
      const targetPub = toPublicUser(target);
      if (targetPub.id === user.id) {
        return NextResponse.json({ error: "无需将项目分享给自己" }, { status: 400 });
      }
      if (targetPub.status !== "approved") {
        return NextResponse.json({ error: "该账号尚未通过授权，暂不可分享" }, { status: 400 });
      }

      const share = await upsertProjectShare(user.id, projectId, targetPub.id, role);
      // Convenience: ensure collaborator is also in caller's contacts
      await addContactForUser(user.id, targetPub.id);
      return NextResponse.json({
        ok: true,
        share: {
          shareId: share.id,
          role: share.role,
          createdAt: share.createdAt,
          user: toMinimalUser(targetPub),
        },
      });
    }

    if (action === "update-share-role") {
      const shareId = String(body.shareId || "");
      const role: ProjectShareRole = body.role === "viewer" ? "viewer" : "editor";
      const updated = await updateProjectShareRole(shareId, user.id, role);
      if (!updated) return NextResponse.json({ error: "共享记录不存在或无权限" }, { status: 404 });
      return NextResponse.json({ ok: true, share: updated });
    }

    if (action === "remove-share") {
      const shareId = String(body.shareId || "");
      const removed = await removeProjectShare(shareId, user.id);
      if (!removed) return NextResponse.json({ error: "共享记录不存在或无权限" }, { status: 404 });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "不支持的操作" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "操作失败" },
      { status: 400 },
    );
  }
}

export async function PUT(request: NextRequest) {
  const user = await getRequestUser(request);
  if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });

  try {
    const body = (await request.json()) as {
      ownerId?: string;
      project?: any;
      ownerVersion?: string;
      force?: boolean;
    };
    const ownerId = String(body.ownerId || "");
    const incomingProj = body.project;
    if (!ownerId || !incomingProj || !incomingProj.id) {
      return NextResponse.json({ error: "无效的协同项目数据" }, { status: 400 });
    }
    const projectId = String(incomingProj.id);

    // Must be owner or editor collaborator
    if (ownerId !== user.id) {
      const share = await findShareRecord(ownerId, projectId, user.id);
      if (!share) return NextResponse.json({ error: "无权访问该共享项目" }, { status: 403 });
      if (share.role !== "editor") {
        return NextResponse.json({ error: "当前为仅查看权限，无法保存修改" }, { status: 403 });
      }
    }

    const owner = await findUserById(ownerId);
    if (!owner) return NextResponse.json({ error: "项目所有者不存在" }, { status: 404 });
    const ownerPub = toPublicUser(owner);
    const ownerFile = getWorkspaceFileForUser(ownerPub);

    const currentSt = await stat(ownerFile);
    const currentVersion = makeVersionTag(currentSt);
    if (body.ownerVersion && !body.force && body.ownerVersion !== currentVersion) {
      return NextResponse.json(
        { error: "项目已被其他协作者更新", conflict: true, serverVersion: currentVersion },
        { status: 409, headers: { "X-Workspace-Version": currentVersion } },
      );
    }

    const raw = await readFile(ownerFile, "utf8");
    const ownerWs = normalizeWorkspacePayload(JSON.parse(raw)) as any;
    const projects = Array.isArray(ownerWs?.projects) ? ownerWs.projects : [];
    const idx = projects.findIndex((p: any) => String(p?.id || "") === projectId);
    if (idx < 0) {
      return NextResponse.json({ error: "该项目已被所有者移除" }, { status: 404 });
    }

    // Strip client-only collab metadata before saving to owner's workspace
    const cleanProject = { ...incomingProj };
    delete cleanProject._ownerId;
    delete cleanProject._ownerName;
    delete cleanProject._ownerUsername;
    delete cleanProject._shareRole;
    delete cleanProject._ownerVersion;
    delete cleanProject._shareId;

    const nextWs = {
      ...ownerWs,
      projects: projects.map((p: any, i: number) => (i === idx ? cleanProject : p)),
      updatedAt: new Date().toISOString(),
    };

    const quotaMb = await getEffectiveQuotaMbForUser(ownerPub);
    if (quotaMb > 0) {
      const estimatedBytes = await estimateIncomingWorkspaceBytes(nextWs, getMediaDir(), ownerPub.avatar);
      if (estimatedBytes > quotaMb * 1024 * 1024) {
        return NextResponse.json(
          { error: `项目所有者空间已满（配额 ${quotaMb} MB），无法继续保存`, code: "QUOTA_EXCEEDED" },
          { status: 413 },
        );
      }
    }

    const { replaced } = await externalizeWorkspaceMedia(nextWs);
    const serialized = JSON.stringify(nextWs);
    await atomicWriteWorkspaceFile(ownerFile, serialized);
    const newVersion = makeVersionTag(await stat(ownerFile));
    setWorkspaceCache(ownerPub.id, newVersion, serialized);

    return NextResponse.json({
      ok: true,
      ownerVersion: newVersion,
      updatedAt: nextWs.updatedAt,
      replacedMedia: replaced,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "保存协同修改失败" },
      { status: 500 },
    );
  }
}
