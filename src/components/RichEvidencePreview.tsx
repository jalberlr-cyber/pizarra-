import React, { useEffect, useState } from 'react';
import { Post } from '../types/index.ts';
import { api } from '../services/api.ts';
import {
  ClassifiedMedia,
  LinkPreviewMeta,
  classifyMedia,
  collectPostMediaItems,
  dataUrlToBlobUrl,
  decodeTextDataUrl,
  decodeFullTextDataUrl
} from '../utils/mediaPreview.ts';

const HTML_IFRAME_SANDBOX =
  'allow-scripts allow-forms allow-modals allow-popups allow-downloads';
import {
  FileText,
  ExternalLink,
  Maximize2,
  Eye,
  Music,
  Globe,
  AlertTriangle,
  Download,
  FileSpreadsheet,
  Presentation,
  FileCode2,
  Sparkles,
  Image as ImageIcon,
  FolderOpen,
  Play
} from 'lucide-react';

interface RichEvidencePreviewProps {
  post: Post;
  mode?: 'card' | 'detail' | 'presentation';
  onOpenDocumentModal?: (post: Post, specificUrl?: string) => void;
}

interface MediaItemCardProps {
  item: ClassifiedMedia;
  post: Post;
  mode: 'card' | 'detail' | 'presentation';
  isPrimary?: boolean;
  onOpenDocumentModal?: (post: Post, specificUrl?: string) => void;
}

const useResolvedPdfUrl = (rawUrl: string, enabled: boolean): string | null => {
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || !rawUrl) {
      setResolvedUrl(null);
      return;
    }
    if (!rawUrl.startsWith('data:')) {
      setResolvedUrl(rawUrl);
      return;
    }
    const blobUrl = dataUrlToBlobUrl(rawUrl);
    setResolvedUrl(blobUrl);
    return () => {
      if (blobUrl) {
        URL.revokeObjectURL(blobUrl);
      }
    };
  }, [rawUrl, enabled]);

  return resolvedUrl;
};

const useTextSnippet = (item: ClassifiedMedia, enabled: boolean): string | null => {
  const [snippet, setSnippet] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) {
      setSnippet(null);
      return;
    }
    if (item.isDataUrl) {
      setSnippet(decodeTextDataUrl(item.rawUrl, 3000));
      return;
    }
    if (item.isLocalUpload) {
      let cancelled = false;
      fetch(item.cleanUrl)
        .then((r) => (r.ok ? r.text() : ''))
        .then((txt) => {
          if (!cancelled && txt) setSnippet(txt.slice(0, 3000));
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    }
  }, [item.rawUrl, item.cleanUrl, item.isDataUrl, item.isLocalUpload, enabled]);

  return snippet;
};

