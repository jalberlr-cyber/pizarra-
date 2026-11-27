import React, { useState } from 'react';
import { Board, LearningMaterial, User } from '../types/index.ts';
import {
  X,
  FileText,
  Video,
  BookOpen,
  Download,
  ExternalLink,
  Plus,
  Play,
  Trash2,
  Clock,
  Award,
  CheckCircle2,
  Search
} from 'lucide-react';

interface LearningMaterialsModalProps {
  isOpen: boolean;
  onClose: () => void;
  board: Board;
  materials: LearningMaterial[];
  currentUser: User | null;
  onAddMaterial?: () => void;
  onDeleteMaterial?: (id: string) => Promise<void>;
}

export const LearningMaterialsModal: React.FC<LearningMaterialsModalProps> = ({
  isOpen,
  onClose,
  board,
  materials,
  currentUser,
  onAddMaterial,
  onDeleteMaterial
}) => {
  const [activeTab, setActiveTab] = useState<'all' | 'guia' | 'video' | 'material'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedVideo, setSelectedVideo] = useState<LearningMaterial | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  if (!isOpen) return null;

  const isAdmin = currentUser?.role === 'admin' || currentUser?.userType === 'admin';
  const isInstructor = currentUser?.role === 'docente' || currentUser?.userType === 'instructor';
  const canManage = isAdmin || isInstructor || currentUser?.id === board.creatorId;

  // Filter materials for this board or global
  const boardMaterials = materials.filter((m) => {
    const matchesBoard = !m.boardId || m.boardId === board.id || m.boardId === 'all';
    if (!matchesBoard) return false;

    if (activeTab !== 'all' && m.type !== activeTab) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = m.title.toLowerCase().includes(q);
      const matchDesc = m.description.toLowerCase().includes(q);
      const matchComp = m.competencia?.toLowerCase().includes(q);
      if (!matchTitle && !matchDesc && !matchComp) return false;
    }

    return true;
  });

  const getYouTubeEmbedUrl = (url?: string) => {
    if (!url) return null;
    const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
    return match ? `https://www.youtube.com/embed/${match[1]}?autoplay=1` : null;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        
        {/* Header */}
        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#39A900] text-white flex items-center justify-center font-bold shadow-xs">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 font-display flex items-center gap-2">
                <span>Material de Formación & Guías de Aprendizaje</span>
                <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-[#2c8200]">
                  {boardMaterials.length} recursos
                </span>
              </h2>
              <p className="text-xs text-slate-500">
                Muro: <span className="font-semibold text-slate-700">{board.title}</span> · Acceso libre para instructores y aprendices
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {canManage && onAddMaterial && (
              <button
                onClick={onAddMaterial}
                className="px-3 py-1.5 text-xs font-bold text-white bg-[#39A900] hover:bg-[#2c8200] rounded-lg transition-colors flex items-center gap-1.5 shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Subir Material</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/60 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className="px-5 py-3 border-b border-slate-100 bg-white flex flex-col sm:flex-row items-center justify-between gap-3">
          {/* Segmented Type Control */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs w-full sm:w-auto">
            <button
              onClick={() => setActiveTab('all')}
              className={`px-3 py-1.5 rounded-md transition-colors ${
                activeTab === 'all'
                  ? 'bg-white text-slate-900 shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Todos ({materials.filter(m => !m.boardId || m.boardId === board.id).length})
            </button>
            <button
              onClick={() => setActiveTab('guia')}
              className={`px-3 py-1.5 rounded-md transition-colors flex items-center gap-1 ${
                activeTab === 'guia'
                  ? 'bg-white text-[#39A900] shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5 text-[#39A900]" />
              <span>Guías de Aprendizaje</span>
            </button>
            <button
              onClick={() => setActiveTab('video')}
              className={`px-3 py-1.5 rounded-md transition-colors flex items-center gap-1 ${
                activeTab === 'video'
                  ? 'bg-white text-rose-700 shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Video className="w-3.5 h-3.5 text-rose-600" />
              <span>Videos & Clases</span>
            </button>
            <button
              onClick={() => setActiveTab('material')}
              className={`px-3 py-1.5 rounded-md transition-colors flex items-center gap-1 ${
                activeTab === 'material'
                  ? 'bg-white text-[#00324D] shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 text-[#00324D]" />
              <span>Material Técnico</span>
            </button>
          </div>

          {/* Search Box */}
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                placeholder="Buscar por guía o competencia..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs text-slate-900 bg-white font-medium placeholder:text-slate-500 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#39A900]"
              />
          </div>
        </div>

        {/* Video Player Embed Modal if a video is clicked */}
        {selectedVideo && (
          <div className="p-4 bg-slate-950 border-b border-slate-800 text-white">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <span className="text-rose-500 font-bold text-xs uppercase tracking-wider flex items-center gap-1">
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Reproduciendo Video
                </span>
                <span className="text-xs font-medium text-slate-300 truncate max-w-md">
                  {selectedVideo.title}
                </span>
              </div>
              <button
                onClick={() => setSelectedVideo(null)}
                className="text-xs text-slate-400 hover:text-white bg-slate-800 px-2 py-1 rounded"
              >
                Cerrar Reproductor ✕
              </button>
            </div>
            {getYouTubeEmbedUrl(selectedVideo.url) ? (
              <div className="aspect-video w-full max-h-72 rounded-lg overflow-hidden bg-black">
                <iframe
                  src={getYouTubeEmbedUrl(selectedVideo.url)!}
                  title={selectedVideo.title}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            ) : (
              <div className="p-6 bg-slate-900 rounded-lg text-center">
                <p className="text-xs text-slate-300 mb-2">Enlace multimedia externo:</p>
                <a
                  href={selectedVideo.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#39A900] text-white rounded-lg text-xs font-bold hover:bg-[#2c8200]"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Abrir en nueva pestaña</span>
                </a>
              </div>
            )}
          </div>
        )}

        {/* Material Cards List */}
        <div className="p-6 overflow-y-auto space-y-4 flex-1 bg-slate-50">
          {boardMaterials.length === 0 ? (
            <div className="py-16 text-center border-2 border-dashed border-slate-200 rounded-xl bg-white p-6">
              <BookOpen className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <p className="text-sm font-bold text-slate-700">No hay materiales de formación registrados</p>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                Los instructores pueden subir guías de aprendizaje en PDF, enlaces a videos y manuales técnicos para este muro.
              </p>
              {canManage && onAddMaterial && (
                <button
                  onClick={onAddMaterial}
                  className="mt-4 px-4 py-2 text-xs font-bold text-white bg-[#39A900] hover:bg-[#2c8200] rounded-lg transition-colors inline-flex items-center gap-1.5 shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  <span>Subir Primer Material Pedagógico</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {boardMaterials.map((item) => {
                const isGuia = item.type === 'guia';
                const isVid = item.type === 'video';

                return (
                  <div
                    key={item.id}
                    className="bg-white rounded-xl border border-slate-200/90 shadow-xs hover:shadow-md transition-all p-4 flex flex-col justify-between"
                  >
                    <div>
                      {/* Top Type & Duration Bar */}
                      <div className="flex items-center justify-between gap-2 mb-2">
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

                      {/* Competence & Ficha info */}
                      {item.competencia && (
                        <div className="mb-3 text-[11px] text-slate-500 flex items-start gap-1 bg-slate-50 p-2 rounded-lg border border-slate-100">
                          <Award className="w-3.5 h-3.5 text-[#39A900] shrink-0 mt-0.5" />
                          <span className="line-clamp-2">
                            <strong className="text-slate-700">Competencia:</strong> {item.competencia}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Footer Actions */}
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 mt-2">
                      <span className="text-[10px] text-slate-400" title={item.authorName}>
                        Por {item.authorName}
                      </span>

                      <div className="flex items-center gap-1.5 flex-wrap justify-end">
                        {isVid ? (
                          <>
                            {getYouTubeEmbedUrl(item.url) && (
                              <button
                                onClick={() => setSelectedVideo(item)}
                                className="px-3 py-1.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors flex items-center gap-1 shadow-xs"
                              >
                                <Play className="w-3.5 h-3.5 fill-current" />
                                <span>Ver Video</span>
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
                              download={item.fileName || 'guia_aprendizaje_sena.pdf'}
                              className="px-3 py-1.5 text-xs font-bold text-white bg-[#39A900] hover:bg-[#2c8200] rounded-lg transition-colors flex items-center gap-1 shadow-xs"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Descargar Archivo</span>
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

                        {canManage && onDeleteMaterial && (
                          deletingId === item.id ? (
                            <div className="flex items-center gap-1 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-lg animate-in fade-in duration-150">
                              <span className="text-[10px] font-bold text-rose-700">¿Eliminar?</span>
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteMaterial(item.id);
                                  setDeletingId(null);
                                }}
                                className="px-1.5 py-0.5 bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold rounded shadow-2xs transition-colors"
                              >
                                Sí
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingId(null)}
                                className="px-1.5 py-0.5 bg-slate-200 hover:bg-slate-300 text-slate-700 text-[10px] font-semibold rounded transition-colors"
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setDeletingId(item.id)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                              title={isAdmin ? "Eliminar recurso (Administrador)" : "Eliminar recurso"}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="w-2 h-2 rounded-full bg-[#39A900]" />
            <span>Plataforma SENA Wall · Repositorio Didáctico Oficial</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors"
          >
            Cerrar Ventana
          </button>
        </div>

      </div>
    </div>
  );
};
