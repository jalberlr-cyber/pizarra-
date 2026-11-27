import React, { useState, useEffect } from 'react';
import { Board, BoardLayout, BoardPrivacy, BoardTemplate, User } from '../types/index.ts';
import { X, Columns3, LayoutGrid, Move, GitCommit, Plus, Trash2, Image as ImageIcon, Upload, User as UserIcon, AlertCircle, Loader2 } from 'lucide-react';
import { PRESET_BACKGROUNDS } from './BackgroundCustomizerModal.tsx';

interface CreateBoardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (boardData: Partial<Board>) => Promise<void> | void;
  selectedTemplate?: BoardTemplate | null;
  currentUser?: User | null;
}

const COLOR_PRESETS = [
  { name: 'Verde SENA Principal', color: '#39A900' },
  { name: 'Azul Institucional SENA', color: '#00324D' },
  { name: 'Esmeralda Agropecuario', color: '#047857' },
  { name: 'Azul Tecnología ADSO', color: '#0284c7' },
  { name: 'Ámbar Emprendimiento', color: '#b45309' },
  { name: 'Pizarra Oscura', color: '#1e293b' }
];

const DEFAULT_COLUMNS = [
  '1. Fase Análisis',
  '2. Fase Planeación',
  '3. Fase Ejecución & Evidencias',
  '4. Fase Evaluación'
];

function generateUniqueAccessCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

