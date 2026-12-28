'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Bug,
  Camera,
  CheckCircle2,
  Image as ImageIcon,
  MessageCircle,
  Mic,
  MicOff,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { RegisteredProfileData } from '@/components/AuthModal';
import { getSupabaseClient } from '@/lib/supabase';
import { trackDailyChallengeProgress } from '@/components/DailyChallengesCard';

interface ChatMessage {
  id: string;
  sender: 'mavi' | 'user';
  text: string;
  timestamp: string;
  imageDataUrl?: string;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

interface MaviFloatingChatProps {
  userName: string;
  userWeight: number;
  userPlan: string;
  userProfile: RegisteredProfileData;
  onEarnMavicoins?: (amount: number) => boolean;
}

const CHAT_STORAGE_KEY = 'mavitai_mavi_chat_history';

function formatNow(): string {
  return new Date().toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function buildWelcomeMessage(userName: string): ChatMessage {
  const greetingName = userName.trim() || 'Atleta';
  return {
    id: 'welcome-mavi',
    sender: 'mavi',
    text: `Oi, ${greetingName}! Sou a Maví. Você pode mandar texto, tirar foto ou enviar imagem de ingredientes, refeições ou treinos, falar por voz e ouvir minhas respostas.`,
    timestamp: formatNow(),
  };
}

function extractImageMimeType(dataUrl: string): string {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/);
  return match?.[1] || 'image/jpeg';
}

function MaviAvatar({
  isThinking,
  isSpeaking,
  size = 'md',
}: {
  isThinking: boolean;
  isSpeaking: boolean;
  size?: 'sm' | 'md';
}) {
  const boxClass = size === 'sm' ? 'w-9 h-9' : 'w-11 h-11';
  const statusText = isSpeaking
    ? 'Falando'
    : isThinking
      ? 'Analisando'
      : 'Online';

  return (
    <div className="relative inline-flex items-center justify-center shrink-0">
      <div
        className={`${boxClass} rounded-2xl bg-gradient-to-br from-emerald-400/25 via-emerald-500/15 to-cyan-500/20 border border-emerald-400/45 flex items-center justify-center overflow-hidden shadow-inner transition-transform duration-300 ${
          isSpeaking ? 'scale-105' : isThinking ? 'scale-100' : ''
        }`}
      >
        <svg
          viewBox="0 0 64 64"
          className="w-full h-full"
          aria-label="Avatar da Maví"
        >
          <defs>
            <linearGradient id="maviFaceGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#34d399" />
              <stop offset="100%" stopColor="#059669" />
            </linearGradient>
          </defs>

          {/* Antena / sensor */}
          <line
            x1="32"
            y1="8"
            x2="32"
            y2="16"
            stroke="#6ee7b7"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <circle
            cx="32"
            cy="7"
            r="3.2"
            fill={isThinking || isSpeaking ? '#fde047' : '#6ee7b7'}
          />

          {/* Cabeça */}
          <rect
            x="13"
            y="16"
            width="38"
            height="34"
            rx="15"
            fill="url(#maviFaceGrad)"
            stroke="#a7f3d0"
            strokeWidth="1.5"
          />

          {/* Olhos */}
          {isThinking ? (
            <>
              <line
                x1="21"
                y1="31"
                x2="28"
                y2="31"
                stroke="#042f2e"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <line
                x1="36"
                y1="31"
                x2="43"
                y2="31"
                stroke="#042f2e"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </>
          ) : (
            <>
              <circle cx="24.5" cy="31" r="3.4" fill="#042f2e" />
              <circle cx="39.5" cy="31" r="3.4" fill="#042f2e" />
              <circle cx="25.6" cy="29.8" r="1.2" fill="#ffffff" />
              <circle cx="40.6" cy="29.8" r="1.2" fill="#ffffff" />
            </>
          )}

          {/* Bochechas */}
          <circle cx="19" cy="36" r="2.5" fill="#a7f3d0" fillOpacity="0.6" />
          <circle cx="45" cy="36" r="2.5" fill="#a7f3d0" fillOpacity="0.6" />

          {/* Boca / indicador de fala */}
          {isSpeaking ? (
            <ellipse cx="32" cy="40" rx="5.5" ry="3.8" fill="#042f2e" />
          ) : (
            <path
              d="M25 39 Q32 44 39 39"
              fill="none"
              stroke="#042f2e"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          )}
        </svg>
      </div>

      <span
        title={statusText}
        className={`absolute -bottom-1 -right-1 px-1.5 py-0.2 rounded-full text-[9px] font-extrabold border ${
          isSpeaking
            ? 'bg-amber-400 text-slate-950 border-amber-200 animate-pulse'
            : isThinking
              ? 'bg-cyan-400 text-slate-950 border-cyan-200'
              : 'bg-emerald-500 text-slate-950 border-emerald-200'
        }`}
      >
        {isSpeaking ? 'VOZ' : isThinking ? 'IA' : 'ON'}
      </span>
    </div>
  );
}

export default function MaviFloatingChat({
  userName,
  userWeight,
  userPlan,
  userProfile,
}: MaviFloatingChatProps) {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [inputText, setInputText] = useState<string>('');
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hydrated, setHydrated] = useState<boolean>(false);
  const [isSending, setIsSending] = useState<boolean>(false);

