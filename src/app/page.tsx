'use client';

import React, { useEffect, useState } from 'react';
import { PlanType } from '@/types/plans';
import MavicoinsModal from '@/components/MavicoinsModal';
import ScannerMaviModal from '@/components/ScannerMaviModal';
import ShortsFeed from '@/components/ShortsFeed';
import AuthModal, { RegisteredProfileData } from '@/components/AuthModal';
import CorridaCard from '@/components/CorridaCard';
import MaviFloatingChat from '@/components/MaviFloatingChat';
import WorkoutGuideCard from '@/components/WorkoutGuideCard';
import SocialFeedCard from '@/components/SocialFeedCard';
import DailyChallengesCard from '@/components/DailyChallengesCard';
import BusinessAreaCard from '@/components/BusinessAreaCard';
import UserMenuModal, { ExtendedUserProfile } from '@/components/UserMenuModal';
import {
  formatGuestRemaining,
  MAVICOINS_GUEST_NOTICE,
  useGuestTrial,
} from '@/hooks/useGuestTrial';

const DAILY_CHALLENGES = [
  { id: 'checkin', label: 'Check-in diário', reward: 10 },
  { id: 'photo', label: 'Postar foto de treino', reward: 25 },
];

const SESSION_STORAGE_KEY = 'mavitai_user_session';
const PLAN_STORAGE_KEY = 'mavitai_user_plan';
const CHALLENGES_STORAGE_KEY = 'mavitai_daily_challenges';
const SCANNER_STORAGE_KEY = 'mavitai_scanner_usage';

