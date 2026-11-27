import React, { useState } from 'react';
import { Board, EvaluationRubric, GenerateRubricRequest, User } from '../types/index.ts';
import { api } from '../services/api.ts';
import {
  Sparkles,
  X,
  BookOpen,
  Award,
  CheckCircle2,
  Copy,
  Check,
  Download,
  Printer,
  Share2,
  RefreshCw,
  AlertCircle,
  FileText,
  Layers,
  ChevronRight,
  ShieldCheck,
  Send
} from 'lucide-react';

interface RubricGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  board?: Board | null;
  allBoards?: Board[];
  currentUser?: User | null;
  onMaterialAttached?: () => void;
}

export const RubricGeneratorModal: React.FC<RubricGeneratorModalProps> = ({
  isOpen,
  onClose,
  board,
  allBoards = [],
  currentUser,
  onMaterialAttached
}) => {
  const [selectedBoardId, setSelectedBoardId] = useState<string>(board?.id || (allBoards[0]?.id || ''));
  const currentBoard = (board?.id === selectedBoardId ? board : allBoards.find(b => b.id === selectedBoardId)) || board;

  const [boardTitle, setBoardTitle] = useState(currentBoard?.title || '');
  const [boardSubject, setBoardSubject] = useState(currentBoard?.subject || '');
  const [boardDescription, setBoardDescription] = useState(currentBoard?.description || '');
  const [competencies, setCompetencies] = useState(
    '220501096 - Desarrollar la solución de software según diseño y metodología'
  );
  const [learningObjectives, setLearningObjectives] = useState(
    'Construir y validar componentes de software interactivos aplicando estándares de accesibilidad y buenas prácticas de codificación'
  );
  const [targetFicha, setTargetFicha] = useState(currentBoard?.tags?.[0] || 'Ficha 2721450 - ADSO');
  const [evidenceTypes, setEvidenceTypes] = useState<string[]>(['Conocimiento', 'Desempeño', 'Producto']);
  const [customInstructions, setCustomInstructions] = useState(
    'Enfocar los criterios en calidad técnica, modularidad de código y trabajo colaborativo en el muro institucional.'
  );

  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedRubric, setGeneratedRubric] = useState<EvaluationRubric | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isAttaching, setIsAttaching] = useState(false);
  const [attachedSuccess, setAttachedSuccess] = useState(false);
  const [copied, setCopied] = useState(false);

  // Sync board fields when selected board changes
  const handleBoardSelect = (boardId: string) => {
    setSelectedBoardId(boardId);
    const b = allBoards.find(x => x.id === boardId) || board;
    if (b) {
      setBoardTitle(b.title);
      setBoardSubject(b.subject);
      setBoardDescription(b.description || '');
    }
  };

  const handleGenerate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!boardTitle.trim()) {
      setError('Por favor indica el título del muro o actividad formativa.');
      return;
    }

    setIsGenerating(true);
    setError(null);
    setAttachedSuccess(false);

    try {
      const payload: GenerateRubricRequest = {
        boardId: currentBoard?.id || selectedBoardId,
        boardTitle: boardTitle.trim(),
        boardSubject: boardSubject.trim(),
        boardDescription: boardDescription.trim(),
        competencies: competencies.trim(),
        learningObjectives: learningObjectives.trim(),
        targetFicha: targetFicha.trim(),
        evidenceTypes,
        customInstructions: customInstructions.trim()
      };

      const rubric = await api.generateRubric(payload);
      setGeneratedRubric(rubric);
    } catch (err: any) {
      console.error('Error generating rubric:', err);
      setError(err.message || 'No fue posible generar la rúbrica con Gemini. Verifica tu conexión.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleAttachToBoard = async () => {
    if (!generatedRubric) return;
    const targetId = currentBoard?.id || selectedBoardId;
    if (!targetId) {
      setError('Debes seleccionar un muro para adjuntar la rúbrica.');
      return;
    }

    setIsAttaching(true);
    try {
      const authorName = currentUser?.name || currentBoard?.creatorName || 'Instructor SENA';
      const authorId = currentUser?.id || currentBoard?.creatorId || 'user-docente-1';
      const authorRole = currentUser?.role || 'docente';
      await api.attachRubricToBoard(generatedRubric, targetId, {
        authorId,
        authorName,
        authorRole
      });
      setAttachedSuccess(true);
      if (onMaterialAttached) {
        onMaterialAttached();
      }
    } catch (err: any) {
      setError(err.message || 'Error al incorporar la rúbrica al muro.');
    } finally {
      setIsAttaching(false);
    }
  };

  const handleCopyText = () => {
    if (!generatedRubric) return;

    let text = `# ${generatedRubric.title}\n`;
    text += `**Competencia SENA:** ${generatedRubric.competency}\n`;
    text += `**Resultado de Aprendizaje (RAP):** ${generatedRubric.learningOutcome}\n\n`;
    text += `*${generatedRubric.summary}*\n\n`;
    text += `## Criterios de Evaluación y Niveles de Desempeño (Total: ${generatedRubric.totalWeight}%)\n\n`;

    generatedRubric.criteria.forEach((c, i) => {
      text += `### ${i + 1}. ${c.name} (${c.weightPercentage}% - Evidencia de ${c.evidenceType})\n`;
      text += `- **Descripción:** ${c.description}\n`;
      text += `- **Excelente (${c.levels.excelente.scoreRange}):** ${c.levels.excelente.description}\n`;
      text += `- **Bueno (${c.levels.bueno.scoreRange}):** ${c.levels.bueno.description}\n`;
      text += `- **Aceptable (${c.levels.aceptable.scoreRange}):** ${c.levels.aceptable.description}\n`;
      text += `- **Deficiente (${c.levels.deficiente.scoreRange}):** ${c.levels.deficiente.description}\n\n`;
    });

    if (generatedRubric.pedagogicalRecommendations?.length) {
      text += `## Recomendaciones Pedagógicas Institucionales\n`;
      generatedRubric.pedagogicalRecommendations.forEach((r, i) => {
        text += `${i + 1}. ${r}\n`;
      });
      text += `\n`;
    }

    text += `*${generatedRubric.senaGuidelines}*\n`;

    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handlePrint = () => {
    window.print();
  };

  const toggleEvidenceType = (type: string) => {
    if (evidenceTypes.includes(type)) {
      if (evidenceTypes.length > 1) {
        setEvidenceTypes(evidenceTypes.filter(t => t !== type));
      }
    } else {
      setEvidenceTypes([...evidenceTypes, type]);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        
        {/* Header */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-[#00324D] via-[#00476e] to-[#00324D] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 ring-1 ring-white/20 flex items-center justify-center shadow-inner">
              <Sparkles className="w-5 h-5 text-yellow-300 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold font-display tracking-tight text-white flex items-center gap-2">
                  <span>Generador de Rúbricas de Evaluación SENA</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                    Gemini 3.8 Flash
                  </span>
                </h2>
              </div>
              <p className="text-xs text-slate-300">
                Diseño curricular automatizado para instructores: genera matrices pedagógicas por competencias laborales y tipos de evidencia.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-white/70 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-6">
          {error && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {attachedSuccess && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="font-semibold">
                  ¡Rúbrica incorporada con éxito! Ya está disponible en la sección "Guías & Videos" del muro para todos los aprendices.
                </span>
              </div>
              <button
                onClick={() => setAttachedSuccess(false)}
                className="text-xs text-emerald-700 underline font-semibold"
              >
                Cerrar aviso
              </button>
            </div>
          )}

          {/* If no rubric generated yet: Prompt Form */}
          {!generatedRubric ? (
            <form onSubmit={handleGenerate} className="space-y-4">
              <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-[#39A900]" />
                    <span>Datos del Muro de Formación SENA</span>
                  </h3>
                  {allBoards.length > 0 && (
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-500">Muro asociado:</span>
                      <select
                        value={selectedBoardId}
                        onChange={(e) => handleBoardSelect(e.target.value)}
                        className="text-xs font-semibold bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#39A900]"
                      >
                        {allBoards.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Título de la Actividad / Muro *
                    </label>
                    <input
                      type="text"
                      required
                      value={boardTitle}
                      onChange={(e) => setBoardTitle(e.target.value)}
                      placeholder="Ej. Sistema de Información SENA Wall o Aula de Ciudades Sostenibles"
                      className="w-full text-xs text-slate-900 bg-white font-medium placeholder:text-slate-500 px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#39A900]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Programa / Asignatura SENA
                    </label>
                    <input
                      type="text"
                      value={boardSubject}
                      onChange={(e) => setBoardSubject(e.target.value)}
                      placeholder="Ej. Análisis y Desarrollo de Software - ADSO"
                      className="w-full text-xs text-slate-900 bg-white font-medium placeholder:text-slate-500 px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#39A900]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Descripción / Enfoque de la Evidencia
                  </label>
                  <textarea
                    rows={2}
                    value={boardDescription}
                    onChange={(e) => setBoardDescription(e.target.value)}
                    placeholder="Describe qué actividad realizan los aprendices en el muro..."
                    className="w-full text-xs text-slate-900 bg-white font-medium placeholder:text-slate-500 px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#39A900]"
                  />
                </div>
              </div>

              {/* Competencias y Resultados de Aprendizaje */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-amber-500" />
                  <span>Alineación Pedagógica FPI (Competencias & RAP)</span>
                </h3>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Norma o Competencia Laboral SENA *
                  </label>
                  <input
                    type="text"
                    required
                    value={competencies}
                    onChange={(e) => setCompetencies(e.target.value)}
                    placeholder="Código y nombre de la competencia (Ej. 220501096 - Desarrollar la solución de software...)"
                    className="w-full text-xs text-slate-900 bg-white font-medium placeholder:text-slate-500 px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#39A900]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Resultado de Aprendizaje (RAP) / Objetivos de Aprendizaje *
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={learningObjectives}
                    onChange={(e) => setLearningObjectives(e.target.value)}
                    placeholder="Logros específicos que el aprendiz debe evidenciar en el muro..."
                    className="w-full text-xs text-slate-900 bg-white font-medium placeholder:text-slate-500 px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#39A900]"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Tipos de Evidencia SENA a Evaluar:
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {['Conocimiento', 'Desempeño', 'Producto'].map((type) => {
                        const isSelected = evidenceTypes.includes(type);
                        return (
                          <button
                            type="button"
                            key={type}
                            onClick={() => toggleEvidenceType(type)}
                            className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 border ${
                              isSelected
                                ? 'bg-[#39A900] text-white border-[#39A900]'
                                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-white" />
                            <span>{type}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Ficha de Formación
                    </label>
                    <input
                      type="text"
                      value={targetFicha}
                      onChange={(e) => setTargetFicha(e.target.value)}
                      placeholder="Ej. Ficha 2721450"
                      className="w-full text-xs text-slate-900 bg-white font-medium placeholder:text-slate-500 px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#39A900]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Criterios Específicos o Énfasis Pedagógico (Opcional)
                  </label>
                  <input
                    type="text"
                    value={customInstructions}
                    onChange={(e) => setCustomInstructions(e.target.value)}
                    placeholder="Ej. Priorizar trabajo en equipo, accesibilidad web, puntualidad de entrega..."
                    className="w-full text-xs text-slate-900 bg-white font-medium placeholder:text-slate-500 px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#39A900]"
                  />
                </div>
              </div>

              {/* Action Submit */}
              <div className="pt-2 flex items-center justify-between">
                <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#39A900]" />
                  <span>Basado en el Estatuto de la Formación Profesional Integral del SENA.</span>
                </p>

                <button
                  type="submit"
                  disabled={isGenerating}
                  className="px-5 py-2.5 rounded-xl font-bold text-xs text-white bg-gradient-to-r from-[#39A900] via-[#2c8200] to-[#00324D] hover:opacity-95 transition-all shadow-md flex items-center gap-2 disabled:opacity-50"
                >
                  {isGenerating ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Analizando objetivos y generando con Gemini...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 text-yellow-300" />
                      <span>Generar Rúbrica Pedagógica con IA</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          ) : (
            /* Rendered Generated Rubric */
            <div className="space-y-5" id="printable-rubric">
              {/* Header Card */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 sm:p-5 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-[#39A900]/10 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none" />
                
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3 border-b border-slate-200/80 pb-3">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#39A900] bg-[#39A900]/10 px-2 py-0.5 rounded-md">
                      Rúbrica Institucional SENA
                    </span>
                    <h3 className="text-base sm:text-lg font-bold text-slate-900 font-display mt-1">
                      {generatedRubric.title}
                    </h3>
                  </div>
                  <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
                    <span className="px-2.5 py-1 rounded-lg bg-[#00324D] text-white text-xs font-bold flex items-center gap-1 shadow-xs">
                      <Award className="w-3.5 h-3.5 text-yellow-300" />
                      <span>Ponderación: {generatedRubric.totalWeight}% (100 pts)</span>
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="space-y-1">
                    <span className="font-semibold text-slate-700">Competencia SENA:</span>
                    <p className="text-slate-600 bg-white p-2 rounded-lg border border-slate-200/80 leading-relaxed">
                      {generatedRubric.competency}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <span className="font-semibold text-slate-700">Resultado de Aprendizaje (RAP):</span>
                    <p className="text-slate-600 bg-white p-2 rounded-lg border border-slate-200/80 leading-relaxed">
                      {generatedRubric.learningOutcome}
                    </p>
                  </div>
                </div>

                <p className="text-xs text-slate-600 mt-3 italic bg-emerald-50/60 border border-emerald-100 p-2.5 rounded-lg">
                  "{generatedRubric.summary}"
                </p>
              </div>

              {/* Rubric Criteria Matrix Table */}
              <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
                <div className="bg-slate-100 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Matriz de Criterios y Niveles de Desempeño
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {generatedRubric.criteria.length} Criterios evaluativos
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold">
                        <th className="p-3 w-1/4">Criterio & Ponderación</th>
                        <th className="p-3 w-[18%] bg-emerald-50/70 text-emerald-900 border-l border-emerald-100">
                          Excelente (Sobresaliente)
                        </th>
                        <th className="p-3 w-[18%] bg-blue-50/70 text-blue-900 border-l border-blue-100">
                          Bueno (Satisfactorio)
                        </th>
                        <th className="p-3 w-[18%] bg-amber-50/70 text-amber-900 border-l border-amber-100">
                          Aceptable (En Proceso)
                        </th>
                        <th className="p-3 w-[18%] bg-rose-50/70 text-rose-900 border-l border-rose-100">
                          Deficiente (No Aprobado)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {generatedRubric.criteria.map((c, idx) => (
                        <tr key={c.id || idx} className="hover:bg-slate-50/50 transition-colors">
                          <td className="p-3 align-top space-y-1.5">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-slate-900 text-xs">
                                {idx + 1}. {c.name}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#39A900]/15 text-[#2c8200]">
                                {c.weightPercentage}%
                              </span>
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-200 text-slate-700">
                                {c.evidenceType}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-600 leading-tight">
                              {c.description}
                            </p>
                          </td>

                          {/* Excelente */}
                          <td className="p-3 align-top bg-emerald-50/30 border-l border-emerald-100/70 space-y-1">
                            <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                              {c.levels?.excelente?.scoreRange || '90 - 100 pts'}
                            </span>
                            <p className="text-[11px] text-slate-700 leading-relaxed">
                              {c.levels?.excelente?.description}
                            </p>
                          </td>

                          {/* Bueno */}
                          <td className="p-3 align-top bg-blue-50/30 border-l border-blue-100/70 space-y-1">
                            <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800">
                              {c.levels?.bueno?.scoreRange || '75 - 89 pts'}
                            </span>
                            <p className="text-[11px] text-slate-700 leading-relaxed">
                              {c.levels?.bueno?.description}
                            </p>
                          </td>

                          {/* Aceptable */}
                          <td className="p-3 align-top bg-amber-50/30 border-l border-amber-100/70 space-y-1">
                            <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">
                              {c.levels?.aceptable?.scoreRange || '60 - 74 pts'}
                            </span>
                            <p className="text-[11px] text-slate-700 leading-relaxed">
                              {c.levels?.aceptable?.description}
                            </p>
                          </td>

                          {/* Deficiente */}
                          <td className="p-3 align-top bg-rose-50/30 border-l border-rose-100/70 space-y-1">
                            <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800">
                              {c.levels?.deficiente?.scoreRange || '0 - 59 pts'}
                            </span>
                            <p className="text-[11px] text-slate-700 leading-relaxed">
                              {c.levels?.deficiente?.description}
                            </p>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Pedagogical Recommendations Card */}
              {generatedRubric.pedagogicalRecommendations && generatedRubric.pedagogicalRecommendations.length > 0 && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
                  <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#39A900]" />
                    <span>Recomendaciones Pedagógicas Institucionales para el Instructor</span>
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-600 pl-5 list-disc">
                    {generatedRubric.pedagogicalRecommendations.map((rec, i) => (
                      <li key={i}>{rec}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Bottom Actions Bar */}
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-200 no-print">
                <button
                  type="button"
                  onClick={() => setGeneratedRubric(null)}
                  className="text-xs font-semibold text-slate-600 hover:text-slate-900 flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Ajustar Parámetros / Regenerar</span>
                </button>

                <div className="flex items-center flex-wrap gap-2">
                  {/* Copy to Clipboard */}
                  <button
                    type="button"
                    onClick={handleCopyText}
                    className="px-3 py-2 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors flex items-center gap-1.5"
                    title="Copiar texto con formato Markdown para SofíaPlus o LMS"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? '¡Copiada!' : 'Copiar Texto'}</span>
                  </button>

                  {/* Print / Save PDF */}
                  <button
                    type="button"
                    onClick={handlePrint}
                    className="px-3 py-2 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors flex items-center gap-1.5"
                    title="Imprimir o guardar como PDF"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Imprimir / PDF</span>
                  </button>

                  {/* Attach to Board */}
                  <button
                    type="button"
                    onClick={handleAttachToBoard}
                    disabled={isAttaching || attachedSuccess}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-[#39A900] hover:bg-[#2c8200] text-white transition-all shadow-md flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {isAttaching ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Incorporando al muro...</span>
                      </>
                    ) : attachedSuccess ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Publicada en el Muro</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        <span>Publicar en Guías del Muro</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer info */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500 shrink-0">
          <span>Servicio Nacional de Aprendizaje SENA · Sistema de Evaluación por Competencias</span>
          <button
            onClick={onClose}
            className="text-slate-600 hover:text-slate-900 font-semibold"
          >
            Cerrar
          </button>
        </div>

      </div>
    </div>
  );
};
