import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { access, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { NextRequest } from "next/server";

export type AuthRole = "admin" | "member";
export type UserStatus = "approved" | "pending" | "rejected";

export const FREE_REGISTER_LIMIT = 10;
export const DEFAULT_USER_QUOTA_MB = 500;

type SystemSettings = {
  defaultStorageQuotaMb: number;
};

export type StoredUser = {
  id: string;
  username: string;
  displayName: string;
  role: AuthRole;
  status?: UserStatus;
  avatar?: string;
  /** Per-user storage quota in MB. undefined = follow default; 0 = unlimited. */
  storageQuotaMb?: number;
  salt: string;
  passwordHash: string;
  createdAt: string;
};

export type PublicUser = {
  id: string;
  username: string;
  displayName: string;
  role: AuthRole;
  status: UserStatus;
  avatar?: string;
  storageQuotaMb?: number;
  createdAt: string;
};

type StoredSession = {
  tokenHash: string;
  userId: string;
  createdAt: string;
  expiresAt: number;
};

export const SESSION_COOKIE_NAME = "ms_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

// Pre-computed salted scrypt digest for the default admin account "wangwenzhi"
// (no plaintext password is ever committed to source control).
export const SEED_ADMIN_USERNAME = "wangwenzhi";
export const SEED_ADMIN_ID = "user-wangwenzhi";
const SEED_ADMIN_SALT = "183d6d895300fcafa75e8062543d14af";
const SEED_ADMIN_HASH =
  "7213d5bccf9ed05e1b7c08e07054ce6f1ad90a3571ac6df2e2d0f737bf094f6d5ecd9af1f2729d39ca7be74a83b004d88842d862afc95a0294bb02108649aa94";

function dataDir() {
  return process.env.DATA_DIR || path.join(process.cwd(), "data");
}

function usersFile() {
  return path.join(dataDir(), "users.json");
}

function sessionsFile() {
  return path.join(dataDir(), "sessions.json");
}

function settingsFile() {
  return path.join(dataDir(), "settings.json");
}

let settingsCache: SystemSettings | null = null;

export async function getSystemSettings(): Promise<SystemSettings> {
  if (settingsCache) return settingsCache;
  await mkdir(dataDir(), { recursive: true });
  try {
    await access(settingsFile());
    const parsed = JSON.parse(await readFile(settingsFile(), "utf8")) as Partial<SystemSettings>;
    const mb = Number(parsed?.defaultStorageQuotaMb);
    settingsCache = {
      defaultStorageQuotaMb: Number.isFinite(mb) && mb >= 0 ? Math.round(mb) : DEFAULT_USER_QUOTA_MB,
    };
  } catch {
    settingsCache = { defaultStorageQuotaMb: DEFAULT_USER_QUOTA_MB };
  }
  return settingsCache;
}

export async function updateDefaultStorageQuotaMb(mbRaw: number): Promise<SystemSettings> {
  const mb = Math.round(Number(mbRaw));
  if (!Number.isFinite(mb) || mb < 0 || mb > 102400) {
    throw new Error("默认配额需在 0–102400 MB 之间（0 表示不限制）");
  }
  const next: SystemSettings = { defaultStorageQuotaMb: mb };
  settingsCache = next;
  await atomicWriteJson(settingsFile(), next);
  return next;
}

export async function getEffectiveQuotaMbForUser(user: Pick<StoredUser, "id" | "username" | "storageQuotaMb"> | PublicUser): Promise<number> {
  // Primary owner account is always unlimited
  if (isOwnerUser(user)) return 0;
  if (typeof user.storageQuotaMb === "number" && Number.isFinite(user.storageQuotaMb) && user.storageQuotaMb >= 0) {
    return Math.round(user.storageQuotaMb);
  }
  const settings = await getSystemSettings();
  return settings.defaultStorageQuotaMb;
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function hashPassword(password: string, salt = randomBytes(16).toString("hex")) {
  const hash = scryptSync(password, salt, 64).toString("hex");
  return { salt, passwordHash: hash };
}

export function verifyPassword(password: string, salt: string, storedHash: string) {
  if (!password || !salt || !storedHash) return false;
  try {
    const derived = scryptSync(password, salt, 64);
    const expected = Buffer.from(storedHash, "hex");
    return derived.length === expected.length && timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function toPublicUser(user: StoredUser): PublicUser {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    role: user.role,
    status: user.status || "approved",
    avatar: user.avatar || "",
    storageQuotaMb: typeof user.storageQuotaMb === "number" ? user.storageQuotaMb : undefined,
    createdAt: user.createdAt,
  };
}

let usersCache: StoredUser[] | null = null;
let sessionsCache: StoredSession[] | null = null;
let authWriteChain: Promise<void> = Promise.resolve();

async function atomicWriteJson(filePath: string, data: unknown) {
  const op = authWriteChain.then(async () => {
    await mkdir(path.dirname(filePath), { recursive: true });
    const tmp = `${filePath}.tmp-${process.pid}-${Math.random().toString(36).slice(2, 8)}`;
    await writeFile(tmp, JSON.stringify(data, null, 2), "utf8");
    await rename(tmp, filePath);
  });
  authWriteChain = op.catch(() => {});
  return op;
}

export async function loadUsers(): Promise<StoredUser[]> {
  if (usersCache) return usersCache;
  await mkdir(dataDir(), { recursive: true });
  let users: StoredUser[] = [];
  try {
    await access(usersFile());
    const parsed = JSON.parse(await readFile(usersFile(), "utf8"));
    if (Array.isArray(parsed)) users = parsed;
  } catch {
    users = [];
  }

  // Ensure default admin account "wangwenzhi" always exists with the seeded hash
  const existingAdmin = users.find((u) => u.username.toLowerCase() === SEED_ADMIN_USERNAME);
  if (!existingAdmin) {
    users.unshift({
      id: SEED_ADMIN_ID,
      username: SEED_ADMIN_USERNAME,
      displayName: "WANGWENZHI",
      role: "admin",
      salt: SEED_ADMIN_SALT,
      passwordHash: SEED_ADMIN_HASH,
      createdAt: new Date().toISOString(),
    });
    await atomicWriteJson(usersFile(), users);
  }
  usersCache = users;
  return users;
}

async function loadSessions(): Promise<StoredSession[]> {
  if (sessionsCache) return sessionsCache;
  await mkdir(dataDir(), { recursive: true });
  let sessions: StoredSession[] = [];
  try {
    await access(sessionsFile());
    const parsed = JSON.parse(await readFile(sessionsFile(), "utf8"));
    if (Array.isArray(parsed)) sessions = parsed;
  } catch {
    sessions = [];
  }
  const now = Date.now();
  const active = sessions.filter((s) => s && s.tokenHash && s.userId && s.expiresAt > now);
  if (active.length !== sessions.length) {
    await atomicWriteJson(sessionsFile(), active);
  }
  sessionsCache = active;
  return active;
}

export async function findUserByUsername(username: string): Promise<StoredUser | undefined> {
  const norm = username.trim().toLowerCase();
  if (!norm) return undefined;
  const users = await loadUsers();
  return users.find((u) => u.username.toLowerCase() === norm);
}

export async function findUserById(id: string): Promise<StoredUser | undefined> {
  const users = await loadUsers();
  return users.find((u) => u.id === id);
}

export async function getRegistrationQuota() {
  const users = await loadUsers();
  const registeredCount = users.filter((u) => !isOwnerUser(u)).length;
  const remainingFreeSlots = Math.max(0, FREE_REGISTER_LIMIT - registeredCount);
  return {
    freeLimit: FREE_REGISTER_LIMIT,
    registeredCount,
    remainingFreeSlots,
    requiresApproval: registeredCount >= FREE_REGISTER_LIMIT,
  };
}

export async function registerUser(
  usernameRaw: string,
  password: string,
  displayNameRaw?: string,
  options?: { forceApproved?: boolean },
) {
  const username = usernameRaw.trim();
  if (!/^[a-zA-Z0-9_\u4e00-\u9fa5-]{2,24}$/.test(username)) {
    throw new Error("用户名需为 2-24 位字母、数字、中文、下划线或短横线");
  }
  if (!password || password.length < 6) {
    throw new Error("密码长度至少为 6 位");
  }
  if (password.length > 128) {
    throw new Error("密码长度不能超过 128 位");
  }
  const users = await loadUsers();
  if (users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
    throw new Error("该用户名已被注册，请更换或直接登录");
  }
  const registeredNonOwnerCount = users.filter((u) => !isOwnerUser(u)).length;
  const status: UserStatus =
    options?.forceApproved || registeredNonOwnerCount < FREE_REGISTER_LIMIT
      ? "approved"
      : "pending";
  const { salt, passwordHash } = hashPassword(password);
  const newUser: StoredUser = {
    id: `user-${randomBytes(8).toString("hex")}`,
    username,
    displayName: (displayNameRaw || username).trim().slice(0, 32) || username,
    role: "member",
    status,
    salt,
    passwordHash,
    createdAt: new Date().toISOString(),
  };
  const nextUsers = [...users, newUser];
  usersCache = nextUsers;
  await atomicWriteJson(usersFile(), nextUsers);
  return newUser;
}

export async function updateUserPassword(userId: string, currentPassword: string, newPassword: string) {
  if (!newPassword || newPassword.length < 6) {
    throw new Error("新密码长度至少为 6 位");
  }
  if (newPassword.length > 128) {
    throw new Error("新密码长度不能超过 128 位");
  }
  const users = await loadUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx < 0) throw new Error("账号不存在");
  const user = users[idx];
  if (!verifyPassword(currentPassword, user.salt, user.passwordHash)) {
    throw new Error("当前密码不正确");
  }
  const { salt, passwordHash } = hashPassword(newPassword);
  const updated = { ...user, salt, passwordHash };
  const nextUsers = users.map((u, i) => (i === idx ? updated : u));
  usersCache = nextUsers;
  await atomicWriteJson(usersFile(), nextUsers);
  return updated;
}

export async function updateUserProfile(
  userId: string,
  patch: { avatar?: string; displayName?: string },
) {
  const users = await loadUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx < 0) throw new Error("账号不存在");
  const user = users[idx];

  let nextAvatar = user.avatar || "";
  if (patch.avatar !== undefined) {
    const val = String(patch.avatar || "").trim();
    if (!val || val.startsWith("preset:") || val.startsWith("/api/media/")) {
      nextAvatar = val.slice(0, 128);
    } else {
      throw new Error("无效的头像地址");
    }
  }

  const nextDisplayName =
    patch.displayName !== undefined
      ? String(patch.displayName || "").trim().slice(0, 32) || user.username
      : user.displayName;

  const updated: StoredUser = {
    ...user,
    avatar: nextAvatar,
    displayName: nextDisplayName,
  };
  const nextUsers = users.map((u, i) => (i === idx ? updated : u));
  usersCache = nextUsers;
  await atomicWriteJson(usersFile(), nextUsers);
  return updated;
}

export async function createSession(userId: string): Promise<{ token: string; expiresAt: number }> {
  const token = randomBytes(32).toString("hex");
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const sessions = await loadSessions();
  const nextSessions = [
    ...sessions.filter((s) => s.expiresAt > Date.now()).slice(-200),
    {
      tokenHash: hashToken(token),
      userId,
      createdAt: new Date().toISOString(),
      expiresAt,
    },
  ];
  sessionsCache = nextSessions;
  await atomicWriteJson(sessionsFile(), nextSessions);
  return { token, expiresAt };
}

export async function deleteSessionByToken(token?: string | null) {
  if (!token) return;
  const targetHash = hashToken(token);
  const sessions = await loadSessions();
  const nextSessions = sessions.filter((s) => s.tokenHash !== targetHash);
  if (nextSessions.length !== sessions.length) {
    sessionsCache = nextSessions;
    await atomicWriteJson(sessionsFile(), nextSessions);
  }
}

export async function getSessionUser(request: NextRequest): Promise<PublicUser | null> {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value || "";
  if (!token) return null;
  const targetHash = hashToken(token);
  const sessions = await loadSessions();
  const match = sessions.find((s) => s.tokenHash === targetHash && s.expiresAt > Date.now());
  if (!match) return null;
  const user = await findUserById(match.userId);
  if (!user) return null;
  const pub = toPublicUser(user);
  if (pub.status !== "approved") return null;
  return pub;
}

export function getLegacyAccessKeyUser(request: NextRequest): PublicUser | null {
  const expected = process.env.ACCESS_KEY || "";
  if (!expected) return null;
  const given = request.headers.get("x-access-key") || request.cookies.get("mediastory-key")?.value || "";
  if (!given) return null;
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return {
    id: SEED_ADMIN_ID,
    username: SEED_ADMIN_USERNAME,
    displayName: "WANGWENZHI",
    role: "admin",
    status: "approved",
    createdAt: "",
  };
}

export async function getRequestUser(request: NextRequest): Promise<PublicUser | null> {
  const sessionUser = await getSessionUser(request);
  if (sessionUser) return sessionUser;
  return getLegacyAccessKeyUser(request);
}

export function getWorkspaceFileForUser(user: PublicUser): string {
  // Primary owner keeps the original workspace.json so zero existing data is moved or lost
  if (user.id === SEED_ADMIN_ID || user.username.toLowerCase() === SEED_ADMIN_USERNAME) {
    return path.join(dataDir(), "workspace.json");
  }
  const safeId = path.basename(user.id).replace(/[^a-zA-Z0-9_-]/g, "");
  return path.join(dataDir(), "workspaces", `${safeId}.json`);
}

export function isOwnerUser(user: Pick<StoredUser, "id" | "username"> | PublicUser): boolean {
  return user.id === SEED_ADMIN_ID || user.username.toLowerCase() === SEED_ADMIN_USERNAME;
}

export async function getActiveSessionCounts(): Promise<Map<string, number>> {
  const sessions = await loadSessions();
  const now = Date.now();
  const counts = new Map<string, number>();
  for (const s of sessions) {
    if (s.expiresAt > now) {
      counts.set(s.userId, (counts.get(s.userId) || 0) + 1);
    }
  }
  return counts;
}

export async function revokeAllSessionsForUser(userId: string): Promise<number> {
  const sessions = await loadSessions();
  const nextSessions = sessions.filter((s) => s.userId !== userId);
  const removed = sessions.length - nextSessions.length;
  if (removed > 0) {
    sessionsCache = nextSessions;
    await atomicWriteJson(sessionsFile(), nextSessions);
  }
  return removed;
}

export async function adminCreateUser(
  usernameRaw: string,
  password: string,
  displayNameRaw?: string,
  role: AuthRole = "member",
) {
  const user = await registerUser(usernameRaw, password, displayNameRaw, { forceApproved: true });
  if (role === "admin") {
    const users = await loadUsers();
    const updated = { ...user, role: "admin" as AuthRole, status: "approved" as UserStatus };
    const nextUsers = users.map((u) => (u.id === user.id ? updated : u));
    usersCache = nextUsers;
    await atomicWriteJson(usersFile(), nextUsers);
    return updated;
  }
  return user;
}

export async function adminSetUserQuota(userId: string, quotaMb: number | null) {
  const users = await loadUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx < 0) throw new Error("账号不存在");
  const target = users[idx];
  if (isOwnerUser(target)) {
    throw new Error("主管理员账号默认不限制存储空间");
  }
  let nextQuota: number | undefined;
  if (quotaMb === null || quotaMb === undefined) {
    nextQuota = undefined; // reset to system default
  } else {
    const val = Math.round(Number(quotaMb));
    if (!Number.isFinite(val) || val < 0 || val > 102400) {
      throw new Error("配额需在 0–102400 MB 之间（0 表示不限制）");
    }
    nextQuota = val;
  }
  const updated: StoredUser = { ...target, storageQuotaMb: nextQuota };
  const nextUsers = users.map((u, i) => (i === idx ? updated : u));
  usersCache = nextUsers;
  await atomicWriteJson(usersFile(), nextUsers);
  return updated;
}

