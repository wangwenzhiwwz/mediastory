"use client";

import {
  Check,
  Export,
  Eye,
  EyeSlash,
  FilmSlate,
  Rows,
  SquaresFour,
} from "@phosphor-icons/react";
import { useEffect, useState } from "react";

export type LoginHomeLang = "zh" | "en";
export type LoginHomeThemePref = "auto" | "light" | "dark";

export type LoginHomeUser = {
  id: string;
  username: string;
  displayName: string;
  role: "admin" | "member";
  status?: "approved" | "pending" | "rejected";
  createdAt: string;
};

type RegistrationQuota = {
  freeLimit: number;
  registeredCount: number;
  remainingFreeSlots: number;
  requiresApproval: boolean;
};

const COPY = {
  zh: {
    brandSub: "分镜工作台",
    kicker: "短视频与商业广告分镜工作台",
    titleLine1: "让每一个创意，",
    titleLine2: "精准落到镜头",
    subtitle:
      "从表格分镜、故事板放映、拍摄计划到通告单与高清 PDF / Excel 导出，专为内容团队与广告导演打造的极速前期制作工具。",
    tabLogin: "登录",
    tabRegister: "注册账号",
    username: "用户名",
    usernamePlaceholderLogin: "请输入用户名",
    usernamePlaceholderRegister: "2-24 位字母、数字或中文",
    displayName: "显示名称（选填）",
    displayNamePlaceholder: "用于工作台与头像展示",
    password: "密码",
    passwordPlaceholderLogin: "请输入密码",
    passwordPlaceholderRegister: "至少 6 位字符",
    confirmPassword: "确认密码",
    confirmPasswordPlaceholder: "请再次输入密码",
    showPwd: "显示密码",
    hidePwd: "隐藏密码",
    submitLogin: "登录工作台",
    submitLoginBusy: "正在登录…",
    submitRegister: "免费注册并进入",
    submitRegisterBusy: "正在创建账号…",
    switchToRegisterTip: "还没有账号？",
    switchToRegisterBtn: "立即注册",
    switchToLoginTip: "已有账号？",
    switchToLoginBtn: "直接登录",
    cardFoot: "独立云端工作空间 · 多端实时同步防冲突",
    cardHeadingLogin: "欢迎回来",
    cardHeadingRegister: "创建专属工作空间",
    cardSubLogin: "登录以继续管理你的分镜脚本与拍摄项目",
    cardSubRegister: "注册即可获得独立空间，内置示例项目开箱即用",
    errUsernameRequired: "请输入用户名",
    errPasswordRequired: "请输入密码",
    errPasswordShort: "密码长度至少为 6 位",
    errPasswordMismatch: "两次输入的密码不一致",
    errNetwork: "网络错误，请稍后重试",
    errLoginFailed: "登录失败，请检查用户名和密码",
    errRegisterFailed: "注册失败，请稍后重试",
    trust: [
      "独立云端工作空间",
      "多端同步冲突提示",
      "横竖版 PDF / Excel 导出",
    ],
    features: [
      {
        title: "表格级分镜编辑",
        desc: "键盘快捷切换、拖拽排序、多图管理与自定义列模板。",
      },
      {
        title: "故事板与放映",
        desc: "自动汇总可视化卡片，支持全屏放映与现场对稿。",
      },
      {
        title: "拍摄计划与通告",
        desc: "按场景编组排期，一键联动场地与演职人员通告。",
      },
      {
        title: "品牌封面与导出",
        desc: "内置多套封面与 LOGO 库，输出印刷级 PDF / Excel。",
      },
    ],
    workflow: [
      { step: "01", label: "分镜制作" },
      { step: "02", label: "故事板" },
      { step: "03", label: "拍摄计划" },
      { step: "04", label: "拍摄通告" },
    ],
    themeTitles: {
      auto: "主题：跟随系统（点击切换为浅色）",
      light: "主题：浅色模式（点击切换为深色）",
      dark: "主题：纯黑深色（点击切换为跟随系统）",
    },
    themeLabels: {
      auto: "自动",
      light: "浅色",
      dark: "深色",
    },
    langToggleTitle: "切换语言（当前自动匹配系统语言）",
    footerRight: "PDF / Excel 导出 · 自动暗黑模式 · 中英文自适应",
    docTitle: "MediaStory · 短视频分镜工作台",
    quotaFree: (left: number, limit: number) =>
      `前 ${limit} 位注册免审核直通（剩余 ${left} 个名额）`,
    quotaApproval: (limit: number) =>
      `前 ${limit} 位免审核名额已满，新注册需管理员授权后可使用`,
    pendingTitle: "注册申请已提交",
    pendingDesc:
      "当前免审核名额已满，你的账号正在等待管理员审核授权，通过后即可直接登录使用。",
    pendingBackBtn: "返回登录",
  },
  en: {
    brandSub: "Storyboard Studio",
    kicker: "Pre-Production Studio for Video & Ad Teams",
    titleLine1: "Turn every idea",
    titleLine2: "into clear shots",
    subtitle:
      "Plan shot lists, storyboard screenings, shooting schedules, call sheets, and branded PDF / Excel exports in one fast workspace.",
    tabLogin: "Sign In",
    tabRegister: "Sign Up",
    username: "Username",
    usernamePlaceholderLogin: "Enter your username",
    usernamePlaceholderRegister: "2-24 letters, numbers, or CJK",
    displayName: "Display Name (optional)",
    displayNamePlaceholder: "Shown in your workspace & avatar",
    password: "Password",
    passwordPlaceholderLogin: "Enter your password",
    passwordPlaceholderRegister: "At least 6 characters",
    confirmPassword: "Confirm Password",
    confirmPasswordPlaceholder: "Re-enter your password",
    showPwd: "Show password",
    hidePwd: "Hide password",
    submitLogin: "Sign in to Studio",
    submitLoginBusy: "Signing in…",
    submitRegister: "Create Free Account",
    submitRegisterBusy: "Creating account…",
    switchToRegisterTip: "New to MediaStory?",
    switchToRegisterBtn: "Create account",
    switchToLoginTip: "Already have an account?",
    switchToLoginBtn: "Sign in",
    cardFoot: "Isolated cloud workspace · Multi-device sync",
    cardHeadingLogin: "Welcome back",
    cardHeadingRegister: "Create your workspace",
    cardSubLogin: "Sign in to manage your scripts and shoots",
    cardSubRegister: "Start with a private space and a sample project",
    errUsernameRequired: "Please enter your username",
    errPasswordRequired: "Please enter your password",
    errPasswordShort: "Password must be at least 6 characters",
    errPasswordMismatch: "Passwords do not match",
    errNetwork: "Network error, please try again",
    errLoginFailed: "Invalid username or password",
    errRegisterFailed: "Registration failed, please try again",
    trust: [
      "Private cloud workspace",
      "Multi-device conflict guard",
      "Landscape & portrait PDF / Excel",
    ],
    features: [
      {
        title: "Spreadsheet Shot List",
        desc: "Keyboard cell nav, drag reorder, multi-image shots & custom columns.",
      },
      {
        title: "Storyboard Screening",
        desc: "Visual card grid with fullscreen screening for smooth reviews.",
      },
      {
        title: "Schedules & Call Sheets",
        desc: "Group scenes on a timeline and link locations, crew & talent.",
      },
      {
        title: "Covers & Branded Export",
        desc: "Custom LOGO library with print-ready PDF and Excel templates.",
      },
    ],
    workflow: [
      { step: "01", label: "Shot List" },
      { step: "02", label: "Storyboard" },
      { step: "03", label: "Schedule" },
      { step: "04", label: "Call Sheet" },
    ],
    themeTitles: {
      auto: "Theme: System (click for Light)",
      light: "Theme: Light (click for Dark)",
      dark: "Theme: Dark (click for System)",
    },
    themeLabels: {
      auto: "Auto",
      light: "Light",
      dark: "Dark",
    },
    langToggleTitle: "Switch language (auto-detected from browser)",
    footerRight: "PDF / Excel Export · Auto Dark Mode · Bilingual UI",
    docTitle: "MediaStory · Storyboard Studio",
    quotaFree: (left: number, limit: number) =>
      `First ${limit} sign-ups get instant access (${left} left)`,
    quotaApproval: (limit: number) =>
      `Free ${limit}-user slots full — new accounts require admin approval`,
    pendingTitle: "Request submitted",
    pendingDesc:
      "All instant-access slots are taken. Your account is pending admin approval — sign in once approved.",
    pendingBackBtn: "Back to Sign In",
  },
} as const;

