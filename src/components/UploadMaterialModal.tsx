import React, { useState } from 'react';
import { Board, LearningMaterial, MaterialType, User } from '../types/index.ts';
import { X, Upload, FileText, Video, BookOpen, Link as LinkIcon, Check, AlertCircle, Trash2, ExternalLink, Sparkles } from 'lucide-react';

interface UploadMaterialModalProps {
  isOpen: boolean;
  onClose: () => void;
  boards: Board[];
  defaultBoardId?: string;
  currentUser?: User | null;
  onSave: (data: Partial<LearningMaterial>) => Promise<void>;
}

export const UploadMaterialModal: React.FC<UploadMaterialModalProps> = ({
  isOpen,
  onClose,
  boards,
  defaultBoardId,
  currentUser,
  onSave
}) => {
  const [type, setType] = useState<MaterialType>('guia');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [targetBoardId, setTargetBoardId] = useState<string>(defaultBoardId || '');
  const [competencia, setCompetencia] = useState('');
  const [ficha, setFicha] = useState('');
  const [duration, setDuration] = useState('');
  const [url, setUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState('');
  const [fileDataUrl, setFileDataUrl] = useState<string>('');
  const defaultAuthor = currentUser?.name || boards.find(b => b.id === defaultBoardId)?.creatorName || 'Instructor SENA';
  const [authorInput, setAuthorInput] = useState(defaultAuthor);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  // Normalizes URLs so links like 'youtube.com/...' or 'drive.google.com/...' synchronize properly
  const formatUrl = (raw: string): string => {
    const trimmed = raw.trim();
    if (!trimmed) return '';
    if (/^(https?:\/\/|data:|blob:)/i.test(trimmed)) {
      return trimmed;
    }
    return `https://${trimmed}`;
  };

  const isYouTubeUrl = (testUrl: string): boolean => {
    return /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/.test(testUrl);
  };

  const isDriveUrl = (testUrl: string): boolean => {
    return /drive\.google\.com|docs\.google\.com/i.test(testUrl);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setFileSize(`${(file.size / (1024 * 1024)).toFixed(1)} MB`);

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFileDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleClearFile = () => {
    setFileName('');
    setFileSize('');
    setFileDataUrl('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMessage('Por favor ingresa un título para el material pedagógico.');
      return;
    }

    const cleanUrl = formatUrl(url);

    // If video type, url is required
    if (type === 'video' && !cleanUrl) {
      setErrorMessage('Por favor ingresa el enlace del video o recurso multimedia.');
      return;
    }

    try {
      setIsSubmitting(true);
      setErrorMessage(null);

      const targetBoard = boards.find(b => b.id === targetBoardId);

      // Determine final URL and file metadata
      let finalUrl: string | undefined = undefined;
      if (type === 'video') {
        finalUrl = cleanUrl;
      } else {
        finalUrl = fileDataUrl || cleanUrl || undefined;
      }

      const defaultFileName = type === 'guia' 
        ? 'Guia_Aprendizaje_SENA.pdf' 
        : type === 'video' 
        ? 'Recurso_Video' 
        : 'Material_Tecnico_SENA.pdf';

      const authorName = authorInput.trim() || currentUser?.name || targetBoard?.creatorName || 'Instructor SENA';
      const authorId = (currentUser?.name && authorName.toLowerCase() === currentUser.name.toLowerCase()) 
        ? currentUser.id 
        : (targetBoard?.creatorName && authorName.toLowerCase() === targetBoard.creatorName.toLowerCase()) 
        ? targetBoard.creatorId 
        : (currentUser?.id || targetBoard?.creatorId || 'user-docente-1');
      const authorRole = currentUser?.role || 'docente';

      await onSave({
        title: title.trim(),
        description: description.trim(),
        type,
        boardId: targetBoardId || undefined,
        boardTitle: targetBoard ? targetBoard.title : 'Repositorio General SENA',
        competencia: competencia.trim() || undefined,
        ficha: ficha.trim() || undefined,
        duration: duration.trim() || undefined,
        url: finalUrl,
        fileName: fileName || (cleanUrl ? (cleanUrl.split('/').pop()?.split('?')[0] || defaultFileName) : defaultFileName),
        fileSize: fileSize || (type === 'video' ? 'Enlace Web' : cleanUrl ? 'Recurso Web' : '1.8 MB'),
        mimeType: type === 'video' ? 'video/url' : cleanUrl ? 'text/uri-list' : 'application/pdf',
        authorName,
        authorId,
        authorRole
      });

      onClose();
    } catch (err: any) {
      setErrorMessage(err.message || 'Error al guardar el material.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden text-slate-900">
        
        {/* Header */}
        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#39A900] text-white flex items-center justify-center font-bold shadow-xs">
              <Upload className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 font-display">
                Subir Material de Formación / Guía SENA
              </h2>
              <p className="text-xs text-slate-500">
                Comparte guías de aprendizaje, videos explicativos y material técnico para tus aprendices.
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 flex-1">
          {errorMessage && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Type Selection */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
              Tipo de Recurso Pedagógico *
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setType('guia')}
                className={`p-3 rounded-xl border text-center transition-all flex flex-col items-center gap-1.5 ${
                  type === 'guia'
                    ? 'border-[#39A900] bg-emerald-50 text-[#2c8200] font-bold shadow-xs ring-1 ring-[#39A900]'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <FileText className={`w-5 h-5 ${type === 'guia' ? 'text-[#39A900]' : 'text-slate-400'}`} />
                <span className="text-xs">Guía de Aprendizaje</span>
              </button>

              <button
                type="button"
                onClick={() => setType('video')}
                className={`p-3 rounded-xl border text-center transition-all flex flex-col items-center gap-1.5 ${
                  type === 'video'
                    ? 'border-rose-500 bg-rose-50 text-rose-700 font-bold shadow-xs ring-1 ring-rose-400'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Video className={`w-5 h-5 ${type === 'video' ? 'text-rose-600' : 'text-slate-400'}`} />
                <span className="text-xs">Video o Enlace</span>
              </button>

              <button
                type="button"
                onClick={() => setType('material')}
                className={`p-3 rounded-xl border text-center transition-all flex flex-col items-center gap-1.5 ${
                  type === 'material'
                    ? 'border-[#00324D] bg-sky-50 text-[#00324D] font-bold shadow-xs ring-1 ring-[#00324D]'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <BookOpen className={`w-5 h-5 ${type === 'material' ? 'text-[#00324D]' : 'text-slate-400'}`} />
                <span className="text-xs">Material Técnico</span>
              </button>
            </div>
          </div>

          {/* Title */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Título del Material *
            </label>
            <input
              type="text"
              required
              placeholder={
                type === 'guia'
                  ? 'Ej. Guía de Aprendizaje N° 03: Arquitectura y Frontend'
                  : type === 'video'
                  ? 'Ej. Videotutorial: Sensores Ambientales y Micro-Redes Fotovoltaicas'
                  : 'Ej. Manual Técnico: Rúbricas y Criterios de Evaluación'
              }
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 text-xs font-semibold text-slate-900 bg-white placeholder:text-slate-400 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#39A900] focus:border-[#39A900] transition-colors"
            />
          </div>

          {/* Instructor Author Name */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-slate-700">
                Instructor Responsable / Autor del Material *
              </label>
              <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                Se notificará con este nombre
              </span>
            </div>
            <input
              type="text"
              required
              placeholder="Nombre del instructor o autor"
              value={authorInput}
              onChange={(e) => setAuthorInput(e.target.value)}
              className="w-full px-3 py-1.5 text-xs font-semibold text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#39A900]"
            />
          </div>

          {/* Description & Orientations */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-bold text-slate-700">
                Descripción & Orientaciones para los Aprendices
              </label>
              <span className="text-[11px] text-slate-400">
                {description.length} caracteres
              </span>
            </div>
            <textarea
              rows={4}
              placeholder="Explica qué competencias desarrollarán los aprendices, las instrucciones técnicas paso a paso y cómo deben utilizar este recurso formativo..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs font-medium text-slate-900 bg-white placeholder:text-slate-400 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#39A900] focus:border-[#39A900] transition-colors resize-y min-h-[90px] leading-relaxed"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Esta orientación se visualizará claramente en la tarjeta del material para guiar a los aprendices en su formación integral.
            </p>
          </div>

          {/* Target Board & Ficha */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Asignar a Muro SENA
              </label>
              <select
                value={targetBoardId}
                onChange={(e) => setTargetBoardId(e.target.value)}
                className="w-full px-3 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#39A900] focus:border-[#39A900] transition-colors"
              >
                <option value="" className="text-slate-900 bg-white">Repositorio General (Todos los muros)</option>
                {boards.map((b) => (
                  <option key={b.id} value={b.id} className="text-slate-900 bg-white">
                    {b.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Ficha / Programa SENA
              </label>
              <input
                type="text"
                placeholder="Ej. Ficha 2721450 - ADSO"
                value={ficha}
                onChange={(e) => setFicha(e.target.value)}
                className="w-full px-3 py-2 text-xs font-medium text-slate-900 bg-white placeholder:text-slate-400 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#39A900] focus:border-[#39A900] transition-colors"
              />
            </div>
          </div>

          {/* Competencia & Duration */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Competencia / RAP
              </label>
              <input
                type="text"
                placeholder="Ej. 220501096 - Desarrollar software"
                value={competencia}
                onChange={(e) => setCompetencia(e.target.value)}
                className="w-full px-3 py-2 text-xs font-medium text-slate-900 bg-white placeholder:text-slate-400 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#39A900] focus:border-[#39A900] transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Duración Estimada
              </label>
              <input
                type="text"
                placeholder={type === 'video' ? 'Ej. 25 min' : 'Ej. 40 Horas'}
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="w-full px-3 py-2 text-xs font-medium text-slate-900 bg-white placeholder:text-slate-400 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#39A900] focus:border-[#39A900] transition-colors"
              />
            </div>
          </div>

          {/* Attachment for Guia / Document OR Video Link */}
          {type === 'video' ? (
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2.5">
              <label className="block text-xs font-bold text-slate-800">
                Enlace de Video (YouTube, Vimeo, Google Drive o Enlace Web) *
              </label>
              <div className="relative">
                <LinkIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  required
                  placeholder="https://www.youtube.com/watch?v=... o pega cualquier enlace"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs font-medium text-slate-900 bg-white placeholder:text-slate-400 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500 transition-colors"
                />
              </div>

              {/* Live Link Feedback */}
              {url.trim() && (
                <div className="flex items-center gap-1.5 text-[11px] pt-1">
                  {isYouTubeUrl(url) ? (
                    <span className="font-semibold text-rose-700 bg-rose-100/80 px-2 py-0.5 rounded flex items-center gap-1">
                      <Video className="w-3 h-3 text-rose-600" />
                      ✓ Video de YouTube detectado (reproducción integrada en el muro)
                    </span>
                  ) : isDriveUrl(url) ? (
                    <span className="font-semibold text-blue-700 bg-blue-100/80 px-2 py-0.5 rounded flex items-center gap-1">
                      <ExternalLink className="w-3 h-3 text-blue-600" />
                      ✓ Enlace de Google Drive detectado
                    </span>
                  ) : (
                    <span className="font-semibold text-emerald-700 bg-emerald-100/80 px-2 py-0.5 rounded flex items-center gap-1">
                      <Check className="w-3 h-3 text-emerald-600" />
                      ✓ Enlace web configurado para sincronizar
                    </span>
                  )}
                </div>
              )}

              <p className="text-[11px] text-slate-500">
                Los videos de YouTube cuentan con reproductor integrado en el muro. También puedes enlazar clases grabadas en Teams, Meet o Google Drive.
              </p>
            </div>
          ) : (
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-slate-800">
                  Archivo de Guía o Documento (PDF, DOCX, ZIP, PPTX)
                </label>
                {fileName && (
                  <button
                    type="button"
                    onClick={handleClearFile}
                    className="text-[11px] text-rose-600 hover:text-rose-700 font-semibold flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Quitar archivo</span>
                  </button>
                )}
              </div>

              <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-[#39A900] bg-white rounded-xl p-4 text-center cursor-pointer transition-colors group">
                <Upload className="w-6 h-6 text-slate-400 group-hover:text-[#39A900] mb-1" />
                <span className="text-xs font-semibold text-slate-800 group-hover:text-[#39A900]">
                  {fileName ? `✓ Archivo adjunto: ${fileName}` : 'Haz clic para seleccionar o arrastra el archivo'}
                </span>
                <span className="text-[10px] text-slate-500 mt-0.5">
                  {fileSize ? `Tamaño estimado: ${fileSize}` : 'Soporta PDF, DOCX, PPTX, ZIP hasta 25 MB'}
                </span>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.ppt,.pptx,.zip,.txt"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>

              {/* Direct Web or Cloud Link */}
              <div className="space-y-1 pt-1">
                <label className="block text-[11px] font-bold text-slate-700">
                  O pegar enlace web al recurso (Google Drive, OneDrive, Zajuna SENA):
                </label>
                <div className="relative">
                  <LinkIcon className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    placeholder="https://drive.google.com/... o https://ejemplo.com/guia.pdf"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 text-xs font-medium text-slate-900 bg-white placeholder:text-slate-400 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#39A900] focus:border-[#39A900] transition-colors"
                  />
                </div>
                {url.trim() && (
                  <p className="text-[10px] text-emerald-700 font-semibold mt-0.5 flex items-center gap-1">
                    <Check className="w-3 h-3" />
                    <span>Enlace listo para sincronizar con aprendices</span>
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Footer Submit */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-white border border-slate-300 rounded-lg transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 text-xs font-bold text-white bg-[#39A900] hover:bg-[#2c8200] disabled:opacity-50 rounded-lg transition-colors shadow-xs flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>{isSubmitting ? 'Guardando...' : 'Publicar Material'}</span>
            </button>
          </div>
        </form>

      </div>
    </div>
  );
};
