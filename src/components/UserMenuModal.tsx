'use client';

import React, { useEffect, useState } from 'react';
import {
  AtSign,
  Briefcase,
  Cake,
  Camera,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  MapPin,
  Menu,
  Phone,
  ShieldCheck,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { RegisteredProfileData } from '@/components/AuthModal';

export interface ProfilePrivacySettings {
  showBirthday?: boolean;
  showAddress?: boolean;
  showContact?: boolean;
  showBio?: boolean;
  showRoutine?: boolean;
}

export interface ExtendedUserProfile extends RegisteredProfileData {
  username?: string;
  avatarUrl?: string;
  address?: string;
  contact?: string;
  bio?: string;
  lastNameChangedAt?: number;
  password?: string;
  privacy?: ProfilePrivacySettings;
}

interface UserMenuModalProps {
  userName: string;
  userProfile: ExtendedUserProfile;
  isAuthenticated: boolean;
  onRequireAuth: () => void;
  onUpdateProfile: (
    nextName: string,
    nextProfile: ExtendedUserProfile,
    nameChanged: boolean
  ) => void;
  onOpenBusinessArea?: () => void;
  onLogout: () => void;
}

const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

function formatRemainingTime(ms: number): string {
  const totalHours = Math.max(1, Math.ceil(ms / (1000 * 60 * 60)));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  if (days > 0) {
    return `${days}d ${hours}h`;
  }
  return `${hours}h`;
}

function normalizeUsername(raw: string, fallbackName: string): string {
  const source = raw.trim() || fallbackName.trim() || 'atleta_mavitai';
  const cleaned = source
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9._]/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || 'atleta_mavitai';
}

function formatBirthdayDisplay(isoDate?: string): string | null {
  if (!isoDate) return null;
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const [year, month, day] = parts;
  if (!year || !month || !day) return isoDate;
  return `${day}/${month}/${year}`;
}

