// Google Workspace Integration Service
// Covers: Drive, Docs, Sheets, Slides, Forms, Calendar, Chat, and Picker

declare global {
  interface Window {
    gapi?: any;
    google?: any;
  }
}

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  webViewLink?: string;
  iconLink?: string;
  thumbnailLink?: string;
  size?: string;
}

export interface CalendarEventItem {
  id: string;
  summary: string;
  description?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  htmlLink?: string;
}

export interface ChatSpaceItem {
  name: string;
  displayName: string;
  type: string;
}

// 1. Google Picker Helper
export const openGooglePicker = ({
  accessToken,
  onPick,
  onError,
}: {
  accessToken: string;
  onPick: (file: { id: string; name: string; url: string; mimeType: string }) => void;
  onError?: (err: any) => void;
}) => {
  const loadPicker = () => {
    if (!window.google?.picker) {
      if (onError) onError(new Error('Google Picker library not loaded'));
      return;
    }

    try {
      const pickerOrigin =
        window.location.ancestorOrigins && window.location.ancestorOrigins.length > 0
          ? window.location.ancestorOrigins[window.location.ancestorOrigins.length - 1]
          : window.location.origin;

      const view = new window.google.picker.DocsView()
        .setIncludeFolders(true)
        .setSelectFolderEnabled(false);

      const picker = new window.google.picker.PickerBuilder()
        .addView(view)
        .setOAuthToken(accessToken)
        .setOrigin(pickerOrigin)
        .setCallback((data: any) => {
          if (data.action === window.google.picker.Action.PICKED) {
            const doc = data.docs[0];
            onPick({
              id: doc.id,
              name: doc.name,
              url: doc.url || `https://drive.google.com/open?id=${doc.id}`,
              mimeType: doc.mimeType,
            });
          }
        })
        .build();

      picker.setVisible(true);
    } catch (err) {
      console.error('Error opening Google Picker:', err);
      if (onError) onError(err);
    }
  };

  if (window.gapi) {
    window.gapi.load('picker', { callback: loadPicker });
  } else {
    // Dynamically load gapi
    const script = document.createElement('script');
    script.src = 'https://apis.google.com/js/api.js';
    script.onload = () => {
      window.gapi.load('picker', { callback: loadPicker });
    };
    script.onerror = () => {
      if (onError) onError(new Error('Failed to load Google API script'));
    };
    document.body.appendChild(script);
  }
};

