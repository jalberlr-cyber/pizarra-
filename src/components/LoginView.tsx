import React, { useState } from 'react';
import { User, UserRole } from '../types/index.ts';
import { GraduationCap, BookOpen, Shield, ArrowRight, ShieldCheck } from 'lucide-react';

interface LoginViewProps {
  users: User[];
  onLogin: (userId: string) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ users, onLogin }) => {
  const [selectedRole, setSelectedRole] = useState<UserRole>('docente');
  const [selectedUserId, setSelectedUserId] = useState<string>(
    users.find((u) => u.role === 'docente')?.id || users[0]?.id || ''
  );

  const filteredUsers = users.filter((u) => {
    if (selectedRole === 'admin') {
      return u.role === 'admin' || u.userType === 'admin';
    }
    return u.role === selectedRole;
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedUserId) {
      onLogin(selectedUserId);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 sm:p-6 lg:p-8 bg-slate-50">
      <div className="w-full max-w-xl bg-white rounded-2xl border border-slate-200/90 shadow-lg p-6 sm:p-8">
        
        {/* Brand & Title */}
        <div className="text-center space-y-3 mb-8">
          <div className="w-16 h-16 rounded-2xl bg-white border border-slate-200 p-2 flex items-center justify-center mx-auto shadow-md">
            <img
              src="/assets/aistudio/images_20390431.png"
              alt="Logo SENA"
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 font-display">
              SENA <span className="text-[#39A900]">Wall</span>
            </h1>
            <p className="text-xs font-semibold text-[#00324D] mt-0.5 uppercase tracking-wider">
              Servicio Nacional de Aprendizaje
            </p>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
            Muro Colaborativo de Evidencias, Guías Didácticas y Material de Formación Profesional Integral.
          </p>
        </div>

        {/* Role Segmented Tabs */}
        <div className="mb-6">
          <label className="block text-xs font-semibold text-slate-700 mb-2 text-center">
            Selecciona tu rol para ingresar
          </label>
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setSelectedRole('admin');
                const firstAdmin = users.find((u) => u.role === 'admin' || u.userType === 'admin');
                if (firstAdmin) setSelectedUserId(firstAdmin.id);
              }}
              className={`py-2 px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all ${
                selectedRole === 'admin'
                  ? 'bg-amber-600 text-white shadow-xs font-extrabold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Shield className={`w-3.5 h-3.5 ${selectedRole === 'admin' ? 'text-amber-200' : 'text-amber-600'}`} />
              <span>Administrador</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedRole('docente');
                const firstDocente = users.find((u) => u.role === 'docente');
                if (firstDocente) setSelectedUserId(firstDocente.id);
              }}
              className={`py-2 px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all ${
                selectedRole === 'docente'
                  ? 'bg-[#00324D] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <GraduationCap className={`w-3.5 h-3.5 ${selectedRole === 'docente' ? 'text-emerald-300' : 'text-slate-500'}`} />
              <span>Instructor</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedRole('estudiante');
                const firstEstudiante = users.find((u) => u.role === 'estudiante');
                if (firstEstudiante) setSelectedUserId(firstEstudiante.id);
              }}
              className={`py-2 px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all ${
                selectedRole === 'estudiante'
                  ? 'bg-[#39A900] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpen className={`w-3.5 h-3.5 ${selectedRole === 'estudiante' ? 'text-white' : 'text-slate-500'}`} />
              <span>Aprendiz</span>
            </button>
          </div>
        </div>

        {/* User Card Selector */}
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Selecciona tu cuenta de usuario institucional:
            </label>
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {filteredUsers.map((user) => {
                const isSelected = selectedUserId === user.id;
                return (
                  <div
                    key={user.id}
                    onClick={() => setSelectedUserId(user.id)}
                    className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                      isSelected
                        ? 'border-[#39A900] bg-emerald-50/50 ring-2 ring-[#39A900]/30 shadow-xs'
                        : 'border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50/60'
                    }`}
                  >
                    <img
                      src={user.avatar}
                      alt={user.name}
                      className="w-10 h-10 rounded-full bg-slate-100 object-cover shrink-0"
                      referrerPolicy="no-referrer"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <p className="text-xs font-bold text-slate-900 truncate">
                          {user.name}
                        </p>
                        <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded flex items-center gap-1 ${
                          user.role === 'admin' || user.userType === 'admin'
                            ? 'bg-amber-100 text-amber-800 border border-amber-300'
                            : user.role === 'docente' || user.userType === 'instructor'
                            ? 'bg-[#00324D]/10 text-[#00324D]'
                            : 'bg-[#39A900]/10 text-[#2c8200]'
                        }`}>
                          {(user.role === 'admin' || user.userType === 'admin') && <Shield className="w-2.5 h-2.5 text-amber-600" />}
                          <span>
                            {user.role === 'admin' || user.userType === 'admin'
                              ? 'Administrador'
                              : user.role === 'docente' || user.userType === 'instructor'
                              ? 'Instructor'
                              : 'Aprendiz'}
                          </span>
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">
                        {user.email}
                      </p>
                    </div>

                    <div className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                      isSelected ? 'border-[#39A900]' : 'border-slate-300'
                    }`}>
                      {isSelected && (
                        <div className="w-2.5 h-2.5 rounded-full bg-[#39A900]" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            className="w-full py-3 px-4 text-xs font-bold text-white bg-[#39A900] hover:bg-[#2c8200] rounded-xl transition-all flex items-center justify-center gap-2 shadow-sm"
          >
            <span>Ingresar a SENA Wall</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          {/* Quick Notice */}
          <div className="pt-2 text-center text-[11px] text-slate-400 flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>Acceso escolar seguro con permisos diferenciados por rol</span>
          </div>
        </form>

      </div>
    </div>
  );
};
