import React, { useState } from 'react';
import { Board } from '../types/index.ts';
import { X, Image as ImageIcon, Check, Upload, Palette, Eye, Sparkles } from 'lucide-react';

interface BackgroundCustomizerModalProps {
  isOpen: boolean;
  onClose: () => void;
  board: Board;
  onSaveBackground: (updates: {
    backgroundImage?: string;
    backgroundOverlay?: 'none' | 'light' | 'dark' | 'glass';
    backgroundBlur?: boolean;
    coverColor?: string;
  }) => void;
}

export const PRESET_BACKGROUNDS = [
  {
    id: 'sena-verde',
    name: 'Verde Institucional SENA',
    category: 'SENA',
    url: 'https://images.unsplash.com/photo-1518005020951-eccb494ad742?auto=format&fit=crop&w=1920&q=80',
    coverColor: '#39A900',
    overlay: 'glass' as const
  },
  {
    id: 'tech-adso',
    name: 'Laboratorio de Software & ADSO',
    category: 'Tecnología',
    url: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=1920&q=80',
    coverColor: '#00324D',
    overlay: 'dark' as const
  },
  {
    id: 'eco-ciudades',
    name: 'Ciudades Sostenibles & Urbanismo',
    category: 'Ambiental',
    url: 'https://images.unsplash.com/photo-1477959858617-67f30bc75b82?auto=format&fit=crop&w=1920&q=80',
    coverColor: '#39A900',
    overlay: 'glass' as const
  },
  {
    id: 'biotecnologia',
    name: 'Biotecnología & Ciencias Aplicadas',
    category: 'Ciencia',
    url: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=1920&q=80',
    coverColor: '#00324D',
    overlay: 'glass' as const
  },
  {
    id: 'campus-moderno',
    name: 'Campus de Formación Profesional',
    category: 'Educativo',
    url: 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1920&q=80',
    coverColor: '#047857',
    overlay: 'light' as const
  },
  {
    id: 'pizarra-aula',
    name: 'Pizarra de Aula Inteligente',
    category: 'Minimalista',
    url: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1920&q=80',
    coverColor: '#334155',
    overlay: 'dark' as const
  },
  {
    id: 'energias-limpias',
    name: 'Energías Limpias & Parques Solares',
    category: 'Sostenibilidad',
    url: 'https://images.unsplash.com/photo-1509391365360-2e959784a276?auto=format&fit=crop&w=1920&q=80',
    coverColor: '#39A900',
    overlay: 'glass' as const
  },
  {
    id: 'estudio-creativo',
    name: 'Estudio de Diseño y Multimedia',
    category: 'Creativo',
    url: 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1920&q=80',
    coverColor: '#00324D',
    overlay: 'dark' as const
  }
];

export const SENA_COLOR_PRESETS = [
  { name: 'Verde SENA Principal', color: '#39A900' },
  { name: 'Azul Institucional SENA', color: '#00324D' },
  { name: 'Esmeralda Agropecuario', color: '#047857' },
  { name: 'Ámbar Emprendimiento', color: '#b45309' },
  { name: 'Azul Tecnología ADSO', color: '#0284c7' },
  { name: 'Pizarra Oscura', color: '#1e293b' }
];

