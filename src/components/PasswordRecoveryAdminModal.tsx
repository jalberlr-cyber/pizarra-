import React, { useState } from 'react';
import { User } from '../types/index.ts';
import { api } from '../services/api.ts';
import { validatePassword, PASSWORD_MIN_LENGTH } from '../utils/passwordValidation.ts';
import {
  X,
  KeyRound,
  ShieldCheck,
  Lock,
  Copy,
  Check,
  RefreshCw,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  BookOpen,
  GraduationCap,
  Shield,
  UserCheck
} from 'lucide-react';

interface PasswordRecoveryAdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetUser: User | null;
  onSuccess?: (updatedUser: User) => void;
}

export const PasswordRecoveryAdminModal: React.FC<PasswordRecoveryAdminModalProps> = ({
  isOpen,
  onClose,
  targetUser,
  onSuccess
}) => {
  const [activeTab, setActiveTab] = useState<'direct-reset' | 'generate-pin'>('direct-reset');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [resultData, setResultData] = useState<{
    newPassword?: string;
    recoveryCode?: string;
    message: string;
  } | null>(null);
  const [copiedText, setCopiedText] = useState(false);

  if (!isOpen || !targetUser) return null;

  const isAprendiz = targetUser.userType === 'aprendiz' || targetUser.role === 'estudiante';
  const isInstructor = targetUser.userType === 'instructor' || targetUser.role === 'docente';
  const isAdmin = targetUser.userType === 'admin' || targetUser.role === 'admin';

  const handleGenerateRandomPassword = () => {
    const randomDigits = Math.floor(100000 + Math.random() * 900000);
    setNewPassword(`Sena-${randomDigits}*`);
    setShowPassword(true);
  };

  const handleDirectResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const passCheck = validatePassword(newPassword);
    if (!passCheck.valid) {
      setErrorMessage(passCheck.error || `La nueva contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres.`);
      return;
    }

    try {
      setIsLoading(true);
      const res = await api.adminResetUserPassword(targetUser.id, newPassword);
      setResultData({
        newPassword,
        recoveryCode: res.recoveryCode,
        message: res.message || `Contraseña actualizada para ${targetUser.name}`
      });
      if (onSuccess && res.user) {
        onSuccess(res.user);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Error al restablecer la contraseña.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGeneratePinSubmit = async () => {
    setErrorMessage(null);
    try {
      setIsLoading(true);
      // Calls requestPasswordRecovery using apprentice identifier
      const identifier = targetUser.email || targetUser.documentNumber || targetUser.id;
      const res = await api.requestPasswordRecovery(identifier);
      setResultData({
        recoveryCode: res.recoveryCode,
        message: `Código PIN generado exitosamente para ${targetUser.name}`
      });
    } catch (err: any) {
      setErrorMessage(err.message || 'Error al generar el PIN de recuperación.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyCredentials = () => {
    if (!resultData) return;
    const lines = [
      `🏛️ SENA Wall - Credenciales de Acceso Actualizadas`,
      `👤 Usuario: ${targetUser.name}`,
      `📄 Documento: ${targetUser.documentType || 'CC'} ${targetUser.documentNumber || 'N/A'}`,
      `📧 Correo: ${targetUser.email}`,
      targetUser.ficha ? `📌 Ficha: ${targetUser.ficha}` : null,
      resultData.newPassword ? `🔑 Nueva Contraseña: ${resultData.newPassword}` : null,
      resultData.recoveryCode ? `🔢 Código PIN de Recuperación: ${resultData.recoveryCode}` : null,
      `🌐 Ingreso: ${typeof window !== 'undefined' ? window.location.origin : 'SENA Wall'}`
    ].filter(Boolean).join('\n');

    navigator.clipboard.writeText(lines);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2500);
  };

  const handleResetModal = () => {
    setResultData(null);
    setNewPassword('');
    setErrorMessage(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in">
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
        
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-[#00324D] to-[#002235] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#39A900] text-white flex items-center justify-center shadow-xs shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-extrabold font-display">
                  Gestor de Recuperación de Contraseña
                </h2>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  isAprendiz
                    ? 'bg-emerald-100 text-emerald-800'
                    : isInstructor
                    ? 'bg-sky-100 text-sky-800'
                    : 'bg-amber-100 text-amber-800'
                }`}>
                  {isAprendiz ? 'Aprendiz' : isInstructor ? 'Instructor' : 'Admin'}
                </span>
              </div>
              <p className="text-[11px] text-slate-300">
                Servicio Nacional de Aprendizaje SENA · Control de Credenciales
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* User Card Info */}
        <div className="px-6 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={targetUser.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(targetUser.name)}`}
              alt={targetUser.name}
              className="w-10 h-10 rounded-full bg-slate-200 object-cover shrink-0 ring-2 ring-emerald-500/30"
            />
            <div className="min-w-0">
              <p className="font-extrabold text-slate-900 truncate flex items-center gap-1.5">
                <span>{targetUser.name}</span>
                {isAprendiz && <BookOpen className="w-3.5 h-3.5 text-[#39A900] shrink-0" />}
                {isInstructor && <GraduationCap className="w-3.5 h-3.5 text-[#00324D] shrink-0" />}
              </p>
              <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500 mt-0.5">
                <span>{targetUser.email}</span>
                {targetUser.documentNumber && (
                  <span className="font-mono text-slate-600">
                    · {targetUser.documentType || 'CC'} {targetUser.documentNumber}
                  </span>
                )}
                {targetUser.ficha && (
                  <span className="font-mono font-bold text-emerald-800 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                    Ficha {targetUser.ficha}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-4 flex-1">
          {errorMessage && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-center gap-2 animate-in fade-in">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {resultData ? (
            /* SUCCESS RESULT VIEW */
            <div className="space-y-4 animate-in fade-in">
              <div className="p-4 bg-emerald-50 border-2 border-emerald-300 rounded-2xl space-y-3">
                <div className="flex items-center gap-2.5 text-emerald-900 font-extrabold text-sm">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <span>¡Contraseña del Aprendiz Restablecida con Éxito!</span>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  Las nuevas credenciales ya están activas y el usuario puede ingresar inmediatamente a la plataforma o acceder a sus muros de formación.
                </p>

                <div className="p-3 bg-white rounded-xl border border-emerald-200 space-y-2">
                  {resultData.newPassword && (
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 font-semibold">Nueva Contraseña:</span>
                      <span className="font-mono font-black text-sm text-[#00324D] bg-slate-100 px-2.5 py-1 rounded-md border border-slate-200">
                        {resultData.newPassword}
                      </span>
                    </div>
                  )}

                  {resultData.recoveryCode && (
                    <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100">
                      <span className="text-slate-500 font-semibold">Código PIN de Recuperación:</span>
                      <span className="font-mono font-black text-xs text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200">
                        {resultData.recoveryCode}
                      </span>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleCopyCredentials}
                  className="w-full py-2.5 px-4 bg-[#39A900] hover:bg-[#2c8200] text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-2"
                >
                  {copiedText ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>¡Credenciales copiadas al portapapeles!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>Copiar Credenciales para Entregar al Aprendiz</span>
                    </>
                  )}
                </button>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleResetModal}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors"
                >
                  Restablecer otra clave
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 bg-[#00324D] hover:bg-[#002235] text-white rounded-xl text-xs font-bold transition-colors"
                >
                  Finalizar y Cerrar
                </button>
              </div>
            </div>
          ) : (
            /* ACTION TABS VIEW */
            <div className="space-y-4">
              {/* Tab Selector */}
              <div className="flex rounded-xl bg-slate-100 p-1 text-xs">
                <button
                  type="button"
                  onClick={() => setActiveTab('direct-reset')}
                  className={`flex-1 py-1.5 px-3 rounded-lg font-bold transition-all flex items-center justify-center gap-1.5 ${
                    activeTab === 'direct-reset'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5 text-[#39A900]" />
                  <span>Asignar Contraseña Directa</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('generate-pin')}
                  className={`flex-1 py-1.5 px-3 rounded-lg font-bold transition-all flex items-center justify-center gap-1.5 ${
                    activeTab === 'generate-pin'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Emitir Código PIN</span>
                </button>
              </div>

              {activeTab === 'direct-reset' ? (
                /* TAB 1: ASIGNAR CONTRASEÑA DIRECTA */
                <form onSubmit={handleDirectResetSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1 flex items-center justify-between">
                      <span>Nueva Contraseña para el Aprendiz *</span>
                      <button
                        type="button"
                        onClick={handleGenerateRandomPassword}
                        className="text-[11px] font-semibold text-[#39A900] hover:text-emerald-700 flex items-center gap-1"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Generar Clave Aleatoria (Ej: Sena-482910*)</span>
                      </button>
                    </label>

                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder={`Ingresa la nueva contraseña (mínimo ${PASSWORD_MIN_LENGTH} caracteres)`}
                        className="w-full pl-9 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#39A900]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    <p className="text-[10px] text-slate-500 mt-1">
                      El aprendiz podrá usar esta contraseña para ingresar a SENA Wall desde su computador o celular.
                    </p>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="px-5 py-2 bg-[#39A900] hover:bg-[#2c8200] disabled:opacity-60 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-2"
                    >
                      {isLoading ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>Actualizando...</span>
                        </>
                      ) : (
                        <>
                          <KeyRound className="w-4 h-4" />
                          <span>Guardar y Restablecer Clave</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              ) : (
                /* TAB 2: EMITIR CÓDIGO PIN */
                <div className="space-y-4">
                  <div className="p-4 bg-blue-50 border border-blue-200 rounded-xl space-y-2 text-xs">
                    <h4 className="font-bold text-blue-900 flex items-center gap-1.5">
                      <Shield className="w-4 h-4 text-blue-600" />
                      <span>Generación de PIN Institucional</span>
                    </h4>
                    <p className="text-blue-800/80 leading-relaxed">
                      Esta opción genera un código de 6 dígitos (ej. <strong className="font-mono">SENA-582914</strong>). Puedes entregar este código al aprendiz para que él mismo ingrese al portal, elija su propia clave y mantenga su privacidad.
                    </p>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={handleGeneratePinSubmit}
                      disabled={isLoading}
                      className="px-5 py-2 bg-[#00324D] hover:bg-[#002235] disabled:opacity-60 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-2"
                    >
                      {isLoading ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>Generando PIN...</span>
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="w-4 h-4 text-emerald-400" />
                          <span>Generar Código PIN para Aprendiz</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

      </div>
    </div>
  );
};