  const [isListening, setIsListening] = useState<boolean>(false);
  const [speechSupported, setSpeechSupported] = useState<boolean>(false);
  const [autoSpeakReplies, setAutoSpeakReplies] = useState<boolean>(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  const [feedbackOpen, setFeedbackOpen] = useState<boolean>(false);
  const [feedbackKind, setFeedbackKind] = useState<'bug' | 'suggestion'>('bug');
  const [feedbackText, setFeedbackText] = useState<string>('');
  const [feedbackSent, setFeedbackSent] = useState<boolean>(false);
  const [feedbackSaving, setFeedbackSaving] = useState<boolean>(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CHAT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMessages(parsed);
          setHydrated(true);
          return;
        }
      }
    } catch {}

    setMessages([buildWelcomeMessage(userName)]);
    setHydrated(true);
  }, [userName]);

  useEffect(() => {
    if (!hydrated || messages.length === 0) return;
    try {
      const compactMessages = messages.slice(-60).map((m) => ({
        id: m.id,
        sender: m.sender,
        text: m.imageDataUrl && !m.text.includes('[Foto enviada]')
          ? `${m.text}\n[Foto enviada]`
          : m.text,
        timestamp: m.timestamp,
      }));
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(compactMessages));
    } catch {}
  }, [hydrated, messages]);

  useEffect(() => {
    if (!isOpen) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen, isSending]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    setSpeechSupported(Boolean(Ctor || 'speechSynthesis' in window));

    return () => {
      recognitionRef.current?.stop();
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const stopSpeaking = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMessageId(null);
  };

  const speakText = (text: string, messageId: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setVoiceNotice('Seu navegador não suporta leitura de voz.');
      return;
    }

    if (speakingMessageId === messageId) {
      stopSpeaking();
      return;
    }

    window.speechSynthesis.cancel();
    const cleanText = text.replace(/[*#_`]/g, '').trim();
    if (!cleanText) return;

    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = 'pt-BR';
    utterance.rate = 1.02;

    const voices = window.speechSynthesis.getVoices();
    const ptVoice = voices.find((v) => v.lang.toLowerCase().startsWith('pt'));
    if (ptVoice) {
      utterance.voice = ptVoice;
    }

    utterance.onstart = () => setSpeakingMessageId(messageId);
    utterance.onend = () => setSpeakingMessageId(null);
    utterance.onerror = () => setSpeakingMessageId(null);

    setVoiceNotice(null);
    window.speechSynthesis.speak(utterance);
  };

  const toggleVoiceRecording = () => {
    if (typeof window === 'undefined') return;

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!Ctor) {
      setVoiceNotice(
        'Microfone por voz não disponível neste navegador. Você pode digitar ou enviar foto.'
      );
      return;
    }

    stopSpeaking();
    setVoiceNotice(null);

    const recognition = new Ctor();
    recognition.lang = 'pt-BR';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        setInputText((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
      }
    };

    recognition.onerror = () => {
      setIsListening(false);
      setVoiceNotice('Não foi possível capturar a fala. Verifique a permissão do microfone.');
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  };

  const handlePhotoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          setAttachedImage(reader.result);
          setVoiceNotice(null);
        }
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };

  const handleClearChat = () => {
    stopSpeaking();
    const fresh = [buildWelcomeMessage(userName)];
    setMessages(fresh);
    setAttachedImage(null);
    setVoiceNotice(null);
    try {
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(fresh));
    } catch {}
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = inputText.trim();
    const photoToSend = attachedImage;
    if ((!content && !photoToSend) || isSending) return;

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    }
    stopSpeaking();

    const finalText =
      content ||
      'Analise esta foto e me ajude com sugestões práticas de alimentação, receitas, treino ou saúde.';

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: finalText,
      timestamp: formatNow(),
      imageDataUrl: photoToSend || undefined,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInputText('');
    setAttachedImage(null);
    setVoiceNotice(null);
    setIsSending(true);
    trackDailyChallengeProgress('challenge-mavi-checkin', 1);

    try {
      const response = await fetch('/api/mavi-chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: nextHistory.slice(-12).map((m) => ({
            role: m.sender === 'user' ? 'user' : 'assistant',
            content: m.text,
          })),
          imageBase64: photoToSend || undefined,
          mimeType: photoToSend ? extractImageMimeType(photoToSend) : undefined,
          context: {
            userName: userName.trim() || 'Atleta',
            userWeight,
            userPlan,
            dietType: userProfile?.dietType,
            goals: userProfile?.goals,
            hasPhoto: Boolean(photoToSend),
          },
        }),
      });

      const payload = await response.json().catch(() => null);

      if (!response.ok || typeof payload?.reply !== 'string' || !payload.reply.trim()) {
        const errMsg =
          typeof payload?.error === 'string' && payload.error.trim()
            ? payload.error.trim()
            : 'Não consegui responder agora. Tente novamente em instantes.';
        throw new Error(errMsg);
      }

      const replyText = payload.reply.trim();
      const maviMsgId = `m-${Date.now() + 1}`;
      const maviMsg: ChatMessage = {
        id: maviMsgId,
        sender: 'mavi',
        text: replyText,
        timestamp: formatNow(),
      };

      setMessages((prev) => [...prev, maviMsg]);

      if (autoSpeakReplies) {
        speakText(replyText, maviMsgId);
      }
    } catch (err: unknown) {
      const detail =
        err instanceof Error && err.message
          ? err.message
          : 'Erro temporário ao falar com a IA Maví.';
      setMessages((prev) => [
        ...prev,
        {
          id: `m-err-${Date.now() + 1}`,
          sender: 'mavi',
          text: `Ops, tive um probleminha agora: ${detail}`,
          timestamp: formatNow(),
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const handleSendFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = feedbackText.trim();
    if (!trimmed || feedbackSaving) return;

    setFeedbackSaving(true);
    try {
      const supabaseClient = getSupabaseClient();
      if (supabaseClient) {
        await supabaseClient.from('feedbacks').insert({
          kind: feedbackKind,
          message: trimmed,
          author: userName || 'Usuário',
        });
      }
      setFeedbackSent(true);
      setFeedbackText('');
      setTimeout(() => {
        setFeedbackSent(false);
        setFeedbackOpen(false);
      }, 1500);
    } finally {
      setFeedbackSaving(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Abrir conversa com a Maví"
        className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 rounded-full bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-slate-950 font-extrabold px-3.5 py-2.5 shadow-2xl border border-emerald-300/50 transition cursor-pointer"
      >
        {isOpen ? (
          <>
            <X className="w-5 h-5" />
            <span className="text-xs sm:text-sm pr-1">Fechar Maví</span>
          </>
        ) : (
          <>
            <MaviAvatar isThinking={isSending} isSpeaking={Boolean(speakingMessageId)} size="sm" />
            <MessageCircle className="w-4 h-4" />
            <span className="text-xs sm:text-sm pr-1">Falar com a Maví</span>
          </>
        )}
      </button>

      {isOpen && (
        <div className="fixed bottom-24 right-6 z-50 w-[calc(100vw-3rem)] max-w-md rounded-2xl border border-slate-800 bg-[#0b1220] text-white shadow-2xl flex flex-col overflow-hidden max-h-[82vh]">
          <div className="p-3.5 bg-gradient-to-r from-slate-950 via-[#0f1c33] to-emerald-950/70 border-b border-slate-800 flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <MaviAvatar
                isThinking={isSending}
                isSpeaking={Boolean(speakingMessageId)}
                size="md"
              />
              <div>
                <h3 className="text-sm font-extrabold text-white flex items-center gap-1.5">
                  Maví
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                </h3>
                <p className="text-[11px] text-slate-300">
                  Receitas • Treinos • Saúde • Voz & Foto
                </p>
                <p className="text-[10px] text-emerald-300/90 mt-0.5">
                  {userWeight} kg • Plano {userPlan}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  const next = !autoSpeakReplies;
                  setAutoSpeakReplies(next);
                  if (!next) {
                    stopSpeaking();
                  }
                }}
                title={
                  autoSpeakReplies
                    ? 'Leitura automática de voz ligada'
                    : 'Ativar leitura automática de voz'
                }
                className={`p-1.5 rounded-lg transition cursor-pointer ${
                  autoSpeakReplies
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                    : 'text-slate-300 hover:text-emerald-300 hover:bg-white/10'
                }`}
              >
                {autoSpeakReplies ? (
                  <Volume2 className="w-4 h-4" />
                ) : (
                  <VolumeX className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={handleClearChat}
                title="Limpar conversa"
                className="text-slate-300 hover:text-rose-300 p-1.5 rounded-lg hover:bg-white/10 transition cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setFeedbackOpen((prev) => !prev);
                  setFeedbackSent(false);
                }}
                title="Reportar erro ou enviar sugestão"
                className="text-slate-300 hover:text-amber-300 p-1.5 rounded-lg hover:bg-white/10 transition cursor-pointer"
              >
                <Bug className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Fechar chat"
                className="text-slate-300 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {feedbackOpen && (
            <form
              onSubmit={handleSendFeedback}
              className="p-3 bg-[#101a2e] border-b border-slate-800 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-amber-300">
                  Reportar erro ou sugestão
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setFeedbackKind('bug')}
                    className={`text-[10px] px-2 py-0.5 rounded-md cursor-pointer ${
                      feedbackKind === 'bug'
                        ? 'bg-amber-500 text-slate-950 font-bold'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    Erro
                  </button>
                  <button
                    type="button"
                    onClick={() => setFeedbackKind('suggestion')}
                    className={`text-[10px] px-2 py-0.5 rounded-md cursor-pointer ${
                      feedbackKind === 'suggestion'
                        ? 'bg-emerald-500 text-slate-950 font-bold'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    Sugestão
                  </button>
                </div>
              </div>

              {feedbackSent ? (
                <div className="flex items-center gap-1.5 text-xs text-emerald-300 py-1">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Enviado com sucesso. Obrigado pelo retorno!</span>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={feedbackText}
                    onChange={(e) => setFeedbackText(e.target.value)}
                    placeholder="Descreva o erro ou ideia..."
                    className="flex-1 bg-[#080d18] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
                  />
                  <button
                    type="submit"
                    disabled={feedbackSaving}
                    className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold px-3 py-1.5 rounded-lg transition cursor-pointer disabled:opacity-60"
                  >
                    {feedbackSaving ? '...' : 'Enviar'}
                  </button>
                </div>
              )}
            </form>
          )}

          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#090f1c]">
            {messages.map((msg) => {
              const isUser = msg.sender === 'user';
              const isThisSpeaking = speakingMessageId === msg.id;

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    isUser ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      isUser
                        ? 'bg-emerald-600 text-slate-950 font-semibold rounded-br-sm'
                        : 'bg-slate-900 border border-slate-800 text-slate-100 rounded-bl-sm'
                    }`}
                  >
                    {msg.imageDataUrl && (
                      <img
                        src={msg.imageDataUrl}
                        alt="Imagem enviada para a Maví"
                        className="w-full max-h-44 object-cover rounded-xl mb-2 border border-black/20"
                      />
                    )}
                    <p className="whitespace-pre-line">{msg.text}</p>
                    <div
                      className={`flex items-center justify-between gap-2 mt-1.5 text-[10px] ${
                        isUser ? 'text-slate-900/75' : 'text-slate-400'
                      }`}
                    >
                      <span>{msg.timestamp}</span>
                      {!isUser && speechSupported && (
                        <button
                          type="button"
                          onClick={() => speakText(msg.text, msg.id)}
                          className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400 hover:text-emerald-300 cursor-pointer"
                        >
                          <Volume2 className="w-3 h-3" />
                          {isThisSpeaking ? 'Parar voz' : 'Ouvir'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {isSending && (
              <div className="flex items-start">
                <div className="bg-slate-900 border border-slate-800 text-emerald-300 rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-xs flex items-center gap-2">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Maví está analisando e respondendo...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {attachedImage && (
            <div className="px-3 pt-2.5 pb-1 bg-[#0d1527] border-t border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={attachedImage}
                  alt="Prévia da foto"
                  className="w-12 h-12 rounded-lg object-cover border border-emerald-500/40 shrink-0"
                />
                <span className="text-[11px] text-emerald-300 font-semibold truncate">
                  Foto pronta para enviar com sua pergunta
                </span>
              </div>
              <button
                type="button"
                onClick={() => setAttachedImage(null)}
                aria-label="Remover foto anexada"
                className="p-1.5 rounded-lg text-slate-300 hover:text-rose-300 hover:bg-white/10 transition cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {voiceNotice && (
            <div className="px-3 py-1.5 bg-amber-500/10 border-t border-amber-500/20 text-[11px] text-amber-300">
              {voiceNotice}
            </div>
          )}

          <form
            onSubmit={handleSendMessage}
            className="p-3 bg-[#0d1527] border-t border-slate-800 space-y-2"
          >
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                disabled={isSending}
                title="Tirar foto com a câmera"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-700 transition cursor-pointer disabled:opacity-50"
              >
                <Camera className="w-3.5 h-3.5" />
                Tirar foto
              </button>

              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                disabled={isSending}
                title="Enviar imagem da galeria ou arquivo"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition cursor-pointer disabled:opacity-50"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                Imagem
              </button>

              <button
                type="button"
                onClick={toggleVoiceRecording}
                disabled={isSending}
                title={isListening ? 'Parar gravação de voz' : 'Falar por microfone'}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer disabled:opacity-50 ${
                  isListening
                    ? 'bg-rose-500 text-white border-rose-400 animate-pulse'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                }`}
              >
                {isListening ? (
                  <>
                    <MicOff className="w-3.5 h-3.5" />
                    Ouvindo...
                  </>
                ) : (
                  <>
                    <Mic className="w-3.5 h-3.5" />
                    Falar
                  </>
                )}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                disabled={isSending}
                placeholder="Pergunte, mande foto de comida/treino ou fale..."
                className="flex-1 bg-[#080d18] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={isSending || (!inputText.trim() && !attachedImage)}
                aria-label="Enviar mensagem"
                className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 p-2.5 rounded-xl transition cursor-pointer disabled:opacity-60"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>

            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoFileChange}
              className="hidden"
            />

            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoFileChange}
              className="hidden"
            />
          </form>
        </div>
      )}
    </>
  );
}