export const BackgroundCustomizerModal: React.FC<BackgroundCustomizerModalProps> = ({
  isOpen,
  onClose,
  board,
  onSaveBackground
}) => {
  const [selectedImage, setSelectedImage] = useState<string>(board.backgroundImage || '');
  const [customUrlInput, setCustomUrlInput] = useState<string>('');
  const [selectedOverlay, setSelectedOverlay] = useState<'none' | 'light' | 'dark' | 'glass'>(
    board.backgroundOverlay || 'glass'
  );
  const [isBlur, setIsBlur] = useState<boolean>(board.backgroundBlur || false);
  const [selectedColor, setSelectedColor] = useState<string>(board.coverColor || '#39A900');
  const [uploadError, setUploadError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setUploadError('Por favor selecciona un archivo de imagen válido (JPG, PNG, WebP).');
      return;
    }

    if (file.size > 12 * 1024 * 1024) {
      setUploadError('La imagen no debe superar los 12 MB.');
      return;
    }

    setUploadError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSelectedImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleApplyCustomUrl = () => {
    if (customUrlInput.trim()) {
      setSelectedImage(customUrlInput.trim());
      setCustomUrlInput('');
      setUploadError(null);
    }
  };

  const handleSave = () => {
    onSaveBackground({
      backgroundImage: selectedImage || undefined,
      backgroundOverlay: selectedOverlay,
      backgroundBlur: isBlur,
      coverColor: selectedColor
    });
    onClose();
  };

  const handleRemoveBackground = () => {
    setSelectedImage('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
        
        {/* Header */}
        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#39A900] text-white flex items-center justify-center font-bold">
              <Palette className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 font-display">
                Personalizar Fondo del Muro SENA
              </h2>
              <p className="text-xs text-slate-500">
                Elige imágenes institucionales, sube fondos personalizados y ajusta el contraste de lectura.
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

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          
          {/* Live Preview Box */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-[#39A900]" />
                <span>Vista Previa del Fondo</span>
              </label>
              {selectedImage && (
                <button
                  type="button"
                  onClick={handleRemoveBackground}
                  className="text-xs text-rose-600 hover:text-rose-700 font-semibold"
                >
                  Quitar imagen (usar color sólido)
                </button>
              )}
            </div>

            <div
              className={`h-40 w-full rounded-xl border border-slate-300 relative overflow-hidden flex flex-col justify-between p-4 shadow-inner bg-cover bg-center transition-all ${
                isBlur ? 'filter-none' : ''
              }`}
              style={{
                backgroundColor: selectedColor,
                backgroundImage: selectedImage ? `url(${selectedImage})` : undefined
              }}
            >
              {/* Overlay preview */}
              <div
                className={`absolute inset-0 transition-colors ${
                  selectedOverlay === 'dark'
                    ? 'bg-slate-950/70'
                    : selectedOverlay === 'glass'
                    ? 'bg-white/75 backdrop-blur-xs'
                    : selectedOverlay === 'light'
                    ? 'bg-slate-50/85'
                    : 'bg-transparent'
                }`}
              />

              {/* Sample Card Inside Preview */}
              <div className="relative z-10 flex items-start justify-between">
                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#39A900] text-white shadow-xs">
                  SENA Wall · {board.subject}
                </span>
                <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-black/40 text-white">
                  Código: {board.accessCode}
                </span>
              </div>

              <div className="relative z-10 bg-white/95 backdrop-blur-sm p-3 rounded-lg border border-slate-200/80 shadow-sm max-w-sm">
                <p className="text-xs font-bold text-slate-900 truncate">
                  {board.title}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Las evidencias y columnas se adaptan automáticamente a este fondo.
                </p>
              </div>
            </div>
          </div>

          {/* Preset Images Gallery */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2.5">
              1. Fondos Temáticos e Institucionales SENA
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {PRESET_BACKGROUNDS.map((preset) => {
                const isSelected = selectedImage === preset.url;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setSelectedImage(preset.url);
                      setSelectedColor(preset.coverColor);
                      setSelectedOverlay(preset.overlay);
                    }}
                    className={`group relative rounded-xl overflow-hidden border-2 text-left h-24 transition-all shadow-xs flex flex-col justify-end p-2 ${
                      isSelected
                        ? 'border-[#39A900] ring-2 ring-[#39A900]/30'
                        : 'border-slate-200 hover:border-slate-400'
                    }`}
                    style={{
                      backgroundImage: `linear-gradient(to top, rgba(0,0,0,0.8) 0%, rgba(0,0,0,0.2) 60%), url(${preset.url})`,
                      backgroundSize: 'cover',
                      backgroundPosition: 'center'
                    }}
                  >
                    {isSelected && (
                      <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#39A900] text-white flex items-center justify-center shadow-xs">
                        <Check className="w-3 h-3" />
                      </span>
                    )}
                    <span className="text-[10px] font-semibold text-white leading-tight drop-shadow-xs line-clamp-2">
                      {preset.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Upload or URL */}
          <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-3">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
              2. Sube tu propia Imagen o añade un Enlace
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Local File Upload */}
              <div>
                <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-[#39A900] bg-white rounded-xl p-3 text-center cursor-pointer transition-colors group">
                  <Upload className="w-5 h-5 text-slate-400 group-hover:text-[#39A900] mb-1" />
                  <span className="text-xs font-semibold text-slate-700 group-hover:text-[#39A900]">
                    Subir foto desde tu equipo
                  </span>
                  <span className="text-[10px] text-slate-400 mt-0.5">JPG, PNG o WebP hasta 12 MB</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              </div>

              {/* Paste URL */}
              <div className="flex flex-col justify-center">
                <span className="text-xs font-medium text-slate-600 mb-1">
                  O pegar enlace de imagen web:
                </span>
                <div className="flex gap-1.5">
                  <input
                    type="url"
                    placeholder="https://ejemplo.com/fondo.jpg"
                    value={customUrlInput}
                    onChange={(e) => setCustomUrlInput(e.target.value)}
                    className="flex-1 px-2.5 py-1.5 text-xs text-slate-900 bg-white font-medium placeholder:text-slate-500 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#39A900]"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCustomUrl}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold rounded-lg transition-colors shrink-0"
                  >
                    Cargar
                  </button>
                </div>
              </div>
            </div>

            {uploadError && (
              <p className="text-xs text-rose-600 font-medium">{uploadError}</p>
            )}
          </div>

          {/* Overlay & Contrast Options */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                3. Capa de Contraste (Lectura)
              </label>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setSelectedOverlay('glass')}
                  className={`p-2.5 rounded-lg border text-left transition-colors ${
                    selectedOverlay === 'glass'
                      ? 'border-[#39A900] bg-emerald-50 text-[#39A900] font-bold shadow-xs'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <p className="font-semibold">Cristal Esmerilado</p>
                  <p className="text-[10px] text-slate-500 font-normal">Recomendado SENA</p>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedOverlay('dark')}
                  className={`p-2.5 rounded-lg border text-left transition-colors ${
                    selectedOverlay === 'dark'
                      ? 'border-[#39A900] bg-emerald-50 text-[#39A900] font-bold shadow-xs'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <p className="font-semibold">Velo Oscuro</p>
                  <p className="text-[10px] text-slate-500 font-normal">Para fondos claros</p>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedOverlay('light')}
                  className={`p-2.5 rounded-lg border text-left transition-colors ${
                    selectedOverlay === 'light'
                      ? 'border-[#39A900] bg-emerald-50 text-[#39A900] font-bold shadow-xs'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <p className="font-semibold">Velo Claro</p>
                  <p className="text-[10px] text-slate-500 font-normal">Estilo minimalista</p>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedOverlay('none')}
                  className={`p-2.5 rounded-lg border text-left transition-colors ${
                    selectedOverlay === 'none'
                      ? 'border-[#39A900] bg-emerald-50 text-[#39A900] font-bold shadow-xs'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <p className="font-semibold">Sin Velo</p>
                  <p className="text-[10px] text-slate-500 font-normal">Imagen pura</p>
                </button>
              </div>
            </div>

            {/* Color Accent & Blur */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                4. Color del Encabezado
              </label>
              <div className="flex items-center gap-2 flex-wrap mb-3">
                {SENA_COLOR_PRESETS.map((c) => (
                  <button
                    key={c.color}
                    type="button"
                    onClick={() => setSelectedColor(c.color)}
                    className={`w-7 h-7 rounded-full border-2 transition-transform ${
                      selectedColor === c.color ? 'scale-110 border-slate-900 ring-2 ring-[#39A900]' : 'border-white hover:scale-105'
                    }`}
                    style={{ backgroundColor: c.color }}
                    title={c.name}
                  />
                ))}
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-slate-800">Desenfoque Suave</span>
                  <p className="text-[10px] text-slate-500">Mejora el enfoque en las tarjetas</p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsBlur(!isBlur)}
                  className={`w-11 h-6 rounded-full transition-colors relative flex items-center p-0.5 ${
                    isBlur ? 'bg-[#39A900]' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform transform ${
                      isBlur ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>

        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-800 bg-white border border-slate-300 rounded-lg transition-colors"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-5 py-2 text-xs font-bold text-white bg-[#39A900] hover:bg-[#2c8200] rounded-lg transition-colors shadow-xs flex items-center gap-1.5"
          >
            <Check className="w-4 h-4" />
            <span>Guardar Fondo Personalizado</span>
          </button>
        </div>

      </div>
    </div>
  );
};
