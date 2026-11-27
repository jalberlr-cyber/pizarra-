import React, { useState } from 'react';
import { User, AppNotification } from '../types/index.ts';
import { LayoutGrid, Plus, ArrowLeftRight, Users, GraduationCap, BookOpen, UserCheck, LogOut, Shield, Compass } from 'lucide-react';
import { NotificationBell } from './NotificationBell.tsx';

interface HeaderProps {
  currentUser: User | null;
  users: User[];
  activeView: 'boards' | 'board-detail' | 'teacher-panel' | 'templates' | 'user-manager' | 'admin-panel';
  onNavigate: (view: 'boards' | 'teacher-panel' | 'templates' | 'user-manager' | 'admin-panel') => void;
  onSwitchUser: (userId: string) => void;
  onOpenCreateBoard: () => void;
  onOpenJoinBoard: () => void;
  onOpenAuthModal: (mode?: 'login' | 'register', role?: 'docente' | 'estudiante') => void;
  onLogout: () => void;
  onOpenGoogleWorkspace?: () => void;
  onOpenBrujula?: () => void;
  notifications?: AppNotification[];
  unreadCount?: number;
  totalBoards?: number;
  onNotificationRead?: (id: string) => void;
  onAllNotificationsRead?: () => void;
  onNotificationDeleted?: (id: string) => void;
  onNavigateToBoard?: (boardId: string, postId?: string) => void;
  onTriggerTestNotification?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentUser,
  users,
  activeView,
  onNavigate,
  onSwitchUser,
  onOpenCreateBoard,
  onOpenJoinBoard,
  onOpenAuthModal,
  onLogout,
  onOpenGoogleWorkspace,
  onOpenBrujula,
  notifications = [],
  unreadCount = 0,
  totalBoards,
  onNotificationRead = () => {},
  onAllNotificationsRead = () => {},
  onNotificationDeleted = () => {},
  onNavigateToBoard = () => {},
  onTriggerTestNotification
}) => {
  const [showUserDropdown, setShowUserDropdown] = useState(false);

  const isAdmin = currentUser?.userType === 'admin' ||
    currentUser?.role === 'admin' ||
    currentUser?.email === 'admin@sena.edu.co' ||
    currentUser?.email === 'jalberlr@gmail.com';
  const isInstructor = (currentUser?.userType === 'instructor' || currentUser?.role === 'docente') || isAdmin;

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        
        {/* Zone 1: SENA Wall brand with stylized apprentice emblem */}
        <button
          onClick={() => onNavigate('boards')}
          className="flex items-center gap-3 text-left focus:outline-none group"
        >
          <div className="w-10 h-10 rounded-xl bg-white border border-slate-200/80 p-1 flex items-center justify-center shadow-xs group-hover:border-[#39A900] transition-colors shrink-0">
            <img
              src="/assets/aistudio/images_20390431.png"
              alt="Logo SENA"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="leading-none">
            <div className="flex items-center gap-1.5">
              <span className="text-xl font-black tracking-tight text-slate-900 whitespace-nowrap font-display">
                SENA <span className="text-[#39A900]">Wall</span>
              </span>
            </div>
            <p className="text-[10px] text-slate-500 font-medium tracking-tight mt-0.5 hidden sm:block">
              Servicio Nacional de Aprendizaje
            </p>
          </div>
        </button>

        {/* Zone 2: Navigation Links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <button
            onClick={() => onNavigate('boards')}
            className={`whitespace-nowrap shrink-0 transition-colors py-1 flex items-center gap-1.5 ${
              activeView === 'boards' || activeView === 'board-detail'
                ? 'text-[#39A900] font-bold border-b-2 border-[#39A900]'
                : 'hover:text-slate-900'
            }`}
          >
            <span>{isAdmin ? 'Muros SENA (Todos)' : 'Mis Muros'}</span>
            {totalBoards !== undefined && (
              <span className="px-1.5 py-0.2 bg-[#39A900]/10 text-[#2c8200] text-[10px] font-bold rounded">
                {totalBoards}
              </span>
            )}
          </button>
          
          {isAdmin && (
            <button
              onClick={() => onNavigate('admin-panel')}
              className={`whitespace-nowrap shrink-0 transition-all py-1.5 px-3 rounded-xl flex items-center gap-1.5 ${
                activeView === 'admin-panel'
                  ? 'bg-[#00324D] text-white font-bold shadow-xs'
                  : 'text-amber-900 bg-amber-50 hover:bg-amber-100/80 border border-amber-200/90 font-bold'
              }`}
              title="Panel Exclusivo de Administración SENA (Supervisión de Muros Reales y Usuarios Registrados)"
            >
              <Shield className="w-3.5 h-3.5 text-amber-500" />
              <span>Panel Administrador</span>
              <span className={`px-1.5 py-0.2 rounded text-[10px] font-black ${
                activeView === 'admin-panel' ? 'bg-[#39A900] text-white' : 'bg-amber-200 text-amber-900'
              }`}>
                Control
              </span>
            </button>
          )}

          {isAdmin && (
            <button
              onClick={() => onNavigate('user-manager')}
              className={`whitespace-nowrap shrink-0 transition-colors py-1 flex items-center gap-1.5 ${
                activeView === 'user-manager'
                  ? 'text-[#00324D] font-bold border-b-2 border-[#00324D]'
                  : 'hover:text-slate-900 text-slate-700'
              }`}
            >
              <Users className="w-4 h-4 text-[#39A900]" />
              <span>Gestor de Usuarios</span>
              <span className="px-1.5 py-0.2 bg-[#00324D]/10 text-[#00324D] text-[10px] font-bold rounded">
                {users.length}
              </span>
            </button>
          )}

          <button
            onClick={() => onNavigate('templates')}
            className={`whitespace-nowrap shrink-0 transition-colors py-1 ${
              activeView === 'templates'
                ? 'text-[#39A900] font-bold border-b-2 border-[#39A900]'
                : 'hover:text-slate-900'
            }`}
          >
            Plantillas SENA
          </button>

          {isInstructor && (
            <button
              onClick={() => onNavigate('teacher-panel')}
              className={`whitespace-nowrap shrink-0 transition-colors py-1 flex items-center gap-1.5 ${
                activeView === 'teacher-panel'
                  ? 'text-[#00324D] font-bold border-b-2 border-[#00324D]'
                  : 'hover:text-slate-900'
              }`}
            >
              <span>Panel del Instructor</span>
              <span className="px-1.5 py-0.2 bg-[#00324D]/10 text-[#00324D] text-[10px] font-semibold rounded">
                Guías & Muros
              </span>
            </button>
          )}

          <button
            onClick={onOpenJoinBoard}
            className="whitespace-nowrap shrink-0 hover:text-slate-900 transition-colors text-slate-600"
          >
            Unirse con Código
          </button>

          {onOpenGoogleWorkspace && (
            <button
              onClick={onOpenGoogleWorkspace}
              className="whitespace-nowrap shrink-0 text-slate-700 hover:text-blue-600 font-semibold transition-colors flex items-center gap-1.5 py-1"
              title="Google Workspace: Drive, Docs, Sheets, Slides, Forms, Calendar, Chat, Picker"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              <span>Google Workspace</span>
            </button>
          )}

          {onOpenBrujula && (
            <button
              onClick={onOpenBrujula}
              className="whitespace-nowrap shrink-0 text-emerald-900 hover:text-emerald-950 font-bold transition-all flex items-center gap-1.5 py-1 px-3 rounded-lg bg-emerald-100/80 hover:bg-emerald-200 border border-emerald-300 shadow-2xs group"
              title="Brújula del Saber: Chatbot entrenador pedagógico con Gemini 3.8 Flash para aprendices"
            >
              <Compass className="w-4 h-4 text-[#39A900] group-hover:rotate-45 transition-transform" />
              <span>Brújula del Saber</span>
              <span className="px-1.5 py-0.2 bg-[#39A900] text-white text-[10px] font-black rounded-full">
                IA
              </span>
            </button>
          )}
        </nav>

        {/* Zone 3: Primary Action, Theme Toggle & Quick Characterization Switcher */}
        <div className="flex items-center gap-2.5 shrink-0">
          
          {onOpenBrujula && (
            <button
              onClick={onOpenBrujula}
              className="md:hidden flex items-center gap-1 p-2 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 font-bold text-xs"
              title="Brújula del Saber (IA)"
            >
              <Compass className="w-4 h-4 text-[#39A900]" />
              <span className="hidden xs:inline">Brújula IA</span>
            </button>
          )}
          
          {onOpenGoogleWorkspace && (
            <button
              onClick={onOpenGoogleWorkspace}
              className="md:hidden flex items-center p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
              title="Google Workspace"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
            </button>
          )}
          
          {/* Real-time Notification Bell */}
          <NotificationBell
            currentUser={currentUser}
            notifications={notifications}
            unreadCount={unreadCount}
            onNotificationRead={onNotificationRead}
            onAllNotificationsRead={onAllNotificationsRead}
            onNotificationDeleted={onNotificationDeleted}
            onNavigateToBoard={onNavigateToBoard}
            onTriggerTestNotification={onTriggerTestNotification}
          />

          {/* Direct Instructor Login button for neutral visitors */}
          {currentUser?.id?.startsWith('participant-') && (
            <button
              onClick={() => onOpenAuthModal('login', 'docente')}
              className="px-3 py-1.5 text-xs font-bold text-[#00324D] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
              title="Iniciar sesión con cuenta de Instructor o Administrador SENA"
            >
              <GraduationCap className="w-3.5 h-3.5 text-[#39A900]" />
              <span className="hidden sm:inline">Acceso Instructor</span>
            </button>
          )}

          {/* Quick Role & Auth Switcher */}
          <div className="relative">
            <button
              onClick={() => setShowUserDropdown(!showUserDropdown)}
              className="flex items-center gap-2 p-1.5 rounded-lg border border-slate-200 hover:border-slate-300 bg-slate-50 transition-colors"
              title="Cuenta SENA activa"
            >
              <img
                src={currentUser?.avatar || 'https://api.dicebear.com/7.x/avataaars/svg?seed=Teacher'}
                alt={currentUser?.name}
                className="w-7 h-7 rounded-full bg-slate-200 object-cover ring-1 ring-[#39A900]/30"
                referrerPolicy="no-referrer"
              />
              <div className="hidden sm:block text-left text-xs leading-tight">
                <p className="font-semibold text-slate-800 truncate max-w-[170px]" title={currentUser?.name}>
                  {currentUser?.name || 'Usuario SENA'}
                </p>
                <div className="flex items-center gap-1">
                  <p className={`font-medium text-[11px] ${isAdmin ? 'text-amber-600 font-bold' : 'text-[#39A900]'}`}>
                    {isAdmin ? 'Administrador' : currentUser?.role === 'docente' ? 'Instructor' : 'Participante'}
                  </p>
                  {currentUser?.isInstitutionalEmailVerified && (
                    <span className="text-[9px] text-[#2c8200] font-bold" title="Correo institucional @sena.edu.co verificado">
                      ✓
                    </span>
                  )}
                </div>
              </div>
              <ArrowLeftRight className="w-3.5 h-3.5 text-slate-400 ml-0.5" />
            </button>

            {/* Dropdown Menu */}
            {showUserDropdown && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowUserDropdown(false)}
                />
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50 animate-in fade-in zoom-in-95 duration-150">
                  
                  {/* Active User Card */}
                  <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/60">
                    <div className="flex items-center gap-3">
                      <img
                        src={currentUser?.avatar}
                        alt={currentUser?.name}
                        className={`w-10 h-10 rounded-full bg-slate-200 object-cover shrink-0 ${
                          isAdmin ? 'ring-2 ring-amber-400' : 'ring-2 ring-[#39A900]/40'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-900 truncate">
                          {currentUser?.name}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {currentUser?.email}
                        </p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded flex items-center gap-1 ${
                            isAdmin
                              ? 'bg-amber-100 text-amber-800 border border-amber-300'
                              : currentUser?.role === 'docente'
                              ? 'bg-[#00324D]/10 text-[#00324D]'
                              : 'bg-[#39A900]/10 text-[#2c8200]'
                          }`}>
                            {isAdmin && <Shield className="w-2.5 h-2.5 text-amber-600" />}
                            {isAdmin ? 'Administrador Principal SENA' : currentUser?.role === 'docente' ? 'Instructor SENA' : 'Participante del Muro'}
                          </span>
                          {currentUser?.isInstitutionalEmailVerified && (
                            <span className="text-[10px] font-semibold text-[#2c8200] bg-emerald-50 px-1.5 py-0.2 rounded">
                              ✓ Verificado
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Gestor & Auth Actions */}
                  <div className="p-2 border-b border-slate-100 space-y-1.5">
                    {isAdmin && (
                      <button
                        onClick={() => {
                          setShowUserDropdown(false);
                          onNavigate('admin-panel');
                        }}
                        className="w-full text-left px-3 py-2 text-xs font-bold text-white bg-[#00324D] hover:bg-[#002538] rounded-xl flex items-center justify-between transition-colors shadow-2xs border border-amber-400/40"
                      >
                        <span className="flex items-center gap-2">
                          <Shield className="w-3.5 h-3.5 text-amber-400" />
                          <span>Panel Administrador (Muros Reales & Usuarios)</span>
                        </span>
                        <span className="text-[10px] bg-amber-500 text-slate-900 font-bold px-1.5 py-0.5 rounded">
                          Control
                        </span>
                      </button>
                    )}

                    {isAdmin && (
                      <button
                        onClick={() => {
                          setShowUserDropdown(false);
                          onNavigate('user-manager');
                        }}
                        className="w-full text-left px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 rounded-xl flex items-center justify-between transition-colors"
                      >
                        <span className="flex items-center gap-2">
                          <Users className="w-3.5 h-3.5 text-[#39A900]" />
                          <span>Gestor de Usuarios & Caracterización</span>
                        </span>
                        <span className="text-[10px] bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded font-mono">
                          {users.length}
                        </span>
                      </button>
                    )}

                    <button
                      onClick={() => {
                        setShowUserDropdown(false);
                        onOpenAuthModal('login');
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 rounded-xl flex items-center justify-between transition-colors"
                    >
                      <span>Acceso de Instructor</span>
                      <span className="text-[10px] text-[#39A900] font-semibold bg-emerald-50 px-2 py-0.5 rounded">
                        Login
                      </span>
                    </button>
                  </div>

                  {/* Switch user demo accounts - Only visible for SENA Administrator */}
                  {isAdmin && (
                    <>
                      <div className="px-3 py-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between">
                        <span>Perfiles Caracterizados:</span>
                        <button
                          onClick={() => {
                            setShowUserDropdown(false);
                            onNavigate('user-manager');
                          }}
                          className="text-[10px] text-[#39A900] hover:underline font-bold"
                        >
                          Ver todos
                        </button>
                      </div>
                      <div className="max-h-52 overflow-y-auto px-1">
                        {users.map((user) => {
                          const isAdm = user.userType === 'admin' || user.role === 'admin';
                          const isInst = (user.userType === 'instructor' || user.role === 'docente') && !isAdm;
                          return (
                            <button
                              key={user.id}
                              onClick={() => {
                                onSwitchUser(user.id);
                                setShowUserDropdown(false);
                              }}
                              className={`w-full px-3 py-1.5 flex items-center gap-2.5 text-left rounded-lg hover:bg-slate-50 transition-colors ${
                                user.id === currentUser?.id ? 'bg-emerald-50/70 text-[#2c8200] font-semibold' : ''
                              }`}
                            >
                              <img
                                src={user.avatar}
                                alt={user.name}
                                className={`w-7 h-7 rounded-full bg-slate-100 shrink-0 ${isAdm ? 'ring-1 ring-amber-400' : ''}`}
                                referrerPolicy="no-referrer"
                              />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-semibold text-slate-800 truncate">
                                  {user.name}
                                </p>
                                <p className="text-[10px] text-slate-400 truncate flex items-center gap-1">
                                  <span className={`font-bold ${isAdm ? 'text-amber-600' : isInst ? 'text-[#00324D]' : 'text-[#2c8200]'}`}>
                                    {isAdm ? 'Admin Principal' : isInst ? 'Instructor' : (user.ficha ? `Ficha ${user.ficha}` : 'Aprendiz')}
                                  </span>
                                  <span>·</span>
                                  <span className="truncate">{user.email}</span>
                                </p>
                              </div>
                              {user.id === currentUser?.id && (
                                <span className="w-1.5 h-1.5 rounded-full bg-[#39A900] shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}

                  <div className="p-2 border-t border-slate-100 space-y-1">
                    <button
                      onClick={() => {
                        setShowUserDropdown(false);
                        onLogout();
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg flex items-center gap-2 transition-colors font-bold"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Cerrar Sesión / Salir al Portal</span>
                    </button>
                  </div>

                </div>
              </>
            )}
          </div>

          {/* Primary Action Button */}
          {(currentUser?.role === 'docente' || isAdmin) ? (
            <button
              onClick={onOpenCreateBoard}
              className="px-3.5 py-2 text-xs font-bold text-white bg-[#39A900] hover:bg-[#2c8200] rounded-xl transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-xs"
              title={isAdmin ? "Crear nuevo muro formativo (Administrador SENA)" : "Crear nuevo muro"}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Crear Muro</span>
            </button>
          ) : (
            <button
              onClick={onOpenCreateBoard}
              className="px-3.5 py-2 text-xs font-bold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0"
              title="Para crear muros debes iniciar sesión como instructor o administrador"
            >
              <Plus className="w-3.5 h-3.5 text-slate-500" />
              <span>Crear Muro</span>
            </button>
          )}
        </div>

      </div>
    </header>
  );
};

