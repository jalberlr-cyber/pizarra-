import React, { useState, useEffect } from 'react';
import { User, Board, CharacterizeUserRequest, UserType, DocumentType, PasswordRecoveryResponse } from '../types/index.ts';
import { api } from '../services/api.ts';
import {
  validatePassword,
  normalizePassword,
  PASSWORD_MIN_LENGTH
} from '../utils/passwordValidation.ts';
import {
  GraduationCap,
  BookOpen,
  Lock,
  Mail,
  User as UserIcon,
  KeyRound,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Building2,
  ShieldCheck,
  Shield,
  Eye,
  EyeOff,
  Hash,
  Layers,
  Users,
  Compass,
  Copy,
  Check,
  ArrowLeft,
  RefreshCw
} from 'lucide-react';

interface EntryPortalProps {
  users: User[];
  boards: Board[];
  onLoginSuccess: (user: User, targetCode?: string) => void;
  onJoinBoardSuccess: (board: Board, guestName?: string) => void;
  onCharacterizeUser: (data: CharacterizeUserRequest) => Promise<void>;
  initialRoomCode?: string | null;
  roomNotFoundCode?: string | null;
}

const REGIONALES_SENA = [
  'Regional Distrito Capital',
  'Regional Antioquia',
  'Regional Valle',
  'Regional Santander',
  'Regional Atlántico',
  'Regional Bolívar',
  'Regional Cundinamarca',
  'Regional Caldas',
  'Regional Risaralda',
  'Regional Tolima'
];

