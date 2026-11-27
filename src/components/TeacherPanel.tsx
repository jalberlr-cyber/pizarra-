import React, { useState, useEffect } from 'react';
import { Board, Post, User, LearningMaterial } from '../types/index.ts';
import { api } from '../services/api.ts';
import { UploadMaterialModal } from './UploadMaterialModal.tsx';
import { RubricGeneratorModal } from './RubricGeneratorModal.tsx';
import {
  Award,
  CheckCircle2,
  Clock,
  Download,
  Filter,
  Search,
  FileText,
  ExternalLink,
  ChevronRight,
  BookOpen,
  Video,
  Snowflake,
  Flame,
  Plus,
  Play,
  Trash2,
  Copy,
  Check,
  Palette,
  Layers,
  Lock,
  Unlock,
  AlertCircle,
  Sparkles
} from 'lucide-react';

interface TeacherPanelProps {
  boards: Board[];
  posts: Post[];
  currentUser: User | null;
  onOpenBoard: (boardId: string) => void;
  onGradePost: (post: Post) => void;
  onViewDocument: (post: Post) => void;
  onUpdateBoard?: (boardId: string, updates: Partial<Board>) => void;
}

export const TeacherPanel: React.FC<TeacherPanelProps> = ({
  boards,
  posts,
  currentUser,
  onOpenBoard,
  onGradePost,
  onViewDocument,
  onUpdateBoard
}) => {
  // Navigation Tabs: 'grades' | 'materials' | 'boards-management'
  const [activeTab, setActiveTab] = useState<'grades' | 'materials' | 'boards-management'>('materials');

  // Grades Tab State
  const [selectedBoardId, setSelectedBoardId] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pendiente' | 'entregada' | 'revisada'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Materials Tab State
  const [materials, setMaterials] = useState<LearningMaterial[]>([]);
  const [materialFilterType, setMaterialFilterType] = useState<'all' | 'guia' | 'video' | 'material'>('all');
  const [materialBoardFilter, setMaterialBoardFilter] = useState<string>('all');
  const [materialSearch, setMaterialSearch] = useState('');
  const [isUploadMaterialOpen, setIsUploadMaterialOpen] = useState(false);
  const [isRubricModalOpen, setIsRubricModalOpen] = useState(false);
  const [playingVideo, setPlayingVideo] = useState<LearningMaterial | null>(null);
  const [deletingMaterialId, setDeletingMaterialId] = useState<string | null>(null);

  // Board Management State
  const [copiedBoardId, setCopiedBoardId] = useState<string | null>(null);
  const [freezingBoardId, setFreezingBoardId] = useState<string | null>(null);
  const [freezeMessageInput, setFreezeMessageInput] = useState('');

  // Load materials on mount
  useEffect(() => {
    loadMaterials();
  }, []);

  const loadMaterials = async () => {
    try {
      const data = await api.getMaterials();
      setMaterials(data);
    } catch (err) {
      console.error('Error al cargar materiales:', err);
    }
  };

  const handleSaveMaterial = async (data: Partial<LearningMaterial>) => {
    const targetBoard = data.boardId ? boards.find(b => b.id === data.boardId) : undefined;
    const authorName = data.authorName || currentUser?.name || targetBoard?.creatorName || 'Instructor SENA';
    const authorId = data.authorId || currentUser?.id || targetBoard?.creatorId || 'user-docente-1';
    const authorRole = data.authorRole || currentUser?.role || 'docente';
    await api.createMaterial({
      ...data,
      authorName,
      authorId,
      authorRole
    });
    await loadMaterials();
  };

  const handleDeleteMaterial = async (id: string) => {
    try {
      await api.deleteMaterial(id);
      await loadMaterials();
    } catch (e) {
      console.error('Error al eliminar material:', e);
    }
  };

  // Toggle Freeze Board
  const handleToggleFreezeBoard = async (board: Board) => {
    try {
      const nextFrozen = !board.isFrozen;
      const updated = await api.toggleFreezeBoard(
        board.id,
        nextFrozen,
        nextFrozen ? (freezeMessageInput.trim() || 'El instructor ha cerrado la recepción de evidencias de aprendizaje.') : undefined
      );
      if (onUpdateBoard) {
        onUpdateBoard(board.id, updated);
      }
      setFreezingBoardId(null);
      setFreezeMessageInput('');
    } catch (err) {
      console.error('Error al cambiar congelación:', err);
    }
  };

  const handleCopyCode = (board: Board) => {
    navigator.clipboard.writeText(board.accessCode);
    setCopiedBoardId(board.id);
    setTimeout(() => setCopiedBoardId(null), 2000);
  };

  const isAdmin = currentUser?.role === 'admin' || currentUser?.userType === 'admin';
  
  // Exclusively show the instructor's own boards (unless admin)
  const visibleBoards = React.useMemo(() => {
    if (isAdmin) return boards;
    const normalizedUserName = (currentUser?.name || '').toLowerCase().trim();
    return boards.filter((b) => {
      if (b.creatorId === currentUser?.id) return true;
      const normalizedCreator = (b.creatorName || '').replace(/^Por\s+/i, '').toLowerCase().trim();
      return !!normalizedUserName && normalizedCreator === normalizedUserName;
    });
  }, [boards, currentUser, isAdmin]);

  const visibleBoardIds = React.useMemo(() => new Set(visibleBoards.map((b) => b.id)), [visibleBoards]);

  // Filtered Posts for Grades Tab (only from the instructor's visible boards)
  const filteredPosts = posts.filter((p) => {
    if (!visibleBoardIds.has(p.boardId)) return false;
    if (selectedBoardId !== 'all' && p.boardId !== selectedBoardId) return false;
    if (statusFilter !== 'all' && p.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = p.title.toLowerCase().includes(q);
      const matchAuthor = p.authorName.toLowerCase().includes(q);
      const matchTag = p.tags?.some((t) => t.toLowerCase().includes(q));
      if (!matchTitle && !matchAuthor && !matchTag) return false;
    }
    return true;
  });

  // Filtered Materials for Materials Tab
  const filteredMaterials = materials.filter((m) => {
    if (materialFilterType !== 'all' && m.type !== materialFilterType) return false;
    if (materialBoardFilter !== 'all' && m.boardId && m.boardId !== materialBoardFilter) return false;
    if (materialSearch.trim()) {
      const q = materialSearch.toLowerCase();
      const matchTitle = m.title.toLowerCase().includes(q);
      const matchDesc = m.description.toLowerCase().includes(q);
      const matchComp = m.competencia?.toLowerCase().includes(q);
      if (!matchTitle && !matchDesc && !matchComp) return false;
    }
    return true;
  });

  const scopedPosts = posts.filter(
    (p) => visibleBoardIds.has(p.boardId) && (selectedBoardId === 'all' || p.boardId === selectedBoardId)
  );
  const totalPosts = scopedPosts.length;
  const pendingPosts = scopedPosts.filter((p) => p.status === 'pendiente' || p.status === 'entregada').length;
  const gradedPosts = scopedPosts.filter((p) => p.status === 'revisada' && p.grade).length;
  
  const averageGrade =
    gradedPosts > 0
      ? (
          scopedPosts
            .filter((p) => p.grade)
            .reduce((sum, p) => sum + (p.grade?.score || 0), 0) / gradedPosts
        ).toFixed(1)
      : 'N/A';

  const handleExportAllCSV = () => {
    const headers = [
      'ID Evidencia',
      'Muro SENA',
      'Aprendiz',
      'Rol',
      'Título',
      'Categoría / Etiquetas',
      'Tipo de Evidencia',
      'Likes (❤️)',
      'Estado',
      'Calificación',
      'Puntaje Máximo',
      'Retroalimentación del Instructor',
      'Fecha'
    ];

    const rows = filteredPosts.map((p) => {
      const board = boards.find((b) => b.id === p.boardId);
      return [
        `"${p.id}"`,
        `"${board?.title.replace(/"/g, '""') || ''}"`,
        `"${p.authorName.replace(/"/g, '""')}"`,
        `"${p.authorRole === 'estudiante' ? 'Aprendiz' : 'Instructor'}"`,
        `"${p.title.replace(/"/g, '""')}"`,
        `"${(p.tags || []).join('; ').replace(/"/g, '""')}"`,
        `"${p.evidenceType}"`,
        p.likes?.length || 0,
        `"${p.status}"`,
        p.grade ? p.grade.score : 'Sin calificar',
        p.grade ? p.grade.maxScore : '-',
        p.grade ? `"${p.grade.feedback.replace(/"/g, '""')}"` : '""',
        `"${p.createdAt}"`
      ];
    });

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `calificaciones_sena_wall_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getYouTubeEmbedUrl = (url?: string) => {
    if (!url) return null;
    const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
    return match ? `https://www.youtube.com/embed/${match[1]}?autoplay=1` : null;
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      
      {/* Teacher Profile Header */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <img
            src={currentUser?.avatar || 'https://api.dicebear.com/7.x/avataaars/svg?seed=Teacher'}
            alt={currentUser?.name}
            className="w-16 h-16 rounded-2xl bg-emerald-50 object-cover ring-2 ring-[#39A900]/40 p-1 shrink-0"
            referrerPolicy="no-referrer"
          />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-bold text-[#39A900] bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                Instructor SENA
              </span>
              <span className="text-xs text-slate-400">·</span>
              <span className="text-xs text-slate-500 font-medium">Centro de Formación y Tecnologías</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 font-display mt-0.5">
              {currentUser?.name || 'Instructor SENA'}
            </h1>
            <p className="text-xs text-slate-500">
              {currentUser?.email} · Gestión pedagógica de evidencias, material didáctico y control de muros.
            </p>
          </div>
        </div>

        {/* Global Quick Action */}
        <div className="flex items-center gap-2.5 self-stretch sm:self-auto flex-wrap">
          <button
            onClick={() => setIsRubricModalOpen(true)}
            className="px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-emerald-600 to-teal-700 hover:opacity-95 rounded-xl transition-all shadow-md flex items-center gap-1.5 justify-center"
            title="Generar Rúbrica Pedagógica con Gemini IA"
          >
            <Sparkles className="w-4 h-4 text-yellow-300 animate-pulse" />
            <span>Generar Rúbrica con IA</span>
          </button>

          <button
            onClick={() => setIsUploadMaterialOpen(true)}
            className="px-4 py-2 text-xs font-bold text-white bg-[#39A900] hover:bg-[#2c8200] rounded-xl transition-all shadow-xs flex items-center gap-1.5 justify-center flex-1 sm:flex-initial"
          >
            <Plus className="w-4 h-4" />
            <span>Subir Material / Guía</span>
          </button>
        </div>
      </div>

      {/* Main Teacher Navigation Segmented Tabs */}
      <div className="flex items-center gap-2 p-1.5 bg-slate-100 rounded-xl max-w-2xl">
        <button
          onClick={() => setActiveTab('materials')}
          className={`flex-1 py-2 px-3 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-2 ${
            activeTab === 'materials'
              ? 'bg-white text-[#39A900] shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <BookOpen className="w-4 h-4 text-[#39A900]" />
          <span>Materiales & Guías ({materials.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('grades')}
          className={`flex-1 py-2 px-3 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-2 ${
            activeTab === 'grades'
              ? 'bg-white text-[#00324D] shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Award className="w-4 h-4 text-[#00324D]" />
          <span>Evidencias & Calificaciones</span>
        </button>

        <button
          onClick={() => setActiveTab('boards-management')}
          className={`flex-1 py-2 px-3 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-2 ${
            activeTab === 'boards-management'
              ? 'bg-white text-sky-800 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Snowflake className="w-4 h-4 text-sky-600" />
          <span>Congelar & Gestionar Muros</span>
        </button>
      </div>

      {/* ============================================================ */}
      {/* TAB 1: MATERIALES DE FORMACIÓN, VIDEOS Y GUÍAS (REQUESTED)  */}
      {/* ============================================================ */}
      {activeTab === 'materials' && (
        <div className="space-y-6">
          
          {/* Top Actions & Filters */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 font-display flex items-center gap-2">
                <span>Repositorio Pedagógico del Instructor</span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-[#39A900]">
                  Oficial SENA
                </span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Publica guías de aprendizaje en PDF, enlaces a videos (YouTube) y documentos técnicos accesibles para tus aprendices.
              </p>
            </div>

            <button
              onClick={() => setIsUploadMaterialOpen(true)}
              className="px-4 py-2 text-xs font-bold text-white bg-[#39A900] hover:bg-[#2c8200] rounded-lg transition-colors flex items-center gap-1.5 shadow-xs shrink-0 self-start sm:self-auto"
            >
              <Plus className="w-4 h-4" />
              <span>+ Nuevo Material o Guía</span>
            </button>
          </div>

          {/* Video Player Modal if a video is active */}
          {playingVideo && (
            <div className="p-4 bg-slate-950 rounded-2xl shadow-xl text-white border border-slate-800">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="text-rose-500 font-bold text-xs uppercase tracking-wider flex items-center gap-1">
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Reproduciendo Video
                  </span>
                  <span className="text-xs font-medium text-slate-200 truncate max-w-lg">
                    {playingVideo.title}
                  </span>
                </div>
                <button
                  onClick={() => setPlayingVideo(null)}
                  className="text-xs text-slate-400 hover:text-white bg-slate-800 px-2 py-1 rounded"
                >
                  Cerrar Reproductor ✕
                </button>
              </div>
              {getYouTubeEmbedUrl(playingVideo.url) ? (
                <div className="aspect-video w-full max-h-96 rounded-xl overflow-hidden bg-black">
                  <iframe
                    src={getYouTubeEmbedUrl(playingVideo.url)!}
                    title={playingVideo.title}
                    className="w-full h-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              ) : (
                <div className="p-8 text-center bg-slate-900 rounded-xl">
                  <p className="text-xs text-slate-300 mb-3">Enlace multimedia externo:</p>
                  <a
                    href={playingVideo.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-[#39A900] text-white rounded-lg text-xs font-bold hover:bg-[#2c8200]"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Abrir Video en nueva pestaña</span>
                  </a>
                </div>
              )}
            </div>
          )}

          {/* Filters Bar */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row gap-3 items-center justify-between">
            {/* Search */}
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Buscar por guía, video o competencia..."
                value={materialSearch}
                onChange={(e) => setMaterialSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 border border-slate-300 rounded-lg text-xs text-slate-900 bg-white font-medium placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-[#39A900]"
              />
            </div>

            {/* Filters */}
            <div className="flex items-center gap-2 w-full md:w-auto flex-wrap sm:flex-nowrap">
              <select
                value={materialBoardFilter}
                onChange={(e) => setMaterialBoardFilter(e.target.value)}
                className="text-xs text-slate-900 font-semibold border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white focus:outline-none focus:ring-1 focus:ring-[#39A900] shadow-xs"
              >
                <option value="all">Todos los Muros ({boards.length})</option>
                {boards.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title}
                  </option>
                ))}
              </select>

              {/* Segmented Type Control */}
              <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg text-xs">
                <button
                  onClick={() => setMaterialFilterType('all')}
                  className={`px-2.5 py-1 rounded-md transition-colors ${
                    materialFilterType === 'all'
                      ? 'bg-white text-slate-900 shadow-xs font-bold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Todos
                </button>
                <button
                  onClick={() => setMaterialFilterType('guia')}
                  className={`px-2.5 py-1 rounded-md transition-colors ${
                    materialFilterType === 'guia'
                      ? 'bg-white text-[#39A900] shadow-xs font-bold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Guías (📄)
                </button>
                <button
                  onClick={() => setMaterialFilterType('video')}
                  className={`px-2.5 py-1 rounded-md transition-colors ${
                    materialFilterType === 'video'
                      ? 'bg-white text-rose-700 shadow-xs font-bold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Videos (🎥)
                </button>
                <button
                  onClick={() => setMaterialFilterType('material')}
                  className={`px-2.5 py-1 rounded-md transition-colors ${
                    materialFilterType === 'material'
                      ? 'bg-white text-[#00324D] shadow-xs font-bold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Material (📚)
                </button>
              </div>
            </div>
          </div>

          {/* Material Cards Grid */}
          {filteredMaterials.length === 0 ? (
            <div className="bg-white rounded-2xl border-2 border-dashed border-slate-200 p-12 text-center">
              <BookOpen className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h3 className="text-base font-bold text-slate-800 font-display">
                No se encontraron materiales con los filtros aplicados
              </h3>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                Haz clic en "+ Subir Material / Guía" para agregar guías de aprendizaje en PDF, videos de YouTube o manuales de formación.
              </p>
              <button
                onClick={() => setIsUploadMaterialOpen(true)}
                className="mt-4 px-4 py-2 text-xs font-bold text-white bg-[#39A900] hover:bg-[#2c8200] rounded-lg transition-colors inline-flex items-center gap-1.5 shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>Subir Primer Material</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredMaterials.map((item) => {
                const isGuia = item.type === 'guia';
                const isVid = item.type === 'video';
                const boardInfo = boards.find((b) => b.id === item.boardId);

                return (
                  <div
                    key={item.id}
                    className="bg-white rounded-2xl border border-slate-200/90 shadow-xs hover:shadow-md transition-all p-5 flex flex-col justify-between"
                  >
                    <div>
                      {/* Top Pill / Badge */}
                      <div className="flex items-center justify-between gap-2 mb-2.5">
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                            isGuia
                              ? 'bg-emerald-50 text-[#2c8200] border border-emerald-200'
                              : isVid
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : 'bg-sky-50 text-[#00324D] border border-sky-200'
                          }`}
                        >
                          {isGuia ? (
                            <>
                              <FileText className="w-3 h-3 text-[#39A900]" />
                              <span>Guía de Aprendizaje</span>
                            </>
                          ) : isVid ? (
                            <>
                              <Video className="w-3 h-3 text-rose-600" />
                              <span>Video / Enlace</span>
                            </>
                          ) : (
                            <>
                              <BookOpen className="w-3 h-3 text-[#00324D]" />
                              <span>Material de Formación</span>
                            </>
                          )}
                        </span>

                        {item.duration && (
                          <span className="text-[11px] text-slate-500 font-medium flex items-center gap-1">
                            <Clock className="w-3 h-3 text-slate-400" />
                            <span>{item.duration}</span>
                          </span>
                        )}
                      </div>

                      {/* Title */}
                      <h3 className="text-sm font-bold text-slate-900 leading-snug mb-1.5 font-display">
                        {item.title}
                      </h3>

                      {/* Description */}
                      <p className="text-xs text-slate-600 leading-relaxed line-clamp-3 mb-3">
                        {item.description}
                      </p>

                      {/* Associated Board */}
                      <div className="mb-2 text-[11px] text-slate-500 flex items-center gap-1.5 bg-slate-50 px-2.5 py-1 rounded-md border border-slate-100">
                        <span className="font-semibold text-slate-700">Muro:</span>
                        <span className="truncate text-slate-600">
                          {boardInfo ? boardInfo.title : 'Repositorio General SENA'}
                        </span>
                      </div>

                      {/* Competence & Ficha */}
                      {item.competencia && (
                        <div className="text-[11px] text-slate-500 flex items-start gap-1 bg-emerald-50/50 p-2 rounded-lg border border-emerald-100/60 mb-3">
                          <Award className="w-3.5 h-3.5 text-[#39A900] shrink-0 mt-0.5" />
                          <span className="line-clamp-2">
                            <strong className="text-slate-700">Competencia:</strong> {item.competencia}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Footer Actions */}
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 mt-2">
                      <span className="text-[10px] text-slate-400">
                        {item.fileSize || 'Recurso didáctico'}
                      </span>

                      <div className="flex items-center gap-1.5 flex-wrap justify-end">
                        {isVid ? (
                          <>
                            {getYouTubeEmbedUrl(item.url) && (
                              <button
                                onClick={() => setPlayingVideo(item)}
                                className="px-3 py-1.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors flex items-center gap-1 shadow-xs"
                              >
                                <Play className="w-3.5 h-3.5 fill-current" />
                                <span>Reproducir</span>
                              </button>
                            )}
                            {item.url && (
                              <a
                                href={item.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors flex items-center gap-1"
                                title="Abrir enlace externo"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                                <span>Abrir Enlace</span>
                              </a>
                            )}
                          </>
                        ) : item.url ? (
                          item.url.startsWith('data:') ? (
                            <a
                              href={item.url}
                              download={item.fileName || 'guia_aprendizaje.pdf'}
                              className="px-3 py-1.5 text-xs font-bold text-white bg-[#39A900] hover:bg-[#2c8200] rounded-lg transition-colors flex items-center gap-1 shadow-xs"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Descargar</span>
                            </a>
                          ) : (
                            <a
                              href={item.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3 py-1.5 text-xs font-bold text-white bg-[#39A900] hover:bg-[#2c8200] rounded-lg transition-colors flex items-center gap-1 shadow-xs"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>Abrir Documento / Enlace</span>
                            </a>
                          )
                        ) : null}

                        {deletingMaterialId === item.id ? (
                          <div className="flex items-center gap-1 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-lg animate-in fade-in duration-150">
                            <span className="text-[10px] font-bold text-rose-700">¿Eliminar?</span>
                            <button
                              type="button"
                              onClick={() => {
                                handleDeleteMaterial(item.id);
                                setDeletingMaterialId(null);
                              }}
                              className="px-1.5 py-0.5 bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold rounded shadow-2xs transition-colors"
                            >
                              Sí
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingMaterialId(null)}
                              className="px-1.5 py-0.5 bg-slate-200 hover:bg-slate-300 text-slate-700 text-[10px] font-semibold rounded transition-colors"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setDeletingMaterialId(item.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                            title="Eliminar recurso pedagógico"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 2: GESTIÓN Y CONGELACIÓN DE MUROS (REQUESTED)             */}
      {/* ============================================================ */}
      {activeTab === 'boards-management' && (
        <div className="space-y-6">
          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 font-display flex items-center gap-2">
                <span>Control de Estado y Congelación de Muros</span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-sky-50 text-sky-800">
                  Cierre de Evidencias
                </span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Congela muros cuando se cumpla la fecha límite para evitar que los aprendices suban nuevas evidencias. Puedes reactivarlos en cualquier momento.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {visibleBoards.map((board) => {
              const boardPosts = posts.filter((p) => p.boardId === board.id);
              const pendingCount = boardPosts.filter((p) => p.status === 'pendiente' || p.status === 'entregada').length;
              const gradedCount = boardPosts.filter((p) => p.status === 'revisada').length;
              const isFreezingThis = freezingBoardId === board.id;

              return (
                <div
                  key={board.id}
                  className={`bg-white rounded-2xl border transition-all overflow-hidden shadow-xs flex flex-col justify-between ${
                    board.isFrozen ? 'border-sky-300 ring-2 ring-sky-200/50' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {/* Banner with Background Image Preview */}
                  <div
                    className="h-28 p-4 text-white relative flex flex-col justify-between bg-cover bg-center"
                    style={{
                      backgroundColor: board.coverColor || '#39A900',
                      backgroundImage: board.backgroundImage
                        ? `linear-gradient(rgba(0,0,0,0.45), rgba(0,0,0,0.65)), url(${board.backgroundImage})`
                        : undefined
                    }}
                  >
                    <div className="flex items-center justify-between z-10">
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-black/40 backdrop-blur-xs">
                        {board.subject}
                      </span>
                      {board.isFrozen ? (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-sky-950/80 text-sky-200 border border-sky-400/40 flex items-center gap-1">
                          <Snowflake className="w-3 h-3 text-sky-300" />
                          <span>Muro Congelado</span>
                        </span>
                      ) : (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-950/70 text-emerald-200 border border-emerald-400/30 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-[#39A900]" />
                          <span>Muro Activo</span>
                        </span>
                      )}
                    </div>

                    <h3 className="font-bold text-base leading-snug line-clamp-1 drop-shadow-xs z-10">
                      {board.title}
                    </h3>
                  </div>

                  {/* Body Info */}
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div>
                      <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed mb-3">
                        {board.description || 'Sin descripción.'}
                      </p>

                      {/* Stats */}
                      <div className="grid grid-cols-3 gap-2 text-center p-2.5 bg-slate-50 rounded-xl border border-slate-100 text-xs mb-3">
                        <div>
                          <p className="font-bold text-slate-800">{boardPosts.length}</p>
                          <p className="text-[10px] text-slate-500">Evidencias</p>
                        </div>
                        <div>
                          <p className="font-bold text-amber-700">{pendingCount}</p>
                          <p className="text-[10px] text-slate-500">Por revisar</p>
                        </div>
                        <div>
                          <p className="font-bold text-[#39A900]">{gradedCount}</p>
                          <p className="text-[10px] text-slate-500">Calificadas</p>
                        </div>
                      </div>

                      {/* Freeze status message */}
                      {board.isFrozen && (
                        <div className="p-2.5 bg-sky-50 border border-sky-200 rounded-xl text-[11px] text-sky-900 flex items-start gap-2">
                          <Snowflake className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                          <div>
                            <strong className="block text-sky-950 font-semibold">Entregas Bloqueadas</strong>
                            <p>{board.frozenMessage || 'Los aprendices no pueden subir nuevas evidencias a este muro.'}</p>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Freeze / Unfreeze Action Toggle */}
                    <div className="pt-3 border-t border-slate-100 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                          {board.isFrozen ? (
                            <>
                              <Lock className="w-3.5 h-3.5 text-sky-600" />
                              <span>Recepción de Evidencias: <strong className="text-sky-700">Cerrada</strong></span>
                            </>
                          ) : (
                            <>
                              <Unlock className="w-3.5 h-3.5 text-[#39A900]" />
                              <span>Recepción de Evidencias: <strong className="text-[#39A900]">Abierta</strong></span>
                            </>
                          )}
                        </span>

                        <button
                          onClick={() => handleToggleFreezeBoard(board)}
                          className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 shadow-xs ${
                            board.isFrozen
                              ? 'bg-[#39A900] hover:bg-[#2c8200] text-white'
                              : 'bg-sky-600 hover:bg-sky-700 text-white'
                          }`}
                        >
                          {board.isFrozen ? (
                            <>
                              <Flame className="w-3.5 h-3.5" />
                              <span>Descongelar</span>
                            </>
                          ) : (
                            <>
                              <Snowflake className="w-3.5 h-3.5" />
                              <span>Congelar Muro</span>
                            </>
                          )}
                        </button>
                      </div>

                      {/* Navigation & code copy */}
                      <div className="flex items-center justify-between pt-1">
                        <button
                          onClick={() => handleCopyCode(board)}
                          className="text-[11px] font-mono text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-2 py-1 rounded transition-colors flex items-center gap-1"
                          title="Copiar código del muro"
                        >
                          {copiedBoardId === board.id ? <Check className="w-3 h-3 text-[#39A900]" /> : <Copy className="w-3 h-3" />}
                          <span>{board.accessCode}</span>
                        </button>

                        <button
                          onClick={() => onOpenBoard(board.id)}
                          className="text-xs font-bold text-[#39A900] hover:text-[#2c8200] flex items-center gap-1"
                        >
                          <span>Entrar al Muro</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 3: CALIFICACIONES & EVALUACIÓN (EXISTING WORKFLOW)        */}
      {/* ============================================================ */}
      {activeTab === 'grades' && (
        <div className="space-y-6">
          
          {/* Title & CSV Export */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-slate-900 font-display">
                Evaluación de Evidencias de Aprendizaje
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Revisión centralizada de evidencias, asignación de notas y exportación de reportes académicos SENA.
              </p>
            </div>

            <button
              onClick={handleExportAllCSV}
              className="px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors flex items-center gap-1.5 self-start sm:self-auto shadow-xs"
            >
              <Download className="w-4 h-4 text-slate-600" />
              <span>Exportar Calificaciones (CSV)</span>
            </button>
          </div>

          {/* Metric Cards Bar */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <p className="text-xs text-slate-500 font-medium">Total de Evidencias</p>
              <p className="text-2xl font-bold text-slate-900 font-display mt-1 tabular-nums">
                {totalPosts}
              </p>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <p className="text-xs text-amber-700 font-medium flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                Por Revisar / Pendientes
              </p>
              <p className="text-2xl font-bold text-amber-900 font-display mt-1 tabular-nums">
                {pendingPosts}
              </p>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <p className="text-xs text-[#39A900] font-medium flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Evidencias Calificadas
              </p>
              <p className="text-2xl font-bold text-[#2c8200] font-display mt-1 tabular-nums">
                {gradedPosts}
              </p>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <p className="text-xs text-[#00324D] font-medium flex items-center gap-1">
                <Award className="w-3.5 h-3.5" />
                Promedio de Notas
              </p>
              <p className="text-2xl font-bold text-[#00324D] font-display mt-1 tabular-nums">
                {averageGrade} <span className="text-xs text-slate-400 font-normal">/ 100</span>
              </p>
            </div>
          </div>

          {/* Filter and Search Bar */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row gap-3 items-center justify-between">
            {/* Search */}
            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Buscar por aprendiz, título o etiqueta..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 border border-slate-300 rounded-lg text-xs text-slate-900 bg-white font-medium placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-[#39A900]"
              />
            </div>

            {/* Board & Status dropdowns */}
            <div className="flex items-center gap-2 w-full md:w-auto flex-wrap sm:flex-nowrap">
              <select
                value={selectedBoardId}
                onChange={(e) => setSelectedBoardId(e.target.value)}
                className="text-xs text-slate-900 font-semibold border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white focus:outline-none focus:ring-1 focus:ring-[#39A900] flex-1 sm:flex-none shadow-xs"
              >
                <option value="all">
                  {isAdmin ? `Todos los Muros (${visibleBoards.length})` : `Mis Muros (${visibleBoards.length})`}
                </option>
                {visibleBoards.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title}
                  </option>
                ))}
              </select>

              {/* Status Segmented Control */}
              <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg text-xs">
                <button
                  onClick={() => setStatusFilter('all')}
                  className={`px-2.5 py-1 rounded-md transition-colors ${
                    statusFilter === 'all' ? 'bg-white text-slate-900 shadow-xs font-semibold' : 'text-slate-600'
                  }`}
                >
                  Todos
                </button>
                <button
                  onClick={() => setStatusFilter('entregada')}
                  className={`px-2.5 py-1 rounded-md transition-colors ${
                    statusFilter === 'entregada' ? 'bg-white text-slate-900 shadow-xs font-semibold' : 'text-slate-600'
                  }`}
                >
                  Por Revisar
                </button>
                <button
                  onClick={() => setStatusFilter('revisada')}
                  className={`px-2.5 py-1 rounded-md transition-colors ${
                    statusFilter === 'revisada' ? 'bg-white text-slate-900 shadow-xs font-semibold' : 'text-slate-600'
                  }`}
                >
                  Revisadas
                </button>
              </div>
            </div>
          </div>

          {/* Evaluation Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50 text-slate-700 font-semibold uppercase tracking-wider text-[11px] border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Aprendiz</th>
                    <th className="py-3 px-4">Muro / Curso</th>
                    <th className="py-3 px-4">Evidencia</th>
                    <th className="py-3 px-4">Tipo</th>
                    <th className="py-3 px-4">Estado</th>
                    <th className="py-3 px-4 text-right">Calificación</th>
                    <th className="py-3 px-4 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredPosts.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400">
                        No se encontraron evidencias con los filtros seleccionados.
                      </td>
                    </tr>
                  ) : (
                    filteredPosts.map((post) => {
                      const board = boards.find((b) => b.id === post.boardId);
                      return (
                        <tr key={post.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              <img
                                src={post.authorAvatar}
                                alt={post.authorName}
                                className="w-7 h-7 rounded-full bg-slate-100 object-cover"
                                referrerPolicy="no-referrer"
                              />
                              <div>
                                <p className="font-semibold text-slate-900">{post.authorName}</p>
                                <p className="text-[10px] text-slate-400 capitalize">{post.authorRole}</p>
                              </div>
                            </div>
                          </td>

                          <td className="py-3 px-4">
                            <span className="font-medium text-slate-800 line-clamp-1 max-w-[180px]">
                              {board?.title || 'Tablero no identificado'}
                            </span>
                          </td>

                          <td className="py-3 px-4">
                            <p className="font-semibold text-slate-900 line-clamp-1 max-w-[220px]">
                              {post.title}
                            </p>
                            <p className="text-[10px] text-slate-400 line-clamp-1">
                              {new Date(post.createdAt).toLocaleDateString('es-CO', {
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit'
                              })}
                            </p>
                          </td>

                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className="capitalize text-slate-700 bg-slate-100 px-2 py-0.5 rounded text-[11px]">
                              {post.evidenceType}
                            </span>
                          </td>

                          <td className="py-3 px-4 whitespace-nowrap">
                            {post.status === 'revisada' ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2c8200] bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                                <CheckCircle2 className="w-3 h-3" />
                                Revisada
                              </span>
                            ) : post.status === 'entregada' ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 bg-sky-50 px-2 py-0.5 rounded-full border border-sky-200">
                                Entregada
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                                Pendiente
                              </span>
                            )}
                          </td>

                          <td className="py-3 px-4 whitespace-nowrap text-right">
                            {post.grade ? (
                              <div className="flex flex-col items-end gap-0.5">
                                <span className="font-bold text-[#2c8200] text-sm font-mono tabular-nums">
                                  {post.grade.score} <span className="text-[10px] text-slate-400 font-normal">/{post.grade.maxScore || 100}</span>
                                </span>
                                <span
                                  className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full border ${
                                    post.grade.judgment === 'aprobado' || (post.grade.score ?? 0) >= 70
                                      ? 'bg-emerald-50 text-[#2c8200] border-emerald-300'
                                      : 'bg-rose-50 text-rose-700 border-rose-300'
                                  }`}
                                >
                                  {post.grade.judgment === 'aprobado' || (post.grade.score ?? 0) >= 70 ? '✓ Aprobado' : '✗ No Aprobado'}
                                </span>
                              </div>
                            ) : (
                              <span className="text-slate-400 italic">--</span>
                            )}
                          </td>

                          <td className="py-3 px-4 whitespace-nowrap text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {post.mediaUrl && (
                                <button
                                  onClick={() => onViewDocument(post)}
                                  className="p-1 text-slate-500 hover:text-[#39A900] hover:bg-slate-100 rounded"
                                  title="Ver archivo / evidencia"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                onClick={() => onGradePost(post)}
                                className="px-2.5 py-1 text-xs font-semibold text-white bg-[#39A900] hover:bg-[#2c8200] rounded-lg transition-colors shadow-xs"
                              >
                                {post.grade ? 'Editar Nota' : 'Calificar'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      )}

      {/* Upload Material Modal */}
      <UploadMaterialModal
        isOpen={isUploadMaterialOpen}
        onClose={() => setIsUploadMaterialOpen(false)}
        boards={boards}
        defaultBoardId={selectedBoardId !== 'all' ? selectedBoardId : undefined}
        currentUser={currentUser}
        onSave={handleSaveMaterial}
      />

      {/* Gemini AI Pedagogical Rubric Generator */}
      <RubricGeneratorModal
        isOpen={isRubricModalOpen}
        onClose={() => setIsRubricModalOpen(false)}
        allBoards={boards}
        currentUser={currentUser}
        onMaterialAttached={loadMaterials}
      />

    </div>
  );
};
