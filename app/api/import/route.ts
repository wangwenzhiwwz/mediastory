import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import ExcelJS from "exceljs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ColumnSetting = {
  key: string;
  label: string;
  width: number;
  visible: boolean;
  custom?: boolean;
};

type Shot = {
  id: string;
  no: number;
  scene: string;
  title: string;
  description: string;
  shotSize: string;
  movement: string;
  duration: number;
  dialogue: string;
  status: "待拍摄" | "已完成";
  color: string;
  image?: string;
  note?: string;
  sellingPoint?: string;
  props?: string;
  customFields?: Record<string, string>;
};

function authorized(request: NextRequest) {
  const expected = process.env.ACCESS_KEY || "wangwenzhi";
  const given = request.headers.get("x-access-key") || "";
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        currentCell += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      currentRow.push(currentCell.trim());
      currentCell = "";
    } else if ((char === '\r' || char === '\n') && !inQuotes) {
      if (char === '\r' && nextChar === '\n') {
        i++;
      }
      currentRow.push(currentCell.trim());
      currentCell = "";
      if (currentRow.some((c) => c.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
    } else {
      currentCell += char;
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell.trim());
    if (currentRow.some((c) => c.length > 0)) {
      rows.push(currentRow);
    }
  }

  return rows;
}

function decodeText(buffer: Buffer): string {
  try {
    const utf8Decoder = new TextDecoder("utf-8", { fatal: true });
    let text = utf8Decoder.decode(buffer);
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
    return text;
  } catch {
    try {
      const gbkDecoder = new TextDecoder("gbk");
      return gbkDecoder.decode(buffer);
    } catch {
      return buffer.toString("utf8");
    }
  }
}

function cellToText(val: any, numFmt?: string): string {
  if (val === null || val === undefined) return "";
  if (typeof val === "string") return val.trim();
  if (typeof val === "number") {
    if (!Number.isFinite(val)) return "";
    // Excel time-only serial fraction (e.g. 0.0000347 formatted as hh:mm:ss or [ss])
    if (val > 0 && val < 1 && numFmt && /(:|s|ss|mm)/i.test(numFmt) && !/[ymd]/i.test(numFmt)) {
      const secs = Math.round(val * 86400 * 10) / 10;
      return `${secs}`;
    }
    return String(val).trim();
  }
  if (typeof val === "boolean") return String(val).trim();
  if (val instanceof Date) {
    // ExcelJS represents time-only cells as Date in year 1899/1900
    if (val.getUTCFullYear() <= 1900) {
      const hh = val.getUTCHours();
      const mm = val.getUTCMinutes();
      const ss = val.getUTCSeconds();
      const ms = val.getUTCMilliseconds();
      const totalSecs = Math.round((hh * 3600 + mm * 60 + ss + ms / 1000) * 10) / 10;
      return totalSecs > 0 ? String(totalSecs) : "";
    }
    return val.toISOString().slice(0, 10);
  }
  if (typeof val === "object") {
    if (Array.isArray(val.richText)) {
      return val.richText.map((item: any) => item?.text || "").join("").trim();
    }
    if (val.result !== undefined) {
      return cellToText(val.result, numFmt);
    }
    if (val.text !== undefined) {
      return cellToText(val.text, numFmt);
    }
    if (val.hyperlink !== undefined) {
      return cellToText(val.hyperlink, numFmt);
    }
  }
  return String(val || "").trim();
}

