'use client';

import React, { useEffect, useRef, useState } from 'react';
import { getSupabaseClient } from '@/lib/supabase';
import { trackDailyChallengeProgress } from '@/components/DailyChallengesCard';

interface ReelCommentItem {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

interface ReelVideoItem {
  id: string;
  author: string;
  handle: string;
  avatar: string;
  avatarUrl?: string;
  description: string;
  tags: string[];
  videoUrl?: string;
  likes: number;
  comments: ReelCommentItem[];
  shares: number;
  mavicoinsReward: number;
  videoBgColor: string;
}

interface ShortsFeedProps {
  onEarnMavicoins: (amount: number) => void;
}

const FEED_STORAGE_KEY = 'mavitai_social_feed_posts';
const EXAMPLE_AUTHORS = ['camila rocha', 'lucas mendes', 'lucas treinos', 'nutri carol'];

function isBlockedExampleAuthor(name?: string): boolean {
  const norm = (name || '').trim().toLowerCase();
  return EXAMPLE_AUTHORS.includes(norm);
}

function getYouTubeEmbedUrl(url?: string): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url.trim());
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = parsed.pathname.split('/').filter(Boolean)[0];
      return id ? `https://www.youtube.com/embed/${id}` : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (parsed.pathname.startsWith('/embed/')) {
        return `https://www.youtube.com${parsed.pathname}`;
      }
      if (parsed.pathname.startsWith('/shorts/')) {
        const id = parsed.pathname.split('/')[2];
        return id ? `https://www.youtube.com/embed/${id}` : null;
      }
      const id = parsed.searchParams.get('v');
      return id ? `https://www.youtube.com/embed/${id}` : null;
    }
  } catch {}
  return null;
}

function isSupportedVideoUrl(url: string): boolean {
  const clean = url.trim();
  if (!clean || clean.startsWith('blob:')) return false;
  return (
    clean.startsWith('https://') ||
    clean.startsWith('http://') ||
    clean.startsWith('data:video/') ||
    clean.startsWith('/')
  );
}

function mapPostToReel(post: Record<string, unknown>, index: number): ReelVideoItem | null {
  const mediaType = String(post.mediaType ?? post.media_type ?? '');
  const rawVideoUrl =
    typeof (post.videoUrl ?? post.video_url) === 'string'
      ? String(post.videoUrl ?? post.video_url).trim()
      : '';

  const isVideoPost =
    mediaType === 'short_video' ||
    mediaType === 'video' ||
    Boolean(rawVideoUrl);

  if (!isVideoPost || !isSupportedVideoUrl(rawVideoUrl)) {
    return null;
  }

  const author = String(post.author || 'Atleta Mavitai').trim();
  if (isBlockedExampleAuthor(author)) {
    return null;
  }

  const category = String(post.category || 'Treino');
  const rawComments = Array.isArray(post.comments) ? post.comments : [];
  const mappedComments: ReelCommentItem[] = rawComments.map((c, cIdx) => {
    const item = (c || {}) as Record<string, unknown>;
    return {
      id: String(item.id || `rc-${cIdx}`),
      author: String(item.author || 'Atleta'),
      text: String(item.text || ''),
      createdAt: String(item.createdAt || 'Agora'),
    };
  });

  const likedList = post.likedBy ?? post.liked_by;
  const rawLikes =
    typeof (post.likes ?? post.likes_count) === 'number'
      ? Number(post.likes ?? post.likes_count)
      : Array.isArray(likedList)
        ? likedList.length
        : 0;

  const slugHandle = author
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');

  const gradients = [
    'from-emerald-950 via-slate-900 to-black',
    'from-indigo-950 via-slate-900 to-black',
    'from-rose-950 via-slate-900 to-black',
  ];

  return {
    id: String(post.id || `reel-${index}`),
    author,
    handle: `@${slugHandle || 'atleta_mavitai'}`,
    avatar: author.slice(0, 2).toUpperCase(),
    avatarUrl:
      typeof (post.authorAvatar ?? post.author_avatar) === 'string'
        ? String(post.authorAvatar ?? post.author_avatar)
        : undefined,
    description: String(post.content || 'Reel publicado na comunidade Mavitai.'),
    tags: [`#${category.replace(/\s+/g, '')}`, '#Reels', '#Mavitai'],
    videoUrl: rawVideoUrl,
    likes: rawLikes,
    comments: mappedComments,
    shares: 0,
    mavicoinsReward: 10,
    videoBgColor: gradients[index % gradients.length],
  };
}

