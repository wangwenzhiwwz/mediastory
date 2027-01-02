"use client";

import {
  ArrowLeft, ArrowCounterClockwise, ArrowClockwise, ArrowsIn, ArrowsOut, ArrowUUpLeft, ArrowUUpRight,
  Bell, CaretCircleDown, CaretDown, CaretRight, CaretUp, Check, CirclesFour, Clock, ClosedCaptioning, Copy,
  DotsSixVertical, DotsThree, DownloadSimple, Eye, EyeSlash, Export, FileArrowDown,
  FilmSlate, Folder, FolderOpen, GearSix, Hash, ImageSquare, List, Lock, MagnifyingGlass, MapPin,
  Nut, PaperPlaneTilt, Pause, PencilSimple, Play, Plus, Prohibit, Repeat, Rows, ShareNetwork, SkipBack, SkipForward, SlidersHorizontal,
  SquaresFour, TextT, Trash, UploadSimple, UserPlus, UsersThree, X,
} from "@phosphor-icons/react";
import { ChangeEvent, DragEvent, ReactNode, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import AdminUsersModal from "@/components/AdminUsersModal";
import ContactsView, { type ContactItem, type OutgoingShareItem, type SharedWithMeItem } from "@/components/ContactsView";
import LoginHome from "@/components/LoginHome";
import { AvatarGraphic, PRESET_AVATARS } from "@/components/PresetAvatar";
import ShareProjectModal from "@/components/ShareProjectModal";

type Shot = {
  id: string; no: number; scene: string; title: string; description: string;
  shotSize: string; movement: string; duration: number; dialogue: string;
  status: "待拍摄" | "已完成"; color: string; image?: string; images?: string[]; note?: string;
  sellingPoint?: string; props?: string;
  customFields?: Record<string, string>;
};
type ColumnSetting = {
  key: string; label: string; width: number; visible: boolean; custom?: boolean;
};
type ColumnTemplate = { id: string; name: string; columns: ColumnSetting[] };
export type CoverTemplateType = "commercial" | "typographic" | "classic" | "editorial" | "cinematic";

export type ProjectCover = {
  enabled: boolean;
  template: CoverTemplateType;
  title?: string;
  subtitle?: string;
  client?: string;
  director?: string;
  dop?: string;
  producer?: string;
  date?: string;
  version?: string;
  heroImage?: string;
  brandLogoImage?: string;
  logoScale?: number;
  description?: string;
};

export type ShootPlan = {
  id: string;
  scene: string;
  timeOfDay?: string;
  interior?: string;
  date?: string;
  time?: string;
  location?: string;
};

export type StoryboardDisplaySettings = {
  fontSize?: "小" | "中" | "大";
  imageFit?: "适应" | "填充";
  textAlign?: "居中" | "左对齐" | "右对齐";
  shotNoMode?: "数字" | "补零" | "S前缀";
};

type ProjectGroup = {
  id: string;
  name: string;
  parentId?: string;
  createdAt?: string;
};
type Project = {
  id: string; name: string; client: string; format: string; dueDate: string;
  script: string; shots: Shot[]; createdAt?: string; notices?: Notice[];
  columnSettings?: ColumnSetting[];
  cover?: ProjectCover;
  shootPlans?: ShootPlan[];
  storyboardSettings?: StoryboardDisplaySettings;
  groupId?: string;
};
type NoticeCallItem = {
  name: string;
  callTime: string;
  location: string;
};
type NoticePlanSchedule = {
  id: string;
  scene: string;
  timeOfDay: string;
  interior: string;
  startTime: string;
  endTime: string;
  note: string;
};
type NoticeOtherSchedule = {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  note: string;
};
type Notice = {
  id: string; title: string; date: string; firstRoll: string; location: string;
  weather: string; note: string; status: "待执行" | "已过期";
  people: { role: string; name: string }[];
  crewCalls?: NoticeCallItem[];
  actorCalls?: NoticeCallItem[];
  planSchedules?: NoticePlanSchedule[];
  otherSchedules?: NoticeOtherSchedule[];
};
type SavedBrand = {
  id: string;
  name: string;
  logoImage?: string;
  logoScale?: number;
};
type TrashedProject = Project & { deletedAt?: string };
type Workspace = {
  projects: Project[];
  activeProjectId: string;
  updatedAt?: string;
  columnTemplates?: ColumnTemplate[];
  groups?: ProjectGroup[];
  trash?: TrashedProject[];
  movementOptions?: string[];
  brandLibrary?: SavedBrand[];
  defaultBrandName?: string;
  hiddenPresetBrands?: string[];
};

const emptyWorkspace: Workspace = { projects: [], activeProjectId: "" };
const shotSizes = ["大全景", "全景", "中全景", "中景", "近景", "特写", "大特写"];
const SHOT_SIZE_TONE: Record<string, string> = {
  "大全景": "wide",
  "全景": "wide",
  "中全景": "mid",
  "中景": "mid",
  "近景": "close",
  "特写": "tight",
  "大特写": "tight",
};
function getShotSizeTone(val?: string): string {
  const k = (val || "").trim();
  if (!k) return "";
  if (SHOT_SIZE_TONE[k]) return SHOT_SIZE_TONE[k];
  if (k.includes("全") || k.includes("航拍") || k.includes("远")) return "wide";
  if (k.includes("特写")) return "tight";
  if (k.includes("近")) return "close";
  if (k.includes("中")) return "mid";
  return "custom";
}
function buildShotSizeOptions(current?: string) {
  const base = shotSizes.map((x) => ({ value: x, label: x, tone: getShotSizeTone(x) }));
  if (current && !shotSizes.includes(current)) {
    base.push({ value: current, label: current, tone: getShotSizeTone(current) });
  }
  return base;
}
const defaultCameraMovements = [
  "固定",
  "横摇",
  "俯仰",
  "横移",
  "升降",
  "轨道推拉",
  "变焦推拉",
  "正跟随",
  "倒跟随",
  "环绕",
  "滑轨横移",
];
const MOVEMENT_TONE: Record<string, string> = {
  "固定": "move-static",
  "横摇": "move-pan",
  "俯仰": "move-pan",
  "横移": "move-dolly",
  "升降": "move-dolly",
  "轨道推拉": "move-dolly",
  "滑轨横移": "move-dolly",
  "变焦推拉": "move-zoom",
  "正跟随": "move-track",
  "倒跟随": "move-track",
  "环绕": "move-track",
};
function getMovementTone(val?: string): string {
  const k = (val || "").trim();
  if (!k) return "";
  if (MOVEMENT_TONE[k]) return MOVEMENT_TONE[k];
  if (k.includes("固定") || k.includes("静止")) return "move-static";
  if (k.includes("摇") || k.includes("俯") || k.includes("仰") || k.includes("甩")) return "move-pan";
  if (k.includes("变焦")) return "move-zoom";
  if (k.includes("跟") || k.includes("环绕") || k.includes("旋转")) return "move-track";
  if (k.includes("移") || k.includes("推") || k.includes("拉") || k.includes("升") || k.includes("降") || k.includes("轨道") || k.includes("滑轨")) return "move-dolly";
  return "custom";
}
function getShotMovement(shot: Shot): string {
  return shot.movement || shot.customFields?.movement || shot.customFields?.["运镜"] || "";
}
function buildMovementOptions(presets: string[], current?: string) {
  const list = [...presets];
  if (current && !list.includes(current)) {
    list.push(current);
  }
  return list.map((x) => ({ value: x, label: x, tone: getMovementTone(x) }));
}
const fallbackImages = [
  "https://images.unsplash.com/photo-1604079628040-94301bb21b91?auto=format&fit=crop&w=960&h=540&q=82",
  "https://images.unsplash.com/photo-1527960471264-932f39eb5846?auto=format&fit=crop&w=960&h=540&q=82",
  "https://images.unsplash.com/photo-1531988042231-d39a9cc12a9a?auto=format&fit=crop&w=960&h=540&q=82",
  "https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=960&h=540&q=82",
  "https://images.unsplash.com/photo-1553456558-aff63285bdd1?auto=format&fit=crop&w=960&h=540&q=82",
];
const flowTabs = ["分镜制作", "故事板", "拍摄计划", "拍摄通告"];

function parseAspectRatio(format?: string) {
  const match = (format || "").match(/(\d+(?:\.\d+)?)\s*[:：/]\s*(\d+(?:\.\d+)?)/);
  if (match) {
    const w = parseFloat(match[1]);
    const h = parseFloat(match[2]);
    if (w > 0 && h > 0) {
      return { w, h, ratio: w / h, cssRatio: `${w} / ${h}`, label: `${match[1]}:${match[2]}` };
    }
  }
  return { w: 16, h: 9, ratio: 16 / 9, cssRatio: "16 / 9", label: "16:9" };
}

function formatShotNo(no: number, mode?: "数字" | "补零" | "S前缀") {
  if (mode === "补零") return String(no).padStart(2, "0");
  if (mode === "S前缀") return `S${String(no).padStart(2, "0")}`;
  return String(no);
}

function stripMediaQuery(src?: string) {
  if (!src || !src.startsWith("/api/media/")) return src || "";
  const qIndex = src.indexOf("?");
  return qIndex >= 0 ? src.slice(0, qIndex) : src;
}

function thumbSrc(src?: string, width = 480) {
  if (!src) return "";
  if (!src.startsWith("/api/media/")) return src;
  const base = stripMediaQuery(src);
  if (base.toLowerCase().endsWith(".gif")) return base;
  return `${base}?w=${width}`;
}

type BootFetchResult = {
  ok: boolean;
  status: number;
  version: string;
  data?: Workspace & { unchanged?: boolean; version?: string };
} | null;

type ReplacedMediaItem = {
  projectId: string;
  shotId?: string;
  field: "cover.heroImage" | "cover.brandLogoImage" | "shot.image" | "shot.images" | "brandLibrary.logoImage";
  index?: number;
  len: number;
  url: string;
};

declare global {
  interface Window {
    __MS_BOOT_KEY__?: string;
    __MS_BOOT_VER__?: string;
    __MS_BOOT_FETCH__?: Promise<BootFetchResult>;
  }
}

type CachedWorkspaceRecord = {
  key: string;
  version: string;
  workspace: Workspace;
  savedAt: number;
};

const IDB_NAME = "mediastory-cache";
const IDB_STORE = "workspaces";

function openWorkspaceIdb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: "key" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGetWorkspace(key: string): Promise<CachedWorkspaceRecord | null> {
  const db = await openWorkspaceIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => {
        const rec = req.result as CachedWorkspaceRecord | undefined;
        resolve(rec && rec.workspace && Array.isArray(rec.workspace.projects) ? rec : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSetWorkspace(key: string, version: string, ws: Workspace): Promise<void> {
  const db = await openWorkspaceIdb();
  if (!db || !key) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put({ key, version, workspace: ws, savedAt: Date.now() } satisfies CachedWorkspaceRecord);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbDeleteWorkspace(key: string): Promise<void> {
  const db = await openWorkspaceIdb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      if (key) {
        tx.objectStore(IDB_STORE).delete(key);
      } else {
        tx.objectStore(IDB_STORE).clear();
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function applyReplacedMediaToWorkspace(ws: Workspace, replaced: ReplacedMediaItem[]): { next: Workspace; changed: boolean } {
  if (!replaced.length) return { next: ws, changed: false };
  const byProject = new Map<string, ReplacedMediaItem[]>();
  for (const item of replaced) {
    const list = byProject.get(item.projectId);
    if (list) list.push(item);
    else byProject.set(item.projectId, [item]);
  }
  let anyChanged = false;
  let nextBrandLibrary = ws.brandLibrary;
  const brandEntries = byProject.get("__brandLibrary__");
  if (brandEntries && Array.isArray(ws.brandLibrary)) {
    nextBrandLibrary = ws.brandLibrary.map((brand) => {
      const hit = brandEntries.find(
        (item) =>
          item.field === "brandLibrary.logoImage" &&
          item.shotId === brand.id &&
          brand.logoImage &&
          brand.logoImage.startsWith("data:") &&
          brand.logoImage.length === item.len
      );
      if (hit) {
        anyChanged = true;
        return { ...brand, logoImage: hit.url };
      }
      return brand;
    });
  }
  const nextProjects = ws.projects.map((p) => {
    const entries = byProject.get(p.id);
    if (!entries) return p;
    let nextP = p;
    let pCloned = false;
    const ensureP = () => {
      if (!pCloned) {
        nextP = { ...p };
        pCloned = true;
      }
    };
    for (const item of entries) {
      if (item.field === "cover.heroImage" && p.cover?.heroImage && p.cover.heroImage.startsWith("data:") && p.cover.heroImage.length === item.len) {
        ensureP();
        nextP.cover = { ...nextP.cover!, heroImage: item.url };
        anyChanged = true;
      } else if (item.field === "cover.brandLogoImage" && p.cover?.brandLogoImage && p.cover.brandLogoImage.startsWith("data:") && p.cover.brandLogoImage.length === item.len) {
        ensureP();
        nextP.cover = { ...nextP.cover!, brandLogoImage: item.url };
        anyChanged = true;
      } else if (item.shotId && Array.isArray(nextP.shots)) {
        const sIdx = nextP.shots.findIndex((s) => s.id === item.shotId);
        if (sIdx < 0) continue;
        const shot = nextP.shots[sIdx];
        if (item.field === "shot.image" && shot.image && shot.image.startsWith("data:") && shot.image.length === item.len) {
          ensureP();
          const nextShots = [...nextP.shots];
          nextShots[sIdx] = { ...shot, image: item.url };
          nextP.shots = nextShots;
          anyChanged = true;
        } else if (item.field === "shot.images" && item.index !== undefined && Array.isArray(shot.images)) {
          const cur = shot.images[item.index];
          if (cur && cur.startsWith("data:") && cur.length === item.len) {
            ensureP();
            const nextShots = [...nextP.shots];
            const nextImgs = [...shot.images];
            nextImgs[item.index] = item.url;
            nextShots[sIdx] = { ...shot, images: nextImgs };
            nextP.shots = nextShots;
            anyChanged = true;
          }
        }
      }
    }
    return nextP;
  });
  return anyChanged
    ? { next: { ...ws, projects: nextProjects, ...(nextBrandLibrary !== ws.brandLibrary ? { brandLibrary: nextBrandLibrary } : {}) }, changed: true }
    : { next: ws, changed: false };
}

function compressImageFile(
  file: File,
  options?: { maxDim?: number; quality?: number; preserveAlphaPng?: boolean; bypassBytes?: number },
): Promise<string> {
  const maxDim = options?.maxDim ?? 1440;
  const quality = options?.quality ?? 0.82;
  const bypassBytes = options?.bypassBytes ?? 120_000;
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("读取图片失败"));
    reader.onload = () => {
      const rawUrl = String(reader.result);
      if (file.type === "image/gif" || file.type === "image/svg+xml" || (file.size <= bypassBytes && !options?.preserveAlphaPng)) {
        resolve(rawUrl);
        return;
      }
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (file.size <= bypassBytes && width <= maxDim && height <= maxDim) {
          resolve(rawUrl);
          return;
        }
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.max(1, Math.round((height * maxDim) / width));
            width = maxDim;
          } else {
            width = Math.max(1, Math.round((width * maxDim) / height));
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext("2d");
        if (!ctx) { resolve(rawUrl); return; }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const outMime = options?.preserveAlphaPng && file.type === "image/png" ? "image/png" : "image/jpeg";
        const compressed = outMime === "image/png" ? canvas.toDataURL("image/png") : canvas.toDataURL("image/jpeg", quality);
        resolve(compressed.length < rawUrl.length ? compressed : rawUrl);
      };
      img.onerror = () => resolve(rawUrl);
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

const ASPECT_RATIO_PRESETS = [
  "1:1", "16:9", "2:1", "1.85:1",
  "2.35:1", "2.39:1", "1.66:1", "4:3",
  "9:16", "1:2", "3:4",
];

function MediaStoryLogo({ className = "", size = 38 }: { className?: string; size?: number; dotColor?: string }) {
  const uid = useId().replace(/:/g, "");
  const bgId = `ms-bg-${uid}`;
  const glowId = `ms-glow-${uid}`;
  return (
    <svg
      viewBox="0 0 512 512"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="MediaStory Logo"
      style={{ width: `${size}px`, height: `${size}px`, display: "block" }}
    >
      <defs>
        <linearGradient id={bgId} x1="15%" y1="10%" x2="85%" y2="90%">
          <stop offset="0%" stopColor="#FFE055" />
          <stop offset="55%" stopColor="#FFBE18" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
        <filter id={glowId} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="4" stdDeviation="6" floodColor="#78350F" floodOpacity="0.16" />
        </filter>
      </defs>
      <circle cx="256" cy="256" r="238" fill={`url(#${bgId})`} stroke="#F59E0B" strokeWidth="6" />
      <g filter={`url(#${glowId})`}>
        <path
          d="M 124 336 C 124 212, 168 152, 212 152 C 242 152, 253 192, 256 218 C 259 192, 270 152, 300 152 C 344 152, 388 212, 388 336"
          fill="none"
          stroke="#18181B"
          strokeWidth="46"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="256" cy="326" r="24" fill="#FFFFFF" />
      </g>
    </svg>
  );
}

type PublicUser = {
  id: string;
  username: string;
  displayName: string;
  role: "admin" | "member";
  avatar?: string;
  createdAt: string;
};

function UserWAvatar({ size = 36, className = "", user }: { size?: number; className?: string; user?: PublicUser | null }) {
  return (
    <AvatarGraphic
      avatar={user?.avatar}
      username={user?.username}
      displayName={user?.displayName}
      size={size}
      className={className}
    />
  );
}

function computeOpticalLogoHeight(baseHeight: number, naturalRatio?: number | null, userScale = 1): number {
  const safeScale = Math.max(0.5, Math.min(2.5, Number.isFinite(userScale) ? userScale : 1));
  let factor = 1;
  if (naturalRatio && naturalRatio > 0) {
    if (naturalRatio <= 1.35) factor = 1.95;
    else if (naturalRatio <= 1.9) factor = 1.55;
    else if (naturalRatio <= 2.6) factor = 1.25;
    else factor = 1;
  }
  return Math.round(baseHeight * factor * safeScale);
}

function BrandLogoDisplay({
  logo,
  logoImage,
  className = "",
  height = 24,
  scale = 1,
  invert = false,
}: {
  logo?: string;
  logoImage?: string;
  className?: string;
  height?: number;
  scale?: number;
  invert?: boolean;
}) {
  const norm = (logo || "").toLowerCase().trim();
  const filterStyle = invert ? "brightness(0) invert(1)" : "none";
  const imgSrc = logoImage || (logo && (/^(data:image\/|https?:\/\/|\/)/.test(logo.trim())) ? logo.trim() : "");
  const imgRef = useRef<HTMLImageElement>(null);
  const [natRatio, setNatRatio] = useState<number | null>(null);

  useEffect(() => {
    setNatRatio(null);
    const el = imgRef.current;
    if (el && el.complete && el.naturalHeight > 0) {
      setNatRatio(el.naturalWidth / el.naturalHeight);
    }
  }, [imgSrc]);

  const effectiveH = computeOpticalLogoHeight(height, natRatio, scale);

  if (imgSrc) {
    return (
      <img
        ref={imgRef}
        src={thumbSrc(imgSrc, 640)}
        alt={logo || "Brand"}
        className={className}
        decoding="async"
        onLoad={(e) => {
          const el = e.currentTarget;
          if (el.naturalHeight > 0) setNatRatio(el.naturalWidth / el.naturalHeight);
        }}
        style={{
          height: `${effectiveH}px`,
          width: "auto",
          maxWidth: `${Math.round(height * 5.2 * Math.max(0.5, Math.min(2.5, scale)))}px`,
          objectFit: "contain",
          verticalAlign: "middle",
          display: "inline-block",
          filter: filterStyle,
        }}
      />
    );
  }
  if (norm === "ulefone") {
    const h = Math.round(height * Math.max(0.5, Math.min(2.5, scale)));
    return <img src="/brands/ulefone.png" alt="ulefone" className={className} style={{ height: `${h}px`, width: "auto", objectFit: "contain", verticalAlign: "middle", display: "inline-block", filter: filterStyle }} />;
  }
  if (norm === "rugone") {
    const h = Math.round(height * Math.max(0.5, Math.min(2.5, scale)));
    return <img src="/brands/rugone.png" alt="RugOne" className={className} style={{ height: `${h}px`, width: "auto", objectFit: "contain", verticalAlign: "middle", display: "inline-block", filter: filterStyle }} />;
  }
  const fontSz = Math.round(height * 0.85 * Math.max(0.5, Math.min(2.5, scale)));
  return <b className={`brand-logo-wordmark ${invert ? "is-invert" : ""} ${className || ""}`.trim()} style={{ fontSize: `${fontSz}px`, fontWeight: 800, letterSpacing: "0.02em", verticalAlign: "middle" }}>{logo || "ulefone"}</b>;
}

const BRAND_PRESETS = [
  { value: "ulefone", img: "/brands/ulefone.png", label: "ulefone" },
  { value: "RugOne", img: "/brands/rugone.png", label: "RugOne" },
  { value: "MediaStory", img: "", label: "MediaStory" },
] as const;

function rgbToHex(r: number, g: number, b: number): string {
  const c = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}

function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return { h: h * 60, s, l };
}

function circularHueDistance(a: number, b: number): number {
  const diff = Math.abs(a - b) % 360;
  return diff > 180 ? 360 - diff : diff;
}

async function analyzeLogoThemeColor(src?: string): Promise<{ hex: string; reason: "matched" | "multicolor" | "monochrome" }> {
  if (!src || typeof window === "undefined") {
    return { hex: "#000000", reason: "monochrome" };
  }
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new window.Image();
      el.crossOrigin = "anonymous";
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("img load failed"));
      el.src = src;
    });
    const natW = img.naturalWidth || img.width;
    const natH = img.naturalHeight || img.height;
    if (!natW || !natH) return { hex: "#000000", reason: "monochrome" };
    const maxDim = 96;
    const scale = Math.min(1, maxDim / Math.max(natW, natH));
    const w = Math.max(1, Math.round(natW * scale));
    const h = Math.max(1, Math.round(natH * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return { hex: "#000000", reason: "monochrome" };
    ctx.drawImage(img, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;

    const BUCKETS = 12; // 30° per bucket
    const buckets = Array.from({ length: BUCKETS }, (_, i) => ({
      idx: i,
      centerHue: i * 30 + 15,
      weight: 0,
      rSum: 0,
      gSum: 0,
      bSum: 0,
      hueWeight: 0,
    }));

    let visiblePixels = 0;
    let totalChromaticWeight = 0;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = data[i + 3];
      if (a < 140) continue; // skip transparent pixels
      if (r > 240 && g > 240 && b > 240) continue; // skip white background

      visiblePixels += 1;
      const { h: hue, s, l } = rgbToHsl(r, g, b);
      // Skip near-white and near-black neutral strokes from chromatic voting
      if (s < 0.22 || l < 0.1 || l > 0.9) continue;

      const weight = (0.4 + s) * (1 - Math.abs(l - 0.5) * 0.7);
      const bIdx = Math.floor(((hue % 360) + 360) % 360 / 30) % BUCKETS;
      const bucket = buckets[bIdx];
      bucket.weight += weight;
      bucket.rSum += r * weight;
      bucket.gSum += g * weight;
      bucket.bSum += b * weight;
      bucket.hueWeight += weight;
      totalChromaticWeight += weight;
    }

    if (visiblePixels === 0 || totalChromaticWeight < visiblePixels * 0.12) {
      return { hex: "#000000", reason: "monochrome" };
    }

    const active = [...buckets]
      .filter((b) => b.weight > 0)
      .sort((a, b) => b.weight - a.weight);
    const primary = active[0];

    // Multicolor check:
    // 1) A second distinct hue family (>= 50° away) holds >= 22% of chromatic weight
    // 2) Or >= 3 distinct hue buckets each hold >= 14%
    const distinctSecond = active.find(
      (b) =>
        b.idx !== primary.idx &&
        circularHueDistance(b.centerHue, primary.centerHue) >= 50 &&
        b.weight / totalChromaticWeight >= 0.22,
    );
    const majorBuckets = active.filter((b) => b.weight / totalChromaticWeight >= 0.14);
    if (distinctSecond || majorBuckets.length >= 3) {
      return { hex: "#000000", reason: "multicolor" };
    }

    // Merge primary bucket with immediate neighbor hues (<= 30° away) for accurate average
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let wSum = 0;
    for (const b of active) {
      if (circularHueDistance(b.centerHue, primary.centerHue) <= 30) {
        rSum += b.rSum;
        gSum += b.gSum;
        bSum += b.bSum;
        wSum += b.weight;
      }
    }
    if (wSum <= 0) return { hex: "#000000", reason: "monochrome" };
    return { hex: rgbToHex(rSum / wSum, gSum / wSum, bSum / wSum), reason: "matched" };
  } catch {
    return { hex: "#000000", reason: "monochrome" };
  }
}

function BrandLogoEditor({
  name,
  logoImage,
  logoScale = 1,
  layout = "card",
  presetBrands = BRAND_PRESETS,
  savedBrands = [],
  hasHiddenPresets = false,
  defaultBrandName = "",
  inputRef,
  onChangeName,
  onSelectPreset,
  onDeletePreset,
  onRestorePresets,
  onSelectSavedBrand,
  onSaveBrand,
  onDeleteSavedBrand,
  onSetDefaultBrand,
  onOpenManageModal,
  onUploadFile,
  onChangeScale,
  onRemoveImage,
  onNotify,
}: {
  name: string;
  logoImage?: string;
  logoScale?: number;
  layout?: "card" | "inline";
  presetBrands?: ReadonlyArray<{ value: string; img: string; label: string }>;
  savedBrands?: SavedBrand[];
  hasHiddenPresets?: boolean;
  defaultBrandName?: string;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  onChangeName: (val: string) => void;
  onSelectPreset: (val: string) => void;
  onDeletePreset?: (val: string) => void;
  onRestorePresets?: () => void;
  onSelectSavedBrand?: (brand: SavedBrand) => void;
  onSaveBrand?: (brand: { name: string; logoImage?: string; logoScale?: number }) => void;
  onDeleteSavedBrand?: (id: string) => void;
  onSetDefaultBrand?: (name: string) => void;
  onOpenManageModal?: () => void;
  onUploadFile: (url: string) => void;
  onChangeScale: (scale: number) => void;
  onRemoveImage: () => void;
  onNotify?: (msg: string) => void;
}) {
  const localRef = useRef<HTMLInputElement>(null);
  const fileInputRef = inputRef || localRef;
  const [isDragOver, setIsDragOver] = useState(false);
  const [isManaging, setIsManaging] = useState(false);

  const trimmedName = (name || "").trim();
  const isBuiltinPreset = presetBrands.some((p) => p.value.toLowerCase() === trimmedName.toLowerCase());
  const alreadySaved = savedBrands.some(
    (b) => b.name.toLowerCase() === trimmedName.toLowerCase() && (b.logoImage || "") === (logoImage || "")
  );
  const canSaveBrand = Boolean(onSaveBrand && trimmedName && (!isBuiltinPreset || logoImage) && !alreadySaved);
  const isDefaultBrand = Boolean(trimmedName && defaultBrandName && trimmedName.toLowerCase() === defaultBrandName.toLowerCase());

  const handleFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      onNotify?.("请选择图片文件（PNG / JPG / WebP / SVG）");
      return;
    }
    if (file.size > 6_000_000) {
      onNotify?.("LOGO 图片不能超过 6 MB");
      return;
    }
    void compressImageFile(file, { maxDim: 640, quality: 0.9, preserveAlphaPng: true, bypassBytes: 40_000 })
      .then((url) => {
        onUploadFile(url);
        onNotify?.("已更新自定义品牌 LOGO");
      })
      .catch(() => onNotify?.("LOGO 读取失败，请换一张图片重试"));
  };

  return (
    <div
      className={`brand-logo-editor is-${layout} ${isDragOver ? "is-drag-over" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDragOver) setIsDragOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setIsDragOver(false);
      }}
      onDrop={(e) => {
        setIsDragOver(false);
        const f = e.dataTransfer?.files?.[0];
        if (f && f.type.startsWith("image/")) {
          e.preventDefault();
          handleFile(f);
        }
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: "none" }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) handleFile(f);
        }}
      />
      {layout === "card" && (
        <div className="ble-head">
          <span className="ble-head-title">品牌库</span>
          <div className="ble-head-actions">
            {(presetBrands.length > 0 || savedBrands.length > 0) && (
              <button
                type="button"
                className={`ble-head-btn ${isManaging ? "is-active" : ""}`}
                onClick={() => setIsManaging((v) => !v)}
              >
                {isManaging ? "完成" : "管理"}
              </button>
            )}
            {onOpenManageModal && (
              <button
                type="button"
                className="ble-head-btn"
                onClick={onOpenManageModal}
                title="打开账号设置管理全部品牌 LOGO"
              >
                <GearSix size={12} />
                <span>设置</span>
              </button>
            )}
          </div>
        </div>
      )}
      <div className={`export-brand-presets ${isManaging ? "is-managing" : ""}`} role="group" aria-label="常用品牌与预设">
        {presetBrands.map((preset) => {
          const isActive = !logoImage && trimmedName.toLowerCase() === preset.value.toLowerCase();
          return (
            <span key={preset.value} className="saved-brand-chip-wrap">
              <button
                type="button"
                className={`export-brand-chip ${isActive ? "active" : ""}`}
                onClick={() => onSelectPreset(preset.value)}
                title={`切换为 ${preset.label}`}
              >
                {preset.img ? <img src={preset.img} alt={preset.label} /> : <span>{preset.label}</span>}
              </button>
              {onDeletePreset && (
                <button
                  type="button"
                  className="saved-brand-del-btn"
                  title={`删除预设品牌 ${preset.label}`}
                  aria-label={`删除 ${preset.label}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeletePreset(preset.value);
                  }}
                >
                  <X size={10} weight="bold" />
                </button>
              )}
            </span>
          );
        })}
        {savedBrands.map((brand) => {
          const isActive =
            trimmedName.toLowerCase() === brand.name.toLowerCase() &&
            (brand.logoImage || "") === (logoImage || "");
          return (
            <span key={brand.id} className="saved-brand-chip-wrap">
              <button
                type="button"
                className={`export-brand-chip is-saved ${isActive ? "active" : ""}`}
                onClick={() => onSelectSavedBrand?.(brand)}
                title={`切换为常用品牌：${brand.name}`}
              >
                {brand.logoImage ? <img src={thumbSrc(brand.logoImage, 120)} alt={brand.name} /> : <span>{brand.name}</span>}
              </button>
              {onDeleteSavedBrand && (
                <button
                  type="button"
                  className="saved-brand-del-btn"
                  title={`删除常用品牌 ${brand.name}`}
                  aria-label={`删除 ${brand.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteSavedBrand(brand.id);
                  }}
                >
                  <X size={10} weight="bold" />
                </button>
              )}
            </span>
          );
        })}
        {hasHiddenPresets && onRestorePresets && (
          <button
            type="button"
            className="brand-restore-presets-btn"
            onClick={onRestorePresets}
            title="恢复被删除的默认预设品牌"
          >
            <ArrowCounterClockwise size={11} />
            <span>恢复预设</span>
          </button>
        )}
      </div>
      <div className="logo-input-combo">
        <input
          type="text"
          placeholder="输入品牌名，或拖入 LOGO 图片…"
          title={logoImage ? "当前优先显示图片 LOGO，移除图片后显示此文字" : "输入品牌名称"}
          value={name}
          onChange={(e) => onChangeName(e.target.value)}
        />
        <button
          type="button"
          className={`logo-upload-btn ${logoImage ? "has-image" : ""}`}
          title="上传自定义品牌 LOGO 图片（支持拖拽）"
          onClick={() => fileInputRef.current?.click()}
        >
          <UploadSimple size={14} weight="regular" />
          <span>{logoImage ? "更换" : "上传"}</span>
        </button>
      </div>
      {logoImage && (
        <div className="export-custom-logo-bar">
          <span className="cover-logo-thumb-preview is-paper" title="白底预览（导出 PDF/Excel 实际底色）">
            <img src={thumbSrc(logoImage, 120)} alt="LOGO" />
          </span>
          <label className="cover-logo-scale-control" title="调整 LOGO 大小">
            <input
              type="range"
              min={0.6}
              max={2.2}
              step={0.05}
              value={logoScale}
              onChange={(e) => onChangeScale(parseFloat(e.target.value))}
            />
            <em>{Math.round(logoScale * 100)}%</em>
          </label>
          {Math.abs(logoScale - 1) > 0.01 && (
            <button
              type="button"
              className="cover-brand-reset-scale"
              onClick={() => onChangeScale(1)}
              title="恢复默认大小"
            >
              <ArrowCounterClockwise size={12} />
            </button>
          )}
          <button
            type="button"
            className="export-logo-remove-btn"
            title="移除图片 LOGO，切回文字/预设品牌"
            onClick={() => {
              onRemoveImage();
              onNotify?.("已移除图片 LOGO，已切回文字/预设品牌");
            }}
          >
            <X size={12} weight="bold" />
          </button>
        </div>
      )}
      {(canSaveBrand || (onSetDefaultBrand && trimmedName && !isDefaultBrand)) && (
        <div className="ble-foot-actions">
          {canSaveBrand && (
            <button
              type="button"
              className="brand-save-library-btn"
              onClick={() => {
                onSaveBrand?.({ name: trimmedName, logoImage, logoScale });
              }}
            >
              <Plus size={12} weight="bold" />
              <span>存为常用品牌</span>
            </button>
          )}
          {onSetDefaultBrand && trimmedName && !isDefaultBrand && (
            <button
              type="button"
              className="brand-set-default-btn"
              onClick={() => onSetDefaultBrand(trimmedName)}
              title={`将「${trimmedName}」设为新建项目默认品牌`}
            >
              设为默认
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function AppleSelect({
  value,
  options,
  placeholder = "请选择",
  emptyText = "暂无可选项",
  allowClear = false,
  allowCustom = false,
  customPlaceholder = "自定义输入，回车确认",
  customMaxLength = 16,
  showShortcuts = false,
  toneClass = "",
  variant = "field",
  className = "",
  resetLabel = "恢复默认选项",
  onDeleteOption,
  onResetOptions,
  onCustomSubmit,
  onChange,
}: {
  value: string;
  options: Array<{ value: string; label: string; tone?: string }>;
  placeholder?: string;
  emptyText?: string;
  allowClear?: boolean;
  allowCustom?: boolean;
  customPlaceholder?: string;
  customMaxLength?: number;
  showShortcuts?: boolean;
  toneClass?: string;
  variant?: "cell" | "field" | "compact";
  className?: string;
  resetLabel?: string;
  onDeleteOption?: (value: string) => void;
  onResetOptions?: () => void;
  onCustomSubmit?: (value: string) => void;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [customInput, setCustomInput] = useState("");
  const activeIdxRef = useRef(-1);
  activeIdxRef.current = activeIdx;
  const [menuPos, setMenuPos] = useState<{
    left: number;
    top?: number;
    bottom?: number;
    minWidth: number;
    placement: "bottom" | "top";
  } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const visibleOptions = options.filter((o) => o.value !== "");
  const selectedOption = visibleOptions.find((o) => o.value === value);
  const isEmpty = !value;

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const minW = Math.max(
      rect.width,
      onDeleteOption ? 148 : allowCustom ? 132 : variant === "cell" ? 112 : variant === "compact" ? 104 : rect.width,
    );
    const estH = Math.min(440, Math.max(1, visibleOptions.length) * 34 + (allowCustom ? 56 : 12) + (onResetOptions ? 28 : 0));
    const openAbove = rect.bottom + estH + 10 > window.innerHeight && rect.top > estH + 10;
    const rawLeft = variant === "cell" ? rect.left + rect.width / 2 - minW / 2 : rect.left;
    const clampedLeft = Math.max(8, Math.min(window.innerWidth - minW - 8, rawLeft));
    if (openAbove) {
      setMenuPos({
        left: clampedLeft,
        bottom: window.innerHeight - rect.top + 6,
        minWidth: minW,
        placement: "top",
      });
    } else {
      setMenuPos({
        left: clampedLeft,
        top: rect.bottom + 6,
        minWidth: minW,
        placement: "bottom",
      });
    }
  };

  useEffect(() => {
    if (!open) return;
    updatePosition();
    setCustomInput("");
    const idx = visibleOptions.findIndex((o) => o.value === value);
    setActiveIdx(idx >= 0 ? idx : 0);
  }, [open, value, visibleOptions.length]);

  useEffect(() => {
    if (!open) return;
    const onDocDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onScroll = (e: Event) => {
      if (menuRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInCustomInput = target && target.tagName === "INPUT" && menuRef.current?.contains(target);
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
        return;
      }
      if (isInCustomInput) return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIdx((i) => Math.min(visibleOptions.length - 1, i + 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIdx((i) => Math.max(0, i - 1));
      } else if (e.key === "Enter" && activeIdxRef.current >= 0 && visibleOptions[activeIdxRef.current]) {
        e.preventDefault();
        onChange(visibleOptions[activeIdxRef.current].value);
        setOpen(false);
        triggerRef.current?.focus();
      } else if (showShortcuts && /^[1-9]$/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const idx = Number(e.key) - 1;
        if (visibleOptions[idx]) {
          e.preventDefault();
          onChange(visibleOptions[idx].value);
          setOpen(false);
          triggerRef.current?.focus();
        }
      } else if (allowClear && (e.key === "Backspace" || e.key === "Delete") && value) {
        e.preventDefault();
        onChange("");
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener("mousedown", onDocDown);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("mousedown", onDocDown);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [open, value, showShortcuts, allowClear, visibleOptions.length]);

  const showClear = allowClear && !isEmpty;
  const activeTone = toneClass || selectedOption?.tone || "";

  return (
    <div className={`apple-select-wrap is-${variant} ${showClear ? "has-clear" : ""}`}>
      <button
        ref={triggerRef}
        type="button"
        className={`apple-select-trigger is-${variant} ${isEmpty ? "is-placeholder" : ""} ${activeTone ? `tone-${activeTone}` : ""} ${open ? "is-open" : ""} ${className}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
      >
        <span className="apple-select-value">
          {selectedOption?.label || value || placeholder}
        </span>
        <CaretDown className="apple-select-caret" size={12} weight="bold" />
      </button>
      {showClear && (
        <button
          type="button"
          className="apple-select-clear"
          title="清空"
          tabIndex={-1}
          onClick={(e) => {
            e.stopPropagation();
            onChange("");
            setOpen(false);
          }}
        >
          <X size={10} weight="bold" />
        </button>
      )}
      {open &&
        menuPos &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            className={`apple-select-menu is-${menuPos.placement}`}
            role="listbox"
            style={{
              left: `${menuPos.left}px`,
              top: menuPos.top !== undefined ? `${menuPos.top}px` : undefined,
              bottom: menuPos.bottom !== undefined ? `${menuPos.bottom}px` : undefined,
              minWidth: `${menuPos.minWidth}px`,
              width: allowCustom ? `${menuPos.minWidth}px` : undefined,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {visibleOptions.length > 0 ? (
              visibleOptions.map((opt, idx) => {
                const isSelected = opt.value === value;
                const optionBtn = (
                  <button
                    key={`${opt.value}-${idx}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`apple-select-option ${isSelected ? "is-selected" : ""} ${idx === activeIdx ? "is-active" : ""}`}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => {
                      if (isSelected && allowClear) {
                        onChange("");
                      } else {
                        onChange(opt.value);
                      }
                      setOpen(false);
                    }}
                  >
                    <span className="apple-select-check">
                      {isSelected && <Check size={12} weight="bold" />}
                    </span>
                    <span className="apple-select-opt-label">
                      {opt.label}
                    </span>
                    {showShortcuts && idx < 9 && (
                      <kbd className="apple-select-kbd">{idx + 1}</kbd>
                    )}
                  </button>
                );
                if (!onDeleteOption) return optionBtn;
                return (
                  <div key={`${opt.value}-${idx}`} className="apple-select-option-row">
                    {optionBtn}
                    <button
                      type="button"
                      className="apple-select-opt-delete"
                      title={`删除「${opt.label}」`}
                      tabIndex={-1}
                      onMouseDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteOption(opt.value);
                      }}
                    >
                      <Trash size={12} />
                    </button>
                  </div>
                );
              })
            ) : (
              <div className="apple-select-empty">{emptyText}</div>
            )}
            {allowCustom && (
              <form
                className="apple-select-custom-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  const nextVal = customInput.trim();
                  if (!nextVal) return;
                  if (onCustomSubmit) onCustomSubmit(nextVal);
                  else onChange(nextVal);
                  setCustomInput("");
                  setOpen(false);
                  triggerRef.current?.focus();
                }}
              >
                <input
                  type="text"
                  value={customInput}
                  onChange={(e) => setCustomInput(e.target.value)}
                  placeholder={customPlaceholder}
                  maxLength={customMaxLength}
                />
                <button type="submit" disabled={!customInput.trim()} title="确认添加">确定</button>
              </form>
            )}
            {onResetOptions && (
              <button
                type="button"
                className="apple-select-reset-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onResetOptions();
                }}
              >
                {resetLabel}
              </button>
            )}
          </div>,
          document.body
        )}
    </div>
  );
}

function AppleDatePicker({
  value,
  placeholder = "请选择日期",
  variant = "field",
  onChange,
}: {
  value: string;
  placeholder?: string;
  variant?: "field" | "compact";
  onChange: (val: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const parseDate = (s: string) => {
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec((s || "").trim());
    if (!m) return null;
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  };
  const now = new Date();
  const parsed = parseDate(value);
  const [viewYear, setViewYear] = useState(parsed ? parsed.getFullYear() : now.getFullYear());
  const [viewMonth, setViewMonth] = useState(parsed ? parsed.getMonth() : now.getMonth());
  const [menuPos, setMenuPos] = useState<{ left: number; top?: number; bottom?: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const fmt = (y: number, m: number, d: number) =>
    `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const w = 286;
    const estH = 310;
    const left = Math.max(8, Math.min(window.innerWidth - w - 8, rect.left));
    if (rect.bottom + estH + 8 > window.innerHeight && rect.top > estH + 8) {
      setMenuPos({ left, bottom: window.innerHeight - rect.top + 6 });
    } else {
      setMenuPos({ left, top: rect.bottom + 6 });
    }
  };

  useEffect(() => {
    if (!open) return;
    const p = parseDate(value);
    if (p) {
      setViewYear(p.getFullYear());
      setViewMonth(p.getMonth());
    }
    updatePosition();
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, value]);

  const firstDay = new Date(viewYear, viewMonth, 1);
  const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();
  const cells: Array<{ y: number; m: number; d: number; outside: boolean }> = [];
  for (let i = startOffset - 1; i >= 0; i--) {
    const pm = viewMonth === 0 ? 11 : viewMonth - 1;
    const py = viewMonth === 0 ? viewYear - 1 : viewYear;
    cells.push({ y: py, m: pm, d: prevMonthDays - i, outside: true });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ y: viewYear, m: viewMonth, d, outside: false });
  }
  let nextD = 1;
  while (cells.length < 42) {
    const nm = viewMonth === 11 ? 0 : viewMonth + 1;
    const ny = viewMonth === 11 ? viewYear + 1 : viewYear;
    cells.push({ y: ny, m: nm, d: nextD++, outside: true });
  }

  const todayStr = fmt(now.getFullYear(), now.getMonth(), now.getDate());

  const shiftMonth = (delta: number) => {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  return (
    <div className={`apple-select-wrap is-${variant} ${value ? "has-clear" : ""}`}>
      <button
        ref={triggerRef}
        type="button"
        className={`apple-select-trigger is-${variant} ${!value ? "is-placeholder" : ""} ${open ? "is-open" : ""}`}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
      >
        <span className="apple-select-value">{value || placeholder}</span>
        <CaretDown className="apple-select-caret" size={12} weight="bold" />
      </button>
      {value && (
        <button
          type="button"
          className="apple-select-clear"
          title="清空日期"
          tabIndex={-1}
          onClick={(e) => {
            e.stopPropagation();
            onChange("");
            setOpen(false);
          }}
        >
          <X size={10} weight="bold" />
        </button>
      )}
      {open &&
        menuPos &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            className="apple-date-menu"
            style={{
              left: `${menuPos.left}px`,
              top: menuPos.top !== undefined ? `${menuPos.top}px` : undefined,
              bottom: menuPos.bottom !== undefined ? `${menuPos.bottom}px` : undefined,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="apple-date-header">
              <div className="apple-date-nav">
                <button type="button" onClick={() => setViewYear((y) => y - 1)} title="上一年">«</button>
                <button type="button" onClick={() => shiftMonth(-1)} title="上个月">‹</button>
              </div>
              <strong>{viewYear}年 {viewMonth + 1}月</strong>
              <div className="apple-date-nav">
                <button type="button" onClick={() => shiftMonth(1)} title="下个月">›</button>
                <button type="button" onClick={() => setViewYear((y) => y + 1)} title="下一年">»</button>
              </div>
            </div>
            <div className="apple-date-weekdays">
              {["一", "二", "三", "四", "五", "六", "日"].map((w) => (
                <span key={w}>{w}</span>
              ))}
            </div>
            <div className="apple-date-grid">
              {cells.map((c, idx) => {
                const dateStr = fmt(c.y, c.m, c.d);
                const isToday = dateStr === todayStr;
                const isSelected = dateStr === value;
                return (
                  <button
                    key={idx}
                    type="button"
                    className={`apple-date-cell ${c.outside ? "is-outside" : ""} ${isToday ? "is-today" : ""} ${isSelected ? "is-selected" : ""}`}
                    onClick={() => {
                      onChange(dateStr);
                      setOpen(false);
                    }}
                  >
                    {c.d}
                  </button>
                );
              })}
            </div>
            <div className="apple-date-footer">
              <button
                type="button"
                onClick={() => {
                  onChange(todayStr);
                  setOpen(false);
                }}
              >
                今天
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

function AppleTimePicker({
  value,
  placeholder = "请选择时间",
  variant = "field",
  onChange,
}: {
  value: string;
  placeholder?: string;
  variant?: "field" | "compact";
  onChange: (val: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const parseTime = (s: string) => {
    const m = /^(\d{1,2}):(\d{1,2})$/.exec((s || "").trim());
    if (!m) return { h: "09", m: "00" };
    return {
      h: String(Math.min(23, Math.max(0, Number(m[1])))).padStart(2, "0"),
      m: String(Math.min(59, Math.max(0, Number(m[2])))).padStart(2, "0"),
    };
  };
  const init = parseTime(value);
  const [selH, setSelH] = useState(init.h);
  const [selM, setSelM] = useState(init.m);
  const [menuPos, setMenuPos] = useState<{ left: number; top?: number; bottom?: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const w = 168;
    const estH = 290;
    const left = Math.max(8, Math.min(window.innerWidth - w - 8, rect.left));
    if (rect.bottom + estH + 8 > window.innerHeight && rect.top > estH + 8) {
      setMenuPos({ left, bottom: window.innerHeight - rect.top + 6 });
    } else {
      setMenuPos({ left, top: rect.bottom + 6 });
    }
  };

  useEffect(() => {
    if (!open) return;
    const p = parseTime(value);
    setSelH(p.h);
    setSelM(p.m);
    updatePosition();
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, value]);

  const hours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
  const minutes = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"));

  return (
    <div className={`apple-select-wrap is-${variant} ${value ? "has-clear" : ""}`}>
      <button
        ref={triggerRef}
        type="button"
        className={`apple-select-trigger is-${variant} ${!value ? "is-placeholder" : ""} ${open ? "is-open" : ""}`}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
      >
        <span className="apple-select-value">{value || placeholder}</span>
        <CaretDown className="apple-select-caret" size={12} weight="bold" />
      </button>
      {value && (
        <button
          type="button"
          className="apple-select-clear"
          title="清空时间"
          tabIndex={-1}
          onClick={(e) => {
            e.stopPropagation();
            onChange("");
            setOpen(false);
          }}
        >
          <X size={10} weight="bold" />
        </button>
      )}
      {open &&
        menuPos &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            className="apple-time-menu"
            style={{
              left: `${menuPos.left}px`,
              top: menuPos.top !== undefined ? `${menuPos.top}px` : undefined,
              bottom: menuPos.bottom !== undefined ? `${menuPos.bottom}px` : undefined,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="apple-time-cols">
              <div className="apple-time-col">
                {hours.map((h) => (
                  <button
                    key={h}
                    type="button"
                    className={selH === h ? "is-selected" : ""}
                    onClick={() => {
                      setSelH(h);
                      onChange(`${h}:${selM}`);
                    }}
                  >
                    {h}
                  </button>
                ))}
              </div>
              <div className="apple-time-col">
                {minutes.map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={selM === m ? "is-selected" : ""}
                    onClick={() => {
                      setSelM(m);
                      onChange(`${selH}:${m}`);
                    }}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
            <div className="apple-time-footer">
              <button
                type="button"
                className="apple-time-now-btn"
                onClick={() => {
                  const d = new Date();
                  const hh = String(d.getHours()).padStart(2, "0");
                  const mm = String(d.getMinutes()).padStart(2, "0");
                  setSelH(hh);
                  setSelM(mm);
                  onChange(`${hh}:${mm}`);
                  setOpen(false);
                }}
              >
                此刻
              </button>
              <button
                type="button"
                className="apple-time-ok-btn"
                onClick={() => {
                  onChange(`${selH}:${selM}`);
                  setOpen(false);
                }}
              >
                确定
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

function InlineCoverField({
  value,
  placeholder,
  editable,
  multiline,
  className = "",
  onChange,
}: {
  value: string;
  placeholder?: string;
  editable?: boolean;
  multiline?: boolean;
  className?: string;
  onChange?: (val: string) => void;
}) {
  const [editing, setEditing] = useState(false);

  if (!editable) {
    return <>{value || placeholder || ""}</>;
  }

  if (editing) {
    if (multiline) {
      return (
        <textarea
          autoFocus
          rows={2}
          className={`cover-inline-input cover-inline-textarea ${className}`}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange?.(e.target.value)}
          onBlur={() => setEditing(false)}
          onClick={(e) => e.stopPropagation()}
        />
      );
    }
    return (
      <input
        autoFocus
        type="text"
        className={`cover-inline-input ${className}`}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange?.(e.target.value)}
        onBlur={() => setEditing(false)}
        onKeyDown={(e) => {
          if (e.key === "Enter") setEditing(false);
        }}
        onClick={(e) => e.stopPropagation()}
      />
    );
  }

  return (
    <span
      className={`cover-inline-editable ${!value ? "is-placeholder" : ""} ${className}`}
      onClick={(e) => {
        e.stopPropagation();
        setEditing(true);
      }}
      title="点击直接修改文字"
    >
      {value || placeholder || "点击输入"}
    </span>
  );
}

function applySmartCoverFit(img: HTMLImageElement | null) {
  if (!img || !img.naturalWidth || !img.naturalHeight) return;
  const ratio = img.naturalHeight / img.naturalWidth;
  // Only apply portrait-fit on very tall/vertical photos inside tall containers; never squish wide hero banners
  const isPortraitOrSquare = ratio >= 1.15;
  img.classList.toggle("is-portrait-fit", isPortraitOrSquare);

  let isWhiteCutout = false;
  try {
    const size = 24;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (ctx) {
      ctx.drawImage(img, 0, 0, size, size);
      const pts: [number, number][] = [
        [1, 1],
        [size - 2, 1],
        [1, size - 2],
        [size - 2, size - 2],
      ];
      let whiteCorners = 0;
      for (const [x, y] of pts) {
        const d = ctx.getImageData(x, y, 1, 1).data;
        if (d[3] >= 240 && d[0] >= 240 && d[1] >= 240 && d[2] >= 240) {
          whiteCorners += 1;
        }
      }
      isWhiteCutout = whiteCorners >= 3;
    }
  } catch {
    isWhiteCutout = false;
  }
  img.classList.toggle("is-cutout-fit", isWhiteCutout);
  img.parentElement?.classList.toggle("has-cutout", isWhiteCutout);
}

function CoverView({
  project,
  cover,
  editable = false,
  onChange,
  onUploadImage,
  onUploadLogo,
  onDropLogoFile,
  shotsForPicker,
}: {
  project: Project;
  cover?: ProjectCover;
  editable?: boolean;
  onChange?: (patch: Partial<ProjectCover>) => void;
  onUploadImage?: () => void;
  onUploadLogo?: () => void;
  onDropLogoFile?: (file: File) => void;
  shotsForPicker?: Shot[];
}) {
  const [showShotPicker, setShowShotPicker] = useState(false);
  const [heroDragOver, setHeroDragOver] = useState(false);
  const [logoDragOver, setLogoDragOver] = useState(false);
  const logoScale = cover?.logoScale ?? 1;
  const renderInteractiveLogo = (baseH: number) => {
    const node = <BrandLogoDisplay logo={client} logoImage={cover?.brandLogoImage} height={baseH} scale={logoScale} />;
    if (!editable) return node;
    return (
      <button
        type="button"
        className={`cover-logo-slot ${logoDragOver ? "is-drag-over" : ""}`}
        title={cover?.brandLogoImage ? "点击或拖入图片更换 LOGO" : "点击或拖入图片上传 LOGO"}
        onClick={(e) => {
          e.stopPropagation();
          onUploadLogo?.();
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (!logoDragOver) setLogoDragOver(true);
        }}
        onDragLeave={(e) => {
          e.stopPropagation();
          setLogoDragOver(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setLogoDragOver(false);
          const f = e.dataTransfer?.files?.[0];
          if (f && f.type.startsWith("image/")) onDropLogoFile?.(f);
        }}
      >
        {node}
        <span className="cover-logo-slot-hint">{cover?.brandLogoImage ? "更换 LOGO" : "上传 LOGO"}</span>
      </button>
    );
  };
  const rawTemplate = cover?.template || "commercial";
  const t = rawTemplate === "cinematic" ? "typographic" : rawTemplate;
  const title = cover?.title ?? project.name ?? "未命名脚本";
  const subtitle = cover?.subtitle ?? "短视频与广告创意脚本 · 分镜故事板";
  const description = cover?.description ?? "";
  const client = cover?.client ?? project.client ?? "ulefone";
  const director = cover?.director ?? "王文志";
  const dop = (cover?.dop ?? "").trim();
  const hasDop = Boolean(dop && dop !== "待定");
  const producer = cover?.producer ?? "MediaStory Studio";
  const date = formatCoverDate(cover?.date, project.dueDate, project.createdAt);
  const version = cover?.version ?? "V1.0";
  const heroImage = cover?.heroImage || (project.shots.find((s) => s.image)?.image || fallbackImages[0]);
  const format = project.format || "16:9";
  const totalSec = project.shots.reduce((sum, s) => sum + Number(s.duration || 0), 0);

  const renderInteractiveHero = (wrapClass: string) => (
    <div
      className={`${wrapClass} ${editable ? "cover-hero-editable" : ""} ${heroDragOver ? "is-drag-over" : ""}`}
      onClick={() => {
        if (editable && !showShotPicker) onUploadImage?.();
      }}
      onDragEnter={(e) => {
        if (editable && e.dataTransfer?.types?.includes("Files")) {
          e.preventDefault();
          setHeroDragOver(true);
        }
      }}
      onDragOver={(e) => {
        if (editable && e.dataTransfer?.types?.includes("Files")) {
          e.preventDefault();
        }
      }}
      onDragLeave={() => setHeroDragOver(false)}
      onDrop={() => setHeroDragOver(false)}
    >
      <img
        src={thumbSrc(heroImage, 900)}
        alt=""
        decoding="async"
        ref={(el) => {
          if (el?.complete && el.naturalWidth > 0) applySmartCoverFit(el);
        }}
        onLoad={(e) => applySmartCoverFit(e.currentTarget)}
      />
      {editable && (
        <div className="cover-hero-overlay" onClick={(e) => e.stopPropagation()}>
          <button type="button" className="cover-hero-action-btn" onClick={() => onUploadImage?.()}>
            <UploadSimple weight="bold" /> 替换图片
          </button>
          {shotsForPicker && shotsForPicker.length > 0 && (
            <button
              type="button"
              className="cover-hero-action-btn secondary"
              onClick={() => setShowShotPicker((v) => !v)}
            >
              <ImageSquare weight="bold" /> 从分镜选图
            </button>
          )}
        </div>
      )}
      {editable && showShotPicker && shotsForPicker && (
        <div className="cover-hero-shot-popover" onClick={(e) => e.stopPropagation()}>
          <div className="cover-hero-shot-popover-head">
            <span>选择分镜画面</span>
            <button type="button" onClick={() => setShowShotPicker(false)}><X /></button>
          </div>
          <div className="cover-hero-shot-grid">
            {shotsForPicker.slice(0, 16).map((shot) => {
              const thumb = shot.image || fallbackImages[0];
              return (
                <button
                  key={shot.id}
                  type="button"
                  className={`shot-thumb ${heroImage === thumb ? "selected" : ""}`}
                  onClick={() => {
                    onChange?.({ heroImage: thumb });
                    setShowShotPicker(false);
                  }}
                >
                  <img src={thumbSrc(thumb, 360)} alt={`镜 ${shot.no}`} loading="lazy" decoding="async" />
                  <span>镜 {shot.no}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );

  if (t === "typographic") {
    return (
      <div className="cover-card-view cover-type-centered">
        <div className="cover-type-centered-frame">
          <div className="cover-type-centered-top">
            {renderInteractiveLogo(22)}
            <span className="cover-type-kicker">
              STORYBOARD · <InlineCoverField value={version} placeholder="V1.0" editable={editable} onChange={(v) => onChange?.({ version: v })} />
            </span>
          </div>
          <div className="cover-type-centered-body">
            <span className="cover-type-eyebrow">CREATIVE SCRIPT &amp; SHOT LIST</span>
            <h1 className="cover-type-centered-title">
              <InlineCoverField value={title} placeholder="输入项目主标题" editable={editable} onChange={(v) => onChange?.({ title: v })} />
            </h1>
            <div className="cover-type-rule" />
            <p className="cover-type-centered-sub">
              <InlineCoverField value={subtitle} placeholder="输入副标题 / 创意标语" editable={editable} onChange={(v) => onChange?.({ subtitle: v })} />
            </p>
            {(description || editable) && (
              <p className="cover-type-centered-desc">
                <InlineCoverField value={description} placeholder="点击添加项目简介或创意阐述（选填）" editable={editable} multiline onChange={(v) => onChange?.({ description: v })} />
              </p>
            )}
          </div>
          <div className="cover-type-centered-footer">
            <span>导演 <b><InlineCoverField value={director} placeholder="导演" editable={editable} onChange={(v) => onChange?.({ director: v })} /></b></span>
            {(editable || hasDop) && (
              <span>摄影 <b><InlineCoverField value={hasDop ? dop : ""} placeholder="摄影指导（选填）" editable={editable} onChange={(v) => onChange?.({ dop: v })} /></b></span>
            )}
            <span>制片 <b><InlineCoverField value={producer} placeholder="制作团队" editable={editable} onChange={(v) => onChange?.({ producer: v })} /></b></span>
            <span>规格 <b>{format} · {project.shots.length}镜 · {totalSec}秒</b></span>
            <span>日期 <b><InlineCoverField value={date} placeholder="日期" editable={editable} onChange={(v) => onChange?.({ date: v })} /></b></span>
          </div>
        </div>
      </div>
    );
  }

  if (t === "classic") {
    return (
      <div className="cover-card-view cover-type-classic">
        <div className="cover-clas-header">
          {renderInteractiveLogo(24)}
          <span className="cover-type-kicker">
            STORYBOARD SCRIPT · <InlineCoverField value={version} placeholder="V1.0" editable={editable} onChange={(v) => onChange?.({ version: v })} />
          </span>
        </div>
        <div className="cover-type-classic-body">
          <div className="cover-type-classic-accent" />
          <h1 className="cover-type-classic-title">
            <InlineCoverField value={title} placeholder="输入项目名称" editable={editable} onChange={(v) => onChange?.({ title: v })} />
          </h1>
          <p className="cover-type-classic-sub">
            <InlineCoverField value={subtitle} placeholder="输入副标题" editable={editable} onChange={(v) => onChange?.({ subtitle: v })} />
          </p>
          {(description || editable) && (
            <p className="cover-type-classic-desc">
              <InlineCoverField value={description} placeholder="点击添加创意阐述（选填）" editable={editable} multiline onChange={(v) => onChange?.({ description: v })} />
            </p>
          )}
        </div>
        <div className="cover-comm-footer">
          <div className="cover-comm-item">
            <label>客户 / 品牌</label>
            <span><InlineCoverField value={client} placeholder="客户/品牌" editable={editable} onChange={(v) => onChange?.({ client: v })} /></span>
          </div>
          <div className="cover-comm-item">
            <label>导演</label>
            <span><InlineCoverField value={director} placeholder="导演" editable={editable} onChange={(v) => onChange?.({ director: v })} /></span>
          </div>
          {(editable || hasDop) && (
            <div className="cover-comm-item">
              <label>摄影指导</label>
              <span><InlineCoverField value={hasDop ? dop : ""} placeholder="选填" editable={editable} onChange={(v) => onChange?.({ dop: v })} /></span>
            </div>
          )}
          <div className="cover-comm-item">
            <label>规格与日期</label>
            <span>{format} · {project.shots.length}镜 · <InlineCoverField value={date} placeholder="日期" editable={editable} onChange={(v) => onChange?.({ date: v })} /></span>
          </div>
        </div>
      </div>
    );
  }

  if (t === "editorial") {
    return (
      <div className="cover-card-view cover-view-editorial">
        {renderInteractiveHero("cover-edit-left")}
        <div className="cover-edit-right">
          <div className="cover-edit-top">
            <span className="cover-edit-tag">STORYBOARD</span>
            {renderInteractiveLogo(22)}
          </div>
          <div className="cover-edit-body">
            <div className="cover-edit-accent" />
            <h1 className="cover-edit-title">
              <InlineCoverField value={title} placeholder="输入项目主标题" editable={editable} onChange={(v) => onChange?.({ title: v })} />
            </h1>
            <p className="cover-edit-subtitle">
              <InlineCoverField value={subtitle} placeholder="输入副标题 / 创意标语" editable={editable} onChange={(v) => onChange?.({ subtitle: v })} />
            </p>
            {(description || editable) && (
              <p className="cover-edit-desc">
                <InlineCoverField value={description} placeholder="点击添加项目简介或创意阐述（选填）" editable={editable} multiline onChange={(v) => onChange?.({ description: v })} />
              </p>
            )}
            <div className="cover-edit-specs">
              <span>{format}</span>
              <span>{project.shots.length} 镜</span>
              <span>{totalSec} 秒</span>
            </div>
          </div>
          <div className="cover-edit-meta">
            <div className="cover-edit-meta-item">
              <label>导演</label>
              <span><InlineCoverField value={director} placeholder="导演" editable={editable} onChange={(v) => onChange?.({ director: v })} /></span>
            </div>
            {(editable || hasDop) && (
              <div className="cover-edit-meta-item">
                <label>摄影指导</label>
                <span><InlineCoverField value={hasDop ? dop : ""} placeholder="选填" editable={editable} onChange={(v) => onChange?.({ dop: v })} /></span>
              </div>
            )}
            <div className="cover-edit-meta-item">
              <label>品牌</label>
              <span><InlineCoverField value={client} placeholder="品牌" editable={editable} onChange={(v) => onChange?.({ client: v })} /></span>
            </div>
            <div className="cover-edit-meta-item cover-meta-date">
              <label>日期与版本</label>
              <span className="cover-meta-nowrap">
                <InlineCoverField value={date} placeholder="日期" editable={editable} onChange={(v) => onChange?.({ date: v })} />
                {" · "}
                <InlineCoverField value={version} placeholder="V1.0" editable={editable} onChange={(v) => onChange?.({ version: v })} />
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Default: Commercial (商业广告图文)
  return (
    <div className="cover-card-view cover-view-commercial">
      <div className="cover-comm-top">
        {renderInteractiveLogo(24)}
        <span className="cover-comm-badge">TVC / COMMERCIAL STORYBOARD</span>
      </div>
      {renderInteractiveHero("cover-comm-hero-wrap")}
      <div className="cover-comm-titles">
        <h1 className="cover-comm-title">
          <InlineCoverField value={title} placeholder="输入项目主标题" editable={editable} onChange={(v) => onChange?.({ title: v })} />
        </h1>
        <p className="cover-comm-subtitle">
          <InlineCoverField value={subtitle} placeholder="输入副标题 / 创意标语" editable={editable} onChange={(v) => onChange?.({ subtitle: v })} />
        </p>
        {(description || editable) && (
          <p className="cover-comm-desc">
            <InlineCoverField value={description} placeholder="点击添加项目简介或创意阐述（选填）" editable={editable} multiline onChange={(v) => onChange?.({ description: v })} />
          </p>
        )}
      </div>
      <div className="cover-comm-footer">
        <div className="cover-comm-item">
          <label>客户 / 品牌</label>
          <span><InlineCoverField value={client} placeholder="客户/品牌" editable={editable} onChange={(v) => onChange?.({ client: v })} /></span>
        </div>
        <div className="cover-comm-item">
          <label>导演</label>
          <span><InlineCoverField value={director} placeholder="导演" editable={editable} onChange={(v) => onChange?.({ director: v })} /></span>
        </div>
        {(editable || hasDop) && (
          <div className="cover-comm-item">
            <label>摄影指导</label>
            <span><InlineCoverField value={hasDop ? dop : ""} placeholder="选填" editable={editable} onChange={(v) => onChange?.({ dop: v })} /></span>
          </div>
        )}
        <div className="cover-comm-item cover-meta-date">
          <label>日期与版本</label>
          <span className="cover-meta-nowrap">
            <InlineCoverField value={date} placeholder="日期" editable={editable} onChange={(v) => onChange?.({ date: v })} />
            {" · "}
            <InlineCoverField value={version} placeholder="V1.0" editable={editable} onChange={(v) => onChange?.({ version: v })} />
          </span>
        </div>
      </div>
    </div>
  );
}

function StoryboardFolderVisual({ count }: { count: number }) {
  return (
    <div className="folder-visual-wrap">
      <svg
        width="140"
        height="98"
        viewBox="0 0 140 98"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ width: "140px", height: "98px", display: "block" }}
      >
        <defs>
          <linearGradient id="folderBackGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFBA18"/>
            <stop offset="100%" stopColor="#EAA000"/>
          </linearGradient>
          <linearGradient id="folderFrontGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFE075"/>
            <stop offset="100%" stopColor="#FFB814"/>
          </linearGradient>
          <filter id="fShadow" x="-10%" y="-10%" width="120%" height="130%">
            <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#D97706" floodOpacity="0.28"/>
          </filter>
          <filter id="pShadow" x="-10%" y="-10%" width="120%" height="120%">
            <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#000000" floodOpacity="0.08"/>
          </filter>
        </defs>

        <path d="M 6 16 C 6 10, 10 6, 17 6 L 44 6 C 49 6, 53 9, 56 13 L 61 19 L 122 19 C 128 19, 133 23, 133 30 L 133 84 C 133 90, 128 94, 122 94 L 17 94 C 10 94, 6 90, 6 84 Z" fill="url(#folderBackGrad)" />
        <rect x="14" y="14" width="112" height="68" rx="6" fill="#FFFFFF" filter="url(#pShadow)" stroke="#F1F5F9" strokeWidth="1"/>
        <rect x="6" y="30" width="128" height="64" rx="10" fill="url(#folderFrontGrad)" filter="url(#fShadow)" />
        <rect x="16" y="40" width="108" height="44" rx="6" fill="#FFFFFF" fillOpacity="0.88" />
      </svg>
      {count > 0 && <span className="folder-count-pill">{count}</span>}
    </div>
  );
}

function formatProjectDate(isoStr?: string) {
  if (!isoStr) return "刚刚";
  try {
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return "刚刚";
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    const h = String(d.getHours()).padStart(2, "0");
    const min = String(d.getMinutes()).padStart(2, "0");
    return `创建 ${m}-${day} ${h}:${min}`;
  } catch {
    return "刚刚";
  }
}

function formatCoverDate(rawDate?: string, fallbackDue?: string, fallbackIso?: string) {
  const clean = (rawDate || "").trim();
  const legacyMatch = clean.match(/^(\d{2}-\d{2})\s+\d{2}:\d{2}$/);
  if (legacyMatch) {
    const d = fallbackIso ? new Date(fallbackIso) : null;
    const baseYear = d && !isNaN(d.getTime()) ? d.getFullYear() : new Date().getFullYear();
    return `${baseYear}-${legacyMatch[1]}`;
  }
  if (clean) return clean;
  if (fallbackDue && /^\d{4}[-/]\d{2}[-/]\d{2}$/.test(fallbackDue.trim())) return fallbackDue.trim();
  if (fallbackIso) {
    const d = new Date(fallbackIso);
    if (!isNaN(d.getTime())) {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      return `${y}-${m}-${day}`;
    }
  }
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export const standard7Columns: ColumnSetting[] = [
  { key: "image", label: "画面", width: 320, visible: true },
  { key: "shotSize", label: "景别", width: 80, visible: true },
  { key: "duration", label: "时长 (秒)", width: 85, visible: true },
  { key: "content", label: "内容", width: 320, visible: true },
  { key: "note", label: "备注", width: 190, visible: true },
  { key: "sellingPoint", label: "卖点", width: 150, visible: true },
];

export const movie8Columns: ColumnSetting[] = [
  { key: "image", label: "画面", width: 320, visible: true },
  { key: "shotSize", label: "景别", width: 80, visible: true },
  { key: "duration", label: "时长 (秒)", width: 85, visible: true },
  { key: "content", label: "内容", width: 300, visible: true },
  { key: "note", label: "备注", width: 180, visible: true },
  { key: "sellingPoint", label: "卖点", width: 140, visible: true },
  { key: "props", label: "道具", width: 140, visible: true },
];

export const minimal4Columns: ColumnSetting[] = [
  { key: "image", label: "画面", width: 320, visible: true },
  { key: "duration", label: "时长 (秒)", width: 90, visible: true },
  { key: "content", label: "内容", width: 380, visible: true },
  { key: "note", label: "备注", width: 200, visible: true },
];

export const builtinTemplates: ColumnTemplate[] = [
  {
    id: "builtin-xie",
    name: "谢老师",
    columns: [
      { key: "image", label: "画面", width: 320, visible: true },
      { key: "shotSize", label: "景别", width: 80, visible: true },
      { key: "reference", label: "参考", width: 140, visible: true },
      { key: "duration", label: "时长 (秒)", width: 85, visible: true },
      { key: "content", label: "内容", width: 320, visible: true },
      { key: "note", label: "备注", width: 180, visible: true },
    ],
  },
  {
    id: "builtin-simple",
    name: "简洁",
    columns: [
      { key: "image", label: "画面", width: 320, visible: true },
      { key: "shotSize", label: "景别", width: 90, visible: true },
      { key: "duration", label: "时长 (秒)", width: 90, visible: true },
      { key: "content", label: "内容", width: 340, visible: true },
      { key: "note", label: "备注", width: 200, visible: true },
    ],
  },
  {
    id: "builtin-visual",
    name: "画面",
    columns: [
      { key: "image", label: "画面", width: 320, visible: true },
      { key: "reference", label: "参考", width: 140, visible: true },
      { key: "content", label: "内容", width: 320, visible: true },
      { key: "note", label: "备注", width: 180, visible: true },
      { key: "duration", label: "时长 (秒)", width: 85, visible: true },
      { key: "sound", label: "声音", width: 160, visible: true },
    ],
  },
];

export const presetCatalogColumns: ColumnSetting[] = [
  { key: "image", label: "画面", width: 320, visible: true },
  { key: "shotSize", label: "景别", width: 96, visible: true },
  { key: "reference", label: "参考", width: 150, visible: false },
  { key: "duration", label: "时长 (秒)", width: 112, visible: true },
  { key: "content", label: "内容", width: 320, visible: true },
  { key: "note", label: "备注", width: 190, visible: true },
  { key: "scene", label: "场景预期", width: 140, visible: false },
  { key: "sound", label: "声音", width: 160, visible: false },
  { key: "cameraAngle", label: "摄影机角度", width: 130, visible: false },
  { key: "movement", label: "运镜", width: 120, visible: false },
  { key: "cameraGear", label: "摄影机装备", width: 140, visible: false },
  { key: "focalLength", label: "镜头焦段", width: 120, visible: false },
  { key: "subtitle", label: "字幕", width: 180, visible: false },
  { key: "sfx", label: "音效", width: 150, visible: false },
  { key: "sellingPoint", label: "卖点", width: 150, visible: false },
  { key: "props", label: "道具", width: 140, visible: false },
];

const defaultColumns: ColumnSetting[] = presetCatalogColumns;

function normalizeColumns(cols?: ColumnSetting[]): ColumnSetting[] {
  if (!cols?.length) return defaultColumns.map((c) => ({ ...c }));
  const normalized = cols.map((c) => (c.key === "image" && (c.width || 0) < 220 ? { ...c, width: 240 } : c));
  const existingKeys = new Set(normalized.map((c) => c.key));
  const missing = presetCatalogColumns
    .filter((c) => !existingKeys.has(c.key))
    .map((c) => ({ ...c, visible: false }));
  return [...normalized, ...missing];
}

const blankImage = "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="100%" height="100%" fill="#f0f2f3"/><text x="50%" y="50%" text-anchor="middle" dominant-baseline="middle" fill="#a8adb0" font-family="sans-serif" font-size="28">未添加图片</text></svg>`,
);

function uid(prefix = "id") {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function chunk<T>(items: T[], size: number) {
  return Array.from({ length: Math.max(1, Math.ceil(items.length / size)) }, (_, index) =>
    items.slice(index * size, index * size + size),
  );
}


function CoverSettingsModal({
  project,
  onSave,
  onSaveAndExport,
  onOpenExportLogo,
  onClose,
}: {
  project: Project;
  onSave: (cover: ProjectCover) => void;
  onSaveAndExport?: (cover: ProjectCover) => void;
  onOpenExportLogo?: () => void;
  onClose: () => void;
}) {
  const buildDefaultCover = (): ProjectCover => ({
    enabled: true,
    template: "commercial",
    title: project.name,
    subtitle: "商业广告与短视频创意分镜脚本",
    description: "",
    client: project.client || "ulefone",
    director: "王文志",
    dop: "待定",
    producer: "MediaStory Studio",
    date: formatCoverDate(undefined, project.dueDate, project.createdAt),
    version: "V1.0",
    heroImage: project.shots.find((s) => s.image)?.image || fallbackImages[0],
  });

  const rawCurrent = project.cover ? { ...buildDefaultCover(), ...project.cover } : buildDefaultCover();
  const current: ProjectCover = {
    ...rawCurrent,
    template: rawCurrent.template === "cinematic" ? "typographic" : rawCurrent.template,
  };
  const [coverData, setCoverData] = useState<ProjectCover>({ ...current, enabled: current.enabled ?? true });
  const [showSidebarShotPicker, setShowSidebarShotPicker] = useState(false);
  const coverImageInputRef = useRef<HTMLInputElement>(null);
  const brandLogoInputRef = useRef<HTMLInputElement>(null);

  const templates: { key: CoverTemplateType; name: string; tag: string; hasImg: boolean }[] = [
    { key: "commercial", name: "商业广告", tag: "带图", hasImg: true },
    { key: "editorial", name: "现代画报", tag: "带图", hasImg: true },
    { key: "typographic", name: "居中纯字", tag: "纯字", hasImg: false },
    { key: "classic", name: "制片档案", tag: "纯字", hasImg: false },
  ];
  const isImageTemplate = coverData.template === "commercial" || coverData.template === "editorial";
  const shotsWithImages = project.shots.filter((s) => s.image);

  const handleCoverImageFile = (file: File) => {
    if (!file.type.startsWith("image/") || file.size > 15_000_000) return;
    void compressImageFile(file, { maxDim: 1600, quality: 0.86, bypassBytes: 150_000 }).then((url) => {
      setCoverData((p) => ({ ...p, heroImage: url }));
    });
  };

  const handleBrandLogoFile = (file: File) => {
    if (!file.type.startsWith("image/") || file.size > 6_000_000) return;
    void compressImageFile(file, { maxDim: 640, quality: 0.9, preserveAlphaPng: true, bypassBytes: 40_000 }).then((url) => {
      setCoverData((p) => ({ ...p, brandLogoImage: url }));
    });
  };

  return (
    <div
      className="modal-backdrop"
      onClick={onClose}
      onPaste={(e) => {
        const target = e.target as HTMLElement | null;
        if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
        const item = [...(e.clipboardData?.items || [])].find((it) => it.type.startsWith("image/"));
        const file = item?.getAsFile();
        if (file) {
          e.preventDefault();
          handleCoverImageFile(file);
        }
      }}
    >
      <div className="cover-modal-dialog cover-studio-dialog" onClick={(e) => e.stopPropagation()}>
        <header className="cover-studio-header">
          <div className="cover-studio-title-group">
            <h2>
              <FilmSlate size={19} weight="regular" className="cover-studio-icon" />
              <span>脚本封面</span>
            </h2>
            <label className="cover-header-switch-wrap">
              <span className="cover-switch">
                <input
                  type="checkbox"
                  checked={coverData.enabled}
                  onChange={(e) => setCoverData((p) => ({ ...p, enabled: e.target.checked }))}
                />
                <span className="cover-switch-slider" />
              </span>
              <span>{coverData.enabled ? "已启用（导出第 1 页）" : "未启用"}</span>
            </label>
          </div>
          <button type="button" className="close-btn" onClick={onClose} title="关闭" aria-label="关闭"><X size={18} /></button>
        </header>

        <div className="cover-studio-body">
          <aside className="cover-studio-sidebar">
            <section className="cover-studio-sec">
              <h3>版式模板</h3>
              <div className="cover-tpl-grid">
                {templates.map((tpl) => {
                  const active = coverData.template === tpl.key;
                  return (
                    <button
                      key={tpl.key}
                      type="button"
                      className={`cover-tpl-card ${active ? "active" : ""}`}
                      onClick={() => setCoverData((p) => ({ ...p, template: tpl.key }))}
                    >
                      <span className={`cover-tpl-mini is-${tpl.key}`} aria-hidden="true">
                        <i className="m-a" />
                        <i className="m-b" />
                        <i className="m-c" />
                      </span>
                      <span className="cover-tpl-meta">
                        <strong>{tpl.name}</strong>
                        <em>{tpl.tag}</em>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="cover-studio-sec">
              <h3>封面文字</h3>
              <div className="cover-studio-fields">
                <label className="cover-studio-field">
                  <span>主标题</span>
                  <input
                    value={coverData.title || ""}
                    placeholder={project.name}
                    onChange={(e) => setCoverData((p) => ({ ...p, title: e.target.value }))}
                  />
                </label>
                <label className="cover-studio-field">
                  <span>副标题</span>
                  <input
                    value={coverData.subtitle || ""}
                    placeholder="商业广告与短视频创意分镜脚本"
                    onChange={(e) => setCoverData((p) => ({ ...p, subtitle: e.target.value }))}
                  />
                </label>
                <div className="cover-studio-2col">
                  <label className="cover-studio-field">
                    <span>导演</span>
                    <input
                      value={coverData.director || ""}
                      placeholder="王文志"
                      onChange={(e) => setCoverData((p) => ({ ...p, director: e.target.value }))}
                    />
                  </label>
                  <label className="cover-studio-field">
                    <span>版本</span>
                    <input
                      value={coverData.version || ""}
                      placeholder="V1.0"
                      onChange={(e) => setCoverData((p) => ({ ...p, version: e.target.value }))}
                    />
                  </label>
                </div>
                <label className="cover-studio-field">
                  <span>日期</span>
                  <input
                    value={coverData.date || ""}
                    placeholder="2026-12-29"
                    onChange={(e) => setCoverData((p) => ({ ...p, date: e.target.value }))}
                  />
                </label>
              </div>
            </section>

            {isImageTemplate && (
              <section className="cover-studio-sec">
                <h3>封面主图</h3>
                <div className="cover-studio-hero-box">
                  <button
                    type="button"
                    className="cover-studio-hero-thumb"
                    onClick={() => coverImageInputRef.current?.click()}
                    title="点击替换主图"
                  >
                    {coverData.heroImage ? (
                      <img src={thumbSrc(coverData.heroImage, 400)} alt="封面主图" />
                    ) : (
                      <span><Plus size={18} /></span>
                    )}
                  </button>
                  <div className="cover-studio-hero-btns">
                    <button type="button" className="cover-studio-mini-btn" onClick={() => coverImageInputRef.current?.click()}>
                      <UploadSimple size={14} /> 上传图片
                    </button>
                    {shotsWithImages.length > 0 && (
                      <button
                        type="button"
                        className={`cover-studio-mini-btn ${showSidebarShotPicker ? "active" : ""}`}
                        onClick={() => setShowSidebarShotPicker((v) => !v)}
                      >
                        <ImageSquare size={14} /> 从分镜选
                      </button>
                    )}
                  </div>
                </div>
                {showSidebarShotPicker && shotsWithImages.length > 0 && (
                  <div className="cover-studio-shot-strip">
                    {shotsWithImages.slice(0, 12).map((shot) => (
                      <button
                        key={shot.id}
                        type="button"
                        className={`cover-studio-shot-item ${coverData.heroImage === shot.image ? "active" : ""}`}
                        onClick={() => setCoverData((p) => ({ ...p, heroImage: shot.image }))}
                        title={`使用镜 ${shot.no} 画面`}
                      >
                        <img src={thumbSrc(shot.image!, 200)} alt={`镜 ${shot.no}`} />
                        <span>{shot.no}</span>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            )}

            <section className="cover-studio-sec is-last">
              <h3>品牌 LOGO</h3>
              <div className="cover-brand-readonly cover-studio-brand-row">
                <span className="cover-brand-readonly-preview">
                  <BrandLogoDisplay logo={coverData.client || "ulefone"} logoImage={coverData.brandLogoImage} height={15} scale={1} />
                </span>
                {onOpenExportLogo && (
                  <button
                    type="button"
                    className="cover-brand-goto-export"
                    onClick={() => {
                      onSave(coverData);
                      onOpenExportLogo();
                    }}
                  >
                    去导出页编辑 →
                  </button>
                )}
              </div>
              <input
                ref={brandLogoInputRef}
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleBrandLogoFile(file);
                  e.target.value = "";
                }}
              />
            </section>
          </aside>

          <div className="cover-studio-stage">
            <input
              ref={coverImageInputRef}
              type="file"
              accept="image/*"
              style={{ display: "none" }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleCoverImageFile(f);
                e.target.value = "";
              }}
            />
            <div
              className={`cover-simple-canvas cover-studio-canvas ${!coverData.enabled ? "is-dimmed" : ""}`}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                const f = e.dataTransfer?.files?.[0];
                if (f && f.type.startsWith("image/")) {
                  e.preventDefault();
                  handleCoverImageFile(f);
                }
              }}
            >
              <CoverView
                project={project}
                cover={coverData}
                editable={true}
                onChange={(patch) => setCoverData((p) => ({ ...p, ...patch }))}
                onUploadImage={() => coverImageInputRef.current?.click()}
                onUploadLogo={() => brandLogoInputRef.current?.click()}
                onDropLogoFile={handleBrandLogoFile}
                shotsForPicker={project.shots}
              />
            </div>
            <p className="cover-studio-stage-hint">画布支持直接点击文字修改，或拖入 / Ctrl+V 粘贴替换主图</p>
          </div>
        </div>

        <footer className="cover-studio-footer">
          <button
            type="button"
            className="cover-reset-btn"
            onClick={() => setCoverData(buildDefaultCover())}
            title="重置为项目默认封面信息"
          >
            恢复默认
          </button>
          <div className="cover-studio-footer-actions">
            <button type="button" className="pill-button" onClick={onClose}>
              取消
            </button>
            {onSaveAndExport && (
              <button
                type="button"
                className="pill-button"
                onClick={() => {
                  onSaveAndExport(coverData);
                  onClose();
                }}
              >
                <Export size={15} weight="regular" /> 保存并导出
              </button>
            )}
            <button
              type="button"
              className="yellow-btn"
              onClick={() => {
                onSave(coverData);
                onClose();
              }}
            >
              保存封面
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}

function ScreeningPlayerModal({
  project,
  imageFor,
  onClose,
}: {
  project: Project;
  imageFor: (shot: Shot) => string;
  onClose: () => void;
}) {
  const shots = project.shots;
  const [currentIndex, setCurrentIndex] = useState(0);
  const [playing, setPlaying] = useState(false); // Default: 手动放映
  const [speed, setSpeed] = useState<number>(1);
  const [loop, setLoop] = useState(true);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [showShotDrawer, setShowShotDrawer] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [isHoveringControls, setIsHoveringControls] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [shotElapsed, setShotElapsed] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const filmstripRef = useRef<HTMLDivElement>(null);
  const hideTimerRef = useRef<number | null>(null);
  const wheelLockRef = useRef<number>(0);

  const activeShot = shots[currentIndex];
  const aspectInfo = useMemo(() => parseAspectRatio(project.format), [project.format]);
  const imageFitCss = project.storyboardSettings?.imageFit === "适应" ? "contain" : "cover";
  const getShotDuration = (shot?: Shot) => Math.max(1, Number(shot?.duration || 0) || 2);
  const activeDuration = getShotDuration(activeShot);

  const totalDurationSec = useMemo(
    () => shots.reduce((sum, s) => sum + getShotDuration(s), 0),
    [shots],
  );

  const elapsedBeforeCurrent = useMemo(
    () => shots.slice(0, currentIndex).reduce((sum, s) => sum + getShotDuration(s), 0),
    [shots, currentIndex],
  );

  const totalElapsed = Math.min(totalDurationSec, elapsedBeforeCurrent + shotElapsed);

  const formatTime = (sec: number) => {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  };

  const hideControlsImmediate = () => {
    if (hideTimerRef.current) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    setControlsVisible(false);
    setShowShotDrawer(false);
  };

  const wakeControls = () => {
    setControlsVisible(true);
    if (hideTimerRef.current) {
      window.clearTimeout(hideTimerRef.current);
    }
    if (!isHoveringControls && !showShotDrawer) {
      hideTimerRef.current = window.setTimeout(() => {
        setControlsVisible(false);
      }, 2400);
    }
  };

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  useEffect(() => {
    wakeControls();
    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    };
  }, [isHoveringControls, showShotDrawer]);

  const goToShot = (idx: number) => {
    if (!shots.length) return;
    const clamped = Math.max(0, Math.min(shots.length - 1, idx));
    setCurrentIndex(clamped);
    setShotElapsed(0);
  };

  const goNext = () => {
    if (!shots.length) return;
    if (currentIndex < shots.length - 1) {
      goToShot(currentIndex + 1);
    } else if (loop) {
      goToShot(0);
    } else {
      setPlaying(false);
      setShotElapsed(activeDuration);
    }
  };

  const goPrev = () => {
    if (!shots.length) return;
    if (currentIndex > 0) {
      goToShot(currentIndex - 1);
    } else if (loop) {
      goToShot(shots.length - 1);
    } else {
      setShotElapsed(0);
    }
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await containerRef.current?.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen restrictions
    }
  };

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  // Auto playback timer tick (only active in 自动放映 mode)
  useEffect(() => {
    if (!playing || !shots.length) return;
    const timer = window.setInterval(() => {
      setShotElapsed((prev) => {
        const next = prev + 0.05 * speed;
        if (next >= activeDuration) {
          if (currentIndex < shots.length - 1) {
            setCurrentIndex((i) => Math.min(shots.length - 1, i + 1));
            return 0;
          }
          if (loop) {
            setCurrentIndex(0);
            return 0;
          }
          setPlaying(false);
          return activeDuration;
        }
        return next;
      });
    }, 50);
    return () => window.clearInterval(timer);
  }, [playing, speed, activeDuration, currentIndex, shots.length, loop]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (showShotDrawer) {
          setShowShotDrawer(false);
        } else if (!document.fullscreenElement) {
          onClose();
        }
      } else if (e.key === " ") {
        e.preventDefault();
        setPlaying((p) => !p);
        hideControlsImmediate();
      } else if (e.key === "ArrowRight" || e.key === "ArrowDown" || e.key === "PageDown") {
        e.preventDefault();
        goNext();
        hideControlsImmediate();
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp" || e.key === "PageUp") {
        e.preventDefault();
        goPrev();
        hideControlsImmediate();
      } else if (e.key === "Home") {
        e.preventDefault();
        goToShot(0);
        hideControlsImmediate();
      } else if (e.key === "End") {
        e.preventDefault();
        goToShot(shots.length - 1);
        hideControlsImmediate();
      } else if (e.key.toLowerCase() === "m") {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key.toLowerCase() === "c") {
        e.preventDefault();
        setShowSubtitles((s) => !s);
      } else if (e.key.toLowerCase() === "f") {
        e.preventDefault();
        void toggleFullscreen();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  // Auto-scroll active thumbnail into view
  useEffect(() => {
    const strip = filmstripRef.current;
    if (!strip || !showShotDrawer) return;
    const activeEl = strip.querySelector(`[data-shot-idx="${currentIndex}"]`) as HTMLElement | null;
    if (activeEl) {
      activeEl.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    }
  }, [currentIndex, showShotDrawer]);

  const progressPct = playing && totalDurationSec > 0
    ? Math.min(100, (totalElapsed / totalDurationSec) * 100)
    : shots.length > 0
      ? ((currentIndex + 1) / shots.length) * 100
      : 0;

  return (
    <div
      className={`screening-overlay ${controlsVisible ? "controls-visible" : "controls-hidden"}`}
      ref={containerRef}
      role="dialog"
      aria-label="放映模式"
      onMouseMove={wakeControls}
      onWheel={(e) => {
        const now = Date.now();
        if (now - wheelLockRef.current < 260) return;
        if (Math.abs(e.deltaY) > 12 || Math.abs(e.deltaX) > 12) {
          wheelLockRef.current = now;
          if (e.deltaY > 0 || e.deltaX > 0) goNext();
          else goPrev();
          hideControlsImmediate();
        }
      }}
    >
      <button
        type="button"
        className="screening-close-circle screening-close-pinned"
        onClick={() => {
          if (document.fullscreenElement) void document.exitFullscreen();
          onClose();
        }}
        title="退出放映 (Esc)"
      >
        <X weight="bold" />
      </button>

      <header
        className="screening-topbar"
        onMouseEnter={() => setIsHoveringControls(true)}
        onMouseLeave={() => setIsHoveringControls(false)}
      >
        <div className="screening-top-left">
          <span className="screening-project-name">{project.name}</span>
        </div>

        <div className="screening-top-center">
          <span>放映模式</span>
          <small>{aspectInfo.label}</small>
          {activeShot && <small>· 镜 {formatShotNo(activeShot.no, project.storyboardSettings?.shotNoMode)} / {shots.length}</small>}
        </div>

        <div className="screening-top-actions">
          <button
            type="button"
            className={`screening-icon-btn ${showSubtitles ? "active" : ""}`}
            onClick={() => setShowSubtitles((s) => !s)}
            title="显示/隐藏字幕 (C)"
          >
            <ClosedCaptioning weight={showSubtitles ? "fill" : "regular"} />
            <span>字幕</span>
          </button>
          <button
            type="button"
            className="screening-icon-btn"
            onClick={toggleFullscreen}
            title="全屏 (F)"
          >
            {isFullscreen ? <ArrowsIn weight="bold" /> : <ArrowsOut weight="bold" />}
          </button>
          <button
            type="button"
            className={`screening-icon-btn ${showShotDrawer ? "active" : ""}`}
            onClick={() => setShowShotDrawer((v) => !v)}
            title="展开/收起镜头列表"
          >
            <List weight="bold" />
            <span>切换镜头</span>
          </button>
        </div>
      </header>

      <div className="screening-stage" onClick={() => { goNext(); hideControlsImmediate(); }}>
        {shots.length > 1 && (
          <>
            <button
              type="button"
              className="screening-side-arrow left"
              onClick={(e) => {
                e.stopPropagation();
                goPrev();
                hideControlsImmediate();
              }}
              title="上一镜 (←)"
            >
              <ArrowLeft weight="bold" />
            </button>
            <button
              type="button"
              className="screening-side-arrow right"
              onClick={(e) => {
                e.stopPropagation();
                goNext();
                hideControlsImmediate();
              }}
              title="下一镜 (→)"
            >
              <ArrowLeft weight="bold" style={{ transform: "rotate(180deg)" }} />
            </button>
          </>
        )}

        {!shots.length ? (
          <div className="screening-empty">
            <FilmSlate weight="duotone" style={{ width: 48, height: 48, color: "#64748b" }} />
            <p>当前项目暂无镜头，请先添加分镜后再使用放映模式</p>
          </div>
        ) : (
          <div
            className="screening-frame"
            style={{
              width: `min(100vw, calc(100vh * ${aspectInfo.ratio}))`,
              height: `min(100vh, calc(100vw / ${aspectInfo.ratio}))`,
              aspectRatio: aspectInfo.cssRatio,
            }}
          >
            <img
              src={imageFor(activeShot)}
              alt={`镜头 ${activeShot.no}`}
              style={{ objectFit: imageFitCss }}
            />
            {showSubtitles && (
              <div className="screening-subtitle-minimal" onClick={(e) => e.stopPropagation()}>
                {activeShot.description && <p className="screening-sub-main">{activeShot.description}</p>}
                {(activeShot.dialogue || activeShot.note) && (
                  <p className="screening-sub-meta">
                    {activeShot.dialogue ? `台词：${activeShot.dialogue}` : ""}
                    {activeShot.dialogue && activeShot.note ? "  ｜  " : ""}
                    {activeShot.note ? `备注：${activeShot.note}` : ""}
                  </p>
                )}
                <div className="screening-sub-pills">
                  <span>镜 {activeShot.no}</span>
                  {activeShot.shotSize && <span>{activeShot.shotSize}</span>}
                  <span>{activeDuration}s</span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {shots.length > 0 && (
        <footer
          className="screening-controls-bar"
          onMouseEnter={() => setIsHoveringControls(true)}
          onMouseLeave={() => setIsHoveringControls(false)}
        >
          {showShotDrawer && (
            <div className="screening-filmstrip" ref={filmstripRef}>
              {shots.map((shot, idx) => (
                <button
                  key={shot.id}
                  type="button"
                  data-shot-idx={idx}
                  className={`screening-thumb ${idx === currentIndex ? "active" : ""}`}
                  onClick={() => goToShot(idx)}
                >
                  <img src={thumbSrc(imageFor(shot), 360)} alt={`镜 ${shot.no}`} loading="lazy" decoding="async" />
                  <div className="screening-thumb-meta">
                    <b>镜 {shot.no}</b>
                    <span>{getShotDuration(shot)}s</span>
                  </div>
                </button>
              ))}
            </div>
          )}

          <div className="screening-timeline-row">
            <div className="screening-progress-track">
              <div className="screening-progress-fill" style={{ width: `${progressPct}%` }} />
            </div>
          </div>

          <div className="screening-transport-row">
            <div className="screening-transport-left">
              <div className="screening-mode-switch">
                <button
                  type="button"
                  className={!playing ? "active" : ""}
                  onClick={() => setPlaying(false)}
                >
                  手动放映
                </button>
                <button
                  type="button"
                  className={playing ? "active" : ""}
                  onClick={() => {
                    if (currentIndex === shots.length - 1 && shotElapsed >= activeDuration) {
                      goToShot(0);
                    }
                    setPlaying(true);
                  }}
                >
                  自动放映
                </button>
              </div>

              <span className="screening-shortcut-hint">
                快捷键：← → / ↑ ↓ / 滚轮 切镜 · Space 自动/暂停 · F 全屏
              </span>
            </div>

            <div className="screening-transport-right">
              <button type="button" className="screening-ctrl-btn" onClick={goPrev} title="上一镜 (←)">
                <SkipBack weight="fill" />
              </button>
              <button
                type="button"
                className="screening-play-btn"
                onClick={() => {
                  if (!playing && currentIndex === shots.length - 1 && shotElapsed >= activeDuration) {
                    goToShot(0);
                  }
                  setPlaying((p) => !p);
                }}
                title={playing ? "暂停 (Space)" : "自动放映 (Space)"}
              >
                {playing ? <Pause weight="fill" /> : <Play weight="fill" />}
              </button>
              <button type="button" className="screening-ctrl-btn" onClick={goNext} title="下一镜 (→)">
                <SkipForward weight="fill" />
              </button>

              <span className="screening-timecode">
                {formatTime(totalElapsed)} / {formatTime(totalDurationSec)}
              </span>

              {playing && (
                <div className="screening-speed-group">
                  {[0.5, 1, 1.5, 2].map((s) => (
                    <button
                      key={s}
                      type="button"
                      className={speed === s ? "active" : ""}
                      onClick={() => setSpeed(s)}
                    >
                      {s}x
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                className={`screening-icon-btn ${loop ? "active" : ""}`}
                onClick={() => setLoop((l) => !l)}
                title="循环播放"
              >
                <Repeat weight="bold" />
              </button>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}

export default function Home() {
  const [workspace, setWorkspace] = useState<Workspace>(emptyWorkspace);
  const [currentUser, setCurrentUser] = useState<PublicUser | null>(null);
  const [userStorage, setUserStorage] = useState<{
    usedBytes: number;
    quotaMb: number;
    isUnlimited: boolean;
  } | null>(null);
  const currentUserRef = useRef<PublicUser | null>(null);
  currentUserRef.current = currentUser;
  const [accessKey, setAccessKey] = useState("");
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState("");
  const [pwdCurrent, setPwdCurrent] = useState("");
  const [pwdNew, setPwdNew] = useState("");
  const [pwdConfirm, setPwdConfirm] = useState("");
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdError, setPwdError] = useState("");
  const [pwdSuccess, setPwdSuccess] = useState("");
  const [showPwdForm, setShowPwdForm] = useState(false);
  const [showPwdValues, setShowPwdValues] = useState(false);
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [savingAvatar, setSavingAvatar] = useState(false);
  const avatarUploadRef = useRef<HTMLInputElement>(null);
  const [showAddBrandForm, setShowAddBrandForm] = useState(false);
  const [manageBrandsMode, setManageBrandsMode] = useState(false);
  const [newBrandName, setNewBrandName] = useState("");
  const [newBrandLogoImage, setNewBrandLogoImage] = useState("");
  const [newBrandLogoScale, setNewBrandLogoScale] = useState(1);
  const [newBrandDragOver, setNewBrandDragOver] = useState(false);
  const newBrandFileRef = useRef<HTMLInputElement>(null);
  const [saveState, setSaveState] = useState("已保存");
  const saveStateRef = useRef(saveState);
  saveStateRef.current = saveState;
  const [screen, setScreen] = useState<"projects" | "contacts" | "project" | "export">("projects");
  const [contacts, setContacts] = useState<ContactItem[]>([]);
  const [sharesByProject, setSharesByProject] = useState<Record<string, OutgoingShareItem[]>>({});
  const [sharedWithMe, setSharedWithMe] = useState<SharedWithMeItem[]>([]);
  const [collabLoading, setCollabLoading] = useState(false);
  const [shareModalProjectId, setShareModalProjectId] = useState<string | null>(null);
  const [activeSharedMeta, setActiveSharedMeta] = useState<{
    shareId: string;
    ownerId: string;
    ownerName: string;
    ownerUsername: string;
    projectId: string;
    role: "editor" | "viewer";
    ownerVersion: string;
  } | null>(null);
  const [activeSharedProject, setActiveSharedProject] = useState<Project | null>(null);
  const activeSharedMetaRef = useRef(activeSharedMeta);
  activeSharedMetaRef.current = activeSharedMeta;
  const activeSharedProjectRef = useRef(activeSharedProject);
  activeSharedProjectRef.current = activeSharedProject;
  const [tab, setTab] = useState("分镜制作");
  const [search, setSearch] = useState("");
  const [projectMenu, setProjectMenu] = useState<string | null>(null);
  const [newMenu, setNewMenu] = useState(false);
  const [settingsMenu, setSettingsMenu] = useState<"display" | "columns" | null>(null);
  const [selectionMenu, setSelectionMenu] = useState(false);
  const [columnSettings, setColumnSettings] = useState<ColumnSetting[]>(defaultColumns);
  const [selectedShotIds, setSelectedShotIds] = useState<string[]>([]);
  const [editingShot, setEditingShot] = useState<string | null>(null);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [noticeDraft, setNoticeDraft] = useState<Notice | null>(null);
  const [noticeStep, setNoticeStep] = useState(1);
  const [exportType, setExportType] = useState("分镜");
  const [exportFormat, setExportFormat] = useState("PDF 文件");
  const [selectedExportScenes, setSelectedExportScenes] = useState<string[] | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<{
    open: boolean;
    formatLabel: "PDF" | "Excel";
    exportType: string;
    percent: number;
    stage: string;
    estimatedTotalSec: number;
    remainingSec: number;
    shotCount: number;
    done: boolean;
    error?: string;
    fileName?: string;
  } | null>(null);
  const [toast, setToast] = useState("");
  const [dragId, setDragId] = useState("");
  const [dropTargetId, setDropTargetId] = useState("");
  const [dropPosition, setDropPosition] = useState<"before" | "after" | null>(null);
  const [showColumnModal, setShowColumnModal] = useState(false);
  const [showColPopover, setShowColPopover] = useState(false);
  const [popDragColKey, setPopDragColKey] = useState<string | null>(null);
  const [popDropColKey, setPopDropColKey] = useState<string | null>(null);
  const [newColName, setNewColName] = useState("");
  const [hoveredImageId, setHoveredImageId] = useState<string | null>(null);
  const [selectedImageId, setSelectedImageId] = useState<string | null>(null);
  const [fullscreenImage, setFullscreenImage] = useState<{ shotId: string; index: number } | null>(null);
  const [fsZoomed, setFsZoomed] = useState(false);
  const [fsDrag, setFsDrag] = useState<{ x: number; y: number; active: boolean }>({ x: 0, y: 0, active: false });
  const fsTouchRef = useRef<{ x: number; y: number; t: number; lastTap: number; moved: boolean }>({
    x: 0,
    y: 0,
    t: 0,
    lastTap: 0,
    moved: false,
  });
  const [shotImageIndex, setShotImageIndex] = useState<Record<string, number>>({});
  const [dragShotImg, setDragShotImg] = useState<{ shotId: string; index: number } | null>(null);
  const [dropShotImg, setDropShotImg] = useState<{ shotId: string; index: number; pos: "before" | "after" } | null>(null);
  const [orientation, setOrientation] = useState("横");
  const [fontSizeSetting, setFontSizeSetting] = useState<"小" | "中" | "大">("中");
  const [imageSizeSetting, setImageSizeSetting] = useState("小");
  const [maxColumns, setMaxColumns] = useState(7);
  const [headerColor, setHeaderColor] = useState("#000000");
  const [autoLogoColor, setAutoLogoColor] = useState(true);
  useEffect(() => {
    try {
      const saved = localStorage.getItem("mediastory-auto-logo-color");
      if (saved === "0") setAutoLogoColor(false);
    } catch {}
  }, []);
  const applyAutoLogoColor = async (
    targetSrc?: string,
    opts?: { force?: boolean; silent?: boolean },
  ) => {
    if (!opts?.force && !autoLogoColor) return;
    const res = await analyzeLogoThemeColor(targetSrc);
    setHeaderColor(res.hex);
    if (!opts?.silent) {
      if (res.reason === "matched") {
        setToast(`已自动匹配 LOGO 主色 ${res.hex.toUpperCase()}`);
      } else if (res.reason === "multicolor") {
        setToast("检测到多彩 LOGO，表头色已默认设为黑色");
      } else {
        setToast("已将表头色匹配为黑色 #000000");
      }
    }
  };
  const toggleAutoLogoColor = () => {
    setAutoLogoColor((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("mediastory-auto-logo-color", next ? "1" : "0");
      } catch {}
      return next;
    });
  };
  const [exportPanel, setExportPanel] = useState<"" | "color" | "logo">("");
  const [exportZoom, setExportZoom] = useState<number>(0); // 0 = auto fit
  const [exportFitScale, setExportFitScale] = useState<number>(0.85);
  const printStageRef = useRef<HTMLElement>(null);
  const [brandLogo, setBrandLogo] = useState("ulefone");
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [showAdminUsersModal, setShowAdminUsersModal] = useState(false);
  const [showCoverModal, setShowCoverModal] = useState(false);
  const [showScreeningModal, setShowScreeningModal] = useState(false);
  const [planModalDraft, setPlanModalDraft] = useState<{ mode: "create" | "edit"; originalScene?: string; plan: ShootPlan } | null>(null);
  const [selectedPlanShotIds, setSelectedPlanShotIds] = useState<string[]>([]);
  const [showPlanAddToMenu, setShowPlanAddToMenu] = useState(false);
  const [draggingPlanScene, setDraggingPlanScene] = useState<string | null>(null);
  const [livePlanOrder, setLivePlanOrder] = useState<string[] | null>(null);
  const planColSnapshotRef = useRef<Map<string, number>>(new Map());
  const planDragSyncRef = useRef<(() => void) | null>(null);
  const shotFlipSnapshotRef = useRef<Map<string, { left: number; top: number }>>(new Map());
  const lastLiveSwapAtRef = useRef<number>(0);
  const [dropPlanScene, setDropPlanScene] = useState<string | null>(null);
  const [openPlanMenuScene, setOpenPlanMenuScene] = useState<string | null>(null);
  const [showPlanDisplayMenu, setShowPlanDisplayMenu] = useState(false);
  const [planShowThumb, setPlanShowThumb] = useState(true);
  const [planShowDesc, setPlanShowDesc] = useState(true);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [newProjectMenu, setNewProjectMenu] = useState(false);
  const [importModalData, setImportModalData] = useState<{
    projectName: string;
    shots: Shot[];
    columnSettings: ColumnSetting[];
    items?: Array<{ projectName: string; shots: Shot[]; columnSettings: ColumnSetting[] }>;
  } | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<{
    stage: "uploading" | "parsing" | "saving" | "done" | "error";
    percent: number;
    fileLabel: string;
    sizeLabel: string;
    detail: string;
  } | null>(null);
  const excelInputRef = useRef<HTMLInputElement>(null);
  const projectExcelInputRef = useRef<HTMLInputElement>(null);
  const [activeColMenu, setActiveColMenu] = useState<string | null>(null);
  const [editingCol, setEditingCol] = useState<ColumnSetting | null>(null);
  const [showAddColPopover, setShowAddColPopover] = useState(false);
  const [showSaveTemplateModal, setShowSaveTemplateModal] = useState(false);
  const [templateNameInput, setTemplateNameInput] = useState("");
  const [showTemplatesLibraryModal, setShowTemplatesLibraryModal] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("builtin-xie");
  const [templateMenuId, setTemplateMenuId] = useState<string | null>(null);
  const [editingTemplate, setEditingTemplate] = useState<ColumnTemplate | null>(null);
  const [showNewTemplateModal, setShowNewTemplateModal] = useState<boolean>(false);
  const [newTemplateName, setNewTemplateName] = useState<string>("");
  const [resizingColKey, setResizingColKey] = useState<string | null>(null);
  const [topMoreMenu, setTopMoreMenu] = useState(false);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [commandQuery, setCommandQuery] = useState("");
  const [commandIndex, setCommandIndex] = useState(0);
  const [storyboardSettingsMenu, setStoryboardSettingsMenu] = useState(false);
  const [settingsSubmenu, setSettingsSubmenu] = useState<"fontSize" | "aspect" | "imageFit" | "textAlign" | "shotNo" | "templates" | null>("aspect");
  const [history, setHistory] = useState<Array<{ shots: Shot[]; columnSettings: ColumnSetting[] }>>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  // 重置撤销/重做状态
  function resetHistory() {
    setHistory([]);
    setHistoryIndex(-1);
  }
  const [showMoveMenu, setShowMoveMenu] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
    danger?: boolean;
    alertOnly?: boolean;
    onConfirm?: () => void;
    onCancel?: () => void;
  } | null>(null);
  const [dragColKey, setDragColKey] = useState<string | null>(null);
  const [dropColKey, setDropColKey] = useState<string | null>(null);
  const [dropColSide, setDropColSide] = useState<"before" | "after">("before");
  const [showCopyMenu, setShowCopyMenu] = useState(false);
  const [showCopyTargetList, setShowCopyTargetList] = useState(false);
  const [showMovePositionModal, setShowMovePositionModal] = useState(false);
  const [showTrashModal, setShowTrashModal] = useState(false);
  const [trashDropActive, setTrashDropActive] = useState(false);
  const [moveTargetPosition, setMoveTargetPosition] = useState("1");
  const [showBatchShotsFillModal, setShowBatchShotsFillModal] = useState(false);
  const [batchFillShotSize, setBatchFillShotSize] = useState("");
  const [batchFillMovement, setBatchFillMovement] = useState("");
  const [batchFillDuration, setBatchFillDuration] = useState("");
  const [batchFillContent, setBatchFillContent] = useState("");
  const [batchFillNote, setBatchFillNote] = useState("");
  const [activeGroupId, setActiveGroupId] = useState<string>("all");
  const [projectSort, setProjectSort] = useState<"recent" | "created" | "name" | "shots">("recent");
  const [homeViewMode, setHomeViewMode] = useState<"grid" | "list">("grid");
  const [showSortMenu, setShowSortMenu] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const savedView = localStorage.getItem("mediastory-home-view");
    if (savedView === "grid" || savedView === "list") setHomeViewMode(savedView);
    const savedSort = localStorage.getItem("mediastory-home-sort");
    if (savedSort === "recent" || savedSort === "created" || savedSort === "name" || savedSort === "shots") {
      setProjectSort(savedSort);
    }
  }, []);

  // Auto-hide scrollbars: reveal on active scroll or when hovering near the scrollbar edge
  useEffect(() => {
    if (typeof document === "undefined") return;
    const timers = new WeakMap<Element, number>();
    let hoveredEdgeEl: Element | null = null;
    let isPointerDownOnEdge = false;
    let rafId = 0;
    let lastX = -1;
    let lastY = -1;

    const getScrollTarget = (target: EventTarget | null): Element | null => {
      if (target === document || target === window) {
        return document.scrollingElement || document.documentElement;
      }
      return target instanceof Element ? target : null;
    };

    const setEdgeEl = (next: Element | null) => {
      if (hoveredEdgeEl === next) return;
      if (hoveredEdgeEl) hoveredEdgeEl.removeAttribute("data-scrollbar-hover");
      hoveredEdgeEl = next;
      if (hoveredEdgeEl) hoveredEdgeEl.setAttribute("data-scrollbar-hover", "1");
    };

    const findEdgeScrollable = (x: number, y: number): Element | null => {
      let node: Element | null = document.elementFromPoint(x, y);
      while (node && node !== document.body && node !== document.documentElement) {
        const hasV = node.scrollHeight > node.clientHeight + 2;
        const hasH = node.scrollWidth > node.clientWidth + 2;
        if (hasV || hasH) {
          const style = window.getComputedStyle(node);
          const ovY = style.overflowY;
          const ovX = style.overflowX;
          const canV = hasV && (ovY === "auto" || ovY === "scroll" || ovY === "overlay");
          const canH = hasH && (ovX === "auto" || ovX === "scroll" || ovX === "overlay");
          if (canV || canH) {
            const rect = node.getBoundingClientRect();
            const nearRight = canV && x >= rect.right - 28 && x <= rect.right + 4 && y >= rect.top && y <= rect.bottom;
            const nearBottom = canH && y >= rect.bottom - 24 && y <= rect.bottom + 4 && x >= rect.left && x <= rect.right;
            if (nearRight || nearBottom) return node;
          }
        }
        node = node.parentElement;
      }
      // Fallback: when pointer sits directly on a native scrollbar track, elementFromPoint may return body/html
      const candidates = document.querySelectorAll(".shot-table, .flow-page, .export-sidebar, .print-stage, .plan-board, .plan-column");
      for (const el of candidates) {
        const hasV = el.scrollHeight > el.clientHeight + 2;
        const hasH = el.scrollWidth > el.clientWidth + 2;
        if (!hasV && !hasH) continue;
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        const nearRight = hasV && x >= rect.right - 28 && x <= rect.right + 6 && y >= rect.top && y <= rect.bottom;
        const nearBottom = hasH && y >= rect.bottom - 24 && y <= rect.bottom + 6 && x >= rect.left && x <= rect.right;
        if (nearRight || nearBottom) return el;
      }
      // Check window / document root scrollbar edge
      const docEl = document.scrollingElement || document.documentElement;
      if (docEl) {
        const winV = docEl.scrollHeight > window.innerHeight + 2 && x >= window.innerWidth - 28;
        const winH = docEl.scrollWidth > window.innerWidth + 2 && y >= window.innerHeight - 24;
        if (winV || winH) return docEl;
      }
      return null;
    };

    const onScroll = (evt: Event) => {
      const el = getScrollTarget(evt.target);
      if (!el) return;
      el.setAttribute("data-scrolling", "1");
      const prev = timers.get(el);
      if (prev) window.clearTimeout(prev);
      const next = window.setTimeout(() => {
        el.removeAttribute("data-scrolling");
        timers.delete(el);
      }, 900);
      timers.set(el, next);
    };

    const onPointerMove = (evt: PointerEvent) => {
      if (isPointerDownOnEdge) return;
      lastX = evt.clientX;
      lastY = evt.clientY;
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        setEdgeEl(findEdgeScrollable(lastX, lastY));
      });
    };

    const onPointerDown = (evt: PointerEvent) => {
      const hit = findEdgeScrollable(evt.clientX, evt.clientY);
      if (hit) {
        setEdgeEl(hit);
        isPointerDownOnEdge = true;
      }
    };

    const onPointerUp = () => {
      if (!isPointerDownOnEdge) return;
      isPointerDownOnEdge = false;
      setEdgeEl(findEdgeScrollable(lastX, lastY));
    };

    const onPointerLeave = () => {
      if (!isPointerDownOnEdge) setEdgeEl(null);
    };

    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    document.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });
    document.documentElement.addEventListener("pointerleave", onPointerLeave, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      setEdgeEl(null);
      document.removeEventListener("scroll", onScroll, { capture: true });
      document.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerUp);
      document.documentElement.removeEventListener("pointerleave", onPointerLeave);
    };
  }, []);

  const updateHomeViewMode = (mode: "grid" | "list") => {
    setHomeViewMode(mode);
    if (typeof window !== "undefined") localStorage.setItem("mediastory-home-view", mode);
  };
  const updateProjectSort = (sort: "recent" | "created" | "name" | "shots") => {
    setProjectSort(sort);
    if (typeof window !== "undefined") localStorage.setItem("mediastory-home-sort", sort);
  };
  const restoreBackupInputRef = useRef<HTMLInputElement>(null);
  const [isCleaningMedia, setIsCleaningMedia] = useState(false);

  const exportWorkspaceBackup = () => {
    try {
      const payload = JSON.stringify(latestWorkspaceRef.current, null, 2);
      const blob = new Blob([payload], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `mediastory-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setToast("已导出工作区 JSON 备份");
    } catch {
      setToast("导出备份失败");
    }
  };

  const handleRestoreWorkspaceBackup = async (file: File | null | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Workspace;
      if (!parsed || !Array.isArray(parsed.projects)) {
        throw new Error("备份文件格式无效（缺少 projects 数组）");
      }
      setConfirmDialog({
        title: "恢复工作区备份",
        message: `确认使用「${file.name}」中的 ${parsed.projects.length} 个项目覆盖当前工作区吗？建议先导出当前备份。`,
        confirmLabel: "确认恢复",
        cancelLabel: "取消",
        danger: true,
        onConfirm: () => {
          latestWorkspaceRef.current = parsed;
          setWorkspace(parsed);
          resetHistory();
          setSaveState("保存中…");
          void saveWorkspaceNow(parsed, false, true);
          setToast(`已恢复 ${parsed.projects.length} 个项目`);
        },
      });
    } catch (err) {
      setConfirmDialog({
        title: "无法读取备份文件",
        message: err instanceof Error ? err.message : "请确认选择的是有效的 MediaStory JSON 备份文件",
        confirmLabel: "我知道了",
        alertOnly: true,
      });
    } finally {
      if (restoreBackupInputRef.current) restoreBackupInputRef.current.value = "";
    }
  };

  const handleCleanupUnusedMedia = async () => {
    if (isCleaningMedia) return;
    setIsCleaningMedia(true);
    try {
      const headers: Record<string, string> = { "content-type": "application/json" };
      if (accessKeyRef.current) headers["x-access-key"] = accessKeyRef.current;
      const res = await fetch("/api/workspace", {
        method: "POST",
        headers,
        credentials: "same-origin",
        body: JSON.stringify({ action: "cleanup-media" }),
      });
      if (!res.ok) throw new Error("清理失败");
      const data = await res.json() as { removed: number; kept: number; freedBytes: number };
      const mb = data.freedBytes >= 1024 * 1024
        ? `${(data.freedBytes / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(0, Math.round(data.freedBytes / 1024))} KB`;
      setToast(data.removed > 0 ? `已清理 ${data.removed} 张无用缓存图，释放 ${mb}` : "当前无多余缓存图片");
    } catch {
      setToast("清理无用缓存图片失败");
    } finally {
      setIsCleaningMedia(false);
    }
  };
  const [newProjectDraft, setNewProjectDraft] = useState<{
    name: string;
    client: string;
    format: string;
    dueDate: string;
    groupId: string;
  } | null>(null);
  const [groupModal, setGroupModal] = useState<{ mode: "create" | "rename"; id?: string; name: string } | null>(null);
  const [moveProjectModal, setMoveProjectModal] = useState<Project | null>(null);
  const [draggingProjectId, setDraggingProjectId] = useState<string | null>(null);
  const [draggingGroupId, setDraggingGroupId] = useState<string | null>(null);
  const [dropGroupId, setDropGroupId] = useState<string | null>(null);
  const [folderMenuId, setFolderMenuId] = useState<string | null>(null);

  const projectGroups = workspace.groups || [];
  const currentFolderId = activeGroupId === "all" ? null : activeGroupId;
  const breadcrumbPath = useMemo(() => {
    const path: ProjectGroup[] = [];
    const seen = new Set<string>();
    let cur = currentFolderId;
    while (cur && !seen.has(cur)) {
      seen.add(cur);
      const found = projectGroups.find((g) => g.id === cur);
      if (!found) break;
      path.unshift(found);
      cur = found.parentId || null;
    }
    return path;
  }, [projectGroups, currentFolderId]);

  const visibleFolders = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? projectGroups.filter((g) => g.name.toLowerCase().includes(q))
      : projectGroups.filter((g) => (g.parentId || null) === currentFolderId);
    if (projectSort === "name") {
      return [...list].sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
    }
    return list;
  }, [projectGroups, currentFolderId, search, projectSort]);

  const project = activeSharedProject || (workspace.projects.find((p) => p.id === workspace.activeProjectId) ?? workspace.projects[0]);
  const projects = useMemo(() => {
    const validGroupIds = new Set(projectGroups.map((g) => g.id));
    const groupNameMap = new Map(projectGroups.map((g) => [g.id, g.name]));
    const q = search.trim().toLowerCase();
    const filtered = workspace.projects.filter((p) => {
      if (q) {
        const gName = p.groupId ? (groupNameMap.get(p.groupId) || "") : "";
        return (
          p.name.toLowerCase().includes(q) ||
          p.client.toLowerCase().includes(q) ||
          gName.toLowerCase().includes(q)
        );
      }
      const pFolder = p.groupId && validGroupIds.has(p.groupId) ? p.groupId : null;
      return pFolder === currentFolderId;
    });
    if (projectSort === "recent") return filtered;
    const copy = [...filtered];
    if (projectSort === "created") {
      copy.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
    } else if (projectSort === "name") {
      copy.sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
    } else if (projectSort === "shots") {
      copy.sort((a, b) => b.shots.length - a.shots.length);
    }
    return copy;
  }, [workspace.projects, projectGroups, currentFolderId, search, projectSort]);
  const totalDuration = useMemo(() => {
    const sum = project?.shots.reduce((acc, s) => acc + (Number(s.duration) || 0), 0) ?? 0;
    return Math.round(sum * 10) / 10;
  }, [project]);
  const sceneGroups = useMemo(() => {
    const groups = new Map<string, Shot[]>();
    groups.set("未规划镜头", []);
    project?.shootPlans?.forEach((plan) => {
      if (plan.scene && !groups.has(plan.scene)) {
        groups.set(plan.scene, []);
      }
    });
    project?.shots.forEach((shot) => {
      const key = shot.scene || "未规划镜头";
      groups.set(key, [...(groups.get(key) || []), shot]);
    });
    const entries = [...groups.entries()];
    if (!livePlanOrder) return entries;
    const orderMap = new Map(livePlanOrder.map((name, idx) => [name, idx]));
    const unplanned = entries.filter(([s]) => s === "未规划镜头");
    const planned = entries
      .filter(([s]) => s !== "未规划镜头")
      .sort((a, b) => (orderMap.get(a[0]) ?? 9999) - (orderMap.get(b[0]) ?? 9999));
    return [...unplanned, ...planned];
  }, [project, livePlanOrder]);
  const visibleColumnSettings = useMemo(() => columnSettings.filter((column) => column.visible), [columnSettings]);
  const exportRowsPerPage = useMemo(() => {
    if (orientation === "竖") {
      return imageSizeSetting === "大" ? 8 : imageSizeSetting === "中" ? 10 : 13;
    }
    return imageSizeSetting === "大" ? 4 : imageSizeSetting === "中" ? 5 : 6;
  }, [orientation, imageSizeSetting]);
  const storyboardPages = useMemo(() => chunk(project?.shots || [], exportRowsPerPage), [project?.shots, exportRowsPerPage]);
  const storyPages = useMemo(() => chunk(project?.shots || [], orientation === "竖" ? 9 : 15), [project?.shots, orientation]);
  const planBlocks = useMemo(() => sceneGroups.flatMap(([scene, shots]) =>
    chunk(shots, 5).map((pageShots, index) => ({
      scene: `${scene}${index ? "（续）" : ""}`,
      targetScene: scene === "未规划镜头" ? "" : scene,
      shots: pageShots,
    })),
  ), [sceneGroups]);
  const effectiveSelectedExportScenes = useMemo(() => {
    const allScenes = sceneGroups.map(([s]) => s).filter((s) => s !== "未规划镜头" || (sceneGroups.find(([n]) => n === s)?.[1].length || 0) > 0);
    if (selectedExportScenes === null) return allScenes;
    return selectedExportScenes.filter((s) => allScenes.includes(s));
  }, [sceneGroups, selectedExportScenes]);
  const noticePages = useMemo(() => chunk(project?.notices || [], 2), [project?.notices]);
  const exportColumns = useMemo(() => {
    const base = [{ key: "no", label: "镜号", width: 64, visible: true }, ...visibleColumnSettings];
    if (maxColumns === 8 && !base.some((c) => c.key === "props")) {
      base.push({ key: "props", label: "道具", width: 120, visible: true });
    }
    return base.slice(0, maxColumns);
  }, [visibleColumnSettings, maxColumns]);
  const activeAspect = useMemo(() => parseAspectRatio(project?.format), [project?.format]);
  const exportGridTemplate = useMemo(() => {
    const isP = orientation === "竖";
    const rowPx = isP
      ? (imageSizeSetting === "大" ? 100 : imageSizeSetting === "中" ? 82 : 68)
      : (imageSizeSetting === "大" ? 130 : imageSizeSetting === "中" ? 108 : 90);
    const imgPad = isP ? 4 : 5;
    const imgColPx = Math.min(isP ? 190 : 340, Math.max(isP ? 64 : 60, Math.round((rowPx - imgPad * 2) * activeAspect.ratio + imgPad * 2)));
    const pWeight = (k: string) => {
      switch (k) {
        case "no": return 38;
        case "shotSize": return 52;
        case "content":
        case "description": return 184;
        case "note": return 122;
        case "duration": return 46;
        case "sellingPoint": return 86;
        case "props": return 78;
        case "movement": return 70;
        default: return 80;
      }
    };
    return exportColumns
      .map((c) => (c.key === "image" ? `${imgColPx}px` : `${isP ? pWeight(c.key) : Math.max(46, Math.round(c.width || 100))}fr`))
      .join(" ");
  }, [exportColumns, imageSizeSetting, activeAspect.ratio, orientation]);
  const sbSettings = project?.storyboardSettings || {};
  const sbFontSize = sbSettings.fontSize || "小";
  const sbImageFit = sbSettings.imageFit || "填充";
  const sbTextAlign = sbSettings.textAlign || "居中";
  const sbShotNoMode = sbSettings.shotNoMode || "数字";
  const aspectOrientationClass = activeAspect.ratio < 0.99 ? "aspect-portrait" : activeAspect.ratio <= 1.01 ? "aspect-square" : "aspect-landscape";
  const sbTableVars = useMemo(() => ({
    "--sb-aspect": activeAspect.cssRatio,
    "--sb-fit": sbImageFit === "适应" ? "contain" : "cover",
    "--sb-align": sbTextAlign === "左对齐" ? "left" : sbTextAlign === "右对齐" ? "right" : "center",
    "--sb-font-size": sbFontSize === "大" ? "14.5px" : sbFontSize === "中" ? "13px" : "12px",
  } as React.CSSProperties), [activeAspect.cssRatio, sbImageFit, sbTextAlign, sbFontSize]);

  function getMinColWidth(col: { key: string; label?: string }): number {
    if (col.key === "image") return 180;
    if (col.key === "duration") return 112;
    if (col.key === "shotSize" || col.key === "movement") return 96;
    if (col.key === "content" || col.key === "description" || col.key === "note") return 120;
    const labelLen = (col.label || "").trim().length;
    return Math.max(92, labelLen * 14 + 46);
  }

  const tableTemplate = useMemo(() => {
    const colWidths = visibleColumnSettings.map((column) => {
      const w = column.key === "image" && (!column.width || column.width === 240 || column.width === 260)
        ? 320
        : (column.width || 140);
      return `${Math.max(getMinColWidth(column), w)}px`;
    });
    return ["60px", "56px", ...colWidths, "44px"].join(" ");
  }, [visibleColumnSettings]);

  function syncRouteState(
    nextScreen: "projects" | "project" | "export",
    projectId?: string,
    nextTab?: string,
    mode: "replace" | "push" = "replace"
  ) {
    if (typeof window === "undefined") return;
    if (nextScreen === "projects") {
      const targetUrl = window.location.pathname;
      if (mode === "push") {
        window.history.pushState(null, "", targetUrl);
      } else {
        window.history.replaceState(null, "", targetUrl);
      }
      localStorage.setItem("mediastory-last-screen", "projects");
    } else {
      const pId = projectId || project?.id || "";
      const t = nextTab || tab || "分镜制作";
      const search = `?project=${encodeURIComponent(pId)}&tab=${encodeURIComponent(t)}${nextScreen === "export" ? "&screen=export" : ""}`;
      if (mode === "push") {
        window.history.pushState(null, "", search);
      } else {
        window.history.replaceState(null, "", search);
      }
      localStorage.setItem("mediastory-last-screen", nextScreen);
      localStorage.setItem("mediastory-last-project", pId);
      localStorage.setItem("mediastory-last-tab", t);
    }
  }

  useEffect(() => {
    let legacyKey = "";
    if (typeof window !== "undefined") {
      legacyKey = localStorage.getItem("mediastory-key") || sessionStorage.getItem("mediastory-key") || "";
      if (!legacyKey && document.cookie) {
        const match = document.cookie.match(/(?:^|;\s*)mediastory-key=([^;]+)/);
        if (match) {
          legacyKey = decodeURIComponent(match[1]);
        }
      }
    }
    void (async () => {
      try {
        const headers: Record<string, string> = {};
        if (legacyKey) headers["x-access-key"] = legacyKey;
        const authRes = await fetch("/api/auth", { headers, credentials: "same-origin" });
        const authData = await authRes.json().catch(() => ({})) as {
          authenticated?: boolean;
          user?: PublicUser | null;
          storage?: { usedBytes: number; quotaMb: number; isUnlimited: boolean };
        };
        if (authRes.ok && authData.authenticated && authData.user) {
          currentUserRef.current = authData.user;
          setCurrentUser(authData.user);
          if (authData.storage) setUserStorage(authData.storage);
          if (typeof window !== "undefined") {
            localStorage.setItem("mediastory-has-session", "1");
          }
          await loadWorkspace(authData.user, legacyKey);
          return;
        }
      } catch {
        // Fall through to landing page if auth check fails
      }
      if (typeof window !== "undefined") {
        localStorage.removeItem("mediastory-has-session");
        localStorage.removeItem("mediastory-key");
        localStorage.removeItem("mediastory-ws-version");
        sessionStorage.removeItem("mediastory-key");
        document.cookie = "mediastory-key=; path=/; max-age=0";
      }
      setCurrentUser(null);
      setAccessKey("");
      setLoading(false);
    })();
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const pId = params.get("project");
      const pTab = params.get("tab");
      const pScreen = params.get("screen");
      if (pId) {
        const s = pScreen === "export" ? "export" : "project";
        setScreen(s);
        if (pTab && ["分镜制作", "故事板", "拍摄计划", "拍摄通告"].includes(pTab)) {
          setTab(pTab);
        }
        resetHistory();
        setWorkspace((prev) => ({ ...prev, activeProjectId: pId }));
        localStorage.setItem("mediastory-last-screen", s);
        localStorage.setItem("mediastory-last-project", pId);
        if (pTab) localStorage.setItem("mediastory-last-tab", pTab);
      } else {
        setScreen("projects");
        localStorage.setItem("mediastory-last-screen", "projects");
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const isErr = /失败|错误|过大/.test(toast);
    const timer = setTimeout(() => setToast(""), isErr ? 3400 : 2200);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const handleGlobalDragEnd = () => {
      if (typeof document !== "undefined" && document.body.classList.contains("is-dragging-shot")) {
        document.body.classList.remove("is-dragging-shot");
      }
    };
    window.addEventListener("dragend", handleGlobalDragEnd);
    window.addEventListener("drop", handleGlobalDragEnd);
    return () => {
      window.removeEventListener("dragend", handleGlobalDragEnd);
      window.removeEventListener("drop", handleGlobalDragEnd);
    };
  }, []);

  function getAllFullscreenItems(targetProj?: Project) {
    const activeProj = targetProj
      || latestWorkspaceRef.current.projects.find((p) => p.id === latestWorkspaceRef.current.activeProjectId)
      || latestWorkspaceRef.current.projects[0];
    if (!activeProj) return [];
    return activeProj.shots.flatMap((s) =>
      getShotImages(s).map((src, idx) => ({ shotId: s.id, index: idx, url: stripMediaQuery(src) })),
    );
  }

  function stepFullscreenImage(dir: -1 | 1) {
    const allItems = getAllFullscreenItems();
    if (allItems.length <= 1) return;
    setFsZoomed(false);
    setFsDrag({ x: 0, y: 0, active: false });
    setFullscreenImage((cur) => {
      if (!cur) return cur;
      const pos = allItems.findIndex((item) => item.shotId === cur.shotId && item.index === cur.index);
      const safePos = pos >= 0 ? pos : 0;
      const target = allItems[(safePos + dir + allItems.length) % allItems.length];
      return { shotId: target.shotId, index: target.index };
    });
  }

  useEffect(() => {
    if (!fullscreenImage || typeof window === "undefined") return;
    const allItems = getAllFullscreenItems();
    if (allItems.length <= 1) return;
    const pos = allItems.findIndex((item) => item.shotId === fullscreenImage.shotId && item.index === fullscreenImage.index);
    if (pos < 0) return;
    [-1, 1].forEach((offset) => {
      const target = allItems[(pos + offset + allItems.length) % allItems.length];
      if (target?.url) {
        const img = new window.Image();
        img.src = target.url;
      }
    });
  }, [fullscreenImage]);

  // Swipe-down gesture on mobile bottom-sheet modal headers
  useEffect(() => {
    if (typeof window === "undefined") return;
    let startY = 0;
    let activeDialog: HTMLElement | null = null;
    let deltaY = 0;

    const onTouchStart = (e: TouchEvent) => {
      if (window.innerWidth > 760 || e.touches.length !== 1) return;
      const target = e.target as HTMLElement | null;
      const header = target?.closest(".acct-v2-header, .admin-u-header, .auth-modal-head, .trash-modal-header") as HTMLElement | null;
      if (!header || target?.closest("button, input, select, a")) return;
      const dialog = header.closest(".acct-dialog-v2, .admin-users-dialog, .share-modal-dialog, .auth-modal-card, .trash-modal-dialog") as HTMLElement | null;
      if (!dialog) return;
      startY = e.touches[0].clientY;
      deltaY = 0;
      activeDialog = dialog;
      activeDialog.style.transition = "none";
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!activeDialog || e.touches.length !== 1) return;
      const dy = e.touches[0].clientY - startY;
      if (dy <= 0) {
        deltaY = 0;
        activeDialog.style.transform = "";
        return;
      }
      deltaY = dy;
      activeDialog.style.transform = `translate3d(0, ${Math.min(dy * 0.85, 220)}px, 0)`;
    };

    const onTouchEnd = () => {
      if (!activeDialog) return;
      const el = activeDialog;
      activeDialog = null;
      el.style.transition = "transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)";
      if (deltaY >= 72) {
        el.style.transform = "translate3d(0, 100%, 0)";
        window.setTimeout(() => {
          el.style.transform = "";
          el.style.transition = "";
          setShowAccountModal(false);
          setShowAdminUsersModal(false);
          setShareModalProjectId(null);
          setShowTrashModal(false);
        }, 160);
      } else {
        el.style.transform = "";
        window.setTimeout(() => {
          el.style.transition = "";
        }, 220);
      }
      deltaY = 0;
    };

    document.addEventListener("touchstart", onTouchStart, { passive: true });
    document.addEventListener("touchmove", onTouchMove, { passive: true });
    document.addEventListener("touchend", onTouchEnd, { passive: true });
    document.addEventListener("touchcancel", onTouchEnd, { passive: true });
    return () => {
      document.removeEventListener("touchstart", onTouchStart);
      document.removeEventListener("touchmove", onTouchMove);
      document.removeEventListener("touchend", onTouchEnd);
      document.removeEventListener("touchcancel", onTouchEnd);
    };
  }, []);

  useEffect(() => {
    const pasteTarget = hoveredImageId || selectedImageId;
    const handlePaste = (event: ClipboardEvent) => {
      if (!pasteTarget) return;
      const item = [...(event.clipboardData?.items || [])].find((entry) => entry.type.startsWith("image/"));
      const file = item?.getAsFile();
      if (!file) return;
      event.preventDefault();
      applyImageFile(file, pasteTarget, "已从剪贴板粘贴图片");
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setNewMenu(false); setNewProjectMenu(false); setSettingsMenu(null); setSelectionMenu(false); setSelectedImageId(null); setImportModalData(null);
        setActiveColMenu(null); setShowAddColPopover(false); setTopMoreMenu(false); setStoryboardSettingsMenu(false); setEditingCol(null);
        setShowPlanAddToMenu(false); setOpenPlanMenuScene(null); setShowPlanDisplayMenu(false);
        setShowSortMenu(false); setGroupModal(null); setNewProjectDraft(null); setMoveProjectModal(null);
        setShowAccountMenu(false); setShowAccountModal(false); setShowAdminUsersModal(false); setShareModalProjectId(null);
        setShowCoverModal(false); setShowScreeningModal(false); setShowTrashModal(false);
        setShowTemplatesLibraryModal(false); setShowSaveTemplateModal(false); setShowNewTemplateModal(false);
        setEditingTemplate(null); setTemplateMenuId(null); setShowColumnModal(false); setShowColPopover(false);
        setShowBatchShotsFillModal(false); setShowMovePositionModal(false);
        setShowCommandPalette(false);
        setPlanModalDraft(null); setEditingShot(null); setConfirmDialog(null);
        setProjectMenu(null); setFolderMenuId(null);
        setFullscreenImage(null);
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (currentUserRef.current || accessKeyRef.current) {
          if (persistTimerRef.current) {
            flushPersist(false);
            setToast("正在保存更改…");
          } else if (saveState === "保存失败") {
            setSaveState("保存中…");
            void saveWorkspaceNow(latestWorkspaceRef.current, false);
          } else {
            setToast("当前已是最新保存状态");
          }
        }
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setShowCommandPalette((v) => {
          if (!v) {
            setCommandQuery("");
            setCommandIndex(0);
          }
          return !v;
        });
        return;
      }
      if (event.key === "/") {
        const target = event.target as HTMLElement | null;
        const isTyping = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
        if (screen === "projects" && !isTyping) {
          event.preventDefault();
          searchInputRef.current?.focus();
          searchInputRef.current?.select();
          return;
        }
      }
      if (fullscreenImage && !showScreeningModal) {
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          stepFullscreenImage(-1);
          return;
        }
        if (event.key === "ArrowRight") {
          event.preventDefault();
          stepFullscreenImage(1);
          return;
        }
      }
      if (event.altKey && event.key.toLowerCase() === "n" && screen === "project" && tab === "分镜制作") {
        event.preventDefault(); addShot();
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
        const target = event.target as HTMLElement | null;
        const isInput = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA");
        if (!isInput) {
          event.preventDefault();
          if (event.shiftKey) redo(); else undo();
        }
      } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "y") {
        const target = event.target as HTMLElement | null;
        const isInput = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA");
        if (!isInput) {
          event.preventDefault();
          redo();
        }
      }
    };
    const handleDocumentClick = () => {
      setActiveColMenu(null);
      setShowAddColPopover(false);
      setShowColPopover(false);
      setTopMoreMenu(false);
      setStoryboardSettingsMenu(false);
      setNewMenu(false);
      setSettingsMenu(null);
      setSelectionMenu(false);
      setNewProjectMenu(false);
      setProjectMenu(null);
      setFolderMenuId(null);
      setTemplateMenuId(null);
      setShowPlanAddToMenu(false);
      setOpenPlanMenuScene(null);
      setShowPlanDisplayMenu(false);
      setShowMoveMenu(false);
      setShowCopyMenu(false);
      setShowCopyTargetList(false);
      setShowSortMenu(false);
    };
    window.addEventListener("paste", handlePaste);
    window.addEventListener("keydown", handleKey);
    window.addEventListener("click", handleDocumentClick);
    return () => {
      window.removeEventListener("paste", handlePaste);
      window.removeEventListener("keydown", handleKey);
      window.removeEventListener("click", handleDocumentClick);
    };
  }, [hoveredImageId, selectedImageId, screen, tab, project?.id, workspace, historyIndex, history.length, fullscreenImage, showScreeningModal, saveState]);

  const workspaceVersionRef = useRef<string>("");
  const hasLocalEditsSinceBootRef = useRef(false);
  const lastSyncAtRef = useRef(0);
  const syncInFlightRef = useRef(false);

  async function loadWorkspace(user: PublicUser, legacyKey = "") {
    const cacheKey = user.id;

    const applyWorkspaceData = (data: Workspace, preserveCurrentView: boolean) => {
      let targetProjectId = "";
      let targetTab = "分镜制作";
      let targetScreen: "projects" | "project" | "export" = "projects";

      if (preserveCurrentView) {
        const curActiveId = latestWorkspaceRef.current.activeProjectId;
        const active = data.projects.find((item) => item.id === curActiveId)
          || data.projects.find((item) => item.id === data.activeProjectId)
          || data.projects[0];
        const loadedWs = { ...data, activeProjectId: active?.id || data.activeProjectId };
        latestWorkspaceRef.current = loadedWs;
        setWorkspace(loadedWs);
        setAccessKey(legacyKey);
        setAuthError("");
        return;
      }

      if (typeof window !== "undefined") {
        const params = new URLSearchParams(window.location.search);
        const urlPId = params.get("project");
        const urlTab = params.get("tab");
        const urlScreen = params.get("screen");

        const savedScreen = localStorage.getItem("mediastory-last-screen");
        const savedProject = localStorage.getItem("mediastory-last-project");
        const savedTab = localStorage.getItem("mediastory-last-tab");

        if (urlPId && data.projects.some((p) => p.id === urlPId)) {
          targetProjectId = urlPId;
          targetScreen = urlScreen === "export" ? "export" : "project";
          if (urlTab && ["分镜制作", "故事板", "拍摄计划", "拍摄通告"].includes(urlTab)) {
            targetTab = urlTab;
          }
        } else if (savedScreen && savedScreen !== "projects" && savedProject && data.projects.some((p) => p.id === savedProject)) {
          targetProjectId = savedProject;
          targetScreen = savedScreen === "export" ? "export" : "project";
          if (savedTab && ["分镜制作", "故事板", "拍摄计划", "拍摄通告"].includes(savedTab)) {
            targetTab = savedTab;
          }
        }
      }

      const active = (targetProjectId && data.projects.find((item) => item.id === targetProjectId))
        || data.projects.find((item) => item.id === data.activeProjectId)
        || data.projects[0];

      const loadedWs = { ...data, activeProjectId: active?.id || data.activeProjectId };
      latestWorkspaceRef.current = loadedWs;
      setWorkspace(loadedWs);
      setColumnSettings(normalizeColumns(active?.columnSettings));

      if (targetProjectId && active) {
        setScreen(targetScreen);
        setTab(targetTab);
        if (typeof window !== "undefined") {
          const qs = `?project=${encodeURIComponent(active.id)}&tab=${encodeURIComponent(targetTab)}${targetScreen === "export" ? "&screen=export" : ""}`;
          window.history.replaceState(null, "", qs);
          localStorage.setItem("mediastory-last-screen", targetScreen);
          localStorage.setItem("mediastory-last-project", active.id);
          localStorage.setItem("mediastory-last-tab", targetTab);
        }
      }

      setAccessKey(legacyKey);
      if (typeof window !== "undefined") {
        localStorage.setItem("mediastory-has-session", "1");
      }
      setAuthError("");
    };

    const cachedPromise = idbGetWorkspace(cacheKey);
    let bootPromise: Promise<BootFetchResult> | null = null;
    if (typeof window !== "undefined" && window.__MS_BOOT_FETCH__) {
      bootPromise = window.__MS_BOOT_FETCH__;
      window.__MS_BOOT_FETCH__ = undefined;
    }

    let hydratedFromCache = false;
    const cached = await cachedPromise;
    if (cached) {
      hydratedFromCache = true;
      workspaceVersionRef.current = cached.version || "";
      applyWorkspaceData(cached.workspace, false);
      setLoading(false);
    } else {
      setLoading(true);
    }

    try {
      let netRes: BootFetchResult = null;
      if (bootPromise) {
        netRes = await bootPromise;
      } else {
        const headers: Record<string, string> = {};
        if (legacyKey) headers["x-access-key"] = legacyKey;
        if (hydratedFromCache && workspaceVersionRef.current) {
          headers["x-workspace-version"] = workspaceVersionRef.current;
        }
        const res = await fetch("/api/workspace", { headers, credentials: "same-origin" });
        if (!res.ok) {
          netRes = { ok: false, status: res.status, version: "" };
        } else {
          const version = res.headers.get("x-workspace-version") || res.headers.get("etag") || "";
          const data = await res.json() as Workspace & { unchanged?: boolean; version?: string };
          netRes = { ok: true, status: res.status, version, data };
        }
      }

      if (!netRes) {
        throw new Error("无法读取项目数据");
      }
      if (!netRes.ok) {
        throw new Error(netRes.status === 401 ? "登录状态已失效，请重新登录" : "无法读取项目数据");
      }

      if (netRes.data?.unchanged && !hydratedFromCache) {
        if (typeof window !== "undefined") localStorage.removeItem("mediastory-ws-version");
        const headers: Record<string, string> = {};
        if (legacyKey) headers["x-access-key"] = legacyKey;
        const fullRes = await fetch("/api/workspace", { headers, credentials: "same-origin" });
        if (!fullRes.ok) throw new Error(fullRes.status === 401 ? "登录状态已失效，请重新登录" : "无法读取项目数据");
        const version = fullRes.headers.get("x-workspace-version") || fullRes.headers.get("etag") || "";
        const data = await fullRes.json() as Workspace & { unchanged?: boolean; version?: string };
        netRes = { ok: true, status: fullRes.status, version, data };
      }

      if (netRes.data?.unchanged) {
        const ver = netRes.version || netRes.data.version || workspaceVersionRef.current;
        workspaceVersionRef.current = ver;
        if (typeof window !== "undefined" && ver) {
          localStorage.setItem("mediastory-ws-version", ver);
        }
        lastSyncAtRef.current = Date.now();
        return;
      }

      if (netRes.data) {
        const ver = netRes.version || "";
        workspaceVersionRef.current = ver;
        lastSyncAtRef.current = Date.now();
        if (typeof window !== "undefined" && ver) {
          localStorage.setItem("mediastory-ws-version", ver);
        }
        void idbSetWorkspace(cacheKey, ver, netRes.data);
        if (!hydratedFromCache || (!hasLocalEditsSinceBootRef.current && !persistTimerRef.current && !isSavingRef.current)) {
          applyWorkspaceData(netRes.data, hydratedFromCache);
        }
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : "加载失败";
      const isAuthFail = msg.includes("登录状态已失效");
      if (!hydratedFromCache || isAuthFail) {
        if (isAuthFail) {
          if (typeof window !== "undefined") {
            localStorage.removeItem("mediastory-has-session");
            localStorage.removeItem("mediastory-key");
            localStorage.removeItem("mediastory-ws-version");
            sessionStorage.removeItem("mediastory-key");
            document.cookie = "mediastory-key=; path=/; max-age=0";
          }
          void idbDeleteWorkspace(cacheKey);
          setCurrentUser(null);
          setAccessKey("");
          setAuthError(msg);
        } else {
          setToast(msg);
        }
      }
    } finally {
      setLoading(false);
    }
  }

  // 防抖 + 串行保存 + 离开刷新 + 切回同步
  const persistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestWorkspaceRef = useRef<Workspace>(workspace);
  const isSavingRef = useRef(false);
  const pendingSaveRef = useRef<{ ws: Workspace; force: boolean } | null>(null);
  const accessKeyRef = useRef(accessKey);
  accessKeyRef.current = accessKey;

  const refreshCollab = async () => {
    if (!currentUserRef.current && !accessKeyRef.current) return;
    setCollabLoading(true);
    try {
      const headers: Record<string, string> = {};
      if (accessKeyRef.current) headers["x-access-key"] = accessKeyRef.current;
      const res = await fetch("/api/collab", { headers, credentials: "same-origin" });
      if (!res.ok) return;
      const data = (await res.json().catch(() => ({}))) as {
        contacts?: ContactItem[];
        sharesByProject?: Record<string, OutgoingShareItem[]>;
        sharedWithMe?: SharedWithMeItem[];
      };
      setContacts(Array.isArray(data.contacts) ? data.contacts : []);
      setSharesByProject(data.sharesByProject && typeof data.sharesByProject === "object" ? data.sharesByProject : {});
      setSharedWithMe(Array.isArray(data.sharedWithMe) ? data.sharedWithMe : []);
    } catch {
      // ignore transient network failure
    } finally {
      setCollabLoading(false);
    }
  };

  useEffect(() => {
    if (currentUser?.id) {
      void refreshCollab();
    } else {
      setContacts([]);
      setSharesByProject({});
      setSharedWithMe([]);
      setActiveSharedMeta(null);
      setActiveSharedProject(null);
    }
  }, [currentUser?.id]);

  const openSharedProject = async (item: SharedWithMeItem) => {
    flushPersist(true);
    setToast(`正在打开共享项目「${item.projectName}」…`);
    try {
      const headers: Record<string, string> = {};
      if (accessKeyRef.current) headers["x-access-key"] = accessKeyRef.current;
      const res = await fetch(
        `/api/collab?ownerId=${encodeURIComponent(item.owner.id)}&projectId=${encodeURIComponent(item.projectId)}`,
        { headers, credentials: "same-origin" },
      );
      const data = (await res.json().catch(() => ({}))) as {
        project?: Project;
        owner?: { id: string; username: string; displayName: string };
        ownerVersion?: string;
        shareRole?: "editor" | "viewer";
        shareId?: string;
        error?: string;
      };
      if (!res.ok || !data.project) {
        setToast(data.error || "无法打开共享项目");
        return;
      }
      const meta = {
        shareId: data.shareId || item.shareId,
        ownerId: data.owner?.id || item.owner.id,
        ownerName: data.owner?.displayName || item.owner.displayName,
        ownerUsername: data.owner?.username || item.owner.username,
        projectId: data.project.id,
        role: data.shareRole || item.role,
        ownerVersion: data.ownerVersion || item.ownerVersion,
      };
      activeSharedMetaRef.current = meta;
      activeSharedProjectRef.current = data.project;
      setActiveSharedMeta(meta);
      setActiveSharedProject(data.project);
      setColumnSettings(normalizeColumns(data.project.columnSettings));
      setTab("分镜制作");
      setScreen("project");
      resetHistory();
      setSaveState(meta.role === "viewer" ? "仅查看" : "已保存");
      setToast(`已进入「${data.project.name}」（${meta.role === "editor" ? "共同编辑" : "仅查看"}）`);
    } catch {
      setToast("打开共享项目失败，请检查网络");
    }
  };

  const exitSharedProject = () => {
    activeSharedMetaRef.current = null;
    activeSharedProjectRef.current = null;
    setActiveSharedMeta(null);
    setActiveSharedProject(null);
    setSaveState("已保存");
    void refreshCollab();
  };

  useEffect(() => {
    if (!activeSharedMeta || screen === "projects" || screen === "contacts") return;
    const poll = () => {
      const meta = activeSharedMetaRef.current;
      if (!meta || document.visibilityState === "hidden" || persistTimerRef.current || isSavingRef.current) return;
      const headers: Record<string, string> = {};
      if (accessKeyRef.current) headers["x-access-key"] = accessKeyRef.current;
      if (meta.ownerVersion) headers["x-owner-version"] = meta.ownerVersion;
      void fetch(
        `/api/collab?ownerId=${encodeURIComponent(meta.ownerId)}&projectId=${encodeURIComponent(meta.projectId)}`,
        { headers, credentials: "same-origin" },
      )
        .then((r) => (r.ok ? r.json() : null))
        .then((data: { unchanged?: boolean; project?: Project; ownerVersion?: string; shareRole?: "editor" | "viewer" } | null) => {
          if (!data || data.unchanged || !data.project) return;
          if (persistTimerRef.current || isSavingRef.current) return;
          const nextMeta = {
            ...meta,
            ownerVersion: data.ownerVersion || meta.ownerVersion,
            role: data.shareRole || meta.role,
          };
          activeSharedMetaRef.current = nextMeta;
          activeSharedProjectRef.current = data.project;
          setActiveSharedMeta(nextMeta);
          setActiveSharedProject(data.project);
        })
        .catch(() => {});
    };
    const timer = window.setInterval(poll, 8000);
    return () => window.clearInterval(timer);
  }, [activeSharedMeta?.ownerId, activeSharedMeta?.projectId, screen]);

  async function saveWorkspaceNow(targetWs: Workspace, keepalive = false, force = false) {
    const sharedMeta = activeSharedMetaRef.current;
    if (sharedMeta) {
      if (sharedMeta.role !== "editor") {
        setSaveState("仅查看");
        return;
      }
      const sharedProj =
        targetWs.projects.find((p) => p.id === sharedMeta.projectId) ||
        activeSharedProjectRef.current;
      if (!sharedProj) return;
      isSavingRef.current = true;
      try {
        const headers: Record<string, string> = { "content-type": "application/json" };
        if (accessKeyRef.current) headers["x-access-key"] = accessKeyRef.current;
        const res = await fetch("/api/collab", {
          method: "PUT",
          headers,
          credentials: "same-origin",
          body: JSON.stringify({
            ownerId: sharedMeta.ownerId,
            project: sharedProj,
            ownerVersion: sharedMeta.ownerVersion,
            force,
          }),
          keepalive,
        });
        if (res.status === 409) {
          setSaveState("版本冲突");
          if (!keepalive) {
            const cData = (await res.json().catch(() => ({}))) as { serverVersion?: string };
            setConfirmDialog({
              title: "检测到协作者同时编辑",
              message: "该项目刚刚被其他协作者保存更新。请选择拉取对方最新版本，或用你的版本覆盖。",
              cancelLabel: "拉取最新版本",
              confirmLabel: "保留本地并覆盖",
              onCancel: () => {
                void (async () => {
                  const r = await fetch(
                    `/api/collab?ownerId=${encodeURIComponent(sharedMeta.ownerId)}&projectId=${encodeURIComponent(sharedMeta.projectId)}`,
                    { credentials: "same-origin" },
                  );
                  const d = (await r.json().catch(() => ({}))) as { project?: Project; ownerVersion?: string };
                  if (r.ok && d.project) {
                    const nm = { ...sharedMeta, ownerVersion: d.ownerVersion || cData.serverVersion || "" };
                    activeSharedMetaRef.current = nm;
                    activeSharedProjectRef.current = d.project;
                    setActiveSharedMeta(nm);
                    setActiveSharedProject(d.project);
                    setSaveState("已保存");
                    setToast("已拉取协作者最新版本");
                  }
                })();
              },
              onConfirm: () => {
                setSaveState("保存中…");
                void saveWorkspaceNow(latestWorkspaceRef.current, false, true);
              },
            });
          }
          return;
        }
        if (!res.ok) {
          const eData = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(eData.error || "保存失败");
        }
        const okData = (await res.json().catch(() => ({}))) as { ownerVersion?: string };
        if (okData.ownerVersion) {
          const nm = { ...sharedMeta, ownerVersion: okData.ownerVersion };
          activeSharedMetaRef.current = nm;
          setActiveSharedMeta(nm);
        }
        setSaveState("已保存");
      } catch (err) {
        setSaveState("保存失败");
        if (!keepalive) {
          setToast(err instanceof Error ? err.message : "协作保存失败");
        }
      } finally {
        isSavingRef.current = false;
      }
      return;
    }

    const user = currentUserRef.current;
    const key = accessKeyRef.current;
    if (!user && !key) return;
    const cacheKey = user?.id || key;
    if (isSavingRef.current && !keepalive) {
      // Queue latest edits strictly sequentially so we never fire overlapping PUTs or self-conflict (409)
      pendingSaveRef.current = { ws: targetWs, force: force || Boolean(pendingSaveRef.current?.force) };
      return;
    }
    isSavingRef.current = true;
    try {
      const headers: Record<string, string> = {
        "content-type": "application/json",
      };
      if (key) headers["x-access-key"] = key;
      if (force) {
        headers["x-force-save"] = "1";
      } else if (workspaceVersionRef.current) {
        headers["x-workspace-version"] = workspaceVersionRef.current;
      }
      const res = await fetch("/api/workspace", {
        method: "PUT",
        headers,
        credentials: "same-origin",
        body: JSON.stringify(targetWs),
        keepalive,
      });
      if (res.status === 409) {
        const conflictData = await res.json().catch(() => ({})) as { serverVersion?: string; serverUpdatedAt?: string };
        setSaveState("版本冲突");
        if (!keepalive) {
          const remoteTime = conflictData.serverUpdatedAt
            ? new Date(conflictData.serverUpdatedAt).toLocaleString("zh-CN", { hour12: false })
            : "较新版本";
          setConfirmDialog({
            title: "检测到多端编辑冲突",
            message: `服务器已存在其他设备保存的更新（${remoteTime}）。为避免覆盖对方修改，请选择处理方式：`,
            cancelLabel: "拉取最新版本",
            confirmLabel: "保留本地并覆盖",
            onCancel: () => {
              void (async () => {
                try {
                  const freshHeaders: Record<string, string> = {};
                  if (key) freshHeaders["x-access-key"] = key;
                  const freshRes = await fetch("/api/workspace", { headers: freshHeaders, credentials: "same-origin" });
                  if (!freshRes.ok) throw new Error("拉取失败");
                  const fresh = await freshRes.json() as Workspace;
                  const ver = freshRes.headers.get("X-Workspace-Version") || conflictData.serverVersion || "";
                  if (ver) {
                    workspaceVersionRef.current = ver;
                    if (typeof window !== "undefined") localStorage.setItem("mediastory-ws-version", ver);
                  }
                  latestWorkspaceRef.current = fresh;
                  setWorkspace(fresh);
                  resetHistory();
                  setSaveState("已保存");
                  void idbSetWorkspace(cacheKey, workspaceVersionRef.current, fresh);
                  setToast("已拉取服务器最新版本");
                } catch {
                  setToast("拉取最新版本失败，请稍后重试");
                }
              })();
            },
            onConfirm: () => {
              setSaveState("保存中…");
              void saveWorkspaceNow(latestWorkspaceRef.current, false, true);
            },
          });
        }
        return;
      }
      if (!res.ok) {
        if (res.status === 413) {
          const errBody = await res.json().catch(() => ({})) as { error?: string; code?: string };
          if (errBody.code === "QUOTA_EXCEEDED") {
            throw new Error(errBody.error || "存储空间已超出配额上限");
          }
          throw new Error("内容体积过大");
        }
        throw new Error("保存失败");
      }
      const result = await res.json().catch(() => null) as {
        updatedAt?: string;
        version?: string;
        replacedMedia?: ReplacedMediaItem[];
      } | null;

      let wsForCache = targetWs;
      if (result?.updatedAt) {
        wsForCache = { ...targetWs, updatedAt: result.updatedAt };
      }
      if (result?.replacedMedia?.length) {
        const appliedCache = applyReplacedMediaToWorkspace(wsForCache, result.replacedMedia);
        wsForCache = appliedCache.next;

        const appliedLatest = applyReplacedMediaToWorkspace(latestWorkspaceRef.current, result.replacedMedia);
        if (appliedLatest.changed) {
          const withUpdatedAt = result.updatedAt && latestWorkspaceRef.current === targetWs
            ? { ...appliedLatest.next, updatedAt: result.updatedAt }
            : appliedLatest.next;
          latestWorkspaceRef.current = withUpdatedAt;
          setWorkspace((prev) => applyReplacedMediaToWorkspace(prev, result.replacedMedia!).next);
        } else if (result.updatedAt && latestWorkspaceRef.current === targetWs) {
          latestWorkspaceRef.current = wsForCache;
        }
      } else if (result?.updatedAt && latestWorkspaceRef.current === targetWs) {
        latestWorkspaceRef.current = wsForCache;
      }

      if (result?.version) {
        workspaceVersionRef.current = result.version;
        if (typeof window !== "undefined") {
          localStorage.setItem("mediastory-ws-version", result.version);
        }
      }
      lastSyncAtRef.current = Date.now();
      void idbSetWorkspace(cacheKey, workspaceVersionRef.current, wsForCache);
      setSaveState("已保存");
    } catch (err) {
      setSaveState("保存失败");
      if (!keepalive) {
        const msg = err instanceof Error ? err.message : "";
        setToast(
          msg.includes("存储空间超出上限") || msg.includes("配额")
            ? msg
            : msg === "内容体积过大"
              ? "图片体积过大导致保存失败，请精简图片"
              : "同步保存失败，请检查网络后重试",
        );
      }
    } finally {
      isSavingRef.current = false;
      const queued = pendingSaveRef.current;
      if (queued && !keepalive) {
        pendingSaveRef.current = null;
        void saveWorkspaceNow(latestWorkspaceRef.current, false, queued.force);
      }
    }
  }

  function flushPersist(keepalive = false) {
    if (persistTimerRef.current) {
      clearTimeout(persistTimerRef.current);
      persistTimerRef.current = null;
      void saveWorkspaceNow(latestWorkspaceRef.current, keepalive);
    }
  }

  function persist(next: Workspace) {
    const sharedMeta = activeSharedMetaRef.current;
    if (sharedMeta) {
      if (sharedMeta.role !== "editor") {
        setToast("当前为仅查看权限，无法保存修改");
        return;
      }
      const nextSharedProj = next.projects.find((p) => p.id === sharedMeta.projectId);
      if (nextSharedProj) {
        activeSharedProjectRef.current = nextSharedProj;
        setActiveSharedProject(nextSharedProj);
      }
      if (persistTimerRef.current) clearTimeout(persistTimerRef.current);
      latestWorkspaceRef.current = next;
      setSaveState("保存中…");
      persistTimerRef.current = setTimeout(() => {
        persistTimerRef.current = null;
        void saveWorkspaceNow(latestWorkspaceRef.current, false);
      }, 350);
      return;
    }
    if (persistTimerRef.current) clearTimeout(persistTimerRef.current);
    hasLocalEditsSinceBootRef.current = true;
    latestWorkspaceRef.current = next;
    setWorkspace(next);
    setSaveState("保存中…");
    persistTimerRef.current = setTimeout(() => {
      persistTimerRef.current = null;
      void saveWorkspaceNow(latestWorkspaceRef.current, false);
    }, 350);
  }

  useEffect(() => {
    const handlePageHide = () => flushPersist(true);
    const pollRemoteIfNeeded = () => {
      if (document.visibilityState === "hidden") return;
      const user = currentUserRef.current;
      const key = accessKeyRef.current;
      const cacheKey = user?.id || key;
      if (activeSharedMetaRef.current) return;
      if ((!user && !key) || persistTimerRef.current || isSavingRef.current || syncInFlightRef.current || saveStateRef.current === "版本冲突") return;
      const now = Date.now();
      if (now - lastSyncAtRef.current < 3000) return;
      lastSyncAtRef.current = now;
      syncInFlightRef.current = true;
      void (async () => {
        try {
          const headers: Record<string, string> = {};
          if (key) headers["x-access-key"] = key;
          if (workspaceVersionRef.current) headers["x-workspace-version"] = workspaceVersionRef.current;
          const res = await fetch("/api/workspace", { headers, credentials: "same-origin" });
          if (!res.ok) return;
          const ver = res.headers.get("x-workspace-version") || res.headers.get("etag") || "";
          const remote = await res.json() as Workspace & { unchanged?: boolean; version?: string };
          if (remote?.unchanged) {
            if (ver) {
              workspaceVersionRef.current = ver;
              if (typeof window !== "undefined") localStorage.setItem("mediastory-ws-version", ver);
            }
            return;
          }
          const prevVer = workspaceVersionRef.current;
          if (persistTimerRef.current || isSavingRef.current || saveStateRef.current === "版本冲突") return;
          if (ver) {
            workspaceVersionRef.current = ver;
            if (typeof window !== "undefined") localStorage.setItem("mediastory-ws-version", ver);
          }
          if (remote?.projects && (ver !== prevVer || (remote.updatedAt && remote.updatedAt !== latestWorkspaceRef.current.updatedAt))) {
            const curActiveId = latestWorkspaceRef.current.activeProjectId;
            const mergedActive = remote.projects.some((p) => p.id === curActiveId) ? curActiveId : remote.activeProjectId;
            const nextWs = { ...remote, activeProjectId: mergedActive };
            latestWorkspaceRef.current = nextWs;
            setWorkspace(nextWs);
            void idbSetWorkspace(cacheKey, workspaceVersionRef.current, remote);
          }
        } catch {}
        finally {
          syncInFlightRef.current = false;
        }
      })();
    };
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "hidden") {
        flushPersist(true);
        return;
      }
      pollRemoteIfNeeded();
    };
    const pollTimer = window.setInterval(pollRemoteIfNeeded, 15000);
    window.addEventListener("pagehide", handlePageHide);
    window.addEventListener("beforeunload", handlePageHide);
    window.addEventListener("focus", handleVisibilityOrFocus);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    return () => {
      window.clearInterval(pollTimer);
      window.removeEventListener("pagehide", handlePageHide);
      window.removeEventListener("beforeunload", handlePageHide);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
    };
  }, []);

  function pushHistory(shots: Shot[], cols: ColumnSetting[]) {
    if (historyIndex < 0) {
      // 第一次操作：先保存初始快照，再保存当前操作
      setHistory([{ shots: project?.shots ?? [], columnSettings: project?.columnSettings ?? columnSettings }, { shots, columnSettings: cols }]);
      setHistoryIndex(1);
      return;
    }
    setHistory((prev) => {
      const upToCurrent = prev.slice(0, historyIndex + 1);
      return [...upToCurrent, { shots, columnSettings: cols }].slice(-30);
    });
    setHistoryIndex((prev) => Math.min(prev + 1, 29));
  }

  function undo() {
    if (historyIndex <= 0 || !project) return;
    const targetIndex = historyIndex - 1;
    const target = history[targetIndex];
    if (!target) return;
    setHistoryIndex(targetIndex);
    setColumnSettings(target.columnSettings);
    void persist({
      ...workspace,
      projects: workspace.projects.map((p) => p.id === project.id ? { ...p, shots: target.shots, columnSettings: target.columnSettings } : p),
    });
    setToast("已撤回操作");
  }

  function redo() {
    if (historyIndex >= history.length - 1 || !project) return;
    const targetIndex = historyIndex + 1;
    const target = history[targetIndex];
    if (!target) return;
    setHistoryIndex(targetIndex);
    setColumnSettings(target.columnSettings);
    void persist({
      ...workspace,
      projects: workspace.projects.map((p) => p.id === project.id ? { ...p, shots: target.shots, columnSettings: target.columnSettings } : p),
    });
    setToast("已重做操作");
  }

  function hideColumn(key: string) {
    const next = columnSettings.map((c) => c.key === key ? { ...c, visible: false } : c);
    commitColumns(next);
    const col = columnSettings.find((c) => c.key === key);
    setToast(`已隐藏“${col?.label || "此"}”列（可在列设置中恢复）`);
  }

  async function handleAuthenticatedUser(user: PublicUser) {
    if (typeof window !== "undefined") {
      localStorage.setItem("mediastory-has-session", "1");
      localStorage.removeItem("mediastory-key");
      localStorage.removeItem("mediastory-ws-version");
      sessionStorage.removeItem("mediastory-key");
      document.cookie = "mediastory-key=; path=/; max-age=0";
    }
    workspaceVersionRef.current = "";
    hasLocalEditsSinceBootRef.current = false;
    currentUserRef.current = user;
    setCurrentUser(user);
    setAccessKey("");
    setAuthError("");
    setScreen("projects");
    await loadWorkspace(user, "");
  }

  async function handleUpdateAvatar(nextAvatar: string) {
    if (savingAvatar) return;
    setSavingAvatar(true);
    try {
      const headers: Record<string, string> = { "content-type": "application/json" };
      if (accessKeyRef.current) headers["x-access-key"] = accessKeyRef.current;
      const res = await fetch("/api/auth", {
        method: "POST",
        headers,
        credentials: "same-origin",
        body: JSON.stringify({ action: "update-profile", avatar: nextAvatar }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; user?: PublicUser; error?: string };
      if (!res.ok || !data.user) {
        setToast(data.error || "更新头像失败");
        return;
      }
      currentUserRef.current = data.user;
      setCurrentUser(data.user);
      setToast("头像已更新");
    } catch {
      setToast("更新头像失败，请检查网络");
    } finally {
      setSavingAvatar(false);
    }
  }

  function handleAvatarFileSelect(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setToast("请选择图片文件（PNG / JPG / WebP）");
      return;
    }
    if (file.size > 6_000_000) {
      setToast("头像图片不能超过 6 MB");
      return;
    }
    void compressImageFile(file, { maxDim: 256, quality: 0.88, preserveAlphaPng: true, bypassBytes: 30_000 })
      .then((dataUrl) => handleUpdateAvatar(dataUrl))
      .catch(() => setToast("头像读取失败，请换一张图片重试"));
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (pwdSaving) return;
    setPwdError("");
    setPwdSuccess("");
    if (!pwdCurrent || !pwdNew) {
      setPwdError("请填写当前密码和新密码");
      return;
    }
    if (pwdNew.length < 6) {
      setPwdError("新密码长度至少为 6 位");
      return;
    }
    if (pwdNew !== pwdConfirm) {
      setPwdError("两次输入的新密码不一致");
      return;
    }
    setPwdSaving(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          action: "change-password",
          currentPassword: pwdCurrent,
          newPassword: pwdNew,
        }),
      });
      const data = await res.json().catch(() => ({})) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setPwdError(data.error || "修改失败");
        return;
      }
      setPwdCurrent("");
      setPwdNew("");
      setPwdConfirm("");
      setPwdSuccess("密码已更新");
      setToast("密码已成功修改");
    } catch {
      setPwdError("网络错误，请稍后重试");
    } finally {
      setPwdSaving(false);
    }
  }

  function handleLogout() {
    const prevCacheKey = currentUserRef.current?.id || accessKeyRef.current;
    setShowAccountMenu(false);
    setShowAccountModal(false);
    setShowAdminUsersModal(false);
    setShowPwdForm(false);
    setPwdCurrent("");
    setPwdNew("");
    setPwdConfirm("");
    setPwdError("");
    setPwdSuccess("");
    workspaceVersionRef.current = "";
    hasLocalEditsSinceBootRef.current = false;
    void fetch("/api/auth", {
      method: "POST",
      headers: { "content-type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ action: "logout" }),
    }).catch(() => {});
    if (typeof window !== "undefined") {
      localStorage.removeItem("mediastory-has-session");
      localStorage.removeItem("mediastory-key");
      localStorage.removeItem("mediastory-ws-version");
      sessionStorage.removeItem("mediastory-key");
      document.cookie = "mediastory-key=; path=/; max-age=0";
      localStorage.removeItem("mediastory-last-screen");
      localStorage.removeItem("mediastory-last-project");
      localStorage.removeItem("mediastory-last-tab");
      window.history.replaceState(null, "", window.location.pathname);
      window.__MS_BOOT_FETCH__ = undefined;
    }
    if (prevCacheKey) void idbDeleteWorkspace(prevCacheKey);
    currentUserRef.current = null;
    setCurrentUser(null);
    setAccessKey("");
    latestWorkspaceRef.current = emptyWorkspace;
    setWorkspace(emptyWorkspace);
    resetHistory();
    setScreen("projects");
  }

  useEffect(() => {
    if (!showAccountModal) return;
    let active = true;
    const headers: Record<string, string> = {};
    if (accessKeyRef.current) headers["x-access-key"] = accessKeyRef.current;
    void fetch("/api/auth", { headers, credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { storage?: { usedBytes: number; quotaMb: number; isUnlimited: boolean } } | null) => {
        if (active && d?.storage) setUserStorage(d.storage);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [showAccountModal]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setShowAccountMenu(false);
      }
    }
    if (showAccountMenu) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [showAccountMenu]);

  useEffect(() => {
    if (screen !== "export") return;
    if (project) setBrandLogo(project.cover?.client || project.client || "ulefone");
    const el = printStageRef.current;
    if (!el) return;
    const updateFit = () => {
      const pageW = orientation === "竖" ? 794 : 1123;
      const availW = Math.max(320, el.clientWidth - 32);
      const next = Math.min(orientation === "竖" ? 1.25 : 1.35, Math.max(0.36, Math.floor((availW / pageW) * 100) / 100));
      setExportFitScale(next);
    };
    updateFit();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(updateFit) : null;
    if (ro) ro.observe(el);
    window.addEventListener("resize", updateFit);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", updateFit);
    };
  }, [screen, orientation]);

  function updateProject(patch: Partial<Project>, recordHistory = true) {
    if (activeSharedMetaRef.current && activeSharedProjectRef.current) {
      if (activeSharedMetaRef.current.role !== "editor") {
        setToast("当前为仅查看权限，无法修改");
        return;
      }
      const curShared = activeSharedProjectRef.current;
      if (recordHistory) {
        const nextShots = patch.shots !== undefined ? patch.shots : curShared.shots;
        const nextCols = patch.columnSettings !== undefined ? patch.columnSettings : columnSettings;
        pushHistory(nextShots, nextCols);
      }
      const nextShared = { ...curShared, ...patch };
      void persist({ ...workspace, projects: [nextShared], activeProjectId: nextShared.id });
      return;
    }
    const curWs = latestWorkspaceRef.current;
    const curProj = curWs.projects.find((p) => p.id === curWs.activeProjectId) ?? curWs.projects[0];
    if (!curProj) return;
    if (recordHistory) {
      const nextShots = patch.shots !== undefined ? patch.shots : curProj.shots;
      const nextCols = patch.columnSettings !== undefined ? patch.columnSettings : columnSettings;
      pushHistory(nextShots, nextCols);
    }
    void persist({ ...curWs, projects: curWs.projects.map((p) => p.id === curProj.id ? { ...p, ...patch } : p) });
  }

  function commitColumns(next: ColumnSetting[]) {
    setColumnSettings(next);
    updateProject({ columnSettings: next });
  }

  function startColResize(e: React.MouseEvent, colKey: string, initialWidth?: number) {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const measuredW = e.currentTarget.parentElement?.getBoundingClientRect().width;
    const startW = Math.round(measuredW || initialWidth || (colKey === "image" ? 240 : 120));
    setResizingColKey(colKey);
    if (typeof document !== "undefined") {
      document.body.classList.add("is-resizing-col");
    }

    let currentW = startW;

    const onMouseMove = (moveEvent: MouseEvent) => {
      moveEvent.preventDefault();
      const deltaX = moveEvent.clientX - startX;
      const targetCol = columnSettings.find((c) => c.key === colKey) || { key: colKey };
      const minW = getMinColWidth(targetCol);
      const nextW = Math.max(minW, Math.round(startW + deltaX));
      currentW = nextW;
      setColumnSettings((prev) =>
        prev.map((c) => (c.key === colKey ? { ...c, width: nextW } : c))
      );
    };

    const onMouseUp = () => {
      if (typeof document !== "undefined") {
        document.body.classList.remove("is-resizing-col");
      }
      setResizingColKey(null);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);

      setColumnSettings((latest) => {
        const updated = latest.map((c) => (c.key === colKey ? { ...c, width: currentW } : c));
        if (project) {
          updateProject({ columnSettings: updated });
        }
        return updated;
      });
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  }

  function updateColumn(key: string, patch: Partial<ColumnSetting>) {
    commitColumns(columnSettings.map((column) => column.key === key ? { ...column, ...patch } : column));
  }

  function moveColumnOrder(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= columnSettings.length) return;
    const next = [...columnSettings];
    const [removed] = next.splice(index, 1);
    next.splice(targetIndex, 0, removed);
    commitColumns(next);
  }

  function reorderColumnByKey(sourceKey: string, targetKey: string, side: "before" | "after") {
    if (!sourceKey || !targetKey || sourceKey === targetKey) return;
    const fromIdx = columnSettings.findIndex((c) => c.key === sourceKey);
    if (fromIdx < 0) return;
    const next = [...columnSettings];
    const [moved] = next.splice(fromIdx, 1);
    const targetIdx = next.findIndex((c) => c.key === targetKey);
    if (targetIdx < 0) return;
    const insertIdx = side === "after" ? targetIdx + 1 : targetIdx;
    next.splice(insertIdx, 0, moved);
    commitColumns(next);
  }

  function handleAddCustomCol() {
    if (!newColName.trim()) return;
    const next = [...columnSettings, {
      key: uid("column"),
      label: newColName.trim(),
      width: 150,
      visible: true,
      custom: true,
    }];
    commitColumns(next);
    setNewColName("");
    setToast(`已添加列“${newColName.trim()}”`);
  }

  function addCustomColumn() {
    setShowColumnModal(true);
  }

  function saveColumnTemplate() {
    setTemplateNameInput(`${project?.name || "自定义"}列模板`);
    setShowSaveTemplateModal(true);
  }

  function doSaveTemplate() {
    if (!templateNameInput.trim()) return;
    const template: ColumnTemplate = {
      id: uid("template"),
      name: templateNameInput.trim(),
      columns: columnSettings.map((column) => ({ ...column })),
    };
    const nextTemplates = [...(workspace.columnTemplates || []), template];
    void persist({ ...workspace, columnTemplates: nextTemplates });
    setToast(`已成功保存模板 “${templateNameInput.trim()}”`);
    setShowSaveTemplateModal(false);
  }

  function applyColumnTemplate(id: string) {
    const all = [...builtinTemplates, ...(workspace.columnTemplates || [])];
    const template = all.find((item) => item.id === id);
    if (template) commitColumns(template.columns.map((column) => ({ ...column })));
  }

  function applyColumnTemplateObj(tmpl: ColumnTemplate) {
    commitColumns(tmpl.columns.map((c) => ({ ...c })));
    setToast(`已应用“${tmpl.name}”分镜模板`);
    setShowTemplatesLibraryModal(false);
  }

  function handleSaveNewTemplate() {
    const name = newTemplateName.trim() || `自定义模板 ${(workspace.columnTemplates?.length || 0) + 1}`;
    const colsToSave = columnSettings.length ? columnSettings : defaultColumns;
    const newTmpl: ColumnTemplate = {
      id: uid("tmpl"),
      name,
      columns: colsToSave.map((c) => ({ ...c })),
    };
    const nextTemplates = [...(workspace.columnTemplates || []), newTmpl];
    void persist({ ...workspace, columnTemplates: nextTemplates });
    setShowNewTemplateModal(false);
    setSelectedTemplateId(newTmpl.id);
    setToast(`已成功创建模板“${name}”`);
  }

  function handleSaveEditedTemplate() {
    if (!editingTemplate) return;
    const name = editingTemplate.name.trim() || "未命名模板";
    const isBuiltin = builtinTemplates.some((b) => b.id === editingTemplate.id);
    let nextTemplates = [...(workspace.columnTemplates || [])];
    if (isBuiltin) {
      const forked: ColumnTemplate = {
        ...editingTemplate,
        id: uid("tmpl"),
        name: `${name} (自定义)`,
      };
      nextTemplates.push(forked);
      setSelectedTemplateId(forked.id);
      setToast(`已另存为自定义模板“${forked.name}”`);
    } else {
      nextTemplates = nextTemplates.map((t) => (t.id === editingTemplate.id ? { ...editingTemplate, name } : t));
      setToast(`已保存模板“${name}”`);
    }
    void persist({ ...workspace, columnTemplates: nextTemplates });
    setEditingTemplate(null);
  }

  function handleDeleteTemplate(id: string, name: string) {
    setConfirmDialog({
      title: "删除模板",
      message: `确定删除模板“${name}”？删除后无法恢复。`,
      confirmLabel: "确认删除",
      danger: true,
      onConfirm: () => {
        const nextTemplates = (workspace.columnTemplates || []).filter((t) => t.id !== id);
        void persist({ ...workspace, columnTemplates: nextTemplates });
        setTemplateMenuId(null);
        if (selectedTemplateId === id) setSelectedTemplateId("builtin-xie");
        setToast(`已删除模板“${name}”`);
      },
    });
  }

  function handleDuplicateTemplate(tmpl: ColumnTemplate) {
    const copy: ColumnTemplate = {
      id: uid("tmpl"),
      name: `${tmpl.name} 副本`,
      columns: tmpl.columns.map((c) => ({ ...c })),
    };
    const nextTemplates = [...(workspace.columnTemplates || []), copy];
    void persist({ ...workspace, columnTemplates: nextTemplates });
    setTemplateMenuId(null);
    setSelectedTemplateId(copy.id);
    setToast(`已复制模板“${copy.name}”`);
  }

  function updateShot(id: string, patch: Partial<Shot>) {
    const curWs = latestWorkspaceRef.current;
    const curProj = curWs.projects.find((p) => p.id === curWs.activeProjectId) ?? curWs.projects[0];
    if (!curProj) return;
    updateProject({ shots: curProj.shots.map((shot) => shot.id === id ? { ...shot, ...patch } : shot) });
  }

  const movementPresets = Array.isArray(workspace.movementOptions)
    ? workspace.movementOptions
    : defaultCameraMovements;
  const isCustomMovementList =
    Array.isArray(workspace.movementOptions) &&
    (workspace.movementOptions.length !== defaultCameraMovements.length ||
      workspace.movementOptions.some((v, i) => v !== defaultCameraMovements[i]));

  function setShotMovement(shotId: string, val: string, colKey = "movement", addToPresets = false) {
    const curWs = latestWorkspaceRef.current;
    const curProj = curWs.projects.find((p) => p.id === curWs.activeProjectId) ?? curWs.projects[0];
    if (!curProj) return;
    const nextShots = curProj.shots.map((s) => {
      if (s.id !== shotId) return s;
      const nextCustomFields: Record<string, string> = { ...(s.customFields || {}), movement: val };
      if (colKey && colKey !== "movement") nextCustomFields[colKey] = val;
      if (s.customFields?.["运镜"] !== undefined) nextCustomFields["运镜"] = val;
      return { ...s, movement: val, customFields: nextCustomFields };
    });
    const nextProjects = curWs.projects.map((p) => p.id === curProj.id ? { ...p, shots: nextShots } : p);
    const curPresets = Array.isArray(curWs.movementOptions) ? curWs.movementOptions : defaultCameraMovements;
    const trimmed = val.trim();
    const shouldAdd = addToPresets && trimmed && !curPresets.includes(trimmed);
    const nextPresets = shouldAdd ? [...curPresets, trimmed] : curWs.movementOptions;
    void persist({
      ...curWs,
      projects: nextProjects,
      ...(nextPresets !== undefined ? { movementOptions: nextPresets } : {}),
    });
    if (shouldAdd) setToast(`已新增运镜选项「${trimmed}」`);
  }

  function deleteMovementOption(val: string) {
    const curWs = latestWorkspaceRef.current;
    const curPresets = Array.isArray(curWs.movementOptions) ? curWs.movementOptions : defaultCameraMovements;
    const nextPresets = curPresets.filter((x) => x !== val);
    void persist({ ...curWs, movementOptions: nextPresets });
    setToast(`已删除运镜选项「${val}」`);
  }

  function resetMovementOptions() {
    const curWs = latestWorkspaceRef.current;
    void persist({ ...curWs, movementOptions: [...defaultCameraMovements] });
    setToast("已恢复默认 11 个运镜选项");
  }

  function isEmptyShot(shot: Shot): boolean {
    const isCustomImage = Boolean(shot.image && shot.image.trim() !== "" && shot.image !== blankImage);
    const isFallbackImage = shot.image === undefined && Boolean(fallbackImages[(shot.no - 1) % fallbackImages.length]);
    const hasDisplayImage = isCustomImage || isFallbackImage;

    const hasTextContent = Boolean(
      (shot.description && shot.description.trim() !== "") ||
      (shot.dialogue && shot.dialogue.trim() !== "") ||
      (shot.note && shot.note.trim() !== "") ||
      (shot.shotSize && shot.shotSize.trim() !== "")
    );

    if (!hasDisplayImage && !hasTextContent) return true;
    if (!hasDisplayImage) return true;
    return false;
  }

  function selectEmptyShots() {
    if (!project) return;
    const emptyShots = project.shots.filter(isEmptyShot);
    if (emptyShots.length === 0) {
      setToast("当前分镜中暂无空镜头");
      return;
    }
    setSelectedShotIds(emptyShots.map((s) => s.id));
    setToast(`已选中 ${emptyShots.length} 个空镜头`);
  }

  function toggleSelectShot(id: string) {
    setSelectedShotIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function moveSelectedShots(mode: "front" | "end" | "position", targetPos?: number) {
    if (!project || selectedShotIds.length === 0) return;
    const selected = project.shots.filter((s) => selectedShotIds.includes(s.id));
    const unselected = project.shots.filter((s) => !selectedShotIds.includes(s.id));

    let nextShots: Shot[] = [];
    if (mode === "front") {
      nextShots = [...selected, ...unselected];
    } else if (mode === "end") {
      nextShots = [...unselected, ...selected];
    } else if (mode === "position") {
      const idx = Math.max(0, Math.min(unselected.length, (targetPos || 1) - 1));
      nextShots = [
        ...unselected.slice(0, idx),
        ...selected,
        ...unselected.slice(idx),
      ];
    }
    const renumbered = nextShots.map((s, i) => ({ ...s, no: i + 1 }));
    updateProject({ shots: renumbered });
    setToast(
      mode === "front"
        ? `已将 ${selected.length} 个镜头移至最前`
        : mode === "end"
        ? `已将 ${selected.length} 个镜头移至最后`
        : `已将 ${selected.length} 个镜头移动至第 ${targetPos} 镜`
    );
    setShowMoveMenu(false);
    setShowMovePositionModal(false);
  }

  function duplicateSelectedShots() {
    if (!project || selectedShotIds.length === 0) return;
    const nextShots: Shot[] = [];
    const newSelectedIds: string[] = [];

    project.shots.forEach((shot) => {
      nextShots.push(shot);
      if (selectedShotIds.includes(shot.id)) {
        const clonedId = uid("shot");
        newSelectedIds.push(clonedId);
        nextShots.push({
          ...shot,
          id: clonedId,
          images: shot.images ? [...shot.images] : undefined,
          customFields: { ...(shot.customFields || {}) },
        });
      }
    });

    const renumbered = nextShots.map((s, i) => ({ ...s, no: i + 1 }));
    updateProject({ shots: renumbered });
    setSelectedShotIds(newSelectedIds);
    setShowCopyMenu(false);
    setShowCopyTargetList(false);
    setToast(`已复制 ${selectedShotIds.length} 个镜头`);
  }

  function copySelectedShotsToProject(targetProjectId: string) {
    if (!project || selectedShotIds.length === 0) return;
    if (targetProjectId === project.id) {
      duplicateSelectedShots();
      return;
    }
    const targetProject = workspace.projects.find((p) => p.id === targetProjectId);
    if (!targetProject) return;
    const selectedShots = project.shots.filter((s) => selectedShotIds.includes(s.id));
    if (!selectedShots.length) return;
    const clonedShots = selectedShots.map((shot) => ({
      ...shot,
      id: uid("shot"),
      images: shot.images ? [...shot.images] : undefined,
      customFields: { ...(shot.customFields || {}) },
    }));
    const nextTargetShots = [...targetProject.shots, ...clonedShots].map((s, i) => ({ ...s, no: i + 1 }));
    setWorkspace((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === targetProjectId
          ? { ...p, shots: nextTargetShots, updatedAt: new Date().toISOString() }
          : p
      ),
    }));
    setShowCopyMenu(false);
    setShowCopyTargetList(false);
    setToast(`已复制 ${clonedShots.length} 个镜头到「${targetProject.name}」`);
  }

  function applyBatchFillToShots(patch: Partial<Shot>) {
    if (!project || selectedShotIds.length === 0) return;
    const nextShots = project.shots.map((s) => {
      if (!selectedShotIds.includes(s.id)) return s;
      const merged: Shot = { ...s, ...patch };
      if ("movement" in patch) {
        const mv = patch.movement || "";
        const nextCf: Record<string, string> = { ...(s.customFields || {}), movement: mv };
        if (s.customFields?.["运镜"] !== undefined) nextCf["运镜"] = mv;
        merged.customFields = nextCf;
      }
      return merged;
    });
    updateProject({ shots: nextShots });
    setToast(`已批量更新 ${selectedShotIds.length} 个镜头内容`);
    setShowBatchShotsFillModal(false);
    setBatchFillMovement("");
  }

  function togglePlanShotSelect(shotId: string) {
    setSelectedPlanShotIds((prev) =>
      prev.includes(shotId) ? prev.filter((id) => id !== shotId) : [...prev, shotId]
    );
  }

  function moveSelectedPlanShots(targetScene: string) {
    if (!project || selectedPlanShotIds.length === 0) return;
    const selectedSet = new Set(selectedPlanShotIds);
    const nextShots = project.shots.map((shot) =>
      selectedSet.has(shot.id) ? { ...shot, scene: targetScene } : shot
    );
    updateProject({ shots: nextShots });
    setToast(
      targetScene
        ? `已将 ${selectedPlanShotIds.length} 个镜头添加至“${targetScene}”`
        : `已将 ${selectedPlanShotIds.length} 个镜头移回“未规划镜头”`
    );
    setSelectedPlanShotIds([]);
    setShowPlanAddToMenu(false);
  }

  function commitPlanOrder(order: string[]) {
    if (!project || order.length === 0) return;
    const existingPlans = [...(project.shootPlans || [])];
    const planMap = new Map(existingPlans.map((p) => [p.scene, p]));
    const normalizedPlans: ShootPlan[] = order.map((sceneName) =>
      planMap.get(sceneName) || {
        id: uid("plan"),
        scene: sceneName,
        timeOfDay: "",
        interior: "",
        date: "",
        time: "",
        location: "",
      }
    );
    updateProject({ shootPlans: normalizedPlans });
  }

  useLayoutEffect(() => {
    const prevMap = planColSnapshotRef.current;
    if (prevMap.size > 0) {
      const cols = Array.from(document.querySelectorAll<HTMLElement>(".plan-column[data-plan-scene]"));
      cols.forEach((col) => {
        const sc = col.dataset.planScene;
        if (!sc || sc === draggingPlanScene) return;
        const oldLeft = prevMap.get(sc);
        if (oldLeft === undefined) return;
        const newLeft = col.offsetLeft;
        const dx = oldLeft - newLeft;
        if (Math.abs(dx) > 1) {
          col.style.transition = "none";
          col.style.transform = `translate3d(${dx}px, 0, 0)`;
          void col.offsetWidth;
          col.style.transition = "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)";
          col.style.transform = "translate3d(0, 0, 0)";
        }
      });
      planColSnapshotRef.current = new Map();
    }
    planDragSyncRef.current?.();
  }, [livePlanOrder, draggingPlanScene]);

  useLayoutEffect(() => {
    const snap = shotFlipSnapshotRef.current;
    if (snap.size === 0) return;
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-shot-id]"));
    els.forEach((el) => {
      const id = el.dataset.shotId;
      if (!id) return;
      const oldPos = snap.get(id);
      if (!oldPos) return;
      const rect = el.getBoundingClientRect();
      const dx = oldPos.left - rect.left;
      const dy = oldPos.top - rect.top;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
        el.style.transition = "none";
        el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
        void el.offsetWidth;
        el.style.transition = "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)";
        el.style.transform = "translate3d(0, 0, 0)";
        window.setTimeout(() => {
          el.style.transition = "";
          el.style.transform = "";
        }, 240);
      }
    });
    shotFlipSnapshotRef.current = new Map();
  }, [project?.shots]);

  useEffect(() => {
    if (!dragId) return;
    let pointerX = -1;
    let pointerY = -1;
    let rafId = 0;

    const onDragOver = (e: globalThis.DragEvent) => {
      pointerX = e.clientX;
      pointerY = e.clientY;
    };

    const tick = () => {
      if (pointerX >= 0 && pointerY >= 0) {
        const edge = 72;
        const scrollIfNear = (el: HTMLElement | null, allowX = true, allowY = true) => {
          if (!el) return;
          const r = el.getBoundingClientRect();
          if (pointerX < r.left || pointerX > r.right || pointerY < r.top || pointerY > r.bottom) return;
          if (allowY) {
            if (pointerY < r.top + edge) el.scrollTop -= Math.ceil(14 * ((r.top + edge - pointerY) / edge));
            else if (pointerY > r.bottom - edge) el.scrollTop += Math.ceil(14 * ((pointerY - (r.bottom - edge)) / edge));
          }
          if (allowX) {
            if (pointerX < r.left + edge) el.scrollLeft -= Math.ceil(14 * ((r.left + edge - pointerX) / edge));
            else if (pointerX > r.right - edge) el.scrollLeft += Math.ceil(14 * ((pointerX - (r.right - edge)) / edge));
          }
        };
        scrollIfNear(document.querySelector(".shot-table"), true, true);
        scrollIfNear(document.querySelector(".flow-page"), false, true);
        scrollIfNear(document.querySelector(".plan-board"), true, false);
        scrollIfNear(document.querySelector(".print-stage"), false, true);
        const hoveredPlanCol = document.elementFromPoint(pointerX, pointerY)?.closest(".plan-column") as HTMLElement | null;
        if (hoveredPlanCol) scrollIfNear(hoveredPlanCol, false, true);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener("dragover", onDragOver);
    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("dragover", onDragOver);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [dragId]);

  function startPlanColumnPointerDrag(scene: string, e: React.PointerEvent) {
    if (e.button !== 0 || scene === "未规划镜头") return;
    const startX = e.clientX;
    const startY = e.clientY;
    let curClientX = e.clientX;
    let curClientY = e.clientY;
    const initialOrder = sceneGroups
      .map(([s]) => s)
      .filter((s) => s !== "未规划镜头");
    let currentOrder = [...initialOrder];
    let active = false;
    let rafId = 0;

    const headerEl = e.currentTarget as HTMLElement;
    const dragColEl = headerEl.closest(".plan-column") as HTMLElement | null;
    const board = document.querySelector(".plan-board") as HTMLElement | null;
    const initialScrollLeft = board?.scrollLeft || 0;
    const initialOffsetLeft = dragColEl?.offsetLeft || 0;
    const initialVisualX = initialOffsetLeft - initialScrollLeft;

    const applyDragTransform = () => {
      if (!active || !dragColEl) return;
      const scrollLeft = board?.scrollLeft || 0;
      const targetVisualX = initialVisualX + (curClientX - startX);
      const currentBaseVisualX = dragColEl.offsetLeft - scrollLeft;
      const tx = targetVisualX - currentBaseVisualX;
      const ty = Math.max(-8, Math.min(10, (curClientY - startY) * 0.18)) - 4;
      dragColEl.style.transition = "box-shadow 0.18s ease";
      dragColEl.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(1.012) rotate(0.4deg)`;
    };

    planDragSyncRef.current = applyDragTransform;

    const checkSwap = () => {
      if (!active || !dragColEl || !board) return;
      const bRect = board.getBoundingClientRect();
      const targetVisualX = initialVisualX + (curClientX - startX);
      const dragCenterX = bRect.left + targetVisualX + dragColEl.offsetWidth / 2;

      const cols = Array.from(document.querySelectorAll<HTMLElement>(".plan-column[data-plan-scene]"));
      const fromIdx = currentOrder.indexOf(scene);
      if (fromIdx === -1) return;

      let targetScene: string | null = null;
      for (const col of cols) {
        const colScene = col.dataset.planScene;
        if (!colScene || colScene === "未规划镜头" || colScene === scene) continue;
        const rect = col.getBoundingClientRect();
        const colCenter = rect.left + rect.width / 2;
        const colIdx = currentOrder.indexOf(colScene);
        if (colIdx < fromIdx && dragCenterX < colCenter + 10) {
          targetScene = colScene;
          break;
        }
        if (colIdx > fromIdx && dragCenterX > colCenter - 10) {
          targetScene = colScene;
        }
      }

      if (targetScene && targetScene !== scene) {
        const toIdx = currentOrder.indexOf(targetScene);
        if (toIdx !== -1 && fromIdx !== toIdx) {
          const snap = new Map<string, number>();
          cols.forEach((col) => {
            const sc = col.dataset.planScene;
            if (sc) snap.set(sc, col.offsetLeft);
          });
          planColSnapshotRef.current = snap;

          const next = [...currentOrder];
          const [moved] = next.splice(fromIdx, 1);
          next.splice(toIdx, 0, moved);
          currentOrder = next;
          setLivePlanOrder(next);
        }
      }
    };

    const tick = () => {
      if (!active) return;
      if (board) {
        const bRect = board.getBoundingClientRect();
        const edge = 84;
        if (curClientX < bRect.left + edge) {
          const strength = Math.max(0.2, (bRect.left + edge - curClientX) / edge);
          board.scrollLeft -= Math.round(14 * strength);
        } else if (curClientX > bRect.right - edge) {
          const strength = Math.max(0.2, (curClientX - (bRect.right - edge)) / edge);
          board.scrollLeft += Math.round(14 * strength);
        }
      }
      applyDragTransform();
      checkSwap();
      rafId = window.requestAnimationFrame(tick);
    };

    const onMove = (ev: PointerEvent) => {
      curClientX = ev.clientX;
      curClientY = ev.clientY;
      if (!active) {
        if (Math.hypot(curClientX - startX, curClientY - startY) < 6) return;
        active = true;
        setDraggingPlanScene(scene);
        setLivePlanOrder([...currentOrder]);
        document.body.classList.add("is-dragging-plan-col");
        applyDragTransform();
        rafId = window.requestAnimationFrame(tick);
      } else {
        applyDragTransform();
        checkSwap();
      }
    };

    const onUp = () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      planDragSyncRef.current = null;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      document.body.classList.remove("is-dragging-plan-col");

      if (dragColEl) {
        dragColEl.style.transition = "transform 180ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 180ms ease";
        dragColEl.style.transform = "";
        window.setTimeout(() => {
          if (dragColEl) {
            dragColEl.style.transition = "";
          }
        }, 200);
      }

      const changed =
        active &&
        currentOrder.length === initialOrder.length &&
        currentOrder.some((s, i) => s !== initialOrder[i]);
      if (changed) {
        commitPlanOrder(currentOrder);
      }
      setLivePlanOrder(null);
      setDraggingPlanScene(null);
      setDropPlanScene(null);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }

  function openProject(id: string) {
    const selected = workspace.projects.find((item) => item.id === id);
    setColumnSettings(normalizeColumns(selected?.columnSettings));
    resetHistory();
    setSelectedShotIds([]);
    setEditingShot(null);
    setNoticeDraft(null);
    setSelectedExportScenes(null);
    const nextWorkspace = { ...workspace, activeProjectId: id };
    setWorkspace(nextWorkspace);
    void persist(nextWorkspace);
    setScreen("project");
    setTab("分镜制作");
    syncRouteState("project", id, "分镜制作", "push");
  }

  const visiblePresetBrands = useMemo(() => {
    const hidden = new Set((workspace.hiddenPresetBrands || []).map((n) => n.toLowerCase()));
    return BRAND_PRESETS.filter((p) => !hidden.has(p.value.toLowerCase()));
  }, [workspace.hiddenPresetBrands]);

  const pickFallbackDefaultBrand = (nextHidden: string[], nextLib: SavedBrand[]) => {
    const hiddenSet = new Set(nextHidden.map((n) => n.toLowerCase()));
    const firstPreset = BRAND_PRESETS.find((p) => !hiddenSet.has(p.value.toLowerCase()));
    if (firstPreset) return firstPreset.value;
    if (nextLib.length > 0) return nextLib[0].name;
    return "";
  };

  const saveBrandToLibrary = (brand: { name: string; logoImage?: string; logoScale?: number }) => {
    const cleanName = brand.name.trim();
    if (!cleanName) return;
    const existing = workspace.brandLibrary || [];
    const idx = existing.findIndex((b) => b.name.toLowerCase() === cleanName.toLowerCase());
    const nextItem: SavedBrand = {
      id: idx >= 0 ? existing[idx].id : uid("brand"),
      name: cleanName,
      logoImage: brand.logoImage || undefined,
      logoScale: brand.logoScale ?? 1,
    };
    const nextLib = idx >= 0 ? existing.map((b, i) => (i === idx ? nextItem : b)) : [...existing, nextItem];
    void persist({ ...workspace, brandLibrary: nextLib });
    setToast(`已将「${cleanName}」存入常用品牌库`);
  };

  const deleteBrandFromLibrary = (id: string) => {
    const existing = workspace.brandLibrary || [];
    const removed = existing.find((b) => b.id === id);
    const nextLib = existing.filter((b) => b.id !== id);
    const hidden = workspace.hiddenPresetBrands || [];
    const nextDefault = removed && (workspace.defaultBrandName || "").toLowerCase() === removed.name.toLowerCase()
      ? pickFallbackDefaultBrand(hidden, nextLib)
      : workspace.defaultBrandName;
    void persist({ ...workspace, brandLibrary: nextLib, defaultBrandName: nextDefault });
    setToast(removed ? `已删除品牌「${removed.name}」` : "已删除品牌");
  };

  const hidePresetBrand = (presetValue: string) => {
    const currentHidden = workspace.hiddenPresetBrands || [];
    if (currentHidden.some((n) => n.toLowerCase() === presetValue.toLowerCase())) return;
    const nextHidden = [...currentHidden, presetValue];
    const nextLib = workspace.brandLibrary || [];
    const currentDefault = workspace.defaultBrandName || "ulefone";
    const nextDefault = currentDefault.toLowerCase() === presetValue.toLowerCase()
      ? pickFallbackDefaultBrand(nextHidden, nextLib)
      : workspace.defaultBrandName;
    void persist({ ...workspace, hiddenPresetBrands: nextHidden, defaultBrandName: nextDefault });
    setToast(`已删除预设品牌「${presetValue}」`);
  };

  const restorePresetBrands = () => {
    void persist({ ...workspace, hiddenPresetBrands: [] });
    setToast("已恢复全部默认预设品牌");
  };

  const handleNewBrandFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      setToast("请选择图片文件（PNG / JPG / WebP / SVG）");
      return;
    }
    if (file.size > 6_000_000) {
      setToast("LOGO 图片不能超过 6 MB");
      return;
    }
    void compressImageFile(file, { maxDim: 640, quality: 0.9, preserveAlphaPng: true, bypassBytes: 40_000 })
      .then((url) => {
        setNewBrandLogoImage(url);
        if (!newBrandName.trim()) {
          const base = file.name.replace(/\.[^.]+$/, "").trim();
          if (base) setNewBrandName(base.slice(0, 24));
        }
        setToast("已读取 LOGO 图片");
      })
      .catch(() => setToast("LOGO 读取失败，请换一张图片重试"));
  };

  const handleAddBrandSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newBrandName.trim();
    if (!cleanName) {
      setToast("请输入品牌名称");
      return;
    }
    saveBrandToLibrary({
      name: cleanName,
      logoImage: newBrandLogoImage || undefined,
      logoScale: newBrandLogoScale,
    });
    setNewBrandName("");
    setNewBrandLogoImage("");
    setNewBrandLogoScale(1);
    setShowAddBrandForm(false);
  };

  const setDefaultBrand = (name: string) => {
    void persist({ ...workspace, defaultBrandName: name });
    setToast(`已将新建项目默认品牌设为「${name}」`);
  };

  const openNewProjectModal = () => {
    setNewProjectDraft({
      name: "",
      client: workspace.defaultBrandName || "ulefone",
      format: "16:9",
      dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      groupId: activeGroupId !== "all" ? activeGroupId : "",
    });
  };

  const getDefaultBrandCoverSeed = (clientName?: string) => {
    const targetName = (clientName || workspace.defaultBrandName || "ulefone").trim() || "ulefone";
    const saved = (workspace.brandLibrary || []).find((b) => b.name.toLowerCase() === targetName.toLowerCase());
    return {
      client: targetName,
      cover: saved?.logoImage
        ? {
            enabled: false,
            template: "commercial" as CoverTemplateType,
            client: targetName,
            brandLogoImage: saved.logoImage,
            logoScale: saved.logoScale ?? 1,
          }
        : undefined,
    };
  };

  function addProject(draft?: { name: string; client: string; format: string; dueDate: string; groupId: string }) {
    const brandSeed = getDefaultBrandCoverSeed(draft?.client);
    const newProject: Project = {
      id: uid("project"),
      name: draft?.name.trim() || "未命名广告项目",
      client: brandSeed.client,
      format: draft?.format || "16:9",
      dueDate: draft?.dueDate || new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      script: "在这里写下创意、旁白或完整脚本。",
      createdAt: new Date().toISOString(),
      columnSettings: defaultColumns,
      shots: [],
      cover: brandSeed.cover,
      groupId: draft?.groupId || (activeGroupId !== "all" ? activeGroupId : undefined),
    };
    resetHistory();
    setSelectedShotIds([]);
    setEditingShot(null);
    setNoticeDraft(null);
    setSelectedExportScenes(null);
    const nextWorkspace = {
      ...workspace,
      projects: [newProject, ...(workspace.projects || [])],
      activeProjectId: newProject.id,
    };
    setWorkspace(nextWorkspace);
    void persist(nextWorkspace);
    setColumnSettings(defaultColumns);
    setScreen("project");
    setTab("分镜制作");
    syncRouteState("project", newProject.id, "分镜制作", "push");
  }

  async function handleFileImport(filesInput: FileList | File[] | File, target: "new" | "current") {
    const fileList = filesInput instanceof File ? [filesInput] : Array.from(filesInput || []);
    if (!fileList.length || isImporting) return;

    const totalBytes = fileList.reduce((acc, f) => acc + f.size, 0);
    const sizeLabel = totalBytes >= 1024 * 1024
      ? `${(totalBytes / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.max(1, Math.round(totalBytes / 1024))} KB`;
    const fileLabel = fileList.length > 1
      ? `${fileList[0].name} 等 ${fileList.length} 个文件`
      : fileList[0].name;

    setIsImporting(true);
    setImportProgress({
      stage: "uploading",
      percent: 4,
      fileLabel,
      sizeLabel,
      detail: "正在上传表格文件…",
    });

    try {
      const formData = new FormData();
      fileList.forEach((f) => formData.append("files", f));

      const data = await new Promise<{
        success: boolean;
        projectName: string;
        shots: Shot[];
        columnSettings: ColumnSetting[];
        items?: Array<{ projectName: string; shots: Shot[]; columnSettings: ColumnSetting[] }>;
      }>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/api/import", true);
        xhr.withCredentials = true;
        if (accessKey) xhr.setRequestHeader("x-access-key", accessKey);
        xhr.upload.onprogress = (evt) => {
          if (evt.lengthComputable && evt.total > 0) {
            const pct = Math.min(99, Math.max(5, Math.round((evt.loaded / evt.total) * 100)));
            if (pct >= 99) {
              setImportProgress({
                stage: "parsing",
                percent: 100,
                fileLabel,
                sizeLabel,
                detail: "上传完成，正在解析表格与内嵌图片…",
              });
            } else {
              setImportProgress({
                stage: "uploading",
                percent: pct,
                fileLabel,
                sizeLabel,
                detail: `正在上传文件 (${pct}%)…`,
              });
            }
          }
        };
        xhr.upload.onload = () => {
          setImportProgress({
            stage: "parsing",
            percent: 100,
            fileLabel,
            sizeLabel,
            detail: "正在解析表格与内嵌图片…",
          });
        };
        xhr.onerror = () => reject(new Error("网络错误，上传分镜表格失败"));
        xhr.onload = () => {
          let payload: any = {};
          try {
            payload = JSON.parse(xhr.responseText || "{}");
          } catch {
            // ignore JSON parse error
          }
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve(payload);
          } else {
            reject(new Error(payload?.error || "导入分镜表格失败"));
          }
        };
        xhr.send(formData);
      });

      const items = data.items?.length
        ? data.items.filter((it) => it.shots && it.shots.length > 0)
        : data.shots?.length
          ? [{ projectName: data.projectName, shots: data.shots, columnSettings: data.columnSettings }]
          : [];

      if (!items.length) {
        throw new Error("表格中未找到分镜镜头数据");
      }

      const importedShotsAll = items.flatMap((it) => it.shots);
      const importedTotalDur = Math.round(
        importedShotsAll.reduce((sum, s) => sum + (Number(s.duration) || 0), 0) * 10
      ) / 10;
      const durHint = importedTotalDur > 0 ? ` · 总时长 ${importedTotalDur}秒` : "";

      if (target === "new" || !project || project.shots.length === 0) {
        setImportProgress({
          stage: "saving",
          percent: 100,
          fileLabel,
          sizeLabel,
          detail: `正在保存 ${importedShotsAll.length} 个镜头到项目…`,
        });

        const now = Date.now();
        const brandSeed = getDefaultBrandCoverSeed();
        const createdProjects: Project[] = items.map((item, idx) => ({
          id: uid("project"),
          name: item.projectName || `导入分镜项目 ${idx + 1}`,
          client: brandSeed.client,
          format: "16:9",
          dueDate: new Date(now + 7 * 86400000).toISOString().slice(0, 10),
          script: `${item.projectName} 广告分镜`,
          createdAt: new Date(now + idx).toISOString(),
          columnSettings: item.columnSettings?.length ? item.columnSettings : defaultColumns,
          shots: item.shots,
          cover: brandSeed.cover,
          groupId: activeGroupId !== "all" ? activeGroupId : undefined,
        }));
        const nextProjects = [...createdProjects, ...workspace.projects];
        const firstProj = createdProjects[0];
        await persist({ ...workspace, projects: nextProjects, activeProjectId: firstProj.id });
        resetHistory();
        setSelectedShotIds([]);
        setEditingShot(null);
        setNoticeDraft(null);
        setSelectedExportScenes(null);

        setImportProgress({
          stage: "done",
          percent: 100,
          fileLabel,
          sizeLabel,
          detail: `已导入 ${importedShotsAll.length} 个镜头${durHint}`,
        });
        window.setTimeout(() => setImportProgress(null), 1100);

        if (createdProjects.length === 1) {
          setColumnSettings(firstProj.columnSettings || defaultColumns);
          setScreen("project");
          setTab("分镜制作");
          syncRouteState("project", firstProj.id, "分镜制作", "push");
          setToast(`已成功导入项目 “${firstProj.name}”（共 ${firstProj.shots.length} 个镜头${durHint}）`);
        } else {
          setScreen("projects");
          syncRouteState("projects", undefined, undefined, "push");
          setToast(`已成功批量导入 ${createdProjects.length} 个分镜项目（共 ${importedShotsAll.length} 个镜头${durHint}）`);
        }
      } else {
        setImportProgress(null);
        setImportModalData({
          projectName: items.length > 1 ? `${items.length} 个分镜表` : items[0].projectName,
          shots: importedShotsAll,
          columnSettings: items[0].columnSettings,
          items,
        });
      }
    } catch (err: any) {
      setImportProgress(null);
      setConfirmDialog({
        title: "导入失败",
        message: err?.message || "导入分镜表格失败",
        confirmLabel: "我知道了",
        alertOnly: true,
      });
    } finally {
      setIsImporting(false);
      if (excelInputRef.current) excelInputRef.current.value = "";
      if (projectExcelInputRef.current) projectExcelInputRef.current.value = "";
    }
  }

  function focusAdjacentShotCell(currentEl: HTMLElement, colKey: string, deltaRow: number) {
    if (!project) return;
    const rowEl = currentEl.closest("[data-shot-row-idx]") as HTMLElement | null;
    if (!rowEl) return;
    const curIdx = Number(rowEl.getAttribute("data-shot-row-idx"));
    if (Number.isNaN(curIdx)) return;
    const nextIdx = curIdx + deltaRow;
    if (nextIdx < 0 || nextIdx >= project.shots.length) return;
    const target = document.querySelector<HTMLElement>(
      `[data-shot-row-idx="${nextIdx}"] [data-shot-col="${colKey}"]`
    );
    if (target) {
      target.focus();
      if (target instanceof HTMLInputElement && target.type === "number") {
        target.select();
      }
    }
  }

  function handleShotInputKeyDown(e: React.KeyboardEvent<HTMLInputElement>, colKey: string) {
    if (e.key === "Enter") {
      e.preventDefault();
      focusAdjacentShotCell(e.currentTarget, colKey, e.shiftKey ? -1 : 1);
    } else if (e.key === "Escape") {
      e.currentTarget.blur();
    }
  }

  function handleShotTextareaKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>, colKey: string) {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      focusAdjacentShotCell(e.currentTarget, colKey, e.shiftKey ? -1 : 1);
    } else if (e.altKey && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault();
      focusAdjacentShotCell(e.currentTarget, colKey, e.key === "ArrowDown" ? 1 : -1);
    } else if (e.key === "Escape") {
      e.currentTarget.blur();
    }
  }

  function fillEmptyDurations(defaultSec = 2) {
    if (!project) return;
    const emptyCount = project.shots.filter((s) => !(Number(s.duration) > 0)).length;
    if (emptyCount === 0) {
      setToast("所有镜头都已填写时长");
      return;
    }
    const nextShots = project.shots.map((s) =>
      Number(s.duration) > 0 ? s : { ...s, duration: defaultSec }
    );
    updateProject({ shots: nextShots });
    setToast(`已为 ${emptyCount} 个未填时长的镜头自动填充 ${defaultSec} 秒`);
  }

  function handleAppendImportedShots() {
    if (!importModalData || !project) return;
    const currentCount = project.shots.length;
    const renumberedShots = importModalData.shots.map((shot, idx) => ({
      ...shot,
      id: uid("shot"),
      no: currentCount + idx + 1,
    }));
    const updatedShots = [...project.shots, ...renumberedShots];
    const addedDur = Math.round(renumberedShots.reduce((sum, s) => sum + (Number(s.duration) || 0), 0) * 10) / 10;
    updateProject({ shots: updatedShots });
    setToast(`已成功追加 ${renumberedShots.length} 个镜头${addedDur > 0 ? ` · 新增时长 ${addedDur}秒` : ""}`);
    setImportModalData(null);
  }

  function handleReplaceProjectShots() {
    if (!importModalData || !project) return;
    const repDur = Math.round(importModalData.shots.reduce((sum, s) => sum + (Number(s.duration) || 0), 0) * 10) / 10;
    updateProject({
      shots: importModalData.shots,
      columnSettings: importModalData.columnSettings?.length ? importModalData.columnSettings : columnSettings,
    });
    if (importModalData.columnSettings?.length) {
      setColumnSettings(importModalData.columnSettings);
    }
    setToast(`已更新当前分镜，共 ${importModalData.shots.length} 个镜头${repDur > 0 ? ` · 总时长 ${repDur}秒` : ""}`);
    setImportModalData(null);
  }

  function handleCreateAsNewFromModal() {
    if (!importModalData) return;
    const items = importModalData.items?.length
      ? importModalData.items
      : [{ projectName: importModalData.projectName, shots: importModalData.shots, columnSettings: importModalData.columnSettings }];
    const now = Date.now();
    const createdProjects: Project[] = items.map((item, idx) => ({
      id: uid("project"),
      name: item.projectName || `新导入分镜项目 ${idx + 1}`,
      client: "ulefone",
      format: "16:9",
      dueDate: new Date(now + 7 * 86400000).toISOString().slice(0, 10),
      script: `${item.projectName} 广告分镜`,
      createdAt: new Date(now + idx).toISOString(),
      columnSettings: item.columnSettings?.length ? item.columnSettings : defaultColumns,
      shots: item.shots,
      groupId: activeGroupId !== "all" && activeGroupId !== "ungrouped" ? activeGroupId : undefined,
    }));
    const nextProjects = [...createdProjects, ...workspace.projects];
    const firstProj = createdProjects[0];
    void persist({ ...workspace, projects: nextProjects, activeProjectId: firstProj.id });
    resetHistory();
    setSelectedShotIds([]);
    setEditingShot(null);
    setNoticeDraft(null);
    setSelectedExportScenes(null);
    if (createdProjects.length === 1) {
      setColumnSettings(firstProj.columnSettings || defaultColumns);
      setScreen("project");
      setTab("分镜制作");
      syncRouteState("project", firstProj.id, "分镜制作", "push");
      setToast(`已作为新项目导入 “${firstProj.name}”（共 ${firstProj.shots.length} 个镜头）`);
    } else {
      const totalShots = createdProjects.reduce((sum, p) => sum + p.shots.length, 0);
      setScreen("projects");
      syncRouteState("projects", undefined, undefined, "push");
      setToast(`已批量创建 ${createdProjects.length} 个独立项目（共 ${totalShots} 个镜头）`);
    }
    setImportModalData(null);
  }

  function handleCreateGroup() {
    setGroupModal({ mode: "create", name: "" });
  }

  function saveGroupModal() {
    if (!groupModal) return;
    const trimmed = groupModal.name.trim();
    if (!trimmed) {
      setToast("请输入文件夹名称");
      return;
    }
    const existing = workspace.groups || [];
    if (groupModal.mode === "create") {
      const newGroup: ProjectGroup = {
        id: uid("group"),
        name: trimmed,
        parentId: currentFolderId || undefined,
        createdAt: new Date().toISOString(),
      };
      void persist({ ...workspace, groups: [...existing, newGroup] });
      setToast(`已新建文件夹“${trimmed}”`);
    } else if (groupModal.id) {
      const nextGroups = existing.map((g) => (g.id === groupModal.id ? { ...g, name: trimmed } : g));
      void persist({ ...workspace, groups: nextGroups });
      setToast(`已重命名文件夹为“${trimmed}”`);
    }
    setGroupModal(null);
  }

  function deleteGroup(group: ProjectGroup) {
    setConfirmDialog({
      title: "删除文件夹",
      message: `确定删除文件夹“${group.name}”吗？其中的项目和子文件夹将移回上一级目录，不会被删除。`,
      confirmLabel: "删除文件夹",
      danger: true,
      onConfirm: () => {
        const parentId = group.parentId || undefined;
        const nextGroups = (workspace.groups || [])
          .filter((g) => g.id !== group.id)
          .map((g) => (g.parentId === group.id ? { ...g, parentId } : g));
        const nextProjects = workspace.projects.map((p) => (p.groupId === group.id ? { ...p, groupId: parentId } : p));
        void persist({ ...workspace, groups: nextGroups, projects: nextProjects });
        if (activeGroupId === group.id) setActiveGroupId(parentId || "all");
        setToast(`已删除文件夹“${group.name}”`);
      },
    });
  }

  function moveGroupToParent(groupId: string, targetParentId: string) {
    if (groupId === targetParentId) return;
    const existing = workspace.groups || [];
    // Prevent moving a folder into its own descendant
    let cur: string | undefined = targetParentId || undefined;
    const seen = new Set<string>();
    while (cur && !seen.has(cur)) {
      if (cur === groupId) {
        setToast("不能将文件夹移动到自身或其子文件夹中");
        return;
      }
      seen.add(cur);
      cur = existing.find((g) => g.id === cur)?.parentId;
    }
    const targetGroup = existing.find((g) => g.id === groupId);
    if (!targetGroup || (targetGroup.parentId || "") === targetParentId) return;
    const nextGroups = existing.map((g) => (g.id === groupId ? { ...g, parentId: targetParentId || undefined } : g));
    void persist({ ...workspace, groups: nextGroups });
    const destName = targetParentId ? existing.find((g) => g.id === targetParentId)?.name : "我的项目";
    setToast(`已将文件夹“${targetGroup.name}”移至“${destName || "我的项目"}”`);
  }

  function moveProjectToGroup(projectId: string, groupId: string) {
    const targetProject = workspace.projects.find((p) => p.id === projectId);
    if (!targetProject) return;
    const nextGroupId = groupId || undefined;
    if (targetProject.groupId === nextGroupId) return;
    const nextProjects = workspace.projects.map((p) => (p.id === projectId ? { ...p, groupId: nextGroupId } : p));
    void persist({ ...workspace, projects: nextProjects });
    const groupName = nextGroupId ? (workspace.groups || []).find((g) => g.id === nextGroupId)?.name : "";
    setToast(groupName ? `已将“${targetProject.name}”移至“${groupName}”` : `已将“${targetProject.name}”移出文件夹`);
  }

  function deleteProject(id: string) {
    const target = workspace.projects.find((p) => p.id === id);
    if (!target) return;
    setConfirmDialog({
      title: "移入回收站",
      message: `确定将项目“${target.name}”移入回收站吗？`,
      confirmLabel: "移入回收站",
      danger: true,
      onConfirm: () => {
        const projectsLeft = workspace.projects.filter((p) => p.id !== id);
        const trashedItem: TrashedProject = { ...target, deletedAt: new Date().toISOString() };
        const nextTrash = [trashedItem, ...(workspace.trash || []).filter((t) => t.id !== id)];
        void persist({ ...workspace, projects: projectsLeft, trash: nextTrash, activeProjectId: projectsLeft[0]?.id || "" });
        setProjectMenu(null);
        setToast(`已将“${target.name}”移入回收站`);
        if (project?.id === id) {
          setScreen("projects");
          syncRouteState("projects", undefined, undefined, "replace");
        }
      },
    });
  }

  function restoreTrashedProject(id: string) {
    const target = (workspace.trash || []).find((p) => p.id === id);
    if (!target) return;
    const { deletedAt: _deletedAt, ...restoredBase } = target;
    void _deletedAt;
    const groupStillExists = Boolean(restoredBase.groupId && (workspace.groups || []).some((g) => g.id === restoredBase.groupId));
    const restored: Project = { ...restoredBase, groupId: groupStillExists ? restoredBase.groupId : undefined };
    const nextTrash = (workspace.trash || []).filter((p) => p.id !== id);
    void persist({ ...workspace, projects: [restored, ...workspace.projects], trash: nextTrash });
    setToast(`已恢复项目“${target.name}”`);
  }

  function permanentlyDeleteTrashedProject(item: TrashedProject) {
    setConfirmDialog({
      title: "彻底删除项目",
      message: `确定彻底删除项目“${item.name}”吗？删除后将无法恢复。`,
      confirmLabel: "彻底删除",
      danger: true,
      onConfirm: () => {
        const nextTrash = (workspace.trash || []).filter((p) => p.id !== item.id);
        void persist({ ...workspace, trash: nextTrash });
        setToast(`已彻底删除“${item.name}”`);
      },
    });
  }

  function emptyTrash() {
    const list = workspace.trash || [];
    if (!list.length) return;
    setConfirmDialog({
      title: "清空回收站",
      message: `确定彻底删除回收站中的全部 ${list.length} 个项目吗？此操作不可撤销。`,
      confirmLabel: "清空回收站",
      danger: true,
      onConfirm: () => {
        void persist({ ...workspace, trash: [] });
        setToast("已清空回收站");
      },
    });
  }

  function duplicateProject(item: Project) {
    const copy: Project = {
      ...item, id: uid("project"), name: `${item.name} - 副本`, createdAt: new Date().toISOString(),
      shots: item.shots.map((shot, index) => ({ ...shot, id: uid("shot"), no: index + 1 })),
      notices: (item.notices || []).map((notice) => ({ ...notice, id: uid("notice") })),
    };
    void persist({ ...workspace, projects: [copy, ...workspace.projects] });
    setProjectMenu(null); setToast("项目已复制");
  }

  function addShot(afterId?: string) {
    if (!project) return;
    const shots = [...project.shots];
    const index = afterId === "before-first" ? 0 : afterId ? shots.findIndex((s) => s.id === afterId) + 1 : shots.length;
    const prevShot = afterId && afterId !== "before-first" ? shots.find((s) => s.id === afterId) : undefined;
    const shot: Shot = {
      id: uid("shot"), no: 1, scene: prevShot?.scene || "",
      title: "", description: "", shotSize: "", movement: "",
      duration: 0, dialogue: "", status: "待拍摄", color: "#e8eceb", note: "", image: "", customFields: {},
    };
    shots.splice(index, 0, shot);
    updateProject({ shots: shots.map((s, i) => ({ ...s, no: i + 1 })) });
    if (tab === "故事板") {
      setEditingShot(shot.id);
    } else {
      setToast(`已在第 ${index + 1} 位插入新镜头`);
    }
  }

  function duplicateShot(shot: Shot) {
    if (!project) return;
    const shots = [...project.shots];
    const idx = shots.findIndex((s) => s.id === shot.id);
    const copy: Shot = {
      ...shot,
      id: uid("shot"),
      customFields: shot.customFields ? { ...shot.customFields } : {},
    };
    shots.splice(idx >= 0 ? idx + 1 : shots.length, 0, copy);
    updateProject({ shots: shots.map((s, i) => ({ ...s, no: i + 1 })) });
    setToast(`已复制镜头 ${shot.no}`);
  }

  function addShots(count: number) {
    if (!project) return;
    const base = project.shots.length;
    const additions = Array.from({ length: count }, (_, index): Shot => ({
      id: uid(`shot-${index}`), no: base + index + 1,
      scene: "", title: "", description: "",
      shotSize: "", movement: "", duration: 0, dialogue: "",
      status: "待拍摄", color: "#e8eceb", note: "", image: "", customFields: {},
    }));
    updateProject({ shots: [...project.shots, ...additions] });
    setNewMenu(false); setToast(`已创建 ${count} 个分镜`);
  }

  function deleteShot(id: string) {
    if (!project) return;
    setConfirmDialog({
      title: "删除镜头",
      message: "确定删除这个镜头吗？",
      confirmLabel: "删除镜头",
      danger: true,
      onConfirm: () => {
        updateProject({ shots: project.shots.filter((s) => s.id !== id).map((s, i) => ({ ...s, no: i + 1 })) });
      },
    });
  }

  function deleteSelectedShots() {
    if (!project || !selectedShotIds.length) return;
    const count = selectedShotIds.length;
    setConfirmDialog({
      title: "批量删除镜头",
      message: `确定删除选中的 ${count} 个镜头吗？`,
      confirmLabel: `删除 (${count})`,
      danger: true,
      onConfirm: () => {
        updateProject({ shots: project.shots.filter((s) => !selectedShotIds.includes(s.id)).map((s, i) => ({ ...s, no: i + 1 })) });
        setSelectedShotIds([]);
        setToast("已删除选中镜头");
      },
    });
  }

  function captureShotFlipSnapshot() {
    const snap = new Map<string, { left: number; top: number }>();
    document.querySelectorAll<HTMLElement>("[data-shot-id]").forEach((el) => {
      const id = el.dataset.shotId;
      if (id) {
        const rect = el.getBoundingClientRect();
        snap.set(id, { left: rect.left, top: rect.top });
      }
    });
    shotFlipSnapshotRef.current = snap;
  }

  function reorderShots(sourceId: string, targetId: string, position: "before" | "after" = "after") {
    if (!project || !sourceId || sourceId === targetId) return;
    const shots = [...project.shots];
    const sourceIdx = shots.findIndex((s) => s.id === sourceId);
    const targetIdx = shots.findIndex((s) => s.id === targetId);
    if (sourceIdx === -1 || targetIdx === -1) return;

    const [moved] = shots.splice(sourceIdx, 1);
    const newTargetIdx = shots.findIndex((s) => s.id === targetId);
    const insertIdx = position === "after" ? newTargetIdx + 1 : newTargetIdx;
    shots.splice(insertIdx, 0, moved);

    captureShotFlipSnapshot();
    updateProject({ shots: shots.map((s, idx) => ({ ...s, no: idx + 1 })) });
    setDragId("");
    setDropTargetId("");
    setDropPosition(null);
    if (typeof document !== "undefined") {
      document.body.classList.remove("is-dragging-shot");
    }
    setToast(`镜头顺序已更新（镜头 ${moved.no} 移至第 ${insertIdx + 1} 位）`);
  }

  function startShotDrag(e: React.DragEvent, id: string) {
    e.dataTransfer.setData("text/plain", id);
    e.dataTransfer.effectAllowed = "move";
    try {
      const host = (e.currentTarget as HTMLElement).closest(".shot-row, .story-card, .plan-shot, .print-table-row, .print-shot") as HTMLElement | null;
      if (host && e.dataTransfer.setDragImage) {
        const rect = host.getBoundingClientRect();
        const offsetX = Math.max(16, Math.min(rect.width - 16, e.clientX - rect.left));
        const offsetY = Math.max(16, Math.min(rect.height - 16, e.clientY - rect.top));
        e.dataTransfer.setDragImage(host, offsetX || 28, offsetY || 24);
      }
    } catch {}
    setDragId(id);
    if (typeof document !== "undefined") {
      document.body.classList.add("is-dragging-shot");
    }
  }

  function reorderLive(sourceId: string, targetId: string) {
    if (!project || !sourceId || !targetId || sourceId === targetId) return;
    const now = Date.now();
    if (now - lastLiveSwapAtRef.current < 90) return;
    const shots = [...project.shots];
    const from = shots.findIndex((s) => s.id === sourceId);
    const to = shots.findIndex((s) => s.id === targetId);
    if (from < 0 || to < 0 || from === to) return;
    lastLiveSwapAtRef.current = now;
    const [moved] = shots.splice(from, 1);
    shots.splice(to, 0, moved);
    captureShotFlipSnapshot();
    updateProject({ shots: shots.map((s, idx) => ({ ...s, no: idx + 1 })) });
  }

  function reorder(targetId?: string, targetScene?: string, position?: "before" | "after", explicitSourceId?: string) {
    const activeDrag = explicitSourceId || dragId;
    if (!project || !activeDrag || activeDrag === targetId) return;
    const shots = [...project.shots];
    const from = shots.findIndex((shot) => shot.id === activeDrag);
    if (from < 0) return;
    const [moved] = shots.splice(from, 1);
    if (targetScene !== undefined) moved.scene = targetScene;
    if (targetId) {
      const newTargetIndex = shots.findIndex((shot) => shot.id === targetId);
      const insertIndex = newTargetIndex < 0
        ? shots.length
        : position === "before"
          ? newTargetIndex
          : position === "after"
            ? newTargetIndex + 1
            : (from < newTargetIndex ? newTargetIndex + 1 : newTargetIndex);
      shots.splice(insertIndex, 0, moved);
    } else if (targetScene !== undefined) {
      const lastSceneIndex = shots.reduce((last, shot, index) => shot.scene === targetScene ? index : last, -1);
      shots.splice(lastSceneIndex + 1, 0, moved);
    } else {
      shots.push(moved);
    }
    captureShotFlipSnapshot();
    updateProject({ shots: shots.map((shot, index) => ({ ...shot, no: index + 1 })) });
    setDragId(""); setDropTargetId(""); setDropPosition(null);
    if (typeof document !== "undefined") {
      document.body.classList.remove("is-dragging-shot");
    }
    setToast(targetScene !== undefined ? `镜头已移至“${targetScene || "未规划镜头"}”` : "镜头顺序已更新");
  }

  function endShotDrag() {
    setDragId("");
    setDropTargetId("");
    setDropPosition(null);
    if (typeof document !== "undefined") {
      document.body.classList.remove("is-dragging-shot");
    }
  }

  function getShotImages(shot: Shot): string[] {
    if (shot.images && shot.images.length > 0) return shot.images.filter((img) => img && img !== blankImage);
    if (shot.image !== undefined) return shot.image && shot.image !== blankImage ? [shot.image] : [];
    const fallback = imageFor(shot);
    return fallback && fallback !== blankImage ? [fallback] : [];
  }

  function readCompressedImageDataUrl(file: File): Promise<string> {
    return compressImageFile(file, { maxDim: 1440, quality: 0.82, bypassBytes: 120_000 });
  }

  function applyImageFile(
    file: File,
    shotId: string,
    successText = "图片已添加",
    mode: "replace" | "append" = "replace",
    targetIndex?: number
  ) {
    if (!file.type.startsWith("image/")) return setToast("请选择图片文件");
    if (file.size > 15_000_000) return setToast("单张图片请控制在 15MB 以内");
    void readCompressedImageDataUrl(file).then((dataUrl) => {
      const curWs = latestWorkspaceRef.current;
      const curProj = curWs.projects.find((p) => p.id === curWs.activeProjectId) ?? curWs.projects[0];
      const targetShot = curProj?.shots.find((s) => s.id === shotId);
      const existing = targetShot ? getShotImages(targetShot) : [];
      let nextImages: string[];
      let nextActiveIdx = 0;
      if (mode === "append" && existing.length > 0) {
        nextImages = [...existing, dataUrl];
        nextActiveIdx = nextImages.length - 1;
      } else if (existing.length > 1 && targetIndex !== undefined && targetIndex >= 0 && targetIndex < existing.length) {
        nextImages = existing.map((img, i) => (i === targetIndex ? dataUrl : img));
        nextActiveIdx = targetIndex;
      } else {
        nextImages = [dataUrl, ...existing.slice(1)];
        nextActiveIdx = 0;
      }
      updateShot(shotId, { image: nextImages[0] || "", images: nextImages });
      setShotImageIndex((prev) => ({ ...prev, [shotId]: nextActiveIdx }));
      setSelectedImageId(shotId);
      setToast(successText);
    });
  }

  function appendShotImages(files: FileList | null, shotId: string) {
    if (!files || files.length === 0) return;
    const valid = Array.from(files).filter((f) => {
      if (!f.type.startsWith("image/")) { setToast("请选择图片文件"); return false; }
      if (f.size > 15_000_000) { setToast("单张图片请控制在 15MB 以内"); return false; }
      return true;
    });
    if (!valid.length) return;
    Promise.all(valid.map((file) => readCompressedImageDataUrl(file))).then((urls) => {
      const curWs = latestWorkspaceRef.current;
      const curProj = curWs.projects.find((p) => p.id === curWs.activeProjectId) ?? curWs.projects[0];
      const targetShot = curProj?.shots.find((s) => s.id === shotId);
      const existing = targetShot ? getShotImages(targetShot) : [];
      const nextImages = [...existing, ...urls];
      updateShot(shotId, { image: nextImages[0] || "", images: nextImages });
      setShotImageIndex((prev) => ({ ...prev, [shotId]: existing.length }));
      setSelectedImageId(shotId);
      setToast(`已添加 ${urls.length} 张图片`);
    });
  }

  function deleteShotImageAt(shot: Shot, idx: number) {
    setConfirmDialog({
      title: "删除画面图片",
      message: `确定删除镜头 ${shot.no} 的这张画面图片吗？`,
      confirmLabel: "删除图片",
      danger: true,
      onConfirm: () => {
        const existing = getShotImages(shot);
        const nextImages = existing.filter((_, i) => i !== idx);
        updateShot(shot.id, { image: nextImages[0] || "", images: nextImages });
        setShotImageIndex((prev) => ({
          ...prev,
          [shot.id]: Math.max(0, Math.min(idx, nextImages.length - 1)),
        }));
        setToast("已删除画面图片");
      },
    });
  }

  function reorderShotImages(shot: Shot, fromIdx: number, toIdx: number, pos: "before" | "after") {
    const list = [...getShotImages(shot)];
    if (fromIdx < 0 || fromIdx >= list.length || toIdx < 0 || toIdx >= list.length || fromIdx === toIdx) return;
    const [moved] = list.splice(fromIdx, 1);
    let insertAt = pos === "after" ? (fromIdx < toIdx ? toIdx : toIdx + 1) : (fromIdx < toIdx ? toIdx - 1 : toIdx);
    insertAt = Math.max(0, Math.min(list.length, insertAt));
    list.splice(insertAt, 0, moved);
    updateShot(shot.id, { image: list[0] || "", images: list });
    setDragShotImg(null);
    setDropShotImg(null);
    setToast("图片顺序已更新");
  }

  function uploadImage(event: ChangeEvent<HTMLInputElement>, shotId: string, mode: "replace" | "append" = "replace", targetIndex?: number) {
    const file = event.target.files?.[0]; if (!file) return;
    applyImageFile(file, shotId, mode === "replace" ? "图片已替换" : "图片已添加", mode, targetIndex);
    event.target.value = "";
  }

  function dropImage(event: DragEvent, shotId: string) {
    event.preventDefault();
    event.stopPropagation();
    const file = [...event.dataTransfer.files].find((item) => item.type.startsWith("image/"));
    if (file) applyImageFile(file, shotId, "图片已拖入");
  }

  function imageFor(shot: Shot) {
    if (shot.image !== undefined) return shot.image || blankImage;
    const match = shot.id.match(/\d+/);
    const index = match ? parseInt(match[0], 10) - 1 : 0;
    return fallbackImages[Math.max(0, index) % fallbackImages.length];
  }

  function createNoticeDraft() {
    const availableScenes = sceneGroups.map(([s]) => s).filter((s) => s !== "未规划镜头");
    const firstScene = availableScenes[0];
    const firstMeta = firstScene ? project?.shootPlans?.find((p) => p.scene === firstScene) : undefined;
    setNoticeDraft({
      id: uid("notice"), title: `${project?.name || "项目"} 拍摄通告`, date: project?.dueDate || new Date().toISOString().slice(0, 10),
      firstRoll: "10:00", location: "", weather: "", note: "", status: "待执行",
      people: [
        { role: "导演 Director", name: "王文志" }, { role: "摄影 DOP", name: "" },
        { role: "制片 Producer", name: "" }, { role: "联系人 Contact", name: "" },
      ],
      crewCalls: [{ name: "摄影组", callTime: "09:30", location: "" }],
      actorCalls: [{ name: "男模特", callTime: "09:00", location: "" }],
      planSchedules: firstScene
        ? [{
            id: uid("ps"),
            scene: firstScene,
            timeOfDay: firstMeta?.timeOfDay || "白天",
            interior: firstMeta?.interior || "外景",
            startTime: firstMeta?.time || "10:00",
            endTime: "",
            note: "",
          }]
        : [],
      otherSchedules: [{ id: uid("os"), title: "午餐", startTime: "12:00", endTime: "13:00", note: "" }],
    });
    setNoticeStep(1);
  }

  function saveNotice(exit = false) {
    if (!project || !noticeDraft) return;
    const normalizedNotice: Notice = {
      ...noticeDraft,
      title: noticeDraft.title.trim() || `${project.name} 拍摄通告`,
    };
    const notices = [...(project.notices || [])];
    const index = notices.findIndex((item) => item.id === normalizedNotice.id);
    if (index >= 0) notices[index] = normalizedNotice; else notices.push(normalizedNotice);
    updateProject({ notices });
    setToast("拍摄通告已保存");
    if (exit) setNoticeDraft(null);
    else setNoticeDraft(normalizedNotice);
  }

  async function exportCurrent() {
    if (!project || exporting) return;
    const format = exportFormat === "Excel 文件" ? "xlsx" : "pdf";
    const formatLabel: "PDF" | "Excel" = format === "xlsx" ? "Excel" : "PDF";
    const relevantShotCount =
      exportType === "拍摄计划"
        ? project.shots.filter((s) => effectiveSelectedExportScenes.includes(s.scene || "未规划镜头")).length
        : exportType === "拍摄通告"
          ? (() => {
              const attachedScenes = new Set(
                (project.notices || []).flatMap((n) => (n.planSchedules || []).map((ps) => ps.scene).filter(Boolean))
              );
              return project.shots.filter((s) => attachedScenes.has(s.scene || "")).length;
            })()
          : project.shots.length;
    const estimatedTotalSec = Math.max(
      2,
      Math.min(
        45,
        Math.ceil(
          1.2 +
            relevantShotCount * (format === "pdf" ? 0.16 : 0.12) +
            (exportType === "分镜" && project.cover?.enabled ? 1.2 : 0)
        )
      )
    );
    const startedAt = Date.now();
    const targetFileName = `${project.name}-${exportType}.${format}`;

    setExporting(true);
    setExportProgress({
      open: true,
      formatLabel,
      exportType,
      percent: 10,
      stage: "正在整理分镜数据与排版参数…",
      estimatedTotalSec,
      remainingSec: estimatedTotalSec,
      shotCount: relevantShotCount,
      done: false,
    });

    const timer = window.setInterval(() => {
      const elapsedSec = (Date.now() - startedAt) / 1000;
      const ratio = Math.min(1, elapsedSec / estimatedTotalSec);
      const eased = 12 + Math.round(76 * (1 - Math.pow(1 - ratio, 1.8)));
      const nextPercent = Math.min(88, Math.max(12, eased));
      const rem = Math.max(1, Math.ceil(estimatedTotalSec - elapsedSec));
      const stageText =
        nextPercent < 40
          ? "正在处理高清分镜画面与画幅适配…"
          : nextPercent < 72
            ? formatLabel === "PDF"
              ? "正在排版生成 A4 打印级 PDF 页面…"
              : "正在生成 Excel 工作表与嵌入图片…"
            : "即将完成，正在打包输出文件…";
      setExportProgress((prev) =>
        prev && !prev.done && !prev.error
          ? { ...prev, percent: nextPercent, remainingSec: rem, stage: stageText }
          : prev
      );
    }, 220);

    try {
      const exportHeaders: Record<string, string> = { "content-type": "application/json" };
      if (accessKey) exportHeaders["x-access-key"] = accessKey;
      const res = await fetch("/api/export", {
        method: "POST",
        headers: exportHeaders,
        credentials: "same-origin",
        body: JSON.stringify({
          format,
          exportType,
          fontSize: fontSizeSetting,
          imageSize: imageSizeSetting,
          orientation,
          maxColumns,
          brandLogo,
          headerColor,
          columns: exportColumns,
          selectedScenes: exportType === "拍摄计划" ? effectiveSelectedExportScenes : undefined,
          project: {
            ...project,
            client: brandLogo || project.client || "ulefone",
            cover: project.cover ? { ...project.cover, client: brandLogo || project.cover.client || project.client || "ulefone" } : undefined,
            shots: project.shots.map((shot) => ({ ...shot, image: imageFor(shot) })),
          },
        }),
      });
      if (!res.ok) throw new Error("导出失败");

      setExportProgress((prev) =>
        prev ? { ...prev, percent: 95, remainingSec: 1, stage: "正在接收文件并触发浏览器下载…" } : prev
      );

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = targetFileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      window.clearInterval(timer);
      setExportProgress({
        open: true,
        formatLabel,
        exportType,
        percent: 100,
        stage: `导出成功！已开始下载 ${targetFileName}`,
        estimatedTotalSec,
        remainingSec: 0,
        shotCount: relevantShotCount,
        done: true,
        fileName: targetFileName,
      });
      setToast(`${formatLabel} 文件已导出`);
      window.setTimeout(() => {
        setExportProgress((prev) => (prev?.done ? null : prev));
      }, 1600);
    } catch {
      window.clearInterval(timer);
      setExportProgress((prev) =>
        prev
          ? {
              ...prev,
              stage: "导出未能完成，请检查网络或稍后重试。",
              remainingSec: 0,
              error: "导出失败，请稍后重试",
            }
          : null
      );
    } finally {
      window.clearInterval(timer);
      setExporting(false);
    }
  }

  const renderTemplateModals = () => (
    <>
      
      {showAccountModal && (() => {
        const totalShotsAll = workspace.projects.reduce((sum, p) => sum + p.shots.length, 0);
        const totalFolders = projectGroups.length;
        const savedBrandCount = (workspace.brandLibrary || []).length;
        const isAdmin = currentUser?.role === "admin";
        const displayName = currentUser?.displayName || currentUser?.username || "成员";
        const usernameLabel = currentUser?.username || "";
        const closeAccountModal = () => {
          setShowAccountModal(false);
          setShowPwdForm(false);
          setShowPwdValues(false);
          setShowAvatarPicker(false);
          setPwdError("");
          setPwdSuccess("");
          setShowAddBrandForm(false);
          setManageBrandsMode(false);
        };
        const currentAvatarVal = currentUser?.avatar || (currentUser?.username.toLowerCase() === "wangwenzhi" ? "preset:owner" : "");
        return (
          <div className="modal-backdrop" onClick={closeAccountModal}>
            <div className="account-modal-dialog acct-dialog-v2" role="dialog" aria-label="账号设置" onClick={(e) => e.stopPropagation()}>
              <header className="acct-v2-header">
                <h2>账号设置</h2>
                <button type="button" className="acct-v2-close-btn" onClick={closeAccountModal} aria-label="关闭"><X size={16} weight="bold" /></button>
              </header>
              <div className="acct-v2-body">
                <section className="acct-v2-profile">
                  <button
                    type="button"
                    className="acct-v2-avatar-btn"
                    onClick={() => setShowAvatarPicker((v) => !v)}
                    title="点击更换头像"
                    aria-label="更换头像"
                  >
                    <span className="acct-v2-avatar-ring">
                      <UserWAvatar size={54} user={currentUser} />
                    </span>
                    <span className="acct-v2-avatar-edit-dot" aria-hidden="true">
                      <PencilSimple size={11} weight="bold" />
                    </span>
                  </button>
                  <div className="acct-v2-profile-meta">
                    <div className="acct-v2-name-row">
                      <h3>{displayName}</h3>
                      <span className={`acct-v2-role ${isAdmin ? "is-admin" : ""}`}>{isAdmin ? "管理员" : "团队成员"}</span>
                    </div>
                    <div className="acct-v2-sub-row">
                      {usernameLabel && <p className="acct-v2-username">@{usernameLabel}</p>}
                      <button
                        type="button"
                        className="acct-v2-change-avatar-link"
                        onClick={() => setShowAvatarPicker((v) => !v)}
                      >
                        {showAvatarPicker ? "收起头像" : "更换头像"}
                      </button>
                    </div>
                    <div className="acct-v2-stat-pills">
                      <span><b>{workspace.projects.length}</b> 项目</span>
                      <span><b>{totalShotsAll}</b> 镜头</span>
                      <span><b>{totalFolders}</b> 文件夹</span>
                      <span><b>{savedBrandCount}</b> 常用品牌</span>
                    </div>
                  </div>
                </section>

                {showAvatarPicker && (
                  <section className="acct-v2-section acct-v2-avatar-picker-sec">
                    <div className="acct-v2-sec-head">
                      <h4>选择默认头像或上传图片</h4>
                      <button
                        type="button"
                        className="acct-v2-link-btn is-primary"
                        disabled={savingAvatar}
                        onClick={() => avatarUploadRef.current?.click()}
                      >
                        <UploadSimple size={12} weight="bold" />
                        <span>{savingAvatar ? "保存中…" : "上传头像"}</span>
                      </button>
                      <input
                        ref={avatarUploadRef}
                        type="file"
                        accept="image/*"
                        style={{ display: "none" }}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = "";
                          handleAvatarFileSelect(f);
                        }}
                      />
                    </div>
                    <div className="acct-v2-avatar-grid" role="group" aria-label="预设头像">
                      {PRESET_AVATARS.map((item) => {
                        const active = currentAvatarVal === item.key;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            className={`acct-v2-avatar-option ${active ? "active" : ""}`}
                            disabled={savingAvatar}
                            title={item.label}
                            onClick={() => void handleUpdateAvatar(item.key)}
                          >
                            <AvatarGraphic
                              avatar={item.key}
                              username={currentUser?.username}
                              displayName={currentUser?.displayName}
                              size={42}
                            />
                            <span>{item.label}</span>
                            {active && (
                              <i className="acct-v2-av-check" aria-hidden="true">
                                <Check size={10} weight="bold" />
                              </i>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}

                <section className="acct-v2-section">
                  <div className="acct-v2-sec-head">
                    <h4>账号与安全</h4>
                    <button
                      type="button"
                      className="acct-v2-link-btn"
                      onClick={() => {
                        setShowPwdForm((v) => !v);
                        setShowPwdValues(false);
                        setPwdError("");
                        setPwdSuccess("");
                      }}
                    >
                      {showPwdForm ? "收起" : "修改密码"}
                    </button>
                  </div>
                  {!showPwdForm ? (
                    <div className="acct-v2-key-row">
                      <span className="acct-v2-sec-desc">登录账号 <b>{usernameLabel || displayName}</b></span>
                      <span className="acct-v2-verified"><Check size={12} weight="bold" /> 已登录</span>
                    </div>
                  ) : (
                    <form className="acct-v2-pwd-form" onSubmit={(e) => void handleChangePassword(e)}>
                      <div className="acct-v2-pwd-input-wrap">
                        <input
                          type={showPwdValues ? "text" : "password"}
                          value={pwdCurrent}
                          onChange={(e) => setPwdCurrent(e.target.value)}
                          placeholder="当前密码"
                          autoComplete="current-password"
                          autoFocus
                        />
                        <button
                          type="button"
                          className="acct-v2-pwd-eye"
                          onClick={() => setShowPwdValues((v) => !v)}
                          aria-label={showPwdValues ? "隐藏密码" : "显示密码"}
                          title={showPwdValues ? "隐藏密码" : "显示密码"}
                        >
                          {showPwdValues ? <EyeSlash size={15} /> : <Eye size={15} />}
                        </button>
                      </div>
                      <div className="acct-v2-pwd-row">
                        <input
                          type={showPwdValues ? "text" : "password"}
                          value={pwdNew}
                          onChange={(e) => setPwdNew(e.target.value)}
                          placeholder="新密码（至少 6 位）"
                          autoComplete="new-password"
                        />
                        <input
                          type={showPwdValues ? "text" : "password"}
                          value={pwdConfirm}
                          onChange={(e) => setPwdConfirm(e.target.value)}
                          placeholder="确认新密码"
                          autoComplete="new-password"
                        />
                      </div>
                      {pwdError && <p className="acct-v2-pwd-msg is-error">{pwdError}</p>}
                      {pwdSuccess && <p className="acct-v2-pwd-msg is-success">{pwdSuccess}</p>}
                      <div className="acct-v2-pwd-actions">
                        <button
                          type="button"
                          className="acct-v2-cancel-btn"
                          onClick={() => {
                            setShowPwdForm(false);
                            setPwdCurrent("");
                            setPwdNew("");
                            setPwdConfirm("");
                            setPwdError("");
                            setPwdSuccess("");
                          }}
                        >
                          取消
                        </button>
                        <button type="submit" className="acct-v2-save-pwd-btn" disabled={pwdSaving}>
                          {pwdSaving ? "保存中…" : "更新密码"}
                        </button>
                      </div>
                    </form>
                  )}
                </section>

                <section className="acct-v2-section">
                  <div className="acct-v2-sec-head">
                    <h4>默认品牌与常用库</h4>
                    <div className="acct-v2-sec-actions">
                      {(visiblePresetBrands.length > 0 || (workspace.brandLibrary || []).length > 0) && (
                        <button
                          type="button"
                          className={`acct-v2-link-btn ${manageBrandsMode ? "is-active" : ""}`}
                          onClick={() => setManageBrandsMode((v) => !v)}
                        >
                          {manageBrandsMode ? "完成管理" : "管理"}
                        </button>
                      )}
                      <button
                        type="button"
                        className="acct-v2-link-btn is-primary"
                        onClick={() => {
                          setShowAddBrandForm((v) => !v);
                          if (showAddBrandForm) {
                            setNewBrandName("");
                            setNewBrandLogoImage("");
                            setNewBrandLogoScale(1);
                          }
                        }}
                      >
                        <Plus size={12} weight="bold" />
                        <span>{showAddBrandForm ? "收起" : "添加 LOGO"}</span>
                      </button>
                    </div>
                  </div>

                  {showAddBrandForm && (
                    <form
                      className={`acct-v2-add-brand-form ${newBrandDragOver ? "is-drag-over" : ""}`}
                      onSubmit={handleAddBrandSubmit}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (!newBrandDragOver) setNewBrandDragOver(true);
                      }}
                      onDragLeave={(e) => {
                        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setNewBrandDragOver(false);
                      }}
                      onDrop={(e) => {
                        setNewBrandDragOver(false);
                        const f = e.dataTransfer?.files?.[0];
                        if (f && f.type.startsWith("image/")) {
                          e.preventDefault();
                          handleNewBrandFile(f);
                        }
                      }}
                    >
                      <input
                        ref={newBrandFileRef}
                        type="file"
                        accept="image/*"
                        style={{ display: "none" }}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = "";
                          if (f) handleNewBrandFile(f);
                        }}
                      />
                      <div className="acct-v2-add-brand-row">
                        <input
                          type="text"
                          value={newBrandName}
                          onChange={(e) => setNewBrandName(e.target.value)}
                          placeholder="输入品牌名称（例如：小米 / Anker）"
                          maxLength={32}
                          autoFocus
                        />
                        <button
                          type="button"
                          className="acct-v2-upload-btn"
                          onClick={() => newBrandFileRef.current?.click()}
                          title="上传 PNG / JPG / WebP / SVG（支持拖拽）"
                        >
                          <UploadSimple size={14} />
                          <span>{newBrandLogoImage ? "更换图" : "上传图"}</span>
                        </button>
                      </div>
                      {newBrandLogoImage && (
                        <div className="acct-v2-add-brand-preview">
                          <span className="cover-logo-thumb-preview is-paper" title="白底预览">
                            <img src={newBrandLogoImage} alt="新 LOGO 预览" />
                          </span>
                          <label className="cover-logo-scale-control" title="默认缩放比例">
                            <input
                              type="range"
                              min={0.6}
                              max={2.2}
                              step={0.05}
                              value={newBrandLogoScale}
                              onChange={(e) => setNewBrandLogoScale(parseFloat(e.target.value))}
                            />
                            <em>{Math.round(newBrandLogoScale * 100)}%</em>
                          </label>
                          <button
                            type="button"
                            className="export-logo-remove-btn"
                            title="移除已选图片"
                            onClick={() => {
                              setNewBrandLogoImage("");
                              setNewBrandLogoScale(1);
                            }}
                          >
                            <X size={12} weight="bold" />
                          </button>
                        </div>
                      )}
                      <div className="acct-v2-add-brand-foot">
                        <span className="acct-v2-add-brand-tip">可仅填文字品牌，或拖入透明 PNG LOGO</span>
                        <div className="acct-v2-add-brand-btns">
                          <button
                            type="button"
                            className="acct-v2-cancel-btn"
                            onClick={() => {
                              setShowAddBrandForm(false);
                              setNewBrandName("");
                              setNewBrandLogoImage("");
                              setNewBrandLogoScale(1);
                            }}
                          >
                            取消
                          </button>
                          <button type="submit" className="acct-v2-save-pwd-btn">
                            保存 LOGO
                          </button>
                        </div>
                      </div>
                    </form>
                  )}

                  <div className={`acct-v2-brands ${manageBrandsMode ? "is-managing" : ""}`}>
                    {visiblePresetBrands.map((preset) => {
                      const activeDefault = (workspace.defaultBrandName || "ulefone").toLowerCase() === preset.value.toLowerCase();
                      return (
                        <span key={preset.value} className="saved-brand-chip-wrap">
                          <button
                            type="button"
                            className={`acct-v2-brand-chip ${activeDefault ? "active" : ""}`}
                            onClick={() => setDefaultBrand(preset.value)}
                            title={`设为新建项目默认品牌：${preset.label}`}
                          >
                            {preset.img ? <img src={preset.img} alt={preset.label} /> : <span>{preset.label}</span>}
                          </button>
                          <button
                            type="button"
                            className="saved-brand-del-btn"
                            title={`删除预设品牌 ${preset.label}`}
                            aria-label={`删除 ${preset.label}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              hidePresetBrand(preset.value);
                            }}
                          >
                            <X size={10} weight="bold" />
                          </button>
                        </span>
                      );
                    })}
                    {(workspace.brandLibrary || []).map((brand) => {
                      const activeDefault = (workspace.defaultBrandName || "").toLowerCase() === brand.name.toLowerCase();
                      return (
                        <span key={brand.id} className="saved-brand-chip-wrap">
                          <button
                            type="button"
                            className={`acct-v2-brand-chip is-saved ${activeDefault ? "active" : ""}`}
                            onClick={() => setDefaultBrand(brand.name)}
                            title={`设为新建项目默认品牌：${brand.name}`}
                          >
                            {brand.logoImage ? <img src={thumbSrc(brand.logoImage, 120)} alt={brand.name} /> : <span>{brand.name}</span>}
                          </button>
                          <button
                            type="button"
                            className="saved-brand-del-btn"
                            title={`删除常用品牌 ${brand.name}`}
                            aria-label={`删除 ${brand.name}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteBrandFromLibrary(brand.id);
                            }}
                          >
                            <X size={10} weight="bold" />
                          </button>
                        </span>
                      );
                    })}
                    {visiblePresetBrands.length === 0 && (workspace.brandLibrary || []).length === 0 && (
                      <div className="acct-v2-brands-empty">暂无品牌 LOGO，点击右上角「添加 LOGO」新增</div>
                    )}
                  </div>
                  <div className="acct-v2-brands-foot">
                    <p className="acct-v2-hint">
                      {manageBrandsMode
                        ? "点击品牌右上角 × 即可删除（含预设与自定义）"
                        : "点击设为新建项目默认品牌 · 悬停或点「管理」可删除"}
                    </p>
                    {(workspace.hiddenPresetBrands || []).length > 0 && (
                      <button
                        type="button"
                        className="brand-restore-presets-btn"
                        onClick={restorePresetBrands}
                      >
                        <ArrowCounterClockwise size={11} />
                        <span>恢复默认预设</span>
                      </button>
                    )}
                  </div>
                </section>

                {isAdmin && (
                  <section className="acct-v2-section">
                    <div className="acct-v2-sec-head">
                      <h4>团队管理</h4>
                      <span className="acct-v2-sec-meta">管理员</span>
                    </div>
                    <div className="acct-v2-admin-row">
                      <div className="acct-v2-admin-info">
                        <span className="acct-v2-admin-icon">
                          <UsersThree size={17} weight="duotone" />
                        </span>
                        <div>
                          <strong>用户与数据管理</strong>
                          <span>管理账号、改密、在线会话与工作区数据</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="acct-v2-admin-btn"
                        onClick={() => {
                          closeAccountModal();
                          setShowAdminUsersModal(true);
                        }}
                      >
                        <span>管理用户</span>
                        <CaretRight size={13} weight="bold" />
                      </button>
                    </div>
                  </section>
                )}

                <section className="acct-v2-section is-last">
                  <div className="acct-v2-sec-head">
                    <h4>数据备份与维护</h4>
                  </div>
                  {userStorage && (() => {
                    const usedMb = (userStorage.usedBytes / (1024 * 1024)).toFixed(userStorage.usedBytes < 1024 * 1024 ? 2 : 1);
                    const pct = userStorage.isUnlimited || userStorage.quotaMb <= 0
                      ? 0
                      : Math.min(100, (userStorage.usedBytes / (userStorage.quotaMb * 1024 * 1024)) * 100);
                    const level = pct >= 95 ? "is-danger" : pct >= 80 ? "is-warn" : "";
                    return (
                      <div className="acct-v2-storage-box">
                        <div className="acct-v2-storage-head">
                          <span>存储空间使用</span>
                          <b className={level}>
                            {usedMb} MB{userStorage.isUnlimited ? " · 无限制" : ` / ${userStorage.quotaMb} MB`}
                          </b>
                        </div>
                        {!userStorage.isUnlimited && (
                          <div className="admin-u-storage-track">
                            <i className={level} style={{ width: `${Math.max(userStorage.usedBytes > 0 ? 2 : 0, pct)}%` }} />
                          </div>
                        )}
                      </div>
                    );
                  })()}
                  <div className={`acct-v2-backup-grid ${isAdmin ? "" : "is-two-col"}`}>
                    <button type="button" className="acct-v2-action-btn" onClick={exportWorkspaceBackup}>
                      <DownloadSimple size={15} weight="regular" />
                      <span>导出备份</span>
                    </button>
                    <button type="button" className="acct-v2-action-btn" onClick={() => restoreBackupInputRef.current?.click()}>
                      <UploadSimple size={15} weight="regular" />
                      <span>恢复备份</span>
                    </button>
                    {isAdmin && (
                      <button type="button" className="acct-v2-action-btn" disabled={isCleaningMedia} onClick={() => void handleCleanupUnusedMedia()}>
                        <Trash size={15} weight="regular" />
                        <span>{isCleaningMedia ? "清理中…" : "清理缓存"}</span>
                      </button>
                    )}
                  </div>
                  <p className="acct-v2-hint">
                    {isAdmin
                      ? "导出/恢复全部项目与分镜 JSON，或清理已删除镜头的残留缓存图片"
                      : "导出或恢复你个人空间内的全部项目与分镜 JSON 备份"}
                  </p>
                  <input
                    ref={restoreBackupInputRef}
                    type="file"
                    accept=".json,application/json"
                    style={{ display: "none" }}
                    onChange={(e) => {
                      void handleRestoreWorkspaceBackup(e.target.files?.[0]);
                    }}
                  />
                </section>
              </div>
              <footer className="acct-v2-footer">
                <button type="button" className="acct-v2-logout-btn" onClick={handleLogout}>
                  退出登录
                </button>
                <button type="button" className="yellow-btn" onClick={closeAccountModal}>
                  完成
                </button>
              </footer>
            </div>
          </div>
        );
      })()}

      {shareModalProjectId && (() => {
        const targetProj =
          activeSharedMeta?.projectId === shareModalProjectId && activeSharedProject
            ? activeSharedProject
            : workspace.projects.find((p) => p.id === shareModalProjectId);
        if (!targetProj) return null;
        return (
          <ShareProjectModal
            projectId={targetProj.id}
            projectName={targetProj.name}
            isSharedIncoming={activeSharedMeta?.projectId === targetProj.id}
            ownerName={activeSharedMeta?.ownerName}
            shareRoleIncoming={activeSharedMeta?.role}
            contacts={contacts}
            collaborators={sharesByProject[targetProj.id] || []}
            accessKey={accessKey}
            onClose={() => setShareModalProjectId(null)}
            onRefreshCollab={refreshCollab}
            onNotify={(msg) => setToast(msg)}
          />
        );
      })()}

      {showAdminUsersModal && currentUser?.role === "admin" && (
        <AdminUsersModal
          currentUserId={currentUser.id}
          accessKey={accessKey}
          onClose={() => setShowAdminUsersModal(false)}
          onNotify={(msg) => setToast(msg)}
          onCurrentUserDataChanged={() => {
            if (currentUserRef.current) {
              workspaceVersionRef.current = "";
              void loadWorkspace(currentUserRef.current, accessKeyRef.current);
            }
          }}
        />
      )}

      {showCoverModal && project && (
        <CoverSettingsModal
          project={project}
          onSave={(cover) => {
            const nextClient = cover.client || project.client || "ulefone";
            setBrandLogo(nextClient);
            updateProject({ cover, client: nextClient });
            setToast("封面设置已更新");
          }}
          onSaveAndExport={screen !== "export" ? (cover) => {
            const nextClient = cover.client || project.client || "ulefone";
            setBrandLogo(nextClient);
            updateProject({ cover, client: nextClient });
            setScreen("export");
            syncRouteState("export", project.id, tab, "push");
            setToast("封面已保存，正在预览导出");
          } : undefined}
          onOpenExportLogo={() => {
            setShowCoverModal(false);
            setScreen("export");
            setExportPanel("logo");
            syncRouteState("export", project.id, tab, "push");
          }}
          onClose={() => setShowCoverModal(false)}
        />
      )}

      {showScreeningModal && project && (
        <ScreeningPlayerModal
          project={project}
          imageFor={imageFor}
          onClose={() => setShowScreeningModal(false)}
        />
      )}

      {planModalDraft && project && (
        <div className="modal-backdrop" onClick={() => setPlanModalDraft(null)}>
          <section className="plan-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <header className="plan-modal-header">
              <h2>{planModalDraft.mode === "create" ? "新建拍摄计划" : "编辑拍摄计划"}</h2>
              <button type="button" className="close-btn" onClick={() => setPlanModalDraft(null)}><X /></button>
            </header>
            <div className="plan-modal-body">
              <label className="plan-modal-field">
                <span><i>*</i>拍摄场次</span>
                <input
                  type="text"
                  autoFocus
                  value={planModalDraft.plan.scene}
                  onChange={(e) =>
                    setPlanModalDraft({
                      ...planModalDraft,
                      plan: { ...planModalDraft.plan, scene: e.target.value },
                    })
                  }
                  placeholder="请填写需要拍摄场次的编号或者名称"
                />
              </label>

              <div className="plan-modal-grid">
                <div className="plan-modal-field">
                  <span className="plan-field-label">时段</span>
                  <AppleSelect
                    variant="field"
                    allowClear
                    value={planModalDraft.plan.timeOfDay || ""}
                    placeholder="请选择"
                    options={(() => {
                      const base = ["白天", "夜晚", "日出", "清晨", "中午", "下午", "傍晚", "黄昏"];
                      const cur = planModalDraft.plan.timeOfDay || "";
                      const list = cur && !base.includes(cur) ? [cur, ...base] : base;
                      return list.map((x) => ({ value: x, label: x }));
                    })()}
                    onChange={(val) =>
                      setPlanModalDraft({
                        ...planModalDraft,
                        plan: { ...planModalDraft.plan, timeOfDay: val },
                      })
                    }
                  />
                </div>

                <div className="plan-modal-field">
                  <span className="plan-field-label">内/外景</span>
                  <AppleSelect
                    variant="field"
                    allowClear
                    value={planModalDraft.plan.interior || ""}
                    placeholder="请选择"
                    options={(() => {
                      const base = ["内景", "外景"];
                      const cur = planModalDraft.plan.interior || "";
                      const list = cur && !base.includes(cur) ? [cur, ...base] : base;
                      return list.map((x) => ({ value: x, label: x }));
                    })()}
                    onChange={(val) =>
                      setPlanModalDraft({
                        ...planModalDraft,
                        plan: { ...planModalDraft.plan, interior: val },
                      })
                    }
                  />
                </div>
              </div>

              <div className="plan-modal-grid">
                <div className="plan-modal-field">
                  <span className="plan-field-label">计划拍摄日期</span>
                  <AppleDatePicker
                    value={planModalDraft.plan.date || ""}
                    placeholder="请选择日期"
                    onChange={(val) =>
                      setPlanModalDraft({
                        ...planModalDraft,
                        plan: { ...planModalDraft.plan, date: val },
                      })
                    }
                  />
                </div>

                <div className="plan-modal-field">
                  <span className="plan-field-label">计划拍摄时间</span>
                  <AppleTimePicker
                    value={planModalDraft.plan.time || ""}
                    placeholder="请选择时间"
                    onChange={(val) =>
                      setPlanModalDraft({
                        ...planModalDraft,
                        plan: { ...planModalDraft.plan, time: val },
                      })
                    }
                  />
                </div>
              </div>

              <label className="plan-modal-field">
                <span>拍摄地点</span>
                <input
                  type="text"
                  value={planModalDraft.plan.location || ""}
                  onChange={(e) =>
                    setPlanModalDraft({
                      ...planModalDraft,
                      plan: { ...planModalDraft.plan, location: e.target.value },
                    })
                  }
                  placeholder="请填写地址"
                />
              </label>
            </div>

            <footer className="plan-modal-footer">
              {planModalDraft.mode === "edit" && (
                <button
                  type="button"
                  className="plan-delete-btn"
                  onClick={() => {
                    const targetScene = planModalDraft.originalScene || planModalDraft.plan.scene;
                    setConfirmDialog({
                      title: "删除拍摄计划",
                      message: `确定删除场次“${targetScene}”的拍摄计划吗？该场次下的镜头将变为未规划。`,
                      confirmLabel: "删除场次",
                      danger: true,
                      onConfirm: () => {
                        const nextPlans = (project.shootPlans || []).filter((p) => p.scene !== targetScene);
                        const nextShots = project.shots.map((s) => (s.scene === targetScene ? { ...s, scene: "" } : s));
                        const nextNotices = (project.notices || []).map((n) => ({
                          ...n,
                          planSchedules: (n.planSchedules || []).filter((ps) => ps.scene !== targetScene),
                        }));
                        updateProject({ shootPlans: nextPlans, shots: nextShots, notices: nextNotices });
                        if (selectedExportScenes) {
                          setSelectedExportScenes(selectedExportScenes.filter((s) => s !== targetScene));
                        }
                        setPlanModalDraft(null);
                        setToast(`已删除拍摄计划“${targetScene}”`);
                      },
                    });
                  }}
                >
                  删除场次
                </button>
              )}
              <div style={{ display: "flex", gap: 10, marginLeft: "auto" }}>
                <button
                  type="button"
                  className="yellow-btn plan-submit-btn"
                  onClick={() => {
                    const sceneName = planModalDraft.plan.scene.trim();
                    if (!sceneName) {
                      setToast("请填写拍摄场次");
                      return;
                    }
                    const existingPlans = [...(project.shootPlans || [])];
                    if (planModalDraft.mode === "create") {
                      if (!existingPlans.some((p) => p.scene === sceneName)) {
                        existingPlans.push({ ...planModalDraft.plan, scene: sceneName });
                      }
                      updateProject({ shootPlans: existingPlans });
                      setToast(`已创建拍摄计划“${sceneName}”`);
                    } else {
                      const oldScene = planModalDraft.originalScene || sceneName;
                      const idx = existingPlans.findIndex((p) => p.scene === oldScene);
                      const updatedPlan = { ...planModalDraft.plan, scene: sceneName };
                      if (idx >= 0) {
                        existingPlans[idx] = updatedPlan;
                      } else {
                        existingPlans.push(updatedPlan);
                      }
                      const nextShots = oldScene !== sceneName
                        ? project.shots.map((s) => (s.scene === oldScene ? { ...s, scene: sceneName } : s))
                        : project.shots;
                      const nextNotices = oldScene !== sceneName
                        ? (project.notices || []).map((n) => ({
                            ...n,
                            planSchedules: (n.planSchedules || []).map((ps) =>
                              ps.scene === oldScene ? { ...ps, scene: sceneName } : ps
                            ),
                          }))
                        : project.notices;
                      updateProject({ shootPlans: existingPlans, shots: nextShots, notices: nextNotices });
                      if (oldScene !== sceneName && selectedExportScenes) {
                        setSelectedExportScenes(selectedExportScenes.map((s) => (s === oldScene ? sceneName : s)));
                      }
                      setToast(`已更新拍摄计划“${sceneName}”`);
                    }
                    setPlanModalDraft(null);
                  }}
                >
                  {planModalDraft.mode === "create" ? "创建" : "保存"}
                </button>
                <button type="button" className="plan-cancel-btn" onClick={() => setPlanModalDraft(null)}>
                  取消
                </button>
              </div>
            </footer>
          </section>
        </div>
      )}

      {showTemplatesLibraryModal && (
        <div
          className="template-lib-overlay"
          onClick={() => {
            setShowTemplatesLibraryModal(false);
            setTemplateMenuId(null);
          }}
        >
          <section className="template-lib-dialog" onClick={(e) => e.stopPropagation()}>
            <header className="template-lib-header">
              <h2>模板库</h2>
              <button
                type="button"
                className="template-lib-close"
                onClick={() => setShowTemplatesLibraryModal(false)}
                title="关闭"
              >
                <X weight="bold" size={20} />
              </button>
            </header>
            <div className="template-cards-row">
              {[...builtinTemplates, ...(workspace.columnTemplates || [])].map((tmpl) => {
                const isSelected = selectedTemplateId === tmpl.id;
                const isBuiltin = builtinTemplates.some((b) => b.id === tmpl.id);
                const colNames = ["镜号", ...tmpl.columns.filter((c) => c.visible).map((c) => c.label)];
                return (
                  <article
                    key={tmpl.id}
                    className={`template-card ${isSelected ? "is-selected" : ""}`}
                    onClick={() => {
                      setSelectedTemplateId(tmpl.id);
                      setTemplateMenuId(null);
                    }}
                  >
                    <header className="tmpl-card-header">
                      <div className="tmpl-title-wrap">
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="3" y="4" width="7" height="16" rx="1.5" />
                          <rect x="14" y="4" width="7" height="16" rx="1.5" />
                        </svg>
                        <span className="tmpl-card-name" title={tmpl.name}>{tmpl.name}</span>
                      </div>
                      <button
                        type="button"
                        className="tmpl-menu-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          setTemplateMenuId(templateMenuId === tmpl.id ? null : tmpl.id);
                        }}
                        title="更多操作"
                      >
                        <DotsThree weight="bold" size={18} />
                      </button>
                    </header>

                    {templateMenuId === tmpl.id && (
                      <div className="tmpl-card-menu-popover" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => {
                            setTemplateMenuId(null);
                            applyColumnTemplateObj(tmpl);
                          }}
                        >
                          <Check size={14} /> 设为当前模板
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicateTemplate(tmpl)}
                        >
                          <Copy size={14} /> 复制模板
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTemplateMenuId(null);
                            setEditingTemplate({ ...tmpl, columns: tmpl.columns.map((c) => ({ ...c })) });
                          }}
                        >
                          <PencilSimple size={14} /> 编辑列设置
                        </button>
                        {!isBuiltin && (
                          <button
                            type="button"
                            className="danger"
                            onClick={() => handleDeleteTemplate(tmpl.id, tmpl.name)}
                          >
                            <Trash size={14} /> 删除模板
                          </button>
                        )}
                      </div>
                    )}

                    <div className="tmpl-columns-box">
                      {colNames.map((cName, idx) => (
                        <div key={`${tmpl.id}-${cName}-${idx}`} className="tmpl-column-item">
                          <span className="tmpl-column-dot" />
                          <span>{cName}</span>
                        </div>
                      ))}
                    </div>

                    <div className="tmpl-card-footer">
                      <button
                        type="button"
                        className="tmpl-use-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          applyColumnTemplateObj(tmpl);
                        }}
                      >
                        使用
                      </button>
                      <button
                        type="button"
                        className="tmpl-edit-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingTemplate({ ...tmpl, columns: tmpl.columns.map((c) => ({ ...c })) });
                        }}
                      >
                        编辑
                      </button>
                    </div>
                  </article>
                );
              })}

              <button
                type="button"
                className="tmpl-add-card"
                onClick={() => {
                  setNewTemplateName(project ? `${project.name}分镜模板` : "新自定义分镜模板");
                  setShowNewTemplateModal(true);
                }}
                title="新建或从当前配置保存为新模板"
              >
                <Plus size={28} weight="bold" />
              </button>
            </div>
          </section>
        </div>
      )}

      {showNewTemplateModal && (
        <div className="modal-overlay" onClick={() => setShowNewTemplateModal(false)}>
          <section className="edit-modal compact-modal" onClick={(e) => e.stopPropagation()}>
            <header>
              <h2>新建分镜模板</h2>
              <button onClick={() => setShowNewTemplateModal(false)}><X /></button>
            </header>
            <label>
              模板名称
              <input
                value={newTemplateName}
                onChange={(e) => setNewTemplateName(e.target.value)}
                placeholder="例如：短视频分镜 / 广告大片"
                autoFocus
              />
            </label>
            <p style={{ fontSize: "12px", color: "#64748b", margin: "10px 0 16px" }}>
              将以当前分镜的列配置（共 {visibleColumnSettings.length} 列）创建新模板，并在模板库中持久保存。
            </p>
            <div className="modal-actions">
              <button className="pill-button" onClick={() => setShowNewTemplateModal(false)}>取消</button>
              <button className="yellow-btn" onClick={handleSaveNewTemplate}>创建模板</button>
            </div>
          </section>
        </div>
      )}

      {editingTemplate && (
        <div className="modal-overlay" onClick={() => setEditingTemplate(null)}>
          <section className="edit-modal" style={{ maxWidth: "520px" }} onClick={(e) => e.stopPropagation()}>
            <header>
              <h2>编辑模板：{editingTemplate.name}</h2>
              <button onClick={() => setEditingTemplate(null)}><X /></button>
            </header>
            <label style={{ margin: "12px 0 16px" }}>
              模板名称
              <input
                value={editingTemplate.name}
                onChange={(e) => setEditingTemplate({ ...editingTemplate, name: e.target.value })}
              />
            </label>
            <h4 style={{ fontSize: "13px", fontWeight: "700", marginBottom: "8px", color: "var(--ink)" }}>包含的列</h4>
            <div style={{ display: "grid", gap: "8px", maxHeight: "280px", overflowY: "auto", border: "1px solid var(--line)", borderRadius: "8px", padding: "12px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", color: "var(--muted)" }}>
                <span className="tmpl-column-dot" /> <span>镜号（固定首列）</span>
              </div>
              {editingTemplate.columns.map((c, idx) => (
                <label key={c.key} style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", margin: 0, cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={c.visible}
                    onChange={(e) => {
                      const next = editingTemplate.columns.map((col, i) => (i === idx ? { ...col, visible: e.target.checked } : col));
                      setEditingTemplate({ ...editingTemplate, columns: next });
                    }}
                  />
                  <span>{c.label}</span>
                </label>
              ))}
            </div>
            <div className="modal-actions" style={{ marginTop: "20px" }}>
              <button className="pill-button" onClick={() => setEditingTemplate(null)}>取消</button>
              <button className="yellow-btn" onClick={handleSaveEditedTemplate}>保存模板</button>
            </div>
          </section>
        </div>
      )}

      {showTrashModal && (
        <div
          className="modal-backdrop"
          onClick={() => setShowTrashModal(false)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setShowTrashModal(false);
          }}
        >
          <section className="trash-modal-dialog" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <header className="trash-modal-header">
              <div className="trash-modal-title-wrap">
                <div className="trash-modal-icon">
                  <Trash size={18} weight="bold" />
                </div>
                <div>
                  <h2>回收站</h2>
                  <p>{(workspace.trash?.length || 0) > 0 ? `共 ${workspace.trash!.length} 个已删除项目` : "删除的项目将暂时保存在这里"}</p>
                </div>
              </div>
              <div className="trash-modal-head-actions">
                {(workspace.trash?.length || 0) > 0 && (
                  <button type="button" className="trash-empty-btn" onClick={emptyTrash}>
                    清空回收站
                  </button>
                )}
                <button type="button" className="modal-close-btn" onClick={() => setShowTrashModal(false)} title="关闭">
                  <X size={18} />
                </button>
              </div>
            </header>
            <div className="trash-modal-body">
              {!(workspace.trash && workspace.trash.length > 0) ? (
                <div className="trash-empty-state">
                  <Trash size={34} weight="regular" />
                  <b>回收站为空</b>
                  <span>点击项目菜单“移入回收站”或将项目拖到右下角回收站图标即可暂存</span>
                </div>
              ) : (
                <div className="trash-list">
                  {workspace.trash.map((item) => {
                    const thumb = item.cover?.heroImage || item.shots?.find((s) => s.image)?.image || "";
                    return (
                      <div className="trash-item-row" key={item.id}>
                        <div className="trash-item-thumb">
                          {thumb ? (
                            <img src={thumbSrc(thumb, 360)} alt="" loading="lazy" decoding="async" />
                          ) : (
                            <FilmSlate size={20} weight="fill" />
                          )}
                        </div>
                        <div className="trash-item-info">
                          <strong>{item.name}</strong>
                          <small>
                            {(item.shots || []).length} 个镜头
                            {item.format ? ` · ${item.format}` : ""}
                            {item.deletedAt ? ` · 删除于 ${formatProjectDate(item.deletedAt)}` : ""}
                          </small>
                        </div>
                        <div className="trash-item-actions">
                          <button type="button" className="trash-restore-btn" onClick={() => restoreTrashedProject(item.id)}>
                            <ArrowCounterClockwise size={14} weight="bold" /> 恢复
                          </button>
                          <button
                            type="button"
                            className="trash-delete-btn"
                            title="彻底删除"
                            onClick={() => permanentlyDeleteTrashedProject(item)}
                          >
                            <Trash size={15} weight="bold" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {confirmDialog && (
        <div
          className="modal-backdrop app-confirm-backdrop"
          onClick={() => setConfirmDialog(null)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setConfirmDialog(null);
          }}
        >
          <section className="modal-card app-confirm-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className="app-confirm-head">
              <div className={`app-confirm-icon ${confirmDialog.danger ? "is-danger" : ""}`}>
                {confirmDialog.danger ? <Trash size={18} weight="bold" /> : <Bell size={18} weight="bold" />}
              </div>
              <div className="app-confirm-text">
                <h3>{confirmDialog.title}</h3>
                <p>{confirmDialog.message}</p>
              </div>
            </div>
            <div className="app-confirm-actions">
              {!confirmDialog.alertOnly && (
                <button
                  type="button"
                  className="pill-button"
                  onClick={() => {
                    const cancelAction = confirmDialog.onCancel;
                    setConfirmDialog(null);
                    cancelAction?.();
                  }}
                >
                  {confirmDialog.cancelLabel || "取消"}
                </button>
              )}
              <button
                type="button"
                autoFocus
                className={confirmDialog.danger ? "app-confirm-danger-btn" : "yellow-btn"}
                onClick={() => {
                  const action = confirmDialog.onConfirm;
                  setConfirmDialog(null);
                  action?.();
                }}
              >
                {confirmDialog.confirmLabel || "确定"}
              </button>
            </div>
          </section>
        </div>
      )}
      {toast && (() => {
        const isErr = /失败|错误|过大/.test(toast);
        return (
          <div
            className={`toast ${isErr ? "is-error" : ""}`}
            role="status"
            aria-live="polite"
            onClick={() => setToast("")}
            title="点击关闭提示"
          >
            {isErr ? <Prohibit weight="bold" /> : <Check weight="bold" />}
            <span>{toast}</span>
          </div>
        );
      })()}
    </>
  );

  if (loading) return (
    <main className="loading-page">
      <div className="loading-logo-wrap">
        <span className="loading-logo-ring" />
        <MediaStoryLogo size={84} className="loading-logo-svg" />
      </div>
      <p className="loading-text">正在打开 MediaStory…</p>
      <div className="loading-progress-track"><span className="loading-progress-bar" /></div>
    </main>
  );

  if (!currentUser) return (
    <LoginHome
      initialError={authError}
      onAuthenticated={(user) => handleAuthenticatedUser(user)}
    />
  );

  const goHomeRoot = () => {
    setActiveGroupId("all");
    setSearch("");
    setNewProjectMenu(false);
    setShowSortMenu(false);
    setProjectMenu(null);
    setFolderMenuId(null);
    setShowAccountMenu(false);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  if (screen === "projects" || screen === "contacts") return (
    <main className="projects-shell">
      <aside className="project-rail">
        <button type="button" className="bolt-brand" onClick={() => { setScreen("projects"); goHomeRoot(); }} title="返回项目首页">
          <div className="flash-logo"><MediaStoryLogo dotColor="#18181B" /></div>
        </button>
        <nav>
          <button
            type="button"
            className={screen === "projects" ? "active" : ""}
            onClick={() => { setScreen("projects"); goHomeRoot(); }}
            title="我的项目"
          >
            <FolderOpen weight={screen === "projects" ? "fill" : "duotone"} /><span>项目</span>
          </button>
          <button
            type="button"
            className={screen === "contacts" ? "active" : ""}
            onClick={() => {
              setScreen("contacts");
              setShowAccountMenu(false);
              void refreshCollab();
            }}
            title="联系人与协作"
          >
            <UsersThree weight={screen === "contacts" ? "fill" : "duotone"} />
            <span>联系人</span>
          </button>
        </nav>
        <div className="account-anchor" ref={accountMenuRef}>
          <button
            type="button"
            className={`account-button ${showAccountMenu ? "active" : ""}`}
            aria-expanded={showAccountMenu}
            onClick={(e) => {
              e.stopPropagation();
              setNewProjectMenu(false);
              setShowSortMenu(false);
              setProjectMenu(null);
              setFolderMenuId(null);
              setShowAccountMenu((prev) => !prev);
            }}
            title="我的账号"
          >
            <UserWAvatar size={36} user={currentUser} />
            <span>我的账号</span>
          </button>
          {showAccountMenu && (
            <div className="account-popover" onClick={(e) => e.stopPropagation()}>
              <div className="account-popover-header">
                <UserWAvatar size={42} user={currentUser} />
                <div className="account-popover-info">
                  <div className="account-popover-name">{currentUser.displayName || currentUser.username}</div>
                  <div className="account-popover-role">{currentUser.role === "admin" ? "管理员" : "团队成员"}</div>
                </div>
              </div>
              <div className="account-popover-divider" />
              {currentUser.role === "admin" && (
                <button
                  type="button"
                  className="account-popover-item"
                  onClick={() => {
                    setShowAccountMenu(false);
                    setShowAdminUsersModal(true);
                  }}
                >
                  <UsersThree weight="bold" />
                  <span>用户管理</span>
                </button>
              )}
              <button
                type="button"
                className="account-popover-item"
                onClick={() => {
                  setShowAccountMenu(false);
                  setShowAccountModal(true);
                }}
              >
                <GearSix weight="bold" />
                <span>账号设置</span>
              </button>
              <button
                type="button"
                className="account-popover-item danger"
                onClick={handleLogout}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
                  <polyline points="16 17 21 12 16 7"/>
                  <line x1="21" y1="12" x2="9" y2="12"/>
                </svg>
                <span>退出登录</span>
              </button>
            </div>
          )}
        </div>
      </aside>
      {screen === "contacts" ? (
        <ContactsView
          contacts={contacts}
          sharedWithMe={sharedWithMe}
          ownProjects={workspace.projects.map((p) => ({
            id: p.id,
            name: p.name,
            format: p.format,
            shotCount: p.shots.length,
          }))}
          sharesByProject={sharesByProject}
          loading={collabLoading}
          accessKey={accessKey}
          onRefresh={refreshCollab}
          onNotify={(msg) => setToast(msg)}
          onOpenSharedProject={(item) => void openSharedProject(item)}
          onOpenShareModal={(pid) => setShareModalProjectId(pid)}
        />
      ) : (
      <section className="projects-main">
        <header className="projects-top">
          <div>
            <h1>我的项目</h1>
          </div>
          <div className="projects-actions">
            <div className="projects-sort-wrap" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className="projects-sort-btn"
                onClick={() => setShowSortMenu((v) => !v)}
                title="排序方式"
              >
                <span className="projects-sort-prefix">排序：</span>
                <b>{projectSort === "recent" ? "最近编辑" : projectSort === "created" ? "创建时间" : projectSort === "name" ? "项目名称" : "镜头数量"}</b>
                <CaretDown weight="bold" />
              </button>
              {showSortMenu && (
                <div className="mini-menu projects-sort-menu">
                  {[
                    { key: "recent" as const, label: "最近编辑" },
                    { key: "created" as const, label: "创建时间" },
                    { key: "name" as const, label: "项目名称" },
                    { key: "shots" as const, label: "镜头数量" },
                  ].map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      className={projectSort === opt.key ? "is-active" : ""}
                      onClick={() => {
                        updateProjectSort(opt.key);
                        setShowSortMenu(false);
                      }}
                    >
                      <span>{opt.label}</span>
                      {projectSort === opt.key && <Check weight="bold" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <label className="search-box">
              <MagnifyingGlass />
              <input
                ref={searchInputRef}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape" && search) {
                    e.preventDefault();
                    e.stopPropagation();
                    setSearch("");
                  }
                }}
                placeholder="搜索项目或文件夹…"
              />
              {search && (
                <button
                  type="button"
                  className="search-clear-btn"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setSearch("");
                    searchInputRef.current?.focus();
                  }}
                  aria-label="清空搜索"
                  title="清空搜索"
                >
                  <X size={13} weight="bold" />
                </button>
              )}
            </label>
            <button className="pill-button" onClick={() => setShowTemplatesLibraryModal(true)}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: 4, flexShrink: 0 }}>
                <rect x="3" y="4" width="7" height="16" rx="2"/>
                <rect x="14" y="4" width="7" height="16" rx="2"/>
              </svg>
              {workspace.columnTemplates?.length ? `${String(workspace.columnTemplates.length + 3).padStart(2, "0")} ` : ""}模板
            </button>
          </div>
        </header>

        {currentFolderId && (
          <div className="projects-breadcrumb-bar">
            <button
              type="button"
              className="win-up-btn"
              title="返回上一级"
              aria-label="返回上一级"
              onClick={() => {
                const cur = projectGroups.find((g) => g.id === currentFolderId);
                setActiveGroupId(cur?.parentId || "all");
              }}
            >
              <ArrowLeft size={16} weight="regular" />
            </button>
            <nav className="win-breadcrumbs" aria-label="文件夹路径">
              <button
                type="button"
                className={`win-crumb ${dropGroupId === "all" ? "is-drop-target" : ""}`}
                onClick={() => setActiveGroupId("all")}
                onDragOver={(e) => {
                  if (!draggingProjectId && !draggingGroupId) return;
                  e.preventDefault();
                  setDropGroupId("all");
                }}
                onDragLeave={() => {
                  if (dropGroupId === "all") setDropGroupId(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const pid = draggingProjectId || e.dataTransfer.getData("application/x-project-id");
                  const gid = draggingGroupId || e.dataTransfer.getData("application/x-group-id");
                  if (pid) moveProjectToGroup(pid, "");
                  else if (gid) moveGroupToParent(gid, "");
                  setDraggingProjectId(null);
                  setDraggingGroupId(null);
                  setDropGroupId(null);
                }}
              >
                <span>我的项目</span>
              </button>
              {breadcrumbPath.map((crumb, idx) => {
                const isLast = idx === breadcrumbPath.length - 1;
                return (
                  <div key={crumb.id} className="win-crumb-item">
                    <span className="win-crumb-sep">/</span>
                    <button
                      type="button"
                      className={`win-crumb ${isLast ? "active" : ""} ${dropGroupId === crumb.id ? "is-drop-target" : ""}`}
                      onClick={() => setActiveGroupId(crumb.id)}
                      onDragOver={(e) => {
                        if ((!draggingProjectId && !draggingGroupId) || draggingGroupId === crumb.id) return;
                        e.preventDefault();
                        setDropGroupId(crumb.id);
                      }}
                      onDragLeave={() => {
                        if (dropGroupId === crumb.id) setDropGroupId(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        const pid = draggingProjectId || e.dataTransfer.getData("application/x-project-id");
                        const gid = draggingGroupId || e.dataTransfer.getData("application/x-group-id");
                        if (pid) moveProjectToGroup(pid, crumb.id);
                        else if (gid) moveGroupToParent(gid, crumb.id);
                        setDraggingProjectId(null);
                        setDraggingGroupId(null);
                        setDropGroupId(null);
                      }}
                    >
                      <span>{crumb.name}</span>
                    </button>
                  </div>
                );
              })}
            </nav>
          </div>
        )}

        {(draggingProjectId || draggingGroupId) && (
          <div className="drag-move-hint">
            拖到文件夹卡片、面包屑「我的项目」或右下角回收站以移动或删除
          </div>
        )}

        {(visibleFolders.length > 0 || projects.length > 0) && (
        <div className="project-grid">
          <article className="folder-card new-project-card">
            <button
              className="new-project"
              onClick={(e) => {
                e.stopPropagation();
                setNewProjectMenu(!newProjectMenu);
              }}
            >
              <div className="new-card-inner">
                <span className="new-card-plus-badge"><Plus size={20} weight="bold" /></span>
                <span className="new-card-title">新建内容</span>
                <span className="new-card-chips">
                  <em>项目</em>
                  <em>文件夹</em>
                  <em>导入</em>
                </span>
              </div>
              <b>新建</b>
              <span>项目、文件夹或导入</span>
            </button>
            {newProjectMenu && (
              <div className="mini-menu create-project-menu" onClick={(e) => e.stopPropagation()}>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setNewProjectMenu(false);
                    openNewProjectModal();
                  }}
                >
                  <FilmSlate weight="bold" /> 新建项目
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setNewProjectMenu(false);
                    handleCreateGroup();
                  }}
                >
                  <Folder weight="bold" /> 新建文件夹
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setNewProjectMenu(false);
                    excelInputRef.current?.click();
                  }}
                >
                  <FileArrowDown weight="bold" /> 导入 Excel
                </button>
                <div className="popover-divider" />
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setNewProjectMenu(false);
                    exportWorkspaceBackup();
                  }}
                >
                  <DownloadSimple weight="bold" /> 导出 JSON 备份
                </button>
              </div>
            )}
          </article>
          {projects.map((item) => {
            const itemGroup = search.trim() && item.groupId ? projectGroups.find((g) => g.id === item.groupId) : undefined;
            const coverTemplate = item.cover?.template === "cinematic" ? "typographic" : (item.cover?.template || "commercial");
            const coverImage = item.cover?.heroImage || item.shots.find((s) => s.image)?.image || "";
            const coverTitle = item.cover?.title || item.name;
            const coverSubtitle = item.cover?.subtitle || "商业广告与短视频创意分镜脚本";
            const coverClient = (item.cover?.client || item.client || "").trim();
            const coverDirector = (item.cover?.director || "王文志").trim();
            const coverVersion = item.cover?.version || "V1.0";
            return (
              <article
                className={`folder-card ${draggingProjectId === item.id ? "is-dragging" : ""}`}
                key={item.id}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData("application/x-project-id", item.id);
                  e.dataTransfer.effectAllowed = "move";
                  setDraggingProjectId(item.id);
                }}
                onDragEnd={() => {
                  setDraggingProjectId(null);
                  setDropGroupId(null);
                }}
              >
                <button className="folder-open" onClick={() => openProject(item.id)}>
                  <div className={`folder-visual has-cover-card is-tpl-${coverTemplate}`}>
                    {coverTemplate === "typographic" ? (
                      <div className="folder-cover-centered">
                        <div className="folder-cover-mini-top">
                          <span className="folder-cover-mini-brand">
                            <BrandLogoDisplay logo={coverClient || "STORYBOARD"} logoImage={item.cover?.brandLogoImage} height={10} scale={item.cover?.logoScale ?? 1} />
                          </span>
                          <span className="folder-cover-mini-tag">{coverVersion}</span>
                        </div>
                        <div className="folder-cover-centered-body">
                          <span className="folder-cover-centered-pill">CREATIVE SCRIPT</span>
                          <strong>{coverTitle}</strong>
                          <i className="folder-cover-accent is-center" />
                        </div>
                        <div className="folder-cover-centered-foot">
                          <span>{item.format || "16:9"} · {item.shots.length} 镜</span>
                        </div>
                      </div>
                    ) : coverTemplate === "classic" ? (
                      <div className="folder-cover-classic">
                        <div className="folder-cover-classic-top">
                          <span className="folder-cover-mini-brand">
                            <BrandLogoDisplay logo={coverClient || "STORYBOARD"} logoImage={item.cover?.brandLogoImage} height={10} scale={item.cover?.logoScale ?? 1} />
                          </span>
                          <span className="folder-cover-mini-tag">{coverVersion}</span>
                        </div>
                        <div className="folder-cover-classic-body">
                          <i className="folder-cover-accent" />
                          <strong>{coverTitle}</strong>
                          <small>{coverSubtitle}</small>
                        </div>
                        <div className="folder-cover-classic-foot">
                          <span>{coverDirector}</span>
                          <span>{item.shots.length} 镜</span>
                        </div>
                      </div>
                    ) : coverTemplate === "editorial" ? (
                      <div className="folder-cover-editorial">
                        <div className="folder-cover-editorial-media">
                          {coverImage ? (
                            <img
                              src={thumbSrc(coverImage, 480)}
                              alt=""
                              loading="lazy"
                              decoding="async"
                              ref={(el) => {
                                if (el?.complete && el.naturalWidth > 0) applySmartCoverFit(el);
                              }}
                              onLoad={(e) => applySmartCoverFit(e.currentTarget)}
                            />
                          ) : (
                            <div className="folder-cover-hero-empty"><FilmSlate weight="fill" /></div>
                          )}
                        </div>
                        <div className="folder-cover-editorial-side">
                          <div className="folder-cover-editorial-top">
                            {(item.cover?.brandLogoImage || coverClient) ? (
                              <span className="folder-cover-editorial-brand">
                                <BrandLogoDisplay logo={coverClient} logoImage={item.cover?.brandLogoImage} height={11} scale={item.cover?.logoScale ?? 1} />
                              </span>
                            ) : (
                              <span className="folder-cover-editorial-kicker">STORYBOARD</span>
                            )}
                          </div>
                          <div className="folder-cover-editorial-body">
                            <i className="folder-cover-accent" />
                            <strong>{coverTitle}</strong>
                            <small className="folder-cover-editorial-meta">
                              {item.format || "16:9"} · {Math.round(item.shots.reduce((sum, s) => sum + Number(s.duration || 0), 0))}s
                            </small>
                          </div>
                          <div className="folder-cover-editorial-foot">
                            <span className="folder-cover-editorial-date">{formatProjectDate(item.createdAt).replace("创建 ", "")}</span>
                            <span className="folder-cover-editorial-count">{item.shots.length} 镜</span>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="folder-cover-commercial">
                        <div className="folder-cover-comm-top">
                          <span className="folder-cover-mini-brand">
                            <BrandLogoDisplay logo={coverClient || "STORYBOARD"} logoImage={item.cover?.brandLogoImage} height={10} scale={item.cover?.logoScale ?? 1} />
                          </span>
                          <span className="folder-cover-mini-pill">TVC</span>
                        </div>
                        <div className="folder-cover-comm-hero">
                          {coverImage ? (
                            <img
                              src={thumbSrc(coverImage, 480)}
                              alt=""
                              loading="lazy"
                              decoding="async"
                              ref={(el) => {
                                if (el?.complete && el.naturalWidth > 0) applySmartCoverFit(el);
                              }}
                              onLoad={(e) => applySmartCoverFit(e.currentTarget)}
                            />
                          ) : (
                            <div className="folder-cover-hero-empty"><FilmSlate weight="fill" /></div>
                          )}
                        </div>
                        <div className="folder-cover-comm-foot">
                          <strong>{coverTitle}</strong>
                          <span className="folder-cover-comm-count">{item.shots.length} 镜</span>
                        </div>
                      </div>
                    )}
                  </div>
                  <h3>{item.name}</h3>
                  <small>{formatProjectDate(item.createdAt)}{item.format ? ` · ${item.format}` : ""}</small>
                  {homeViewMode === "list" && (
                    <span className="list-row-meta">
                      <em>{item.shots.length} 镜</em>
                      <em>{item.shots.reduce((sum, s) => sum + Number(s.duration || 0), 0)} 秒</em>
                      {item.client && <em>{item.client}</em>}
                    </span>
                  )}
                  {itemGroup && (
                    <span className="project-folder-badge"><Folder /> {itemGroup.name}</span>
                  )}
                  {(sharesByProject[item.id]?.length || 0) > 0 && (
                    <span className="project-shared-pill"><ShareNetwork size={10} weight="bold" /> 共享 {sharesByProject[item.id].length}</span>
                  )}
                </button>
                <button
                  className="card-menu"
                  title="项目操作"
                  onClick={(e) => {
                    e.stopPropagation();
                    setFolderMenuId(null);
                    setProjectMenu(projectMenu === item.id ? null : item.id);
                  }}
                >
                  <DotsThree weight="bold" />
                </button>
                {projectMenu === item.id && (
                  <div className="mini-menu project-card-menu" onClick={(e) => e.stopPropagation()}>
                    <button onClick={(e) => { e.stopPropagation(); setEditingProject({ ...item }); setProjectMenu(null); }}><PencilSimple /> 编辑项目信息</button>
                    <button onClick={(e) => { e.stopPropagation(); setProjectMenu(null); setWorkspace((prev) => ({ ...prev, activeProjectId: item.id })); setShowCoverModal(true); }}><ImageSquare /> 编辑脚本封面</button>
                    <button onClick={(e) => { e.stopPropagation(); setMoveProjectModal(item); setProjectMenu(null); }}><Folder /> 移动到文件夹</button>
                    <button onClick={(e) => { e.stopPropagation(); setProjectMenu(null); duplicateProject(item); }}><Copy /> 复制到新项目</button>
                    <button onClick={(e) => { e.stopPropagation(); setProjectMenu(null); setShareModalProjectId(item.id); }}><ShareNetwork /> 分享与协作</button>
                    <button onClick={(e) => { e.stopPropagation(); setProjectMenu(null); setWorkspace((prev) => ({ ...prev, activeProjectId: item.id })); setColumnSettings(normalizeColumns(item.columnSettings)); setScreen("export"); setExportType("分镜"); syncRouteState("export", item.id, "分镜制作", "push"); }}><Export /> 导出分镜</button>
                    <button className="danger" onClick={(e) => { e.stopPropagation(); setProjectMenu(null); deleteProject(item.id); }}><Trash /> 移入回收站</button>
                  </div>
                )}
              </article>
            );
          })}
          {visibleFolders.map((group) => {
            const subFolderCount = projectGroups.filter((g) => g.parentId === group.id).length;
            const childProjects = workspace.projects.filter((p) => p.groupId === group.id);
            const directProjectCount = childProjects.length;
            const totalItems = subFolderCount + directProjectCount;
            const totalShotsInFolder = childProjects.reduce((sum, p) => sum + p.shots.length, 0);
            const previewThumbs = childProjects
              .map((p) => p.cover?.heroImage || p.shots.find((s) => s.image)?.image || "")
              .filter(Boolean)
              .slice(0, 2);
            const previewNames = childProjects.map((p) => p.name).filter(Boolean).slice(0, 2);
            return (
              <article
                key={group.id}
                className={`folder-card win-folder-card ${draggingGroupId === group.id ? "is-dragging" : ""} ${dropGroupId === group.id ? "is-folder-drop-target" : ""}`}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData("application/x-group-id", group.id);
                  e.dataTransfer.effectAllowed = "move";
                  setDraggingGroupId(group.id);
                }}
                onDragEnd={() => {
                  setDraggingGroupId(null);
                  setDropGroupId(null);
                }}
                onDragOver={(e) => {
                  if ((!draggingProjectId && !draggingGroupId) || draggingGroupId === group.id) return;
                  e.preventDefault();
                  setDropGroupId(group.id);
                }}
                onDragLeave={() => {
                  if (dropGroupId === group.id) setDropGroupId(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const pid = draggingProjectId || e.dataTransfer.getData("application/x-project-id");
                  const gid = draggingGroupId || e.dataTransfer.getData("application/x-group-id");
                  if (pid) moveProjectToGroup(pid, group.id);
                  else if (gid && gid !== group.id) moveGroupToParent(gid, group.id);
                  setDraggingProjectId(null);
                  setDraggingGroupId(null);
                  setDropGroupId(null);
                }}
              >
                <button
                  type="button"
                  className="folder-open"
                  onClick={() => {
                    setFolderMenuId(null);
                    setActiveGroupId(group.id);
                  }}
                >
                  <div className="win-folder-visual">
                    {totalShotsInFolder > 0 && (
                      <div className="win-folder-tile-top">
                        <span className="win-folder-shots-tag">{totalShotsInFolder} 镜</span>
                      </div>
                    )}
                    <div className="glass-folder-icon" aria-hidden="true">
                      <svg className="glass-folder-back" viewBox="0 0 132 98" fill="none">
                        <defs>
                          <linearGradient id={`gf-back-${group.id}`} x1="0" y1="4" x2="0" y2="92" gradientUnits="userSpaceOnUse">
                            <stop offset="0%" stopColor="#F59E0B" />
                            <stop offset="100%" stopColor="#EA8A0A" />
                          </linearGradient>
                        </defs>
                        <path
                          d="M5 13C5 8.58172 8.58172 5 13 5H43.5C46.5 5 49.3 6.3 51.2 8.5L55.2 13.1C56.4 14.5 58.1 15.2 59.9 15.2H119C123.418 15.2 127 18.7817 127 23.2V83C127 87.4183 123.418 91 119 91H13C8.58172 91 5 87.4183 5 83V13Z"
                          fill={`url(#gf-back-${group.id})`}
                        />
                      </svg>
                      <div className={`glass-folder-sheet is-back ${previewThumbs[1] ? "has-img" : ""}`}>
                        {previewThumbs[1] && <img src={thumbSrc(previewThumbs[1], 240)} alt="" loading="lazy" decoding="async" />}
                      </div>
                      <div className={`glass-folder-sheet is-front ${previewThumbs[0] ? "has-img" : ""}`}>
                        {previewThumbs[0] && <img src={thumbSrc(previewThumbs[0], 240)} alt="" loading="lazy" decoding="async" />}
                      </div>
                      <div className="glass-folder-front" />
                    </div>
                    <div className="win-folder-tile-foot">
                      <span className="win-folder-preview-text">
                        {previewNames.length > 0
                          ? previewNames.join("、")
                          : subFolderCount > 0
                            ? `${subFolderCount} 个子文件夹`
                            : "空文件夹"}
                      </span>
                      <span className="win-folder-tile-count">{totalItems > 0 ? `${totalItems} 项` : "空"}</span>
                    </div>
                  </div>
                  <h3>{group.name}</h3>
                  <small>
                    {subFolderCount > 0 && directProjectCount > 0
                      ? `${subFolderCount} 个文件夹 · ${directProjectCount} 个项目`
                      : subFolderCount > 0
                        ? `${subFolderCount} 个文件夹`
                        : directProjectCount > 0
                          ? `${directProjectCount} 个项目`
                          : "空文件夹"}
                  </small>
                </button>
                <button
                  type="button"
                  className="card-menu"
                  title="文件夹操作"
                  onClick={(e) => {
                    e.stopPropagation();
                    setProjectMenu(null);
                    setFolderMenuId(folderMenuId === group.id ? null : group.id);
                  }}
                >
                  <DotsThree weight="bold" />
                </button>
                {folderMenuId === group.id && (
                  <div className="mini-menu project-card-menu" onClick={(e) => e.stopPropagation()}>
                    <button onClick={(e) => { e.stopPropagation(); setFolderMenuId(null); setGroupModal({ mode: "rename", id: group.id, name: group.name }); }}><PencilSimple /> 重命名</button>
                    <button className="danger" onClick={(e) => { e.stopPropagation(); setFolderMenuId(null); deleteGroup(group); }}><Trash /> 删除文件夹</button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
        )}
        {visibleFolders.length === 0 && projects.length === 0 && (() => {
          const isSearching = Boolean(search.trim());
          const isInFolder = activeGroupId !== "all";
          return (
            <div className="projects-empty-hero">
              <div className="pe-icon-badge" aria-hidden="true">
                {isSearching ? (
                  <MagnifyingGlass size={28} weight="duotone" />
                ) : isInFolder ? (
                  <FolderOpen size={28} weight="duotone" />
                ) : (
                  <FilmSlate size={28} weight="duotone" />
                )}
              </div>
              <h3>
                {isSearching
                  ? "未找到匹配内容"
                  : isInFolder
                    ? "当前文件夹为空"
                    : "开始你的第一个分镜项目"}
              </h3>
              <p>
                {isSearching
                  ? `没有找到与“${search.trim()}”匹配的项目或文件夹，试试更换关键词`
                  : isInFolder
                    ? "在这里新建分镜项目、子文件夹，或导入 Excel 分镜表"
                    : "支持表格级分镜制作、故事板放映、拍摄计划通告与高清 PDF / Excel 导出"}
              </p>
              <div className="pe-actions">
                {isSearching ? (
                  <button type="button" className="pe-btn-primary" onClick={() => setSearch("")}>
                    <X size={15} weight="bold" />
                    <span>清空搜索</span>
                  </button>
                ) : (
                  <>
                    <button type="button" className="pe-btn-primary" onClick={openNewProjectModal}>
                      <Plus size={15} weight="bold" />
                      <span>新建项目</span>
                    </button>
                    <button type="button" className="pe-btn-secondary" onClick={handleCreateGroup}>
                      <Folder size={15} weight="regular" />
                      <span>新建文件夹</span>
                    </button>
                    <button type="button" className="pe-btn-secondary" onClick={() => excelInputRef.current?.click()}>
                      <FileArrowDown size={15} weight="regular" />
                      <span>导入 Excel</span>
                    </button>
                  </>
                )}
              </div>
              {!isSearching && (
                <div className="pe-tips">
                  <span>⌘K 快速命令</span>
                  <span>拖拽整理文件夹</span>
                  <span>多端自动同步</span>
                </div>
              )}
              {isInFolder && !isSearching && (
                <button
                  type="button"
                  className="pe-back-link"
                  onClick={() => {
                    const cur = projectGroups.find((g) => g.id === activeGroupId);
                    setActiveGroupId(cur?.parentId || "all");
                  }}
                >
                  <ArrowLeft size={13} weight="bold" />
                  <span>返回上一级</span>
                </button>
              )}
            </div>
          );
        })()}
        {activeGroupId === "all" && !search.trim() && sharedWithMe.length > 0 && (
          <section className="shared-home-section">
            <div className="shared-home-head">
              <ShareNetwork size={15} weight="bold" />
              <h2>与我共享的项目</h2>
              <span>{sharedWithMe.length}</span>
            </div>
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
                      onClick={() => void openSharedProject(item)}
                    >
                      打开协作
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </section>
      )}
      {newProjectDraft && <div className="modal-overlay" onClick={() => setNewProjectDraft(null)}>
        <section className="edit-modal compact-modal project-info-modal" onClick={(e) => e.stopPropagation()}>
          <header><h2>新建项目</h2><button onClick={() => setNewProjectDraft(null)}><X /></button></header>
          <label>项目名称<input autoFocus value={newProjectDraft.name} onChange={(e) => setNewProjectDraft({ ...newProjectDraft, name: e.target.value })} placeholder="输入项目名称（如：新品发布会主视觉）" onKeyDown={(e) => { if (e.key === "Enter") { addProject(newProjectDraft); setNewProjectDraft(null); } }} /></label>
          <div className="project-modal-2col">
            <label>客户 / 品牌<input value={newProjectDraft.client} onChange={(e) => setNewProjectDraft({ ...newProjectDraft, client: e.target.value })} placeholder="如：ulefone" /></label>
            <div className="form-field-wrap">
              <span className="form-field-label">默认画幅比</span>
              <AppleSelect
                variant="field"
                value={newProjectDraft.format}
                options={[
                  { value: "16:9", label: "16:9 横屏" },
                  { value: "9:16", label: "9:16 竖屏" },
                  { value: "4:3", label: "4:3" },
                  { value: "1:1", label: "1:1" },
                  { value: "2.39:1", label: "2.39:1 宽银幕" },
                ]}
                onChange={(val) => setNewProjectDraft({ ...newProjectDraft, format: val })}
              />
            </div>
          </div>
          <div className="project-modal-2col">
            <div className="form-field-wrap">
              <span className="form-field-label">拍摄日期</span>
              <AppleDatePicker
                value={newProjectDraft.dueDate}
                placeholder="请选择日期"
                onChange={(val) => setNewProjectDraft({ ...newProjectDraft, dueDate: val })}
              />
            </div>
            <div className="form-field-wrap">
              <span className="form-field-label">所属文件夹</span>
              <AppleSelect
                variant="field"
                allowClear
                value={newProjectDraft.groupId}
                placeholder="不放入文件夹"
                emptyText="暂无文件夹"
                options={projectGroups.map((g) => ({ value: g.id, label: g.name }))}
                onChange={(val) => setNewProjectDraft({ ...newProjectDraft, groupId: val })}
              />
            </div>
          </div>
          <div className="modal-actions">
            <button className="pill-button" onClick={() => setNewProjectDraft(null)}>取消</button>
            <button className="yellow-btn" onClick={() => { addProject(newProjectDraft); setNewProjectDraft(null); }}>创建并进入</button>
          </div>
        </section>
      </div>}
      {groupModal && <div className="modal-overlay" onClick={() => setGroupModal(null)}>
        <section className="edit-modal compact-modal" onClick={(e) => e.stopPropagation()}>
          <header><h2>{groupModal.mode === "create" ? "新建文件夹" : "重命名文件夹"}</h2><button onClick={() => setGroupModal(null)}><X /></button></header>
          <label>文件夹名称<input autoFocus value={groupModal.name} onChange={(e) => setGroupModal({ ...groupModal, name: e.target.value })} placeholder="例如：Q4 品牌广告 / 短视频系列" onKeyDown={(e) => { if (e.key === "Enter") saveGroupModal(); }} /></label>
          <div className="modal-actions">
            <button className="pill-button" onClick={() => setGroupModal(null)}>取消</button>
            <button className="yellow-btn" onClick={saveGroupModal}>{groupModal.mode === "create" ? "创建" : "保存"}</button>
          </div>
        </section>
      </div>}
      {moveProjectModal && <div className="modal-overlay" onClick={() => setMoveProjectModal(null)}>
        <section className="edit-modal compact-modal" onClick={(e) => e.stopPropagation()}>
          <header><h2>移动项目到文件夹</h2><button onClick={() => setMoveProjectModal(null)}><X /></button></header>
          <p className="move-project-subtitle">选择“{moveProjectModal.name}”的目标文件夹：</p>
          <div className="move-folder-list">
            <button
              type="button"
              className={`move-folder-item ${!moveProjectModal.groupId ? "active" : ""}`}
              onClick={() => { moveProjectToGroup(moveProjectModal.id, ""); setMoveProjectModal(null); }}
            >
              <span>不放入文件夹</span>
              {!moveProjectModal.groupId && <Check weight="bold" />}
            </button>
            {projectGroups.map((g) => (
              <button
                key={g.id}
                type="button"
                className={`move-folder-item ${moveProjectModal.groupId === g.id ? "active" : ""}`}
                onClick={() => { moveProjectToGroup(moveProjectModal.id, g.id); setMoveProjectModal(null); }}
              >
                <span><Folder /> {g.name}</span>
                {moveProjectModal.groupId === g.id && <Check weight="bold" />}
              </button>
            ))}
          </div>
          <div className="modal-actions">
            <button className="pill-button" onClick={() => { const p = moveProjectModal; setMoveProjectModal(null); setGroupModal({ mode: "create", name: "" }); if (p) setToast("创建文件夹后可拖动或再次移动项目"); }}>+ 新建文件夹</button>
            <button className="pill-button" onClick={() => setMoveProjectModal(null)}>关闭</button>
          </div>
        </section>
      </div>}
      {editingProject && <div className="modal-overlay" onClick={() => setEditingProject(null)}>
        <section className="edit-modal compact-modal project-info-modal" onClick={(e) => e.stopPropagation()}>
          <header><h2>编辑项目信息</h2><button onClick={() => setEditingProject(null)}><X /></button></header>
          <label>项目名称<input value={editingProject.name} onChange={(e) => setEditingProject({ ...editingProject, name: e.target.value })} /></label>
          <div className="project-modal-2col">
            <label>客户 / 品牌<input value={editingProject.client} onChange={(e) => setEditingProject({ ...editingProject, client: e.target.value })} /></label>
            <div className="form-field-wrap">
              <span className="form-field-label">画幅比</span>
              <AppleSelect
                variant="field"
                value={editingProject.format || "16:9"}
                options={(() => {
                  const base = [
                    { value: "16:9", label: "16:9 横屏" },
                    { value: "9:16", label: "9:16 竖屏" },
                    { value: "4:3", label: "4:3" },
                    { value: "1:1", label: "1:1" },
                    { value: "2.39:1", label: "2.39:1 宽银幕" },
                  ];
                  const cur = editingProject.format || "";
                  if (cur && !base.some((b) => b.value === cur)) {
                    base.push({ value: cur, label: cur });
                  }
                  return base;
                })()}
                onChange={(val) => setEditingProject({ ...editingProject, format: val })}
              />
            </div>
          </div>
          <div className="project-modal-2col">
            <div className="form-field-wrap">
              <span className="form-field-label">拍摄日期</span>
              <AppleDatePicker
                value={editingProject.dueDate || ""}
                placeholder="请选择日期"
                onChange={(val) => setEditingProject({ ...editingProject, dueDate: val })}
              />
            </div>
            <div className="form-field-wrap">
              <span className="form-field-label">所属文件夹</span>
              <AppleSelect
                variant="field"
                allowClear
                value={editingProject.groupId || ""}
                placeholder="不放入文件夹"
                emptyText="暂无文件夹"
                options={projectGroups.map((g) => ({ value: g.id, label: g.name }))}
                onChange={(val) => setEditingProject({ ...editingProject, groupId: val || undefined })}
              />
            </div>
          </div>
          <div className="modal-actions"><button className="pill-button" onClick={() => setEditingProject(null)}>取消</button><button className="yellow-btn" onClick={() => { void persist({ ...workspace, projects: workspace.projects.map((p) => p.id === editingProject.id ? { ...editingProject, name: editingProject.name.trim() || "未命名广告项目" } : p) }); setEditingProject(null); setToast("项目信息已更新"); }}>保存</button></div>
        </section>
      </div>}
      <input
        ref={excelInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        multiple
        style={{ display: "none" }}
        onChange={(e) => {
          const files = e.target.files;
          if (files?.length) void handleFileImport(files, "new");
        }}
      />
      {renderTemplateModals()}
      <button
        type="button"
        className={`floating-trash-btn ${trashDropActive ? "is-drop-target" : ""}`}
        onClick={() => setShowTrashModal(true)}
        onDragOver={(e) => {
          if (draggingProjectId || e.dataTransfer.types.includes("application/x-project-id")) {
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";
            setTrashDropActive(true);
          }
        }}
        onDragLeave={() => setTrashDropActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setTrashDropActive(false);
          const droppedId = draggingProjectId || e.dataTransfer.getData("application/x-project-id");
          setDraggingProjectId(null);
          setDropGroupId(null);
          if (droppedId) deleteProject(droppedId);
        }}
        title="回收站"
      >
        <span className="floating-trash-circle">
          <Trash size={22} weight="regular" />
        </span>
        <span className="floating-trash-label">回收站</span>
      </button>
    </main>
  );

  if (!project) return <main className="loading-page"><button className="yellow-btn" onClick={() => { setScreen("projects"); syncRouteState("projects", undefined, undefined, "push"); }}>返回项目</button></main>;

  const getExportField = (shot: Shot, key: string): string => {
    switch (key) {
      case "no": return formatShotNo(shot.no, sbShotNoMode);
      case "shotSize": return shot.shotSize || "";
      case "movement": return getShotMovement(shot);
      case "duration": return shot.duration ? String(shot.duration) : "";
      case "content":
      case "description": return shot.description || "";
      case "note": return shot.note || "";
      case "sellingPoint": return shot.sellingPoint || shot.customFields?.["卖点"] || shot.customFields?.["sellingPoint"] || "";
      case "props": return shot.props || shot.customFields?.["道具"] || shot.customFields?.["props"] || "";
      case "scene": return shot.scene || "";
      default: return shot.customFields?.[key] || "";
    }
  };

  const previewPage = (content: ReactNode, pageNumber: number, totalPages: number, showTopHeader = pageNumber === 1) => (
    <article className={`print-page ${orientation === "竖" ? "a4-portrait" : "a4-landscape"} ${!showTopHeader ? "is-continuation-page" : ""}`} key={`${exportType}-${pageNumber}`}>
      <span className="paper-label">{orientation === "竖" ? "A4 纵向" : "A4 横向"} · 第 {pageNumber}/{totalPages} 页</span>
      {showTopHeader && (
        <header><div><h1>{project.name}</h1></div><div className="print-brand"><BrandLogoDisplay logo={brandLogo || project.client || "ulefone"} logoImage={project.cover?.brandLogoImage} height={24} scale={project.cover?.logoScale ?? 1} /><span className="print-meta">画幅比 {project.format || "16:9"} ｜ 总镜头数 {project.shots.length}个 ｜ 总时长 {totalDuration}秒</span></div></header>
      )}
      <div className="print-page-content">{content}</div>
      <footer><BrandLogoDisplay logo={brandLogo || project.client || "ulefone"} logoImage={project.cover?.brandLogoImage} height={18} scale={project.cover?.logoScale ?? 1} /><span>{project.name} · {exportType} · {pageNumber}</span></footer>
    </article>
  );

  if (screen === "export") {
    const activeZoom = exportZoom === 0 ? exportFitScale : exportZoom;
    const estPages =
      exportType === "分镜"
        ? (project.cover?.enabled ? 1 : 0) + Math.max(1, storyboardPages.length)
        : exportType === "故事板"
          ? Math.max(1, storyPages.length)
          : exportType === "拍摄计划"
            ? Math.max(1, sceneGroups.filter(([scene]) => effectiveSelectedExportScenes.includes(scene)).length)
            : Math.max(1, (project.notices || []).length);
    const shortFormat = exportFormat === "Excel 文件" ? "Excel" : "PDF";
    const headerColorPresets = [
      { hex: "#000000", name: "纯黑" },
      { hex: "#ff6b9d", name: "珊瑚粉" },
      { hex: "#f8453c", name: "活力红" },
      { hex: "#ffb000", name: "琥珀橙" },
      { hex: "#ffd966", name: "暖阳黄" },
      { hex: "#6cc236", name: "青草绿" },
      { hex: "#38ccb8", name: "薄荷青" },
      { hex: "#64ccff", name: "晴空蓝" },
      { hex: "#6877d8", name: "靛蓝紫" },
      { hex: "#b684d4", name: "薰衣草紫" },
    ];
    const headerTextColor = (() => {
      const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(headerColor.trim());
      if (!m) return "#FFFFFF";
      const lum = (0.299 * parseInt(m[1], 16) + 0.587 * parseInt(m[2], 16) + 0.114 * parseInt(m[3], 16)) / 255;
      return lum > 0.68 ? "#111827" : "#FFFFFF";
    })();
    return (
    <main className="export-screen">
      <aside className="export-sidebar">
        <header>
          <button
            type="button"
            className="export-back-btn"
            onClick={() => { setScreen("project"); syncRouteState("project", project?.id, tab, "push"); }}
            title="返回项目"
          >
            <ArrowLeft weight="bold" />
          </button>
          <div>
            <h2>导出预览</h2>
            <small className="export-project-sub">{project.name}</small>
          </div>
        </header>
        <div className="export-sidebar-body">
          <section className="export-sec-compact">
            <h3>内容选择</h3>
            <div className="export-radio-list" role="radiogroup" aria-label="导出内容">
              {[
                { key: "分镜", sub: `${project.shots.length} 镜` },
                { key: "故事板", sub: `${orientation === "竖" ? "9" : "15"} 格/页` },
                { key: "拍摄计划", sub: `${effectiveSelectedExportScenes.length} 场` },
                { key: "拍摄通告", sub: `${(project.notices || []).length} 份` },
              ].map((item) => {
                const active = exportType === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`export-radio-item ${active ? "active" : ""}`}
                    onClick={() => setExportType(item.key)}
                  >
                    <span className="export-radio-circle" aria-hidden="true" />
                    <strong>{item.key}</strong>
                    <small>{item.sub}</small>
                  </button>
                );
              })}
            </div>
            {exportType === "拍摄计划" && (
              <div className="export-scene-picker">
                <div className="export-scene-picker-head">
                  <span>选择导出场次 ({effectiveSelectedExportScenes.length})</span>
                  <div>
                    <button type="button" onClick={() => setSelectedExportScenes(null)}>全选</button>
                    <button type="button" onClick={() => setSelectedExportScenes([])}>清空</button>
                  </div>
                </div>
                <div className="export-scene-picker-list">
                  {sceneGroups
                    .filter(([scene, shots]) => scene !== "未规划镜头" || shots.length > 0)
                    .map(([scene, shots]) => {
                      const checked = effectiveSelectedExportScenes.includes(scene);
                      return (
                        <label key={scene} className="export-scene-check">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              const base = effectiveSelectedExportScenes;
                              const next = e.target.checked
                                ? Array.from(new Set([...base, scene]))
                                : base.filter((s) => s !== scene);
                              setSelectedExportScenes(next);
                            }}
                          />
                          <span>{scene}</span>
                          <small>{shots.length}镜</small>
                        </label>
                      );
                    })}
                </div>
              </div>
            )}
            {(exportType === "分镜" || exportFormat === "PDF 文件") && (
              <div className={`cover-export-module ${project.cover?.enabled ? "is-on" : ""}`}>
                <label className="cover-export-toggle-label">
                  <input
                    type="checkbox"
                    checked={Boolean(project.cover?.enabled)}
                    onChange={(e) => {
                      const nextEnabled = e.target.checked;
                      const baseCover = project.cover || {
                        enabled: true,
                        template: "commercial",
                        title: project.name,
                        subtitle: "商业广告与短视频创意分镜脚本",
                        client: project.client || "ulefone",
                        director: "王文志",
                        dop: "待定",
                        producer: "MediaStory Studio",
                        date: project.createdAt ? formatProjectDate(project.createdAt).replace("创建 ", "") : "2026/11/28",
                        version: "V1.0",
                        heroImage: project.shots[0]?.image || fallbackImages[0],
                      };
                      updateProject({ cover: { ...baseCover, enabled: nextEnabled } });
                    }}
                  />
                  <span>脚本封面</span>
                  <em className="cover-export-status">{project.cover?.enabled ? "已启用" : "未启用"}</em>
                </label>
                <button
                  type="button"
                  className="cover-edit-module-btn"
                  onClick={() => setShowCoverModal(true)}
                  title="配置封面模板、主图与文字信息"
                >
                  <PencilSimple size={14} weight="regular" />
                  <span>编辑封面</span>
                </button>
              </div>
            )}
          </section>
          <section className="export-sec-compact">
            <h3>导出设置</h3>
            <div className="export-format-select-wrap">
              <AppleSelect
                variant="compact"
                value={exportFormat}
                options={[
                  { value: "PDF 文件", label: "PDF 文件" },
                  { value: "Excel 文件", label: "Excel 文件" },
                ]}
                onChange={(val) => setExportFormat(val)}
              />
              <span className="export-mini-caption">格式选择</span>
            </div>
          </section>
          <section className="export-sec-compact">
            <h3>页面设置</h3>
            <div className="export-page-4grid">
              <div className="export-mini-field">
                <AppleSelect
                  variant="compact"
                  value={orientation}
                  options={[
                    { value: "横", label: "横" },
                    { value: "竖", label: "竖" },
                  ]}
                  onChange={(val) => setOrientation(val)}
                />
                <span>纸张方向</span>
              </div>
              <div className="export-mini-field">
                <AppleSelect
                  variant="compact"
                  value={fontSizeSetting}
                  options={[
                    { value: "小", label: "小" },
                    { value: "中", label: "中" },
                    { value: "大", label: "大" },
                  ]}
                  onChange={(val) => setFontSizeSetting(val as any)}
                />
                <span>文字大小</span>
              </div>
              <div className="export-mini-field">
                <AppleSelect
                  variant="compact"
                  value={imageSizeSetting}
                  options={[
                    { value: "小", label: "小" },
                    { value: "中", label: "中" },
                    { value: "大", label: "大" },
                  ]}
                  onChange={(val) => setImageSizeSetting(val)}
                />
                <span>图片大小</span>
              </div>
              <div className="export-mini-field">
                <AppleSelect
                  variant="compact"
                  value={String(maxColumns)}
                  options={[
                    { value: "7", label: "7" },
                    { value: "8", label: "8" },
                  ]}
                  onChange={(val) => setMaxColumns(Number(val))}
                />
                <span>最大列数</span>
              </div>
            </div>
            <div className="export-color-logo-row">
              <div className="export-mini-field is-color">
                <button
                  type="button"
                  className={`export-color-trigger ${exportPanel === "color" ? "is-open" : ""}`}
                  onClick={() => setExportPanel((p) => (p === "color" ? "" : "color"))}
                  title={`表头颜色：${headerColor.toUpperCase()}`}
                >
                  <i className="export-color-chip" style={{ background: headerColor }} />
                  <CaretDown size={11} weight="bold" />
                </button>
                <span>表头颜色</span>
              </div>
              <div className="export-mini-field is-logo">
                <button
                  type="button"
                  className={`export-logo-trigger ${exportPanel === "logo" ? "is-open" : ""}`}
                  onClick={() => setExportPanel((p) => (p === "logo" ? "" : "logo"))}
                  title="点击切换、添加或管理品牌 LOGO"
                >
                  <span className="export-logo-trigger-inner">
                    {project.cover?.brandLogoImage ? (
                      <>
                        <span className="export-logo-trig-thumb">
                          <img src={thumbSrc(project.cover.brandLogoImage, 120)} alt={brandLogo || "LOGO"} />
                        </span>
                        <span className="export-logo-trig-name">{brandLogo || "自定义 LOGO"}</span>
                      </>
                    ) : (() => {
                      const preset = BRAND_PRESETS.find((p) => p.value.toLowerCase() === (brandLogo || "").trim().toLowerCase());
                      if (preset?.img) {
                        return <img className="export-logo-trig-preset" src={preset.img} alt={preset.label} />;
                      }
                      return <span className="export-logo-trig-name">{brandLogo || "未设品牌"}</span>;
                    })()}
                  </span>
                  <CaretDown size={11} weight="bold" />
                </button>
                <span>LOGO选择</span>
              </div>
            </div>
            {exportPanel === "color" && (
              <div className="color-palette-card export-drawer-panel">
                <div className="color-palette-head">
                  <input type="color" value={headerColor} onChange={(e) => setHeaderColor(e.target.value)} title="自定义表头颜色" />
                  <code className="color-hex-badge">{headerColor.toUpperCase()}</code>
                  <button
                    type="button"
                    className="color-match-logo-btn"
                    title="自动分析当前 LOGO 颜色（多彩默认黑色）"
                    onClick={() => {
                      const preset = BRAND_PRESETS.find((p) => p.value.toLowerCase() === (brandLogo || "").trim().toLowerCase());
                      const src = project.cover?.brandLogoImage || preset?.img || "";
                      void applyAutoLogoColor(src, { force: true });
                    }}
                  >
                    匹配 LOGO 色
                  </button>
                </div>
                <label className="color-auto-logo-toggle" title="切换或上传 LOGO 时自动将表头颜色设为 LOGO 同色（多彩默认黑色）">
                  <input
                    type="checkbox"
                    checked={autoLogoColor}
                    onChange={toggleAutoLogoColor}
                  />
                  <span>换 LOGO 自动同色（多彩默认黑色）</span>
                </label>
                <div className="color-preset-grid" role="group" aria-label="推荐表头颜色">
                  {headerColorPresets.map((c) => {
                    const active = headerColor.toLowerCase() === c.hex;
                    return (
                      <button
                        key={c.hex}
                        type="button"
                        className={`color-preset-swatch ${active ? "active" : ""}`}
                        style={{ background: c.hex }}
                        onClick={() => setHeaderColor(c.hex)}
                        title={`${c.name} (${c.hex})`}
                        aria-label={`选择${c.name}`}
                        aria-pressed={active}
                      />
                    );
                  })}
                </div>
              </div>
            )}
            {exportPanel === "logo" && (
              <div className="export-drawer-panel">
                <BrandLogoEditor
                  layout="card"
                  presetBrands={visiblePresetBrands}
                  savedBrands={workspace.brandLibrary || []}
                  hasHiddenPresets={Boolean(workspace.hiddenPresetBrands?.length)}
                  defaultBrandName={workspace.defaultBrandName || ""}
                  name={brandLogo}
                  logoImage={project.cover?.brandLogoImage}
                  logoScale={project.cover?.logoScale ?? 1}
                  onChangeName={(nextName) => {
                    setBrandLogo(nextName);
                    const baseCover = project.cover || { enabled: false, template: "commercial" as CoverTemplateType };
                    updateProject({ client: nextName, cover: { ...baseCover, client: nextName } });
                  }}
                  onSelectPreset={(presetVal) => {
                    setBrandLogo(presetVal);
                    const baseCover = project.cover || { enabled: false, template: "commercial" as CoverTemplateType };
                    updateProject({
                      client: presetVal,
                      cover: { ...baseCover, client: presetVal, brandLogoImage: undefined, logoScale: 1 },
                    });
                    const preset = BRAND_PRESETS.find((p) => p.value.toLowerCase() === presetVal.toLowerCase());
                    void applyAutoLogoColor(preset?.img || "");
                  }}
                  onDeletePreset={hidePresetBrand}
                  onRestorePresets={restorePresetBrands}
                  onSelectSavedBrand={(brand) => {
                    setBrandLogo(brand.name);
                    const baseCover = project.cover || { enabled: false, template: "commercial" as CoverTemplateType };
                    updateProject({
                      client: brand.name,
                      cover: {
                        ...baseCover,
                        client: brand.name,
                        brandLogoImage: brand.logoImage,
                        logoScale: brand.logoScale ?? 1,
                      },
                    });
                    if (autoLogoColor && brand.logoImage) {
                      void applyAutoLogoColor(brand.logoImage);
                    } else if (autoLogoColor) {
                      setHeaderColor("#000000");
                      setToast(`已切换品牌为「${brand.name}」`);
                    } else {
                      setToast(`已切换品牌为「${brand.name}」`);
                    }
                  }}
                  onSaveBrand={saveBrandToLibrary}
                  onDeleteSavedBrand={deleteBrandFromLibrary}
                  onSetDefaultBrand={setDefaultBrand}
                  onOpenManageModal={() => setShowAccountModal(true)}
                  onUploadFile={(url) => {
                    const baseCover = project.cover || { enabled: false, template: "commercial" as CoverTemplateType };
                    updateProject({ cover: { ...baseCover, brandLogoImage: url } });
                    void applyAutoLogoColor(url);
                  }}
                  onChangeScale={(nextScale) => {
                    const baseCover = project.cover || { enabled: false, template: "commercial" as CoverTemplateType };
                    updateProject({ cover: { ...baseCover, logoScale: nextScale } });
                  }}
                  onRemoveImage={() => {
                    const baseCover = project.cover || { enabled: false, template: "commercial" as CoverTemplateType };
                    updateProject({ cover: { ...baseCover, brandLogoImage: undefined, logoScale: 1 } });
                    const preset = BRAND_PRESETS.find((p) => p.value.toLowerCase() === (brandLogo || "").trim().toLowerCase());
                    void applyAutoLogoColor(preset?.img || "", { silent: true });
                  }}
                  onNotify={(msg) => setToast(msg)}
                />
              </div>
            )}
          </section>
        </div>
        <div className="export-sidebar-footer">
          <div className="export-summary-bar">
            <span>{exportType}</span>
            <i>·</i>
            <span>约 {estPages} 页</span>
            <i>·</i>
            <span>A4 {orientation}向</span>
            <i>·</i>
            <span>{shortFormat}</span>
          </div>
          <button type="button" className="export-action" onClick={exportCurrent} disabled={exporting}>
            <DownloadSimple weight="bold" /> {exporting ? "正在生成…" : `导出 ${shortFormat}`}
          </button>
        </div>
      </aside>
      <section ref={printStageRef} className={`print-stage ${fontSizeSetting === "大" ? "font-size-lg" : fontSizeSetting === "小" ? "font-size-sm" : "font-size-md"} ${imageSizeSetting === "大" ? "img-size-lg" : imageSizeSetting === "中" ? "img-size-md" : "img-size-sm"}`}>
        <div className="preview-top-banner">
          <span className="preview-banner-label">
            实时排版预览 · 与导出 {shortFormat} 同步（约 {estPages} 页）
          </span>
          {(exportType === "分镜" || exportFormat === "PDF 文件") && (
            <button
              type="button"
              className="preview-cover-quick-btn"
              onClick={() => setShowCoverModal(true)}
              title="打开封面编辑器"
            >
              <FilmSlate size={14} weight="regular" />
              <span>编辑封面</span>
            </button>
          )}
          <div className="preview-zoom-controls">
            <button
              type="button"
              className="preview-zoom-btn"
              onClick={() => setExportZoom(Math.max(0.4, Math.round((activeZoom - 0.15) * 100) / 100))}
              title="缩小预览"
              aria-label="缩小预览"
            >
              −
            </button>
            <button
              type="button"
              className={`preview-zoom-readout ${exportZoom === 0 ? "is-fit" : ""}`}
              onClick={() => setExportZoom(exportZoom === 0 ? 1 : 0)}
              title={exportZoom === 0 ? "当前为自适应宽度，点击切换 100%" : "点击恢复自适应宽度"}
            >
              {exportZoom === 0 ? `自适应 ${Math.round(activeZoom * 100)}%` : `${Math.round(activeZoom * 100)}%`}
            </button>
            <button
              type="button"
              className="preview-zoom-btn"
              onClick={() => setExportZoom(Math.min(1.25, Math.round((activeZoom + 0.15) * 100) / 100))}
              title="放大预览"
              aria-label="放大预览"
            >
              +
            </button>
          </div>
        </div>
        <div className="print-stage-pages" style={{ zoom: activeZoom }}>
        {exportType === "分镜" && project.cover?.enabled && (
          <article className={`print-page ${orientation === "竖" ? "a4-portrait" : "a4-landscape"} print-cover-page`} key="cover-page-1">
            <span className="paper-label">{orientation === "竖" ? "A4 纵向" : "A4 横向"} · 封面 (第 1 页)</span>
            <div className="print-page-content" style={{ padding: 0, height: "100%", flex: 1 }}>
              <CoverView project={project} cover={project.cover} />
            </div>
          </article>
        )}
        {exportType === "分镜" && storyboardPages.map((shots, pageIndex) => previewPage(<div className={`print-table ${orientation === "竖" ? "is-portrait-density" : ""}`}>
            <div className="print-table-head" style={{ background: headerColor, color: headerTextColor, gridTemplateColumns: exportGridTemplate }}>
              {exportColumns.map((col) => (
                <span key={col.key}>{orientation === "竖" && col.key === "duration" ? <>时长<br />(秒)</> : col.label}</span>
              ))}
            </div>
            {shots.map((shot) => (
              <div
                className={`print-table-row ${dragId === shot.id ? "is-dragging" : ""} ${dropTargetId === shot.id ? "is-drop-target" : ""}`}
                style={{ gridTemplateColumns: exportGridTemplate }}
                draggable
                onDragStart={(e) => startShotDrag(e, shot.id)}
                onDragEnd={endShotDrag}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragId && dragId !== shot.id) setDropTargetId(shot.id);
                }}
                onDragLeave={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  if (e.clientX < rect.left || e.clientX >= rect.right || e.clientY < rect.top || e.clientY >= rect.bottom) {
                    if (dropTargetId === shot.id) setDropTargetId("");
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const activeDragId = dragId || e.dataTransfer.getData("text/plain");
                  if (activeDragId && activeDragId !== shot.id) {
                    reorder(shot.id);
                  } else {
                    endShotDrag();
                  }
                }}
                key={shot.id}
              >
                {exportColumns.map((col) => {
                  if (col.key === "image") {
                    return (
                      <div className="print-img-cell" key={col.key}>
                        {shot.image ? (
                          <img
                            src={thumbSrc(imageFor(shot), 480)}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            style={{
                              aspectRatio: `${activeAspect.ratio}`,
                              objectFit: sbSettings.imageFit === "适应" ? "contain" : "cover",
                            }}
                          />
                        ) : (
                          <span className="print-empty-img">未添加图片</span>
                        )}
                      </div>
                    );
                  }
                  if (col.key === "no") {
                    return <b key={col.key}>{getExportField(shot, col.key)}</b>;
                  }
                  if (col.key === "content" || col.key === "note") {
                    return <p className="print-content-cell" key={col.key}>{getExportField(shot, col.key)}</p>;
                  }
                  return <span key={col.key}>{getExportField(shot, col.key)}</span>;
                })}
              </div>
            ))}
          </div>, project.cover?.enabled ? pageIndex + 2 : pageIndex + 1, project.cover?.enabled ? storyboardPages.length + 1 : storyboardPages.length, pageIndex === 0))}
        {exportType === "故事板" && storyPages.map((shots, pageIndex) => previewPage(<div className={`print-grid ${orientation === "竖" ? "is-portrait" : ""}`}>{shots.map((shot) => <div key={shot.id} className={`print-shot ${dragId === shot.id ? "is-dragging" : ""} ${dropTargetId === shot.id ? "is-drop-target" : ""}`} draggable onDragStart={(e) => startShotDrag(e, shot.id)} onDragEnd={endShotDrag} onDragOver={(e) => { e.preventDefault(); if (dragId && dragId !== shot.id) setDropTargetId(shot.id); }} onDrop={(e) => { e.preventDefault(); reorder(shot.id); }}><img src={thumbSrc(imageFor(shot), 480)} alt="" loading="lazy" decoding="async" draggable={false} style={{ aspectRatio: `${activeAspect.ratio}`, objectFit: sbSettings.imageFit === "适应" ? "contain" : "cover" }} /><div className="print-shot-meta"><span>镜头 {shot.no}</span><span>{shot.shotSize || "未设置"}</span><span>{shot.duration || 0}s</span></div><h4>{shot.description || "暂无内容"}</h4></div>)}</div>, pageIndex + 1, storyPages.length))}
        {exportType === "拍摄计划" && (() => {
          const selectedEntries = sceneGroups.filter(([scene]) => effectiveSelectedExportScenes.includes(scene));
          if (!selectedEntries.length) {
            return previewPage(<div className="export-notice"><p className="empty-export">请在左侧勾选至少一个拍摄场次</p></div>, 1, 1);
          }
          const planExportPages: Array<{ key: string; node: ReactNode }> = [];
          selectedEntries.forEach(([scene, shots]) => {
            const planMeta = project.shootPlans?.find((p) => p.scene === scene);
            const bannerText = scene === "未规划镜头"
              ? `未规划镜头 | 共 ${shots.length} 个镜头`
              : [
                  scene,
                  [planMeta?.date, planMeta?.time, planMeta?.timeOfDay, planMeta?.interior].filter(Boolean).join(" "),
                  planMeta?.location,
                ].filter(Boolean).join(" | ");
            const perPage = Math.max(1, exportRowsPerPage - 1);
            const shotChunks = shots.length ? chunk(shots, perPage) : [[]];
            shotChunks.forEach((pageShots, cIdx) => {
              planExportPages.push({
                key: `plan-${scene}-${cIdx}`,
                node: (
                  <div className="print-table">
                    <div className="print-table-head" style={{ background: headerColor, color: headerTextColor, gridTemplateColumns: exportGridTemplate }}>
                      {exportColumns.map((col) => <span key={col.key}>{col.label}</span>)}
                    </div>
                    <div className="callsheet-scene-banner">{bannerText}</div>
                    {!pageShots.length ? (
                      <div style={{ padding: "28px 0", textAlign: "center", color: "#94a3b8", fontSize: 12 }}>该场次暂无镜头</div>
                    ) : pageShots.map((shot) => (
                      <div className="print-table-row" style={{ gridTemplateColumns: exportGridTemplate }} key={shot.id}>
                        {exportColumns.map((col) => {
                          if (col.key === "image") {
                            return (
                              <div className="print-img-cell" key={col.key}>
                                {shot.image ? (
                                  <img
                                    src={imageFor(shot)}
                                    alt=""
                                    style={{ aspectRatio: `${activeAspect.ratio}`, objectFit: sbSettings.imageFit === "适应" ? "contain" : "cover" }}
                                  />
                                ) : (
                                  <span className="print-empty-img">未添加图片</span>
                                )}
                              </div>
                            );
                          }
                          if (col.key === "no") return <b key={col.key}>{getExportField(shot, col.key)}</b>;
                          if (col.key === "content" || col.key === "note") return <p className="print-content-cell" key={col.key}>{getExportField(shot, col.key)}</p>;
                          return <span key={col.key}>{getExportField(shot, col.key)}</span>;
                        })}
                      </div>
                    ))}
                  </div>
                ),
              });
            });
          });
          return planExportPages.map((pg, idx) => previewPage(pg.node, idx + 1, planExportPages.length));
        })()}
        {exportType === "拍摄通告" && (() => {
          const notices = project.notices || [];
          if (!notices.length) {
            return previewPage(<div className="export-notice"><p className="empty-export">暂无拍摄通告</p></div>, 1, 1);
          }
          const builtPages: Array<{ key: string; node: ReactNode }> = [];
          notices.forEach((notice) => {
            const director = notice.people?.find((p) => p.role.includes("导演") && p.name)?.name || project.cover?.director || "待定";
            const crewCalls = notice.crewCalls || [];
            const actorCalls = notice.actorCalls || [];
            const crewRows = Array.from({ length: Math.max(1, Math.ceil(crewCalls.length / 2)) }, (_, r) => [crewCalls[r * 2], crewCalls[r * 2 + 1]]);
            const actorRows = Array.from({ length: Math.max(1, Math.ceil(actorCalls.length / 2)) }, (_, r) => [actorCalls[r * 2], actorCalls[r * 2 + 1]]);
            const scheduleRows = [
              ...(notice.planSchedules || []).map((ps) => ({
                time: [ps.startTime, ps.endTime].filter(Boolean).join("-"),
                startSort: ps.startTime || "99:99",
                scene: ps.scene,
                timeOfDay: ps.timeOfDay || "",
                interior: ps.interior || "",
                note: ps.note || "",
              })),
              ...(notice.otherSchedules || []).map((os) => ({
                time: [os.startTime, os.endTime].filter(Boolean).join("-"),
                startSort: os.startTime || "99:99",
                scene: os.title,
                timeOfDay: "",
                interior: "",
                note: os.note || "",
              })),
            ].sort((a, b) => a.startSort.localeCompare(b.startSort));

            builtPages.push({
              key: `notice-${notice.id}`,
              node: (
                <div className="export-callsheet">
                  <div className="callsheet-info-grid">
                    <b>拍摄日期 Shoot Day</b><span>{notice.date || "待定"}</span>
                    <b>第一镜 1st Roll</b><span>{notice.firstRoll || "待定"}</span>
                    <b>拍摄地点 Location</b><span>{notice.location || "待定"}</span>
                    <b>天气 Weather</b><span>{notice.weather || "待定"}</span>
                    <b>导演 Director</b><span>{director}</span>
                    <b>通告标题 Title</b><span>{notice.title || project.name}</span>
                  </div>
                  <h3>分组通告 Crew Call</h3>
                  <table className="callsheet-table">
                    <thead><tr><th>工作组</th><th>到场时间</th><th>地点</th><th>工作组</th><th>到场时间</th><th>地点</th></tr></thead>
                    <tbody>
                      {crewRows.map(([l, r], idx) => (
                        <tr key={idx}>
                          <td>{l?.name || ""}</td><td>{l?.callTime || ""}</td><td>{l?.location || ""}</td>
                          <td>{r?.name || ""}</td><td>{r?.callTime || ""}</td><td>{r?.location || ""}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <h3>演员通告 Actor Call</h3>
                  <table className="callsheet-table">
                    <thead><tr><th>演员</th><th>到场时间</th><th>地点</th><th>演员</th><th>到场时间</th><th>地点</th></tr></thead>
                    <tbody>
                      {actorRows.map(([l, r], idx) => (
                        <tr key={idx}>
                          <td>{l?.name || ""}</td><td>{l?.callTime || ""}</td><td>{l?.location || ""}</td>
                          <td>{r?.name || ""}</td><td>{r?.callTime || ""}</td><td>{r?.location || ""}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <h3>拍摄与日程 Schedule</h3>
                  <table className="callsheet-table callsheet-schedule-table">
                    <thead><tr><th>时间</th><th>场次</th><th>日/夜</th><th>内/外景</th><th>备注</th></tr></thead>
                    <tbody>
                      {scheduleRows.length ? scheduleRows.map((sr, idx) => (
                        <tr key={idx}><td>{sr.time}</td><td>{sr.scene}</td><td>{sr.timeOfDay}</td><td>{sr.interior}</td><td>{sr.note}</td></tr>
                      )) : <tr><td colSpan={5} style={{ textAlign: "center", color: "#94a3b8" }}>暂未选择拍摄计划或日程</td></tr>}
                    </tbody>
                  </table>
                </div>
              ),
            });

            (notice.planSchedules || []).filter((ps) => ps.scene?.trim()).forEach((ps) => {
              const sceneShots = project.shots.filter((shot) => shot.scene === ps.scene);
              if (!sceneShots.length) return;
              const planMeta = project.shootPlans?.find((p) => p.scene === ps.scene);
              const bannerMeta = [
                ps.scene,
                [planMeta?.date || notice.date, ps.startTime || planMeta?.time].filter(Boolean).join(" "),
                planMeta?.location || notice.location,
              ].filter(Boolean).join(" | ");
              chunk(sceneShots, Math.max(1, exportRowsPerPage - 1)).forEach((pageShots, pIdx) => {
                builtPages.push({
                  key: `notice-${notice.id}-scene-${ps.scene}-${pIdx}`,
                  node: (
                    <div className="print-table">
                      <div className="print-table-head" style={{ background: headerColor, color: headerTextColor, gridTemplateColumns: exportGridTemplate }}>
                        {exportColumns.map((col) => <span key={col.key}>{col.label}</span>)}
                      </div>
                      <div className="callsheet-scene-banner">{bannerMeta}</div>
                      {pageShots.map((shot) => (
                        <div className="print-table-row" style={{ gridTemplateColumns: exportGridTemplate }} key={shot.id}>
                          {exportColumns.map((col) => {
                            if (col.key === "image") {
                              return (
                                <div className="print-img-cell" key={col.key}>
                                  {shot.image ? (
                                    <img
                                      src={imageFor(shot)}
                                      alt=""
                                      style={{ aspectRatio: `${activeAspect.ratio}`, objectFit: sbSettings.imageFit === "适应" ? "contain" : "cover" }}
                                    />
                                  ) : (
                                    <span className="print-empty-img">未添加图片</span>
                                  )}
                                </div>
                              );
                            }
                            if (col.key === "no") return <b key={col.key}>{getExportField(shot, col.key)}</b>;
                            if (col.key === "content" || col.key === "note") return <p className="print-content-cell" key={col.key}>{getExportField(shot, col.key)}</p>;
                            return <span key={col.key}>{getExportField(shot, col.key)}</span>;
                          })}
                        </div>
                      ))}
                    </div>
                  ),
                });
              });
            });
          });
          return builtPages.map((pg, idx) => previewPage(pg.node, idx + 1, builtPages.length));
        })()}
        </div>
      </section>
      {exportProgress?.open && (
        <div className="modal-overlay export-progress-overlay">
          <div className="export-progress-modal" onClick={(e) => e.stopPropagation()}>
            <div className="export-progress-head">
              <div className={`export-progress-icon ${exportProgress.done ? "is-done" : ""} ${exportProgress.error ? "is-error" : ""}`}>
                {exportProgress.done ? (
                  <Check weight="bold" />
                ) : exportProgress.error ? (
                  <X weight="bold" />
                ) : (
                  <DownloadSimple weight="bold" />
                )}
              </div>
              <div>
                <h3>
                  {exportProgress.done
                    ? `${exportProgress.formatLabel} 导出完成`
                    : exportProgress.error
                      ? "导出失败"
                      : `正在导出${exportProgress.exportType} (${exportProgress.formatLabel})`}
                </h3>
                <p>
                  {exportProgress.shotCount > 0 ? `共 ${exportProgress.shotCount} 个镜头` : "正在打包导出内容"}
                  {" · "}
                  {exportProgress.done
                    ? "已完成文件下载"
                    : exportProgress.error
                      ? exportProgress.error
                      : `预计总耗时约 ${exportProgress.estimatedTotalSec} 秒 · 还需约 ${exportProgress.remainingSec} 秒`}
                </p>
              </div>
            </div>
            <div className="export-progress-bar-row">
              <div className="export-progress-track">
                <div
                  className={`export-progress-fill ${exportProgress.done ? "is-done" : ""} ${exportProgress.error ? "is-error" : ""}`}
                  style={{ width: `${exportProgress.percent}%` }}
                />
              </div>
              <span className="export-progress-pct">{exportProgress.percent}%</span>
            </div>
            <div className="export-progress-stage">{exportProgress.stage}</div>
            <div className="export-progress-actions">
              {exportProgress.error ? (
                <>
                  <button type="button" className="pill-button" onClick={() => setExportProgress(null)}>
                    关闭
                  </button>
                  <button
                    type="button"
                    className="yellow-btn"
                    onClick={() => {
                      setExportProgress(null);
                      void exportCurrent();
                    }}
                  >
                    重新导出
                  </button>
                </>
              ) : exportProgress.done ? (
                <button type="button" className="yellow-btn" onClick={() => setExportProgress(null)}>
                  完成
                </button>
              ) : (
                <span className="export-progress-wait-note">请勿关闭页面，导出完成后将自动下载…</span>
              )}
            </div>
          </div>
        </div>
      )}
      {renderTemplateModals()}
    </main>
    );
  }

  return (
    <main className="project-shell">
      <header className="project-header">
        <button
          type="button"
          className="back-button"
          title="返回项目列表"
          aria-label="返回项目列表"
          onClick={() => {
            if (activeSharedMetaRef.current) exitSharedProject();
            setScreen("projects");
            syncRouteState("projects", undefined, undefined, "push");
          }}
        >
          <ArrowLeft size={18} weight="regular" />
        </button>
        <input className="project-name" value={project.name} onChange={(e) => updateProject({ name: e.target.value })} />
        <nav
          className="flow-nav"
          aria-label="项目流程导航"
          onKeyDown={(e) => {
            if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
            const curIdx = flowTabs.indexOf(tab);
            if (curIdx < 0) return;
            e.preventDefault();
            let nextIdx = curIdx;
            if (e.key === "ArrowRight") nextIdx = (curIdx + 1) % flowTabs.length;
            else if (e.key === "ArrowLeft") nextIdx = (curIdx - 1 + flowTabs.length) % flowTabs.length;
            else if (e.key === "Home") nextIdx = 0;
            else if (e.key === "End") nextIdx = flowTabs.length - 1;
            const nextTab = flowTabs[nextIdx];
            setTab(nextTab);
            syncRouteState(screen, project?.id, nextTab, "replace");
            const btns = e.currentTarget.querySelectorAll<HTMLButtonElement>("button");
            btns[nextIdx]?.focus();
          }}
        >
          {flowTabs.map((item) => (
            <button
              key={item}
              type="button"
              className={tab === item ? "active" : ""}
              aria-current={tab === item ? "page" : undefined}
              onClick={() => {
                setTab(item);
                syncRouteState(screen, project?.id, item, "replace");
              }}
            >
              <span>{item}</span>
            </button>
          ))}
        </nav>
        <div className="project-tools">
          <button
            type="button"
            className="pill-button header-tool-btn is-ghost"
            onClick={() => {
              if (project?.id) setShareModalProjectId(project.id);
            }}
            title={activeSharedMeta ? `协作项目（来自 ${activeSharedMeta.ownerName}）` : "分享项目共同编辑"}
            aria-label="协作"
          >
            <ShareNetwork size={16} weight="regular" />
            <span>
              {activeSharedMeta
                ? (activeSharedMeta.role === "editor" ? "共同编辑" : "仅查看")
                : (sharesByProject[project?.id || ""]?.length
                  ? `协作 ${sharesByProject[project?.id || ""].length}`
                  : "协作")}
            </span>
          </button>
          <button
            type="button"
            className="pill-button header-tool-btn is-primary-outline"
            onClick={() => {
              const targetExportType =
                tab === "故事板" ? "故事板"
                  : tab === "拍摄计划" ? "拍摄计划"
                    : tab === "拍摄通告" ? "拍摄通告"
                      : "分镜";
              setExportType(targetExportType);
              setScreen("export");
              syncRouteState("export", project?.id, tab, "push");
            }}
            title={`导出当前${tab === "分镜制作" ? "分镜" : tab} (PDF / Excel)`}
            aria-label="导出"
          >
            <Export size={16} weight="regular" />
            <span>导出</span>
          </button>
          <div className="menu-anchor">
            <button
              type="button"
              className="round-button header-tool-btn is-ghost is-icon-only"
              onClick={(e) => {
                e.stopPropagation();
                setTopMoreMenu(!topMoreMenu);
              }}
              title="更多操作（撤回 / 重复 / 保存模板）"
              aria-label="更多操作"
            >
              <DotsThree size={18} weight="bold" />
            </button>
            {topMoreMenu && (
              <div className="action-popover top-more-popover" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => {
                    setTopMoreMenu(false);
                    undo();
                  }}
                  disabled={historyIndex <= 0}
                >
                  <ArrowUUpLeft size={16} weight="regular" /> <span>撤回</span> <kbd>Ctrl Z</kbd>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTopMoreMenu(false);
                    redo();
                  }}
                  disabled={historyIndex >= history.length - 1}
                >
                  <ArrowUUpRight size={16} weight="regular" /> <span>重复</span> <kbd>Ctrl ⇧ Z</kbd>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTopMoreMenu(false);
                    setShowCommandPalette(true);
                    setCommandQuery("");
                    setCommandIndex(0);
                  }}
                >
                  <MagnifyingGlass size={16} weight="regular" />
                  <span>快捷命令</span>
                  <kbd>⌘K</kbd>
                </button>
                <div className="popover-divider" />
                <button
                  type="button"
                  onClick={() => {
                    setTopMoreMenu(false);
                    setShowCoverModal(true);
                  }}
                >
                  <FilmSlate size={16} weight="regular" />
                  <span>编辑脚本封面</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTopMoreMenu(false);
                    saveColumnTemplate();
                  }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                    <rect x="3" y="4" width="7" height="16" rx="2"/>
                    <rect x="14" y="4" width="7" height="16" rx="2"/>
                  </svg>
                  <span>保存模板</span>
                </button>
              </div>
            )}
          </div>
          <span className="header-tools-divider" aria-hidden="true" />
          <button
            type="button"
            className="top-user-avatar-btn"
            onClick={(e) => {
              e.stopPropagation();
              setTopMoreMenu(false);
              setStoryboardSettingsMenu(false);
              setActiveColMenu(null);
              setShowColPopover(false);
              setShowAddColPopover(false);
              setShowAccountModal(true);
            }}
            title={`${currentUser.displayName || currentUser.username} - 账号设置`}
            aria-label="账号设置"
          >
            <UserWAvatar size={30} user={currentUser} />
          </button>
        </div>
      </header>

      {tab === "分镜制作" && (
        <section className="flow-page editor-flow-page">
          <div className="page-toolbar editor-page-toolbar">
            <div>
              <h1>制作分镜</h1>
              <div
                className="menu-anchor"
                onMouseEnter={() => setNewMenu(true)}
                onMouseLeave={() => setNewMenu(false)}
              >
                <div className="new-shot-split">
                  <button
                    type="button"
                    className="new-shot-split-main"
                    onClick={() => {
                      setNewMenu(false);
                      addShots(1);
                    }}
                    title="新建 1 个分镜"
                  >
                    <Plus size={14} weight="bold" />
                    <span>新建</span>
                  </button>
                  <span className="new-shot-split-divider" aria-hidden="true" />
                  <button
                    type="button"
                    className="new-shot-split-caret"
                    aria-label="更多新建选项"
                    onClick={(e) => {
                      e.stopPropagation();
                      setNewMenu((v) => !v);
                    }}
                  >
                    <CaretDown size={12} weight="bold" />
                  </button>
                </div>
                {newMenu && (
                  <div className="action-popover new-shot-menu" onClick={(e) => e.stopPropagation()}>
                    <button onClick={() => addShots(1)}><Plus /> 创建分镜</button>
                    <button onClick={() => addShots(5)}><Plus /> 创建5个分镜</button>
                    <button onClick={() => addShots(10)}><Plus /> 创建10个分镜</button>
                    <div className="popover-divider" />
                    <button onClick={() => { setNewMenu(false); projectExcelInputRef.current?.click(); }}>
                      <FileArrowDown /> 导入Excel表格
                    </button>
                  </div>
                )}
              </div>
            </div>
            <div>
              <button
                type="button"
                className={`save-indicator ${saveState === "保存失败" || saveState === "版本冲突" ? "is-error" : saveState === "保存中…" ? "is-saving" : ""}`}
                onClick={() => {
                  if (saveState === "保存失败" || saveState === "版本冲突") {
                    setSaveState("保存中…");
                    void saveWorkspaceNow(latestWorkspaceRef.current, false, saveState === "版本冲突");
                  } else if (persistTimerRef.current) {
                    flushPersist(false);
                  }
                }}
                title={saveState === "保存失败" || saveState === "版本冲突" ? "点击立即重试同步" : "自动保存（Ctrl/⌘+S 立即保存）"}
              >
                {saveState === "保存失败" || saveState === "版本冲突" ? <ArrowClockwise weight="bold" /> : saveState === "保存中…" ? <span className="save-dot-pulse" /> : <Check weight="bold" />}
                <span>{saveState === "保存失败" ? "保存失败 · 点击重试" : saveState === "版本冲突" ? "版本冲突 · 点击覆盖" : saveState}</span>
              </button>
              <div
                className="menu-anchor"
                onMouseEnter={() => setSelectionMenu(true)}
                onMouseLeave={() => setSelectionMenu(false)}
              >
                  <button className="pill-button toolbar-pill" onClick={(e) => { e.stopPropagation(); setSelectionMenu(true); }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M12 19H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5" />
                      <path d="M14.5 13.5L21 16.5L17.8 17.7L16.5 21L14.5 13.5Z" fill="currentColor" stroke="none" />
                    </svg>
                    <span>选择</span>
                    <CaretDown className="toolbar-btn-caret" size={11} weight="bold" />
                  </button>
                  {selectionMenu && (
                    <div className="action-popover selection-menu" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectionMenu(false);
                          selectEmptyShots();
                        }}
                      >
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                          <rect x="3" y="3" width="18" height="18" rx="3" strokeDasharray="3 3"/>
                          <path d="M12 8v8M8 12h8"/>
                        </svg>
                        选中空镜头
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedShotIds(project.shots.map((s) => s.id));
                          setSelectionMenu(false);
                          setToast(`已全选 ${project.shots.length} 个镜头`);
                        }}
                      >
                        <Check weight="bold" /> 全选镜头
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const nonEmpties = project.shots.filter((s) => !isEmptyShot(s)).map((s) => s.id);
                          setSelectedShotIds(nonEmpties);
                          setSelectionMenu(false);
                          setToast(`已选中 ${nonEmpties.length} 个已有画面的镜头`);
                        }}
                      >
                        <CirclesFour /> 选中已制作镜头
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectionMenu(false);
                          fillEmptyDurations(2);
                        }}
                      >
                        <Clock weight="regular" /> 填充空白时长 (2秒)
                      </button>
                      <div className="popover-divider" />
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedShotIds([]);
                          setSelectionMenu(false);
                        }}
                      >
                        <X /> 取消选择
                      </button>
                    </div>
                  )}
                </div>
                <div className="menu-anchor">
                  <button
                    className={`pill-button toolbar-pill ${storyboardSettingsMenu ? "active" : ""}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowColPopover(false);
                      setStoryboardSettingsMenu(!storyboardSettingsMenu);
                    }}
                  >
                    <List size={16} weight="bold" />
                    <span>分镜设置</span>
                    {storyboardSettingsMenu ? <CaretUp className="toolbar-btn-caret" size={11} weight="bold" /> : <CaretDown className="toolbar-btn-caret" size={11} weight="bold" />}
                  </button>
                  {storyboardSettingsMenu && (
                    <div className="sb-settings-wrapper" onClick={(e) => e.stopPropagation()}>
                      {settingsSubmenu === "aspect" && (
                        <div className="sb-submenu-card sb-aspect-panel">
                          <div className="sb-aspect-grid">
                            {ASPECT_RATIO_PRESETS.map((fmt) => {
                              const info = parseAspectRatio(fmt);
                              const boxScale = 34;
                              const bw = info.ratio >= 1 ? boxScale : Math.max(12, Math.round(boxScale * info.ratio));
                              const bh = info.ratio >= 1 ? Math.max(12, Math.round(boxScale / info.ratio)) : boxScale;
                              const isActive = activeAspect.label === fmt;
                              return (
                                <button
                                  key={fmt}
                                  type="button"
                                  className={`sb-aspect-item ${isActive ? "active" : ""}`}
                                  onClick={() => {
                                    updateProject({ format: fmt });
                                    setToast(`已设置图片比例为 ${fmt}`);
                                  }}
                                >
                                  <div className="sb-aspect-thumb-wrap">
                                    <div className="sb-aspect-thumb" style={{ width: `${bw}px`, height: `${bh}px` }} />
                                  </div>
                                  <span>{fmt}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {settingsSubmenu === "fontSize" && (
                        <div className="sb-submenu-card sb-list-panel">
                          {(["小", "中", "大"] as const).map((sz) => (
                            <button
                              key={sz}
                              type="button"
                              className={sbFontSize === sz ? "active" : ""}
                              onClick={() => {
                                updateProject({ storyboardSettings: { ...sbSettings, fontSize: sz } });
                                setToast(`文字大小已设为“${sz}”`);
                              }}
                            >
                              <span>{sz}</span>
                              {sbFontSize === sz && <Check weight="bold" />}
                            </button>
                          ))}
                        </div>
                      )}

                      {settingsSubmenu === "imageFit" && (
                        <div className="sb-submenu-card sb-list-panel">
                          {(["适应", "填充"] as const).map((fit) => (
                            <button
                              key={fit}
                              type="button"
                              className={sbImageFit === fit ? "active" : ""}
                              onClick={() => {
                                updateProject({ storyboardSettings: { ...sbSettings, imageFit: fit } });
                                setToast(`图片适配已设为“${fit}”`);
                              }}
                            >
                              <div>
                                <b>{fit}</b>
                                <small>{fit === "适应" ? "完整展示画面不裁剪" : "铺满整个画框"}</small>
                              </div>
                              {sbImageFit === fit && <Check weight="bold" />}
                            </button>
                          ))}
                        </div>
                      )}

                      {settingsSubmenu === "textAlign" && (
                        <div className="sb-submenu-card sb-list-panel">
                          {(["居中", "左对齐", "右对齐"] as const).map((al) => (
                            <button
                              key={al}
                              type="button"
                              className={sbTextAlign === al ? "active" : ""}
                              onClick={() => {
                                updateProject({ storyboardSettings: { ...sbSettings, textAlign: al } });
                                setToast(`文字对齐已设为“${al}”`);
                              }}
                            >
                              <span>{al}</span>
                              {sbTextAlign === al && <Check weight="bold" />}
                            </button>
                          ))}
                        </div>
                      )}

                      {settingsSubmenu === "shotNo" && (
                        <div className="sb-submenu-card sb-list-panel">
                          {([
                            { mode: "数字", example: "1, 2, 3" },
                            { mode: "补零", example: "01, 02, 03" },
                            { mode: "S前缀", example: "S01, S02" },
                          ] as const).map((item) => (
                            <button
                              key={item.mode}
                              type="button"
                              className={sbShotNoMode === item.mode ? "active" : ""}
                              onClick={() => {
                                updateProject({ storyboardSettings: { ...sbSettings, shotNoMode: item.mode } });
                                setToast(`镜号格式已设为“${item.mode}”`);
                              }}
                            >
                              <div>
                                <b>{item.mode}</b>
                                <small>{item.example}</small>
                              </div>
                              {sbShotNoMode === item.mode && <Check weight="bold" />}
                            </button>
                          ))}
                          <div className="popover-divider" />
                          <button
                            type="button"
                            onClick={() => {
                              updateProject({ shots: project.shots.map((s, i) => ({ ...s, no: i + 1 })) });
                              setToast("已重新连续编排镜号");
                            }}
                          >
                            <span>重新连续编排镜号 (1~{project.shots.length})</span>
                          </button>
                        </div>
                      )}

                      {settingsSubmenu === "templates" && (
                        <div className="sb-submenu-card sb-list-panel">
                          <button
                            type="button"
                            onClick={() => {
                              setStoryboardSettingsMenu(false);
                              commitColumns(standard7Columns.map((c) => ({ ...c })));
                              setToast("已套用 标准7列 模板");
                            }}
                          >
                            <span>标准 7 列</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setStoryboardSettingsMenu(false);
                              commitColumns(movie8Columns.map((c) => ({ ...c })));
                              setToast("已套用 影视商业8列 模板");
                            }}
                          >
                            <span>影视商业 8 列</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setStoryboardSettingsMenu(false);
                              commitColumns(minimal4Columns.map((c) => ({ ...c })));
                              setToast("已套用 极简4列 模板");
                            }}
                          >
                            <span>极简 4 列</span>
                          </button>
                          {(workspace.columnTemplates || []).map((tmpl) => (
                            <button
                              key={tmpl.id}
                              type="button"
                              onClick={() => {
                                setStoryboardSettingsMenu(false);
                                applyColumnTemplate(tmpl.id);
                                setToast(`已套用模板 “${tmpl.name}”`);
                              }}
                            >
                              <span>⭐ {tmpl.name}</span>
                            </button>
                          ))}
                          <div className="popover-divider" />
                          <button
                            type="button"
                            onClick={() => {
                              setStoryboardSettingsMenu(false);
                              saveColumnTemplate();
                            }}
                          >
                            <span><SquaresFour /> 保存当前列为模板…</span>
                          </button>
                        </div>
                      )}

                      <div className="sb-main-menu">
                        <button
                          type="button"
                          className={settingsSubmenu === "fontSize" ? "active" : ""}
                          onMouseEnter={() => setSettingsSubmenu("fontSize")}
                          onClick={() => setSettingsSubmenu("fontSize")}
                        >
                          <TextT />
                          <span className="sb-menu-label">文字大小</span>
                          <span className="sb-menu-val">{sbFontSize}</span>
                          <CaretDown style={{ transform: "rotate(-90deg)", width: 13, height: 13 }} />
                        </button>
                        <button
                          type="button"
                          className={settingsSubmenu === "aspect" ? "active" : ""}
                          onMouseEnter={() => setSettingsSubmenu("aspect")}
                          onClick={() => setSettingsSubmenu("aspect")}
                        >
                          <ImageSquare />
                          <span className="sb-menu-label">图片比例</span>
                          <span className="sb-menu-val">{activeAspect.label}</span>
                          <CaretDown style={{ transform: "rotate(-90deg)", width: 13, height: 13 }} />
                        </button>
                        <button
                          type="button"
                          className={settingsSubmenu === "imageFit" ? "active" : ""}
                          onMouseEnter={() => setSettingsSubmenu("imageFit")}
                          onClick={() => setSettingsSubmenu("imageFit")}
                        >
                          <Rows />
                          <span className="sb-menu-label">图片适配</span>
                          <span className="sb-menu-val">{sbImageFit}</span>
                          <CaretDown style={{ transform: "rotate(-90deg)", width: 13, height: 13 }} />
                        </button>
                        <button
                          type="button"
                          className={settingsSubmenu === "textAlign" ? "active" : ""}
                          onMouseEnter={() => setSettingsSubmenu("textAlign")}
                          onClick={() => setSettingsSubmenu("textAlign")}
                        >
                          <List />
                          <span className="sb-menu-label">文字对齐</span>
                          <span className="sb-menu-val">{sbTextAlign}</span>
                          <CaretDown style={{ transform: "rotate(-90deg)", width: 13, height: 13 }} />
                        </button>
                        <button
                          type="button"
                          className={settingsSubmenu === "shotNo" ? "active" : ""}
                          onMouseEnter={() => setSettingsSubmenu("shotNo")}
                          onClick={() => setSettingsSubmenu("shotNo")}
                        >
                          <FilmSlate />
                          <span className="sb-menu-label">镜号设置</span>
                          <span className="sb-menu-val">{sbShotNoMode}</span>
                          <CaretDown style={{ transform: "rotate(-90deg)", width: 13, height: 13 }} />
                        </button>
                        <div className="popover-divider" />
                        <button
                          type="button"
                          className={settingsSubmenu === "templates" ? "active" : ""}
                          onMouseEnter={() => setSettingsSubmenu("templates")}
                          onClick={() => setSettingsSubmenu("templates")}
                        >
                          <SquaresFour />
                          <span className="sb-menu-label">列模板</span>
                          <span className="sb-menu-val"></span>
                          <CaretDown style={{ transform: "rotate(-90deg)", width: 13, height: 13 }} />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
                <div className="menu-anchor" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    className={`pill-button toolbar-pill ${showColPopover ? "active" : ""}`}
                    onClick={() => {
                      setStoryboardSettingsMenu(false);
                      setShowColPopover((v) => !v);
                    }}
                  >
                    <Nut size={16} weight="bold" />
                    <span>列设置</span>
                  </button>
                  {showColPopover && (
                    <div className="action-popover col-settings-popover">
                      <div className="col-pop-header">
                        <h3>列设置</h3>
                        <button
                          type="button"
                          className="col-pop-save-btn"
                          onClick={() => {
                            setShowColPopover(false);
                            saveColumnTemplate();
                          }}
                        >
                          存储模板
                        </button>
                      </div>
                      <div className="col-pop-list">
                        <div className="col-pop-row is-locked">
                          <span className="col-pop-eye is-on"><Eye size={16} /></span>
                          <span className="col-pop-type"><TextT size={15} /></span>
                          <span className="col-pop-label">镜号</span>
                          <span className="col-pop-lock" title="镜号固定在首列"><Lock size={15} /></span>
                        </div>
                        {columnSettings.map((column) => {
                          const renderColTypeIcon = () => {
                            if (column.key === "image" || column.key === "reference") return <ImageSquare size={15} />;
                            if (column.key === "duration") return <Hash size={15} />;
                            if (["shotSize", "movement", "scene", "cameraAngle", "cameraGear", "focalLength"].includes(column.key)) {
                              return <CaretCircleDown size={15} />;
                            }
                            return <TextT size={15} />;
                          };
                          return (
                            <div
                              key={column.key}
                              className={`col-pop-row ${popDragColKey === column.key ? "is-dragging" : ""} ${popDropColKey === column.key ? "is-drop-target" : ""}`}
                              draggable
                              onDragStart={(e) => {
                                setPopDragColKey(column.key);
                                e.dataTransfer.effectAllowed = "move";
                                e.dataTransfer.setData("text/plain", column.key);
                              }}
                              onDragOver={(e) => {
                                if (!popDragColKey || popDragColKey === column.key) return;
                                e.preventDefault();
                                e.dataTransfer.dropEffect = "move";
                                setPopDropColKey(column.key);
                              }}
                              onDragLeave={() => {
                                if (popDropColKey === column.key) setPopDropColKey(null);
                              }}
                              onDrop={(e) => {
                                if (!popDragColKey) return;
                                e.preventDefault();
                                const rect = e.currentTarget.getBoundingClientRect();
                                const side = e.clientY < rect.top + rect.height / 2 ? "before" : "after";
                                reorderColumnByKey(popDragColKey, column.key, side);
                                setPopDragColKey(null);
                                setPopDropColKey(null);
                              }}
                              onDragEnd={() => {
                                setPopDragColKey(null);
                                setPopDropColKey(null);
                              }}
                            >
                              <button
                                type="button"
                                className={`col-pop-eye ${column.visible ? "is-on" : "is-off"}`}
                                title={column.visible ? "点击隐藏该列" : "点击显示该列"}
                                onClick={() => updateColumn(column.key, { visible: !column.visible })}
                              >
                                {column.visible ? <Eye size={16} /> : <EyeSlash size={16} />}
                              </button>
                              <span className="col-pop-type">{renderColTypeIcon()}</span>
                              <span className="col-pop-label">{column.label}</span>
                              <span className="col-pop-grip" title="拖动调整列顺序"><List size={15} /></span>
                            </div>
                          );
                        })}
                      </div>
                      <button
                        type="button"
                        className="col-pop-more-btn"
                        onClick={() => {
                          setShowColPopover(false);
                          setShowColumnModal(true);
                        }}
                      >
                        <Plus size={13} weight="bold" /> 添加列 / 更多设置…
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          <div className={`shot-table ${aspectOrientationClass}`} style={sbTableVars}>
            <div className="table-head" style={{ gridTemplateColumns: tableTemplate }}>
              <div className="sort-head-cell">
                <span>排序</span>
                <button
                  type="button"
                  className={`head-select-all-btn ${selectedShotIds.length > 0 ? "has-selection" : ""}`}
                  onClick={() => {
                    if (selectedShotIds.length === project.shots.length) {
                      setSelectedShotIds([]);
                    } else {
                      setSelectedShotIds(project.shots.map((s) => s.id));
                    }
                  }}
                  title={selectedShotIds.length === project.shots.length ? "取消全选" : "全选镜头"}
                >
                  <span className={`circle-checkbox ${selectedShotIds.length === project.shots.length && project.shots.length > 0 ? "checked" : ""}`}>
                    {selectedShotIds.length === project.shots.length && project.shots.length > 0 && <Check weight="bold" />}
                  </span>
                </button>
              </div>
              <span>镜号</span>
              {visibleColumnSettings.map((column) => (
                <div
                  className={`col-head-cell ${dragColKey === column.key ? "is-col-dragging" : ""} ${dropColKey === column.key ? `is-col-drop-${dropColSide}` : ""}`}
                  key={column.key}
                  draggable={!resizingColKey}
                  onDragStart={(e) => {
                    if (resizingColKey || (e.target as HTMLElement)?.closest?.(".col-resize-handle, .col-menu-trigger, .action-popover")) {
                      e.preventDefault();
                      return;
                    }
                    setActiveColMenu(null);
                    setDragColKey(column.key);
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", column.key);
                  }}
                  onDragOver={(e) => {
                    if (!dragColKey || dragColKey === column.key) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    const rect = e.currentTarget.getBoundingClientRect();
                    setDropColKey(column.key);
                    setDropColSide(e.clientX < rect.left + rect.width / 2 ? "before" : "after");
                  }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node | null) && dropColKey === column.key) {
                      setDropColKey(null);
                    }
                  }}
                  onDrop={(e) => {
                    if (!dragColKey) return;
                    e.preventDefault();
                    const rect = e.currentTarget.getBoundingClientRect();
                    const side = e.clientX < rect.left + rect.width / 2 ? "before" : "after";
                    reorderColumnByKey(dragColKey, column.key, side);
                    setDragColKey(null);
                    setDropColKey(null);
                  }}
                  onDragEnd={() => {
                    setDragColKey(null);
                    setDropColKey(null);
                  }}
                  title="拖动表头可调整列顺序"
                >
                  <span className="col-header-title">{column.label}</span>
                  <button
                    type="button"
                    className="col-menu-trigger"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveColMenu(activeColMenu === column.key ? null : column.key);
                    }}
                    title="列操作"
                  >
                    <CaretDown weight="bold" />
                  </button>
                  <div
                    className={`col-resize-handle ${resizingColKey === column.key ? "active" : ""}`}
                    onMouseDown={(e) => startColResize(e, column.key, column.width)}
                    onClick={(e) => e.stopPropagation()}
                    title="拖动调整列宽"
                  />
                  {activeColMenu === column.key && (
                    <div className="action-popover col-quick-menu" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveColMenu(null);
                          setEditingCol({ ...column });
                        }}
                      >
                        <PencilSimple /> 编辑列
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveColMenu(null);
                          hideColumn(column.key);
                        }}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                          <circle cx="12" cy="12" r="10"/>
                          <line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/>
                        </svg>
                        隐藏列
                      </button>
                    </div>
                  )}
                </div>
              ))}
              <div className="table-head-add">
                <button
                  type="button"
                  className="head-add-column-btn"
                  title="添加新列或设置列"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowAddColPopover(!showAddColPopover);
                  }}
                >
                  <Plus weight="bold" />
                </button>
                {showAddColPopover && (
                  <div className="action-popover add-col-popover" onClick={(e) => e.stopPropagation()}>
                    <h4>快速添加列</h4>
                    <div className="quick-add-col-inputs">
                      <input
                        placeholder="输入列名称（如：机位、服装等）…"
                        value={newColName}
                        onChange={(e) => setNewColName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddCustomCol();
                            setShowAddColPopover(false);
                          }
                        }}
                        autoFocus
                      />
                      <button
                        type="button"
                        className="yellow-btn"
                        onClick={() => {
                          handleAddCustomCol();
                          setShowAddColPopover(false);
                        }}
                      >
                        添加
                      </button>
                    </div>
                    <div className="popover-divider" />
                    <button
                      type="button"
                      className="full-width-text-btn"
                      onClick={() => {
                        setShowAddColPopover(false);
                        setShowColumnModal(true);
                      }}
                    >
                      打开完整列设置面板…
                    </button>
                  </div>
                )}
              </div>
            </div>
            <datalist id="project-scene-list">
              {Array.from(new Set([
                ...(project.shootPlans || []).map((p) => p.scene),
                ...project.shots.map((s) => s.scene),
              ].filter(Boolean))).map((sc) => (
                <option key={sc} value={sc} />
              ))}
            </datalist>
            {project.shots.map((shot, shotIdx) => (
              <div className="table-wrap" key={shot.id} data-shot-row-idx={shotIdx}>
                <button
                  type="button"
                  className={`insert-shot insert-shot-before${shotIdx === 0 ? " is-first-row" : ""}`}
                  title="在上方插入新镜头"
                  onClick={() => addShot(shotIdx === 0 ? "before-first" : project.shots[shotIdx - 1].id)}
                >
                  <Plus weight="bold" />
                </button>
                <article
                  data-shot-id={shot.id}
                  className={`shot-row ${shotIdx % 2 === 0 ? "row-even" : "row-odd"} ${
                    selectedShotIds.includes(shot.id) ? "is-selected" : ""
                  } ${dragId === shot.id ? "is-dragging" : ""} ${
                    dropTargetId === shot.id ? (dropPosition === "before" ? "is-drop-before" : "is-drop-after") : ""
                  }`}
                  style={{ gridTemplateColumns: tableTemplate }}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                      e.preventDefault();
                      addShot(shot.id);
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    if (dragId && dragId !== shot.id) {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const midY = rect.top + rect.height / 2;
                      const pos = e.clientY < midY ? "before" : "after";
                      if (dropTargetId !== shot.id || dropPosition !== pos) {
                        setDropTargetId(shot.id);
                        setDropPosition(pos);
                      }
                    }
                  }}
                  onDragLeave={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    if (
                      e.clientX < rect.left ||
                      e.clientX >= rect.right ||
                      e.clientY < rect.top ||
                      e.clientY >= rect.bottom
                    ) {
                      if (dropTargetId === shot.id) {
                        setDropTargetId("");
                        setDropPosition(null);
                      }
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const activeDragId = dragId || e.dataTransfer.getData("text/plain");
                    if (activeDragId && activeDragId !== shot.id) {
                      reorderShots(activeDragId, shot.id, dropPosition || "after");
                    } else {
                      endShotDrag();
                    }
                  }}
                >
                  <div
                    className="drag-col-cell"
                    draggable
                    onDragStart={(e) => startShotDrag(e, shot.id)}
                    onDragEnd={endShotDrag}
                  >
                    <button
                      type="button"
                      className="drag-button"
                      draggable
                      onDragStart={(e) => {
                        e.stopPropagation();
                        startShotDrag(e, shot.id);
                      }}
                      onDragEnd={endShotDrag}
                      title="拖动调整镜头顺序"
                    >
                      <List weight="bold" />
                    </button>
                    <button
                      type="button"
                      className={`row-select-btn ${selectedShotIds.includes(shot.id) ? "is-active" : ""}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleSelectShot(shot.id);
                      }}
                      title={selectedShotIds.includes(shot.id) ? "取消选中该镜头" : "选中该镜头"}
                    >
                      <span className={`circle-checkbox ${selectedShotIds.includes(shot.id) ? "checked" : ""}`}>
                        {selectedShotIds.includes(shot.id) && <Check weight="bold" />}
                      </span>
                    </button>
                  </div>
                  <b className="shot-no-cell">{formatShotNo(shot.no, sbShotNoMode)}</b>
                  {visibleColumnSettings.map((column) => {
                    if (column.key === "image") {
                      const shotImages = getShotImages(shot);
                      const hasImg = shotImages.length > 0;
                      return (
                        <div key={column.key} className="table-img-cell">
                          {!hasImg ? (
                            <label
                              className={`row-image is-empty ${(hoveredImageId || selectedImageId) === shot.id ? "paste-target" : ""}`}
                              onMouseEnter={() => setHoveredImageId(shot.id)}
                              onMouseLeave={() => setHoveredImageId(null)}
                              onClick={() => setSelectedImageId(shot.id)}
                              onDragOver={(e) => { e.preventDefault(); setHoveredImageId(shot.id); }}
                              onDrop={(e) => dropImage(e, shot.id)}
                              title="点击上传；也可拖入图片或按 Ctrl+V 粘贴"
                            >
                              <div className="empty-img-plus"><Plus weight="bold" /></div>
                              <input type="file" accept="image/*" onChange={(e) => uploadImage(e, shot.id)} />
                              <small>Ctrl+V</small>
                            </label>
                          ) : (
                            <div className="row-images-stack">
                              {shotImages.map((imgSrc, imgIdx) => {
                                const isImgDragging = dragShotImg?.shotId === shot.id && dragShotImg?.index === imgIdx;
                                const isImgDropBefore = dropShotImg?.shotId === shot.id && dropShotImg?.index === imgIdx && dropShotImg?.pos === "before";
                                const isImgDropAfter = dropShotImg?.shotId === shot.id && dropShotImg?.index === imgIdx && dropShotImg?.pos === "after";
                                const canSort = shotImages.length > 1;
                                const startImgDrag = (e: React.DragEvent) => {
                                  if (!canSort) return;
                                  e.stopPropagation();
                                  e.dataTransfer.setData("application/x-shot-image", JSON.stringify({ shotId: shot.id, index: imgIdx }));
                                  e.dataTransfer.effectAllowed = "move";
                                  try {
                                    const host = (e.currentTarget as HTMLElement).closest(".row-image") as HTMLElement | null;
                                    if (host && e.dataTransfer.setDragImage) {
                                      e.dataTransfer.setDragImage(host, host.offsetWidth / 2, host.offsetHeight / 2);
                                    }
                                  } catch {}
                                  setDragShotImg({ shotId: shot.id, index: imgIdx });
                                };
                                return (
                                  <div
                                    key={`${shot.id}-img-${imgIdx}`}
                                    draggable={canSort}
                                    onDragStart={startImgDrag}
                                    onDragEnd={() => {
                                      setDragShotImg(null);
                                      setDropShotImg(null);
                                    }}
                                    className={`row-image has-image ${(hoveredImageId || selectedImageId) === shot.id ? "paste-target" : ""} ${isImgDragging ? "is-img-dragging" : ""} ${isImgDropBefore ? "is-img-drop-before" : ""} ${isImgDropAfter ? "is-img-drop-after" : ""}`}
                                    onMouseEnter={() => setHoveredImageId(shot.id)}
                                    onMouseLeave={() => setHoveredImageId(null)}
                                    onClick={() => setSelectedImageId(shot.id)}
                                    onDragOver={(e) => {
                                      if (dragShotImg && dragShotImg.shotId === shot.id) {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        if (dragShotImg.index !== imgIdx) {
                                          const rect = e.currentTarget.getBoundingClientRect();
                                          const pos: "before" | "after" = e.clientY < rect.top + rect.height / 2 ? "before" : "after";
                                          if (!dropShotImg || dropShotImg.shotId !== shot.id || dropShotImg.index !== imgIdx || dropShotImg.pos !== pos) {
                                            setDropShotImg({ shotId: shot.id, index: imgIdx, pos });
                                          }
                                        }
                                        return;
                                      }
                                      e.preventDefault();
                                      setHoveredImageId(shot.id);
                                    }}
                                    onDragLeave={(e) => {
                                      if (dragShotImg && dropShotImg?.shotId === shot.id && dropShotImg?.index === imgIdx) {
                                        const rect = e.currentTarget.getBoundingClientRect();
                                        if (e.clientX < rect.left || e.clientX >= rect.right || e.clientY < rect.top || e.clientY >= rect.bottom) {
                                          setDropShotImg(null);
                                        }
                                      }
                                    }}
                                    onDrop={(e) => {
                                      if (dragShotImg && dragShotImg.shotId === shot.id) {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        reorderShotImages(shot, dragShotImg.index, imgIdx, dropShotImg?.pos || "after");
                                        return;
                                      }
                                      const raw = e.dataTransfer.getData("application/x-shot-image");
                                      if (raw) {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        try {
                                          const parsed = JSON.parse(raw) as { shotId: string; index: number };
                                          if (parsed.shotId === shot.id) {
                                            reorderShotImages(shot, parsed.index, imgIdx, dropShotImg?.pos || "after");
                                          }
                                        } catch {}
                                        return;
                                      }
                                      dropImage(e, shot.id);
                                    }}
                                  >
                                    <img src={thumbSrc(imgSrc, 480)} alt={`镜头 ${shot.no}-${imgIdx + 1}`} loading="lazy" decoding="async" draggable={false} />
                                    <div className={`row-image-overlay ${canSort ? "has-sort" : ""}`}>
                                      {canSort && (
                                        <button
                                          type="button"
                                          className="row-img-op is-sort"
                                          draggable
                                          onDragStart={startImgDrag}
                                          onDragEnd={() => {
                                            setDragShotImg(null);
                                            setDropShotImg(null);
                                          }}
                                          onClick={(e) => e.stopPropagation()}
                                          title="上下拖动排序"
                                        >
                                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                            <polyline points="5 9 2 12 5 15" />
                                            <polyline points="9 5 12 2 15 5" />
                                            <polyline points="15 19 12 22 9 19" />
                                            <polyline points="19 9 22 12 19 15" />
                                            <line x1="2" y1="12" x2="22" y2="12" />
                                            <line x1="12" y1="2" x2="12" y2="22" />
                                          </svg>
                                          <span>排序</span>
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        className="row-img-op"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setFullscreenImage({ shotId: shot.id, index: imgIdx });
                                        }}
                                      >
                                        <ArrowsOut weight="bold" />
                                        <span>全屏</span>
                                      </button>
                                      <label className="row-img-op" onClick={(e) => e.stopPropagation()}>
                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                          <path d="M16 3l4 4-4 4" />
                                          <path d="M20 7H4" />
                                          <path d="M8 21l-4-4 4-4" />
                                          <path d="M4 17h16" />
                                        </svg>
                                        <span>替换</span>
                                        <input
                                          type="file"
                                          accept="image/*"
                                          onChange={(e) => uploadImage(e, shot.id, "replace", imgIdx)}
                                        />
                                      </label>
                                      <button
                                        type="button"
                                        className="row-img-op is-delete"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          deleteShotImageAt(shot, imgIdx);
                                        }}
                                      >
                                        <Trash weight="bold" />
                                        <span>删除</span>
                                      </button>
                                    </div>
                                    <label className="row-img-add-more" onClick={(e) => e.stopPropagation()}>
                                      <span>添加更多图片</span>
                                      <input
                                        type="file"
                                        accept="image/*"
                                        multiple
                                        onChange={(e) => {
                                          appendShotImages(e.target.files, shot.id);
                                          e.target.value = "";
                                        }}
                                      />
                                    </label>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    }
                    if (column.key === "shotSize") {
                      return (
                        <div key={column.key} className="shot-size-cell">
                          <AppleSelect
                            variant="cell"
                            allowClear
                            allowCustom
                            showShortcuts
                            customPlaceholder="自定义…"
                            toneClass={getShotSizeTone(shot.shotSize)}
                            value={shot.shotSize}
                            placeholder="选择景别"
                            options={buildShotSizeOptions(shot.shotSize)}
                            onChange={(val) => updateShot(shot.id, { shotSize: val })}
                          />
                        </div>
                      );
                    }
                    if (column.key === "movement" || (column.label || "").trim() === "运镜") {
                      const mvVal = getShotMovement(shot) || (column.key !== "movement" ? (shot.customFields?.[column.key] || "") : "");
                      return (
                        <div key={column.key} className="shot-size-cell movement-cell">
                          <AppleSelect
                            variant="cell"
                            allowClear
                            allowCustom
                            customPlaceholder="新增运镜…"
                            toneClass={getMovementTone(mvVal)}
                            value={mvVal}
                            placeholder="选择运镜"
                            options={buildMovementOptions(movementPresets, mvVal)}
                            onChange={(val) => setShotMovement(shot.id, val, column.key, false)}
                            onCustomSubmit={(val) => setShotMovement(shot.id, val, column.key, true)}
                            onDeleteOption={deleteMovementOption}
                            onResetOptions={isCustomMovementList ? resetMovementOptions : undefined}
                            resetLabel="恢复默认运镜选项"
                          />
                        </div>
                      );
                    }
                    if (column.key === "duration") {
                      const stepDur = (delta: number) => {
                        const nextVal = Math.max(0, Math.round(((Number(shot.duration) || 0) + delta) * 10) / 10);
                        updateShot(shot.id, { duration: nextVal });
                      };
                      return (
                        <div key={column.key} className="duration-cell">
                          <div className="duration-cell-wrap">
                            <button
                              type="button"
                              className="duration-step-btn"
                              title="减少时长（按住 Shift 减 0.5 秒）"
                              tabIndex={-1}
                              onClick={(e) => stepDur(e.shiftKey ? -0.5 : -1)}
                              disabled={(Number(shot.duration) || 0) <= 0}
                            >
                              −
                            </button>
                            <input
                              className="duration-input"
                              data-shot-col="duration"
                              type="number"
                              inputMode="decimal"
                              step="any"
                              min="0"
                              value={shot.duration || ""}
                              placeholder="秒数"
                              title="Enter 跳至下一镜，Shift+Enter 跳至上一镜"
                              onFocus={(e) => e.currentTarget.select()}
                              onKeyDown={(e) => handleShotInputKeyDown(e, "duration")}
                              onWheel={(e) => e.currentTarget.blur()}
                              onChange={(e) => {
                                const raw = e.target.value;
                                if (raw === "") {
                                  updateShot(shot.id, { duration: 0 });
                                  return;
                                }
                                const parsed = parseFloat(raw);
                                if (!Number.isNaN(parsed)) {
                                  updateShot(shot.id, { duration: Math.max(0, parsed) });
                                }
                              }}
                            />
                            <button
                              type="button"
                              className="duration-step-btn"
                              title="增加时长（按住 Shift 加 0.5 秒）"
                              tabIndex={-1}
                              onClick={(e) => stepDur(e.shiftKey ? 0.5 : 1)}
                            >
                              +
                            </button>
                          </div>
                        </div>
                      );
                    }
                    if (column.key === "content" || column.key === "description") {
                      return (
                        <div key={column.key}>
                          <textarea
                            data-shot-col="content"
                            placeholder="输入内容"
                            value={shot.description}
                            onKeyDown={(e) => handleShotTextareaKeyDown(e, "content")}
                            onChange={(e) => updateShot(shot.id, { description: e.target.value })}
                          />
                        </div>
                      );
                    }
                    if (column.key === "note") {
                      return (
                        <div key={column.key}>
                          <textarea
                            data-shot-col="note"
                            placeholder="输入备注"
                            value={shot.note || ""}
                            onKeyDown={(e) => handleShotTextareaKeyDown(e, "note")}
                            onChange={(e) => updateShot(shot.id, { note: e.target.value })}
                          />
                        </div>
                      );
                    }
                    if (column.key === "sellingPoint") {
                      const val = shot.sellingPoint ?? shot.customFields?.["卖点"] ?? shot.customFields?.["sellingPoint"] ?? "";
                      return (
                        <div key={column.key}>
                          <textarea
                            data-shot-col="sellingPoint"
                            placeholder="输入卖点"
                            value={val}
                            onKeyDown={(e) => handleShotTextareaKeyDown(e, "sellingPoint")}
                            onChange={(e) => updateShot(shot.id, {
                              sellingPoint: e.target.value,
                              customFields: { ...(shot.customFields || {}), [column.key]: e.target.value, 卖点: e.target.value }
                            })}
                          />
                        </div>
                      );
                    }
                    if (column.key === "props") {
                      const val = shot.props ?? shot.customFields?.["道具"] ?? shot.customFields?.["props"] ?? "";
                      return (
                        <div key={column.key}>
                          <textarea
                            data-shot-col="props"
                            placeholder="输入道具"
                            value={val}
                            onKeyDown={(e) => handleShotTextareaKeyDown(e, "props")}
                            onChange={(e) => updateShot(shot.id, {
                              props: e.target.value,
                              customFields: { ...(shot.customFields || {}), [column.key]: e.target.value, 道具: e.target.value }
                            })}
                          />
                        </div>
                      );
                    }
                    if (column.key === "scene") {
                      return (
                        <div key={column.key}>
                          <input
                            className="cell-input"
                            data-shot-col="scene"
                            list="project-scene-list"
                            placeholder="选择或输入场次"
                            value={shot.scene}
                            onKeyDown={(e) => handleShotInputKeyDown(e, "scene")}
                            onChange={(e) => updateShot(shot.id, { scene: e.target.value })}
                          />
                        </div>
                      );
                    }
                    return (
                      <div key={column.key}>
                        <textarea
                          placeholder={`输入${column.label}`}
                          value={shot.customFields?.[column.key] || ""}
                          onChange={(e) => updateShot(shot.id, {
                            customFields: { ...(shot.customFields || {}), [column.key]: e.target.value }
                          })}
                        />
                      </div>
                    );
                  })}
                  <div className="row-actions">
                    <button title="编辑镜头详情" onClick={() => setEditingShot(shot.id)}><PencilSimple /></button>
                    <button title="复制镜头" onClick={() => duplicateShot(shot)}><Copy /></button>
                    <button className="danger-btn" title="删除镜头" onClick={() => deleteShot(shot.id)}><Trash /></button>
                  </div>
                </article>
                <button type="button" className="insert-shot insert-shot-after" title="在下方插入新镜头" onClick={() => addShot(shot.id)}><Plus weight="bold" /></button>
              </div>
            ))}
            {!project.shots.length && <button className="empty-table" onClick={() => addShot()}><Plus weight="bold" /> 添加第一个镜头</button>}
          </div>
          <div className="table-summary">
            <span>镜头总数 <b>{project.shots.length}</b></span>
            <span>总时长 <b>{totalDuration}秒</b></span>
          </div>
        </section>
      )}

      {tab === "故事板" && (
        <section className="flow-page soft-bg">
          <div className="page-toolbar"><div><h1>预览故事版 <button className="help-dot">?</button></h1><button className="yellow-btn" onClick={() => addShot()}><Plus size={16} weight="regular" /> 新建镜头</button><span className="quick-hint">直接拖动卡片调整顺序</span></div><div><button className="pill-button" onClick={() => { setTab("分镜制作"); setStoryboardSettingsMenu(true); syncRouteState("project", project.id, "分镜制作", "replace"); }}><CirclesFour size={16} weight="regular" /> 显示设置</button><button className="pill-button" onClick={() => setShowScreeningModal(true)}><Play size={16} weight="regular" /> 放映模式</button></div></div>
          <div className={`story-grid ${aspectOrientationClass}`} style={sbTableVars}>{project.shots.map((shot) => <article
            data-shot-id={shot.id}
            draggable
            onDragStart={(e) => {
              if ((e.target as HTMLElement)?.closest?.("button")) {
                e.preventDefault();
                return;
              }
              lastLiveSwapAtRef.current = 0;
              startShotDrag(e, shot.id);
            }}
            onDragEnd={endShotDrag}
            className={`story-card ${dragId === shot.id ? "is-dragging" : ""}`}
            key={shot.id}
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = "move";
              if (dragId && dragId !== shot.id) {
                reorderLive(dragId, shot.id);
              }
            }}
            onDrop={(e) => {
              e.preventDefault();
              endShotDrag();
            }}
          ><img src={thumbSrc(imageFor(shot), 480)} alt="" loading="lazy" decoding="async" draggable={false} /><div className="story-tags" onClick={(e) => e.stopPropagation()}><AppleSelect variant="compact" allowClear allowCustom showShortcuts customPlaceholder="自定义…" toneClass={getShotSizeTone(shot.shotSize)} value={shot.shotSize} placeholder="景别" options={buildShotSizeOptions(shot.shotSize)} onChange={(val) => updateShot(shot.id, { shotSize: val })} /><span>{shot.duration || 0}s</span></div><h3>{shot.description || "暂无内容"}</h3><footer><span>镜头 {shot.no}</span><button type="button" draggable={false} title="编辑镜头" onClick={(e) => { e.stopPropagation(); setEditingShot(shot.id); }}><PencilSimple /></button></footer></article>)}</div>
        </section>
      )}

      {tab === "拍摄计划" && (
        <section
          className="flow-page soft-bg plan-flow-page"
          onClick={() => {
            setOpenPlanMenuScene(null);
            setShowPlanAddToMenu(false);
            setShowPlanDisplayMenu(false);
          }}
        >
          <div className="page-toolbar">
            <div>
              <h1>制定拍摄计划 <button className="help-dot" title="拖动列标题可调整拍摄计划顺序，勾选镜头可批量添加至其他场次">?</button></h1>
              <button
                className="yellow-btn"
                onClick={() =>
                  setPlanModalDraft({
                    mode: "create",
                    plan: {
                      id: uid("plan"),
                      scene: "",
                      timeOfDay: "",
                      interior: "",
                      date: project.dueDate || "",
                      time: "",
                      location: "",
                    },
                  })
                }
              >
                <Plus weight="bold" /> 新建拍摄计划
              </button>
            </div>
            <div className="menu-anchor" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className="pill-button"
                onClick={() => setShowPlanDisplayMenu(!showPlanDisplayMenu)}
              >
                <SquaresFour /> 显示设置
              </button>
              {showPlanDisplayMenu && (
                <div className="action-popover plan-display-popover">
                  <button type="button" onClick={() => setPlanShowThumb(!planShowThumb)}>
                    <span>显示画面缩略图</span>
                    <span>{planShowThumb ? <Check weight="bold" /> : ""}</span>
                  </button>
                  <button type="button" onClick={() => setPlanShowDesc(!planShowDesc)}>
                    <span>显示镜头内容</span>
                    <span>{planShowDesc ? <Check weight="bold" /> : ""}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
          <div className="plan-board">
            {sceneGroups.map(([scene, shots]) => {
              const isUnplanned = scene === "未规划镜头";
              const planMeta = project.shootPlans?.find((p) => p.scene === scene);
              const scheduleParts = [
                planMeta?.date,
                planMeta?.time,
                planMeta?.timeOfDay,
                planMeta?.interior,
              ].filter(Boolean);
              const isColDropTarget = Boolean(
                draggingPlanScene && !isUnplanned && dropPlanScene === scene && draggingPlanScene !== scene
              );
              return (
                <article
                  className={`plan-column ${isUnplanned ? "unplanned" : ""} ${
                    dropTargetId === `scene:${scene}` ? "is-drop-target" : ""
                  } ${draggingPlanScene === scene ? "is-col-dragging" : ""} ${
                    isColDropTarget ? "is-col-drop-target" : ""
                  }`}
                  key={scene}
                  data-plan-scene={scene}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    if (dragId && dropTargetId !== `scene:${scene}`) setDropTargetId(`scene:${scene}`);
                  }}
                  onDragLeave={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    if (
                      e.clientX < rect.left ||
                      e.clientX >= rect.right ||
                      e.clientY < rect.top ||
                      e.clientY >= rect.bottom
                    ) {
                      if (dropTargetId === `scene:${scene}`) setDropTargetId("");
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const activeDragId = dragId || e.dataTransfer.getData("text/plain");
                    if (activeDragId) {
                      reorder(undefined, isUnplanned ? "" : scene, undefined, activeDragId);
                    } else {
                      endShotDrag();
                    }
                  }}
                >
                  <header
                    className={!isUnplanned ? "is-draggable-col-header" : ""}
                    onPointerDown={(e) => {
                      if (!isUnplanned) startPlanColumnPointerDrag(scene, e);
                    }}
                    title={!isUnplanned ? "按住可左右拖动调整列顺序" : undefined}
                  >
                    <div className="plan-col-title-row">
                      <div className="plan-col-title-left">
                        {!isUnplanned && <DotsSixVertical className="plan-col-grip" weight="bold" />}
                        <h2>{scene}</h2>
                        <span className="plan-col-count">{shots.length}</span>
                      </div>
                      {!isUnplanned && (
                        <div
                          className="plan-col-actions"
                          onPointerDown={(e) => e.stopPropagation()}
                          onMouseDown={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            title="编辑拍摄计划"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPlanModalDraft({
                                mode: "edit",
                                originalScene: scene,
                                plan: planMeta
                                  ? { ...planMeta }
                                  : {
                                      id: uid("plan"),
                                      scene,
                                      timeOfDay: "",
                                      interior: "",
                                      date: project.dueDate || "",
                                      time: "",
                                      location: "",
                                    },
                              });
                            }}
                          >
                            <PencilSimple />
                          </button>
                          <div className="menu-anchor">
                            <button
                              type="button"
                              title="更多操作"
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenPlanMenuScene(openPlanMenuScene === scene ? null : scene);
                              }}
                            >
                              <DotsThree weight="bold" />
                            </button>
                            {openPlanMenuScene === scene && (
                              <div className="action-popover plan-col-more-menu" onClick={(e) => e.stopPropagation()}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenPlanMenuScene(null);
                                    setPlanModalDraft({
                                      mode: "edit",
                                      originalScene: scene,
                                      plan: planMeta
                                        ? { ...planMeta }
                                        : {
                                            id: uid("plan"),
                                            scene,
                                            timeOfDay: "",
                                            interior: "",
                                            date: project.dueDate || "",
                                            time: "",
                                            location: "",
                                          },
                                    });
                                  }}
                                >
                                  <PencilSimple /> 编辑计划
                                </button>
                                <button
                                  type="button"
                                  className="danger-option"
                                  onClick={() => {
                                    setOpenPlanMenuScene(null);
                                    setConfirmDialog({
                                      title: "删除拍摄计划",
                                      message: `确定删除场次“${scene}”的拍摄计划吗？该场次下的镜头将变为未规划。`,
                                      confirmLabel: "删除计划",
                                      danger: true,
                                      onConfirm: () => {
                                        const nextPlans = (project.shootPlans || []).filter((p) => p.scene !== scene);
                                        const nextShots = project.shots.map((s) =>
                                          s.scene === scene ? { ...s, scene: "" } : s
                                        );
                                        updateProject({ shootPlans: nextPlans, shots: nextShots });
                                        setToast(`已删除拍摄计划“${scene}”`);
                                      },
                                    });
                                  }}
                                >
                                  <Trash /> 删除计划
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                    {!isUnplanned && (
                      <div className="plan-col-meta">
                        {scheduleParts.length > 0 ? (
                          <p className="plan-meta-line">
                            <Clock /> <span>{scheduleParts.join(" ")}</span>
                          </p>
                        ) : (
                          <p className="plan-meta-line is-missing">
                            <Clock /> <span>未指定拍摄时间</span>
                          </p>
                        )}
                        {planMeta?.location && (
                          <p className="plan-meta-line">
                            <MapPin /> <span>{planMeta.location}</span>
                          </p>
                        )}
                      </div>
                    )}
                  </header>
                  <div className="plan-list">
                    {!shots.length && (
                      <div className={`plan-empty-box ${isUnplanned ? "is-unplanned-empty" : ""}`}>
                        <svg className="plan-empty-svg" width="84" height="44" viewBox="0 0 84 44" fill="none" aria-hidden="true">
                          <rect x="4" y="6" width="26" height="32" rx="4" fill="#FFFDF5" stroke="#FDE68A" strokeWidth="1.2" strokeDasharray="3 2" />
                          <rect x="7" y="9" width="20" height="5" rx="2" fill="#FEF3C7" />
                          <path d="M35 22H49M49 22L45 18M49 22L45 26" stroke="#94A3B8" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                          <rect x="54" y="6" width="26" height="32" rx="4" fill="#FFFFFF" stroke="#F1F5F9" strokeWidth="1.2" />
                          <rect x="54" y="6" width="26" height="9" rx="3" fill="#FEF3C7" />
                          <rect x="58" y="19" width="16" height="3" rx="1.5" fill="#F1F5F9" />
                          <rect x="58" y="25" width="12" height="3" rx="1.5" fill="#F1F5F9" />
                        </svg>
                        <span>
                          {isUnplanned ? "已经没有未规划的镜头了" : "你可以将未规划的镜头拖动到此处"}
                        </span>
                      </div>
                    )}
                    {shots.map((shot) => {
                      const isSelected = selectedPlanShotIds.includes(shot.id);
                      return (
                        <div
                          data-shot-id={shot.id}
                          className={`plan-shot ${isSelected ? "is-selected" : ""} ${
                            dragId === shot.id ? "is-dragging" : ""
                          } ${
                            dropTargetId === shot.id
                              ? dropPosition === "before"
                                ? "is-drop-before"
                                : "is-drop-after"
                              : ""
                          }`}
                          key={shot.id}
                          draggable
                          onDragStart={(e) => {
                            e.stopPropagation();
                            startShotDrag(e, shot.id);
                          }}
                          onDragEnd={endShotDrag}
                          onDragOver={(e) => {
                            if (draggingPlanScene) return;
                            e.preventDefault();
                            e.stopPropagation();
                            e.dataTransfer.dropEffect = "move";
                            if (!dragId || dragId === shot.id) return;
                            const rect = e.currentTarget.getBoundingClientRect();
                            const pos: "before" | "after" = e.clientY < rect.top + rect.height / 2 ? "before" : "after";
                            if (dropTargetId !== shot.id) setDropTargetId(shot.id);
                            if (dropPosition !== pos) setDropPosition(pos);
                          }}
                          onDragLeave={(e) => {
                            const rect = e.currentTarget.getBoundingClientRect();
                            if (
                              e.clientX < rect.left ||
                              e.clientX >= rect.right ||
                              e.clientY < rect.top ||
                              e.clientY >= rect.bottom
                            ) {
                              if (dropTargetId === shot.id) {
                                setDropTargetId("");
                                setDropPosition(null);
                              }
                            }
                          }}
                          onDrop={(e) => {
                            if (draggingPlanScene) return;
                            e.preventDefault();
                            e.stopPropagation();
                            const activeDragId = dragId || e.dataTransfer.getData("text/plain");
                            if (activeDragId && activeDragId !== shot.id) {
                              reorder(shot.id, isUnplanned ? "" : scene, dropPosition || "after", activeDragId);
                            } else {
                              endShotDrag();
                            }
                          }}
                        >
                          <button
                            type="button"
                            className={`plan-shot-select ${isSelected ? "is-active" : ""}`}
                            title={isSelected ? "取消选择" : "选择镜头"}
                            onMouseDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation();
                              togglePlanShotSelect(shot.id);
                            }}
                          >
                            <span className={`circle-checkbox ${isSelected ? "checked" : ""}`}>
                              {isSelected && <Check weight="bold" />}
                            </span>
                          </button>
                          {planShowThumb && (
                            <div
                              className="plan-shot-thumb"
                              onClick={() => setEditingShot(shot.id)}
                            >
                              {shot.image ? (
                                <img src={thumbSrc(imageFor(shot), 360)} alt="" loading="lazy" decoding="async" draggable={false} />
                              ) : (
                                <div className="plan-shot-empty-thumb">未添加图片</div>
                              )}
                            </div>
                          )}
                          <div className="plan-shot-info" onClick={() => setEditingShot(shot.id)}>
                            <small>镜头 {shot.no}</small>
                            {planShowDesc && <b>{shot.description || ""}</b>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </div>

          {selectedPlanShotIds.length > 0 && (
            <aside className="plan-floating-dock" onClick={(e) => e.stopPropagation()}>
              <span className="plan-dock-count">已选中{selectedPlanShotIds.length}个项目</span>
              <div className="menu-anchor">
                <button
                  type="button"
                  className={`plan-dock-btn ${showPlanAddToMenu ? "active" : ""}`}
                  onClick={() => setShowPlanAddToMenu(!showPlanAddToMenu)}
                >
                  <PaperPlaneTilt /> 添加至
                </button>
                {showPlanAddToMenu && (
                  <div className="plan-add-to-popover">
                    <button type="button" onClick={() => moveSelectedPlanShots("")}>
                      未规划的场景
                    </button>
                    {sceneGroups
                      .map(([s]) => s)
                      .filter((s) => s !== "未规划镜头")
                      .map((targetScene) => (
                        <button
                          key={targetScene}
                          type="button"
                          onClick={() => moveSelectedPlanShots(targetScene)}
                        >
                          场次 {targetScene}
                        </button>
                      ))}
                  </div>
                )}
              </div>
              <button
                type="button"
                className="plan-dock-btn"
                onClick={() => {
                  setSelectedPlanShotIds([]);
                  setShowPlanAddToMenu(false);
                }}
              >
                <Prohibit /> 取消选择
              </button>
            </aside>
          )}
        </section>
      )}

      {tab === "拍摄通告" && (
        <section className="flow-page soft-bg notice-page">
          <div className="page-toolbar">
            <div>
              <h1>发布拍摄通告 <button className="help-dot" title="创建并管理每日拍摄通告，支持关联拍摄计划并在导出时自动附带分镜表">?</button></h1>
            </div>
          </div>
          <div className="notice-page-body">
            <button className="create-notice" onClick={createNoticeDraft}>
              <span><Plus weight="bold" /></span>
              <div>
                <b>创建拍摄通告</b>
                <small>关联今日拍摄场次、通告时间与人员安排</small>
              </div>
            </button>
            <h2 className="notice-section">待执行 <span>{(project.notices || []).filter((n) => n.status === "待执行").length}</span></h2>
            <div className="notice-grid">
              {(project.notices || []).filter((n) => n.status === "待执行").map((notice) => {
                const selectedScenes = (notice.planSchedules || []).map((ps) => ps.scene).filter(Boolean);
                const d = notice.date ? new Date(notice.date) : null;
                return (
                  <article className="notice-summary" key={notice.id}>
                    <span className="today-tag">{notice.firstRoll ? `${notice.firstRoll} 开拍` : "待执行"}</span>
                    <h2>{notice.title}</h2>
                    <div className="notice-summary-meta">
                      {d && !Number.isNaN(d.getTime()) ? (
                        <strong>{d.getFullYear()}年{d.getMonth() + 1}月{d.getDate()}日</strong>
                      ) : (
                        <strong>{notice.date || "未设日期"}</strong>
                      )}
                      {notice.location && <small><MapPin /> {notice.location}</small>}
                    </div>
                    {selectedScenes.length > 0 && (
                      <div className="notice-scene-tags">
                        {selectedScenes.slice(0, 5).map((sc) => <span key={sc}>{sc}</span>)}
                        {selectedScenes.length > 5 && <span>+{selectedScenes.length - 5}</span>}
                      </div>
                    )}
                    <footer>
                      <button type="button" onClick={() => { setNoticeDraft({ ...notice }); setNoticeStep(1); }}>
                        <PencilSimple /> 编辑
                      </button>
                      <button type="button" onClick={() => { setScreen("export"); setExportType("拍摄通告"); syncRouteState("export", project?.id, "拍摄通告", "push"); }}>
                        <Export /> 导出
                      </button>
                      <button
                        type="button"
                        className="danger"
                        onClick={() => {
                          setConfirmDialog({
                            title: "删除拍摄通告",
                            message: `确定删除拍摄通告“${notice.title || "未命名通告"}”吗？`,
                            confirmLabel: "删除通告",
                            danger: true,
                            onConfirm: () => {
                              updateProject({ notices: (project.notices || []).filter((n) => n.id !== notice.id) });
                              setToast("已删除拍摄通告");
                            },
                          });
                        }}
                      >
                        <Trash /> 删除
                      </button>
                    </footer>
                  </article>
                );
              })}
            </div>
            {(project.notices || []).some((n) => n.status === "已过期") && (
              <h2 className="notice-section">已过期 <span>{(project.notices || []).filter((n) => n.status === "已过期").length}</span></h2>
            )}
          </div>
        </section>
      )}

      {noticeDraft && <div className="notice-editor">
        <header><button onClick={() => setNoticeDraft(null)}><ArrowLeft /></button><h2>编辑拍摄通告</h2></header>
        <div className="notice-steps">
          {[
            { step: 1, label: "创建通告" },
            { step: 2, label: "完善通告" },
            { step: 3, label: "计划与日程" },
          ].map((item, idx) => {
            const isDone = noticeStep > item.step;
            const isActive = noticeStep === item.step;
            return (
              <div key={item.step} className="notice-step-item-wrap">
                {idx > 0 && <span className="notice-step-connector" />}
                <button
                  type="button"
                  className={`notice-step-btn ${isActive ? "active" : ""} ${isDone ? "done" : ""}`}
                  onClick={() => setNoticeStep(item.step)}
                >
                  <b>{isDone ? <Check weight="bold" /> : item.step}</b>
                  <span>{item.label}</span>
                </button>
              </div>
            );
          })}
        </div>
        <div className={`notice-form ${noticeStep === 3 ? "is-wide" : ""}`}>
          {noticeStep === 1 && (
            <>
              <aside>
                <h3>基本信息</h3>
                <p>建议单天的拍摄计划至少出具一张拍摄通告，填写日期、第一镜时间与拍摄地点</p>
              </aside>
              <section className="notice-step1-fields">
                <label><i>*</i> 通告标题<input value={noticeDraft.title} onChange={(e) => setNoticeDraft({ ...noticeDraft, title: e.target.value })} placeholder="输入拍摄通告名称" /></label>
                <div className="notice-form-2col">
                  <div className="form-field-wrap">
                    <span className="form-field-label"><i>*</i> 拍摄日期</span>
                    <AppleDatePicker
                      value={noticeDraft.date}
                      placeholder="请选择拍摄日期"
                      onChange={(val) => setNoticeDraft({ ...noticeDraft, date: val })}
                    />
                  </div>
                  <div className="form-field-wrap">
                    <span className="form-field-label">第一镜时间</span>
                    <AppleTimePicker
                      value={noticeDraft.firstRoll}
                      placeholder="请选择时间"
                      onChange={(val) => setNoticeDraft({ ...noticeDraft, firstRoll: val })}
                    />
                  </div>
                </div>
                <div className="notice-form-2col">
                  <label>拍摄地点<input value={noticeDraft.location} onChange={(e) => setNoticeDraft({ ...noticeDraft, location: e.target.value })} placeholder="输入拍摄地点" /></label>
                  <label>天气<input value={noticeDraft.weather} onChange={(e) => setNoticeDraft({ ...noticeDraft, weather: e.target.value })} placeholder="输入天气信息" /></label>
                </div>
                <label>备注<textarea value={noticeDraft.note} onChange={(e) => setNoticeDraft({ ...noticeDraft, note: e.target.value })} placeholder="填写拍摄注意事项或集合说明（选填）" /></label>
              </section>
            </>
          )}
          {noticeStep === 2 && (
            <>
              <aside>
                <h3>人员与分组</h3>
                <p>填写剧组人员、分组到场及演员通告</p>
              </aside>
              <section className="people-form">
                <h4 className="notice-subhead">剧组联系人</h4>
                {noticeDraft.people.map((person, index) => (
                  <div key={`${person.role}-${index}`}>
                    <AppleSelect
                      variant="field"
                      value={person.role}
                      options={[
                        { value: "导演 Director", label: "导演 Director" },
                        { value: "摄影 DOP", label: "摄影 DOP" },
                        { value: "制片 Producer", label: "制片 Producer" },
                        { value: "联系人 Contact", label: "联系人 Contact" },
                        { value: "灯光 Gaffer", label: "灯光 Gaffer" },
                      ]}
                      onChange={(val) => setNoticeDraft({ ...noticeDraft, people: noticeDraft.people.map((p, i) => i === index ? { ...p, role: val } : p) })}
                    />
                    <input value={person.name} onChange={(e) => setNoticeDraft({ ...noticeDraft, people: noticeDraft.people.map((p, i) => i === index ? { ...p, name: e.target.value } : p) })} placeholder="请输入姓名和电话" />
                    <button type="button" onClick={() => setNoticeDraft({ ...noticeDraft, people: noticeDraft.people.filter((_, i) => i !== index) })}><Trash /></button>
                  </div>
                ))}
                <button className="add-person" onClick={() => setNoticeDraft({ ...noticeDraft, people: [...noticeDraft.people, { role: "联系人 Contact", name: "" }] })}><UserPlus /> 添加人员</button>

                <h4 className="notice-subhead" style={{ marginTop: 22 }}>分组通告 Crew Call</h4>
                {(noticeDraft.crewCalls || []).map((item, idx) => (
                  <div key={idx} className="notice-call-row">
                    <input value={item.name} placeholder="工作组（如摄影组）" onChange={(e) => {
                      const next = [...(noticeDraft.crewCalls || [])];
                      next[idx] = { ...item, name: e.target.value };
                      setNoticeDraft({ ...noticeDraft, crewCalls: next });
                    }} />
                    <AppleTimePicker
                      variant="field"
                      value={item.callTime}
                      placeholder="集合时间"
                      onChange={(val) => {
                        const next = [...(noticeDraft.crewCalls || [])];
                        next[idx] = { ...item, callTime: val };
                        setNoticeDraft({ ...noticeDraft, crewCalls: next });
                      }}
                    />
                    <input value={item.location} placeholder="集合地点" onChange={(e) => {
                      const next = [...(noticeDraft.crewCalls || [])];
                      next[idx] = { ...item, location: e.target.value };
                      setNoticeDraft({ ...noticeDraft, crewCalls: next });
                    }} />
                    <button type="button" onClick={() => setNoticeDraft({ ...noticeDraft, crewCalls: (noticeDraft.crewCalls || []).filter((_, i) => i !== idx) })}><Trash /></button>
                  </div>
                ))}
                <button className="add-person" onClick={() => setNoticeDraft({ ...noticeDraft, crewCalls: [...(noticeDraft.crewCalls || []), { name: "", callTime: noticeDraft.firstRoll || "09:30", location: "" }] })}><Plus /> 添加工作组</button>

                <h4 className="notice-subhead" style={{ marginTop: 22 }}>演员通告 Actor Call</h4>
                {(noticeDraft.actorCalls || []).map((item, idx) => (
                  <div key={idx} className="notice-call-row">
                    <input value={item.name} placeholder="演员/模特" onChange={(e) => {
                      const next = [...(noticeDraft.actorCalls || [])];
                      next[idx] = { ...item, name: e.target.value };
                      setNoticeDraft({ ...noticeDraft, actorCalls: next });
                    }} />
                    <AppleTimePicker
                      variant="field"
                      value={item.callTime}
                      placeholder="集合时间"
                      onChange={(val) => {
                        const next = [...(noticeDraft.actorCalls || [])];
                        next[idx] = { ...item, callTime: val };
                        setNoticeDraft({ ...noticeDraft, actorCalls: next });
                      }}
                    />
                    <input value={item.location} placeholder="集合地点" onChange={(e) => {
                      const next = [...(noticeDraft.actorCalls || [])];
                      next[idx] = { ...item, location: e.target.value };
                      setNoticeDraft({ ...noticeDraft, actorCalls: next });
                    }} />
                    <button type="button" onClick={() => setNoticeDraft({ ...noticeDraft, actorCalls: (noticeDraft.actorCalls || []).filter((_, i) => i !== idx) })}><Trash /></button>
                  </div>
                ))}
                <button className="add-person" onClick={() => setNoticeDraft({ ...noticeDraft, actorCalls: [...(noticeDraft.actorCalls || []), { name: "", callTime: "09:00", location: "" }] })}><Plus /> 添加演员</button>
              </section>
            </>
          )}
          {noticeStep === 3 && (() => {
            const availableScenes = sceneGroups.map(([s]) => s).filter((s) => s !== "未规划镜头");
            const planSchedules = noticeDraft.planSchedules || [];
            const otherSchedules = noticeDraft.otherSchedules || [];
            return (
              <>
                <aside>
                  <h3>通告拍摄计划</h3>
                  <p>选择今日要执行的拍摄计划，导出时将在通告后自动附上对应场次的分镜表</p>
                </aside>
                <section className="notice-schedule-editor">
                  <div className="notice-sch-block">
                    <div className="notice-sch-head">
                      <span>拍摄计划</span>
                      <button
                        type="button"
                        className="notice-add-icon-btn"
                        title="添加拍摄计划场次"
                        onClick={() => {
                          const used = new Set(planSchedules.map((p) => p.scene));
                          const nextScene = availableScenes.find((s) => !used.has(s)) || availableScenes[0] || "";
                          const meta = project?.shootPlans?.find((p) => p.scene === nextScene);
                          setNoticeDraft({
                            ...noticeDraft,
                            planSchedules: [
                              ...planSchedules,
                              {
                                id: uid("ps"),
                                scene: nextScene,
                                timeOfDay: meta?.timeOfDay || "白天",
                                interior: meta?.interior || "外景",
                                startTime: meta?.time || "10:00",
                                endTime: "",
                                note: "",
                              },
                            ],
                          });
                        }}
                      >
                        <Plus weight="bold" />
                      </button>
                    </div>
                    <div className="notice-sch-cols-label">
                      <span>场次</span><span>日/夜</span><span>内/外景</span><span>开始时间</span><span>结束时间</span><span>备注</span><span />
                    </div>
                    {!planSchedules.length && (
                      <div className="notice-sch-empty">点击上方 + 选择要执行的拍摄计划场次</div>
                    )}
                    {planSchedules.map((ps, idx) => {
                      const sceneOptions = Array.from(new Set([...availableScenes, ps.scene].filter(Boolean)));
                      return (
                        <div className="notice-sch-row" key={ps.id}>
                          <AppleSelect
                            variant="compact"
                            allowClear
                            value={ps.scene}
                            placeholder="请选择场景"
                            emptyText="暂无场次"
                            options={sceneOptions.map((s) => ({ value: s, label: s }))}
                            onChange={(picked) => {
                              const meta = project?.shootPlans?.find((p) => p.scene === picked);
                              const next = [...planSchedules];
                              next[idx] = {
                                ...ps,
                                scene: picked,
                                timeOfDay: meta?.timeOfDay || ps.timeOfDay,
                                interior: meta?.interior || ps.interior,
                                startTime: meta?.time || ps.startTime,
                              };
                              setNoticeDraft({ ...noticeDraft, planSchedules: next });
                            }}
                          />
                          <AppleSelect
                            variant="compact"
                            value={ps.timeOfDay}
                            options={["白天", "夜晚", "日出", "清晨", "中午", "下午", "傍晚", "黄昏", "日", "夜", "晨", "昏", "全天"]
                              .filter((v) => v === ps.timeOfDay || !["日", "夜", "晨", "昏", "全天"].includes(v))
                              .filter((v, i, arr) => arr.indexOf(v) === i)
                              .map((v) => ({ value: v, label: v }))}
                            onChange={(val) => {
                              const next = [...planSchedules];
                              next[idx] = { ...ps, timeOfDay: val };
                              setNoticeDraft({ ...noticeDraft, planSchedules: next });
                            }}
                          />
                          <AppleSelect
                            variant="compact"
                            value={ps.interior}
                            options={["内景", "外景", "内外景", "棚景"]
                              .filter((v) => v === ps.interior || !["内外景", "棚景"].includes(v))
                              .map((v) => ({ value: v, label: v }))}
                            onChange={(val) => {
                              const next = [...planSchedules];
                              next[idx] = { ...ps, interior: val };
                              setNoticeDraft({ ...noticeDraft, planSchedules: next });
                            }}
                          />
                          <AppleTimePicker
                            variant="compact"
                            value={ps.startTime}
                            placeholder="开始"
                            onChange={(val) => {
                              const next = [...planSchedules];
                              next[idx] = { ...ps, startTime: val };
                              setNoticeDraft({ ...noticeDraft, planSchedules: next });
                            }}
                          />
                          <AppleTimePicker
                            variant="compact"
                            value={ps.endTime}
                            placeholder="结束"
                            onChange={(val) => {
                              const next = [...planSchedules];
                              next[idx] = { ...ps, endTime: val };
                              setNoticeDraft({ ...noticeDraft, planSchedules: next });
                            }}
                          />
                          <input
                            value={ps.note}
                            placeholder="请输入"
                            onChange={(e) => {
                              const next = [...planSchedules];
                              next[idx] = { ...ps, note: e.target.value };
                              setNoticeDraft({ ...noticeDraft, planSchedules: next });
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => setNoticeDraft({ ...noticeDraft, planSchedules: planSchedules.filter((_, i) => i !== idx) })}
                          >
                            <Trash />
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <div className="notice-sch-block" style={{ marginTop: 26 }}>
                    <div className="notice-sch-head">
                      <div>
                        <span>其他日程</span>
                        <small>用于记录吃饭、开机仪式等非拍摄任务的日程</small>
                      </div>
                      <button
                        type="button"
                        className="notice-add-icon-btn"
                        title="添加其他日程"
                        onClick={() =>
                          setNoticeDraft({
                            ...noticeDraft,
                            otherSchedules: [...otherSchedules, { id: uid("os"), title: "", startTime: "12:00", endTime: "13:00", note: "" }],
                          })
                        }
                      >
                        <Plus weight="bold" />
                      </button>
                    </div>
                    <div className="notice-sch-cols-label is-other">
                      <span>日程</span><span>开始时间</span><span>结束时间</span><span>备注</span><span />
                    </div>
                    {otherSchedules.map((os, idx) => (
                      <div className="notice-sch-row is-other" key={os.id}>
                        <input
                          value={os.title}
                          placeholder="如：午餐、开机仪式"
                          onChange={(e) => {
                            const next = [...otherSchedules];
                            next[idx] = { ...os, title: e.target.value };
                            setNoticeDraft({ ...noticeDraft, otherSchedules: next });
                          }}
                        />
                        <AppleTimePicker
                          variant="compact"
                          value={os.startTime}
                          placeholder="开始"
                          onChange={(val) => {
                            const next = [...otherSchedules];
                            next[idx] = { ...os, startTime: val };
                            setNoticeDraft({ ...noticeDraft, otherSchedules: next });
                          }}
                        />
                        <AppleTimePicker
                          variant="compact"
                          value={os.endTime}
                          placeholder="结束"
                          onChange={(val) => {
                            const next = [...otherSchedules];
                            next[idx] = { ...os, endTime: val };
                            setNoticeDraft({ ...noticeDraft, otherSchedules: next });
                          }}
                        />
                        <input
                          value={os.note}
                          placeholder="请输入"
                          onChange={(e) => {
                            const next = [...otherSchedules];
                            next[idx] = { ...os, note: e.target.value };
                            setNoticeDraft({ ...noticeDraft, otherSchedules: next });
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => setNoticeDraft({ ...noticeDraft, otherSchedules: otherSchedules.filter((_, i) => i !== idx) })}
                        >
                          <Trash />
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              </>
            );
          })()}
        </div>
        <footer><button className="pill-button" disabled={noticeStep === 1} onClick={() => setNoticeStep(Math.max(1, noticeStep - 1))}>上一步</button><button className="pill-button" onClick={() => saveNotice(true)}>存储并退出</button><button className="pill-button" onClick={() => { saveNotice(true); setScreen("export"); setExportType("拍摄通告"); syncRouteState("export", project?.id, "拍摄通告", "push"); }}>预览和导出</button>{noticeStep < 3 ? <button className="yellow-btn" onClick={() => setNoticeStep(noticeStep + 1)}>下一步</button> : <button className="yellow-btn" onClick={() => saveNotice(true)}>完成</button>}</footer>
      </div>}

      {fullscreenImage && (() => {
        const fsShot = project.shots.find((s) => s.id === fullscreenImage.shotId);
        const fsImages = fsShot ? getShotImages(fsShot) : [];
        const rawFsSrc = fsImages[fullscreenImage.index] || fsImages[0];
        const fsSrc = stripMediaQuery(rawFsSrc);
        if (!fsShot || !fsSrc) return null;
        const totalNavImages = project.shots.reduce((sum, s) => sum + getShotImages(s).length, 0);
        return (
          <div className="modal-overlay fullscreen-img-overlay" onClick={() => setFullscreenImage(null)}>
            <div className="fullscreen-img-dialog" onClick={(e) => e.stopPropagation()}>
              <div className="fullscreen-img-topbar">
                <span>镜头 {fsShot.no}{fsImages.length > 1 ? ` · 第 ${fullscreenImage.index + 1}/${fsImages.length} 张` : ""}{fsShot.description ? ` — ${fsShot.description}` : ""}</span>
                <div className="fullscreen-img-actions">
                  {totalNavImages > 1 && <span className="fullscreen-key-hint">← / → 切换</span>}
                  <button
                    type="button"
                    title="下载原图"
                    onClick={async () => {
                      const extMatch = fsSrc.match(/^data:image\/([a-zA-Z0-9+.-]+);/);
                      const urlExtMatch = !extMatch ? fsSrc.split("?")[0].match(/\.([a-zA-Z0-9]+)$/) : null;
                      const rawExt = (extMatch?.[1] || urlExtMatch?.[1] || "jpg").toLowerCase();
                      const ext = rawExt === "jpeg" ? "jpg" : rawExt.replace("+xml", "");
                      const fileName = `${project.name || "storyboard"}-镜头${fsShot.no}${fsImages.length > 1 ? `-${fullscreenImage.index + 1}` : ""}.${ext}`;
                      try {
                        const res = await fetch(fsSrc);
                        const blob = await res.blob();
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = fileName;
                        document.body.appendChild(a);
                        a.click();
                        a.remove();
                        URL.revokeObjectURL(url);
                        setToast(`已开始下载 ${fileName}`);
                      } catch {
                        const a = document.createElement("a");
                        a.href = fsSrc;
                        a.download = fileName;
                        a.target = "_blank";
                        a.rel = "noopener noreferrer";
                        document.body.appendChild(a);
                        a.click();
                        a.remove();
                      }
                    }}
                  >
                    <DownloadSimple weight="bold" />
                  </button>
                  <button type="button" onClick={() => { setFsZoomed(false); setFsDrag({ x: 0, y: 0, active: false }); setFullscreenImage(null); }} title="关闭全屏"><X weight="bold" /></button>
                </div>
              </div>
              <div
                className="fullscreen-img-stage"
                onTouchStart={(e) => {
                  if (e.touches.length !== 1) return;
                  const t = e.touches[0];
                  fsTouchRef.current.x = t.clientX;
                  fsTouchRef.current.y = t.clientY;
                  fsTouchRef.current.t = Date.now();
                  fsTouchRef.current.moved = false;
                }}
                onTouchMove={(e) => {
                  if (e.touches.length !== 1 || fsZoomed) return;
                  const t = e.touches[0];
                  const dx = t.clientX - fsTouchRef.current.x;
                  const dy = t.clientY - fsTouchRef.current.y;
                  if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
                    fsTouchRef.current.moved = true;
                  }
                  if (Math.abs(dx) > Math.abs(dy) * 1.15 && totalNavImages > 1) {
                    setFsDrag({ x: dx * 0.6, y: 0, active: true });
                  } else if (dy > 0 && Math.abs(dy) > Math.abs(dx) * 1.2) {
                    setFsDrag({ x: 0, y: dy * 0.65, active: true });
                  }
                }}
                onTouchEnd={(e) => {
                  const ref = fsTouchRef.current;
                  const touch = e.changedTouches[0];
                  if (!touch) {
                    setFsDrag({ x: 0, y: 0, active: false });
                    return;
                  }
                  const dx = touch.clientX - ref.x;
                  const dy = touch.clientY - ref.y;
                  // Double-tap toggles 1x <-> 1.8x zoom
                  if (!ref.moved) {
                    const now = Date.now();
                    if (now - ref.lastTap < 280) {
                      setFsZoomed((z) => !z);
                      ref.lastTap = 0;
                    } else {
                      ref.lastTap = now;
                    }
                    setFsDrag({ x: 0, y: 0, active: false });
                    return;
                  }
                  if (!fsZoomed) {
                    if (Math.abs(dx) >= 52 && Math.abs(dx) > Math.abs(dy) * 1.35 && totalNavImages > 1) {
                      stepFullscreenImage(dx < 0 ? 1 : -1);
                      return;
                    }
                    if (dy >= 80 && dy > Math.abs(dx) * 1.45) {
                      setFsZoomed(false);
                      setFsDrag({ x: 0, y: 0, active: false });
                      setFullscreenImage(null);
                      return;
                    }
                  }
                  setFsDrag({ x: 0, y: 0, active: false });
                }}
                onDoubleClick={() => setFsZoomed((z) => !z)}
              >
                {totalNavImages > 1 && (
                  <button
                    type="button"
                    className="fullscreen-nav-btn prev"
                    title="上一张 (←)"
                    onClick={() => stepFullscreenImage(-1)}
                  >
                    ‹
                  </button>
                )}
                <img
                  src={fsSrc}
                  alt={`镜头 ${fsShot.no}`}
                  className={fsZoomed ? "is-zoomed" : ""}
                  style={{
                    transform: fsZoomed
                      ? "scale(1.8)"
                      : `translate3d(${fsDrag.x}px, ${fsDrag.y}px, 0)`,
                    transition: fsDrag.active
                      ? "none"
                      : "transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)",
                  }}
                />
                {totalNavImages > 1 && (
                  <button
                    type="button"
                    className="fullscreen-nav-btn next"
                    title="下一张 (→)"
                    onClick={() => stepFullscreenImage(1)}
                  >
                    ›
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {editingShot && <div className="modal-overlay" onClick={() => setEditingShot(null)}><section className="edit-modal storyboard-edit" onClick={(e) => e.stopPropagation()}>{(() => { const shot = project.shots.find((s) => s.id === editingShot); if (!shot) return null; return <><header><div><h2>故事板编辑</h2><small>镜头 {shot.no}</small></div><button onClick={() => setEditingShot(null)}><X /></button></header>
        <label>画面<div
          className={`modal-images ${selectedImageId === shot.id ? "paste-target" : ""}`}
          onMouseEnter={() => setHoveredImageId(shot.id)}
          onMouseLeave={() => setHoveredImageId(null)}
          onClick={() => setSelectedImageId(shot.id)}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => dropImage(e, shot.id)}
        ><img src={thumbSrc(imageFor(shot), 480)} alt="" decoding="async" /><label className="add-image"><Plus /><input type="file" accept="image/*" onChange={(e) => uploadImage(e, shot.id)} /></label><span className="modal-paste-hint">拖入或 Ctrl+V 粘贴图片</span></div></label>
        <div className="form-grid">
          <div className="modal-shotsize-field">
            <span>景别</span>
            <div className="shot-size-chips">
              {buildShotSizeOptions(shot.shotSize).map((opt) => {
                const isSelected = shot.shotSize === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    className={`shot-size-chip is-${opt.tone || "custom"} ${isSelected ? "active" : ""}`}
                    onClick={() => updateShot(shot.id, { shotSize: isSelected ? "" : opt.value })}
                    title={isSelected ? "再次点击清空景别" : `设为 ${opt.label}`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              className="shot-size-custom-input"
              value={shot.shotSize || ""}
              placeholder="或直接输入自定义景别（如：空镜 / 航拍）"
              maxLength={12}
              onChange={(e) => updateShot(shot.id, { shotSize: e.target.value })}
            />
          </div>
          <div className="modal-duration-field">
            <span>时长（秒）</span>
            <div className="duration-modal-row">
              <button
                type="button"
                className="duration-modal-step"
                onClick={() => updateShot(shot.id, { duration: Math.max(0, Math.round(((Number(shot.duration) || 0) - 1) * 10) / 10) })}
              >
                −
              </button>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={shot.duration || ""}
                placeholder="0"
                onFocus={(e) => e.currentTarget.select()}
                onWheel={(e) => e.currentTarget.blur()}
                onChange={(e) => {
                  const raw = e.target.value;
                  if (raw === "") { updateShot(shot.id, { duration: 0 }); return; }
                  const parsed = parseFloat(raw);
                  if (!Number.isNaN(parsed)) updateShot(shot.id, { duration: Math.max(0, parsed) });
                }}
              />
              <button
                type="button"
                className="duration-modal-step"
                onClick={() => updateShot(shot.id, { duration: Math.round(((Number(shot.duration) || 0) + 1) * 10) / 10 })}
              >
                +
              </button>
            </div>
            <div className="duration-presets">
              {[1, 2, 3, 5, 8].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  className={Number(shot.duration) === sec ? "active" : ""}
                  onClick={() => updateShot(shot.id, { duration: sec })}
                >
                  {sec}s
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="modal-shotsize-field modal-movement-field">
          <div className="modal-field-head">
            <span>运镜</span>
            {isCustomMovementList && (
              <button type="button" className="modal-field-reset" onClick={resetMovementOptions}>
                恢复默认
              </button>
            )}
          </div>
          <div className="shot-size-chips">
            {buildMovementOptions(movementPresets, getShotMovement(shot)).map((opt) => {
              const curMv = getShotMovement(shot);
              const isSelected = curMv === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  className={`shot-size-chip is-${opt.tone || "custom"} ${isSelected ? "active" : ""}`}
                  onClick={() => setShotMovement(shot.id, isSelected ? "" : opt.value, "movement", false)}
                  title={isSelected ? "再次点击清空运镜" : `设为 ${opt.label}`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <input
            type="text"
            className="shot-size-custom-input"
            value={getShotMovement(shot)}
            placeholder="或直接输入自定义运镜（按回车可加入常用选项）"
            maxLength={16}
            onChange={(e) => setShotMovement(shot.id, e.target.value, "movement", false)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                const trimmed = e.currentTarget.value.trim();
                if (trimmed) setShotMovement(shot.id, trimmed, "movement", true);
              }
            }}
          />
        </div>
        <div className="form-grid"><label>卖点<input value={shot.sellingPoint || shot.customFields?.["卖点"] || ""} onChange={(e) => updateShot(shot.id, { sellingPoint: e.target.value, customFields: { ...(shot.customFields || {}), 卖点: e.target.value } })} placeholder="输入卖点（如：外观展示）" /></label><label>道具<input value={shot.props || shot.customFields?.["道具"] || ""} onChange={(e) => updateShot(shot.id, { props: e.target.value, customFields: { ...(shot.customFields || {}), 道具: e.target.value } })} placeholder="输入道具（如：橙色表带手表）" /></label></div>
        <label>内容<textarea value={shot.description} onChange={(e) => updateShot(shot.id, { description: e.target.value })} /></label><label>声音<input value={shot.dialogue} onChange={(e) => updateShot(shot.id, { dialogue: e.target.value })} placeholder="输入对白、旁白或环境声" /></label>
        <div className="modal-actions"><button className="yellow-btn" onClick={() => setEditingShot(null)}>确认</button><button className="pill-button" onClick={() => setEditingShot(null)}>取消</button></div></>; })()}</section></div>}
      {showColumnModal && (
        <div className="modal-overlay" onClick={() => setShowColumnModal(false)}>
          <section className="edit-modal column-settings-modal" onClick={(e) => e.stopPropagation()}>
            <header className="column-modal-header">
              <div>
                <h2>列设置与排版</h2>
                <small>自定义表格展示的列、调整排列顺序及列宽</small>
              </div>
              <button className="modal-close-btn" onClick={() => setShowColumnModal(false)}>
                <X weight="bold" />
              </button>
            </header>

            <div className="column-presets-bar">
              <span>一键预设：</span>
              <button
                type="button"
                className="preset-btn"
                onClick={() => {
                  commitColumns(standard7Columns.map((c) => ({ ...c })));
                  setToast("已应用【标准7列 (Armor 35 Pro)】");
                }}
              >
                标准7列 (Armor 35 Pro)
              </button>
              <button
                type="button"
                className="preset-btn"
                onClick={() => {
                  commitColumns(movie8Columns.map((c) => ({ ...c })));
                  setToast("已应用【影视全能8列 (含道具)】");
                }}
              >
                影视全能8列 (含道具)
              </button>
              <button
                type="button"
                className="preset-btn"
                onClick={() => {
                  commitColumns(minimal4Columns.map((c) => ({ ...c })));
                  setToast("已应用【极简4列】");
                }}
              >
                极简4列
              </button>
              {(workspace.columnTemplates || []).map((tmpl) => (
                <div key={tmpl.id} className="custom-preset-chip">
                  <button
                    type="button"
                    className="preset-btn"
                    onClick={() => {
                      applyColumnTemplate(tmpl.id);
                      setToast(`已套用模板 “${tmpl.name}”`);
                    }}
                  >
                    ⭐ {tmpl.name}
                  </button>
                  <button
                    type="button"
                    className="chip-del-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteTemplate(tmpl.id, tmpl.name);
                    }}
                    title="删除此模板"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>

            <div className="column-settings-list">
              <div className="column-list-header">
                <span>显示</span>
                <span>列名称</span>
                <span>列宽调节</span>
                <span>顺序 / 操作</span>
              </div>
              {columnSettings.map((column, index) => (
                <div className="column-item-row" key={column.key}>
                  <button
                    type="button"
                    className={`col-eye-btn ${column.visible ? "is-visible" : "is-hidden"}`}
                    title={column.visible ? "点击隐藏该列" : "点击显示该列"}
                    onClick={() => updateColumn(column.key, { visible: !column.visible })}
                  >
                    {column.visible ? <Eye weight="bold" /> : <EyeSlash weight="bold" />}
                  </button>
                  <input
                    className="col-title-input"
                    value={column.label}
                    onChange={(e) => updateColumn(column.key, { label: e.target.value })}
                    placeholder="列名称"
                  />
                  <div className="col-width-box">
                    <div className="col-width-stepper">
                      <button
                        type="button"
                        className="col-width-step-btn"
                        disabled={Math.max(getMinColWidth(column), column.width) <= getMinColWidth(column)}
                        onClick={() => {
                          const minW = getMinColWidth(column);
                          const cur = Math.max(minW, column.width);
                          updateColumn(column.key, { width: Math.max(minW, cur - 20) });
                        }}
                        title="减小列宽"
                      >
                        −
                      </button>
                      <input
                        type="number"
                        className="col-width-direct-input"
                        min={getMinColWidth(column)}
                        max={480}
                        step={5}
                        value={Math.max(getMinColWidth(column), column.width)}
                        onChange={(e) => {
                          const n = parseInt(e.target.value, 10);
                          if (!Number.isNaN(n)) {
                            updateColumn(column.key, { width: Math.min(480, Math.max(getMinColWidth(column), n)) });
                          }
                        }}
                      />
                      <span className="col-width-unit">px</span>
                      <button
                        type="button"
                        className="col-width-step-btn"
                        disabled={Math.max(getMinColWidth(column), column.width) >= 480}
                        onClick={() => {
                          const minW = getMinColWidth(column);
                          const cur = Math.max(minW, column.width);
                          updateColumn(column.key, { width: Math.min(480, cur + 20) });
                        }}
                        title="增加列宽"
                      >
                        +
                      </button>
                    </div>
                  </div>
                  <div className="col-reorder-actions">
                    <button
                      type="button"
                      className="reorder-arrow-btn"
                      title="上移此列"
                      disabled={index === 0}
                      onClick={() => moveColumnOrder(index, -1)}
                    >
                      <CaretUp weight="bold" />
                    </button>
                    <button
                      type="button"
                      className="reorder-arrow-btn"
                      title="下移此列"
                      disabled={index === columnSettings.length - 1}
                      onClick={() => moveColumnOrder(index, 1)}
                    >
                      <CaretDown weight="bold" />
                    </button>
                    {column.custom && (
                      <button
                        type="button"
                        className="col-delete-btn"
                        title="删除此列"
                        onClick={() => {
                          setConfirmDialog({
                            title: "删除列",
                            message: `确定删除“${column.label}”列吗？`,
                            confirmLabel: "删除列",
                            danger: true,
                            onConfirm: () => {
                              commitColumns(columnSettings.filter((item) => item.key !== column.key));
                            },
                          });
                        }}
                      >
                        <Trash weight="bold" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="add-col-section">
              <input
                value={newColName}
                onChange={(e) => setNewColName(e.target.value)}
                placeholder="输入新自定义列名称（如：机位、配乐、特效要求）"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddCustomCol();
                  }
                }}
              />
              <button type="button" className="yellow-btn" onClick={handleAddCustomCol}>
                <Plus weight="bold" /> 添加列
              </button>
            </div>

            <div className="column-modal-footer">
              <button
                type="button"
                className="pill-button"
                onClick={() => {
                  commitColumns(standard7Columns.map((c) => ({ ...c })));
                  setToast("已重置为默认列配置");
                }}
              >
                恢复默认
              </button>
              <button
                type="button"
                className="pill-button"
                onClick={saveColumnTemplate}
              >
                保存为模板
              </button>
              <button
                type="button"
                className="yellow-btn"
                style={{ padding: "0 28px" }}
                onClick={() => setShowColumnModal(false)}
              >
                完成
              </button>
            </div>
          </section>
        </div>
      )}
      {editingCol && (
        <div className="modal-overlay" onClick={() => setEditingCol(null)}>
          <section className="edit-modal compact-modal" onClick={(e) => e.stopPropagation()}>
            <header>
              <div>
                <h2>编辑列属性</h2>
                <small>调整列名称、宽度与显隐</small>
              </div>
              <button onClick={() => setEditingCol(null)}><X /></button>
            </header>
            <label>
              列名称
              <input
                value={editingCol.label}
                onChange={(e) => setEditingCol({ ...editingCol, label: e.target.value })}
                placeholder="输入列名称"
                autoFocus
              />
            </label>
            <div className="form-field-wrap">
              <span className="form-field-label">列宽（最窄 {getMinColWidth(editingCol)}px）</span>
              <div className="col-width-preset-bar">
                {[
                  { label: "紧凑", w: getMinColWidth(editingCol) },
                  { label: "标准", w: Math.max(getMinColWidth(editingCol), 160) },
                  { label: "较宽", w: Math.max(getMinColWidth(editingCol), 240) },
                  { label: "超宽", w: Math.max(getMinColWidth(editingCol), 340) },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    className={`col-width-preset-chip ${editingCol.width === preset.w ? "active" : ""}`}
                    onClick={() => setEditingCol({ ...editingCol, width: preset.w })}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <div className="col-width-stepper is-modal">
                <button
                  type="button"
                  className="col-width-step-btn"
                  disabled={Math.max(getMinColWidth(editingCol), editingCol.width) <= getMinColWidth(editingCol)}
                  onClick={() => {
                    const minW = getMinColWidth(editingCol);
                    const cur = Math.max(minW, editingCol.width);
                    setEditingCol({ ...editingCol, width: Math.max(minW, cur - 20) });
                  }}
                >
                  −
                </button>
                <input
                  type="number"
                  className="col-width-direct-input"
                  min={getMinColWidth(editingCol)}
                  max={480}
                  step={5}
                  value={Math.max(getMinColWidth(editingCol), editingCol.width)}
                  onChange={(e) => {
                    const n = parseInt(e.target.value, 10);
                    if (!Number.isNaN(n)) {
                      setEditingCol({ ...editingCol, width: Math.min(480, Math.max(getMinColWidth(editingCol), n)) });
                    }
                  }}
                />
                <span className="col-width-unit">px</span>
                <button
                  type="button"
                  className="col-width-step-btn"
                  disabled={Math.max(getMinColWidth(editingCol), editingCol.width) >= 480}
                  onClick={() => {
                    const minW = getMinColWidth(editingCol);
                    const cur = Math.max(minW, editingCol.width);
                    setEditingCol({ ...editingCol, width: Math.min(480, cur + 20) });
                  }}
                >
                  +
                </button>
              </div>
            </div>
            <div className="modal-actions" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "20px" }}>
              <div>
                {editingCol.custom ? (
                  <button
                    type="button"
                    className="pill-button danger-control"
                    onClick={() => {
                      const colToDelete = editingCol;
                      setConfirmDialog({
                        title: "删除列",
                        message: `确定删除“${colToDelete.label}”列吗？`,
                        confirmLabel: "删除此列",
                        danger: true,
                        onConfirm: () => {
                          commitColumns(columnSettings.filter((c) => c.key !== colToDelete.key));
                          setToast(`已删除列“${colToDelete.label}”`);
                          setEditingCol(null);
                        },
                      });
                    }}
                  >
                    <Trash /> 删除此列
                  </button>
                ) : (
                  <button
                    type="button"
                    className="pill-button"
                    onClick={() => {
                      hideColumn(editingCol.key);
                      setEditingCol(null);
                    }}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginRight: 4 }}>
                      <circle cx="12" cy="12" r="10"/>
                      <line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/>
                    </svg>
                    隐藏此列
                  </button>
                )}
              </div>
              <div style={{ display: "flex", gap: "8px" }}>
                <button type="button" className="pill-button" onClick={() => setEditingCol(null)}>取消</button>
                <button
                  type="button"
                  className="yellow-btn"
                  onClick={() => {
                    commitColumns(columnSettings.map((c) => c.key === editingCol.key ? editingCol : c));
                    setToast(`已更新“${editingCol.label}”列设置`);
                    setEditingCol(null);
                  }}
                >
                  保存修改
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
      {showSaveTemplateModal && (
        <div className="modal-overlay" onClick={() => setShowSaveTemplateModal(false)}>
          <section className="edit-modal compact-modal" onClick={(e) => e.stopPropagation()}>
            <header>
              <div>
                <h2>保存为分镜模板</h2>
                <small>将当前分镜的列名、宽度、顺序保存为预设模板</small>
              </div>
              <button onClick={() => setShowSaveTemplateModal(false)}><X /></button>
            </header>
            <label>
              模板名称
              <input
                value={templateNameInput}
                onChange={(e) => setTemplateNameInput(e.target.value)}
                placeholder="例如：商业短片标准模版、数码评测分镜模版"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    doSaveTemplate();
                  }
                }}
              />
            </label>
            <div className="import-modal-summary">
              <b>包含列：</b> {visibleColumnSettings.map((c) => c.label).join(" · ")}
            </div>
            <div className="modal-actions" style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
              <button type="button" className="pill-button" onClick={() => setShowSaveTemplateModal(false)}>取消</button>
              <button
                type="button"
                className="yellow-btn"
                onClick={doSaveTemplate}
              >
                保存模板
              </button>
            </div>
          </section>
        </div>
      )}
      {renderTemplateModals()}
      {importModalData && (
        <div className="modal-overlay" onClick={() => setImportModalData(null)}>
          <section className="edit-modal import-modal" onClick={(e) => e.stopPropagation()}>
            <header>
              <div>
                <h2>导入分镜表格</h2>
                <small>已解析：“{importModalData.projectName}”（共 {importModalData.shots.length} 个镜头）</small>
              </div>
              <button onClick={() => setImportModalData(null)}><X /></button>
            </header>
            <p style={{ fontSize: "12px", marginBottom: "14px", color: "#64748b" }}>
              当前分镜已有 {project.shots.length} 个镜头，请选择导入方式：
            </p>
            <div className="import-choices">
              <button className="import-choice-btn" onClick={handleAppendImportedShots}>
                <b>追加到当前分镜末尾</b>
                <span>保留现有镜头，将新导入的 {importModalData.shots.length} 个镜头顺延排在后面（自动重新连续编排镜号）</span>
              </button>
              <button className="import-choice-btn" onClick={handleReplaceProjectShots}>
                <b>覆盖当前分镜镜头</b>
                <span>清空当前分镜的镜头，完全替换为导入的 {importModalData.shots.length} 个镜头与列设置</span>
              </button>
              <button className="import-choice-btn" onClick={handleCreateAsNewFromModal}>
                <b>创建为全新独立项目</b>
                <span>
                  {importModalData.items && importModalData.items.length > 1
                    ? `保留当前项目不变，在项目列表中批量新建 ${importModalData.items.length} 个独立项目`
                    : `保留当前项目不变，在项目列表中新建并打开“${importModalData.projectName}”`}
                </span>
              </button>
            </div>
            <div className="modal-actions">
              <button className="pill-button" onClick={() => setImportModalData(null)}>取消</button>
            </div>
          </section>
        </div>
      )}
      {selectedShotIds.length > 0 && (
        <aside className="batch-actions-dock">
          <span className="batch-selected-count">
            已选中{selectedShotIds.length}个项目
          </span>
          <div className="dock-separator" />
          <div
            className="menu-anchor"
            style={{ position: "relative" }}
            onMouseEnter={() => {
              setShowCopyMenu(false);
              setShowCopyTargetList(false);
              setShowMoveMenu(true);
            }}
            onMouseLeave={() => setShowMoveMenu(false)}
          >
            <button
              type="button"
              className={`batch-dock-btn ${showMoveMenu ? "active" : ""}`}
              onClick={(e) => {
                e.stopPropagation();
                setShowCopyMenu(false);
                setShowCopyTargetList(false);
                if (typeof window !== "undefined" && window.matchMedia?.("(hover: hover)").matches) {
                  setShowMoveMenu(true);
                } else {
                  setShowMoveMenu((v) => !v);
                }
              }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                <line x1="4" y1="6" x2="20" y2="6"/>
                <line x1="4" y1="12" x2="20" y2="12"/>
                <line x1="4" y1="18" x2="20" y2="18"/>
                <circle cx="8" cy="6" r="2" fill="currentColor"/>
                <circle cx="16" cy="12" r="2" fill="currentColor"/>
                <circle cx="10" cy="18" r="2" fill="currentColor"/>
              </svg>
              移动镜头
            </button>
            {showMoveMenu && (
              <div className="action-popover move-shot-popover" onClick={(e) => e.stopPropagation()}>
                <button type="button" onClick={() => moveSelectedShots("front")}>
                  移至最前
                </button>
                <div className="popover-divider" />
                <button
                  type="button"
                  onClick={() => {
                    setShowMoveMenu(false);
                    setMoveTargetPosition("1");
                    setShowMovePositionModal(true);
                  }}
                >
                  输入位置
                </button>
                <div className="popover-divider" />
                <button type="button" onClick={() => moveSelectedShots("end")}>
                  移至最后
                </button>
              </div>
            )}
          </div>
          <div
            className="menu-anchor"
            style={{ position: "relative" }}
            onMouseEnter={() => {
              setShowMoveMenu(false);
              setShowCopyMenu(true);
            }}
            onMouseLeave={() => {
              setShowCopyMenu(false);
              setShowCopyTargetList(false);
            }}
          >
            <button
              type="button"
              className={`batch-dock-btn ${showCopyMenu ? "active" : ""}`}
              onClick={(e) => {
                e.stopPropagation();
                setShowMoveMenu(false);
                if (typeof window !== "undefined" && window.matchMedia?.("(hover: hover)").matches) {
                  setShowCopyMenu(true);
                } else {
                  setShowCopyMenu((prev) => {
                    const next = !prev;
                    if (!next) setShowCopyTargetList(false);
                    return next;
                  });
                }
              }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                <rect x="8" y="8" width="13" height="13" rx="2" ry="2"/>
                <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>
              </svg>
              复制镜头
            </button>
            {showCopyMenu && (
              <div className="action-popover move-shot-popover copy-shot-popover" onClick={(e) => e.stopPropagation()}>
                <button type="button" onClick={duplicateSelectedShots}>
                  复制到当前项目
                </button>
                <div className="popover-divider" />
                <button
                  type="button"
                  className={`copy-other-btn ${showCopyTargetList ? "active" : ""}`}
                  onMouseEnter={() => setShowCopyTargetList(true)}
                  onClick={() => setShowCopyTargetList((v) => !v)}
                >
                  <span>复制到其他项目</span>
                  <CaretRight size={13} weight="bold" />
                </button>
                {showCopyTargetList && (
                  <div className="copy-project-submenu">
                    {workspace.projects.filter((p) => p.id !== project.id).length > 0 ? (
                      workspace.projects
                        .filter((p) => p.id !== project.id)
                        .map((target) => (
                          <button
                            key={target.id}
                            type="button"
                            onClick={() => copySelectedShotsToProject(target.id)}
                            title={target.name}
                          >
                            <span className="copy-target-name">{target.name}</span>
                            <small>{target.shots.length} 镜</small>
                          </button>
                        ))
                    ) : (
                      <div className="copy-target-empty">暂无其他项目</div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            className="batch-dock-btn"
            onClick={() => setShowBatchShotsFillModal(true)}
            title="批量修改选中镜头的内容、景别或时长"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
              <path d="M12 20h9"/>
              <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>
            </svg>
            批量填入
          </button>
          <button
            type="button"
            className="batch-dock-btn danger"
            onClick={deleteSelectedShots}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
              <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6"/>
            </svg>
            删除镜头
          </button>
          <button
            type="button"
            className="batch-dock-btn exit"
            onClick={() => setSelectedShotIds([])}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
              <circle cx="12" cy="12" r="10"/>
              <line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/>
            </svg>
            取消选择
          </button>
        </aside>
      )}

      {showMovePositionModal && (
        <div className="modal-overlay" onClick={() => setShowMovePositionModal(false)}>
          <section className="edit-modal compact-modal" onClick={(e) => e.stopPropagation()}>
            <header>
              <div>
                <h2>移动镜头到指定位置</h2>
                <small>将选中的 {selectedShotIds.length} 个镜头移动到指定镜号前</small>
              </div>
              <button onClick={() => setShowMovePositionModal(false)}><X /></button>
            </header>
            <label style={{ marginTop: 14 }}>
              目标镜号 (1 - {project.shots.length})
              <input
                type="number"
                min={1}
                max={project.shots.length}
                value={moveTargetPosition}
                onChange={(e) => setMoveTargetPosition(e.target.value)}
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    moveSelectedShots("position", Number(moveTargetPosition) || 1);
                  }
                }}
              />
            </label>
            <div className="modal-actions" style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 }}>
              <button type="button" className="pill-button" onClick={() => setShowMovePositionModal(false)}>取消</button>
              <button
                type="button"
                className="yellow-btn"
                onClick={() => moveSelectedShots("position", Number(moveTargetPosition) || 1)}
              >
                确定移动
              </button>
            </div>
          </section>
        </div>
      )}

      {showBatchShotsFillModal && (
        <div className="modal-overlay" onClick={() => setShowBatchShotsFillModal(false)}>
          <section className="edit-modal compact-modal" onClick={(e) => e.stopPropagation()}>
            <header>
              <div>
                <h2>批量填入/编辑镜头</h2>
                <small>已选中 {selectedShotIds.length} 个镜头</small>
              </div>
              <button onClick={() => setShowBatchShotsFillModal(false)}><X /></button>
            </header>
            <div style={{ display: "grid", gap: 12, marginTop: 12 }}>
              <div className="modal-shotsize-field">
                <span>统一景别</span>
                <div className="shot-size-chips">
                  <button
                    type="button"
                    className={`shot-size-chip is-neutral ${batchFillShotSize === "" ? "active" : ""}`}
                    onClick={() => setBatchFillShotSize("")}
                  >
                    保持原样
                  </button>
                  <button
                    type="button"
                    className={`shot-size-chip is-clear ${batchFillShotSize === "__CLEAR__" ? "active" : ""}`}
                    onClick={() => setBatchFillShotSize("__CLEAR__")}
                  >
                    清空景别
                  </button>
                  {shotSizes.map((s) => {
                    const tone = getShotSizeTone(s);
                    const isSelected = batchFillShotSize === s;
                    return (
                      <button
                        key={s}
                        type="button"
                        className={`shot-size-chip is-${tone} ${isSelected ? "active" : ""}`}
                        onClick={() => setBatchFillShotSize(isSelected ? "" : s)}
                      >
                        {s}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="modal-shotsize-field">
                <span>统一运镜</span>
                <div className="shot-size-chips">
                  <button
                    type="button"
                    className={`shot-size-chip is-neutral ${batchFillMovement === "" ? "active" : ""}`}
                    onClick={() => setBatchFillMovement("")}
                  >
                    保持原样
                  </button>
                  <button
                    type="button"
                    className={`shot-size-chip is-clear ${batchFillMovement === "__CLEAR__" ? "active" : ""}`}
                    onClick={() => setBatchFillMovement("__CLEAR__")}
                  >
                    清空运镜
                  </button>
                  {movementPresets.map((m) => {
                    const tone = getMovementTone(m);
                    const isSelected = batchFillMovement === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        className={`shot-size-chip is-${tone} ${isSelected ? "active" : ""}`}
                        onClick={() => setBatchFillMovement(isSelected ? "" : m)}
                      >
                        {m}
                      </button>
                    );
                  })}
                </div>
              </div>
              <label>
                统一时长 (秒)
                <input
                  type="number"
                  min={0}
                  placeholder="留空表示不修改时长"
                  value={batchFillDuration}
                  onChange={(e) => setBatchFillDuration(e.target.value)}
                />
              </label>
              <label>
                统一内容描述
                <textarea
                  rows={2}
                  placeholder="留空表示不修改内容"
                  value={batchFillContent}
                  onChange={(e) => setBatchFillContent(e.target.value)}
                />
              </label>
              <label>
                统一备注
                <input
                  placeholder="留空表示不修改备注"
                  value={batchFillNote}
                  onChange={(e) => setBatchFillNote(e.target.value)}
                />
              </label>
            </div>
            <div className="modal-actions" style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 }}>
              <button type="button" className="pill-button" onClick={() => setShowBatchShotsFillModal(false)}>取消</button>
              <button
                type="button"
                className="yellow-btn"
                onClick={() => {
                  const patch: Partial<Shot> = {};
                  if (batchFillShotSize === "__CLEAR__") patch.shotSize = "";
                  else if (batchFillShotSize) patch.shotSize = batchFillShotSize;
                  if (batchFillMovement === "__CLEAR__") patch.movement = "";
                  else if (batchFillMovement) patch.movement = batchFillMovement;
                  if (batchFillDuration) patch.duration = Number(batchFillDuration) || 0;
                  if (batchFillContent) patch.description = batchFillContent;
                  if (batchFillNote) patch.note = batchFillNote;
                  applyBatchFillToShots(patch);
                }}
              >
                应用修改 ({selectedShotIds.length})
              </button>
            </div>
          </section>
        </div>
      )}
      {showCommandPalette && (() => {
        const q = commandQuery.trim().toLowerCase();
        const cmds: Array<{ id: string; group: string; label: string; hint?: string; run: () => void }> = [];
        if (project) {
          cmds.push(
            { id: "tab-edit", group: "当前项目", label: "切换到：分镜制作", hint: "表格编辑", run: () => { setScreen("project"); setTab("分镜制作"); syncRouteState("project", project.id, "分镜制作", "push"); } },
            { id: "tab-story", group: "当前项目", label: "切换到：故事板", hint: "卡片与放映", run: () => { setScreen("project"); setTab("故事板"); syncRouteState("project", project.id, "故事板", "push"); } },
            { id: "tab-plan", group: "当前项目", label: "切换到：拍摄计划", hint: "场次分组", run: () => { setScreen("project"); setTab("拍摄计划"); syncRouteState("project", project.id, "拍摄计划", "push"); } },
            { id: "tab-notice", group: "当前项目", label: "切换到：拍摄通告", hint: "通告单", run: () => { setScreen("project"); setTab("拍摄通告"); syncRouteState("project", project.id, "拍摄通告", "push"); } },
            { id: "act-add1", group: "快捷操作", label: "新建 1 个分镜", hint: "Alt+N", run: () => { setScreen("project"); setTab("分镜制作"); addShots(1); } },
            { id: "act-add5", group: "快捷操作", label: "新建 5 个分镜", run: () => { setScreen("project"); setTab("分镜制作"); addShots(5); } },
            { id: "act-fill-dur", group: "快捷操作", label: "填充空白时长 (2秒)", hint: "仅未填写镜头", run: () => fillEmptyDurations(2) },
            { id: "act-screen", group: "快捷操作", label: "打开放映模式", hint: "全屏播放", run: () => { setScreen("project"); setTab("故事板"); setShowScreeningModal(true); } },
            { id: "act-cover", group: "快捷操作", label: "编辑脚本封面", run: () => setShowCoverModal(true) },
            { id: "act-export", group: "快捷操作", label: `导出当前内容 (${tab === "分镜制作" ? "分镜" : tab})`, hint: "PDF / Excel", run: () => { const t = tab === "故事板" ? "故事板" : tab === "拍摄计划" ? "拍摄计划" : tab === "拍摄通告" ? "拍摄通告" : "分镜"; setExportType(t); setScreen("export"); syncRouteState("export", project.id, tab, "push"); } },
            { id: "act-import", group: "快捷操作", label: "导入 Excel / CSV 分镜", run: () => projectExcelInputRef.current?.click() },
          );
        }
        cmds.push(
          { id: "act-home", group: "全局导航", label: "返回项目列表", run: () => { setScreen("projects"); syncRouteState("projects", undefined, undefined, "push"); } },
          { id: "act-new-proj", group: "全局导航", label: "新建项目", run: () => openNewProjectModal() },
          { id: "act-backup", group: "全局导航", label: "导出工作区 JSON 备份", run: () => exportWorkspaceBackup() },
        );
        workspace.projects.forEach((p) => {
          cmds.push({
            id: `proj-${p.id}`,
            group: "切换项目",
            label: p.name,
            hint: `${p.shots.length} 镜`,
            run: () => openProject(p.id),
          });
        });
        const filtered = q
          ? cmds.filter((c) => c.label.toLowerCase().includes(q) || c.group.toLowerCase().includes(q) || (c.hint || "").toLowerCase().includes(q))
          : cmds.slice(0, 14);
        const safeIdx = filtered.length ? Math.min(commandIndex, filtered.length - 1) : 0;
        return (
          <div className="cmd-palette-backdrop" onClick={() => setShowCommandPalette(false)}>
            <div className="cmd-palette-dialog" role="dialog" aria-label="快捷命令面板" onClick={(e) => e.stopPropagation()}>
              <div className="cmd-palette-search">
                <MagnifyingGlass size={16} weight="regular" />
                <input
                  autoFocus
                  value={commandQuery}
                  onChange={(e) => {
                    setCommandQuery(e.target.value);
                    setCommandIndex(0);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      setCommandIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
                    } else if (e.key === "ArrowUp") {
                      e.preventDefault();
                      setCommandIndex((prev) => (filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0));
                    } else if (e.key === "Enter" && filtered[safeIdx]) {
                      e.preventDefault();
                      const chosen = filtered[safeIdx];
                      setShowCommandPalette(false);
                      chosen.run();
                    } else if (e.key === "Escape") {
                      e.preventDefault();
                      setShowCommandPalette(false);
                    }
                  }}
                  placeholder="输入命令、视图或项目名称… (↑↓ 选择，Enter 执行)"
                />
                <kbd>Esc</kbd>
              </div>
              <div className="cmd-palette-list">
                {filtered.length === 0 ? (
                  <div className="cmd-palette-empty">未找到匹配的项目或命令</div>
                ) : (
                  filtered.map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`cmd-palette-item ${idx === safeIdx ? "is-active" : ""}`}
                      onMouseEnter={() => setCommandIndex(idx)}
                      onClick={() => {
                        setShowCommandPalette(false);
                        item.run();
                      }}
                    >
                      <span className="cmd-palette-group">{item.group}</span>
                      <strong>{item.label}</strong>
                      {item.hint && <em>{item.hint}</em>}
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        );
      })()}
      {importProgress && (
        <div className="import-progress-overlay" role="status" aria-live="polite">
          <div className={`import-progress-card is-${importProgress.stage}`}>
            <div className="import-progress-head">
              <div className="import-progress-icon">
                {importProgress.stage === "done" ? (
                  <Check size={18} weight="bold" />
                ) : (
                  <span className="import-progress-spinner" aria-hidden="true" />
                )}
              </div>
              <div className="import-progress-meta">
                <strong>
                  {importProgress.stage === "done" ? "导入完成" : "正在导入分镜表格"}
                </strong>
                <span>
                  {importProgress.fileLabel} · {importProgress.sizeLabel}
                </span>
              </div>
              {importProgress.stage === "uploading" && (
                <em className="import-progress-pct">{importProgress.percent}%</em>
              )}
            </div>
            <div className="import-progress-track">
              <div
                className={`import-progress-fill ${importProgress.stage === "parsing" || importProgress.stage === "saving" ? "is-indeterminate" : ""}`}
                style={{ width: `${importProgress.stage === "uploading" ? importProgress.percent : 100}%` }}
              />
            </div>
            <p className="import-progress-detail">{importProgress.detail}</p>
          </div>
        </div>
      )}
      <input
        ref={projectExcelInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        multiple
        style={{ display: "none" }}
        onChange={(e) => {
          const files = e.target.files;
          if (files?.length) void handleFileImport(files, "current");
        }}
      />
    </main>
  );
}
