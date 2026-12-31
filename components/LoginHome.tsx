"use client";

import {
  Check,
  Export,
  Eye,
  EyeSlash,
  FilmSlate,
  Rows,
  SquaresFour,
  X,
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
    docTitle: "MediaStory · 短视频分镜工作台",
    navFeatures: "功能特色",
    navWorkflow: "工作流程",
    navExports: "导出与协作",
    navLogin: "登录",
    navRegister: "免费注册",
    kicker: "短视频与商业广告分镜工作台",
    titleLine1: "让每一个创意，",
    titleLine2: "精准落到镜头",
    subtitle:
      "从表格分镜、故事板放映、拍摄计划到通告单与 PDF / Excel 一键导出。专为内容团队与广告导演打造的极速前期制作工具。",
    ctaPrimary: "免费开始使用",
    ctaSecondary: "登录已有账号",
    trust: [
      "独立云端工作空间",
      "多端实时同步防冲突",
      "专业 PDF / Excel 导出",
    ],
    previewTabs: ["分镜制作", "故事板", "拍摄计划", "拍摄通告"],
    previewSynced: "已同步",
    previewCols: ["#", "画面", "景别", "运镜", "时长", "画面描述"],
    previewShots: [
      { no: "01", cls: "is-warm", size: "全景", move: "前推", dur: "3s", text: "晨光穿过窗帘，主角入场举起产品" },
      { no: "02", cls: "is-dark", size: "特写", move: "固定", dur: "2s", text: "金属光泽反光掠过品牌标识" },
      { no: "03", cls: "is-teal", size: "中景", move: "跟随", dur: "4s", text: "穿梭城市街头，自然光跟拍运动感" },
      { no: "04", cls: "is-amber", size: "近景", move: "环绕", dur: "3s", text: "产品定格落版，叠加核心卖点字幕" },
    ],
    previewTotalShots: "镜头总数",
    previewTotalDur: "预计总时长",
    previewExportBadge: "支持横竖版 PDF",
    featuresTag: "核心能力",
    featuresTitle: "一站式串联视频前期制作",
    featuresSub: "告别散乱的表格、图片文件夹和临时微信群消息",
    features: [
      {
        title: "表格级分镜编辑",
        desc: "键盘快速切换单元格、拖拽排序、多图轮播与自定义列模板，像 Excel 一样顺手高效。",
      },
      {
        title: "故事板与放映模式",
        desc: "自动聚合分镜画面为可视化故事板，支持全屏放映与现场对稿，团队创意沟通零偏差。",
      },
      {
        title: "拍摄计划与通告单",
        desc: "一键按场景分组生成拍摄日程，联动拍摄时间、场地与人员通告，开拍前井井有条。",
      },
      {
        title: "品牌封面与高清导出",
        desc: "内置多套脚本封面与品牌 LOGO 库，一键输出横竖版 PDF 与 Excel，排版与预览高度一致。",
      },
    ],
    workflowTag: "清晰流程",
    workflowTitle: "四步走完从创意到开拍",
    workflow: [
      { num: "01", title: "分镜制作", desc: "导入 Excel 或快速新建镜头，填写景别、运镜、时长与参考图。" },
      { num: "02", title: "故事板审片", desc: "切换故事板视图浏览整体节奏，支持全屏放映与客户确认。" },
      { num: "03", title: "拍摄计划", desc: "按场地与日夜场景拖拽编排拍摄顺序，自动汇总每场时长。" },
      { num: "04", title: "拍摄通告", desc: "完善演职人员集合时间与备注，一键导出打印级通告单。" },
    ],
    exportTag: "导出与数据安全",
    exportTitle: "所见即所得的交付品质",
    exportDesc:
      "支持商业、排版、经典与杂志多种脚本封面模板，自由配置品牌 LOGO、主题色与字号；同时内置多端并发冲突提示与 JSON 一键备份。",
    exportChips: [
      "PDF 横版分镜",
      "PDF 竖版分镜",
      "Excel 带图导出",
      "品牌常用库",
      "JSON 一键备份",
      "纯黑夜间模式",
    ],
    coverEditorialTitle: "商业广告提案",
    coverCommercialTitle: "户外新品拍摄",
    bottomTitle: "准备好开始下一个项目了吗？",
    bottomDesc: "注册即可获得专属独立工作空间，内置示例项目开箱即用。",
    bottomPrimary: "立即免费注册",
    bottomSecondary: "登录工作台",
    footerBrand: "MediaStory · 短视频与商业广告分镜工作台",
    modalLoginLabel: "登录 MediaStory",
    modalRegisterLabel: "注册 MediaStory 账号",
    tabLogin: "登录",
    tabRegister: "注册新账号",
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
    errUsernameRequired: "请输入用户名",
    errPasswordRequired: "请输入密码",
    errPasswordShort: "密码长度至少为 6 位",
    errPasswordMismatch: "两次输入的密码不一致",
    errNetwork: "网络错误，请稍后重试",
    errLoginFailed: "登录失败，请检查用户名和密码",
    errRegisterFailed: "注册失败，请稍后重试",
    quotaFree: (left: number, limit: number) =>
      `前 ${limit} 位注册免审核直通（剩余 ${left} 个名额）`,
    quotaApproval: (limit: number) =>
      `前 ${limit} 位免审核名额已满，新注册需管理员授权后可使用`,
    pendingTitle: "注册申请已提交",
    pendingDesc:
      "当前免审核名额已满，你的账号正在等待管理员审核授权，通过后即可直接登录使用。",
    pendingBackBtn: "返回登录",
    themeTitles: {
      auto: "主题：跟随系统（点击切换为浅色）",
      light: "主题：浅色模式（点击切换为深色）",
      dark: "主题：纯黑深色（点击切换为跟随系统）",
    },
    langToggleTitle: "切换中英文（默认跟随浏览器语言）",
  },
  en: {
    docTitle: "MediaStory · Storyboard Studio",
    navFeatures: "Features",
    navWorkflow: "Workflow",
    navExports: "Exports",
    navLogin: "Sign In",
    navRegister: "Sign Up",
    kicker: "Pre-Production Studio for Video & Ad Teams",
    titleLine1: "Turn every idea",
    titleLine2: "into clear shots",
    subtitle:
      "From spreadsheet shot lists, storyboard screenings, shooting schedules to call sheets and branded PDF / Excel exports — built for modern video teams.",
    ctaPrimary: "Start for Free",
    ctaSecondary: "Sign In",
    trust: [
      "Private cloud workspace",
      "Real-time multi-device sync",
      "Print-ready PDF / Excel export",
    ],
    previewTabs: ["Shot List", "Storyboard", "Schedule", "Call Sheet"],
    previewSynced: "Synced",
    previewCols: ["#", "Frame", "Size", "Motion", "Dur", "Action"],
    previewShots: [
      { no: "01", cls: "is-warm", size: "Wide", move: "Push", dur: "3s", text: "Morning light sweeps in as talent lifts product" },
      { no: "02", cls: "is-dark", size: "Close", move: "Static", dur: "2s", text: "Brushed metal glints across the brand logo" },
      { no: "03", cls: "is-teal", size: "Med", move: "Track", dur: "4s", text: "Following talent through sunlit city streets" },
      { no: "04", cls: "is-amber", size: "CU", move: "Orbit", dur: "3s", text: "Hero product lockup with headline supers" },
    ],
    previewTotalShots: "Total shots",
    previewTotalDur: "Est. runtime",
    previewExportBadge: "Landscape & Portrait PDF",
    featuresTag: "Core Features",
    featuresTitle: "Everything before the cameras roll",
    featuresSub: "Replace scattered spreadsheets, image folders, and messy chat threads",
    features: [
      {
        title: "Spreadsheet Shot List",
        desc: "Keyboard cell navigation, drag reorder, multi-image carousels, and custom column templates.",
      },
      {
        title: "Storyboard & Screening",
        desc: "Automatically turn shots into a visual storyboard with fullscreen screening for client reviews.",
      },
      {
        title: "Schedules & Call Sheets",
        desc: "Group scenes by location and lighting, then link crew, talent calls, and shoot notes seamlessly.",
      },
      {
        title: "Covers & HD Exports",
        desc: "Built-in cover templates and reusable brand LOGO library with WYSIWYG PDF & Excel output.",
      },
    ],
    workflowTag: "Clear Workflow",
    workflowTitle: "Four steps from idea to set",
    workflow: [
      { num: "01", title: "Shot List", desc: "Import Excel or add shots with framing, camera motion, duration, and references." },
      { num: "02", title: "Storyboard", desc: "Review pacing visually and run fullscreen screenings with your team or client." },
      { num: "03", title: "Schedule", desc: "Drag scenes across days and locations with automatic runtime totals." },
      { num: "04", title: "Call Sheet", desc: "Fill call times, crew contacts, and notes, then export print-ready call sheets." },
    ],
    exportTag: "Exports & Security",
    exportTitle: "Deliverables that match your preview",
    exportDesc:
      "Choose commercial, typographic, classic, or editorial covers with custom logos, colors, and typography — backed by conflict protection and JSON backups.",
    exportChips: [
      "Landscape PDF",
      "Portrait PDF",
      "Excel with Images",
      "LOGO Library",
      "JSON Backup",
      "OLED Dark Mode",
    ],
    coverEditorialTitle: "Commercial Pitch",
    coverCommercialTitle: "Outdoor Launch",
    bottomTitle: "Ready for your next production?",
    bottomDesc: "Create your account to unlock a private workspace with a ready-to-edit sample project.",
    bottomPrimary: "Create Free Account",
    bottomSecondary: "Sign In",
    footerBrand: "MediaStory · Storyboard Studio for Video Teams",
    modalLoginLabel: "Sign in to MediaStory",
    modalRegisterLabel: "Create MediaStory Account",
    tabLogin: "Sign In",
    tabRegister: "Create Account",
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
    switchToRegisterBtn: "Sign up",
    switchToLoginTip: "Already have an account?",
    switchToLoginBtn: "Sign in",
    errUsernameRequired: "Please enter your username",
    errPasswordRequired: "Please enter your password",
    errPasswordShort: "Password must be at least 6 characters",
    errPasswordMismatch: "Passwords do not match",
    errNetwork: "Network error, please try again",
    errLoginFailed: "Invalid username or password",
    errRegisterFailed: "Registration failed, please try again",
    quotaFree: (left: number, limit: number) =>
      `First ${limit} sign-ups get instant access (${left} left)`,
    quotaApproval: (limit: number) =>
      `Free ${limit}-user slots full — new accounts require admin approval`,
    pendingTitle: "Request submitted",
    pendingDesc:
      "All instant-access slots are taken. Your account is pending admin approval — sign in once approved.",
    pendingBackBtn: "Back to Sign In",
    themeTitles: {
      auto: "Theme: System (click for Light)",
      light: "Theme: Light (click for Dark)",
      dark: "Theme: Dark (click for System)",
    },
    langToggleTitle: "Switch language (auto-detected from browser)",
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

function BrandMark({ size = 30 }: { size?: number }) {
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

  const [authModal, setAuthModal] = useState<null | "login" | "register">(null);
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(initialError);
  const [quota, setQuota] = useState<RegistrationQuota | null>(null);
  const [pendingNotice, setPendingNotice] = useState(false);

  // If parent passed an auth error (e.g., expired session), open login modal with it
  useEffect(() => {
    if (initialError) {
      setError(initialError);
      setAuthModal("login");
    }
  }, [initialError]);

  // Fetch live registration quota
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

  // Auto-detect browser language
  useEffect(() => {
    let saved = "";
    try {
      saved = localStorage.getItem("mediastory-lang") || "";
    } catch {}
    if (saved === "zh" || saved === "en") setLang(saved);
    else setLang(detectBrowserLang());
  }, []);

  // Keep <html lang> and title synced
  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
    document.title = COPY[lang].docTitle;
  }, [lang]);

  // Auto-detect system dark mode + support manual override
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
      if (pref === "auto") document.documentElement.removeAttribute("data-theme");
      else document.documentElement.setAttribute("data-theme", pref);
    };
    sync(saved);

    const onChange = () => {
      const cur = (localStorage.getItem("mediastory-theme") as LoginHomeThemePref) || "auto";
      if (cur === "auto") sync("auto");
    };
    mq?.addEventListener?.("change", onChange);
    return () => mq?.removeEventListener?.("change", onChange);
  }, []);

  // Close modal on Escape
  useEffect(() => {
    if (!authModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) setAuthModal(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [authModal, submitting]);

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

  const openModal = (next: "login" | "register") => {
    setError("");
    setPendingNotice(false);
    setPassword("");
    setConfirmPassword("");
    setAuthModal(next);
  };

  const t = COPY[lang];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authModal || submitting) return;
    const cleanUser = username.trim();
    if (!cleanUser) {
      setError(t.errUsernameRequired);
      return;
    }
    if (!password) {
      setError(t.errPasswordRequired);
      return;
    }
    if (authModal === "register") {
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
          action: authModal,
          username: cleanUser,
          password,
          displayName: authModal === "register" ? displayName.trim() : undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        pendingApproval?: boolean;
        user?: LoginHomeUser;
        registration?: RegistrationQuota;
        error?: string;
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
            : authModal === "register"
              ? t.errRegisterFailed
              : t.errLoginFailed,
        );
        return;
      }
      setAuthModal(null);
      await onAuthenticated(data.user);
    } catch {
      setError(t.errNetwork);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={`landing-page ${resolvedDark ? "is-dark" : "is-light"}`}>
      <header className="landing-nav">
        <div className="landing-nav-inner">
          <a href="#top" className="landing-brand">
            <span className="landing-brand-icon"><BrandMark size={30} /></span>
            <span className="landing-brand-name">MediaStory</span>
          </a>
          <nav className="landing-nav-links" aria-label="Navigation">
            <a href="#features">{t.navFeatures}</a>
            <a href="#workflow">{t.navWorkflow}</a>
            <a href="#exports">{t.navExports}</a>
          </nav>
          <div className="landing-nav-actions">
            <div className="landing-lang-pill" role="group" aria-label={t.langToggleTitle} title={t.langToggleTitle}>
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
              className="landing-theme-btn"
              onClick={cycleTheme}
              title={t.themeTitles[themePref]}
              aria-label={t.themeTitles[themePref]}
            >
              <ThemeIcon mode={themePref} />
            </button>
            <button type="button" className="landing-btn-ghost" onClick={() => openModal("login")}>
              {t.navLogin}
            </button>
            <button type="button" className="landing-btn-primary" onClick={() => openModal("register")}>
              {t.navRegister}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="landing-main">
        <section className="landing-hero">
          <div className="landing-hero-copy">
            <span className="landing-kicker">{t.kicker}</span>
            <h1 className="landing-title">
              {t.titleLine1}<br />{t.titleLine2}
            </h1>
            <p className="landing-subtitle">{t.subtitle}</p>
            <div className="landing-hero-ctas">
              <button type="button" className="landing-btn-primary landing-btn-lg" onClick={() => openModal("register")}>
                {t.ctaPrimary}
              </button>
              <button type="button" className="landing-btn-outline landing-btn-lg" onClick={() => openModal("login")}>
                {t.ctaSecondary}
              </button>
            </div>
            <div className="landing-trust-row">
              {t.trust.map((item) => (
                <span key={item}><Check size={14} weight="bold" /> {item}</span>
              ))}
            </div>
          </div>

          <div className="landing-preview-wrap" aria-hidden="true">
            <div className="landing-preview-card">
              <div className="landing-preview-topbar">
                <div className="landing-preview-dots">
                  <span /><span /><span />
                </div>
                <div className="landing-preview-flow">
                  {t.previewTabs.map((label, idx) => (
                    <span key={label} className={idx === 0 ? "is-active" : ""}>{label}</span>
                  ))}
                </div>
                <div className="landing-preview-status">
                  <i /> {t.previewSynced}
                </div>
              </div>
              <div className="landing-preview-body">
                <div className="landing-shot-head">
                  {t.previewCols.map((col) => (
                    <span key={col}>{col}</span>
                  ))}
                </div>
                {t.previewShots.map((shot, idx) => (
                  <div key={shot.no} className={`landing-shot-row ${idx === 1 ? "is-selected" : ""}`}>
                    <span className="landing-shot-no">{shot.no}</span>
                    <span className={`landing-shot-thumb ${shot.cls}`} />
                    <span className="landing-pill">{shot.size}</span>
                    <span className="landing-pill-muted">{shot.move}</span>
                    <span className="landing-shot-dur">{shot.dur}</span>
                    <span className="landing-shot-text">{shot.text}</span>
                  </div>
                ))}
              </div>
              <div className="landing-preview-footer">
                <span>{t.previewTotalShots} <b>14</b></span>
                <span>{t.previewTotalDur} <b>28s</b></span>
                <span className="landing-export-badge">
                  <Export size={12} weight="bold" /> {t.previewExportBadge}
                </span>
              </div>
            </div>
          </div>
        </section>

        <section id="features" className="landing-section">
          <div className="landing-section-head">
            <span className="landing-section-tag">{t.featuresTag}</span>
            <h2>{t.featuresTitle}</h2>
            <p>{t.featuresSub}</p>
          </div>
          <div className="landing-features-grid">
            {t.features.map((feat, idx) => {
              const Icon = FEATURE_ICONS[idx];
              return (
                <article key={feat.title} className="landing-feature-card">
                  <div className="landing-feature-icon"><Icon size={22} weight="duotone" /></div>
                  <h3>{feat.title}</h3>
                  <p>{feat.desc}</p>
                </article>
              );
            })}
          </div>
        </section>

        <section id="workflow" className="landing-section">
          <div className="landing-section-head">
            <span className="landing-section-tag">{t.workflowTag}</span>
            <h2>{t.workflowTitle}</h2>
          </div>
          <div className="landing-workflow-grid">
            {t.workflow.map((w) => (
              <div key={w.num} className="landing-workflow-step">
                <span className="landing-step-num">{w.num}</span>
                <h3>{w.title}</h3>
                <p>{w.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="exports" className="landing-section">
          <div className="landing-highlight-card">
            <div className="landing-highlight-copy">
              <span className="landing-section-tag">{t.exportTag}</span>
              <h2>{t.exportTitle}</h2>
              <p>{t.exportDesc}</p>
              <div className="landing-format-chips">
                {t.exportChips.map((chip) => (
                  <span key={chip}>{chip}</span>
                ))}
              </div>
            </div>
            <div className="landing-cover-stack" aria-hidden="true">
              <div className="landing-mini-cover is-editorial">
                <span className="mc-kicker">STORYBOARD</span>
                <strong>{t.coverEditorialTitle}</strong>
                <span className="mc-bar" />
              </div>
              <div className="landing-mini-cover is-commercial">
                <span className="mc-kicker">SHOOTING PLAN</span>
                <strong>{t.coverCommercialTitle}</strong>
                <span className="mc-bar" />
              </div>
            </div>
          </div>
        </section>

        <section className="landing-cta">
          <h2>{t.bottomTitle}</h2>
          <p>{t.bottomDesc}</p>
          <div className="landing-cta-actions">
            <button type="button" className="landing-btn-primary landing-btn-lg" onClick={() => openModal("register")}>
              {t.bottomPrimary}
            </button>
            <button type="button" className="landing-btn-outline landing-btn-lg" onClick={() => openModal("login")}>
              {t.bottomSecondary}
            </button>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-footer-inner">
          <div className="landing-footer-brand">
            <BrandMark size={24} />
            <span>{t.footerBrand}</span>
          </div>
          <div className="landing-footer-links">
            <button type="button" onClick={() => openModal("login")}>{t.navLogin}</button>
            <button type="button" onClick={() => openModal("register")}>{t.navRegister}</button>
            <span>© 2026 MediaStory</span>
          </div>
        </div>
      </footer>

      {authModal && (
        <div className="modal-backdrop auth-modal-backdrop" onClick={() => !submitting && setAuthModal(null)}>
          <div
            className="auth-modal-card"
            role="dialog"
            aria-label={authModal === "login" ? t.modalLoginLabel : t.modalRegisterLabel}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="auth-modal-head">
              <div className="auth-modal-brand">
                <BrandMark size={32} />
                <span>MediaStory</span>
              </div>
              <button
                type="button"
                className="close-btn"
                onClick={() => !submitting && setAuthModal(null)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="auth-mode-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={authModal === "login"}
                className={authModal === "login" ? "active" : ""}
                onClick={() => openModal("login")}
              >
                {t.tabLogin}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authModal === "register"}
                className={authModal === "register" ? "active" : ""}
                onClick={() => openModal("register")}
              >
                {t.tabRegister}
              </button>
            </div>

            {authModal === "register" && quota && !pendingNotice && (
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
                  className="yellow-btn wide auth-submit-btn"
                  onClick={() => openModal("login")}
                >
                  {t.pendingBackBtn}
                </button>
              </div>
            ) : (
              <form className="auth-form" onSubmit={(e) => void handleSubmit(e)}>
                <label className="auth-field">
                  <span>{t.username}</span>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={
                      authModal === "login"
                        ? t.usernamePlaceholderLogin
                        : t.usernamePlaceholderRegister
                    }
                    autoComplete="username"
                    autoFocus
                  />
                </label>

                {authModal === "register" && (
                  <label className="auth-field">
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

                <label className="auth-field">
                  <span>{t.password}</span>
                  <span className="login-key-field">
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={
                        authModal === "login"
                          ? t.passwordPlaceholderLogin
                          : t.passwordPlaceholderRegister
                      }
                      autoComplete={authModal === "login" ? "current-password" : "new-password"}
                    />
                    <button
                      type="button"
                      className="login-key-toggle"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? t.hidePwd : t.showPwd}
                      title={showPassword ? t.hidePwd : t.showPwd}
                    >
                      {showPassword ? <EyeSlash size={18} /> : <Eye size={18} />}
                    </button>
                  </span>
                </label>

                {authModal === "register" && (
                  <label className="auth-field">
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

                {error && <p className="auth-error">{translateServerError(error, lang)}</p>}

                <button className="yellow-btn wide auth-submit-btn" type="submit" disabled={submitting}>
                  {submitting
                    ? authModal === "login"
                      ? t.submitLoginBusy
                      : t.submitRegisterBusy
                    : authModal === "login"
                      ? t.submitLogin
                      : t.submitRegister}
                </button>
              </form>
            )}

            <p className="auth-switch-tip">
              {authModal === "login" ? (
                <>
                  {t.switchToRegisterTip}{" "}
                  <button type="button" onClick={() => openModal("register")}>
                    {t.switchToRegisterBtn}
                  </button>
                </>
              ) : (
                <>
                  {t.switchToLoginTip}{" "}
                  <button type="button" onClick={() => openModal("login")}>
                    {t.switchToLoginBtn}
                  </button>
                </>
              )}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
