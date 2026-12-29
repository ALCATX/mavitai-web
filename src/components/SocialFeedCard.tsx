'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  Cake,
  Camera,
  CameraOff,
  Check,
  Film,
  Gift,
  Heart,
  Lock,
  Maximize2,
  MessageCircle,
  Minimize2,
  PlusCircle,
  Radio,
  Search,
  Send,
  Share2,
  Sparkles,
  Square,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  Video,
} from 'lucide-react';
import { ExtendedUserProfile } from '@/components/UserMenuModal';
import { getSupabaseClient } from '@/lib/supabase';
import { trackDailyChallengeProgress } from '@/components/DailyChallengesCard';

interface FeedComment {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

interface LiveGiftEntry {
  id: string;
  sender: string;
  giftLabel: string;
  costMv: number;
  createdAt: string;
}

type PostMediaType = 'text_photo' | 'short_video' | 'long_video' | 'live';

interface SocialPost {
  id: string;
  author: string;
  authorAvatar?: string;
  communityId?: string;
  communityName?: string;
  category: 'Treino' | 'Nutrição' | 'Conquista';
  mediaType: PostMediaType;
  content: string;
  imageUrl?: string;
  videoUrl?: string;
  videoDurationSec?: number;
  videoError?: boolean;
  liveTitle?: string;
  isLiveEnded?: boolean;
  liveStartedAt?: string;
  liveStartedTimestamp?: number;
  likes: number;
  likedBy: string[];
  likedByMe: boolean;
  comments: FeedComment[];
  gifts?: LiveGiftEntry[];
  createdAt: string;
}

interface CommunityItem {
  id: string;
  name: string;
  category: 'Treino' | 'Nutrição' | 'Corrida' | 'Estilo de Vida';
  description: string;
  members: string[];
  createdBy: string;
}

interface SuggestedMember {
  name: string;
  username?: string;
  avatar?: string;
  badge: string;
  postsCount: number;
}

interface FeedNotificationItem {
  id: string;
  type: 'following_post' | 'platform_update';
  title: string;
  detail: string;
  createdAt: string;
  read: boolean;
}

interface SocialFeedCardProps {
  userName: string;
  userAvatar?: string;
  userProfile?: ExtendedUserProfile;
  isAuthenticated?: boolean;
  onRequireAuth?: () => void;
  onEarnMavicoins: (amount: number) => boolean;
}

const FEED_STORAGE_KEY = 'mavitai_social_feed_posts';
const FOLLOWING_STORAGE_KEY = 'mavitai_social_following_v1';
const COMMUNITIES_STORAGE_KEY = 'mavitai_social_communities_v1';
const NOTIF_PREFS_STORAGE_KEY = 'mavitai_social_notif_prefs_v1';
const NOTIF_ITEMS_STORAGE_KEY = 'mavitai_social_notif_items_v1';
const MAX_REEL_DURATION_SEC = 90;

const PLATFORM_UPDATES: Array<{ id: string; title: string; detail: string }> = [
  {
    id: 'upd-feed-reels-2026',
    title: 'Feed, Comunidades e Reels conectados',
    detail:
      'Agora você pode buscar atletas por nome ou @username, seguir perfis, tirar fotos ou gravar vídeos direto pela câmera e abrir Reels de até 1 min 30 s.',
  },
];

const LIVE_GIFTS = [
  { id: 'energia', label: '⚡ Raio de Energia', cost: 10 },
  { id: 'foco', label: '🔥 Foco Total', cost: 25 },
  { id: 'trofeu', label: '🏆 Troféu Mavitai', cost: 50 },
];

const EXAMPLE_AUTHORS = ['camila rocha', 'lucas mendes'];
const EXAMPLE_CONTENTS = [
  'fechando 4 semanas seguidas de consistência! foco na execução limpa e no ritmo sustentável sem pressa.',
  'prato montado simples e funcional: proteína bem servida, carboidrato na medida certa e muita água no dia.',
];

function isExamplePost(post: SocialPost): boolean {
  const normAuthor = (post.author || '').trim().toLowerCase();
  const normContent = (post.content || '').trim().toLowerCase();
  if (post.id?.startsWith('seed-') || post.id?.startsWith('example-')) {
    return true;
  }
  if (EXAMPLE_AUTHORS.includes(normAuthor)) {
    return true;
  }
  if (EXAMPLE_CONTENTS.some((ex) => normContent.startsWith(ex.slice(0, 45)))) {
    return true;
  }
  return false;
}

function formatSeconds(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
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

function getVideoDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const tempUrl = URL.createObjectURL(file);
    const el = document.createElement('video');
    el.preload = 'metadata';
    const cleanup = () => URL.revokeObjectURL(tempUrl);
    el.onloadedmetadata = () => {
      const dur = Number.isFinite(el.duration) ? el.duration : 0;
      cleanup();
      resolve(dur);
    };
    el.onerror = () => {
      cleanup();
      resolve(0);
    };
    el.src = tempUrl;
  });
}

function buildProfileSlug(name: string, username?: string): string {
  const base = (username || name || 'atleta')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  return base || 'atleta_mavitai';
}

function isBirthdayToday(isoDate?: string): boolean {
  if (!isoDate) return false;
  const parts = isoDate.split('-');
  if (parts.length !== 3) return false;
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  const now = new Date();
  return now.getMonth() + 1 === month && now.getDate() === day;
}

function mapDbRowToPost(
  row: Record<string, unknown>,
  currentUser: string
): SocialPost {
  const likedByList = Array.isArray(row.liked_by)
    ? (row.liked_by as string[]).filter(Boolean)
    : [];
  const commentsList = Array.isArray(row.comments)
    ? (row.comments as FeedComment[])
    : [];
  const giftsList = Array.isArray(row.gifts)
    ? (row.gifts as LiveGiftEntry[])
    : [];
  const rawLikes =
    typeof row.likes_count === 'number' ? row.likes_count : likedByList.length;

  return {
    id: String(row.id || `post-${Date.now()}`),
    author: String(row.author || 'Atleta Mavitai'),
    authorAvatar:
      typeof row.author_avatar === 'string' ? row.author_avatar : undefined,
    communityId:
      typeof row.community_id === 'string' ? row.community_id : undefined,
    communityName:
      typeof row.community_name === 'string' ? row.community_name : undefined,
    category:
      row.category === 'Nutrição' || row.category === 'Conquista'
        ? row.category
        : 'Treino',
    mediaType:
      row.media_type === 'short_video' ||
      row.media_type === 'long_video' ||
      row.media_type === 'live'
        ? row.media_type
        : 'text_photo',
    content: String(row.content || ''),
    imageUrl: typeof row.image_url === 'string' ? row.image_url : undefined,
    videoUrl: typeof row.video_url === 'string' ? row.video_url : undefined,
    videoError: false,
    liveTitle:
      typeof row.live_title === 'string' ? row.live_title : undefined,
    isLiveEnded: Boolean(row.is_live_ended),
    liveStartedAt:
      typeof row.live_started_at === 'string' ? row.live_started_at : undefined,
    liveStartedTimestamp:
      typeof row.live_started_timestamp === 'number'
        ? row.live_started_timestamp
        : undefined,
    likes: Math.max(rawLikes, likedByList.length),
    likedBy: likedByList,
    likedByMe: likedByList.includes(currentUser),
    comments: commentsList,
    gifts: giftsList,
    createdAt: String(row.created_label || 'Agora'),
  };
}

function mapPostToDbRow(post: SocialPost) {
  return {
    id: post.id,
    author: post.author,
    author_avatar: post.authorAvatar || null,
    community_id: post.communityId || null,
    community_name: post.communityName || null,
    category: post.category,
    media_type: post.mediaType,
    content: post.content,
    image_url: post.imageUrl || null,
    video_url:
      post.videoUrl && !post.videoUrl.startsWith('blob:')
        ? post.videoUrl
        : null,
    live_title: post.liveTitle || null,
    is_live_ended: Boolean(post.isLiveEnded),
    live_started_at: post.liveStartedAt || null,
    live_started_timestamp: post.liveStartedTimestamp || null,
    likes_count: post.likes,
    liked_by: post.likedBy,
    comments: post.comments,
    gifts: post.gifts || [],
    created_label: post.createdAt,
  };
}

