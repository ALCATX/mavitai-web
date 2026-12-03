'use client';

import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  Building2,
  Lock,
  Megaphone,
  Plus,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';

type BusinessSegment =
  | 'Ginásio / Estúdio'
  | 'Personal Trainer'
  | 'Nutrição & Saúde'
  | 'Marca Parceira';

interface BusinessProfile {
  businessName: string;
  segment: BusinessSegment;
  city: string;
  contact: string;
}

interface BusinessCampaign {
  id: string;
  title: string;
  goal: string;
  rewardMv: number;
  active: boolean;
  participants: number;
  createdAt: string;
}

interface BusinessAreaState {
  profile: BusinessProfile;
  campaigns: BusinessCampaign[];
}

interface BusinessAreaCardProps {
  userName: string;
  isAuthenticated?: boolean;
  onRequireAuth?: () => void;
  onEarnMavicoins?: (amount: number) => boolean;
  externalOpen?: boolean;
  onExternalOpenChange?: (open: boolean) => void;
}

const BUSINESS_STORAGE_KEY = 'mavitai_business_area_v1';

function createInitialState(userName: string): BusinessAreaState {
  const cleanName = userName.trim();
  return {
    profile: {
      businessName: cleanName ? `Espaço ${cleanName}` : 'Meu Espaço Fitness',
      segment: 'Ginásio / Estúdio',
      city: '',
      contact: '',
    },
    campaigns: [],
  };
}

