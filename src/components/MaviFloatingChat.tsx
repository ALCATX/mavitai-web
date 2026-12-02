'use client';

import React, { useEffect, useRef, useState } from 'react';
import { MessageCircle, Send, Sparkles, X } from 'lucide-react';
import { RegisteredProfileData } from '@/components/AuthModal';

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

function buildConversationalReply(
  promptText: string,
  history: ChatMessage[],
  userName: string,
  userWeight: number,
  userProfile: RegisteredProfileData
): string {
  const lower = promptText.toLowerCase();
  const name = userName.trim() || 'você';
  const lastMaviMessage = [...history]
    .reverse()
    .find((m) => m.sender === 'mavi')?.text.toLowerCase() || '';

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

  const mentionsWorkout =
    lower.includes('treino') ||
    lower.includes('exerc') ||
    lower.includes('ficha') ||
    lower.includes('academia') ||
    lower.includes('casa') ||
    lower.includes('série') ||
    lower.includes('serie');

  const mentionsFood =
    lower.includes('com') ||
    lower.includes('dieta') ||
    lower.includes('prote') ||
    lower.includes('calor') ||
    lower.includes('refei') ||
    lower.includes('café') ||
    lower.includes('almoç') ||
    lower.includes('jantar') ||
    lower.includes('suplement');

  const mentionsMindOrHealth =
    lower.includes('cans') ||
    lower.includes('sono') ||
    lower.includes('dorm') ||
    lower.includes('dor') ||
    lower.includes('ansie') ||
    lower.includes('motiva') ||
    lower.includes('desanim') ||
    lower.includes('estress');

  // Resposta direta e calculada para metas de peso / massa / definição (ex.: 54kg -> 60kg em 3 meses)
  if (mentionsMuscleOrWeight) {
    const diff = targetWeight ? targetWeight - userWeight : null;
    const paceInfo =
      diff !== null && months
        ? `Saindo de ${userWeight} kg para ${targetWeight} kg em ${months} ${
            months === 1 ? 'mês' : 'meses'
          } dá uma variação de ${diff > 0 ? `+${diff.toFixed(1)} kg` : `${diff.toFixed(1)} kg`} no total (cerca de ${(
            diff / months
          ).toFixed(1)} kg por mês). Como você quer ganhar massa com definição, o ideal é manter um superávit leve e progressivo para não subir gordura rápido demais e ter que "secar" depois.`
        : `Com seu peso atual de ${userWeight} kg, ganhar massa muscular com definição exige um superávit calórico moderado, treino de força com progressão real e recuperação adequada.`;

    const proteinTarget = Math.round(userWeight * 1.8);

    return `${paceInfo} Na prática, para construir isso de forma sólida: (1) treine força com sobrecarga progressiva e boa amplitude, (2) mire algo perto de ${proteinTarget}g de proteína por dia distribuídas nas refeições, e (3) ajuste as calorias conforme a balança responder a cada 2 semanas. Quantos dias por semana você consegue treinar hoje e como está sua alimentação no dia a dia?`;
  }

  if (mentionsWorkout) {
    return `Para o seu treino render de verdade com ${userWeight} kg, o mais importante é escolher um formato que você consiga repetir toda semana com técnica limpa e aumentar carga ou repetições aos poucos — seja na academia ou em casa. Você vai treinar na academia, em casa ou ao ar livre, e qual grupo muscular ou movimento você quer focar primeiro?`;
  }

  if (mentionsFood) {
    const dietPref = userProfile.dietType || 'flexível';
    return `Na sua rotina (${dietPref}, com ${userWeight} kg), não precisa fazer nada mirabolante: o que funciona a longo prazo é montar refeições simples com uma fonte clara de proteína, carboidrato ajustado ao seu nível de atividade e vegetais/água. Me diga o que você costuma comer no café da manhã, almoço e jantar que eu te mostro onde ajustar.`;
  }

  if (mentionsMindOrHealth) {
    return `Se o corpo ou a mente estão pesados, vale olhar para o sono, o nível de estresse e o volume do seu dia antes de exigir mais intensidade. Dor aguda ou desconforto articular merecem atenção imediata; já cansaço de rotina costuma pedir ajuste de ritmo e descanso. Como estão suas horas de sono e o que você sentiu hoje?`;
  }

  // Continuação natural quando o usuário responde a uma pergunta anterior da Maví
  if (lastMaviMessage.includes('quantos dias por semana') || lastMaviMessage.includes('como está sua alimentação')) {
    return `Entendi, ${name}. Com base nisso que você me contou ("${promptText}"), o próximo passo é encaixar a frequência semanal com a sua recuperação e o seu prato diário sem virar um plano impossível de seguir. Quer que a gente monte primeiro a estrutura da sua semana de treinos ou o ajuste das suas refeições?`;
  }

  return `Entendi o que você trouxe, ${name}: "${promptText}". Para eu te dar um direcionamento realmente útil e não genérico, me conta um detalhe concreto da sua rotina agora — por exemplo, como está seu treino, sua alimentação ou o que está mais difícil de manter hoje?`;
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
        text: `Oi, ${greetingName}! Sou a Maví. Pode falar comigo abertamente sobre treinos, alimentação, metas de corpo, foco ou saúde — o que você quer resolver hoje?`,
        timestamp: formatNow(),
      },
    ]);
    setHydrated(true);
  }, [userName]);

  useEffect(() => {
    if (!hydrated || messages.length === 0) return;
    try {
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages.slice(-50)));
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
        <div className="fixed bottom-24 right-6 z-50 w-[calc(100vw-3rem)] max-w-md rounded-2xl border border-slate-800 bg-[#0b1220] text-white shadow-2xl flex flex-col overflow-hidden max-h-[75vh]">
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
                  Nutrição • Educação Física • Psicologia • Medicina (Ref. Harvard)
                </p>
                <p className="text-[10px] text-emerald-300/90 mt-0.5">
                  {userWeight} kg • Plano {userPlan}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Fechar chat"
              className="text-slate-300 hover:text-white p-1 rounded-lg hover:bg-white/10 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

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
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      isUser
                        ? 'bg-emerald-600 text-slate-950 font-semibold rounded-br-sm'
                        : 'bg-slate-900 border border-slate-800 text-slate-100 rounded-bl-sm'
                    }`}
                  >
                    <p>{msg.text}</p>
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
              placeholder="Escreva para a Maví..."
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