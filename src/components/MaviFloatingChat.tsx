'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Bug,
  CheckCircle2,
  MessageCircle,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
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
}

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
    text: `Oi, ${greetingName}! Sou a Maví. Pergunte o que quiser sobre alimentação, calorias, treinos, rotinas ou o app MAVITAI — respondo direto e na prática.`,
    timestamp: formatNow(),
  };
}

export default function MaviFloatingChat({
  userName,
  userWeight,
  userPlan,
  userProfile,
}: MaviFloatingChatProps) {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [inputText, setInputText] = useState<string>('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hydrated, setHydrated] = useState<boolean>(false);
  const [isSending, setIsSending] = useState<boolean>(false);

  const [feedbackOpen, setFeedbackOpen] = useState<boolean>(false);
  const [feedbackKind, setFeedbackKind] = useState<'bug' | 'suggestion'>('bug');
  const [feedbackText, setFeedbackText] = useState<string>('');
  const [feedbackSent, setFeedbackSent] = useState<boolean>(false);
  const [feedbackSaving, setFeedbackSaving] = useState<boolean>(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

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
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages.slice(-60)));
    } catch {}
  }, [hydrated, messages]);

  useEffect(() => {
    if (!isOpen) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen, isSending]);

  const handleClearChat = () => {
    const fresh = [buildWelcomeMessage(userName)];
    setMessages(fresh);
    try {
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(fresh));
    } catch {}
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = inputText.trim();
    if (!content || isSending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: content,
      timestamp: formatNow(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInputText('');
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
          context: {
            userName: userName.trim() || 'Atleta',
            userWeight,
            userPlan,
            dietType: userProfile?.dietType,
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

      const maviMsg: ChatMessage = {
        id: `m-${Date.now() + 1}`,
        sender: 'mavi',
        text: payload.reply.trim(),
        timestamp: formatNow(),
      };

      setMessages((prev) => [...prev, maviMsg]);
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
        className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 rounded-full bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-slate-950 font-extrabold px-4 py-3.5 shadow-2xl border border-emerald-300/50 transition cursor-pointer"
      >
        {isOpen ? (
          <>
            <X className="w-5 h-5" />
            <span className="text-xs sm:text-sm">Fechar Maví</span>
          </>
        ) : (
          <>
            <span className="relative flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
              <span className="relative inline-flex rounded-full h-3 w-3 bg-slate-950" />
            </span>
            <MessageCircle className="w-5 h-5" />
            <span className="text-xs sm:text-sm">Falar com a Maví</span>
          </>
        )}
      </button>

      {isOpen && (
        <div className="fixed bottom-24 right-6 z-50 w-[calc(100vw-3rem)] max-w-md rounded-2xl border border-slate-800 bg-[#0b1220] text-white shadow-2xl flex flex-col overflow-hidden max-h-[78vh]">
          <div className="p-4 bg-gradient-to-r from-slate-950 via-[#0f1c33] to-emerald-950/70 border-b border-slate-800 flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-black text-sm">
                M
              </span>
              <div>
                <h3 className="text-sm font-extrabold text-white flex items-center gap-1.5">
                  Maví
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                </h3>
                <p className="text-[11px] text-slate-300">
                  Nutrição • Treinos • Saúde & Bem-estar
                </p>
                <p className="text-[10px] text-emerald-300/90 mt-0.5">
                  {userWeight} kg • Plano {userPlan}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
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
                    <p className="whitespace-pre-line">{msg.text}</p>
                    <span
                      className={`block text-[10px] mt-1 ${
                        isUser
                          ? 'text-slate-900/75 text-right'
                          : 'text-slate-400'
                      }`}
                    >
                      {msg.timestamp}
                    </span>
                  </div>
                </div>
              );
            })}

            {isSending && (
              <div className="flex items-start">
                <div className="bg-slate-900 border border-slate-800 text-emerald-300 rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-xs flex items-center gap-2">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Maví está respondendo...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          <form
            onSubmit={handleSendMessage}
            className="p-3 bg-[#0d1527] border-t border-slate-800 flex items-center gap-2"
          >
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              disabled={isSending}
              placeholder="Pergunte sobre dieta, treino, macros ou o app..."
              className="flex-1 bg-[#080d18] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={isSending}
              aria-label="Enviar mensagem"
              className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 p-2.5 rounded-xl transition cursor-pointer disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}