function LiveRoomBox({
  stream,
  isLiveEnded,
  title,
  gifts,
  onToggleCamera,
  onSendGift,
}: {
  stream: MediaStream | null;
  isLiveEnded?: boolean;
  title?: string;
  gifts: LiveGiftEntry[];
  onToggleCamera: () => void;
  onSendGift: (giftLabel: string, costMv: number) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (stream && !isLiveEnded) {
      el.srcObject = stream;
    } else {
      el.srcObject = null;
    }
  }, [stream, isLiveEnded]);

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const handleToggleFullscreen = async () => {
    const container = boxRef.current;
    if (!container) return;

    try {
      if (!document.fullscreenElement && container.requestFullscreen) {
        await container.requestFullscreen();
        setIsFullscreen(true);
        return;
      }
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
        setIsFullscreen(false);
        return;
      }
    } catch {}

    setIsFullscreen((prev) => !prev);
  };

  return (
    <div
      ref={boxRef}
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 bg-slate-950 text-white p-4 sm:p-6 flex flex-col justify-between overflow-y-auto'
          : 'rounded-xl border border-rose-500/30 bg-gradient-to-br from-slate-950 via-[#10192d] to-rose-950/60 text-white p-4 sm:p-5 space-y-3'
      }
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-white">
            {title || 'Live da Comunidade Mavitai'}
          </h3>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleToggleFullscreen}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white/10 hover:bg-white/20 text-white border border-white/20 transition cursor-pointer"
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span>Sair da Tela Cheia</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Tela Cheia</span>
                </>
              )}
            </button>

            {!isLiveEnded && (
              <button
                type="button"
                onClick={onToggleCamera}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>{stream ? 'Desligar Câmera' : 'Ligar Câmera'}</span>
              </button>
            )}
          </div>
        </div>

        {stream && !isLiveEnded ? (
          <div
            className={
              isFullscreen
                ? 'overflow-hidden rounded-xl border border-rose-500/40 bg-black w-full max-h-[65vh] aspect-video mx-auto'
                : 'overflow-hidden rounded-xl border border-rose-500/40 bg-black aspect-video max-h-80 w-full'
            }
          >
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
          </div>
        ) : (
          <div className="rounded-xl bg-black/55 border border-white/10 p-4">
            <p className="text-xs text-slate-300">
              {isLiveEnded
                ? 'Esta transmissão ao vivo foi encerrada e a câmera foi desligada.'
                : 'Clique em "Ligar Câmera" para mostrar sua imagem ao vivo ou use "Tela Cheia" para ampliar a visualização.'}
            </p>
          </div>
        )}
      </div>

      <div className="pt-3 border-t border-white/15 space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
            <Gift className="w-3.5 h-3.5" />
            <span>Enviar Presente (MV)</span>
          </span>

          <div className="flex items-center gap-1.5 flex-wrap">
            {LIVE_GIFTS.map((gift) => (
              <button
                key={gift.id}
                type="button"
                onClick={() => onSendGift(gift.label, gift.cost)}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 border border-amber-400/30 transition cursor-pointer"
              >
                {gift.label} • {gift.cost} MV
              </button>
            ))}
          </div>
        </div>

        {gifts.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {gifts.slice(-5).map((g) => (
              <span
                key={g.id}
                className="text-[11px] bg-white/10 border border-white/10 rounded-full px-2.5 py-0.5 text-slate-100"
              >
                <strong>{g.sender}</strong> enviou {g.giftLabel} ({g.costMv} MV)
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function SocialFeedCard({
  userName,
  userAvatar,
  userProfile,
  isAuthenticated = true,
  onRequireAuth,
  onEarnMavicoins,
}: SocialFeedCardProps) {
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [following, setFollowing] = useState<string[]>([]);
  const [communities, setCommunities] = useState<CommunityItem[]>([]);
  const [directoryProfiles, setDirectoryProfiles] = useState<
    Array<{ name: string; username?: string; avatar?: string; badge: string }>
  >([]);
  const [selectedCommunityId, setSelectedCommunityId] = useState<string>('all');
  const [hydrated, setHydrated] = useState<boolean>(false);
  const [feedFilter, setFeedFilter] = useState<'all' | PostMediaType>('all');

  const [peopleSearch, setPeopleSearch] = useState<string>('');
  const [remoteSearchResults, setRemoteSearchResults] = useState<SuggestedMember[]>([]);
  const [isSearchingPeople, setIsSearchingPeople] = useState<boolean>(false);

  const [browserPermission, setBrowserPermission] = useState<
    NotificationPermission | 'unsupported'
  >('default');
  const [notifyFollowingPosts, setNotifyFollowingPosts] =
    useState<boolean>(true);
  const [notifyPlatformUpdates, setNotifyPlatformUpdates] =
    useState<boolean>(true);
  const [notifications, setNotifications] = useState<FeedNotificationItem[]>([]);
  const [showNotificationsPanel, setShowNotificationsPanel] =
    useState<boolean>(false);
  const seenPostIdsRef = useRef<Set<string>>(new Set());
  const initialPostsLoadedRef = useRef<boolean>(false);

  const [showCreateCommunity, setShowCreateCommunity] = useState<boolean>(false);
  const [newCommunityName, setNewCommunityName] = useState<string>('');
  const [newCommunityCategory, setNewCommunityCategory] =
    useState<CommunityItem['category']>('Treino');
  const [newCommunityDesc, setNewCommunityDesc] = useState<string>('');

  const [mediaType, setMediaType] = useState<PostMediaType>('text_photo');
  const [selectedPostCommunityId, setSelectedPostCommunityId] =
    useState<string>('');
  const [newContent, setNewContent] = useState<string>('');
  const [newCategory, setNewCategory] =
    useState<SocialPost['category']>('Treino');
  const [imagePreview, setImagePreview] = useState<string | undefined>(
    undefined
  );
  const [videoUrl, setVideoUrl] = useState<string | undefined>(undefined);
  const [videoDurationSec, setVideoDurationSec] = useState<number | undefined>(
    undefined
  );
  const [videoLinkInput, setVideoLinkInput] = useState<string>('');
  const [liveTitle, setLiveTitle] = useState<string>('');
  const [feedback, setFeedback] = useState<string | null>(null);

  // Câmera para live
  const [liveStream, setLiveStream] = useState<MediaStream | null>(null);
  const [isCameraLoading, setIsCameraLoading] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isComposerCameraFullscreen, setIsComposerCameraFullscreen] =
    useState<boolean>(false);
  const composerVideoRef = useRef<HTMLVideoElement | null>(null);
  const composerCameraBoxRef = useRef<HTMLDivElement | null>(null);

  // Câmera para capturar foto / gravar vídeo curto ou longo
  const [captureMode, setCaptureMode] = useState<'none' | 'photo' | 'video'>(
    'none'
  );
  const [captureStream, setCaptureStream] = useState<MediaStream | null>(null);
  const [isRecordingVideo, setIsRecordingVideo] = useState<boolean>(false);
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);
  const captureVideoRef = useRef<HTMLVideoElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [commentInputs, setCommentInputs] = useState<Record<string, string>>(
    {}
  );
  const [openCommentsPostId, setOpenCommentsPostId] = useState<string | null>(
    null
  );
  const [openLikesPostId, setOpenLikesPostId] = useState<string | null>(null);
  const [openSharePostId, setOpenSharePostId] = useState<string | null>(null);
  const [copiedPostId, setCopiedPostId] = useState<string | null>(null);

  const currentUser = userName.trim() || 'Atleta Mavitai';

  const ensureAuth = (actionLabel: string): boolean => {
    if (isAuthenticated) return true;
    setFeedback(`Faça login para ${actionLabel}.`);
    onRequireAuth?.();
    return false;
  };

  const syncPostToSupabase = async (post: SocialPost) => {
    const sb = getSupabaseClient();
    if (!sb) return;
    await sb.from('posts').upsert(mapPostToDbRow(post));
  };

  useEffect(() => {
    if (!isAuthenticated || !userName.trim()) return;
    const sb = getSupabaseClient();
    if (!sb) return;

    const cleanName = userName.trim();
    const slug = buildProfileSlug(cleanName, userProfile?.username);
    const rawGoals = (userProfile as { goals?: unknown } | undefined)?.goals;
    const goalText =
      Array.isArray(rawGoals) && rawGoals.length > 0
        ? String(rawGoals[0])
        : typeof rawGoals === 'string' && rawGoals.trim()
          ? rawGoals.trim()
          : 'Atleta Mavitai';

    sb.from('profiles')
      .upsert({
        id: slug,
        full_name: cleanName,
        username: userProfile?.username || slug,
        avatar_url: userAvatar || null,
        goal: goalText,
        updated_at: new Date().toISOString(),
      })
      .then(({ error }) => {
        if (error) {
          console.warn('[profiles upsert]:', error.message);
        }
      });
  }, [isAuthenticated, userName, userAvatar, userProfile?.username, userProfile?.goals]);

  const stopCaptureCamera = () => {
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== 'inactive'
    ) {
      try {
        mediaRecorderRef.current.stop();
      } catch {}
    }
    if (captureStream) {
      captureStream.getTracks().forEach((t) => t.stop());
      setCaptureStream(null);
    }
    setIsRecordingVideo(false);
    setRecordingSeconds(0);
    setCaptureMode('none');
  };

  useEffect(() => {
    const el = captureVideoRef.current;
    if (!el) return;
    el.srcObject = captureStream;
  }, [captureStream, captureMode]);

  useEffect(() => {
    return () => {
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
      if (captureStream) {
        captureStream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [captureStream]);

  const handleOpenPhotoCamera = async () => {
    if (!ensureAuth('tirar foto na câmera')) return;
    stopCaptureCamera();

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setFeedback('Seu navegador não suporta acesso direto à câmera.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      setCaptureStream(stream);
      setCaptureMode('photo');
      setMediaType('text_photo');
      setFeedback('Câmera pronta. Clique em "Capturar Foto".');
    } catch {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
        setCaptureStream(stream);
        setCaptureMode('photo');
        setMediaType('text_photo');
        setFeedback('Câmera pronta. Clique em "Capturar Foto".');
      } catch {
        setFeedback(
          'Permissão de câmera negada ou nenhuma câmera encontrada no dispositivo.'
        );
      }
    }
  };

  const handleTakePhotoFromCamera = () => {
    const video = captureVideoRef.current;
    if (!video || !captureStream) return;
    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    setImagePreview(dataUrl);
    setVideoUrl(undefined);
    setVideoDurationSec(undefined);
    stopCaptureCamera();
    setFeedback('Foto capturada da câmera e pronta para publicar!');
  };

  const handleOpenVideoCamera = async () => {
    if (!ensureAuth('gravar vídeo na câmera')) return;
    stopCaptureCamera();

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setFeedback('Seu navegador não suporta acesso direto à câmera.');
      return;
    }

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
          audio: true,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }
      setCaptureStream(stream);
      setCaptureMode('video');
      setFeedback(
        mediaType === 'short_video'
          ? 'Câmera pronta para Reel/Vídeo Curto (máx. 1 min 30 s).'
          : 'Câmera pronta para gravar vídeo do feed.'
      );
    } catch {
      setFeedback(
        'Permissão de câmera negada ou nenhuma câmera encontrada no dispositivo.'
      );
    }
  };

  const handleStopRecordingVideo = () => {
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== 'inactive'
    ) {
      mediaRecorderRef.current.stop();
    }
    setIsRecordingVideo(false);
  };

  const handleStartRecordingVideo = () => {
    if (!captureStream || isRecordingVideo) return;
    if (typeof MediaRecorder === 'undefined') {
      setFeedback('Seu navegador não suporta gravação de vídeo via câmera.');
      return;
    }

    recordedChunksRef.current = [];
    setRecordingSeconds(0);

    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(captureStream, {
        mimeType: MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
          ? 'video/webm;codecs=vp8,opus'
          : 'video/webm',
      });
    } catch {
      recorder = new MediaRecorder(captureStream);
    }

    const startTime = Date.now();
    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        recordedChunksRef.current.push(event.data);
      }
    };

    recorder.onstop = () => {
      const elapsedSec = Math.max(1, Math.round((Date.now() - startTime) / 1000));
      const blob = new Blob(recordedChunksRef.current, {
        type: recorder.mimeType || 'video/webm',
      });
      const maxPersistBytes = 8 * 1024 * 1024;
      setVideoDurationSec(elapsedSec);
      setImagePreview(undefined);

      if (blob.size <= maxPersistBytes) {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            setVideoUrl(reader.result);
            setFeedback(
              `Vídeo gravado (${formatSeconds(elapsedSec)}) e pronto para publicar!`
            );
          }
        };
        reader.readAsDataURL(blob);
      } else {
        const objectUrl = URL.createObjectURL(blob);
        setVideoUrl(objectUrl);
        setFeedback(
          `Vídeo gravado (${formatSeconds(elapsedSec)}) carregado para prévia.`
        );
      }

      if (captureStream) {
        captureStream.getTracks().forEach((t) => t.stop());
        setCaptureStream(null);
      }
      setCaptureMode('none');
      setRecordingSeconds(0);
    };

    mediaRecorderRef.current = recorder;
    recorder.start(250);
    setIsRecordingVideo(true);

    recordingTimerRef.current = setInterval(() => {
      const sec = Math.floor((Date.now() - startTime) / 1000);
      setRecordingSeconds(sec);
      if (mediaType === 'short_video' && sec >= MAX_REEL_DURATION_SEC) {
        handleStopRecordingVideo();
        setFeedback(
          'Limite de 1 min 30 s atingido para Reels/Vídeo Curto. Gravação encerrada automaticamente.'
        );
      }
    }, 500);
  };

  const triggerSystemNotification = (title: string, body: string) => {
    if (
      typeof window === 'undefined' ||
      !('Notification' in window) ||
      Notification.permission !== 'granted'
    ) {
      return;
    }
    try {
      new Notification(title, { body });
    } catch {}
  };

  const pushFeedNotification = (
    item: Omit<FeedNotificationItem, 'id' | 'createdAt' | 'read'>,
    fireBrowserAlert: boolean
  ) => {
    const created: FeedNotificationItem = {
      ...item,
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: 'Agora',
      read: false,
    };
    setNotifications((prev) => [created, ...prev].slice(0, 30));
    if (fireBrowserAlert) {
      triggerSystemNotification(created.title, created.detail);
    }
  };

  const handleRequestNotificationPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setBrowserPermission('unsupported');
      setFeedback(
        'Seu navegador não suporta notificações nativas; você ainda verá os avisos no sino da Mavitai.'
      );
      return;
    }

    try {
      const perm = await Notification.requestPermission();
      setBrowserPermission(perm);
      if (perm === 'granted') {
        setNotifyFollowingPosts(true);
        setNotifyPlatformUpdates(true);
        pushFeedNotification(
          {
            type: 'platform_update',
            title: 'Notificações ativadas na Mavitai',
            detail:
              'Você será avisado quando quem você segue publicar ou quando houver novidades na plataforma.',
          },
          true
        );
        setFeedback('Notificações autorizadas com sucesso!');
      } else if (perm === 'denied') {
        setFeedback(
          'Permissão bloqueada no navegador. Você pode reativar nas configurações do site no navegador.'
        );
      } else {
        setFeedback('Permissão de notificação não confirmada.');
      }
    } catch {
      setFeedback('Não foi possível solicitar permissão de notificação.');
    }
  };

  const handleOpenInReels = (post: SocialPost) => {
    if (!post.videoUrl) return;
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.setItem('mavitai_selected_reel_post_id', post.id);
      } catch {}
      window.dispatchEvent(
        new CustomEvent('mavitai:open-reels', {
          detail: {
            postId: post.id,
            videoUrl: post.videoUrl,
            author: post.author,
            content: post.content,
          },
        })
      );
    }
    setFeedback(
      `Vídeo de ${post.author} enviado para o modo Reels. Se o player ainda não abrir, confira o ShortsFeed.`
    );
  };

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setBrowserPermission(Notification.permission);
    } else {
      setBrowserPermission('unsupported');
    }

    try {
      const savedPrefs = localStorage.getItem(NOTIF_PREFS_STORAGE_KEY);
      if (savedPrefs) {
        const parsed = JSON.parse(savedPrefs);
        if (typeof parsed.notifyFollowingPosts === 'boolean') {
          setNotifyFollowingPosts(parsed.notifyFollowingPosts);
        }
        if (typeof parsed.notifyPlatformUpdates === 'boolean') {
          setNotifyPlatformUpdates(parsed.notifyPlatformUpdates);
        }
      }

      const savedNotifs = localStorage.getItem(NOTIF_ITEMS_STORAGE_KEY);
      if (savedNotifs) {
        const parsedNotifs = JSON.parse(savedNotifs);
        if (Array.isArray(parsedNotifs)) {
          setNotifications(parsedNotifs);
        }
      }
    } catch {}
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        NOTIF_PREFS_STORAGE_KEY,
        JSON.stringify({
          notifyFollowingPosts,
          notifyPlatformUpdates,
        })
      );
    } catch {}
  }, [notifyFollowingPosts, notifyPlatformUpdates]);

  useEffect(() => {
    try {
      localStorage.setItem(
        NOTIF_ITEMS_STORAGE_KEY,
        JSON.stringify(notifications.slice(0, 30))
      );
    } catch {}
  }, [notifications]);

  useEffect(() => {
    if (!hydrated || !notifyPlatformUpdates) return;
    setNotifications((prev) => {
      const existingIds = new Set(prev.map((n) => n.id));
      const additions: FeedNotificationItem[] = [];
      for (const upd of PLATFORM_UPDATES) {
        const notifId = `plat-${upd.id}`;
        if (!existingIds.has(notifId)) {
          additions.push({
            id: notifId,
            type: 'platform_update',
            title: upd.title,
            detail: upd.detail,
            createdAt: 'Novidade',
            read: false,
          });
        }
      }
      return additions.length > 0 ? [...additions, ...prev].slice(0, 30) : prev;
    });
  }, [hydrated, notifyPlatformUpdates]);

  useEffect(() => {
    if (!hydrated) return;
    if (!initialPostsLoadedRef.current) {
      posts.forEach((p) => seenPostIdsRef.current.add(p.id));
      initialPostsLoadedRef.current = true;
      return;
    }

    for (const post of posts) {
      if (seenPostIdsRef.current.has(post.id)) continue;
      seenPostIdsRef.current.add(post.id);

      if (
        notifyFollowingPosts &&
        post.author !== currentUser &&
        following.includes(post.author)
      ) {
        pushFeedNotification(
          {
            type: 'following_post',
            title: `Novo post de ${post.author}`,
            detail: post.content,
          },
          browserPermission === 'granted'
        );
      }
    }
  }, [
    posts,
    hydrated,
    following,
    currentUser,
    notifyFollowingPosts,
    browserPermission,
  ]);

  useEffect(() => {
    let active = true;

    const fetchRemoteData = async (isInitial = false) => {
      let localPosts: SocialPost[] = [];
      let localCommunities: CommunityItem[] = [];

      if (isInitial) {
        try {
          const saved = localStorage.getItem(FEED_STORAGE_KEY);
          if (saved) {
            const parsed = JSON.parse(saved);
            if (Array.isArray(parsed)) {
              localPosts = parsed
                .filter((p: SocialPost) => p && !isExamplePost(p))
                .map((p: SocialPost) => {
                  const likedByList = Array.isArray(p.likedBy)
                    ? p.likedBy.filter(Boolean)
                    : [];
                  const count =
                    typeof p.likes === 'number' ? p.likes : likedByList.length;
                  return {
                    ...p,
                    likedBy: likedByList,
                    likedByMe: likedByList.includes(currentUser),
                    likes: Math.max(count, likedByList.length),
                    comments: Array.isArray(p.comments) ? p.comments : [],
                    gifts: Array.isArray(p.gifts) ? p.gifts : [],
                    videoUrl:
                      p.videoUrl && p.videoUrl.startsWith('blob:')
                        ? undefined
                        : p.videoUrl,
                  };
                });
            }
          }

          const savedFollowing = localStorage.getItem(FOLLOWING_STORAGE_KEY);
          if (savedFollowing) {
            const parsedFollowing = JSON.parse(savedFollowing);
            if (Array.isArray(parsedFollowing) && active) {
              setFollowing(
                parsedFollowing.filter((x): x is string => typeof x === 'string')
              );
            }
          }

          const savedCommunities = localStorage.getItem(COMMUNITIES_STORAGE_KEY);
          if (savedCommunities) {
            const parsedCommunities = JSON.parse(savedCommunities);
            if (Array.isArray(parsedCommunities)) {
              localCommunities = parsedCommunities;
            }
          }
        } catch {}
      }

      const sb = getSupabaseClient();
      if (sb) {
        const [
          { data: dbPosts },
          { data: dbCommunities },
          { data: dbProfiles },
          { data: dbFollows },
        ] = await Promise.all([
          sb
            .from('posts')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(100),
          sb
            .from('communities')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(100),
          sb
            .from('profiles')
            .select('*')
            .order('updated_at', { ascending: false })
            .limit(150),
          isAuthenticated && userName.trim()
            ? sb
                .from('follows')
                .select('following_name')
                .eq('follower_name', userName.trim())
            : Promise.resolve({ data: null }),
        ]);

        if (active && Array.isArray(dbFollows)) {
          const remoteFollowing = dbFollows
            .map((row) =>
              String((row as Record<string, unknown>).following_name || '').trim()
            )
            .filter(Boolean);
          setFollowing(remoteFollowing);
        }

        if (active && Array.isArray(dbPosts)) {
          const mapped = dbPosts
            .map((row) =>
              mapDbRowToPost(row as Record<string, unknown>, currentUser)
            )
            .filter((p) => !isExamplePost(p));

          if (isInitial) {
            const byId = new Map<string, SocialPost>();
            for (const item of [...mapped, ...localPosts]) {
              if (!byId.has(item.id)) byId.set(item.id, item);
            }
            localPosts = Array.from(byId.values());
          } else {
            setPosts((prev) => {
              const byId = new Map<string, SocialPost>();
              for (const item of mapped) {
                byId.set(item.id, item);
              }
              for (const prevItem of prev) {
                if (!byId.has(prevItem.id)) {
                  byId.set(prevItem.id, prevItem);
                }
              }
              return Array.from(byId.values());
            });
          }
        }

        if (active && Array.isArray(dbCommunities)) {
          const mappedComms: CommunityItem[] = dbCommunities.map((c) => ({
            id: String(c.id),
            name: String(c.name || ''),
            category:
              c.category === 'Nutrição' ||
              c.category === 'Corrida' ||
              c.category === 'Estilo de Vida'
                ? c.category
                : 'Treino',
            description: String(c.description || ''),
            members: Array.isArray(c.members) ? (c.members as string[]) : [],
            createdBy: String(c.created_by || ''),
          }));

          if (isInitial) {
            const commMap = new Map<string, CommunityItem>();
            for (const item of [...mappedComms, ...localCommunities]) {
              if (!commMap.has(item.id)) commMap.set(item.id, item);
            }
            localCommunities = Array.from(commMap.values());
          } else {
            setCommunities(mappedComms);
          }
        }

        if (active && Array.isArray(dbProfiles)) {
          const parsedProfiles: Array<{
            name: string;
            username?: string;
            avatar?: string;
            badge: string;
          }> = [];

          for (const row of dbProfiles) {
            const r = row as Record<string, unknown>;
            const displayName = String(
              r.full_name || r.name || r.username || ''
            ).trim();
            if (!displayName) continue;
            parsedProfiles.push({
              name: displayName,
              username:
                typeof r.username === 'string' && r.username.trim()
                  ? r.username.trim().replace(/^@/, '')
                  : undefined,
              avatar:
                typeof r.avatar_url === 'string'
                  ? r.avatar_url
                  : typeof r.avatar === 'string'
                    ? r.avatar
                    : undefined,
              badge: String(r.goal || r.category || 'Atleta Mavitai'),
            });
          }
          setDirectoryProfiles(parsedProfiles);
        }
      }

      if (!active) return;
      if (isInitial) {
        setPosts(localPosts);
        setCommunities(localCommunities);
        setHydrated(true);
      }
    };

    fetchRemoteData(true);

    const sb = getSupabaseClient();
    const channel = sb
      ? sb
          .channel('mavitai-social-live-sync')
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'posts' },
            () => {
              fetchRemoteData(false);
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'profiles' },
            () => {
              fetchRemoteData(false);
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'communities' },
            () => {
              fetchRemoteData(false);
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'follows' },
            () => {
              fetchRemoteData(false);
            }
          )
          .subscribe()
      : null;

    const interval = setInterval(() => {
      fetchRemoteData(false);
    }, 12000);

    return () => {
      active = false;
      clearInterval(interval);
      if (sb && channel) {
        sb.removeChannel(channel);
      }
    };
  }, [currentUser, isAuthenticated, userName]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      const serializable = posts
        .filter((p) => !isExamplePost(p))
        .map((p) => ({
          ...p,
          videoUrl:
            p.videoUrl && p.videoUrl.startsWith('blob:')
              ? undefined
              : p.videoUrl,
        }));
      localStorage.setItem(FEED_STORAGE_KEY, JSON.stringify(serializable));
      localStorage.setItem(FOLLOWING_STORAGE_KEY, JSON.stringify(following));
      localStorage.setItem(
        COMMUNITIES_STORAGE_KEY,
        JSON.stringify(communities)
      );
    } catch {}
  }, [hydrated, posts, following, communities]);

  useEffect(() => {
    const term = peopleSearch.trim().replace(/^@/, '');
    if (!term) {
      setRemoteSearchResults([]);
      setIsSearchingPeople(false);
      return;
    }

    const sb = getSupabaseClient();
    if (!sb) {
      setRemoteSearchResults([]);
      setIsSearchingPeople(false);
      return;
    }

    let cancelled = false;
    setIsSearchingPeople(true);

    const timer = setTimeout(async () => {
      try {
        const safeTerm = term.replace(/[%_,]/g, '');
        let rows: Array<Record<string, unknown>> = [];

        const primary = await sb
          .from('profiles')
          .select('*')
          .or(`full_name.ilike.%${safeTerm}%,username.ilike.%${safeTerm}%`)
          .limit(30);

        if (!primary.error && Array.isArray(primary.data)) {
          rows = primary.data as Array<Record<string, unknown>>;
        } else {
          const fallback = await sb
            .from('profiles')
            .select('*')
            .ilike('full_name', `%${safeTerm}%`)
            .limit(30);

          if (!fallback.error && Array.isArray(fallback.data)) {
            rows = fallback.data as Array<Record<string, unknown>>;
          }
        }

        if (cancelled) return;

        const mapped: SuggestedMember[] = [];
        const cleanCurrentName = userName.trim().toLowerCase();
        const cleanCurrentUsername = (userProfile?.username || '')
          .trim()
          .replace(/^@/, '')
          .toLowerCase();

        for (const r of rows) {
          const name = String(r.full_name || r.name || r.username || '').trim();
          if (!name) continue;

          const username: string | undefined =
            typeof r.username === 'string' && r.username.trim()
              ? r.username.trim().replace(/^@/, '')
              : undefined;

          const isSelf =
            (Boolean(cleanCurrentName) &&
              name.toLowerCase() === cleanCurrentName) ||
            (Boolean(username) &&
              Boolean(cleanCurrentUsername) &&
              username!.toLowerCase() === cleanCurrentUsername);

          if (isSelf) continue;

          mapped.push({
            name,
            username,
            avatar:
              typeof r.avatar_url === 'string'
                ? r.avatar_url
                : typeof r.avatar === 'string'
                  ? r.avatar
                  : undefined,
            badge: String(r.goal || r.category || 'Atleta Mavitai'),
            postsCount: 0,
          });
        }

        setRemoteSearchResults(mapped);
      } finally {
        if (!cancelled) setIsSearchingPeople(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [peopleSearch, userName, userProfile?.username]);

  useEffect(() => {
    const el = composerVideoRef.current;
    if (!el) return;
    el.srcObject = liveStream;
  }, [liveStream, mediaType, isComposerCameraFullscreen]);

  useEffect(() => {
    const handleFsChange = () => {
      setIsComposerCameraFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  useEffect(() => {
    return () => {
      if (liveStream) {
        liveStream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [liveStream]);

  const handleToggleComposerCameraFullscreen = async () => {
    const container = composerCameraBoxRef.current;
    if (!container) return;

    try {
      if (!document.fullscreenElement && container.requestFullscreen) {
        await container.requestFullscreen();
        setIsComposerCameraFullscreen(true);
        return;
      }
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
        setIsComposerCameraFullscreen(false);
        return;
      }
    } catch {}

    setIsComposerCameraFullscreen((prev) => !prev);
  };

  const stopCamera = () => {
    if (liveStream) {
      liveStream.getTracks().forEach((track) => track.stop());
      setLiveStream(null);
    }
    setCameraError(null);
    setIsComposerCameraFullscreen(false);
  };

  const handleCreateCommunity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ensureAuth('criar comunidades')) return;

    const cleanName = newCommunityName.trim();
    if (!cleanName) {
      setFeedback('Informe o nome da comunidade.');
      return;
    }

    const created: CommunityItem = {
      id: `comm-${Date.now()}`,
      name: cleanName,
      category: newCommunityCategory,
      description:
        newCommunityDesc.trim() ||
        'Comunidade da rede Mavitai para troca de rotina e evolução.',
      members: [currentUser],
      createdBy: currentUser,
    };

    setCommunities((prev) => [created, ...prev]);
    setSelectedCommunityId(created.id);
    setSelectedPostCommunityId(created.id);
    setNewCommunityName('');
    setNewCommunityDesc('');
    setShowCreateCommunity(false);
    setFeedback(`Comunidade "${cleanName}" criada!`);

    const sb = getSupabaseClient();
    if (sb) {
      await sb.from('communities').upsert({
        id: created.id,
        name: created.name,
        category: created.category,
        description: created.description,
        members: created.members,
        created_by: created.createdBy,
      });
    }
  };

  const handleToggleJoinCommunity = async (communityId: string) => {
    if (!ensureAuth('participar de comunidades')) return;

    let updatedComm: CommunityItem | null = null;
    setCommunities((prev) =>
      prev.map((c) => {
        if (c.id !== communityId) return c;
        const isMember = c.members.includes(currentUser);
        const nextMembers = isMember
          ? c.members.filter((m) => m !== currentUser)
          : [...c.members, currentUser];
        updatedComm = { ...c, members: nextMembers };
        return updatedComm;
      })
    );

    const sb = getSupabaseClient();
    if (sb && updatedComm) {
      await sb
        .from('communities')
        .update({ members: (updatedComm as CommunityItem).members })
        .eq('id', communityId);
    }
  };

  const handleToggleFollow = async (targetName: string) => {
    if (!ensureAuth('seguir membros da comunidade')) return;
    const clean = targetName.trim();
    const actor = userName.trim();
    if (!clean || !actor || clean === actor) return;

    const isCurrentlyFollowing = following.includes(clean);
    const nextFollowing = isCurrentlyFollowing
      ? following.filter((item) => item !== clean)
      : Array.from(new Set([...following, clean]));

    setFollowing(nextFollowing);

    const sb = getSupabaseClient();
    if (!sb) return;

    if (isCurrentlyFollowing) {
      await sb
        .from('follows')
        .delete()
        .eq('follower_name', actor)
        .eq('following_name', clean);
    } else {
      await sb.from('follows').upsert({
        id: `${actor}__${clean}`,
        follower_name: actor,
        following_name: clean,
      });
    }
  };

  const handleStartCamera = async () => {
    if (!ensureAuth('ligar a câmera da live')) return;

    if (liveStream) {
      stopCamera();
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setCameraError(
        'Seu navegador não suporta acesso direto à câmera nesta janela.'
      );
      return;
    }

    setIsCameraLoading(true);
    setCameraError(null);

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
          audio: true,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }
      setLiveStream(stream);
      setFeedback('Câmera ativada para a sua live.');
    } catch {
      setCameraError(
        'Permissão de câmera negada ou nenhuma câmera encontrada no dispositivo.'
      );
    } finally {
      setIsCameraLoading(false);
    }
  };

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!ensureAuth('anexar foto')) return;
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setFeedback('Selecione um arquivo de imagem válido (JPG, PNG, WEBP).');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImagePreview(reader.result);
        setVideoUrl(undefined);
        setVideoDurationSec(undefined);
        setMediaType('text_photo');
        stopCaptureCamera();
        setFeedback(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleVideoFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    if (!ensureAuth('enviar vídeo')) return;
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('video/')) {
      setFeedback('Selecione um arquivo de vídeo válido (MP4, WEBM, MOV).');
      return;
    }

    stopCaptureCamera();
    const duration = await getVideoDuration(file);
    let targetType: PostMediaType = mediaType === 'long_video' ? 'long_video' : 'short_video';

    if (targetType === 'short_video' && duration > MAX_REEL_DURATION_SEC) {
      targetType = 'long_video';
      setMediaType('long_video');
      setFeedback(
        `Este vídeo tem ${formatSeconds(duration)} (acima de 1 min 30 s). Ele foi ajustado para "Vídeo (Feed)" automaticamente.`
      );
    }

    setVideoDurationSec(duration || undefined);
    setImagePreview(undefined);

    const maxPersistBytes = 8 * 1024 * 1024;
    if (file.size <= maxPersistBytes) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setVideoUrl(reader.result);
          if (!(targetType === 'long_video' && duration > MAX_REEL_DURATION_SEC)) {
            setFeedback(
              `Vídeo "${file.name}"${duration ? ` (${formatSeconds(duration)})` : ''} carregado e pronto para publicar.`
            );
          }
        }
      };
      reader.readAsDataURL(file);
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setVideoUrl(objectUrl);
    if (!(targetType === 'long_video' && duration > MAX_REEL_DURATION_SEC)) {
      setFeedback(
        `Vídeo "${file.name}" carregado para prévia (para aparecer no Mavitai Shorts após recarregar, use um link direto ou vídeo de até 8 MB).`
      );
    }
  };

  const handleApplyVideoLink = () => {
    if (!ensureAuth('anexar link de vídeo')) return;
    const cleanUrl = videoLinkInput.trim();
    if (!cleanUrl) return;
    setVideoUrl(cleanUrl);
    setImagePreview(undefined);
    setVideoDurationSec(undefined);
    stopCaptureCamera();
    setFeedback(
      getYouTubeEmbedUrl(cleanUrl)
        ? 'Link do YouTube anexado e convertido para player incorporado.'
        : 'Link de vídeo anexado à publicação.'
    );
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ensureAuth('publicar no feed')) return;

    const text = newContent.trim();

    if (mediaType === 'live' && !liveTitle.trim() && !text && !liveStream) {
      setFeedback('Ative a câmera ou informe um título para iniciar a live.');
      return;
    }
    if (
      (mediaType === 'short_video' || mediaType === 'long_video') &&
      !videoUrl &&
      !text
    ) {
      setFeedback('Anexe/grave um vídeo, cole um link ou escreva uma legenda.');
      return;
    }
    if (mediaType === 'text_photo' && !text && !imagePreview) {
      setFeedback('Escreva uma mensagem ou escolha/tire uma foto para publicar.');
      return;
    }

    const rewardAmount =
      mediaType === 'live'
        ? 5
        : mediaType === 'short_video' || mediaType === 'long_video'
          ? 4
          : imagePreview
            ? 2
            : 1;

    const nowMs = Date.now();
    const nowTime = new Date(nowMs).toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const chosenCommunity = communities.find(
      (c) => c.id === selectedPostCommunityId
    );

    const isVideo = mediaType === 'short_video' || mediaType === 'long_video';

    const createdPost: SocialPost = {
      id: `post-${nowMs}`,
      author: currentUser,
      authorAvatar: userAvatar,
      communityId: chosenCommunity?.id,
      communityName: chosenCommunity?.name,
      category: newCategory,
      mediaType,
      content:
        text ||
        (mediaType === 'live'
          ? 'Transmissão ao vivo iniciada no feed.'
          : mediaType === 'short_video'
            ? 'Vídeo curto publicado no feed.'
            : mediaType === 'long_video'
              ? 'Vídeo publicado no feed.'
              : 'Publicação compartilhada no feed.'),
      imageUrl: mediaType === 'text_photo' ? imagePreview : undefined,
      videoUrl: isVideo ? videoUrl : undefined,
      videoDurationSec: isVideo ? videoDurationSec : undefined,
      videoError: false,
      liveTitle:
        mediaType === 'live'
          ? liveTitle.trim() || `Live de ${newCategory} — ${currentUser}`
          : undefined,
      isLiveEnded: false,
      liveStartedAt: nowTime,
      liveStartedTimestamp: mediaType === 'live' ? nowMs : undefined,
      likes: 0,
      likedBy: [],
      likedByMe: false,
      comments: [],
      gifts: [],
      createdAt: mediaType === 'live' ? `Ao vivo desde ${nowTime}` : 'Agora',
    };

    seenPostIdsRef.current.add(createdPost.id);
    setPosts((prev) => [createdPost, ...prev]);
    setNewContent('');
    setImagePreview(undefined);
    setVideoUrl(undefined);
    setVideoDurationSec(undefined);
    setVideoLinkInput('');
    setLiveTitle('');
    setIsComposerCameraFullscreen(false);
    stopCaptureCamera();

    if (createdPost.mediaType === 'short_video' && createdPost.videoUrl) {
      try {
        sessionStorage.setItem('mavitai_selected_reel_post_id', createdPost.id);
      } catch {}
      window.dispatchEvent(
        new CustomEvent('mavitai:open-reels', {
          detail: {
            postId: createdPost.id,
            videoUrl: createdPost.videoUrl,
            author: createdPost.author,
            content: createdPost.content,
          },
        })
      );
    }

    trackDailyChallengeProgress('challenge-feed-post', 1);
    if (newCategory === 'Treino') {
      trackDailyChallengeProgress('challenge-workout-session', 1);
    }

    await syncPostToSupabase(createdPost);

    const earned = onEarnMavicoins(rewardAmount);
    setFeedback(
      earned
        ? mediaType === 'live'
          ? `Live iniciada! Você ganhou +${rewardAmount} MV iniciais (complete 40 min para ganhar mais +195 MV, totalizando 200 MV).`
          : `Publicado no feed! Você ganhou +${rewardAmount} MV.`
        : 'Publicado no feed!'
    );
  };

  const handleSendLiveGift = async (
    postId: string,
    giftLabel: string,
    costMv: number
  ) => {
    if (!ensureAuth('enviar presentes na live')) return;

    const entry: LiveGiftEntry = {
      id: `gift-${Date.now()}`,
      sender: currentUser,
      giftLabel,
      costMv,
      createdAt: 'Agora',
    };

    let updated: SocialPost | null = null;
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        updated = {
          ...p,
          gifts: [...(p.gifts || []), entry],
        };
        return updated;
      })
    );

    setFeedback(`${giftLabel} enviado para a live!`);
    if (updated) {
      await syncPostToSupabase(updated);
    }
  };

  const handleToggleLike = async (postId: string) => {
    if (!ensureAuth('curtir publicações')) return;

    let updated: SocialPost | null = null;
    let didLikeNow = false;

    setPosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId) return post;
        const currentList = Array.isArray(post.likedBy) ? post.likedBy : [];
        const nextLiked = !post.likedByMe;
        didLikeNow = nextLiked;
        const updatedList = nextLiked
          ? Array.from(new Set([...currentList, currentUser]))
          : currentList.filter((name) => name !== currentUser);
        updated = {
          ...post,
          likedByMe: nextLiked,
          likedBy: updatedList,
          likes: updatedList.length,
        };
        return updated;
      })
    );

    if (didLikeNow) {
      trackDailyChallengeProgress('challenge-feed-post', 1);
    }

    if (updated) {
      await syncPostToSupabase(updated);
    }
  };

  const handleToggleLiveStatus = async (postId: string) => {
    if (!ensureAuth('gerenciar transmissões ao vivo')) return;

    let updated: SocialPost | null = null;
    let bonusReached40Min = false;

    setPosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId || post.mediaType !== 'live') return post;
        const ending = !post.isLiveEnded;
        if (ending) {
          stopCamera();
          const startedMs = post.liveStartedTimestamp || Date.now();
          const elapsedMinutes = (Date.now() - startedMs) / 60000;
          if (elapsedMinutes >= 40) {
            bonusReached40Min = true;
          }
        }
        updated = {
          ...post,
          isLiveEnded: ending,
          createdAt: ending
            ? 'Live encerrada'
            : `Ao vivo desde ${post.liveStartedAt || 'agora'}`,
        };
        return updated;
      })
    );

    if (bonusReached40Min) {
      const credited = onEarnMavicoins(195);
      if (credited) {
        setFeedback(
          'Parabéns! Live com 40+ minutos concluída: +195 MV extras (200 MV no total)!'
        );
      }
    }

    if (updated) {
      await syncPostToSupabase(updated);
    }
  };

  const handleMarkVideoError = (postId: string) => {
    setPosts((prev) =>
      prev.map((post) =>
        post.id === postId ? { ...post, videoError: true } : post
      )
    );
  };

  const handleAddComment = async (e: React.FormEvent, postId: string) => {
    e.preventDefault();
    if (!ensureAuth('comentar nas publicações')) return;

    const rawText = (commentInputs[postId] || '').trim();
    if (!rawText) return;

    const newComment: FeedComment = {
      id: `c-${Date.now()}`,
      author: currentUser,
      text: rawText,
      createdAt: 'Agora',
    };

    let updated: SocialPost | null = null;
    setPosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId) return post;
        updated = { ...post, comments: [...post.comments, newComment] };
        return updated;
      })
    );

    setCommentInputs((prev) => ({ ...prev, [postId]: '' }));
    setOpenCommentsPostId(postId);
    trackDailyChallengeProgress('challenge-feed-post', 1);

    if (updated) {
      await syncPostToSupabase(updated);
    }
  };

  const handleDeletePost = async (postId: string) => {
    if (!ensureAuth('excluir publicações')) return;
    const target = posts.find((p) => p.id === postId);
    if (target?.mediaType === 'live') {
      stopCamera();
    }
    setPosts((prev) => prev.filter((post) => post.id !== postId));

    const sb = getSupabaseClient();
    if (sb) {
      await sb.from('posts').delete().eq('id', postId);
    }
  };

  const handleShareTarget = async (
    post: SocialPost,
    network: 'instagram' | 'facebook' | 'x' | 'whatsapp'
  ) => {
    const pageUrl =
      typeof window !== 'undefined' ? window.location.href : 'https://mavitai.app';
    const shareText = `${post.author} na Mavitai: "${post.content}"`;
    const encodedText = encodeURIComponent(shareText);
    const encodedUrl = encodeURIComponent(pageUrl);

    if (network === 'whatsapp') {
      window.open(
        `https://wa.me/?text=${encodeURIComponent(`${shareText} ${pageUrl}`)}`,
        '_blank',
        'noopener,noreferrer'
      );
      return;
    }

    if (network === 'facebook') {
      window.open(
        `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedText}`,
        '_blank',
        'noopener,noreferrer'
      );
      return;
    }

    if (network === 'x') {
      window.open(
        `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`,
        '_blank',
        'noopener,noreferrer'
      );
      return;
    }

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(`${shareText} ${pageUrl}`);
        setCopiedPostId(post.id);
        setTimeout(() => setCopiedPostId(null), 2500);
      }
    } catch {}
    window.open('https://www.instagram.com/', '_blank', 'noopener,noreferrer');
  };

  const discoveredMembers: SuggestedMember[] = (() => {
    const map = new Map<string, SuggestedMember>();

    const register = (
      rawName: string,
      avatar?: string,
      badge?: string,
      incrementPost = false,
      username?: string
    ) => {
      const clean = (rawName || '').trim();
      if (
        !clean ||
        clean === currentUser ||
        isExamplePost({
          id: '',
          author: clean,
          category: 'Treino',
          mediaType: 'text_photo',
          content: '',
          likes: 0,
          likedBy: [],
          likedByMe: false,
          comments: [],
          createdAt: '',
        })
      ) {
        return;
      }

      const existing = map.get(clean);
      if (existing) {
        map.set(clean, {
          name: existing.name,
          username: existing.username || username,
          avatar: existing.avatar || avatar,
          badge: existing.badge || badge || 'Atleta Mavitai',
          postsCount: existing.postsCount + (incrementPost ? 1 : 0),
        });
      } else {
        map.set(clean, {
          name: clean,
          username,
          avatar,
          badge: badge || 'Atleta Mavitai',
          postsCount: incrementPost ? 1 : 0,
        });
      }
    };

    for (const prof of directoryProfiles) {
      register(prof.name, prof.avatar, prof.badge, false, prof.username);
    }

    for (const p of posts) {
      register(p.author, p.authorAvatar, p.category, true);
      for (const liker of p.likedBy || []) {
        register(liker, undefined, 'Membro ativo');
      }
      for (const c of p.comments || []) {
        register(c.author, undefined, 'Comentarista');
      }
    }

    for (const comm of communities) {
      for (const member of comm.members || []) {
        register(member, undefined, `Comunidade ${comm.name}`);
      }
    }

    for (const followed of following) {
      register(followed, undefined, 'Seguindo');
    }

    return Array.from(map.values());
  })();

  const normalizedSearch = peopleSearch.trim().toLowerCase().replace(/^@/, '');
  const matchingPeople: SuggestedMember[] = (() => {
    if (!normalizedSearch) {
      return discoveredMembers
        .filter((m) => !following.includes(m.name))
        .slice(0, 6);
    }

    const merged = new Map<string, SuggestedMember>();
    for (const item of remoteSearchResults) {
      merged.set(item.name.toLowerCase(), item);
    }
    for (const m of discoveredMembers) {
      const matches =
        m.name.toLowerCase().includes(normalizedSearch) ||
        (m.username || '').toLowerCase().includes(normalizedSearch) ||
        m.badge.toLowerCase().includes(normalizedSearch);
      if (matches && !merged.has(m.name.toLowerCase())) {
        merged.set(m.name.toLowerCase(), m);
      }
    }
    return Array.from(merged.values());
  })();

  const unreadNotificationsCount = notifications.filter((n) => !n.read).length;

  const visiblePosts = posts.filter((p) => {
    const matchesMedia = feedFilter === 'all' || p.mediaType === feedFilter;
    const matchesCommunity =
      selectedCommunityId === 'all' || p.communityId === selectedCommunityId;
    return matchesMedia && matchesCommunity;
  });

  const showBirthdayCelebration =
    isAuthenticated &&
    userProfile?.privacy?.showBirthday !== false &&
    isBirthdayToday(userProfile?.birthDate);

  const previewYouTubeEmbed = getYouTubeEmbedUrl(videoUrl);

  return (
    <section className="max-w-6xl mx-auto my-10 bg-white rounded-2xl p-6 border border-slate-200 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2 text-slate-900">
            <Users className="w-6 h-6 text-emerald-600" />
            Feed e Comunidades Mavitai
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Escolha da galeria ou capture na câmera. Reels / vídeos curtos aceitam até 1 min 30 s; vídeos maiores vão para o Feed.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto">
          <button
            type="button"
            onClick={() => {
              setShowNotificationsPanel((prev) => !prev);
              setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
            }}
            className="relative inline-flex items-center gap-1.5 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 px-3 py-1.5 rounded-full transition cursor-pointer"
          >
            <Bell className="w-3.5 h-3.5 text-emerald-600" />
            <span>Notificações</span>
            {unreadNotificationsCount > 0 && (
              <span className="ml-0.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-black">
                {unreadNotificationsCount}
              </span>
            )}
          </button>

          <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-emerald-600/15 text-emerald-700 border border-emerald-500/30 px-3 py-1 rounded-full">
            <Sparkles className="w-3.5 h-3.5" />
            Post 1 MV • Foto 2 MV • Vídeo 4 MV • Live até 200 MV
          </span>
        </div>
      </div>

      {showNotificationsPanel && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/90 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Central de Notificações
              </h3>
              <p className="text-[11px] text-slate-600">
                Status do navegador:{' '}
                <strong>
                  {browserPermission === 'granted'
                    ? 'Autorizado'
                    : browserPermission === 'denied'
                      ? 'Bloqueado no navegador'
                      : browserPermission === 'unsupported'
                        ? 'Aviso apenas no site'
                        : 'Aguardando autorização'}
                </strong>
              </p>
            </div>

            {browserPermission !== 'granted' &&
              browserPermission !== 'unsupported' && (
                <button
                  type="button"
                  onClick={handleRequestNotificationPermission}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-slate-950 text-xs font-extrabold transition cursor-pointer"
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>Autorizar Notificações</span>
                </button>
              )}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs pt-1 border-t border-slate-200/80">
            <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 font-semibold">
              <input
                type="checkbox"
                checked={notifyFollowingPosts}
                onChange={(e) => setNotifyFollowingPosts(e.target.checked)}
                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              <span>Avisar quando quem eu sigo postar algo</span>
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 font-semibold">
              <input
                type="checkbox"
                checked={notifyPlatformUpdates}
                onChange={(e) => setNotifyPlatformUpdates(e.target.checked)}
                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              <span>Avisar quando a plataforma atualizar algo</span>
            </label>
          </div>

          {notifications.length > 0 ? (
            <div className="space-y-1.5 max-h-52 overflow-y-auto pt-1">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className="rounded-xl bg-white border border-slate-200/80 px-3 py-2 text-xs flex items-start justify-between gap-2"
                >
                  <div>
                    <p className="font-bold text-slate-900">{n.title}</p>
                    <p className="text-slate-600 mt-0.5">{n.detail}</p>
                  </div>
                  <span className="text-[10px] text-slate-400 shrink-0">
                    {n.createdAt}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500 inline-flex items-center gap-1.5">
              <BellOff className="w-3.5 h-3.5" />
              Nenhuma notificação registrada no momento.
            </p>
          )}
        </div>
      )}

      {showBirthdayCelebration && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 flex items-center justify-between gap-2 text-xs text-emerald-950">
          <span className="inline-flex items-center gap-2 font-bold">
            <Cake className="w-4 h-4 text-emerald-600 shrink-0" />
            Feliz aniversário, {currentUser}! A Mavitai e seus seguidores celebram o seu dia.
          </span>
        </div>
      )}

      {!isAuthenticated && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950">
          <span className="inline-flex items-center gap-2 font-semibold">
            <Lock className="w-4 h-4 text-amber-700 shrink-0" />
            Faça login para criar comunidades, publicar, curtir, comentar ou seguir.
          </span>
          {onRequireAuth && (
            <button
              type="button"
              onClick={onRequireAuth}
              className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-bold hover:bg-slate-800 transition cursor-pointer"
            >
              Entrar agora
            </button>
          )}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
              {normalizedSearch
                ? 'Resultados da pesquisa de pessoas'
                : 'Sugestões para seguir'}
            </h3>
            <p className="text-[11px] text-slate-500">
              Seguindo: <strong>{following.length}</strong>{' '}
              {following.length === 1 ? 'pessoa' : 'pessoas'}
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={peopleSearch}
              onChange={(e) => setPeopleSearch(e.target.value)}
              placeholder="Pesquisar pessoas por nome ou @usuario..."
              className="w-full rounded-xl border border-slate-300 bg-white pl-8 pr-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        {isSearchingPeople && normalizedSearch ? (
          <p className="text-xs text-slate-500">
            Buscando contas em perfis...
          </p>
        ) : matchingPeople.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {matchingPeople.map((person) => {
              const isFollowed = following.includes(person.name);
              return (
                <div
                  key={person.name}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {person.avatar ? (
                      <img
                        src={person.avatar}
                        alt={person.name}
                        className="w-8 h-8 rounded-full object-cover border border-emerald-500/30 shrink-0"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-emerald-600/15 border border-emerald-500/30 text-emerald-800 font-black text-[11px] flex items-center justify-center shrink-0">
                        {person.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {person.name}
                      </p>
                      <p className="text-[10px] text-slate-500 truncate">
                        {person.username ? `@${person.username} • ` : ''}
                        {person.badge}
                        {person.postsCount > 0
                          ? ` • ${person.postsCount} ${
                              person.postsCount === 1 ? 'post' : 'posts'
                            }`
                          : ''}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggleFollow(person.name)}
                    className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full shrink-0 transition cursor-pointer ${
                      isFollowed
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-slate-900 text-white hover:bg-slate-800'
                    }`}
                  >
                    {isFollowed ? (
                      <>
                        <UserCheck className="w-3 h-3" />
                        <span>Seguindo</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-3 h-3" />
                        <span>Seguir</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            {normalizedSearch
              ? `Nenhuma pessoa encontrada para "${peopleSearch.trim()}".`
              : 'Novos perfis aparecerão aqui assim que outras contas entrarem ou publicarem na Mavitai.'}
          </p>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
              Comunidades
            </span>
            <button
              type="button"
              onClick={() => setSelectedCommunityId('all')}
              className={`px-3 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                selectedCommunityId === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              Todas ({posts.length})
            </button>
            {communities.map((comm) => {
              const isMember = comm.members.includes(currentUser);
              return (
                <div
                  key={comm.id}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white pl-3 pr-1.5 py-0.5 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedCommunityId(comm.id)}
                    className={`font-bold cursor-pointer ${
                      selectedCommunityId === comm.id
                        ? 'text-emerald-700'
                        : 'text-slate-800 hover:text-emerald-700'
                    }`}
                  >
                    {comm.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleJoinCommunity(comm.id)}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition cursor-pointer ${
                      isMember
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {isMember ? 'Membro' : 'Entrar'}
                  </button>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              if (!ensureAuth('criar comunidades')) return;
              setShowCreateCommunity((prev) => !prev);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-slate-950 text-xs font-extrabold transition cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Criar Comunidade</span>
          </button>
        </div>

        {showCreateCommunity && (
          <form
            onSubmit={handleCreateCommunity}
            className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                value={newCommunityName}
                onChange={(e) => setNewCommunityName(e.target.value)}
                placeholder="Nome da comunidade"
                className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
              />
              <select
                value={newCommunityCategory}
                onChange={(e) =>
                  setNewCommunityCategory(
                    e.target.value as CommunityItem['category']
                  )
                }
                className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-500"
              >
                <option value="Treino">Treino</option>
                <option value="Nutrição">Nutrição</option>
                <option value="Corrida">Corrida</option>
                <option value="Estilo de Vida">Estilo de Vida</option>
              </select>
              <input
                type="text"
                value={newCommunityDesc}
                onChange={(e) => setNewCommunityDesc(e.target.value)}
                placeholder="Descrição curta da comunidade"
                className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreateCommunity(false)}
                className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-xl text-xs font-extrabold bg-slate-900 hover:bg-slate-800 text-white cursor-pointer"
              >
                Salvar Comunidade
              </button>
            </div>
          </form>
        )}
      </div>

      <form
        onSubmit={handleCreatePost}
        className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: 'text_photo', label: 'Foto / Texto', icon: Camera },
                { id: 'short_video', label: 'Reel (até 1:30)', icon: Film },
                { id: 'long_video', label: 'Vídeo (Feed)', icon: Video },
                { id: 'live', label: 'Iniciar Live', icon: Radio },
              ] as const
            ).map((typeItem) => {
              const Icon = typeItem.icon;
              return (
                <button
                  key={typeItem.id}
                  type="button"
                  onClick={() => {
                    setMediaType(typeItem.id);
                    stopCaptureCamera();
                    setFeedback(null);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    mediaType === typeItem.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 text-emerald-500" />
                  {typeItem.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {communities.length > 0 && (
              <select
                value={selectedPostCommunityId}
                onChange={(e) => setSelectedPostCommunityId(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 focus:outline-none focus:border-emerald-500"
              >
                <option value="">Feed Geral</option>
                {communities.map((c) => (
                  <option key={c.id} value={c.id}>
                    Comunidade: {c.name}
                  </option>
                ))}
              </select>
            )}

            {(['Treino', 'Nutrição', 'Conquista'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setNewCategory(cat)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  newCategory === cat
                    ? 'bg-emerald-600 text-slate-950'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {mediaType === 'live' && (
          <div
            ref={composerCameraBoxRef}
            className={
              isComposerCameraFullscreen
                ? 'fixed inset-0 z-50 bg-slate-950 text-white p-4 sm:p-6 flex flex-col justify-between gap-4 overflow-y-auto'
                : 'rounded-xl border border-rose-200 bg-slate-950 text-white p-4 space-y-3'
            }
          >
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-rose-400">
                  Câmera da Live
                </span>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={handleToggleComposerCameraFullscreen}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-white border border-white/20 transition cursor-pointer"
                  >
                    {isComposerCameraFullscreen ? (
                      <>
                        <Minimize2 className="w-4 h-4" />
                        <span>Sair da Tela Cheia</span>
                      </>
                    ) : (
                      <>
                        <Maximize2 className="w-4 h-4" />
                        <span>Tela Cheia</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleStartCamera}
                    disabled={isCameraLoading}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                      liveStream
                        ? 'bg-rose-600 hover:bg-rose-700 text-white'
                        : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                    }`}
                  >
                    {liveStream ? (
                      <>
                        <CameraOff className="w-4 h-4" />
                        <span>Desligar Câmera</span>
                      </>
                    ) : (
                      <>
                        <Camera className="w-4 h-4" />
                        <span>
                          {isCameraLoading ? 'Abrindo câmera...' : 'Ligar Câmera'}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {liveStream ? (
                <div
                  className={
                    isComposerCameraFullscreen
                      ? 'overflow-hidden rounded-xl border border-white/15 bg-black aspect-video max-h-[65vh] w-full mx-auto'
                      : 'overflow-hidden rounded-xl border border-white/15 bg-black aspect-video max-h-72 w-full'
                  }
                >
                  <video
                    ref={composerVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-white/20 bg-white/5 p-5 text-center text-xs text-slate-300">
                  Clique em <strong>Ligar Câmera</strong> para visualizar sua transmissão ao vivo ou use <strong>Tela Cheia</strong> para ampliar.
                </div>
              )}

              {cameraError && (
                <p className="text-xs text-amber-300 bg-amber-950/50 border border-amber-500/30 rounded-lg px-3 py-2">
                  {cameraError}
                </p>
              )}
            </div>

            <input
              type="text"
              value={liveTitle}
              onChange={(e) => setLiveTitle(e.target.value)}
              placeholder="Título da live (ex.: Treino ao vivo com a comunidade)"
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-rose-500"
            />
          </div>
        )}

        <textarea
          rows={2}
          value={newContent}
          onChange={(e) => setNewContent(e.target.value)}
          placeholder={
            mediaType === 'live'
              ? 'Sobre o que vai ser a sua live?'
              : mediaType === 'short_video'
                ? 'Descreva seu Reel / vídeo curto (máx. 1 min 30 s)...'
                : mediaType === 'long_video'
                  ? 'Descreva seu vídeo completo para o Feed...'
                  : 'Como foi seu treino, sua refeição ou sua vitória de hoje?'
          }
          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
        />

        {captureMode !== 'none' && captureStream && (
          <div className="rounded-xl border border-emerald-500/40 bg-slate-950 text-white p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-emerald-300">
                {captureMode === 'photo'
                  ? 'Câmera Aberta — Foto'
                  : isRecordingVideo
                    ? `Gravando Vídeo • ${formatSeconds(recordingSeconds)}${
                        mediaType === 'short_video'
                          ? ` / ${formatSeconds(MAX_REEL_DURATION_SEC)}`
                          : ''
                      }`
                    : 'Câmera Aberta — Vídeo'}
              </span>

              <div className="flex items-center gap-2">
                {captureMode === 'photo' ? (
                  <button
                    type="button"
                    onClick={handleTakePhotoFromCamera}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Capturar Foto</span>
                  </button>
                ) : isRecordingVideo ? (
                  <button
                    type="button"
                    onClick={handleStopRecordingVideo}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold cursor-pointer"
                  >
                    <Square className="w-3.5 h-3.5 fill-white" />
                    <span>Parar Gravação</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleStartRecordingVideo}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold cursor-pointer"
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>Iniciar Gravação</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={stopCaptureCamera}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold cursor-pointer"
                >
                  <CameraOff className="w-3.5 h-3.5" />
                  <span>Fechar</span>
                </button>
              </div>
            </div>

            <video
              ref={captureVideoRef}
              autoPlay
              playsInline
              muted
              className="w-full max-h-72 rounded-xl bg-black object-cover"
            />
          </div>
        )}

        {mediaType === 'text_photo' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 px-3 py-2 rounded-xl cursor-pointer transition">
                <Camera className="w-4 h-4 text-emerald-600" />
                <span>Escolher na Galeria</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageFileChange}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={handleOpenPhotoCamera}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-950 bg-emerald-500 hover:bg-emerald-400 px-3 py-2 rounded-xl cursor-pointer transition"
              >
                <Camera className="w-4 h-4" />
                <span>Tirar Foto na Câmera</span>
              </button>
            </div>

            {imagePreview && (
              <div className="flex items-center gap-3">
                <img
                  src={imagePreview}
                  alt="Prévia da postagem"
                  className="h-24 rounded-xl border border-slate-200 object-cover"
                />
                <button
                  type="button"
                  onClick={() => setImagePreview(undefined)}
                  className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                >
                  Remover foto
                </button>
              </div>
            )}
          </div>
        )}

        {(mediaType === 'short_video' || mediaType === 'long_video') && (
          <div className="space-y-2.5">
            <p className="text-[11px] font-semibold text-slate-600">
              {mediaType === 'short_video'
                ? 'Reel / Vídeo Curto: máximo de 1 min 30 s (vídeos maiores vão automaticamente para "Vídeo (Feed)").'
                : 'Vídeo para o Feed: ideal para vídeos maiores acima de 1 min 30 s.'}
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 px-3 py-2 rounded-xl cursor-pointer transition">
                <Video className="w-4 h-4 text-emerald-600" />
                <span>Escolher na Galeria</span>
                <input
                  type="file"
                  accept="video/*"
                  onChange={handleVideoFileChange}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={handleOpenVideoCamera}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-950 bg-emerald-500 hover:bg-emerald-400 px-3 py-2 rounded-xl cursor-pointer transition"
              >
                <Camera className="w-4 h-4" />
                <span>Gravar na Câmera</span>
              </button>

              <input
                type="url"
                value={videoLinkInput}
                onChange={(e) => setVideoLinkInput(e.target.value)}
                placeholder="Ou cole a URL (.mp4 / .webm / YouTube)"
                className="flex-1 min-w-[200px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
              />
              <button
                type="button"
                onClick={handleApplyVideoLink}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold cursor-pointer"
              >
                Anexar Link
              </button>
            </div>

            {videoUrl && (
              <div className="space-y-1.5">
                {previewYouTubeEmbed ? (
                  <iframe
                    src={previewYouTubeEmbed}
                    title="Prévia do vídeo"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="w-full aspect-video max-h-64 rounded-xl border border-slate-200 bg-black"
                  />
                ) : (
                  <video
                    src={videoUrl}
                    controls
                    playsInline
                    className="w-full max-h-64 rounded-xl border border-slate-200 bg-black"
                  />
                )}
                <div className="flex items-center gap-3">
                  {videoDurationSec ? (
                    <span className="text-[11px] font-bold text-slate-600">
                      Duração: {formatSeconds(videoDurationSec)}
                    </span>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => {
                      setVideoUrl(undefined);
                      setVideoDurationSec(undefined);
                    }}
                    className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                  >
                    Remover vídeo
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {feedback && (
          <p className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
            {feedback}
          </p>
        )}

        <div className="flex items-center justify-between gap-2 pt-1">
          <span className="text-xs text-slate-600">
            {isAuthenticated ? (
              <>
                Postando como{' '}
                <strong className="text-slate-900">{currentUser}</strong>
                {userProfile?.username ? ` (@${userProfile.username})` : ''}
              </>
            ) : (
              <span className="text-amber-800 font-semibold">
                Login necessário para publicar
              </span>
            )}
          </span>

          <button
            type="submit"
            className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-slate-950 font-extrabold text-xs px-4 py-2.5 rounded-xl transition shadow-sm cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            {mediaType === 'live'
              ? 'Publicar Live no Feed'
              : mediaType === 'short_video'
                ? 'Publicar Reel (até 1:30)'
                : mediaType === 'long_video'
                  ? 'Publicar Vídeo no Feed'
                  : 'Publicar no Feed'}
          </button>
        </div>
      </form>

      <div className="flex items-center gap-2 flex-wrap">
        {(
          [
            { id: 'all', label: 'Tudo' },
            { id: 'text_photo', label: 'Fotos & Posts' },
            { id: 'short_video', label: 'Reels / Vídeos Curtos' },
            { id: 'long_video', label: 'Vídeos do Feed' },
            { id: 'live', label: 'Lives' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFeedFilter(tab.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              feedFilter === tab.id
                ? 'bg-emerald-600 text-slate-950'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {visiblePosts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 p-8 text-center text-xs text-slate-600">
          Nenhuma publicação neste filtro ainda. Crie uma comunidade ou postagem acima para começar.
        </div>
      ) : (
        <div className="space-y-4">
          {visiblePosts.map((post) => {
            const isCommentsOpen = openCommentsPostId === post.id;
            const isLikesOpen = openLikesPostId === post.id;
            const isShareOpen = openSharePostId === post.id;
            const likedByList = Array.isArray(post.likedBy) ? post.likedBy : [];
            const canDelete =
              isAuthenticated &&
              userName.trim().length > 0 &&
              post.author === userName.trim();
            const isFollowingAuthor = following.includes(post.author);
            const resolvedAuthorAvatar =
              post.author === currentUser
                ? userAvatar || post.authorAvatar
                : post.authorAvatar;
            const ytEmbed = getYouTubeEmbedUrl(post.videoUrl);

            return (
              <article
                key={post.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-2xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    {resolvedAuthorAvatar ? (
                      <img
                        src={resolvedAuthorAvatar}
                        alt={post.author}
                        className="w-9 h-9 rounded-full object-cover border border-emerald-500/30"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-emerald-600/15 border border-emerald-500/30 text-emerald-800 font-black text-xs flex items-center justify-center">
                        {post.author.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-slate-900">
                          {post.author}
                        </span>
                        {isAuthenticated && post.author !== currentUser && (
                          <button
                            type="button"
                            onClick={() => handleToggleFollow(post.author)}
                            className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full transition cursor-pointer ${
                              isFollowingAuthor
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            }`}
                          >
                            {isFollowingAuthor ? (
                              <>
                                <UserCheck className="w-3 h-3" />
                                <span>Seguindo</span>
                              </>
                            ) : (
                              <>
                                <UserPlus className="w-3 h-3" />
                                <span>Seguir</span>
                              </>
                            )}
                          </button>
                        )}
                        <span className="text-[11px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full">
                          {post.category}
                        </span>
                        {post.communityName && (
                          <span className="text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-full">
                            {post.communityName}
                          </span>
                        )}
                        {post.mediaType === 'short_video' && (
                          <span className="text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 px-2 py-0.5 rounded-full">
                            Reel / Vídeo Curto
                            {post.videoDurationSec
                              ? ` • ${formatSeconds(post.videoDurationSec)}`
                              : ''}
                          </span>
                        )}
                        {post.mediaType === 'long_video' && (
                          <span className="text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-200 px-2 py-0.5 rounded-full">
                            Vídeo do Feed
                            {post.videoDurationSec
                              ? ` • ${formatSeconds(post.videoDurationSec)}`
                              : ''}
                          </span>
                        )}
                        {post.mediaType === 'live' && (
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                              post.isLiveEnded
                                ? 'bg-slate-200 text-slate-700'
                                : 'bg-rose-600 text-white'
                            }`}
                          >
                            {post.isLiveEnded ? 'LIVE ENCERRADA' : 'AO VIVO'}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-500">
                        {post.createdAt}
                      </span>
                    </div>
                  </div>

                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => handleDeletePost(post.id)}
                      title="Excluir postagem"
                      className="text-slate-400 hover:text-rose-600 p-1.5 rounded-lg transition cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {post.mediaType === 'live' && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-rose-600">
                        <span
                          className={`h-2.5 w-2.5 rounded-full ${
                            post.isLiveEnded
                              ? 'bg-slate-400'
                              : 'bg-rose-500 animate-pulse'
                          }`}
                        />
                        {post.isLiveEnded
                          ? 'Sala de Live Encerrada'
                          : 'Transmissão ao Vivo'}
                      </span>

                      <button
                        type="button"
                        onClick={() => handleToggleLiveStatus(post.id)}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white transition cursor-pointer"
                      >
                        {post.isLiveEnded ? 'Reabrir Live' : 'Encerrar Live'}
                      </button>
                    </div>

                    <LiveRoomBox
                      stream={liveStream}
                      isLiveEnded={post.isLiveEnded}
                      title={post.liveTitle || `Live de ${post.category}`}
                      gifts={post.gifts || []}
                      onToggleCamera={handleStartCamera}
                      onSendGift={(giftLabel, costMv) =>
                        handleSendLiveGift(post.id, giftLabel, costMv)
                      }
                    />
                  </div>
                )}

                <p className="text-sm text-slate-800 leading-relaxed">
                  {post.content}
                </p>

                {post.imageUrl && (
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                    <img
                      src={post.imageUrl}
                      alt={`Postagem de ${post.author}`}
                      className="w-full max-h-96 object-cover"
                    />
                  </div>
                )}

                {(post.mediaType === 'short_video' ||
                  post.mediaType === 'long_video') &&
                  post.videoUrl && (
                    <div className="overflow-hidden rounded-xl border border-slate-200 bg-black space-y-2 pb-2">
                      {ytEmbed ? (
                        <iframe
                          src={ytEmbed}
                          title={`Vídeo de ${post.author}`}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                          className="w-full aspect-video max-h-96"
                        />
                      ) : post.videoError ? (
                        <div className="p-6 text-center text-xs text-slate-300">
                          Não foi possível reproduzir este vídeo. Tente outro arquivo MP4/WEBM ou um link direto de vídeo.
                        </div>
                      ) : (
                        <video
                          src={post.videoUrl}
                          controls
                          playsInline
                          preload="metadata"
                          onError={() => handleMarkVideoError(post.id)}
                          className="w-full max-h-96 object-contain mx-auto"
                        />
                      )}
                      {post.mediaType === 'short_video' && (
                        <div className="px-3 flex justify-end">
                          <button
                            type="button"
                            onClick={() => handleOpenInReels(post)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition cursor-pointer"
                          >
                            <Film className="w-3.5 h-3.5" />
                            <span>Abrir em Reels</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                <div className="flex items-center gap-3 pt-2 border-t border-slate-100 text-xs flex-wrap">
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleToggleLike(post.id)}
                      aria-label="Curtir publicação"
                      className={`inline-flex items-center justify-center p-1.5 rounded-lg transition cursor-pointer ${
                        post.likedByMe
                          ? 'bg-rose-50 text-rose-600 border border-rose-200'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <Heart
                        className={`w-4 h-4 ${
                          post.likedByMe ? 'fill-rose-600 text-rose-600' : ''
                        }`}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setOpenLikesPostId(isLikesOpen ? null : post.id)
                      }
                      className="font-bold text-slate-700 hover:text-slate-950 px-1.5 py-1 rounded-lg hover:bg-slate-100 transition cursor-pointer"
                    >
                      {post.likes} {post.likes === 1 ? 'Curtida' : 'Curtidas'}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setOpenCommentsPostId(isCommentsOpen ? null : post.id)
                    }
                    className="inline-flex items-center gap-1.5 font-bold text-slate-700 hover:bg-slate-100 px-2.5 py-1.5 rounded-lg transition cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4 text-emerald-600" />
                    <span>{post.comments.length} Comentários</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setOpenSharePostId(isShareOpen ? null : post.id)
                    }
                    className="inline-flex items-center gap-1.5 font-bold text-slate-700 hover:bg-slate-100 px-2.5 py-1.5 rounded-lg transition cursor-pointer"
                  >
                    <Share2 className="w-4 h-4 text-slate-600" />
                    <span>Compartilhar</span>
                  </button>
                </div>

                {isShareOpen && (
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2.5 text-xs flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-slate-700">
                      Compartilhar em:
                    </span>
                    <button
                      type="button"
                      onClick={() => handleShareTarget(post, 'instagram')}
                      className="px-2.5 py-1 rounded-lg bg-pink-50 text-pink-700 border border-pink-200 font-bold hover:bg-pink-100 transition cursor-pointer inline-flex items-center gap-1"
                    >
                      {copiedPostId === post.id ? (
                        <>
                          <Check className="w-3 h-3" />
                          <span>Instagram (copiado)</span>
                        </>
                      ) : (
                        <span>Instagram</span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleShareTarget(post, 'facebook')}
                      className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 font-bold hover:bg-blue-100 transition cursor-pointer"
                    >
                      Facebook
                    </button>
                    <button
                      type="button"
                      onClick={() => handleShareTarget(post, 'x')}
                      className="px-2.5 py-1 rounded-lg bg-slate-200 text-slate-900 font-bold hover:bg-slate-300 transition cursor-pointer"
                    >
                      X
                    </button>
                    <button
                      type="button"
                      onClick={() => handleShareTarget(post, 'whatsapp')}
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold hover:bg-emerald-100 transition cursor-pointer"
                    >
                      WhatsApp
                    </button>
                  </div>
                )}

                {isLikesOpen && (
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2.5 text-xs space-y-2">
                    <p className="font-bold text-slate-800">
                      Curtidas ({likedByList.length})
                    </p>
                    {likedByList.length > 0 ? (
                      <div className="space-y-1.5">
                        {likedByList.map((person) => {
                          const isFollowed =
                            following.includes(person) || person === currentUser;
                          const personAvatar =
                            person === currentUser ? userAvatar : undefined;
                          return (
                            <div
                              key={person}
                              className="flex items-center justify-between gap-2 bg-white border border-slate-200/80 rounded-xl px-2.5 py-1.5"
                            >
                              <div className="flex items-center gap-2">
                                {isFollowed && (
                                  <span
                                    title="Perfil que você segue"
                                    className="w-6 h-6 rounded-full bg-gradient-to-tr from-amber-500 via-rose-500 to-fuchsia-600 p-[1.5px] inline-flex items-center justify-center shrink-0 overflow-hidden"
                                  >
                                    {personAvatar ? (
                                      <img
                                        src={personAvatar}
                                        alt={person}
                                        className="w-full h-full rounded-full object-cover"
                                      />
                                    ) : (
                                      <span className="w-full h-full rounded-full bg-white text-slate-900 font-black text-[9px] flex items-center justify-center">
                                        {person.slice(0, 2).toUpperCase()}
                                      </span>
                                    )}
                                  </span>
                                )}
                                <span className="font-semibold text-slate-900">
                                  {person}
                                </span>
                              </div>

                              {isAuthenticated && person !== currentUser && (
                                <button
                                  type="button"
                                  onClick={() => handleToggleFollow(person)}
                                  className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
                                >
                                  {following.includes(person)
                                    ? 'Seguindo'
                                    : 'Seguir'}
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-slate-500 text-[11px]">
                        Nenhuma curtida registrada ainda neste conteúdo.
                      </p>
                    )}
                  </div>
                )}

                {isCommentsOpen && (
                  <div className="pt-2 border-t border-slate-100 space-y-2.5">
                    {post.comments.length > 0 && (
                      <div className="space-y-1.5">
                        {post.comments.map((c) => (
                          <div
                            key={c.id}
                            className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-slate-900">
                                {c.author}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {c.createdAt}
                              </span>
                            </div>
                            <p className="text-slate-700 mt-0.5">{c.text}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    <form
                      onSubmit={(e) => handleAddComment(e, post.id)}
                      className="flex items-center gap-2"
                    >
                      <input
                        type="text"
                        value={commentInputs[post.id] || ''}
                        onChange={(e) =>
                          setCommentInputs((prev) => ({
                            ...prev,
                            [post.id]: e.target.value,
                          }))
                        }
                        placeholder="Escreva um comentário..."
                        className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
                      />
                      <button
                        type="submit"
                        className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition cursor-pointer"
                      >
                        Comentar
                      </button>
                    </form>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}