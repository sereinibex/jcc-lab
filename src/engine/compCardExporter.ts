import type { MetaComp, S19Data, S19Equip, S19Trait, S19Unit } from '../types/s19';
import { classifyCompGear, computeCompActiveTraits } from './compAnalyzer';
import { reconcileCompBoard } from './boardPositioner';

export type ShareCardTheme = 'light' | 'dark';

export interface GeneratedShareCard {
  dataUrl: string;
  width: number;
  height: number;
  filename: string;
}

const COST_COLORS: Record<number, string> = {
  1: '#94a3b8',
  2: '#10b981',
  3: '#3b82f6',
  4: '#a855f7',
  5: '#f59e0b',
  7: '#ec4899',
};

const FONT_STACK =
  '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Segoe UI", sans-serif';

interface Palette {
  canvasBg: string;
  cardBg: string;
  subtleBg: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accentBlue: string;
  accentBlueSoft: string;
  accentAmber: string;
  accentAmberSoft: string;
  accentEmerald: string;
  accentRose: string;
  accentIndigo: string;
  accentIndigoSoft: string;
  hexEmptyBg: string;
  hexEmptyStroke: string;
}

const PALETTES: Record<ShareCardTheme, Palette> = {
  light: {
    canvasBg: '#eef2f6',
    cardBg: '#ffffff',
    subtleBg: '#f6f8fb',
    border: '#e2e8f0',
    textPrimary: '#0f172a',
    textSecondary: '#475569',
    textMuted: '#64748b',
    accentBlue: '#2563eb',
    accentBlueSoft: 'rgba(37, 99, 235, 0.10)',
    accentAmber: '#d97706',
    accentAmberSoft: 'rgba(217, 119, 6, 0.12)',
    accentEmerald: '#059669',
    accentRose: '#e11d48',
    accentIndigo: '#4f46e5',
    accentIndigoSoft: 'rgba(79, 70, 229, 0.12)',
    hexEmptyBg: '#edf1f7',
    hexEmptyStroke: '#d5dde8',
  },
  dark: {
    canvasBg: '#090d16',
    cardBg: '#111827',
    subtleBg: '#1a2335',
    border: '#253147',
    textPrimary: '#f8fafc',
    textSecondary: '#cbd5e1',
    textMuted: '#94a3b8',
    accentBlue: '#60a5fa',
    accentBlueSoft: 'rgba(96, 165, 250, 0.16)',
    accentAmber: '#fbbf24',
    accentAmberSoft: 'rgba(251, 191, 36, 0.16)',
    accentEmerald: '#34d399',
    accentRose: '#fb7185',
    accentIndigo: '#818cf8',
    accentIndigoSoft: 'rgba(129, 140, 248, 0.18)',
    hexEmptyBg: '#162033',
    hexEmptyStroke: '#2a3852',
  },
};

function tierBgColor(tier: string): string {
  switch (tier.toUpperCase()) {
    case 'S+':
      return '#be123c';
    case 'S':
      return '#e11d48';
    case 'A':
      return '#d97706';
    case 'B':
      return '#2563eb';
    default:
      return '#64748b';
  }
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function traceHexPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 90);
    const px = cx + radius * Math.cos(angle);
    const py = cy + radius * Math.sin(angle);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const scale = Math.max(w / iw, h / ih);
  const sw = w / scale;
  const sh = h / scale;
  const sx = (iw - sw) / 2;
  const sy = (ih - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const paragraphs = String(text || '')
    .replace(/\r/g, '')
    .split('\n')
    .map((p) => p.trim())
    .filter(Boolean);
  const lines: string[] = [];

  for (const para of paragraphs) {
    let cur = '';
    for (const ch of para) {
      const test = cur + ch;
      if (ctx.measureText(test).width > maxWidth && cur) {
        lines.push(cur);
        cur = ch;
        if (lines.length >= maxLines) break;
      } else {
        cur = test;
      }
    }
    if (cur && lines.length < maxLines) {
      lines.push(cur);
    }
    if (lines.length >= maxLines) break;
  }

  if (lines.length === maxLines) {
    const last = lines[maxLines - 1];
    if (ctx.measureText(last).width > maxWidth - 16) {
      lines[maxLines - 1] = last.slice(0, -1) + '…';
    }
  }
  return lines;
}

