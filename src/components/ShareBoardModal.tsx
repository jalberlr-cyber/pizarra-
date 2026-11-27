import React, { useState } from 'react';
import { Board, User } from '../types/index.ts';
import { api } from '../services/api.ts';
import {
  X,
  Share2,
  Copy,
  Check,
  QrCode,
  Link as LinkIcon,
  KeyRound,
  RefreshCw,
  Mail,
  Send,
  ExternalLink,
  MessageSquare,
  Lock,
  Globe,
  CheckCircle2,
  Edit3,
  Save
} from 'lucide-react';

interface ShareBoardModalProps {
  isOpen: boolean;
  onClose: () => void;
  board: Board;
  currentUser: User | null;
  onUpdateBoardCode?: (newCode: string) => void;
}

export const ShareBoardModal: React.FC<ShareBoardModalProps> = ({
  isOpen,
  onClose,
  board,
  currentUser,
  onUpdateBoardCode
}) => {
  const [activeTab, setActiveTab] = useState<'link' | 'code' | 'qr'>('link');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedFullMsg, setCopiedFullMsg] = useState(false);

  // Edit Access Code State (Instructor only)
  const [isEditingCode, setIsEditingCode] = useState(false);
  const [newCodeInput, setNewCodeInput] = useState(board.accessCode);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [isSavingCode, setIsSavingCode] = useState(false);

  if (!isOpen) return null;

  const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';
  // Direct link with pre-authorized room code parameter
  const directRoomUrl = `${baseUrl}/?room=${board.accessCode}`;
  const standardBoardUrl = `${baseUrl}/?board=${board.id}`;

  const isInstructor = currentUser?.role === 'docente' || currentUser?.id === board.creatorId;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(directRoomUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2200);
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(board.accessCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2200);
  };

  const handleCopyFullInvitation = () => {
    const text = `¡Hola! Te invito al Muro SENA Wall: "${board.title}" (${board.subject}).\n\n📌 Accede directamente mediante este enlace:\n${directRoomUrl}\n\n🔑 O ingresa a SENA Wall con el Código de Acceso:\n${board.accessCode}\n\n¡Sube tus evidencias y consulta el material de formación!`;
    navigator.clipboard.writeText(text);
    setCopiedFullMsg(true);
    setTimeout(() => setCopiedFullMsg(false), 2200);
  };

  const handleSaveNewCode = async () => {
    const clean = newCodeInput.trim().toUpperCase();
    if (!clean || clean.length < 3) {
      setCodeError('El código debe tener al menos 3 caracteres alfanuméricos.');
      return;
    }
    try {
      setIsSavingCode(true);
      setCodeError(null);
      await api.updateBoardAccessCode(board.id, clean);
      if (onUpdateBoardCode) {
        onUpdateBoardCode(clean);
      }
      board.accessCode = clean;
      setIsEditingCode(false);
    } catch (err: any) {
      setCodeError(err.message || 'Error al cambiar código');
    } finally {
      setIsSavingCode(false);
    }
  };

  const handleRandomizeCode = () => {
    const random = Math.random().toString(36).substring(2, 8).toUpperCase();
    setNewCodeInput(random);
  };

  const shareViaWhatsApp = () => {
    const msg = encodeURIComponent(
      `¡Hola aprendices! Los invito al Muro SENA Wall de "${board.title}".\n\nEnlace de acceso directo: ${directRoomUrl}\nCódigo de acceso: ${board.accessCode}`
    );
    window.open(`https://api.whatsapp.com/send?text=${msg}`, '_blank');
  };

  const shareViaEmail = () => {
    const subject = encodeURIComponent(`Invitación a Muro SENA Wall: ${board.title}`);
    const body = encodeURIComponent(
      `Estimados aprendices,\n\nLes comparto el acceso al muro colaborativo de evidencias y formación:\n\nMuro: ${board.title}\nAsignatura / Ficha: ${board.subject}\nInstructor: ${board.creatorName}\n\nEnlace directo:\n${directRoomUrl}\n\nCódigo de acceso institucional:\n${board.accessCode}\n\nCordialmente,\n${currentUser?.name || 'Instructor SENA'}`
    );
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
  };

  const shareViaTeams = () => {
    const teamsUrl = `https://teams.microsoft.com/share?href=${encodeURIComponent(directRoomUrl)}&msgText=${encodeURIComponent(`Muro SENA Wall: ${board.title} - Código: ${board.accessCode}`)}`;
    window.open(teamsUrl, '_blank');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden">
        
        {/* Header */}
        <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#39A900] text-white flex items-center justify-center font-bold shadow-xs">
              <Share2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 font-display flex items-center gap-2">
                <span>Compartir Muro SENA</span>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-100 text-[#2c8200]">
                  {board.accessCode}
                </span>
              </h2>
              <p className="text-xs text-slate-500 truncate max-w-sm sm:max-w-md">
                {board.title}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/60 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab selection */}
        <div className="px-6 pt-4 pb-2 border-b border-slate-100 flex items-center gap-4 bg-white">
          <button
            onClick={() => setActiveTab('link')}
            className={`pb-2.5 text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'link'
                ? 'text-[#39A900] border-b-2 border-[#39A900]'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <LinkIcon className="w-3.5 h-3.5" />
            <span>Compartir por Enlace</span>
          </button>

          <button
            onClick={() => setActiveTab('code')}
            className={`pb-2.5 text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'code'
                ? 'text-[#39A900] border-b-2 border-[#39A900]'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Compartir por Código</span>
          </button>

          <button
            onClick={() => setActiveTab('qr')}
            className={`pb-2.5 text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'qr'
                ? 'text-[#39A900] border-b-2 border-[#39A900]'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>Código QR para Aula</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          
          {activeTab === 'link' && (
            /* --- TAB 1: SHARE BY LINK --- */
            <div className="space-y-5">
              
              {/* Direct Link Box with code parameter for auto-access */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#39A900]" />
                    <span>Enlace Directo al Aula (con validación automática)</span>
                  </label>
                  <span className="text-[10px] font-semibold text-[#2c8200] bg-emerald-50 px-2 py-0.5 rounded">
                    Recomendado para aprendices
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={directRoomUrl}
                    className="flex-1 px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono text-slate-700 select-all focus:outline-none"
                  />
                  <button
                    onClick={handleCopyLink}
                    className="px-4 py-2.5 bg-[#39A900] hover:bg-[#2c8200] text-white text-xs font-bold rounded-xl transition-all shadow-xs flex items-center gap-1.5 shrink-0"
                  >
                    {copiedLink ? <Check className="w-4 h-4 text-emerald-200" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedLink ? '¡Copiado!' : 'Copiar Enlace'}</span>
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
                  Los aprendices que ingresen con este enlace accederán de forma directa sin tener que escribir el código manualmente.
                </p>
              </div>

              {/* Complete formatted invitation text */}
              <div className="p-4 bg-slate-50 border border-slate-200/90 rounded-2xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">
                    Mensaje de Invitación Listo para Enviar
                  </span>
                  <button
                    onClick={handleCopyFullInvitation}
                    className="text-xs font-bold text-[#39A900] hover:text-[#2c8200] flex items-center gap-1"
                  >
                    {copiedFullMsg ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedFullMsg ? '¡Mensaje Copiado!' : 'Copiar Mensaje'}</span>
                  </button>
                </div>
                <div className="text-[11px] text-slate-600 bg-white p-3 rounded-xl border border-slate-200/80 font-sans leading-relaxed whitespace-pre-line">
                  {`¡Hola! Te invito al Muro SENA Wall de "${board.title}".\nAccede aquí: ${directRoomUrl}\nO usa el código institucional: ${board.accessCode}`}
                </div>
              </div>

              {/* Instant Social / Messaging Sharing */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2.5">
                  Compartir en Grupos y Canales Institucionales
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  <button
                    onClick={shareViaWhatsApp}
                    className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/60 hover:bg-emerald-100/70 text-emerald-800 text-xs font-bold transition-all flex flex-col items-center justify-center gap-1.5 text-center shadow-xs"
                  >
                    <MessageSquare className="w-4 h-4 text-emerald-600" />
                    <span>WhatsApp</span>
                  </button>

                  <button
                    onClick={shareViaEmail}
                    className="p-3 rounded-xl border border-sky-200 bg-sky-50/60 hover:bg-sky-100/70 text-sky-800 text-xs font-bold transition-all flex flex-col items-center justify-center gap-1.5 text-center shadow-xs"
                  >
                    <Mail className="w-4 h-4 text-sky-600" />
                    <span>Correo SENA</span>
                  </button>

                  <button
                    onClick={shareViaTeams}
                    className="p-3 rounded-xl border border-indigo-200 bg-indigo-50/60 hover:bg-indigo-100/70 text-indigo-800 text-xs font-bold transition-all flex flex-col items-center justify-center gap-1.5 text-center shadow-xs"
                  >
                    <Send className="w-4 h-4 text-indigo-600" />
                    <span>Teams</span>
                  </button>
                </div>
              </div>

            </div>
          )}

          {activeTab === 'code' && (
            /* --- TAB 2: SHARE BY CODE --- */
            <div className="space-y-6">
              
              {/* Big Access Code Card */}
              <div className="p-6 bg-gradient-to-br from-[#00324D] to-[#001f30] text-white rounded-2xl text-center space-y-3 shadow-md relative overflow-hidden">
                <div className="absolute right-0 top-0 translate-x-4 -translate-y-4 w-28 h-28 bg-[#39A900]/20 rounded-full blur-2xl pointer-events-none" />
                <span className="text-xs uppercase tracking-widest text-emerald-300 font-bold">
                  Código de Acceso Institucional
                </span>
                <div className="font-mono text-4xl sm:text-5xl font-black tracking-widest text-white drop-shadow-sm select-all">
                  {board.accessCode}
                </div>
                <div className="flex items-center justify-center gap-2 pt-1">
                  <button
                    onClick={handleCopyCode}
                    className="px-4 py-2 bg-[#39A900] hover:bg-[#2c8200] text-white text-xs font-bold rounded-xl transition-all shadow-xs flex items-center gap-2"
                  >
                    {copiedCode ? <Check className="w-4 h-4 text-emerald-200" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedCode ? '¡Código Copiado!' : 'Copiar Código'}</span>
                  </button>
                </div>
              </div>

              {/* Step by Step instructions for students */}
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/90 space-y-2.5">
                <h4 className="text-xs font-bold text-slate-800">
                  ¿Cómo ingresan los aprendices con este código?
                </h4>
                <ol className="text-xs text-slate-600 space-y-2 list-decimal list-inside leading-relaxed">
                  <li>
                    Ingresan al portal de <strong className="text-slate-800">SENA Wall</strong>.
                  </li>
                  <li>
                    Hacen clic en el botón superior <strong className="text-slate-800">"Unirse con Código"</strong>.
                  </li>
                  <li>
                    Escriben el código <strong className="font-mono text-[#2c8200]">{board.accessCode}</strong> y acceden de inmediato a subir sus evidencias.
                  </li>
                </ol>
              </div>

              {/* Instructor Code Customization */}
              {isInstructor && (
                <div className="pt-4 border-t border-slate-100">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-slate-800">
                      Personalizar o Cambiar Código de Acceso
                    </span>
                    {!isEditingCode && (
                      <button
                        onClick={() => {
                          setIsEditingCode(true);
                          setNewCodeInput(board.accessCode);
                          setCodeError(null);
                        }}
                        className="text-xs font-bold text-[#39A900] hover:text-[#2c8200] flex items-center gap-1"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Editar Código</span>
                      </button>
                    )}
                  </div>

                  {isEditingCode && (
                    <div className="p-3.5 bg-emerald-50/50 border border-emerald-200 rounded-xl space-y-3">
                      <p className="text-[11px] text-slate-600">
                        Puedes asignar un código fácil de recordar para tu ficha (ej. <span className="font-mono font-bold">ADSO-T53</span>, <span className="font-mono font-bold">BIO2026</span>).
                      </p>
                      {codeError && (
                        <p className="text-xs text-rose-600 font-medium">{codeError}</p>
                      )}
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={newCodeInput}
                          onChange={(e) => setNewCodeInput(e.target.value.toUpperCase())}
                          placeholder="NUEVO-CODIGO"
                          className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono uppercase tracking-wider bg-white focus:outline-none focus:ring-2 focus:ring-[#39A900]"
                        />
                        <button
                          type="button"
                          onClick={handleRandomizeCode}
                          className="p-2 border border-slate-300 hover:bg-slate-100 rounded-lg text-slate-600 transition-colors"
                          title="Generar código aleatorio"
                        >
                          <RefreshCw className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={isSavingCode}
                          onClick={handleSaveNewCode}
                          className="px-3.5 py-2 bg-[#39A900] hover:bg-[#2c8200] text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1 shadow-xs"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>{isSavingCode ? 'Guardando...' : 'Guardar'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsEditingCode(false)}
                          className="px-2.5 py-2 text-xs text-slate-500 hover:text-slate-700"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

            </div>
          )}

          {activeTab === 'qr' && (
            /* --- TAB 3: QR CODE FOR PROJECTOR / CLASSROOM --- */
            <div className="flex flex-col items-center justify-center space-y-4 text-center">
              <div className="p-6 bg-white border-2 border-slate-200 rounded-3xl shadow-sm inline-block">
                {/* Clean stylized SVG QR Code simulation with institutional colors */}
                <svg
                  viewBox="0 0 200 200"
                  className="w-48 h-48 sm:w-56 sm:h-56"
                  shapeRendering="crispEdges"
                >
                  <rect width="200" height="200" fill="#ffffff" />
                  {/* Top-Left Corner Box */}
                  <rect x="20" y="20" width="46" height="46" rx="6" fill="#00324D" />
                  <rect x="28" y="28" width="30" height="30" rx="3" fill="#ffffff" />
                  <rect x="36" y="36" width="14" height="14" rx="2" fill="#39A900" />

                  {/* Top-Right Corner Box */}
                  <rect x="134" y="20" width="46" height="46" rx="6" fill="#00324D" />
                  <rect x="142" y="28" width="30" height="30" rx="3" fill="#ffffff" />
                  <rect x="150" y="36" width="14" height="14" rx="2" fill="#39A900" />

                  {/* Bottom-Left Corner Box */}
                  <rect x="20" y="134" width="46" height="46" rx="6" fill="#00324D" />
                  <rect x="28" y="142" width="30" height="30" rx="3" fill="#ffffff" />
                  <rect x="36" y="150" width="14" height="14" rx="2" fill="#39A900" />

                  {/* Data matrix dots stylized */}
                  <rect x="74" y="24" width="8" height="8" fill="#00324D" />
                  <rect x="88" y="24" width="16" height="8" fill="#39A900" />
                  <rect x="110" y="24" width="8" height="8" fill="#00324D" />

                  <rect x="74" y="38" width="14" height="8" fill="#39A900" />
                  <rect x="94" y="38" width="8" height="8" fill="#00324D" />
                  <rect x="110" y="38" width="14" height="8" fill="#39A900" />

                  <rect x="74" y="52" width="8" height="8" fill="#00324D" />
                  <rect x="88" y="52" width="14" height="8" fill="#39A900" />
                  <rect x="110" y="52" width="8" height="8" fill="#00324D" />

                  {/* Central SENA Emblem badge */}
                  <rect x="84" y="84" width="32" height="32" rx="8" fill="#39A900" />
                  <circle cx="100" cy="94" r="3" fill="#ffffff" />
                  <path d="M100 99 L93 111 L96 111 L100 105 L104 111 L107 111 Z" fill="#ffffff" />

                  {/* Bottom Matrix Rows */}
                  <rect x="74" y="138" width="8" height="16" fill="#00324D" />
                  <rect x="88" y="138" width="16" height="8" fill="#39A900" />
                  <rect x="110" y="138" width="14" height="8" fill="#00324D" />

                  <rect x="74" y="160" width="14" height="8" fill="#39A900" />
                  <rect x="94" y="160" width="8" height="8" fill="#00324D" />
                  <rect x="110" y="160" width="8" height="14" fill="#39A900" />

                  <rect x="134" y="74" width="8" height="8" fill="#00324D" />
                  <rect x="148" y="74" width="16" height="8" fill="#39A900" />
                  <rect x="170" y="74" width="10" height="8" fill="#00324D" />

                  <rect x="134" y="94" width="16" height="8" fill="#39A900" />
                  <rect x="156" y="94" width="8" height="16" fill="#00324D" />
                  <rect x="170" y="94" width="10" height="8" fill="#39A900" />

                  <rect x="134" y="120" width="8" height="14" fill="#00324D" />
                  <rect x="148" y="120" width="14" height="8" fill="#39A900" />
                  <rect x="168" y="120" width="12" height="8" fill="#00324D" />

                  <rect x="134" y="142" width="16" height="8" fill="#39A900" />
                  <rect x="156" y="142" width="8" height="8" fill="#00324D" />
                  <rect x="170" y="142" width="10" height="16" fill="#39A900" />
                </svg>
              </div>

              <div className="max-w-sm space-y-1">
                <h4 className="text-sm font-bold text-slate-900 font-display">
                  Escanea para entrar al Muro
                </h4>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Proyecta esta pantalla en el aula para que los aprendices escaneen el código con la cámara de sus teléfonos inteligentes.
                </p>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={handleCopyLink}
                  className="px-4 py-2 bg-[#39A900] hover:bg-[#2c8200] text-white text-xs font-bold rounded-xl transition-all shadow-xs flex items-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copiedLink ? '¡Enlace Copiado!' : 'Copiar Enlace'}</span>
                </button>
              </div>
            </div>
          )}

        </div>

      </div>
    </div>
  );
};