export const EntryPortal: React.FC<EntryPortalProps> = ({
  users,
  boards,
  onLoginSuccess,
  onJoinBoardSuccess,
  onCharacterizeUser,
  initialRoomCode,
  roomNotFoundCode
}) => {
  // Tab 1: Access Platform (Login / Register / Recovery / Initial Setup) vs Tab 2: Apprentice Code Entry
  const [activePortalTab, setActivePortalTab] = useState<'auth' | 'apprentice-code'>('auth');
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'recovery' | 'setup-password'>('login');

  // Login Form
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Initial Password Setup State (for existing accounts without a saved password)
  const [setupEmail, setSetupEmail] = useState('');
  const [setupDocNumber, setSetupDocNumber] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupPasswordConfirm, setSetupPasswordConfirm] = useState('');
  const [showSetupPassword, setShowSetupPassword] = useState(false);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [isSettingUpPassword, setIsSettingUpPassword] = useState(false);

  // Recovery Form State
  const [recoveryIdentifier, setRecoveryIdentifier] = useState('');
  const [recoveryStep, setRecoveryStep] = useState<'request' | 'reset'>('request');
  const [recoveryCodeInput, setRecoveryCodeInput] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [recoveryData, setRecoveryData] = useState<PasswordRecoveryResponse | null>(null);
  const [recoveryLoading, setRecoveryLoading] = useState(false);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [recoverySuccess, setRecoverySuccess] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  // Register Instructor Form (no characterization toggle unless registering as instructor)
  const [regUserType] = useState<UserType>('instructor');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [regDocType, setRegDocType] = useState<DocumentType>('CC');
  const [regDocNumber, setRegDocNumber] = useState('');
  const [regRegional] = useState('Regional Distrito Capital');
  const [regCenter, setRegCenter] = useState('');
  const [regError, setRegError] = useState<string | null>(null);
  const [isRegistering, setIsRegistering] = useState(false);

  // Quick Board Entry (neutral participant, zero role characterization)
  const [apprenticeCode, setApprenticeCode] = useState(initialRoomCode || '');
  const [apprenticeName, setApprenticeName] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [isJoiningWithCode, setIsJoiningWithCode] = useState(false);
  const [targetBoard, setTargetBoard] = useState<Board | null>(null);

  // Detect initialRoomCode and look up target board
  useEffect(() => {
    if (initialRoomCode) {
      setApprenticeCode(initialRoomCode);
      setActivePortalTab('apprentice-code');
    }
  }, [initialRoomCode]);

  useEffect(() => {
    const code = (initialRoomCode || apprenticeCode || '').trim().toUpperCase();
    if (code) {
      const found = boards.find(
        (b) => b.accessCode.toUpperCase() === code || b.id === code
      );
      if (found) {
        setTargetBoard(found);
      } else {
        api.joinBoard(code)
          .then((b) => {
            if (b) setTargetBoard(b);
          })
          .catch(() => {});
      }
    } else {
      setTargetBoard(null);
    }
  }, [initialRoomCode, apprenticeCode, boards]);

  // Institutional email validation check
  const isInstitutional = (email: string) => {
    const clean = (email || '').trim().toLowerCase();
    return clean.endsWith('@sena.edu.co') || clean.endsWith('@misena.edu.co') || clean.endsWith('@soy.sena.edu.co');
  };

  // Handle Login Submit
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);

    if (!identifier.trim()) {
      setLoginError('Ingresa tu correo institucional o número de documento.');
      return;
    }

    if (!password) {
      setLoginError('Ingresa tu contraseña.');
      return;
    }

    try {
      setIsLoggingIn(true);
      const res = await api.login(identifier.trim(), password);
      const redirectCode = initialRoomCode || undefined;
      onLoginSuccess(res.user, redirectCode);
    } catch (err: any) {
      if (err?.code === 'PASSWORD_SETUP_REQUIRED' || err?.requiresPasswordSetup) {
        const cleanId = identifier.trim();
        if (cleanId.includes('@')) {
          setSetupEmail(cleanId);
          setSetupDocNumber('');
        } else {
          setSetupDocNumber(cleanId);
          setSetupEmail('');
        }
        setSetupPassword('');
        setSetupPasswordConfirm('');
        setSetupError(null);
        setAuthMode('setup-password');
        return;
      }
      setLoginError(err.message || 'Credenciales incorrectas. Verifica tus datos de acceso.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  // Handle Initial Password Setup for migrated accounts
  const handleSetupPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSetupError(null);

    if (!setupEmail.trim() || !setupEmail.includes('@')) {
      setSetupError('Ingresa el correo electrónico registrado en tu cuenta.');
      return;
    }
    if (!setupDocNumber.trim()) {
      setSetupError('Ingresa tu número de documento registrado.');
      return;
    }

    const passCheck = validatePassword(setupPassword);
    if (!passCheck.valid) {
      setSetupError(passCheck.error || 'Contraseña inválida.');
      return;
    }

    if (normalizePassword(setupPassword) !== normalizePassword(setupPasswordConfirm)) {
      setSetupError('Las contraseñas no coinciden. Por favor verifícalas.');
      return;
    }

    try {
      setIsSettingUpPassword(true);
      const res = await api.setupInitialPassword({
        email: setupEmail.trim(),
        documentNumber: setupDocNumber.trim(),
        newPassword: setupPassword
      });
      const redirectCode = initialRoomCode || undefined;
      onLoginSuccess(res.user, redirectCode);
    } catch (err: any) {
      setSetupError(err.message || 'No se pudo configurar tu nueva contraseña.');
    } finally {
      setIsSettingUpPassword(false);
    }
  };

  // Step 1: Request Password Recovery Code
  const handleRequestRecoverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryError(null);
    setRecoverySuccess(null);

    const clean = recoveryIdentifier.trim();
    if (!clean) {
      setRecoveryError('Ingresa tu correo institucional o número de documento.');
      return;
    }

    try {
      setRecoveryLoading(true);
      const res = await api.requestPasswordRecovery(clean);
      setRecoveryData(res);
      if (res.recoveryCode) {
        setRecoveryCodeInput(res.recoveryCode);
      }
      setRecoverySuccess(res.message);
      setRecoveryStep('reset');
    } catch (err: any) {
      setRecoveryError(err.message || 'No se encontró una cuenta con estos datos.');
    } finally {
      setRecoveryLoading(false);
    }
  };

  // Step 2: Reset Password with Code
  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryError(null);
    setRecoverySuccess(null);

    if (!recoveryCodeInput.trim()) {
      setRecoveryError('Ingresa el código de verificación emitido.');
      return;
    }

    const passCheck = validatePassword(newPasswordInput);
    if (!passCheck.valid) {
      setRecoveryError(passCheck.error || `La nueva contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres.`);
      return;
    }

    if (normalizePassword(newPasswordInput) !== normalizePassword(confirmPasswordInput)) {
      setRecoveryError('Las contraseñas no coinciden. Por favor verifícalas.');
      return;
    }

    try {
      setRecoveryLoading(true);
      const res = await api.resetPassword({
        identifier: recoveryIdentifier.trim(),
        verificationCode: recoveryCodeInput.trim(),
        newPassword: newPasswordInput
      });
      setRecoverySuccess(res.message || 'Contraseña restablecida exitosamente.');
      
      if (res.user) {
        setTimeout(() => {
          const redirectCode = targetBoard?.accessCode || apprenticeCode.trim() || initialRoomCode || undefined;
          onLoginSuccess(res.user!, redirectCode);
        }, 1200);
      } else {
        setTimeout(() => {
          setAuthMode('login');
          setRecoveryStep('request');
        }, 1800);
      }
    } catch (err: any) {
      setRecoveryError(err.message || 'Error al restablecer la contraseña.');
    } finally {
      setRecoveryLoading(false);
    }
  };

  const handleCopyRecoveryCode = () => {
    if (!recoveryData?.recoveryCode) return;
    navigator.clipboard.writeText(recoveryData.recoveryCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  // Handle Register Instructor Submit
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);

    if (!regName.trim() || regName.trim().length < 3) {
      setRegError('Ingresa tu nombre y apellidos completos.');
      return;
    }
    if (!regEmail.trim() || !regEmail.includes('@')) {
      setRegError('Ingresa un correo electrónico válido.');
      return;
    }
    if (!regDocNumber.trim()) {
      setRegError('Ingresa tu número de documento de identidad.');
      return;
    }

    const passCheck = validatePassword(regPassword);
    if (!passCheck.valid) {
      setRegError(passCheck.error || `La contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres.`);
      return;
    }

    try {
      setIsRegistering(true);
      const payload: CharacterizeUserRequest = {
        name: regName.trim(),
        email: regEmail.trim().toLowerCase(),
        password: regPassword,
        userType: regUserType,
        documentType: regDocType,
        documentNumber: regDocNumber.trim(),
        regional: regRegional,
        center: regCenter.trim() || 'Centro de Formación SENA',
        instructorVinculacion: 'Contratista'
      };

      const res = await api.characterizeUser(payload);
      const redirectCode = initialRoomCode || undefined;
      onLoginSuccess(res.user, redirectCode);
    } catch (err: any) {
      setRegError(err.message || 'Error al registrar la cuenta de instructor.');
    } finally {
      setIsRegistering(false);
    }
  };

  // Handle Apprentice Quick Join with Code
  const handleApprenticeCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCodeError(null);

    const cleanCode = apprenticeCode.trim().toUpperCase();
    if (!cleanCode || cleanCode.length < 3) {
      setCodeError('Ingresa un código de muro válido (ej. ADSO26, SUSTAIN).');
      return;
    }

    try {
      setIsJoiningWithCode(true);
      const board = await api.joinBoard(cleanCode);
      // Unlock in session storage
      sessionStorage.setItem(`sena_unlocked_${board.id}`, 'true');
      onJoinBoardSuccess(board, apprenticeName.trim() || undefined);
    } catch (err: any) {
      setCodeError(err.message || 'Código de muro no encontrado o incorrecto.');
    } finally {
      setIsJoiningWithCode(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col justify-between relative overflow-hidden">
      
      {/* Background Decor Elements */}
      <div className="absolute top-0 left-1/4 w-[600px] h-[600px] bg-[#39A900]/15 rounded-full blur-[140px] pointer-events-none -translate-y-1/2" />
      <div className="absolute bottom-0 right-1/4 w-[500px] h-[500px] bg-[#00324D]/35 rounded-full blur-[120px] pointer-events-none translate-y-1/3" />
      
      {/* Top Institutional Header */}
      <header className="relative z-10 border-b border-slate-800/80 bg-slate-950/60 backdrop-blur-md px-4 sm:px-8 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white border border-slate-700/60 p-1 flex items-center justify-center shadow-md shrink-0">
            <img
              src="/assets/aistudio/images_20390431.png"
              alt="Logo SENA"
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-black tracking-tight text-white font-display">
                SENA <span className="text-[#39A900]">Wall</span>
              </span>
              <span className="hidden sm:inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-[#39A900]/20 text-[#39A900] border border-[#39A900]/30 uppercase">
                Portal de Ingreso
              </span>
            </div>
            <p className="text-[10px] text-slate-400">
              Servicio Nacional de Aprendizaje · Sistema de Muros Institucionales y Evidencias
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span className="hidden md:inline">Ambiente de Formación Virtual</span>
          <span className="w-2 h-2 rounded-full bg-[#39A900] animate-pulse" />
        </div>
      </header>

      {/* Main Container */}
      <main className="relative z-10 max-w-5xl mx-auto px-4 py-8 sm:py-12 w-full flex-1 flex flex-col justify-center">
        
        {/* Intro Hero Text */}
        <div className="text-center space-y-2 mb-8 max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-800/80 border border-slate-700/60 text-xs font-semibold text-emerald-300 backdrop-blur-xs">
            <ShieldCheck className="w-3.5 h-3.5 text-[#39A900]" />
            <span>Muros Colaborativos y Evidencias SENA Wall</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white font-display">
            Bienvenido a SENA Wall
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Ingresa directamente a cualquier tablero con el código o enlace compartido, o inicia sesión como instructor para crear y gestionar tus muros.
          </p>
        </div>

        {/* Missing Shared Board Notice */}
        {roomNotFoundCode && !targetBoard && (
          <div className="mb-6 p-4 bg-amber-950/80 border border-amber-500/60 rounded-2xl text-amber-100 text-xs flex items-start gap-3 shadow-lg">
            <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-sm text-amber-200">
                No se encontró el tablero #{roomNotFoundCode}
              </p>
              <p className="text-amber-100/90 mt-0.5">
                Verifica que el código o enlace compartido esté completo, o solicita el enlace actualizado al instructor creador del tablero.
              </p>
            </div>
          </div>
        )}

        {/* Target Shared Board Banner */}
        {targetBoard && (
          <div className="mb-6 p-4 sm:p-5 bg-gradient-to-r from-emerald-950/90 via-slate-900 to-[#00324D]/90 border-2 border-emerald-500/60 rounded-2xl shadow-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-in fade-in slide-in-from-top-2">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#39A900] text-white flex items-center justify-center font-bold text-xl shrink-0 shadow-lg border border-emerald-300/40">
                🎯
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-0.5">
                  <span className="text-[11px] font-black text-emerald-400 uppercase tracking-wider">
                    Tablero Detectado
                  </span>
                  <span className="px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                    #{targetBoard.accessCode}
                  </span>
                  {targetBoard.creatorName && (
                    <span className="text-xs text-slate-300 font-medium">
                      · Por {targetBoard.creatorName}
                    </span>
                  )}
                </div>
                <h2 className="text-base sm:text-lg font-black text-white font-display">
                  {targetBoard.title}
                </h2>
                <p className="text-xs text-slate-300 mt-0.5">
                  Entra directamente al tablero para ver o subir evidencias sin registro previo.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onJoinBoardSuccess(targetBoard, apprenticeName || undefined)}
              className="w-full sm:w-auto px-5 py-2.5 bg-[#39A900] hover:bg-[#2c8200] text-white rounded-xl text-xs font-black shrink-0 flex items-center justify-center gap-2 transition-all shadow-lg hover:scale-105 active:scale-95"
            >
              <span>Entrar al Tablero</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Access Gateway Cards Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* OPTION 1: ACCESO DE INSTRUCTOR (7 cols) */}
          <div className="lg:col-span-7 bg-slate-950/80 rounded-2xl border border-slate-800 p-6 sm:p-7 shadow-2xl backdrop-blur-xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-48 h-48 bg-[#00324D]/25 rounded-full blur-2xl pointer-events-none" />

            {/* Header of Auth Box */}
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-4 mb-5 flex-wrap gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#00324D] text-white flex items-center justify-center">
                  <GraduationCap className="w-4 h-4 text-emerald-400" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold text-white font-display">
                    Acceso de Instructor
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Para crear, administrar y calificar tus muros SENA
                  </p>
                </div>
              </div>

              {/* Sub-Tabs: Login vs Registro vs Recuperar Contraseña */}
              <div className="inline-flex rounded-xl bg-slate-900 p-1 border border-slate-800 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setLoginError(null);
                  }}
                  className={`px-3 py-1 rounded-lg font-bold transition-all ${
                    authMode === 'login'
                      ? 'bg-[#39A900] text-white shadow-xs'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Ingresar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setRegError(null);
                  }}
                  className={`px-3 py-1 rounded-lg font-bold transition-all ${
                    authMode === 'register'
                      ? 'bg-[#39A900] text-white shadow-xs'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Registrarme
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRecoveryIdentifier(identifier);
                    setAuthMode('recovery');
                    setRecoveryError(null);
                    setRecoverySuccess(null);
                  }}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-all text-xs flex items-center gap-1 ${
                    authMode === 'recovery'
                      ? 'bg-[#00324D] text-emerald-300 border border-emerald-500/40 shadow-xs'
                      : 'text-slate-400 hover:text-white'
                  }`}
                  title="Gestor para recuperar contraseña"
                >
                  <KeyRound className="w-3 h-3 text-[#39A900]" />
                  <span>Recuperar</span>
                </button>
              </div>
            </div>

            {/* TAB 1: LOGIN FORM */}
            {authMode === 'login' ? (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                {loginError && (
                  <div className="p-3 bg-rose-950/60 border border-rose-800/80 rounded-xl text-rose-300 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>{loginError}</span>
                  </div>
                )}

                {/* Identifier Input */}
                <div>
                  <label className="block text-xs font-semibold text-slate-200 mb-1.5 flex items-center justify-between">
                    <span>Usuario o Correo Institucional *</span>
                    <span className="text-[10px] text-slate-300 font-mono">
                      @sena.edu.co / @misena.edu.co
                    </span>
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="Correo SENA o N° de Documento (CC / TI)"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-700 bg-slate-900 text-white text-xs placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#39A900] focus:border-transparent transition-all"
                      style={{ color: '#ffffff', backgroundColor: '#0f172a' }}
                    />
                  </div>
                  {identifier && isInstitutional(identifier) && (
                    <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[#39A900] font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Correo institucional verificado</span>
                    </div>
                  )}
                </div>

                {/* Password Input with Forgot Password Link */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-200">
                      Contraseña *
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setRecoveryIdentifier(identifier);
                        setAuthMode('recovery');
                        setRecoveryError(null);
                        setRecoverySuccess(null);
                      }}
                      className="text-[11px] font-semibold text-[#39A900] hover:text-emerald-300 hover:underline transition-colors flex items-center gap-1"
                    >
                      <KeyRound className="w-3 h-3" />
                      <span>¿Olvidaste tu contraseña?</span>
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Ingresa tu contraseña"
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-700 bg-slate-900 text-white text-xs placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#39A900] focus:border-transparent transition-all font-mono"
                      style={{ color: '#ffffff', backgroundColor: '#0f172a' }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={isLoggingIn}
                  className="w-full py-3 px-4 bg-[#39A900] hover:bg-[#2e8800] text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <span>{isLoggingIn ? 'Validando credenciales...' : 'Ingresar a la Plataforma'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            ) : authMode === 'setup-password' ? (
              /* INITIAL PASSWORD SETUP FOR EXISTING ACCOUNTS */
              <form onSubmit={handleSetupPasswordSubmit} className="space-y-4 animate-in fade-in duration-200">
                <div className="p-3.5 bg-[#00324D]/60 rounded-xl border border-emerald-500/30 flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#39A900]/20 flex items-center justify-center shrink-0 mt-0.5">
                    <ShieldCheck className="w-4 h-4 text-[#39A900]" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-white">
                      Define tu nueva contraseña de acceso
                    </h3>
                    <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                      Tu cuenta existente aún no tiene una contraseña guardada en el sistema actualizado. Confirma tu correo y número de documento para crearla y continuar ingresando.
                    </p>
                  </div>
                </div>

                {setupError && (
                  <div className="p-3 bg-rose-950/60 border border-rose-800/80 rounded-xl text-rose-300 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>{setupError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-200 mb-1">
                      Correo Registrado *
                    </label>
                    <input
                      type="email"
                      required
                      value={setupEmail}
                      onChange={(e) => setSetupEmail(e.target.value)}
                      placeholder="tu.correo@sena.edu.co"
                      className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-900 text-white text-xs placeholder:text-slate-400 focus:ring-2 focus:ring-[#39A900] focus:outline-none"
                      style={{ color: '#ffffff', backgroundColor: '#0f172a' }}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-200 mb-1">
                      N° de Documento Registrado *
                    </label>
                    <input
                      type="text"
                      required
                      value={setupDocNumber}
                      onChange={(e) => setSetupDocNumber(e.target.value)}
                      placeholder="Ej. 1065588788"
                      className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-900 text-white text-xs placeholder:text-slate-400 focus:ring-2 focus:ring-[#39A900] focus:outline-none font-mono"
                      style={{ color: '#ffffff', backgroundColor: '#0f172a' }}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-200 mb-1">
                    Nueva Contraseña * (Mínimo {PASSWORD_MIN_LENGTH} caracteres)
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showSetupPassword ? 'text' : 'password'}
                      required
                      value={setupPassword}
                      onChange={(e) => setSetupPassword(e.target.value)}
                      placeholder="Mínimo 8 caracteres (acepta espacios, tildes y símbolos)"
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-700 bg-slate-900 text-white text-xs placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#39A900] font-mono"
                      style={{ color: '#ffffff', backgroundColor: '#0f172a' }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowSetupPassword(!showSetupPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                    >
                      {showSetupPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-200 mb-1">
                    Confirmar Nueva Contraseña *
                  </label>
                  <input
                    type={showSetupPassword ? 'text' : 'password'}
                    required
                    value={setupPasswordConfirm}
                    onChange={(e) => setSetupPasswordConfirm(e.target.value)}
                    placeholder="Repite tu nueva contraseña"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-700 bg-slate-900 text-white text-xs placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#39A900] font-mono"
                    style={{ color: '#ffffff', backgroundColor: '#0f172a' }}
                  />
                </div>

                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={isSettingUpPassword}
                    className="flex-1 py-2.5 px-4 bg-[#39A900] hover:bg-[#2e8800] text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>{isSettingUpPassword ? 'Guardando...' : 'Guardar Contraseña e Ingresar'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login');
                      setSetupError(null);
                    }}
                    className="py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 rounded-xl text-xs font-semibold transition-colors"
                  >
                    Volver
                  </button>
                </div>
              </form>
            ) : authMode === 'recovery' ? (
              /* TAB 2: GESTOR PARA RECUPERAR CONTRASEÑA */
              <div className="space-y-4 animate-in fade-in duration-200">
                {/* Header banner of recovery */}
                <div className="p-3.5 bg-[#00324D]/60 rounded-xl border border-emerald-500/30 flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#39A900]/20 flex items-center justify-center shrink-0 mt-0.5">
                    <KeyRound className="w-4 h-4 text-[#39A900]" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-white flex items-center gap-2">
                      <span>Gestor de Recuperación de Contraseña SENA</span>
                      <span className="text-[9px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full font-mono font-bold">
                        Paso {recoveryStep === 'request' ? '1 de 2' : '2 de 2'}
                      </span>
                    </h3>
                    <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                      {recoveryStep === 'request'
                        ? 'Ingresa tu correo o documento de identidad para validar tu perfil institucional y generar tu código de verificación.'
                        : 'Ingresa el código emitido y establece tu nueva contraseña institucional de acceso.'}
                    </p>
                  </div>
                </div>

                {recoveryError && (
                  <div className="p-3 bg-rose-950/60 border border-rose-800/80 rounded-xl text-rose-300 text-xs flex items-center gap-2 animate-in fade-in">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>{recoveryError}</span>
                  </div>
                )}

                {recoverySuccess && (
                  <div className="p-3 bg-emerald-950/60 border border-emerald-700/80 rounded-xl text-emerald-300 text-xs flex items-center gap-2 animate-in fade-in">
                    <CheckCircle2 className="w-4 h-4 text-[#39A900] shrink-0" />
                    <span>{recoverySuccess}</span>
                  </div>
                )}

                {/* STEP 1: Solicitud de Código */}
                {recoveryStep === 'request' ? (
                  <form onSubmit={handleRequestRecoverySubmit} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-200 mb-1.5 flex items-center justify-between">
                        <span>Correo, Usuario o Documento de Identidad *</span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          CC / TI / Correo
                        </span>
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required
                          value={recoveryIdentifier}
                          onChange={(e) => setRecoveryIdentifier(e.target.value)}
                          placeholder="Ej: usuario@sena.edu.co o N° de documento"
                          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-700 bg-slate-900 text-white text-xs placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#39A900] focus:border-transparent transition-all font-mono"
                          style={{ color: '#ffffff', backgroundColor: '#0f172a' }}
                        />
                      </div>
                      <p className="text-[10px] text-slate-400 mt-1">
                        Válido para recuperar acceso mediante correo electrónico o número de documento registrado.
                      </p>
                    </div>

                    <div className="pt-1 flex items-center gap-3">
                      <button
                        type="submit"
                        disabled={recoveryLoading}
                        className="flex-1 py-2.5 px-4 bg-[#39A900] hover:bg-[#2e8800] text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-60"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        <span>{recoveryLoading ? 'Buscando cuenta...' : 'Validar Identidad & Generar Código'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode('login');
                          setRecoveryError(null);
                        }}
                        className="py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 rounded-xl text-xs font-semibold transition-colors"
                      >
                        Cancelar
                      </button>
                    </div>
                  </form>
                ) : (
                  /* STEP 2: Restablecer Contraseña */
                  <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
                    {/* User info box with generated code */}
                    {recoveryData && (
                      <div className="p-3.5 bg-slate-900/90 rounded-xl border border-slate-800 space-y-2.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400">Titular de la cuenta:</span>
                          <span className="font-bold text-white">{recoveryData.userName}</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400">Correo enlazado:</span>
                          <span className="font-mono text-emerald-400 text-[11px]">{recoveryData.maskedEmail}</span>
                        </div>
                        {recoveryData.recoveryCode && (
                          <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between">
                            <div>
                              <span className="text-[10px] text-slate-400 block">Código de Verificación Emitido:</span>
                              <span className="text-sm font-mono font-black text-amber-300 tracking-wider">
                                {recoveryData.recoveryCode}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={handleCopyRecoveryCode}
                              className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg text-[10px] font-semibold transition-colors flex items-center gap-1"
                            >
                              {copiedCode ? <Check className="w-3 h-3 text-[#39A900]" /> : <Copy className="w-3 h-3" />}
                              <span>{copiedCode ? 'Copiado' : 'Copiar'}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Verification Code Input */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-200 mb-1.5 flex items-center justify-between">
                        <span>Código de Verificación *</span>
                        <span className="text-[10px] text-amber-300/90 font-mono">
                          Válido 15 minutos
                        </span>
                      </label>
                      <div className="relative">
                        <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required
                          value={recoveryCodeInput}
                          onChange={(e) => setRecoveryCodeInput(e.target.value.toUpperCase())}
                          placeholder="Ej: SENA-583920"
                          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-700 bg-slate-900 text-white text-xs font-mono font-bold tracking-wider placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#39A900] focus:border-transparent transition-all"
                          style={{ color: '#ffffff', backgroundColor: '#0f172a' }}
                        />
                      </div>
                    </div>

                    {/* New Password */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-200 mb-1.5">
                        Nueva Contraseña * (Mínimo {PASSWORD_MIN_LENGTH} caracteres)
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type={showNewPassword ? 'text' : 'password'}
                          required
                          value={newPasswordInput}
                          onChange={(e) => setNewPasswordInput(e.target.value)}
                          placeholder="Mínimo 8 caracteres (acepta espacios, tildes y símbolos)"
                          className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-700 bg-slate-900 text-white text-xs placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#39A900] focus:border-transparent transition-all font-mono"
                          style={{ color: '#ffffff', backgroundColor: '#0f172a' }}
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword(!showNewPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                        >
                          {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Confirm Password */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-200 mb-1.5">
                        Confirmar Nueva Contraseña *
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type={showConfirmPassword ? 'text' : 'password'}
                          required
                          value={confirmPasswordInput}
                          onChange={(e) => setConfirmPasswordInput(e.target.value)}
                          placeholder="Repite tu nueva contraseña"
                          className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-700 bg-slate-900 text-white text-xs placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#39A900] focus:border-transparent transition-all font-mono"
                          style={{ color: '#ffffff', backgroundColor: '#0f172a' }}
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                        >
                          {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                      {confirmPasswordInput && newPasswordInput && confirmPasswordInput !== newPasswordInput && (
                        <p className="text-[11px] text-rose-400 mt-1">Las contraseñas no coinciden.</p>
                      )}
                    </div>

                    {/* Action buttons */}
                    <div className="pt-2 flex items-center gap-3">
                      <button
                        type="submit"
                        disabled={recoveryLoading || (Boolean(confirmPasswordInput) && newPasswordInput !== confirmPasswordInput)}
                        className="flex-1 py-3 px-4 bg-[#39A900] hover:bg-[#2e8800] text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        <span>{recoveryLoading ? 'Actualizando...' : 'Guardar Nueva Contraseña & Ingresar'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setRecoveryStep('request');
                          setRecoveryError(null);
                        }}
                        className="py-3 px-3 bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 rounded-xl text-xs font-semibold transition-colors"
                        title="Cambiar correo o documento"
                      >
                        Volver
                      </button>
                    </div>
                  </form>
                )}

                {/* Back to Login link */}
                <div className="pt-2 border-t border-slate-800/80 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login');
                      setRecoveryStep('request');
                      setRecoveryError(null);
                      setRecoverySuccess(null);
                    }}
                    className="text-xs text-slate-400 hover:text-white transition-colors inline-flex items-center gap-1.5"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Volver a Inicio de Sesión</span>
                  </button>
                </div>
              </div>
            ) : (
              /* TAB 3: REGISTER INSTRUCTOR FORM */
              <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                {regError && (
                  <div className="p-3 bg-rose-950/60 border border-rose-800/80 rounded-xl text-rose-300 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>{regError}</span>
                  </div>
                )}

                <div className="p-2.5 rounded-xl bg-[#00324D]/40 border border-emerald-500/20 flex items-center gap-2 text-xs text-emerald-200">
                  <GraduationCap className="w-4 h-4 text-[#39A900] shrink-0" />
                  <span>Registro de cuenta con rol de <strong>Instructor</strong> para crear y calificar tableros.</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-200 mb-1">
                      Nombres y Apellidos Completos *
                    </label>
                    <input
                      type="text"
                      required
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Ej. Carlos Mendoza"
                      className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-900 text-white text-xs placeholder:text-slate-400 focus:ring-2 focus:ring-[#39A900] focus:outline-none"
                      style={{ color: '#ffffff', backgroundColor: '#0f172a' }}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-200 mb-1">
                      Documento de Identidad *
                    </label>
                    <div className="flex gap-1.5">
                      <select
                        value={regDocType}
                        onChange={(e) => setRegDocType(e.target.value as DocumentType)}
                        className="px-2 py-2 rounded-xl border border-slate-700 bg-slate-900 text-white text-xs focus:outline-none"
                        style={{ color: '#ffffff', backgroundColor: '#0f172a' }}
                      >
                        <option value="CC" style={{ color: '#0f172a', backgroundColor: '#ffffff' }}>CC</option>
                        <option value="CE" style={{ color: '#0f172a', backgroundColor: '#ffffff' }}>CE</option>
                      </select>
                      <input
                        type="text"
                        required
                        value={regDocNumber}
                        onChange={(e) => setRegDocNumber(e.target.value)}
                        placeholder="N° Documento"
                        className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-900 text-white text-xs placeholder:text-slate-400 focus:ring-2 focus:ring-[#39A900] focus:outline-none font-mono"
                        style={{ color: '#ffffff', backgroundColor: '#0f172a' }}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-200 mb-1">
                      Centro / Área de Formación
                    </label>
                    <input
                      type="text"
                      value={regCenter}
                      onChange={(e) => setRegCenter(e.target.value)}
                      placeholder="Ej. Centro de Gestión"
                      className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-900 text-white text-xs placeholder:text-slate-400 focus:ring-2 focus:ring-[#39A900] focus:outline-none"
                      style={{ color: '#ffffff', backgroundColor: '#0f172a' }}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-200 mb-1">
                      Correo Electrónico *
                    </label>
                    <input
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="nombre@sena.edu.co"
                      className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-900 text-white text-xs placeholder:text-slate-400 focus:ring-2 focus:ring-[#39A900] focus:outline-none"
                      style={{ color: '#ffffff', backgroundColor: '#0f172a' }}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-200 mb-1">
                      Contraseña de Ingreso * (Mínimo {PASSWORD_MIN_LENGTH} caracteres)
                    </label>
                    <div className="relative">
                      <input
                        type={showRegPassword ? 'text' : 'password'}
                        required
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Mínimo 8 caracteres (acepta espacios, tildes y símbolos)"
                        className="w-full px-3 pr-10 py-2 rounded-xl border border-slate-700 bg-slate-900 text-white text-xs placeholder:text-slate-400 focus:ring-2 focus:ring-[#39A900] focus:outline-none font-mono"
                        style={{ color: '#ffffff', backgroundColor: '#0f172a' }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPassword(!showRegPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                      >
                        {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isRegistering}
                  className="w-full py-2.5 px-4 bg-[#39A900] hover:bg-[#2e8800] text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2 mt-2"
                >
                  <span>{isRegistering ? 'Guardando...' : 'Crear Cuenta de Instructor'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}
          </div>

          {/* OPTION 2: INGRESO DIRECTO AL TABLERO CON CÓDIGO (SIN CARACTERIZACIÓN DE ROL) */}
          <div className="lg:col-span-5 bg-gradient-to-b from-[#00324D]/90 to-[#002235]/95 rounded-2xl border-2 border-[#39A900]/40 p-6 sm:p-7 shadow-2xl backdrop-blur-xl relative flex flex-col justify-between">
            <div className="absolute top-0 right-0 w-36 h-36 bg-[#39A900]/20 rounded-full blur-2xl pointer-events-none" />

            <div className="space-y-4">
              {/* Badge & Title */}
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#39A900] text-white uppercase tracking-wider shadow-2xs">
                  Ingreso Directo
                </span>
                <span className="text-[11px] text-emerald-300 font-semibold flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Sin registro previo</span>
                </span>
              </div>

              <div>
                <h2 className="text-base sm:text-lg font-black text-white font-display">
                  Entrar a un Tablero con Código
                </h2>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  Digita el código compartido del muro para visualizarlo y subir tus evidencias de inmediato.
                </p>
              </div>

              {/* Code Form */}
              <form onSubmit={handleApprenticeCodeSubmit} className="space-y-4 pt-1">
                {codeError && (
                  <div className="p-3 bg-rose-950/70 border border-rose-700 rounded-xl text-rose-200 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>{codeError}</span>
                  </div>
                )}

                {/* Big Code Input */}
                <div>
                  <label className="block text-xs font-bold text-slate-200 mb-1.5 uppercase tracking-wide">
                    Código del Tablero *
                  </label>
                  <div className="relative">
                    <Hash className="w-5 h-5 text-emerald-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      maxLength={12}
                      value={apprenticeCode}
                      onChange={(e) => setApprenticeCode(e.target.value.toUpperCase())}
                      placeholder="FP13Y9"
                      className="w-full pl-11 pr-4 py-3.5 rounded-xl border-2 border-emerald-500/50 bg-slate-950 text-emerald-300 text-lg font-mono font-black tracking-widest uppercase focus:outline-none focus:ring-2 focus:ring-[#39A900] focus:border-[#39A900] transition-all shadow-inner placeholder:text-slate-500"
                      style={{ color: '#6ee7b7', backgroundColor: '#020617' }}
                    />
                  </div>
                </div>

                {/* Optional Participant Name */}
                <div>
                  <label className="block text-xs font-semibold text-slate-200 mb-1">
                    Tu Nombre (opcional):
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={apprenticeName}
                      onChange={(e) => setApprenticeName(e.target.value)}
                      placeholder="Ej. Santiago Pérez"
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-700 bg-slate-950 text-white text-xs placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#39A900]"
                      style={{ color: '#ffffff', backgroundColor: '#020617' }}
                    />
                  </div>
                </div>

                {/* Submit Code Button */}
                <button
                  type="submit"
                  disabled={isJoiningWithCode}
                  className="w-full py-3.5 px-4 bg-gradient-to-r from-[#39A900] to-[#2c8200] hover:brightness-110 text-white rounded-xl text-xs sm:text-sm font-extrabold transition-all shadow-lg flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <span>{isJoiningWithCode ? 'Verificando código...' : 'Entrar al Tablero'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            </div>

            {/* Recent Rooms Visited on This Device (avoid exposing unlisted boards to apprentices) */}
            <div className="mt-5 pt-4 border-t border-white/10 space-y-2">
              {(() => {
                let recentCodes: Array<{ code: string; title: string }> = [];
                try {
                  const raw = typeof window !== 'undefined' ? localStorage.getItem('padlet-recent-rooms') : null;
                  const parsed = raw ? JSON.parse(raw) : [];
                  if (Array.isArray(parsed)) {
                    const validCodes = new Set(boards.map((b) => b.accessCode.toUpperCase()));
                    recentCodes = parsed
                      .filter((r: any) => r?.code && validCodes.has(String(r.code).toUpperCase()))
                      .slice(0, 4);
                  }
                } catch {
                  recentCodes = [];
                }

                if (recentCodes.length === 0) {
                  return (
                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      Solicita el código o enlace directo a tu instructor SENA para ingresar al muro correspondiente.
                    </p>
                  );
                }

                return (
                  <>
                    <p className="text-[10px] text-slate-300 font-bold uppercase tracking-wider">
                      Muros visitados en este equipo:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {recentCodes.map((b) => (
                        <button
                          key={b.code}
                          type="button"
                          onClick={() => {
                            setApprenticeCode(b.code);
                            setCodeError(null);
                          }}
                          className="px-2.5 py-1 bg-white/10 hover:bg-white/20 border border-white/15 rounded-lg text-[10px] font-mono text-emerald-300 hover:text-white transition-colors flex items-center gap-1.5"
                          title={`Entrar a: ${b.title || b.code}`}
                        >
                          <span className="font-bold text-white">{b.code}</span>
                          {b.title && (
                            <span className="text-slate-400 max-w-[110px] truncate">· {b.title.split(':')[0]}</span>
                          )}
                        </button>
                      ))}
                    </div>
                  </>
                );
              })()}
            </div>

          </div>

        </div>

      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-slate-800/80 bg-slate-950/80 text-center py-4 px-4 text-xs text-slate-500">
        <p>Servicio Nacional de Aprendizaje SENA · Colombia · Plataforma de Aprendizaje Colaborativo</p>
      </footer>

    </div>
  );
};
