'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Bug,
  CheckCircle2,
  MessageCircle,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { RegisteredProfileData } from '@/components/AuthModal';
import { getSupabaseClient } from '@/lib/supabase';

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

function extractTargetWeight(text: string): number | null {
  const match = text.match(/(\d{2,3}(?:[.,]\d)?)\s*kg/i);
  if (!match) return null;
  const val = parseFloat(match[1].replace(',', '.'));
  return Number.isNaN(val) ? null : val;
}

function extractMonths(text: string): number | null {
  const match = text.match(/(\d{1,2})\s*(?:mes|mês|meses)/i);
  if (!match) return null;
  const val = parseInt(match[1], 10);
  return Number.isNaN(val) || val <= 0 ? null : val;
}

function extractDaysPerWeek(text: string): number | null {
  const match = text.match(/([1-7])\s*(?:x|vezes|dias?)\s*(?:na\s*)?(?:semana)?/i);
  if (!match) return null;
  const val = parseInt(match[1], 10);
  return Number.isNaN(val) || val < 1 || val > 7 ? null : val;
}

function buildMealPlanText(
  userName: string,
  userWeight: number,
  userProfile: RegisteredProfileData
): string {
  const name = userName.trim() || 'você';
  const proteinTarget = Math.round(userWeight * 1.8);
  const dietLabel = userProfile.dietType || 'equilibrado';
  const isHomeOrLight = userWeight < 62;

  const lunchProtein = isHomeOrLight
    ? '130g de frango grelhado ou patinho moído'
    : '160g de frango grelhado ou carne magra';
  const dinnerProtein = isHomeOrLight
    ? '130g de peixe, frango ou 3 ovos + 100g de carne'
    : '160g de peixe, frango ou patinho';

  return [
    `Cardápio base para ${name} (${userWeight} kg • estilo ${dietLabel} • meta ~${proteinTarget}g de proteína/dia):`,
    ``,
    `1. Café da manhã:`,
    `• 2 ovos inteiros + 1 clara (ou 150g de iogurte natural/grego sem açúcar)`,
    `• 3 a 4 colheres (sopa) de aveia em flocos ou 2 fatias de pão integral`,
    `• 1 fruta (banana, mamão ou maçã)`,
    ``,
    `2. Almoço:`,
    `• ${lunchProtein}`,
    `• 4 a 6 colheres (sopa) de arroz ou batata/mandioca cozida + 1 concha de feijão ou lentilha`,
    `• Salada verde à vontade com 1 fio de azeite`,
    ``,
    `3. Lanche da tarde:`,
    `• 1 copo de leite ou bebida vegetal proteica / iogurte + 1 porção de fruta ou 15g de castanhas`,
    ``,
    `4. Jantar:`,
    `• ${dinnerProtein}`,
    `• 3 a 5 colheres (sopa) de batata/mandioca/arroz ou legumes refogados`,
    `• Vegetais variados`,
    ``,
    `Ajuste fino: se o peso não subir após 2 semanas (ou não cair, se o foco for emagrecer), ajuste as porções de carboidrato/gordura em ~15% e mantenha a hidratação em pelo menos ${Math.round(userWeight * 35)} ml/dia. Quer adaptar alguma refeição ao que você tem em casa hoje?`,
  ].join('\n');
}

function buildWorkoutPlanText(
  promptText: string,
  userName: string,
  userWeight: number
): string {
  const name = userName.trim() || 'você';
  const lower = promptText.toLowerCase();
  const isHome =
    lower.includes('casa') ||
    lower.includes('sem equipamento') ||
    lower.includes('peso do corpo');
  const days = extractDaysPerWeek(promptText) || 4;

  if (isHome) {
    return [
      `Treino em casa (${days}x/semana) para ${name} (${userWeight} kg):`,
      ``,
      `• Agachamento livre ou búlgaro: 4 séries de 10 a 15 repetições (descanso: 60–90s)`,
      `• Flexão de braço (no chão, joelhos apoiados ou elevada): 4 séries até perto da falha técnica (descanso: 60–90s)`,
      `• Remada curvada com mochila/garrafas/galões: 4 séries de 12 a 15 repetições`,
      `• Elevação pélvica unilateral ou ponte de glúteos: 3 a 4 séries de 12 a 15 repetições`,
      `• Desenvolvimento de ombros com garrafas/mochila + Prancha abdominal: 3 séries de 12–15 reps / 30–45s`,
      ``,
      `Como progredir: anote as repetições feitas hoje e tente adicionar 1–2 repetições ou aumentar o peso da mochila/garrafas na próxima semana.`,
    ].join('\n');
  }

  const splitTitle =
    days <= 3
      ? `Treino Full Body (${days}x/semana) para ${name} (${userWeight} kg):`
      : `Treino estruturado (${days}x/semana — foco força e hipertrofia) para ${name}:`;

  return [
    splitTitle,
    ``,
    `• Agachamento livre ou Leg Press 45°: 3 a 4 séries de 8 a 12 repetições (descanso: 90–120s)`,
    `• Supino reto (barra, halteres ou máquina): 3 a 4 séries de 8 a 12 repetições (descanso: 90s)`,
    `• Puxada alta / Barra fixa ou Remada baixa: 3 a 4 séries de 8 a 12 repetições (descanso: 90s)`,
    `• Stiff ou Mesa flexora: 3 séries de 10 a 12 repetições`,
    `• Elevação lateral para ombros + tríceps/bíceps: 3 séries de 12 a 15 repetições`,
    ``,
    `Como progredir: mantenha 1 a 2 repetições de reserva antes da falha, técnica limpa e suba a carga quando atingir o topo da faixa de repetições com boa execução. Quer focar algum grupo específico como glúteos, costas, peito ou pernas?`,
  ].join('\n');
}

