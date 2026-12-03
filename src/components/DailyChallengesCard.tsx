'use client';

import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Pause,
  Play,
  Sparkles,
  Trophy,
} from 'lucide-react';

interface DailyChallengeItem {
  id: string;
  title: string;
  description: string;
  category: 'Comunidade' | 'Treino' | 'Nutrição' | 'Consistência';
  reward: number;
  minSeconds: number;
}

interface DailyChallengesState {
  dateKey: string;
  activeChallengeId: string | null;
  activeStartedAt: number | null;
  elapsedById: Record<string, number>;
  completedIds: string[];
  claimedIds: string[];
}

interface DailyChallengesCardProps {
  userName: string;
  onEarnMavicoins: (amount: number) => boolean;
}

const CHALLENGES_STORAGE_KEY = 'mavitai_daily_challenges_v4';
const MIN_ACTIVITY_SECONDS = 180; // 3 minutos mínimos

const DAILY_CHALLENGES: DailyChallengeItem[] = [
  {
    id: 'challenge-workout-session',
    title: 'Sessão de Treino ou Corrida',
    description: 'Mantenha pelo menos 3 minutos de execução ativa antes de concluir.',
    category: 'Treino',
    reward: 20,
    minSeconds: MIN_ACTIVITY_SECONDS,
  },
  {
    id: 'challenge-hydration-meal',
    title: 'Refeição Estruturada e Hidratação',
    description: 'Registre e valide sua refeição e meta de água por no mínimo 3 minutos.',
    category: 'Nutrição',
    reward: 15,
    minSeconds: MIN_ACTIVITY_SECONDS,
  },
  {
    id: 'challenge-feed-post',
    title: 'Interação no Feed Mavitai',
    description: 'Participe da comunidade por 3 minutos para liberar a conclusão.',
    category: 'Comunidade',
    reward: 10,
    minSeconds: MIN_ACTIVITY_SECONDS,
  },
  {
    id: 'challenge-mavi-checkin',
    title: 'Check-in e Planejamento com a Maví',
    description: 'Revise sua rotina do dia com a Maví por pelo menos 3 minutos.',
    category: 'Consistência',
    reward: 10,
    minSeconds: MIN_ACTIVITY_SECONDS,
  },
];

function getTodayDateKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function createFreshState(): DailyChallengesState {
  return {
    dateKey: getTodayDateKey(),
    activeChallengeId: null,
    activeStartedAt: null,
    elapsedById: {},
    completedIds: [],
    claimedIds: [],
  };
}

