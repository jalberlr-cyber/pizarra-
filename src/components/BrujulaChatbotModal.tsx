import React, { useState, useEffect, useRef } from 'react';
import {
  Compass,
  Sparkles,
  Send,
  Trash2,
  Copy,
  Check,
  X,
  Target,
  Lightbulb,
  Calendar,
  ClipboardList,
  RefreshCw,
  Plus,
  BookOpen,
  HelpCircle,
  AlertCircle,
  FileText,
  UserCheck
} from 'lucide-react';
import { Board, User, ChatMessage } from '../types/index.ts';
import { api } from '../services/api.ts';

interface BrujulaChatbotModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User | null;
  currentBoard?: Board | null;
  onUseTextForPost?: (content: string, title?: string) => void;
}

const STARTER_PROMPTS = [
  {
    title: '🎯 Diagnóstico & Meta SMART',
    prompt: 'Hola Brújula, ayúdame a definir una Meta de Aprendizaje SMART para mi formación esta semana.',
    phase: 'Fase 1'
  },
  {
    title: '💡 Desglosar Competencia',
    prompt: 'Quiero entender qué conocimientos, habilidades y actitudes necesito para dominar la competencia de este muro.',
    phase: 'Fase 2'
  },
  {
    title: '📅 Plan de Práctica Semanal',
    prompt: 'Diseña conmigo un plan de práctica semanal progresivo con 3 momentos: guiado, con apoyo y autónomo.',
    phase: 'Fase 4'
  },
  {
    title: '📸 Evidencias para el Muro SENA',
    prompt: '¿Qué tipo de evidencia (Conocimiento, Desempeño o Producto) me recomiendas subir para demostrar mi avance?',
    phase: 'Fase 5'
  },
  {
    title: '📊 Autoevaluación con Rúbrica',
    prompt: 'Genera una rúbrica simplificada de 3 niveles (En inicio, En desarrollo, Competente) para autoevaluar mi trabajo.',
    phase: 'Fase 5'
  },
  {
    title: '🧩 Superar un Bloqueo Técnico',
    prompt: 'Tengo una dificultad y no sé cómo continuar con mi actividad, ¿me das pistas y preguntas guía sin darme la respuesta?',
    phase: 'Orientación'
  }
];