function buildConversationalReply(
  promptText: string,
  history: ChatMessage[],
  userName: string,
  userWeight: number,
  userProfile: RegisteredProfileData
): string {
  const lower = promptText.toLowerCase();
  const name = userName.trim() || 'você';
  const lastMaviMessage =
    [...history]
      .reverse()
      .find((m) => m.sender === 'mavi')
      ?.text.toLowerCase() || '';

  const wantsWorkout =
    lower.includes('treino') ||
    lower.includes('exerc') ||
    lower.includes('ficha') ||
    lower.includes('academia') ||
    lower.includes('série') ||
    lower.includes('serie') ||
    lower.includes('casa');

  const wantsMealOrDiet =
    lower.includes('cardápio') ||
    lower.includes('cardapio') ||
    lower.includes('dieta') ||
    lower.includes('refei') ||
    lower.includes('café') ||
    lower.includes('cafe') ||
    lower.includes('almoç') ||
    lower.includes('almoc') ||
    lower.includes('jantar') ||
    lower.includes('prote') ||
    lower.includes('calor') ||
    lower.includes('suplement') ||
    lower.includes('com');

  if (wantsWorkout && !wantsMealOrDiet) {
    return buildWorkoutPlanText(promptText, userName, userWeight);
  }

  if (wantsMealOrDiet && !wantsWorkout) {
    return buildMealPlanText(userName, userWeight, userProfile);
  }

  const targetWeight = extractTargetWeight(promptText);
  const months = extractMonths(promptText);

  const mentionsMuscleOrWeight =
    lower.includes('massa') ||
    lower.includes('hipertrof') ||
    lower.includes('defin') ||
    lower.includes('peso') ||
    lower.includes('kg') ||
    lower.includes('emagrec') ||
    lower.includes('seca');

  const mentionsMindOrHealth =
    lower.includes('cans') ||
    lower.includes('sono') ||
    lower.includes('dorm') ||
    lower.includes('dor') ||
    lower.includes('ansie') ||
    lower.includes('motiva') ||
    lower.includes('desanim') ||
    lower.includes('estress');

  if (mentionsMuscleOrWeight) {
    const diff = targetWeight ? targetWeight - userWeight : null;
    const paceInfo =
      diff !== null && months
        ? `Saindo de ${userWeight} kg para ${targetWeight} kg em ${months} ${
            months === 1 ? 'mês' : 'meses'
          } dá uma variação de ${
            diff > 0 ? `+${diff.toFixed(1)} kg` : `${diff.toFixed(1)} kg`
          } no total (cerca de ${(diff / months).toFixed(
            1
          )} kg por mês). Para ganhar massa com definição, o ideal é manter um superávit leve e progressivo para não acumular gordura rápido demais.`
        : `Com seu peso atual de ${userWeight} kg, ganhar massa com definição exige superávit calórico moderado, treino de força com progressão real e boa recuperação.`;

    const proteinTarget = Math.round(userWeight * 1.8);

    return `${paceInfo} Na prática: (1) treino de força com sobrecarga progressiva, (2) perto de ${proteinTarget}g de proteína por dia distribuídas nas refeições e (3) ajuste a cada 2 semanas. Quer que eu já monte um cardápio diário e/ou uma ficha de treino para você?`;
  }

  if (mentionsMindOrHealth) {
    return `Se o corpo ou a mente estão pesados, vale observar sono, estresse e volume do dia antes de exigir mais intensidade. Dor aguda ou desconforto articular merecem avaliação profissional; já cansaço da rotina costuma pedir ajuste de ritmo e descanso. Como estão suas horas de sono hoje?`;
  }

  if (
    lastMaviMessage.includes('quantos dias por semana') ||
    lastMaviMessage.includes('como está sua alimentação') ||
    lastMaviMessage.includes('cardápio diário')
  ) {
    return `Entendi, ${name}. Com base no que você trouxe ("${promptText}"), quer que eu gere agora um cardápio completo ou um treino específico para a sua rotina?`;
  }

  return `Entendi o que você trouxe, ${name}: "${promptText}". Se quiser, já posso montar um cardápio prático ou uma ficha de treino adaptada para você — o que você prefere ver primeiro?`;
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

    const greetingName = userName.trim() || 'Atleta';
    setMessages([
      {
        id: 'welcome-mavi',
        sender: 'mavi',
        text: `Oi, ${greetingName}! Sou a Maví. Posso te ajudar com cardápios, fichas de treino, metas de corpo, foco ou bem-estar — o que você quer resolver hoje?`,
        timestamp: formatNow(),
      },
    ]);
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
  }, [messages, isOpen]);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    const content = inputText.trim();
    if (!content) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: content,
      timestamp: formatNow(),
    };

    const replyText = buildConversationalReply(
      content,
      messages,
      userName,
      userWeight,
      userProfile
    );

    const maviMsg: ChatMessage = {
      id: `m-${Date.now() + 1}`,
      sender: 'mavi',
      text: replyText,
      timestamp: formatNow(),
    };

    setMessages((prev) => [...prev, userMsg, maviMsg]);
    setInputText('');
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
              placeholder="Peça um cardápio, treino ou tire dúvidas..."
              className="flex-1 bg-[#080d18] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              aria-label="Enviar mensagem"
              className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 p-2.5 rounded-xl transition cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}