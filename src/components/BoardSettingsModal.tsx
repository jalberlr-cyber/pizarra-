import React, { useState } from 'react';
import { Board, Post, BoardLayout, BoardPrivacy, User } from '../types/index.ts';
import { StorageInfoPanel } from './StorageInfoPanel.tsx';
import {
  X,
  Settings,
  HardDrive,
  Sliders,
  Shield,
  Columns3,
  Flame,
  Snowflake,
  Key,
  Check,
  Copy,
  Save,
  Palette,
  AlertCircle
} from 'lucide-react';

interface BoardSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  board: Board;
  posts: Post[];
  currentUser: User | null;
  onUpdateBoard: (boardId: string, updates: Partial<Board>) => void;
  onOpenGoogleDrive?: () => void;
  initialTab?: 'storage' | 'general' | 'privacy' | 'columns';
}

export const BoardSettingsModal: React.FC<BoardSettingsModalProps> = ({
  isOpen,
  onClose,
  board,
  posts,
  currentUser,
  onUpdateBoard,
  onOpenGoogleDrive,
  initialTab = 'storage'
}) => {
  const [activeTab, setActiveTab] = useState<'storage' | 'general' | 'privacy' | 'columns'>(initialTab);

  // Form states for general settings
  const [title, setTitle] = useState(board.title);
  const [creatorName, setCreatorName] = useState(board.creatorName || '');
  const [subject, setSubject] = useState(board.subject);
  const [description, setDescription] = useState(board.description || '');
  const [announcement, setAnnouncement] = useState(board.announcement || '');
  const [privacy, setPrivacy] = useState<BoardPrivacy>(board.privacy || 'code');
  const [isFrozen, setIsFrozen] = useState<boolean>(board.isFrozen || false);
  const [frozenMessage, setFrozenMessage] = useState(
    board.frozenMessage || 'El periodo de recepción de evidencias ha finalizado.'
  );

  // Columns management
  const [columns, setColumns] = useState(board.columns || []);
  const [newColTitle, setNewColTitle] = useState('');

  const [copiedCode, setCopiedCode] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  if (!isOpen) return null;

  const isTeacher = currentUser?.role === 'docente' || currentUser?.id === board.creatorId;

  const handleCopyCode = () => {
    navigator.clipboard.writeText(board.accessCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleAddColumn = () => {
    if (!newColTitle.trim()) return;
    const newCol = {
      id: `col-${Date.now()}`,
      title: newColTitle.trim(),
      order: columns.length + 1
    };
    setColumns([...columns, newCol]);
    setNewColTitle('');
  };

  const handleRemoveColumn = (colId: string) => {
    if (columns.length <= 1) {
      return;
    }
    setColumns(columns.filter(c => c.id !== colId));
  };

  const handleSaveGeneral = () => {
    setIsSaving(true);
    try {
      onUpdateBoard(board.id, {
        title: title.trim(),
        creatorName: creatorName.trim() || board.creatorName,
        subject: subject.trim(),
        description: description.trim(),
        announcement: announcement.trim(),
        privacy,
        isFrozen,
        frozenMessage: isFrozen ? frozenMessage : undefined,
        columns
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
    } catch (err) {
      console.error('Error saving board settings:', err);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#39A900] text-white flex items-center justify-center shadow-xs shrink-0">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-slate-900 font-display">
                  Configuración del Muro
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#39A900]/10 text-[#39A900] border border-[#39A900]/20">
                  {board.accessCode}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {board.title} · {board.subject}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-200 bg-white px-6 overflow-x-auto gap-2">
          <button
            onClick={() => setActiveTab('storage')}
            className={`flex items-center gap-2 px-4 py-3 text-xs font-bold border-b-2 whitespace-nowrap transition-colors ${
              activeTab === 'storage'
                ? 'border-[#39A900] text-[#39A900] bg-emerald-50/40'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <HardDrive className="w-4 h-4 text-[#39A900]" />
            <span>Almacenamiento Firebase</span>
            <span className="ml-1 px-1.5 py-0.2 rounded text-[10px] bg-emerald-100 text-emerald-800 font-black">
              5.0 GB
            </span>
          </button>

          <button
            onClick={() => setActiveTab('general')}
            className={`flex items-center gap-2 px-4 py-3 text-xs font-bold border-b-2 whitespace-nowrap transition-colors ${
              activeTab === 'general'
                ? 'border-blue-600 text-blue-600 bg-blue-50/40'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sliders className="w-4 h-4" />
            <span>General & Competencia</span>
          </button>

          <button
            onClick={() => setActiveTab('privacy')}
            className={`flex items-center gap-2 px-4 py-3 text-xs font-bold border-b-2 whitespace-nowrap transition-colors ${
              activeTab === 'privacy'
                ? 'border-purple-600 text-purple-600 bg-purple-50/40'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Shield className="w-4 h-4" />
            <span>Seguridad & Recepción</span>
          </button>

          <button
            onClick={() => setActiveTab('columns')}
            className={`flex items-center gap-2 px-4 py-3 text-xs font-bold border-b-2 whitespace-nowrap transition-colors ${
              activeTab === 'columns'
                ? 'border-amber-600 text-amber-600 bg-amber-50/40'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Columns3 className="w-4 h-4" />
            <span>Columnas ({columns.length})</span>
          </button>
        </div>

        {/* Tab Body */}
        <div className="p-6 overflow-y-auto flex-1 bg-slate-50/50 space-y-6">
          {/* TAB 1: Storage Info Panel (REQUESTED) */}
          {activeTab === 'storage' && (
            <div className="space-y-4">
              <div className="p-4 bg-emerald-50/80 border border-emerald-200 rounded-xl flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-[#39A900] text-white flex items-center justify-center shrink-0 mt-0.5">
                  <HardDrive className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-emerald-950 uppercase tracking-wider">
                    Control de Capacidad y Archivos de Evidencias
                  </h4>
                  <p className="text-xs text-emerald-900/90 mt-0.5 leading-relaxed">
                    Este panel detalla el consumo real en <strong>Firebase Storage</strong> para el muro "{board.title}", calculando el tamaño de documentos, imágenes, audios y videos entregados por los aprendices frente al límite total asignado al proyecto.
                  </p>
                </div>
              </div>

              {/* Specialized Storage Info Component */}
              <StorageInfoPanel
                board={board}
                posts={posts}
                onOpenGoogleDrive={() => {
                  onClose();
                  if (onOpenGoogleDrive) onOpenGoogleDrive();
                }}
              />
            </div>
          )}

          {/* TAB 2: General Settings */}
          {activeTab === 'general' && (
            <div className="space-y-4 max-w-2xl bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Título del Muro
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 bg-white font-semibold placeholder:text-slate-500 focus:outline-hidden focus:ring-2 focus:ring-[#39A900] focus:border-transparent"
                  placeholder="Ej. Evidencias Fase Planeación ADSO"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Instructor / Creador del Muro
                </label>
                <input
                  type="text"
                  value={creatorName}
                  onChange={(e) => setCreatorName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 bg-white font-semibold placeholder:text-slate-500 focus:outline-hidden focus:ring-2 focus:ring-[#39A900] focus:border-transparent"
                  placeholder="Nombre y título del instructor creador..."
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Nombre que figura en la portada y tarjetas de este muro SENA ("Por [Nombre]").
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Competencia / Programa / Ficha SENA
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 bg-white font-semibold placeholder:text-slate-500 focus:outline-hidden focus:ring-2 focus:ring-[#39A900] focus:border-transparent"
                  placeholder="Ej. 220501096 - Desarrollo de Software · Ficha 2721450"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Descripción pedagógica
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 bg-white font-medium placeholder:text-slate-500 focus:outline-hidden focus:ring-2 focus:ring-[#39A900] focus:border-transparent"
                  placeholder="Describe los objetivos y alcance de las evidencias que se recopilarán..."
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Anuncio / Comunicado Destacado
                </label>
                <textarea
                  rows={2}
                  value={announcement}
                  onChange={(e) => setAnnouncement(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-[#39A900] focus:border-transparent bg-slate-50"
                  placeholder="Mensaje importante para los aprendices (ej. fecha límite de entrega)"
                />
              </div>
            </div>
          )}

          {/* TAB 3: Privacy and Freeze Controls */}
          {activeTab === 'privacy' && (
            <div className="space-y-4 max-w-2xl bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Código de Acceso del Muro
                </label>
                <div className="flex items-center gap-2">
                  <div className="px-4 py-2 bg-slate-100 rounded-xl border border-slate-200 font-mono text-sm font-bold text-slate-800 tracking-wider">
                    {board.accessCode}
                  </div>
                  <button
                    onClick={handleCopyCode}
                    className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCode ? 'Copiado' : 'Copiar Código'}</span>
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Modo de Privacidad
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPrivacy('code')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      privacy === 'code'
                        ? 'border-[#39A900] bg-emerald-50/50 ring-1 ring-[#39A900]'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <p className="text-xs font-bold text-slate-900">Con Código (Recomendado)</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">Ingreso con código de acceso SENA</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPrivacy('public')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      privacy === 'public'
                        ? 'border-[#39A900] bg-emerald-50/50 ring-1 ring-[#39A900]'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <p className="text-xs font-bold text-slate-900">Público</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">Cualquier usuario puede ver el muro</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPrivacy('invite')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      privacy === 'invite'
                        ? 'border-[#39A900] bg-emerald-50/50 ring-1 ring-[#39A900]'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <p className="text-xs font-bold text-slate-900">Restringido</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">Solo instructores de la ficha</p>
                  </button>
                </div>
              </div>

              {/* Congelación de Muro */}
              <div className="pt-3 border-t border-slate-100 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <span>Congelar Recepción de Evidencias</span>
                      {isFrozen && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-sky-800 border border-sky-200">
                          Congelado
                        </span>
                      )}
                    </label>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Al congelar el muro, los aprendices ya no podrán subir o modificar evidencias.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsFrozen(!isFrozen)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 ${
                      isFrozen
                        ? 'bg-sky-600 hover:bg-sky-700 text-white'
                        : 'bg-slate-200 hover:bg-slate-300 text-slate-800'
                    }`}
                  >
                    {isFrozen ? (
                      <>
                        <Snowflake className="w-3.5 h-3.5" />
                        <span>Descongelar</span>
                      </>
                    ) : (
                      <>
                        <Flame className="w-3.5 h-3.5" />
                        <span>Congelar Muro</span>
                      </>
                    )}
                  </button>
                </div>

                {isFrozen && (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Mensaje de cierre para los aprendices
                    </label>
                    <input
                      type="text"
                      value={frozenMessage}
                      onChange={(e) => setFrozenMessage(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-sky-200 text-xs bg-sky-50/50 text-sky-950 focus:outline-hidden"
                      placeholder="Ej. El plazo de recepción ha vencido. Revisión docente en curso."
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: Columns Management */}
          {activeTab === 'columns' && (
            <div className="space-y-4 max-w-2xl bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Columnas del Muro ({columns.length})
                </label>
                <div className="space-y-2">
                  {columns.map((col, index) => (
                    <div
                      key={col.id}
                      className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-lg bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-[11px]">
                          {index + 1}
                        </span>
                        <span className="font-bold text-slate-900">{col.title}</span>
                      </div>
                      <button
                        onClick={() => handleRemoveColumn(col.id)}
                        className="text-xs font-semibold text-rose-600 hover:text-rose-700 px-2 py-1 rounded hover:bg-rose-50"
                      >
                        Eliminar
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center gap-2">
                <input
                  type="text"
                  value={newColTitle}
                  onChange={(e) => setNewColTitle(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddColumn()}
                  placeholder="Nombre de la nueva columna (ej. Fase Ejecución)"
                  className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 bg-white font-semibold placeholder:text-slate-500 focus:outline-hidden focus:ring-2 focus:ring-[#39A900]"
                />
                <button
                  type="button"
                  onClick={handleAddColumn}
                  className="px-4 py-2 bg-[#39A900] hover:bg-[#2c8200] text-white text-xs font-bold rounded-xl transition-colors shadow-xs shrink-0"
                >
                  Agregar Columna
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="text-xs text-slate-500">
            {saveSuccess && (
              <span className="text-emerald-700 font-bold flex items-center gap-1.5 animate-in fade-in">
                <Check className="w-4 h-4 text-[#39A900]" />
                <span>Configuración guardada exitosamente.</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 rounded-xl transition-colors"
            >
              Cerrar
            </button>

            {activeTab !== 'storage' && (
              <button
                onClick={handleSaveGeneral}
                disabled={isSaving}
                className="px-5 py-2 bg-[#39A900] hover:bg-[#2c8200] text-white text-xs font-bold rounded-xl transition-colors shadow-xs flex items-center gap-1.5 disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                <span>{isSaving ? 'Guardando...' : 'Guardar Cambios'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
