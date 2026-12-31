import { NextRequest, NextResponse } from "next/server";
import {
  createSession,
  deleteSessionByToken,
  findUserByUsername,
  getRequestUser,
  isHttpsRequest,
  registerUser,
  SESSION_COOKIE_NAME,
  toPublicUser,
  updateUserPassword,
  verifyPassword,
} from "@/lib/auth";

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
  const user = await getRequestUser(request);
  if (!user) {
    return NextResponse.json(
      { authenticated: false, user: null },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  }
  return NextResponse.json(
    { authenticated: true, user },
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
      const session = await createSession(user.id);
      const res = NextResponse.json({ ok: true, user: toPublicUser(user) });
      return setSessionCookie(request, res, session.token, session.expiresAt);
    }

    if (action === "register") {
      const username = String(body.username || "").trim();
      const password = String(body.password || "");
      const displayName = String(body.displayName || "").trim();
      const newUser = await registerUser(username, password, displayName);
      const session = await createSession(newUser.id);
      const res = NextResponse.json({ ok: true, user: toPublicUser(newUser) }, { status: 201 });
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

    return NextResponse.json({ error: "不支持的操作" }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "请求失败，请稍后重试";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
