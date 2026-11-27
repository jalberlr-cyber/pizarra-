import React, { useEffect, useState } from 'react';
import { Post } from '../types/index.ts';
import { api } from '../services/api.ts';
import {
  classifyMedia,
  LinkPreviewMeta,
  dataUrlToBlobUrl,
  decodeTextDataUrl,
  decodeFullTextDataUrl
} from '../utils/mediaPreview.ts';
import {
  X,
  Download,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Globe,
  AlertTriangle,
  Sparkles,
  FileCode2,
  FolderOpen,
  Music,
  Video,
  ShieldAlert,
  Loader2,
  Eye
} from 'lucide-react';

const HTML_IFRAME_SANDBOX =
  'allow-scripts allow-forms allow-modals allow-popups allow-downloads';

interface DocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
  post: Post | null;
  targetUrl?: string | null;
}

export const DocumentModal: React.FC<DocumentModalProps> = ({
  isOpen,
  onClose,
  post,
  targetUrl
}) => {
  const rawUrl = targetUrl || post?.mediaUrl || post?.externalLink || post?.audioUrl || '';
  const classified = post && rawUrl ? classifyMedia(rawUrl, post.mimeType, post.fileName) : null;

  const [imgError, setImgError] = useState(false);
  const [ogImgError, setOgImgError] = useState(false);
  const [linkMeta, setLinkMeta] = useState<LinkPreviewMeta | null>(null);
  const [loadingMeta, setLoadingMeta] = useState(false);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [textContent, setTextContent] = useState<string | null>(null);
  const [forceIframeTry, setForceIframeTry] = useState(false);
  const [htmlViewMode, setHtmlViewMode] = useState<'preview' | 'code'>('preview');

  useEffect(() => {
    setImgError(false);
    setOgImgError(false);
    setLinkMeta(null);
    setForceIframeTry(false);
    setHtmlViewMode('preview');
  }, [rawUrl, post?.id, isOpen]);

  // Fetch metadata for HTTP(S) links
  useEffect(() => {
    if (!isOpen || !classified || !classified.isHttpUrl) return;
    let cancelled = false;
    setLoadingMeta(true);
    api
      .getLinkPreview(classified.cleanUrl)
      .then((data) => {
        if (!cancelled) setLinkMeta(data);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingMeta(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, classified?.cleanUrl, classified?.isHttpUrl]);

  const effectiveKind = !classified
    ? null
    : classified.kind === 'image' && imgError
    ? linkMeta?.kind === 'youtube'
      ? 'youtube'
      : linkMeta?.kind === 'google_drive'
      ? 'google_drive'
      : linkMeta?.kind === 'pdf'
      ? 'pdf'
      : 'webpage'
    : classified.kind === 'webpage' && linkMeta?.kind === 'image' && !ogImgError
    ? 'image'
    : classified.kind === 'webpage' && linkMeta?.kind === 'pdf'
    ? 'pdf'
    : classified.kind;

  // Convert PDF DataURL -> Blob URL for reliable iframe rendering
  useEffect(() => {
    if (!isOpen || !classified || effectiveKind !== 'pdf') {
      setPdfBlobUrl(null);
      return;
    }
    if (!classified.rawUrl.startsWith('data:')) {
      setPdfBlobUrl(classified.cleanUrl);
      return;
    }
    const blobUrl = dataUrlToBlobUrl(classified.rawUrl);
    setPdfBlobUrl(blobUrl);
    return () => {
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [isOpen, classified?.rawUrl, classified?.cleanUrl, effectiveKind]);

  // Load text document content (or HTML source code ONLY when user switches to the Code tab)
  useEffect(() => {
    const needsTextFetch =
      effectiveKind === 'text_doc' ||
      (effectiveKind === 'html_doc' && htmlViewMode === 'code');

    if (!isOpen || !classified || !needsTextFetch) {
      setTextContent(null);
      return;
    }
    if (classified.isDataUrl) {
      setTextContent(decodeTextDataUrl(classified.rawUrl, 80000));
      return;
    }
    if (classified.isLocalUpload) {
      let cancelled = false;
      fetch(classified.cleanUrl)
        .then((r) => (r.ok ? r.text() : ''))
        .then((t) => {
          if (!cancelled) setTextContent(t.slice(0, 80000));
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    }
  }, [
    isOpen,
    classified?.rawUrl,
    classified?.cleanUrl,
    classified?.isDataUrl,
    classified?.isLocalUpload,
    effectiveKind,
    htmlViewMode
  ]);

  const inlineHtmlSrcDoc =
    effectiveKind === 'html_doc' && classified?.isDataUrl
      ? decodeFullTextDataUrl(classified.rawUrl) || ''
      : null;

  if (!isOpen || !post) return null;

  const downloadUrl = pdfBlobUrl || classified?.cleanUrl || rawUrl;
  const headerTitle =
    post.fileName ||
    linkMeta?.title ||
    post.mediaTitle ||
    post.title ||
    'Vista previa de evidencia';

  const getHeaderIcon = () => {
    switch (effectiveKind) {
      case 'image':
        return <ImageIcon className="w-5 h-5 text-emerald-600 shrink-0" />;
      case 'pdf':
        return <FileText className="w-5 h-5 text-rose-600 shrink-0" />;
      case 'html_doc':
        return <Globe className="w-5 h-5 text-[#39A900] shrink-0" />;
      case 'text_doc':
        return <FileCode2 className="w-5 h-5 text-sky-600 shrink-0" />;
      case 'audio':
        return <Music className="w-5 h-5 text-purple-600 shrink-0" />;
      case 'video':
      case 'youtube':
      case 'vimeo':
      case 'loom':
        return <Video className="w-5 h-5 text-rose-600 shrink-0" />;
      case 'google_drive':
      case 'google_workspace':
        return <FolderOpen className="w-5 h-5 text-sky-600 shrink-0" />;
      default:
        return <Globe className="w-5 h-5 text-sky-700 shrink-0" />;
    }
  };

  const canOfficeUseGoogleViewer =
    effectiveKind === 'office_doc' &&
    classified?.isHttpUrl &&
    !classified.cleanUrl.includes('localhost') &&
    !classified.cleanUrl.includes('127.0.0.1');

  const isEmbedPlatform =
    effectiveKind === 'youtube' ||
    effectiveKind === 'vimeo' ||
    effectiveKind === 'loom' ||
    effectiveKind === 'google_drive' ||
    effectiveKind === 'google_workspace' ||
    effectiveKind === 'canva' ||
    effectiveKind === 'genially';

  const embedFrameSrc =
    classified?.embedUrl ||
    linkMeta?.embedUrl ||
    (effectiveKind === 'webpage' && (linkMeta?.embeddable || forceIframeTry) ? classified?.cleanUrl : '');

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="p-4 border-b border-slate-100 flex items-center justify-between gap-3 bg-slate-50">
          <div className="flex items-center gap-2.5 min-w-0">
            {getHeaderIcon()}
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 truncate">
                {headerTitle}
              </h3>
              <p className="text-[11px] text-slate-500 truncate">
                Evidencia de {post.authorName}
                {post.authorRole === 'docente' || post.authorRole === 'admin'
                  ? ` (${post.authorRole === 'docente' ? 'Instructor' : 'Administrador'})`
                  : ''}
                {post.fileSize ? ` · ${post.fileSize}` : classified?.domain ? ` · ${classified.domain}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {(classified?.isHttpUrl || (effectiveKind === 'html_doc' && classified?.isLocalUpload)) && (
              <a
                href={classified.cleanUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 text-xs font-bold text-white bg-[#39A900] hover:bg-[#2c8200] rounded-lg transition-colors flex items-center gap-1.5 shadow-2xs"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Abrir en nueva pestaña</span>
              </a>
            )}

            {downloadUrl && effectiveKind !== 'sandbox_invalid' && !classified?.isHttpUrl && (
              <a
                href={downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                download={post.fileName || 'evidencia'}
                className="px-3 py-1.5 text-xs font-semibold text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Descargar</span>
              </a>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-200/60 transition-colors"
              title="Cerrar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Viewer Body */}
        <div className="flex-1 overflow-auto p-4 bg-slate-100/70 min-h-[420px] flex flex-col items-center justify-center">
          {/* 1. Sandbox Invalid URI */}
          {effectiveKind === 'sandbox_invalid' && (
            <div className="max-w-lg bg-white rounded-2xl border border-amber-300 p-6 text-center space-y-3 shadow-xs">
              <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h4 className="text-base font-bold text-slate-900">
                Enlace privado de IA no accesible en la web
              </h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                El aprendiz pegó la ruta interna <span className="font-mono bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">{rawUrl}</span>. Este tipo de enlace temporal (<span className="font-mono">sandbox:</span>) únicamente existe dentro de la sesión privada donde se creó.
              </p>
              <p className="text-xs font-semibold text-slate-800">
                Recomendación: pedir al aprendiz que descargue el archivo a su equipo y lo suba con el botón «Subir Archivo».
              </p>
            </div>
          )}

          {/* 2. Image */}
          {effectiveKind === 'image' && classified && (
            <img
              src={classified.kind === 'webpage' && linkMeta?.image ? linkMeta.image : classified.cleanUrl}
              alt={headerTitle}
              className="max-h-[74vh] max-w-full object-contain rounded-xl shadow-md bg-white"
              referrerPolicy="no-referrer"
              onError={() => {
                if (classified.kind === 'webpage') setOgImgError(true);
                else setImgError(true);
              }}
            />
          )}

          {/* 3. Direct Video */}
          {effectiveKind === 'video' && classified && (
            <div className="w-full max-w-4xl aspect-video bg-black rounded-xl overflow-hidden shadow-lg">
              <video src={classified.cleanUrl} controls autoPlay className="w-full h-full" />
            </div>
          )}

          {/* 4. Audio */}
          {effectiveKind === 'audio' && classified && (
            <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 p-6 space-y-4 text-center shadow-xs">
              <div className="w-14 h-14 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center mx-auto">
                <Music className="w-7 h-7" />
              </div>
              <h4 className="text-sm font-bold text-slate-900">{headerTitle}</h4>
              <audio controls className="w-full" src={classified.cleanUrl} />
            </div>
          )}

          {/* 5. PDF Inline Viewer */}
          {effectiveKind === 'pdf' && (
            <div className="w-full h-[72vh] flex flex-col gap-2">
              {pdfBlobUrl ? (
                <iframe
                  src={pdfBlobUrl}
                  title={headerTitle}
                  className="w-full flex-1 rounded-xl border border-slate-200 bg-white shadow-sm"
                />
              ) : (
                <div className="w-full flex-1 bg-white rounded-xl border border-slate-200 flex flex-col items-center justify-center p-8 text-center">
                  <Loader2 className="w-6 h-6 animate-spin text-rose-600 mb-2" />
                  <p className="text-xs text-slate-600">Preparando visor de PDF...</p>
                </div>
              )}
            </div>
          )}

          {/* 5b. Interactive HTML Document Viewer (sandboxed live render by default, optional code tab) */}
          {effectiveKind === 'html_doc' && classified && (
            <div className="w-full h-[74vh] flex flex-col gap-2.5">
              <div className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                    <Globe className="w-3.5 h-3.5 text-[#39A900]" />
                    <span>Visualización HTML automatizada</span>
                  </span>
                  <span className="text-[11px] text-slate-500 hidden sm:inline">
                    Ejecución interactiva en entorno aislado seguro
                  </span>
                </div>
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setHtmlViewMode('preview')}
                    className={`px-3 py-1 rounded-md font-semibold flex items-center gap-1.5 transition-colors ${
                      htmlViewMode === 'preview'
                        ? 'bg-[#39A900] text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Vista interactiva</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setHtmlViewMode('code')}
                    className={`px-3 py-1 rounded-md font-semibold flex items-center gap-1.5 transition-colors ${
                      htmlViewMode === 'code'
                        ? 'bg-slate-800 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <FileCode2 className="w-3.5 h-3.5" />
                    <span>Ver código fuente</span>
                  </button>
                </div>
              </div>

              {htmlViewMode === 'preview' ? (
                <iframe
                  {...(inlineHtmlSrcDoc !== null ? { srcDoc: inlineHtmlSrcDoc } : { src: classified.cleanUrl })}
                  title={headerTitle}
                  sandbox={HTML_IFRAME_SANDBOX}
                  referrerPolicy="no-referrer"
                  className="w-full flex-1 rounded-xl border border-slate-200 bg-white shadow-sm"
                />
              ) : (
                <div className="w-full flex-1 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                  <pre className="p-4 text-xs font-mono text-slate-800 whitespace-pre-wrap break-words overflow-auto flex-1 leading-relaxed">
                    {textContent ?? 'Cargando código fuente HTML...'}
                  </pre>
                </div>
              )}
            </div>
          )}

          {/* 6. Plain Text / CSV / Code Viewer */}
          {effectiveKind === 'text_doc' && (
            <div className="w-full max-w-4xl bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col max-h-[72vh]">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs font-semibold text-slate-700">
                <span>Contenido del archivo ({classified?.fileExtension?.toUpperCase() || 'TXT'})</span>
                {downloadUrl && (
                  <a
                    href={downloadUrl}
                    download={post.fileName || 'archivo.txt'}
                    className="text-sky-700 hover:underline flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Descargar archivo
                  </a>
                )}
              </div>
              <pre className="p-4 text-xs font-mono text-slate-800 whitespace-pre-wrap break-words overflow-auto flex-1 leading-relaxed">
                {textContent ?? 'No se pudo previsualizar el texto directamente. Usa el botón Descargar para abrirlo en tu equipo.'}
              </pre>
            </div>
          )}

          {/* 7. Office Docs (.docx, .xlsx, .pptx) */}
          {effectiveKind === 'office_doc' && classified && (
            canOfficeUseGoogleViewer ? (
              <div className="w-full h-[72vh] flex flex-col gap-2">
                <iframe
                  src={`https://docs.google.com/gview?url=${encodeURIComponent(classified.cleanUrl)}&embedded=true`}
                  title={headerTitle}
                  className="w-full flex-1 rounded-xl border border-slate-200 bg-white shadow-sm"
                />
              </div>
            ) : (
              <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-sky-50 border border-sky-200 text-sky-700 flex items-center justify-center mx-auto">
                  <FileText className="w-8 h-8" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-slate-900">{headerTitle}</h4>
                  <p className="text-xs text-slate-500 mt-1">
                    {classified.displayLabel}{post.fileSize ? ` · ${post.fileSize}` : ''}
                  </p>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Los documentos de Office adjuntos desde tu dispositivo se descargan de forma segura para abrirlos con Word, Excel, PowerPoint o LibreOffice con su formato original completo.
                </p>
                <a
                  href={downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  download={post.fileName || 'documento'}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold rounded-xl shadow-xs transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>Descargar archivo completo</span>
                </a>
              </div>
            )
          )}

          {/* 8. Interactive Embeds (YouTube, Vimeo, Loom, Drive, Docs, Canva, Genially) OR Embeddable Webpages */}
          {(isEmbedPlatform || (effectiveKind === 'webpage' && embedFrameSrc)) && classified && (
            <div className="w-full flex flex-col gap-2.5">
              <div className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-600">
                  Visualizando recurso de <strong className="text-slate-900">{classified.domain}</strong>
                </span>
                <a
                  href={classified.cleanUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sky-700 hover:underline font-semibold flex items-center gap-1"
                >
                  <span>¿No carga o solicita permisos? Abrir directamente</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
              <iframe
                src={embedFrameSrc}
                title={headerTitle}
                className="w-full h-[68vh] rounded-xl border border-slate-200 bg-white shadow-sm"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          )}

          {/* 9. Webpage when external site blocks iframe embedding (e.g. ChatGPT / X-Frame-Options) */}
          {effectiveKind === 'webpage' && !embedFrameSrc && classified && (
            <div className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              {linkMeta?.image && !ogImgError && (
                <div className="h-64 bg-slate-100 border-b border-slate-200 overflow-hidden">
                  <img
                    src={linkMeta.image}
                    alt={headerTitle}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                    onError={() => setOgImgError(true)}
                  />
                </div>
              )}

              <div className="p-6 space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                    {classified.domain.includes('chatgpt.com') ? (
                      <Sparkles className="w-5 h-5 text-emerald-600" />
                    ) : linkMeta?.favicon ? (
                      <img src={linkMeta.favicon} alt="" className="w-6 h-6" referrerPolicy="no-referrer" />
                    ) : (
                      <Globe className="w-5 h-5 text-sky-700" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-sky-700">
                      {linkMeta?.siteName || classified.domain}
                    </p>
                    <h4 className="text-lg font-bold text-slate-900 leading-snug mt-0.5">
                      {loadingMeta ? 'Cargando información del enlace...' : headerTitle}
                    </h4>
                    {linkMeta?.description && (
                      <p className="text-xs text-slate-600 leading-relaxed mt-1.5">
                        {linkMeta.description}
                      </p>
                    )}
                    <p className="text-[11px] font-mono text-slate-400 break-all mt-2 bg-slate-50 p-2 rounded-lg border border-slate-100">
                      {classified.cleanUrl}
                    </p>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
                  <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    El sitio <strong>{classified.domain}</strong> restringe la incrustación directa dentro de otros sitios web por seguridad del navegador. Puedes abrir la evidencia completa directamente en una nueva pestaña.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setForceIframeTry(true)}
                    className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
                  >
                    Intentar cargar aquí de todas formas
                  </button>

                  <a
                    href={classified.cleanUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-5 py-2.5 bg-[#39A900] hover:bg-[#2c8200] text-white text-xs font-bold rounded-xl shadow-sm transition-colors flex items-center gap-2"
                  >
                    <span>Abrir evidencia en {classified.domain}</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              </div>
            </div>
          )}

          {!effectiveKind && (
            <div className="p-8 text-center text-slate-500 text-xs">
              Esta evidencia no contiene archivos ni enlaces adjuntos para previsualizar.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
