'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Dumbbell,
  Flame,
  Play,
  RefreshCw,
  Sparkles,
  Video,
  X,
} from 'lucide-react';
import { RegisteredProfileData } from '@/components/AuthModal';

interface ExerciseItem {
  id: string;
  name: string;
  setsAndReps: string;
  notes: string;
  motionType: 'squat' | 'push' | 'plank' | 'cardio';
  videoSteps: string[];
  commonMistake: string;
  breathingTip: string;
}

interface WorkoutPlan {
  levelLabel: string;
  focusSummary: string;
  estimatedMinutes: number;
  exercises: ExerciseItem[];
}

interface WorkoutGuideCardProps {
  userProfile: RegisteredProfileData;
  userWeight: number;
  onEarnMavicoins: (amount: number) => boolean;
}

type DifficultyLevel = 'iniciante' | 'intermediario' | 'avancado';

const WORKOUT_STORAGE_KEY = 'mavitai_workout_guide_state';

function resolveDifficultyLevel(weeklyFrequency?: string): DifficultyLevel {
  if (!weeklyFrequency) return 'iniciante';
  if (
    weeklyFrequency.includes('Sedentário') ||
    weeklyFrequency.includes('1 a 2x')
  ) {
    return 'iniciante';
  }
  if (weeklyFrequency.includes('3 a 4x')) {
    return 'intermediario';
  }
  return 'avancado';
}

