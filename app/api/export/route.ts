import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import path from "node:path";
import fs from "node:fs";
import PDFDocument from "pdfkit";
import ExcelJS from "exceljs";
import sharp from "sharp";
import { readMediaFileBuffer } from "@/lib/media";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ExportShot = {
  no: number;
  image?: string;
  shotSize?: string;
  movement?: string;
  duration?: number;
  description?: string;
  note?: string;
  scene?: string;
  status?: string;
  sellingPoint?: string;
  props?: string;
  customFields?: Record<string, string>;
};

type ExportCover = {
  enabled: boolean;
  template?: "commercial" | "cinematic" | "typographic" | "classic" | "editorial";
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

type ExportProject = {
  name: string;
  client?: string;
  format?: string;
  dueDate?: string;
  shots: ExportShot[];
  shootPlans?: Array<{ scene: string; date?: string; time?: string; timeOfDay?: string; interior?: string; location?: string }>;
  storyboardSettings?: { imageFit?: string };
  cover?: ExportCover;
  notices?: Array<{
    title: string;
    date: string;
    firstRoll?: string;
    location?: string;
    weather?: string;
    note?: string;
    people?: Array<{ role: string; name: string }>;
    crewCalls?: Array<{ name: string; callTime: string; location: string }>;
    actorCalls?: Array<{ name: string; callTime: string; location: string }>;
    planSchedules?: Array<{
      scene: string;
      timeOfDay?: string;
      interior?: string;
      startTime?: string;
      endTime?: string;
      note?: string;
    }>;
    otherSchedules?: Array<{
      title: string;
      startTime?: string;
      endTime?: string;
      note?: string;
    }>;
  }>;
};

const yellow = "#FFD86B";
const line = "#777777";
const fontPath = path.join(process.cwd(), "public", "fonts", "NotoSansSC-Regular.otf");
const rawBoldFontPath = path.join(process.cwd(), "public", "fonts", "NotoSansSC-Bold.otf");
const fontBoldPath = fs.existsSync(rawBoldFontPath) ? rawBoldFontPath : fontPath;

function drawCenteredPill(
  doc: PDFKit.PDFDocument,
  text: string,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: { bg: string; border?: string; color: string; size: number; bold?: boolean; radius?: number }
) {
  const r = opts.radius ?? h / 2;
  if (opts.border) doc.roundedRect(x, y, w, h, r).lineWidth(0.6).fillAndStroke(opts.bg, opts.border);
  else doc.roundedRect(x, y, w, h, r).fill(opts.bg);
  doc.font(opts.bold ? fontBoldPath : fontPath).fontSize(opts.size).fillColor(opts.color);
  // NotoSansSC OTF has tall ascender (1160/1000); baseline - 0.36*em places glyph center at textY + 0.80*size
  const textY = y + h / 2 - opts.size * 0.80;
  doc.text(text, x, textY, { width: w, align: "center", lineBreak: false });
}

function authorized(request: NextRequest) {
  const expected = process.env.ACCESS_KEY || "wangwenzhi";
  const given = request.headers.get("x-access-key") || "";
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

function safeName(value: string) {
  return value.replace(/[\\/:*?"<>|]/g, "-").slice(0, 80) || "分镜";
}

function totalDuration(project: ExportProject) {
  return project.shots.reduce((sum, shot) => sum + Number(shot.duration || 0), 0);
}

function fitAspect(maxWidth: number, maxHeight: number, ratio: number) {
  let width = maxWidth;
  let height = width / ratio;
  if (height > maxHeight) {
    height = maxHeight;
    width = height * ratio;
  }
  return { width, height };
}

function parseRatio(format?: string): number {
  const match = (format || "").match(/(\d+(?:\.\d+)?)\s*[:：/]\s*(\d+(?:\.\d+)?)/);
  if (match) {
    const w = parseFloat(match[1]);
    const h = parseFloat(match[2]);
    if (w > 0 && h > 0) return w / h;
  }
  return 16 / 9;
}

function buildOrderedPlanGroups(
  project: ExportProject,
  images: Array<Buffer | null>,
  selectedScenes?: string[]
) {
  const groups = new Map<string, Array<{ shot: ExportShot; image: Buffer | null }>>();
  groups.set("未规划镜头", []);
  project.shootPlans?.forEach((p) => {
    if (p.scene && !groups.has(p.scene)) groups.set(p.scene, []);
  });
  project.shots.forEach((shot, idx) => {
    const s = shot.scene || "未规划镜头";
    groups.set(s, [...(groups.get(s) || []), { shot, image: images[idx] }]);
  });
  const selectedSet = selectedScenes?.length ? new Set(selectedScenes) : null;
  return [...groups.entries()].filter(([scene, items]) => {
    if (selectedSet) return selectedSet.has(scene);
    return items.length > 0 || scene !== "未规划镜头";
  });
}

async function rawImageBuffer(source?: string): Promise<Buffer | null> {
  if (!source) return null;
  try {
    let original: Buffer | null = null;
    if (source.startsWith("data:")) {
      if (source.startsWith("data:image/svg")) return null;
      const comma = source.indexOf(",");
      original = comma >= 0 ? Buffer.from(source.slice(comma + 1), "base64") : null;
    } else if (source.startsWith("/api/media/")) {
      original = await readMediaFileBuffer(source);
    } else {
      const response = await fetch(source, { signal: AbortSignal.timeout(10_000) });
      if (!response.ok) return null;
      const type = response.headers.get("content-type") || "";
      if (!type.startsWith("image/")) return null;
      const bytes = await response.arrayBuffer();
      original = bytes.byteLength <= 8_000_000 ? Buffer.from(bytes) : null;
    }
    if (!original) return null;
    return await sharp(original).rotate().png().toBuffer();
  } catch {
    return null;
  }
}

async function imageBuffer(source?: string, ratio = 16 / 9, fitMode: "cover" | "contain" = "cover") {
  if (!source) return null;
  try {
    let original: Buffer | null = null;
    if (source.startsWith("data:")) {
      if (source.startsWith("data:image/svg")) return null;
      const comma = source.indexOf(",");
      original = comma >= 0 ? Buffer.from(source.slice(comma + 1), "base64") : null;
    } else if (source.startsWith("/api/media/")) {
      original = await readMediaFileBuffer(source);
    } else {
      const response = await fetch(source, { signal: AbortSignal.timeout(10_000) });
      if (!response.ok) return null;
      const type = response.headers.get("content-type") || "";
      if (!type.startsWith("image/")) return null;
      const bytes = await response.arrayBuffer();
      original = bytes.byteLength <= 8_000_000 ? Buffer.from(bytes) : null;
    }
    if (!original) return null;
    const targetW = ratio >= 1 ? 1280 : Math.round(960 * ratio);
    const targetH = Math.round(targetW / ratio);
    return await sharp(original)
      .rotate()
      .resize(Math.max(240, targetW), Math.max(240, targetH), {
        fit: fitMode === "contain" ? "contain" : "cover",
        position: "centre",
        background: "#f2f4f4",
      })
      .flatten({ background: "#f2f4f4" })
      .jpeg({ quality: 88 })
      .toBuffer();
  } catch {
    return null;
  }
}

function drawCell(
  doc: PDFKit.PDFDocument,
  text: string,
  x: number,
  y: number,
  width: number,
  height: number,
  options: { align?: "left" | "center" | "right"; size?: number; bold?: boolean; color?: string; padding?: number } = {},
) {
  if (text === undefined || text === null || text === "") return;
  const str = String(text);
  const pad = options.padding !== undefined ? options.padding : 5;
  const usableWidth = Math.max(10, width - pad * 2);
  const usableHeight = Math.max(10, height - pad * 2);

  let size = options.size || 10;
  const activeFont = options.bold ? fontBoldPath : fontPath;
  doc.font(activeFont).fillColor(options.color || "#000000");

  // Dynamically scale down font size if text would overflow cell vertically or horizontally
  while (size > 6.5) {
    doc.fontSize(size);
    const measuredHeight = doc.heightOfString(str, { width: usableWidth, lineGap: 2 });
    if (measuredHeight <= usableHeight) break;
    size -= 0.5;
  }

  doc.fontSize(size);
  const textOptions: PDFKit.Mixins.TextOptions = {
    width: usableWidth,
    align: options.align || "center",
    lineGap: 2,
  };
  const actualHeight = doc.heightOfString(str, textOptions);
  const opticalLift = size * 0.14;
  const startY = y + Math.max(pad * 0.6, (height - actualHeight) / 2 - opticalLift);
  doc.text(str, x + pad, startY, textOptions);
}

type ExportColumn = { key: string; label: string; width: number; visible: boolean; custom?: boolean };

type ExportOptions = {
  fontSize?: string;
  imageSize?: string;
  orientation?: string;
  maxColumns?: number;
  brandLogo?: string;
  headerColor?: string;
  columns?: ExportColumn[];
  selectedScenes?: string[];
};

// 默认列定义
const defaultColumns: ExportColumn[] = [
  { key: "no", label: "镜号", width: 50, visible: true },
  { key: "image", label: "画面", width: 120, visible: true },
  { key: "shotSize", label: "景别", width: 50, visible: true },
  { key: "duration", label: "时长 (秒)", width: 56, visible: true },
  { key: "description", label: "内容", width: 172, visible: true },
  { key: "note", label: "备注", width: 172, visible: true },
  { key: "sellingPoint", label: "卖点", width: 154, visible: true },
];

const default8Cols: ExportColumn[] = [
  { key: "no", label: "镜号", width: 46, visible: true },
  { key: "image", label: "画面", width: 114, visible: true },
  { key: "shotSize", label: "景别", width: 46, visible: true },
  { key: "duration", label: "时长 (秒)", width: 50, visible: true },
  { key: "description", label: "内容", width: 152, visible: true },
  { key: "note", label: "备注", width: 142, visible: true },
  { key: "sellingPoint", label: "卖点", width: 112, visible: true },
  { key: "props", label: "道具", width: 112, visible: true },
];

function resolveColumns(options?: ExportOptions): ExportColumn[] {
  if (options?.columns?.length) {
    const visible = options.columns.filter((c) => c.visible);
    if (visible.length) {
      const hasNo = visible.some((c) => c.key === "no");
      return hasNo ? visible : [{ key: "no", label: "镜号", width: 48, visible: true }, ...visible];
    }
  }
  return options?.maxColumns === 8 ? default8Cols : defaultColumns;
}

function getField(shot: ExportShot, key: string): string {
  switch (key) {
    case "no": return String(shot.no);
    case "shotSize": return shot.shotSize || "";
    case "movement": return shot.movement || shot.customFields?.["movement"] || shot.customFields?.["运镜"] || "";
    case "duration": return shot.duration ? String(shot.duration) : "";
    case "content":
    case "description": return shot.description || "";
    case "note": return shot.note || "";
    case "sellingPoint": return shot.sellingPoint || shot.customFields?.["卖点"] || shot.customFields?.["sellingPoint"] || "";
    case "props": return shot.props || shot.customFields?.["道具"] || shot.customFields?.["props"] || "";
    default: return shot.customFields?.[key] || "";
  }
}

function getPortraitColWeight(key: string): number {
  switch (key) {
    case "no": return 30;
    case "shotSize": return 38;
    case "content":
    case "description": return 138;
    case "note": return 90;
    case "duration": return 34;
    case "sellingPoint": return 64;
    case "props": return 58;
    case "movement": return 52;
    default: return 60;
  }
}

async function makePdf(project: ExportProject, exportType = "分镜", options?: ExportOptions) {
  const isPortrait = options?.orientation === "竖";
  if (exportType !== "分镜" && exportType !== "拍摄计划") return makeVisualPdf(project, exportType, options);
  const pageWidth = isPortrait ? 595.28 : 841.89;
  const pageHeight = isPortrait ? 841.89 : 595.28;
  const left = isPortrait ? 28 : 30;
  const tableWidth = pageWidth - left * 2;
  const doc = new PDFDocument({
    autoFirstPage: false,
    bufferPages: true,
    font: fontPath,
    size: "A4",
    layout: isPortrait ? "portrait" : "landscape",
    margins: { top: 20, right: left, bottom: 20, left },
    info: { Title: `${project.name} - ${exportType}`, Author: "MediaStory" },
  } as PDFKit.PDFDocumentOptions & { font: string });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  const fontScale = options?.fontSize === "大" ? 1.15 : options?.fontSize === "小" ? 0.92 : 1.0;
  const resolvedCols = resolveColumns(options);
  const projectRatio = parseRatio(project.format);
  const fitMode = project.storyboardSettings?.imageFit === "适应" || project.storyboardSettings?.imageFit === "contain" ? "contain" : "cover";
  const images = await Promise.all(project.shots.map((shot) => imageBuffer(shot.image, projectRatio, fitMode)));

  const tableTop = isPortrait ? 72 : 64;
  const headerHeight = isPortrait ? 30 : 26;
  const imgPad = isPortrait ? 3.5 : 5;
  const rowHeight = isPortrait
    ? (options?.imageSize === "大" ? 82 : options?.imageSize === "中" ? 66 : 52)
    : (options?.imageSize === "大" ? 112 : options?.imageSize === "中" ? 90 : 76);
  const footerY = pageHeight - (isPortrait ? 34 : 36);
  const availableBodyH = footerY - (isPortrait ? 14 : 10) - (tableTop + headerHeight);
  const rowsPerPage = Math.max(1, Math.floor(availableBodyH / rowHeight));
  const brandName = options?.brandLogo || project.client || "ulefone";
  const headerBg = options?.headerColor || "#000000";
  const customHeaderLogoBuf = project.cover?.brandLogoImage ? await rawImageBuffer(project.cover.brandLogoImage) : null;

  // Reserve exact aspect-matched width for image column so padding stays tight & uniform
  const hasImgCol = resolvedCols.some((c) => c.key === "image");
  const exactImgColW = hasImgCol
    ? Math.min(Math.round(tableWidth * (isPortrait ? 0.24 : 0.34)), Math.max(isPortrait ? 52 : 54, Math.round((rowHeight - imgPad * 2) * projectRatio + imgPad * 2)))
    : 0;
  const remainingTableW = tableWidth - exactImgColW;
  const colWeight = (c: ExportColumn) => isPortrait ? getPortraitColWeight(c.key) : (c.width || 100);
  const otherRawSum = resolvedCols
    .filter((c) => c.key !== "image")
    .reduce((sum, c) => sum + colWeight(c), 0) || 1;
  const columns = resolvedCols.map((c) =>
    c.key === "image" ? exactImgColW : Math.round((colWeight(c) / otherRawSum) * remainingTableW)
  );
  const widthDiff = tableWidth - columns.reduce((s, w) => s + w, 0);
  const lastNonImgIdx = columns.findLastIndex((_, idx) => resolvedCols[idx]?.key !== "image");
  if (lastNonImgIdx >= 0) columns[lastNonImgIdx] += widthDiff;
  const headers = resolvedCols.map((c) =>
    isPortrait && c.key === "duration" ? "时长\n(秒)" : c.label
  );

  
function formatExportCoverDate(rawDate?: string, fallbackDue?: string) {
  const clean = (rawDate || "").trim();
  const legacyMatch = clean.match(/^(\d{2}-\d{2})\s+\d{2}:\d{2}$/);
  if (legacyMatch) return `${new Date().getFullYear()}-${legacyMatch[1]}`;
  if (clean) return clean;
  if (fallbackDue && fallbackDue.trim()) return fallbackDue.trim();
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

async function prepareCoverHeroForPdf(buf: Buffer | null): Promise<{ buffer: Buffer; isCutout: boolean } | null> {
  if (!buf) return null;
  try {
    const { data, info } = await sharp(buf)
      .rotate()
      .resize({ width: 1400, height: 1400, fit: "inside", withoutEnlargement: true })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const { width, height, channels } = info;
    if (width < 4 || height < 4) return { buffer: buf, isCutout: false };
    const sample = (x: number, y: number) => {
      const i = (y * width + x) * channels;
      return [data[i], data[i + 1], data[i + 2], data[i + 3]];
    };
    const inset = Math.min(4, Math.floor(Math.min(width, height) / 10));
    const corners = [
      sample(inset, inset),
      sample(width - 1 - inset, inset),
      sample(inset, height - 1 - inset),
      sample(width - 1 - inset, height - 1 - inset),
    ];

    const transparentCorners = corners.filter(([, , , a]) => a < 210).length;
    if (transparentCorners >= 3) {
      const out = await sharp(data, { raw: { width, height, channels } })
        .flatten({ background: { r: 244, g: 244, b: 246 } })
        .png()
        .toBuffer();
      return { buffer: out, isCutout: true };
    }

    const whiteCorners = corners.filter(([r, g, b, a]) => a >= 210 && r > 234 && g > 234 && b > 234).length;
    if (whiteCorners >= 3) {
      // Match CSS mix-blend-mode: multiply against #F4F4F6 pedestal so zero white box shows
      const outData = Buffer.from(data);
      for (let i = 0; i < outData.length; i += channels) {
        outData[i] = Math.round((outData[i] * 244) / 255);
        outData[i + 1] = Math.round((outData[i + 1] * 244) / 255);
        outData[i + 2] = Math.round((outData[i + 2] * 246) / 255);
        outData[i + 3] = 255;
      }
      const out = await sharp(outData, { raw: { width, height, channels } })
        .removeAlpha()
        .png()
        .toBuffer();
      return { buffer: out, isCutout: true };
    }

    return { buffer: buf, isCutout: false };
  } catch {
    return { buffer: buf, isCutout: false };
  }
}

async function drawCoverPage(doc: PDFKit.PDFDocument, project: ExportProject, heroBuffer: Buffer | null) {
  doc.addPage();
  const cover = project.cover;
  const t = cover?.template || "commercial";
  const title = cover?.title || project.name || "未命名脚本";
  const subtitle = cover?.subtitle || "短视频与广告创意脚本 · 分镜故事板";
  const description = (cover?.description || "").trim();
  const client = cover?.client || project.client || "ulefone";
  const director = cover?.director || "王文志";
  const dop = (cover?.dop || "").trim();
  const hasDop = Boolean(dop && dop !== "待定");
  const producer = cover?.producer || "MediaStory Studio";
  const date = formatExportCoverDate(cover?.date, project.dueDate);
  const version = cover?.version || "V1.0";
  const totalSec = project.shots.reduce((sum, s) => sum + Number(s.duration || 0), 0);
  const ulefonePath = path.join(process.cwd(), "public", "brands", "ulefone.png");
  const rugonePath = path.join(process.cwd(), "public", "brands", "rugone.png");
  const customBrandBuf = cover?.brandLogoImage ? await rawImageBuffer(cover.brandLogoImage) : null;

  const logoScale = Math.max(0.5, Math.min(2.5, Number.isFinite(cover?.logoScale) ? Number(cover?.logoScale) : 1));
  const drawBrand = (x: number, y: number, w: number, h: number, align: "left" | "right" = "left") => {
    const norm = (client || "").toLowerCase().trim();
    const fitOpticalImage = (src: Buffer | string) => {
      try {
        const opened = (doc as any).openImage(src);
        const ratio = opened && opened.height > 0 ? opened.width / opened.height : 4;
        let factor = 1;
        if (ratio <= 1.35) factor = 1.95;
        else if (ratio <= 1.9) factor = 1.55;
        else if (ratio <= 2.6) factor = 1.25;
        const maxH = Math.min(54, Math.round(h * factor * logoScale));
        const maxW = Math.round(Math.max(w, maxH * ratio) * Math.min(1.5, Math.max(0.85, logoScale)));
        const drawY = y - Math.max(0, Math.round((Math.min(maxH, maxW / Math.max(0.2, ratio)) - h) / 2));
        const drawX = align === "right" ? x + w - Math.min(maxW, w) : x;
        const boxW = align === "right" ? Math.min(maxW, w) : maxW;
        const imgOpts = align === "right"
          ? { fit: [boxW, maxH] as [number, number], align: "right" as const }
          : { fit: [boxW, maxH] as [number, number] };
        doc.image(opened, drawX, Math.max(18, drawY), imgOpts);
      } catch {
        const imgOpts = align === "right" ? { fit: [w, h] as [number, number], align: "right" as const } : { fit: [w, h] as [number, number] };
        doc.image(src, x, y, imgOpts);
      }
    };
    if (customBrandBuf) {
      fitOpticalImage(customBrandBuf);
    } else if (norm === "ulefone" && fs.existsSync(ulefonePath)) {
      fitOpticalImage(ulefonePath);
    } else if (norm === "rugone" && fs.existsSync(rugonePath)) {
      fitOpticalImage(rugonePath);
    } else {
      doc.font(fontPath).fillColor("#F3A600").fontSize(Math.round(h * 0.8 * logoScale)).text(client, x, y, { width: w, align });
    }
  };

  if (t === "classic") {
    doc.rect(0, 0, pageWidth, pageHeight).fill("#FFFFFF");
    drawBrand(44, 36, 120, 26);
    doc.font(fontPath).fillColor("#94A3B8").fontSize(9.5).text(`STORYBOARD SCRIPT · ${version}`, pageWidth - 260, 42, { width: 216, align: "right" });
    doc.rect(44, 76, pageWidth - 88, 0.75).fill("#E4E4E7");
    const cTitleY = pageHeight * 0.34;
    doc.roundedRect(44, cTitleY - 18, 42, 3.5, 1.75).fill("#FFBE18");
    doc.font(fontBoldPath).fillColor("#0F172A").fontSize(34).text(title, 44, cTitleY, { width: pageWidth - 88 });
    const cTitleH = doc.heightOfString(title, { width: pageWidth - 88 });
    doc.font(fontPath).fillColor("#52525B").fontSize(14).text(subtitle, 44, cTitleY + cTitleH + 10, { width: pageWidth - 88 });
    if (description) {
      const cSubH = doc.heightOfString(subtitle, { width: pageWidth - 88 });
      doc.fillColor("#71717A").fontSize(11.5).text(description, 44, cTitleY + cTitleH + 10 + cSubH + 10, { width: pageWidth * 0.74 });
    }
    doc.rect(44, pageHeight - 110, pageWidth - 88, 0.75).fill("#E4E4E7");
    const cMeta = [
      { label: "客户 / 品牌", val: client },
      { label: "导演", val: director },
      ...(hasDop ? [{ label: "摄影指导", val: dop }] : []),
      { label: "规格与日期", val: `${project.format || "16:9"} · ${project.shots.length}镜 · ${date}` },
    ];
    const colW = (pageWidth - 88) / cMeta.length;
    cMeta.forEach((m, idx) => {
      const isLast = idx === cMeta.length - 1;
      const x = 44 + idx * colW;
      doc.font(fontPath).fillColor("#A1A1AA").fontSize(8.5).text(m.label, x, pageHeight - 95, { width: colW - 8, align: isLast ? "right" : "left" });
      doc.font(fontBoldPath).fillColor("#18181B").fontSize(11.5).text(m.val, x, pageHeight - 79, { width: isLast ? colW + 24 : colW - 8, align: isLast ? "right" : "left", lineBreak: false });
    });
    return;
  }

  if (t === "cinematic" || (t as string) === "typographic") {
    doc.rect(0, 0, pageWidth, pageHeight).fill("#FFFFFF");
    doc.roundedRect(24, 24, pageWidth - 48, pageHeight - 48, 8).lineWidth(0.75).strokeColor("#ECECEF").stroke();
    drawBrand(52, 42, 120, 24);
    doc.font(fontPath).fillColor("#A1A1AA").fontSize(9.5).text(`STORYBOARD · ${version}`, pageWidth - 252, 48, { width: 200, align: "right" });
    const tCenterY = pageHeight * 0.35;
    drawCenteredPill(doc, "CREATIVE SCRIPT & SHOT LIST", pageWidth / 2 - 96, tCenterY - 34, 192, 20, { bg: "#FEF3C7", color: "#B45309", size: 8.5, bold: true });
    doc.font(fontBoldPath).fillColor("#0F172A").fontSize(34).text(title, 72, tCenterY, { width: pageWidth - 144, align: "center" });
    const tTitleH = doc.heightOfString(title, { width: pageWidth - 144 });
    doc.roundedRect(pageWidth / 2 - 22, tCenterY + tTitleH + 14, 44, 3, 1.5).fill("#FFBE18");
    doc.font(fontPath).fillColor("#52525B").fontSize(13.5).text(subtitle, 72, tCenterY + tTitleH + 30, { width: pageWidth - 144, align: "center" });
    if (description) {
      const tSubH = doc.heightOfString(subtitle, { width: pageWidth - 144 });
      doc.fillColor("#71717A").fontSize(11).text(description, 120, tCenterY + tTitleH + 30 + tSubH + 12, { width: pageWidth - 240, align: "center" });
    }
    doc.rect(52, pageHeight - 86, pageWidth - 104, 0.75).fill("#ECECEF");
    const parts = [
      `导演 ${director}`,
      ...(hasDop ? [`摄影 ${dop}`] : []),
      `制片 ${producer}`,
      `规格 ${project.format || "16:9"} · ${project.shots.length}镜 · ${totalSec}秒`,
      `日期 ${date}`,
    ];
    doc.fillColor("#71717A").fontSize(10).text(parts.join("    ·    "), 52, pageHeight - 66, { width: pageWidth - 104, align: "center" });
    return;
  }

  const preparedHero = await prepareCoverHeroForPdf(heroBuffer);

  if (t === "editorial") {
    doc.rect(0, 0, pageWidth, pageHeight).fill("#FFFFFF");
    const padX = 40;
    const padY = 36;
    const gap = 36;
    const leftW = Math.round((pageWidth - padX * 2 - gap) * 0.44);
    const leftH = pageHeight - padY * 2;
    const rightX = padX + leftW + gap;
    const rightW = pageWidth - padX - rightX;

    doc.roundedRect(padX, padY, leftW, leftH, 12).fill("#F4F4F6");
    if (preparedHero) {
      doc.save();
      doc.roundedRect(padX, padY, leftW, leftH, 12).clip();
      if (preparedHero.isCutout) {
        doc.image(preparedHero.buffer, padX + 18, padY + 18, { width: leftW - 36, height: leftH - 36, fit: [leftW - 36, leftH - 36], align: "center", valign: "center" });
      } else {
        doc.image(preparedHero.buffer, padX, padY, { cover: [leftW, leftH], align: "center", valign: "center" });
      }
      doc.restore();
    }

    drawCenteredPill(doc, "STORYBOARD", rightX, padY + 2, 82, 20, { bg: "#FEF3C7", color: "#B45309", size: 8.5, bold: true });
    drawBrand(rightX + rightW - 96, padY + 2, 96, 19, "right");
    doc.rect(rightX, padY + 34, rightW, 0.75).fill("#ECECEF");

    const centerY = Math.round(pageHeight * 0.36);
    doc.roundedRect(rightX, centerY - 16, 34, 3, 1.5).fill("#FFBE18");
    doc.font(fontBoldPath).fillColor("#0F172A").fontSize(30).text(title, rightX, centerY, { width: rightW });
    const titleH = doc.heightOfString(title, { width: rightW });
    doc.font(fontPath).fillColor("#52525B").fontSize(13).text(subtitle, rightX, centerY + titleH + 10, { width: rightW });
    let afterY = centerY + titleH + 10 + doc.heightOfString(subtitle, { width: rightW });
    if (description) {
      doc.font(fontPath).fillColor("#71717A").fontSize(11).text(description, rightX, afterY + 10, { width: rightW });
      afterY += 10 + doc.heightOfString(description, { width: rightW });
    }
    const specPills = [project.format || "16:9", `${project.shots.length} 镜`, `${totalSec} 秒`];
    let pillX = rightX;
    const pillY = afterY + 16;
    doc.font(fontBoldPath).fontSize(9.5);
    specPills.forEach((label) => {
      const pw = Math.ceil(doc.widthOfString(label)) + 18;
      drawCenteredPill(doc, label, pillX, pillY, pw, 21, { bg: "#F4F4F5", border: "#E4E4E7", color: "#3F3F46", size: 9.5, bold: true });
      pillX += pw + 7;
    });

    doc.rect(rightX, pageHeight - padY - 50, rightW, 0.75).fill("#E4E4E7");
    const eMeta = [
      { label: "导演", val: director },
      ...(hasDop ? [{ label: "摄影指导", val: dop }] : []),
      { label: "品牌", val: client },
      { label: "日期与版本", val: `${date} · ${version}` },
    ];
    const dateColW = Math.max(122, Math.round(rightW * 0.34));
    const otherW = (rightW - dateColW) / Math.max(1, eMeta.length - 1);
    let cursorX = rightX;
    eMeta.forEach((m, idx) => {
      const isLast = idx === eMeta.length - 1;
      const w = isLast ? dateColW : otherW;
      doc.font(fontPath).fillColor("#A1A1AA").fontSize(8.5).text(m.label, cursorX, pageHeight - padY - 38, { width: w - 6, align: isLast ? "right" : "left" });
      doc.font(fontBoldPath).fillColor("#18181B").fontSize(10.5).text(m.val, cursorX, pageHeight - padY - 22, { width: w, align: isLast ? "right" : "left", lineBreak: false });
      cursorX += w;
    });
    return;
  }

  // Commercial
  doc.rect(0, 0, pageWidth, pageHeight).fill("#FFFFFF");
  drawBrand(44, 36, 120, 26);
  drawCenteredPill(doc, "TVC / COMMERCIAL STORYBOARD", pageWidth - 242, 36, 198, 20, { bg: "#F4F4F5", color: "#52525B", size: 8.5, bold: true });

  const cHeroW = pageWidth - 88;
  const cHeroH = Math.round(pageHeight * 0.50);
  doc.roundedRect(44, 76, cHeroW, cHeroH, 10).fill("#F4F4F6");
  if (preparedHero) {
    doc.save();
    doc.roundedRect(44, 76, cHeroW, cHeroH, 10).clip();
    if (preparedHero.isCutout) {
      doc.image(preparedHero.buffer, 44 + 14, 76 + 14, { width: cHeroW - 28, height: cHeroH - 28, fit: [cHeroW - 28, cHeroH - 28], align: "center", valign: "center" });
    } else {
      doc.image(preparedHero.buffer, 44, 76, { cover: [cHeroW, cHeroH], align: "center", valign: "center" });
    }
    doc.restore();
  }

  const commTextY = 76 + cHeroH + 18;
  doc.font(fontBoldPath).fillColor("#0F172A").fontSize(26).text(title, 44, commTextY, { width: cHeroW });
  const commTitleH = doc.heightOfString(title, { width: cHeroW });
  doc.font(fontPath).fillColor("#52525B").fontSize(12.5).text(subtitle, 44, commTextY + commTitleH + 6, { width: cHeroW });
  if (description) {
    const commSubH = doc.heightOfString(subtitle, { width: cHeroW });
    doc.font(fontPath).fillColor("#71717A").fontSize(10.5).text(description, 44, commTextY + commTitleH + 6 + commSubH + 6, { width: cHeroW });
  }

  doc.rect(44, pageHeight - 110, cHeroW, 1).fill("#E2E8F0");
  const meta = [
    { label: "客户 / 品牌", val: client },
    { label: "导演", val: director },
    ...(hasDop ? [{ label: "摄影指导", val: dop }] : []),
    { label: "日期与版本", val: `${date} · ${version}` },
  ];
  const colW = cHeroW / meta.length;
  meta.forEach((m, idx) => {
    const x = 44 + idx * colW;
    doc.font(fontPath).fillColor("#94A3B8").fontSize(9).text(m.label, x, pageHeight - 95);
    doc.font(fontBoldPath).fillColor("#1E293B").fontSize(12).text(m.val, x, pageHeight - 79);
  });
}

  let contentPageCount = 0;

  function pageHeader(sceneBanner?: string) {
    doc.addPage();
    contentPageCount += 1;
    const isFirstPage = contentPageCount === 1;
    const curTop = isFirstPage ? tableTop : 34;

    if (isFirstPage) {
      doc.font(fontBoldPath).fillColor("#111111").fontSize(isPortrait ? 18 : 20).text(project.name, left, isPortrait ? 24 : 22, { lineGap: 0 });
      const ulefonePath = path.join(process.cwd(), "public", "brands", "ulefone.png");
      const rugonePath = path.join(process.cwd(), "public", "brands", "rugone.png");
      const normBrand = brandName.toLowerCase().trim();

      const headerLogoScale = Math.max(0.5, Math.min(2.5, Number.isFinite(project.cover?.logoScale) ? Number(project.cover?.logoScale) : 1));
      if (customHeaderLogoBuf) {
        try {
          const opened = (doc as any).openImage(customHeaderLogoBuf);
          const ratio = opened && opened.height > 0 ? opened.width / opened.height : 4;
          const baseH = ratio <= 1.35 ? 30 : 22;
          const maxH = Math.min(40, Math.round(baseH * headerLogoScale));
          const boxW = Math.min(130, Math.round(maxH * ratio));
          const drawY = Math.max(12, 30 - Math.round(maxH / 2));
          doc.image(opened, left + tableWidth - boxW, drawY, { fit: [boxW, maxH], align: "right" });
        } catch {
          doc.image(customHeaderLogoBuf, left + tableWidth - 110, 19, { fit: [110, 22], align: "right" });
        }
      } else if (normBrand === "ulefone" && fs.existsSync(ulefonePath)) {
        doc.image(ulefonePath, left + tableWidth - 110, 19, { fit: [110, 22], align: "right" });
      } else if (normBrand === "rugone" && fs.existsSync(rugonePath)) {
        doc.image(rugonePath, left + tableWidth - 110, 19, { fit: [110, 22], align: "right" });
      } else {
        doc.fillColor("#F3A600").fontSize(isPortrait ? 16 : 20).text(brandName, left + tableWidth - 280, 19, {
          width: 280,
          align: "right",
        });
      }

      doc.fillColor("#555555").fontSize(isPortrait ? 8 : 8.5).text(
        `画幅比 ${project.format || "16:9"}  |  总镜头数 ${project.shots.length}个  |  总时长 ${totalDuration(project)}秒`,
        left + tableWidth - 360,
        isPortrait ? 52 : 47,
        { width: 360, align: "right" },
      );
    }

    const headerTextInk = (() => {
      const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec((headerBg || "").trim());
      if (!m) return "#FFFFFF";
      const lum = (0.299 * parseInt(m[1], 16) + 0.587 * parseInt(m[2], 16) + 0.114 * parseInt(m[3], 16)) / 255;
      return lum > 0.68 ? "#111827" : "#FFFFFF";
    })();
    doc.rect(left, curTop, tableWidth, headerHeight).fill(headerBg);
    let x = left;
    headers.forEach((header, index) => {
      drawCell(doc, header, x, curTop, columns[index], headerHeight, {
        size: Math.round((isPortrait ? 8.5 : 10) * fontScale),
        color: headerTextInk,
        bold: true,
        align: "center",
        padding: 2,
      });
      x += columns[index];
    });
    if (sceneBanner) {
      doc.rect(left, curTop + headerHeight, tableWidth, 22).fill("#2D3136");
      drawCell(doc, sceneBanner, left, curTop + headerHeight, tableWidth, 22, {
        size: Math.round(9.5 * fontScale),
        color: "#FFFFFF",
        bold: true,
        align: "center",
      });
    }
    return curTop + headerHeight + (sceneBanner ? 22 : 0);
  }

  function footer(pageNumber: number) {
    const ulefonePath = path.join(process.cwd(), "public", "brands", "ulefone.png");
    const rugonePath = path.join(process.cwd(), "public", "brands", "rugone.png");
    const normBrand = brandName.toLowerCase().trim();
    if (customHeaderLogoBuf) {
      try {
        doc.image(customHeaderLogoBuf, left, footerY - 2, { fit: [72, 18] });
      } catch {
        doc.font(fontPath).fillColor("#F3A600").fontSize(9.5).text(brandName, left, footerY + 2);
      }
    } else if (normBrand === "ulefone" && fs.existsSync(ulefonePath)) {
      doc.image(ulefonePath, left, footerY, { fit: [80, 16] });
    } else if (normBrand === "rugone" && fs.existsSync(rugonePath)) {
      doc.image(rugonePath, left, footerY, { fit: [80, 16] });
    } else {
      doc.font(fontPath).fillColor("#F3A600").fontSize(9.5).text(brandName, left, footerY + 2);
    }
    doc.fillColor("#555555").fontSize(8.5).text(
      `${project.name} · ${exportType} · ${pageNumber}`,
      left + tableWidth - 300,
      footerY + 2,
      { width: 300, align: "right" },
    );
  }

  const drawShotRow = (shot: ExportShot, image: Buffer | null, rowY: number) => {
    let x = left;
    let imgX = left;
    let imgW = 120;
    const gridStroke = "#9CA3AF";
    const gridWidth = 0.5;

    // Single-pass outer left/right/bottom + inner vertical & horizontal hairlines (zero double-strokes!)
    doc.save().lineWidth(gridWidth).strokeColor(gridStroke);
    doc.moveTo(left, rowY + rowHeight).lineTo(left + tableWidth, rowY + rowHeight).stroke();
    doc.moveTo(left, rowY).lineTo(left, rowY + rowHeight).stroke();
    doc.moveTo(left + tableWidth, rowY).lineTo(left + tableWidth, rowY + rowHeight).stroke();

    resolvedCols.forEach((col, i) => {
      const colW = columns[i];
      if (i > 0) {
        doc.moveTo(x, rowY).lineTo(x, rowY + rowHeight).stroke();
      }
      x += colW;
    });
    doc.restore();

    x = left;
    resolvedCols.forEach((col, i) => {
      const colW = columns[i];

      if (col.key === "image") {
        imgX = x;
        imgW = colW;
        x += colW;
        return;
      }

      const value = getField(shot, col.key);
      let fontSize = Math.round((isPortrait ? 8 : 10) * fontScale);
      if (col.key === "no") fontSize = Math.round((isPortrait ? 8.5 : 11) * fontScale);

      drawCell(doc, value, x, rowY, colW, rowHeight, {
        align: "center",
        size: fontSize,
        bold: col.key === "no",
        color: "#000000",
        padding: isPortrait ? 3.5 : 5,
      });
      x += colW;
    });

    if (image) {
      try {
        const box = fitAspect(imgW - imgPad * 2, rowHeight - imgPad * 2, projectRatio);
        const drawX = imgX + (imgW - box.width) / 2;
        doc.image(image, drawX, rowY + (rowHeight - box.height) / 2, {
          cover: [box.width, box.height],
          align: "center",
          valign: "center",
        });
      } catch {
        drawCell(doc, "图片无法加载", imgX, rowY, imgW, rowHeight, { size: 9, color: "#888888" });
      }
    } else {
      doc.rect(imgX + imgPad, rowY + imgPad, imgW - imgPad * 2, rowHeight - imgPad * 2).fill("#F3F4F5");
      drawCell(doc, "未添加图片", imgX, rowY, imgW, rowHeight, { size: 9, color: "#999999" });
    }
  };

  if (exportType === "拍摄计划") {
    const planEntries = buildOrderedPlanGroups(project, images, options?.selectedScenes);
    const planRowsPerPage = Math.max(1, Math.floor((footerY - 10 - (tableTop + headerHeight + 22)) / rowHeight));
    if (!planEntries.length) {
      pageHeader("暂无选中场次");
      footer(1);
      doc.end();
      return done;
    }
    planEntries.forEach(([scene, items], sIdx) => {
      const planMeta = project.shootPlans?.find((p) => p.scene === scene);
      const bannerText = scene === "未规划镜头"
        ? `未规划镜头 | 共 ${items.length} 个镜头`
        : [
            scene,
            [planMeta?.date, planMeta?.time, planMeta?.timeOfDay, planMeta?.interior].filter(Boolean).join(" "),
            planMeta?.location,
          ].filter(Boolean).join(" | ");
      if (sIdx > 0) footer(doc.bufferedPageRange().count);
      let sy = pageHeader(bannerText);
      let countOnScenePage = 0;
      if (!items.length) {
        doc.rect(left, sy, tableWidth, 90).lineWidth(0.6).strokeColor("#B0B5B9").stroke();
        drawCell(doc, "该场次暂无镜头", left, sy, tableWidth, 90, { size: 10, color: "#94A3B8" });
      } else {
        items.forEach(({ shot, image }) => {
          if (countOnScenePage >= planRowsPerPage) {
            footer(doc.bufferedPageRange().count);
            sy = pageHeader(bannerText);
            countOnScenePage = 0;
          }
          drawShotRow(shot, image, sy);
          sy += rowHeight;
          countOnScenePage++;
        });
      }
    });
    footer(doc.bufferedPageRange().count);
    doc.end();
    return done;
  }

  if (project.cover?.enabled) {
    const coverHeroSrc = project.cover.heroImage || project.shots[0]?.image;
    const rawCoverBuf = coverHeroSrc ? await rawImageBuffer(coverHeroSrc) : null;
    await drawCoverPage(doc, project, rawCoverBuf || images[0] || null);
  }

  let y = pageHeader();
  let countOnCurrentPage = 0;

  project.shots.forEach((shot, index) => {
    if (countOnCurrentPage >= rowsPerPage) {
      footer(doc.bufferedPageRange().count);
      y = pageHeader();
      countOnCurrentPage = 0;
    }

    drawShotRow(shot, images[index], y);

    y += rowHeight;
    countOnCurrentPage++;
  });

  footer(doc.bufferedPageRange().count);
  doc.end();
  return done;
}

function headerContrast(inputHex?: string) {
  const cleaned = (inputHex || "#000000").replace("#", "").toUpperCase();
  const hex = cleaned.length === 6 ? cleaned : "000000";
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  const isLight = (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.68;
  return {
    bg: `#${hex}`,
    fg: isLight ? "#111827" : "#FFFFFF",
    argb: `FF${hex}`,
    fgArgb: isLight ? "FF111827" : "FFFFFFFF",
    isLight,
  };
}

function excelColLetter(zeroIdx: number): string {
  let n = zeroIdx + 1;
  let out = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out || "A";
}

function getExcelColWidth(key: string, isPortrait: boolean, imgColChars: number): number {
  if (key === "image") return imgColChars;
  switch (key) {
    case "no": return isPortrait ? 6.5 : 8;
    case "shotSize": return isPortrait ? 9 : 11;
    case "movement": return isPortrait ? 11 : 13;
    case "duration": return isPortrait ? 9 : 11;
    case "content":
    case "description": return isPortrait ? 28 : 38;
    case "note": return isPortrait ? 20 : 26;
    case "sellingPoint": return isPortrait ? 14 : 18;
    case "props": return isPortrait ? 14 : 17;
    case "scene": return isPortrait ? 15 : 18;
    default: return isPortrait ? 14 : 18;
  }
}

async function makeExcel(project: ExportProject, exportType = "分镜", options?: ExportOptions) {
  if (exportType !== "分镜") return makeVisualExcel(project, exportType, options);
  const isPortrait = options?.orientation === "竖";
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "MediaStory";
  workbook.created = new Date();
  const sheet = workbook.addWorksheet("分镜", {
    pageSetup: {
      orientation: isPortrait ? "portrait" : "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      paperSize: 9,
      margins: { left: 0.25, right: 0.25, top: 0.35, bottom: 0.35, header: 0.15, footer: 0.15 },
      printTitlesRow: "1:4",
    },
    views: [{ state: "frozen", ySplit: 4, showGridLines: false }],
  });

  const resolvedCols = resolveColumns(options);
  const brandName = options?.brandLogo || project.client || "ulefone";
  const projectRatio = parseRatio(project.format);
  const fitMode = project.storyboardSettings?.imageFit === "适应" || project.storyboardSettings?.imageFit === "contain" ? "contain" : "cover";

  // Exact pt -> px -> Excel character-width geometry so thumbnails NEVER overflow row borders
  const excelRowH = isPortrait
    ? (options?.imageSize === "大" ? 88 : options?.imageSize === "中" ? 72 : 60)
    : (options?.imageSize === "大" ? 104 : options?.imageSize === "中" ? 86 : 72);
  const maxImgH = Math.max(40, Math.floor(excelRowH * 1.333) - 10);
  const maxImgW = isPortrait ? 140 : 185;
  const imgBox = fitAspect(maxImgW, maxImgH, projectRatio);
  const imgColChars = Math.max(14, Math.ceil((imgBox.width + 14) / 7.5));

  sheet.columns = resolvedCols.map((c) => ({
    key: c.key,
    width: getExcelColWidth(c.key, isPortrait, imgColChars),
  }));

  const colCount = Math.max(1, resolvedCols.length);
  const lastColLetter = excelColLetter(colCount - 1);
  const titleEndIdx = Math.min(colCount - 1, Math.max(0, Math.floor(colCount / 2) - 1));
  const titleEndLetter = excelColLetter(titleEndIdx);
  const rightStartIdx = Math.min(colCount - 1, titleEndIdx + 1);
  const rightStartLetter = excelColLetter(rightStartIdx);

  if (colCount >= 2) {
    sheet.mergeCells(`A1:${titleEndLetter}2`);
    sheet.mergeCells(`${rightStartLetter}1:${lastColLetter}1`);
    sheet.mergeCells(`${rightStartLetter}2:${lastColLetter}2`);
  } else {
    sheet.mergeCells("A1:A2");
  }

  const titleCell = sheet.getCell("A1");
  titleCell.value = project.name;
  titleCell.font = { name: "Noto Sans SC", size: 20, bold: true, color: { argb: "FF111827" } };
  titleCell.alignment = { vertical: "middle", horizontal: "left" };

  if (colCount >= 2) {
    const brandCell = sheet.getCell(`${rightStartLetter}1`);
    const customLogoBuf = project.cover?.brandLogoImage ? await rawImageBuffer(project.cover.brandLogoImage) : null;
    if (customLogoBuf) {
      try {
        const logoPng = await sharp(customLogoBuf).resize({ width: 220, height: 64, fit: "inside", withoutEnlargement: true }).png().toBuffer();
        const logoId = workbook.addImage({ buffer: logoPng as unknown as ExcelJS.Buffer, extension: "png" });
        const metaInfo = await sharp(logoPng).metadata();
        const lw = Math.min(110, Math.round(((metaInfo.width || 110) / Math.max(1, metaInfo.height || 30)) * 28));
        // Right-align logo precisely using actual column pixel widths so it never overflows
        let accPx = 0;
        let anchorCol = Math.max(0, colCount - 1);
        for (let ci = colCount - 1; ci >= 0; ci--) {
          const cw = Number(sheet.columns[ci]?.width || 14);
          const colPx = cw * 7.5 + 5;
          if (accPx + colPx >= lw + 8) {
            const offsetFromRight = lw + 8 - accPx;
            anchorCol = ci + Math.max(0, (colPx - offsetFromRight) / colPx);
            break;
          }
          accPx += colPx;
          anchorCol = ci;
        }
        sheet.addImage(logoId, {
          tl: { col: anchorCol, row: 0.12 },
          ext: { width: lw, height: 28 },
          editAs: "oneCell",
        });
      } catch {
        brandCell.value = brandName;
        brandCell.font = { name: "Noto Sans SC", size: 18, bold: true, italic: true, color: { argb: "FFF3A600" } };
        brandCell.alignment = { vertical: "middle", horizontal: "right" };
      }
    } else {
      brandCell.value = brandName;
      brandCell.font = { name: "Noto Sans SC", size: 18, bold: true, italic: true, color: { argb: "FFF3A600" } };
      brandCell.alignment = { vertical: "middle", horizontal: "right" };
    }

    const metaCell = sheet.getCell(`${rightStartLetter}2`);
    metaCell.value = `画幅比 ${project.format || "16:9"}   |   总镜头数 ${project.shots.length}个   |   总时长 ${totalDuration(project)}秒`;
    metaCell.font = { name: "Noto Sans SC", size: 9.5, color: { argb: "FF555555" } };
    metaCell.alignment = { vertical: "middle", horizontal: "right" };
  }

  sheet.getRow(1).height = 32;
  sheet.getRow(2).height = 20;
  sheet.getRow(3).height = 8;

  const header = sheet.getRow(4);
  header.values = resolvedCols.map((c) => c.key === "image" ? "画面" : c.label);
  header.height = 28;
  const rawHeaderHex = (options?.headerColor || "#000000").replace("#", "").toUpperCase();
  const headerHex = rawHeaderHex.length === 6 ? rawHeaderHex : "000000";
  const headerArgb = `FF${headerHex}`;
  const hR = parseInt(headerHex.slice(0, 2), 16);
  const hG = parseInt(headerHex.slice(2, 4), 16);
  const hB = parseInt(headerHex.slice(4, 6), 16);
  const headerFontArgb = (0.299 * hR + 0.587 * hG + 0.114 * hB) / 255 > 0.68 ? "FF111827" : "FFFFFFFF";

  for (let c = 1; c <= colCount; c++) {
    const cell = header.getCell(c);
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: headerArgb } };
    cell.font = { name: "Noto Sans SC", size: 10.5, bold: true, color: { argb: headerFontArgb } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = {
      top: { style: "thin", color: { argb: headerArgb } },
      bottom: { style: "thin", color: { argb: headerArgb } },
      left: { style: "thin", color: { argb: headerArgb } },
      right: { style: "thin", color: { argb: headerArgb } },
    };
  }

  const images = await Promise.all(project.shots.map((shot) => imageBuffer(shot.image, projectRatio, fitMode)));
  const rowsPerPage = isPortrait
    ? (options?.imageSize === "大" ? 8 : options?.imageSize === "中" ? 10 : 13)
    : (options?.imageSize === "大" ? 4 : options?.imageSize === "中" ? 5 : 6);
  const durationColIdx = resolvedCols.findIndex((c) => c.key === "duration");

  project.shots.forEach((shot, index) => {
    const rowNumber = index + 5;
    const row = sheet.getRow(rowNumber);
    const values: (number | string | null)[] = new Array(colCount).fill(null);
    let imageColIdx = -1;

    resolvedCols.forEach((col, colIdx) => {
      if (col.key === "image") {
        imageColIdx = colIdx;
        return;
      }
      if (col.key === "no") {
        values[colIdx] = Number(shot.no) || index + 1;
        return;
      }
      if (col.key === "duration") {
        values[colIdx] = shot.duration !== undefined && shot.duration !== null && shot.duration !== 0 ? Number(shot.duration) : 0;
        return;
      }
      values[colIdx] = getField(shot, col.key);
    });

    row.values = values;
    row.height = excelRowH;
    const isOdd = index % 2 === 1;
    for (let c = 1; c <= colCount; c++) {
      const cell = row.getCell(c);
      const isNo = resolvedCols[c - 1]?.key === "no";
      cell.font = { name: "Noto Sans SC", size: 10, bold: isNo, color: { argb: "FF18181B" } };
      cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
      if (isOdd) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF7F8FA" } };
      }
      cell.border = {
        top: { style: "thin", color: { argb: "FF9CA3AF" } },
        left: { style: "thin", color: { argb: "FF9CA3AF" } },
        bottom: { style: "thin", color: { argb: "FF9CA3AF" } },
        right: { style: "thin", color: { argb: "FF9CA3AF" } },
      };
    }

    const image = images[index];
    if (image && imageColIdx >= 0) {
      const imageId = workbook.addImage({ buffer: image as unknown as ExcelJS.Buffer, extension: "jpeg" });
      sheet.addImage(imageId, {
        tl: { col: imageColIdx + 0.06, row: rowNumber - 0.94 },
        ext: { width: imgBox.width, height: imgBox.height },
        editAs: "oneCell",
      });
    } else if (imageColIdx >= 0) {
      const imgCell = sheet.getCell(rowNumber, imageColIdx + 1);
      imgCell.value = "未添加图片";
      imgCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3F4F5" } };
      imgCell.font = { name: "Noto Sans SC", size: 9.5, color: { argb: "FF9CA3AF" } };
    }
    if ((index + 1) % rowsPerPage === 0 && index < project.shots.length - 1) row.addPageBreak();
  });

  // Live Excel formula summary row (=SUM for 时长 & count for 镜数)
  if (project.shots.length > 0) {
    const sumRowNum = project.shots.length + 5;
    const sumRow = sheet.getRow(sumRowNum);
    sumRow.height = 24;
    for (let c = 1; c <= colCount; c++) {
      const cell = sumRow.getCell(c);
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
      cell.font = { name: "Noto Sans SC", size: 10, bold: true, color: { argb: "FF18181B" } };
      cell.alignment = { vertical: "middle", horizontal: "center" };
      cell.border = {
        top: { style: "thin", color: { argb: "FF9CA3AF" } },
        bottom: { style: "thin", color: { argb: "FF9CA3AF" } },
        left: { style: "thin", color: { argb: "FF9CA3AF" } },
        right: { style: "thin", color: { argb: "FF9CA3AF" } },
      };
    }
    sumRow.getCell(1).value = "合计";
    if (durationColIdx >= 0) {
      const durCol = excelColLetter(durationColIdx);
      sumRow.getCell(durationColIdx + 1).value = {
        formula: `SUM(${durCol}5:${durCol}${project.shots.length + 4})`,
        result: totalDuration(project),
      };
      sumRow.getCell(durationColIdx + 1).numFmt = '0.##"秒"';
    }
    if (colCount >= 2 && resolvedCols[1]?.key === "image") {
      sumRow.getCell(2).value = `共 ${project.shots.length} 镜`;
    }
    sheet.pageSetup.printArea = `A1:${lastColLetter}${sumRowNum}`;
  } else {
    sheet.pageSetup.printArea = `A1:${lastColLetter}4`;
  }

  sheet.autoFilter = { from: "A4", to: `${lastColLetter}${Math.max(4, project.shots.length + 4)}` };
  sheet.headerFooter.oddFooter =
    `&L&KFFC400${brandName}&R${project.name} · 分镜 · &P / &N`;
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

async function makeVisualPdf(project: ExportProject, exportType: string, options?: ExportOptions) {
  const isPortrait = options?.orientation === "竖";
  const pageWidth = isPortrait ? 595.28 : 841.89;
  const pageHeight = isPortrait ? 841.89 : 595.28;
  const doc = new PDFDocument({
    autoFirstPage: false,
    bufferPages: true,
    font: fontPath,
    size: "A4",
    layout: isPortrait ? "portrait" : "landscape",
    margins: { top: 24, right: 28, bottom: 24, left: 28 },
    info: { Title: `${project.name} - ${exportType}`, Author: "MediaStory" },
  } as PDFKit.PDFDocumentOptions & { font: string });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
  const projectRatio = parseRatio(project.format);
  const fitMode = project.storyboardSettings?.imageFit === "适应" || project.storyboardSettings?.imageFit === "contain" ? "contain" : "cover";
  const images = await Promise.all(project.shots.map((shot) => imageBuffer(shot.image, projectRatio, fitMode)));
  const brandName = options?.brandLogo || project.client || "MediaStory";
  let pageNo = 0;
  const page = () => {
    doc.addPage();
    pageNo += 1;
    if (pageNo === 1) {
      doc.font(fontPath).fillColor("#111").fontSize(18).text(project.name, 28, 27);
      doc.fillColor("#FFCA18").fontSize(19).text(brandName, pageWidth - 232, 25, { width: 204, align: "right" });
      doc.fillColor("#252525").fontSize(7.5).text(
        `画幅比 ${project.format || "16:9"}   |   总镜头数 ${project.shots.length}个   |   总时长 ${totalDuration(project)}秒`,
        pageWidth - 342, 62, { width: 314, align: "right" },
      );
    }
  };
  const footer = () => {
    doc.font(fontPath).fillColor("#FFCA18").fontSize(8).text(brandName, 28, pageHeight - 40);
    doc.fillColor("#222").fontSize(7).text(`${project.name} · ${exportType} · ${pageNo}`, pageWidth - 232, pageHeight - 40, { width: 204, align: "right" });
  };

  page();
  if (exportType === "故事板") {
    const cols = isPortrait ? 3 : 5;
    const rows = 3;
    const perPage = cols * rows;
    const marginX = 24;
    const gapX = 8;
    const gapY = 8;
    const startY = 82;
    const availW = pageWidth - marginX * 2;
    const availH = pageHeight - 46 - startY;
    const cardWidth = (availW - gapX * (cols - 1)) / cols;
    const cardHeight = (availH - gapY * (rows - 1)) / rows;
    const imgW = cardWidth - 8;
    const imgH = Math.min(cardHeight * 0.56, imgW / Math.max(0.5, projectRatio));

    project.shots.forEach((shot, index) => {
      if (index > 0 && index % perPage === 0) { footer(); page(); }
      const local = index % perPage;
      const col = local % cols;
      const row = Math.floor(local / cols);
      const startY = pageNo === 1 ? 82 : 34;
      const availH = pageHeight - 46 - startY;
      const cardHeight = (availH - gapY * (rows - 1)) / rows;
      const x = marginX + col * (cardWidth + gapX);
      const y = startY + row * (cardHeight + gapY);
      doc.roundedRect(x, y, cardWidth, cardHeight, 5).lineWidth(0.55).strokeColor("#CBD5E1").stroke();
      if (images[index]) {
        try {
          const box = fitAspect(imgW, imgH, projectRatio);
          doc.image(images[index]!, x + 4 + (imgW - box.width) / 2, y + 4 + (imgH - box.height) / 2, {
            cover: [box.width, box.height], align: "center", valign: "center",
          });
        } catch {}
      } else {
        doc.rect(x + 4, y + 4, imgW, imgH).fill("#F1F5F9");
      }
      const metaY = y + imgH + 7;
      doc.font(fontPath).fillColor("#64748B").fontSize(7).text(
        `镜头 ${shot.no} · ${shot.shotSize || "未设置"} · ${shot.duration || 0}s`,
        x + 5, metaY, { width: cardWidth - 10 },
      );
      const descY = metaY + 12;
      const descH = Math.max(18, y + cardHeight - descY - 4);
      doc.fillColor("#0F172A").fontSize(7.5).text(
        shot.description || "暂无内容",
        x + 5, descY, { width: cardWidth - 10, height: descH, ellipsis: true, lineGap: 1.5 },
      );
    });
  } else if (exportType === "拍摄计划") {
    const filteredGroups = buildOrderedPlanGroups(project, images, options?.selectedScenes);
    const entries = filteredGroups.flatMap(([scene, items]) =>
      Array.from({ length: Math.max(1, Math.ceil(items.length / 5)) }, (_, index) => [
        `${scene}${index ? "（续）" : ""}`,
        items.slice(index * 5, index * 5 + 5),
      ] as [string, Array<{ shot: ExportShot; image: Buffer | null }>]),
    );
    entries.forEach(([scene, items], groupIndex) => {
      if (groupIndex > 0 && groupIndex % 3 === 0) { footer(); page(); }
      const col = groupIndex % 3;
      const x = 28 + col * 263;
      const y = 96;
      const contrast = headerContrast(options?.headerColor || yellow);
      doc.roundedRect(x, y, 252, 34, 5).fill(contrast.bg);
      doc.font(fontBoldPath).fillColor(contrast.fg).fontSize(10).text(scene, x + 9, y + 9, { width: 140 });
      doc.font(fontPath).fillColor(contrast.fg).fontSize(6.5).text(`${project.dueDate || "待定"} · ${items.length}镜`, x + 150, y + 11, { width: 92, align: "right" });
      let itemY = y + 34;
      items.forEach(({ shot, image }, itemIdx) => {
        if (itemIdx % 2 === 1) {
          doc.rect(x, itemY, 252, 78).fill("#F7F8FA");
        }
        doc.rect(x, itemY, 252, 78).lineWidth(0.5).strokeColor("#9CA3AF").stroke();
        if (image) {
          try {
            const box = fitAspect(66, 64, projectRatio);
            doc.image(image, x + 35 + (66 - box.width) / 2, itemY + 7 + (64 - box.height) / 2, {
              cover: [box.width, box.height], align: "center", valign: "center",
            });
          } catch {}
        } else doc.rect(x + 35, itemY + 7, 66, 64).fill("#F0F2F3");
        doc.font(fontBoldPath).fillColor("#18181B").fontSize(7.5).text(`镜头 ${shot.no}`, x + 4, itemY + 31, { width: 28, align: "center" });
        doc.font(fontPath).fillColor("#18181B").fontSize(6.5).text(shot.description || "暂无内容", x + 106, itemY + 10, { width: 100, height: 48, ellipsis: true });
        doc.fillColor("#71717A").fontSize(6).text(shot.shotSize || "未设置", x + 207, itemY + 20, { width: 40, align: "center" });
        doc.text(`${shot.duration || 0}秒`, x + 207, itemY + 42, { width: 40, align: "center" });
        itemY += 78;
      });
    });
  } else {
    const notices = project.notices || [];
    const marginX = 28;
    const innerW = pageWidth - marginX * 2;
    if (!notices.length) {
      doc.rect(marginX, 100, innerW, 195).lineWidth(0.7).strokeColor("#AEB4B7").stroke();
      drawCell(doc, "暂无拍摄通告", marginX, 100, innerW, 195, { size: 14 });
    } else {
      const resolvedCols = resolveColumns(options);
      const rawSum = resolvedCols.reduce((sum, c) => sum + (c.width || 100), 0) || 1;
      const tableCols = resolvedCols.map((c) => Math.round(((c.width || 100) / rawSum) * innerW));
      const diff = innerW - tableCols.reduce((s, w) => s + w, 0);
      if (tableCols.length > 0) tableCols[tableCols.length - 1] += diff;
      const contrast = headerContrast(options?.headerColor);
      const headerBg = contrast.bg;
      const headerFg = contrast.fg;

      notices.forEach((notice, nIdx) => {
        if (nIdx > 0) {
          footer();
          page();
        }
        let curY = 84;
        const director =
          notice.people?.find((p) => p.role.includes("导演") && p.name)?.name ||
          project.cover?.director ||
          "待定";

        // Top info grid
        const colW1 = 110;
        const colW2 = (innerW - colW1 * 2) / 2;
        const infoRows: Array<[string, string, string, string]> = [
          ["拍摄日期 Shoot Day", notice.date || "待定", "第一镜 1st Roll", notice.firstRoll || "待定"],
          ["拍摄地点 Location", notice.location || "待定", "天气 Weather", notice.weather || "待定"],
          ["导演 Director", director, "通告标题 Title", notice.title || project.name],
        ];
        infoRows.forEach(([l1, v1, l2, v2]) => {
          const rh = 24;
          doc.rect(marginX, curY, colW1, rh).fill("#F7F8FA");
          doc.rect(marginX + colW1 + colW2, curY, colW1, rh).fill("#F7F8FA");
          doc.rect(marginX, curY, colW1, rh).lineWidth(0.5).strokeColor("#9CA3AF").stroke();
          drawCell(doc, l1, marginX, curY, colW1, rh, { align: "left", size: 8.5, color: "#334155", bold: true, padding: 6 });
          doc.rect(marginX + colW1, curY, colW2, rh).lineWidth(0.5).strokeColor("#9CA3AF").stroke();
          drawCell(doc, v1, marginX + colW1, curY, colW2, rh, { align: "left", size: 8.5, color: "#0F172A", padding: 6 });
          doc.rect(marginX + colW1 + colW2, curY, colW1, rh).lineWidth(0.5).strokeColor("#9CA3AF").stroke();
          drawCell(doc, l2, marginX + colW1 + colW2, curY, colW1, rh, { align: "left", size: 8.5, color: "#334155", bold: true, padding: 6 });
          doc.rect(marginX + colW1 * 2 + colW2, curY, colW2, rh).lineWidth(0.5).strokeColor("#9CA3AF").stroke();
          drawCell(doc, v2, marginX + colW1 * 2 + colW2, curY, colW2, rh, { align: "left", size: 8.5, color: "#0F172A", padding: 6 });
          curY += rh;
        });

        const drawPairTable = (title: string, headers: [string, string, string], items: Array<{ name: string; callTime: string; location: string }>) => {
          curY += 12;
          doc.font(fontBoldPath).fillColor("#0F172A").fontSize(11).text(title, marginX, curY, { width: innerW, align: "center" });
          curY += 18;
          const halfW = innerW / 2;
          const cWidths = [halfW * 0.28, halfW * 0.24, halfW * 0.48];
          const hh = 22;
          doc.rect(marginX, curY, innerW, hh).fill(headerBg);
          let cx = marginX;
          [0, 1].forEach(() => {
            headers.forEach((h, i) => {
              drawCell(doc, h, cx, curY, cWidths[i], hh, { size: 8.5, color: headerFg, bold: true, align: "center" });
              cx += cWidths[i];
            });
          });
          curY += hh;
          const rowCount = Math.max(1, Math.ceil(items.length / 2));
          for (let r = 0; r < rowCount; r++) {
            const rh = 20;
            if (curY + rh > pageHeight - 48) {
              footer();
              page();
              curY = 84;
            }
            if (r % 2 === 1) doc.rect(marginX, curY, innerW, rh).fill("#F7F8FA");
            const leftItem = items[r * 2];
            const rightItem = items[r * 2 + 1];
            let rx = marginX;
            [leftItem, rightItem].forEach((it) => {
              const vals = [it?.name || "", it?.callTime || "", it?.location || ""];
              vals.forEach((val, i) => {
                doc.rect(rx, curY, cWidths[i], rh).lineWidth(0.5).strokeColor("#9CA3AF").stroke();
                drawCell(doc, val, rx, curY, cWidths[i], rh, { align: "left", size: 8, color: "#0F172A", padding: 5 });
                rx += cWidths[i];
              });
            });
            curY += rh;
          }
    };

        drawPairTable("分组通告 Crew Call", ["工作组", "到场时间", "地点"], notice.crewCalls || []);
        drawPairTable("演员通告 Actor Call", ["演员", "到场时间", "地点"], notice.actorCalls || []);

        // Combined Schedule Table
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

        curY += 12;
        doc.font(fontBoldPath).fillColor("#0F172A").fontSize(11).text("拍摄与日程 Schedule", marginX, curY, { width: innerW, align: "center" });
        curY += 18;
        const schCols = [innerW * 0.12, innerW * 0.22, innerW * 0.10, innerW * 0.10, innerW * 0.46];
        const schHeaders = ["时间", "场次", "日/夜", "内/外景", "备注"];
        const drawScheduleHeader = () => {
          doc.rect(marginX, curY, innerW, 22).fill(headerBg);
          let sx = marginX;
          schHeaders.forEach((h, i) => {
            drawCell(doc, h, sx, curY, schCols[i], 22, { size: 8.5, color: headerFg, bold: true, align: "center" });
            sx += schCols[i];
          });
          curY += 22;
    };
        drawScheduleHeader();
        const rowsToDraw = scheduleRows.length
          ? scheduleRows
          : [{ time: "", scene: "暂未选择拍摄计划或日程", timeOfDay: "", interior: "", note: "", startSort: "" }];
        rowsToDraw.forEach((sr, srIdx) => {
          const rh = 20;
          if (curY + rh > pageHeight - 48) {
            footer();
            page();
            curY = 84;
            drawScheduleHeader();
          }
          if (srIdx % 2 === 1) doc.rect(marginX, curY, innerW, rh).fill("#F7F8FA");
          let sx = marginX;
          [sr.time, sr.scene, sr.timeOfDay, sr.interior, sr.note].forEach((val, i) => {
            doc.rect(sx, curY, schCols[i], rh).lineWidth(0.5).strokeColor("#9CA3AF").stroke();
            drawCell(doc, val, sx, curY, schCols[i], rh, { align: "left", size: 8, color: "#0F172A", padding: 5 });
            sx += schCols[i];
          });
          curY += rh;
        });

        if (notice.note?.trim()) {
          curY += 10;
          if (curY + 28 > pageHeight - 48) {
            footer();
            page();
            curY = 84;
          }
          doc.font(fontPath).fillColor("#475569").fontSize(8.5).text(`备注：${notice.note}`, marginX, curY, { width: innerW });
        }

        // Attached Shooting Plan Shot Tables for each selected scene
        const attachedPlans = (notice.planSchedules || []).filter((ps) => ps.scene?.trim());
        attachedPlans.forEach((ps) => {
          const sceneShots = project.shots
            .map((shot, idx) => ({ shot, image: images[idx] }))
            .filter(({ shot }) => shot.scene === ps.scene);
          if (!sceneShots.length) return;

          const planMeta = project.shootPlans?.find((p) => p.scene === ps.scene);
          const bannerMeta = [
            ps.scene,
            [planMeta?.date || notice.date, ps.startTime || planMeta?.time].filter(Boolean).join(" "),
            planMeta?.location || notice.location,
          ]
            .filter(Boolean)
            .join(" | ");

          const drawSceneHeader = () => {
            footer();
            page();
            let ty = pageNo === 1 ? 82 : 34;
            doc.rect(marginX, ty, innerW, 24).fill(headerBg);
            let hx = marginX;
            resolvedCols.forEach((col, i) => {
              drawCell(doc, col.label, hx, ty, tableCols[i], 24, { size: 9, color: headerFg, bold: true, align: "center" });
              hx += tableCols[i];
            });
            ty += 24;
            doc.rect(marginX, ty, innerW, 22).fill("#2D3136");
            drawCell(doc, bannerMeta, marginX, ty, innerW, 22, { size: 9, color: "#FFFFFF", bold: true, align: "center" });
            return ty + 22;
    };

          let sy = drawSceneHeader();
          const rowH = 68;
          sceneShots.forEach(({ shot, image }, sIdx) => {
            if (sy + rowH > pageHeight - 46) {
              sy = drawSceneHeader();
            }
            if (sIdx % 2 === 1) doc.rect(marginX, sy, innerW, rowH).fill("#F7F8FA");
            let cx = marginX;
            let imgX = marginX;
            let imgW = 110;
            resolvedCols.forEach((col, i) => {
              const colW = tableCols[i];
              doc.rect(cx, sy, colW, rowH).lineWidth(0.5).strokeColor("#9CA3AF").stroke();
              if (col.key === "image") {
                imgX = cx;
                imgW = colW;
                cx += colW;
                return;
              }
              drawCell(doc, getField(shot, col.key), cx, sy, colW, rowH, {
                align: "center",
                size: col.key === "no" ? 10 : 9,
                color: "#18181B",
                bold: col.key === "no",
                padding: 4,
              });
              cx += colW;
            });
            if (image) {
              try {
                const box = fitAspect(imgW - 8, rowH - 8, projectRatio);
                doc.image(image, imgX + (imgW - box.width) / 2, sy + (rowH - box.height) / 2, {
                  cover: [box.width, box.height],
                  align: "center",
                  valign: "center",
                });
              } catch {}
            } else {
              doc.rect(imgX + 4, sy + 4, imgW - 8, rowH - 8).fill("#F3F4F5");
              drawCell(doc, "未添加图片", imgX, sy, imgW, rowH, { size: 8.5, color: "#999999" });
            }
            sy += rowH;
          });
        });
      });
    }
  }
  footer();
  doc.end();
  return done;
}

async function makeVisualExcel(project: ExportProject, exportType: string, options?: ExportOptions) {
  const isPortrait = options?.orientation === "竖";
  const brandName = options?.brandLogo || project.client || "ulefone";
  const contrast = headerContrast(options?.headerColor);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "MediaStory";
  const sheet = workbook.addWorksheet(exportType, {
    pageSetup: {
      orientation: isPortrait ? "portrait" : "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9,
      margins: { left: 0.25, right: 0.25, top: 0.35, bottom: 0.35, header: 0.15, footer: 0.15 },
      printTitlesRow: "1:2",
    },
    views: [{ state: "frozen", ySplit: 3, showGridLines: false }],
  });

  const colCount = exportType === "故事板" ? (isPortrait ? 4 : 5) : exportType === "拍摄计划" ? 9 : 8;
  const lastColLetter = excelColLetter(colCount - 1);
  const titleEndLetter = excelColLetter(Math.max(0, Math.floor(colCount / 2) - 1));
  const rightStartLetter = excelColLetter(Math.min(colCount - 1, Math.floor(colCount / 2)));

  sheet.columns = exportType === "拍摄计划"
    ? [
        { width: 17 }, { width: 28 }, { width: 13 },
        { width: 17 }, { width: 28 }, { width: 13 },
        { width: 17 }, { width: 28 }, { width: 13 },
      ]
    : exportType === "故事板"
      ? Array.from({ length: colCount }, () => ({ width: isPortrait ? 25 : 28 }))
      : [{ width: 11 }, { width: 24 }, { width: 13 }, { width: 13 }, { width: 32 }, { width: 22 }, { width: 18 }, { width: 18 }];

  sheet.mergeCells(`A1:${titleEndLetter}2`);
  sheet.getCell("A1").value = project.name;
  sheet.getCell("A1").font = { name: "Noto Sans SC", size: 20, bold: true, color: { argb: "FF111827" } };
  sheet.getCell("A1").alignment = { vertical: "middle", horizontal: "left" };

  sheet.mergeCells(`${rightStartLetter}1:${lastColLetter}1`);
  sheet.mergeCells(`${rightStartLetter}2:${lastColLetter}2`);
  const brandCell = sheet.getCell(`${rightStartLetter}1`);
  const customLogoBuf = project.cover?.brandLogoImage ? await rawImageBuffer(project.cover.brandLogoImage) : null;
  let embeddedLogo = false;
  if (customLogoBuf) {
    try {
      const logoPng = await sharp(customLogoBuf).resize({ width: 220, height: 64, fit: "inside", withoutEnlargement: true }).png().toBuffer();
      const logoId = workbook.addImage({ buffer: logoPng as unknown as ExcelJS.Buffer, extension: "png" });
      const metaInfo = await sharp(logoPng).metadata();
      const lw = Math.min(110, Math.round(((metaInfo.width || 110) / Math.max(1, metaInfo.height || 30)) * 28));
      let accPx = 0;
      let anchorCol = Math.max(0, colCount - 1);
      for (let ci = colCount - 1; ci >= 0; ci--) {
        const colPx = Number(sheet.columns[ci]?.width || 14) * 7.5 + 5;
        if (accPx + colPx >= lw + 8) {
          anchorCol = ci + Math.max(0, (colPx - (lw + 8 - accPx)) / colPx);
          break;
        }
        accPx += colPx;
        anchorCol = ci;
      }
      sheet.addImage(logoId, { tl: { col: anchorCol, row: 0.12 }, ext: { width: lw, height: 28 }, editAs: "oneCell" });
      embeddedLogo = true;
    } catch {}
  }
  if (!embeddedLogo) {
    brandCell.value = brandName;
    brandCell.font = { name: "Noto Sans SC", size: 18, bold: true, italic: true, color: { argb: "FFF3A600" } };
    brandCell.alignment = { vertical: "middle", horizontal: "right" };
  }
  const metaCell = sheet.getCell(`${rightStartLetter}2`);
  metaCell.value = `画幅比 ${project.format || "16:9"}   |   总镜头数 ${project.shots.length}个   |   总时长 ${totalDuration(project)}秒`;
  metaCell.font = { name: "Noto Sans SC", size: 9.5, color: { argb: "FF555555" } };
  metaCell.alignment = { vertical: "middle", horizontal: "right" };
  sheet.getRow(1).height = 32;
  sheet.getRow(2).height = 20;
  sheet.getRow(3).height = 8;

  const projectRatio = parseRatio(project.format);
  const fitMode = project.storyboardSettings?.imageFit === "适应" || project.storyboardSettings?.imageFit === "contain" ? "contain" : "cover";
  const images = await Promise.all(project.shots.map((shot) => imageBuffer(shot.image, projectRatio, fitMode)));

  const thinBorder = {
    top: { style: "thin" as const, color: { argb: "FF9CA3AF" } },
    left: { style: "thin" as const, color: { argb: "FF9CA3AF" } },
    bottom: { style: "thin" as const, color: { argb: "FF9CA3AF" } },
    right: { style: "thin" as const, color: { argb: "FF9CA3AF" } },
  };
  const headerBorder = {
    top: { style: "thin" as const, color: { argb: contrast.argb } },
    left: { style: "thin" as const, color: { argb: contrast.argb } },
    bottom: { style: "thin" as const, color: { argb: contrast.argb } },
    right: { style: "thin" as const, color: { argb: contrast.argb } },
  };

  if (exportType === "拍摄计划") {
    const planContrast = headerContrast(options?.headerColor || yellow);
    const filteredGroups = buildOrderedPlanGroups(project, images, options?.selectedScenes);
    const blocks = filteredGroups.flatMap(([scene, items]) =>
      Array.from({ length: Math.max(1, Math.ceil(items.length / 5)) }, (_, index) => ({
        scene: `${scene}${index ? "（续）" : ""}`,
        items: items.slice(index * 5, index * 5 + 5),
      })),
    );
    const pages = Array.from({ length: Math.max(1, Math.ceil(blocks.length / 3)) }, (_, index) =>
      blocks.slice(index * 3, index * 3 + 3),
    );
    pages.forEach((pageBlocks, pageIndex) => {
      const startRow = 4 + pageIndex * 7;
      sheet.getRow(startRow).height = 28;
      pageBlocks.forEach((block, blockIndex) => {
        const startCol = 1 + blockIndex * 3;
        sheet.mergeCells(startRow, startCol, startRow, startCol + 2);
        const hc = sheet.getCell(startRow, startCol);
        hc.value = `${block.scene}  ·  ${project.dueDate || "待定"}  ·  ${block.items.length}镜`;
        hc.fill = { type: "pattern", pattern: "solid", fgColor: { argb: planContrast.argb } };
        hc.font = { name: "Noto Sans SC", size: 10.5, bold: true, color: { argb: planContrast.fgArgb } };
        hc.alignment = { vertical: "middle", horizontal: "center" };
        hc.border = headerBorder;
        block.items.forEach(({ shot, image }, itemIndex) => {
          const rowNo = startRow + itemIndex + 1;
          const row = sheet.getRow(rowNo);
          row.height = 72;
          const isOdd = itemIndex % 2 === 1;
          const cImg = sheet.getCell(rowNo, startCol);
          const cDesc = sheet.getCell(rowNo, startCol + 1);
          const cMeta = sheet.getCell(rowNo, startCol + 2);
          cDesc.value = `镜头 ${shot.no}\n${shot.description || "暂无内容"}`;
          cMeta.value = `${shot.shotSize || "未设置"}\n${Number(shot.duration) || 0}秒\n${shot.status || "待拍摄"}`;
          [cImg, cDesc, cMeta].forEach((cell) => {
            cell.font = { name: "Noto Sans SC", size: 9.5, color: { argb: "FF18181B" } };
            cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
            cell.border = thinBorder;
            if (isOdd) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF7F8FA" } };
          });
          if (image) {
            const imageId = workbook.addImage({ buffer: image as unknown as ExcelJS.Buffer, extension: "jpeg" });
            const box = fitAspect(116, 84, projectRatio);
            sheet.addImage(imageId, {
              tl: { col: startCol - 0.94, row: rowNo - 0.94 },
              ext: { width: box.width, height: box.height }, editAs: "oneCell",
            });
          } else {
            cImg.value = "未添加图片";
            cImg.font = { name: "Noto Sans SC", size: 9, color: { argb: "FF9CA3AF" } };
            cImg.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3F4F5" } };
          }
        });
      });
      if (pageIndex < pages.length - 1) sheet.getRow(startRow + 5).addPageBreak();
    });
  } else if (exportType === "故事板") {
    const imgBox = fitAspect(isPortrait ? 168 : 192, isPortrait ? 96 : 108, projectRatio);
    const perPage = isPortrait ? 12 : 15;
    project.shots.forEach((shot, index) => {
      const col = (index % colCount) + 1;
      const block = Math.floor(index / colCount);
      const imageRow = 4 + block * 4;
      sheet.getRow(imageRow).height = isPortrait ? 82 : 94;
      sheet.getRow(imageRow + 1).height = 22;
      sheet.getRow(imageRow + 2).height = 44;
      sheet.getRow(imageRow + 3).height = 22;

      const cImg = sheet.getCell(imageRow, col);
      const cMeta = sheet.getCell(imageRow + 1, col);
      const cDesc = sheet.getCell(imageRow + 2, col);
      const cNo = sheet.getCell(imageRow + 3, col);

      cMeta.value = `${shot.shotSize || "未设置"} · ${Number(shot.duration) || 0}秒`;
      cDesc.value = shot.description || "暂无内容";
      cNo.value = `镜头 ${shot.no}`;

      cImg.border = thinBorder;
      cMeta.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF7F8FA" } };
      cMeta.font = { name: "Noto Sans SC", size: 9.5, color: { argb: "FF52525B" } };
      cMeta.alignment = { vertical: "middle", horizontal: "center" };
      cMeta.border = thinBorder;

      cDesc.font = { name: "Noto Sans SC", size: 9.5, color: { argb: "FF18181B" } };
      cDesc.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
      cDesc.border = thinBorder;

      cNo.fill = { type: "pattern", pattern: "solid", fgColor: { argb: contrast.argb } };
      cNo.font = { name: "Noto Sans SC", size: 9.5, bold: true, color: { argb: contrast.fgArgb } };
      cNo.alignment = { vertical: "middle", horizontal: "center" };
      cNo.border = headerBorder;

      if (images[index]) {
        const imageId = workbook.addImage({ buffer: images[index] as unknown as ExcelJS.Buffer, extension: "jpeg" });
        sheet.addImage(imageId, {
          tl: { col: col - 0.94, row: imageRow - 0.94 },
          ext: { width: imgBox.width, height: imgBox.height }, editAs: "oneCell",
        });
      } else {
        cImg.value = "未添加图片";
        cImg.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3F4F5" } };
        cImg.font = { name: "Noto Sans SC", size: 9, color: { argb: "FF9CA3AF" } };
        cImg.alignment = { vertical: "middle", horizontal: "center" };
      }
      if ((index + 1) % perPage === 0 && index < project.shots.length - 1) sheet.getRow(imageRow + 3).addPageBreak();
    });
  } else {
    let rowNo = 4;
    (project.notices || []).forEach((notice) => {
      sheet.mergeCells(rowNo, 1, rowNo, 8);
      const tCell = sheet.getCell(rowNo, 1);
      tCell.value = notice.title;
      tCell.font = { name: "Noto Sans SC", size: 14, bold: true, color: { argb: contrast.fgArgb } };
      tCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: contrast.argb } };
      tCell.alignment = { vertical: "middle", horizontal: "center" };
      tCell.border = headerBorder;
      sheet.getRow(rowNo).height = 30;

      const infoRow = sheet.getRow(rowNo + 1);
      infoRow.height = 24;
      infoRow.values = ["拍摄日期", notice.date || "待定", "第一镜时间", notice.firstRoll || "待定", "拍摄地点", notice.location || "待定", "天气", notice.weather || "待定"];
      for (let c = 1; c <= 8; c++) {
        const cell = infoRow.getCell(c);
        const isLabel = c % 2 === 1;
        cell.font = { name: "Noto Sans SC", size: 9.5, bold: isLabel, color: { argb: isLabel ? "FF334155" : "FF18181B" } };
        cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
        cell.border = thinBorder;
        if (isLabel) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF7F8FA" } };
      }

      sheet.mergeCells(rowNo + 2, 1, rowNo + 2, 8);
      const noteCell = sheet.getCell(rowNo + 2, 1);
      noteCell.value = notice.note ? `备注：${notice.note}` : "";
      noteCell.font = { name: "Noto Sans SC", size: 9.5, color: { argb: "FF475569" } };
      noteCell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
      noteCell.border = thinBorder;
      sheet.getRow(rowNo + 2).height = notice.note ? 26 : 10;
      rowNo += 4;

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

      if (scheduleRows.length) {
        const sh = sheet.getRow(rowNo);
        sh.height = 24;
        sh.values = ["时间", "场次", "日/夜", "内/外景", "备注", "", "", ""];
        sheet.mergeCells(rowNo, 5, rowNo, 8);
        for (let c = 1; c <= 8; c++) {
          const cell = sh.getCell(c);
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: contrast.argb } };
          cell.font = { name: "Noto Sans SC", size: 10, bold: true, color: { argb: contrast.fgArgb } };
          cell.alignment = { vertical: "middle", horizontal: "center" };
          cell.border = headerBorder;
        }
        rowNo += 1;
        scheduleRows.forEach((sr, idx) => {
          const r = sheet.getRow(rowNo);
          r.height = 22;
          r.values = [sr.time, sr.scene, sr.timeOfDay, sr.interior, sr.note, "", "", ""];
          sheet.mergeCells(rowNo, 5, rowNo, 8);
          for (let c = 1; c <= 8; c++) {
            const cell = r.getCell(c);
            cell.font = { name: "Noto Sans SC", size: 9.5, color: { argb: "FF18181B" } };
            cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
            cell.border = thinBorder;
            if (idx % 2 === 1) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF7F8FA" } };
          }
          rowNo += 1;
        });
        rowNo += 1;
      }

      const attachedPlans = (notice.planSchedules || []).filter((ps) => ps.scene?.trim());
      const shotImgBox = fitAspect(142, 82, projectRatio);
      attachedPlans.forEach((ps) => {
        const sceneShots = project.shots
          .map((shot, idx) => ({ shot, image: images[idx] }))
          .filter(({ shot }) => shot.scene === ps.scene);
        if (!sceneShots.length) return;
        sheet.mergeCells(rowNo, 1, rowNo, 8);
        const banner = sheet.getCell(rowNo, 1);
        banner.value = `拍摄计划：${ps.scene}  ${ps.startTime || ""}`.trim();
        banner.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2D3136" } };
        banner.font = { name: "Noto Sans SC", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
        banner.alignment = { vertical: "middle", horizontal: "center" };
        banner.border = thinBorder;
        sheet.getRow(rowNo).height = 24;
        rowNo += 1;

        const th = sheet.getRow(rowNo);
        th.height = 24;
        th.values = ["镜号", "画面", "景别", "时长 (秒)", "内容", "备注", "卖点", "道具"];
        for (let c = 1; c <= 8; c++) {
          const cell = th.getCell(c);
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: contrast.argb } };
          cell.font = { name: "Noto Sans SC", size: 10, bold: true, color: { argb: contrast.fgArgb } };
          cell.alignment = { vertical: "middle", horizontal: "center" };
          cell.border = headerBorder;
        }
        rowNo += 1;
        sceneShots.forEach(({ shot, image }, sIdx) => {
          const r = sheet.getRow(rowNo);
          r.height = 72;
          r.values = [
            Number(shot.no) || sIdx + 1,
            "",
            shot.shotSize || "",
            shot.duration !== undefined && shot.duration !== null ? Number(shot.duration) || 0 : 0,
            shot.description || "",
            shot.note || "",
            shot.sellingPoint || "",
            shot.props || "",
          ];
          for (let c = 1; c <= 8; c++) {
            const cell = r.getCell(c);
            cell.font = { name: "Noto Sans SC", size: 9.5, bold: c === 1, color: { argb: "FF18181B" } };
            cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
            cell.border = thinBorder;
            if (sIdx % 2 === 1) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF7F8FA" } };
          }
          if (image) {
            const imageId = workbook.addImage({ buffer: image as unknown as ExcelJS.Buffer, extension: "jpeg" });
            sheet.addImage(imageId, {
              tl: { col: 1.06, row: rowNo - 0.94 },
              ext: { width: shotImgBox.width, height: shotImgBox.height },
              editAs: "oneCell",
            });
          } else {
            const cImg = r.getCell(2);
            cImg.value = "未添加图片";
            cImg.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3F4F5" } };
            cImg.font = { name: "Noto Sans SC", size: 9, color: { argb: "FF9CA3AF" } };
          }
          rowNo += 1;
        });
        rowNo += 1;
      });
    });
  }
  sheet.headerFooter.oddFooter = `&L&KFFC400${brandName}&R${project.name} · ${exportType} · &P / &N`;
  sheet.pageSetup.printArea = `A1:${lastColLetter}${Math.max(4, sheet.rowCount)}`;
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

export async function POST(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await request.json() as {
      format?: "pdf" | "xlsx";
      exportType?: string;
      project?: ExportProject;
      fontSize?: string;
      imageSize?: string;
      orientation?: string;
      maxColumns?: number;
      brandLogo?: string;
      headerColor?: string;
      columns?: ExportColumn[];
      selectedScenes?: string[];
    };
    const project = body.project;
    if (!project?.name || !Array.isArray(project.shots)) {
      return NextResponse.json({ error: "Invalid export data" }, { status: 400 });
    }
    const format = body.format === "xlsx" ? "xlsx" : "pdf";
    const exportType = body.exportType || "分镜";
    const data = format === "xlsx"
      ? await makeExcel(project, exportType, body)
      : await makePdf(project, exportType, body);
    const mime = format === "xlsx"
      ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      : "application/pdf";
    return new NextResponse(new Uint8Array(data), {
      headers: {
        "content-type": mime,
        "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(`${safeName(project.name)}-${safeName(exportType)}.${format}`)}`,
        "cache-control": "no-store",
      },
    });
  } catch (error) {
    console.error("Export failed", error);
    return NextResponse.json({ error: "Export failed" }, { status: 500 });
  }
}
