"use client";

import {
  ArrowClockwise,
  ArrowLeft,
  DownloadSimple,
  FolderOpen,
  Lock,
  MagnifyingGlass,
  Plus,
  Trash,
  UploadSimple,
  UserPlus,
  UsersThree,
  X,
} from "@phosphor-icons/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AvatarGraphic } from "./PresetAvatar";

type AdminUserStats = {
  exists: boolean;
  projectCount: number;
  shotCount: number;
  folderCount: number;
  trashCount: number;
  brandCount: number;
  storageBytes: number;
  workspaceBytes?: number;
  mediaBytes?: number;
  updatedAt: string;
};

type UserStatus = "approved" | "pending" | "rejected";

type AdminUserRecord = {
  id: string;
  username: string;
  displayName: string;
  role: "admin" | "member";
  status: UserStatus;
  avatar?: string;
  storageQuotaMb?: number;
  effectiveQuotaMb: number;
  usesCustomQuota?: boolean;
  createdAt: string;
  isOwner: boolean;
  activeSessions: number;
  stats: AdminUserStats;
};

type AdminTotals = {
  users: number;
  projects: number;
  shots: number;
  storageBytes: number;
  activeSessions: number;
  pending: number;
};

type RegistrationQuota = {
  freeLimit: number;
  registeredCount: number;
  remainingFreeSlots: number;
  requiresApproval: boolean;
};

