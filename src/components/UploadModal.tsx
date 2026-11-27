import React, { useState, useRef, useEffect } from 'react';
import { Board, EvidenceType, Post, User } from '../types/index.ts';
import { api } from '../services/api.ts';
import { unwrapRedirectUrl } from '../utils/mediaPreview.ts';
import {
  X,
  FileText,
  Image as ImageIcon,
  Video,
  Link as LinkIcon,
  Upload,
  Music,
  Check,
  User as UserIcon,
  AlertCircle,
  Loader2,
  Trash2,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  board: Board;
  currentUser?: User | null;
  defaultColumnId?: string;
  onSave: (postData: Partial<Post>) => Promise<void> | void;
  postToEdit?: Post | null;
}

const COLOR_OPTIONS = [
  { label: 'Blanco', value: '#ffffff' },
  { label: 'Verde Menta', value: '#f0fdf4' },
  { label: 'Celeste', value: '#eff6ff' },
  { label: 'Ámbar Cálido', value: '#fefce8' },
  { label: 'Lavanda', value: '#faf5ff' },
  { label: 'Rosa Suave', value: '#fff1f2' }
];

function inferEvidenceTypeFromAttachment(opts: {
  mediaUrl: string;
  audioUrl: string;
  externalLink: string;
  fileName: string;
  mimeType: string;
}): EvidenceType {
  const { mediaUrl, audioUrl, externalLink, fileName, mimeType } = opts;
  const lowerMime = (mimeType || '').toLowerCase();
  const lowerName = (fileName || '').toLowerCase();
  const lowerMedia = (mediaUrl || '').toLowerCase();
  const lowerLink = (externalLink || '').toLowerCase();

  if (audioUrl || lowerMime.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|aac)$/i.test(lowerName)) {
    return 'audio';
  }
  if (
    lowerMime.startsWith('image/') ||
    lowerMedia.startsWith('data:image/') ||
    /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(lowerName) ||
    /\.(png|jpe?g|gif|webp|bmp|svg)(\?.*)?$/i.test(lowerMedia)
  ) {
    return 'image';
  }
  if (
    lowerMime.startsWith('video/') ||
    lowerMedia.startsWith('data:video/') ||
    /\.(mp4|webm|mov|avi|mkv)$/i.test(lowerName) ||
    /\.(mp4|webm|mov)(\?.*)?$/i.test(lowerMedia) ||
    lowerMedia.includes('youtube.com') ||
    lowerMedia.includes('youtu.be')
  ) {
    return 'video';
  }
  if (mediaUrl || fileName) {
    return 'document';
  }
  if (lowerLink) {
    if (lowerLink.includes('youtube.com') || lowerLink.includes('youtu.be')) {
      return 'video';
    }
    return 'link';
  }
  return 'text';
}

