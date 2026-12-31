import { randomBytes } from "node:crypto";
import { access, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

export type ProjectShareRole = "editor" | "viewer";

export type ContactEntry = {
  contactUserId: string;
  alias?: string;
  addedAt: string;
};

export type ProjectShare = {
  id: string;
  ownerId: string;
  projectId: string;
  targetUserId: string;
  role: ProjectShareRole;
  createdAt: string;
  updatedAt: string;
};

type CollabStore = {
  contacts: Record<string, ContactEntry[]>;
  shares: ProjectShare[];
};

function dataDir() {
  return process.env.DATA_DIR || path.join(process.cwd(), "data");
}

function collabFile() {
  return path.join(dataDir(), "collab.json");
}

let collabCache: CollabStore | null = null;
let collabWriteChain: Promise<void> = Promise.resolve();

async function atomicWriteCollab(store: CollabStore) {
  const op = collabWriteChain.then(async () => {
    await mkdir(dataDir(), { recursive: true });
    const file = collabFile();
    const tmp = `${file}.tmp-${process.pid}-${Math.random().toString(36).slice(2, 8)}`;
    await writeFile(tmp, JSON.stringify(store, null, 2), "utf8");
    await rename(tmp, file);
  });
  collabWriteChain = op.catch(() => {});
  return op;
}

export async function loadCollabStore(): Promise<CollabStore> {
  if (collabCache) return collabCache;
  await mkdir(dataDir(), { recursive: true });
  try {
    await access(collabFile());
    const parsed = JSON.parse(await readFile(collabFile(), "utf8")) as Partial<CollabStore>;
    collabCache = {
      contacts: parsed?.contacts && typeof parsed.contacts === "object" ? parsed.contacts : {},
      shares: Array.isArray(parsed?.shares) ? parsed.shares : [],
    };
  } catch {
    collabCache = { contacts: {}, shares: [] };
  }
  return collabCache;
}

export async function getContactsForUser(userId: string): Promise<ContactEntry[]> {
  const store = await loadCollabStore();
  return Array.isArray(store.contacts[userId]) ? store.contacts[userId] : [];
}

export async function addContactForUser(ownerId: string, contactUserId: string, alias?: string): Promise<ContactEntry> {
  const store = await loadCollabStore();
  const list = Array.isArray(store.contacts[ownerId]) ? [...store.contacts[ownerId]] : [];
  const cleanAlias = (alias || "").trim().slice(0, 24);
  const existingIdx = list.findIndex((c) => c.contactUserId === contactUserId);
  let entry: ContactEntry;
  if (existingIdx >= 0) {
    entry = {
      ...list[existingIdx],
      alias: cleanAlias || list[existingIdx].alias,
    };
    list[existingIdx] = entry;
  } else {
    entry = {
      contactUserId,
      alias: cleanAlias || undefined,
      addedAt: new Date().toISOString(),
    };
    list.unshift(entry);
  }
  const next: CollabStore = {
    ...store,
    contacts: { ...store.contacts, [ownerId]: list },
  };
  collabCache = next;
  await atomicWriteCollab(next);
  return entry;
}

export async function removeContactForUser(ownerId: string, contactUserId: string): Promise<boolean> {
  const store = await loadCollabStore();
  const list = Array.isArray(store.contacts[ownerId]) ? store.contacts[ownerId] : [];
  const filtered = list.filter((c) => c.contactUserId !== contactUserId);
  if (filtered.length === list.length) return false;
  const next: CollabStore = {
    ...store,
    contacts: { ...store.contacts, [ownerId]: filtered },
  };
  collabCache = next;
  await atomicWriteCollab(next);
  return true;
}

export async function updateContactAlias(ownerId: string, contactUserId: string, alias: string): Promise<ContactEntry | null> {
  const store = await loadCollabStore();
  const list = Array.isArray(store.contacts[ownerId]) ? [...store.contacts[ownerId]] : [];
  const idx = list.findIndex((c) => c.contactUserId === contactUserId);
  if (idx < 0) return null;
  const entry: ContactEntry = {
    ...list[idx],
    alias: alias.trim().slice(0, 24) || undefined,
  };
  list[idx] = entry;
  const next: CollabStore = {
    ...store,
    contacts: { ...store.contacts, [ownerId]: list },
  };
  collabCache = next;
  await atomicWriteCollab(next);
  return entry;
}

export async function getSharesOwnedBy(ownerId: string): Promise<ProjectShare[]> {
  const store = await loadCollabStore();
  return store.shares.filter((s) => s.ownerId === ownerId);
}

export async function getSharesForTarget(targetUserId: string): Promise<ProjectShare[]> {
  const store = await loadCollabStore();
  return store.shares.filter((s) => s.targetUserId === targetUserId);
}

export async function findShareRecord(ownerId: string, projectId: string, targetUserId: string): Promise<ProjectShare | undefined> {
  const store = await loadCollabStore();
  return store.shares.find(
    (s) => s.ownerId === ownerId && s.projectId === projectId && s.targetUserId === targetUserId,
  );
}

export async function upsertProjectShare(
  ownerId: string,
  projectId: string,
  targetUserId: string,
  role: ProjectShareRole,
): Promise<ProjectShare> {
  const store = await loadCollabStore();
  const shares = [...store.shares];
  const now = new Date().toISOString();
  const idx = shares.findIndex(
    (s) => s.ownerId === ownerId && s.projectId === projectId && s.targetUserId === targetUserId,
  );
  let record: ProjectShare;
  if (idx >= 0) {
    record = { ...shares[idx], role, updatedAt: now };
    shares[idx] = record;
  } else {
    record = {
      id: `share-${randomBytes(8).toString("hex")}`,
      ownerId,
      projectId,
      targetUserId,
      role,
      createdAt: now,
      updatedAt: now,
    };
    shares.unshift(record);
  }
  const next: CollabStore = { ...store, shares };
  collabCache = next;
  await atomicWriteCollab(next);
  return record;
}

export async function updateProjectShareRole(shareId: string, ownerId: string, role: ProjectShareRole): Promise<ProjectShare | null> {
  const store = await loadCollabStore();
  const idx = store.shares.findIndex((s) => s.id === shareId && s.ownerId === ownerId);
  if (idx < 0) return null;
  const record: ProjectShare = { ...store.shares[idx], role, updatedAt: new Date().toISOString() };
  const shares = store.shares.map((s, i) => (i === idx ? record : s));
  const next: CollabStore = { ...store, shares };
  collabCache = next;
  await atomicWriteCollab(next);
  return record;
}

export async function removeProjectShare(shareId: string, actorUserId: string): Promise<ProjectShare | null> {
  const store = await loadCollabStore();
  const target = store.shares.find(
    (s) => s.id === shareId && (s.ownerId === actorUserId || s.targetUserId === actorUserId),
  );
  if (!target) return null;
  const shares = store.shares.filter((s) => s.id !== shareId);
  const next: CollabStore = { ...store, shares };
  collabCache = next;
  await atomicWriteCollab(next);
  return target;
}

export async function removeSharesForProject(ownerId: string, projectId: string): Promise<void> {
  const store = await loadCollabStore();
  const shares = store.shares.filter((s) => !(s.ownerId === ownerId && s.projectId === projectId));
  if (shares.length === store.shares.length) return;
  const next: CollabStore = { ...store, shares };
  collabCache = next;
  await atomicWriteCollab(next);
}