export const BrujulaChatbotModal: React.FC<BrujulaChatbotModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  currentBoard,
  onUseTextForPost
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const saved = localStorage.getItem('sena_brujula_chat_history');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        // ignore parse error
      }
    }
    return [
      {
        id: 'msg-welcome',
        role: 'model',
        text: `¡Hola, ${currentUser?.name || 'aprendiz'}! 🧭 Soy la **Brújula del Saber**, tu entrenador personal de aprendizaje por competencias en el SENA.

Mi propósito no es hacer tus tareas ni darte respuestas hechas, sino **guiarte paso a paso** para que desarrolles tus competencias con autonomía, criterio técnico y excelencia profesional.

${currentBoard ? `📌 **Muro activo:** *${currentBoard.title}* (${currentBoard.subject || 'Formación Técnica SENA'}).` : ''}

¿En qué reto o competencia te gustaría enfocarte hoy? Puedes elegir una de las sugerencias rápidas abajo o contarme directamente tu objetivo.`,
        timestamp: new Date().toISOString()
      }
    ];
  });

  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [includeBoardContext, setIncludeBoardContext] = useState(true);
  const [activePhaseTab, setActivePhaseTab] = useState<string>('todos');

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Auto-scroll to bottom on messages update
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, isLoading]);

  // Save conversation history to local storage
  useEffect(() => {
    if (messages.length > 0) {
      localStorage.setItem('sena_brujula_chat_history', JSON.stringify(messages));
    }
  }, [messages]);

  // Focus input on open
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        inputRef.current?.focus();
      }, 150);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputValue).trim();
    if (!text || isLoading) return;

    const userMessage: ChatMessage = {
      id: `usr-${Date.now()}`,
      role: 'user',
      text,
      timestamp: new Date().toISOString(),
      boardContextId: currentBoard?.id
    };

    const newHistory = [...messages, userMessage];
    setMessages(newHistory);
    setInputValue('');
    setIsLoading(true);

    try {
      const apprenticeContext = {
        name: currentUser?.name || 'Aprendiz SENA',
        userType: currentUser?.userType || 'aprendiz',
        role: currentUser?.role || 'estudiante',
        ficha: currentUser?.ficha,
        program: currentUser?.trainingProgram,
        regional: currentUser?.regional,
        centro: currentUser?.center
      };

      const boardContext = includeBoardContext && currentBoard ? {
        id: currentBoard.id,
        title: currentBoard.title,
        subject: currentBoard.subject,
        description: currentBoard.description,
        columns: currentBoard.columns?.map(c => c.title) || []
      } : undefined;

      // Call server endpoint
      const response = await api.chatBrujula({
        messages: newHistory.map(m => ({ role: m.role, text: m.text })),
        apprenticeContext,
        boardContext
      });

      const modelMessage: ChatMessage = {
        id: `mod-${Date.now()}`,
        role: 'model',
        text: response.reply,
        timestamp: response.timestamp || new Date().toISOString()
      };

      setMessages([...newHistory, modelMessage]);
    } catch (err: any) {
      console.error('Error with Brujula chat:', err);
      const errorMessage: ChatMessage = {
        id: `err-${Date.now()}`,
        role: 'model',
        text: `⚠️ No pude conectar con el servicio de IA en este momento (${err.message || 'Error de conexión'}). Sin embargo, recuerda los 3 pasos de autogestión de la Brújula:
1. Revisa la guía de aprendizaje en el muro.
2. Identifica los criterios del resultado de aprendizaje (RAP).
3. Plantea una hipótesis o solución preliminar antes de consultar a tu instructor.`,
        timestamp: new Date().toISOString()
      };
      setMessages([...newHistory, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleCopyMessage = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleClearHistory = () => {
    const welcome: ChatMessage = {
      id: 'msg-welcome-new',
      role: 'model',
      text: `¡Conversación reiniciada! 🧭 Soy la **Brújula del Saber**, tu entrenador de competencias en el SENA.

Cuéntame qué meta de aprendizaje o duda formativa tienes hoy. Recuerda que avanzamos por pasos para que construyas tu propio criterio.`,
      timestamp: new Date().toISOString()
    };
    setMessages([welcome]);
    localStorage.removeItem('sena_brujula_chat_history');
  };

  // Helper to format basic markdown-like text with tables, bold, quotes and lists
  const renderFormattedText = (rawText: string) => {
    // If text contains markdown table
    const lines = rawText.split('\n');
    const renderedElements: React.ReactNode[] = [];
    let inTable = false;
    let tableRows: string[][] = [];

    const flushTable = (key: number) => {
      if (tableRows.length > 0) {
        const headerRow = tableRows[0];
        const bodyRows = tableRows.slice(1).filter(row => !row.every(cell => /^[-: ]+$/.test(cell)));
        renderedElements.push(
          <div key={`table-${key}`} className="overflow-x-auto my-3 rounded-lg border border-slate-300 shadow-2xs">
            <table className="min-w-full divide-y divide-slate-300 text-xs">
              <thead className="bg-[#00324D] text-white">
                <tr>
                  {headerRow.map((h, i) => (
                    <th key={i} className="px-3 py-2 text-left font-bold tracking-wider">
                      {h.trim()}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white text-slate-800">
                {bodyRows.map((r, ri) => (
                  <tr key={ri} className={ri % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                    {r.map((cell, ci) => (
                      <td key={ci} className="px-3 py-2 leading-relaxed">
                        {cell.trim()}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        tableRows = [];
      }
      inTable = false;
    };

    lines.forEach((line, index) => {
      const trimmed = line.trim();

      // Check for table row
      if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
        inTable = true;
        const cells = trimmed.split('|').slice(1, -1);
        tableRows.push(cells);
        return;
      } else if (inTable) {
        flushTable(index);
      }

      // Blockquotes (e.g. > Observo... or > Meta SMART)
      if (trimmed.startsWith('>')) {
        const quoteContent = trimmed.replace(/^>\s?/, '');
        renderedElements.push(
          <blockquote
            key={index}
            className="my-2 border-l-4 border-[#39A900] bg-emerald-50/80 px-3 py-2 rounded-r-lg text-slate-800 text-xs italic"
          >
            {quoteContent}
          </blockquote>
        );
        return;
      }

      // Headers (### or ##)
      if (trimmed.startsWith('###')) {
        renderedElements.push(
          <h4 key={index} className="text-sm font-bold text-[#00324D] mt-3 mb-1">
            {trimmed.replace(/^###\s?/, '')}
          </h4>
        );
        return;
      }
      if (trimmed.startsWith('##')) {
        renderedElements.push(
          <h3 key={index} className="text-base font-extrabold text-[#00324D] mt-3 mb-1.5 border-b border-slate-200 pb-1">
            {trimmed.replace(/^##\s?/, '')}
          </h3>
        );
        return;
      }

      // Highlight special pedagogical markers
      let lineText = line;

      // Bullet lists
      if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
        const bulletText = trimmed.replace(/^[-*]\s?/, '');
        renderedElements.push(
          <li key={index} className="ml-4 list-disc text-xs text-slate-800 leading-relaxed my-0.5">
            <span dangerouslySetInnerHTML={{ __html: formatBoldAndCode(bulletText) }} />
          </li>
        );
        return;
      }

      // Numbered lists
      if (/^\d+\.\s/.test(trimmed)) {
        const numText = trimmed.replace(/^\d+\.\s?/, '');
        renderedElements.push(
          <li key={index} className="ml-5 list-decimal text-xs text-slate-800 leading-relaxed my-0.5 font-medium">
            <span dangerouslySetInnerHTML={{ __html: formatBoldAndCode(numText) }} />
          </li>
        );
        return;
      }

      // Empty line
      if (!trimmed) {
        renderedElements.push(<div key={index} className="h-2" />);
        return;
      }

      // Regular paragraph
      renderedElements.push(
        <p
          key={index}
          className="text-xs text-slate-800 leading-relaxed my-1"
          dangerouslySetInnerHTML={{ __html: formatBoldAndCode(lineText) }}
        />
      );
    });

    if (inTable) {
      flushTable(lines.length);
    }

    return renderedElements;
  };

  const formatBoldAndCode = (text: string) => {
    return text
      // Bold **text**
      .replace(/\*\*(.*?)\*\*/g, '<strong class="font-bold text-slate-900">$1</strong>')
      // Inline `code`
      .replace(/`([^`]+)`/g, '<code class="bg-slate-100 text-slate-800 px-1 py-0.5 rounded text-[11px] font-mono border border-slate-200">$1</code>')
      // Highlight "Observo:", "Valoro:", "Sugiero:"
      .replace(/(Observo\s?[\w\s]*:)/gi, '<span class="font-bold text-sky-800 bg-sky-100 px-1 py-0.2 rounded">$1</span>')
      .replace(/(Valoro\s?[\w\s]*:)/gi, '<span class="font-bold text-emerald-800 bg-emerald-100 px-1 py-0.2 rounded">$1</span>')
      .replace(/(Sugiero\s?[\w\s]*:)/gi, '<span class="font-bold text-amber-800 bg-amber-100 px-1 py-0.2 rounded">$1</span>');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs animate-fadeIn">
      <div className="bg-white w-full max-w-4xl h-[92vh] max-h-[820px] rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-slate-200">
        
        {/* TOP HEADER */}
        <div className="bg-gradient-to-r from-[#00324D] via-[#004266] to-[#39A900] text-white p-4 sm:px-6 flex items-center justify-between gap-4 shrink-0 shadow-sm">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-xs border border-white/30 flex items-center justify-center text-white shrink-0 shadow-inner">
              <Compass className="w-6 h-6 text-emerald-300 animate-spin-slow" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-black tracking-tight text-white font-display">
                  Brújula del Saber
                </h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/30 text-emerald-100 border border-emerald-300/40 flex items-center gap-1">
                  <Sparkles className="w-2.5 h-2.5 text-yellow-300" />
                  <span>Gemini 3.8 Flash</span>
                </span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/15 text-white hidden md:inline">
                  No hace tu tarea · Entrena tu autonomía
                </span>
              </div>
              <p className="text-xs text-white/90 truncate mt-0.5">
                Entrenador personal de aprendizaje por competencias para aprendices SENA
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleClearHistory}
              className="p-1.5 text-white/80 hover:text-white hover:bg-white/20 rounded-lg transition-colors text-xs flex items-center gap-1"
              title="Reiniciar conversación"
            >
              <Trash2 className="w-4 h-4" />
              <span className="hidden sm:inline text-xs">Limpiar</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-white/80 hover:text-white hover:bg-white/20 rounded-lg transition-colors"
              title="Cerrar Brújula del Saber"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* CONTEXT BAR (Board & Apprentice info) */}
        <div className="bg-slate-50 border-b border-slate-200 px-4 sm:px-6 py-2 flex items-center justify-between flex-wrap gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            <span className="font-semibold text-slate-700 flex items-center gap-1">
              <UserCheck className="w-3.5 h-3.5 text-[#39A900]" />
              <span>{currentUser?.name || 'Aprendiz SENA'}</span>
            </span>
            {currentUser?.ficha && (
              <span className="text-slate-500 bg-white px-2 py-0.5 rounded border border-slate-200 font-mono text-[11px]">
                Ficha {currentUser.ficha}
              </span>
            )}

            {currentBoard && (
              <div className="flex items-center gap-1.5 ml-1 bg-emerald-100/70 text-emerald-900 border border-emerald-300/50 px-2.5 py-0.5 rounded-full text-[11px] font-medium">
                <BookOpen className="w-3 h-3 text-emerald-700 shrink-0" />
                <span className="truncate max-w-xs">
                  Muro: <strong>{currentBoard.title}</strong>
                </span>
                <button
                  onClick={() => setIncludeBoardContext(!includeBoardContext)}
                  className={`ml-1 text-[10px] underline font-bold ${includeBoardContext ? 'text-emerald-800' : 'text-slate-500'}`}
                  title={includeBoardContext ? 'Contexto activo: la IA conoce las metas del muro' : 'Contexto pausado: consulta general'}
                >
                  {includeBoardContext ? '✓ Activo' : '○ Pausado'}
                </button>
              </div>
            )}
          </div>

          <div className="text-[11px] text-slate-500 flex items-center gap-1.5 font-medium">
            <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
            <span>Fases pedagógicas del acompañamiento SENA</span>
          </div>
        </div>

        {/* PHASE SHORTCUT PILLS */}
        <div className="bg-white border-b border-slate-200/80 px-4 sm:px-6 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider shrink-0 mr-1">
            Fases:
          </span>
          {STARTER_PROMPTS.map((starter, i) => (
            <button
              key={i}
              onClick={() => handleSendMessage(starter.prompt)}
              disabled={isLoading}
              className="px-2.5 py-1 text-[11px] font-semibold bg-slate-100 hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-300 text-slate-700 border border-slate-200 rounded-full transition-all shrink-0 whitespace-nowrap disabled:opacity-50"
            >
              {starter.title}
            </button>
          ))}
        </div>

        {/* MESSAGES CONTAINER */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-slate-50/50">
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            const isCopied = copiedId === msg.id;

            return (
              <div
                key={msg.id}
                className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#00324D] to-[#39A900] text-white flex items-center justify-center shrink-0 shadow-xs mt-0.5">
                    <Compass className="w-4 h-4 text-emerald-200" />
                  </div>
                )}

                <div className={`max-w-[85%] sm:max-w-[78%] flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                  {/* Sender label & Timestamp */}
                  <div className="flex items-center gap-2 mb-1 px-1">
                    <span className="text-[11px] font-bold text-slate-600">
                      {isUser ? 'Tú (Aprendiz)' : 'Brújula del Saber'}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>

                  {/* Bubble */}
                  <div
                    className={`rounded-2xl p-4 text-xs shadow-xs border ${
                      isUser
                        ? 'bg-[#00324D] text-white border-[#002236] rounded-tr-xs'
                        : 'bg-white text-slate-900 border-slate-200 rounded-tl-xs'
                    }`}
                  >
                    {isUser ? (
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                    ) : (
                      <div className="space-y-1">
                        {renderFormattedText(msg.text)}
                      </div>
                    )}
                  </div>

                  {/* Actions for Model responses */}
                  {!isUser && (
                    <div className="flex items-center gap-2 mt-1.5 px-1">
                      <button
                        onClick={() => handleCopyMessage(msg.id, msg.text)}
                        className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-800 bg-white hover:bg-slate-100 px-2 py-0.5 rounded border border-slate-200 transition-colors"
                        title="Copiar texto de la respuesta"
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-600" />
                            <span className="text-emerald-700 font-semibold">Copiado</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copiar</span>
                          </>
                        )}
                      </button>

                      {currentBoard && onUseTextForPost && (
                        <button
                          onClick={() => onUseTextForPost(msg.text, 'Plan / Evidencia generada con Brújula del Saber')}
                          className="inline-flex items-center gap-1 text-[11px] text-[#39A900] hover:text-[#2c8200] font-semibold bg-emerald-50 hover:bg-emerald-100 px-2 py-0.5 rounded border border-emerald-200 transition-colors"
                          title="Crear una publicación en el muro colaborativo con este contenido"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Subir al Muro</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {isUser && (
                  <div className="w-8 h-8 rounded-xl bg-slate-200 border border-slate-300 text-slate-700 flex items-center justify-center shrink-0 shadow-xs mt-0.5 font-bold text-xs">
                    {currentUser?.name?.charAt(0) || 'A'}
                  </div>
                )}
              </div>
            );
          })}

          {/* Loading Indicator */}
          {isLoading && (
            <div className="flex gap-3 justify-start animate-pulse">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#00324D] to-[#39A900] text-white flex items-center justify-center shrink-0 shadow-xs">
                <Compass className="w-4 h-4 text-emerald-200 animate-spin" />
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-xs p-3.5 shadow-xs flex items-center gap-2.5 text-xs text-slate-600">
                <Sparkles className="w-4 h-4 text-emerald-600 animate-pulse" />
                <span>La Brújula del Saber está estructurando tu acompañamiento pedagógico...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* INPUT BAR */}
        <div className="p-3 sm:p-4 bg-white border-t border-slate-200 shrink-0">
          <div className="relative flex items-end gap-2 bg-slate-50 border border-slate-300 focus-within:border-[#39A900] focus-within:ring-2 focus-within:ring-emerald-500/20 rounded-xl p-1.5 transition-all">
            <textarea
              ref={inputRef}
              rows={2}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Pregúntale a la Brújula: 'Quiero definir mi meta SMART', '¿Cómo autoevalúo mi evidencia?', '¿Qué pasos sigo para resolver esta actividad?'..."
              className="flex-1 bg-transparent border-0 resize-none px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none leading-relaxed max-h-32"
              disabled={isLoading}
            />

            <button
              onClick={() => handleSendMessage()}
              disabled={!inputValue.trim() || isLoading}
              className={`p-2.5 rounded-lg text-white font-bold transition-all shrink-0 flex items-center justify-center ${
                inputValue.trim() && !isLoading
                  ? 'bg-[#39A900] hover:bg-[#2c8200] shadow-sm'
                  : 'bg-slate-300 text-slate-500 cursor-not-allowed'
              }`}
              title="Enviar mensaje (Enter)"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center justify-between mt-2 px-1 text-[11px] text-slate-400">
            <span>Presiona <strong>Enter</strong> para enviar, <strong>Shift + Enter</strong> para nueva línea</span>
            <span className="hidden sm:inline">Servicio Nacional de Aprendizaje · SENA Wall</span>
          </div>
        </div>

      </div>
    </div>
  );
};
