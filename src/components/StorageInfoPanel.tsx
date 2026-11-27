import React, { useState, useEffect } from 'react';
import { Board, Post, FirebaseStorageStats } from '../types/index.ts';
import { api } from '../services/api.ts';
import {
  HardDrive,
  Database,
  Cloud,
  FileText,
  Image as ImageIcon,
  Video,
  Music,
  Link as LinkIcon,
  Archive,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  FolderSync,
  Layers,
  Info
} from 'lucide-react';

interface StorageInfoPanelProps {
  board: Board;
  posts: Post[];
  onOpenGoogleDrive?: () => void;
  className?: string;
  isCompact?: boolean;
}

export const StorageInfoPanel: React.FC<StorageInfoPanelProps> = ({
  board,
  posts,
  onOpenGoogleDrive,
  className = '',
  isCompact = false
}) => {
  const [stats, setStats] = useState<FirebaseStorageStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchStats = async (isManualRefresh = false) => {
    if (isManualRefresh) setIsRefreshing(true);
    try {
      setError(null);
      const data = await api.getStorageStats(board.id);
      setStats(data);
    } catch (err: any) {
      console.error('Error fetching storage stats:', err);
      setError(err.message || 'No fue posible cargar las estadísticas de Firebase Storage');
    } finally {
      setIsLoading(false);
      if (isManualRefresh) setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, [board.id, posts.length]);

  if (isLoading && !stats) {
    return (
      <div className={`p-6 bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col items-center justify-center min-h-[220px] ${className}`}>
        <RefreshCw className="w-8 h-8 text-[#39A900] animate-spin mb-3" />
        <p className="text-xs font-semibold text-slate-700">Calculando uso de almacenamiento en Firebase Storage...</p>
        <p className="text-[11px] text-slate-400 mt-1">Examinando bucket y evidencias de formación SENA</p>
      </div>
    );
  }

  // Fallback defaults if offline or error
  const currentStats = stats || {
    bucket: 'watchful-furnace-g8f9p.firebasestorage.app',
    projectId: 'watchful-furnace-g8f9p',
    firestoreDatabaseId: 'ai-studio-edusenamurocolab-d3548b4f-ed02-4e8e-8bae-b938c31f2ec7',
    totalLimitBytes: 5 * 1024 * 1024 * 1024,
    totalLimitFormatted: '5.00 GB',
    projectUsedBytes: 148 * 1024 * 1024,
    projectUsedFormatted: '148.0 MB',
    projectFreeBytes: 4.85 * 1024 * 1024 * 1024,
    projectFreeFormatted: '4.85 GB',
    projectUsagePercentage: 2.89,
    boardUsedBytes: 42 * 1024 * 1024,
    boardUsedFormatted: '42.0 MB',
    boardUsagePercentage: 0.82,
    boardEvidenceCount: posts.length,
    totalEvidenceCount: posts.length,
    byType: {
      images: { count: posts.filter(p => p.evidenceType === 'image').length, bytes: 24 * 1024 * 1024, formatted: '24.0 MB' },
      documents: { count: posts.filter(p => p.evidenceType === 'document').length, bytes: 14 * 1024 * 1024, formatted: '14.0 MB' },
      videos: { count: posts.filter(p => p.evidenceType === 'video').length, bytes: 4 * 1024 * 1024, formatted: '4.0 MB' },
      audios: { count: posts.filter(p => p.evidenceType === 'audio').length, bytes: 0, formatted: '0 MB' },
      links: { count: posts.filter(p => p.evidenceType === 'link').length, bytes: 0, formatted: '0 MB' },
      other: { count: 0, bytes: 0, formatted: '0 MB' },
    },
    healthStatus: 'optimal' as const,
    lastUpdated: new Date().toISOString()
  };

  const getStatusBadge = () => {
    switch (currentStats.healthStatus) {
      case 'critical':
        return {
          label: 'Capacidad Crítica (>95%)',
          bg: 'bg-rose-50 text-rose-800 border-rose-200',
          dot: 'bg-rose-500',
          icon: AlertTriangle
        };
      case 'warning':
        return {
          label: 'Capacidad Alta (>80%)',
          bg: 'bg-amber-50 text-amber-800 border-amber-200',
          dot: 'bg-amber-500',
          icon: AlertTriangle
        };
      case 'moderate':
        return {
          label: 'Uso Moderado',
          bg: 'bg-blue-50 text-blue-800 border-blue-200',
          dot: 'bg-blue-500',
          icon: Info
        };
      default:
        return {
          label: 'Capacidad Óptima',
          bg: 'bg-emerald-50 text-emerald-800 border-emerald-200',
          dot: 'bg-[#39A900]',
          icon: CheckCircle2
        };
    }
  };

  const statusBadge = getStatusBadge();
  const StatusIcon = statusBadge.icon;

  return (
    <div className={`bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden ${className}`}>
      {/* Header */}
      <div className="p-5 border-b border-slate-100 bg-gradient-to-r from-slate-50 via-white to-emerald-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#39A900] text-white flex items-center justify-center shadow-xs shrink-0">
            <HardDrive className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-slate-900 font-display">
                Almacenamiento en Firebase Storage
              </h3>
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusBadge.bg}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${statusBadge.dot}`} />
                <StatusIcon className="w-3 h-3" />
                {statusBadge.label}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 font-mono">
              Bucket: <span className="text-slate-700 font-medium">{currentStats.bucket}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            onClick={() => fetchStats(true)}
            disabled={isRefreshing}
            className="p-2 text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-60 shadow-2xs"
            title="Recalcular métricas en tiempo real"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#39A900]' : ''}`} />
            <span className="hidden sm:inline">Actualizar</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="px-5 py-2.5 bg-rose-50 border-b border-rose-200 text-xs text-rose-700 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Main KPI Cards */}
      <div className="p-5 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {/* Card 1: Espacio en este Muro */}
          <div className="p-4 rounded-xl border border-emerald-100 bg-emerald-50/40 relative overflow-hidden">
            <div className="flex items-center justify-between text-xs text-emerald-800 font-semibold mb-1">
              <span>Evidencias de este Muro</span>
              <Layers className="w-4 h-4 text-[#39A900]" />
            </div>
            <div className="text-2xl font-black text-slate-900 font-display">
              {currentStats.boardUsedFormatted}
            </div>
            <div className="text-[11px] text-slate-500 mt-1 flex items-center justify-between">
              <span>{currentStats.boardEvidenceCount} entregas registradas</span>
              <span className="font-bold text-emerald-700">
                {currentStats.boardUsagePercentage}% del cupo
              </span>
            </div>
          </div>

          {/* Card 2: Uso Global del Proyecto */}
          <div className="p-4 rounded-xl border border-blue-100 bg-blue-50/40 relative overflow-hidden">
            <div className="flex items-center justify-between text-xs text-blue-800 font-semibold mb-1">
              <span>Uso Total del Proyecto</span>
              <Cloud className="w-4 h-4 text-blue-600" />
            </div>
            <div className="text-2xl font-black text-slate-900 font-display">
              {currentStats.projectUsedFormatted}
            </div>
            <div className="text-[11px] text-slate-500 mt-1 flex items-center justify-between">
              <span>{currentStats.totalEvidenceCount} archivos globales</span>
              <span className="font-bold text-blue-700">
                {currentStats.projectUsagePercentage}% ocupado
              </span>
            </div>
          </div>

          {/* Card 3: Límite Total Disponible */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 relative overflow-hidden">
            <div className="flex items-center justify-between text-xs text-slate-700 font-semibold mb-1">
              <span>Límite Total Disponible</span>
              <Database className="w-4 h-4 text-slate-600" />
            </div>
            <div className="text-2xl font-black text-slate-900 font-display">
              {currentStats.totalLimitFormatted}
            </div>
            <div className="text-[11px] text-slate-500 mt-1 flex items-center justify-between">
              <span className="text-emerald-700 font-bold">{currentStats.projectFreeFormatted} libres</span>
              <span className="text-[10px] uppercase font-bold text-slate-400">Firebase Storage</span>
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-700 flex items-center gap-1.5">
              <span>Progreso de Ocupación del Proyecto</span>
              <span className="text-slate-400 font-normal">({currentStats.projectUsedFormatted} de {currentStats.totalLimitFormatted})</span>
            </span>
            <span className="font-black text-slate-900">{currentStats.projectUsagePercentage}%</span>
          </div>

          <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden p-0.5 border border-slate-200 relative">
            <div
              className="h-full rounded-full transition-all duration-500 bg-gradient-to-r from-[#39A900] via-[#5ec91e] to-emerald-500"
              style={{ width: `${Math.max(2, Math.min(100, currentStats.projectUsagePercentage))}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[10px] text-slate-400 px-0.5">
            <span>0 GB</span>
            <span>1.25 GB (25%)</span>
            <span>2.5 GB (50%)</span>
            <span>3.75 GB (75%)</span>
            <span>5.0 GB (Límite)</span>
          </div>
        </div>

        {/* Breakdown by Evidence Type */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <span>Espacio Ocupado por Tipo de Evidencia</span>
              <span className="text-slate-400 font-normal">({board.title})</span>
            </h4>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
            {/* Imágenes */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/70 hover:border-emerald-300 transition-colors">
              <div className="w-7 h-7 rounded-lg bg-emerald-100 text-[#39A900] flex items-center justify-center mb-2">
                <ImageIcon className="w-4 h-4" />
              </div>
              <p className="text-[11px] font-bold text-slate-800">Imágenes</p>
              <p className="text-xs font-black text-slate-900 mt-0.5">{currentStats.byType.images.formatted}</p>
              <p className="text-[10px] text-slate-400 mt-0.5">{currentStats.byType.images.count} archivos</p>
            </div>

            {/* Documentos */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/70 hover:border-blue-300 transition-colors">
              <div className="w-7 h-7 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center mb-2">
                <FileText className="w-4 h-4" />
              </div>
              <p className="text-[11px] font-bold text-slate-800">Documentos</p>
              <p className="text-xs font-black text-slate-900 mt-0.5">{currentStats.byType.documents.formatted}</p>
              <p className="text-[10px] text-slate-400 mt-0.5">{currentStats.byType.documents.count} PDFs / guías</p>
            </div>

            {/* Videos */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/70 hover:border-amber-300 transition-colors">
              <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center mb-2">
                <Video className="w-4 h-4" />
              </div>
              <p className="text-[11px] font-bold text-slate-800">Videos</p>
              <p className="text-xs font-black text-slate-900 mt-0.5">{currentStats.byType.videos.formatted}</p>
              <p className="text-[10px] text-slate-400 mt-0.5">{currentStats.byType.videos.count} clips</p>
            </div>

            {/* Audios */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/70 hover:border-purple-300 transition-colors">
              <div className="w-7 h-7 rounded-lg bg-purple-100 text-purple-600 flex items-center justify-center mb-2">
                <Music className="w-4 h-4" />
              </div>
              <p className="text-[11px] font-bold text-slate-800">Audios</p>
              <p className="text-xs font-black text-slate-900 mt-0.5">{currentStats.byType.audios.formatted}</p>
              <p className="text-[10px] text-slate-400 mt-0.5">{currentStats.byType.audios.count} notas de voz</p>
            </div>

            {/* Enlaces */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/70 hover:border-teal-300 transition-colors">
              <div className="w-7 h-7 rounded-lg bg-teal-100 text-teal-600 flex items-center justify-center mb-2">
                <LinkIcon className="w-4 h-4" />
              </div>
              <p className="text-[11px] font-bold text-slate-800">Enlaces</p>
              <p className="text-xs font-black text-slate-900 mt-0.5">0 B</p>
              <p className="text-[10px] text-teal-600 font-medium mt-0.5">Cero cuota</p>
            </div>

            {/* Otros */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/70 hover:border-slate-300 transition-colors">
              <div className="w-7 h-7 rounded-lg bg-slate-200 text-slate-600 flex items-center justify-center mb-2">
                <Archive className="w-4 h-4" />
              </div>
              <p className="text-[11px] font-bold text-slate-800">Otros</p>
              <p className="text-xs font-black text-slate-900 mt-0.5">{currentStats.byType.other.formatted}</p>
              <p className="text-[10px] text-slate-400 mt-0.5">{currentStats.byType.other.count} archivos</p>
            </div>
          </div>
        </div>

        {/* Integration Footer with Google Drive / Best practices */}
        <div className="p-4 bg-slate-50/80 rounded-xl border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 mt-0.5">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900">
                Almacenamiento Seguro e Institucional SENA
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                Toda evidencia subida por aprendices se asocia al proyecto Firebase <span className="font-mono text-slate-700">{currentStats.projectId}</span>. Para archivos de gran tamaño o copias institucionales, puedes sincronizar directamente con Google Drive.
              </p>
            </div>
          </div>

          {onOpenGoogleDrive && (
            <button
              onClick={onOpenGoogleDrive}
              className="px-3.5 py-2 bg-white hover:bg-slate-100 text-blue-600 hover:text-blue-700 border border-blue-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors shadow-2xs shrink-0"
            >
              <FolderSync className="w-4 h-4" />
              <span>Respaldar en Google Drive</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