function buildWorkoutPlan(
  level: DifficultyLevel,
  goals: string[] | undefined,
  userWeight: number
): WorkoutPlan {
  const primaryGoal =
    goals && goals.length > 0 ? goals[0] : 'Condicionamento & Saúde';

  if (level === 'iniciante') {
    return {
      levelLabel: 'Iniciante / Adaptação',
      focusSummary: `Adaptação segura e consistência (${primaryGoal}) • Peso base: ${userWeight} kg`,
      estimatedMinutes: 25,
      exercises: [
        {
          id: 'init-1',
          name: 'Mobilidade articular + caminhada leve',
          setsAndReps: '1x • 8 min',
          notes:
            'Ritmo confortável, sem pressa, aquecendo quadril, ombros e tornozelos.',
          motionType: 'cardio',
          videoSteps: [
            'Gire suavemente os ombros para trás e para frente por 30s.',
            'Solte o quadril com círculos leves e avance para caminhada ritmada.',
            'Mantenha postura ereta e passadas naturais.',
          ],
          commonMistake: 'Apressar o ritmo logo nos primeiros 2 minutos.',
          breathingTip:
            'Inspire pelo nariz a cada 3 passos e expire suavemente pela boca.',
        },
        {
          id: 'init-2',
          name: 'Agachamento livre ou até cadeira',
          setsAndReps: '3 séries de 10 repetições',
          notes:
            'Descanso de 60s; mantenha o tronco ereto e os joelhos alinhados.',
          motionType: 'squat',
          videoSteps: [
            'Afaste os pés na largura dos ombros com pontas levemente para fora.',
            'Projete o quadril para trás como se fosse sentar, sem curvar a lombar.',
            'Suba empurrando o chão com o meio do pé e calcanhar.',
          ],
          commonMistake: 'Deixar os joelhos fecharem para dentro na subida.',
          breathingTip: 'Inspire na descida e solte o ar ao subir.',
        },
        {
          id: 'init-3',
          name: 'Flexão inclinada (mãos na bancada/parede) ou remada leve',
          setsAndReps: '3 séries de 10 repetições',
          notes:
            'Controle a descida em 2 segundos para construir base muscular.',
          motionType: 'push',
          videoSteps: [
            'Apoie as mãos firmes na superfície na largura dos ombros.',
            'Mantenha o corpo alinhado da cabeça aos calcanhares.',
            'Flexione os cotovelos a ~45° e estenda controlando o movimento.',
          ],
          commonMistake: 'Empinar o quadril ou deixar a lombar afundar.',
          breathingTip: 'Inspire ao descer o peito e expire ao empurrar.',
        },
        {
          id: 'init-4',
          name: 'Prancha abdominal adaptada',
          setsAndReps: '3 séries de 20s',
          notes: 'Contraia o abdômen sem prender a respiração.',
          motionType: 'plank',
          videoSteps: [
            'Apoie antebraços e joelhos (ou pés) no colchonete.',
            'Ative abdômen e glúteos para manter coluna neutra.',
            'Olhe para o chão entre as mãos para não tensionar o pescoço.',
          ],
          commonMistake: 'Prender a respiração ou elevar demais os glúteos.',
          breathingTip: 'Respire curto e controlado mantendo o core firme.',
        },
      ],
    };
  }

  if (level === 'intermediario') {
    return {
      levelLabel: 'Intermediário',
      focusSummary: `Força e condicionamento (${
        goals?.slice(0, 2).join(' + ') || primaryGoal
      })`,
      estimatedMinutes: 40,
      exercises: [
        {
          id: 'inter-1',
          name: 'Aquecimento dinâmico + trote ou bike moderada',
          setsAndReps: '1x • 8 min',
          notes: 'Eleve a frequência cardíaca gradualmente antes das cargas.',
          motionType: 'cardio',
          videoSteps: [
            'Execute passadas dinâmicas e rotações torácicas por 3 min.',
            'Aumente gradualmente o ritmo no trote ou bike por 5 min.',
          ],
          commonMistake: 'Entrar em esforço máximo sem aquecimento prévio.',
          breathingTip: 'Ritmo respiratório compassado e contínuo.',
        },
        {
          id: 'inter-2',
          name: 'Agachamento / Passada alternada',
          setsAndReps: '4 séries de 10–12 repetições',
          notes: 'Descanso de 60–75s; foque na amplitude controlada.',
          motionType: 'squat',
          videoSteps: [
            'Dê um passo à frente mantendo tronco firme e abdômen ativo.',
            'Desça até ambos os joelhos formarem ângulos próximos de 90°.',
            'Retorne à posição inicial com estabilidade e troque a perna.',
          ],
          commonMistake: 'Passo curto demais sobrecarregando o joelho da frente.',
          breathingTip: 'Inspire na descida e expire firme na subida.',
        },
        {
          id: 'inter-3',
          name: 'Supino / Flexão + Remada curvada',
          setsAndReps: '4 séries de 10 repetições',
          notes: 'Alterne empurrar e puxar mantendo postura firme.',
          motionType: 'push',
          videoSteps: [
            'Mantenha escápulas encaixadas e tronco estável durante todo o set.',
            'Execute repetições controladas sem trancos.',
          ],
          commonMistake: 'Usar impulso do tronco para vencer a carga.',
          breathingTip: 'Expire na fase de maior esforço.',
        },
        {
          id: 'inter-4',
          name: 'Circuito metabólico (burpee adaptado ou mountain climber)',
          setsAndReps: '3 rodadas de 35s',
          notes: 'Ritmo firme para gasto calórico e resistência.',
          motionType: 'plank',
          videoSteps: [
            'Mãos no chão, ombros alinhados aos punhos e core travado.',
            'Alterne os joelhos em direção ao peito mantendo o quadril estável.',
          ],
          commonMistake: 'Quicar o quadril para cima e para baixo.',
          breathingTip: 'Cadência respiratória constante durante os 35s.',
        },
      ],
    };
  }

  return {
    levelLabel: 'Avançado / Alta Performance',
    focusSummary: `Alta intensidade e performance (${
      goals?.slice(0, 2).join(' + ') || primaryGoal
    })`,
    estimatedMinutes: 55,
    exercises: [
      {
        id: 'adv-1',
        name: 'Ativação neuromuscular + tiro intervalado',
        setsAndReps: '1x • 10 min',
        notes: 'Aquecimento progressivo com estímulos curtos de velocidade.',
        motionType: 'cardio',
        videoSteps: [
          'Faça elevação de joelhos e educativos de corrida por 4 min.',
          'Realize estímulos curtos e recuperações ativas por 6 min.',
        ],
        commonMistake:
          'Tensão excessiva nos ombros e mandíbula durante o tiro.',
        breathingTip: 'Respiração ampla e rítmica para sustentar o VO2.',
      },
      {
        id: 'adv-2',
        name: 'Agachamento profundo / Levantamento terra romeno',
        setsAndReps: '4 séries de 8–10 repetições',
        notes:
          'Carga desafiadora com execução técnica rigorosa e 90s de descanso.',
        motionType: 'squat',
        videoSteps: [
          'Destrave o quadril para trás mantendo a coluna neutra e barra próxima.',
          'Sinta o alongamento posterior sem arredondar a lombar.',
          'Estenda o quadril com firmeza ao finalizar cada repetição.',
        ],
        commonMistake: 'Arredondar a coluna lombar no ponto mais baixo.',
        breathingTip:
          'Manobra de Valsalva leve: inspire fundo, trave e expire no topo.',
      },
      {
        id: 'adv-3',
        name: 'Desenvolvimento + Barra fixa ou remada pesada',
        setsAndReps: '4 séries de 8–12 repetições',
        notes: 'Foco em força, estabilidade e recrutamento muscular.',
        motionType: 'push',
        videoSteps: [
          'Mantenha glúteos e abdômen contraídos para proteger a lombar.',
          'Controle a fase excêntrica em 2–3 segundos.',
        ],
        commonMistake:
          'Hiperestender a lombar para empurrar peso acima da cabeça.',
        breathingTip: 'Expire ao vencer a resistência principal.',
      },
      {
        id: 'adv-4',
        name: 'Finisher HIIT (corrida/bike/circuito intenso)',
        setsAndReps: '4 tiros de 40s ativos / 20s leves',
        notes: 'Mantenha intensidade alta com controle respiratório.',
        motionType: 'cardio',
        videoSteps: [
          'Acelere por 40s no limite sustentável da sua técnica.',
          'Recupere ativamente por 20s antes do próximo tiro.',
        ],
        commonMistake: 'Perder a técnica por fadiga nos últimos tiros.',
        breathingTip: 'Aproveite os 20s leves para normalizar a respiração.',
      },
    ],
  };
}

