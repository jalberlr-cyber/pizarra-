import React, { useState, useEffect } from 'react';
import { Board, Post, User } from '../types/index.ts';
import {
  googleSignIn,
  googleSignOut,
  getAccessToken,
  initAuth
} from '../lib/firebase.ts';
import {
  openGooglePicker,
  listDriveFiles,
  saveBoardToUserDrive,
  downloadDriveBackupPackage,
  downloadGitRepositoryPackage,
  createGoogleDoc,
  createGoogleSheet,
  createGooglePresentation,
  createGoogleForm,
  listCalendarEvents,
  createCalendarEvent,
  listChatSpaces,
  sendChatMessage,
  DriveFileItem,
  CalendarEventItem,
  ChatSpaceItem
} from '../services/googleWorkspace.ts';
import {
  X,
  FileText,
  Table,
  Presentation,
  Calendar,
  MessageSquare,
  HardDrive,
  ExternalLink,
  Plus,
  Loader2,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  FileCode,
  Sparkles,
  Share2,
  FolderSync,
  Cloud,
  FolderCheck,
  GitBranch,
  Download
} from 'lucide-react';

interface GoogleWorkspaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  board?: Board | null;
  posts?: Post[];
  currentUser: User | null;
  onAttachFileToBoard?: (file: { name: string; url: string; mimeType: string }) => void;
}

