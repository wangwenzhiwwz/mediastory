"use client";

import {
  ArrowClockwise,
  FolderOpen,
  MagnifyingGlass,
  Plus,
  ShareNetwork,
  Trash,
  UserPlus,
  UsersThree,
  X,
} from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { AvatarGraphic } from "./PresetAvatar";

export type CollabUserLite = {
  id: string;
  username: string;
  displayName: string;
  avatar?: string;
  role: "admin" | "member";
};

export type ContactItem = CollabUserLite & {
  alias: string;
  addedAt: string;
};

export type SharedWithMeItem = {
  shareId: string;
  projectId: string;
  projectName: string;
  format: string;
  shotCount: number;
  role: "editor" | "viewer";
  owner: CollabUserLite;
  ownerVersion: string;
  updatedAt: string;
};

export type OutgoingShareItem = {
  shareId: string;
  role: "editor" | "viewer";
  createdAt: string;
  user: CollabUserLite;
};

export default function ContactsView({
  contacts,
  sharedWithMe,
  ownProjects,
  sharesByProject,
  loading,
  accessKey,
  onRefresh,
  onNotify,
  onOpenSharedProject,
  onOpenShareModal,
}: {
  contacts: ContactItem[];
  sharedWithMe: SharedWithMeItem[];
  ownProjects: Array<{ id: string; name: string; format?: string; shotCount: number }>;
  sharesByProject: Record<string, OutgoingShareItem[]>;
  loading: boolean;
  accessKey?: string;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
  onOpenSharedProject: (item: SharedWithMeItem) => void;
  onOpenShareModal: (projectId: string) => void;
}) {
  const [showAdd, setShowAdd] = useState(false);
  const [query, setQuery] = useState("");
  const [alias, setAlias] = useState("");
  const [searchResults, setSearchResults] = useState<CollabUserLite[]>([]);
  const [searching, setSearching] = useState(false);
  const [busyKey, setBusyKey] = useState("");
  const [sharePickerForContact, setSharePickerForContact] = useState<string | null>(null);
  const [shareRole, setShareRole] = useState<"editor" | "viewer">("editor");
  const [filterText, setFilterText] = useState("");

  const buildHeaders = (json = false) => {
    const h: Record<string, string> = {};
    if (json) h["content-type"] = "application/json";
    if (accessKey) h["x-access-key"] = accessKey;
    return h;
  };

  useEffect(() => {
    const q = query.trim();
    if (!showAdd || !q) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(() => {
      setSearching(true);
      void fetch(`/api/collab?search=${encodeURIComponent(q)}`, {
        headers: buildHeaders(),
        credentials: "same-origin",
      })
        .then((r) => (r.ok ? r.json() : { users: [] }))
        .then((d: { users?: CollabUserLite[] }) => {
          setSearchResults(Array.isArray(d.users) ? d.users : []);
        })
        .catch(() => setSearchResults([]))
        .finally(() => setSearching(false));
    }, 220);
    return () => clearTimeout(timer);
  }, [query, showAdd]);

  const handleAddContact = async (target: { username?: string; contactUserId?: string; label?: string }) => {
    setBusyKey(target.contactUserId || target.username || "add");
    try {
      const res = await fetch("/api/collab", {
        method: "POST",
        headers: buildHeaders(true),
        credentials: "same-origin",
        body: JSON.stringify({
          action: "add-contact",
          username: target.username,
          contactUserId: target.contactUserId,
          alias: alias.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok) {
        onNotify(data.error || "添加联系人失败");
        return;
      }
      onNotify(`已添加联系人「${target.label || target.username}」`);
      setQuery("");
      setAlias("");
      setSearchResults([]);
      setShowAdd(false);
      await onRefresh();
    } catch {
      onNotify("添加联系人失败，请检查网络");
    } finally {
      setBusyKey("");
    }
  };

  const handleRemoveContact = async (c: ContactItem) => {
    setBusyKey(`rm-${c.id}`);
    try {
      const res = await fetch("/api/collab", {
        method: "POST",
        headers: buildHeaders(true),
        credentials: "same-origin",
        body: JSON.stringify({ action: "remove-contact", contactUserId: c.id }),
      });
      if (!res.ok) {
        onNotify("移除联系人失败");
        return;
      }
      onNotify(`已移除联系人「${c.alias || c.displayName}」`);
      await onRefresh();
    } finally {
      setBusyKey("");
    }
  };

  const handleQuickShareProject = async (contact: ContactItem, projectId: string, projectName: string) => {
    setBusyKey(`qs-${contact.id}-${projectId}`);
    try {
      const res = await fetch("/api/collab", {
        method: "POST",
        headers: buildHeaders(true),
        credentials: "same-origin",
        body: JSON.stringify({
          action: "share-project",
          projectId,
          targetUserId: contact.id,
          role: shareRole,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok) {
        onNotify(data.error || "分享项目失败");
        return;
      }
      onNotify(`已将「${projectName}」分享给 ${contact.alias || contact.displayName}（${shareRole === "editor" ? "可编辑" : "仅查看"}）`);
      setSharePickerForContact(null);
      await onRefresh();
    } finally {
      setBusyKey("");
    }
  };

  const handleLeaveShare = async (item: SharedWithMeItem) => {
    setBusyKey(`leave-${item.shareId}`);
    try {
      const res = await fetch("/api/collab", {
        method: "POST",
        headers: buildHeaders(true),
        credentials: "same-origin",
        body: JSON.stringify({ action: "remove-share", shareId: item.shareId }),
      });
      if (!res.ok) {
        onNotify("退出协作失败");
        return;
      }
      onNotify(`已退出项目「${item.projectName}」的协作`);
      await onRefresh();
    } finally {
      setBusyKey("");
    }
  };

  const filteredContacts = contacts.filter((c) => {
    const q = filterText.trim().toLowerCase();
    if (!q) return true;
    return (
      c.username.toLowerCase().includes(q) ||
      c.displayName.toLowerCase().includes(q) ||
      c.alias.toLowerCase().includes(q)
    );
  });

  const outgoingEntries = Object.entries(sharesByProject)
    .map(([pid, list]) => {
      const proj = ownProjects.find((p) => p.id === pid);
      if (!proj || list.length === 0) return null;
      return { project: proj, collaborators: list };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  return (
    <section className="contacts-main">
      <header className="projects-top">
        <div>
          <h1>联系人与协作</h1>
        </div>
        <div className="projects-actions">
          <label className="search-box">
            <MagnifyingGlass />
            <input
              type="text"
              placeholder="筛选联系人…"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="contacts-refresh-btn"
            onClick={() => void onRefresh()}
            disabled={loading}
            title="刷新"
          >
            <ArrowClockwise size={15} />
          </button>
          <button
            type="button"
            className="yellow-btn contacts-add-btn"
            onClick={() => setShowAdd((v) => !v)}
          >
            <UserPlus size={15} weight="bold" />
            <span>{showAdd ? "收起" : "添加联系人"}</span>
          </button>
        </div>
      </header>

      {showAdd && (
        <div className="contacts-add-panel">
          <div className="contacts-add-row">
            <div className="contacts-add-search">
              <MagnifyingGlass size={15} />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="输入对方的用户名或显示名称搜索…"
                autoFocus
              />
            </div>
            <input
              type="text"
              className="contacts-alias-input"
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              placeholder="备注名（选填）"
              maxLength={24}
            />
            <button
              type="button"
              className="yellow-btn"
              disabled={!query.trim() || Boolean(busyKey)}
              onClick={() => void handleAddContact({ username: query.trim(), label: query.trim() })}
            >
              <Plus size={14} weight="bold" />
              <span>直接添加</span>
            </button>
          </div>
          {searching && <p className="contacts-search-hint">正在搜索已授权用户…</p>}
          {!searching && searchResults.length > 0 && (
            <div className="contacts-search-results">
              {searchResults.map((u) => {
                const already = contacts.some((c) => c.id === u.id);
                return (
                  <div key={u.id} className="contacts-search-item">
                    <AvatarGraphic avatar={u.avatar} username={u.username} displayName={u.displayName} size={32} />
                    <div className="contacts-search-meta">
                      <strong>{u.displayName}</strong>
                      <span>@{u.username}</span>
                    </div>
                    <button
                      type="button"
                      className={`contacts-sm-btn ${already ? "is-muted" : "is-primary"}`}
                      disabled={already || Boolean(busyKey)}
                      onClick={() => void handleAddContact({ contactUserId: u.id, label: u.displayName })}
                    >
                      {already ? "已添加" : "添加"}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
          {!searching && query.trim() && searchResults.length === 0 && (
            <p className="contacts-search-hint">未匹配到其他已授权账号，可直接点击「直接添加」按精确用户名查找</p>
          )}
        </div>
      )}

      <div className="contacts-section">
        <div className="contacts-sec-head">
          <h2>我的联系人 <span>{contacts.length}</span></h2>
        </div>
        {filteredContacts.length === 0 ? (
          <div className="contacts-empty">
            <UsersThree size={30} weight="duotone" />
            <p>{filterText.trim() ? "没有匹配的联系人" : "还没有添加联系人"}</p>
            <span>点击右上角「添加联系人」输入对方用户名，即可一键分享并共同编辑项目</span>
          </div>
        ) : (
          <div className="contacts-grid">
            {filteredContacts.map((c) => {
              const display = c.alias || c.displayName;
              const isPicking = sharePickerForContact === c.id;
              return (
                <article key={c.id} className="contact-card">
                  <div className="contact-card-head">
                    <AvatarGraphic avatar={c.avatar} username={c.username} displayName={c.displayName} size={42} />
                    <div className="contact-card-meta">
                      <strong>{display}</strong>
                      <span>@{c.username}{c.alias && c.alias !== c.displayName ? ` · ${c.displayName}` : ""}</span>
                    </div>
                  </div>
                  <div className="contact-card-actions">
                    <button
                      type="button"
                      className="contacts-sm-btn is-primary"
                      onClick={() => setSharePickerForContact(isPicking ? null : c.id)}
                    >
                      <ShareNetwork size={13} weight="bold" />
                      <span>分享项目</span>
                    </button>
                    <button
                      type="button"
                      className="contacts-sm-btn is-danger"
                      disabled={busyKey === `rm-${c.id}`}
                      onClick={() => void handleRemoveContact(c)}
                      title="移除联系人"
                    >
                      <Trash size={13} />
                    </button>
                  </div>
                  {isPicking && (
                    <div className="contact-share-picker">
                      <div className="contact-share-picker-head">
                        <span>选择要分享的项目</span>
                        <select
                          value={shareRole}
                          onChange={(e) => setShareRole(e.target.value as "editor" | "viewer")}
                        >
                          <option value="editor">可编辑</option>
                          <option value="viewer">仅查看</option>
                        </select>
                        <button type="button" onClick={() => setSharePickerForContact(null)}><X size={13} /></button>
                      </div>
                      {ownProjects.length === 0 ? (
                        <small className="contact-share-empty">暂无可分享的自有项目</small>
                      ) : (
                        <div className="contact-share-list">
                          {ownProjects.map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              disabled={Boolean(busyKey)}
                              onClick={() => void handleQuickShareProject(c, p.id, p.name)}
                            >
                              <FolderOpen size={13} />
                              <span>{p.name}</span>
                              <em>{p.shotCount} 镜</em>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      <div className="contacts-section">
        <div className="contacts-sec-head">
          <h2>与我共享的项目 <span>{sharedWithMe.length}</span></h2>
        </div>
        {sharedWithMe.length === 0 ? (
          <div className="contacts-empty is-compact">
            <span>暂未收到他人分享的项目</span>
          </div>
        ) : (
          <div className="collab-share-list">
            {sharedWithMe.map((item) => (
              <div key={item.shareId} className="collab-share-row">
                <div className="collab-share-left">
                  <AvatarGraphic avatar={item.owner.avatar} username={item.owner.username} displayName={item.owner.displayName} size={36} />
                  <div>
                    <strong>{item.projectName}</strong>
                    <span>来自 {item.owner.displayName} · {item.shotCount} 镜 · {item.format}</span>
                  </div>
                </div>
                <div className="collab-share-right">
                  <span className={`collab-role-tag ${item.role === "editor" ? "is-editor" : ""}`}>
                    {item.role === "editor" ? "可编辑" : "仅查看"}
                  </span>
                  <button
                    type="button"
                    className="contacts-sm-btn is-primary"
                    onClick={() => onOpenSharedProject(item)}
                  >
                    打开协作
                  </button>
                  <button
                    type="button"
                    className="contacts-sm-btn is-danger"
                    disabled={busyKey === `leave-${item.shareId}`}
                    onClick={() => void handleLeaveShare(item)}
                  >
                    退出
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {outgoingEntries.length > 0 && (
        <div className="contacts-section">
          <div className="contacts-sec-head">
            <h2>我共享出去的项目 <span>{outgoingEntries.length}</span></h2>
          </div>
          <div className="collab-share-list">
            {outgoingEntries.map(({ project, collaborators }) => (
              <div key={project.id} className="collab-share-row">
                <div className="collab-share-left">
                  <div className="collab-proj-icon"><FolderOpen size={18} weight="duotone" /></div>
                  <div>
                    <strong>{project.name}</strong>
                    <span>已共享给 {collaborators.length} 人 · {project.shotCount} 镜</span>
                  </div>
                </div>
                <div className="collab-share-right">
                  <div className="collab-avatar-stack">
                    {collaborators.slice(0, 4).map((col) => (
                      <AvatarGraphic
                        key={col.shareId}
                        avatar={col.user.avatar}
                        username={col.user.username}
                        displayName={col.user.displayName}
                        size={26}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    className="contacts-sm-btn"
                    onClick={() => onOpenShareModal(project.id)}
                  >
                    管理共享
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
