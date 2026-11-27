import React, { useState } from 'react';
import { User, UserRole, RegisterRequest, PasswordRecoveryResponse } from '../types/index.ts';
import { api } from '../services/api.ts';
import {
  validatePassword,
  normalizePassword,
  PASSWORD_MIN_LENGTH
} from '../utils/passwordValidation.ts';
import {
  X,
  Lock,
  Mail,
  User as UserIcon,
  ShieldCheck,
  GraduationCap,
  BookOpen,
  ArrowRight,
  Eye,
  EyeOff,
  Building,
  MapPin,
  FileCheck2,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Shield,
  KeyRound,
  Copy,
  Check,
  ArrowLeft
} from 'lucide-react';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (user: User) => void;
  initialRole?: UserRole;
  initialMode?: 'login' | 'register' | 'recovery';
  restrictionMessage?: string | null;
}

const SENA_REGIONALES = [
  'Regional Distrito Capital',
  'Regional Antioquia',
  'Regional Valle',
  'Regional Santander',
  'Regional Atlántico',
  'Regional Bolívar',
  'Regional Cundinamarca',
  'Regional Caldas',
  'Regional Risaralda',
  'Regional Tolima',
  'Regional Huila',
  'Regional Boyacá',
  'Regional Nariño',
  'Regional Norte de Santander'
];

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onLoginSuccess,
  initialRole = 'docente',
  initialMode = 'login',
  restrictionMessage
}) => {
  const [mode, setMode] = useState<'login' | 'register' | 'recovery' | 'setup-password'>(initialMode);
  const [role, setRole] = useState<UserRole>(initialRole);
  const [showPassword, setShowPassword] = useState(false);

  // Login Form State
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Initial Password Setup State (for migrated accounts without a saved password)
  const [setupEmail, setSetupEmail] = useState('');
  const [setupDocNumber, setSetupDocNumber] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupPasswordConfirm, setSetupPasswordConfirm] = useState('');
  const [showSetupPassword, setShowSetupPassword] = useState(false);

  // Recovery Form State
  const [recoveryIdentifier, setRecoveryIdentifier] = useState('');
  const [recoveryStep, setRecoveryStep] = useState<'request' | 'reset'>('request');
  const [recoveryCodeInput, setRecoveryCodeInput] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [recoveryData, setRecoveryData] = useState<PasswordRecoveryResponse | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Register Form State
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regDocument, setRegDocument] = useState('');
  const [regRegional, setRegRegional] = useState('Regional Distrito Capital');
  const [regCenter, setRegCenter] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regPasswordConfirm, setRegPasswordConfirm] = useState('');

  // Feedback State
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  React.useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setRole('docente');
      setErrorMessage(null);
      setSuccessMessage(null);
    }
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  const isEmailInstitutional = (email: string) => {
    const clean = (email || '').trim().toLowerCase();
    return clean.endsWith('@sena.edu.co') || clean.endsWith('@misena.edu.co') || clean.endsWith('@soy.sena.edu.co');
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!loginIdentifier.trim()) {
      setErrorMessage('Por favor ingresa tu correo institucional o número de documento.');
      return;
    }
    if (!loginPassword) {
      setErrorMessage('Por favor ingresa tu contraseña.');
      return;
    }

    try {
      setIsLoading(true);
      const res = await api.login(loginIdentifier.trim(), loginPassword);
      setSuccessMessage(res.message);
      setTimeout(() => {
        onLoginSuccess(res.user);
        onClose();
      }, 500);
    } catch (err: any) {
      if (err?.code === 'PASSWORD_SETUP_REQUIRED' || err?.requiresPasswordSetup) {
        const cleanId = loginIdentifier.trim();
        if (cleanId.includes('@')) {
          setSetupEmail(cleanId);
          setSetupDocNumber('');
        } else {
          setSetupDocNumber(cleanId);
          setSetupEmail('');
        }
        setSetupPassword('');
        setSetupPasswordConfirm('');
        setErrorMessage(null);
        setSuccessMessage(null);
        setMode('setup-password');
        return;
      }
      setErrorMessage(err.message || 'Credenciales incorrectas. Verifica tus datos de acceso.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSetupPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!setupEmail.trim() || !setupEmail.includes('@')) {
      setErrorMessage('Ingresa el correo electrónico registrado en tu cuenta.');
      return;
    }
    if (!setupDocNumber.trim()) {
      setErrorMessage('Ingresa tu número de documento registrado.');
      return;
    }
    const passCheck = validatePassword(setupPassword);
    if (!passCheck.valid) {
      setErrorMessage(passCheck.error || `La contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres.`);
      return;
    }
    if (normalizePassword(setupPassword) !== normalizePassword(setupPasswordConfirm)) {
      setErrorMessage('Las contraseñas no coinciden.');
      return;
    }

    try {
      setIsLoading(true);
      const res = await api.setupInitialPassword({
        email: setupEmail.trim(),
        documentNumber: setupDocNumber.trim(),
        newPassword: setupPassword
      });
      setSuccessMessage(res.message || 'Contraseña configurada con éxito.');
      setTimeout(() => {
        onLoginSuccess(res.user);
        onClose();
      }, 600);
    } catch (err: any) {
      setErrorMessage(err.message || 'No se pudo configurar tu contraseña.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRequestRecoverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    const clean = recoveryIdentifier.trim();
    if (!clean) {
      setErrorMessage('Ingresa tu correo institucional o número de documento.');
      return;
    }
    try {
      setIsLoading(true);
      const res = await api.requestPasswordRecovery(clean);
      setRecoveryData(res);
      if (res.recoveryCode) {
        setRecoveryCodeInput(res.recoveryCode);
      }
      setSuccessMessage(res.message);
      setRecoveryStep('reset');
    } catch (err: any) {
      setErrorMessage(err.message || 'No se encontró la cuenta con estos datos.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    if (!recoveryCodeInput.trim()) {
      setErrorMessage('Ingresa el código de verificación emitido.');
      return;
    }
    const passCheck = validatePassword(newPasswordInput);
    if (!passCheck.valid) {
      setErrorMessage(passCheck.error || `La nueva contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres.`);
      return;
    }
    if (normalizePassword(newPasswordInput) !== normalizePassword(confirmPasswordInput)) {
      setErrorMessage('Las contraseñas no coinciden.');
      return;
    }
    try {
      setIsLoading(true);
      const res = await api.resetPassword({
        identifier: recoveryIdentifier.trim(),
        verificationCode: recoveryCodeInput.trim(),
        newPassword: newPasswordInput
      });
      setSuccessMessage(res.message || 'Contraseña actualizada con éxito.');
      if (res.user) {
        setTimeout(() => {
          onLoginSuccess(res.user!);
          onClose();
        }, 1200);
      } else {
        setTimeout(() => {
          setMode('login');
          setRecoveryStep('request');
        }, 1500);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Error al restablecer la contraseña.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyRecoveryCode = () => {
    if (!recoveryData?.recoveryCode) return;
    navigator.clipboard.writeText(recoveryData.recoveryCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!regName.trim() || regName.trim().length < 3) {
      setErrorMessage('Ingresa tus nombres y apellidos completos.');
      return;
    }
    if (!regEmail.trim() || !regEmail.includes('@')) {
      setErrorMessage('Ingresa una dirección de correo válida.');
      return;
    }
    const passCheck = validatePassword(regPassword);
    if (!passCheck.valid) {
      setErrorMessage(passCheck.error || `La contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres.`);
      return;
    }
    if (normalizePassword(regPassword) !== normalizePassword(regPasswordConfirm)) {
      setErrorMessage('Las contraseñas no coinciden.');
      return;
    }

    try {
      setIsLoading(true);
      const payload: RegisterRequest = {
        name: regName.trim(),
        email: regEmail.trim(),
        password: regPassword,
        role,
        userType: role === 'docente' ? 'instructor' : 'aprendiz',
        documentNumber: regDocument.trim(),
        regional: regRegional,
        center: regCenter.trim() || (role === 'docente' ? 'Centro de Formación SENA' : 'Ficha de Aprendizaje'),
        ficha: role === 'estudiante' && regCenter.trim().startsWith('Ficha') ? regCenter.trim().replace('Ficha', '').trim() : undefined
      };

      const res = await api.register(payload);
      setSuccessMessage('¡Cuenta creada exitosamente! Ingresando...');
      setTimeout(() => {
        onLoginSuccess(res.user);
        onClose();
      }, 600);
    } catch (err: any) {
      setErrorMessage(err.message || 'Error al registrar usuario.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden">
        
        {/* Modal Header */}
        <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white border border-slate-200/80 p-1 flex items-center justify-center shadow-xs shrink-0">
              <img
                src="/assets/aistudio/images_20390431.png"
                alt="Logo SENA"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black tracking-tight text-slate-900 font-display">
                  SENA <span className="text-[#39A900]">Wall</span>
                </h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#00324D]/10 text-[#00324D] uppercase">
                  Acceso Institucional
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Inicio de sesión y registro de cuenta de Instructor SENA
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/60 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Restriction Alert if prompted */}
        {restrictionMessage && (
          <div className="bg-amber-50 border-b border-amber-200 px-6 py-3 flex items-start gap-2.5 text-xs text-amber-900">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <p className="leading-snug">{restrictionMessage}</p>
          </div>
        )}

        {/* Tab switchers: Login vs Register vs Recuperar */}
        <div className="px-6 pt-4 pb-2 border-b border-slate-100 flex items-center gap-3">
          <button
            onClick={() => {
              setMode('login');
              setErrorMessage(null);
            }}
            className={`pb-2.5 text-xs font-bold transition-all relative ${
              mode === 'login'
                ? 'text-[#39A900] border-b-2 border-[#39A900]'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Iniciar Sesión
          </button>
          <button
            onClick={() => {
              setMode('register');
              setErrorMessage(null);
            }}
            className={`pb-2.5 text-xs font-bold transition-all relative ${
              mode === 'register'
                ? 'text-[#39A900] border-b-2 border-[#39A900]'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Crear Cuenta de Usuario
          </button>
          <button
            onClick={() => {
              setRecoveryIdentifier(loginIdentifier);
              setMode('recovery');
              setErrorMessage(null);
              setSuccessMessage(null);
            }}
            className={`pb-2.5 text-xs font-bold transition-all relative flex items-center gap-1.5 ${
              mode === 'recovery'
                ? 'text-[#00324D] border-b-2 border-[#00324D]'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5 text-[#39A900]" />
            <span>Recuperar Contraseña</span>
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          
          {/* Feedback Messages */}
          {errorMessage && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{successMessage}</span>
            </div>
          )}

          {mode === 'login' ? (
            /* --- LOGIN FORM --- */
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Correo Institucional o N° de Documento *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    required
                    placeholder="instructor.garcia@sena.edu.co o 1014283948"
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    className="w-full pl-9 pr-3.5 py-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#39A900] focus:border-[#39A900] transition-colors"
                  />
                </div>
                {loginIdentifier && isEmailInstitutional(loginIdentifier) && (
                  <div className="flex items-center gap-1.5 mt-1.5 text-[11px] font-semibold text-[#2c8200] bg-emerald-50 px-2 py-0.5 rounded">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>✓ Correo institucional SENA detectado</span>
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-700">
                    Contraseña *
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setRecoveryIdentifier(loginIdentifier);
                      setMode('recovery');
                      setErrorMessage(null);
                      setSuccessMessage(null);
                    }}
                    className="text-[11px] font-semibold text-[#39A900] hover:text-[#2c8200] hover:underline flex items-center gap-1"
                  >
                    <KeyRound className="w-3 h-3" />
                    <span>¿Olvidaste tu contraseña?</span>
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder="Introduce tu contraseña"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="w-full pl-9 pr-10 py-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#39A900] focus:border-[#39A900] transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 p-0.5"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 px-4 text-xs font-bold text-white bg-[#39A900] hover:bg-[#2c8200] disabled:opacity-60 rounded-xl transition-all flex items-center justify-center gap-2 shadow-sm mt-2"
              >
                <span>{isLoading ? 'Verificando...' : 'Ingresar a SENA Wall'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          ) : mode === 'setup-password' ? (
            /* --- INITIAL PASSWORD SETUP FOR EXISTING ACCOUNTS --- */
            <form onSubmit={handleSetupPasswordSubmit} className="space-y-4 animate-in fade-in duration-200">
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-[#39A900]/15 flex items-center justify-center shrink-0 mt-0.5">
                  <ShieldCheck className="w-4 h-4 text-[#39A900]" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900">
                    Define tu nueva contraseña de acceso
                  </h4>
                  <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                    Tu cuenta existente requiere definir una contraseña en el sistema actualizado. Confirma tu correo y número de documento para crearla.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Correo Registrado *
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="tu.correo@sena.edu.co"
                    value={setupEmail}
                    onChange={(e) => setSetupEmail(e.target.value)}
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#39A900]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    N° de Documento Registrado *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. 1065588788"
                    value={setupDocNumber}
                    onChange={(e) => setSetupDocNumber(e.target.value)}
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#39A900]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Nueva Contraseña * (Mínimo {PASSWORD_MIN_LENGTH} caracteres)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type={showSetupPassword ? 'text' : 'password'}
                    required
                    placeholder="Mínimo 8 caracteres (acepta espacios, tildes y símbolos)"
                    value={setupPassword}
                    onChange={(e) => setSetupPassword(e.target.value)}
                    className="w-full pl-9 pr-10 py-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#39A900]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSetupPassword(!showSetupPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 p-0.5"
                  >
                    {showSetupPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Confirmar Nueva Contraseña *
                </label>
                <input
                  type={showSetupPassword ? 'text' : 'password'}
                  required
                  placeholder="Repite tu nueva contraseña"
                  value={setupPasswordConfirm}
                  onChange={(e) => setSetupPasswordConfirm(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#39A900]"
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="flex-1 py-3 px-4 bg-[#39A900] hover:bg-[#2c8200] text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{isLoading ? 'Guardando...' : 'Guardar Contraseña e Ingresar'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMessage(null);
                  }}
                  className="py-3 px-3 border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold"
                >
                  Volver
                </button>
              </div>
            </form>
          ) : mode === 'recovery' ? (
            /* --- RECOVERY FORM GESTOR --- */
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-[#39A900]/15 flex items-center justify-center shrink-0 mt-0.5">
                  <KeyRound className="w-4 h-4 text-[#39A900]" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900">
                    Gestor de Recuperación de Contraseña
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                    {recoveryStep === 'request'
                      ? 'Ingresa tu correo institucional o número de documento para buscar tu cuenta y generar tu código de verificación.'
                      : 'Ingresa el código emitido y define tu nueva contraseña de acceso institucional.'}
                  </p>
                </div>
              </div>

              {recoveryStep === 'request' ? (
                <form onSubmit={handleRequestRecoverySubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Correo Institucional o Documento de Identidad *
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        type="text"
                        required
                        placeholder="Ej: instructor.garcia@sena.edu.co o 1014283948"
                        value={recoveryIdentifier}
                        onChange={(e) => setRecoveryIdentifier(e.target.value)}
                        className="w-full pl-9 pr-3.5 py-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#39A900]"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="flex-1 py-2.5 px-4 bg-[#39A900] hover:bg-[#2c8200] text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-1.5 disabled:opacity-60"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>{isLoading ? 'Buscando...' : 'Validar Identidad & Generar Código'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode('login')}
                      className="py-2.5 px-3 border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold"
                    >
                      Cancelar
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
                  {recoveryData && (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Titular de cuenta:</span>
                        <span className="font-bold text-slate-900">{recoveryData.userName}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Correo enlazado:</span>
                        <span className="font-mono text-emerald-700">{recoveryData.maskedEmail}</span>
                      </div>
                      {recoveryData.recoveryCode && (
                        <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                          <div>
                            <span className="text-[10px] text-slate-400 block">Código Emitido:</span>
                            <span className="text-sm font-mono font-black text-amber-700 tracking-wider">
                              {recoveryData.recoveryCode}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={handleCopyRecoveryCode}
                            className="px-2 py-0.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded text-[10px] font-semibold flex items-center gap-1"
                          >
                            {copiedCode ? <Check className="w-3 h-3 text-[#39A900]" /> : <Copy className="w-3 h-3" />}
                            <span>{copiedCode ? 'Copiado' : 'Copiar'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Código de Verificación *
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        type="text"
                        required
                        placeholder="Ej: SENA-583920"
                        value={recoveryCodeInput}
                        onChange={(e) => setRecoveryCodeInput(e.target.value.toUpperCase())}
                        className="w-full pl-9 pr-3.5 py-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm font-mono font-bold tracking-wider focus:outline-none focus:ring-2 focus:ring-[#39A900]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Nueva Contraseña * (Mínimo {PASSWORD_MIN_LENGTH} caracteres)
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        required
                        placeholder="Mínimo 8 caracteres (acepta espacios, tildes y símbolos)"
                        value={newPasswordInput}
                        onChange={(e) => setNewPasswordInput(e.target.value)}
                        className="w-full pl-9 pr-10 py-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#39A900]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 p-0.5"
                      >
                        {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Confirmar Nueva Contraseña *
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        required
                        placeholder="Repite tu nueva contraseña"
                        value={confirmPasswordInput}
                        onChange={(e) => setConfirmPasswordInput(e.target.value)}
                        className="w-full pl-9 pr-10 py-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#39A900]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 p-0.5"
                      >
                        {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2">
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="flex-1 py-3 px-4 bg-[#39A900] hover:bg-[#2c8200] text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>{isLoading ? 'Actualizando...' : 'Guardar Nueva Contraseña e Ingresar'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRecoveryStep('request')}
                      className="py-3 px-3 border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold"
                    >
                      Volver
                    </button>
                  </div>
                </form>
              )}
            </div>
          ) : (
            /* --- REGISTER FORM (INSTRUCTOR) --- */
            <form onSubmit={handleRegisterSubmit} className="space-y-4">
              
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-xs text-emerald-950 font-medium">
                <GraduationCap className="w-4 h-4 text-[#39A900] shrink-0" />
                <span>Registro de cuenta con rol de <strong>Instructor</strong> para crear y calificar tableros.</span>
              </div>

              {/* Names and document number */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Nombres y Apellidos *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Ing. Carlos Mendoza"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#39A900] focus:border-[#39A900]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    N° de Documento / Cédula *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. 1024567890"
                    value={regDocument}
                    onChange={(e) => setRegDocument(e.target.value)}
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#39A900] focus:border-[#39A900]"
                  />
                </div>
              </div>

              {/* Email with institutional validation badge */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center justify-between">
                  <span>Correo Electrónico *</span>
                  {role === 'docente' && (
                    <span className="text-[10px] text-slate-400 font-normal">
                      Preferiblemente institucional (@sena.edu.co)
                    </span>
                  )}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="email"
                    required
                    placeholder={role === 'docente' ? 'tu.nombre@sena.edu.co' : 'tu.usuario@misena.edu.co'}
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    className="w-full pl-9 pr-3.5 py-2.5 border border-slate-300 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#39A900] focus:border-[#39A900]"
                  />
                </div>
                {regEmail && (
                  <div className="mt-1.5">
                    {isEmailInstitutional(regEmail) ? (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#2c8200] bg-emerald-50 px-2 py-0.5 rounded">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>✓ Correo institucional SENA verificado</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                        <AlertCircle className="w-3.5 h-3.5" />
                        <span>Cuenta con correo personal/externo (habilitada con datos básicos)</span>
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Regional & Center */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Regional SENA
                  </label>
                  <select
                    value={regRegional}
                    onChange={(e) => setRegRegional(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[#39A900]"
                  >
                    {SENA_REGIONALES.map((reg) => (
                      <option key={reg} value={reg}>
                        {reg}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {role === 'docente' ? 'Centro de Formación' : 'Ficha / Programa'}
                  </label>
                  <input
                    type="text"
                    placeholder={role === 'docente' ? 'Ej. Centro de Servicios Financieros' : 'Ej. Ficha 2825482 - ADSO'}
                    value={regCenter}
                    onChange={(e) => setRegCenter(e.target.value)}
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#39A900]"
                  />
                </div>
              </div>

              {/* Password and confirmation */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Contraseña * (Mínimo {PASSWORD_MIN_LENGTH} caracteres)
                  </label>
                  <input
                    type="password"
                    required
                    placeholder="Mínimo 8 caracteres (espacios, tildes, símbolos)"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#39A900]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Confirmar Contraseña *
                  </label>
                  <input
                    type="password"
                    required
                    placeholder="Repite la contraseña"
                    value={regPasswordConfirm}
                    onChange={(e) => setRegPasswordConfirm(e.target.value)}
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#39A900]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 px-4 text-xs font-bold text-white bg-[#39A900] hover:bg-[#2c8200] disabled:opacity-60 rounded-xl transition-all flex items-center justify-center gap-2 shadow-sm mt-2"
              >
                <span>{isLoading ? 'Registrando cuenta...' : 'Crear Cuenta y Comenzar'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

        </div>

      </div>
    </div>
  );
};
