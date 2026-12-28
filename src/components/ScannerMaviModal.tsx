'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Camera,
  Image as ImageIcon,
  Sparkles,
  CheckCircle2,
  Flame,
  RefreshCw,
  AlertCircle,
  Download,
  Share2,
  Send,
  Coins,
  Scale,
  Utensils,
} from 'lucide-react';
import { trackDailyChallengeProgress } from '@/components/DailyChallengesCard';

export interface MealSharePayload {
  dishName: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  healthScore: number;
  aiAdvice: string;
  imageWithWatermark: string;
}

interface ScannerFittModalProps {
  isOpen: boolean;
  onClose: () => void;
  onShareToFeed?: (payload: MealSharePayload) => void | Promise<void>;
  /** Retorna true se a cobrança de 90 Mavicoins foi concluída, ou false se não houver saldo/cancelou. */
  onChargeMavicoins?: (amount: number, reason: string) => boolean | Promise<boolean>;
}

interface AnalysisResult {
  dishName: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  healthScore: number;
  aiAdvice: string;
}

const LOGO_SRC = '/logo-mavitai.png';
const CLEAN_IMAGE_COIN_COST = 90;

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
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

function drawWatermarkStamp(
  ctx: CanvasRenderingContext2D,
  logoImg: HTMLImageElement | null,
  centerX: number,
  centerY: number,
  stampWidth: number,
  alpha: number,
  angleRad = -0.14
) {
  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.rotate(angleRad);
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = 'screen';

  if (logoImg) {
    const ratio = logoImg.height / logoImg.width || 0.45;
    const stampHeight = Math.min(130, stampWidth * ratio);
    ctx.drawImage(
      logoImg,
      -stampWidth / 2,
      -stampHeight / 2,
      stampWidth,
      stampHeight
    );
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 38px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MAVITAI', 0, 12);
    ctx.textAlign = 'left';
  }

  ctx.restore();
}