function MotionVideoStage3D({
  motionType,
  isPlaying,
  variant,
  stepLabel,
}: {
  motionType: ExerciseItem['motionType'];
  isPlaying: boolean;
  variant: number;
  stepLabel: string;
}) {
  const [phase, setPhase] = useState<0 | 1>(0);

  useEffect(() => {
    if (!isPlaying) return;
    const intervalMs = variant === 2 ? 1050 : variant === 3 ? 520 : 750;
    const timer = window.setInterval(() => {
      setPhase((prev) => (prev === 0 ? 1 : 0));
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, variant]);

  const variantTitle =
    variant === 1
      ? '3D Vista Lateral • Cadência Padrão'
      : variant === 2
        ? '3D Controle Excêntrico • Ritmo Lento'
        : '3D Dinâmico • Alta Clareza';

  const phaseBadge =
    motionType === 'cardio'
      ? phase === 0
        ? 'Passo à Frente & Balanço de Braços'
        : 'Apoio Firmado & Impulso Contínuo'
      : motionType === 'squat'
        ? phase === 0
          ? 'Posição Inicial • Coluna Neutra'
          : 'Agachamento • Quadril para Trás'
        : motionType === 'push'
          ? phase === 0
            ? 'Braços Estendidos • Tronco Alinhado'
            : 'Descida Controlada • Cotovelos a 45°'
          : phase === 0
            ? 'Core Ativado • Alinhamento Neutro'
            : 'Estabilização Isométrica • Respiração Ativa';

  const easeStyle = { transition: 'all 550ms cubic-bezier(0.22, 1, 0.36, 1)' };

  return (
    <div className="rounded-xl border border-emerald-500/35 bg-[#060b16] p-4 space-y-2.5 shadow-inner">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="font-bold text-emerald-400">
          {variantTitle} • {isPlaying ? 'Reproduzindo' : 'Pausado'}
        </span>
        <span className="font-mono text-slate-300">{stepLabel}</span>
      </div>

      <div className="relative h-52 w-full rounded-xl bg-gradient-to-b from-[#0e1b33] via-[#091224] to-[#050912] border border-emerald-500/20 flex items-center justify-center overflow-hidden">
        {/* Glow ambiental 3D */}
        <div className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 h-28 w-56 rounded-full bg-emerald-500/15 blur-2xl" />

        <svg
          viewBox="0 0 320 175"
          className="w-full h-full max-w-[420px] relative z-10"
          aria-label="Animação 3D de execução do exercício"
        >
          <defs>
            <linearGradient id="torso3d" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="100%" stopColor="#94a3b8" />
            </linearGradient>
            <linearGradient id="accent3d" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#34d399" />
              <stop offset="100%" stopColor="#059669" />
            </linearGradient>
            <radialGradient id="head3d" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#6ee7b7" />
              <stop offset="100%" stopColor="#047857" />
            </radialGradient>
          </defs>

          {/* Piso em perspectiva 3D */}
          <polygon
            points="40,154 280,154 305,169 15,169"
            fill="#0f172a"
            stroke="#1e293b"
            strokeWidth="1.2"
          />
          <line
            x1="35"
            y1="154"
            x2="285"
            y2="154"
            stroke="#34d399"
            strokeOpacity="0.45"
            strokeWidth="2"
          />

          {/* Sombra projetada no solo */}
          <ellipse
            cx={motionType === 'cardio' ? (phase === 0 ? 152 : 168) : 160}
            cy="158"
            rx={motionType === 'plank' || motionType === 'push' ? 68 : 36}
            ry="6"
            fill="#000000"
            fillOpacity="0.55"
            style={easeStyle}
          />

          {motionType === 'cardio' && (
            <g style={easeStyle}>
              {/* Perna traseira (profundidade) */}
              <polyline
                points={
                  phase === 0
                    ? '156,96 132,124 118,151'
                    : '164,96 184,122 198,151'
                }
                fill="none"
                stroke="#475569"
                strokeWidth="8"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={easeStyle}
              />
              {/* Braço traseiro */}
              <line
                x1="160"
                y1="58"
                x2={phase === 0 ? 186 : 134}
                y2={phase === 0 ? 86 : 84}
                stroke="#047857"
                strokeWidth="7"
                strokeLinecap="round"
                style={easeStyle}
              />
              {/* Tronco 3D */}
              <line
                x1={phase === 0 ? 162 : 166}
                y1={phase === 0 ? 52 : 55}
                x2="160"
                y2="96"
                stroke="url(#torso3d)"
                strokeWidth="11"
                strokeLinecap="round"
                style={easeStyle}
              />
              {/* Perna frontal */}
              <polyline
                points={
                  phase === 0
                    ? '160,96 186,120 194,151'
                    : '160,96 136,122 126,151'
                }
                fill="none"
                stroke="url(#torso3d)"
                strokeWidth="9"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={easeStyle}
              />
              {/* Braço frontal */}
              <line
                x1={phase === 0 ? 162 : 166}
                y1={phase === 0 ? 58 : 61}
                x2={phase === 0 ? 132 : 190}
                y2={phase === 0 ? 84 : 82}
                stroke="url(#accent3d)"
                strokeWidth="8"
                strokeLinecap="round"
                style={easeStyle}
              />
              {/* Cabeça 3D */}
              <circle
                cx={phase === 0 ? 164 : 168}
                cy={phase === 0 ? 35 : 38}
                r="12"
                fill="url(#head3d)"
                style={easeStyle}
              />
            </g>
          )}

          {motionType === 'squat' && (
            <g style={easeStyle}>
              {/* Tronco inclinado levemente com equilíbrio */}
              <line
                x1={phase === 0 ? 162 : 176}
                y1={phase === 0 ? 48 : 82}
                x2={phase === 0 ? 156 : 142}
                y2={phase === 0 ? 96 : 114}
                stroke="url(#torso3d)"
                strokeWidth="11"
                strokeLinecap="round"
                style={easeStyle}
              />
              {/* Braços à frente para equilíbrio */}
              <line
                x1={phase === 0 ? 162 : 176}
                y1={phase === 0 ? 54 : 86}
                x2={phase === 0 ? 186 : 206}
                y2={phase === 0 ? 74 : 88}
                stroke="url(#accent3d)"
                strokeWidth="8"
                strokeLinecap="round"
                style={easeStyle}
              />
              {/* Pernas agachando */}
              <polyline
                points={
                  phase === 0
                    ? '156,96 164,124 162,152'
                    : '142,114 184,124 172,152'
                }
                fill="none"
                stroke="url(#torso3d)"
                strokeWidth="9.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={easeStyle}
              />
              {/* Cabeça 3D */}
              <circle
                cx={phase === 0 ? 165 : 181}
                cy={phase === 0 ? 31 : 65}
                r="12"
                fill="url(#head3d)"
                style={easeStyle}
              />
            </g>
          )}

          {motionType === 'push' && (
            <g
              style={{
                transform: `translateY(${phase === 1 ? 16 : 0}px)`,
                ...easeStyle,
              }}
            >
              {/* Corpo alinhado em prancha/flexão */}
              <line
                x1="215"
                y1="96"
                x2="105"
                y2="112"
                stroke="url(#torso3d)"
                strokeWidth="11"
                strokeLinecap="round"
              />
              {/* Braço de apoio */}
              <polyline
                points={
                  phase === 0
                    ? '202,98 206,125 206,152'
                    : '202,98 222,126 206,152'
                }
                fill="none"
                stroke="url(#accent3d)"
                strokeWidth="8.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={easeStyle}
              />
              {/* Pernas */}
              <line
                x1="105"
                y1="112"
                x2="74"
                y2="152"
                stroke="#94a3b8"
                strokeWidth="9"
                strokeLinecap="round"
              />
              {/* Cabeça 3D */}
              <circle cx="228" cy="88" r="11" fill="url(#head3d)" />
            </g>
          )}

          {motionType === 'plank' && (
            <g
              style={{
                transform: `translateY(${phase === 1 ? 3 : -1}px)`,
                ...easeStyle,
              }}
            >
              {/* Tronco estável */}
              <line
                x1="212"
                y1="104"
                x2="108"
                y2="114"
                stroke="url(#torso3d)"
                strokeWidth="11"
                strokeLinecap="round"
              />
              {/* Antebraço apoiado */}
              <polyline
                points="198,106 196,132 216,152"
                fill="none"
                stroke="url(#accent3d)"
                strokeWidth="8.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Pernas */}
              <line
                x1="108"
                y1="114"
                x2="74"
                y2="152"
                stroke="#94a3b8"
                strokeWidth="9"
                strokeLinecap="round"
              />
              {/* Cabeça 3D */}
              <circle cx="225" cy="98" r="11" fill="url(#head3d)" />
            </g>
          )}
        </svg>
      </div>

      <div className="flex items-center justify-between text-xs bg-white/5 border border-white/10 rounded-lg px-3 py-2">
        <span className="text-slate-400 font-semibold">Movimento 3D:</span>
        <span className="font-bold text-emerald-300">{phaseBadge}</span>
      </div>
    </div>
  );
}

export default function WorkoutGuideCard({
  userProfile,
  userWeight,
  onEarnMavicoins,
}: WorkoutGuideCardProps) {
  const recommendedLevel = useMemo(
    () => resolveDifficultyLevel(userProfile.weeklyFrequency),
    [userProfile.weeklyFrequency]
  );

  const [selectedLevel, setSelectedLevel] =
    useState<DifficultyLevel>(recommendedLevel);
  const [completedExercises, setCompletedExercises] = useState<
    Record<string, boolean>
  >({});
  const [workoutClaimedToday, setWorkoutClaimedToday] = useState<boolean>(false);
  const [hydrated, setHydrated] = useState<boolean>(false);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  const [videoModalExercise, setVideoModalExercise] =
    useState<ExerciseItem | null>(null);
  const [videoVariant, setVideoVariant] = useState<number>(1);
  const [activeStepIndex, setActiveStepIndex] = useState<number>(0);
  const [isPlayingVideo, setIsPlayingVideo] = useState<boolean>(true);

  const getTodayKey = () => new Date().toISOString().slice(0, 10);

  useEffect(() => {
    setSelectedLevel(recommendedLevel);
  }, [recommendedLevel]);

  useEffect(() => {
    const today = getTodayKey();
    try {
      const raw = localStorage.getItem(WORKOUT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.date === today) {
          if (
            parsed.completedExercises &&
            typeof parsed.completedExercises === 'object'
          ) {
            setCompletedExercises(parsed.completedExercises);
          }
          if (typeof parsed.workoutClaimedToday === 'boolean') {
            setWorkoutClaimedToday(parsed.workoutClaimedToday);
          }
        }
      }
    } catch {}
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(
        WORKOUT_STORAGE_KEY,
        JSON.stringify({
          date: getTodayKey(),
          completedExercises,
          workoutClaimedToday,
        })
      );
    } catch {}
  }, [hydrated, completedExercises, workoutClaimedToday]);

  useEffect(() => {
    if (!videoModalExercise || !isPlayingVideo) return;
    const totalSteps = videoModalExercise.videoSteps.length;
    if (totalSteps <= 1) return;

    const timer = window.setInterval(() => {
      setActiveStepIndex((prev) => (prev + 1) % totalSteps);
    }, 3200);

    return () => window.clearInterval(timer);
  }, [videoModalExercise, isPlayingVideo]);

  const plan = useMemo(
    () => buildWorkoutPlan(selectedLevel, userProfile.goals, userWeight),
    [selectedLevel, userProfile.goals, userWeight]
  );

  const doneCount = plan.exercises.filter(
    (ex) => completedExercises[ex.id]
  ).length;
  const allDone =
    plan.exercises.length > 0 && doneCount === plan.exercises.length;

  const handleSelectLevel = (level: DifficultyLevel) => {
    setSelectedLevel(level);
    setFeedbackMessage(null);
  };

  const toggleExercise = (id: string) => {
    setCompletedExercises((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
    setFeedbackMessage(null);
  };

  const handleMarkAllExercises = () => {
    const nextState: Record<string, boolean> = {};
    plan.exercises.forEach((ex) => {
      nextState[ex.id] = true;
    });
    setCompletedExercises((prev) => ({ ...prev, ...nextState }));
    setFeedbackMessage(
      'Todos os exercícios deste nível foram marcados como concluídos.'
    );
  };

  const handleOpenVideoDemo = (exercise: ExerciseItem) => {
    setVideoModalExercise(exercise);
    setVideoVariant(1);
    setActiveStepIndex(0);
    setIsPlayingVideo(true);
  };

  const handleGenerateVideoVariation = () => {
    setVideoVariant((prev) => (prev % 3) + 1);
    setActiveStepIndex(0);
    setIsPlayingVideo(true);
  };

  const handleCompleteWorkout = () => {
    if (workoutClaimedToday) return;
    if (!allDone) {
      setFeedbackMessage(
        `Marque todos os ${plan.exercises.length} exercícios antes de concluir o treino.`
      );
      return;
    }
    const earned = onEarnMavicoins(15);
    if (earned) {
      setWorkoutClaimedToday(true);
      setFeedbackMessage(
        'Treino concluído! +15 Mavicoins adicionados ao seu saldo.'
      );
    }
  };

  return (
    <section className="max-w-6xl mx-auto mb-10 bg-white rounded-2xl p-6 border border-slate-200 space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-2xl font-bold flex items-center gap-2 text-slate-900">
              <Dumbbell className="w-6 h-6 text-emerald-600" />
              Guia de Treinos Personalizado
            </h2>
            <span className="text-xs font-bold bg-emerald-600/15 text-emerald-700 border border-emerald-500/30 px-2.5 py-0.5 rounded-full">
              {plan.levelLabel}
            </span>
          </div>
          <p className="text-xs text-slate-600 mt-1">{plan.focusSummary}</p>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: 'iniciante', label: 'Iniciante' },
              { id: 'intermediario', label: 'Intermediário' },
              { id: 'avancado', label: 'Avançado' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectLevel(item.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                selectedLevel === item.id
                  ? 'bg-emerald-600 text-slate-950 shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700 bg-slate-50 px-4 py-2.5 rounded-xl border border-slate-200">
        <span className="flex items-center gap-1.5 font-medium">
          <Flame className="w-4 h-4 text-emerald-600" />
          Duração estimada: ~{plan.estimatedMinutes} min
        </span>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleMarkAllExercises}
            className="text-emerald-700 hover:text-emerald-800 font-bold underline cursor-pointer"
          >
            Marcar todos
          </button>
          <span className="font-bold text-slate-900">
            Progresso: {doneCount}/{plan.exercises.length} exercícios
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {plan.exercises.map((exercise) => {
          const isChecked = !!completedExercises[exercise.id];
          return (
            <div
              key={exercise.id}
              className={`p-4 rounded-xl border transition flex flex-col justify-between gap-3 ${
                isChecked
                  ? 'bg-emerald-50/80 border-emerald-400'
                  : 'bg-slate-50/70 border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-sm text-slate-900">
                    {exercise.name}
                  </p>
                  <p className="text-xs font-semibold text-emerald-700 mt-0.5">
                    {exercise.setsAndReps}
                  </p>
                  <p className="text-xs text-slate-600 mt-1">{exercise.notes}</p>
                </div>

                <button
                  type="button"
                  onClick={() => toggleExercise(exercise.id)}
                  title={
                    isChecked
                      ? 'Desmarcar exercício'
                      : 'Marcar exercício como feito'
                  }
                  className="p-1 rounded-full cursor-pointer shrink-0"
                >
                  <CheckCircle2
                    className={`w-6 h-6 transition ${
                      isChecked
                        ? 'text-emerald-600'
                        : 'text-slate-300 hover:text-slate-400'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/80">
                <button
                  type="button"
                  onClick={() => handleOpenVideoDemo(exercise)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 bg-white hover:bg-emerald-50 border border-slate-300 hover:border-emerald-500 px-3 py-1.5 rounded-lg transition cursor-pointer"
                >
                  <Video className="w-3.5 h-3.5 text-emerald-600" />
                  Gerar / Ver Vídeo com IA
                </button>

                <button
                  type="button"
                  onClick={() => toggleExercise(exercise.id)}
                  className="text-xs font-bold text-slate-700 hover:text-slate-950 px-2 py-1 cursor-pointer"
                >
                  {isChecked ? 'Feito ✓' : 'Marcar feito'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {feedbackMessage && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-300 px-4 py-2.5 text-xs font-semibold text-emerald-900">
          {feedbackMessage}
        </div>
      )}

      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-200">
        <p className="text-xs text-slate-600 flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-emerald-600" />
          {userProfile.weeklyFrequency
            ? `Baseado na sua frequência: "${userProfile.weeklyFrequency}"`
            : 'Complete seu cadastro para ajustar automaticamente ao seu ritmo semanal.'}
        </p>

        <button
          type="button"
          onClick={handleCompleteWorkout}
          disabled={workoutClaimedToday}
          className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition ${
            workoutClaimedToday
              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300 cursor-default'
              : allDone
                ? 'bg-emerald-600 hover:bg-emerald-700 text-slate-950 shadow cursor-pointer'
                : 'bg-slate-200 text-slate-700 hover:bg-slate-300 cursor-pointer'
          }`}
        >
          {workoutClaimedToday
            ? 'Treino Concluído Hoje (+15 MV Resgatados)'
            : allDone
              ? 'Concluir Treino e Resgatar +15 MV'
              : `Concluir Treino (${doneCount}/${plan.exercises.length} feitos)`}
        </button>
      </div>

      {videoModalExercise && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setVideoModalExercise(null);
          }}
        >
          <div className="bg-[#0d1527] border border-slate-800 text-white w-full max-w-xl rounded-2xl p-6 relative shadow-2xl space-y-4">
            <button
              type="button"
              onClick={() => setVideoModalExercise(null)}
              aria-label="Fechar demonstração"
              className="absolute top-4 right-4 text-slate-300 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                Mavitai IA Motion 3D • Variação #{videoVariant}
              </span>
              <h3 className="text-xl font-bold mt-0.5">
                {videoModalExercise.name}
              </h3>
              <p className="text-xs text-slate-300">
                {videoModalExercise.setsAndReps}
              </p>
            </div>

            <MotionVideoStage3D
              motionType={videoModalExercise.motionType}
              isPlaying={isPlayingVideo}
              variant={videoVariant}
              stepLabel={`Etapa ${activeStepIndex + 1} de ${videoModalExercise.videoSteps.length}`}
            />

            <div className="rounded-xl bg-black/40 border border-white/10 p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                <Play className="w-3.5 h-3.5 fill-current" />
                {isPlayingVideo
                  ? 'Reproduzindo animação 3D guiada'
                  : 'Animação 3D pausada'}
              </div>
              <p className="text-sm font-bold text-white leading-relaxed">
                {videoModalExercise.videoSteps[activeStepIndex]}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs pt-1">
                <div className="rounded-lg bg-white/5 p-2.5 border border-white/10">
                  <span className="font-bold text-amber-300 block mb-0.5">
                    Evite este erro:
                  </span>
                  <span className="text-slate-200">
                    {videoModalExercise.commonMistake}
                  </span>
                </div>
                <div className="rounded-lg bg-white/5 p-2.5 border border-white/10">
                  <span className="font-bold text-emerald-300 block mb-0.5">
                    Respiração:
                  </span>
                  <span className="text-slate-200">
                    {videoModalExercise.breathingTip}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPlayingVideo((prev) => !prev)}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-white transition cursor-pointer"
                >
                  {isPlayingVideo ? 'Pausar' : 'Continuar'}
                </button>
                <button
                  type="button"
                  onClick={handleGenerateVideoVariation}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-slate-950 transition cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Gerar Nova Variação
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  toggleExercise(videoModalExercise.id);
                  setVideoModalExercise(null);
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-white text-slate-950 hover:bg-slate-200 transition cursor-pointer"
              >
                Marcar Exercício Feito
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}