export async function adminSetUserStatus(userId: string, status: UserStatus) {
  const users = await loadUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx < 0) throw new Error("账号不存在");
  const target = users[idx];
  if (isOwnerUser(target) && status !== "approved") {
    throw new Error("不能限制主管理员账号的使用权限");
  }
  const updated: StoredUser = { ...target, status };
  const nextUsers = users.map((u, i) => (i === idx ? updated : u));
  usersCache = nextUsers;
  await atomicWriteJson(usersFile(), nextUsers);
  if (status !== "approved") {
    await revokeAllSessionsForUser(userId);
  }
  return updated;
}

export async function adminResetUserPassword(userId: string, newPassword: string) {
  if (!newPassword || newPassword.length < 6) {
    throw new Error("新密码长度至少为 6 位");
  }
  if (newPassword.length > 128) {
    throw new Error("新密码长度不能超过 128 位");
  }
  const users = await loadUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx < 0) throw new Error("账号不存在");
  const { salt, passwordHash } = hashPassword(newPassword);
  const updated = { ...users[idx], salt, passwordHash };
  const nextUsers = users.map((u, i) => (i === idx ? updated : u));
  usersCache = nextUsers;
  await atomicWriteJson(usersFile(), nextUsers);
  await revokeAllSessionsForUser(userId);
  return updated;
}