async function renderMealCardCanvas(
  photoDataUrl: string,
  data: AnalysisResult,
  options: { withWatermark: boolean }
): Promise<string> {
  const width = 1080;
  const height = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    return photoDataUrl;
  }

  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, '#07111e');
  bgGrad.addColorStop(0.55, '#0b192c');
  bgGrad.addColorStop(1, '#06101b');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  let logoImg: HTMLImageElement | null = null;
  try {
    logoImg = await loadImageElement(LOGO_SRC);
  } catch {
    logoImg = null;
  }

  if (logoImg) {
    const logoMaxW = 300;
    const ratio = logoImg.height / logoImg.width;
    const logoW = logoMaxW;
    const logoH = Math.min(115, logoW * ratio);
    ctx.drawImage(logoImg, 72, 74, logoW, logoH);
  } else {
    ctx.fillStyle = '#10b981';
    ctx.font = '900 42px system-ui, -apple-system, sans-serif';
    ctx.fillText('MAVITAI', 72, 118);
  }

  drawRoundedRect(ctx, width - 292, 82, 220, 66, 33);
  ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.45)';
  ctx.stroke();

  ctx.fillStyle = '#34d399';
  ctx.font = '800 28px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Score ${data.healthScore}/100`, width - 182, 124);
  ctx.textAlign = 'left';

  const photoX = 72;
  const photoY = 215;
  const photoW = width - 144;
  const photoH = 760;

  ctx.save();
  drawRoundedRect(ctx, photoX, photoY, photoW, photoH, 36);
  ctx.clip();

  try {
    const img = await loadImageElement(photoDataUrl);
    const imgRatio = img.width / img.height;
    const boxRatio = photoW / photoH;
    let sx = 0;
    let sy = 0;
    let sw = img.width;
    let sh = img.height;

    if (imgRatio > boxRatio) {
      sw = img.height * boxRatio;
      sx = (img.width - sw) / 2;
    } else {
      sh = img.width / boxRatio;
      sy = (img.height - sh) / 2;
    }

    ctx.drawImage(img, sx, sy, sw, sh, photoX, photoY, photoW, photoH);
  } catch {
    ctx.fillStyle = '#112238';
    ctx.fillRect(photoX, photoY, photoW, photoH);
  }

  if (options.withWatermark) {
    drawWatermarkStamp(
      ctx,
      logoImg,
      photoX + photoW * 0.28,
      photoY + photoH * 0.18,
      235,
      0.18,
      -0.16
    );
    drawWatermarkStamp(
      ctx,
      logoImg,
      photoX + photoW * 0.72,
      photoY + photoH * 0.22,
      225,
      0.16,
      0.12
    );
    drawWatermarkStamp(
      ctx,
      logoImg,
      photoX + photoW * 0.5,
      photoY + photoH * 0.5,
      320,
      0.22,
      -0.12
    );
    drawWatermarkStamp(
      ctx,
      logoImg,
      photoX + photoW * 0.25,
      photoY + photoH * 0.8,
      220,
      0.16,
      0.14
    );
    drawWatermarkStamp(
      ctx,
      logoImg,
      photoX + photoW * 0.77,
      photoY + photoH * 0.84,
      210,
      0.24,
      -0.08
    );
  }

  ctx.restore();

  drawRoundedRect(ctx, 72, 1015, width - 144, 245, 32);
  ctx.fillStyle = 'rgba(15, 28, 46, 0.92)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.25)';
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 38px system-ui, -apple-system, sans-serif';
  const dishTitle =
    data.dishName.length > 44 ? `${data.dishName.slice(0, 41)}...` : data.dishName;
  ctx.fillText(dishTitle, 112, 1078);

  ctx.fillStyle = '#34d399';
  ctx.font = '900 68px system-ui, -apple-system, sans-serif';
  ctx.fillText(`${data.calories} kcal`, 112, 1172);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 26px system-ui, -apple-system, sans-serif';
  ctx.fillText('Estimativa nutricional gerada pela IA Maví', 112, 1222);

  const macros = [
    { label: 'Proteínas', value: `${data.protein}g`, color: '#60a5fa' },
    { label: 'Carboidratos', value: `${data.carbs}g`, color: '#34d399' },
    { label: 'Gorduras', value: `${data.fats}g`, color: '#fb7185' },
  ];

  const cardGap = 24;
  const cardW = (width - 144 - cardGap * 2) / 3;
  const cardY = 1295;
  const cardH = 185;

  macros.forEach((macro, idx) => {
    const cx = 72 + idx * (cardW + cardGap);
    drawRoundedRect(ctx, cx, cardY, cardW, cardH, 28);
    ctx.fillStyle = 'rgba(15, 28, 46, 0.92)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 26px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(macro.label, cx + cardW / 2, cardY + 62);

    ctx.fillStyle = macro.color;
    ctx.font = '900 50px system-ui, -apple-system, sans-serif';
    ctx.fillText(macro.value, cx + cardW / 2, cardY + 132);
    ctx.textAlign = 'left';
  });

  drawRoundedRect(ctx, 72, 1515, width - 144, 270, 32);
  ctx.fillStyle = 'rgba(15, 28, 46, 0.92)';
  ctx.fill();

  ctx.fillStyle = '#34d399';
  ctx.font = '800 28px system-ui, -apple-system, sans-serif';
  ctx.fillText('Análise da IA Maví', 112, 1572);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '500 27px system-ui, -apple-system, sans-serif';
  const words = data.aiAdvice.split(/\s+/);
  let line = '';
  let lineY = 1624;
  const maxWidth = width - 224;
  let lineCount = 0;

  for (const word of words) {
    const testLine = line ? `${line} ${word}` : word;
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, 112, lineY);
      line = word;
      lineY += 40;
      lineCount++;
      if (lineCount >= 3) break;
    } else {
      line = testLine;
    }
  }
  if (line && lineCount < 3) {
    ctx.fillText(line, 112, lineY);
  }

  return canvas.toDataURL('image/png');
}

