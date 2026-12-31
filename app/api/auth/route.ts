import { NextRequest, NextResponse } from "next/server";
import {
  createSession,
  deleteSessionByToken,
  findUserByUsername,
  getEffectiveQuotaMbForUser,
  getRegistrationQuota,
  getRequestUser,
  getWorkspaceFileForUser,
  isHttpsRequest,
  registerUser,
  SESSION_COOKIE_NAME,
  toPublicUser,
  updateUserPassword,
  updateUserProfile,
  verifyPassword,
} from "@/lib/auth";
import { getMediaDir, persistDataUrlToMedia } from "@/lib/media";
import { readWorkspaceStats } from "@/lib/workspace-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function setSessionCookie(request: NextRequest, response: NextResponse, token: string, expiresAt: number) {
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRequest(request),
    maxAge: Math.max(0, Math.floor((expiresAt - Date.now()) / 1000)),
  });
  return response;
}

export async function GET(request: NextRequest) {
  const [user, registration] = await Promise.all([
    getRequestUser(request),
    getRegistrationQuota(),
  ]);
  if (!user) {
    return NextResponse.json(
      { authenticated: false, user: null, registration },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  }
  const [quotaMb, wsStats] = await Promise.all([
    getEffectiveQuotaMbForUser(user),
    readWorkspaceStats(getWorkspaceFileForUser(user), getMediaDir(), user.avatar),
  ]);
  return NextResponse.json(
    {
      authenticated: true,
      user,
      registration,
      storage: {
        usedBytes: wsStats.storageBytes,
        workspaceBytes: wsStats.workspaceBytes,
        mediaBytes: wsStats.mediaBytes,
        quotaMb,
        isUnlimited: quotaMb === 0,
      },
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      action?: string;
      username?: string;
      password?: string;
      displayName?: string;
      currentPassword?: string;
      newPassword?: string;
      avatar?: string;
    };
    const action = body.action || "";

    if (action === "login") {
      const username = String(body.username || "").trim();
      const password = String(body.password || "");
      if (!username || !password) {
        return NextResponse.json({ error: "请输入用户名和密码" }, { status: 400 });
      }
      const user = await findUserByUsername(username);
      if (!user || !verifyPassword(password, user.salt, user.passwordHash)) {
        return NextResponse.json({ error: "用户名或密码错误" }, { status: 401 });
      }
      const pub = toPublicUser(user);
      if (pub.status === "pending") {
        return NextResponse.json(
          { error: "账号正在等待管理员授权审核，通过后即可登录", code: "PENDING_APPROVAL" },
          { status: 403 },
        );
      }
      if (pub.status === "rejected") {
        return NextResponse.json(
          { error: "该账号未获管理员授权，如需使用请联系管理员", code: "REJECTED" },
          { status: 403 },
        );
      }
      const session = await createSession(user.id);
      const res = NextResponse.json({ ok: true, user: pub });
      return setSessionCookie(request, res, session.token, session.expiresAt);
    }

    if (action === "register") {
      const username = String(body.username || "").trim();
      const password = String(body.password || "");
      const displayName = String(body.displayName || "").trim();
      const newUser = await registerUser(username, password, displayName);
      const pub = toPublicUser(newUser);
      const registration = await getRegistrationQuota();
      if (pub.status === "pending") {
        return NextResponse.json(
          {
            ok: true,
            pendingApproval: true,
            user: pub,
            registration,
            message: "注册申请已提交，前 10 位免审核名额已满，请等待管理员授权后登录",
          },
          { status: 202 },
        );
      }
      const session = await createSession(newUser.id);
      const res = NextResponse.json(
        { ok: true, pendingApproval: false, user: pub, registration },
        { status: 201 },
      );
      return setSessionCookie(request, res, session.token, session.expiresAt);
    }

    if (action === "logout") {
      const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
      await deleteSessionByToken(token);
      const res = NextResponse.json({ ok: true });
      res.cookies.delete(SESSION_COOKIE_NAME);
      res.cookies.delete("mediastory-key");
      return res;
    }

    if (action === "change-password") {
      const current = await getRequestUser(request);
      if (!current) {
        return NextResponse.json({ error: "请先登录" }, { status: 401 });
      }
      const updated = await updateUserPassword(
        current.id,
        String(body.currentPassword || ""),
        String(body.newPassword || ""),
      );
      return NextResponse.json({ ok: true, user: toPublicUser(updated) });
    }

    if (action === "update-profile") {
      const current = await getRequestUser(request);
      if (!current) {
        return NextResponse.json({ error: "请先登录" }, { status: 401 });
      }
      let nextAvatar = body.avatar;
      if (typeof nextAvatar === "string" && nextAvatar.startsWith("data:image/")) {
        if (nextAvatar.length > 4_000_000) {
          return NextResponse.json({ error: "头像图片过大，请选择较小的图片" }, { status: 400 });
        }
        const storedUrl = await persistDataUrlToMedia(nextAvatar);
        if (!storedUrl) {
          return NextResponse.json({ error: "头像图片格式不支持，请使用 PNG/JPG/WebP" }, { status: 400 });
        }
        nextAvatar = storedUrl;
      }
      const updated = await updateUserProfile(current.id, {
        avatar: nextAvatar,
        displayName: body.displayName,
      });
      return NextResponse.json({ ok: true, user: toPublicUser(updated) });
    }

    return NextResponse.json({ error: "不支持的操作" }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "请求失败，请稍后重试";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
