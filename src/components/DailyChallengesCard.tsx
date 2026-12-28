'use client';

import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Sparkles,
  Trophy,
  Flame,
  Utensils,
  MessageSquare,
  Bot,
} from 'lucide-react';

export type DailyChallengeId =
  | 'challenge-workout-session'
  | 'challenge-hydration-meal'
  | 'challenge-feed-post'
  | 'challenge-mavi-checkin';

interface DailyChallengeItem {
  id: DailyChallengeId;
  title: string;
  description: string;
  category: 'Comunidade' | 'Treino' | 'Nutrição' | 'Consistência';
  reward: number;
  target: number;
  unitLabel: string;
}

interface DailyChallengesState {
  dateKey: string;
  progressById: Record<string, number>;
  completedIds: string[];
  claimedIds: string[];
}

interface DailyChallengesCardProps {
  userName: string;
  onEarnMavicoins: (amount: number) => boolean;
}

const CHALLENGES_STORAGE_KEY = 'mavitai_daily_challenges_v5';
const PROGRESS_EVENT_NAME = 'mavitai:challenge-progress';

const DAILY_CHALLENGES: DailyChallengeItem[] = [
  {
    id: 'challenge-workout-session',
    title: 'Sessão de Treino ou Corrida',
    description: 'Registre ou conclua 1 treino/corrida (ou poste foto/vídeo do treino).',
    category: 'Treino',
    reward: 20,
    target: 1,
    unitLabel: 'registro',
  },
  {
    id: 'challenge-hydration-meal',
    title: 'Refeição Estruturada e Hidratação',
    description: 'Use o Scanner IA Maví ou registre sua refeição/hidratação do dia.',
    category: 'Nutrição',
    reward: 15,
    target: 1,
    unitLabel: 'registro',
  },
  {
    id: 'challenge-feed-post',
    title: 'Interação no Feed Mavitai',
    description: 'Assista vídeos curtos, curta, comente ou poste foto/vídeo no feed.',
    category: 'Comunidade',
    reward: 10,
    target: 3,
    unitLabel: 'ações',
  },
  {
    id: 'challenge-mavi-checkin',
    title: 'Check-in e Planejamento com a Maví',
    description: 'Envie pelo menos 1 mensagem para a IA Maví hoje.',
    category: 'Consistência',
    reward: 10,
    target: 1,
    unitLabel: 'mensagem',
  },
];

function getTodayDateKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function createFreshState(): DailyChallengesState {
  return {
    dateKey: getTodayDateKey(),
    progressById: {},
    completedIds: [],
    claimedIds: [],
  };
}

function readStoredState(): DailyChallengesState {
  const todayKey = getTodayDateKey();
  if (typeof window === 'undefined') return createFreshState();

  try {
    const raw = localStorage.getItem(CHALLENGES_STORAGE_KEY);
    if (!raw) return createFreshState();

    const parsed = JSON.parse(raw) as Partial<DailyChallengesState>;
    if (parsed.dateKey !== todayKey) return createFreshState();

    return {
      dateKey: todayKey,
      progressById:
        parsed.progressById && typeof parsed.progressById === 'object'
          ? parsed.progressById
          : {},
      completedIds: Array.isArray(parsed.completedIds) ? parsed.completedIds : [],
      claimedIds: Array.isArray(parsed.claimedIds) ? parsed.claimedIds : [],
    };
  } catch {
    return createFreshState();
  }
}

/**
 * Função utilitária para somar progresso automaticamente de qualquer componente
 * (ex.: ShortsFeed, SocialFeedCard, ScannerMaviModal, CorridaCard, MaviFloatingChat).
 */
export function trackDailyChallengeProgress(
  challengeId: DailyChallengeId,
  amount = 1
): void {
  if (typeof window === 'undefined' || amount <= 0) return;

  const challenge = DAILY_CHALLENGES.find((item) => item.id === challengeId);
  if (!challenge) return;

  const current = readStoredState();
  const prevValue = current.progressById[challengeId] || 0;
  const nextValue = Math.min(challenge.target, prevValue + amount);

  const nextCompleted =
    nextValue >= challenge.target && !current.completedIds.includes(challengeId)
      ? [...current.completedIds, challengeId]
      : current.completedIds;

  const updated: DailyChallengesState = {
    ...current,
    progressById: {
      ...current.progressById,
      [challengeId]: nextValue,
    },
    completedIds: nextCompleted,
  };

  try {
    localStorage.setItem(CHALLENGES_STORAGE_KEY, JSON.stringify(updated));
  } catch {}

  window.dispatchEvent(new CustomEvent(PROGRESS_EVENT_NAME, { detail: updated }));
}

function getCategoryIcon(category: DailyChallengeItem['category']) {
  switch (category) {
    case 'Treino':
      return <Flame className="w-3.5 h-3.5 text-orange-500" />;
    case 'Nutrição':
      return <Utensils className="w-3.5 h-3.5 text-emerald-600" />;
    case 'Comunidade':
      return <MessageSquare className="w-3.5 h-3.5 text-sky-600" />;
    case 'Consistência':
      return <Bot className="w-3.5 h-3.5 text-violet-600" />;
  }
}