function parseDurationSeconds(raw: string): number {
  if (!raw) return 0;
  // Normalize full-width characters to ASCII
  const s = raw
    .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/：/g, ":")
    .replace(/．/g, ".")
    .replace(/[′’]/g, "'")
    .replace(/[″”]/g, '"')
    .replace(/[～〜—–－]/g, "-")
    .trim();
  if (!s) return 0;

  // HH:MM:SS(.ms) or MM:SS(.ms)
  const clockMatch = s.match(/^(\d{1,2}):(\d{1,2})(?::(\d{1,2}(?:\.\d+)?))?$/);
  if (clockMatch) {
    if (clockMatch[3] !== undefined) {
      const total = Number(clockMatch[1]) * 3600 + Number(clockMatch[2]) * 60 + Number(clockMatch[3]);
      return Number.isFinite(total) ? Math.round(total * 10) / 10 : 0;
    }
    const total = Number(clockMatch[1]) * 60 + Number(clockMatch[2]);
    return Number.isFinite(total) ? Math.round(total * 10) / 10 : 0;
  }

  // Milliseconds (e.g. 1500ms / 1500毫秒)
  const msMatch = s.match(/(\d+(?:\.\d+)?)\s*(ms|毫秒)/i);
  if (msMatch) {
    const val = parseFloat(msMatch[1]) / 1000;
    return Number.isFinite(val) ? Math.round(val * 10) / 10 : 0;
  }

  // Minutes + optional seconds (e.g. 1分30秒 / 1.5min)
  const minSecMatch = s.match(/(\d+(?:\.\d+)?)\s*(?:分|分钟|min)\s*(?:(\d+(?:\.\d+)?)\s*(?:秒|s|sec)?)?/i);
  if (minSecMatch) {
    const mins = parseFloat(minSecMatch[1]) || 0;
    const secs = parseFloat(minSecMatch[2]) || 0;
    return Math.round((mins * 60 + secs) * 10) / 10;
  }

  // Range like 2-3秒 / 2~3s / 2至3秒 / 2到3秒 -> midpoint rounded to 0.1s
  const rangeMatch = s.match(/(\d+(?:\.\d+)?)\s*(?:-|至|到|~)\s*(\d+(?:\.\d+)?)/);
  if (rangeMatch) {
    const a = parseFloat(rangeMatch[1]);
    const b = parseFloat(rangeMatch[2]);
    if (Number.isFinite(a) && Number.isFinite(b) && a >= 0 && b >= 0) {
      return Math.round(((a + b) / 2) * 10) / 10;
    }
  }

  // First numeric token (handles "约2.5秒", "3s", "2.0", "2\"", "3秒钟", "2秒/镜")
  const numMatch = s.match(/(\d+(?:\.\d+)?)/);
  if (numMatch) {
    const num = parseFloat(numMatch[1]);
    return Number.isFinite(num) && num >= 0 ? Math.round(num * 10) / 10 : 0;
  }
  return 0;
}

function getWorkbookImage(wb: ExcelJS.Workbook, imageId: string | number) {
  const numId = Number(imageId);
  if (typeof (wb as any).getImage === "function" && Number.isFinite(numId)) {
    try {
      const retrieved = (wb as any).getImage(numId);
      if (retrieved?.buffer) return retrieved;
    } catch {
      // fall through
    }
  }
  const media = (wb.model as any)?.media;
  if (Array.isArray(media)) {
    const byIndex = media.find((m: any) => Number(m?.index) === numId && m?.buffer);
    if (byIndex) return byIndex;
    const direct = media[numId];
    if (direct?.buffer) return direct;
  }
  return null;
}

function extractSheetRowsAndImages(wb: ExcelJS.Workbook, sheet: ExcelJS.Worksheet) {
  const rawRows: string[][] = [];
  sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    while (rawRows.length < rowNumber - 1) {
      rawRows.push([]);
    }
    const rowArr: string[] = [];
    const colCount = Math.max(sheet.columnCount || 0, Array.isArray(row.values) ? row.values.length : 0);
    for (let c = 1; c <= colCount; c++) {
      const cell = row.getCell(c);
      rowArr.push(cellToText(cell.value, cell.numFmt));
    }
    rawRows.push(rowArr);
  });

  const rowImages = new Map<number, string>();
  try {
    const images = sheet.getImages();
    for (const img of images) {
      const tl: any = img.range?.tl;
      if (!tl) continue;
      // 0-based row index; account for slight top padding offset (e.g. 0.08 into row)
      const rawRow = typeof tl.nativeRow === "number" ? tl.nativeRow : typeof tl.row === "number" ? Math.floor(tl.row + 0.15) : -1;
      if (rawRow < 0) continue;
      const retrieved = getWorkbookImage(wb, img.imageId);
      if (retrieved?.buffer) {
        const ext = String(retrieved.extension || "jpeg").toLowerCase();
        const mime = ext === "png" ? "image/png" : ext === "gif" ? "image/gif" : ext === "webp" ? "image/webp" : "image/jpeg";
        const dataUrl = `data:${mime};base64,${Buffer.from(retrieved.buffer).toString("base64")}`;
        // Prefer the first image mapped to a row so overlapping anchors don't overwrite
        if (!rowImages.has(rawRow)) {
          rowImages.set(rawRow, dataUrl);
        }
      }
    }
  } catch {
    // ignore image extract error
  }

  return { rawRows, rowImages };
}

