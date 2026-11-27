import React, { useState } from 'react';
import { X, KeyRound, ArrowRight } from 'lucide-react';

interface JoinBoardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onJoin: (code: string) => Promise<void>;
}

export const JoinBoardModal: React.FC<JoinBoardModalProps> = ({
  isOpen,
  onClose,
  onJoin
}) => {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;

    setLoading(true);
    setError(null);

    try {
      await onJoin(code.trim().toUpperCase());
      setCode('');
      onClose();
    } catch (err: any) {
      setError(err.message || 'Código incorrecto o no encontrado');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2 text-[#39A900]">
            <KeyRound className="w-5 h-5" />
            <h2 className="text-base font-bold text-slate-900 font-display">
              Unirse a un Muro SENA
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed mb-4">
          Ingresa el código proporcionado por tu instructor (ej. <span className="font-mono font-semibold text-slate-800">SUSTAIN</span>, <span className="font-mono font-semibold text-slate-800">ADSO-2026</span> o <span className="font-mono font-semibold text-slate-800">BIO202</span>) para acceder al muro, revisar guías de aprendizaje y entregar evidencias.
        </p>

        {error && (
          <div className="mb-4 p-2.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Código de Acceso SENA
            </label>
            <input
              type="text"
              required
              autoFocus
              placeholder="SUSTAIN"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-base font-mono uppercase tracking-widest text-center text-slate-900 bg-white font-bold placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#39A900] focus:border-[#39A900] transition-colors"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading || !code.trim()}
              className="px-4 py-2 text-xs font-bold text-white bg-[#39A900] hover:bg-[#2c8200] disabled:opacity-50 rounded-lg transition-colors flex items-center gap-1.5 shadow-xs"
            >
              <span>{loading ? 'Buscando muro...' : 'Acceder al Muro'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