type AdminUserDetail = {
  user: {
    id: string;
    username: string;
    displayName: string;
    role: "admin" | "member";
    isOwner: boolean;
  };
  stats: AdminUserStats;
  defaultBrandName: string;
  groups: Array<{ id: string; name: string }>;
  projects: Array<{
    id: string;
    name: string;
    client: string;
    format: string;
    dueDate: string;
    shotCount: number;
    groupId?: string;
  }>;
};

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 KB";
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function formatDateTime(iso?: string): string {
  if (!iso) return "暂无记录";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "暂无记录";
  return d.toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export default function AdminUsersModal({
  currentUserId,
  accessKey,
  onClose,
  onNotify,
  onCurrentUserDataChanged,
}: {
  currentUserId: string;
  accessKey?: string;
  onClose: () => void;
  onNotify: (msg: string) => void;
  onCurrentUserDataChanged?: () => void;
}) {
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [totals, setTotals] = useState<AdminTotals>({
    users: 0,
    projects: 0,
    shots: 0,
    storageBytes: 0,
    activeSessions: 0,
    pending: 0,
  });
  const [quota, setQuota] = useState<RegistrationQuota | null>(null);
  const [defaultQuotaMb, setDefaultQuotaMb] = useState<number>(500);
  const [editingDefaultQuota, setEditingDefaultQuota] = useState(false);
  const [defaultQuotaInput, setDefaultQuotaInput] = useState("500");
  const [quotaTargetId, setQuotaTargetId] = useState<string | null>(null);
  const [quotaInput, setQuotaInput] = useState("500");
  const [savingQuota, setSavingQuota] = useState(false);
  const [statusFilter, setStatusFilter] = useState<"all" | UserStatus>("all");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  // Create user state
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newUsername, setNewUsername] = useState("");
  const [newDisplayName, setNewDisplayName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<"member" | "admin">("member");
  const [creating, setCreating] = useState(false);

  // Reset password inline state
  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [resetPwd, setResetPwd] = useState("");
  const [resetting, setResetting] = useState(false);

  // Detail / user data inspection state
  const [detail, setDetail] = useState<AdminUserDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [busyKey, setBusyKey] = useState("");

  // Inline confirm bar
  const [pendingConfirm, setPendingConfirm] = useState<{
    message: string;
    confirmLabel: string;
    showDeleteDataOption?: boolean;
    onConfirm: (deleteData: boolean) => Promise<void>;
  } | null>(null);
  const [deleteDataChecked, setDeleteDataChecked] = useState(true);

  const restoreInputRef = useRef<HTMLInputElement>(null);
  const restoreUserIdRef = useRef<string>("");

  const buildHeaders = useCallback(
    (json = false) => {
      const h: Record<string, string> = {};
      if (json) h["content-type"] = "application/json";
      if (accessKey) h["x-access-key"] = accessKey;
      return h;
    },
    [accessKey],
  );

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/users", {
        headers: buildHeaders(),
        credentials: "same-origin",
      });
      const data = (await res.json().catch(() => ({}))) as {
        users?: AdminUserRecord[];
        totals?: AdminTotals;
        registration?: RegistrationQuota;
        defaultQuotaMb?: number;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "加载用户列表失败");
      setUsers(Array.isArray(data.users) ? data.users : []);
      if (data.totals) setTotals(data.totals);
      if (data.registration) setQuota(data.registration);
      if (typeof data.defaultQuotaMb === "number") {
        setDefaultQuotaMb(data.defaultQuotaMb);
        setDefaultQuotaInput(String(data.defaultQuotaMb));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载用户列表失败");
    } finally {
      setLoading(false);
    }
  }, [buildHeaders]);

  const fetchUserDetail = useCallback(
    async (userId: string) => {
      setDetailLoading(true);
      setError("");
      try {
        const res = await fetch(`/api/admin/users?userId=${encodeURIComponent(userId)}`, {
          headers: buildHeaders(),
          credentials: "same-origin",
        });
        const data = (await res.json().catch(() => ({}))) as AdminUserDetail & { error?: string };
        if (!res.ok) throw new Error(data.error || "加载用户数据失败");
        setDetail(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "加载用户数据失败");
      } finally {
        setDetailLoading(false);
      }
    },
    [buildHeaders],
  );

  useEffect(() => {
    void fetchUsers();
  }, [fetchUsers]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (statusFilter !== "all" && (u.status || "approved") !== statusFilter) return false;
      if (!q) return true;
      return (
        u.username.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q)
      );
    });
  }, [users, search, statusFilter]);

  const handleSaveDefaultQuota = async (nextMb: number) => {
    setSavingQuota(true);
    setError("");
    try {
      await postAction({ action: "set-default-quota", defaultQuotaMb: nextMb });
      setDefaultQuotaMb(nextMb);
      setDefaultQuotaInput(String(nextMb));
      setEditingDefaultQuota(false);
      onNotify(nextMb === 0 ? "已将新用户默认空间配额设为不限制" : `已将新用户默认空间配额设为 ${nextMb} MB`);
      await fetchUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存默认配额失败");
    } finally {
      setSavingQuota(false);
    }
  };

  const handleSaveUserQuota = async (u: AdminUserRecord, nextMb: number | null) => {
    setSavingQuota(true);
    setError("");
    try {
      await postAction({ action: "set-quota", userId: u.id, quotaMb: nextMb });
      setQuotaTargetId(null);
      if (nextMb === null) onNotify(`已将「${u.displayName}」配额恢复为默认（${defaultQuotaMb || "不限"} MB）`);
      else if (nextMb === 0) onNotify(`已将「${u.displayName}」空间配额设为不限制`);
      else onNotify(`已将「${u.displayName}」空间配额设为 ${nextMb} MB`);
      await fetchUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存用户配额失败");
    } finally {
      setSavingQuota(false);
    }
  };

  const handleSetStatus = async (u: AdminUserRecord, status: UserStatus) => {
    setBusyKey(`status-${u.id}`);
    setError("");
    try {
      await postAction({ action: "set-status", userId: u.id, status });
      const msg =
        status === "approved"
          ? `已同意授权「${u.displayName}」，该账号现在可登录使用`
          : status === "rejected"
            ? `已拒绝「${u.displayName}」的注册申请`
            : `已暂停「${u.displayName}」的使用授权`;
      onNotify(msg);
      await fetchUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "更新授权状态失败");
    } finally {
      setBusyKey("");
    }
  };

  const postAction = async (payload: Record<string, unknown>) => {
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: buildHeaders(true),
      credentials: "same-origin",
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown> & { error?: string };
    if (!res.ok) throw new Error(String(data.error || "操作失败"));
    return data;
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creating) return;
    setError("");
    if (!newUsername.trim() || !newPassword) {
      setError("请输入新用户的用户名和初始密码");
      return;
    }
    setCreating(true);
    try {
      await postAction({
        action: "create-user",
        username: newUsername.trim(),
        displayName: newDisplayName.trim(),
        password: newPassword,
        role: newRole,
      });
      onNotify(`已创建用户「${newUsername.trim()}」`);
      setNewUsername("");
      setNewDisplayName("");
      setNewPassword("");
      setNewRole("member");
      setShowCreateForm(false);
      await fetchUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "创建用户失败");
    } finally {
      setCreating(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent, userId: string, username: string) => {
    e.preventDefault();
    if (resetting) return;
    if (resetPwd.length < 6) {
      setError("新密码长度至少为 6 位");
      return;
    }
    setResetting(true);
    setError("");
    try {
      await postAction({ action: "reset-password", userId, newPassword: resetPwd });
      onNotify(`已重置「${username}」的密码并使其旧会话下线`);
      setResetTargetId(null);
      setResetPwd("");
      await fetchUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "重置密码失败");
    } finally {
      setResetting(false);
    }
  };

  const handleToggleRole = async (u: AdminUserRecord) => {
    const nextRole = u.role === "admin" ? "member" : "admin";
    setBusyKey(`role-${u.id}`);
    setError("");
    try {
      await postAction({ action: "update-user", userId: u.id, role: nextRole });
      onNotify(`已将「${u.displayName}」设为${nextRole === "admin" ? "管理员" : "团队成员"}`);
      await fetchUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "权限更新失败");
    } finally {
      setBusyKey("");
    }
  };

  const handleRevokeSessions = async (u: AdminUserRecord) => {
    setBusyKey(`revoke-${u.id}`);
    setError("");
    try {
      const data = await postAction({ action: "revoke-sessions", userId: u.id });
      onNotify(`已注销「${u.displayName}」的 ${Number(data.removed || 0)} 个在线会话`);
      await fetchUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "强制下线失败");
    } finally {
      setBusyKey("");
    }
  };

  const handleDownloadBackup = (userId: string, username: string) => {
    const a = document.createElement("a");
    a.href = `/api/admin/users?userId=${encodeURIComponent(userId)}&download=1`;
    a.download = `mediastory-backup-${username}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    onNotify(`正在下载「${username}」的数据备份`);
  };

  const triggerRestoreBackup = (userId: string) => {
    restoreUserIdRef.current = userId;
    restoreInputRef.current?.click();
  };

  const handleRestoreFileChange = async (file?: File) => {
    const targetUserId = restoreUserIdRef.current;
    if (!file || !targetUserId) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const targetUser = users.find((u) => u.id === targetUserId);
      setPendingConfirm({
        message: `确定使用「${file.name}」覆盖恢复「${targetUser?.displayName || "该用户"}」的工作区数据？`,
        confirmLabel: "确认覆盖恢复",
        onConfirm: async () => {
          setBusyKey(`restore-${targetUserId}`);
          try {
            const res = await postAction({
              action: "restore-workspace",
              userId: targetUserId,
              workspace: parsed,
            });
            onNotify(`已恢复 ${Number(res.projectCount || 0)} 个项目`);
            if (targetUserId === currentUserId) onCurrentUserDataChanged?.();
            await fetchUsers();
            if (detail?.user.id === targetUserId) await fetchUserDetail(targetUserId);
          } finally {
            setBusyKey("");
          }
        },
      });
    } catch {
      setError("无法解析 JSON 备份文件，请检查文件内容");
    } finally {
      if (restoreInputRef.current) restoreInputRef.current.value = "";
    }
  };

  const requestDeleteUser = (u: AdminUserRecord) => {
    setDeleteDataChecked(true);
    setPendingConfirm({
      message: `确定删除账号「${u.displayName}」（@${u.username}）？`,
      confirmLabel: "确认删除",
      showDeleteDataOption: true,
      onConfirm: async (deleteData) => {
        setBusyKey(`del-${u.id}`);
        try {
          await postAction({ action: "delete-user", userId: u.id, deleteData });
          onNotify(`已删除账号「${u.displayName}」${deleteData ? "及其数据" : ""}`);
          if (detail?.user.id === u.id) setDetail(null);
          await fetchUsers();
        } finally {
          setBusyKey("");
        }
      },
    });
  };

  const requestDeleteProject = (userId: string, projectId: string, projectName: string) => {
    setPendingConfirm({
      message: `确定从该用户空间永久删除项目「${projectName}」？`,
      confirmLabel: "删除项目",
      onConfirm: async () => {
        setBusyKey(`proj-${projectId}`);
        try {
          await postAction({ action: "delete-project", userId, projectId });
          onNotify(`已删除项目「${projectName}」`);
          if (userId === currentUserId) onCurrentUserDataChanged?.();
          await Promise.all([fetchUsers(), fetchUserDetail(userId)]);
        } finally {
          setBusyKey("");
        }
      },
    });
  };

  const requestClearWorkspace = (target: AdminUserDetail["user"]) => {
    setPendingConfirm({
      message: `确定清空「${target.displayName}」的全部项目、文件夹与回收站数据？此操作不可撤销。`,
      confirmLabel: "确认清空",
      onConfirm: async () => {
        setBusyKey(`clear-${target.id}`);
        try {
          await postAction({ action: "clear-workspace", userId: target.id });
          onNotify(`已清空「${target.displayName}」的工作区数据`);
          if (target.id === currentUserId) onCurrentUserDataChanged?.();
          await Promise.all([fetchUsers(), fetchUserDetail(target.id)]);
        } finally {
          setBusyKey("");
        }
      },
    });
  };

  return (
    <div className="modal-backdrop admin-modal-backdrop" onClick={onClose}>
      <div
        className="admin-users-dialog"
        role="dialog"
        aria-label="用户管理"
        onClick={(e) => e.stopPropagation()}
      >
        <input
          ref={restoreInputRef}
          type="file"
          accept=".json,application/json"
          style={{ display: "none" }}
          onChange={(e) => {
            void handleRestoreFileChange(e.target.files?.[0]);
          }}
        />

        <header className="admin-u-header">
          <div className="admin-u-title-wrap">
            {detail ? (
              <button
                type="button"
                className="admin-u-back-btn"
                onClick={() => {
                  setDetail(null);
                  setPendingConfirm(null);
                }}
              >
                <ArrowLeft size={16} weight="bold" />
                <span>返回列表</span>
              </button>
            ) : (
              <span className="admin-u-icon">
                <UsersThree size={18} weight="bold" />
              </span>
            )}
            <div>
              <h2>{detail ? `${detail.user.displayName} 的数据` : "用户与数据管理"}</h2>
              <p>
                {detail
                  ? `@${detail.user.username} · ${detail.stats.projectCount} 个项目 · ${detail.stats.shotCount} 个镜头 · ${formatBytes(detail.stats.storageBytes)}`
                  : "管理团队成员账号、密码重置、在线会话与个人工作区数据"}
              </p>
            </div>
          </div>
          <button type="button" className="close-btn" onClick={onClose} aria-label="关闭">
            <X size={18} />
          </button>
        </header>

        {pendingConfirm && (
          <div className="admin-u-confirm-bar">
            <div className="admin-u-confirm-msg">
              <span>{pendingConfirm.message}</span>
              {pendingConfirm.showDeleteDataOption && (
                <label className="admin-u-confirm-check">
                  <input
                    type="checkbox"
                    checked={deleteDataChecked}
                    onChange={(e) => setDeleteDataChecked(e.target.checked)}
                  />
                  <span>同时删除该用户的工作区数据文件</span>
                </label>
              )}
            </div>
            <div className="admin-u-confirm-actions">
              <button
                type="button"
                className="acct-v2-cancel-btn"
                onClick={() => setPendingConfirm(null)}
              >
                取消
              </button>
              <button
                type="button"
                className="admin-u-danger-solid"
                onClick={() => {
                  const job = pendingConfirm;
                  setPendingConfirm(null);
                  void job.onConfirm(deleteDataChecked).catch((err) => {
                    setError(err instanceof Error ? err.message : "操作失败");
                  });
                }}
              >
                {pendingConfirm.confirmLabel}
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="admin-u-error">
            <span>{error}</span>
            <button type="button" onClick={() => setError("")} aria-label="关闭错误提示">
              <X size={14} />
            </button>
          </div>
        )}

        {!detail ? (
          <div className="admin-u-body">
            <div className="admin-u-kpis">
              <div className="admin-u-kpi">
                <span>注册用户</span>
                <b>{totals.users}</b>
              </div>
              <div className={`admin-u-kpi ${totals.pending > 0 ? "is-warn" : ""}`}>
                <span>待审核授权</span>
                <b>{totals.pending}</b>
              </div>
              <div className="admin-u-kpi">
                <span>免审名额已用</span>
                <b>{quota ? `${Math.min(quota.registeredCount, quota.freeLimit)}/${quota.freeLimit}` : "-"}</b>
              </div>
              <div className="admin-u-kpi">
                <span>项目 / 占用</span>
                <b>{totals.projects} · {formatBytes(totals.storageBytes)}</b>
              </div>
            </div>

            <div className="admin-u-default-quota-bar">
              <div className="admin-u-dq-info">
                <span>非主管理员默认空间配额：</span>
                <b>{defaultQuotaMb === 0 ? "不限制" : `${defaultQuotaMb} MB`}</b>
              </div>
              {!editingDefaultQuota ? (
                <button
                  type="button"
                  className="admin-u-chip-btn"
                  onClick={() => {
                    setDefaultQuotaInput(String(defaultQuotaMb));
                    setEditingDefaultQuota(true);
                  }}
                >
                  调整默认配额
                </button>
              ) : (
                <form
                  className="admin-u-dq-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSaveDefaultQuota(Number(defaultQuotaInput));
                  }}
                >
                  <input
                    type="number"
                    min={0}
                    max={102400}
                    value={defaultQuotaInput}
                    onChange={(e) => setDefaultQuotaInput(e.target.value)}
                    aria-label="默认空间配额（MB）"
                  />
                  <span className="admin-u-dq-unit">MB</span>
                  <button type="button" className="acct-v2-cancel-btn" onClick={() => setEditingDefaultQuota(false)}>取消</button>
                  <button type="submit" className="admin-u-primary-btn is-sm" disabled={savingQuota}>保存</button>
                </form>
              )}
            </div>

            <div className="admin-u-filter-tabs" role="tablist">
              {(
                [
                  { key: "all", label: `全部 (${users.length})` },
                  { key: "pending", label: `待审核 (${totals.pending})` },
                  { key: "approved", label: "已授权" },
                  { key: "rejected", label: "已拒绝" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={statusFilter === tab.key}
                  className={`${statusFilter === tab.key ? "active" : ""} ${tab.key === "pending" && totals.pending > 0 ? "has-badge" : ""}`}
                  onClick={() => setStatusFilter(tab.key)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="admin-u-toolbar">
              <div className="admin-u-search">
                <MagnifyingGlass size={15} />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="搜索用户名或显示名称…"
                />
              </div>
              <div className="admin-u-toolbar-btns">
                <button
                  type="button"
                  className="admin-u-ghost-btn"
                  onClick={() => void fetchUsers()}
                  disabled={loading}
                >
                  <ArrowClockwise size={14} />
                  <span>刷新</span>
                </button>
                <button
                  type="button"
                  className="admin-u-primary-btn"
                  onClick={() => setShowCreateForm((v) => !v)}
                >
                  <UserPlus size={14} weight="bold" />
                  <span>{showCreateForm ? "收起" : "新增用户"}</span>
                </button>
              </div>
            </div>

            {showCreateForm && (
              <form className="admin-u-create-form" onSubmit={(e) => void handleCreateUser(e)}>
                <div className="admin-u-create-grid">
                  <input
                    type="text"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="用户名（2-24位）*"
                    autoFocus
                  />
                  <input
                    type="text"
                    value={newDisplayName}
                    onChange={(e) => setNewDisplayName(e.target.value)}
                    placeholder="显示名称（选填）"
                  />
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="初始密码（至少6位）*"
                  />
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as "member" | "admin")}
                  >
                    <option value="member">团队成员</option>
                    <option value="admin">管理员</option>
                  </select>
                </div>
                <div className="admin-u-create-foot">
                  <span className="acct-v2-add-brand-tip">创建后自动分配独立工作区</span>
                  <div className="acct-v2-add-brand-btns">
                    <button
                      type="button"
                      className="acct-v2-cancel-btn"
                      onClick={() => setShowCreateForm(false)}
                    >
                      取消
                    </button>
                    <button type="submit" className="admin-u-primary-btn" disabled={creating}>
                      <Plus size={13} weight="bold" />
                      <span>{creating ? "创建中…" : "确认创建"}</span>
                    </button>
                  </div>
                </div>
              </form>
            )}

            <div className="admin-u-list">
              {loading ? (
                <div className="admin-u-empty">正在加载用户列表…</div>
              ) : filteredUsers.length === 0 ? (
                <div className="admin-u-empty">未找到匹配的用户</div>
              ) : (
                filteredUsers.map((u) => {
                  const isSelf = u.id === currentUserId;
                  return (
                    <div key={u.id} className="admin-u-card">
                      <div className="admin-u-card-main">
                        <AvatarGraphic
                          avatar={u.avatar}
                          username={u.username}
                          displayName={u.displayName}
                          size={40}
                          className="admin-u-avatar-wrap"
                        />
                        <div className="admin-u-meta">
                          <div className="admin-u-name-row">
                            <strong>{u.displayName}</strong>
                            <span className="admin-u-handle">@{u.username}</span>
                            <span className={`admin-u-role ${u.role === "admin" ? "is-admin" : ""}`}>
                              {u.isOwner ? "主管理员" : u.role === "admin" ? "管理员" : "成员"}
                            </span>
                            {u.status === "pending" && (
                              <span className="admin-u-status is-pending">待审核</span>
                            )}
                            {u.status === "rejected" && (
                              <span className="admin-u-status is-rejected">已拒绝</span>
                            )}
                            {isSelf && <span className="admin-u-self-tag">当前</span>}
                            {u.activeSessions > 0 && (
                              <span className="admin-u-online-tag">
                                {u.activeSessions} 在线
                              </span>
                            )}
                          </div>
                          <div className="admin-u-stats-row">
                            <span><b>{u.stats.projectCount}</b> 项目</span>
                            <i>·</i>
                            <span><b>{u.stats.shotCount}</b> 镜头</span>
                            <i>·</i>
                            <span>更新：{formatDateTime(u.stats.updatedAt)}</span>
                          </div>
                          {(() => {
                            const usedBytes = u.stats.storageBytes || 0;
                            const isUnlimited = u.isOwner || u.effectiveQuotaMb === 0;
                            const maxBytes = isUnlimited ? 0 : u.effectiveQuotaMb * 1024 * 1024;
                            const pct = maxBytes > 0 ? Math.min(100, (usedBytes / maxBytes) * 100) : 0;
                            const level = pct >= 95 ? "is-danger" : pct >= 80 ? "is-warn" : "";
                            return (
                              <div className="admin-u-storage-wrap">
                                <div className="admin-u-storage-meta">
                                  <span>
                                    空间：<b>{formatBytes(usedBytes)}</b>
                                    {isUnlimited ? " / 无限制" : ` / ${u.effectiveQuotaMb} MB`}
                                  </span>
                                  {u.usesCustomQuota && !u.isOwner && (
                                    <em className="admin-u-custom-q-tag">自定义配额</em>
                                  )}
                                  {!isUnlimited && <span className={`admin-u-pct ${level}`}>{pct.toFixed(pct < 1 && pct > 0 ? 1 : 0)}%</span>}
                                </div>
                                {!isUnlimited && (
                                  <div className="admin-u-storage-track">
                                    <i className={level} style={{ width: `${Math.max(usedBytes > 0 ? 2 : 0, pct)}%` }} />
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                        </div>
                      </div>

                      <div className="admin-u-card-actions">
                        {!u.isOwner && u.status === "pending" && (
                          <>
                            <button
                              type="button"
                              className="admin-u-chip-btn is-approve"
                              disabled={busyKey === `status-${u.id}`}
                              onClick={() => void handleSetStatus(u, "approved")}
                            >
                              同意授权
                            </button>
                            <button
                              type="button"
                              className="admin-u-chip-btn is-danger"
                              disabled={busyKey === `status-${u.id}`}
                              onClick={() => void handleSetStatus(u, "rejected")}
                            >
                              拒绝
                            </button>
                          </>
                        )}
                        {!u.isOwner && u.status === "rejected" && (
                          <button
                            type="button"
                            className="admin-u-chip-btn is-approve"
                            disabled={busyKey === `status-${u.id}`}
                            onClick={() => void handleSetStatus(u, "approved")}
                          >
                            重新授权
                          </button>
                        )}
                        <button
                          type="button"
                          className="admin-u-chip-btn is-accent"
                          onClick={() => void fetchUserDetail(u.id)}
                        >
                          <FolderOpen size={13} />
                          <span>数据</span>
                        </button>
                        <button
                          type="button"
                          className="admin-u-chip-btn"
                          onClick={() => {
                            setResetTargetId((prev) => (prev === u.id ? null : u.id));
                            setQuotaTargetId(null);
                            setResetPwd("");
                          }}
                        >
                          <Lock size={13} />
                          <span>改密</span>
                        </button>
                        {!u.isOwner && (
                          <button
                            type="button"
                            className="admin-u-chip-btn"
                            onClick={() => {
                              setQuotaTargetId((prev) => (prev === u.id ? null : u.id));
                              setResetTargetId(null);
                              setQuotaInput(String(u.effectiveQuotaMb));
                            }}
                          >
                            配额
                          </button>
                        )}
                        <button
                          type="button"
                          className="admin-u-chip-btn"
                          onClick={() => handleDownloadBackup(u.id, u.username)}
                        >
                          <DownloadSimple size={13} />
                          <span>备份</span>
                        </button>
                        <button
                          type="button"
                          className="admin-u-chip-btn"
                          disabled={busyKey === `restore-${u.id}`}
                          onClick={() => triggerRestoreBackup(u.id)}
                        >
                          <UploadSimple size={13} />
                          <span>恢复</span>
                        </button>
                        {u.activeSessions > 0 && !isSelf && (
                          <button
                            type="button"
                            className="admin-u-chip-btn"
                            disabled={busyKey === `revoke-${u.id}`}
                            onClick={() => void handleRevokeSessions(u)}
                          >
                            下线
                          </button>
                        )}
                        {!u.isOwner && (
                          <button
                            type="button"
                            className="admin-u-chip-btn"
                            disabled={busyKey === `role-${u.id}`}
                            onClick={() => void handleToggleRole(u)}
                          >
                            {u.role === "admin" ? "降为成员" : "设为管理"}
                          </button>
                        )}
                        {!u.isOwner && !isSelf && u.status === "approved" && (
                          <button
                            type="button"
                            className="admin-u-chip-btn"
                            disabled={busyKey === `status-${u.id}`}
                            onClick={() => void handleSetStatus(u, "pending")}
                          >
                            暂停授权
                          </button>
                        )}
                        {!u.isOwner && !isSelf && (
                          <button
                            type="button"
                            className="admin-u-chip-btn is-danger"
                            disabled={busyKey === `del-${u.id}`}
                            onClick={() => requestDeleteUser(u)}
                          >
                            <Trash size={13} />
                            <span>删除</span>
                          </button>
                        )}
                      </div>

                      {resetTargetId === u.id && (
                        <form
                          className="admin-u-reset-form"
                          onSubmit={(e) => void handleResetPassword(e, u.id, u.username)}
                        >
                          <input
                            type="password"
                            value={resetPwd}
                            onChange={(e) => setResetPwd(e.target.value)}
                            placeholder={`输入「${u.username}」的新密码（至少6位）`}
                            autoFocus
                          />
                          <button
                            type="button"
                            className="acct-v2-cancel-btn"
                            onClick={() => {
                              setResetTargetId(null);
                              setResetPwd("");
                            }}
                          >
                            取消
                          </button>
                          <button
                            type="submit"
                            className="admin-u-primary-btn"
                            disabled={resetting}
                          >
                            {resetting ? "重置中…" : "确认重置"}
                          </button>
                        </form>
                      )}

                      {quotaTargetId === u.id && !u.isOwner && (
                        <form
                          className="admin-u-quota-form"
                          onSubmit={(e) => {
                            e.preventDefault();
                            void handleSaveUserQuota(u, Number(quotaInput));
                          }}
                        >
                          <div className="admin-u-quota-presets">
                            {[
                              { label: "200M", val: 200 },
                              { label: "500M", val: 500 },
                              { label: "1G", val: 1024 },
                              { label: "2G", val: 2048 },
                              { label: "不限", val: 0 },
                            ].map((p) => (
                              <button
                                key={p.label}
                                type="button"
                                className={Number(quotaInput) === p.val ? "active" : ""}
                                onClick={() => setQuotaInput(String(p.val))}
                              >
                                {p.label}
                              </button>
                            ))}
                            {u.usesCustomQuota && (
                              <button
                                type="button"
                                onClick={() => void handleSaveUserQuota(u, null)}
                              >
                                恢复默认
                              </button>
                            )}
                          </div>
                          <div className="admin-u-quota-row">
                            <input
                              type="number"
                              min={0}
                              max={102400}
                              value={quotaInput}
                              onChange={(e) => setQuotaInput(e.target.value)}
                              aria-label="用户空间配额（MB）"
                              autoFocus
                            />
                            <span className="admin-u-dq-unit">MB（0=不限）</span>
                            <button
                              type="button"
                              className="acct-v2-cancel-btn"
                              onClick={() => setQuotaTargetId(null)}
                            >
                              取消
                            </button>
                            <button type="submit" className="admin-u-primary-btn is-sm" disabled={savingQuota}>
                              {savingQuota ? "保存中…" : "保存"}
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        ) : (
          <div className="admin-u-body">
            <div className="admin-u-detail-bar">
              <div className="admin-u-detail-stats">
                <span>文件夹 <b>{detail.stats.folderCount}</b></span>
                <span>回收站 <b>{detail.stats.trashCount}</b></span>
                <span>品牌库 <b>{detail.stats.brandCount}</b></span>
                <span>默认品牌 <b>{detail.defaultBrandName || "未设置"}</b></span>
              </div>
              <div className="admin-u-toolbar-btns">
                <button
                  type="button"
                  className="admin-u-ghost-btn"
                  onClick={() => handleDownloadBackup(detail.user.id, detail.user.username)}
                >
                  <DownloadSimple size={14} />
                  <span>导出备份</span>
                </button>
                <button
                  type="button"
                  className="admin-u-ghost-btn"
                  onClick={() => triggerRestoreBackup(detail.user.id)}
                >
                  <UploadSimple size={14} />
                  <span>恢复备份</span>
                </button>
                {!detail.user.isOwner && (
                  <button
                    type="button"
                    className="admin-u-danger-btn"
                    onClick={() => requestClearWorkspace(detail.user)}
                  >
                    <Trash size={14} />
                    <span>清空空间</span>
                  </button>
                )}
              </div>
            </div>

            {detailLoading ? (
              <div className="admin-u-empty">正在读取该用户项目数据…</div>
            ) : detail.projects.length === 0 ? (
              <div className="admin-u-empty">该用户空间当前暂无项目</div>
            ) : (
              <div className="admin-u-projects">
                {detail.projects.map((p) => {
                  const groupName = detail.groups.find((g) => g.id === p.groupId)?.name;
                  return (
                    <div key={p.id} className="admin-u-project-row">
                      <div className="admin-u-project-info">
                        <strong>{p.name}</strong>
                        <span>
                          {p.client || "未设品牌"}
                          {groupName ? ` · ${groupName}` : ""}
                          {p.format ? ` · ${p.format}` : ""}
                          {p.dueDate ? ` · 交付 ${p.dueDate}` : ""}
                        </span>
                      </div>
                      <div className="admin-u-project-right">
                        <span className="admin-u-shot-badge">{p.shotCount} 镜</span>
                        <button
                          type="button"
                          className="admin-u-chip-btn is-danger"
                          disabled={busyKey === `proj-${p.id}`}
                          onClick={() => requestDeleteProject(detail.user.id, p.id, p.name)}
                        >
                          <Trash size={13} />
                          <span>删除</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
