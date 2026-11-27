import { Post } from '../types/index.ts';

export type MediaKind =
  | 'image'
  | 'youtube'
  | 'vimeo'
  | 'loom'
  | 'video'
  | 'audio'
  | 'pdf'
  | 'html_doc'
  | 'text_doc'
  | 'office_doc'
  | 'google_drive'
  | 'google_workspace'
  | 'canva'
  | 'genially'
  | 'sandbox_invalid'
  | 'webpage';

export interface ClassifiedMedia {
  rawUrl: string;
  cleanUrl: string;
  kind: MediaKind;
  domain: string;
  displayLabel: string;
  embedUrl?: string;
  thumbnailUrl?: string;
  fileId?: string;
  isDataUrl: boolean;
  isLocalUpload: boolean;
  isHttpUrl: boolean;
  fileExtension: string;
}

export interface LinkPreviewMeta {
  url: string;
  originalUrl: string;
  domain: string;
  title: string;
  description: string;
  image?: string;
  favicon?: string;
  siteName?: string;
  kind: 'image' | 'pdf' | 'youtube' | 'google_drive' | 'webpage';
  embedUrl?: string;
  embeddable: boolean;
  contentType?: string;
  blockedBySite?: boolean;
}

/**
 * Unwraps Google search redirect links (e.g. https://www.google.com/url?...&url=https://...)
 */
