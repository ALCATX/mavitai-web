'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  Heart,
  MessageCircle,
  Radio,
  Send,
  Sparkles,
  Trash2,
  Users,
  Video,
} from 'lucide-react';

interface FeedComment {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

type PostMediaType = 'text_photo' | 'short_video' | 'live';

interface SocialPost {
  id: string;
  author: string;
  category: 'Treino' | 'Nutrição' | 'Conquista';
  mediaType: PostMediaType;
  content: string;
  imageUrl?: string;
  videoUrl?: string;
  videoError?: boolean;
  liveTitle?: string;
  isLiveEnded?: boolean;
  liveStartedAt?: string;
  likes: number;
  likedBy: string[];
  likedByMe: boolean;
  comments: FeedComment[];
  createdAt: string;
}

interface SocialFeedCardProps {
  userName: string;
  onEarnMavicoins: (amount: number) => boolean;
}

const FEED_STORAGE_KEY = 'mavitai_social_feed_posts';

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

function LiveCameraPreview({
  stream,
  isLiveEnded,
  title,
  onToggleCamera,
}: {
  stream: MediaStream | null;
  isLiveEnded?: boolean;
  title?: string;
  onToggleCamera: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (stream && !isLiveEnded) {
      el.srcObject = stream;
    } else {
      el.srcObject = null;
    }
  }, [stream, isLiveEnded]);

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-bold text-white">
          {title || 'Live da Comunidade'}
        </h3>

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

      {stream && !isLiveEnded ? (
        <div className="overflow-hidden rounded-xl border border-rose-500/40 bg-black aspect-video max-h-80 w-full">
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
              : 'Clique em "Ligar Câmera" para mostrar sua imagem ao vivo nesta transmissão.'}
          </p>
        </div>
      )}
    </div>
  );
}