export default function Dashboard() {
  const [userPlan, setUserPlan] = useState<PlanType>('FREE');
  const [mavicoins, setMavicoins] = useState<number>(0);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [isScannerOpen, setIsScannerOpen] = useState<boolean>(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [isBusinessOpen, setIsBusinessOpen] = useState<boolean>(false);
  const [authNotice, setAuthNotice] = useState<string | undefined>(undefined);
  const [userName, setUserName] = useState<string>('');
  const [userWeight, setUserWeight] = useState<number>(70);
  const [userProfile, setUserProfile] = useState<ExtendedUserProfile>({});
  const [showUpsellBanner, setShowUpsellBanner] = useState<boolean>(false);
  const [claimedChallenges, setClaimedChallenges] = useState<
    Record<string, boolean>
  >({});
  const [dailyScansUsed, setDailyScansUsed] = useState<number>(0);
  const [hasHydratedStorage, setHasHydratedStorage] = useState<boolean>(false);

  const isAuthenticated = userName.trim().length > 0;
  const { remainingSeconds, isTrialExpired } = useGuestTrial(isAuthenticated);
  const authBlocking = !isAuthenticated && isTrialExpired;

  const getTodayKey = () => new Date().toISOString().slice(0, 10);

  useEffect(() => {
    const today = getTodayKey();

    try {
      const savedSession = localStorage.getItem(SESSION_STORAGE_KEY);
      if (savedSession) {
        const parsedSession = JSON.parse(savedSession);
        if (
          typeof parsedSession.userName === 'string' &&
          parsedSession.userName.trim()
        ) {
          setUserName(parsedSession.userName);
        }
        if (
          typeof parsedSession.userWeight === 'number' &&
          parsedSession.userWeight > 0
        ) {
          setUserWeight(parsedSession.userWeight);
        }
        if (
          typeof parsedSession.mavicoins === 'number' &&
          parsedSession.mavicoins >= 0
        ) {
          setMavicoins(parsedSession.mavicoins);
        }
        if (
          parsedSession.userProfile &&
          typeof parsedSession.userProfile === 'object'
        ) {
          setUserProfile(parsedSession.userProfile as ExtendedUserProfile);
        }
      }
    } catch {}

    try {
      const savedPlan = localStorage.getItem(PLAN_STORAGE_KEY);
      if (
        savedPlan === 'FREE' ||
        savedPlan === 'BASIC' ||
        savedPlan === 'DIAMOND'
      ) {
        setUserPlan(savedPlan);
      }
    } catch {}

    try {
      const savedChallenges = localStorage.getItem(CHALLENGES_STORAGE_KEY);
      if (savedChallenges) {
        const parsedChallenges = JSON.parse(savedChallenges);
        if (parsedChallenges.date === today && parsedChallenges.claimed) {
          setClaimedChallenges(parsedChallenges.claimed);
        } else {
          localStorage.setItem(
            CHALLENGES_STORAGE_KEY,
            JSON.stringify({ date: today, claimed: {} })
          );
          setClaimedChallenges({});
        }
      }
    } catch {}

    try {
      const savedScanner = localStorage.getItem(SCANNER_STORAGE_KEY);
      if (savedScanner) {
        const parsedScanner = JSON.parse(savedScanner);
        if (
          parsedScanner.date === today &&
          typeof parsedScanner.count === 'number'
        ) {
          setDailyScansUsed(parsedScanner.count);
        } else {
          localStorage.setItem(
            SCANNER_STORAGE_KEY,
            JSON.stringify({ date: today, count: 0 })
          );
          setDailyScansUsed(0);
        }
      }
    } catch {}

    setHasHydratedStorage(true);
  }, []);

  useEffect(() => {
    if (!hasHydratedStorage) return;
    try {
      localStorage.setItem(
        SESSION_STORAGE_KEY,
        JSON.stringify({
          userName,
          userWeight,
          mavicoins,
          userProfile,
        })
      );
    } catch {}
  }, [hasHydratedStorage, userName, userWeight, mavicoins, userProfile]);

  useEffect(() => {
    if (!hasHydratedStorage) return;
    try {
      localStorage.setItem(PLAN_STORAGE_KEY, userPlan);
    } catch {}
  }, [hasHydratedStorage, userPlan]);

  useEffect(() => {
    if (!hasHydratedStorage) return;
    try {
      localStorage.setItem(
        CHALLENGES_STORAGE_KEY,
        JSON.stringify({
          date: getTodayKey(),
          claimed: claimedChallenges,
        })
      );
    } catch {}
  }, [hasHydratedStorage, claimedChallenges]);

  const dailyScanLimit =
    userPlan === 'DIAMOND' ? Infinity : userPlan === 'FREE' ? 1 : 3;
  const remainingScans =
    userPlan === 'DIAMOND'
      ? Infinity
      : Math.max(0, dailyScanLimit - dailyScansUsed);

  const openAuthForAction = (customNotice?: string) => {
    setAuthNotice(
      customNotice || 'Faça login ou crie uma conta para acessar este recurso.'
    );
    setIsAuthModalOpen(true);
  };

  const handleAccessMaviScanner = () => {
    if (!isAuthenticated) {
      openAuthForAction(
        'Faça login ou crie uma conta para usar o Scanner IA Maví.'
      );
      return;
    }

    const today = getTodayKey();
    let currentCount = dailyScansUsed;

    try {
      const saved = localStorage.getItem(SCANNER_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        currentCount = parsed.date === today ? parsed.count : 0;
      }
    } catch {}

    if (userPlan !== 'DIAMOND' && currentCount >= dailyScanLimit) {
      setDailyScansUsed(currentCount);
      setShowUpsellBanner(true);
      return;
    }

    const nextCount = currentCount + 1;
    setDailyScansUsed(nextCount);
    try {
      localStorage.setItem(
        SCANNER_STORAGE_KEY,
        JSON.stringify({ date: today, count: nextCount })
      );
    } catch {}

    setShowUpsellBanner(false);
    setIsScannerOpen(true);
  };

  useEffect(() => {
    if (!authBlocking) return;
    setAuthNotice(
      'O tempo de visitante acabou. Entre ou crie uma conta para continuar.'
    );
    setIsAuthModalOpen(true);
  }, [authBlocking]);

  const requestMavicoins = (amount: number) => {
    if (!isAuthenticated) {
      setAuthNotice(MAVICOINS_GUEST_NOTICE);
      setIsAuthModalOpen(true);
      return false;
    }
    setMavicoins((prev) => prev + amount);
    return true;
  };

  const claimDailyChallenge = (id: string, amount: number) => {
    if (!isAuthenticated) {
      openAuthForAction('Faça login para resgatar desafios e MV.');
      return;
    }
    if (claimedChallenges[id]) return;
    if (!requestMavicoins(amount)) return;
    setClaimedChallenges((prev) => ({ ...prev, [id]: true }));
  };

  const dismissAuth = () => {
    if (authBlocking) return;
    setIsAuthModalOpen(false);
    setAuthNotice(undefined);
  };

  const handleLoginSuccess = (
    name: string,
    bonusMavicoins: number = 0,
    weightKg?: number,
    profileData?: RegisteredProfileData
  ) => {
    setUserName(name);
    if (bonusMavicoins > 0) {
      setMavicoins((prev) => prev + bonusMavicoins);
    }
    if (weightKg && weightKg > 0) {
      setUserWeight(weightKg);
    }
    if (profileData) {
      setUserProfile((prev) => ({
        ...prev,
        ...profileData,
        birthDate: prev.birthDate || profileData.birthDate,
      }));
    }
    setIsAuthModalOpen(false);
    setAuthNotice(undefined);
  };

  const handleUpdateProfile = (
    nextName: string,
    nextProfile: ExtendedUserProfile,
    _nameChanged: boolean
  ) => {
    setUserName(nextName);
    setUserProfile((prev) => ({
      ...prev,
      ...nextProfile,
      birthDate: prev.birthDate || nextProfile.birthDate,
    }));
  };

  const handleResetTestData = () => {
    try {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      localStorage.removeItem(PLAN_STORAGE_KEY);
      localStorage.removeItem(CHALLENGES_STORAGE_KEY);
      localStorage.removeItem(SCANNER_STORAGE_KEY);
      localStorage.removeItem('mavitai_mavi_chat_history');
    } catch {}
    setUserName('');
    setUserWeight(70);
    setUserProfile({});
    setMavicoins(0);
    setUserPlan('FREE');
    setClaimedChallenges({});
    setDailyScansUsed(0);
    setShowUpsellBanner(false);
  };

  return (
    <main>
      <div className="min-h-screen bg-slate-50 text-slate-900 p-6 pb-24">
        {!isAuthenticated && (
          <div className="max-w-6xl mx-auto mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-950">
            <span className="font-semibold">
              Modo visitante: uso temporário disponível apenas no Guia de Treinos e Monitor de Atividades.
            </span>
            <span className="font-mono font-bold tabular-nums text-emerald-800">
              {formatGuestRemaining(remainingSeconds)}
            </span>
          </div>
        )}

        {/* HEADER */}
        <header className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between items-center pb-6 border-b border-slate-800 gap-4">
          <div>
            <div className="flex items-center">
              <img
                src="/logo.png"
                alt="Mavitai"
                className="h-13 w-auto object-contain"
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap justify-center">
            <UserMenuModal
              userName={userName}
              userProfile={userProfile}
              isAuthenticated={isAuthenticated}
              onRequireAuth={() => openAuthForAction()}
              onUpdateProfile={handleUpdateProfile}
              onOpenBusinessArea={() => setIsBusinessOpen(true)}
              onLogout={handleResetTestData}
            />

            <BusinessAreaCard
              userName={userName}
              isAuthenticated={isAuthenticated}
              onRequireAuth={() => openAuthForAction()}
              onEarnMavicoins={requestMavicoins}
              externalOpen={isBusinessOpen}
              onExternalOpenChange={setIsBusinessOpen}
            />

            {userName ? (
              <span className="text-xs font-bold text-emerald-700 bg-emerald-600/10 border border-emerald-500/30 px-3 py-2 rounded-xl">
                Olá, {userName}!
              </span>
            ) : (
              <button
                type="button"
                onClick={() => openAuthForAction()}
                className="text-xs font-bold text-slate-800 hover:text-slate-900 bg-white hover:bg-slate-200 border border-slate-200 px-4 py-2.5 rounded-xl transition cursor-pointer"
              >
                Entrar / Criar Conta
              </button>
            )}

            <div className="flex items-center gap-3 bg-white px-4 py-2 rounded-xl border border-slate-200">
              <div className="flex items-center gap-2">
                <span className="text-2xl">🪙</span>
                <div>
                  <p className="text-xs text-slate-600 font-semibold">
                    Seus Mavicoins
                  </p>
                  <p className="text-lg font-bold text-emerald-600">
                    {mavicoins} MV
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!isAuthenticated) {
                    openAuthForAction(
                      'Faça login para acessar recompensas e MV.'
                    );
                    return;
                  }
                  setIsModalOpen(true);
                }}
                className="bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold text-xs px-3 py-2 rounded-lg transition cursor-pointer"
              >
                Obter Moedas
              </button>
            </div>
          </div>
        </header>

        {/* VISITANTE NÃO LOGADO: APENAS GUIA DE TREINOS E MONITOR DE ATIVIDADES */}
        {!isAuthenticated ? (
          <div className="max-w-6xl mx-auto my-8 space-y-6">
            <WorkoutGuideCard
              onEarnMavicoins={() => {
                openAuthForAction(MAVICOINS_GUEST_NOTICE);
                return false;
              }}
              userProfile={userProfile}
              userWeight={userWeight}
            />
            <CorridaCard
              onEarnMavicoins={() => {
                openAuthForAction(MAVICOINS_GUEST_NOTICE);
                return false;
              }}
              userWeight={userWeight}
            />
          </div>
        ) : (
          <>
            {/* BANNER PLANOS */}
            <section className="max-w-6xl mx-auto my-6 p-4 bg-white rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="text-xs text-slate-600 block">
                  Plano Atual:
                </span>
                <span className="font-bold text-emerald-600">{userPlan}</span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setUserPlan('FREE')}
                  className={`px-3 py-1 text-xs rounded-md cursor-pointer ${
                    userPlan === 'FREE'
                      ? 'bg-emerald-600 text-black font-bold'
                      : 'bg-slate-200'
                  }`}
                >
                  FREE
                </button>
                <button
                  type="button"
                  onClick={() => setUserPlan('BASIC')}
                  className={`px-3 py-1 text-xs rounded-md cursor-pointer ${
                    userPlan === 'BASIC'
                      ? 'bg-emerald-600 text-black font-bold'
                      : 'bg-slate-200'
                  }`}
                >
                  BÁSICO
                </button>
                <button
                  type="button"
                  onClick={() => setUserPlan('DIAMOND')}
                  className={`px-3 py-1 text-xs rounded-md cursor-pointer ${
                    userPlan === 'DIAMOND'
                      ? 'bg-emerald-600 text-black font-bold'
                      : 'bg-slate-200'
                  }`}
                >
                  DIAMANTE
                </button>
              </div>
            </section>

            {/* CARDS PRINCIPAIS */}
            <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
              <div className="md:col-span-2 bg-white rounded-2xl p-6 border border-slate-200 flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-start mb-4 gap-2 flex-wrap">
                    <h2 className="text-2xl font-bold flex items-center gap-2">
                      🤖 IA Maví{' '}
                      <span className="text-xs bg-emerald-600/20 text-emerald-700 px-2.5 py-0.5 rounded-full border border-emerald-500/30">
                        {userPlan === 'DIAMOND'
                          ? 'Ilimitado (Diamante)'
                          : `${remainingScans} de ${dailyScanLimit} restante${
                              remainingScans === 1 ? '' : 's'
                            } hoje`}
                      </span>
                    </h2>
                  </div>
                  <p className="text-slate-700 text-sm mb-4">
                    Tire uma foto do seu prato e a Inteligência Artificial Maví calcula
                    instantaneamente as calorias e macronutrientes.{' '}
                    <span className="text-xs text-slate-500">
                      (1x grátis/dia no Free • 3x/dia no Básico • Ilimitado no Diamante)
                    </span>
                  </p>

                  {showUpsellBanner &&
                    userPlan !== 'DIAMOND' &&
                    remainingScans === 0 && (
                      <div className="mb-4 p-4 bg-emerald-600/10 border border-emerald-500/40 rounded-xl">
                        <p className="text-emerald-800 font-bold text-sm">
                          🔒 Você atingiu o limite diário do plano{' '}
                          {userPlan === 'FREE'
                            ? 'Free (1/dia)'
                            : 'Básico (3/dia)'}
                          !
                        </p>
                        <p className="text-xs text-slate-700 mt-1">
                          {userPlan === 'FREE'
                            ? 'Faça upgrade para o Básico (3 escaneamentos/dia) ou Diamante (ilimitado) para continuar hoje.'
                            : 'Faça upgrade para o Plano Diamante para escanear suas refeições sem limites.'}
                        </p>
                        <button
                          type="button"
                          onClick={() => setIsModalOpen(true)}
                          className="mt-3 text-xs bg-emerald-600 text-slate-950 font-bold px-3 py-1.5 rounded-lg cursor-pointer"
                        >
                          Fazer Upgrade de Plano
                        </button>
                      </div>
                    )}
                </div>

                <button
                  type="button"
                  onClick={handleAccessMaviScanner}
                  className="w-full bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-slate-950 font-extrabold py-3 rounded-xl transition shadow-lg cursor-pointer"
                >
                  {userPlan !== 'DIAMOND' && remainingScans === 0
                    ? 'Limite Diário Atingido — Fazer Upgrade'
                    : 'Escanear Prato com Maví'}
                </button>
              </div>

              <div className="bg-white rounded-2xl p-6 border border-slate-200">
                <h3 className="text-lg font-bold mb-4">Desafios Diários</h3>
                <ul className="space-y-3 text-sm">
                  {DAILY_CHALLENGES.map((challenge) => (
                    <li
                      key={challenge.id}
                      className="flex justify-between items-center p-2 bg-slate-900/50 rounded-lg text-white"
                    >
                      <span>{challenge.label}</span>
                      <button
                        type="button"
                        onClick={() =>
                          claimDailyChallenge(challenge.id, challenge.reward)
                        }
                        className="px-3 py-1.5 rounded-lg bg-emerald-950 text-emerald-300 hover:bg-emerald-900 font-bold border border-emerald-500/40 cursor-pointer"
                      >
                        {claimedChallenges[challenge.id]
                          ? 'Resgatado'
                          : `+${challenge.reward} MV`}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <WorkoutGuideCard
              onEarnMavicoins={requestMavicoins}
              userProfile={userProfile}
              userWeight={userWeight}
            />

            {/* MONITOR DE CORRIDA */}
            <CorridaCard
              onEarnMavicoins={requestMavicoins}
              userWeight={userWeight}
            />

            {/* DESAFIOS DIÁRIOS */}
            <DailyChallengesCard
              userName={userName}
              onEarnMavicoins={requestMavicoins}
            />

            {/* FEED SOCIAL E COMUNIDADES */}
            <SocialFeedCard
              userName={userName}
              userAvatar={userProfile.avatarUrl}
              userProfile={userProfile}
              isAuthenticated={isAuthenticated}
              onRequireAuth={() => openAuthForAction()}
              onEarnMavicoins={requestMavicoins}
            />

            {/* SEÇÃO DO SHORTS FEED (VÍDEOS CURTOS) */}
            <section className="max-w-6xl mx-auto border-t border-slate-800 pt-8">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-2xl font-bold flex items-center gap-2">
                    🎬 Mavitai Shorts
                  </h2>
                  <p className="text-xs text-slate-600 mt-1">
                    Assista a vídeos curtos e ganhe MV a cada reprodução
                  </p>
                </div>
              </div>

              <ShortsFeed onEarnMavicoins={requestMavicoins} />
            </section>

            {/* BOTÃO FLUTUANTE E CONVERSA COM A MAVÍ */}
            <MaviFloatingChat
              userName={userName}
              userWeight={userWeight}
              userPlan={userPlan}
              userProfile={userProfile}
              onEarnMavicoins={requestMavicoins}
            />
          </>
        )}

        {/* MODAIS */}
        <MavicoinsModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          userBalance={mavicoins}
          onClaimReward={requestMavicoins}
        />
        <ScannerMaviModal
          isOpen={isScannerOpen}
          onClose={() => setIsScannerOpen(false)}
        />
        <AuthModal
          isOpen={isAuthModalOpen || authBlocking}
          onClose={dismissAuth}
          onLoginSuccess={handleLoginSuccess}
          blocking={authBlocking}
          notice={authNotice}
        />
      </div>
    </main>
  );
}