export function sanitizeCardFilename(name: string): string {
  const clean = String(name || 'jcc-comp')
    .replace(/[\\/:*?"<>|\s]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return `铲研所-${clean || '阵容分享'}.png`;
}

export async function generateCompShareCard(
  comp: MetaComp,
  data: S19Data,
  theme: ShareCardTheme = 'light'
): Promise<GeneratedShareCard> {
  const palette = PALETTES[theme];
  const unitsByName: Record<string, S19Unit> = {};
  for (const u of data.units) unitsByName[u.name] = u;
  const traitsByName: Record<string, S19Trait> = {};
  for (const t of data.traits) traitsByName[t.name] = t;
  const equipsById = new Map<number, S19Equip>();
  for (const eq of data.equips || []) equipsById.set(eq.id, eq);

  const activeTraits = computeCompActiveTraits(comp, unitsByName, traitsByName, equipsById);
  const gearedList = classifyCompGear(comp, unitsByName, equipsById);
  const gearByUnitName = new Map(gearedList.map((g) => [g.unit.name, g]));

  const boardUnits = reconcileCompBoard(comp, unitsByName, equipsById).units;
  const hasBoard = boardUnits.length > 0;
  const fallbackEquipsByUnit = new Map(
    comp.units
      .filter((u) => u.equipIds && u.equipIds.length > 0)
      .map((u) => [u.name, u.equipIds!])
  );

  // Preload all needed images in parallel
  const imgSrcSet = new Set<string>(['./icons/icon-192.png']);
  for (const cu of comp.units) {
    const u = unitsByName[cu.name];
    if (u?.icon) imgSrcSet.add(u.icon);
    for (const eid of cu.equipIds || []) {
      const eq = equipsById.get(eid);
      if (eq?.icon) imgSrcSet.add(eq.icon);
    }
  }
  for (const bu of boardUnits) {
    const u = unitsByName[bu.name];
    if (u?.icon) imgSrcSet.add(u.icon);
    const eids = bu.equipIds?.length ? bu.equipIds : fallbackEquipsByUnit.get(bu.name) || [];
    for (const eid of eids) {
      const eq = equipsById.get(eid);
      if (eq?.icon) imgSrcSet.add(eq.icon);
    }
  }
  const embedCuratedImg = Boolean(comp.imageUrl && comp.units.length === 0);
  if (embedCuratedImg && comp.imageUrl) {
    imgSrcSet.add(comp.imageUrl);
  }

  const imageMap = new Map<string, HTMLImageElement | null>();
  await Promise.all(
    Array.from(imgSrcSet).map(async (src) => {
      imageMap.set(src, await loadImage(src));
    })
  );

  // Layout geometry (logical pixels, rendered at 2x Retina)
  const W = 880;
  const OUTER = 28;
  const CARD_X = OUTER;
  const CARD_W = W - OUTER * 2; // 824
  const PAD = 28;
  const INNER_W = CARD_W - PAD * 2; // 768

  // Create scratch context for accurate text measurement
  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d')!;

  // Calculate dynamic sections height
  let y = OUTER + PAD;

  // 1. Header block
  const HEADER_H = 74;
  y += HEADER_H + 14;

  // 2. Traits strip
  mctx.font = `600 13px ${FONT_STACK}`;
  const traitChips = activeTraits.map(({ trait, displayCount }) => {
    const label = `${displayCount} ${trait.name}`;
    return { label, w: Math.ceil(mctx.measureText(label).width) + 22 };
  });
  let traitsH = 0;
  if (traitChips.length > 0) {
    let tx = 0;
    let rows = 1;
    for (const chip of traitChips) {
      if (tx > 0 && tx + chip.w > INNER_W) {
        rows++;
        tx = 0;
      }
      tx += chip.w + 8;
    }
    traitsH = rows * 30 + (rows - 1) * 6;
    y += traitsH + 18;
  }

  // 3. Final Units Grid (5 per row)
  const UNIT_COLS = 5;
  const UNIT_GAP = 12;
  const UNIT_CARD_W = Math.floor((INNER_W - UNIT_GAP * (UNIT_COLS - 1)) / UNIT_COLS);
  const UNIT_CARD_H = 126;
  const unitRows = comp.units.length > 0 ? Math.ceil(comp.units.length / UNIT_COLS) : 0;
  if (unitRows > 0) {
    y += 26; // section title
    y += unitRows * UNIT_CARD_H + (unitRows - 1) * 12 + 22;
  }

  // 4. Optional Embedded Curated Image (only when units.length === 0)
  const curatedImgEl = embedCuratedImg && comp.imageUrl ? imageMap.get(comp.imageUrl) : null;
  let curatedImgDrawH = 0;
  if (curatedImgEl && curatedImgEl.naturalWidth > 0) {
    const ratio = curatedImgEl.naturalHeight / curatedImgEl.naturalWidth;
    curatedImgDrawH = Math.min(680, Math.max(220, Math.round(INNER_W * ratio)));
    y += curatedImgDrawH + 20;
  }

  // 5. 4x7 Hex Board Positioning
  const HEX_R = 44;
  const HEX_W = Math.sqrt(3) * HEX_R; // ~76.2
  const HEX_STEP_X = HEX_W + 10; // ~86.2
  const HEX_STEP_Y = HEX_R * 1.5 + 10; // ~76
  const BOARD_BOX_H = hasBoard ? Math.ceil(HEX_R * 2 + HEX_STEP_Y * 3 + 38) : 0;
  if (hasBoard) {
    y += 26; // section title
    y += BOARD_BOX_H + 20;
  }

  // 6. Brief Notes / Strategy summary
  const summaryText =
    comp.notes ||
    [comp.strategy?.open, comp.strategy?.core, comp.strategy?.earlyDesc]
      .filter(Boolean)
      .join('\n');
  mctx.font = `400 13px ${FONT_STACK}`;
  const noteLines = summaryText ? wrapLines(mctx, summaryText, INNER_W - 28, 5) : [];
  const NOTES_H = noteLines.length > 0 ? 34 + noteLines.length * 21 + 14 : 0;
  if (NOTES_H > 0) {
    y += NOTES_H + 16;
  }

  // 7. Official JCC Lineup Code
  const CODE_H = comp.jccCode ? 46 : 0;
  if (CODE_H > 0) {
    y += CODE_H + 16;
  }

  // 8. Footer Watermark
  const FOOTER_H = 54;
  const TOTAL_CARD_H = y - OUTER + FOOTER_H + PAD - 8;
  const H = TOTAL_CARD_H + OUTER * 2;

  // Create actual Retina 2x canvas
  const DPR = 2;
  const canvas = document.createElement('canvas');
  canvas.width = W * DPR;
  canvas.height = H * DPR;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(DPR, DPR);
  ctx.textBaseline = 'middle';

  // Background
  ctx.fillStyle = palette.canvasBg;
  ctx.fillRect(0, 0, W, H);

  // Outer Card Container
  ctx.save();
  ctx.shadowColor = theme === 'light' ? 'rgba(15, 23, 42, 0.08)' : 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  drawRoundedRect(ctx, CARD_X, OUTER, CARD_W, TOTAL_CARD_H, 24);
  ctx.fillStyle = palette.cardBg;
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, CARD_X, OUTER, CARD_W, TOTAL_CARD_H, 24);
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1.25;
  ctx.stroke();

  let curY = OUTER + PAD;
  const startX = CARD_X + PAD;

  // --- 1. HEADER ---
  // Tier badge
  const badgeSize = 52;
  drawRoundedRect(ctx, startX, curY + 4, badgeSize, badgeSize, 14);
  ctx.fillStyle = tierBgColor(comp.tier);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  const tierText = comp.tier.toUpperCase();
  ctx.font = `800 ${tierText.length > 1 ? 19 : 22}px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.fillText(tierText, startX + badgeSize / 2, curY + 4 + badgeSize / 2 + 1);

  // Comp Name
  const titleX = startX + badgeSize + 16;
  ctx.textAlign = 'left';
  ctx.fillStyle = palette.textPrimary;
  ctx.font = `800 25px ${FONT_STACK}`;
  ctx.fillText(comp.name, titleX, curY + 20, INNER_W - badgeSize - 240);

  // Sub-badges (版主推荐 / playstyle / smeech)
  let tagX = titleX;
  const tagY = curY + 46;
  const drawMiniTag = (text: string, bg: string, fg: string) => {
    ctx.font = `600 12px ${FONT_STACK}`;
    const tw = Math.ceil(ctx.measureText(text).width) + 16;
    drawRoundedRect(ctx, tagX, tagY - 11, tw, 22, 6);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.fillStyle = fg;
    ctx.textAlign = 'left';
    ctx.fillText(text, tagX + 8, tagY);
    tagX += tw + 8;
  };

  if (comp.curated) {
    drawMiniTag('★ 版主推荐', palette.accentIndigoSoft, palette.accentIndigo);
  }
  if (comp.playstyle && comp.playstyle !== '版主推荐') {
    drawMiniTag(comp.playstyle, palette.subtleBg, palette.textSecondary);
  }
  if (comp.hasSmeech) {
    drawMiniTag('带史密奇', palette.accentBlueSoft, palette.accentBlue);
  }

  // Right stats box
  if (comp.avgRank != null || comp.top4Rate != null) {
    const statItems: { label: string; value: string; color: string }[] = [];
    if (comp.avgRank != null) {
      statItems.push({ label: '均名', value: comp.avgRank.toFixed(2), color: palette.textPrimary });
    }
    if (comp.top4Rate != null) {
      statItems.push({
        label: '前四',
        value: `${(comp.top4Rate * 100).toFixed(1)}%`,
        color: palette.accentEmerald,
      });
    }
    if (comp.top1Rate != null) {
      statItems.push({
        label: '登顶',
        value: `${(comp.top1Rate * 100).toFixed(1)}%`,
        color: palette.accentAmber,
      });
    }
    const statW = statItems.length * 76 + 16;
    const statX = startX + INNER_W - statW;
    drawRoundedRect(ctx, statX, curY + 4, statW, 52, 12);
    ctx.fillStyle = palette.subtleBg;
    ctx.fill();
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1;
    ctx.stroke();

    statItems.forEach((st, idx) => {
      const cx = statX + 8 + idx * 76 + 38;
      ctx.textAlign = 'center';
      ctx.font = `500 11px ${FONT_STACK}`;
      ctx.fillStyle = palette.textMuted;
      ctx.fillText(st.label, cx, curY + 19);
      ctx.font = `700 15px ${FONT_STACK}`;
      ctx.fillStyle = st.color;
      ctx.fillText(st.value, cx, curY + 40);
    });
  }

  curY += HEADER_H + 14;

  // --- 2. TRAITS STRIP ---
  if (traitChips.length > 0) {
    let tx = startX;
    let ty = curY;
    ctx.font = `600 13px ${FONT_STACK}`;
    ctx.textAlign = 'left';
    for (const chip of traitChips) {
      if (tx > startX && tx + chip.w > startX + INNER_W) {
        tx = startX;
        ty += 36;
      }
      drawRoundedRect(ctx, tx, ty, chip.w, 28, 8);
      ctx.fillStyle = palette.subtleBg;
      ctx.fill();
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = palette.textPrimary;
      ctx.fillText(chip.label, tx + 11, ty + 14.5);
      tx += chip.w + 8;
    }
    curY += traitsH + 18;
  }

  // --- 3. FINAL UNITS GRID ---
  if (unitRows > 0) {
    ctx.textAlign = 'left';
    ctx.font = `700 14px ${FONT_STACK}`;
    ctx.fillStyle = palette.textSecondary;
    ctx.fillText(`成型阵容（${comp.units.length} 弈子）`, startX, curY + 8);
    curY += 26;

    comp.units.forEach((cu, idx) => {
      const u = unitsByName[cu.name];
      if (!u) return;
      const col = idx % UNIT_COLS;
      const row = Math.floor(idx / UNIT_COLS);
      const ux = startX + col * (UNIT_CARD_W + UNIT_GAP);
      const uy = curY + row * (UNIT_CARD_H + 12);

      const gearInfo = gearByUnitName.get(u.name);
      const isMainCarry = gearInfo?.roleTag === '主C' || Boolean(cu.isCarry);
      const isMainTank = gearInfo?.roleTag === '主坦' || gearInfo?.roleTag === '主坦推荐';
      const costColor = COST_COLORS[u.cost] || '#64748b';

      drawRoundedRect(ctx, ux, uy, UNIT_CARD_W, UNIT_CARD_H, 14);
      ctx.fillStyle = isMainCarry
        ? palette.accentAmberSoft
        : isMainTank
          ? palette.accentBlueSoft
          : palette.subtleBg;
      ctx.fill();
      ctx.strokeStyle = isMainCarry
        ? palette.accentAmber
        : isMainTank
          ? palette.accentBlue
          : palette.border;
      ctx.lineWidth = isMainCarry || isMainTank ? 1.5 : 1;
      ctx.stroke();

      // Portrait
      const avatarSize = 68;
      const ax = ux + (UNIT_CARD_W - avatarSize) / 2;
      const ay = uy + 14;
      ctx.save();
      drawRoundedRect(ctx, ax, ay, avatarSize, avatarSize, 12);
      ctx.clip();
      const uImg = imageMap.get(u.icon);
      if (uImg) {
        drawImageCover(ctx, uImg, ax, ay, avatarSize, avatarSize);
      } else {
        ctx.fillStyle = costColor;
        ctx.fillRect(ax, ay, avatarSize, avatarSize);
      }
      ctx.restore();

      drawRoundedRect(ctx, ax, ay, avatarSize, avatarSize, 12);
      ctx.strokeStyle = costColor;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Top corner badges
      if (cu.isThreeStar) {
        drawRoundedRect(ctx, ux + 6, uy + 5, 32, 16, 4);
        ctx.fillStyle = '#d97706';
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = `700 9px ${FONT_STACK}`;
        ctx.textAlign = 'center';
        ctx.fillText('★★★', ux + 22, uy + 13.5);
      }
      if (isMainCarry || isMainTank) {
        const lbl = gearInfo?.roleTag === '主C' ? '主C' : isMainTank ? '坦' : 'C';
        const bw = lbl.length > 1 ? 26 : 18;
        drawRoundedRect(ctx, ux + UNIT_CARD_W - bw - 6, uy + 5, bw, 16, 4);
        ctx.fillStyle = isMainTank && !isMainCarry ? '#2563eb' : '#d97706';
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = `700 10px ${FONT_STACK}`;
        ctx.textAlign = 'center';
        ctx.fillText(lbl, ux + UNIT_CARD_W - bw / 2 - 6, uy + 13.5);
      }

      // Equip icons overlapping bottom of avatar
      const eids = (cu.equipIds || []).slice(0, 3);
      if (eids.length > 0) {
        const eqSize = 20;
        const eqGap = 3;
        const totalEqW = eids.length * eqSize + (eids.length - 1) * eqGap;
        let ex = ux + (UNIT_CARD_W - totalEqW) / 2;
        const ey = ay + avatarSize - 11;
        for (const eid of eids) {
          const eq = equipsById.get(eid);
          const eqImg = eq ? imageMap.get(eq.icon) : null;
          ctx.save();
          drawRoundedRect(ctx, ex, ey, eqSize, eqSize, 4);
          ctx.fillStyle = '#0f172a';
          ctx.fill();
          ctx.clip();
          if (eqImg) drawImageCover(ctx, eqImg, ex, ey, eqSize, eqSize);
          ctx.restore();
          drawRoundedRect(ctx, ex, ey, eqSize, eqSize, 4);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.25;
          ctx.stroke();
          ex += eqSize + eqGap;
        }
      }

      // Champion name
      ctx.textAlign = 'center';
      ctx.font = `600 13px ${FONT_STACK}`;
      ctx.fillStyle = palette.textPrimary;
      ctx.fillText(cu.name, ux + UNIT_CARD_W / 2, uy + UNIT_CARD_H - 16, UNIT_CARD_W - 12);
    });

    curY += unitRows * UNIT_CARD_H + (unitRows - 1) * 12 + 22;
  }

  // --- 4. OPTIONAL EMBEDDED CURATED IMAGE ---
  if (curatedImgEl && curatedImgDrawH > 0) {
    ctx.save();
    drawRoundedRect(ctx, startX, curY, INNER_W, curatedImgDrawH, 14);
    ctx.fillStyle = palette.subtleBg;
    ctx.fill();
    ctx.clip();
    const iw = curatedImgEl.naturalWidth;
    const ih = curatedImgEl.naturalHeight;
    const scale = Math.min(INNER_W / iw, curatedImgDrawH / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.drawImage(
      curatedImgEl,
      startX + (INNER_W - dw) / 2,
      curY + (curatedImgDrawH - dh) / 2,
      dw,
      dh
    );
    ctx.restore();
    drawRoundedRect(ctx, startX, curY, INNER_W, curatedImgDrawH, 14);
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1;
    ctx.stroke();
    curY += curatedImgDrawH + 20;
  }

  // --- 5. 4x7 HEX BOARD POSITIONING ---
  if (hasBoard) {
    ctx.textAlign = 'left';
    ctx.font = `700 14px ${FONT_STACK}`;
    ctx.fillStyle = palette.textSecondary;
    ctx.fillText('推荐站位（第 1 排前排 · 第 4 排后排）', startX, curY + 8);
    curY += 26;

    drawRoundedRect(ctx, startX, curY, INNER_W, BOARD_BOX_H, 16);
    ctx.fillStyle = palette.subtleBg;
    ctx.fill();
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1;
    ctx.stroke();

    const unitByPos = new Map(boardUnits.map((u) => [u.pos!, u]));
    const totalBoardW = HEX_STEP_X * 7 + HEX_STEP_X / 2 - 10;
    const boardOriginX = startX + (INNER_W - totalBoardW) / 2 + HEX_W / 2;
    const boardOriginY = curY + 19 + HEX_R;

    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 7; col++) {
        const pos = row * 7 + col;
        const cx = boardOriginX + col * HEX_STEP_X + (row % 2 === 1 ? HEX_STEP_X / 2 : 0);
        const cy = boardOriginY + row * HEX_STEP_Y;
        const bu = unitByPos.get(pos);
        const u = bu ? unitsByName[bu.name] : null;

        if (!bu || !u) {
          traceHexPath(ctx, cx, cy, HEX_R - 2);
          ctx.fillStyle = palette.hexEmptyBg;
          ctx.fill();
          ctx.strokeStyle = palette.hexEmptyStroke;
          ctx.lineWidth = 1.25;
          ctx.stroke();
          continue;
        }

        const costColor = COST_COLORS[u.cost] || '#64748b';
        ctx.save();
        traceHexPath(ctx, cx, cy, HEX_R - 1);
        ctx.clip();
        const uImg = imageMap.get(u.icon);
        if (uImg) {
          drawImageCover(ctx, uImg, cx - HEX_R, cy - HEX_R, HEX_R * 2, HEX_R * 2);
        } else {
          ctx.fillStyle = costColor;
          ctx.fillRect(cx - HEX_R, cy - HEX_R, HEX_R * 2, HEX_R * 2);
        }
        // Subtle bottom gradient for crisp name legibility
        const grad = ctx.createLinearGradient(cx, cy + 4, cx, cy + HEX_R);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, 'rgba(0,0,0,0.78)');
        ctx.fillStyle = grad;
        ctx.fillRect(cx - HEX_R, cy, HEX_R * 2, HEX_R);
        ctx.restore();

        traceHexPath(ctx, cx, cy, HEX_R - 1);
        ctx.strokeStyle = bu.isCarry ? '#f59e0b' : costColor;
        ctx.lineWidth = bu.isCarry ? 3 : 2.2;
        ctx.stroke();

        // Name inside bottom of hex
        ctx.textAlign = 'center';
        ctx.font = `700 10px ${FONT_STACK}`;
        ctx.fillStyle = '#ffffff';
        ctx.fillText(bu.name.slice(0, 4), cx, cy + HEX_R - 15);

        // Mini equip icons on bottom tip
        const eids = (bu.equipIds?.length ? bu.equipIds : fallbackEquipsByUnit.get(bu.name) || []).slice(0, 3);
        if (eids.length > 0) {
          const es = 15;
          const eg = 2;
          let ex = cx - (eids.length * es + (eids.length - 1) * eg) / 2;
          const ey = cy + HEX_R - 6;
          for (const eid of eids) {
            const eq = equipsById.get(eid);
            const eqImg = eq ? imageMap.get(eq.icon) : null;
            ctx.save();
            drawRoundedRect(ctx, ex, ey, es, es, 3);
            ctx.fillStyle = '#0f172a';
            ctx.fill();
            ctx.clip();
            if (eqImg) drawImageCover(ctx, eqImg, ex, ey, es, es);
            ctx.restore();
            drawRoundedRect(ctx, ex, ey, es, es, 3);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1;
            ctx.stroke();
            ex += es + eg;
          }
        }
      }
    }

    curY += BOARD_BOX_H + 20;
  }

  // --- 6. BRIEF NOTES / STRATEGY ---
  if (NOTES_H > 0) {
    drawRoundedRect(ctx, startX, curY, INNER_W, NOTES_H, 12);
    ctx.fillStyle = palette.subtleBg;
    ctx.fill();
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = `700 12px ${FONT_STACK}`;
    ctx.fillStyle = palette.textPrimary;
    ctx.fillText('运营与出装要点', startX + 14, curY + 18);

    ctx.font = `400 13px ${FONT_STACK}`;
    ctx.fillStyle = palette.textSecondary;
    noteLines.forEach((line, idx) => {
      ctx.fillText(line, startX + 14, curY + 38 + idx * 21);
    });

    curY += NOTES_H + 16;
  }

  // --- 7. OFFICIAL JCC CODE ---
  if (CODE_H > 0 && comp.jccCode) {
    drawRoundedRect(ctx, startX, curY, INNER_W, CODE_H, 12);
    ctx.fillStyle = palette.subtleBg;
    ctx.fill();
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = `700 11px ${FONT_STACK}`;
    ctx.fillStyle = palette.accentBlue;
    ctx.fillText('阵容码', startX + 14, curY + CODE_H / 2);

    ctx.font = `500 12px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillStyle = palette.textSecondary;
    ctx.fillText(comp.jccCode, startX + 66, curY + CODE_H / 2, INNER_W - 80);

    curY += CODE_H + 16;
  }

  // --- 8. FOOTER WATERMARK ---
  ctx.beginPath();
  ctx.moveTo(startX, curY);
  ctx.lineTo(startX + INNER_W, curY);
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1;
  ctx.stroke();

  const footerCenterY = curY + 28;
  const logoImg = imageMap.get('./icons/icon-192.png');
  if (logoImg) {
    ctx.save();
    drawRoundedRect(ctx, startX, footerCenterY - 13, 26, 26, 7);
    ctx.clip();
    ctx.drawImage(logoImg, startX, footerCenterY - 13, 26, 26);
    ctx.restore();
  }

  ctx.textAlign = 'left';
  ctx.font = `700 14px ${FONT_STACK}`;
  ctx.fillStyle = palette.textPrimary;
  ctx.fillText('铲研所 · JCC Lab', startX + 34, footerCenterY - 1);

  ctx.font = `500 12px ${FONT_STACK}`;
  ctx.fillStyle = palette.textMuted;
  ctx.fillText('S19 强音对决', startX + 166, footerCenterY);

  ctx.textAlign = 'right';
  ctx.font = `600 13px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillStyle = palette.accentBlue;
  ctx.fillText('jcc.74759809.xyz', startX + INNER_W, footerCenterY);

  return {
    dataUrl: canvas.toDataURL('image/png'),
    width: W,
    height: H,
    filename: sanitizeCardFilename(comp.name),
  };
}