async function extractAllSheetsFromExcel(buffer: Buffer, fileName: string) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as unknown as ExcelJS.Buffer);

  const items: Array<{ projectName: string; columnSettings: ColumnSetting[]; shots: Shot[] }> = [];
  const baseFileName = fileName.replace(/\.[^/.]+$/, "") || "导入分镜项目";

  for (const sheet of wb.worksheets) {
    const { rawRows, rowImages } = extractSheetRowsAndImages(wb, sheet);
    if (!rawRows.length) continue;
    const fallbackTitle = wb.worksheets.length > 1 && sheet.name ? `${baseFileName} - ${sheet.name}` : baseFileName;
    const parsed = processRawRows(rawRows, rowImages, fallbackTitle);
    if (parsed.shots.length > 0) {
      items.push(parsed);
    }
  }

  return items;
}

function processRawRows(rawRows: string[][], rowImages: Map<number, string>, fileName: string) {
  let headerRowIndex = -1;
  let maxScore = 0;
  const standardKeywords = [
    "镜号", "序号", "镜头", "画面", "景别", "时长", "时间", "秒数", "内容", "描述", "备注", "卖点", "道具", "场景", "台词", "运镜",
    "shot", "image", "size", "duration", "time", "sec", "description", "content", "movement", "note", "scene", "no",
  ];

  for (let r = 0; r < Math.min(rawRows.length, 12); r++) {
    const row = rawRows[r] || [];
    let score = 0;
    for (const cell of row) {
      if (!cell || typeof cell !== "string") continue;
      const lower = cell.toLowerCase();
      if (standardKeywords.some((kw) => lower.includes(kw))) {
        score++;
      }
    }
    if (score >= 2 && score > maxScore) {
      maxScore = score;
      headerRowIndex = r;
    }
  }

  if (headerRowIndex === -1) {
    headerRowIndex = 0;
  }

  let projectName = "";
  for (let r = 0; r < headerRowIndex; r++) {
    const row = rawRows[r] || [];
    const firstNonEmpty = row.find((c) => c && typeof c === "string" && c.trim().length > 0);
    if (firstNonEmpty) {
      projectName = firstNonEmpty.trim();
      break;
    }
  }
  if (!projectName) {
    projectName = fileName.replace(/\.[^/.]+$/, "") || "导入分镜项目";
  }

  const headerRow = rawRows[headerRowIndex] || [];
  const colMappings: Array<{ colIdx: number; field: string; customLabel?: string }> = [];
  const columnSettings: ColumnSetting[] = [];

  const hasDurationMapped = () => colMappings.some((m) => m.field === "duration");

  headerRow.forEach((colName, colIdx) => {
    const name = colName.trim();
    if (!name) return;
    // Strip internal spaces, newlines, NBSP, zero-width chars so "时长\n(秒)" / "时长 (s)" match cleanly
    const compact = name.replace(/[\s\u00A0\u200B]+/g, "");

    if (/^(镜号|序号|no\.?|镜头号|镜头|编号|#)$/i.test(compact)) {
      colMappings.push({ colIdx, field: "no" });
    } else if (/^(画面|分镜|分镜图|图片|参考图|缩略图|示意图|画面预览|shot|image|img|frame)$/i.test(compact)) {
      colMappings.push({ colIdx, field: "image" });
      columnSettings.push({ key: "image", label: "画面", width: 240, visible: true });
    } else if (/^(景别|镜头景别|size|shotsize)$/i.test(compact)) {
      colMappings.push({ colIdx, field: "shotSize" });
      columnSettings.push({ key: "shotSize", label: name.replace(/\s+/g, " "), width: 96, visible: true });
    } else if (/^(运镜|镜头运动|运镜方式|拍摄方式|摄影机运动|movement|cameramovement)$/i.test(compact)) {
      colMappings.push({ colIdx, field: "movement" });
      columnSettings.push({ key: "movement", label: name.replace(/\s+/g, " "), width: 112, visible: true });
    } else if (
      /^(时长|镜头时长|预估时长|预计时长|画面时长|片段时长|单镜时长|建议时长|时间|秒数|秒|长度|duration|time|length|sec|seconds?)([:：/_-]?[（(]?(秒|秒钟|s|sec|seconds?)[)）]?)?$/i.test(compact) ||
      (!hasDurationMapped() && /(时长|duration)/i.test(compact) && !/(总时长|累计|total)/i.test(compact))
    ) {
      colMappings.push({ colIdx, field: "duration" });
      columnSettings.push({ key: "duration", label: "时长 (秒)", width: 112, visible: true });
    } else if (/^(内容|分镜内容|画面描述|镜头描述|画面内容|拍摄内容|描述|剧本|脚本|content|description|action)$/i.test(compact)) {
      colMappings.push({ colIdx, field: "description" });
      columnSettings.push({ key: "content", label: name.replace(/\s+/g, " "), width: 320, visible: true });
    } else if (/^(备注|说明|提示|后期|特效|后期备注|note|notes|remark)$/i.test(compact)) {
      colMappings.push({ colIdx, field: "note" });
      columnSettings.push({ key: "note", label: name.replace(/\s+/g, " "), width: 190, visible: true });
    } else if (/^(卖点|产品卖点|核心卖点|特点|sellingpoint)$/i.test(compact)) {
      colMappings.push({ colIdx, field: "sellingPoint" });
      columnSettings.push({ key: "sellingPoint", label: name.replace(/\s+/g, " "), width: 150, visible: true });
    } else if (/^(道具|服装道具|服化道|props)$/i.test(compact)) {
      colMappings.push({ colIdx, field: "props" });
      columnSettings.push({ key: "props", label: name.replace(/\s+/g, " "), width: 140, visible: true });
    } else if (/^(场景|场次|拍摄场景|scene)$/i.test(compact)) {
      colMappings.push({ colIdx, field: "scene" });
      columnSettings.push({ key: "scene", label: name.replace(/\s+/g, " "), width: 140, visible: true });
    } else if (/^(台词|对白|旁白|声音|音效|解说|口播|dialogue|audio|sound|vo)$/i.test(compact)) {
      colMappings.push({ colIdx, field: "dialogue" });
    } else {
      const customKey = `custom_${colIdx}`;
      colMappings.push({ colIdx, field: customKey, customLabel: name.replace(/\s+/g, " ") });
      columnSettings.push({ key: customKey, label: name.replace(/\s+/g, " "), width: 140, visible: true, custom: true });
    }
  });

  if (!columnSettings.some((c) => c.key === "content")) {
    columnSettings.push({ key: "content", label: "内容", width: 320, visible: true });
  }

  const shots: Shot[] = [];
  let shotIndex = 1;

  for (let r = headerRowIndex + 1; r < rawRows.length; r++) {
    const row = rawRows[r];
    if (!row || row.every((c) => !c.trim())) continue;
    // Skip exported summary/total rows at the bottom (e.g. "合计" / "总计")
    const firstNonEmpty = row.find((c) => c && c.trim().length > 0)?.trim() || "";
    if (/^(合计|总计|汇总|total)(\b|\s|:|：|$)/i.test(firstNonEmpty)) continue;

    const shot: Shot = {
      id: `shot-${shotIndex}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      no: shotIndex,
      scene: "",
      title: "",
      description: "",
      shotSize: "",
      movement: "",
      duration: 0,
      dialogue: "",
      status: "待拍摄",
      color: "#e8eceb",
      note: "",
      sellingPoint: "",
      props: "",
      image: "",
      customFields: {},
    };

    // Exact 0-based row match — never steal the next row's image
    if (rowImages.has(r)) {
      shot.image = rowImages.get(r);
    }

    colMappings.forEach(({ colIdx, field, customLabel }) => {
      const val = row[colIdx] ? row[colIdx].trim() : "";
      if (!val) return;

      if (field === "no") {
        const parsed = parseInt(val, 10);
        if (!isNaN(parsed)) shot.no = parsed;
      } else if (field === "duration") {
        shot.duration = parseDurationSeconds(val);
      } else if (field === "description") {
        shot.description = val;
      } else if (field === "shotSize") {
        shot.shotSize = val;
      } else if (field === "note") {
        shot.note = val;
      } else if (field === "sellingPoint") {
        shot.sellingPoint = val;
      } else if (field === "props") {
        shot.props = val;
      } else if (field === "scene") {
        shot.scene = val;
      } else if (field === "movement") {
        shot.movement = val;
      } else if (field === "dialogue") {
        shot.dialogue = val;
      } else if (field === "image") {
        if (!shot.image && /^(https?:\/\/|data:image\/|\/api\/media\/)/i.test(val)) {
          shot.image = val;
        }
      } else if (customLabel) {
        if (!shot.customFields) shot.customFields = {};
        shot.customFields[customLabel] = val;
      }
    });

    shots.push(shot);
    shotIndex++;
  }

  return { projectName, columnSettings, shots };
}

export async function POST(request: NextRequest) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const allItems: Array<{ projectName: string; columnSettings: ColumnSetting[]; shots: Shot[] }> = [];

    const parseBuffer = async (buffer: Buffer, fileName: string) => {
      const isZipOrXlsx = buffer.length > 4 && buffer[0] === 0x50 && buffer[1] === 0x4B;
      const isLegacyXls = buffer.length > 4 && buffer[0] === 0xD0 && buffer[1] === 0xCF && buffer[2] === 0x11 && buffer[3] === 0xE0;
      if (isLegacyXls) {
        throw new Error(`「${fileName}」为旧版 .xls 格式，请在 Excel / WPS 中另存为 .xlsx 或 .csv 后再导入`);
      }
      if (isZipOrXlsx) {
        const sheetItems = await extractAllSheetsFromExcel(buffer, fileName);
        allItems.push(...sheetItems);
      } else {
        const text = decodeText(buffer);
        const rawRows = parseCsv(text);
        const parsed = processRawRows(rawRows, new Map<number, string>(), fileName);
        if (parsed.shots.length > 0) {
          allItems.push(parsed);
        }
      }
    };

    const contentType = request.headers.get("content-type") || "";
    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const files = [
        ...formData.getAll("file"),
        ...formData.getAll("files"),
      ].filter((f): f is File => f instanceof File);

      if (!files.length) {
        return NextResponse.json({ error: "未接收到上传文件" }, { status: 400 });
      }

      for (const file of files) {
        const arrayBuffer = await file.arrayBuffer();
        await parseBuffer(Buffer.from(arrayBuffer), file.name);
      }
    } else {
      const body = await request.json();
      const fileName = body.fileName || "导入分镜.xlsx";
      let buffer: Buffer;
      if (body.fileData) {
        if (typeof body.fileData === "string" && body.fileData.startsWith("data:")) {
          const base64Data = body.fileData.split(",")[1];
          buffer = Buffer.from(base64Data, "base64");
        } else if (body.isBase64) {
          buffer = Buffer.from(body.fileData, "base64");
        } else {
          buffer = Buffer.from(body.fileData, "utf8");
        }
        await parseBuffer(buffer, fileName);
      } else {
        return NextResponse.json({ error: "未接收到文件数据" }, { status: 400 });
      }
    }

    const first = allItems[0] || { projectName: "导入分镜项目", columnSettings: [], shots: [] };

    return NextResponse.json({
      success: true,
      projectName: first.projectName,
      columnSettings: first.columnSettings,
      shots: first.shots,
      items: allItems,
    });
  } catch (error: any) {
    console.error("Import error:", error);
    const msg = error?.message ? `解析分镜文件失败: ${error.message}` : "解析分镜文件失败，请检查文件格式是否为 Excel (.xlsx) 或 CSV 表格";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
