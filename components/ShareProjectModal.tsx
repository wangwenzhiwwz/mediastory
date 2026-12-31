"use client";

import { Check, Copy, MagnifyingGlass, ShareNetwork, Trash, X } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import type { CollabUserLite, ContactItem, OutgoingShareItem } from "./ContactsView";
import { AvatarGraphic } from "./PresetAvatar";

export default function ShareProjectModal({
  projectId,
  projectName,
  isSharedIncoming,
  ownerName,
  shareRoleIncoming,
  contacts,
  collaborators,
  accessKey,
  onClose,
  onRefreshCollab,
  onNotify,
}: {
  projectId: string;
  projectName: string;
  isSharedIncoming?: boolean;
  ownerName?: string;
  shareRoleIncoming?: "editor" | "viewer";
  contacts: ContactItem[];
  collaborators: OutgoingShareItem[];
  accessKey?: string;
  onClose: () => void;
  onRefreshCollab: () => Promise<void>;
  onNotify: (msg: string) => void;
}) {
  const [role, setRole] = useState<"editor" | "viewer">("editor");
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<CollabUserLite[]>([]);
  const [busyKey, setBusyKey] = useState("");
  const [copied, setCopied] = useState(false);

  const buildHeaders = (json = false) => {
    const h: Record<string, string> = {};
    if (json) h["content-type"] = "application/json";
    if (accessKey) h["x-access-key"] = accessKey;
    return h;
  };

  useEffect(() => {
    const q = query.trim();
    if (isSharedIncoming || !q) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(() => {
      void fetch(`/api/collab?search=${encodeURIComponent(q)}`, {
        headers: buildHeaders(),
        credentials: "same-origin",
      })
        .then((r) => (r.ok ? r.json() : { users: [] }))
        .then((d: { users?: CollabUserLite[] }) => {
          setSearchResults(Array.isArray(d.users) ? d.users : []);
        })
        .catch(() => setSearchResults([]));
    }, 200);
    return () => clearTimeout(timer);
  }, [query, isSharedIncoming]);

  const handleShare = async (target: { targetUserId?: string; username?: string; label: string }) => {
    setBusyKey(target.targetUserId || target.username || "share");
    try {
      const res = await fetch("/api/collab", {
        method: "POST",
        headers: buildHeaders(true),
        credentials: "same-origin",
        body: JSON.stringify({
          action: "share-project",
          projectId,
          targetUserId: target.targetUserId,
          username: target.username,
          role,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        onNotify(data.error || "分享失败");
        return;
      }
      onNotify(`已邀请「${target.label}」${role === "editor" ? "共同编辑" : "查看"}此项目`);
      setQuery("");
      setSearchResults([]);
      await onRefreshCollab();
    } finally {
      setBusyKey("");
    }
  };

  const handleUpdateRole = async (shareId: string, nextRole: "editor" | "viewer") => {
    setBusyKey(`role-${shareId}`);
    try {
      const res = await fetch("/api/collab", {
        method: "POST",
        headers: buildHeaders(true),
        credentials: "same-origin",
        body: JSON.stringify({ action: "update-share-role", shareId, role: nextRole }),
      });
      if (!res.ok) {
        onNotify("修改权限失败");
        return;
      }
      onNotify(`已更新协作权限为「${nextRole === "editor" ? "可编辑" : "仅查看"}」`);
      await onRefreshCollab();
    } finally {
      setBusyKey("");
    }
  };

  const handleRemoveShare = async (shareId: string, label: string) => {
    setBusyKey(`rm-${shareId}`);
    try {
      const res = await fetch("/api/collab", {
        method: "POST",
        headers: buildHeaders(true),
        credentials: "same-origin",
        body: JSON.stringify({ action: "remove-share", shareId }),
      });
      if (!res.ok) {
        onNotify("移除协作者失败");
        return;
      }
      onNotify(`已移除「${label}」的协作权限`);
      await onRefreshCollab();
    } finally {
      setBusyKey("");
    }
  };

  const handleCopyLink = () => {
    const url = `${window.location.origin}/?project=${encodeURIComponent(projectId)}&tab=${encodeURIComponent("分镜制作")}`;
    void navigator.clipboard?.writeText(url).then(() => {
      setCopied(true);
      onNotify("已复制项目链接（协作者登录后可直接打开）");
      setTimeout(() => setCopied(false), 1800);
    }).catch(() => onNotify("复制失败"));
  };

  const unsharedContacts = contacts.filter(
    (c) => !collaborators.some((col) => col.user.id === c.id),
  );

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="share-modal-dialog" role="dialog" aria-label="分享与协作" onClick={(e) => e.stopPropagation()}>
        <header className="acct-v2-header">
          <div className="share-head-title">
            <ShareNetwork size={17} weight="bold" />
            <h2>分享与协作</h2>
          </div>
          <button type="button" className="acct-v2-close-btn" onClick={onClose} aria-label="关闭">
            <X size={16} weight="bold" />
          </button>
        </header>

        <div className="share-modal-body">
          <div className="share-proj-banner">
            <div>
              <strong>{projectName}</strong>
              <span>
                {isSharedIncoming
                  ? `由 ${ownerName || "其他成员"} 共享 · 你的权限：${shareRoleIncoming === "editor" ? "可共同编辑" : "仅查看"}`
                  : `已授权 ${collaborators.length} 位协作者 · 实时同步防冲突`}
              </span>
            </div>
            <button type="button" className="contacts-sm-btn" onClick={handleCopyLink}>
              {copied ? <Check size={13} weight="bold" /> : <Copy size={13} />}
              <span>{copied ? "已复制" : "复制链接"}</span>
            </button>
          </div>

          {!isSharedIncoming && (
            <div className="share-invite-box">
              <div className="share-invite-row">
                <div className="contacts-add-search">
                  <MagnifyingGlass size={15} />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="搜索用户名邀请协作…"
                  />
                </div>
                <select value={role} onChange={(e) => setRole(e.target.value as "editor" | "viewer")}>
                  <option value="editor">可编辑</option>
                  <option value="viewer">仅查看</option>
                </select>
                <button
                  type="button"
                  className="yellow-btn"
                  disabled={!query.trim() || Boolean(busyKey)}
                  onClick={() => void handleShare({ username: query.trim(), label: query.trim() })}
                >
                  邀请
                </button>
              </div>

              {searchResults.length > 0 && (
                <div className="contacts-search-results">
                  {searchResults.map((u) => {
                    const exists = collaborators.some((col) => col.user.id === u.id);
                    return (
                      <div key={u.id} className="contacts-search-item">
                        <AvatarGraphic avatar={u.avatar} username={u.username} displayName={u.displayName} size={30} />
                        <div className="contacts-search-meta">
                          <strong>{u.displayName}</strong>
                          <span>@{u.username}</span>
                        </div>
                        <button
                          type="button"
                          className={`contacts-sm-btn ${exists ? "is-muted" : "is-primary"}`}
                          disabled={exists || Boolean(busyKey)}
                          onClick={() => void handleShare({ targetUserId: u.id, label: u.displayName })}
                        >
                          {exists ? "已在协作" : "邀请"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {unsharedContacts.length > 0 && (
                <div className="share-quick-contacts">
                  <span className="share-sub-label">从联系人快速添加</span>
                  <div className="share-contact-chips">
                    {unsharedContacts.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        disabled={Boolean(busyKey)}
                        onClick={() => void handleShare({ targetUserId: c.id, label: c.alias || c.displayName })}
                      >
                        <AvatarGraphic avatar={c.avatar} username={c.username} displayName={c.displayName} size={22} />
                        <span>{c.alias || c.displayName}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {!isSharedIncoming && (
            <div className="share-collab-list">
              <span className="share-sub-label">当前协作者 ({collaborators.length})</span>
              {collaborators.length === 0 ? (
                <div className="share-empty">尚未添加协作者，邀请后即可共同编辑此项目</div>
              ) : (
                collaborators.map((col) => (
                  <div key={col.shareId} className="share-collab-item">
                    <AvatarGraphic avatar={col.user.avatar} username={col.user.username} displayName={col.user.displayName} size={34} />
                    <div className="share-collab-meta">
                      <strong>{col.user.displayName}</strong>
                      <span>@{col.user.username}</span>
                    </div>
                    <select
                      value={col.role}
                      disabled={busyKey === `role-${col.shareId}`}
                      onChange={(e) => void handleUpdateRole(col.shareId, e.target.value as "editor" | "viewer")}
                    >
                      <option value="editor">可编辑</option>
                      <option value="viewer">仅查看</option>
                    </select>
                    <button
                      type="button"
                      className="contacts-sm-btn is-danger"
                      disabled={busyKey === `rm-${col.shareId}`}
                      onClick={() => void handleRemoveShare(col.shareId, col.user.displayName)}
                      title="移除协作者"
                    >
                      <Trash size={13} />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        <footer className="acct-v2-footer">
          <span className="share-foot-hint">编辑保存后双方自动同步（支持并发冲突保护）</span>
          <button type="button" className="yellow-btn" onClick={onClose}>完成</button>
        </footer>
      </div>
    </div>
  );
}
