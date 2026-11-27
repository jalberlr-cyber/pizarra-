import React, { useState, useEffect } from 'react';
import { Post } from '../types/index.ts';
import {
  X,
  Award,
  CheckCircle2,
  XCircle,
  MessageSquareQuote,
  Sparkles,
  Sliders,
  Check,
  AlertTriangle
} from 'lucide-react';

interface GradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  post: Post | null;
  onGradeSubmit: (
    postId: string,
    score: number,
    feedback: string,
    maxScore: number,
    status: 'revisada' | 'pendiente',
    judgment?: 'aprobado' | 'no_aprobado',
    scaleType?: 'numeric_100' | 'binary_sena'
  ) => Promise<void>;
}

export const GradeModal: React.FC<GradeModalProps> = ({
  isOpen,
  onClose,
  post,
  onGradeSubmit
}) => {
  // Mode: 'numeric_100' (0 to 100) or 'binary_sena' (Aprobado / No Aprobado)
  const [scaleType, setScaleType] = useState<'numeric_100' | 'binary_sena'>('numeric_100');
  
  // Numerical score: always 0 to 100
  const [score, setScore] = useState<number>(90);
  const maxScore = 100;

  // SENA Judgment: 'aprobado' (A) or 'no_aprobado' (D)
  const [judgment, setJudgment] = useState<'aprobado' | 'no_aprobado'>('aprobado');

  const [feedback, setFeedback] = useState<string>('');
  const [status, setStatus] = useState<'revisada' | 'pendiente'>('revisada');
  const [loading, setLoading] = useState(false);

  // Sync state whenever post changes
  useEffect(() => {
    if (post) {
      if (post.grade) {
        const existingScore = Math.max(0, Math.min(100, post.grade.score ?? 90));
        setScore(existingScore);
        const existingJudgment = post.grade.judgment || (existingScore >= 70 ? 'aprobado' : 'no_aprobado');
        setJudgment(existingJudgment);
        setScaleType(post.grade.scaleType || (post.grade.judgment ? 'binary_sena' : 'numeric_100'));
        setFeedback(post.grade.feedback ?? '');
      } else {
        setScore(90);
        setJudgment('aprobado');
        setScaleType('numeric_100');
        setFeedback('');
      }
      setStatus('revisada');
    }
  }, [post, isOpen]);

  if (!isOpen || !post) return null;

  // Synchronize score and judgment
  const handleScoreChange = (newScore: number) => {
    const clamped = Math.max(0, Math.min(100, newScore));
    setScore(clamped);
    setJudgment(clamped >= 70 ? 'aprobado' : 'no_aprobado');
  };

  const handleJudgmentSelect = (judg: 'aprobado' | 'no_aprobado') => {
    setJudgment(judg);
    if (judg === 'aprobado') {
      if (score < 70) setScore(100);
    } else {
      if (score >= 70) setScore(50);
    }
  };

  const handleQuickFeedback = (text: string, defaultScore: number, defaultJudg: 'aprobado' | 'no_aprobado') => {
    setFeedback(text);
    setScore(defaultScore);
    setJudgment(defaultJudg);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const finalScore = Math.max(0, Math.min(100, Number(score) || 0));
      const finalJudgment = judgment || (finalScore >= 70 ? 'aprobado' : 'no_aprobado');
      await onGradeSubmit(
        post.id,
        finalScore,
        feedback.trim(),
        100,
        status,
        finalJudgment,
        scaleType
      );
      onClose();
    } finally {
      setLoading(false);
    }
  };

  const isApproved = judgment === 'aprobado' || score >= 70;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg p-6 max-h-[94vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5 text-[#39A900]">
            <div className="p-2 rounded-xl bg-emerald-100 text-[#2c8200]">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 font-display">
                Evaluación & Calificación de Evidencia
              </h2>
              <p className="text-[11px] text-slate-500">
                Criterios de Evaluación y Juicio de Aprendizaje Institucional SENA
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Student & Evidence preview info */}
        <div className="my-4 p-3 bg-slate-50 rounded-xl border border-slate-200">
          <p className="text-xs font-bold text-slate-900 truncate">
            {post.title}
          </p>
          <div className="flex items-center gap-2 text-[11px] text-slate-600 mt-1 flex-wrap">
            <span>Aprendiz: <strong className="text-slate-900">{post.authorName}</strong></span>
            <span aria-hidden="true">·</span>
            <span className="capitalize px-1.5 py-0.2 bg-slate-200/80 rounded font-medium text-slate-700">
              {post.evidenceType}
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          
          {/* Mode Selector: Escala Numérica (0-100) vs Juicio (Aprobado/No Aprobado) */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center justify-between">
              <span>Modalidad de Calificación:</span>
              <span className="text-[10px] text-slate-400 font-normal">Puedes alternar en cualquier momento</span>
            </label>
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => setScaleType('numeric_100')}
                className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                  scaleType === 'numeric_100'
                    ? 'bg-white text-slate-900 shadow-sm border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Sliders className="w-3.5 h-3.5 text-[#39A900]" />
                <span>Puntaje (0 a 100)</span>
              </button>
              <button
                type="button"
                onClick={() => setScaleType('binary_sena')}
                className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                  scaleType === 'binary_sena'
                    ? 'bg-white text-slate-900 shadow-sm border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-[#39A900]" />
                <span>Aprobado / No Aprobado</span>
              </button>
            </div>
          </div>

          {/* Option A: Escala Numérica de 0 a 100 */}
          {scaleType === 'numeric_100' && (
            <div className="p-4 bg-slate-50/80 rounded-xl border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <label className="block text-xs font-bold text-slate-800">
                    Calificación de la Evidencia (0 a 100 puntos)
                  </label>
                  <p className="text-[10px] text-slate-500">
                    Puntaje aprobatorio institucional SENA: 70 a 100 puntos
                  </p>
                </div>
                <div className="flex items-center gap-1 font-mono">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    required
                    value={score}
                    onChange={(e) => handleScoreChange(Number(e.target.value))}
                    className="w-16 px-2 py-1 text-center font-bold text-lg text-slate-900 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#39A900]"
                  />
                  <span className="text-xs text-slate-400 font-bold">/ 100</span>
                </div>
              </div>

              {/* Slider for smooth selection */}
              <input
                type="range"
                min="0"
                max="100"
                step="1"
                value={score}
                onChange={(e) => handleScoreChange(Number(e.target.value))}
                className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-[#39A900]"
              />

              {/* Automatic Institutional Judgment Indicator */}
              <div
                className={`p-2.5 rounded-lg border flex items-center justify-between text-xs font-bold ${
                  score >= 70
                    ? 'bg-emerald-50 border-emerald-300 text-[#2c8200]'
                    : 'bg-rose-50 border-rose-300 text-rose-800'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  {score >= 70 ? (
                    <CheckCircle2 className="w-4 h-4 text-[#39A900]" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-rose-600" />
                  )}
                  <span>
                    Resultado Institucional: <strong>{score >= 70 ? 'APROBADO (A)' : 'NO APROBADO (D)'}</strong>
                  </span>
                </div>
                <span className="text-[11px] font-mono font-normal">
                  {score >= 70 ? 'Competencia alcanzada' : 'Requiere plan de mejora'}
                </span>
              </div>
            </div>
          )}

          {/* Option B: Opción Directa de Aprobado / No Aprobado */}
          {scaleType === 'binary_sena' && (
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-800">
                Juicio Evaluativo SENA:
              </label>
              <div className="grid grid-cols-2 gap-3">
                {/* Aprobado Button */}
                <button
                  type="button"
                  onClick={() => handleJudgmentSelect('aprobado')}
                  className={`p-3.5 rounded-xl border-2 text-left transition-all flex flex-col gap-1.5 ${
                    judgment === 'aprobado'
                      ? 'border-[#39A900] bg-emerald-50/90 shadow-sm ring-1 ring-[#39A900]'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-bold text-xs text-[#2c8200]">
                      <CheckCircle2 className="w-4 h-4 text-[#39A900]" />
                      APROBADO (A)
                    </span>
                    {judgment === 'aprobado' && (
                      <span className="w-5 h-5 rounded-full bg-[#39A900] text-white flex items-center justify-center text-[10px]">
                        ✓
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-600 leading-tight">
                    El aprendiz demuestra el logro del resultado de aprendizaje con calidad y autonomía.
                  </p>
                  <span className="text-[10px] font-mono font-bold text-[#2c8200] mt-0.5">
                    Equivalente: 100 / 100 pts
                  </span>
                </button>

                {/* No Aprobado Button */}
                <button
                  type="button"
                  onClick={() => handleJudgmentSelect('no_aprobado')}
                  className={`p-3.5 rounded-xl border-2 text-left transition-all flex flex-col gap-1.5 ${
                    judgment === 'no_aprobado'
                      ? 'border-rose-500 bg-rose-50/90 shadow-sm ring-1 ring-rose-500'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-bold text-xs text-rose-700">
                      <XCircle className="w-4 h-4 text-rose-600" />
                      NO APROBADO (D)
                    </span>
                    {judgment === 'no_aprobado' && (
                      <span className="w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center text-[10px]">
                        ✓
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-600 leading-tight">
                    No alcanza aún el criterio técnico. Se concertará un plan de mejoramiento pedagógico.
                  </p>
                  <span className="text-[10px] font-mono font-bold text-rose-700 mt-0.5">
                    Equivalente: 50 / 100 pts
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Quick feedback buttons */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1.5 flex items-center gap-1">
              <MessageSquareQuote className="w-3.5 h-3.5 text-[#39A900]" />
              Plantillas de Retroalimentación Rápida:
            </label>
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => handleQuickFeedback('Excelente rigor técnico y metodológico. Evidencia completa, ordenada y con sustento normativo. Cumple con los criterios de evaluación.', 100, 'aprobado')}
                className="w-full text-left p-2 text-[11px] text-slate-700 bg-slate-50 hover:bg-slate-100 rounded-lg border border-slate-200 transition-colors flex items-center justify-between"
              >
                <span>⭐ <strong>Aprobado Sobresaliente (100 pts)</strong> - Calidad técnica y rigor</span>
                <span className="text-[10px] font-bold text-[#2c8200] font-mono">100 pts</span>
              </button>
              <button
                type="button"
                onClick={() => handleQuickFeedback('Cumple satisfactoriamente con los criterios requeridos. Buen análisis técnico e interpretación de la actividad.', 85, 'aprobado')}
                className="w-full text-left p-2 text-[11px] text-slate-700 bg-slate-50 hover:bg-slate-100 rounded-lg border border-slate-200 transition-colors flex items-center justify-between"
              >
                <span>👍 <strong>Aprobado Satisfactorio (85 pts)</strong> - Buen análisis técnico</span>
                <span className="text-[10px] font-bold text-[#2c8200] font-mono">85 pts</span>
              </button>
              <button
                type="button"
                onClick={() => handleQuickFeedback('La evidencia entregada requiere subsanar aspectos técnicos clave. Se programa plan de mejoramiento con fecha de entrega.', 50, 'no_aprobado')}
                className="w-full text-left p-2 text-[11px] text-slate-700 bg-slate-50 hover:bg-slate-100 rounded-lg border border-slate-200 transition-colors flex items-center justify-between"
              >
                <span>⚠️ <strong>No Aprobado / Plan de Mejora (50 pts)</strong> - Requiere ajustes</span>
                <span className="text-[10px] font-bold text-rose-700 font-mono">50 pts</span>
              </button>
            </div>
          </div>

          {/* Feedback Textarea */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Retroalimentación Pedagógica para el Aprendiz *
            </label>
            <textarea
              rows={3}
              required
              placeholder="Escribe las fortalezas detectadas, recomendaciones formativas o el plan de mejoramiento concertado..."
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs leading-relaxed text-slate-900 bg-white font-medium placeholder:text-slate-400 focus:ring-2 focus:ring-[#39A900] resize-none"
            />
          </div>

          {/* Status selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Estado de la Entrega
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setStatus('revisada')}
                className={`py-1.5 px-3 rounded-lg text-xs font-bold border text-center transition-colors ${
                  status === 'revisada'
                    ? 'border-[#39A900] bg-emerald-50 text-[#2c8200]'
                    : 'border-slate-200 text-slate-600'
                }`}
              >
                ✓ Marcada como Revisada
              </button>
              <button
                type="button"
                onClick={() => setStatus('pendiente')}
                className={`py-1.5 px-3 rounded-lg text-xs font-medium border text-center transition-colors ${
                  status === 'pendiente'
                    ? 'border-amber-600 bg-amber-50 text-amber-800 font-bold'
                    : 'border-slate-200 text-slate-600'
                }`}
              >
                ⏳ Dejar como Pendiente
              </button>
            </div>
          </div>

          {/* Actions */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#39A900] hover:bg-[#2c8200] rounded-lg transition-colors shadow-sm flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{loading ? 'Guardando...' : 'Guardar Calificación'}</span>
            </button>
          </div>
        </form>

      </div>
    </div>
  );
};