const MediaItemPreview: React.FC<MediaItemCardProps> = ({
  item,
  post,
  mode,
  isPrimary = false,
  onOpenDocumentModal
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [ogImgFailed, setOgImgFailed] = useState(false);
  const [driveThumbFailed, setDriveThumbFailed] = useState(false);
  const [linkMeta, setLinkMeta] = useState<LinkPreviewMeta | null>(null);
  const [loadingMeta, setLoadingMeta] = useState(false);
  const [htmlViewMode, setHtmlViewMode] = useState<'preview' | 'code'>('preview');

  const needsMetaFetch =
    item.isHttpUrl &&
    (item.kind === 'webpage' ||
      item.kind === 'google_drive' ||
      item.kind === 'google_workspace' ||
      item.kind === 'canva' ||
      item.kind === 'genially' ||
      (item.kind === 'image' && imgFailed));

  useEffect(() => {
    setImgFailed(false);
    setOgImgFailed(false);
    setDriveThumbFailed(false);
    setLinkMeta(null);
    setHtmlViewMode('preview');
  }, [item.cleanUrl]);

  useEffect(() => {
    if (!needsMetaFetch) return;
    let cancelled = false;
    setLoadingMeta(true);
    api
      .getLinkPreview(item.cleanUrl)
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
  }, [item.cleanUrl, needsMetaFetch]);

  const effectiveKind =
    item.kind === 'image' && imgFailed
      ? linkMeta?.kind === 'youtube'
        ? 'youtube'
        : linkMeta?.kind === 'google_drive'
        ? 'google_drive'
        : linkMeta?.kind === 'pdf'
        ? 'pdf'
        : 'webpage'
      : item.kind === 'webpage' && linkMeta?.kind === 'image' && !ogImgFailed
      ? 'image'
      : item.kind === 'webpage' && linkMeta?.kind === 'pdf'
      ? 'pdf'
      : item.kind;

  const pdfBlobUrl = useResolvedPdfUrl(
    item.rawUrl,
    effectiveKind === 'pdf' && mode === 'detail'
  );
  const textSnippet = useTextSnippet(
    item,
    effectiveKind === 'text_doc' || (effectiveKind === 'html_doc' && htmlViewMode === 'code')
  );
  const inlineHtmlSrcDoc =
    effectiveKind === 'html_doc' && item.isDataUrl
      ? decodeFullTextDataUrl(item.rawUrl) || ''
      : null;

  const stopClick = (e: React.MouseEvent) => e.stopPropagation();

  const openModalPreview = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onOpenDocumentModal) {
      onOpenDocumentModal(post, item.cleanUrl);
    }
  };

  // 1. Sandbox / Private Local AI URI (e.g. sandbox:/mnt/data/...)
  if (effectiveKind === 'sandbox_invalid') {
    const fileLabel = post.fileName || item.rawUrl.split('/').pop() || 'archivo_local';
    return (
      <div
        onClick={stopClick}
        className="rounded-xl border border-amber-300 bg-amber-50/90 p-3 text-xs space-y-1.5"
      >
        <div className="flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <p className="font-bold text-amber-950 truncate">
              Enlace interno no accesible ({fileLabel})
            </p>
            <p className="text-[11px] text-amber-800 leading-relaxed mt-0.5">
              Esta URL temporal (<span className="font-mono">sandbox:</span>) solo existe dentro de la sesión privada de IA donde se generó. Para que el muro la muestre, sube el archivo desde tu dispositivo o usa un enlace público.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // 2. Direct Image (or URL resolved to Content-Type: image/*)
  if (effectiveKind === 'image') {
    const imageSrc =
      item.kind === 'webpage' && linkMeta?.image ? linkMeta.image : item.cleanUrl;
    const heightClass =
      mode === 'detail'
        ? 'w-full max-h-[480px] object-contain mx-auto'
        : mode === 'presentation'
        ? 'max-h-80 w-full object-cover'
        : 'w-full h-44 object-cover group-hover/media:scale-[1.02] transition-transform duration-200';

    return (
      <div
        onClick={openModalPreview}
        className={`relative rounded-xl overflow-hidden border border-slate-200/90 ${
          mode === 'detail' ? 'bg-slate-900' : 'bg-slate-50'
        } cursor-pointer group/media`}
      >
        <img
          src={imageSrc}
          alt={post.mediaTitle || post.fileName || post.title}
          className={heightClass}
          loading={mode === 'card' ? 'lazy' : 'eager'}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => {
            if (item.kind === 'webpage') setOgImgFailed(true);
            else setImgFailed(true);
          }}
        />
        {mode === 'card' && (
          <div className="absolute bottom-2 right-2 opacity-0 group-hover/media:opacity-100 transition-opacity bg-slate-950/75 text-white text-[10px] font-semibold px-2 py-1 rounded-md flex items-center gap-1 backdrop-blur-xs">
            <Maximize2 className="w-3 h-3" />
            <span>Ampliar</span>
          </div>
        )}
      </div>
    );
  }

  // 3. Embedded Video Platforms (YouTube, Vimeo, Loom)
  if (
    (effectiveKind === 'youtube' || effectiveKind === 'vimeo' || effectiveKind === 'loom') &&
    (item.embedUrl || linkMeta?.embedUrl)
  ) {
    const embedSrc = item.embedUrl || linkMeta?.embedUrl || '';
    const videoTitle = linkMeta?.title || (isPrimary ? post.mediaTitle || post.title : item.displayLabel);
    return (
      <div onClick={stopClick} className="rounded-xl overflow-hidden border border-slate-200 bg-white">
        <div className="aspect-video bg-black relative">
          <iframe
            src={embedSrc}
            title={videoTitle}
            className="w-full h-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
        <div className="px-3 py-2 bg-slate-50 border-t border-slate-200/80 flex items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-1.5 min-w-0 text-slate-700 font-semibold">
            <Play className="w-3.5 h-3.5 text-rose-600 shrink-0" />
            <span className="truncate">{videoTitle}</span>
          </div>
          <a
            href={item.cleanUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sky-700 hover:text-sky-900 font-semibold shrink-0 flex items-center gap-1"
          >
            <span>Abrir</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    );
  }

  // 4. Direct Video File
  if (effectiveKind === 'video') {
    return (
      <div onClick={stopClick} className="rounded-xl overflow-hidden border border-slate-200 bg-black aspect-video">
        <video src={item.cleanUrl} controls preload="metadata" className="w-full h-full object-contain" />
      </div>
    );
  }

  // 5. Audio File
  if (effectiveKind === 'audio') {
    return (
      <div onClick={stopClick} className="p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
          <Music className="w-4 h-4 text-amber-600 shrink-0" />
          <span className="truncate">{post.fileName || item.displayLabel}</span>
        </div>
        <audio controls className="w-full h-8" src={item.cleanUrl} />
      </div>
    );
  }

  // 6. PDF Document
  if (effectiveKind === 'pdf') {
    const docTitle = post.fileName || post.mediaTitle || linkMeta?.title || 'Documento PDF';

    if (mode === 'detail' && pdfBlobUrl) {
      return (
        <div onClick={stopClick} className="rounded-xl border border-slate-200 overflow-hidden bg-slate-100">
          <div className="px-3.5 py-2.5 bg-white border-b border-slate-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <FileText className="w-4 h-4 text-rose-600 shrink-0" />
              <span className="text-xs font-bold text-slate-900 truncate">{docTitle}</span>
              {post.fileSize && <span className="text-[11px] text-slate-500 shrink-0">· {post.fileSize}</span>}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {onOpenDocumentModal && (
                <button
                  type="button"
                  onClick={openModalPreview}
                  className="px-2.5 py-1 text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-md flex items-center gap-1"
                >
                  <Maximize2 className="w-3 h-3" />
                  <span>Pantalla amplia</span>
                </button>
              )}
              <a
                href={pdfBlobUrl}
                target="_blank"
                rel="noopener noreferrer"
                download={post.fileName || 'documento.pdf'}
                className="px-2.5 py-1 text-[11px] font-semibold bg-sky-700 hover:bg-sky-800 text-white rounded-md flex items-center gap-1"
              >
                <Download className="w-3 h-3" />
                <span>Descargar</span>
              </a>
            </div>
          </div>
          <iframe
            src={pdfBlobUrl}
            title={docTitle}
            className="w-full h-[460px] bg-white"
          />
        </div>
      );
    }

    return (
      <div
        onClick={openModalPreview}
        className="rounded-xl border border-rose-200/80 bg-gradient-to-br from-rose-50/70 via-white to-slate-50 p-3 cursor-pointer hover:border-rose-300 transition-colors group/doc"
      >
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-rose-100 text-rose-700 flex flex-col items-center justify-center shrink-0 border border-rose-200">
            <FileText className="w-5 h-5" />
            <span className="text-[8px] font-extrabold tracking-wider uppercase mt-0.5">PDF</span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-slate-900 truncate group-hover/doc:text-rose-800">
              {docTitle}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {post.fileSize ? `${post.fileSize} · ` : ''}Documento PDF listo para visualizar
            </p>
          </div>
        </div>
        <div className="mt-2.5 pt-2 border-t border-rose-100 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={openModalPreview}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold transition-colors shadow-2xs"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Ver PDF aquí</span>
          </button>
          <a
            href={item.cleanUrl}
            target="_blank"
            rel="noopener noreferrer"
            download={post.fileName || 'documento.pdf'}
            onClick={stopClick}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900 px-2 py-1"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Descargar</span>
          </a>
        </div>
      </div>
    );
  }

  // 6b. Uploaded Interactive HTML File (automated visual render inside isolated sandboxed iframe)
  if (effectiveKind === 'html_doc') {
    const docTitle = post.fileName || post.mediaTitle || post.title || 'Página HTML interactiva';
    const iframeProps = inlineHtmlSrcDoc !== null
      ? { srcDoc: inlineHtmlSrcDoc }
      : { src: item.cleanUrl };

    if (mode === 'detail' || mode === 'presentation') {
      const frameHeight = mode === 'detail' ? 'h-[480px]' : 'h-80';
      return (
        <div
          onClick={stopClick}
          className="rounded-xl border border-emerald-200/90 overflow-hidden bg-white shadow-2xs"
        >
          <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Globe className="w-4 h-4 text-[#39A900] shrink-0" />
              <span className="text-xs font-bold text-slate-900 truncate">{docTitle}</span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 bg-emerald-100 border border-emerald-200 px-1.5 py-0.5 rounded shrink-0">
                HTML interactivo
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setHtmlViewMode('preview')}
                  className={`px-2 py-0.5 rounded-md font-semibold flex items-center gap-1 transition-colors ${
                    htmlViewMode === 'preview'
                      ? 'bg-[#39A900] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Eye className="w-3 h-3" />
                  <span>Vista previa</span>
                </button>
                <button
                  type="button"
                  onClick={() => setHtmlViewMode('code')}
                  className={`px-2 py-0.5 rounded-md font-semibold flex items-center gap-1 transition-colors ${
                    htmlViewMode === 'code'
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileCode2 className="w-3 h-3" />
                  <span>Código</span>
                </button>
              </div>
              {onOpenDocumentModal && (
                <button
                  type="button"
                  onClick={openModalPreview}
                  className="px-2.5 py-1 text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-md flex items-center gap-1"
                >
                  <Maximize2 className="w-3 h-3" />
                  <span>Pantalla amplia</span>
                </button>
              )}
              {item.isLocalUpload && (
                <a
                  href={item.cleanUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 text-[11px] font-semibold bg-[#00324D] hover:bg-[#00466b] text-white rounded-md flex items-center gap-1"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>Pestaña</span>
                </a>
              )}
              <a
                href={item.cleanUrl}
                download={post.fileName || 'pagina.html'}
                className="px-2.5 py-1 text-[11px] font-semibold bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-md flex items-center gap-1"
              >
                <Download className="w-3 h-3" />
                <span>Descargar</span>
              </a>
            </div>
          </div>

          {htmlViewMode === 'preview' ? (
            <iframe
              {...iframeProps}
              title={docTitle}
              sandbox={HTML_IFRAME_SANDBOX}
              referrerPolicy="no-referrer"
              className={`w-full ${frameHeight} bg-white border-0`}
            />
          ) : (
            <pre className={`p-3.5 text-[11px] font-mono text-slate-800 bg-slate-50 whitespace-pre-wrap break-words overflow-auto ${frameHeight}`}>
              {textSnippet ?? 'Cargando código fuente HTML...'}
            </pre>
          )}
        </div>
      );
    }

    // Card mode on the collaborative mural: automated scaled live preview thumbnail
    return (
      <div
        onClick={openModalPreview}
        className="rounded-xl border border-emerald-200/90 bg-white overflow-hidden cursor-pointer hover:border-[#39A900] transition-colors group/html shadow-2xs"
      >
        <div className="px-3 py-1.5 bg-emerald-50/70 border-b border-emerald-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Globe className="w-3.5 h-3.5 text-[#39A900] shrink-0" />
            <span className="text-[11px] font-bold text-slate-900 truncate">{docTitle}</span>
          </div>
          <span className="text-[9px] font-extrabold uppercase tracking-wider text-emerald-800 bg-emerald-100 border border-emerald-200 px-1.5 py-0.5 rounded shrink-0">
            HTML
          </span>
        </div>

        <div className="relative h-48 w-full bg-white overflow-hidden">
          <iframe
            {...iframeProps}
            title={docTitle}
            sandbox={HTML_IFRAME_SANDBOX}
            loading="lazy"
            referrerPolicy="no-referrer"
            tabIndex={-1}
            className="w-[250%] h-[250%] origin-top-left scale-[0.4] border-0 pointer-events-none bg-white"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/35 via-transparent to-transparent opacity-0 group-hover/html:opacity-100 transition-opacity flex items-end justify-end p-2.5">
            <span className="bg-slate-950/80 text-white text-[10px] font-semibold px-2.5 py-1 rounded-md flex items-center gap-1 backdrop-blur-xs">
              <Maximize2 className="w-3 h-3 text-emerald-400" />
              <span>Abrir vista interactiva</span>
            </span>
          </div>
        </div>

        <div className="px-3 py-2 bg-slate-50 border-t border-slate-200/80 flex items-center justify-between gap-2 text-[11px]">
          <button
            type="button"
            onClick={openModalPreview}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#39A900] hover:bg-[#2c8200] text-white font-bold transition-colors shadow-2xs"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Vista interactiva</span>
          </button>
          <div className="flex items-center gap-2">
            {item.isLocalUpload && (
              <a
                href={item.cleanUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={stopClick}
                className="text-sky-700 hover:text-sky-900 font-semibold inline-flex items-center gap-1"
                title="Abrir página HTML en nueva pestaña"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Abrir</span>
              </a>
            )}
            <a
              href={item.cleanUrl}
              download={post.fileName || 'pagina.html'}
              onClick={stopClick}
              className="text-slate-600 hover:text-slate-900 font-medium inline-flex items-center gap-1"
              title="Descargar archivo HTML"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Descargar</span>
            </a>
          </div>
        </div>
      </div>
    );
  }

  // 7. Plain Text / CSV / Markdown / JSON
  if (effectiveKind === 'text_doc') {
    const docTitle = post.fileName || post.mediaTitle || item.displayLabel;
    return (
      <div
        onClick={openModalPreview}
        className="rounded-xl border border-slate-200 bg-white overflow-hidden cursor-pointer hover:border-sky-300 transition-colors"
      >
        <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <FileCode2 className="w-4 h-4 text-sky-700 shrink-0" />
            <span className="text-xs font-bold text-slate-900 truncate">{docTitle}</span>
          </div>
          <span className="text-[10px] font-mono font-bold text-sky-700 uppercase">
            {item.fileExtension || 'TXT'}
          </span>
        </div>
        {textSnippet ? (
          <pre
            className={`p-3 text-[11px] font-mono text-slate-700 bg-slate-50/50 whitespace-pre-wrap break-words overflow-hidden ${
              mode === 'detail' ? 'max-h-72 overflow-y-auto' : 'max-h-24 line-clamp-4'
            }`}
          >
            {textSnippet}
          </pre>
        ) : (
          <div className="p-3 text-[11px] text-slate-500">Haz clic para leer el contenido completo</div>
        )}
        <div className="px-3 py-1.5 bg-white border-t border-slate-100 flex items-center justify-between text-[11px]">
          <span className="text-sky-700 font-semibold flex items-center gap-1">
            <Eye className="w-3.5 h-3.5" />
            Vista previa completa
          </span>
          <a
            href={item.cleanUrl}
            download={post.fileName || 'archivo.txt'}
            onClick={stopClick}
            className="text-slate-600 hover:text-slate-900 font-medium flex items-center gap-1"
          >
            <Download className="w-3 h-3" />
            Descargar
          </a>
        </div>
      </div>
    );
  }

  // 8. Office / Other Uploaded Documents
  if (effectiveKind === 'office_doc') {
    const ext = (item.fileExtension || '').toUpperCase();
    const isSheet = ['XLS', 'XLSX', 'ODS', 'CSV'].includes(ext);
    const isSlides = ['PPT', 'PPTX', 'ODP'].includes(ext);
    const DocIcon = isSheet ? FileSpreadsheet : isSlides ? Presentation : FileText;
    const accentClasses = isSheet
      ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
      : isSlides
      ? 'bg-amber-100 text-amber-700 border-amber-200'
      : 'bg-sky-100 text-sky-700 border-sky-200';

    return (
      <div
        onClick={openModalPreview}
        className="rounded-xl border border-slate-200 bg-slate-50/80 hover:bg-slate-100/80 p-3 transition-colors cursor-pointer group/doc"
      >
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${accentClasses}`}>
            <DocIcon className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-slate-900 truncate group-hover/doc:text-sky-700">
              {post.fileName || post.mediaTitle || 'Documento adjunto'}
            </p>
            <p className="text-[11px] text-slate-500">
              {ext ? `${ext} · ` : ''}
              {post.fileSize || 'Archivo adjunto'}
            </p>
          </div>
        </div>
        <div className="mt-2.5 pt-2 border-t border-slate-200/80 flex items-center justify-between gap-2 text-[11px]">
          <button
            type="button"
            onClick={openModalPreview}
            className="text-sky-700 hover:text-sky-900 font-bold flex items-center gap-1"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Ver detalles</span>
          </button>
          <a
            href={item.cleanUrl}
            target="_blank"
            rel="noopener noreferrer"
            download={post.fileName || 'documento'}
            onClick={stopClick}
            className="text-slate-700 hover:text-slate-950 font-semibold flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Descargar</span>
          </a>
        </div>
      </div>
    );
  }

  // 9. Embeddable Interactive Platforms (Google Drive, Docs/Sheets/Slides, Canva, Genially)
  if (
    effectiveKind === 'google_drive' ||
    effectiveKind === 'google_workspace' ||
    effectiveKind === 'canva' ||
    effectiveKind === 'genially'
  ) {
    const title = linkMeta?.title || (isPrimary ? post.mediaTitle || post.fileName : '') || item.displayLabel;
    const driveThumb = item.thumbnailUrl && !driveThumbFailed ? item.thumbnailUrl : null;

    if (mode === 'detail' && item.embedUrl) {
      return (
        <div onClick={stopClick} className="rounded-xl border border-slate-200 overflow-hidden bg-white">
          <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <FolderOpen className="w-4 h-4 text-sky-700 shrink-0" />
              <span className="text-xs font-bold text-slate-900 truncate">{title}</span>
            </div>
            <a
              href={item.cleanUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1 bg-sky-700 hover:bg-sky-800 text-white text-[11px] font-semibold rounded-md flex items-center gap-1 shrink-0"
            >
              <span>Abrir original</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
          <iframe
            src={item.embedUrl}
            title={title}
            className="w-full h-[420px] bg-white"
            allowFullScreen
          />
        </div>
      );
    }

    return (
      <div
        onClick={openModalPreview}
        className="rounded-xl border border-slate-200 bg-white overflow-hidden hover:border-sky-300 transition-colors cursor-pointer group/embed"
      >
        {driveThumb && (
          <div className="relative h-36 bg-slate-100 overflow-hidden border-b border-slate-200">
            <img
              src={driveThumb}
              alt={title}
              className="w-full h-full object-cover group-hover/embed:scale-[1.02] transition-transform duration-200"
              referrerPolicy="no-referrer"
              onError={() => setDriveThumbFailed(true)}
            />
          </div>
        )}
        <div className="p-3 space-y-2">
          <div className="flex items-start gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-sky-50 border border-sky-200 text-sky-700 flex items-center justify-center shrink-0">
              {linkMeta?.favicon ? (
                <img src={linkMeta.favicon} alt="" className="w-4 h-4 rounded-xs" referrerPolicy="no-referrer" />
              ) : (
                <FolderOpen className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-sky-700">
                {item.displayLabel}
              </p>
              <p className="text-xs font-bold text-slate-900 truncate mt-0.5">{title}</p>
            </div>
          </div>
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px]">
            <button
              type="button"
              onClick={openModalPreview}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#00324D] hover:bg-[#00466b] text-white font-semibold transition-colors"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Vista previa</span>
            </button>
            <a
              href={item.cleanUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={stopClick}
              className="inline-flex items-center gap-1 font-semibold text-sky-700 hover:text-sky-900 px-2 py-1"
            >
              <span>Abrir enlace</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </div>
    );
  }

  // 10. Rich Webpage / External Link Preview Card (ChatGPT share links, Stockcake, articles, etc.)
  const isChatGpt = item.domain.includes('chatgpt.com');
  const displayTitle =
    linkMeta?.title ||
    (isPrimary ? post.mediaTitle : '') ||
    (post.fileName && !/\.(jpg|jpeg|png|webp)$/i.test(post.fileName) ? post.fileName : '') ||
    item.displayLabel;
  const displayDescription = linkMeta?.description || '';
  const ogImage = linkMeta?.image && !ogImgFailed ? linkMeta.image : null;
  const siteBadge = linkMeta?.siteName || item.domain;

  return (
    <div
      onClick={openModalPreview}
      className="rounded-xl border border-slate-200 bg-white overflow-hidden hover:border-sky-300 transition-colors cursor-pointer group/link"
    >
      {ogImage && (
        <div className={`relative ${mode === 'detail' ? 'h-56' : 'h-36'} bg-slate-100 overflow-hidden border-b border-slate-200`}>
          <img
            src={ogImage}
            alt={displayTitle}
            className="w-full h-full object-cover group-hover/link:scale-[1.02] transition-transform duration-200"
            referrerPolicy="no-referrer"
            onError={() => setOgImgFailed(true)}
          />
          <div className="absolute top-2 left-2 bg-slate-950/75 text-white text-[10px] font-semibold px-2 py-0.5 rounded-md flex items-center gap-1 backdrop-blur-xs">
            <ImageIcon className="w-3 h-3 text-emerald-400" />
            <span>Vista previa del enlace</span>
          </div>
        </div>
      )}

      <div className="p-3 space-y-2">
        <div className="flex items-start gap-2.5">
          <div
            className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
              isChatGpt
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-slate-50 border-slate-200 text-sky-700'
            }`}
          >
            {isChatGpt ? (
              <Sparkles className="w-4 h-4" />
            ) : linkMeta?.favicon ? (
              <img
                src={linkMeta.favicon}
                alt=""
                className="w-4 h-4 rounded-xs"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            ) : (
              <Globe className="w-4 h-4" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              <span className="truncate text-sky-700">{siteBadge}</span>
              {loadingMeta && <span className="text-slate-400 normal-case font-normal">· cargando vista...</span>}
            </div>
            <p className="text-xs font-bold text-slate-900 line-clamp-2 leading-snug mt-0.5 group-hover/link:text-sky-800">
              {displayTitle}
            </p>
            {displayDescription && (
              <p className="text-[11px] text-slate-600 line-clamp-2 mt-1 leading-relaxed">
                {displayDescription}
              </p>
            )}
            <p className="text-[10px] text-slate-400 truncate mt-1 font-mono">
              {item.cleanUrl}
            </p>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px]">
          {onOpenDocumentModal ? (
            <button
              type="button"
              onClick={openModalPreview}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold transition-colors"
            >
              <Eye className="w-3.5 h-3.5 text-sky-700" />
              <span>Vista previa</span>
            </button>
          ) : (
            <span />
          )}

          <a
            href={item.cleanUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={stopClick}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#39A900] hover:bg-[#2c8200] text-white font-bold transition-colors shadow-2xs"
          >
            <span>Abrir enlace</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </div>
  );
};

export const RichEvidencePreview: React.FC<RichEvidencePreviewProps> = ({
  post,
  mode = 'card',
  onOpenDocumentModal
}) => {
  const { primaryFile, extraImages, externalLinks, audioItem } = collectPostMediaItems(post);

  // Fallback if an evidence was flagged as 'image'/'document'/'link' manually without URL
  const hasAnyMedia = Boolean(primaryFile || audioItem || extraImages.length > 0 || externalLinks.length > 0);
  if (!hasAnyMedia) {
    if (mode === 'presentation') {
      return (
        <div className="w-full h-64 bg-slate-800/50 rounded-xl border border-slate-700/80 flex flex-col items-center justify-center p-6 text-center text-slate-400">
          <FileText className="w-8 h-8 mb-2 text-slate-500" />
          <span className="text-xs font-medium">Evidencia Textual / Reflexión</span>
        </div>
      );
    }
    return null;
  }

  // Note: If post.evidenceType === 'text' with no media, hasAnyMedia is false above.
  // Also classify any fallback URL gracefully.
  return (
    <div className="space-y-2.5 w-full">
      {primaryFile && (
        <MediaItemPreview
          item={primaryFile}
          post={post}
          mode={mode}
          isPrimary
          onOpenDocumentModal={onOpenDocumentModal}
        />
      )}

      {audioItem && (
        <MediaItemPreview
          item={audioItem}
          post={post}
          mode={mode}
          onOpenDocumentModal={onOpenDocumentModal}
        />
      )}

      {extraImages.length > 0 && (
        <div className={`grid gap-2 ${extraImages.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}>
          {extraImages.map((imgItem, idx) => (
            <MediaItemPreview
              key={`${imgItem.cleanUrl}-${idx}`}
              item={imgItem}
              post={post}
              mode={mode}
              onOpenDocumentModal={onOpenDocumentModal}
            />
          ))}
        </div>
      )}

      {externalLinks.map((linkItem, idx) => (
        <MediaItemPreview
          key={`${linkItem.cleanUrl}-${idx}`}
          item={linkItem}
          post={post}
          mode={mode}
          isPrimary={!primaryFile && idx === 0}
          onOpenDocumentModal={onOpenDocumentModal}
        />
      ))}

      {!primaryFile && !audioItem && externalLinks.length === 0 && post.mediaUrl && (
        // Defensive fallback if classifyMedia missed anything
        (() => {
          const fallback = classifyMedia(post.mediaUrl, post.mimeType, post.fileName);
          return fallback ? (
            <MediaItemPreview
              item={fallback}
              post={post}
              mode={mode}
              isPrimary
              onOpenDocumentModal={onOpenDocumentModal}
            />
          ) : null;
        })()
      )}
    </div>
  );
};