export const CreateBoardModal: React.FC<CreateBoardModalProps> = ({
  isOpen,
  onClose,
  onCreate,
  selectedTemplate,
  currentUser
}) => {
  const [title, setTitle] = useState(selectedTemplate?.name || '');
  const [creatorName, setCreatorName] = useState(currentUser?.name || '');
  const [subject, setSubject] = useState(selectedTemplate?.subject || '');
  const [description, setDescription] = useState(selectedTemplate?.description || '');
  const [layoutType, setLayoutType] = useState<BoardLayout>(selectedTemplate?.layoutType || 'columns');
  const [privacy, setPrivacy] = useState<BoardPrivacy>('code');
  const [accessCode, setAccessCode] = useState(generateUniqueAccessCode);
  const [coverColor, setCoverColor] = useState(selectedTemplate?.coverColor || '#39A900');
  const [backgroundImage, setBackgroundImage] = useState<string>(selectedTemplate?.backgroundImage || '');
  const [backgroundOverlay, setBackgroundOverlay] = useState<'none' | 'light' | 'dark' | 'glass'>('glass');
  const [columns, setColumns] = useState<string[]>(
    selectedTemplate?.columns || DEFAULT_COLUMNS
  );
  const [newColumnName, setNewColumnName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTitle(selectedTemplate?.name || '');
      setCreatorName(currentUser?.name || '');
      setSubject(selectedTemplate?.subject || '');
      setDescription(selectedTemplate?.description || '');
      setLayoutType(selectedTemplate?.layoutType || 'columns');
      setPrivacy('code');
      setAccessCode(generateUniqueAccessCode());
      setCoverColor(selectedTemplate?.coverColor || '#39A900');
      setBackgroundImage(selectedTemplate?.backgroundImage || '');
      setBackgroundOverlay('glass');
      setColumns(selectedTemplate?.columns ? [...selectedTemplate.columns] : [...DEFAULT_COLUMNS]);
      setNewColumnName('');
      setIsSubmitting(false);
      setSubmitError(null);
    }
  }, [isOpen, selectedTemplate, currentUser?.id, currentUser?.name]);

  if (!isOpen) return null;

  const handleAddColumn = () => {
    if (newColumnName.trim()) {
      setColumns([...columns, newColumnName.trim()]);
      setNewColumnName('');
    }
  };

  const handleRemoveColumn = (index: number) => {
    setColumns(columns.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!title.trim()) {
      setSubmitError('Ingresa el título del tablero para poder crearlo.');
      return;
    }

    const effectiveCreator = creatorName.trim() || currentUser?.name || 'Instructor SENA';

    try {
      setIsSubmitting(true);
      setSubmitError(null);
      await onCreate({
        title: title.trim(),
        creatorName: effectiveCreator,
        creatorId: currentUser?.id,
        subject: subject.trim() || 'Formación Profesional Integral',
        description: description.trim(),
        layoutType,
        privacy,
        accessCode: accessCode.trim().toUpperCase() || generateUniqueAccessCode(),
        coverColor,
        backgroundImage: backgroundImage || undefined,
        backgroundOverlay,
        columns: columns.map((colName, index) => ({
          id: `col-${Date.now()}-${index}`,
          title: colName,
          order: index + 1
        }))
      });
      onClose();
    } catch (err: any) {
      setSubmitError(err?.message || 'No se pudo crear el tablero. Verifica tu sesión de instructor e inténtalo nuevamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white z-10">
          <div>
            <h2 className="text-lg font-bold text-slate-900 font-display flex items-center gap-2">
              <span>Crear Nuevo Muro SENA</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#39A900]/10 text-[#2c8200]">
                SENA Wall
              </span>
            </h2>
            <p className="text-xs text-slate-500">
              Configura el espacio institucional donde se publicarán las evidencias de aprendizaje.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-5">
          {submitError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 font-semibold flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          {/* Title */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Título del Tablero *
            </label>
            <input
              type="text"
              placeholder="Ej. Proyecto de Ecosistemas y Biodiversidad Urbana"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 bg-white font-medium placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#39A900] focus:border-[#39A900] transition-colors"
            />
          </div>

          {/* Instructor / Autor del Muro */}
          <div className="bg-emerald-50/50 border border-emerald-200/70 rounded-xl p-3.5 space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <UserIcon className="w-3.5 h-3.5 text-[#39A900]" />
                <span>Instructor / Creador del Muro *</span>
              </label>
              {currentUser?.name && (
                <span className="text-[10px] text-emerald-800 font-semibold bg-emerald-100 px-2 py-0.5 rounded">
                  Sesión: {currentUser.name}
                </span>
              )}
            </div>
            <input
              type="text"
              placeholder="Nombre del instructor titular"
              value={creatorName}
              onChange={(e) => setCreatorName(e.target.value)}
              className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm font-semibold text-slate-900 bg-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#39A900] focus:border-[#39A900] transition-colors"
            />
            <p className="text-[11px] text-slate-500 leading-tight">
              Este nombre se mostrará visible en el tablero y sus tarjetas ("Por {creatorName || currentUser?.name || 'Nombre del Instructor'}").
            </p>
          </div>

          {/* Subject & Code */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Asignatura / Curso
              </label>
              <input
                type="text"
                placeholder="Ej. Ciencias Naturales · Ficha 2825482"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 bg-white font-medium placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#39A900] focus:border-[#39A900] transition-colors"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Código de Acceso
              </label>
              <input
                type="text"
                placeholder="BIO2026"
                value={accessCode}
                onChange={(e) => setAccessCode(e.target.value.toUpperCase())}
                className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm font-mono text-slate-900 bg-white font-bold placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#39A900] focus:border-[#39A900] transition-colors uppercase"
              />
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Instrucciones / Descripción de la actividad
            </label>
            <textarea
              rows={2}
              placeholder="Describe los objetivos y qué tipo de evidencias esperas..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 bg-white font-medium placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#39A900] focus:border-[#39A900] transition-colors resize-none"
            />
          </div>

          {/* Layout Type Selection */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Tipo de Diseño y Organización
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => setLayoutType('columns')}
                className={`p-3 rounded-xl border text-left transition-all ${
                  layoutType === 'columns'
                    ? 'border-sky-600 bg-sky-50/60 ring-1 ring-sky-600'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <Columns3 className={`w-4 h-4 mb-1.5 ${layoutType === 'columns' ? 'text-sky-700' : 'text-slate-500'}`} />
                <p className="text-xs font-semibold text-slate-900">Columnas</p>
                <p className="text-[10px] text-slate-500 leading-tight">Por fases o etapas</p>
              </button>

              <button
                type="button"
                onClick={() => setLayoutType('grid')}
                className={`p-3 rounded-xl border text-left transition-all ${
                  layoutType === 'grid'
                    ? 'border-sky-600 bg-sky-50/60 ring-1 ring-sky-600'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <LayoutGrid className={`w-4 h-4 mb-1.5 ${layoutType === 'grid' ? 'text-sky-700' : 'text-slate-500'}`} />
                <p className="text-xs font-semibold text-slate-900">Cuadrícula</p>
                <p className="text-[10px] text-slate-500 leading-tight">Muro continuo estilo blog</p>
              </button>

              <button
                type="button"
                onClick={() => setLayoutType('free')}
                className={`p-3 rounded-xl border text-left transition-all ${
                  layoutType === 'free'
                    ? 'border-sky-600 bg-sky-50/60 ring-1 ring-sky-600'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <Move className={`w-4 h-4 mb-1.5 ${layoutType === 'free' ? 'text-sky-700' : 'text-slate-500'}`} />
                <p className="text-xs font-semibold text-slate-900">Lienzo Libre</p>
                <p className="text-[10px] text-slate-500 leading-tight">Arrastre libre en plano</p>
              </button>

              <button
                type="button"
                onClick={() => setLayoutType('timeline')}
                className={`p-3 rounded-xl border text-left transition-all ${
                  layoutType === 'timeline'
                    ? 'border-sky-600 bg-sky-50/60 ring-1 ring-sky-600'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <GitCommit className={`w-4 h-4 mb-1.5 ${layoutType === 'timeline' ? 'text-sky-700' : 'text-slate-500'}`} />
                <p className="text-xs font-semibold text-slate-900">Línea de Tiempo</p>
                <p className="text-[10px] text-slate-500 leading-tight">Orden cronológico</p>
              </button>
            </div>
          </div>

          {/* If Columns layout, configure column names */}
          {layoutType === 'columns' && (
            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-2.5">
              <label className="block text-xs font-semibold text-slate-700">
                Fases / Columnas del Tablero
              </label>
              <div className="space-y-1.5">
                {columns.map((col, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="text-xs font-mono text-slate-400 w-5">{idx + 1}.</span>
                    <span className="text-xs font-medium text-slate-800 flex-1 bg-white px-2.5 py-1 rounded border border-slate-200 truncate">
                      {col}
                    </span>
                    {columns.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveColumn(idx)}
                        className="text-slate-400 hover:text-rose-600 p-1 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  placeholder="Nueva fase (ej. 5. Cierre)"
                  value={newColumnName}
                  onChange={(e) => setNewColumnName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddColumn();
                    }
                  }}
                  className="flex-1 px-2.5 py-1 text-xs border border-slate-300 rounded bg-white focus:outline-none focus:ring-1 focus:ring-sky-500"
                />
                <button
                  type="button"
                  onClick={handleAddColumn}
                  className="px-2.5 py-1 text-xs font-medium bg-slate-200 hover:bg-slate-300 text-slate-800 rounded transition-colors flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  Agregar
                </button>
              </div>
            </div>
          )}

          {/* Color Palettes */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Color Temático Institucional (Portada)
            </label>
            <div className="flex items-center gap-2 flex-wrap">
              {COLOR_PRESETS.map((preset) => (
                <button
                  key={preset.color}
                  type="button"
                  onClick={() => setCoverColor(preset.color)}
                  className={`w-7 h-7 rounded-full transition-transform ${
                    coverColor === preset.color ? 'ring-2 ring-offset-2 ring-slate-800 scale-110' : 'hover:scale-105'
                  }`}
                  style={{ backgroundColor: preset.color }}
                  title={preset.name}
                />
              ))}
            </div>
          </div>

          {/* Background Image Selection */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-[#39A900]" />
                <span>Fondo Personalizado del Muro</span>
              </label>
              {backgroundImage && (
                <button
                  type="button"
                  onClick={() => setBackgroundImage('')}
                  className="text-[11px] text-rose-600 hover:underline"
                >
                  Quitar imagen de fondo
                </button>
              )}
            </div>

            {/* Presets Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-2.5">
              <button
                type="button"
                onClick={() => setBackgroundImage('')}
                className={`p-2 rounded-xl border text-center transition-all ${
                  !backgroundImage
                    ? 'border-[#39A900] bg-emerald-50/60 ring-1 ring-[#39A900] font-bold text-slate-900'
                    : 'border-slate-200 text-slate-600 hover:border-slate-300'
                }`}
              >
                <div className="w-full h-10 rounded-lg bg-slate-100 flex items-center justify-center text-[10px] text-slate-400 mb-1">
                  Plano
                </div>
                <span className="text-[10px]">Sin imagen</span>
              </button>
              {PRESET_BACKGROUNDS.slice(0, 3).map((bg) => (
                <button
                  key={bg.id}
                  type="button"
                  onClick={() => {
                    setBackgroundImage(bg.url);
                    setCoverColor(bg.coverColor);
                    setBackgroundOverlay(bg.overlay);
                  }}
                  className={`p-1.5 rounded-xl border text-left transition-all ${
                    backgroundImage === bg.url
                      ? 'border-[#39A900] bg-emerald-50/60 ring-2 ring-[#39A900]'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <img
                    src={bg.url}
                    alt={bg.name}
                    className="w-full h-10 rounded-lg object-cover mb-1"
                  />
                  <p className="text-[10px] font-semibold text-slate-800 truncate">
                    {bg.name.split(' ')[0]}
                  </p>
                </button>
              ))}
            </div>

            {/* Custom URL or Upload input */}
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="O pega URL de imagen (https://...)"
                value={backgroundImage.startsWith('data:') ? '' : backgroundImage}
                onChange={(e) => setBackgroundImage(e.target.value)}
                className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-[#39A900]"
              />
              <label className="cursor-pointer px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1 shrink-0 border border-slate-200">
                <Upload className="w-3.5 h-3.5" />
                <span>Subir</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        setBackgroundImage(reader.result);
                      }
                    };
                    reader.readAsDataURL(file);
                  }}
                />
              </label>
            </div>
          </div>

          {/* Privacy */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Privacidad y Acceso
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setPrivacy('code')}
                className={`px-3 py-2 text-xs font-semibold rounded-lg border text-center transition-colors ${
                  privacy === 'code'
                    ? 'border-[#39A900] bg-emerald-50 text-[#2c8200] ring-1 ring-[#39A900]'
                    : 'border-slate-200 text-slate-600 hover:border-slate-300'
                }`}
              >
                Con Código SENA
              </button>
              <button
                type="button"
                onClick={() => setPrivacy('public')}
                className={`px-3 py-2 text-xs font-semibold rounded-lg border text-center transition-colors ${
                  privacy === 'public'
                    ? 'border-[#39A900] bg-emerald-50 text-[#2c8200] ring-1 ring-[#39A900]'
                    : 'border-slate-200 text-slate-600 hover:border-slate-300'
                }`}
              >
                Público
              </button>
              <button
                type="button"
                onClick={() => setPrivacy('invite')}
                className={`px-3 py-2 text-xs font-semibold rounded-lg border text-center transition-colors ${
                  privacy === 'invite'
                    ? 'border-[#39A900] bg-emerald-50 text-[#2c8200] ring-1 ring-[#39A900]'
                    : 'border-slate-200 text-slate-600 hover:border-slate-300'
                }`}
              >
                Solo Ficha/Invitados
              </button>
            </div>
          </div>

          {/* Actions */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 text-xs font-bold text-white bg-[#39A900] hover:bg-[#2c8200] disabled:opacity-60 rounded-xl transition-all shadow-sm flex items-center gap-1.5"
            >
              {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isSubmitting ? 'Creando Muro...' : 'Crear y Abrir Muro SENA'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