export async function adminUpdateUser(
  userId: string,
  patch: { displayName?: string; role?: AuthRole },
) {
  const users = await loadUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx < 0) throw new Error("账号不存在");
  const target = users[idx];
  const nextRole = patch.role ?? target.role;
  if (isOwnerUser(target) && nextRole !== "admin") {
    throw new Error("不能取消主管理员账号的管理员权限");
  }
  const nextDisplayName =
    patch.displayName !== undefined
      ? patch.displayName.trim().slice(0, 32) || target.username
      : target.displayName;
  const updated: StoredUser = {
    ...target,
    displayName: nextDisplayName,
    role: nextRole === "admin" ? "admin" : "member",
  };
  const nextUsers = users.map((u, i) => (i === idx ? updated : u));
  usersCache = nextUsers;
  await atomicWriteJson(usersFile(), nextUsers);
  return updated;
}

export async function adminDeleteUser(userId: string) {
  const users = await loadUsers();
  const target = users.find((u) => u.id === userId);
  if (!target) throw new Error("账号不存在");
  if (isOwnerUser(target)) {
    throw new Error("不能删除主管理员账号");
  }
  const nextUsers = users.filter((u) => u.id !== userId);
  usersCache = nextUsers;
  await atomicWriteJson(usersFile(), nextUsers);
  await revokeAllSessionsForUser(userId);
  return target;
}

export function isHttpsRequest(request: NextRequest): boolean {
  const proto = request.headers.get("x-forwarded-proto") || "";
  if (proto.includes("https")) return true;
  return request.url.startsWith("https://");
}