function translateServerError(msg: string, lang: LoginHomeLang): string {
  if (lang === "zh") return msg;
  const map: Record<string, string> = {
    "请输入用户名和密码": "Please enter both username and password",
    "用户名或密码错误": "Invalid username or password",
    "用户名需为 2-24 位字母、数字、中文、下划线或短横线":
      "Username must be 2-24 letters, numbers, CJK chars, _ or -",
    "密码长度至少为 6 位": "Password must be at least 6 characters",
    "密码长度不能超过 128 位": "Password must be 128 characters or fewer",
    "该用户名已被注册，请更换或直接登录":
      "Username is already taken. Try another or sign in.",
    "登录状态已失效，请重新登录": "Session expired. Please sign in again.",
    "账号正在等待管理员授权审核，通过后即可登录":
      "Your account is pending admin approval. Please sign in once approved.",
    "该账号未获管理员授权，如需使用请联系管理员":
      "This account has not been approved. Please contact the administrator.",
    "注册申请已提交，前 10 位免审核名额已满，请等待管理员授权后登录":
      "Request submitted. The first 10 instant-access slots are full; please wait for admin approval.",
  };
  return map[msg] || msg;
}

function detectBrowserLang(): LoginHomeLang {
  if (typeof navigator === "undefined") return "zh";
  const list = navigator.languages?.length ? navigator.languages : [navigator.language || "zh"];
  const primary = (list[0] || "zh").toLowerCase();
  return primary.startsWith("zh") ? "zh" : "en";
}