// 2. Google Drive API
export async function listDriveFiles(accessToken: string, pageSize = 15): Promise<DriveFileItem[]> {
  const query = encodeURIComponent("trashed = false");
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?pageSize=${pageSize}&q=${query}&fields=files(id,name,mimeType,webViewLink,iconLink,thumbnailLink,size)&orderBy=modifiedTime desc`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Error al listar archivos de Google Drive');
  }
  const data = await res.json();
  return data.files || [];
}

export async function findOrCreateFolder(
  accessToken: string,
  folderName: string,
  parentId?: string
): Promise<{ id: string; name: string; webViewLink?: string }> {
  try {
    let query = `name = '${folderName.replace(/'/g, "\\'")}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
    if (parentId) {
      query += ` and '${parentId}' in parents`;
    }
    const searchRes = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name,webViewLink)`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    if (searchRes.ok) {
      const data = await searchRes.json();
      if (data.files && data.files.length > 0) {
        return data.files[0];
      }
    }
  } catch (err) {
    console.warn('Folder search note:', err);
  }

  // Create folder if not found
  const body: any = {
    name: folderName,
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentId) {
    body.parents = [parentId];
  }

  const res = await fetch('https://www.googleapis.com/drive/v3/files?fields=id,name,webViewLink', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || `Error al crear la carpeta "${folderName}" en Google Drive`);
  }

  return await res.json();
}

export async function uploadEvidenceToDrive(
  accessToken: string,
  fileName: string,
  content: string,
  mimeType = 'text/plain',
  parentId?: string
): Promise<{ id: string; webViewLink: string; name: string }> {
  const metadata: any = {
    name: fileName,
    mimeType: mimeType,
  };
  if (parentId) {
    metadata.parents = [parentId];
  }

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', new Blob([content], { type: mimeType }));

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink',
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: form,
    }
  );

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Error al subir archivo a Google Drive');
  }

  return await res.json();
}

// Helper: Sube la planilla de notas y evidencias a Google Drive (compatible 100% con drive.file sin bloqueo de permisos)
export async function uploadEvidenceSpreadsheetToDrive(
  accessToken: string,
  fileName: string,
  posts: any[],
  board: any,
  parentId?: string
): Promise<{ id: string; webViewLink: string; name: string }> {
  const csvHeaders = [
    'ID Evidencia',
    'Muro SENA',
    'Ficha / Asignatura',
    'Aprendiz / Autor',
    'Rol',
    'Título de Evidencia',
    'Tipo de Evidencia',
    'Estado',
    'Calificación (0 a 100)',
    'Juicio Institucional (Aprobado / No Aprobado)',
    'Retroalimentación del Instructor',
    'Enlace / Recurso',
    'Fecha de Registro'
  ];

  const csvRows = posts.map((p) => {
    const scoreVal = p.grade ? p.grade.score : 'Sin calificar';
    const judgVal = p.grade
      ? (p.grade.judgment === 'aprobado' || (p.grade.score ?? 0) >= 70 ? 'Aprobado (A)' : 'No Aprobado (D)')
      : 'Pendiente';
    return [
      `"${p.id}"`,
      `"${(board.title || '').replace(/"/g, '""')}"`,
      `"${(board.subject || '').replace(/"/g, '""')}"`,
      `"${(p.authorName || '').replace(/"/g, '""')}"`,
      `"${p.authorRole === 'docente' ? 'Instructor' : 'Aprendiz'}"`,
      `"${(p.title || '').replace(/"/g, '""')}"`,
      `"${p.evidenceType || 'otro'}"`,
      `"${p.status || 'entregada'}"`,
      `"${scoreVal}"`,
      `"${judgVal}"`,
      `"${(p.grade?.feedback || '').replace(/"/g, '""')}"`,
      `"${(p.mediaUrl || p.externalLink || p.fileName || '').replace(/"/g, '""')}"`,
      `"${p.createdAt || new Date().toISOString()}"`
    ].join(',');
  });

  const csvContent = '\uFEFF' + [csvHeaders.join(','), ...csvRows].join('\n');

  // Intento 1: Crear con conversión directa a Google Sheets en Drive
  try {
    const metadata: any = {
      name: fileName,
      mimeType: 'application/vnd.google-apps.spreadsheet',
    };
    if (parentId) metadata.parents = [parentId];

    const form = new FormData();
    form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
    form.append('file', new Blob([csvContent], { type: 'text/csv' }));

    const res = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: form,
      }
    );
    if (res.ok) {
      return await res.json();
    }
  } catch (convErr) {
    console.warn('Direct spreadsheet conversion note, uploading as CSV:', convErr);
  }

  // Intento 2 / Fallback: Subir como archivo CSV listo para abrir en Sheets
  return await uploadEvidenceToDrive(accessToken, `${fileName}.csv`, csvContent, 'text/csv', parentId);
}