export function unwrapRedirectUrl(rawUrl: string): string {
  let current = (rawUrl || '').trim();
  for (let i = 0; i < 3; i++) {
    if (!/^https?:\/\//i.test(current)) break;
    try {
      const parsed = new URL(current);
      const host = parsed.hostname.toLowerCase();
      if (
        (host.includes('google.') && parsed.pathname === '/url') ||
        (host.includes('google.') && parsed.pathname === '/imgres')
      ) {
        const target =
          parsed.searchParams.get('url') ||
          parsed.searchParams.get('q') ||
          parsed.searchParams.get('imgurl');
        if (target && /^https?:\/\//i.test(target)) {
          current = target;
          continue;
        }
      }
      break;
    } catch {
      break;
    }
  }
  return current;
}

export function extractDomain(rawUrl: string): string {
  try {
    if (rawUrl.startsWith('/')) return 'Archivo SENA';
    if (rawUrl.startsWith('data:')) return 'Archivo adjunto';
    const parsed = new URL(rawUrl);
    return parsed.hostname.replace(/^www\./i, '');
  } catch {
    return 'Enlace externo';
  }
}

function getExtension(str: string): string {
  try {
    const clean = str.split('?')[0].split('#')[0];
    const match = clean.match(/\.([a-zA-Z0-9]{1,8})$/);
    return match ? match[1].toLowerCase() : '';
  } catch {
    return '';
  }
}

export function getYouTubeId(url: string): string | null {
  try {
    const match = url.match(
      /^.*(youtu\.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=|shorts\/)([^#&?]{11}).*/i
    );
    return match && match[2] ? match[2] : null;
  } catch {
    return null;
  }
}

export function classifyMedia(
  rawUrl?: string,
  mimeType?: string,
  fileName?: string
): ClassifiedMedia | null {
  if (!rawUrl || !rawUrl.trim()) return null;

  const trimmed = rawUrl.trim();
  const cleanUrl = unwrapRedirectUrl(trimmed);
  const lowerUrl = cleanUrl.toLowerCase();
  const lowerMime = (mimeType || '').toLowerCase();
  const lowerName = (fileName || '').toLowerCase();

  const isDataUrl = lowerUrl.startsWith('data:');
  const isLocalUpload = cleanUrl.startsWith('/uploads/') || cleanUrl.startsWith('/api/media/');
  const isHttpUrl = /^https?:\/\//i.test(cleanUrl);
  const urlExt = isDataUrl ? '' : getExtension(cleanUrl);
  const nameExt = getExtension(lowerName);
  const fileExtension = urlExt || nameExt;

  // 1. Invalid internal sandbox / local browser-only URIs
  if (/^(sandbox:|file:|chrome-extension:)/i.test(lowerUrl)) {
    return {
      rawUrl: trimmed,
      cleanUrl,
      kind: 'sandbox_invalid',
      domain: 'sandbox',
      displayLabel: 'Enlace temporal privado (no accesible)',
      isDataUrl: false,
      isLocalUpload: false,
      isHttpUrl: false,
      fileExtension
    };
  }

  // 2. Data URLs (trusted MIME inside prefix)
  if (isDataUrl) {
    if (lowerUrl.startsWith('data:image/')) {
      return {
        rawUrl: trimmed,
        cleanUrl,
        kind: 'image',
        domain: 'Imagen adjunta',
        displayLabel: 'Imagen adjunta',
        isDataUrl: true,
        isLocalUpload: false,
        isHttpUrl: false,
        fileExtension: fileExtension || 'png'
      };
    }
    if (lowerUrl.startsWith('data:video/')) {
      return {
        rawUrl: trimmed,
        cleanUrl,
        kind: 'video',
        domain: 'Video adjunto',
        displayLabel: 'Video adjunto',
        isDataUrl: true,
        isLocalUpload: false,
        isHttpUrl: false,
        fileExtension: fileExtension || 'mp4'
      };
    }
    if (lowerUrl.startsWith('data:audio/')) {
      return {
        rawUrl: trimmed,
        cleanUrl,
        kind: 'audio',
        domain: 'Audio adjunto',
        displayLabel: 'Audio adjunto',
        isDataUrl: true,
        isLocalUpload: false,
        isHttpUrl: false,
        fileExtension: fileExtension || 'mp3'
      };
    }
    if (lowerUrl.startsWith('data:application/pdf') || lowerMime.includes('pdf') || nameExt === 'pdf') {
      return {
        rawUrl: trimmed,
        cleanUrl,
        kind: 'pdf',
        domain: 'Documento PDF',
        displayLabel: 'Documento PDF',
        isDataUrl: true,
        isLocalUpload: false,
        isHttpUrl: false,
        fileExtension: 'pdf'
      };
    }
    if (
      lowerUrl.startsWith('data:text/html') ||
      lowerUrl.startsWith('data:application/xhtml') ||
      lowerMime.includes('text/html') ||
      lowerMime.includes('application/xhtml') ||
      ['html', 'htm', 'xhtml'].includes(nameExt)
    ) {
      return {
        rawUrl: trimmed,
        cleanUrl,
        kind: 'html_doc',
        domain: 'Página HTML interactiva',
        displayLabel: 'Documento HTML interactivo',
        isDataUrl: true,
        isLocalUpload: false,
        isHttpUrl: false,
        fileExtension: nameExt || 'html'
      };
    }
    if (
      lowerUrl.startsWith('data:text/') ||
      lowerUrl.startsWith('data:application/json') ||
      ['txt', 'csv', 'md', 'json', 'log', 'xml'].includes(nameExt)
    ) {
      return {
        rawUrl: trimmed,
        cleanUrl,
        kind: 'text_doc',
        domain: 'Documento de texto',
        displayLabel: 'Archivo de texto',
        isDataUrl: true,
        isLocalUpload: false,
        isHttpUrl: false,
        fileExtension: nameExt || 'txt'
      };
    }
    return {
      rawUrl: trimmed,
      cleanUrl,
      kind: 'office_doc',
      domain: 'Archivo adjunto',
      displayLabel: nameExt ? `Archivo ${nameExt.toUpperCase()}` : 'Documento adjunto',
      isDataUrl: true,
      isLocalUpload: false,
      isHttpUrl: false,
      fileExtension: nameExt
    };
  }

  const domain = extractDomain(cleanUrl);

  // 3. YouTube
  const ytId = getYouTubeId(cleanUrl);
  if (ytId) {
    return {
      rawUrl: trimmed,
      cleanUrl,
      kind: 'youtube',
      domain: 'youtube.com',
      displayLabel: 'Video de YouTube',
      embedUrl: `https://www.youtube-nocookie.com/embed/${ytId}`,
      thumbnailUrl: `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`,
      fileId: ytId,
      isDataUrl: false,
      isLocalUpload,
      isHttpUrl,
      fileExtension: ''
    };
  }

  // 4. Vimeo
  const vimeoMatch = cleanUrl.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vimeoMatch && vimeoMatch[1]) {
    return {
      rawUrl: trimmed,
      cleanUrl,
      kind: 'vimeo',
      domain: 'vimeo.com',
      displayLabel: 'Video en Vimeo',
      embedUrl: `https://player.vimeo.com/video/${vimeoMatch[1]}`,
      fileId: vimeoMatch[1],
      isDataUrl: false,
      isLocalUpload,
      isHttpUrl,
      fileExtension: ''
    };
  }

  // 5. Loom
  const loomMatch = cleanUrl.match(/loom\.com\/(?:share|embed)\/([a-zA-Z0-9]+)/i);
  if (loomMatch && loomMatch[1]) {
    return {
      rawUrl: trimmed,
      cleanUrl,
      kind: 'loom',
      domain: 'loom.com',
      displayLabel: 'Video en Loom',
      embedUrl: `https://www.loom.com/embed/${loomMatch[1]}`,
      fileId: loomMatch[1],
      isDataUrl: false,
      isLocalUpload,
      isHttpUrl,
      fileExtension: ''
    };
  }

  // 6. Google Drive File
  const driveFileMatch =
    cleanUrl.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i) ||
    cleanUrl.match(/drive\.google\.com\/(?:open|uc)\?(?:[^#]*&)?id=([a-zA-Z0-9_-]+)/i);
  if (driveFileMatch && driveFileMatch[1]) {
    const fileId = driveFileMatch[1];
    return {
      rawUrl: trimmed,
      cleanUrl,
      kind: 'google_drive',
      domain: 'drive.google.com',
      displayLabel: 'Archivo en Google Drive',
      embedUrl: `https://drive.google.com/file/d/${fileId}/preview`,
      thumbnailUrl: `https://drive.google.com/thumbnail?id=${fileId}&sz=w800`,
      fileId,
      isDataUrl: false,
      isLocalUpload,
      isHttpUrl,
      fileExtension: ''
    };
  }

  // 7. Google Docs / Sheets / Slides / Forms
  const gWorkspaceMatch = cleanUrl.match(
    /docs\.google\.com\/(document|spreadsheets|presentation|forms)\/d\/(?:e\/)?([a-zA-Z0-9_-]+)/i
  );
  if (gWorkspaceMatch) {
    const appKind = gWorkspaceMatch[1].toLowerCase();
    const docId = gWorkspaceMatch[2];
    const labels: Record<string, string> = {
      document: 'Documento de Google Docs',
      spreadsheets: 'Hoja de Cálculo Google',
      presentation: 'Presentación Google Slides',
      forms: 'Formulario de Google'
    };
    const embedUrl =
      appKind === 'forms'
        ? cleanUrl.includes('embedded=true')
          ? cleanUrl
          : `${cleanUrl.split('?')[0]}?embedded=true`
        : `https://docs.google.com/${appKind}/d/${docId}/preview`;
    return {
      rawUrl: trimmed,
      cleanUrl,
      kind: 'google_workspace',
      domain: 'docs.google.com',
      displayLabel: labels[appKind] || 'Documento Google Workspace',
      embedUrl,
      fileId: docId,
      isDataUrl: false,
      isLocalUpload,
      isHttpUrl,
      fileExtension: ''
    };
  }

  // 8. Canva
  if (domain.includes('canva.com')) {
    const canvaEmbed = cleanUrl.includes('?embed')
      ? cleanUrl
      : `${cleanUrl.split('?')[0].replace(/\/(edit|view).*$/, '/view')}?embed`;
    return {
      rawUrl: trimmed,
      cleanUrl,
      kind: 'canva',
      domain: 'canva.com',
      displayLabel: 'Diseño en Canva',
      embedUrl: canvaEmbed,
      isDataUrl: false,
      isLocalUpload,
      isHttpUrl,
      fileExtension: ''
    };
  }

  // 9. Genially
  if (domain.includes('genial.ly') || domain.includes('genially.com')) {
    return {
      rawUrl: trimmed,
      cleanUrl,
      kind: 'genially',
      domain,
      displayLabel: 'Recurso Interactivo Genially',
      embedUrl: cleanUrl,
      isDataUrl: false,
      isLocalUpload,
      isHttpUrl,
      fileExtension: ''
    };
  }

  // 10. Direct Image URLs or Local Image Uploads (NOTE: does NOT blindly treat webpage links like chatgpt.com or stockcake.com HTML pages as images!)
  const imageExtensions = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg', 'avif'];
  const isKnownDirectImageHost =
    domain.includes('lh3.googleusercontent.com') ||
    domain.includes('images.unsplash.com') ||
    domain.includes('i.imgur.com');

  if (
    imageExtensions.includes(urlExt) ||
    isKnownDirectImageHost ||
    (isLocalUpload && (lowerMime.startsWith('image/') || imageExtensions.includes(nameExt)))
  ) {
    return {
      rawUrl: trimmed,
      cleanUrl,
      kind: 'image',
      domain,
      displayLabel: 'Imagen',
      isDataUrl: false,
      isLocalUpload,
      isHttpUrl,
      fileExtension: urlExt || nameExt || 'jpg'
    };
  }

  // 11. Direct Video Files
  const videoExtensions = ['mp4', 'webm', 'mov', 'm4v', 'ogv'];
  if (
    videoExtensions.includes(urlExt) ||
    (isLocalUpload && (lowerMime.startsWith('video/') || videoExtensions.includes(nameExt)))
  ) {
    return {
      rawUrl: trimmed,
      cleanUrl,
      kind: 'video',
      domain,
      displayLabel: 'Video',
      isDataUrl: false,
      isLocalUpload,
      isHttpUrl,
      fileExtension: urlExt || nameExt || 'mp4'
    };
  }

  // 12. Direct Audio Files
  const audioExtensions = ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac'];
  if (
    audioExtensions.includes(urlExt) ||
    (isLocalUpload && (lowerMime.startsWith('audio/') || audioExtensions.includes(nameExt)))
  ) {
    return {
      rawUrl: trimmed,
      cleanUrl,
      kind: 'audio',
      domain,
      displayLabel: 'Audio',
      isDataUrl: false,
      isLocalUpload,
      isHttpUrl,
      fileExtension: urlExt || nameExt || 'mp3'
    };
  }

  // 13. PDF Files
  if (urlExt === 'pdf' || (isLocalUpload && (lowerMime.includes('pdf') || nameExt === 'pdf'))) {
    return {
      rawUrl: trimmed,
      cleanUrl,
      kind: 'pdf',
      domain,
      displayLabel: 'Documento PDF',
      isDataUrl: false,
      isLocalUpload,
      isHttpUrl,
      fileExtension: 'pdf'
    };
  }

  // 14. Uploaded Interactive HTML Files (rendered in a sandboxed browser frame instead of raw source)
  const htmlExtensions = ['html', 'htm', 'xhtml'];
  if (
    isLocalUpload &&
    (htmlExtensions.includes(urlExt) ||
      htmlExtensions.includes(nameExt) ||
      lowerMime.includes('text/html') ||
      lowerMime.includes('application/xhtml'))
  ) {
    return {
      rawUrl: trimmed,
      cleanUrl,
      kind: 'html_doc',
      domain: 'Página HTML interactiva',
      displayLabel: 'Documento HTML interactivo',
      isDataUrl: false,
      isLocalUpload: true,
      isHttpUrl: false,
      fileExtension: urlExt || nameExt || 'html'
    };
  }

  // 15. Plain Text / CSV / Markdown / Code Files
  const textExtensions = ['txt', 'csv', 'md', 'json', 'log', 'xml'];
  if (
    textExtensions.includes(urlExt) ||
    (isLocalUpload && (lowerMime.startsWith('text/') || textExtensions.includes(nameExt)))
  ) {
    return {
      rawUrl: trimmed,
      cleanUrl,
      kind: 'text_doc',
      domain,
      displayLabel: `Archivo ${(urlExt || nameExt || 'TXT').toUpperCase()}`,
      isDataUrl: false,
      isLocalUpload,
      isHttpUrl,
      fileExtension: urlExt || nameExt || 'txt'
    };
  }

  // 15. Office Documents / Archives
  const officeExtensions = ['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'odt', 'ods', 'odp', 'zip', 'rar'];
  if (officeExtensions.includes(urlExt) || (isLocalUpload && officeExtensions.includes(nameExt))) {
    return {
      rawUrl: trimmed,
      cleanUrl,
      kind: 'office_doc',
      domain,
      displayLabel: `Documento ${(urlExt || nameExt).toUpperCase()}`,
      isDataUrl: false,
      isLocalUpload,
      isHttpUrl,
      fileExtension: urlExt || nameExt
    };
  }

  // 16. Local upload fallback
  if (isLocalUpload) {
    return {
      rawUrl: trimmed,
      cleanUrl,
      kind: 'office_doc',
      domain: 'Archivo adjunto',
      displayLabel: nameExt ? `Archivo ${nameExt.toUpperCase()}` : 'Archivo adjunto',
      isDataUrl: false,
      isLocalUpload: true,
      isHttpUrl: false,
      fileExtension: nameExt
    };
  }

  // 17. Generic Web Page / Shared AI / Web Resource URL
  let friendlySite = `Recurso en ${domain}`;
  if (domain.includes('chatgpt.com')) friendlySite = 'Enlace compartido de ChatGPT';
  else if (domain.includes('stockcake.com')) friendlySite = 'Recurso visual en Stockcake';
  else if (domain.includes('github.com')) friendlySite = 'Repositorio en GitHub';
  else if (domain.includes('padlet.com')) friendlySite = 'Muro / Recurso Padlet';
  else if (domain.includes('prezi.com')) friendlySite = 'Presentación Prezi';
  else if (domain.includes('tiktok.com')) friendlySite = 'Video en TikTok';
  else if (domain.includes('instagram.com')) friendlySite = 'Publicación en Instagram';
  else if (domain.includes('facebook.com')) friendlySite = 'Publicación en Facebook';

  return {
    rawUrl: trimmed,
    cleanUrl,
    kind: 'webpage',
    domain,
    displayLabel: friendlySite,
    isDataUrl: false,
    isLocalUpload: false,
    isHttpUrl,
    fileExtension
  };
}

/**
 * Collects all distinct attachments on a Post (files, images, audio, and external links)
 * without duplicating identical URLs.
 */
export function collectPostMediaItems(post: Post): {
  primaryFile: ClassifiedMedia | null;
  extraImages: ClassifiedMedia[];
  externalLinks: ClassifiedMedia[];
  audioItem: ClassifiedMedia | null;
} {
  const seen = new Set<string>();

  const primaryRaw = post.mediaUrl || '';
  const primaryFile = primaryRaw ? classifyMedia(primaryRaw, post.mimeType, post.fileName) : null;
  if (primaryFile) {
    seen.add(primaryFile.cleanUrl);
    seen.add(primaryFile.rawUrl);
  }

  const audioRaw = post.audioUrl && !seen.has(post.audioUrl) ? post.audioUrl : '';
  const audioItem = audioRaw ? classifyMedia(audioRaw, post.mimeType || 'audio/mpeg', post.fileName) : null;
  if (audioItem) {
    seen.add(audioItem.cleanUrl);
    seen.add(audioItem.rawUrl);
  }

  const extraImages: ClassifiedMedia[] = [];
  if (Array.isArray(post.imageDataUrls)) {
    for (const imgUrl of post.imageDataUrls) {
      if (!imgUrl) continue;
      const clean = unwrapRedirectUrl(imgUrl);
      if (seen.has(clean) || seen.has(imgUrl)) continue;
      const classified = classifyMedia(imgUrl, 'image/jpeg', post.fileName);
      if (classified) {
        seen.add(classified.cleanUrl);
        seen.add(classified.rawUrl);
        extraImages.push(classified);
      }
    }
  }

  const externalLinks: ClassifiedMedia[] = [];
  const candidateLinks: string[] = [];
  if (post.externalLink) candidateLinks.push(post.externalLink);
  if (Array.isArray(post.linkUrls)) {
    for (const u of post.linkUrls) {
      if (u) candidateLinks.push(u);
    }
  }

  for (const rawLink of candidateLinks) {
    const clean = unwrapRedirectUrl(rawLink);
    if (seen.has(clean) || seen.has(rawLink)) continue;
    const classified = classifyMedia(rawLink);
    if (classified) {
      seen.add(classified.cleanUrl);
      seen.add(classified.rawUrl);
      externalLinks.push(classified);
    }
  }

  return {
    primaryFile,
    extraImages,
    externalLinks,
    audioItem
  };
}

/**
 * Converts a base64 data: URL into a Blob Object URL so Chrome/Edge/Firefox can render
 * PDFs inside <iframe> cleanly without data-URI frame restrictions.
 */
export function dataUrlToBlobUrl(dataUrl: string): string | null {
  try {
    if (!dataUrl.startsWith('data:')) return null;
    const commaIndex = dataUrl.indexOf(',');
    if (commaIndex === -1) return null;
    const header = dataUrl.slice(5, commaIndex);
    const body = dataUrl.slice(commaIndex + 1);
    const isBase64 = header.includes(';base64');
    const mime = header.split(';')[0] || 'application/octet-stream';

    let buffer: ArrayBuffer;
    if (isBase64) {
      const binary = atob(body);
      buffer = new ArrayBuffer(binary.length);
      const bytes = new Uint8Array(buffer);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
    } else {
      const decoded = decodeURIComponent(body);
      const encoded = new TextEncoder().encode(decoded);
      buffer = new ArrayBuffer(encoded.byteLength);
      new Uint8Array(buffer).set(encoded);
    }

    const blob = new Blob([buffer], { type: mime });
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

/**
 * Decodes a data:text/* data URL into readable UTF-8 text for inline document previews.
 */
export function decodeTextDataUrl(dataUrl: string, maxChars = 12000): string | null {
  try {
    if (!dataUrl.startsWith('data:')) return null;
    const commaIndex = dataUrl.indexOf(',');
    if (commaIndex === -1) return null;
    const header = dataUrl.slice(5, commaIndex);
    const body = dataUrl.slice(commaIndex + 1);
    let text: string;
    if (header.includes(';base64')) {
      const binary = atob(body);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    } else {
      text = decodeURIComponent(body);
    }
    return maxChars > 0 ? text.slice(0, maxChars) : text;
  } catch {
    return null;
  }
}

/**
 * Decodes a full data:text/html data URL into a UTF-8 HTML document string without truncation.
 */
export function decodeFullTextDataUrl(dataUrl: string): string | null {
  return decodeTextDataUrl(dataUrl, 0);
}