function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <rect width="120" height="120" rx="30" fill="#FFBE18" />
      <path
        d="M28 80V48c0-6 5-11 11-11 4.5 0 8.5 2.7 10.2 6.8L60 66l10.8-22.2c1.7-4.1 5.7-6.8 10.2-6.8 6 0 11 5 11 11v32"
        stroke="#18181B"
        strokeWidth="12"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="60" cy="88" r="6" fill="#18181B" />
    </svg>
  );
}

function ThemeIcon({ mode }: { mode: LoginHomeThemePref }) {
  if (mode === "light") {
    return (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
      </svg>
    );
  }
  if (mode === "dark") {
    return (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
      </svg>
    );
  }
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="3" width="20" height="14" rx="2" />
      <path d="M8 21h8M12 17v4" />
    </svg>
  );
}

const FEATURE_ICONS = [Rows, SquaresFour, FilmSlate, Export];

export default function LoginHome({
  initialError = "",
  onAuthenticated,
}: {
  initialError?: string;
  onAuthenticated: (user: LoginHomeUser) => Promise<void> | void;
}) {
  const [lang, setLang] = useState<LoginHomeLang>("zh");
  const [themePref, setThemePref] = useState<LoginHomeThemePref>("auto");
  const [resolvedDark, setResolvedDark] = useState(false);

  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(initialError);
  const [quota, setQuota] = useState<RegistrationQuota | null>(null);
  const [pendingNotice, setPendingNotice] = useState(false);

  // Sync initial error from parent (e.g., expired session)
  useEffect(() => {
    if (initialError) setError(initialError);
  }, [initialError]);

  // Fetch live free-registration quota (first 10 users auto-approved)
  useEffect(() => {
    let active = true;
    void fetch("/api/auth", { credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { registration?: RegistrationQuota } | null) => {
        if (active && d?.registration) setQuota(d.registration);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Auto-detect browser language (respecting saved manual preference)
  useEffect(() => {
    let saved = "";
    try {
      saved = localStorage.getItem("mediastory-lang") || "";
    } catch {}
    if (saved === "zh" || saved === "en") {
      setLang(saved);
    } else {
      setLang(detectBrowserLang());
    }
  }, []);

  // Update <html lang> and document title dynamically
  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
    document.title = COPY[lang].docTitle;
  }, [lang]);

  // Auto-detect system dark mode (respecting saved manual preference)
  useEffect(() => {
    let saved: LoginHomeThemePref = "auto";
    try {
      const raw = localStorage.getItem("mediastory-theme");
      if (raw === "light" || raw === "dark" || raw === "auto") saved = raw;
    } catch {}
    setThemePref(saved);

    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    const sync = (pref: LoginHomeThemePref) => {
      const isDark = pref === "dark" ? true : pref === "light" ? false : Boolean(mq?.matches);
      setResolvedDark(isDark);
      if (pref === "auto") {
        document.documentElement.removeAttribute("data-theme");
      } else {
        document.documentElement.setAttribute("data-theme", pref);
      }
    };
    sync(saved);

    const onChange = () => {
      const cur = (localStorage.getItem("mediastory-theme") as LoginHomeThemePref) || "auto";
      if (cur === "auto") sync("auto");
    };
    mq?.addEventListener?.("change", onChange);
    return () => mq?.removeEventListener?.("change", onChange);
  }, []);

  const cycleTheme = () => {
    const next: LoginHomeThemePref =
      themePref === "auto" ? "light" : themePref === "light" ? "dark" : "auto";
    setThemePref(next);
    try {
      if (next === "auto") localStorage.removeItem("mediastory-theme");
      else localStorage.setItem("mediastory-theme", next);
    } catch {}
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    const isDark = next === "dark" ? true : next === "light" ? false : Boolean(mq?.matches);
    setResolvedDark(isDark);
    if (next === "auto") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", next);
  };

  const toggleLang = (next: LoginHomeLang) => {
    setLang(next);
    try {
      localStorage.setItem("mediastory-lang", next);
    } catch {}
  };

  const switchMode = (next: "login" | "register") => {
    setMode(next);
    setError("");
    setPendingNotice(false);
    setPassword("");
    setConfirmPassword("");
  };

  const t = COPY[lang];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const cleanUser = username.trim();
    if (!cleanUser) {
      setError(t.errUsernameRequired);
      return;
    }
    if (!password) {
      setError(t.errPasswordRequired);
      return;
    }
    if (mode === "register") {
      if (password.length < 6) {
        setError(t.errPasswordShort);
        return;
      }
      if (password !== confirmPassword) {
        setError(t.errPasswordMismatch);
        return;
      }
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          action: mode,
          username: cleanUser,
          password,
          displayName: mode === "register" ? displayName.trim() : undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        pendingApproval?: boolean;
        user?: LoginHomeUser;
        registration?: RegistrationQuota;
        error?: string;
        message?: string;
      };
      if (data.registration) setQuota(data.registration);
      if (res.ok && data.pendingApproval) {
        setPendingNotice(true);
        setPassword("");
        setConfirmPassword("");
        setDisplayName("");
        setError("");
        return;
      }
      if (!res.ok || !data.user) {
        const rawErr = data.error || "";
        setError(
          rawErr
            ? translateServerError(rawErr, lang)
            : mode === "register"
              ? t.errRegisterFailed
              : t.errLoginFailed,
        );
        return;
      }
      await onAuthenticated(data.user);
    } catch {
      setError(t.errNetwork);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={`lh-root ${resolvedDark ? "is-dark" : "is-light"}`}>
      <div className="lh-bg-glow" aria-hidden="true" />

      <header className="lh-nav">
        <div className="lh-nav-inner">
          <div className="lh-brand">
            <BrandMark size={32} />
            <div className="lh-brand-text">
              <strong>MediaStory</strong>
              <span>{t.brandSub}</span>
            </div>
          </div>

          <div className="lh-controls">
            <div className="lh-lang-pill" role="group" aria-label={t.langToggleTitle} title={t.langToggleTitle}>
              <button
                type="button"
                className={lang === "zh" ? "active" : ""}
                onClick={() => toggleLang("zh")}
              >
                中
              </button>
              <button
                type="button"
                className={lang === "en" ? "active" : ""}
                onClick={() => toggleLang("en")}
              >
                EN
              </button>
            </div>
            <button
              type="button"
              className="lh-theme-btn"
              onClick={cycleTheme}
              title={t.themeTitles[themePref]}
              aria-label={t.themeTitles[themePref]}
            >
              <ThemeIcon mode={themePref} />
              <span>{t.themeLabels[themePref]}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="lh-main">
        <section className="lh-stage">
          <div className="lh-intro">
            <span className="lh-kicker">{t.kicker}</span>
            <h1 className="lh-title">
              {t.titleLine1}
              <br />
              <span>{t.titleLine2}</span>
            </h1>
            <p className="lh-subtitle">{t.subtitle}</p>

            <div className="lh-trust-row">
              {t.trust.map((item) => (
                <span key={item}>
                  <Check size={14} weight="bold" />
                  {item}
                </span>
              ))}
            </div>

            <div className="lh-features-grid">
              {t.features.map((feat, idx) => {
                const Icon = FEATURE_ICONS[idx];
                return (
                  <article key={feat.title} className="lh-feature-card">
                    <div className="lh-feature-icon">
                      <Icon size={18} weight="duotone" />
                    </div>
                    <div>
                      <h3>{feat.title}</h3>
                      <p>{feat.desc}</p>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="lh-workflow-strip" aria-label="Workflow">
              {t.workflow.map((w, idx) => (
                <div key={w.step} className="lh-wf-item">
                  <span className="lh-wf-num">{w.step}</span>
                  <span className="lh-wf-label">{w.label}</span>
                  {idx < t.workflow.length - 1 && <i className="lh-wf-sep" aria-hidden="true">›</i>}
                </div>
              ))}
            </div>
          </div>

          <div className="lh-auth-col">
            <div className="lh-auth-card">
              <div className="lh-auth-top">
                <h2>{mode === "login" ? t.cardHeadingLogin : t.cardHeadingRegister}</h2>
                <p>{mode === "login" ? t.cardSubLogin : t.cardSubRegister}</p>
              </div>

              <div className="lh-mode-tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "login"}
                  className={mode === "login" ? "active" : ""}
                  onClick={() => switchMode("login")}
                >
                  {t.tabLogin}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "register"}
                  className={mode === "register" ? "active" : ""}
                  onClick={() => switchMode("register")}
                >
                  {t.tabRegister}
                </button>
              </div>

              {mode === "register" && quota && !pendingNotice && (
                <div className={`lh-quota-banner ${quota.requiresApproval ? "is-approval" : "is-free"}`}>
                  <span>
                    {quota.requiresApproval
                      ? t.quotaApproval(quota.freeLimit)
                      : t.quotaFree(quota.remainingFreeSlots, quota.freeLimit)}
                  </span>
                </div>
              )}

              {pendingNotice ? (
                <div className="lh-pending-card">
                  <div className="lh-pending-badge">
                    <Check size={20} weight="bold" />
                  </div>
                  <h3>{t.pendingTitle}</h3>
                  <p>{t.pendingDesc}</p>
                  <button
                    type="button"
                    className="lh-submit"
                    onClick={() => switchMode("login")}
                  >
                    {t.pendingBackBtn}
                  </button>
                </div>
              ) : (
                <form className="lh-form" onSubmit={(e) => void handleSubmit(e)}>
                <label className="lh-field">
                  <span>{t.username}</span>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={
                      mode === "login"
                        ? t.usernamePlaceholderLogin
                        : t.usernamePlaceholderRegister
                    }
                    autoComplete="username"
                    autoFocus
                  />
                </label>

                {mode === "register" && (
                  <label className="lh-field">
                    <span>{t.displayName}</span>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder={t.displayNamePlaceholder}
                      autoComplete="name"
                    />
                  </label>
                )}

                <label className="lh-field">
                  <span>{t.password}</span>
                  <span className="lh-pwd-wrap">
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={
                        mode === "login"
                          ? t.passwordPlaceholderLogin
                          : t.passwordPlaceholderRegister
                      }
                      autoComplete={mode === "login" ? "current-password" : "new-password"}
                    />
                    <button
                      type="button"
                      className="lh-pwd-toggle"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? t.hidePwd : t.showPwd}
                      title={showPassword ? t.hidePwd : t.showPwd}
                    >
                      {showPassword ? <EyeSlash size={17} /> : <Eye size={17} />}
                    </button>
                  </span>
                </label>

                {mode === "register" && (
                  <label className="lh-field">
                    <span>{t.confirmPassword}</span>
                    <input
                      type={showPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder={t.confirmPasswordPlaceholder}
                      autoComplete="new-password"
                    />
                  </label>
                )}

                {error && <p className="lh-error">{translateServerError(error, lang)}</p>}

                  <button className="lh-submit" type="submit" disabled={submitting}>
                    {submitting
                      ? mode === "login"
                        ? t.submitLoginBusy
                        : t.submitRegisterBusy
                      : mode === "login"
                        ? t.submitLogin
                        : t.submitRegister}
                  </button>
                </form>
              )}

              <p className="lh-switch-tip">
                {mode === "login" ? (
                  <>
                    {t.switchToRegisterTip}{" "}
                    <button type="button" onClick={() => switchMode("register")}>
                      {t.switchToRegisterBtn}
                    </button>
                  </>
                ) : (
                  <>
                    {t.switchToLoginTip}{" "}
                    <button type="button" onClick={() => switchMode("login")}>
                      {t.switchToLoginBtn}
                    </button>
                  </>
                )}
              </p>

              <div className="lh-card-foot">{t.cardFoot}</div>
            </div>
          </div>
        </section>
      </main>

      <footer className="lh-footer">
        <div className="lh-footer-inner">
          <span>© 2026 MediaStory</span>
          <span>{t.footerRight}</span>
        </div>
      </footer>
    </div>
  );
}
