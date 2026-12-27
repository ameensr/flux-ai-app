import { LOGO_SRC } from '@/components/ui/Logo';

export interface ReportHeroScreenData {
  projectName?: string;
  reportTitle?: string;
  subtitle?: string;
  weekStart?: string;
  weekEnd?: string;
  reportStatus?: string;
  supportEmails?: number;
  newFeatures?: number;
  codeFixes?: number;
  qualityScore?: number;
  qualityLabel?: string;
}

function formatDate(value?: string) {
  if (!value) return '';
  const parsed = new Date(`${value}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

let cachedLogoImg: HTMLImageElement | null = null;
let cachedLogoFailed = false;

export function ensureBoardroomLogo(onLoad?: () => void): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  if (!cachedLogoImg && !cachedLogoFailed) {
    const img = new Image();
    img.onload = () => {
      onLoad?.();
    };
    img.onerror = () => {
      cachedLogoFailed = true;
    };
    img.src = LOGO_SRC;
    cachedLogoImg = img;
  } else if (cachedLogoImg && !cachedLogoImg.complete && !cachedLogoFailed && onLoad) {
    const prev = cachedLogoImg.onload;
    cachedLogoImg.onload = ev => {
      if (typeof prev === 'function') prev.call(cachedLogoImg as HTMLImageElement, ev);
      onLoad();
    };
  }
  return cachedLogoFailed ? null : cachedLogoImg;
}

export function drawReportHeroScreen(canvas: HTMLCanvasElement, data: ReportHeroScreenData, isDark: boolean) {
  canvas.width = 1400;
  canvas.height = 500;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Palette tuned to the sleek obsidian node-graph aesthetic with full Light/Dark theme support
  const bgStart = isDark ? '#090B0E' : '#EFF2F6';
  const bgEnd = isDark ? '#121419' : '#E3E8EF';
  const nodeBg = isDark ? '#15181F' : '#FFFFFF';
  const nodeHeaderBg = isDark ? '#1B1F28' : '#F6F8FB';
  const nodeBorder = isDark ? 'rgba(255,255,255,0.10)' : 'rgba(17,24,39,0.10)';
  const rowDivider = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(17,24,39,0.07)';
  const text = isDark ? '#F5F7FA' : '#111827';
  const muted = isDark ? '#949BA8' : '#64748B';
  const softLabel = isDark ? '#CBD2DE' : '#334155';
  const copper = '#D97B48';
  const copperWarm = '#F1A068';
  const wireStroke = isDark ? 'rgba(255,255,255,0.18)' : 'rgba(20,43,74,0.18)';
  const activeWireStroke = isDark ? 'rgba(241,160,104,0.52)' : 'rgba(217,123,72,0.55)';
  const dotColor = isDark ? 'rgba(255,255,255,0.07)' : 'rgba(20,43,74,0.09)';

  const rounded = (x: number, y: number, w: number, h: number, radius = 16) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
  };

  const drawPort = (x: number, y: number, active = false) => {
    ctx.beginPath();
    ctx.arc(x, y, 5.2, 0, Math.PI * 2);
    ctx.fillStyle = active ? copperWarm : (isDark ? '#2B303C' : '#CBD5E1');
    ctx.fill();
    ctx.strokeStyle = active ? '#FFF1E6' : (isDark ? 'rgba(255,255,255,0.32)' : '#64748B');
    ctx.lineWidth = 1.4;
    ctx.stroke();
  };

  const drawSpline = (x1: number, y1: number, x2: number, y2: number, highlighted = false, plusBadge = false) => {
    if (typeof ctx.moveTo !== 'function' || typeof ctx.bezierCurveTo !== 'function') return;
    const dx = Math.abs(x2 - x1) * 0.55;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.bezierCurveTo(x1 + dx, y1, x2 - dx, y2, x2, y2);
    ctx.strokeStyle = highlighted ? activeWireStroke : wireStroke;
    ctx.lineWidth = highlighted ? 2 : 1.5;
    ctx.stroke();

    if (plusBadge) {
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      ctx.beginPath();
      ctx.arc(mx, my, 10, 0, Math.PI * 2);
      ctx.fillStyle = isDark ? '#20242D' : '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = highlighted ? copperWarm : nodeBorder;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = highlighted ? copperWarm : softLabel;
      ctx.textAlign = 'center';
      ctx.font = 'bold 13px "Inter", system-ui, Arial, sans-serif';
      ctx.fillText('+', mx, my + 4.5);
      ctx.textAlign = 'left';
    }
  };

  // Base Canvas Surface
  const bg = ctx.createLinearGradient(0, 0, 1400, 500);
  bg.addColorStop(0, bgStart);
  bg.addColorStop(1, bgEnd);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1400, 500);

  // Subtle Ambient Glows behind focal copper node & right preview panel
  const focalGlow = ctx.createRadialGradient(695, 398, 24, 695, 398, 360);
  focalGlow.addColorStop(0, isDark ? 'rgba(217,123,72,0.22)' : 'rgba(217,123,72,0.14)');
  focalGlow.addColorStop(1, 'rgba(217,123,72,0)');
  ctx.fillStyle = focalGlow;
  ctx.fillRect(0, 0, 1400, 500);

  const previewAmbient = ctx.createRadialGradient(1168, 300, 30, 1168, 300, 340);
  previewAmbient.addColorStop(0, isDark ? 'rgba(235,98,54,0.24)' : 'rgba(235,98,54,0.14)');
  previewAmbient.addColorStop(1, 'rgba(235,98,54,0)');
  ctx.fillStyle = previewAmbient;
  ctx.fillRect(0, 0, 1400, 500);

  // Subtle Node-Graph Dotted Grid
  ctx.fillStyle = dotColor;
  for (let gx = 28; gx < 1380; gx += 28) {
    for (let gy = 28; gy < 486; gy += 28) {
      ctx.fillRect(gx, gy, 1.6, 1.6);
    }
  }

  // Top Header Bar inside Node-Graph Canvas
  const sprintLabel = [formatDate(data.weekStart), formatDate(data.weekEnd)].filter(Boolean).join('  —  ') || 'EXECUTIVE QA REPORT';
  const projectLabel = (data.projectName || 'EXECUTIVE BRIEFING').toUpperCase().slice(0, 32);

  // Left Project & Sprint Pill
  rounded(48, 26, 512, 42, 21);
  ctx.fillStyle = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.88)';
  ctx.fill();
  ctx.strokeStyle = nodeBorder;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(70, 47, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = copperWarm;
  ctx.fill();

  ctx.fillStyle = text;
  ctx.font = 'bold 14px "Inter", system-ui, Arial, sans-serif';
  ctx.fillText(projectLabel, 84, 52);

  ctx.fillStyle = muted;
  ctx.font = '14px "Inter", system-ui, Arial, sans-serif';
  ctx.fillText(`•  ${sprintLabel}`, Math.min(315, 96 + ctx.measureText(projectLabel).width), 52);

  // Top-Right Action Pill Cluster (mirroring white pill + dark glass icon buttons in reference)
  if (data.reportStatus) {
    const statusText = data.reportStatus.toUpperCase();
    rounded(1144, 26, 146, 40, 20);
    ctx.fillStyle = isDark ? '#F5F7FA' : '#142B4A';
    ctx.fill();
    ctx.fillStyle = isDark ? '#0B0D11' : '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.font = 'bold 14px "Inter", system-ui, Arial, sans-serif';
    ctx.fillText(statusText, 1217, 51);
    ctx.textAlign = 'left';

    // Tiny subtle square action socket badge beside pill
    rounded(1300, 26, 42, 40, 12);
    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.85)';
    ctx.fill();
    ctx.strokeStyle = nodeBorder;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(1321, 46, 4, 0, Math.PI * 2);
    ctx.fillStyle = copperWarm;
    ctx.fill();
  }

  // Centralized Application Logo (/LOGO/logo.svg)
  const logoImg = ensureBoardroomLogo();
  if (logoImg && logoImg.complete && logoImg.naturalWidth > 0 && typeof ctx.drawImage === 'function') {
    const maxW = 148;
    const maxH = 34;
    const scale = Math.min(maxW / logoImg.naturalWidth, maxH / logoImg.naturalHeight);
    const drawW = logoImg.naturalWidth * scale;
    const drawH = logoImg.naturalHeight * scale;
    const rightAnchor = data.reportStatus ? 1126 : 1340;
    ctx.drawImage(logoImg, rightAnchor - drawW, 29 + (maxH - drawH) / 2, drawW, drawH);
  }

  // =========================================================================
  // SPLINE WIRES BETWEEN NODES
  // =========================================================================
  // Left Briefing Node -> Center QA Telemetry Node
  drawSpline(398, 162, 472, 164, false, false);
  // Left Support Emails Node -> Center QA Telemetry + Active Fix Node
  drawSpline(398, 286, 472, 212, true, true);
  drawSpline(398, 304, 472, 396, true, false);
  // Left New Release Features Node -> Focal Fix Node
  drawSpline(398, 412, 472, 426, false, false);
  // Center Telemetry Node -> Center Focal Fix Node
  drawSpline(918, 200, 472, 378, false, true);
  // Center Telemetry Node -> Preview Score Node
  drawSpline(918, 184, 992, 186, false, false);
  // Glowing Focal Fix Node -> Glowing Preview Card
  drawSpline(918, 412, 992, 344, true, true);

  // =========================================================================
  // LEFT COLUMN: MODULAR INPUT NODES (Briefing, Support Emails, Features)
  // =========================================================================
  // Node 1: Report Context / Briefing Node
  rounded(48, 96, 350, 128, 16);
  ctx.fillStyle = nodeBg;
  ctx.fill();
  ctx.strokeStyle = nodeBorder;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  rounded(49, 97, 348, 34, 15);
  ctx.fillStyle = nodeHeaderBg;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(68, 114, 4, 0, Math.PI * 2);
  ctx.fillStyle = copperWarm;
  ctx.fill();

  ctx.fillStyle = muted;
  ctx.font = 'bold 12px "Inter", system-ui, Arial, sans-serif';
  ctx.fillText('Report Context', 80, 118);

  ctx.fillStyle = text;
  ctx.font = 'bold 21px "Inter", system-ui, Arial, sans-serif';
  const rawTitle = data.reportTitle || 'Weekly Status Report';
  const titleWords = rawTitle.split(/\s+/);
  let titleLine = '';
  let titleY = 160;
  for (const w of titleWords) {
    const next = titleLine ? `${titleLine} ${w}` : w;
    if (ctx.measureText(next).width > 520 && titleLine) {
      ctx.fillText(titleLine, 66, titleY, 292);
      titleLine = w;
      titleY += 25;
    } else titleLine = next;
  }
  ctx.fillText(titleLine, 66, titleY, 292);

  if (data.subtitle) {
    ctx.fillStyle = muted;
    ctx.font = '13px "Inter", system-ui, Arial, sans-serif';
    const sub = data.subtitle.length > 44 ? `${data.subtitle.slice(0, 41)}…` : data.subtitle;
    ctx.fillText(sub, 66, Math.min(210, titleY + 24));
  }

  ctx.fillStyle = muted;
  ctx.textAlign = 'right';
  ctx.font = 'bold 10px "Inter", system-ui, Arial, sans-serif';
  ctx.fillText('CONTEXT', 382, 166);
  ctx.textAlign = 'left';
  drawPort(398, 162, false);

  // Node 2: Support Emails Node
  rounded(48, 238, 350, 108, 16);
  ctx.fillStyle = nodeBg;
  ctx.fill();
  ctx.strokeStyle = nodeBorder;
  ctx.stroke();

  rounded(49, 239, 348, 32, 15);
  ctx.fillStyle = nodeHeaderBg;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(68, 255, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#E08E5C';
  ctx.fill();

  ctx.fillStyle = softLabel;
  ctx.font = 'bold 12px "Inter", system-ui, Arial, sans-serif';
  ctx.fillText('SUPPORT EMAILS', 80, 259);

  ctx.fillStyle = text;
  ctx.font = 'bold 42px "Inter", system-ui, Arial, sans-serif';
  ctx.fillText(String(data.supportEmails ?? 0), 66, 324);

  // Minimal dot telemetry row inside Support Emails node
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(240 + i * 16, 312, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = i === 2 ? copperWarm : (isDark ? 'rgba(255,255,255,0.16)' : '#CBD5E1');
    ctx.fill();
  }
  ctx.fillStyle = muted;
  ctx.textAlign = 'right';
  ctx.font = 'bold 10px "Inter", system-ui, Arial, sans-serif';
  ctx.fillText('TRIAGE', 382, 290);
  ctx.textAlign = 'left';
  drawPort(398, 286, true);

  // Node 3: New Release Features Node
  rounded(48, 360, 350, 108, 16);
  ctx.fillStyle = nodeBg;
  ctx.fill();
  ctx.strokeStyle = nodeBorder;
  ctx.stroke();

  rounded(49, 361, 348, 32, 15);
  ctx.fillStyle = nodeHeaderBg;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(68, 377, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#89A7C9';
  ctx.fill();

  ctx.fillStyle = softLabel;
  ctx.font = 'bold 12px "Inter", system-ui, Arial, sans-serif';
  ctx.fillText('NEW RELEASE FEATURES', 80, 381);

  ctx.fillStyle = text;
  ctx.font = 'bold 42px "Inter", system-ui, Arial, sans-serif';
  ctx.fillText(String(data.newFeatures ?? 0), 66, 446);

  const featBars = [14, 26, 19, 24];
  for (let b = 0; b < featBars.length; b++) {
    rounded(224 + b * 14, 446 - featBars[b], 8, featBars[b], 4);
    ctx.fillStyle = b === 1 ? '#89A7C9' : (isDark ? 'rgba(255,255,255,0.14)' : '#CBD5E1');
    ctx.fill();
  }
  ctx.fillStyle = muted;
  ctx.textAlign = 'right';
  ctx.font = 'bold 10px "Inter", system-ui, Arial, sans-serif';
  ctx.fillText('RELEASE', 382, 416);
  ctx.textAlign = 'left';
  drawPort(398, 412, false);

  // =========================================================================
  // CENTER COLUMN: PARAMETER INSPECTOR NODE + GLOWING COPPER FOCAL NODE
  // =========================================================================
  // Center Top: KSampler-inspired Parameter Node ("QA Telemetry")
  rounded(472, 96, 446, 224, 18);
  ctx.fillStyle = nodeBg;
  ctx.fill();
  ctx.strokeStyle = nodeBorder;
  ctx.lineWidth = 1.3;
  ctx.stroke();

  rounded(473, 97, 444, 36, 17);
  ctx.fillStyle = nodeHeaderBg;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(492, 115, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = copper;
  ctx.fill();

  ctx.fillStyle = text;
  ctx.font = 'bold 14px "Inter", system-ui, Arial, sans-serif';
  ctx.fillText('QA Telemetry', 506, 120);

  // Input / Output port sockets on Center Node
  const centerInputs = [
    { label: 'brief', y: 164, active: false },
    { label: 'emails', y: 186, active: true },
    { label: 'features', y: 208, active: false },
  ];
  for (const inp of centerInputs) {
    drawPort(472, inp.y, inp.active);
    ctx.fillStyle = muted;
    ctx.font = '12px "Inter", system-ui, Arial, sans-serif';
    ctx.fillText(inp.label, 486, inp.y + 4);
  }
  ctx.fillStyle = muted;
  ctx.textAlign = 'right';
  ctx.font = 'bold 11px "Inter", system-ui, Arial, sans-serif';
  ctx.fillText('PIPELINE', 902, 188);
  ctx.textAlign = 'left';
  drawPort(918, 184, false);

  // Clean hairline parameter rows mirroring KSampler node
  const paramRows = [
    { k: 'project', v: (data.projectName || 'ATLAS').slice(0, 18) },
    { k: 'emails_logged', v: String(data.supportEmails ?? 0) },
    { k: 'release_scope', v: String(data.newFeatures ?? 0) },
    { k: 'status', v: (data.reportStatus || 'ACTIVE').toUpperCase() },
  ];
  paramRows.forEach((row, idx) => {
    const ry = 228 + idx * 22;
    ctx.fillStyle = rowDivider;
    ctx.fillRect(486, ry - 14, 418, 1);

    ctx.fillStyle = muted;
    ctx.font = '12px "Inter", system-ui, Arial, sans-serif';
    ctx.fillText(`‹  ${row.k}`, 488, ry);

    ctx.fillStyle = softLabel;
    ctx.textAlign = 'right';
    ctx.font = 'bold 12px "Inter", system-ui, Arial, sans-serif';
    ctx.fillText(`${row.v}  ›`, 902, ry);
    ctx.textAlign = 'left';
  });

  // Center Bottom Focal Node: Support Fix Testing (Glowing Copper/Terracotta Gradient Card like VAE Decode)
  rounded(472, 340, 446, 128, 18);
  const focalGrad = ctx.createLinearGradient(472, 340, 918, 468);
  focalGrad.addColorStop(0, isDark ? '#5C2C19' : '#B55B34');
  focalGrad.addColorStop(0.55, isDark ? '#98502D' : '#CC6E42');
  focalGrad.addColorStop(1, isDark ? '#C57B4A' : '#E08F5E');
  ctx.fillStyle = focalGrad;
  ctx.fill();
  ctx.strokeStyle = isDark ? 'rgba(255,205,170,0.42)' : 'rgba(181,91,52,0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(492, 362, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  ctx.fillStyle = '#FFF5EE';
  ctx.font = 'bold 15px "Inter", system-ui, Arial, sans-serif';
  ctx.fillText('SUPPORT FIX TESTING', 506, 367);

  // Input / Output ports on focal node
  drawPort(472, 396, true);
  drawPort(472, 426, true);
  ctx.fillStyle = 'rgba(255,245,238,0.82)';
  ctx.font = '12px "Inter", system-ui, Arial, sans-serif';
  ctx.fillText('samples', 488, 400);
  ctx.fillText('fixes', 488, 430);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 54px "Inter", system-ui, Arial, sans-serif';
  ctx.fillText(String(data.codeFixes ?? 0), 662, 436);

  // Miniature white callout badge mirroring "Use It" / badge under focal node
  rounded(756, 426, 98, 26, 13);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.fillStyle = '#181412';
  ctx.textAlign = 'center';
  ctx.font = 'bold 11px "Inter", system-ui, Arial, sans-serif';
  ctx.fillText('VERIFIED', 805, 443);
  ctx.textAlign = 'left';

  ctx.fillStyle = 'rgba(255,245,238,0.88)';
  ctx.textAlign = 'right';
  ctx.font = 'bold 11px "Inter", system-ui, Arial, sans-serif';
  ctx.fillText('OUTPUT', 902, 416);
  ctx.textAlign = 'left';
  drawPort(918, 412, true);

  // =========================================================================
  // RIGHT COLUMN: LUMINOUS PREVIEW / EXECUTIVE QUALITY SCORE CARD
  // =========================================================================
  rounded(992, 96, 350, 372, 20);
  ctx.fillStyle = nodeBg;
  ctx.fill();
  ctx.strokeStyle = nodeBorder;
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Header
  ctx.beginPath();
  ctx.arc(1014, 120, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.fillStyle = text;
  ctx.font = 'bold 14px "Inter", system-ui, Arial, sans-serif';
  ctx.fillText('Preview · Score', 1028, 125);

  drawPort(992, 186, false);
  drawPort(992, 344, true);

  // Inner Luminous Gradient Preview Surface (Warm Crimson-Amber-Copper Glow)
  rounded(1010, 146, 314, 304, 16);
  const previewGrad = ctx.createLinearGradient(1010, 146, 1324, 450);
  previewGrad.addColorStop(0, '#EA5833');
  previewGrad.addColorStop(0.5, '#D9432B');
  previewGrad.addColorStop(1, '#321412');
  ctx.fillStyle = previewGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,215,190,0.28)';
  ctx.lineWidth = 1;
  ctx.stroke();

  if (data.qualityScore !== undefined) {
    ctx.fillStyle = 'rgba(255,245,238,0.86)';
    ctx.font = 'bold 12px "Inter", system-ui, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('EXECUTIVE QUALITY SCORE', 1167, 182);

    // Subtle Track Ring
    ctx.beginPath();
    ctx.arc(1167, 286, 74, -Math.PI / 2, 1.5 * Math.PI);
    ctx.strokeStyle = 'rgba(255,255,255,0.20)';
    ctx.lineWidth = 11;
    ctx.stroke();

    // Illuminated Score Arc
    ctx.beginPath();
    ctx.arc(1167, 286, 74, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, Math.min(100, data.qualityScore)) / 100);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 62px "Inter", system-ui, Arial, sans-serif';
    ctx.fillText(String(Math.round(data.qualityScore)), 1167, 306);

    // Quality Label Pill
    const labelText = (data.qualityLabel || 'QUALITY').toUpperCase().slice(0, 22);
    rounded(1076, 392, 182, 34, 17);
    ctx.fillStyle = 'rgba(18,16,18,0.48)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.34)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 15px "Inter", system-ui, Arial, sans-serif';
    ctx.fillText(labelText, 1167, 414);
    ctx.textAlign = 'left';
  }
}