export default function DailyChallengesCard({
  userName,
  onEarnMavicoins,
}: DailyChallengesCardProps) {
  const [state, setState] = useState<DailyChallengesState>(createFreshState);
  const [hydrated, setHydrated] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    setState(readStoredState());
    setHydrated(true);

    const handleProgressEvent = (event: Event) => {
      const custom = event as CustomEvent<DailyChallengesState>;
      if (custom.detail) {
        setState(custom.detail);
      } else {
        setState(readStoredState());
      }
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === CHALLENGES_STORAGE_KEY) {
        setState(readStoredState());
      }
    };

    window.addEventListener(PROGRESS_EVENT_NAME, handleProgressEvent);
    window.addEventListener('storage', handleStorage);

    return () => {
      window.removeEventListener(PROGRESS_EVENT_NAME, handleProgressEvent);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(CHALLENGES_STORAGE_KEY, JSON.stringify(state));
    } catch {}
  }, [hydrated, state]);

  const handleClaimReward = (challenge: DailyChallengeItem) => {
    const todayKey = getTodayDateKey();
    const current = state.dateKey === todayKey ? state : createFreshState();

    if (!current.completedIds.includes(challenge.id)) {
      setFeedback('Continue usando o app para completar este desafio e liberar o resgate.');
      return;
    }

    if (current.claimedIds.includes(challenge.id)) return;

    const earned = onEarnMavicoins(challenge.reward);
    if (!earned) {
      setFeedback('Faça login para resgatar seus MV.');
      return;
    }

    const updated: DailyChallengesState = {
      ...current,
      claimedIds: [...current.claimedIds, challenge.id],
    };
    setState(updated);
    setFeedback(`Recompensa creditada: +${challenge.reward} MV!`);
  };

  const completedCount = state.completedIds.length;

  return (
    <section className="max-w-6xl mx-auto my-8 bg-white rounded-2xl p-6 border border-slate-200 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2 text-slate-900">
            <Trophy className="w-5 h-5 text-emerald-600" />
            Desafios Diários Mavitai
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            {userName.trim() || 'Atleta Mavitai'} • O progresso é automático conforme você usa a Mavitai — ao completar, é só resgatar.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold bg-emerald-600/15 text-emerald-800 border border-emerald-500/30 px-3 py-1.5 rounded-full">
          <Sparkles className="w-3.5 h-3.5" />
          {completedCount}/{DAILY_CHALLENGES.length} concluídos hoje
        </span>
      </div>

      {feedback && (
        <p className="text-xs font-semibold text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2">
          {feedback}
        </p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {DAILY_CHALLENGES.map((challenge) => {
          const rawProgress = state.progressById[challenge.id] || 0;
          const progress = Math.min(challenge.target, rawProgress);
          const percent = Math.round((progress / challenge.target) * 100);
          const isCompleted =
            state.completedIds.includes(challenge.id) || progress >= challenge.target;
          const isClaimed = state.claimedIds.includes(challenge.id);

          return (
            <div
              key={challenge.id}
              className={`rounded-xl border p-4 flex flex-col justify-between gap-3 transition ${
                isClaimed
                  ? 'border-emerald-300 bg-emerald-50/40'
                  : isCompleted
                    ? 'border-emerald-400 bg-emerald-50/70'
                    : 'border-slate-200 bg-slate-50/50'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase bg-white border border-slate-200 text-slate-700 px-2 py-0.5 rounded">
                    {getCategoryIcon(challenge.category)}
                    {challenge.category}
                  </span>
                  <span className="text-xs font-extrabold text-emerald-700">
                    +{challenge.reward} MV
                  </span>
                </div>

                <h3 className="text-sm font-bold text-slate-900">
                  {challenge.title}
                </h3>
                <p className="text-xs text-slate-600">{challenge.description}</p>

                <div className="pt-1 space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                    <span>
                      Progresso: {progress}/{challenge.target} {challenge.unitLabel}
                    </span>
                    <span className={isCompleted ? 'text-emerald-700 font-bold' : ''}>
                      {percent}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isCompleted ? 'bg-emerald-500' : 'bg-slate-800'
                      }`}
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-200/80">
                {isCompleted ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{isClaimed ? 'Concluído' : 'Pronto para resgatar!'}</span>
                  </span>
                ) : (
                  <span className="text-xs font-medium text-slate-500">
                    Em andamento automático...
                  </span>
                )}

                <button
                  type="button"
                  disabled={!isCompleted || isClaimed}
                  onClick={() => handleClaimReward(challenge)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition ${
                    isClaimed
                      ? 'bg-slate-200 text-slate-600 cursor-default'
                      : isCompleted
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-slate-950 cursor-pointer'
                        : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {isClaimed ? 'Resgatado' : `Resgatar +${challenge.reward} MV`}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}