export const GoogleWorkspaceModal: React.FC<GoogleWorkspaceModalProps> = ({
  isOpen,
  onClose,
  board,
  posts = [],
  currentUser,
  onAttachFileToBoard
}) => {
  const [activeTab, setActiveTab] = useState<
    'drive' | 'docs' | 'sheets' | 'slides' | 'forms' | 'calendar' | 'chat'
  >('drive');

  const [googleUser, setGoogleUser] = useState<any>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Drive state
  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
  const [isLoadingDrive, setIsLoadingDrive] = useState(false);
  const [isBackingUpDrive, setIsBackingUpDrive] = useState(false);
  const [driveBackupResult, setDriveBackupResult] = useState<{
    folderUrl: string;
    folderName: string;
    backupFileName: string;
    backupFileUrl: string;
    sheetUrl?: string;
  } | null>(null);

  // Docs state
  const [docTitle, setDocTitle] = useState(
    board ? `Guía de Aprendizaje: ${board.title} - Ficha SENA` : 'Nueva Guía de Aprendizaje SENA'
  );
  const [docContent, setDocContent] = useState(
    board
      ? `CENTRO DE FORMACIÓN SENA\nCompetencia: ${board.subject}\nMuro: ${board.title}\n\nDescripción:\n${board.description}\n\nInstrucciones para los aprendices:\n`
      : 'Documento técnico SENA\n\n'
  );
  const [createdDocUrl, setCreatedDocUrl] = useState<string | null>(null);
  const [isCreatingDoc, setIsCreatingDoc] = useState(false);

  // Sheets state
  const [isExportingSheet, setIsExportingSheet] = useState(false);
  const [createdSheetUrl, setCreatedSheetUrl] = useState<string | null>(null);

  // Slides state
  const [slidesTitle, setSlidesTitle] = useState(
    board ? `Presentación de Proyecto: ${board.title}` : 'Presentación Técnica SENA'
  );
  const [createdSlidesUrl, setCreatedSlidesUrl] = useState<string | null>(null);
  const [isCreatingSlides, setIsCreatingSlides] = useState(false);

  // Forms state
  const [formTitle, setFormTitle] = useState(
    board ? `Evaluación y Rúbrica: ${board.title}` : 'Sondeo de Saberes Previos SENA'
  );
  const [createdFormUrls, setCreatedFormUrls] = useState<{ editUri: string; responderUri: string } | null>(null);
  const [isCreatingForm, setIsCreatingForm] = useState(false);

  // Calendar state
  const [calendarEvents, setCalendarEvents] = useState<CalendarEventItem[]>([]);
  const [isLoadingCalendar, setIsLoadingCalendar] = useState(false);
  const [eventSummary, setEventSummary] = useState(
    board ? `Entrega de Evidencias: ${board.title}` : 'Sesión de Asesoría SENA'
  );
  const [eventDate, setEventDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return d.toISOString().slice(0, 16);
  });
  const [isCreatingEvent, setIsCreatingEvent] = useState(false);
  const [eventSuccessMessage, setEventSuccessMessage] = useState<string | null>(null);

  // Chat state
  const [chatSpaces, setChatSpaces] = useState<ChatSpaceItem[]>([]);
  const [selectedSpace, setSelectedSpace] = useState<string>('');
  const [chatMessage, setChatMessage] = useState(
    board
      ? `Hola equipo SENA, se ha habilitado el Muro Colaborativo "${board.title}" para recepción de evidencias. Código de acceso: ${board.accessCode}`
      : 'Notificación desde SENA Wall'
  );
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [chatSuccessMessage, setChatSuccessMessage] = useState<string | null>(null);

  // Generic notice & 403-free Drive link attachment
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [manualDriveTitle, setManualDriveTitle] = useState('');
  const [manualDriveUrl, setManualDriveUrl] = useState('');
  const [savedDriveFolderUrl, setSavedDriveFolderUrl] = useState<string>(() => {
    if (typeof window !== 'undefined' && board?.id) {
      return localStorage.getItem(`sena_drive_folder_${board.id}`) || '';
    }
    return '';
  });

  useEffect(() => {
    if (typeof window !== 'undefined' && board?.id) {
      setSavedDriveFolderUrl(localStorage.getItem(`sena_drive_folder_${board.id}`) || '');
    }
  }, [board?.id]);

  useEffect(() => {
    if (!isOpen) return;

    // Listen to Firebase Auth
    const unsubscribe = initAuth(
      (user, token) => {
        setGoogleUser(user);
        if (token) {
          setAccessToken(token);
        }
      },
      () => {
        setGoogleUser(null);
        setAccessToken(null);
      }
    );

    getAccessToken().then((tok) => {
      if (tok) setAccessToken(tok);
    });

    return () => unsubscribe();
  }, [isOpen]);

  useEffect(() => {
    if (accessToken) {
      if (activeTab === 'drive') {
        loadDriveFiles();
      } else if (activeTab === 'calendar') {
        loadCalendar();
      } else if (activeTab === 'chat') {
        loadChatSpaces();
      }
    }
  }, [accessToken, activeTab]);

  const handleSignInGoogle = async () => {
    setIsLoadingAuth(true);
    setAuthError(null);
    try {
      const res = await googleSignIn();
      if (res) {
        setGoogleUser(res.user);
        setAccessToken(res.accessToken);
        setActionNotice('Conexión con Google Workspace autorizada con éxito.');
      }
    } catch (err: any) {
      console.error('Sign-in error:', err);
      setAuthError(err.message || 'Error al conectar con Google Workspace');
    } finally {
      setIsLoadingAuth(false);
    }
  };

  const handleSignOutGoogle = async () => {
    await googleSignOut();
    setGoogleUser(null);
    setAccessToken(null);
    setDriveFiles([]);
    setCalendarEvents([]);
    setActionNotice('Desconectado de Google Workspace.');
  };

  const loadDriveFiles = async () => {
    if (!accessToken) return;
    setIsLoadingDrive(true);
    try {
      const files = await listDriveFiles(accessToken, 12);
      setDriveFiles(files);
    } catch (err: any) {
      console.error('Error loading Drive files:', err);
    } finally {
      setIsLoadingDrive(false);
    }
  };

  const handleSaveBoardToDrive = async () => {
    if (!board) return;
    if (!accessToken) {
      setAuthError(
        'La sincronización automática por API OAuth requiere cuenta tester en Firebase (evita Error 403). Descargamos tu paquete completo listo para subir a tu Google Drive personal.'
      );
      handleDownloadDrivePackage();
      return;
    }

    setIsBackingUpDrive(true);
    setDriveBackupResult(null);
    setAuthError(null);
    try {
      const res = await saveBoardToUserDrive(accessToken, board, posts);
      setDriveBackupResult(res);
      if (res.folderUrl && typeof window !== 'undefined') {
        localStorage.setItem(`sena_drive_folder_${board.id}`, res.folderUrl);
        setSavedDriveFolderUrl(res.folderUrl);
      }
      setActionNotice(`¡Muro "${board.title}" respaldado exitosamente en tu Google Drive!`);
      loadDriveFiles();
    } catch (err: any) {
      console.warn('Error saving board to drive:', err);
      setAuthError(`No se pudo completar la carga automática API (${err.message}). Usa la descarga directa CSV/JSON que funciona sin restricciones.`);
    } finally {
      setIsBackingUpDrive(false);
    }
  };

  const handleDownloadGitPackage = () => {
    if (!board) return;
    downloadGitRepositoryPackage(board, posts);
    setActionNotice('Paquete de documentación README.md para repositorio Git descargado.');
  };

  const handleDownloadDrivePackage = () => {
    if (!board) return;
    downloadDriveBackupPackage(board, posts);
    try {
      const backupJson = {
        app: 'SENA Wall Colaborativo',
        exportedAt: new Date().toISOString(),
        board,
        evidences: posts
      };
      const blob = new Blob([JSON.stringify(backupJson, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `SENA_Drive_${(board.title || 'Muro').replace(/[^a-zA-Z0-9_-]/g, '_')}_Respaldo.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      // CSV already downloaded
    }
    setActionNotice('Planilla CSV y respaldo JSON descargados. Ábrelos o súbelos a tu Google Drive personal sin restricciones.');
  };

  const handleSaveManualDriveLink = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUrl = manualDriveUrl.trim();
    if (!cleanUrl) {
      setAuthError('Ingresa la URL compartida de tu carpeta o archivo en Google Drive.');
      return;
    }
    setAuthError(null);
    if (board?.id && typeof window !== 'undefined' && (cleanUrl.includes('/folders/') || !onAttachFileToBoard)) {
      localStorage.setItem(`sena_drive_folder_${board.id}`, cleanUrl);
      setSavedDriveFolderUrl(cleanUrl);
    }
    if (onAttachFileToBoard) {
      onAttachFileToBoard({
        name: manualDriveTitle.trim() || 'Recurso en Google Drive',
        url: cleanUrl,
        mimeType: 'application/vnd.google-apps.document',
      });
      setActionNotice(`Enlace de Google Drive "${manualDriveTitle.trim() || 'Recurso'}" publicado en el muro sin Error 403.`);
    } else {
      setActionNotice('Carpeta de Google Drive vinculada correctamente al muro.');
    }
    setManualDriveTitle('');
    setManualDriveUrl('');
  };

  const handleOpenPicker = () => {
    if (!accessToken) {
      handleSignInGoogle();
      return;
    }
    openGooglePicker({
      accessToken,
      onPick: (file) => {
        if (onAttachFileToBoard) {
          onAttachFileToBoard({
            name: file.name,
            url: file.url,
            mimeType: file.mimeType,
          });
        }
        setActionNotice(`Archivo seleccionado: "${file.name}". Enlace agregado.`);
      },
      onError: (err) => {
        console.warn('Picker error:', err);
        setAuthError('El selector Picker OAuth fue bloqueado para esta sesión. Pega el enlace de Drive arriba para adjuntarlo al instante.');
      },
    });
  };

  const handleCreateDoc = async () => {
    if (!accessToken) return;
    setIsCreatingDoc(true);
    setCreatedDocUrl(null);
    setAuthError(null);
    try {
      const doc = await createGoogleDoc(accessToken, docTitle, docContent);
      setCreatedDocUrl(doc.url);
      setActionNotice(`Documento "${doc.title}" creado exitosamente.`);
    } catch (err: any) {
      setAuthError(`Error al crear Google Doc vía API: ${err.message}`);
    } finally {
      setIsCreatingDoc(false);
    }
  };

  const handleExportSheet = async () => {
    if (!accessToken) return;
    setIsExportingSheet(true);
    setCreatedSheetUrl(null);
    setAuthError(null);
    try {
      const title = board ? `Evidencias SENA - ${board.title}` : 'Registro de Evidencias SENA';
      const rows = [
        ['ID Evidencia', 'Título', 'Autor', 'Rol', 'Tipo', 'Estado', 'Calificación', 'Enlace', 'Fecha de Entrega'],
        ...posts.map((p) => [
          p.id,
          p.title,
          p.authorName,
          p.authorRole === 'docente' ? 'Instructor' : 'Aprendiz',
          p.evidenceType,
          p.status,
          p.grade ? `${p.grade.score}/${p.grade.maxScore}` : 'Sin calificar',
          p.externalLink || p.mediaUrl || '',
          p.createdAt ? new Date(p.createdAt).toLocaleDateString() : '',
        ]),
      ];

      const sheet = await createGoogleSheet(accessToken, title, rows);
      setCreatedSheetUrl(sheet.url);
      setActionNotice(`Hoja de cálculo generada con ${posts.length} evidencias exportadas.`);
    } catch (err: any) {
      setAuthError(`Error al exportar a Google Sheets API: ${err.message}. Usa la descarga CSV directa.`);
    } finally {
      setIsExportingSheet(false);
    }
  };

  const handleCreateSlides = async () => {
    if (!accessToken) return;
    setIsCreatingSlides(true);
    setCreatedSlidesUrl(null);
    setAuthError(null);
    try {
      const pres = await createGooglePresentation(accessToken, slidesTitle);
      setCreatedSlidesUrl(pres.url);
      setActionNotice(`Presentación de diapositivas creada exitosamente.`);
    } catch (err: any) {
      setAuthError(`Error al crear Google Slides API: ${err.message}`);
    } finally {
      setIsCreatingSlides(false);
    }
  };

  const handleCreateForm = async () => {
    if (!accessToken) return;
    setIsCreatingForm(true);
    setCreatedFormUrls(null);
    setAuthError(null);
    try {
      const form = await createGoogleForm(accessToken, formTitle);
      setCreatedFormUrls(form);
      setActionNotice(`Formulario de Google creado con éxito.`);
    } catch (err: any) {
      setAuthError(`Error al crear formulario API: ${err.message}`);
    } finally {
      setIsCreatingForm(false);
    }
  };

  const loadCalendar = async () => {
    if (!accessToken) return;
    setIsLoadingCalendar(true);
    try {
      const events = await listCalendarEvents(accessToken);
      setCalendarEvents(events);
    } catch (err: any) {
      console.error('Error loading calendar:', err);
    } finally {
      setIsLoadingCalendar(false);
    }
  };

  const handleCreateCalendarEvent = async () => {
    if (!accessToken) return;
    setIsCreatingEvent(true);
    setEventSuccessMessage(null);
    setAuthError(null);
    try {
      const startDate = new Date(eventDate);
      const endDate = new Date(startDate.getTime() + 60 * 60 * 1000); // 1 hour

      await createCalendarEvent(accessToken, {
        summary: eventSummary,
        description: `Evento académico SENA.\nMuro: ${board?.title || 'SENA Wall'}\nCódigo: ${board?.accessCode || 'N/A'}\nOrganizado por: ${currentUser?.name || 'Instructor SENA'}`,
        startIso: startDate.toISOString(),
        endIso: endDate.toISOString(),
      });
      setEventSuccessMessage(`Evento programado con éxito.`);
      loadCalendar();
    } catch (err: any) {
      setAuthError(`Error al programar vía API Calendar: ${err.message}. Usa el botón directo de Google Calendar.`);
    } finally {
      setIsCreatingEvent(false);
    }
  };

  const loadChatSpaces = async () => {
    if (!accessToken) return;
    try {
      const spaces = await listChatSpaces(accessToken);
      setChatSpaces(spaces);
      if (spaces.length > 0 && !selectedSpace) {
        setSelectedSpace(spaces[0].name);
      }
    } catch (err: any) {
      console.warn('Note on Google Chat spaces:', err);
    }
  };

  const handleSendChat = async () => {
    if (!accessToken || !selectedSpace) return;
    setIsSendingChat(true);
    setChatSuccessMessage(null);
    setAuthError(null);
    try {
      await sendChatMessage(accessToken, selectedSpace, chatMessage);
      setChatSuccessMessage('Mensaje enviado exitosamente al espacio de Google Chat');
    } catch (err: any) {
      setAuthError(`Error al enviar vía API Google Chat: ${err.message}`);
    } finally {
      setIsSendingChat(false);
    }
  };

  // Pre-filled Google Calendar Web URL (zero OAuth required)
  const buildGoogleCalendarWebUrl = () => {
    const start = new Date(eventDate || Date.now());
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    const details = `Muro SENA: ${board?.title || 'SENA Wall'}\nCódigo: ${board?.accessCode || 'N/A'}\nOrganiza: ${currentUser?.name || 'Instructor SENA'}`;
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(eventSummary)}&dates=${fmt(start)}/${fmt(end)}&details=${encodeURIComponent(details)}`;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 via-amber-500 to-emerald-500 p-0.5 shadow-xs">
              <div className="w-full h-full bg-white rounded-[10px] flex items-center justify-center">
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
              </div>
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 font-display flex items-center gap-2">
                Google Workspace & SENA Wall
                <span className="px-2 py-0.5 text-[10px] font-bold bg-[#39A900]/10 text-[#39A900] rounded-full">
                  Integración Oficial
                </span>
              </h2>
              <p className="text-xs text-slate-500">
                Drive · Docs · Sheets · Slides · Forms · Calendar · Chat · Picker
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {googleUser ? (
              <div className="flex items-center gap-2 px-3 py-1 bg-emerald-50 border border-emerald-200 rounded-lg text-xs">
                {googleUser.photoURL ? (
                  <img src={googleUser.photoURL} alt="Google Avatar" className="w-5 h-5 rounded-full" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                )}
                <span className="font-medium text-emerald-800 truncate max-w-[140px]">
                  {googleUser.email || googleUser.displayName}
                </span>
                <button
                  onClick={handleSignOutGoogle}
                  className="text-slate-400 hover:text-slate-600 text-[11px] font-bold ml-1"
                  title="Cerrar sesión de Google"
                >
                  Salir
                </button>
              </div>
            ) : (
              <button
                onClick={handleSignInGoogle}
                disabled={isLoadingAuth}
                className="flex items-center gap-2 px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs transition-colors"
              >
                {isLoadingAuth ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                ) : (
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                  </svg>
                )}
                <span>Conectar con Google</span>
              </button>
            )}

            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Global Notice Banner */}
        {actionNotice && (
          <div className="bg-emerald-50 border-b border-emerald-200 px-6 py-2 flex items-center justify-between text-xs text-emerald-800">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              {actionNotice}
            </span>
            <button onClick={() => setActionNotice(null)} className="text-emerald-700 font-bold">
              ×
            </button>
          </div>
        )}

        {authError && (
          <div className="bg-amber-50 border-b border-amber-200 px-6 py-2.5 flex items-center justify-between gap-2 text-xs text-amber-900">
            <span className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{authError}</span>
            </span>
            <button onClick={() => setAuthError(null)} className="text-amber-700 font-bold shrink-0">
              ×
            </button>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 bg-slate-50 px-4 overflow-x-auto">
          <button
            onClick={() => setActiveTab('drive')}
            className={`flex items-center gap-1.5 px-4 py-3 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors ${
              activeTab === 'drive'
                ? 'border-blue-600 text-blue-600 bg-white'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <HardDrive className="w-4 h-4 text-blue-600" />
            Google Drive & Picker
          </button>
          <button
            onClick={() => setActiveTab('docs')}
            className={`flex items-center gap-1.5 px-4 py-3 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors ${
              activeTab === 'docs'
                ? 'border-blue-600 text-blue-600 bg-white'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-4 h-4 text-blue-500" />
            Google Docs
          </button>
          <button
            onClick={() => setActiveTab('sheets')}
            className={`flex items-center gap-1.5 px-4 py-3 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors ${
              activeTab === 'sheets'
                ? 'border-emerald-600 text-emerald-600 bg-white'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Table className="w-4 h-4 text-emerald-600" />
            Google Sheets
          </button>
          <button
            onClick={() => setActiveTab('slides')}
            className={`flex items-center gap-1.5 px-4 py-3 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors ${
              activeTab === 'slides'
                ? 'border-amber-600 text-amber-600 bg-white'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Presentation className="w-4 h-4 text-amber-500" />
            Google Slides
          </button>
          <button
            onClick={() => setActiveTab('forms')}
            className={`flex items-center gap-1.5 px-4 py-3 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors ${
              activeTab === 'forms'
                ? 'border-purple-600 text-purple-600 bg-white'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4 text-purple-600" />
            Google Forms
          </button>
          <button
            onClick={() => setActiveTab('calendar')}
            className={`flex items-center gap-1.5 px-4 py-3 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors ${
              activeTab === 'calendar'
                ? 'border-blue-700 text-blue-700 bg-white'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Calendar className="w-4 h-4 text-blue-600" />
            Google Calendar
          </button>
          <button
            onClick={() => setActiveTab('chat')}
            className={`flex items-center gap-1.5 px-4 py-3 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors ${
              activeTab === 'chat'
                ? 'border-emerald-700 text-emerald-700 bg-white'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <MessageSquare className="w-4 h-4 text-emerald-600" />
            Google Chat
          </button>
        </div>

        {/* Tab Content */}
        <div className="p-6 overflow-y-auto flex-1 bg-white">
          
          {/* TAB 1: Google Drive & Picker */}
          {activeTab === 'drive' && (
            <div className="space-y-6">
              {/* Card 1: Respaldar Muro en Tu Propio Google Drive / Repositorio (SIN BLOQUEO 403) */}
              {board && (
                <div className="p-5 bg-gradient-to-br from-emerald-50/90 via-white to-blue-50/80 border-2 border-emerald-200/80 rounded-2xl shadow-sm space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#39A900] text-white flex items-center justify-center shadow-xs shrink-0">
                        <Cloud className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-extrabold text-slate-900 font-display">
                            Almacenar Muro en tu Propio Google Drive (Sin Bloqueos 403)
                          </h3>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                            Compatible con Cualquier Cuenta
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-1 max-w-2xl leading-relaxed">
                          Descarga al instante el paquete completo del muro (Planilla CSV + Respaldo JSON con todas las evidencias y calificaciones) para guardarlo en tu Google Drive personal o vincular tu carpeta compartida de Drive sin errores de verificación OAuth.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Primary 100%-Working Actions Bar */}
                  <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-200/60">
                    <button
                      type="button"
                      onClick={handleDownloadDrivePackage}
                      className="px-4 py-2.5 bg-[#39A900] hover:bg-[#2c8200] text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-xs transition-colors"
                      title="Descargar planilla CSV y respaldo JSON listos para subir a tu Google Drive personal sin Error 403"
                    >
                      <Download className="w-4 h-4" />
                      <span>Descargar Paquete para Tu Drive (CSV + JSON)</span>
                    </button>

                    <a
                      href={savedDriveFolderUrl || 'https://drive.google.com/drive/my-drive'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-xs transition-colors"
                    >
                      <HardDrive className="w-4 h-4" />
                      <span>{savedDriveFolderUrl ? 'Abrir Carpeta Drive del Muro' : 'Abrir Mi Google Drive'}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>

                    <button
                      type="button"
                      onClick={handleDownloadGitPackage}
                      className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-xs transition-colors"
                      title="Descargar archivo README.md con resumen del muro listo para repositorio Git"
                    >
                      <GitBranch className="w-4 h-4 text-emerald-400" />
                      <span>Exportar README Git</span>
                    </button>

                    {accessToken && (
                      <button
                        type="button"
                        onClick={handleSaveBoardToDrive}
                        disabled={isBackingUpDrive}
                        className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-xs transition-colors"
                      >
                        {isBackingUpDrive ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <FolderSync className="w-4 h-4" />
                        )}
                        <span>Sincronizar vía API</span>
                      </button>
                    )}
                  </div>

                  {/* Backup Result Feedback */}
                  {driveBackupResult && (
                    <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl space-y-2.5 text-xs animate-in fade-in">
                      <div className="flex items-center gap-2 text-emerald-800 font-bold">
                        <FolderCheck className="w-4 h-4 text-emerald-600" />
                        <span>¡Muro almacenado exitosamente en tu Google Drive!</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-slate-700">
                        <div className="p-2.5 bg-white rounded-lg border border-emerald-100 flex flex-col justify-between">
                          <span className="text-[10px] text-slate-400 font-semibold uppercase">Carpeta en tu Drive</span>
                          <span className="font-bold text-slate-800 truncate my-0.5">{driveBackupResult.folderName}</span>
                          <a
                            href={driveBackupResult.folderUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-emerald-700 hover:text-emerald-800 font-bold flex items-center gap-1 mt-1 text-[11px]"
                          >
                            Abrir Carpeta <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                        <div className="p-2.5 bg-white rounded-lg border border-emerald-100 flex flex-col justify-between">
                          <span className="text-[10px] text-slate-400 font-semibold uppercase">Copia de Seguridad</span>
                          <span className="font-bold text-slate-800 truncate my-0.5">{driveBackupResult.backupFileName}</span>
                          <a
                            href={driveBackupResult.backupFileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:text-blue-700 font-bold flex items-center gap-1 mt-1 text-[11px]"
                          >
                            Ver Archivo JSON <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                        {driveBackupResult.sheetUrl && (
                          <div className="p-2.5 bg-white rounded-lg border border-emerald-100 flex flex-col justify-between">
                            <span className="text-[10px] text-slate-400 font-semibold uppercase">Planilla de Notas</span>
                            <span className="font-bold text-slate-800 truncate my-0.5">Google Sheets</span>
                            <a
                              href={driveBackupResult.sheetUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-emerald-700 hover:text-emerald-800 font-bold flex items-center gap-1 mt-1 text-[11px]"
                            >
                              Abrir Planilla <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Card 2: Adjuntar Archivo o Carpeta de Google Drive por Enlace Directo */}
              <form
                onSubmit={handleSaveManualDriveLink}
                className="p-5 bg-blue-50/70 border border-blue-200 rounded-2xl space-y-3"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <HardDrive className="w-4 h-4 text-blue-600" />
                      Adjuntar Archivo o Carpeta de Google Drive al Muro
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Pega el enlace compartido de cualquier archivo, documento o carpeta de tu Google Drive. Funciona para todos los usuarios sin restricciones OAuth.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    placeholder="Nombre del recurso (ej. Carpeta Evidencias)"
                    value={manualDriveTitle}
                    onChange={(e) => setManualDriveTitle(e.target.value)}
                    className="px-3 py-2 border border-blue-200 rounded-xl text-xs bg-white text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                  <input
                    type="url"
                    required
                    placeholder="https://drive.google.com/file/d/... o /folders/..."
                    value={manualDriveUrl}
                    onChange={(e) => setManualDriveUrl(e.target.value)}
                    className="sm:col-span-2 px-3 py-2 border border-blue-200 rounded-xl text-xs bg-white text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <button
                    type="submit"
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-xs transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{onAttachFileToBoard ? 'Publicar Recurso de Drive en el Muro' : 'Guardar Enlace de Drive'}</span>
                  </button>

                  {accessToken ? (
                    <button
                      type="button"
                      onClick={handleOpenPicker}
                      className="text-xs font-semibold text-blue-700 hover:underline flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Abrir Google Picker API</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleSignInGoogle}
                      className="text-[11px] font-semibold text-slate-500 hover:text-blue-700 hover:underline"
                    >
                      Conectar OAuth API (solo testers autorizados)
                    </button>
                  )}
                </div>
              </form>

              {/* Optional API Drive List when authenticated as tester */}
              {accessToken && (
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                      Archivos Recientes en Google Drive (API OAuth)
                    </h4>
                    <button
                      type="button"
                      onClick={loadDriveFiles}
                      className="text-xs font-semibold text-blue-600 hover:underline"
                    >
                      Actualizar lista
                    </button>
                  </div>

                  {isLoadingDrive ? (
                    <div className="p-8 text-center">
                      <Loader2 className="w-6 h-6 animate-spin text-blue-600 mx-auto mb-2" />
                      <p className="text-xs text-slate-500">Cargando archivos de Google Drive...</p>
                    </div>
                  ) : driveFiles.length === 0 ? (
                    <p className="text-xs text-slate-500 italic">No se encontraron archivos recientes en Drive.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                      {driveFiles.map((file) => (
                        <div
                          key={file.id}
                          className="p-3 border border-slate-200 rounded-xl hover:border-blue-300 hover:shadow-2xs transition-all flex flex-col justify-between group"
                        >
                          <div className="flex items-start gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center shrink-0">
                              {file.iconLink ? (
                                <img src={file.iconLink} alt="" className="w-4 h-4" />
                              ) : (
                                <FileText className="w-4 h-4 text-blue-600" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold text-slate-900 truncate" title={file.name}>
                                {file.name}
                              </p>
                              <p className="text-[10px] text-slate-400 truncate">{file.mimeType.split('/').pop()}</p>
                            </div>
                          </div>

                          <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                            {file.webViewLink && (
                              <a
                                href={file.webViewLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-blue-600 hover:underline flex items-center gap-1"
                              >
                                Abrir <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                            {onAttachFileToBoard && (
                              <button
                                type="button"
                                onClick={() => {
                                  onAttachFileToBoard({
                                    name: file.name,
                                    url: file.webViewLink || `https://drive.google.com/file/d/${file.id}/view`,
                                    mimeType: file.mimeType,
                                  });
                                  setActionNotice(`"${file.name}" adjuntado al muro.`);
                                }}
                                className="text-emerald-700 font-bold hover:underline"
                              >
                                + Adjuntar
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Google Docs */}
          {activeTab === 'docs' && (
            <div className="space-y-5 max-w-2xl">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-blue-600" />
                  Crear Guía o Documento de Aprendizaje en Google Docs
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Crea directamente un documento en Google Docs o descarga la guía técnica con la estructura del muro actual.
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Título del Documento
                  </label>
                  <input
                    type="text"
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                    className="w-full text-xs text-slate-900 bg-white font-medium placeholder:text-slate-500 px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    placeholder="Ej. Guía ADSO 2721450 - Sprint 1"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Encabezado / Contenido Inicial
                  </label>
                  <textarea
                    rows={5}
                    value={docContent}
                    onChange={(e) => setDocContent(e.target.value)}
                    className="w-full text-xs text-slate-900 bg-white font-mono placeholder:text-slate-500 px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <a
                    href="https://docs.new"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      navigator.clipboard?.writeText(`${docTitle}\n\n${docContent}`).catch(() => {});
                      setActionNotice('Contenido copiado al portapapeles y abriendo nuevo documento en Google Docs.');
                    }}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow-xs transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Crear en Google Docs (Sin Error 403)</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>

                  {accessToken && (
                    <button
                      type="button"
                      onClick={handleCreateDoc}
                      disabled={isCreatingDoc}
                      className="px-4 py-2 bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow-xs transition-colors"
                    >
                      {isCreatingDoc ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                      <span>Generar vía API OAuth</span>
                    </button>
                  )}
                </div>

                {createdDocUrl && (
                  <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-xl flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-blue-900">Documento creado en Google Docs</p>
                      <p className="text-[11px] text-blue-700 truncate max-w-md">{createdDocUrl}</p>
                    </div>
                    <a
                      href={createdDocUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 hover:bg-blue-700"
                    >
                      Abrir Google Doc <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: Google Sheets */}
          {activeTab === 'sheets' && (
            <div className="space-y-5 max-w-2xl">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Table className="w-4 h-4 text-emerald-600" />
                  Exportar Muro y Calificaciones a Google Sheets
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Descarga la planilla CSV compatible 100% con Google Sheets (incluye todas las evidencias, juicios Aprobado / No Aprobado y notas 0-100) o abre una hoja nueva al instante.
                </p>
              </div>

              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <p className="text-xs font-bold text-slate-800">Resumen de Exportación:</p>
                <div className="grid grid-cols-2 gap-2 text-xs text-slate-600">
                  <div>Muro: <span className="font-semibold text-slate-900">{board?.title || 'Todos'}</span></div>
                  <div>Total Evidencias: <span className="font-semibold text-slate-900">{posts.length}</span></div>
                  <div>Ficha / Asignatura: <span className="font-semibold text-slate-900">{board?.subject || 'SENA'}</span></div>
                  <div>Columnas incluidas: <span className="font-semibold text-slate-900">13 campos SENA</span></div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleDownloadDrivePackage}
                  className="px-4 py-2 bg-[#39A900] hover:bg-[#2c8200] text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow-xs transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>Descargar Planilla CSV para Google Sheets</span>
                </button>

                <a
                  href="https://sheets.new"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold rounded-xl flex items-center gap-2 transition-colors"
                >
                  <Table className="w-4 h-4" />
                  <span>Abrir Nueva Hoja en Sheets</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>

                {accessToken && (
                  <button
                    type="button"
                    onClick={handleExportSheet}
                    disabled={isExportingSheet}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow-xs transition-colors"
                  >
                    {isExportingSheet ? <Loader2 className="w-4 h-4 animate-spin" /> : <Table className="w-4 h-4" />}
                    <span>Exportar vía API OAuth</span>
                  </button>
                )}
              </div>

              {createdSheetUrl && (
                <div className="mt-4 p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-emerald-900">Hoja de cálculo generada</p>
                    <p className="text-[11px] text-emerald-700 truncate max-w-md">{createdSheetUrl}</p>
                  </div>
                  <a
                    href={createdSheetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 hover:bg-emerald-700"
                  >
                    Abrir Google Sheet <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: Google Slides */}
          {activeTab === 'slides' && (
            <div className="space-y-5 max-w-2xl">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Presentation className="w-4 h-4 text-amber-500" />
                  Presentación de Evidencias en Google Slides
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Crea una presentación en Google Slides para sustentaciones de proyecto formativo sin bloqueos OAuth.
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Título de la Presentación
                  </label>
                  <input
                    type="text"
                    value={slidesTitle}
                    onChange={(e) => setSlidesTitle(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-amber-500 focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href="https://slides.new"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      navigator.clipboard?.writeText(slidesTitle).catch(() => {});
                      setActionNotice('Título copiado al portapapeles y abriendo Google Slides.');
                    }}
                    className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow-xs transition-colors"
                  >
                    <Presentation className="w-4 h-4" />
                    <span>Crear en Google Slides</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>

                  {accessToken && (
                    <button
                      type="button"
                      onClick={handleCreateSlides}
                      disabled={isCreatingSlides}
                      className="px-4 py-2 bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow-xs transition-colors"
                    >
                      {isCreatingSlides ? <Loader2 className="w-4 h-4 animate-spin" /> : <Presentation className="w-4 h-4" />}
                      <span>Generar vía API OAuth</span>
                    </button>
                  )}
                </div>

                {createdSlidesUrl && (
                  <div className="mt-4 p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-amber-900">Presentación creada con éxito</p>
                      <p className="text-[11px] text-amber-700 truncate max-w-md">{createdSlidesUrl}</p>
                    </div>
                    <a
                      href={createdSlidesUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 bg-amber-600 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 hover:bg-amber-700"
                    >
                      Abrir Presentación <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: Google Forms */}
          {activeTab === 'forms' && (
            <div className="space-y-5 max-w-2xl">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-purple-600" />
                  Crear Formulario de Rúbrica o Evaluación en Google Forms
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Abre un formulario nuevo de Google Forms vinculado para autoevaluación, coevaluación o sondeo de satisfacción SENA.
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Título del Formulario
                  </label>
                  <input
                    type="text"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-purple-500 focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href="https://forms.new"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      navigator.clipboard?.writeText(formTitle).catch(() => {});
                      setActionNotice('Título copiado al portapapeles y abriendo Google Forms.');
                    }}
                    className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow-xs transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Crear en Google Forms</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>

                  {accessToken && (
                    <button
                      type="button"
                      onClick={handleCreateForm}
                      disabled={isCreatingForm}
                      className="px-4 py-2 bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow-xs transition-colors"
                    >
                      {isCreatingForm ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                      <span>Generar vía API OAuth</span>
                    </button>
                  )}
                </div>

                {createdFormUrls && (
                  <div className="mt-4 p-4 bg-purple-50 border border-purple-200 rounded-xl space-y-3">
                    <p className="text-xs font-bold text-purple-900">Formulario listo para responder y editar:</p>
                    <div className="flex flex-wrap gap-2">
                      <a
                        href={createdFormUrls.responderUri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 bg-purple-600 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 hover:bg-purple-700"
                      >
                        Enlace para Aprendices <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      <a
                        href={createdFormUrls.editUri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 bg-white border border-purple-300 text-purple-800 rounded-lg text-xs font-bold flex items-center gap-1.5 hover:bg-purple-50"
                      >
                        Editar Preguntas en Forms <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 6: Google Calendar */}
          {activeTab === 'calendar' && (
            <div className="space-y-6">
              <div className="p-4 bg-blue-50/60 border border-blue-100 rounded-xl space-y-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-blue-600" />
                  Sincronizar Entrega o Sesión en Google Calendar
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Asunto del Evento
                    </label>
                    <input
                      type="text"
                      value={eventSummary}
                      onChange={(e) => setEventSummary(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Fecha y Hora
                    </label>
                    <input
                      type="datetime-local"
                      value={eventDate}
                      onChange={(e) => setEventDate(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href={buildGoogleCalendarWebUrl()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow-xs transition-colors"
                  >
                    <Calendar className="w-4 h-4" />
                    <span>Agendar en Google Calendar (Sin Error 403)</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>

                  {accessToken && (
                    <button
                      type="button"
                      onClick={handleCreateCalendarEvent}
                      disabled={isCreatingEvent}
                      className="px-4 py-2 bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow-xs transition-colors"
                    >
                      {isCreatingEvent ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                      <span>Agendar vía API OAuth</span>
                    </button>
                  )}
                </div>

                {eventSuccessMessage && (
                  <p className="text-xs text-emerald-700 font-bold flex items-center gap-1.5 mt-2">
                    <CheckCircle2 className="w-4 h-4" /> {eventSuccessMessage}
                  </p>
                )}
              </div>

              {accessToken && (
                <div>
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Próximos Eventos en tu Google Calendar
                  </h4>
                  {isLoadingCalendar ? (
                    <div className="p-4 text-center">
                      <Loader2 className="w-5 h-5 animate-spin text-blue-600 mx-auto" />
                    </div>
                  ) : calendarEvents.length === 0 ? (
                    <p className="text-xs text-slate-500 italic">No hay eventos próximos registrados.</p>
                  ) : (
                    <div className="space-y-2">
                      {calendarEvents.map((ev) => (
                        <div
                          key={ev.id}
                          className="p-3 border border-slate-200 rounded-xl flex items-center justify-between hover:bg-slate-50 transition-colors"
                        >
                          <div>
                            <p className="text-xs font-bold text-slate-900">{ev.summary}</p>
                            <p className="text-[11px] text-slate-500">
                              {ev.start?.dateTime ? new Date(ev.start.dateTime).toLocaleString() : 'Todo el día'}
                            </p>
                          </div>
                          {ev.htmlLink && (
                            <a
                              href={ev.htmlLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs text-blue-600 hover:underline flex items-center gap-1"
                            >
                              Ver en Calendar <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 7: Google Chat */}
          {activeTab === 'chat' && (
            <div className="space-y-5 max-w-2xl">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-emerald-600" />
                  Compartir Anuncio del Muro en Google Chat
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Copia el anuncio oficial con el código de acceso del muro o ábrelo directamente en Google Chat para tu grupo o ficha SENA.
                </p>
              </div>

              <div className="space-y-3">
                {chatSpaces.length > 0 && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Espacio de Google Chat
                    </label>
                    <select
                      value={selectedSpace}
                      onChange={(e) => setSelectedSpace(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    >
                      {chatSpaces.map((s) => (
                        <option key={s.name} value={s.name}>
                          {s.displayName}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Mensaje para Google Chat
                  </label>
                  <textarea
                    rows={4}
                    value={chatMessage}
                    onChange={(e) => setChatMessage(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href="https://chat.google.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      navigator.clipboard?.writeText(chatMessage).catch(() => {});
                      setActionNotice('Mensaje copiado al portapapeles y abriendo Google Chat.');
                    }}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow-xs transition-colors"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>Copiar y Abrir Google Chat</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>

                  {accessToken && selectedSpace && (
                    <button
                      type="button"
                      onClick={handleSendChat}
                      disabled={isSendingChat}
                      className="px-4 py-2 bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow-xs transition-colors"
                    >
                      {isSendingChat ? <Loader2 className="w-4 h-4 animate-spin" /> : <Share2 className="w-4 h-4" />}
                      <span>Enviar vía API OAuth</span>
                    </button>
                  )}
                </div>

                {chatSuccessMessage && (
                  <p className="text-xs text-emerald-700 font-bold flex items-center gap-1.5 mt-2">
                    <CheckCircle2 className="w-4 h-4" /> {chatSuccessMessage}
                  </p>
                )}
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
          <p className="text-[11px] text-slate-500">
            {googleUser ? `Autenticado como ${googleUser.email}` : 'Google Workspace habilitado mediante OAuth 2.0 y Firebase Auth'}
          </p>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold rounded-lg transition-colors"
          >
            Cerrar
          </button>
        </div>

      </div>
    </div>
  );
};