export default function UserMenuModal({
  userName,
  userProfile,
  isAuthenticated,
  onRequireAuth,
  onUpdateProfile,
  onOpenBusinessArea,
  onLogout,
}: UserMenuModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'profile' | 'privacy' | 'security'>(
    'profile'
  );

  const [nameInput, setNameInput] = useState(userName);
  const [usernameInput, setUsernameInput] = useState(
    userProfile.username || normalizeUsername('', userName)
  );
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(
    userProfile.avatarUrl
  );
  const [address, setAddress] = useState(userProfile.address || '');
  const [contact, setContact] = useState(userProfile.contact || '');
  const [bio, setBio] = useState(userProfile.bio || '');
  const [dietType, setDietType] = useState(userProfile.dietType || 'Flexível');
  const [weeklyFrequency, setWeeklyFrequency] = useState(
    userProfile.weeklyFrequency || '3 a 4x por semana'
  );

  // Privacidade
  const [privacy, setPrivacy] = useState<ProfilePrivacySettings>({
    showBirthday: userProfile.privacy?.showBirthday ?? true,
    showAddress: userProfile.privacy?.showAddress ?? false,
    showContact: userProfile.privacy?.showContact ?? false,
    showBio: userProfile.privacy?.showBio ?? true,
    showRoutine: userProfile.privacy?.showRoutine ?? true,
  });

  // Troca de senha
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    setNameInput(userName);
    setUsernameInput(userProfile.username || normalizeUsername('', userName));
    setAvatarUrl(userProfile.avatarUrl);
    setAddress(userProfile.address || '');
    setContact(userProfile.contact || '');
    setBio(userProfile.bio || '');
    setDietType(userProfile.dietType || 'Flexível');
    setWeeklyFrequency(userProfile.weeklyFrequency || '3 a 4x por semana');
    setPrivacy({
      showBirthday: userProfile.privacy?.showBirthday ?? true,
      showAddress: userProfile.privacy?.showAddress ?? false,
      showContact: userProfile.privacy?.showContact ?? false,
      showBio: userProfile.privacy?.showBio ?? true,
      showRoutine: userProfile.privacy?.showRoutine ?? true,
    });
  }, [userName, userProfile]);

  const now = Date.now();
  const lastChanged = userProfile.lastNameChangedAt || 0;
  const elapsedSinceNameChange =
    lastChanged > 0 ? now - lastChanged : THREE_DAYS_MS;
  const isNameLocked =
    isAuthenticated &&
    Boolean(userName.trim()) &&
    elapsedSinceNameChange < THREE_DAYS_MS;
  const remainingNameLockMs = Math.max(
    0,
    THREE_DAYS_MS - elapsedSinceNameChange
  );

  const handleOpenMenu = () => {
    setFeedback(null);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setIsOpen(true);
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFeedback({
        type: 'error',
        text: 'Selecione uma imagem válida (JPG, PNG ou WEBP).',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatarUrl(reader.result);
        setFeedback(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      setIsOpen(false);
      onRequireAuth();
      return;
    }

    const trimmedName = nameInput.trim() || userName.trim() || 'Atleta Mavitai';
    const currentTrimmed = userName.trim();
    const wantsNameChange = trimmedName !== currentTrimmed;

    if (wantsNameChange && isNameLocked) {
      setFeedback({
        type: 'error',
        text: `Você só poderá alterar o nome novamente em ${formatRemainingTime(remainingNameLockMs)}.`,
      });
      return;
    }

    const cleanUsername = normalizeUsername(usernameInput, trimmedName);

    const updatedProfile: ExtendedUserProfile = {
      ...userProfile,
      // Data de nascimento permanece imutável
      birthDate: userProfile.birthDate,
      username: cleanUsername,
      avatarUrl,
      address: address.trim(),
      contact: contact.trim(),
      bio: bio.trim(),
      dietType,
      weeklyFrequency,
      privacy,
      lastNameChangedAt: wantsNameChange
        ? Date.now()
        : userProfile.lastNameChangedAt,
    };

    setUsernameInput(cleanUsername);
    onUpdateProfile(trimmedName, updatedProfile, wantsNameChange);
    setFeedback({
      type: 'success',
      text: wantsNameChange
        ? 'Perfil atualizado! O nome ficará bloqueado para nova troca por 3 dias.'
        : 'Informações do perfil salvas com sucesso.',
    });
  };

  const handleSavePrivacy = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      setIsOpen(false);
      onRequireAuth();
      return;
    }

    const updatedProfile: ExtendedUserProfile = {
      ...userProfile,
      birthDate: userProfile.birthDate,
      privacy,
    };
    onUpdateProfile(userName, updatedProfile, false);
    setFeedback({
      type: 'success',
      text: 'Preferências de privacidade atualizadas.',
    });
  };

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      setIsOpen(false);
      onRequireAuth();
      return;
    }

    const storedPassword = userProfile.password || '';
    if (storedPassword && currentPassword !== storedPassword) {
      setFeedback({
        type: 'error',
        text: 'A senha atual informada está incorreta.',
      });
      return;
    }

    if (newPassword.length < 6) {
      setFeedback({
        type: 'error',
        text: 'A nova senha deve ter pelo menos 6 caracteres.',
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setFeedback({
        type: 'error',
        text: 'A confirmação da nova senha não confere.',
      });
      return;
    }

    const updatedProfile: ExtendedUserProfile = {
      ...userProfile,
      birthDate: userProfile.birthDate,
      password: newPassword,
    };
    onUpdateProfile(userName, updatedProfile, false);

    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setFeedback({
      type: 'success',
      text: 'Senha atualizada com sucesso.',
    });
  };

  const displayLabel = isAuthenticated
    ? userName.trim() || 'Atleta Mavitai'
    : 'Menu';
  const activeUsername = normalizeUsername(
    usernameInput || userProfile.username || '',
    displayLabel
  );
  const formattedBirth = formatBirthdayDisplay(userProfile.birthDate);

  return (
    <>
      <button
        type="button"
        onClick={handleOpenMenu}
        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-900 text-xs font-extrabold border border-slate-200 transition cursor-pointer shadow-2xs"
      >
        {isAuthenticated && avatarUrl ? (
          <img
            src={avatarUrl}
            alt={displayLabel}
            className="w-6 h-6 rounded-full object-cover border border-emerald-500/40"
          />
        ) : (
          <span className="w-6 h-6 rounded-full bg-emerald-600/15 text-emerald-800 font-black text-[10px] flex items-center justify-center">
            {isAuthenticated ? (
              displayLabel.slice(0, 2).toUpperCase()
            ) : (
              <Menu className="w-3.5 h-3.5" />
            )}
          </span>
        )}
        <Menu className="w-4 h-4 text-slate-700" />
        <span>Menu</span>
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-2xl p-6 border border-slate-200 space-y-5 shadow-xl my-auto text-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3">
                {isAuthenticated && avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={displayLabel}
                    className="w-12 h-12 rounded-full object-cover border-2 border-emerald-500"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-emerald-600/15 border border-emerald-500/30 text-emerald-800 font-black text-sm flex items-center justify-center">
                    {isAuthenticated ? displayLabel.slice(0, 2).toUpperCase() : 'MV'}
                  </div>
                )}
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    {isAuthenticated ? displayLabel : 'Menu do Visitante'}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {isAuthenticated
                      ? `@${activeUsername} • Perfil, privacidade e segurança`
                      : 'Entre na conta para editar perfil, privacidade ou trocar senha'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Fechar menu"
                className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!isAuthenticated ? (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-3 text-xs text-amber-950">
                <p className="font-semibold">
                  Você está no modo visitante. Faça login ou crie uma conta para adicionar foto, editar nome/@usuário/endereço/contato, configurar privacidade e trocar sua senha.
                </p>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      onRequireAuth();
                    }}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-extrabold transition cursor-pointer"
                  >
                    Entrar / Cadastrar
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex gap-1.5 bg-slate-100 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('profile');
                      setFeedback(null);
                    }}
                    className={`flex-1 py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
                      activeTab === 'profile'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Editar Perfil
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('privacy');
                      setFeedback(null);
                    }}
                    className={`flex-1 py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
                      activeTab === 'privacy'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Privacidade e Segurança
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('security');
                      setFeedback(null);
                    }}
                    className={`flex-1 py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
                      activeTab === 'security'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Trocar Senha
                  </button>
                </div>

                {activeTab === 'profile' && (
                  <form onSubmit={handleSaveProfile} className="space-y-4">
                    {/* Foto de perfil */}
                    <div className="flex items-center gap-4 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5">
                      {avatarUrl ? (
                        <img
                          src={avatarUrl}
                          alt="Foto de perfil"
                          className="w-16 h-16 rounded-full object-cover border border-slate-300"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-full bg-slate-200 text-slate-600 font-black text-base flex items-center justify-center">
                          {displayLabel.slice(0, 2).toUpperCase()}
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-xs font-bold text-slate-800 cursor-pointer transition">
                          <Camera className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Escolher Foto de Perfil</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleAvatarChange}
                            className="hidden"
                          />
                        </label>

                        {avatarUrl && (
                          <button
                            type="button"
                            onClick={() => setAvatarUrl(undefined)}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 hover:underline ml-2 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            Remover foto
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Nome (trava 3 dias) e Nome de Usuário */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                            <User className="w-3.5 h-3.5 text-emerald-600" />
                            Nome
                          </label>
                          {isNameLocked && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700">
                              <Clock className="w-3 h-3" />
                              {formatRemainingTime(remainingNameLockMs)}
                            </span>
                          )}
                        </div>
                        <input
                          type="text"
                          value={nameInput}
                          disabled={isNameLocked}
                          onChange={(e) => setNameInput(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:border-emerald-500"
                        />
                        <p className="text-[10px] text-slate-500 mt-1">
                          Alteração permitida a cada 3 dias.
                        </p>
                      </div>

                      <div>
                        <label className="text-xs font-bold text-slate-700 flex items-center gap-1 mb-1">
                          <AtSign className="w-3.5 h-3.5 text-emerald-600" />
                          Nome de usuário
                        </label>
                        <input
                          type="text"
                          value={usernameInput}
                          onChange={(e) => setUsernameInput(e.target.value)}
                          placeholder="seu_usuario"
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
                        />
                        <p className="text-[10px] text-slate-500 mt-1">
                          Identificador público: @{activeUsername}
                        </p>
                      </div>
                    </div>

                    {/* Data de nascimento: imutável, exibida apenas se existir */}
                    {formattedBirth && (
                      <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-bold text-slate-700">
                          <Cake className="w-4 h-4 text-emerald-600" />
                          Data de nascimento: {formattedBirth}
                        </span>
                        <span className="text-[10px] font-semibold text-slate-500 bg-white border border-slate-200 px-2 py-0.5 rounded-full">
                          Fixo (não editável) •{' '}
                          {privacy.showBirthday !== false
                            ? 'Visível para parabéns'
                            : 'Oculto'}
                        </span>
                      </div>
                    )}

                    {/* Endereço e Contato */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                          Endereço
                        </label>
                        <input
                          type="text"
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          placeholder="Rua, bairro, cidade"
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5 text-emerald-600" />
                          Contato
                        </label>
                        <input
                          type="text"
                          value={contact}
                          onChange={(e) => setContact(e.target.value)}
                          placeholder="Telefone, WhatsApp ou @"
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    </div>

                    {/* Bio e preferências de rotina */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Bio / Sobre mim
                      </label>
                      <textarea
                        rows={2}
                        value={bio}
                        onChange={(e) => setBio(e.target.value)}
                        placeholder="Conte um pouco sobre seus treinos, metas ou rotina..."
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Estilo alimentar
                        </label>
                        <select
                          value={dietType}
                          onChange={(e) => setDietType(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-500"
                        >
                          <option value="Flexível">Flexível</option>
                          <option value="Low Carb">Low Carb</option>
                          <option value="Vegetariana / Vegana">
                            Vegetariana / Vegana
                          </option>
                          <option value="Hipercalórica">Hipercalórica</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Frequência de treinos
                        </label>
                        <select
                          value={weeklyFrequency}
                          onChange={(e) => setWeeklyFrequency(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-500"
                        >
                          <option value="Sedentário (Não pratico exercícios)">
                            Sedentário (Não pratico exercícios)
                          </option>
                          <option value="1 a 2x por semana">
                            1 a 2x por semana
                          </option>
                          <option value="3 a 4x por semana">
                            3 a 4x por semana
                          </option>
                          <option value="5 a 6x por semana">
                            5 a 6x por semana
                          </option>
                          <option value="Todos os dias (Atleta)">
                            Todos os dias (Atleta)
                          </option>
                        </select>
                      </div>
                    </div>

                    {feedback && (
                      <p
                        className={`text-xs font-semibold rounded-xl px-3 py-2 border ${
                          feedback.type === 'success'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        {feedback.text}
                      </p>
                    )}

                    <button
                      type="submit"
                      className="w-full bg-emerald-600 hover:bg-emerald-700 text-slate-950 font-extrabold text-xs py-2.5 rounded-xl transition cursor-pointer"
                    >
                      Salvar Alterações do Perfil
                    </button>
                  </form>
                )}

                {activeTab === 'privacy' && (
                  <form onSubmit={handleSavePrivacy} className="space-y-3.5">
                    <p className="text-xs text-slate-600">
                      Escolha o que fica <strong>público</strong> na comunidade (como aniversário para receber parabéns) ou <strong>privado</strong>, no estilo clássico.
                    </p>

                    {(
                      [
                        {
                          key: 'showBirthday',
                          label: 'Aniversário visível (para parabéns da plataforma e seguidores)',
                          helper: formattedBirth
                            ? `Data registrada: ${formattedBirth}`
                            : 'Exibe quando sua data de nascimento estiver cadastrada',
                        },
                        {
                          key: 'showBio',
                          label: 'Bio / Sobre mim',
                          helper: 'Exibe sua apresentação no perfil',
                        },
                        {
                          key: 'showRoutine',
                          label: 'Dieta e frequência de treinos',
                          helper: 'Mostra estilo alimentar e rotina semanal',
                        },
                        {
                          key: 'showAddress',
                          label: 'Endereço / Localização',
                          helper: 'Exibe cidade ou endereço no perfil',
                        },
                        {
                          key: 'showContact',
                          label: 'Contato',
                          helper: 'Exibe telefone, WhatsApp ou rede de contato',
                        },
                      ] as const
                    ).map((item) => {
                      const isPublic = privacy[item.key] !== false;
                      return (
                        <div
                          key={item.key}
                          className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5"
                        >
                          <div>
                            <p className="text-xs font-bold text-slate-900">
                              {item.label}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {item.helper}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              setPrivacy((prev) => ({
                                ...prev,
                                [item.key]: !isPublic,
                              }))
                            }
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer shrink-0 ${
                              isPublic
                                ? 'bg-emerald-600/15 text-emerald-800 border border-emerald-500/30'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {isPublic ? (
                              <>
                                <Eye className="w-3.5 h-3.5 text-emerald-700" />
                                <span>Público</span>
                              </>
                            ) : (
                              <>
                                <EyeOff className="w-3.5 h-3.5 text-slate-600" />
                                <span>Privado</span>
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}

                    {feedback && (
                      <p
                        className={`text-xs font-semibold rounded-xl px-3 py-2 border ${
                          feedback.type === 'success'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        {feedback.text}
                      </p>
                    )}

                    <button
                      type="submit"
                      className="w-full bg-emerald-600 hover:bg-emerald-700 text-slate-950 font-extrabold text-xs py-2.5 rounded-xl transition cursor-pointer"
                    >
                      Salvar Privacidade
                    </button>
                  </form>
                )}

                {activeTab === 'security' && (
                  <form onSubmit={handleChangePassword} className="space-y-3.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                      <KeyRound className="w-4 h-4 text-emerald-600" />
                      <span>Alterar Senha da Conta</span>
                    </div>

                    {userProfile.password && (
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Senha atual
                        </label>
                        <input
                          type="password"
                          required
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Nova senha
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        placeholder="Mínimo 6 caracteres"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Confirmar nova senha
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        placeholder="Repita a nova senha"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    {feedback && (
                      <p
                        className={`text-xs font-semibold rounded-xl px-3 py-2 border ${
                          feedback.type === 'success'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        {feedback.text}
                      </p>
                    )}

                    <button
                      type="submit"
                      className="w-full inline-flex items-center justify-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs py-2.5 rounded-xl transition cursor-pointer"
                    >
                      <ShieldCheck className="w-4 h-4 text-emerald-400" />
                      <span>Atualizar Senha</span>
                    </button>
                  </form>
                )}
              </>
            )}

            <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-2 flex-wrap">
              {onOpenBusinessArea ? (
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    onOpenBusinessArea();
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 hover:text-slate-950 bg-slate-100 hover:bg-slate-200 px-3 py-2 rounded-xl transition cursor-pointer"
                >
                  <Briefcase className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Abrir Área Business</span>
                </button>
              ) : (
                <span />
              )}

              {isAuthenticated && (
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    onLogout();
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50 px-3 py-2 rounded-xl transition cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sair / Resetar</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}