export default function ShortsFeed({ onEarnMavicoins }: ShortsFeedProps) {
  const [reels, setReels] = useState<ReelVideoItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [watchProgress, setWatchProgress] = useState<number>(0);
  const [claimedRewards, setClaimedRewards] = useState<Record<string, boolean>>({});
  const [isLiked, setIsLiked] = useState<Record<string, boolean>>({});
  const [extraLikes, setExtraLikes] = useState<Record<string, number>>({});
  const [localComments, setLocalComments] = useState<Record<string, ReelCommentItem[]>>({});
  const [showComments, setShowComments] = useState<boolean>(false);
  const [commentText, setCommentText] = useState<string>('');
  const [sharesCount, setSharesCount] = useState<Record<string, number>>({});
  const [videoPlaybackError, setVideoPlaybackError] = useState<boolean>(false);
  const [shareToast, setShareToast] = useState<string | null>(null);

  const [showCreateForm, setShowCreateForm] = useState<boolean>(false);
  const [newVideoUrl, setNewVideoUrl] = useState<string>(
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4'
  );
  const [newDescription, setNewDescription] = useState<string>('');
  const [newCategory, setNewCategory] = useState<string>('Treino');
  const [isPublishingReel, setIsPublishingReel] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const watchedChallengeReelsRef = useRef<Set<string>>(new Set());
  const currentIndexRef = useRef<number>(0);

  useEffect(() => {
    currentIndexRef.current = currentIndex;
  }, [currentIndex]);

  const loadReels = async (preferredPostId?: string) => {
    const collected: ReelVideoItem[] = [];
    const seenIds = new Set<string>();

    try {
      const saved = localStorage.getItem(FEED_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          parsed.forEach((item, idx) => {
            const mapped = mapPostToReel(item as Record<string, unknown>, idx);
            if (mapped && !seenIds.has(mapped.id)) {
              seenIds.add(mapped.id);
              collected.push(mapped);
            }
          });
        }
      }
    } catch {}

    const sb = getSupabaseClient();
    if (sb) {
      try {
        const { data } = await sb
          .from('posts')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(50);

        if (Array.isArray(data)) {
          data.forEach((row, idx) => {
            const mapped = mapPostToReel(row as Record<string, unknown>, idx);
            if (mapped && !seenIds.has(mapped.id)) {
              seenIds.add(mapped.id);
              collected.push(mapped);
            }
          });
        }
      } catch {}
    }

    setReels(collected);

    if (preferredPostId && collected.length > 0) {
      const foundIdx = collected.findIndex((r) => r.id === preferredPostId);
      if (foundIdx >= 0) {
        setCurrentIndex(foundIdx);
      }
    } else if (collected.length > 0 && currentIndexRef.current >= collected.length) {
      setCurrentIndex(0);
    }
  };

  useEffect(() => {
    let targetId: string | undefined;
    if (typeof window !== 'undefined') {
      try {
        targetId =
          sessionStorage.getItem('mavitai_selected_reel_post_id') || undefined;
      } catch {}
    }
    loadReels(targetId);

    const handleOpenReelsEvent = (event: Event) => {
      const customEvent = event as CustomEvent<{ postId?: string }>;
      loadReels(customEvent.detail?.postId);
    };

    const handleStorageChange = (event: StorageEvent) => {
      if (event.key === FEED_STORAGE_KEY) {
        loadReels();
      }
    };

    window.addEventListener('mavitai:open-reels', handleOpenReelsEvent);
    window.addEventListener('storage', handleStorageChange);
    return () => {
      window.removeEventListener('mavitai:open-reels', handleOpenReelsEvent);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  const currentVideo = reels[currentIndex] || null;

  useEffect(() => {
    setVideoPlaybackError(false);
    setShowComments(false);
    setWatchProgress(0);

    if (!currentVideo) return;

    let completedChallengeForReel = watchedChallengeReelsRef.current.has(
      currentVideo.id
    );
    let progressValue = 0;

    const interval = setInterval(() => {
      progressValue = Math.min(100, progressValue + 10);
      setWatchProgress(progressValue);

      if (progressValue >= 100) {
        clearInterval(interval);
        if (!completedChallengeForReel) {
          completedChallengeForReel = true;
          watchedChallengeReelsRef.current.add(currentVideo.id);
          queueMicrotask(() => {
            trackDailyChallengeProgress('challenge-feed-post', 1);
          });
        }
      }
    }, 400);

    return () => clearInterval(interval);
  }, [currentIndex, currentVideo?.id]);

  const handlePublishQuickReel = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUrl = newVideoUrl.trim();
    if (!isSupportedVideoUrl(cleanUrl)) {
      setShareToast(
        'Informe uma URL de vídeo válida (https://... .mp4 / .webm / YouTube).'
      );
      setTimeout(() => setShareToast(null), 2500);
      return;
    }

    setIsPublishingReel(true);
    const newId = `reel-${Date.now()}`;
    const contentText =
      newDescription.trim() ||
      `Vídeo curto de ${newCategory.toLowerCase()} na Mavitai!`;

    let authorName = 'Atleta Mavitai';
    try {
      const sessionRaw = localStorage.getItem('mavitai_user_session');
      if (sessionRaw) {
        const parsedSession = JSON.parse(sessionRaw);
        if (
          typeof parsedSession.userName === 'string' &&
          parsedSession.userName.trim()
        ) {
          authorName = parsedSession.userName.trim();
        }
      }
    } catch {}

    const newPostRecord = {
      id: newId,
      author: authorName,
      category: newCategory,
      content: contentText,
      mediaType: 'short_video',
      videoUrl: cleanUrl,
      likes: 0,
      comments: [],
      createdAt: 'Agora',
    };

    try {
      const existingRaw = localStorage.getItem(FEED_STORAGE_KEY);
      const existingList = existingRaw ? JSON.parse(existingRaw) : [];
      const nextList = Array.isArray(existingList)
        ? [newPostRecord, ...existingList]
        : [newPostRecord];
      localStorage.setItem(FEED_STORAGE_KEY, JSON.stringify(nextList));
    } catch {}

    const sb = getSupabaseClient();
    if (sb) {
      try {
        await sb.from('posts').upsert({
          id: newId,
          author: authorName,
          content: contentText,
          media_type: 'short_video',
          video_url: cleanUrl,
          created_at: new Date().toISOString(),
        });
      } catch {}
    }

    trackDailyChallengeProgress('challenge-feed-post', 1);
    setNewDescription('');
    setShowCreateForm(false);
    await loadReels(newId);
    setCurrentIndex(0);
    setIsPublishingReel(false);
    setShareToast('Reel publicado e carregado no player!');
    setTimeout(() => setShareToast(null), 2500);
  };

  if (!currentVideo) {
    return (
      <div className="w-full max-w-2xl mx-auto rounded-3xl border border-slate-200 bg-slate-50 p-6 text-center space-y-3">
        <p className="text-sm font-bold text-slate-900">
          Nenhum Reel / Vídeo Curto publicado ainda
        </p>
        <p className="text-xs text-slate-600">
          Publique um vídeo curto no Feed ou adicione um agora mesmo para assistir no modo Reels e ganhar MV.
        </p>
        <button
          type="button"
          onClick={() => setShowCreateForm((prev) => !prev)}
          className="rounded-xl bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-extrabold text-xs px-4 py-2 transition cursor-pointer"
        >
          {showCreateForm ? 'Fechar formulário' : '+ Publicar Vídeo Curto Agora'}
        </button>

        {showCreateForm && (
          <form
            onSubmit={handlePublishQuickReel}
            className="text-left space-y-2.5 pt-2 border-t border-slate-200"
          >
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                URL do vídeo (.mp4 / .webm / YouTube)
              </label>
              <input
                type="text"
                value={newVideoUrl}
                onChange={(e) => setNewVideoUrl(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Categoria
              </label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              >
                <option value="Treino">Treino</option>
                <option value="Nutrição">Nutrição</option>
                <option value="Corrida">Corrida</option>
                <option value="Mentalidade">Mentalidade</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Descrição curta
              </label>
              <input
                type="text"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="Ex.: Série final de pernas hoje!"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              />
            </div>
            <button
              type="submit"
              disabled={isPublishingReel}
              className="w-full rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs py-2.5 cursor-pointer"
            >
              {isPublishingReel ? 'Publicando...' : 'Publicar no Mavitai Shorts'}
            </button>
          </form>
        )}

        {shareToast && (
          <p className="text-xs font-bold text-emerald-700">{shareToast}</p>
        )}
      </div>
    );
  }

  const baseLikes = currentVideo.likes + (extraLikes[currentVideo.id] || 0);
  const allComments = [
    ...currentVideo.comments,
    ...(localComments[currentVideo.id] || []),
  ];
  const totalShares = currentVideo.shares + (sharesCount[currentVideo.id] || 0);
  const ytEmbedUrl = getYouTubeEmbedUrl(currentVideo.videoUrl);

  const handleClaimCoins = () => {
    if (!claimedRewards[currentVideo.id] && watchProgress >= 100) {
      setClaimedRewards((prev) => ({ ...prev, [currentVideo.id]: true }));
      onEarnMavicoins(currentVideo.mavicoinsReward);
    }
  };

  const toggleLike = (id: string) => {
    const liked = Boolean(isLiked[id]);
    setIsLiked((prev) => ({ ...prev, [id]: !liked }));
    setExtraLikes((prev) => ({
      ...prev,
      [id]: (prev[id] || 0) + (liked ? -1 : 1),
    }));
    if (!liked) {
      trackDailyChallengeProgress('challenge-feed-post', 1);
    }
  };

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = commentText.trim();
    if (!clean) return;
    const entry: ReelCommentItem = {
      id: `rc-${Date.now()}`,
      author: 'Você',
      text: clean,
      createdAt: 'Agora',
    };
    setLocalComments((prev) => ({
      ...prev,
      [currentVideo.id]: [...(prev[currentVideo.id] || []), entry],
    }));
    setCommentText('');
    trackDailyChallengeProgress('challenge-feed-post', 1);
  };

  const handleShare = async () => {
    setSharesCount((prev) => ({
      ...prev,
      [currentVideo.id]: (prev[currentVideo.id] || 0) + 1,
    }));
    trackDailyChallengeProgress('challenge-feed-post', 1);
    const url =
      typeof window !== 'undefined' ? window.location.href : 'https://mavitai.app';
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(`${currentVideo.description} ${url}`);
        setShareToast('Link copiado para compartilhar!');
        setTimeout(() => setShareToast(null), 2000);
      }
    } catch {}
  };

  const handleNext = () => {
    if (reels.length <= 1) return;
    setCurrentIndex((prev) => (prev + 1) % reels.length);
  };

  return (
    <div className="space-y-3">
      <div className="flex justify-center">
        <button
          type="button"
          onClick={() => setShowCreateForm((prev) => !prev)}
          className="rounded-full bg-slate-900 hover:bg-slate-800 text-emerald-300 border border-emerald-500/30 font-bold text-xs px-4 py-1.5 transition cursor-pointer"
        >
          {showCreateForm ? 'Fechar novo Reel' : '+ Novo Vídeo Curto'}
        </button>
      </div>

      {showCreateForm && (
        <form
          onSubmit={handlePublishQuickReel}
          className="w-full max-w-xl mx-auto rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5 text-slate-900 shadow-lg"
        >
          <p className="text-xs font-extrabold text-slate-900">
            Publicar Reel no Mavitai Shorts
          </p>
          <input
            type="text"
            value={newVideoUrl}
            onChange={(e) => setNewVideoUrl(e.target.value)}
            placeholder="URL do vídeo (.mp4 / .webm / YouTube)"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
          />
          <div className="flex gap-2">
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="rounded-xl border border-slate-300 px-2.5 py-2 text-xs bg-white"
            >
              <option value="Treino">Treino</option>
              <option value="Nutrição">Nutrição</option>
              <option value="Corrida">Corrida</option>
              <option value="Mentalidade">Mentalidade</option>
            </select>
            <input
              type="text"
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              placeholder="Descrição curta..."
              className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={isPublishingReel}
            className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-extrabold text-xs py-2 cursor-pointer"
          >
            {isPublishingReel ? 'Publicando...' : 'Publicar Reel'}
          </button>
        </form>
      )}

      <div className="relative w-full max-w-4xl mx-auto min-h-[420px] bg-black rounded-3xl overflow-hidden border-2 border-slate-800 shadow-2xl flex flex-col justify-between text-white">
        {/* PLAYER DE VÍDEO HORIZONTAL */}
        <div
          className={`relative w-full aspect-video max-h-[480px] bg-gradient-to-b ${currentVideo.videoBgColor} flex items-center justify-center`}
        >
          {ytEmbedUrl ? (
            <iframe
              key={ytEmbedUrl}
              src={ytEmbedUrl}
              title={`Reel de ${currentVideo.author}`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="w-full h-full"
            />
          ) : currentVideo.videoUrl && !videoPlaybackError ? (
            <video
              ref={videoRef}
              key={currentVideo.videoUrl}
              src={currentVideo.videoUrl}
              controls
              autoPlay
              playsInline
              loop
              onError={() => setVideoPlaybackError(true)}
              className="w-full h-full object-contain bg-black"
            />
          ) : (
            <div className="text-center p-6 space-y-2">
              <span className="text-5xl block">🎬</span>
              <p className="text-xs text-slate-300">
                Não foi possível carregar o vídeo deste Reel.
              </p>
            </div>
          )}

          {/* TOP BAR: RECOMPENSA MV + NAVEGAÇÃO */}
          <div className="absolute top-0 inset-x-0 z-10 p-4 flex justify-between items-center gap-2 bg-gradient-to-b from-black/80 to-transparent">
            <div className="flex items-center gap-2 bg-slate-900/85 px-3 py-1.5 rounded-full border border-amber-500/40">
              <span className="text-xs font-bold">🪙</span>
              <div className="w-20 bg-white/20 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-emerald-500 h-full transition-all duration-300"
                  style={{ width: `${watchProgress}%` }}
                />
              </div>
              <button
                type="button"
                onClick={handleClaimCoins}
                disabled={watchProgress < 100 || claimedRewards[currentVideo.id]}
                className={`text-xs px-2 py-1 rounded-full font-bold transition cursor-pointer ${
                  claimedRewards[currentVideo.id]
                    ? 'bg-slate-700 text-slate-300 cursor-not-allowed'
                    : watchProgress === 100
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                      : 'bg-white/15 text-slate-300 opacity-60'
                }`}
              >
                {claimedRewards[currentVideo.id]
                  ? 'Coletado'
                  : `+${currentVideo.mavicoinsReward} MV`}
              </button>
            </div>

            <button
              type="button"
              onClick={handleNext}
              className="bg-white/15 hover:bg-white/25 text-xs text-white font-bold border border-white/20 px-3 py-1.5 rounded-full transition cursor-pointer"
            >
              Próximo ({currentIndex + 1}/{reels.length}) ➡️
            </button>
          </div>
        </div>

        {shareToast && (
          <div className="relative z-10 mx-4 my-2 rounded-xl bg-emerald-600 text-slate-950 text-xs font-bold px-3 py-1.5 text-center">
            {shareToast}
          </div>
        )}

        {/* GAVETA DE COMENTÁRIOS */}
        {showComments && (
          <div className="relative z-10 mx-4 my-2 rounded-2xl bg-slate-950/95 border border-white/15 p-3 space-y-2 max-h-44 overflow-y-auto">
            <div className="flex items-center justify-between text-xs font-bold text-slate-200">
              <span>Comentários ({allComments.length})</span>
              <button
                type="button"
                onClick={() => setShowComments(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                Fechar
              </button>
            </div>
            <div className="space-y-1">
              {allComments.map((c) => (
                <p key={c.id} className="text-[11px] text-slate-200">
                  <strong className="text-emerald-400">{c.author}:</strong> {c.text}
                </p>
              ))}
            </div>
            <form onSubmit={handleAddComment} className="flex gap-1.5 pt-1">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Comentar no Reel..."
                className="flex-1 rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                className="rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs px-2.5 py-1 cursor-pointer"
              >
                Enviar
              </button>
            </form>
          </div>
        )}

        {/* RODAPÉ HORIZONTAL: AUTOR, DESCRIÇÃO E AÇÕES */}
        <div className="relative z-10 p-4 bg-gradient-to-t from-black via-black/90 to-slate-950 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-white/10">
          <div className="space-y-2 min-w-0">
            <div className="flex items-center gap-2.5">
              {currentVideo.avatarUrl ? (
                <img
                  src={currentVideo.avatarUrl}
                  alt={currentVideo.author}
                  className="w-9 h-9 rounded-full object-cover border border-emerald-400/50"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-emerald-600/25 border border-emerald-400/50 text-emerald-300 font-black text-xs flex items-center justify-center">
                  {currentVideo.avatar}
                </div>
              )}
              <div>
                <h4 className="font-bold text-sm text-white">
                  {currentVideo.author}
                </h4>
                <p className="text-xs text-emerald-400">{currentVideo.handle}</p>
              </div>
            </div>
            <p className="text-xs text-slate-100 line-clamp-2">
              {currentVideo.description}
            </p>
            <div className="flex gap-1 flex-wrap">
              {currentVideo.tags.map((tag, idx) => (
                <span
                  key={idx}
                  className="text-[10px] text-emerald-300 font-semibold bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 rounded"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => toggleLike(currentVideo.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full border text-xs font-bold transition cursor-pointer ${
                isLiked[currentVideo.id]
                  ? 'bg-rose-500/25 border-rose-500 text-rose-300'
                  : 'bg-white/10 border-white/20 text-white hover:bg-white/20'
              }`}
            >
              <span>❤️</span>
              <span>{baseLikes}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowComments((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/10 border border-white/20 text-white hover:bg-white/20 text-xs font-bold transition cursor-pointer"
            >
              <span>💬</span>
              <span>{allComments.length}</span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/10 border border-white/20 text-white hover:bg-white/20 text-xs font-bold transition cursor-pointer"
            >
              <span>↗️</span>
              <span>{totalShares}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}