export const UploadModal: React.FC<UploadModalProps> = ({
  isOpen,
  onClose,
  board,
  currentUser,
  defaultColumnId,
  onSave,
  postToEdit
}) => {
  const [title, setTitle] = useState(postToEdit?.title || '');
  const [content, setContent] = useState(postToEdit?.content || '');
  const [columnId, setColumnId] = useState(
    postToEdit?.columnId || defaultColumnId || (board.columns?.[0]?.id ?? '')
  );

  // Independent File Attachment State (NEVER overwrites or couples with externalLink)
  const [mediaUrl, setMediaUrl] = useState(postToEdit?.mediaUrl || '');
  const [audioUrl, setAudioUrl] = useState(postToEdit?.audioUrl || '');
  const [fileName, setFileName] = useState(postToEdit?.fileName || '');
  const [fileSize, setFileSize] = useState(postToEdit?.fileSize || '');
  const [mimeType, setMimeType] = useState(postToEdit?.mimeType || '');

  // Completely Independent Web / Drive Link State
  const [externalLink, setExternalLink] = useState(postToEdit?.externalLink || '');
  const [mediaTitle, setMediaTitle] = useState(postToEdit?.mediaTitle || '');

  // Optional Extra Metadata
  const [showExtras, setShowExtras] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>(postToEdit?.tags || []);
  const [dueDate, setDueDate] = useState(postToEdit?.dueDate || '');
  const [cardColor, setCardColor] = useState(postToEdit?.color || '#ffffff');

  const [dragActive, setDragActive] = useState(false);
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const isTeacherOrAdmin =
    currentUser?.role === 'admin' ||
    currentUser?.userType === 'admin' ||
    currentUser?.role === 'docente' ||
    currentUser?.userType === 'instructor' ||
    (!!currentUser?.id && currentUser.id === board.creatorId);

  const resolveInitialAuthorName = () => {
    if (postToEdit?.authorName) return postToEdit.authorName;
    if (isTeacherOrAdmin && currentUser?.name) return currentUser.name;
    if (currentUser?.name && !currentUser.id?.startsWith('participant-') && currentUser.name !== 'Participante') {
      return currentUser.name;
    }
    if (typeof window !== 'undefined') {
      return localStorage.getItem('sena_participant_name') || '';
    }
    return '';
  };

  const [authorName, setAuthorName] = useState(resolveInitialAuthorName);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const contentRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (isOpen) {
      setSubmitError(null);
      setIsUploadingFile(false);
      setIsSubmitting(false);
      setDragActive(false);

      if (postToEdit) {
        setTitle(postToEdit.title || '');
        setContent(postToEdit.content || '');
        setColumnId(postToEdit.columnId || defaultColumnId || (board.columns?.[0]?.id ?? ''));
        setMediaUrl(postToEdit.mediaUrl || '');
        setAudioUrl(postToEdit.audioUrl || '');
        setFileName(postToEdit.fileName || '');
        setFileSize(postToEdit.fileSize || '');
        setMimeType(postToEdit.mimeType || '');
        // Avoid pre-filling an artificial duplicated upload path into externalLink
        const cleanExtLink =
          postToEdit.externalLink && postToEdit.externalLink !== postToEdit.mediaUrl
            ? postToEdit.externalLink
            : (postToEdit.evidenceType === 'link' ? postToEdit.externalLink || '' : '');
        setExternalLink(cleanExtLink);
        setMediaTitle(postToEdit.mediaTitle || '');
        setTags(postToEdit.tags ? [...postToEdit.tags] : []);
        setDueDate(postToEdit.dueDate || '');
        setCardColor(postToEdit.color || '#ffffff');
        setAuthorName(postToEdit.authorName || resolveInitialAuthorName());
        setShowExtras(Boolean((postToEdit.tags && postToEdit.tags.length > 0) || postToEdit.dueDate || (postToEdit.color && postToEdit.color !== '#ffffff')));
      } else {
        setTitle('');
        setContent('');
        setColumnId(defaultColumnId || (board.columns?.[0]?.id ?? ''));
        setMediaUrl('');
        setAudioUrl('');
        setFileName('');
        setFileSize('');
        setMimeType('');
        setExternalLink('');
        setMediaTitle('');
        setTags([]);
        setDueDate('');
        setCardColor('#ffffff');
        setAuthorName(resolveInitialAuthorName());
        setShowExtras(false);
      }
    }
  }, [isOpen, postToEdit, defaultColumnId, board.columns]);

  if (!isOpen) return null;

  if (board.isFrozen && !isTeacherOrAdmin && !postToEdit) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
        <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md p-6 text-center">
          <div className="w-12 h-12 rounded-full bg-sky-100 text-sky-800 flex items-center justify-center mx-auto mb-3">
            <span className="text-2xl">❄️</span>
          </div>
          <h3 className="text-base font-bold text-slate-900 font-display mb-1">
            Muro Congelado por el Instructor
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed mb-5">
            {board.frozenMessage || 'El periodo de recepción de nuevas evidencias para este muro ha finalizado. Las evidencias existentes están en modo de solo lectura y revisión docente.'}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 px-4 bg-[#39A900] hover:bg-[#2c8200] text-white text-xs font-bold rounded-xl transition-colors shadow-xs"
          >
            Entendido
          </button>
        </div>
      </div>
    );
  }

  const handleAddTag = () => {
    if (tagInput.trim() && !tags.includes(tagInput.trim())) {
      setTags([...tags, tagInput.trim()]);
      setTagInput('');
    }
  };

  const handleRemoveTag = (index: number) => {
    setTags(tags.filter((_, i) => i !== index));
  };

  const compressImageDataUrl = (dataUrl: string, type: string): Promise<string> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const MAX_DIM = 1400;
        let { width, height } = img;
        if (width > MAX_DIM || height > MAX_DIM) {
          const ratio = Math.min(MAX_DIM / width, MAX_DIM / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const outputType = type === 'image/png' && dataUrl.length < 700 * 1024 ? 'image/png' : 'image/jpeg';
        resolve(canvas.toDataURL(outputType, 0.82));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  };

  // Independent local file upload: NEVER modifies externalLink
  const handleFileUpload = (file: File) => {
    const formattedSize = file.size >= 1024 * 1024
      ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.max(1, Math.round(file.size / 1024))} KB`;

    const effectiveMime =
      file.type || (/\.html?$/i.test(file.name) ? 'text/html' : '');

    setFileName(file.name);
    setFileSize(formattedSize);
    setMimeType(effectiveMime);
    setSubmitError(null);
    setIsUploadingFile(true);

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        let dataUrl = e.target?.result as string;
        if (effectiveMime.startsWith('image/') && file.size > 300 * 1024) {
          dataUrl = await compressImageDataUrl(dataUrl, effectiveMime);
        }

        let resolvedUrl = dataUrl;
        try {
          const uploaded = await api.uploadFile({
            fileName: file.name,
            fileSize: formattedSize,
            mimeType: effectiveMime,
            dataUrl
          });
          if (uploaded?.fileUrl) {
            resolvedUrl = uploaded.fileUrl;
          }
        } catch (uploadErr: any) {
          console.warn('Fallback a payload local si /api/upload falla:', uploadErr?.message);
        }

        if (file.type.startsWith('audio/')) {
          setAudioUrl(resolvedUrl);
          setMediaUrl('');
        } else {
          setMediaUrl(resolvedUrl);
          setAudioUrl('');
        }

        if (!title.trim()) {
          setTitle(file.name.replace(/\.[^/.]+$/, ''));
        }
      } catch (err: any) {
        setSubmitError(err?.message || 'No se pudo procesar el archivo seleccionado.');
      } finally {
        setIsUploadingFile(false);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }
    };
    reader.onerror = () => {
      setIsUploadingFile(false);
      setSubmitError('Error leyendo el archivo desde el dispositivo.');
    };
    reader.readAsDataURL(file);
  };

  const handleClearUploadedFile = () => {
    setMediaUrl('');
    setAudioUrl('');
    setFileName('');
    setFileSize('');
    setMimeType('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  };

  const normalizeExternalUrl = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return '';
    const unwrapped = unwrapRedirectUrl(trimmed);
    if (/^(https?:\/\/|mailto:|\/)/i.test(unwrapped)) return unwrapped;
    if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(unwrapped)) {
      return `https://${unwrapped}`;
    }
    return unwrapped;
  };

  const detectedType = inferEvidenceTypeFromAttachment({
    mediaUrl,
    audioUrl,
    externalLink,
    fileName,
    mimeType
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || isUploadingFile) return;

    const cleanExternalLink = normalizeExternalUrl(externalLink);
    const hasAttachment = Boolean(mediaUrl || audioUrl || cleanExternalLink);
    const hasText = Boolean(title.trim() || content.trim());

    if (!hasAttachment && !hasText) {
      setSubmitError('Agrega al menos un archivo, un enlace web/Drive o una descripción para publicar.');
      return;
    }

    const finalTitle =
      title.trim() ||
      (content.trim() ? content.trim().split('\n')[0].slice(0, 80) : '') ||
      (fileName ? fileName.replace(/\.[^/.]+$/, '') : '') ||
      (mediaTitle.trim()) ||
      (cleanExternalLink ? 'Recurso / Enlace compartido' : '') ||
      'Evidencia de Aprendizaje';

    const cleanAuthor = authorName.trim();
    const finalAuthorName =
      cleanAuthor ||
      (isTeacherOrAdmin ? currentUser?.name || board.creatorName : '') ||
      'Participante';

    if (cleanAuthor && !isTeacherOrAdmin && typeof window !== 'undefined') {
      localStorage.setItem('sena_participant_name', cleanAuthor);
    }

    const effectiveRole: 'estudiante' | 'docente' | 'admin' = isTeacherOrAdmin
      ? currentUser?.role === 'admin' || currentUser?.userType === 'admin'
        ? 'admin'
        : 'docente'
      : 'estudiante';

    let finalAuthorId = postToEdit?.authorId || currentUser?.id;
    let finalAuthorAvatar = postToEdit?.authorAvatar || currentUser?.avatar;

    if (currentUser?.name && finalAuthorName.toLowerCase() === currentUser.name.toLowerCase()) {
      finalAuthorId = currentUser.id;
      finalAuthorAvatar = currentUser.avatar;
    } else if (board.creatorName && finalAuthorName.toLowerCase() === board.creatorName.toLowerCase()) {
      finalAuthorId = board.creatorId;
      finalAuthorAvatar = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(board.creatorName)}&backgroundColor=39a900`;
    } else {
      finalAuthorId = postToEdit?.authorId || `participant-${finalAuthorName.toLowerCase().replace(/[^a-z0-9]/g, '') || Date.now()}`;
      finalAuthorAvatar = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(finalAuthorName)}&backgroundColor=${effectiveRole === 'docente' || effectiveRole === 'admin' ? '39a900' : 'dcfce7'}`;
    }

    const validColumnIds = (board.columns || []).map((c) => c.id);
    let resolvedColumnId = columnId;
    if (board.columns && board.columns.length > 0) {
      if (!resolvedColumnId || !validColumnIds.includes(resolvedColumnId)) {
        resolvedColumnId =
          defaultColumnId && validColumnIds.includes(defaultColumnId)
            ? defaultColumnId
            : board.columns[0].id;
      }
    }

    // Preserve YouTube/video external links inside mediaUrl ONLY when no local file was uploaded
    const finalMediaUrl =
      mediaUrl ||
      (detectedType === 'video' && cleanExternalLink ? cleanExternalLink : undefined);

    try {
      setIsSubmitting(true);
      setSubmitError(null);
      await onSave({
        title: finalTitle,
        content: content.trim(),
        evidenceType: detectedType,
        columnId: resolvedColumnId,
        mediaUrl: finalMediaUrl || undefined,
        mediaTitle: mediaTitle.trim() || undefined,
        externalLink: cleanExternalLink || undefined,
        audioUrl: audioUrl || undefined,
        fileName: fileName || undefined,
        fileSize: fileSize || undefined,
        mimeType: mimeType || undefined,
        tags,
        dueDate: dueDate || undefined,
        color: cardColor,
        status: postToEdit?.status || 'entregada',
        authorId: finalAuthorId,
        authorName: finalAuthorName,
        authorRole: effectiveRole,
        authorAvatar: finalAuthorAvatar
      });
      onClose();
    } catch (err: any) {
      console.error('Error al publicar evidencia:', err);
      setSubmitError(
        err?.message || 'Ocurrió un error al guardar la evidencia en el servidor. Inténtalo nuevamente.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const hasUploadedFile = Boolean(mediaUrl || audioUrl || fileName);
  const isUploadedImage =
    Boolean(mediaUrl) &&
    (mimeType.startsWith('image/') ||
      mediaUrl.startsWith('data:image/') ||
      /\.(png|jpe?g|gif|webp|bmp|svg)(\?.*)?$/i.test(mediaUrl));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-xl max-h-[92vh] overflow-y-auto">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white z-10">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 font-display">
              {postToEdit ? 'Editar Evidencia' : 'Subir Evidencia Rápida'}
            </h2>
            <p className="text-xs text-slate-500 truncate max-w-md">
              Tablero: <span className="font-medium text-slate-700">{board.title}</span>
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

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4">
          {/* Author Name ONLY (No Aprendiz / Instructor role characterization for normal entrants) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-800 mb-1">
                <UserIcon className="w-3.5 h-3.5 text-[#39A900]" />
                <span>Tu Nombre</span>
              </label>
              <input
                type="text"
                placeholder="Ej. María Fernanda López"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-900 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#39A900]"
              />
            </div>

            {board.columns && board.columns.length > 0 && (
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Columna / Fase
                </label>
                <select
                  value={columnId}
                  onChange={(e) => setColumnId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900 bg-white font-semibold focus:outline-none focus:ring-2 focus:ring-[#39A900]"
                >
                  {board.columns.map((col) => (
                    <option key={col.id} value={col.id}>
                      {col.title}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Title (Optional - auto-generated from file, link or description if blank) */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-bold text-slate-800">
                Título de la Evidencia
              </label>
              <span className="text-[11px] text-slate-400">
                Opcional (se autocompleta con tu archivo o nota)
              </span>
            </div>
            <input
              type="text"
              placeholder="Ej. Taller práctico, fotografía o entrega de fase"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  contentRef.current?.focus();
                }
              }}
              className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 bg-white font-semibold placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#39A900]"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              Descripción o comentario (opcional)
            </label>
            <textarea
              ref={contentRef}
              rows={2}
              placeholder="Escribe aquí notas, explicación o comentarios sobre tu evidencia..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-xs sm:text-sm text-slate-900 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#39A900] resize-none leading-relaxed"
            />
          </div>

          {/* BLOCK A: Direct 1-Click / Drag-and-Drop File Upload (100% Independent of Link) */}
          <div className="space-y-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5 text-[#39A900]" />
                <span>Subir Archivo desde tu dispositivo (Opcional)</span>
              </label>
              <span className="text-[10px] font-medium text-slate-500">
                No requiere enlace
              </span>
            </div>

            {!hasUploadedFile ? (
              <div
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-colors ${
                  dragActive
                    ? 'border-[#39A900] bg-emerald-50'
                    : 'border-slate-300 hover:border-[#39A900] bg-white'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,video/*,audio/*,.html,.htm,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.csv,.zip"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      handleFileUpload(e.target.files[0]);
                    }
                  }}
                />
                <div className="flex flex-col items-center justify-center gap-1">
                  <div className="w-9 h-9 rounded-full bg-emerald-50 text-[#39A900] flex items-center justify-center mb-0.5">
                    {isUploadingFile ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <Upload className="w-5 h-5" />
                    )}
                  </div>
                  <p className="text-xs font-bold text-slate-800">
                    {isUploadingFile
                      ? 'Cargando archivo al tablero...'
                      : 'Haz clic o arrastra un archivo aquí'}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Imágenes, HTML interactivo, PDF, Word, Excel, PowerPoint, Videos o Audios
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-3 bg-white border border-emerald-200 rounded-xl flex items-center gap-3 shadow-2xs">
                {isUploadedImage && mediaUrl ? (
                  <img
                    src={mediaUrl}
                    alt="Vista previa"
                    className="w-12 h-12 object-cover rounded-lg shrink-0 border border-slate-200"
                    referrerPolicy="no-referrer"
                  />
                ) : audioUrl ? (
                  <div className="w-10 h-10 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
                    <Music className="w-5 h-5" />
                  </div>
                ) : mimeType.startsWith('video/') ? (
                  <div className="w-10 h-10 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                    <Video className="w-5 h-5" />
                  </div>
                ) : (
                  <div className="w-10 h-10 rounded-lg bg-emerald-100 text-[#2c8200] flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-slate-900 truncate">
                    {fileName || 'Archivo adjunto listo'}
                  </p>
                  <p className="text-[11px] text-emerald-700 font-medium">
                    {fileSize ? `${fileSize} · ` : ''}Archivo listo para publicar
                  </p>
                  {audioUrl && <audio controls className="w-full h-7 mt-1.5" src={audioUrl} />}
                </div>

                <button
                  type="button"
                  onClick={handleClearUploadedFile}
                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors shrink-0"
                  title="Quitar archivo"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* BLOCK B: Completely Independent Optional Web / Google Drive / Video Link */}
          <div className="space-y-1.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <LinkIcon className="w-3.5 h-3.5 text-sky-600" />
                <span>Pegar Enlace Web, YouTube o Google Drive (Opcional)</span>
              </label>
              {externalLink && (
                <button
                  type="button"
                  onClick={() => setExternalLink('')}
                  className="text-[11px] text-rose-600 hover:underline font-medium"
                >
                  Limpiar enlace
                </button>
              )}
            </div>
            <input
              type="text"
              placeholder="Opcional: https://drive.google.com/... o https://youtu.be/..."
              value={externalLink}
              onChange={(e) => setExternalLink(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900 bg-white font-medium placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
            {externalLink.trim().toLowerCase().startsWith('sandbox:') ? (
              <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 font-medium">
                Los enlaces «sandbox:» son privados de una sesión de chat y no se pueden abrir desde otros equipos. Descarga ese archivo y súbelo arriba en «Subir Archivo».
              </p>
            ) : (
              <p className="text-[11px] text-slate-500">
                Totalmente independiente: puedes subir solo un archivo, solo un enlace, o ambos a la vez.
              </p>
            )}
          </div>

          {/* Collapsible Optional Extras (Tags, Due Date, Card Color) */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowExtras(!showExtras)}
              className="w-full px-3.5 py-2 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 flex items-center justify-between transition-colors"
            >
              <span className="flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
                <span>Etiquetas, color de tarjeta y opciones extra</span>
              </span>
              {showExtras ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
            </button>

            {showExtras && (
              <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-4 bg-white border-t border-slate-200">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Etiquetas
                  </label>
                  <div className="flex items-center gap-1.5 mb-2">
                    <input
                      type="text"
                      placeholder="Escribe y pulsa Enter"
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddTag();
                        }
                      }}
                      className="flex-1 px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs text-slate-900 bg-white focus:ring-1 focus:ring-[#39A900]"
                    />
                    <button
                      type="button"
                      onClick={handleAddTag}
                      className="px-2.5 py-1.5 text-xs bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-lg transition-colors"
                    >
                      Añadir
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {tags.map((tag, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 text-[11px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md"
                      >
                        #{tag}
                        <button
                          type="button"
                          onClick={() => handleRemoveTag(idx)}
                          className="text-slate-400 hover:text-slate-700"
                        >
                          &times;
                        </button>
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Fecha Límite / Entrega
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs bg-white focus:ring-1 focus:ring-sky-500"
                  />

                  <div className="mt-3">
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Color de Tarjeta
                    </label>
                    <div className="flex items-center gap-2">
                      {COLOR_OPTIONS.map((c) => (
                        <button
                          key={c.value}
                          type="button"
                          onClick={() => setCardColor(c.value)}
                          className={`w-6 h-6 rounded-full border border-slate-300 transition-transform ${
                            cardColor === c.value ? 'ring-2 ring-sky-600 scale-110' : 'hover:scale-105'
                          }`}
                          style={{ backgroundColor: c.value }}
                          title={c.label}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {submitError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 font-semibold flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          {/* Submit */}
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
              disabled={isSubmitting || isUploadingFile}
              className="px-6 py-2.5 text-xs font-bold text-white bg-[#39A900] hover:bg-[#2c8200] disabled:opacity-60 rounded-xl transition-all shadow-md flex items-center gap-2"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin text-white" />
              ) : (
                <Check className="w-4 h-4 text-white" />
              )}
              <span>
                {isSubmitting
                  ? 'Publicando evidencia...'
                  : isUploadingFile
                  ? 'Cargando archivo...'
                  : postToEdit
                  ? 'Guardar Cambios'
                  : 'Publicar Evidencia'}
              </span>
            </button>
          </div>
        </form>

      </div>
    </div>
  );
};