export default function SocialFeedCard({
  userName,
  onEarnMavicoins,
}: SocialFeedCardProps) {
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [hydrated, setHydrated] = useState<boolean>(false);
  const [feedFilter, setFeedFilter] = useState<'all' | PostMediaType>('all');

  const [mediaType, setMediaType] = useState<PostMediaType>('text_photo');
  const [newContent, setNewContent] = useState<string>('');
  const [newCategory, setNewCategory] =
    useState<SocialPost['category']>('Treino');
  const [imagePreview, setImagePreview] = useState<string | undefined>(
    undefined
  );
  const [videoUrl, setVideoUrl] = useState<string | undefined>(undefined);
  const [videoLinkInput, setVideoLinkInput] = useState<string>('');
  const [liveTitle, setLiveTitle] = useState<string>('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const [liveStream, setLiveStream] = useState<MediaStream | null>(null);
  const [isCameraLoading, setIsCameraLoading] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const composerVideoRef = useRef<HTMLVideoElement | null>(null);

  const [commentInputs, setCommentInputs] = useState<Record<string, string>>(
    {}
  );
  const [openCommentsPostId, setOpenCommentsPostId] = useState<string | null>(
    null
  );
  const [openLikesPostId, setOpenLikesPostId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(FEED_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const sanitized: SocialPost[] = parsed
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
                likes: Math.max(count, likedByList.length),
                comments: Array.isArray(p.comments) ? p.comments : [],
                videoUrl:
                  p.videoUrl && p.videoUrl.startsWith('blob:')
                    ? undefined
                    : p.videoUrl,
              };
            });
          setPosts(sanitized);
        }
      }
    } catch {}
    setHydrated(true);
  }, []);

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
    } catch {}
  }, [hydrated, posts]);

  useEffect(() => {
    const el = composerVideoRef.current;
    if (!el) return;
    el.srcObject = liveStream;
  }, [liveStream, mediaType]);

  useEffect(() => {
    return () => {
      if (liveStream) {
        liveStream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [liveStream]);

  const stopCamera = () => {
    if (liveStream) {
      liveStream.getTracks().forEach((track) => track.stop());
      setLiveStream(null);
    }
    setCameraError(null);
  };

  const handleStartCamera = async () => {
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
        setMediaType('text_photo');
        setFeedback(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleVideoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('video/')) {
      setFeedback('Selecione um arquivo de vídeo válido (MP4, WEBM, MOV).');
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setVideoUrl(objectUrl);
    setImagePreview(undefined);
    setMediaType('short_video');
    setFeedback(`Vídeo "${file.name}" carregado e pronto para reproduzir.`);
  };

  const handleApplyVideoLink = () => {
    const cleanUrl = videoLinkInput.trim();
    if (!cleanUrl) return;
    setVideoUrl(cleanUrl);
    setImagePreview(undefined);
    setMediaType('short_video');
    setFeedback('Link de vídeo anexado à publicação.');
  };

  const handleCreatePost = (e: React.FormEvent) => {
    e.preventDefault();
    const text = newContent.trim();

    if (mediaType === 'live' && !liveTitle.trim() && !text && !liveStream) {
      setFeedback('Ative a câmera ou informe um título para iniciar a live.');
      return;
    }
    if (mediaType === 'short_video' && !videoUrl && !text) {
      setFeedback('Anexe um vídeo curto, cole um link ou escreva uma legenda.');
      return;
    }
    if (mediaType === 'text_photo' && !text && !imagePreview) {
      setFeedback('Escreva uma mensagem ou escolha uma foto para publicar.');
      return;
    }

    const authorName = userName.trim() || 'Atleta Mavitai';
    const rewardAmount =
      mediaType === 'live' ? 20 : mediaType === 'short_video' ? 15 : 10;

    const nowTime = new Date().toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const createdPost: SocialPost = {
      id: `post-${Date.now()}`,
      author: authorName,
      category: newCategory,
      mediaType,
      content:
        text ||
        (mediaType === 'live'
          ? 'Transmissão ao vivo iniciada no feed.'
          : mediaType === 'short_video'
            ? 'Vídeo curto publicado no feed.'
            : 'Publicação compartilhada no feed.'),
      imageUrl: mediaType === 'text_photo' ? imagePreview : undefined,
      videoUrl: mediaType === 'short_video' ? videoUrl : undefined,
      videoError: false,
      liveTitle:
        mediaType === 'live'
          ? liveTitle.trim() || `Live de ${newCategory} — ${authorName}`
          : undefined,
      isLiveEnded: false,
      liveStartedAt: nowTime,
      likes: 0,
      likedBy: [],
      likedByMe: false,
      comments: [],
      createdAt: mediaType === 'live' ? `Ao vivo desde ${nowTime}` : 'Agora',
    };

    setPosts((prev) => [createdPost, ...prev]);
    setNewContent('');
    setImagePreview(undefined);
    setVideoUrl(undefined);
    setVideoLinkInput('');
    setLiveTitle('');

    const earned = onEarnMavicoins(rewardAmount);
    setFeedback(
      earned
        ? `Publicado no feed! Você ganhou +${rewardAmount} MV.`
        : 'Publicado no feed!'
    );
  };

  const handleToggleLike = (postId: string) => {
    const actorName = userName.trim() || 'Atleta Mavitai';
    setPosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId) return post;
        const currentList = Array.isArray(post.likedBy) ? post.likedBy : [];
        const nextLiked = !post.likedByMe;
        const updatedList = nextLiked
          ? Array.from(new Set([...currentList, actorName]))
          : currentList.filter((name) => name !== actorName);
        return {
          ...post,
          likedByMe: nextLiked,
          likedBy: updatedList,
          likes: updatedList.length,
        };
      })
    );
  };

  const handleToggleLiveStatus = (postId: string) => {
    setPosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId || post.mediaType !== 'live') return post;
        const ending = !post.isLiveEnded;
        if (ending) {
          stopCamera();
        }
        return {
          ...post,
          isLiveEnded: ending,
          createdAt: ending
            ? 'Live encerrada'
            : `Ao vivo desde ${post.liveStartedAt || 'agora'}`,
        };
      })
    );
  };

  const handleMarkVideoError = (postId: string) => {
    setPosts((prev) =>
      prev.map((post) =>
        post.id === postId ? { ...post, videoError: true } : post
      )
    );
  };

  const handleAddComment = (e: React.FormEvent, postId: string) => {
    e.preventDefault();
    const rawText = (commentInputs[postId] || '').trim();
    if (!rawText) return;

    const commenterName = userName.trim() || 'Atleta Mavitai';
    const newComment: FeedComment = {
      id: `c-${Date.now()}`,
      author: commenterName,
      text: rawText,
      createdAt: 'Agora',
    };

    setPosts((prev) =>
      prev.map((post) =>
        post.id === postId
          ? { ...post, comments: [...post.comments, newComment] }
          : post
      )
    );

    setCommentInputs((prev) => ({ ...prev, [postId]: '' }));
    setOpenCommentsPostId(postId);
  };

  const handleDeletePost = (postId: string) => {
    const target = posts.find((p) => p.id === postId);
    if (target?.mediaType === 'live') {
      stopCamera();
    }
    setPosts((prev) => prev.filter((post) => post.id !== postId));
  };

  const visiblePosts =
    feedFilter === 'all'
      ? posts
      : posts.filter((p) => p.mediaType === feedFilter);

  return (
    <section className="max-w-6xl mx-auto my-10 bg-white rounded-2xl p-6 border border-slate-200 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2 text-slate-900">
            <Users className="w-6 h-6 text-emerald-600" />
            Feed da Comunidade Mavitai
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Publique fotos, vídeos curtos e lives com câmera, curta postagens e comente.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-emerald-600/15 text-emerald-700 border border-emerald-500/30 px-3 py-1 rounded-full self-start sm:self-auto">
          <Sparkles className="w-3.5 h-3.5" />
          +10 a +20 MV por publicação
        </span>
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
                { id: 'short_video', label: 'Vídeo Curto', icon: Video },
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

          <div className="flex items-center gap-1.5">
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
          <div className="rounded-xl border border-rose-200 bg-slate-950 text-white p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-rose-400">
                Câmera da Live
              </span>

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

            {liveStream ? (
              <div className="overflow-hidden rounded-xl border border-white/15 bg-black aspect-video max-h-72 w-full">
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
                Clique em <strong>Ligar Câmera</strong> para visualizar sua transmissão ao vivo antes de publicar no feed.
              </div>
            )}

            {cameraError && (
              <p className="text-xs text-amber-300 bg-amber-950/50 border border-amber-500/30 rounded-lg px-3 py-2">
                {cameraError}
              </p>
            )}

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
                ? 'Descreva o vídeo curto ou a execução exibida...'
                : 'Como foi seu treino, sua refeição ou sua vitória de hoje?'
          }
          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
        />

        {mediaType === 'text_photo' && (
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 px-3 py-2 rounded-xl cursor-pointer transition">
              <Camera className="w-4 h-4 text-emerald-600" />
              <span>Escolher Foto</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageFileChange}
                className="hidden"
              />
            </label>
            {imagePreview && (
              <div className="flex items-center gap-3">
                <img
                  src={imagePreview}
                  alt="Prévia da postagem"
                  className="h-20 rounded-xl border border-slate-200 object-cover"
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

        {mediaType === 'short_video' && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 px-3 py-2 rounded-xl cursor-pointer transition">
                <Video className="w-4 h-4 text-emerald-600" />
                <span>Enviar Vídeo Curto</span>
                <input
                  type="file"
                  accept="video/*"
                  onChange={handleVideoFileChange}
                  className="hidden"
                />
              </label>

              <input
                type="url"
                value={videoLinkInput}
                onChange={(e) => setVideoLinkInput(e.target.value)}
                placeholder="Ou cole a URL de um vídeo (.mp4 / .webm)"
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
                <video
                  src={videoUrl}
                  controls
                  playsInline
                  className="w-full max-h-64 rounded-xl border border-slate-200 bg-black"
                />
                <button
                  type="button"
                  onClick={() => setVideoUrl(undefined)}
                  className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                >
                  Remover vídeo
                </button>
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
            Postando como{' '}
            <strong className="text-slate-900">
              {userName.trim() || 'Atleta Mavitai'}
            </strong>
          </span>

          <button
            type="submit"
            className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-slate-950 font-extrabold text-xs px-4 py-2.5 rounded-xl transition shadow-sm cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            {mediaType === 'live'
              ? 'Publicar Live no Feed'
              : mediaType === 'short_video'
                ? 'Publicar Vídeo Curto'
                : 'Publicar no Feed'}
          </button>
        </div>
      </form>

      <div className="flex items-center gap-2 flex-wrap">
        {(
          [
            { id: 'all', label: 'Tudo' },
            { id: 'text_photo', label: 'Fotos & Posts' },
            { id: 'short_video', label: 'Vídeos Curtos' },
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
          Nenhuma publicação neste filtro ainda. Crie uma postagem, vídeo curto ou live acima para começar.
        </div>
      ) : (
        <div className="space-y-4">
          {visiblePosts.map((post) => {
            const isCommentsOpen = openCommentsPostId === post.id;
            const isLikesOpen = openLikesPostId === post.id;
            const likedByList = Array.isArray(post.likedBy) ? post.likedBy : [];
            const canDelete =
              userName.trim().length > 0 && post.author === userName.trim();

            return (
              <article
                key={post.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-2xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full bg-emerald-600/15 border border-emerald-500/30 text-emerald-800 font-black text-xs flex items-center justify-center">
                      {post.author.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-slate-900">
                          {post.author}
                        </span>
                        <span className="text-[11px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full">
                          {post.category}
                        </span>
                        {post.mediaType === 'short_video' && (
                          <span className="text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 px-2 py-0.5 rounded-full">
                            Vídeo Curto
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
                  <div className="rounded-xl border border-rose-500/30 bg-gradient-to-br from-slate-950 via-[#10192d] to-rose-950/60 text-white p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-rose-400">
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
                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white/10 hover:bg-white/20 text-white border border-white/20 transition cursor-pointer"
                      >
                        {post.isLiveEnded ? 'Reabrir Live' : 'Encerrar Live'}
                      </button>
                    </div>

                    <LiveCameraPreview
                      stream={liveStream}
                      isLiveEnded={post.isLiveEnded}
                      title={post.liveTitle || `Live de ${post.category}`}
                      onToggleCamera={handleStartCamera}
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

                {post.mediaType === 'short_video' && post.videoUrl && (
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-black">
                    {post.videoError ? (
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
                  </div>
                )}

                <div className="flex items-center gap-4 pt-2 border-t border-slate-100 text-xs flex-wrap">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleToggleLike(post.id)}
                      className={`inline-flex items-center gap-1.5 font-bold px-2.5 py-1.5 rounded-lg transition cursor-pointer ${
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
                      <span>{post.likes} Curtidas</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setOpenLikesPostId(isLikesOpen ? null : post.id)
                      }
                      className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 underline-offset-2 hover:underline px-1.5 py-1 rounded cursor-pointer"
                    >
                      {isLikesOpen ? 'Ocultar quem curtiu' : 'Quem curtiu'}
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
                </div>

                {isLikesOpen && (
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2 text-xs space-y-1">
                    <p className="font-bold text-slate-700">
                      Curtido por ({likedByList.length}):
                    </p>
                    {likedByList.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {likedByList.map((person) => (
                          <span
                            key={person}
                            className="inline-flex items-center bg-white border border-slate-200 text-slate-800 font-semibold px-2 py-0.5 rounded-full text-[11px]"
                          >
                            {person}
                          </span>
                        ))}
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