// 2b. Respaldar Muro Completo en el Google Drive personal del usuario
export async function saveBoardToUserDrive(
  accessToken: string,
  board: any,
  posts: any[]
): Promise<{
  folderId: string;
  folderName: string;
  folderUrl: string;
  backupFileId: string;
  backupFileName: string;
  backupFileUrl: string;
  sheetUrl?: string;
}> {
  // 1. Obtener o crear carpeta raíz: "SENA Wall - Mis Muros"
  const rootFolder = await findOrCreateFolder(accessToken, 'SENA Wall - Mis Muros');

  // 2. Crear o reutilizar subcarpeta para este muro específico:
  const boardFolderName = `${board.title} [Ficha ${board.subject || board.accessCode}]`;
  const boardFolder = await findOrCreateFolder(accessToken, boardFolderName, rootFolder.id);

  // 3. Crear el JSON de respaldo completo del muro con todas sus evidencias y comentarios
  const backupPayload = {
    app: 'SENA Wall Colaborativo',
    institution: 'Servicio Nacional de Aprendizaje (SENA)',
    exportedAt: new Date().toISOString(),
    board: {
      id: board.id,
      title: board.title,
      subject: board.subject,
      description: board.description,
      creatorId: board.creatorId,
      creatorName: board.creatorName,
      accessCode: board.accessCode,
      layout: board.layout,
      columns: board.columns,
      theme: board.theme,
      isFrozen: board.isFrozen,
      privacy: board.privacy,
      announcement: board.announcement,
      createdAt: board.createdAt,
    },
    totalEvidences: posts.length,
    evidences: posts.map((p) => ({
      id: p.id,
      title: p.title,
      description: p.description,
      authorName: p.authorName,
      authorRole: p.authorRole,
      evidenceType: p.evidenceType,
      fileUrl: p.fileUrl,
      fileName: p.fileName,
      linkUrl: p.linkUrl,
      status: p.status,
      grade: p.grade,
      reactions: p.reactions,
      comments: p.comments,
      createdAt: p.createdAt,
    })),
  };

  const backupFileName = `Muro_${board.title.replace(/[^a-zA-Z0-9_-]/g, '_')}_Backup.json`;
  const uploadedBackup = await uploadEvidenceToDrive(
    accessToken,
    backupFileName,
    JSON.stringify(backupPayload, null, 2),
    'application/json',
    boardFolder.id
  );

  // 4. Crear Planilla de Evidencias y Calificaciones en Google Drive (compatible 100% con drive.file sin bloqueo 403)
  let sheetUrl: string | undefined;
  try {
    const sheetUpload = await uploadEvidenceSpreadsheetToDrive(
      accessToken,
      `Planilla de Evidencias - ${board.title}`,
      posts,
      board,
      boardFolder.id
    );
    sheetUrl = sheetUpload.webViewLink || `https://docs.google.com/spreadsheets/d/${sheetUpload.id}/edit`;
  } catch (sheetErr) {
    console.warn('Sheet upload note:', sheetErr);
  }

  // 5. Crear también un archivo de lectura directa con el índice de evidencias
  try {
    const summaryText = [
      `================================================================`,
      `SENA WALL - RESUMEN DE EVIDENCIAS Y CALIFICACIONES DEL MURO`,
      `Muro: ${board.title}`,
      `Ficha / Asignatura: ${board.subject || 'Sin especificar'}`,
      `Código de Acceso: ${board.accessCode}`,
      `Instructor / Creador: ${board.creatorName || 'Instructor SENA'}`,
      `Fecha de Almacenamiento: ${new Date().toLocaleString('es-CO')}`,
      `Total de Evidencias Registradas: ${posts.length}`,
      `================================================================\n`,
      ...posts.map((p, i) => {
        const score = p.grade ? `${p.grade.score}/100` : 'Sin Calificar';
        const juicio = p.grade?.judgment === 'aprobado' || (p.grade?.score ?? 0) >= 70 ? 'APROBADO (A)' : (p.grade ? 'NO APROBADO (D)' : 'PENDIENTE');
        return [
          `[#${i + 1}] ${p.title}`,
          `Autor: ${p.authorName} (${p.authorRole === 'docente' ? 'Instructor' : 'Aprendiz'})`,
          `Tipo: ${p.evidenceType} | Estado: ${p.status}`,
          `Calificación: ${score} | Juicio: ${juicio}`,
          p.grade?.feedback ? `Retroalimentación: ${p.grade.feedback}` : null,
          p.mediaUrl || p.externalLink ? `Enlace/Recurso: ${p.mediaUrl || p.externalLink}` : null,
          `Fecha: ${p.createdAt || 'N/A'}\n`
        ].filter(Boolean).join('\n');
      })
    ].join('\n');

    await uploadEvidenceToDrive(
      accessToken,
      `Indice_Evidencias_${board.title.replace(/[^a-zA-Z0-9_-]/g, '_')}.txt`,
      summaryText,
      'text/plain',
      boardFolder.id
    );
  } catch (txtErr) {
    console.warn('Summary text note:', txtErr);
  }

  const folderUrl =
    boardFolder.webViewLink || `https://drive.google.com/drive/folders/${boardFolder.id}`;

  return {
    folderId: boardFolder.id,
    folderName: boardFolderName,
    folderUrl,
    backupFileId: uploadedBackup.id,
    backupFileName: uploadedBackup.name,
    backupFileUrl: uploadedBackup.webViewLink || `https://drive.google.com/file/d/${uploadedBackup.id}/view`,
    sheetUrl,
  };
}

