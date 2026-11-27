import React from 'react';
import { BoardTemplate } from '../types/index.ts';
import { Sparkles, ArrowRight, X, Columns3, LayoutGrid, Move, GitCommit } from 'lucide-react';

interface TemplatesModalProps {
  isOpen: boolean;
  onClose: () => void;
  templates: BoardTemplate[];
  onSelectTemplate: (template: BoardTemplate) => void;
}

export const TemplatesModal: React.FC<TemplatesModalProps> = ({
  isOpen,
  onClose,
  templates,
  onSelectTemplate
}) => {
  if (!isOpen) return null;

  const getLayoutIcon = (layout: string) => {
    switch (layout) {
      case 'columns':
        return <Columns3 className="w-4 h-4" />;
      case 'free':
        return <Move className="w-4 h-4" />;
      case 'timeline':
        return <GitCommit className="w-4 h-4" />;
      case 'grid':
      default:
        return <LayoutGrid className="w-4 h-4" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-3xl max-h-[90vh] overflow-y-auto">
        
        {/* Header */}
        <div className="p-6 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white z-10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-[#2c8200] flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 font-display">
                Plantillas de Formación SENA Wall
              </h2>
              <p className="text-xs text-slate-500">
                Selecciona una estructura pedagógica prediseñada para iniciar tu muro en segundos.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Templates Grid */}
        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          {templates.map((tpl) => (
            <div
              key={tpl.id}
              className="bg-white rounded-xl border border-slate-200 hover:border-emerald-300 shadow-xs hover:shadow-md transition-all p-5 flex flex-col justify-between group"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-semibold text-[#00324D] uppercase tracking-wider">
                    {tpl.subject}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                    {getLayoutIcon(tpl.layoutType)}
                    <span className="capitalize">{tpl.layoutType}</span>
                  </span>
                </div>

                <h3 className="text-base font-bold text-slate-900 group-hover:text-[#39A900] transition-colors mb-1.5">
                  {tpl.name}
                </h3>

                <p className="text-xs text-slate-600 leading-relaxed mb-3">
                  {tpl.description}
                </p>

                {/* Columns Preview */}
                {tpl.columns && tpl.columns.length > 0 && (
                  <div className="mb-4">
                    <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
                      Fases estructuradas:
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {tpl.columns.map((c, i) => (
                        <span
                          key={i}
                          className="text-[11px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded"
                        >
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <button
                onClick={() => {
                  onSelectTemplate(tpl);
                  onClose();
                }}
                className="w-full mt-2 py-2 px-3 text-xs font-semibold text-[#2c8200] bg-emerald-50 hover:bg-emerald-100 group-hover:bg-[#39A900] group-hover:text-white rounded-lg transition-colors flex items-center justify-center gap-1.5"
              >
                <span>Usar esta plantilla</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

      </div>
    </div>
  );
};