function dataUrlToFile(dataUrl: string, filename: string): File {
  const arr = dataUrl.split(',');
  const mimeMatch = arr[0].match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const bstr = atob(arr[1] || '');
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  while (n--) {
    u8arr[n] = bstr.charCodeAt(n);
  }
  return new File([u8arr], filename, { type: mime });
}

function triggerDownload(dataUrl: string, filename: string) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export default function ScannerFittModal({
  isOpen,
  onClose,
  onShareToFeed,
  onChargeMavicoins,
}: ScannerFittModalProps) {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [watermarkedImage, setWatermarkedImage] = useState<string | null>(null);
  const [dishDetails, setDishDetails] = useState<string>('');
  const [portionGrams, setPortionGrams] = useState<string>('');
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [isPreparingShare, setIsPreparingShare] = useState<boolean>(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const parsedGrams = Number(portionGrams.replace(',', '.').trim());
  const validGrams =
    portionGrams.trim().length > 0 && Number.isFinite(parsedGrams) && parsedGrams > 0
      ? Math.round(parsedGrams)
      : null;
  const trimmedDetails = dishDetails.trim();

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const mimeType = file.type || 'image/jpeg';
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        setSelectedImage(base64String);
        setWatermarkedImage(null);
        setFeedbackBanner(null);
        analyzeMealWithGemini(base64String, mimeType);
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };

  const analyzeMealWithGemini = async (imageBase64: string, mimeType: string) => {
    setIsAnalyzing(true);
    setResult(null);
    setErrorMsg(null);

    try {
      const optionalParts: string[] = [];
      if (trimmedDetails) {
        optionalParts.push(`Ingredientes/itens no prato: ${trimmedDetails}`);
      }
      if (validGrams) {
        optionalParts.push(`Peso total aproximado: ${validGrams}g`);
      }
      const optionalNotes = optionalParts.join(' | ');

      const response = await fetch('/api/analyze-meal', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          imageBase64,
          mimeType,
          dishDetails: trimmedDetails || undefined,
          portionGrams: validGrams ?? undefined,
          optionalNotes: optionalNotes || undefined,
        }),
      });

      const payload = await response.json().catch(() => null);

      if (!response.ok) {
        const serverMessage =
          typeof payload?.error === 'string' && payload.error.trim().length > 0
            ? payload.error.trim()
            : `Falha na resposta do servidor (${response.status}).`;
        throw new Error(serverMessage);
      }

      const baseDishName = String(
        payload?.dishName ?? payload?.mealName ?? 'Refeição analisada'
      );
      const formattedDishName =
        validGrams && !baseDishName.toLowerCase().includes(`${validGrams}g`)
          ? `${baseDishName} (${validGrams}g)`
          : baseDishName;

      const normalized: AnalysisResult = {
        dishName: formattedDishName,
        calories: Number(payload?.calories ?? 0),
        protein: Number(payload?.protein ?? 0),
        carbs: Number(payload?.carbs ?? 0),
        fats: Number(payload?.fats ?? payload?.fat ?? 0),
        healthScore: Number(payload?.healthScore ?? 0),
        aiAdvice: String(
          payload?.aiAdvice ?? payload?.summary ?? 'Análise concluída com sucesso.'
        ),
      };

      setResult(normalized);
      trackDailyChallengeProgress('challenge-hydration-meal', 1);

      const rendered = await renderMealCardCanvas(imageBase64, normalized, {
        withWatermark: true,
      });
      setWatermarkedImage(rendered);
    } catch (err: unknown) {
      console.error(err);
      const detail = err instanceof Error && err.message ? err.message : '';
      setErrorMsg(
        detail
          ? `${detail} (Verifique a chave GEMINI_API_KEY no .env.local e reinicie o servidor se necessário.)`
          : 'Não foi possível analisar a foto. Verifique se a chave GEMINI_API_KEY no .env.local está correta e tente novamente.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const getWatermarkedDataUrl = async (): Promise<string | null> => {
    if (watermarkedImage) return watermarkedImage;
    if (!selectedImage || !result) return null;
    setIsPreparingShare(true);
    try {
      const rendered = await renderMealCardCanvas(selectedImage, result, {
        withWatermark: true,
      });
      setWatermarkedImage(rendered);
      return rendered;
    } finally {
      setIsPreparingShare(false);
    }
  };

  const buildShareText = (data: AnalysisResult) =>
    `Prato analisado na MAVITAI: ${data.dishName} • ${data.calories} kcal (Proteínas: ${data.protein}g | Carboidratos: ${data.carbs}g | Gorduras: ${data.fats}g | Score: ${data.healthScore}/100). ${data.aiAdvice}`;

  const handleDownloadImage = async () => {
    const imgUrl = await getWatermarkedDataUrl();
    if (!imgUrl) return;
    triggerDownload(imgUrl, 'mavitai-refeicao.png');
    setFeedbackBanner('Imagem baixada com a logo da MAVITAI!');
  };

  const handleDownloadCleanImage = async () => {
    if (!selectedImage || !result) return;

    const confirmed = window.confirm(
      `Baixar imagem sem marca d’água custa ${CLEAN_IMAGE_COIN_COST} Mavicoins. Deseja confirmar?`
    );
    if (!confirmed) {
      setFeedbackBanner('Download sem marca d’água cancelado.');
      return;
    }

    if (onChargeMavicoins) {
      const charged = await onChargeMavicoins(
        CLEAN_IMAGE_COIN_COST,
        'Baixar imagem sem marca d’água no Scanner IA Maví'
      );
      if (!charged) {
        setFeedbackBanner(
          `Não foi possível concluir: você precisa de ${CLEAN_IMAGE_COIN_COST} Mavicoins.`
        );
        return;
      }
    }

    setIsPreparingShare(true);
    try {
      const cleanUrl = await renderMealCardCanvas(selectedImage, result, {
        withWatermark: false,
      });
      triggerDownload(cleanUrl, 'mavitai-refeicao-sem-marca.png');
      setFeedbackBanner(
        `Cobrança de ${CLEAN_IMAGE_COIN_COST} Mavicoins confirmada! Imagem sem marca d’água baixada.`
      );
    } finally {
      setIsPreparingShare(false);
    }
  };

  const handleNativeShare = async (channelLabel?: string) => {
    if (!result) return;
    const imgUrl = await getWatermarkedDataUrl();
    if (!imgUrl) return;

    const shareText = buildShareText(result);
    const file = dataUrlToFile(imgUrl, 'mavitai-refeicao.png');

    try {
      if (
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          title: `MAVITAI • ${result.dishName}`,
          text: shareText,
          files: [file],
        });
        setFeedbackBanner(
          `Compartilhamento aberto${channelLabel ? ` para ${channelLabel}` : ''} com a imagem MAVITAI.`
        );
        return;
      }

      triggerDownload(imgUrl, 'mavitai-refeicao.png');
      await navigator.clipboard?.writeText(shareText).catch(() => null);
      setFeedbackBanner(
        `No navegador do PC, a imagem MAVITAI foi baixada e o texto copiado para você anexar no ${channelLabel || 'aplicativo'}.`
      );
    } catch (err: unknown) {
      if ((err as Error)?.name !== 'AbortError') {
        setFeedbackBanner('Não foi possível abrir o compartilhamento neste dispositivo.');
      }
    }
  };

  const handleWhatsAppShare = async () => {
    if (!result) return;
    const imgUrl = await getWatermarkedDataUrl();
    const text = encodeURIComponent(buildShareText(result));

    if (imgUrl) {
      const file = dataUrlToFile(imgUrl, 'mavitai-refeicao.png');
      if (
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        await handleNativeShare('WhatsApp');
        return;
      }
      triggerDownload(imgUrl, 'mavitai-refeicao.png');
    }

    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer');
    setFeedbackBanner(
      'WhatsApp aberto! A imagem com a logo MAVITAI foi baixada para você anexar na conversa.'
    );
  };

  const handleFacebookShare = async () => {
    if (!result) return;
    const imgUrl = await getWatermarkedDataUrl();

    if (imgUrl) {
      const file = dataUrlToFile(imgUrl, 'mavitai-refeicao.png');
      if (
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        await handleNativeShare('Facebook');
        return;
      }
      triggerDownload(imgUrl, 'mavitai-refeicao.png');
    }

    const quote = encodeURIComponent(buildShareText(result));
    const pageUrl = encodeURIComponent(window.location.href);
    window.open(
      `https://www.facebook.com/sharer/sharer.php?u=${pageUrl}"e=${quote}`,
      '_blank',
      'noopener,noreferrer'
    );
    setFeedbackBanner(
      'Facebook aberto! Como o site do Facebook não recebe imagem automática por link no PC, baixamos a imagem MAVITAI para você anexar no post ou Story.'
    );
  };

  const handlePlatformShare = async () => {
    if (!result) return;
    const imgUrl = await getWatermarkedDataUrl();
    if (!imgUrl) return;

    if (onShareToFeed) {
      await onShareToFeed({
        ...result,
        imageWithWatermark: imgUrl,
      });
      setFeedbackBanner('Prato publicado com a logo da MAVITAI na plataforma!');
    } else {
      setFeedbackBanner(
        'Imagem pronta com a logo da MAVITAI. Conecte a função onShareToFeed para publicar no mural da plataforma.'
      );
    }
  };

  const handleReset = () => {
    setSelectedImage(null);
    setWatermarkedImage(null);
    setResult(null);
    setIsAnalyzing(false);
    setIsPreparingShare(false);
    setErrorMsg(null);
    setFeedbackBanner(null);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[#0d1527] border border-slate-800 w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl p-5 sm:p-6 relative shadow-2xl my-auto"
      >
        <div className="sticky top-0 z-20 flex items-start justify-between gap-3 pb-4 mb-4 bg-[#0d1527]/95 backdrop-blur-sm border-b border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 shrink-0 rounded-xl bg-emerald-600/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg sm:text-xl font-bold text-white leading-tight">
                Scanner IA Maví (Gemini Vision)
              </h3>
              <p className="text-xs text-slate-400">
                Análise nutricional real com inteligência artificial
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="shrink-0 text-slate-300 hover:text-slate-950 p-2 rounded-xl bg-slate-800 hover:bg-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!selectedImage && (
          <div className="space-y-4">
            <div className="bg-[#080d1a] border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-emerald-400">
                  Detalhes extras para maior precisão
                </span>
                <span className="text-[11px] text-slate-400">Não obrigatório</span>
              </div>

              <div>
                <label
                  htmlFor="scanner-dish-details"
                  className="flex items-center gap-1.5 text-xs font-semibold text-slate-200 mb-1.5"
                >
                  <Utensils className="w-3.5 h-3.5 text-emerald-400" />
                  O que tem no prato? (opcional)
                </label>
                <input
                  id="scanner-dish-details"
                  type="text"
                  value={dishDetails}
                  onChange={(e) => setDishDetails(e.target.value)}
                  placeholder="Ex.: 150g frango grelhado, arroz integral, feijão e azeite"
                  className="w-full rounded-xl bg-[#0d1527] border border-slate-700 focus:border-emerald-500 focus:outline-none px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500"
                />
              </div>

              <div>
                <label
                  htmlFor="scanner-portion-grams"
                  className="flex items-center gap-1.5 text-xs font-semibold text-slate-200 mb-1.5"
                >
                  <Scale className="w-3.5 h-3.5 text-emerald-400" />
                  Quantidade em gramas (opcional)
                </label>
                <input
                  id="scanner-portion-grams"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={5000}
                  value={portionGrams}
                  onChange={(e) => setPortionGrams(e.target.value)}
                  placeholder="Ex.: 350"
                  className="w-full rounded-xl bg-[#0d1527] border border-slate-700 focus:border-emerald-500 focus:outline-none px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500"
                />
              </div>
            </div>

            <div className="border-2 border-dashed border-slate-700 bg-[#080d1a] rounded-2xl p-6 sm:p-7 flex flex-col items-center justify-center text-center">
              <div className="w-14 h-14 rounded-full bg-emerald-600/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mb-3">
                <Camera className="w-7 h-7" />
              </div>
              <p className="text-sm font-bold text-slate-100">
                Como você quer enviar a foto do prato?
              </p>
              <p className="text-xs text-slate-400 mt-1 max-w-xs">
                Você pode enviar só a foto ou complementar com ingredientes e gramas
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full mt-5">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="w-full bg-emerald-600 hover:bg-emerald-500 text-slate-950 text-xs font-bold py-3 px-4 rounded-xl transition flex items-center justify-center gap-2"
                >
                  <Camera className="w-4 h-4" />
                  Tirar Foto
                </button>

                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="w-full bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 text-xs font-bold py-3 px-4 rounded-xl transition flex items-center justify-center gap-2"
                >
                  <ImageIcon className="w-4 h-4" />
                  Escolher da Galeria
                </button>
              </div>

              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleImageUpload}
                className="hidden"
              />

              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
            </div>
          </div>
        )}

        {selectedImage && isAnalyzing && (
          <div className="text-center py-8 space-y-4">
            <div className="relative w-48 h-48 mx-auto rounded-2xl overflow-hidden border-2 border-emerald-500 shadow-lg">
              <img
                src={selectedImage}
                alt="Prato Enviado"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 h-1 bg-emerald-500 shadow-[0_0_15px_#10b981] animate-bounce top-1/2" />
            </div>
            <div className="flex items-center justify-center gap-2 text-emerald-400 font-bold text-sm">
              <RefreshCw className="w-4 h-4 animate-spin" />
              A IA Maví está analisando sua refeição...
            </div>
            <p className="text-xs text-slate-400">
              Identificando ingredientes, peso aproximado e nutrientes
            </p>
          </div>
        )}

        {errorMsg && (
          <div className="bg-rose-500/10 border border-rose-500/30 p-4 rounded-xl space-y-3">
            <div className="flex items-center gap-2 text-rose-400 font-bold text-sm">
              <AlertCircle className="w-5 h-5" />
              Erro na Leitura da Imagem
            </div>
            <p className="text-xs text-slate-200">{errorMsg}</p>
            <button
              type="button"
              onClick={handleReset}
              className="w-full bg-white hover:bg-slate-200 text-slate-900 text-xs font-bold py-2.5 rounded-xl transition"
            >
              Tentar Novamente
            </button>
          </div>
        )}

        {selectedImage && !isAnalyzing && result && (
          <div className="space-y-4">
            <div className="flex gap-4 items-center bg-[#080d1a] p-3 rounded-xl border border-slate-800">
              <img
                src={watermarkedImage || selectedImage}
                alt="Refeição"
                className="w-20 h-20 rounded-lg object-cover border border-slate-700 shrink-0"
              />
              <div>
                <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                  MAVITAI • Ingredientes identificados pela IA
                </span>
                <h4 className="text-sm font-bold text-white mt-1">{result.dishName}</h4>
                <div className="flex items-center gap-1 text-xs text-slate-400 mt-1">
                  <span>Score Nutricional:</span>
                  <span className="font-bold text-emerald-400">{result.healthScore}/100</span>
                </div>
              </div>
            </div>

            <div className="bg-gradient-to-r from-emerald-500/10 to-orange-500/10 border border-emerald-500/30 p-4 rounded-xl flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-600/20 text-emerald-400 flex items-center justify-center">
                  <Flame className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-xs text-slate-400 block">Total Calórico Calculado</span>
                  <span className="text-2xl font-black text-emerald-400">
                    {result.calories} kcal
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="bg-[#080d1a] p-3 rounded-xl border border-slate-800 text-center">
                <span className="text-[10px] text-slate-400 block font-semibold">Proteínas</span>
                <span className="text-lg font-bold text-blue-400">{result.protein}g</span>
              </div>
              <div className="bg-[#080d1a] p-3 rounded-xl border border-slate-800 text-center">
                <span className="text-[10px] text-slate-400 block font-semibold">Carboidratos</span>
                <span className="text-lg font-bold text-emerald-400">{result.carbs}g</span>
              </div>
              <div className="bg-[#080d1a] p-3 rounded-xl border border-slate-800 text-center">
                <span className="text-[10px] text-slate-400 block font-semibold">Gorduras</span>
                <span className="text-lg font-bold text-rose-400">{result.fats}g</span>
              </div>
            </div>

            <div className="bg-[#080d1a] p-4 rounded-xl border border-slate-800">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400 mb-1">
                <Sparkles className="w-3.5 h-3.5" />
                Análise da IA Maví
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{result.aiAdvice}</p>
            </div>

            <div className="bg-[#080d1a] p-3.5 rounded-xl border border-slate-800 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleDownloadImage}
                  disabled={isPreparingShare}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400 hover:text-emerald-300 transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  Baixar imagem
                </button>

                <button
                  type="button"
                  onClick={handleDownloadCleanImage}
                  disabled={isPreparingShare}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-400 hover:text-amber-300 transition"
                >
                  <Coins className="w-3.5 h-3.5" />
                  Baixar sem marca d’água ({CLEAN_IMAGE_COIN_COST} Mavicoins)
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={handlePlatformShare}
                  disabled={isPreparingShare}
                  className="bg-emerald-600/15 hover:bg-emerald-600/25 text-emerald-400 text-[11px] font-bold py-2 px-2.5 rounded-lg transition flex items-center justify-center gap-1"
                >
                  <Send className="w-3.5 h-3.5" />
                  Na Maví
                </button>
                <button
                  type="button"
                  onClick={() => handleNativeShare('Instagram')}
                  disabled={isPreparingShare}
                  className="bg-white/95 hover:bg-white text-slate-900 text-[11px] font-bold py-2 px-2.5 rounded-lg transition flex items-center justify-center gap-1"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Instagram
                </button>
                <button
                  type="button"
                  onClick={handleWhatsAppShare}
                  disabled={isPreparingShare}
                  className="bg-white/95 hover:bg-white text-slate-900 text-[11px] font-bold py-2 px-2.5 rounded-lg transition flex items-center justify-center gap-1"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  WhatsApp
                </button>
                <button
                  type="button"
                  onClick={handleFacebookShare}
                  disabled={isPreparingShare}
                  className="bg-white/95 hover:bg-white text-slate-900 text-[11px] font-bold py-2 px-2.5 rounded-lg transition flex items-center justify-center gap-1"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Facebook
                </button>
              </div>

              <button
                type="button"
                onClick={() => handleNativeShare('outros aplicativos')}
                disabled={isPreparingShare}
                className="w-full bg-slate-800/80 hover:bg-slate-800 text-slate-200 text-[11px] font-semibold py-2 rounded-lg transition flex items-center justify-center gap-1.5"
              >
                <Share2 className="w-3.5 h-3.5" />
                Outros aplicativos (Story, TikTok, Messenger, etc.)
              </button>

              {feedbackBanner && (
                <p className="text-[11px] text-emerald-400 font-medium pt-0.5">
                  {feedbackBanner}
                </p>
              )}
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={handleReset}
                className="w-1/3 bg-white hover:bg-slate-200 text-slate-800 text-xs font-bold py-3 rounded-xl transition"
              >
                Escanear Outro
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-2/3 bg-emerald-600 hover:bg-emerald-500 text-slate-950 text-xs font-bold py-3 rounded-xl transition flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                Salvar no Diário
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}