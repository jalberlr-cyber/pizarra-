import React, { useState, useMemo } from 'react';
import { User, Board, Post } from '../types/index.ts';
import {
  Shield,
  ShieldCheck,
  Users,
  LayoutGrid,
  Search,
  Filter,
  CheckCircle,
  Copy,
  Check,
  ExternalLink,
  Plus,
  RefreshCw,
  Clock,
  Key,
  GraduationCap,
  BookOpen,
  MapPin,
  Building2,
  Trash2,
  Edit3,
  Eye,
  ArrowRight,
  Sparkles,
  Layers,
  FileText,
  KeyRound
} from 'lucide-react';
import { PasswordRecoveryAdminModal } from './PasswordRecoveryAdminModal.tsx';

interface AdminMasterPanelProps {
  currentUser: User | null;
  users: User[];
  boards: Board[];
  onOpenBoard: (boardId: string) => void;
  onRefreshBoards: () => Promise<void>;
  onRefreshUsers: () => Promise<void>;
  onSwitchUser?: (userId: string) => void;
  onDeleteBoard?: (boardId: string) => Promise<void>;
  onDeleteUser?: (userId: string) => Promise<void>;
  onBackToHome: () => void;
  onOpenCreateBoard?: () => void;
}

export const AdminMasterPanel: React.FC<AdminMasterPanelProps> = ({
  currentUser,
  users,
  boards,
  onOpenBoard,
  onRefreshBoards,
  onRefreshUsers,
  onSwitchUser,
  onDeleteBoard,
  onDeleteUser,
  onBackToHome,
  onOpenCreateBoard
}) => {
  // Main Tab: 'real-boards' (Muros Reales) | 'users' (Personas Registradas)
  const [activeTab, setActiveTab] = useState<'real-boards' | 'users'>('real-boards');

  // Search & Filters for Boards
  const [boardSearchQuery, setBoardSearchQuery] = useState('');
  const [selectedCreatorFilter, setSelectedCreatorFilter] = useState('all');
  const [boardViewMode, setBoardViewMode] = useState<'cards' | 'table'>('cards');
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [confirmDeleteBoardId, setConfirmDeleteBoardId] = useState<string | null>(null);

  // Search & Filters for Users
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | 'admin' | 'instructor' | 'aprendiz'>('all');
  const [userRegionalFilter, setUserRegionalFilter] = useState('all');
  const [userViewMode, setUserViewMode] = useState<'cards' | 'table'>('table');
  const [recoveryTargetUser, setRecoveryTargetUser] = useState<User | null>(null);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);

  // Filter out demo boards: strictly real boards created by registered users
  const realBoards = useMemo(() => {
    return boards.filter(b => !b.isDemo);
  }, [boards]);

  const demoBoards = useMemo(() => {
    return boards.filter(b => b.isDemo);
  }, [boards]);

  // Boards created by each user map
  const userCreatedBoardsMap = useMemo(() => {
    const map = new Map<string, Board[]>();
    for (const b of realBoards) {
      if (b.creatorId) {
        const list = map.get(b.creatorId) || [];
        list.push(b);
        map.set(b.creatorId, list);
      }
      // Also match by creator name in case creatorId differed
      if (b.creatorName) {
        const nameLower = b.creatorName.toLowerCase().trim();
        const matchedUser = users.find(u => u.name.toLowerCase().trim() === nameLower);
        if (matchedUser && matchedUser.id !== b.creatorId) {
          const list = map.get(matchedUser.id) || [];
          if (!list.some(existing => existing.id === b.id)) {
            list.push(b);
            map.set(matchedUser.id, list);
          }
        }
      }
    }
    return map;
  }, [realBoards, users]);

  // Unique creators in real boards for filter
  const realBoardCreators = useMemo(() => {
    const set = new Set<string>();
    realBoards.forEach(b => {
      if (b.creatorName) set.add(b.creatorName.trim());
    });
    return Array.from(set);
  }, [realBoards]);

  // Filtered Real Boards
  const filteredRealBoards = useMemo(() => {
    return realBoards.filter(b => {
      if (selectedCreatorFilter !== 'all' && b.creatorName?.trim() !== selectedCreatorFilter) {
        return false;
      }
      if (boardSearchQuery.trim()) {
        const q = boardSearchQuery.toLowerCase().trim();
        const matchesTitle = b.title.toLowerCase().includes(q);
        const matchesSubject = b.subject.toLowerCase().includes(q);
        const matchesDesc = b.description?.toLowerCase().includes(q);
        const matchesCode = b.accessCode.toLowerCase().includes(q);
        const matchesCreator = b.creatorName?.toLowerCase().includes(q);
        if (!matchesTitle && !matchesSubject && !matchesDesc && !matchesCode && !matchesCreator) {
          return false;
        }
      }
      return true;
    });
  }, [realBoards, selectedCreatorFilter, boardSearchQuery]);

  // Filtered Users
  const filteredUsers = useMemo(() => {
    return users.filter(u => {
      if (userRoleFilter === 'admin' && u.userType !== 'admin' && u.role !== 'admin') return false;
      if (userRoleFilter === 'instructor' && u.userType !== 'instructor' && u.role !== 'docente') return false;
      if (userRoleFilter === 'aprendiz' && u.userType !== 'aprendiz' && u.role !== 'estudiante') return false;

      if (userRegionalFilter !== 'all' && u.regional !== userRegionalFilter) return false;

      if (userSearchQuery.trim()) {
        const q = userSearchQuery.toLowerCase().trim();
        const matchesName = u.name.toLowerCase().includes(q);
        const matchesEmail = u.email.toLowerCase().includes(q);
        const matchesDoc = u.documentNumber?.toLowerCase().includes(q);
        const matchesFicha = u.ficha?.toLowerCase().includes(q) || u.assignedFichas?.some(f => f.toLowerCase().includes(q));
        const matchesProg = u.trainingProgram?.toLowerCase().includes(q);
        const matchesCenter = u.center?.toLowerCase().includes(q);
        const matchesReg = u.regional?.toLowerCase().includes(q);
        if (!matchesName && !matchesEmail && !matchesDoc && !matchesFicha && !matchesProg && !matchesCenter && !matchesReg) {
          return false;
        }
      }
      return true;
    });
  }, [users, userRoleFilter, userRegionalFilter, userSearchQuery]);

  const uniqueRegionales = useMemo(() => {
    const set = new Set<string>();
    users.forEach(u => {
      if (u.regional) set.add(u.regional);
    });
    return Array.from(set);
  }, [users]);

  const handleCopyCode = (code: string, id: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCodeId(id);
    setTimeout(() => setCopiedCodeId(null), 2000);
  };

  const handleCopyLink = (code: string, id: string) => {
    const url = `${window.location.origin}/?room=${encodeURIComponent(code)}`;
    navigator.clipboard.writeText(url);
    setCopiedCodeId(id);
    setTimeout(() => setCopiedCodeId(null), 2000);
  };

  const handleRefreshAll = async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([onRefreshBoards(), onRefreshUsers()]);
    } catch (err) {
      console.warn('Error refreshing admin data:', err);
    } finally {
      setIsRefreshing(false);
    }
  };

  const formatCreationDate = (dateStr?: string) => {
    if (!dateStr) return 'Fecha no registrada';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('es-CO', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 w-full animate-in fade-in duration-200">
      
      {/* Top Breadcrumb & Actions Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#00324D] text-white text-[11px] font-bold shadow-2xs">
              <Shield className="w-3.5 h-3.5 text-amber-400" />
              <span>Rol: Administrador Principal SENA</span>
            </span>
            <span className="text-xs text-slate-400">·</span>
            <span className="text-xs text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded">
              Supervisión Nacional
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight font-display flex items-center gap-2">
            <span>Panel de Administración SENA</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            Control centralizado de personas registradas en la plataforma y visualización de muros reales creados por instructores y aprendices.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={handleRefreshAll}
            disabled={isRefreshing}
            className="px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs disabled:opacity-50"
            title="Recargar datos actualizados de usuarios y muros"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#39A900] ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Actualizar Datos</span>
          </button>

          {onOpenCreateBoard && (
            <button
              onClick={onOpenCreateBoard}
              className="px-3.5 py-2 bg-[#39A900] hover:bg-[#2c8200] text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>Crear Nuevo Muro</span>
            </button>
          )}

          <button
            onClick={onBackToHome}
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors"
          >
            Volver a Muros
          </button>
        </div>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Real Boards */}
        <div className="bg-white rounded-2xl border border-emerald-200/90 p-5 shadow-xs flex items-center justify-between relative overflow-hidden">
          <div className="space-y-1 z-10">
            <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
              <span>Muros Reales Creados</span>
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-black text-slate-900 font-display">
                {realBoards.length}
              </span>
              <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-100 px-1.5 py-0.2 rounded">
                Sin demos
              </span>
            </div>
            <p className="text-[11px] text-slate-500">
              Creados por usuarios registrados
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100 shrink-0">
            <LayoutGrid className="w-6 h-6 text-[#39A900]" />
          </div>
        </div>

        {/* Metric 2: Registered People */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex items-center justify-between relative overflow-hidden">
          <div className="space-y-1 z-10">
            <span className="text-[11px] font-bold text-[#00324D] uppercase tracking-wider flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-[#00324D]" />
              <span>Personas Registradas</span>
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-black text-slate-900 font-display">
                {users.length}
              </span>
              <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 px-1.5 py-0.2 rounded">
                Usuarios
              </span>
            </div>
            <p className="text-[11px] text-slate-500">
              {users.filter(u => u.role === 'docente' || u.userType === 'instructor').length} instructores · {users.filter(u => u.role === 'estudiante' || u.userType === 'aprendiz').length} aprendices
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#00324D]/10 text-[#00324D] flex items-center justify-center shrink-0">
            <GraduationCap className="w-6 h-6 text-[#00324D]" />
          </div>
        </div>

        {/* Metric 3: Active Instructors */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex items-center justify-between relative overflow-hidden">
          <div className="space-y-1 z-10">
            <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1">
              <Building2 className="w-3.5 h-3.5 text-slate-500" />
              <span>Regionales Activas</span>
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-black text-slate-900 font-display">
                {uniqueRegionales.length || 1}
              </span>
              <span className="text-[11px] font-semibold text-sky-700 bg-sky-50 px-1.5 py-0.2 rounded">
                Sedes SENA
              </span>
            </div>
            <p className="text-[11px] text-slate-500 truncate max-w-[160px]">
              Distrito Capital, Antioquia y más
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
            <MapPin className="w-6 h-6 text-sky-600" />
          </div>
        </div>

        {/* Metric 4: Instructores y Aprendices Activos */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex items-center justify-between relative overflow-hidden">
          <div className="space-y-1 z-10">
            <span className="text-[11px] font-bold text-[#39A900] uppercase tracking-wider flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#39A900]" />
              <span>Base 100% Real</span>
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-black text-slate-900 font-display">
                {users.length}
              </span>
              <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-100 px-1.5 py-0.2 rounded">
                Sin Demos
              </span>
            </div>
            <p className="text-[11px] text-slate-500">
              Instructores y aprendices reales
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-[#39A900] flex items-center justify-center shrink-0">
            <CheckCircle className="w-6 h-6 text-[#39A900]" />
          </div>
        </div>
      </div>

      {/* Main Tab Navigation Buttons */}
      <div className="flex items-center justify-between flex-wrap gap-3 border-b border-slate-200 pb-1">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('real-boards')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
              activeTab === 'real-boards'
                ? 'bg-[#00324D] text-white shadow-sm'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Sparkles className={`w-4 h-4 ${activeTab === 'real-boards' ? 'text-[#39A900]' : 'text-slate-400'}`} />
            <span>1. Muros Reales Creados por Usuarios ({realBoards.length})</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
              activeTab === 'real-boards' ? 'bg-[#39A900] text-white' : 'bg-slate-100 text-slate-700'
            }`}>
              Nada de Demos
            </span>
          </button>

          <button
            onClick={() => setActiveTab('users')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
              activeTab === 'users'
                ? 'bg-[#00324D] text-white shadow-sm'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Users className={`w-4 h-4 ${activeTab === 'users' ? 'text-amber-400' : 'text-slate-400'}`} />
            <span>2. Personas Registradas ({users.length})</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
              activeTab === 'users' ? 'bg-amber-400 text-slate-900' : 'bg-slate-100 text-slate-700'
            }`}>
              Padrón
            </span>
          </button>
        </div>

        <div className="text-xs text-slate-500 font-medium">
          {activeTab === 'real-boards' ? (
            <span>Mostrando <strong className="text-slate-800">{filteredRealBoards.length}</strong> muros reales</span>
          ) : (
            <span>Mostrando <strong className="text-slate-800">{filteredUsers.length}</strong> usuarios caracterizados</span>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* SECTION 1: REAL BOARDS (MUROS REALES CREADOS)                             */}
      {/* ========================================================================= */}
      {activeTab === 'real-boards' && (
        <div className="space-y-4">
          
          {/* Informational Banner */}
          <div className="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-emerald-950">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#39A900] text-white flex items-center justify-center font-bold shrink-0">
                ✓
              </div>
              <div>
                <p className="font-bold text-sm text-emerald-900">
                  Filtro estricto activo: Solo Muros Reales Creados
                </p>
                <p className="text-emerald-700">
                  Se han omitido los 6 muros demo/plantillas predeterminados. Aquí se visualizan únicamente los muros creados en el aplicativo por instructores y usuarios registrados.
                </p>
              </div>
            </div>

            {realBoards.length === 0 && (
              <span className="text-xs font-bold text-amber-800 bg-amber-100 border border-amber-300 px-3 py-1.5 rounded-lg shrink-0">
                Aún no hay muros reales creados
              </span>
            )}
          </div>

          {/* Search & Filter Toolbar */}
          <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex-1 flex flex-col sm:flex-row items-center gap-2.5">
              {/* Search Bar */}
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Buscar por título, código o instructor..."
                  value={boardSearchQuery}
                  onChange={(e) => setBoardSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#39A900] focus:bg-white transition-all"
                />
              </div>

              {/* Creator Filter */}
              {realBoardCreators.length > 0 && (
                <div className="flex items-center gap-1.5 w-full sm:w-auto">
                  <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap">Creador:</span>
                  <select
                    value={selectedCreatorFilter}
                    onChange={(e) => setSelectedCreatorFilter(e.target.value)}
                    className="w-full sm:w-auto px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#39A900]"
                  >
                    <option value="all">Todos los creadores ({realBoards.length})</option>
                    {realBoardCreators.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* View Mode Toggle */}
            <div className="flex items-center gap-1.5 self-end md:self-auto">
              <button
                onClick={() => setBoardViewMode('cards')}
                className={`p-2 rounded-xl text-xs font-bold transition-all ${
                  boardViewMode === 'cards'
                    ? 'bg-[#00324D] text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
                title="Vista de Tarjetas con Miniaturas"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setBoardViewMode('table')}
                className={`p-2 rounded-xl text-xs font-bold transition-all ${
                  boardViewMode === 'table'
                    ? 'bg-[#00324D] text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
                title="Vista Tabla de Supervisión"
              >
                <FileText className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* REAL BOARDS LIST */}
          {filteredRealBoards.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto border border-amber-200">
                <Search className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-800">
                No se encontraron muros reales creados con los filtros actuales
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                {realBoards.length === 0
                  ? 'Aún no se han creado muros en la plataforma por instructores. Puedes crear el primero con el botón superior.'
                  : 'Prueba limpiando el buscador o cambiando el filtro de creador.'}
              </p>
              {onOpenCreateBoard && (
                <button
                  onClick={onOpenCreateBoard}
                  className="mt-2 px-4 py-2 bg-[#39A900] text-white rounded-xl text-xs font-bold hover:bg-[#2c8200] transition-colors"
                >
                  Crear Primer Muro Real
                </button>
              )}
            </div>
          ) : boardViewMode === 'cards' ? (
            /* CARDS VIEW */
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredRealBoards.map((board) => {
                const isCopied = copiedCodeId === board.id;
                const formattedDate = formatCreationDate(board.createdAt);

                return (
                  <div
                    key={board.id}
                    className="bg-white rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition-all flex flex-col justify-between overflow-hidden group"
                  >
                    {/* Header Strip with Cover Color */}
                    <div
                      className="h-28 relative p-4 flex flex-col justify-between bg-cover bg-center overflow-hidden"
                      style={{
                        backgroundColor: board.coverColor || '#00324D',
                        backgroundImage: board.backgroundImage
                          ? `linear-gradient(rgba(0, 0, 0, 0.45), rgba(0, 0, 0, 0.7)), url(${board.backgroundImage})`
                          : `radial-gradient(circle at top right, rgba(255,255,255,0.2) 0%, transparent 70%)`
                      }}
                    >
                      <div className="flex items-center justify-between gap-2 z-10">
                        <span className="text-[10px] font-black bg-emerald-500 text-white px-2 py-0.5 rounded shadow-xs flex items-center gap-1">
                          <Sparkles className="w-3 h-3" />
                          <span>Muro Real</span>
                        </span>

                        <div className="flex items-center gap-1 bg-black/40 backdrop-blur-xs px-2 py-0.5 rounded text-white text-[11px] font-mono font-bold">
                          <Key className="w-3 h-3 text-amber-300" />
                          <span>{board.accessCode}</span>
                        </div>
                      </div>

                      <h3 className="text-base font-bold text-white leading-snug line-clamp-1 z-10 drop-shadow-xs">
                        {board.title}
                      </h3>
                    </div>

                    {/* Body */}
                    <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span className="font-semibold text-sky-800 bg-sky-50 px-2 py-0.5 rounded truncate max-w-[170px]">
                            {board.subject}
                          </span>
                          <span className="text-[11px] text-slate-400 capitalize">
                            {board.layoutType || 'columnas'}
                          </span>
                        </div>

                        <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                          {board.description || 'Sin descripción ingresada.'}
                        </p>
                      </div>

                      {/* Creator & Meta Box */}
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] text-slate-500">Instructor Creador:</span>
                          <span className="font-bold text-[#00324D] truncate max-w-[160px]" title={board.creatorName}>
                            {board.creatorName}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] text-slate-500">Fecha Creación:</span>
                          <span className="text-[11px] font-medium text-slate-700">
                            {formattedDate}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] text-slate-500">Código de Acceso:</span>
                          <div className="flex items-center gap-1">
                            <span className="font-mono font-bold text-[#39A900] bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                              #{board.accessCode}
                            </span>
                            <button
                              onClick={() => handleCopyCode(board.accessCode, board.id)}
                              className="p-1 text-slate-400 hover:text-slate-700 transition-colors"
                              title="Copiar código de acceso"
                            >
                              {isCopied ? <Check className="w-3.5 h-3.5 text-[#39A900]" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="pt-1 flex items-center gap-2">
                        <button
                          onClick={() => onOpenBoard(board.id)}
                          className="flex-1 py-2 px-3 bg-[#00324D] hover:bg-[#002538] text-white rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1.5 shadow-2xs"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#39A900]" />
                          <span>Ingresar al Muro</span>
                        </button>

                        <button
                          onClick={() => handleCopyLink(board.accessCode, board.id)}
                          className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors border border-slate-200"
                          title="Copiar enlace para compartir a aprendices"
                        >
                          {isCopied ? <Check className="w-4 h-4 text-[#39A900]" /> : <ExternalLink className="w-4 h-4" />}
                        </button>

                        {onDeleteBoard && (
                          <div className="relative">
                            {confirmDeleteBoardId === board.id ? (
                              <div className="flex items-center gap-1 bg-red-50 border border-red-200 p-1 rounded-xl">
                                <button
                                  onClick={async () => {
                                    await onDeleteBoard(board.id);
                                    setConfirmDeleteBoardId(null);
                                  }}
                                  className="px-2 py-1 bg-red-600 hover:bg-red-700 text-white rounded-lg text-[10px] font-bold"
                                >
                                  Confirmar
                                </button>
                                <button
                                  onClick={() => setConfirmDeleteBoardId(null)}
                                  className="px-1.5 py-1 text-slate-500 text-[10px]"
                                >
                                  ✕
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={() => setConfirmDeleteBoardId(board.id)}
                                className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors"
                                title="Eliminar muro (Solo Administrador)"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* TABLE VIEW */
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                      <th className="py-3 px-4">Muro Real</th>
                      <th className="py-3 px-4">Instructor / Creador</th>
                      <th className="py-3 px-4">Código Acceso</th>
                      <th className="py-3 px-4">Fecha Creación</th>
                      <th className="py-3 px-4">Diseño</th>
                      <th className="py-3 px-4 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRealBoards.map((board) => {
                      const isCopied = copiedCodeId === board.id;
                      const formattedDate = formatCreationDate(board.createdAt);

                      return (
                        <tr key={board.id} className="hover:bg-slate-50/70 transition-colors">
                          {/* Title & Subject */}
                          <td className="py-3 px-4">
                            <div className="space-y-0.5">
                              <p className="font-bold text-slate-900 line-clamp-1">
                                {board.title}
                              </p>
                              <p className="text-[11px] text-sky-800 line-clamp-1">
                                {board.subject}
                              </p>
                            </div>
                          </td>

                          {/* Creator */}
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <div className="w-7 h-7 rounded-full bg-[#00324D] text-white flex items-center justify-center font-bold text-xs shrink-0">
                                {board.creatorName?.charAt(0) || 'I'}
                              </div>
                              <span className="font-semibold text-slate-800">
                                {board.creatorName}
                              </span>
                            </div>
                          </td>

                          {/* Code */}
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1.5 font-mono font-bold text-slate-800">
                              <span className="bg-emerald-50 text-[#2c8200] px-2 py-0.5 rounded border border-emerald-200">
                                #{board.accessCode}
                              </span>
                              <button
                                onClick={() => handleCopyCode(board.accessCode, board.id)}
                                className="text-slate-400 hover:text-slate-700"
                                title="Copiar código"
                              >
                                {isCopied ? <Check className="w-3.5 h-3.5 text-[#39A900]" /> : <Copy className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          </td>

                          {/* Date */}
                          <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                            {formattedDate}
                          </td>

                          {/* Layout */}
                          <td className="py-3 px-4">
                            <span className="text-[11px] text-slate-600 capitalize bg-slate-100 px-2 py-0.5 rounded">
                              {board.layoutType || 'columnas'}
                            </span>
                          </td>

                          {/* Actions */}
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => onOpenBoard(board.id)}
                                className="px-3 py-1.5 bg-[#00324D] hover:bg-[#002538] text-white rounded-lg font-bold text-xs flex items-center gap-1"
                              >
                                <Eye className="w-3.5 h-3.5 text-[#39A900]" />
                                <span>Ver</span>
                              </button>

                              <button
                                onClick={() => handleCopyLink(board.accessCode, board.id)}
                                className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg"
                                title="Copiar enlace"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </button>

                              {onDeleteBoard && (
                                <button
                                  onClick={async () => {
                                    if (window.confirm(`¿Seguro que deseas eliminar el muro "${board.title}"?`)) {
                                      await onDeleteBoard(board.id);
                                    }
                                  }}
                                  className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                                  title="Eliminar muro"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* SECTION 2: REGISTERED USERS (PERSONAS REGISTRADAS EN EL APLICATIVO)       */}
      {/* ========================================================================= */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          
          {/* Header Banner */}
          <div className="bg-slate-900 text-white rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <span className="text-[11px] font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1">
                <Users className="w-3.5 h-3.5" />
                <span>Padrón Oficial de Usuarios SENA Wall</span>
              </span>
              <h2 className="text-lg font-bold text-white font-display">
                Directorio Completo de Personas Registradas ({users.length})
              </h2>
              <p className="text-xs text-slate-300">
                Visualiza el rol, documento, correo, regional y los muros reales que ha creado cada usuario en la plataforma.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-emerald-400 bg-emerald-950/80 border border-emerald-500/30 px-3 py-1.5 rounded-xl">
                {users.filter(u => u.userType === 'admin' || u.role === 'admin').length} Administradores · {users.filter(u => u.userType === 'instructor' || u.role === 'docente').length} Instructores · {users.filter(u => u.userType === 'aprendiz' || u.role === 'estudiante').length} Aprendices
              </span>
            </div>
          </div>

          {/* Search & Filters */}
          <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex-1 flex flex-col sm:flex-row items-center gap-2.5">
              {/* Search */}
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Buscar por nombre, correo, cédula, ficha o regional..."
                  value={userSearchQuery}
                  onChange={(e) => setUserSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#00324D] focus:bg-white transition-all"
                />
              </div>

              {/* Role filter buttons */}
              <div className="flex items-center flex-wrap gap-1.5 w-full sm:w-auto">
                <button
                  onClick={() => setUserRoleFilter('all')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    userRoleFilter === 'all'
                      ? 'bg-[#00324D] text-white shadow-2xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Todos ({users.length})
                </button>
                <button
                  onClick={() => setUserRoleFilter('instructor')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    userRoleFilter === 'instructor'
                      ? 'bg-[#39A900] text-white shadow-2xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Instructores ({users.filter(u => u.userType === 'instructor' || u.role === 'docente').length})
                </button>
                <button
                  onClick={() => setUserRoleFilter('aprendiz')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    userRoleFilter === 'aprendiz'
                      ? 'bg-sky-700 text-white shadow-2xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Aprendices ({users.filter(u => u.userType === 'aprendiz' || u.role === 'estudiante').length})
                </button>
                <button
                  onClick={() => setUserRoleFilter('admin')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    userRoleFilter === 'admin'
                      ? 'bg-amber-500 text-white shadow-2xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Admins ({users.filter(u => u.userType === 'admin' || u.role === 'admin').length})
                </button>
              </div>
            </div>

            {/* Regional dropdown */}
            {uniqueRegionales.length > 1 && (
              <div className="flex items-center gap-1.5 self-end lg:self-auto">
                <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap">Regional:</span>
                <select
                  value={userRegionalFilter}
                  onChange={(e) => setUserRegionalFilter(e.target.value)}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#00324D]"
                >
                  <option value="all">Todas las Regionales ({users.length})</option>
                  {uniqueRegionales.map(r => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* USERS TABLE */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                    <th className="py-3 px-4">Persona / Usuario</th>
                    <th className="py-3 px-4">Rol Institucional</th>
                    <th className="py-3 px-4">Documento</th>
                    <th className="py-3 px-4">Regional & Centro</th>
                    <th className="py-3 px-4">Ficha / Programa</th>
                    <th className="py-3 px-4 text-center">Muros Creados</th>
                    <th className="py-3 px-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map((user) => {
                    const isUserAdmin = user.userType === 'admin' || user.role === 'admin';
                    const isInstructor = !isUserAdmin && (user.userType === 'instructor' || user.role === 'docente');
                    const createdBoards = userCreatedBoardsMap.get(user.id) || [];
                    const isCurrent = currentUser?.id === user.id;

                    return (
                      <tr key={user.id} className="hover:bg-slate-50/70 transition-colors">
                        {/* Name & Avatar */}
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <img
                              src={user.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(user.name)}`}
                              alt={user.name}
                              className={`w-9 h-9 rounded-full bg-slate-100 object-cover shrink-0 ring-1 ${
                                isUserAdmin ? 'ring-amber-400' : isInstructor ? 'ring-[#39A900]' : 'ring-sky-300'
                              }`}
                            />
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 truncate flex items-center gap-1.5">
                                <span>{user.name}</span>
                                {isCurrent && (
                                  <span className="text-[9px] bg-slate-900 text-white font-bold px-1.5 py-0.2 rounded">
                                    Tú
                                  </span>
                                )}
                              </p>
                              <p className="text-[11px] text-slate-500 truncate">
                                {user.email}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* Role */}
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                            isUserAdmin
                              ? 'bg-amber-100 text-amber-800 border border-amber-300'
                              : isInstructor
                              ? 'bg-[#00324D]/10 text-[#00324D] border border-[#00324D]/20'
                              : 'bg-emerald-50 text-[#2c8200] border border-emerald-200'
                          }`}>
                            {isUserAdmin ? (
                              <Shield className="w-3 h-3 text-amber-600" />
                            ) : isInstructor ? (
                              <GraduationCap className="w-3 h-3 text-[#00324D]" />
                            ) : (
                              <BookOpen className="w-3 h-3 text-[#39A900]" />
                            )}
                            <span>{isUserAdmin ? 'Administrador' : isInstructor ? 'Instructor SENA' : 'Aprendiz'}</span>
                          </span>
                        </td>

                        {/* Document */}
                        <td className="py-3 px-4 whitespace-nowrap font-mono text-slate-700">
                          {user.documentType && user.documentNumber ? (
                            <span>{user.documentType} {user.documentNumber}</span>
                          ) : (
                            <span className="text-slate-400 text-[11px] italic">No registrado</span>
                          )}
                        </td>

                        {/* Regional & Center */}
                        <td className="py-3 px-4">
                          <div className="space-y-0.5 max-w-[200px]">
                            <p className="font-semibold text-slate-800 truncate">
                              {user.regional || 'Distrito Capital'}
                            </p>
                            <p className="text-[10px] text-slate-500 truncate" title={user.center}>
                              {user.center || 'Centro de Formación'}
                            </p>
                          </div>
                        </td>

                        {/* Ficha / Program */}
                        <td className="py-3 px-4">
                          {user.ficha ? (
                            <div className="space-y-0.5 max-w-[170px]">
                              <span className="font-mono font-bold text-[11px] bg-slate-100 text-slate-800 px-1.5 py-0.2 rounded">
                                Ficha {user.ficha}
                              </span>
                              <p className="text-[10px] text-slate-500 truncate" title={user.trainingProgram}>
                                {user.trainingProgram}
                              </p>
                            </div>
                          ) : user.assignedFichas && user.assignedFichas.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {user.assignedFichas.map(f => (
                                <span key={f} className="font-mono text-[10px] bg-sky-50 text-sky-800 px-1.5 py-0.2 rounded border border-sky-200">
                                  {f}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-slate-400 text-[11px] italic">—</span>
                          )}
                        </td>

                        {/* Created Boards Count */}
                        <td className="py-3 px-4 text-center">
                          {createdBoards.length > 0 ? (
                            <button
                              onClick={() => {
                                setSelectedCreatorFilter(user.name);
                                setActiveTab('real-boards');
                              }}
                              className="inline-flex items-center gap-1 font-bold text-xs bg-emerald-100 hover:bg-emerald-200 text-emerald-900 px-2.5 py-1 rounded-xl transition-colors border border-emerald-300"
                              title={`Ver los ${createdBoards.length} muros creados por ${user.name}`}
                            >
                              <Sparkles className="w-3 h-3 text-emerald-700" />
                              <span>{createdBoards.length} muros</span>
                            </button>
                          ) : (
                            <span className="text-slate-400 text-xs">0 muros</span>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => setRecoveryTargetUser(user)}
                              className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/80 rounded-lg font-bold text-[11px] transition-colors flex items-center gap-1 shadow-2xs"
                              title="Gestor para restablecer o recuperar contraseña de este usuario"
                            >
                              <KeyRound className="w-3 h-3 text-[#39A900]" />
                              <span>Restablecer clave</span>
                            </button>

                            {onSwitchUser && !isCurrent && (
                              <button
                                onClick={() => onSwitchUser(user.id)}
                                className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold text-[11px] transition-colors"
                                title="Cambiar sesión activa a este usuario para verificar su vista"
                              >
                                Probar vista
                              </button>
                            )}

                            {onDeleteUser && !isCurrent && (
                              <button
                                onClick={async () => {
                                  if (window.confirm(`¿Seguro que deseas eliminar el usuario ${user.name}?`)) {
                                    await onDeleteUser(user.id);
                                  }
                                }}
                                className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                title="Eliminar usuario del padrón"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  {filteredUsers.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-12 px-4 text-center">
                        <div className="max-w-md mx-auto space-y-3">
                          <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 mx-auto flex items-center justify-center">
                            <Users className="w-6 h-6" />
                          </div>
                          <div>
                            <p className="font-bold text-slate-800 text-sm">
                              {userRoleFilter === 'aprendiz'
                                ? 'No hay aprendices registrados actualmente'
                                : userRoleFilter === 'instructor'
                                ? 'No hay instructores con este criterio de búsqueda'
                                : 'No se encontraron usuarios'}
                            </p>
                            <p className="text-xs text-slate-500 mt-1">
                              {userRoleFilter === 'aprendiz'
                                ? 'Los aprendices reales aparecerán aquí automáticamente en el momento en que se registren en la plataforma o ingresen con el código de su muro.'
                                : 'Ajusta los filtros de búsqueda o registra nuevos usuarios desde el botón de caracterización institucional.'}
                            </p>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Password Recovery & Reset Modal */}
      <PasswordRecoveryAdminModal
        isOpen={!!recoveryTargetUser}
        onClose={() => setRecoveryTargetUser(null)}
        targetUser={recoveryTargetUser}
        onSuccess={async () => {
          if (onRefreshUsers) {
            await onRefreshUsers();
          }
        }}
      />
    </div>
  );
};