function formatRemaining(secondsLeft: number): string {
  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function DailyChallengesCard({
  userName,
  onEarnMavicoins,
}: DailyChallengesCardProps) {
  const [state, setState] = useState<DailyChallengesState>(createFreshState);
  const [nowTs, setNowTs] = useState<number>(() => Date.now());
  const [hydrated, setHydrated] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    const todayKey = getTodayDateKey();
    try {
      const raw = localStorage.getItem(CHALLENGES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<DailyChallengesState>;
        if (parsed.dateKey === todayKey) {
          setState({
            dateKey: todayKey,
            activeChallengeId:
              typeof parsed.activeChallengeId === 'string'
                ? parsed.activeChallengeId
                : null,
            activeStartedAt:
              typeof parsed.activeStartedAt === 'number'
                ? parsed.activeStartedAt
                : null,
            elapsedById:
              parsed.elapsedById && typeof parsed.elapsedById === 'object'
                ? parsed.elapsedById
                : {},
            completedIds: Array.isArray(parsed.completedIds)
              ? parsed.completedIds
              : [],
            claimedIds: Array.isArray(parsed.claimedIds) ? parsed.claimedIds : [],
          });
        }
      }
    } catch {}
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(CHALLENGES_STORAGE_KEY, JSON.stringify(state));
    } catch {}
  }, [hydrated, state]);

  useEffect(() => {
    if (!state.activeChallengeId || !state.activeStartedAt) return;

    const interval = setInterval(() => {
      setNowTs(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [state.activeChallengeId, state.activeStartedAt]);

  const getChallengeElapsedSeconds = (
    current: DailyChallengesState,
    challengeId: string,
    referenceNow: number
  ): number => {
    const baseElapsed = current.elapsedById[challengeId] || 0;
    if (
      current.activeChallengeId === challengeId &&
      current.activeStartedAt !== null
    ) {
      const runningSec = Math.max(
        0,
        Math.floor((referenceNow - current.activeStartedAt) / 1000)
      );
      return baseElapsed + runningSec;
    }
    return baseElapsed;
  };

  const commitRunningElapsed = (
    current: DailyChallengesState,
    referenceNow: number
  ): Record<string, number> => {
    const nextElapsed = { ...current.elapsedById };
    if (
      current.activeChallengeId &&
      current.activeStartedAt !== null &&
      !current.completedIds.includes(current.activeChallengeId)
    ) {
      const runningSec = Math.max(
        0,
        Math.floor((referenceNow - current.activeStartedAt) / 1000)
      );
      nextElapsed[current.activeChallengeId] =
        (nextElapsed[current.activeChallengeId] || 0) + runningSec;
    }
    return nextElapsed;
  };

  const handleStartOrResumeActivity = (challengeId: string) => {
    const todayKey = getTodayDateKey();
    const now = Date.now();
    setFeedback(null);
    setNowTs(now);

    setState((prev) => {
      const base = prev.dateKey === todayKey ? prev : createFreshState();
      if (base.completedIds.includes(challengeId)) return base;

      if (base.activeChallengeId === challengeId) {
        return base;
      }

      const updatedElapsed = commitRunningElapsed(base, now);
      const hadAnotherRunning =
        Boolean(base.activeChallengeId) &&
        base.activeChallengeId !== challengeId &&
        !base.completedIds.includes(base.activeChallengeId!);

      if (hadAnotherRunning) {
        setFeedback(
          'O desafio anterior foi pausado automaticamente. Apenas um desafio roda por vez.'
        );
      }

      return {
        ...base,
        activeChallengeId: challengeId,
        activeStartedAt: now,
        elapsedById: updatedElapsed,
      };
    });
  };

  const handlePauseActivity = (challengeId: string) => {
    const todayKey = getTodayDateKey();
    const now = Date.now();
    setNowTs(now);

    setState((prev) => {
      const base = prev.dateKey === todayKey ? prev : createFreshState();
      if (base.activeChallengeId !== challengeId) return base;

      const updatedElapsed = commitRunningElapsed(base, now);
      return {
        ...base,
        activeChallengeId: null,
        activeStartedAt: null,
        elapsedById: updatedElapsed,
      };
    });
    setFeedback('Cronômetro pausado. Clique em Retomar quando quiser continuar.');
  };

  const handleMarkCompleted = (challenge: DailyChallengeItem) => {
    const todayKey = getTodayDateKey();
    const now = Date.now();
    setNowTs(now);

    const current = state.dateKey === todayKey ? state : createFreshState();
    if (current.completedIds.includes(challenge.id)) return;

    const totalElapsed = getChallengeElapsedSeconds(current, challenge.id, now);
    if (totalElapsed < challenge.minSeconds) {
      const remaining = challenge.minSeconds - totalElapsed;
      setFeedback(
        `Tempo mínimo não atingido. Faltam ${formatRemaining(remaining)} de atividade para concluir.`
      );
      return;
    }

    const updatedElapsed = commitRunningElapsed(current, now);
    const wasThisActive = current.activeChallengeId === challenge.id;

    setState({
      ...current,
      activeChallengeId: wasThisActive ? null : current.activeChallengeId,
      activeStartedAt: wasThisActive ? null : current.activeStartedAt,
      elapsedById: updatedElapsed,
      completedIds: [...current.completedIds, challenge.id],
    });
    setFeedback(
      'Desafio concluído! Agora você já pode resgatar seus MV e iniciar o próximo.'
    );
  };

  const handleClaimReward = (challenge: DailyChallengeItem) => {
    const todayKey = getTodayDateKey();
    const current = state.dateKey === todayKey ? state : createFreshState();

    if (!current.completedIds.includes(challenge.id)) {
      setFeedback(
        'Conclua a atividade (mínimo 3 minutos) antes de resgatar os MV.'
      );
      return;
    }

    if (current.claimedIds.includes(challenge.id)) return;

    const earned = onEarnMavicoins(challenge.reward);
    if (!earned) {
      setFeedback('Faça login para resgatar seus MV.');
      return;
    }

    setState({
      ...current,
      claimedIds: [...current.claimedIds, challenge.id],
    });
    setFeedback(`Recompensa creditada: +${challenge.reward} MV!`);
  };

  const completedCount = state.completedIds.length;
  const hasAnyRunning = Boolean(state.activeChallengeId);

  return (
    <section className="max-w-6xl mx-auto my-8 bg-white rounded-2xl p-6 border border-slate-200 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2 text-slate-900">
            <Trophy className="w-5 h-5 text-emerald-600" />
            Desafios Diários Mavitai
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            {userName.trim() || 'Atleta Mavitai'} • Um desafio por vez, com pausa disponível e mínimo de 3 minutos ativos para concluir.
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
          const isCompleted = state.completedIds.includes(challenge.id);
          const isClaimed = state.claimedIds.includes(challenge.id);
          const isThisRunning =
            !isCompleted && state.activeChallengeId === challenge.id;
          const elapsed = getChallengeElapsedSeconds(state, challenge.id, nowTs);
          const hasStartedBefore =
            elapsed > 0 || state.activeChallengeId === challenge.id;
          const remaining = Math.max(0, challenge.minSeconds - elapsed);
          const canComplete = !isCompleted && hasStartedBefore && remaining === 0;
          const blockedByAnotherRunning =
            !isCompleted && hasAnyRunning && !isThisRunning;

          return (
            <div
              key={challenge.id}
              className={`rounded-xl border p-4 flex flex-col justify-between gap-3 transition ${
                isClaimed
                  ? 'border-emerald-300 bg-emerald-50/40'
                  : isThisRunning
                    ? 'border-amber-300 bg-amber-50/30'
                    : 'border-slate-200 bg-slate-50/50'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase bg-white border border-slate-200 text-slate-700 px-2 py-0.5 rounded">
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
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-200/80">
                {!isCompleted && !hasStartedBefore && (
                  <button
                    type="button"
                    disabled={blockedByAnotherRunning}
                    onClick={() => handleStartOrResumeActivity(challenge.id)}
                    className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg transition ${
                      blockedByAnotherRunning
                        ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                        : 'bg-slate-900 hover:bg-slate-800 text-white cursor-pointer'
                    }`}
                  >
                    <Play className="w-3.5 h-3.5 text-emerald-400" />
                    <span>
                      {blockedByAnotherRunning
                        ? 'Outro desafio ativo'
                        : 'Iniciar (3 min)'}
                    </span>
                  </button>
                )}

                {!isCompleted && hasStartedBefore && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {isThisRunning ? (
                      <button
                        type="button"
                        onClick={() => handlePauseActivity(challenge.id)}
                        className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 transition cursor-pointer"
                      >
                        <Pause className="w-3.5 h-3.5" />
                        <span>Pausar</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={blockedByAnotherRunning}
                        onClick={() => handleStartOrResumeActivity(challenge.id)}
                        className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-lg transition ${
                          blockedByAnotherRunning
                            ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                            : 'bg-slate-900 hover:bg-slate-800 text-white cursor-pointer'
                        }`}
                      >
                        <Play className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Retomar</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={!canComplete}
                      onClick={() => handleMarkCompleted(challenge)}
                      className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg transition ${
                        canComplete
                          ? 'bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border border-emerald-300 cursor-pointer'
                          : 'bg-amber-50 text-amber-800 border border-amber-200 cursor-not-allowed'
                      }`}
                    >
                      {canComplete ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Marcar Concluído</span>
                        </>
                      ) : (
                        <>
                          <Clock className="w-3.5 h-3.5 text-amber-600" />
                          <span>
                            {isThisRunning
                              ? `Aguarde ${formatRemaining(remaining)}`
                              : `Pausado (${formatRemaining(remaining)})`}
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                {isCompleted && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Concluído</span>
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