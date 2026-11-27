import React, { useState } from 'react';
import { Board, User } from '../types/index.ts';
import { api } from '../services/api.ts';
import {
  Lock,
  KeyRound,
  ArrowRight,
  ShieldCheck,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  GraduationCap
} from 'lucide-react';

interface BoardAccessGateProps {
  board: Board;
  currentUser: User | null;
  onUnlocked: () => void;
  onBack: () => void;
}

export const BoardAccessGate: React.FC<BoardAccessGateProps> = ({
  board,
  currentUser,
  onUnlocked,
  onBack
}) => {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isValidating, setIsValidating] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;

    try {
      setIsValidating(true);
      setError(null);
      const res = await api.validateBoardAccess(board.id, code.trim().toUpperCase());
      if (res.valid) {
        setIsSuccess(true);
        // Persist unlock in session
        if (typeof window !== 'undefined') {
          sessionStorage.setItem(`sena_unlocked_${board.id}`, 'true');
        }
        setTimeout(() => {
          onUnlocked();
        }, 600);
      }
    } catch (err: any) {
      setError(err.message || 'Código de acceso incorrecto. Verifica con tu instructor.');
    } finally {
      setIsValidating(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 sm:p-6 lg:p-8 bg-slate-100">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200/90 shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Top Institutional Header */}
        <div
          className="p-6 text-white text-center relative overflow-hidden"
          style={{
            backgroundColor: board.coverColor || '#39A900',
            backgroundImage: 'linear-gradient(135deg, rgba(0,0,0,0.1) 0%, rgba(0,0,0,0.4) 100%)'
          }}
        >
          <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-md text-white flex items-center justify-center mx-auto mb-3 shadow-sm border border-white/30">
            <Lock className="w-7 h-7 text-white" />
          </div>

          <span className="text-[11px] font-bold uppercase tracking-widest text-white/90 bg-black/25 px-2.5 py-0.5 rounded-full inline-block mb-1.5">
            Muro SENA Protegido
          </span>

          <h2 className="text-xl font-black tracking-tight text-white font-display leading-tight">
            {board.title}
          </h2>

          <p className="text-xs text-white/90 mt-1 line-clamp-1">
            {board.subject} · Instructor: {board.creatorName}
          </p>
        </div>

        {/* Validation Form */}
        <div className="p-6 space-y-5">
          <p className="text-xs text-slate-600 text-center leading-relaxed">
            Este espacio de formación requiere validación con <strong className="text-slate-800">código de acceso institucional</strong> para autorizar la visualización de guías y la entrega de evidencias.
          </p>

          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{error}</span>
            </div>
          )}

          {isSuccess && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>¡Código verificado con éxito! Entrando al aula...</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5 text-center">
                Ingresa el Código de Acceso del Muro
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="Ej. SUSTAIN"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  className="w-full pl-9 pr-4 py-3 border border-slate-300 rounded-xl text-base font-mono uppercase tracking-widest text-center text-slate-900 font-bold focus:outline-none focus:ring-2 focus:ring-[#39A900] focus:border-[#39A900] transition-colors"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isValidating || !code.trim()}
              className="w-full py-3 px-4 text-xs font-bold text-white bg-[#39A900] hover:bg-[#2c8200] disabled:opacity-50 rounded-xl transition-all flex items-center justify-center gap-2 shadow-sm"
            >
              <span>{isValidating ? 'Validando código...' : 'Validar Código e Ingresar'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <button
              onClick={onBack}
              className="text-slate-500 hover:text-slate-800 flex items-center gap-1 font-medium transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Volver a Mis Muros</span>
            </button>

            <span className="text-[11px] text-slate-400">
              SENA Wall Seguro
            </span>
          </div>
        </div>

      </div>
    </div>
  );
};