export default function BusinessAreaCard({
  userName,
  isAuthenticated = true,
  onRequireAuth,
  onEarnMavicoins,
  externalOpen,
  onExternalOpenChange,
}: BusinessAreaCardProps) {
  const [internalOpen, setInternalOpen] = useState<boolean>(false);
  const isOpen = externalOpen !== undefined ? externalOpen : internalOpen;

  const setIsOpen = (next: boolean) => {
    if (onExternalOpenChange) {
      onExternalOpenChange(next);
    } else {
      setInternalOpen(next);
    }
  };

  const [state, setState] = useState<BusinessAreaState>(() =>
    createInitialState(userName)
  );
  const [hydrated, setHydrated] = useState<boolean>(false);

  const [campaignTitle, setCampaignTitle] = useState<string>('');
  const [campaignGoal, setCampaignGoal] = useState<string>('');
  const [campaignReward, setCampaignReward] = useState<number>(25);
  const [feedback, setFeedback] = useState<string | null>(null);

  const ensureAuth = (actionLabel: string): boolean => {
    if (isAuthenticated) return true;
    setFeedback(`Faça login para ${actionLabel}.`);
    onRequireAuth?.();
    return false;
  };

  useEffect(() => {
    try {
      const raw = localStorage.getItem(BUSINESS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<BusinessAreaState>;
        const fallback = createInitialState(userName);
        setState({
          profile: {
            businessName:
              typeof parsed.profile?.businessName === 'string'
                ? parsed.profile.businessName
                : fallback.profile.businessName,
            segment:
              parsed.profile?.segment &&
              [
                'Ginásio / Estúdio',
                'Personal Trainer',
                'Nutrição & Saúde',
                'Marca Parceira',
              ].includes(parsed.profile.segment)
                ? parsed.profile.segment
                : 'Ginásio / Estúdio',
            city:
              typeof parsed.profile?.city === 'string'
                ? parsed.profile.city
                : '',
            contact:
              typeof parsed.profile?.contact === 'string'
                ? parsed.profile.contact
                : '',
          },
          campaigns: Array.isArray(parsed.campaigns) ? parsed.campaigns : [],
        });
      }
    } catch {}
    setHydrated(true);
  }, [userName]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(BUSINESS_STORAGE_KEY, JSON.stringify(state));
    } catch {}
  }, [hydrated, state]);

  const handleProfileChange = <K extends keyof BusinessProfile>(
    field: K,
    value: BusinessProfile[K]
  ) => {
    if (!ensureAuth('editar dados da Área Business')) return;
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        [field]: value,
      },
    }));
  };

  const handleCreateCampaign = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ensureAuth('criar ações na Área Business')) return;

    const title = campaignTitle.trim();
    const goal = campaignGoal.trim();
    const reward = Number.isFinite(campaignReward)
      ? Math.max(5, Math.min(500, Math.round(campaignReward)))
      : 25;

    if (!title) {
      setFeedback('Informe o título da ação ou desafio parceiro.');
      return;
    }

    const newCampaign: BusinessCampaign = {
      id: `biz-${Date.now()}`,
      title,
      goal: goal || 'Participação aberta aos membros da comunidade.',
      rewardMv: reward,
      active: true,
      participants: 0,
      createdAt: new Date().toLocaleDateString('pt-BR'),
    };

    setState((prev) => ({
      ...prev,
      campaigns: [newCampaign, ...prev.campaigns],
    }));

    setCampaignTitle('');
    setCampaignGoal('');
    setCampaignReward(25);
    setFeedback(`Ação "${title}" criada na Área Business.`);
  };

  const handleToggleCampaignStatus = (campaignId: string) => {
    if (!ensureAuth('alterar status de campanhas')) return;
    setState((prev) => ({
      ...prev,
      campaigns: prev.campaigns.map((item) =>
        item.id === campaignId ? { ...item, active: !item.active } : item
      ),
    }));
  };

  const handleSimulateCheckin = (campaign: BusinessCampaign) => {
    if (!ensureAuth('registrar check-in')) return;
    setState((prev) => ({
      ...prev,
      campaigns: prev.campaigns.map((item) =>
        item.id === campaign.id
          ? { ...item, participants: item.participants + 1 }
          : item
      ),
    }));

    if (onEarnMavicoins) {
      const credited = onEarnMavicoins(campaign.rewardMv);
      setFeedback(
        credited
          ? `Check-in registado em "${campaign.title}" (+${campaign.rewardMv} MV).`
          : `Check-in registado em "${campaign.title}".`
      );
    } else {
      setFeedback(`Check-in registado em "${campaign.title}".`);
    }
  };

  const handleDeleteCampaign = (campaignId: string) => {
    if (!ensureAuth('remover ações')) return;
    setState((prev) => ({
      ...prev,
      campaigns: prev.campaigns.filter((item) => item.id !== campaignId),
    }));
  };

  const activeCampaignsCount = state.campaigns.filter((c) => c.active).length;
  const totalParticipants = state.campaigns.reduce(
    (sum, c) => sum + c.participants,
    0
  );
  const totalPoolMv = state.campaigns.reduce((sum, c) => sum + c.rewardMv, 0);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setFeedback(null);
          setIsOpen(true);
        }}
        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold border border-slate-700 transition cursor-pointer shadow-2xs"
      >
        <Briefcase className="w-4 h-4 text-emerald-400" />
        <span>Área Business</span>
        {activeCampaignsCount > 0 && (
          <span className="bg-emerald-500 text-slate-950 text-[10px] font-black px-1.5 py-0.5 rounded-full">
            {activeCampaignsCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-white rounded-2xl p-6 border border-slate-200 space-y-6 shadow-xl my-auto text-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-2xl font-bold flex items-center gap-2 text-slate-900">
                  <Briefcase className="w-6 h-6 text-emerald-600" />
                  Área Business Mavitai
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  Gerencie o perfil do seu espaço ou serviço e lance desafios e campanhas para a comunidade.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-bold bg-slate-900 text-white px-3 py-1 rounded-full">
                  <Building2 className="w-3.5 h-3.5 text-emerald-400" />
                  {state.profile.segment}
                </span>

                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label="Fechar Área Business"
                  className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {!isAuthenticated && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950">
                <span className="inline-flex items-center gap-2 font-semibold">
                  <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                  Faça login na sua conta para gerenciar dados ou criar campanhas.
                </span>
                {onRequireAuth && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      onRequireAuth();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-bold hover:bg-slate-800 transition cursor-pointer"
                  >
                    Fazer login
                  </button>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                <p className="text-xs text-slate-500 font-semibold">
                  Campanhas Ativas
                </p>
                <p className="text-2xl font-black text-slate-900 mt-1">
                  {activeCampaignsCount}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                <p className="text-xs text-slate-500 font-semibold">
                  Check-ins / Participações
                </p>
                <p className="text-2xl font-black text-slate-900 mt-1">
                  {totalParticipants}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                <p className="text-xs text-slate-500 font-semibold">
                  Prémios Configurados
                </p>
                <p className="text-2xl font-black text-emerald-700 mt-1">
                  +{totalPoolMv} MV
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-emerald-600" />
                Dados do Negócio ou Profissional
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  type="text"
                  value={state.profile.businessName}
                  onChange={(e) =>
                    handleProfileChange('businessName', e.target.value)
                  }
                  placeholder="Nome do ginásio, estúdio ou marca"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
                />

                <select
                  value={state.profile.segment}
                  onChange={(e) =>
                    handleProfileChange(
                      'segment',
                      e.target.value as BusinessSegment
                    )
                  }
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-500"
                >
                  <option value="Ginásio / Estúdio">Ginásio / Estúdio</option>
                  <option value="Personal Trainer">Personal Trainer</option>
                  <option value="Nutrição & Saúde">Nutrição & Saúde</option>
                  <option value="Marca Parceira">Marca Parceira</option>
                </select>

                <input
                  type="text"
                  value={state.profile.city}
                  onChange={(e) => handleProfileChange('city', e.target.value)}
                  placeholder="Cidade / Bairro / Unidade"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
                />

                <input
                  type="text"
                  value={state.profile.contact}
                  onChange={(e) =>
                    handleProfileChange('contact', e.target.value)
                  }
                  placeholder="Instagram, WhatsApp ou site"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <form
              onSubmit={handleCreateCampaign}
              className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 space-y-3"
            >
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Megaphone className="w-4 h-4 text-emerald-600" />
                Nova Ação ou Desafio da Comunidade
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={campaignTitle}
                  onChange={(e) => setCampaignTitle(e.target.value)}
                  placeholder="Ex.: Aulão de sábado ou Desafio 15 dias"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
                />

                <input
                  type="text"
                  value={campaignGoal}
                  onChange={(e) => setCampaignGoal(e.target.value)}
                  placeholder="Objetivo ou regra de participação"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
                />

                <div className="flex items-center gap-2">
                  <label className="text-xs font-semibold text-slate-700 whitespace-nowrap">
                    Prémio (MV):
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={500}
                    value={campaignReward}
                    onChange={(e) => setCampaignReward(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {feedback && (
                <p className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                  {feedback}
                </p>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-slate-950 font-extrabold text-xs px-4 py-2.5 rounded-xl transition cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Publicar Ação</span>
                </button>
              </div>
            </form>

            {state.campaigns.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 p-8 text-center text-xs text-slate-600">
                Nenhuma ação criada na Área Business ainda. Crie um desafio ou evento acima para começar.
              </div>
            ) : (
              <div className="space-y-3">
                {state.campaigns.map((campaign) => (
                  <article
                    key={campaign.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-sm font-bold text-slate-900">
                          {campaign.title}
                        </h4>
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                            campaign.active
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {campaign.active ? 'Ativa' : 'Pausada'}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-700">
                          <Sparkles className="w-3.5 h-3.5" />+
                          {campaign.rewardMv} MV
                        </span>
                      </div>

                      <p className="text-xs text-slate-600">{campaign.goal}</p>

                      <div className="flex items-center gap-3 text-[11px] text-slate-500 pt-0.5">
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                          <Users className="w-3.5 h-3.5 text-emerald-600" />
                          {campaign.participants} participações
                        </span>
                        <span>Criada em {campaign.createdAt}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      {campaign.active && (
                        <button
                          type="button"
                          onClick={() => handleSimulateCheckin(campaign)}
                          className="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-slate-950 transition cursor-pointer"
                        >
                          Registrar Check-in
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleToggleCampaignStatus(campaign.id)}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
                      >
                        {campaign.active ? 'Pausar' : 'Ativar'}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteCampaign(campaign.id)}
                        title="Remover ação"
                        className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}