// 3. Google Docs API
export async function createGoogleDoc(
  accessToken: string,
  title: string,
  initialContent?: string
): Promise<{ documentId: string; title: string; url: string }> {
  const res = await fetch('https://docs.googleapis.com/v1/documents', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ title }),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Error al crear documento en Google Docs');
  }

  const doc = await res.json();
  const docId = doc.documentId;

  if (initialContent) {
    await fetch(`https://docs.googleapis.com/v1/documents/${docId}:batchUpdate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        requests: [
          {
            insertText: {
              location: { index: 1 },
              text: initialContent + '\n\n',
            },
          },
        ],
      }),
    }).catch(err => console.warn('Non-blocking doc content insert note:', err));
  }

  return {
    documentId: docId,
    title: doc.title,
    url: `https://docs.google.com/document/d/${docId}/edit`,
  };
}

// 4. Google Sheets API
export async function createGoogleSheet(
  accessToken: string,
  title: string,
  sheetData?: string[][]
): Promise<{ spreadsheetId: string; url: string }> {
  const res = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: { title },
    }),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Error al crear hoja de cálculo en Google Sheets');
  }

  const sheet = await res.json();
  const spreadsheetId = sheet.spreadsheetId;

  if (sheetData && sheetData.length > 0) {
    await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Sheet1!A1:append?valueInputOption=USER_ENTERED`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          values: sheetData,
        }),
      }
    ).catch(err => console.warn('Non-blocking sheet values note:', err));
  }

  return {
    spreadsheetId,
    url: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
  };
}

// 5. Google Slides API
export async function createGooglePresentation(
  accessToken: string,
  title: string
): Promise<{ presentationId: string; title: string; url: string }> {
  const res = await fetch('https://slides.googleapis.com/v1/presentations', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ title }),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Error al crear presentación en Google Slides');
  }

  const pres = await res.json();
  return {
    presentationId: pres.presentationId,
    title: pres.title,
    url: `https://docs.google.com/presentation/d/${pres.presentationId}/edit`,
  };
}

// 6. Google Forms API
export async function createGoogleForm(
  accessToken: string,
  title: string,
  documentTitle?: string
): Promise<{ formId: string; responderUri: string; editUri: string }> {
  const res = await fetch('https://forms.googleapis.com/v1/forms', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      info: {
        title,
        documentTitle: documentTitle || title,
      },
    }),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Error al crear formulario en Google Forms');
  }

  const form = await res.json();
  return {
    formId: form.formId,
    responderUri: form.responderUri,
    editUri: `https://docs.google.com/forms/d/${form.formId}/edit`,
  };
}

// 7. Google Calendar API
export async function listCalendarEvents(accessToken: string): Promise<CalendarEventItem[]> {
  const now = new Date().toISOString();
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${encodeURIComponent(
      now
    )}&maxResults=10&singleEvents=true&orderBy=startTime`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Error al listar eventos de Google Calendar');
  }

  const data = await res.json();
  return (data.items || []).map((item: any) => ({
    id: item.id,
    summary: item.summary || 'Evento SENA',
    description: item.description,
    start: item.start,
    end: item.end,
    htmlLink: item.htmlLink,
  }));
}

export async function createCalendarEvent(
  accessToken: string,
  event: {
    summary: string;
    description: string;
    startIso: string;
    endIso: string;
    location?: string;
  }
): Promise<{ id: string; htmlLink: string }> {
  const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      summary: event.summary,
      description: event.description,
      location: event.location || 'SENA Centro de Formación / Virtual',
      start: { dateTime: event.startIso },
      end: { dateTime: event.endIso },
    }),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Error al programar evento en Google Calendar');
  }

  const data = await res.json();
  return { id: data.id, htmlLink: data.htmlLink };
}

// 8. Google Chat API
export async function listChatSpaces(accessToken: string): Promise<ChatSpaceItem[]> {
  const res = await fetch('https://chat.googleapis.com/v1/spaces', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Error al listar espacios de Google Chat');
  }

  const data = await res.json();
  return (data.spaces || []).map((s: any) => ({
    name: s.name,
    displayName: s.displayName || s.name,
    type: s.type,
  }));
}

export async function sendChatMessage(
  accessToken: string,
  spaceName: string,
  text: string
): Promise<{ name: string; text: string }> {
  const res = await fetch(`https://chat.googleapis.com/v1/${spaceName}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ text }),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error?.message || 'Error al enviar mensaje a Google Chat');
  }

  return await res.json();
}

