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

  // Creative Cinematic Enterprise SaaS (NexoraPay) backdrop
  const bg = ctx.createLinearGradient(0, 0, 1400, 500);
  bg.addColorStop(0, isDark ? '#090F18' : '#F2F5F8');
  bg.addColorStop(1, isDark ? '#101A28' : '#E6ECF3');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1400, 500);

  // Silver-blue and deep-navy atmospheric lighting
  const slateGlow = ctx.createRadialGradient(460, 40, 12, 460, 40, 580);
  slateGlow.addColorStop(0, isDark ? 'rgba(120,152,186,.24)' : 'rgba(120,152,186,.22)');
  slateGlow.addColorStop(1, 'rgba(120,152,186,0)');
  ctx.fillStyle = slateGlow;
  ctx.fillRect(0, 0, 1400, 500);

  const navyGlow = ctx.createRadialGradient(1200, 390, 10, 1200, 390, 440);
  navyGlow.addColorStop(0, isDark ? 'rgba(20,43,74,.38)' : 'rgba(20,43,74,.10)');
  navyGlow.addColorStop(1, 'rgba(20,43,74,0)');
  ctx.fillStyle = navyGlow;
  ctx.fillRect(0, 0, 1400, 500);

  const text = isDark ? '#F1F5F9' : '#111827';
  const muted = isDark ? '#9CB0C9' : '#7B8492';
  const navy = '#142B4A';
  const slateBlue = '#7898BA';
  const accent = isDark ? '#9EB8D4' : '#142B4A';
  const cardSurface = isDark ? '#152234' : '#FFFFFF';
  const cardBorder = isDark ? 'rgba(120,152,186,.20)' : '#E5EAF0';

  const rounded = (x: number, y: number, w: number, h: number, radius = 22) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
  };

  // Top Sprint Pill & Status Pill
  const label = [formatDate(data.weekStart), formatDate(data.weekEnd)].filter(Boolean).join('  —  ');
  const pillW = Math.max(300, Math.min(600, label.length * 16 + 100));
  rounded(66, 36, pillW, 44, 22);
  ctx.fillStyle = isDark ? 'rgba(255,255,255,.06)' : 'rgba(255,255,255,.92)';
  ctx.fill();
  ctx.strokeStyle = cardBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(88, 58, 5, 0, Math.PI * 2);
  ctx.fillStyle = slateBlue;
  ctx.fill();

  ctx.fillStyle = text;
  ctx.font = 'bold 19px "Inter", system-ui, Arial, sans-serif';
  ctx.fillText(label || 'EXECUTIVE QA REPORT', 105, 65);

  if (data.reportStatus) {
    const statusText = data.reportStatus.toUpperCase();
    rounded(1150, 36, 184, 44, 22);
    ctx.fillStyle = isDark ? slateBlue : navy;
    ctx.fill();
    ctx.fillStyle = isDark ? '#09111C' : '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.font = 'bold 17px "Inter", system-ui, Arial, sans-serif';
    ctx.fillText(statusText, 1242, 64);
    ctx.textAlign = 'left';
  }

  // Centralized Application Logo (/LOGO/logo.svg) rendered on Boardroom presentation screen
  const logoImg = ensureBoardroomLogo();
  if (logoImg && logoImg.complete && logoImg.naturalWidth > 0 && typeof ctx.drawImage === 'function') {
    const maxW = 156;
    const maxH = 38;
    const scale = Math.min(maxW / logoImg.naturalWidth, maxH / logoImg.naturalHeight);
    const drawW = logoImg.naturalWidth * scale;
    const drawH = logoImg.naturalHeight * scale;
    const rightAnchor = data.reportStatus ? 1130 : 1334;
    ctx.drawImage(logoImg, rightAnchor - drawW, 39 + (maxH - drawH) / 2, drawW, drawH);
  }

  // Project Tag + Title + Subtitle
  ctx.fillStyle = slateBlue;
  ctx.font = 'bold 21px "Inter", system-ui, Arial, sans-serif';
  ctx.fillText((data.projectName || 'EXECUTIVE BRIEFING').toUpperCase().slice(0, 44), 68, 134);

  ctx.fillStyle = text;
  ctx.font = 'bold 74px "Inter", system-ui, Arial, sans-serif';
  const title = data.reportTitle || 'Weekly Status Report';
  const words = title.split(/\s+/);
  let line = '';
  let y = 220;
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > 930 && line) {
      ctx.fillText(line, 68, y);
      line = word;
      y += 77;
    } else line = next;
  }
  ctx.fillText(line, 68, y);

  if (data.subtitle) {
    ctx.fillStyle = muted;
    ctx.font = '22px "Inter", system-ui, Arial, sans-serif';
    const subtitle = data.subtitle.length > 92 ? `${data.subtitle.slice(0, 89)}…` : data.subtitle;
    ctx.fillText(subtitle, 70, Math.min(318, y + 52));
  }

  // Three NexoraPay-inspired KPI Cards
  const cards = [
    { x: 68, value: data.supportEmails, name: 'SUPPORT EMAILS', kind: 'dots' as const },
    { x: 388, value: data.newFeatures, name: 'NEW RELEASE FEATURES', kind: 'bars' as const },
    { x: 708, value: data.codeFixes, name: 'SUPPORT FIX TESTING', kind: 'featured' as const },
  ];

  for (const card of cards) {
    rounded(card.x, 348, 294, 120, 24);
    if (card.kind === 'featured') {
      const cardGrad = ctx.createLinearGradient(card.x, 348, card.x + 294, 468);
      cardGrad.addColorStop(0, '#142B4A');
      cardGrad.addColorStop(0.58, '#3E6089');
      cardGrad.addColorStop(1, '#7898BA');
      ctx.fillStyle = cardGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.22)';
    } else {
      ctx.fillStyle = cardSurface;
      ctx.fill();
      ctx.strokeStyle = cardBorder;
    }
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Accent bar
    ctx.fillStyle = card.kind === 'featured' ? 'rgba(255,255,255,.65)' : accent;
    rounded(card.x + 22, 366, 40, 4, 2);
    ctx.fill();

    // Value + uppercase label
    ctx.fillStyle = card.kind === 'featured' ? '#FFFFFF' : text;
    ctx.font = 'bold 50px "Inter", system-ui, Arial, sans-serif';
    ctx.fillText(String(card.value ?? 0), card.x + 22, 428);

    ctx.fillStyle = card.kind === 'featured' ? 'rgba(241,245,249,.82)' : muted;
    ctx.font = 'bold 14px "Inter", system-ui, Arial, sans-serif';
    ctx.fillText(card.name, card.x + 22, 452);

    if (card.kind === 'dots') {
      // Soft silver/navy circular telemetry indicator
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(card.x + 222 + i * 18, 396, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = i === 2 ? accent : (isDark ? 'rgba(120,152,186,.28)' : '#DDE5EF');
        ctx.fill();
      }
    } else if (card.kind === 'bars') {
      // NexoraPay-inspired vertical pill bars
      const heights = [18, 34, 24, 30];
      for (let b = 0; b < heights.length; b++) {
        const h = heights[b];
        rounded(card.x + 206 + b * 16, 422 - h, 9, h, 4.5);
        ctx.fillStyle = b === 1 ? accent : (isDark ? 'rgba(120,152,186,.25)' : '#E5EAF0');
        ctx.fill();
      }
    } else {
      // Metallic silver-navy glass chip mark on featured card
      rounded(card.x + 234, 370, 36, 24, 6);
      ctx.fillStyle = 'rgba(255,255,255,.22)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.45)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  // Right-side Executive Quality Score Panel
  if (data.qualityScore !== undefined) {
    rounded(1030, 148, 304, 320, 26);
    ctx.fillStyle = cardSurface;
    ctx.fill();
    ctx.strokeStyle = cardBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = muted;
    ctx.font = 'bold 16px "Inter", system-ui, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('EXECUTIVE QUALITY SCORE', 1182, 190);

    // Track arc
    ctx.beginPath();
    ctx.arc(1182, 308, 82, -Math.PI / 2, 1.5 * Math.PI);
    ctx.strokeStyle = isDark ? '#1E2E44' : '#E5EAF0';
    ctx.lineWidth = 13;
    ctx.stroke();

    // Active Deep Navy -> Slate Blue Gradient Arc
    const arcGrad = ctx.createLinearGradient(1100, 226, 1264, 390);
    arcGrad.addColorStop(0, isDark ? slateBlue : navy);
    arcGrad.addColorStop(1, isDark ? '#C3D7EC' : slateBlue);
    ctx.beginPath();
    ctx.arc(1182, 308, 82, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, Math.min(100, data.qualityScore)) / 100);
    ctx.strokeStyle = arcGrad;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.fillStyle = text;
    ctx.font = 'bold 68px "Inter", system-ui, Arial, sans-serif';
    ctx.fillText(String(Math.round(data.qualityScore)), 1182, 326);

    // Quality label pill badge
    const labelText = (data.qualityLabel || 'QUALITY').toUpperCase().slice(0, 22);
    rounded(1088, 412, 188, 34, 17);
    ctx.fillStyle = isDark ? 'rgba(120,152,186,.18)' : '#EAF0F6';
    ctx.fill();
    ctx.fillStyle = isDark ? '#B7CEE5' : navy;
    ctx.font = 'bold 16px "Inter", system-ui, Arial, sans-serif';
    ctx.fillText(labelText, 1182, 435);
    ctx.textAlign = 'left';
  }
}