// 9. Git Repository Package Exporter
// Generates a complete documentation and data export ready for GitHub/GitLab repository
export function downloadGitRepositoryPackage(board: any, posts: any[]) {
  const readmeContent = `# ${board.title}
**Competencia / Ficha SENA:** ${board.subject || 'Formación Profesional Integral'}
**Instructor:** ${board.creatorName || 'Instructor SENA'}
**Código de Acceso:** \`${board.accessCode}\`
**Fecha de Exportación:** ${new Date().toLocaleDateString('es-CO')}

---

## 📌 Descripción del Muro
${board.description || 'Muro colaborativo de evidencias SENA.'}

## 📊 Estado de Evidencias
- **Total de Evidencias:** ${posts.length}
- **Calificadas:** ${posts.filter((p) => p.status === 'revisada').length}
- **Pendientes:** ${posts.filter((p) => p.status === 'pendiente').length}

## 📋 Listado de Evidencias y Aprendices
| Aprendiz | Título de Evidencia | Tipo | Estado | Calificación | Juicio SENA | Enlace |
|---|---|---|---|---|---|---|
${posts
  .map(
    (p) =>
      `| ${p.authorName} | ${p.title} | ${p.evidenceType} | ${p.status} | ${
        p.grade ? `${p.grade.score}/${p.grade.maxScore || 100}` : 'Sin calificar'
      } | ${
        p.grade ? (p.grade.judgment === 'aprobado' || (p.grade.score ?? 0) >= 70 ? 'Aprobado (A)' : 'No Aprobado (D)') : 'Pendiente'
      } | ${p.mediaUrl || p.externalLink || 'N/A'} |`
  )
  .join('\n')}

---
*Generado automáticamente por SENA Wall Colaborativo.*
`;

  const blob = new Blob([readmeContent], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `README_${board.title.replace(/[^a-zA-Z0-9_-]/g, '_')}.md`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// 10. Direct Google Drive Backup Package Downloader (Bypasses Google 403 OAuth verification blocks)
export function downloadDriveBackupPackage(board: any, posts: any[]) {
  // Generate CSV for Google Sheets
  const csvHeaders = [
    'ID Evidencia',
    'Muro SENA',
    'Ficha / Asignatura',
    'Aprendiz / Autor',
    'Rol',
    'Título de Evidencia',
    'Tipo de Evidencia',
    'Estado',
    'Calificación (0 a 100)',
    'Juicio Institucional (Aprobado / No Aprobado)',
    'Retroalimentación del Instructor',
    'Enlace / Recurso',
    'Fecha de Entrega'
  ];

  const csvRows = posts.map((p) => {
    const scoreVal = p.grade ? p.grade.score : 'Sin calificar';
    const judgVal = p.grade
      ? (p.grade.judgment === 'aprobado' || (p.grade.score ?? 0) >= 70 ? 'Aprobado (A)' : 'No Aprobado (D)')
      : 'Pendiente';
    return [
      `"${p.id}"`,
      `"${(board.title || '').replace(/"/g, '""')}"`,
      `"${(board.subject || '').replace(/"/g, '""')}"`,
      `"${(p.authorName || '').replace(/"/g, '""')}"`,
      `"${p.authorRole === 'docente' ? 'Instructor' : 'Aprendiz'}"`,
      `"${(p.title || '').replace(/"/g, '""')}"`,
      `"${p.evidenceType || 'otro'}"`,
      `"${p.status || 'entregada'}"`,
      `"${scoreVal}"`,
      `"${judgVal}"`,
      `"${(p.grade?.feedback || '').replace(/"/g, '""')}"`,
      `"${(p.mediaUrl || p.externalLink || p.fileName || '').replace(/"/g, '""')}"`,
      `"${p.createdAt || new Date().toISOString()}"`
    ].join(',');
  });

  // UTF-8 BOM so Google Sheets and Excel recognize accents seamlessly
  const csvContent = '\uFEFF' + [csvHeaders.join(','), ...csvRows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const safeTitle = (board.title || 'Muro_SENA').replace(/[^a-zA-Z0-9_-]/g, '_');
  link.download = `SENA_Drive_${safeTitle}_Planilla_Evidencias.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
