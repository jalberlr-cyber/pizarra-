import React, { useState, useMemo } from 'react';
import {
  User,
  UserType,
  DocumentType,
  InstructorVinculacion,
  FormacionNivel,
  JornadaType,
  EtapaFormacion,
  PoblacionCaracterizacion,
  CharacterizeUserRequest,
  CharacterizationStats,
  Board
} from '../types/index.ts';
import {
  Users,
  Search,
  Plus,
  Filter,
  Download,
  GraduationCap,
  BookOpen,
  Building2,
  MapPin,
  CheckCircle,
  Edit3,
  Trash2,
  Eye,
  LogIn,
  X,
  Sparkles,
  Phone,
  Mail,
  FileText,
  Award,
  Layers,
  Calendar,
  ShieldCheck,
  Shield,
  Lock,
  Check,
  AlertCircle,
  LayoutGrid,
  Clock,
  RefreshCw,
  ArrowUpRight,
  Key,
  KeyRound,
  Globe
} from 'lucide-react';
import { PasswordRecoveryAdminModal } from './PasswordRecoveryAdminModal.tsx';
import { validatePassword, PASSWORD_MIN_LENGTH } from '../utils/passwordValidation.ts';

interface UserManagerViewProps {
  users: User[];
  currentUser: User | null;
  boards?: Board[];
  onOpenBoard?: (boardId: string) => void;
  onRefreshBoards?: () => Promise<void>;
  onRefreshUsers: () => Promise<void>;
  onSwitchUser: (userId: string) => void;
  onCharacterizeUser: (data: CharacterizeUserRequest) => Promise<void>;
  onUpdateUserCharacterization: (id: string, data: Partial<CharacterizeUserRequest>) => Promise<void>;
  onDeleteUser: (id: string) => Promise<void>;
  onBackToBoards: () => void;
}

const REGIONALES_SENA = [
  'Regional Distrito Capital',
  'Regional Antioquia',
  'Regional Valle',
  'Regional Santander',
  'Regional Atlántico',
  'Regional Bolívar',
  'Regional Cundinamarca',
  'Regional Caldas',
  'Regional Huila',
  'Regional Nariño',
  'Regional Risaralda',
  'Regional Tolima',
  'Regional Boyacá',
  'Regional Meta',
  'Regional Córdoba',
  'Regional Cesar',
  'Regional Cauca',
  'Regional Magdalena',
  'Regional Norte de Santander',
  'Regional Quindío',
  'Regional Sucre',
  'Regional Casanare',
  'Regional Guajira'
];

const REDES_CONOCIMIENTO = [
  'Tecnologías de la Información, Telecomunicaciones y Redes',
  'Biotecnología y Sensores Ambientales',
  'Gestión Empresarial, Logística y Finanzas',
  'Automatización, Robótica y Mecatrónica',
  'Salud Ocupacional y Seguridad en el Trabajo',
  'Agropecuaria, Agroindustria y Medio Ambiente',
  'Hotelería, Turismo y Gastronomía',
  'Construcción e Infraestructura',
  'Industrias Creativas y Diseño Digital',
  'Mecánica Industrial y Soldadura'
];

const PROGRAMAS_SUGERIDOS = [
  'Análisis y Desarrollo de Software - ADSO',
  'Animación Digital 3D',
  'Gestión del Talento Humano',
  'Mantenimiento Mecatrónico Industrial',
  'Biotecnología Industrial',
  'Gestión de Redes de Datos',
  'Producción Multimedia',
  'Contabilidad y Finanzas',
  'Seguridad y Salud en el Trabajo',
  'Gestión Logística'
];

export const UserManagerView: React.FC<UserManagerViewProps> = ({
  users,
  currentUser,
  boards = [],
  onOpenBoard,
  onRefreshBoards,
  onRefreshUsers,
  onSwitchUser,
  onCharacterizeUser,
  onUpdateUserCharacterization,
  onDeleteUser,
  onBackToBoards
}) => {
  // Main Tab: 'users' (Caracterización) vs 'boards' (Supervisión de Muros)
  const [activeTab, setActiveTab] = useState<'users' | 'boards'>('users');
  const [boardSearchQuery, setBoardSearchQuery] = useState('');
  const [boardFilterDate, setBoardFilterDate] = useState<'all' | 'today'>('all');
  const [isRefreshingBoardsState, setIsRefreshingBoardsState] = useState(false);

  // Filters & Search for Users
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'admin' | 'instructor' | 'aprendiz'>('all');
  const [filterRegional, setFilterRegional] = useState('all');
  const [filterFicha, setFilterFicha] = useState('all');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  // Hierarchy & Permissions
  const isAdmin = currentUser?.userType === 'admin' ||
    currentUser?.role === 'admin' ||
    currentUser?.email === 'admin@sena.edu.co' ||
    currentUser?.email === 'jalberlr@gmail.com';
  const isInstructor = (currentUser?.userType === 'instructor' || currentUser?.role === 'docente') || isAdmin;

  // Boards calculations
  const todayBoardsList = useMemo(() => {
    return (boards || []).filter(b => {
      if (!b.createdAt) return false;
      const diffHours = (Date.now() - new Date(b.createdAt).getTime()) / (1000 * 60 * 60);
      return diffHours >= 0 && diffHours < 28;
    });
  }, [boards]);

  const filteredAdminBoards = useMemo(() => {
    return (boards || []).filter(b => {
      if (boardFilterDate === 'today') {
        if (!b.createdAt) return false;
        const diffHours = (Date.now() - new Date(b.createdAt).getTime()) / (1000 * 60 * 60);
        if (diffHours < 0 || diffHours > 28) return false;
      }
      if (boardSearchQuery.trim()) {
        const q = boardSearchQuery.toLowerCase();
        const matchTitle = b.title.toLowerCase().includes(q);
        const matchSub = b.subject.toLowerCase().includes(q);
        const matchDesc = b.description.toLowerCase().includes(q);
        const matchCode = b.accessCode.toLowerCase().includes(q);
        const matchCreator = b.creatorName?.toLowerCase().includes(q);
        if (!matchTitle && !matchSub && !matchDesc && !matchCode && !matchCreator) return false;
      }
      return true;
    });
  }, [boards, boardFilterDate, boardSearchQuery]);

  const handleAdminRefreshBoards = async () => {
    if (!onRefreshBoards) return;
    setIsRefreshingBoardsState(true);
    try {
      await onRefreshBoards();
      setSuccessToast('Lista de murales SENA actualizada con éxito');
      setTimeout(() => setSuccessToast(null), 3000);
    } catch {
      setSuccessToast('Error al actualizar murales');
      setTimeout(() => setSuccessToast(null), 3000);
    } finally {
      setIsRefreshingBoardsState(false);
    }
  };

  const canEditUser = (target: User): boolean => {
    if (isAdmin) return true;
    if (isInstructor) {
      // Instructors can only edit their apprentices or their own profile
      return (target.userType === 'aprendiz' || target.role === 'estudiante') || target.id === currentUser?.id;
    }
    return false;
  };

  const canDeleteUser = (target: User): boolean => {
    // Principal Administrator cannot be removed
    if (target.userType === 'admin' || target.role === 'admin') return false;
    // Cannot delete oneself
    if (currentUser?.id === target.id) return false;
    // Principal Administrator can delete instructors and apprentices
    if (isAdmin) return true;
    // Instructors can only delete apprentices
    if (isInstructor) {
      return target.userType === 'aprendiz' || target.role === 'estudiante';
    }
    return false;
  };

  // Modals state
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [inspectUser, setInspectUser] = useState<User | null>(null);
  const [deleteTargetUser, setDeleteTargetUser] = useState<User | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [recoveryTargetUser, setRecoveryTargetUser] = useState<User | null>(null);

  // Form State
  const [formUserType, setFormUserType] = useState<UserType>('instructor');
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formDocumentType, setFormDocumentType] = useState<DocumentType>('CC');
  const [formDocumentNumber, setFormDocumentNumber] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formRegional, setFormRegional] = useState('Regional Distrito Capital');
  const [formCenter, setFormCenter] = useState('');

  // Instructor specific fields
  const [formInstructorVinculacion, setFormInstructorVinculacion] = useState<InstructorVinculacion>('Contratista');
  const [formKnowledgeNetwork, setFormKnowledgeNetwork] = useState(REDES_CONOCIMIENTO[0]);
  const [formAcademicLevel, setFormAcademicLevel] = useState('Especialista / Profesional Universitario');
  const [formCompetencies, setFormCompetencies] = useState('');
  const [formAssignedFichas, setFormAssignedFichas] = useState('');

  // Aprendiz specific fields
  const [formFicha, setFormFicha] = useState('');
  const [formTrainingProgram, setFormTrainingProgram] = useState(PROGRAMAS_SUGERIDOS[0]);
  const [formTrainingLevel, setFormTrainingLevel] = useState<FormacionNivel>('Tecnólogo');
  const [formJornada, setFormJornada] = useState<JornadaType>('Diurna');
  const [formStage, setFormStage] = useState<EtapaFormacion>('Etapa Lectiva');
  const [formPoblacion, setFormPoblacion] = useState<PoblacionCaracterizacion>('General / Ninguna');

  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // Stats calculation
  const stats: CharacterizationStats = useMemo(() => {
    const totalUsers = users.length;
    const totalAdmins = users.filter(u => u.userType === 'admin' || u.role === 'admin').length;
    const totalInstructores = users.filter(u => u.userType === 'instructor' || u.role === 'docente').length;
    const totalAprendices = users.filter(u => u.userType === 'aprendiz' || u.role === 'estudiante').length;
    const fichasSet = new Set<string>();
    const regionalesSet = new Set<string>();
    const networksSet = new Set<string>();

    users.forEach(u => {
      if (u.ficha) fichasSet.add(u.ficha);
      if (u.assignedFichas) u.assignedFichas.forEach(f => fichasSet.add(f));
      if (u.regional) regionalesSet.add(u.regional);
      if (u.knowledgeNetwork) networksSet.add(u.knowledgeNetwork);
    });

    return {
      totalUsers,
      totalAdmins,
      totalInstructores,
      totalAprendices,
      totalFichas: fichasSet.size,
      fichas: Array.from(fichasSet),
      regionales: Array.from(regionalesSet),
      networks: Array.from(networksSet)
    };
  }, [users]);

  // Filtered Users
  const filteredUsers = useMemo(() => {
    return users.filter(user => {
      // Type filter
      if (filterType === 'admin' && (user.userType !== 'admin' && user.role !== 'admin')) {
        return false;
      }
      if (filterType === 'instructor' && (user.userType !== 'instructor' && user.role !== 'docente')) {
        return false;
      }
      if (filterType === 'aprendiz' && (user.userType !== 'aprendiz' && user.role !== 'estudiante')) {
        return false;
      }

      // Regional filter
      if (filterRegional !== 'all' && user.regional !== filterRegional) {
        return false;
      }

      // Ficha filter
      if (filterFicha !== 'all') {
        const hasFicha = user.ficha === filterFicha || (user.assignedFichas && user.assignedFichas.includes(filterFicha));
        if (!hasFicha) return false;
      }

      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = user.name.toLowerCase().includes(q);
        const matchesEmail = user.email.toLowerCase().includes(q);
        const matchesDoc = user.documentNumber?.toLowerCase().includes(q);
        const matchesFicha = user.ficha?.toLowerCase().includes(q) || user.assignedFichas?.some(f => f.toLowerCase().includes(q));
        const matchesProg = user.trainingProgram?.toLowerCase().includes(q);
        const matchesNetwork = user.knowledgeNetwork?.toLowerCase().includes(q);
        const matchesCenter = user.center?.toLowerCase().includes(q);
        return matchesName || matchesEmail || matchesDoc || matchesFicha || matchesProg || matchesNetwork || matchesCenter;
      }

      return true;
    });
  }, [users, filterType, filterRegional, filterFicha, searchQuery]);

  // Open Form Modal for Create
  const handleOpenCreateModal = (typePreset: UserType = 'instructor') => {
    // Instructors are not permitted to characterize other instructors
    const actualType: UserType = (!isAdmin && isInstructor) ? 'aprendiz' : typePreset;
    setEditingUser(null);
    setFormUserType(actualType);
    setFormName('');
    setFormEmail('');
    setFormPassword('');
    setFormDocumentType(actualType === 'instructor' ? 'CC' : 'TI');
    setFormDocumentNumber('');
    setFormPhone('');
    setFormRegional('Regional Distrito Capital');
    setFormCenter(actualType === 'instructor' ? 'Centro de Gestión de Mercados, Logística y TI' : 'Centro de Formación en Tecnologías de la Información');
    setFormInstructorVinculacion('Contratista');
    setFormKnowledgeNetwork(REDES_CONOCIMIENTO[0]);
    setFormAcademicLevel('Especialista / Profesional Universitario');
    setFormCompetencies('220501096 - Desarrollar la solución de software');
    setFormAssignedFichas('2721450');
    setFormFicha('2721450');
    setFormTrainingProgram(PROGRAMAS_SUGERIDOS[0]);
    setFormTrainingLevel('Tecnólogo');
    setFormJornada('Diurna');
    setFormStage('Etapa Lectiva');
    setFormPoblacion('General / Ninguna');
    setFormError(null);
    setIsFormModalOpen(true);
  };

  // Open Form Modal for Edit
  const handleOpenEditModal = (user: User) => {
    setEditingUser(user);
    const resolvedType: UserType = user.userType || (user.role === 'docente' ? 'instructor' : 'aprendiz');
    setFormUserType(resolvedType);
    setFormName(user.name);
    setFormEmail(user.email);
    setFormPassword('');
    setFormDocumentType(user.documentType || (resolvedType === 'instructor' ? 'CC' : 'TI'));
    setFormDocumentNumber(user.documentNumber || '');
    setFormPhone(user.phone || '');
    setFormRegional(user.regional || 'Regional Distrito Capital');
    setFormCenter(user.center || '');
    setFormInstructorVinculacion(user.instructorVinculacion || 'Contratista');
    setFormKnowledgeNetwork(user.knowledgeNetwork || REDES_CONOCIMIENTO[0]);
    setFormAcademicLevel(user.academicLevel || 'Profesional Universitario');
    setFormCompetencies(user.competencies || '');
    setFormAssignedFichas(user.assignedFichas ? user.assignedFichas.join(', ') : '');
    setFormFicha(user.ficha || '');
    setFormTrainingProgram(user.trainingProgram || PROGRAMAS_SUGERIDOS[0]);
    setFormTrainingLevel(user.trainingLevel || 'Tecnólogo');
    setFormJornada(user.jornada || 'Diurna');
    setFormStage(user.stage || 'Etapa Lectiva');
    setFormPoblacion(user.poblacion || 'General / Ninguna');
    setFormError(null);
    setIsFormModalOpen(true);
  };

  // Submit Characterization Form
  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formName.trim() || formName.trim().length < 3) {
      setFormError('Por favor ingresa el nombre y apellidos completos.');
      return;
    }

    if (!formEmail.trim() || !formEmail.includes('@')) {
      setFormError('Ingresa un correo electrónico válido.');
      return;
    }

    if (!formDocumentNumber.trim()) {
      setFormError('Ingresa el número de documento de identidad.');
      return;
    }

    if (formUserType === 'aprendiz' && !formFicha.trim()) {
      setFormError('Debes indicar el número de Ficha de Caracterización para el aprendiz.');
      return;
    }

    if (!editingUser || formPassword.length > 0) {
      const passCheck = validatePassword(formPassword);
      if (!passCheck.valid) {
        setFormError(passCheck.error || `La contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres.`);
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const assignedFichasArray = formAssignedFichas
        ? formAssignedFichas.split(',').map(s => s.trim()).filter(Boolean)
        : [];

      const payload: CharacterizeUserRequest = {
        name: formName.trim(),
        email: formEmail.trim().toLowerCase(),
        password: formPassword.length > 0 ? formPassword : undefined,
        userType: formUserType,
        documentType: formDocumentType,
        documentNumber: formDocumentNumber.trim(),
        phone: formPhone.trim(),
        regional: formRegional,
        center: formCenter.trim() || (formUserType === 'instructor' ? 'Centro de Formación SENA' : 'Ficha de Formación'),
        // Instructor
        instructorVinculacion: formUserType === 'instructor' ? formInstructorVinculacion : undefined,
        knowledgeNetwork: formUserType === 'instructor' ? formKnowledgeNetwork : undefined,
        academicLevel: formUserType === 'instructor' ? formAcademicLevel : undefined,
        competencies: formUserType === 'instructor' ? formCompetencies : undefined,
        assignedFichas: formUserType === 'instructor' ? assignedFichasArray : undefined,
        // Aprendiz
        ficha: formUserType === 'aprendiz' ? formFicha.trim() : undefined,
        trainingProgram: formUserType === 'aprendiz' ? formTrainingProgram : undefined,
        trainingLevel: formUserType === 'aprendiz' ? formTrainingLevel : undefined,
        jornada: formUserType === 'aprendiz' ? formJornada : undefined,
        stage: formUserType === 'aprendiz' ? formStage : undefined,
        poblacion: formUserType === 'aprendiz' ? formPoblacion : undefined
      };

      if (editingUser) {
        await onUpdateUserCharacterization(editingUser.id, payload);
        showToast(`Caracterización de ${payload.name} actualizada con éxito`);
      } else {
        await onCharacterizeUser(payload);
        showToast(`Usuario ${payload.name} caracterizado como ${formUserType === 'instructor' ? 'Instructor' : 'Aprendiz'} exitosamente`);
      }

      setIsFormModalOpen(false);
      await onRefreshUsers();
    } catch (err: any) {
      setFormError(err.message || 'Error al guardar la caracterización.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const showToast = (msg: string) => {
    setSuccessToast(msg);
    setTimeout(() => setSuccessToast(null), 4000);
  };

  // Delete User Handlers (In-app modal instead of window.confirm which is blocked in iframes)
  const handleRequestDelete = (user: User) => {
    setDeleteError(null);
    setDeleteTargetUser(user);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTargetUser) return;
    try {
      setIsDeleting(true);
      setDeleteError(null);
      await onDeleteUser(deleteTargetUser.id);
      showToast(`Usuario "${deleteTargetUser.name}" eliminado correctamente del sistema.`);
      setDeleteTargetUser(null);
      await onRefreshUsers();
    } catch (err: any) {
      setDeleteError(err.message || 'Error al eliminar usuario');
    } finally {
      setIsDeleting(false);
    }
  };

  // Export CSV
  const handleExportCSV = () => {
    const headers = [
      'ID',
      'Nombre',
      'Caracterización (Tipo)',
      'Tipo Documento',
      'Número Documento',
      'Correo Electrónico',
      'Institucional Verificado',
      'Regional',
      'Centro de Formación',
      'Teléfono',
      'Ficha Aprendiz / Fichas Asignadas',
      'Programa Formativo / Red de Conocimiento',
      'Nivel de Formación / Título',
      'Jornada / Vinculación',
      'Etapa Formación / Competencias',
      'Caracterización Poblacional'
    ];

    const rows = users.map(u => {
      const isInst = u.userType === 'instructor' || u.role === 'docente';
      return [
        `"${u.id}"`,
        `"${u.name}"`,
        `"${isInst ? 'Instructor SENA' : 'Aprendiz SENA'}"`,
        `"${u.documentType || 'CC'}"`,
        `"${u.documentNumber || ''}"`,
        `"${u.email}"`,
        `"${u.isInstitutionalEmailVerified ? 'SÍ' : 'NO'}"`,
        `"${u.regional || ''}"`,
        `"${u.center || ''}"`,
        `"${u.phone || ''}"`,
        `"${isInst ? (u.assignedFichas?.join('; ') || '') : (u.ficha || '')}"`,
        `"${isInst ? (u.knowledgeNetwork || '') : (u.trainingProgram || '')}"`,
        `"${isInst ? (u.academicLevel || '') : (u.trainingLevel || '')}"`,
        `"${isInst ? (u.instructorVinculacion || '') : (u.jornada || '')}"`,
        `"${isInst ? (u.competencies || '') : (u.stage || '')}"`,
        `"${u.poblacion || 'General / Ninguna'}"`
      ].join(',');
    });

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(','), ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `caracterizacion_usuarios_sena_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Reporte de caracterización exportado en formato CSV');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-in fade-in duration-200">
      
      {/* Toast Notification */}
      {successToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#00324D] text-white px-5 py-3 rounded-xl shadow-2xl flex items-center gap-3 border border-emerald-500/30 animate-in slide-in-from-bottom-5">
          <CheckCircle className="w-5 h-5 text-[#39A900] shrink-0" />
          <span className="text-xs font-semibold">{successToast}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="relative rounded-2xl bg-gradient-to-r from-[#00324D] via-[#004266] to-[#002538] text-white p-6 sm:p-8 overflow-hidden shadow-sm border border-slate-700/30">
        <div className="absolute top-0 right-0 w-96 h-96 bg-[#39A900]/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
        
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-4 max-w-2xl">
            <div className="w-12 h-12 rounded-xl bg-white p-1.5 flex items-center justify-center shrink-0 shadow-sm border border-slate-700/50">
              <img src="/assets/aistudio/images_20390431.png" alt="SENA" className="w-full h-full object-contain" />
            </div>
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-xs font-semibold text-emerald-300 backdrop-blur-xs">
                <Users className="w-3.5 h-3.5 text-[#39A900]" />
                <span>Gestión de Talento & Formación Profesional SENA</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight font-display text-white">
                Gestor de Usuarios & Caracterización
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Módulo integral para caracterizar, administrar y validar los perfiles institucionales de <strong className="text-white">Instructores</strong> (vinculación, áreas y fichas) y <strong className="text-white">Aprendices</strong> (fichas, programas, jornadas y caracterización sociodemográfica).
              </p>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {isAdmin ? (
              <>
                <button
                  onClick={() => handleOpenCreateModal('instructor')}
                  className="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-2"
                  title="Crear y caracterizar un nuevo Instructor institucional"
                >
                  <Shield className="w-4 h-4 text-amber-100" />
                  <span>+ Caracterizar Instructor</span>
                </button>
                <button
                  onClick={() => handleOpenCreateModal('aprendiz')}
                  className="px-4 py-2.5 bg-[#39A900] hover:bg-[#2e8800] text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-2"
                >
                  <Plus className="w-4 h-4 text-white" />
                  <span>+ Caracterizar Aprendiz</span>
                </button>
              </>
            ) : isInstructor ? (
              <>
                <button
                  onClick={() => handleOpenCreateModal('aprendiz')}
                  className="px-4 py-2.5 bg-[#39A900] hover:bg-[#2e8800] text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-2"
                >
                  <Plus className="w-4 h-4 text-white" />
                  <span>+ Caracterizar Aprendiz</span>
                </button>
                <div
                  className="px-3.5 py-2.5 bg-white/10 text-slate-300 border border-white/15 rounded-xl text-xs font-medium flex items-center gap-2 cursor-not-allowed select-none opacity-80"
                  title="La administración y caracterización de Instructores es potestad exclusiva del Administrador Principal"
                >
                  <Lock className="w-3.5 h-3.5 text-amber-400" />
                  <span className="text-[11px]">Gestión de Instructores (Exclusivo Admin)</span>
                </div>
              </>
            ) : null}
            <button
              onClick={handleExportCSV}
              className="px-3.5 py-2.5 bg-black/30 hover:bg-black/50 text-slate-200 border border-white/10 rounded-xl text-xs font-semibold transition-all flex items-center gap-2"
              title="Descargar listado consolidado en CSV"
            >
              <Download className="w-4 h-4 text-sky-300" />
              <span className="hidden sm:inline">Exportar Reporte</span>
            </button>
          </div>
        </div>

        {/* Stats Grid Strip */}
        <div className="mt-6 pt-6 border-t border-white/10 grid grid-cols-2 sm:grid-cols-6 gap-3">
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-[11px] text-slate-400 font-medium">Total Caracterizados</p>
            <p className="text-xl font-bold text-white mt-0.5">{stats.totalUsers}</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-amber-500/20">
            <p className="text-[11px] text-amber-400 font-medium flex items-center gap-1">
              <Shield className="w-3.5 h-3.5" />
              <span>Admin Principal</span>
            </p>
            <p className="text-xl font-bold text-amber-300 mt-0.5">{stats.totalAdmins || 1}</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-[11px] text-emerald-400 font-medium flex items-center gap-1">
              <GraduationCap className="w-3.5 h-3.5" />
              <span>Instructores</span>
            </p>
            <p className="text-xl font-bold text-white mt-0.5">{stats.totalInstructores}</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-[11px] text-sky-400 font-medium flex items-center gap-1">
              <BookOpen className="w-3.5 h-3.5" />
              <span>Aprendices</span>
            </p>
            <p className="text-xl font-bold text-white mt-0.5">{stats.totalAprendices}</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-[11px] text-amber-400 font-medium flex items-center gap-1">
              <Layers className="w-3.5 h-3.5" />
              <span>Fichas Activas</span>
            </p>
            <p className="text-xl font-bold text-white mt-0.5">{stats.totalFichas}</p>
          </div>
          <div className="bg-white/5 rounded-xl p-3 border border-white/5">
            <p className="text-[11px] text-purple-300 font-medium flex items-center gap-1">
              <Building2 className="w-3.5 h-3.5" />
              <span>Regionales</span>
            </p>
            <p className="text-xl font-bold text-white mt-0.5">{stats.regionales.length}</p>
          </div>
          <div
            onClick={() => setActiveTab('boards')}
            className="bg-white/10 hover:bg-white/15 cursor-pointer rounded-xl p-3 border border-emerald-400/30 transition-all col-span-2 sm:col-span-1 group"
            title="Ver todos los murales creados en SENA Wall"
          >
            <p className="text-[11px] text-emerald-300 font-bold flex items-center justify-between">
              <span className="flex items-center gap-1">
                <LayoutGrid className="w-3.5 h-3.5 text-[#39A900]" />
                <span>Muros SENA</span>
              </span>
              {todayBoardsList.length > 0 && (
                <span className="text-[9px] bg-amber-400 text-slate-900 font-black px-1.5 py-0.2 rounded-full">
                  +{todayBoardsList.length} hoy
                </span>
              )}
            </p>
            <p className="text-xl font-bold text-white mt-0.5 flex items-center justify-between">
              <span>{boards?.length || 0}</span>
              <span className="text-[10px] text-emerald-300 opacity-80 group-hover:underline font-normal">Supervisar &rarr;</span>
            </p>
          </div>
        </div>
      </div>

      {/* Navigation Tabs between Users and Boards */}
      <div className="flex items-center justify-between flex-wrap gap-3 bg-white p-2 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('users')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
              activeTab === 'users'
                ? 'bg-[#00324D] text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Users className="w-4 h-4 text-[#39A900]" />
            <span>Usuarios & Caracterización</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
              activeTab === 'users' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
            }`}>
              {users.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('boards')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
              activeTab === 'boards'
                ? 'bg-[#39A900] text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
            <span>Supervisión de Murales Formativos</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
              activeTab === 'boards' ? 'bg-black/20 text-white' : 'bg-slate-200 text-slate-700'
            }`}>
              {boards?.length || 0}
            </span>
            {todayBoardsList.length > 0 && (
              <span className="bg-amber-400 text-slate-900 text-[10px] font-black px-1.5 py-0.5 rounded-full shadow-2xs">
                ✨ {todayBoardsList.length} Creado{todayBoardsList.length > 1 ? 's' : ''} Hoy
              </span>
            )}
          </button>
        </div>

        <button
          onClick={onBackToBoards}
          className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors border border-slate-200 flex items-center gap-1.5"
        >
          <span>Ir a Vista Principal de Muros</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {activeTab === 'boards' ? (
        /* SUPERVISION DE MURALES INSTITUCIONALES TAB */
        <div className="space-y-6 animate-in fade-in duration-150">
          {/* Supervision Actions & Filters Bar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-4">
            <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={boardSearchQuery}
                  onChange={(e) => setBoardSearchQuery(e.target.value)}
                  placeholder="Buscar mural por título, área temática, instructor creador o código de acceso..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 font-medium placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#39A900] bg-white transition-all shadow-xs"
                />
                {boardSearchQuery && (
                  <button
                    onClick={() => setBoardSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={handleAdminRefreshBoards}
                  disabled={isRefreshingBoardsState}
                  className="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all flex items-center gap-2 border border-slate-200 disabled:opacity-50"
                  title="Recargar murales desde el servidor"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-[#39A900] ${isRefreshingBoardsState ? 'animate-spin' : ''}`} />
                  <span>Actualizar Muros</span>
                </button>
              </div>
            </div>

            {/* Quick Filter chips */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 text-xs">
              <span className="text-slate-400 font-medium text-[11px] mr-1">Filtro de fecha:</span>
              <button
                onClick={() => setBoardFilterDate('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  boardFilterDate === 'all'
                    ? 'bg-[#00324D] text-white shadow-xs font-bold'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Todos los Murales ({boards.length})
              </button>
              <button
                onClick={() => setBoardFilterDate('today')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                  boardFilterDate === 'today'
                    ? 'bg-amber-500 text-white shadow-xs font-bold'
                    : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
                }`}
              >
                <span>✨ Creados Hoy ({todayBoardsList.length})</span>
              </button>
              {todayBoardsList.length > 0 && (
                <span className="text-[11px] text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md font-semibold ml-auto flex items-center gap-1 border border-emerald-200">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span>Hay {todayBoardsList.length} nuevo{todayBoardsList.length > 1 ? 's' : ''} mural{todayBoardsList.length > 1 ? 'es' : ''} registrado{todayBoardsList.length > 1 ? 's' : ''} hoy</span>
                </span>
              )}
            </div>
          </div>

          {/* Murals List in Supervision View */}
          {filteredAdminBoards.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center max-w-md mx-auto space-y-3">
              <LayoutGrid className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-800">No se encontraron murales</p>
              <p className="text-xs text-slate-500">
                {boardFilterDate === 'today'
                  ? 'No hay murales registrados hoy con los criterios actuales.'
                  : 'No hay murales que coincidan con la búsqueda.'}
              </p>
              <button
                onClick={() => { setBoardFilterDate('all'); setBoardSearchQuery(''); }}
                className="px-4 py-2 bg-[#39A900] text-white text-xs font-bold rounded-xl"
              >
                Ver todos los murales
              </button>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
              <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Listado Institucional de Murales Formativos</h3>
                  <p className="text-[11px] text-slate-500">Supervisa las salas, los códigos y a los instructores responsables.</p>
                </div>
                <span className="text-xs font-bold text-[#00324D] bg-[#00324D]/10 px-2.5 py-1 rounded-lg">
                  {filteredAdminBoards.length} murales
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100/70 border-b border-slate-200 text-slate-500 font-semibold uppercase text-[10px] tracking-wider">
                    <tr>
                      <th className="py-3 px-4">Mural / Tema</th>
                      <th className="py-3 px-4">Instructor Creador</th>
                      <th className="py-3 px-4">Código Acceso</th>
                      <th className="py-3 px-4">Fecha de Registro</th>
                      <th className="py-3 px-4">Estado</th>
                      <th className="py-3 px-4 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredAdminBoards.map((b) => {
                      const isToday = b.createdAt && (Date.now() - new Date(b.createdAt).getTime()) / (1000 * 60 * 60) < 28;
                      const dateStr = b.createdAt ? new Date(b.createdAt).toLocaleDateString('es-CO', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      }) : 'Fecha no registrada';

                      return (
                        <tr
                          key={b.id}
                          className={`hover:bg-slate-50/80 transition-colors ${isToday ? 'bg-amber-50/30' : ''}`}
                        >
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              <div
                                className="w-8 h-8 rounded-lg shrink-0 flex items-center justify-center text-white font-bold text-[10px] shadow-2xs"
                                style={{ backgroundColor: b.coverColor || '#39A900' }}
                              >
                                {b.subject?.slice(0, 2).toUpperCase() || 'SN'}
                              </div>
                              <div className="min-w-0 max-w-xs">
                                <div className="flex items-center gap-1.5">
                                  <p className="font-bold text-slate-900 text-xs truncate" title={b.title}>
                                    {b.title}
                                  </p>
                                  {isToday && (
                                    <span className="bg-amber-400 text-slate-900 text-[9px] font-black px-1.5 py-0.2 rounded shrink-0">
                                      ✨ Creado Hoy
                                    </span>
                                  )}
                                </div>
                                <p className="text-[10px] text-slate-500 truncate">{b.subject}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1.5">
                              <GraduationCap className="w-3.5 h-3.5 text-[#00324D] shrink-0" />
                              <span className="font-semibold text-slate-800 truncate max-w-[150px]">
                                {b.creatorName || 'Instructor SENA'}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <span className="font-mono text-[11px] bg-slate-100 px-2 py-0.5 rounded font-bold text-slate-700 border border-slate-200">
                              {b.accessCode}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-slate-600 text-[11px]">
                            <span className={isToday ? 'font-bold text-amber-900 bg-amber-100/80 px-2 py-0.5 rounded' : ''}>
                              {dateStr}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            {b.isFrozen ? (
                              <span className="text-[10px] bg-sky-100 text-sky-800 font-semibold px-2 py-0.5 rounded">
                                ❄️ Congelado
                              </span>
                            ) : (
                              <span className="text-[10px] bg-emerald-100 text-emerald-800 font-semibold px-2 py-0.5 rounded">
                                ● Activo
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              onClick={() => onOpenBoard && onOpenBoard(b.id)}
                              className="px-3 py-1.5 bg-[#39A900] hover:bg-[#2c8200] text-white font-bold text-xs rounded-xl transition-all shadow-2xs inline-flex items-center gap-1"
                              title="Abrir este mural para inspeccionar evidencias y guías"
                            >
                              <span>Abrir Muro</span>
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </button>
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
      ) : (
        /* USERS & CARACTERIZACION TAB */
        <>
          {/* Filter and Search Bar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por nombre, documento, correo, ficha, programa formativo o regional..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 font-medium placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#39A900] bg-white transition-all shadow-xs"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* View mode toggle */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200 text-xs font-semibold">
              <button
                onClick={() => setViewMode('cards')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  viewMode === 'cards'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Tarjetas
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  viewMode === 'table'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Tabla
              </button>
            </div>

            <button
              onClick={onBackToBoards}
              className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors border border-slate-200"
            >
              Volver a Muros
            </button>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 text-xs">
          <div className="flex items-center gap-1.5 text-slate-500 font-semibold mr-1">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <span>Filtrar por:</span>
          </div>

          {/* Type Filter Buttons */}
          <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg">
            <button
              onClick={() => setFilterType('all')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                filterType === 'all'
                  ? 'bg-white text-slate-900 shadow-2xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Todos ({users.length})
            </button>
            <button
              onClick={() => setFilterType('admin')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors flex items-center gap-1 ${
                filterType === 'admin'
                  ? 'bg-amber-600 text-white shadow-2xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Shield className="w-3 h-3 text-amber-300" />
              <span>Admin ({stats.totalAdmins || 1})</span>
            </button>
            <button
              onClick={() => setFilterType('instructor')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors flex items-center gap-1 ${
                filterType === 'instructor'
                  ? 'bg-[#00324D] text-white shadow-2xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <GraduationCap className="w-3 h-3" />
              <span>Instructores ({stats.totalInstructores})</span>
            </button>
            <button
              onClick={() => setFilterType('aprendiz')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors flex items-center gap-1 ${
                filterType === 'aprendiz'
                  ? 'bg-[#39A900] text-white shadow-2xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpen className="w-3 h-3" />
              <span>Aprendices ({stats.totalAprendices})</span>
            </button>
          </div>

          {/* Regional Selector */}
          <select
            value={filterRegional}
            onChange={(e) => setFilterRegional(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-[11px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#39A900]"
          >
            <option value="all">Todas las Regionales ({stats.regionales.length})</option>
            {stats.regionales.map(reg => (
              <option key={reg} value={reg}>{reg}</option>
            ))}
          </select>

          {/* Ficha Selector */}
          {stats.fichas.length > 0 && (
            <select
              value={filterFicha}
              onChange={(e) => setFilterFicha(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-[11px] text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#39A900]"
            >
              <option value="all">Todas las Fichas ({stats.totalFichas})</option>
              {stats.fichas.map(f => (
                <option key={f} value={f}>Ficha {f}</option>
              ))}
            </select>
          )}

          {(filterType !== 'all' || filterRegional !== 'all' || filterFicha !== 'all' || searchQuery) && (
            <button
              onClick={() => {
                setFilterType('all');
                setFilterRegional('all');
                setFilterFicha('all');
                setSearchQuery('');
              }}
              className="text-[11px] font-semibold text-rose-600 hover:text-rose-700 ml-auto"
            >
              Limpiar filtros
            </button>
          )}
        </div>
      </div>

      {/* Users Count Info */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs text-slate-500 font-medium gap-2">
        <span>Mostrando {filteredUsers.length} de {users.length} usuarios caracterizados</span>
        {currentUser && (
          <span className="flex items-center gap-1.5 text-slate-700">
            <span>Sesión activa:</span>
            <strong className="text-[#00324D]">{currentUser.name}</strong>
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 ${
              currentUser.userType === 'admin' || currentUser.role === 'admin'
                ? 'bg-amber-100 text-amber-900 border border-amber-300 font-extrabold'
                : currentUser.userType === 'instructor' || currentUser.role === 'docente'
                ? 'bg-[#00324D]/10 text-[#00324D]'
                : 'bg-[#39A900]/10 text-[#2c8200]'
            }`}>
              {currentUser.userType === 'admin' || currentUser.role === 'admin' ? (
                <>
                  <Shield className="w-3 h-3 text-amber-700" />
                  <span>Admin Principal</span>
                </>
              ) : currentUser.userType === 'instructor' || currentUser.role === 'docente' ? (
                <span>Instructor (Gestor de Aprendices)</span>
              ) : (
                <span>Aprendiz</span>
              )}
            </span>
          </span>
        )}
      </div>

      {/* CARDS VIEW */}
      {viewMode === 'cards' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredUsers.map((user) => {
            const isUserAdmin = user.userType === 'admin' || user.role === 'admin';
            const isInstructor = !isUserAdmin && (user.userType === 'instructor' || user.role === 'docente');
            const isCurrent = currentUser?.id === user.id;
            const userCanEdit = canEditUser(user);
            const userCanDelete = canDeleteUser(user);

            return (
              <div
                key={user.id}
                className={`bg-white rounded-2xl border transition-all hover:shadow-md flex flex-col justify-between overflow-hidden ${
                  isCurrent
                    ? 'border-[#39A900] ring-2 ring-[#39A900]/20'
                    : isUserAdmin
                    ? 'border-amber-300/80'
                    : 'border-slate-200/90'
                }`}
              >
                {/* Card Header */}
                <div className="p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative shrink-0">
                        <img
                          src={user.avatar}
                          alt={user.name}
                          className={`w-12 h-12 rounded-2xl bg-slate-100 object-cover ring-2 ${
                            isUserAdmin ? 'ring-amber-400' : 'ring-slate-200'
                          }`}
                        />
                        {isUserAdmin ? (
                          <div
                            className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-amber-500 text-white flex items-center justify-center text-[10px] shadow-xs"
                            title="Administrador Principal del Sistema"
                          >
                            <Shield className="w-3 h-3" />
                          </div>
                        ) : isInstructor ? (
                          <div
                            className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#00324D] text-white flex items-center justify-center text-[10px] shadow-xs"
                            title="Instructor SENA"
                          >
                            <GraduationCap className="w-3 h-3" />
                          </div>
                        ) : (
                          <div
                            className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#39A900] text-white flex items-center justify-center text-[10px] shadow-xs"
                            title="Aprendiz SENA"
                          >
                            <BookOpen className="w-3 h-3" />
                          </div>
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h3 className="font-bold text-slate-900 text-sm truncate">
                            {user.name}
                          </h3>
                        </div>
                        <p className="text-xs text-slate-500 truncate flex items-center gap-1">
                          <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>{user.email}</span>
                        </p>
                      </div>
                    </div>

                    {/* Characterization Badge */}
                    <span className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wide shrink-0 flex items-center gap-1 ${
                      isUserAdmin
                        ? 'bg-amber-600 text-white shadow-2xs'
                        : isInstructor
                        ? 'bg-[#00324D] text-white shadow-2xs'
                        : 'bg-[#39A900] text-white shadow-2xs'
                    }`}>
                      {isUserAdmin && <Shield className="w-3 h-3" />}
                      <span>{isUserAdmin ? 'Administrador' : isInstructor ? 'Instructor' : 'Aprendiz'}</span>
                    </span>
                  </div>

                  {/* Characterization Details Box */}
                  <div className="bg-slate-50 rounded-xl p-3 space-y-2 border border-slate-100 text-xs">
                    {/* Identification */}
                    <div className="flex items-center justify-between text-slate-600 text-[11px]">
                      <span className="text-slate-400">Documento:</span>
                      <span className="font-mono font-semibold text-slate-800">
                        {user.documentType || 'CC'} {user.documentNumber || 'No registrado'}
                      </span>
                    </div>

                    {/* If Admin */}
                    {isUserAdmin ? (
                      <>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-400">Rol Sistema:</span>
                          <span className="font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                            Administrador de Instructores
                          </span>
                        </div>
                        <div className="text-[11px] pt-1 border-t border-slate-200/60">
                          <span className="text-slate-400 block mb-0.5">Ámbito de Control:</span>
                          <span className="font-semibold text-slate-800 leading-tight block">
                            Creación, vinculación y caracterización de Instructores y gestión institucional.
                          </span>
                        </div>
                      </>
                    ) : isInstructor ? (
                      <>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-400">Vinculación:</span>
                          <span className="font-semibold text-[#00324D] bg-sky-50 px-2 py-0.5 rounded">
                            {user.instructorVinculacion || 'Planta / Contratista'}
                          </span>
                        </div>
                        {user.knowledgeNetwork && (
                          <div className="text-[11px] pt-1 border-t border-slate-200/60">
                            <span className="text-slate-400 block mb-0.5">Red de Conocimiento:</span>
                            <span className="font-semibold text-slate-800 leading-tight block">
                              {user.knowledgeNetwork}
                            </span>
                          </div>
                        )}
                        {user.assignedFichas && user.assignedFichas.length > 0 && (
                          <div className="flex items-center gap-1.5 flex-wrap pt-1">
                            <span className="text-slate-400 text-[10px]">Fichas a cargo:</span>
                            {user.assignedFichas.map(f => (
                              <span key={f} className="font-mono text-[10px] bg-slate-200 text-slate-800 font-bold px-1.5 py-0.2 rounded">
                                {f}
                              </span>
                            ))}
                          </div>
                        )}
                      </>
                    ) : (
                      /* If Aprendiz */
                      <>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-400">Ficha de Caracterización:</span>
                          <span className="font-mono font-bold text-[#2c8200] bg-emerald-50 px-2 py-0.5 rounded">
                            {user.ficha ? `Ficha ${user.ficha}` : 'Sin ficha'}
                          </span>
                        </div>
                        {user.trainingProgram && (
                          <div className="text-[11px] pt-1 border-t border-slate-200/60">
                            <span className="text-slate-400 block mb-0.5">Programa de Formación:</span>
                            <span className="font-semibold text-slate-800 leading-tight block">
                              {user.trainingProgram}
                            </span>
                          </div>
                        )}
                        <div className="flex items-center justify-between text-[11px] pt-1">
                          <span className="text-slate-400">Nivel / Jornada:</span>
                          <span className="font-medium text-slate-700">
                            {user.trainingLevel || 'Tecnólogo'} · {user.jornada || 'Diurna'}
                          </span>
                        </div>
                        {user.stage && (
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-slate-400">Etapa:</span>
                            <span className="font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded text-[10px]">
                              {user.stage}
                            </span>
                          </div>
                        )}
                      </>
                    )}

                    {/* Regional & Center */}
                    <div className="pt-2 border-t border-slate-200/60 text-[11px] text-slate-600 flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <div className="truncate">
                        <p className="font-semibold text-slate-800 truncate">{user.regional || 'SENA'}</p>
                        <p className="text-[10px] text-slate-500 truncate">{user.center || 'Centro de Formación'}</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card Footer Actions */}
                <div className="px-5 py-3 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setInspectUser(user)}
                      className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 rounded-lg transition-colors"
                      title="Ver Ficha Completa de Caracterización"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    {userCanEdit ? (
                      <>
                        <button
                          onClick={() => handleOpenEditModal(user)}
                          className="p-1.5 text-slate-500 hover:text-[#00324D] hover:bg-sky-50 rounded-lg transition-colors"
                          title="Editar Caracterización"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setRecoveryTargetUser(user)}
                          className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors"
                          title="Restablecer o recuperar contraseña del usuario / aprendiz"
                        >
                          <KeyRound className="w-4 h-4 text-[#39A900]" />
                        </button>
                      </>
                    ) : (
                      <button
                        disabled
                        className="p-1.5 text-slate-300 cursor-not-allowed rounded-lg"
                        title="Solo el Administrador Principal puede editar perfiles de Instructores o Administradores"
                      >
                        <Lock className="w-4 h-4 text-slate-300" />
                      </button>
                    )}
                    {userCanDelete ? (
                      <button
                        onClick={() => handleRequestDelete(user)}
                        disabled={isDeleting && deleteTargetUser?.id === user.id}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                        title="Eliminar usuario del sistema"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    ) : isUserAdmin ? (
                      <span className="p-1.5 text-amber-500/70" title="El Administrador Principal está protegido institucionalmente">
                        <Shield className="w-4 h-4" />
                      </span>
                    ) : (
                      <button
                        disabled
                        className="p-1.5 text-slate-300 cursor-not-allowed rounded-lg"
                        title="Solo el Administrador Principal puede eliminar a otros Instructores"
                      >
                        <Trash2 className="w-4 h-4 text-slate-200" />
                      </button>
                    )}
                  </div>

                  {isCurrent ? (
                    <span className="px-3 py-1.5 bg-emerald-50 text-[#2c8200] font-bold text-xs rounded-xl flex items-center gap-1 border border-emerald-200">
                      <Check className="w-3.5 h-3.5" />
                      <span>Sesión Activa</span>
                    </span>
                  ) : (
                    <button
                      onClick={() => {
                        onSwitchUser(user.id);
                        showToast(`Sesión cambiada a ${user.name}`);
                      }}
                      className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 hover:text-slate-900 border border-slate-200 font-semibold text-xs rounded-xl transition-all shadow-2xs flex items-center gap-1.5"
                      title="Iniciar sesión en la plataforma con este perfil"
                    >
                      <LogIn className="w-3.5 h-3.5 text-[#39A900]" />
                      <span>Ingresar</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TABLE VIEW */}
      {viewMode === 'table' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-3 px-4">Usuario</th>
                  <th className="py-3 px-4">Caracterización</th>
                  <th className="py-3 px-4">Documento</th>
                  <th className="py-3 px-4">Ficha / Red</th>
                  <th className="py-3 px-4">Regional & Centro</th>
                  <th className="py-3 px-4">Contacto</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((user) => {
                  const isUserAdmin = user.userType === 'admin' || user.role === 'admin';
                  const isInstructor = !isUserAdmin && (user.userType === 'instructor' || user.role === 'docente');
                  const isCurrent = currentUser?.id === user.id;
                  const userCanEdit = canEditUser(user);
                  const userCanDelete = canDeleteUser(user);

                  return (
                    <tr
                      key={user.id}
                      className={`hover:bg-slate-50/70 transition-colors ${
                        isCurrent ? 'bg-emerald-50/30' : isUserAdmin ? 'bg-amber-50/20' : ''
                      }`}
                    >
                      {/* Name & Avatar */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={user.avatar}
                            alt={user.name}
                            className={`w-8 h-8 rounded-full bg-slate-100 object-cover ring-1 shrink-0 ${
                              isUserAdmin ? 'ring-amber-400' : 'ring-slate-200'
                            }`}
                          />
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 truncate">
                              {user.name}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">
                              {user.email}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Characterization Type */}
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold inline-flex items-center gap-1 ${
                          isUserAdmin
                            ? 'bg-amber-600 text-white'
                            : isInstructor
                            ? 'bg-[#00324D] text-white'
                            : 'bg-[#39A900] text-white'
                        }`}>
                          {isUserAdmin && <Shield className="w-2.5 h-2.5" />}
                          <span>{isUserAdmin ? 'Administrador' : isInstructor ? 'Instructor' : 'Aprendiz'}</span>
                        </span>
                        <p className="text-[10px] text-slate-500 mt-0.5 font-medium">
                          {isUserAdmin
                            ? 'Control Instructores'
                            : isInstructor
                            ? (user.instructorVinculacion || 'Docente')
                            : (user.trainingLevel || 'Tecnólogo')}
                        </p>
                      </td>

                      {/* Document */}
                      <td className="py-3 px-4 font-mono font-medium text-slate-700">
                        {user.documentType || 'CC'} {user.documentNumber || '-'}
                      </td>

                      {/* Ficha / Red */}
                      <td className="py-3 px-4">
                        {isUserAdmin ? (
                          <div>
                            <span className="font-bold text-amber-800 bg-amber-50 px-1.5 py-0.2 rounded text-[10px] border border-amber-200">
                              Dirección General
                            </span>
                            <p className="text-[10px] text-slate-500 mt-0.5">
                              Gestor de Instructores
                            </p>
                          </div>
                        ) : isInstructor ? (
                          <div>
                            <p className="font-semibold text-slate-800 line-clamp-1">
                              {user.knowledgeNetwork || 'Tecnología'}
                            </p>
                            {user.assignedFichas && (
                              <p className="text-[10px] font-mono text-slate-500">
                                Fichas: {user.assignedFichas.join(', ')}
                              </p>
                            )}
                          </div>
                        ) : (
                          <div>
                            <span className="font-mono font-bold text-[#2c8200] bg-emerald-50 px-1.5 py-0.2 rounded text-[10px]">
                              {user.ficha ? `Ficha ${user.ficha}` : 'Sin ficha'}
                            </span>
                            <p className="text-[11px] text-slate-700 line-clamp-1 mt-0.5">
                              {user.trainingProgram || 'ADSO'}
                            </p>
                          </div>
                        )}
                      </td>

                      {/* Regional & Center */}
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-800 truncate max-w-[160px]">
                          {user.regional}
                        </p>
                        <p className="text-[10px] text-slate-500 truncate max-w-[160px]">
                          {user.center}
                        </p>
                      </td>

                      {/* Phone */}
                      <td className="py-3 px-4 text-slate-600 font-mono text-[11px]">
                        {user.phone || '-'}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setInspectUser(user)}
                            className="p-1 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-200/60"
                            title="Ver Ficha"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {userCanEdit ? (
                            <>
                              <button
                                onClick={() => handleOpenEditModal(user)}
                                className="p-1 text-slate-500 hover:text-[#00324D] rounded hover:bg-sky-50"
                                title="Editar"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => setRecoveryTargetUser(user)}
                                className="p-1 text-slate-500 hover:text-emerald-700 rounded hover:bg-emerald-50"
                                title="Restablecer o recuperar contraseña"
                              >
                                <KeyRound className="w-4 h-4 text-[#39A900]" />
                              </button>
                            </>
                          ) : (
                            <span className="p-1 text-slate-300" title="Edición reservada al Administrador Principal">
                              <Lock className="w-3.5 h-3.5 text-slate-300" />
                            </span>
                          )}
                          {userCanDelete && !isCurrent ? (
                            <button
                              onClick={() => handleRequestDelete(user)}
                              disabled={isDeleting && deleteTargetUser?.id === user.id}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50 transition-colors"
                              title="Eliminar usuario del sistema"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          ) : isUserAdmin ? (
                            <span className="p-1 text-amber-500/70" title="El Administrador Principal está protegido institucionalmente">
                              <Shield className="w-3.5 h-3.5" />
                            </span>
                          ) : (
                            <span className="p-1 text-slate-300" title="Solo el Administrador Principal puede eliminar instructores">
                              <Lock className="w-3.5 h-3.5 text-slate-200" />
                            </span>
                          )}
                          {!isCurrent && (
                            <button
                              onClick={() => {
                                onSwitchUser(user.id);
                                showToast(`Sesión cambiada a ${user.name}`);
                              }}
                              className="px-2.5 py-1 bg-slate-100 hover:bg-[#39A900] hover:text-white rounded-lg font-semibold text-[11px] transition-colors"
                              title="Ingresar como este usuario"
                            >
                              Ingresar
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
      </>
      )}

      {/* FORM MODAL: CREAR / EDITAR CARACTERIZACIÓN */}
      {isFormModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full overflow-hidden my-8">
            
            {/* Modal Header */}
            <div className="bg-[#00324D] text-white p-5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center text-emerald-300">
                  {formUserType === 'instructor' ? (
                    <GraduationCap className="w-5 h-5 text-[#39A900]" />
                  ) : (
                    <BookOpen className="w-5 h-5 text-emerald-300" />
                  )}
                </div>
                <div>
                  <h3 className="font-extrabold text-base tracking-tight text-white font-display">
                    {editingUser ? 'Editar Caracterización SENA' : 'Nueva Caracterización Institucional'}
                  </h3>
                  <p className="text-xs text-slate-300">
                    {formUserType === 'instructor' ? 'Perfil de Instructor SENA' : 'Perfil de Aprendiz SENA'}
                  </p>
                </div>
              </div>

              <button
                onClick={() => setIsFormModalOpen(false)}
                className="text-slate-300 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmitForm} className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
              {formError && (
                <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs font-semibold flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Opción de Caracterización Switcher */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-slate-800 uppercase tracking-wide">
                    Opción de Caracterización
                  </label>
                  {!isAdmin && isInstructor && (
                    <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-md border border-amber-200 flex items-center gap-1">
                      <Lock className="w-3 h-3 text-amber-600" />
                      <span>Instructores gestionan aprendices</span>
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={!isAdmin && isInstructor}
                    onClick={() => {
                      if (isAdmin) {
                        setFormUserType('instructor');
                        setFormDocumentType('CC');
                      }
                    }}
                    className={`p-3.5 rounded-xl border-2 text-left transition-all flex items-start gap-3 ${
                      !isAdmin && isInstructor
                        ? 'opacity-50 cursor-not-allowed border-slate-200 bg-slate-100/60'
                        : formUserType === 'instructor'
                        ? 'border-[#00324D] bg-sky-50/50 shadow-xs ring-1 ring-[#00324D]'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      !isAdmin && isInstructor
                        ? 'bg-slate-200 text-slate-400'
                        : formUserType === 'instructor'
                        ? 'bg-[#00324D] text-white'
                        : 'bg-slate-100 text-slate-500'
                    }`}>
                      {!isAdmin && isInstructor ? (
                        <Lock className="w-4 h-4 text-slate-400" />
                      ) : (
                        <GraduationCap className="w-4 h-4" />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <p className="font-extrabold text-xs text-slate-900">Instructor SENA</p>
                        {!isAdmin && isInstructor && (
                          <span className="text-[9px] font-bold text-amber-700 bg-amber-100 px-1.5 py-0.2 rounded">
                            Solo Admin
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                        {!isAdmin && isInstructor
                          ? 'Solo el Administrador Principal puede crear o caracterizar Instructores.'
                          : 'Crear y gestionar muros, publicar guías y evaluar evidencias.'}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setFormUserType('aprendiz');
                      setFormDocumentType('TI');
                    }}
                    className={`p-3.5 rounded-xl border-2 text-left transition-all flex items-start gap-3 ${
                      formUserType === 'aprendiz'
                        ? 'border-[#39A900] bg-emerald-50/50 shadow-xs ring-1 ring-[#39A900]'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      formUserType === 'aprendiz'
                        ? 'bg-[#39A900] text-white'
                        : 'bg-slate-100 text-slate-500'
                    }`}>
                      <BookOpen className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-extrabold text-xs text-slate-900">Aprendiz SENA</p>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                        Subir evidencias, participar con ficha y recibir retroalimentación.
                      </p>
                    </div>
                  </button>
                </div>

                {!isAdmin && isInstructor && (
                  <div className="p-2.5 bg-amber-50/80 rounded-xl border border-amber-200/80 text-[11px] text-amber-900 flex items-start gap-2">
                    <Shield className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Jerarquía de Control:</strong> Como Instructor, tu rol te faculta para gestionar y caracterizar a tus <strong>Aprendices</strong>. La gestión y asignación de cuentas de Instructores está a cargo del <strong>Administrador Principal</strong>.
                    </span>
                  </div>
                )}
              </div>

              {/* SECCIÓN 1: DATOS PERSONALES Y DOCUMENTO */}
              <div className="space-y-4 pt-2 border-t border-slate-100">
                <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5 uppercase tracking-wide">
                  <ShieldCheck className="w-4 h-4 text-[#39A900]" />
                  <span>1. Identificación & Datos de Contacto</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Nombres y Apellidos Completos *
                    </label>
                    <input
                      type="text"
                      required
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder="Ej. Ing. Carlos Alberto Mendoza"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-[#39A900] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Tipo de Documento *
                    </label>
                    <select
                      value={formDocumentType}
                      onChange={(e) => setFormDocumentType(e.target.value as DocumentType)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-[#39A900] focus:outline-none bg-white"
                    >
                      <option value="CC">Cédula de Ciudadanía (CC)</option>
                      <option value="TI">Tarjeta de Identidad (TI)</option>
                      <option value="CE">Cédula de Extranjería (CE)</option>
                      <option value="PEP">Permiso Especial de Permanencia (PEP)</option>
                      <option value="PASAPORTE">Pasaporte</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Número de Documento *
                    </label>
                    <input
                      type="text"
                      required
                      value={formDocumentNumber}
                      onChange={(e) => setFormDocumentNumber(e.target.value)}
                      placeholder="Ej. 1014283948"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-[#39A900] focus:outline-none font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Correo Electrónico *
                    </label>
                    <input
                      type="email"
                      required
                      value={formEmail}
                      onChange={(e) => setFormEmail(e.target.value)}
                      placeholder={formUserType === 'instructor' ? 'nombre@sena.edu.co' : 'nombre@misena.edu.co'}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-[#39A900] focus:outline-none"
                    />
                    <p className="text-[10px] text-slate-400 mt-1">
                      Dominios institucionales recomendados: @sena.edu.co o @misena.edu.co
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Teléfono / WhatsApp Móvil
                    </label>
                    <input
                      type="tel"
                      value={formPhone}
                      onChange={(e) => setFormPhone(e.target.value)}
                      placeholder="Ej. 3104589201"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-[#39A900] focus:outline-none font-mono"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Contraseña de Ingreso al Sistema {editingUser ? '(dejar en blanco para no cambiar)' : `* (Mínimo ${PASSWORD_MIN_LENGTH} caracteres)`}
                    </label>
                    <input
                      type="text"
                      value={formPassword}
                      onChange={(e) => setFormPassword(e.target.value)}
                      placeholder="Mínimo 8 caracteres (acepta espacios, tildes y símbolos)"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-[#39A900] focus:outline-none font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* SECCIÓN 2: CARACTERIZACIÓN ESPECÍFICA SEGÚN OPCIÓN */}
              <div className="space-y-4 pt-4 border-t border-slate-100">
                <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5 uppercase tracking-wide">
                  <Award className="w-4 h-4 text-[#00324D]" />
                  <span>2. Caracterización Institucional ({formUserType === 'instructor' ? 'Instructor' : 'Aprendiz'})</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Regional */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Regional SENA *
                    </label>
                    <select
                      value={formRegional}
                      onChange={(e) => setFormRegional(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-[#39A900] focus:outline-none bg-white"
                    >
                      {REGIONALES_SENA.map(r => (
                        <option key={r} value={r}>{r}</option>
                      ))}
                    </select>
                  </div>

                  {/* Centro */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Centro de Formación *
                    </label>
                    <input
                      type="text"
                      value={formCenter}
                      onChange={(e) => setFormCenter(e.target.value)}
                      placeholder="Ej. Centro de Gestión de Mercados, Logística y TI"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-[#39A900] focus:outline-none"
                    />
                  </div>

                  {/* CAMPOS DE INSTRUCTOR */}
                  {formUserType === 'instructor' ? (
                    <>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Tipo de Vinculación Laboral *
                        </label>
                        <select
                          value={formInstructorVinculacion}
                          onChange={(e) => setFormInstructorVinculacion(e.target.value as InstructorVinculacion)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-[#39A900] focus:outline-none bg-white"
                        >
                          <option value="Carrera Administrativa">Carrera Administrativa</option>
                          <option value="Planta">Planta de Personal</option>
                          <option value="Contratista">Contratista de Prestación de Servicios</option>
                          <option value="Provisional">Provisional</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Nivel Académico / Título Profesional
                        </label>
                        <input
                          type="text"
                          value={formAcademicLevel}
                          onChange={(e) => setFormAcademicLevel(e.target.value)}
                          placeholder="Ej. Magíster en Ingeniería de Software"
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-[#39A900] focus:outline-none"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Red de Conocimiento / Área Técnica *
                        </label>
                        <select
                          value={formKnowledgeNetwork}
                          onChange={(e) => setFormKnowledgeNetwork(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-[#39A900] focus:outline-none bg-white"
                        >
                          {REDES_CONOCIMIENTO.map(net => (
                            <option key={net} value={net}>{net}</option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Fichas a Cargo (separadas por comas)
                        </label>
                        <input
                          type="text"
                          value={formAssignedFichas}
                          onChange={(e) => setFormAssignedFichas(e.target.value)}
                          placeholder="Ej. 2721450, 2693481, 2819203"
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-[#39A900] focus:outline-none font-mono"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Competencias Técnicas que Imparte
                        </label>
                        <textarea
                          rows={2}
                          value={formCompetencies}
                          onChange={(e) => setFormCompetencies(e.target.value)}
                          placeholder="Ej. 220501096 - Desarrollar la solución de software según diseño y metodología"
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-[#39A900] focus:outline-none"
                        />
                      </div>
                    </>
                  ) : (
                    /* CAMPOS DE APRENDIZ */
                    <>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Número de Ficha de Caracterización *
                        </label>
                        <input
                          type="text"
                          required
                          value={formFicha}
                          onChange={(e) => setFormFicha(e.target.value)}
                          placeholder="Ej. 2721450"
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-[#39A900] focus:outline-none font-mono font-bold text-[#2c8200]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Nivel de Formación *
                        </label>
                        <select
                          value={formTrainingLevel}
                          onChange={(e) => setFormTrainingLevel(e.target.value as FormacionNivel)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-[#39A900] focus:outline-none bg-white"
                        >
                          <option value="Tecnólogo">Tecnólogo</option>
                          <option value="Técnico">Técnico Laboral</option>
                          <option value="Especialización Tecnológica">Especialización Tecnológica</option>
                          <option value="Operario">Operario</option>
                          <option value="Auxiliar">Auxiliar</option>
                        </select>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Programa de Formación *
                        </label>
                        <input
                          type="text"
                          required
                          value={formTrainingProgram}
                          onChange={(e) => setFormTrainingProgram(e.target.value)}
                          placeholder="Ej. Análisis y Desarrollo de Software - ADSO"
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-[#39A900] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Jornada de Formación *
                        </label>
                        <select
                          value={formJornada}
                          onChange={(e) => setFormJornada(e.target.value as JornadaType)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-[#39A900] focus:outline-none bg-white"
                        >
                          <option value="Diurna">Diurna</option>
                          <option value="Nocturna">Nocturna</option>
                          <option value="Mixta">Mixta</option>
                          <option value="Virtual">Virtual</option>
                          <option value="Fines de Semana">Fines de Semana</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Etapa de Formación *
                        </label>
                        <select
                          value={formStage}
                          onChange={(e) => setFormStage(e.target.value as EtapaFormacion)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-[#39A900] focus:outline-none bg-white"
                        >
                          <option value="Etapa Lectiva">Etapa Lectiva (Clases / Muros)</option>
                          <option value="Etapa Productiva">Etapa Productiva (Prácticas)</option>
                          <option value="Egresado">Egresado</option>
                        </select>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Caracterización Poblacional / Sociodemográfica
                        </label>
                        <select
                          value={formPoblacion}
                          onChange={(e) => setFormPoblacion(e.target.value as PoblacionCaracterizacion)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-[#39A900] focus:outline-none bg-white"
                        >
                          <option value="General / Ninguna">General / Ninguna</option>
                          <option value="Jóvenes en Acción">Jóvenes en Acción</option>
                          <option value="Población Víctima del Conflicto">Población Víctima del Conflicto</option>
                          <option value="Comunidades Negras / Afrocolombianas / Raizales">Comunidades Negras / Afrocolombianas / Raizales</option>
                          <option value="Comunidades Indígenas">Comunidades Indígenas</option>
                          <option value="Personas con Discapacidad">Personas con Discapacidad</option>
                          <option value="Población Rural">Población Rural</option>
                        </select>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Modal Actions */}
              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsFormModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2.5 bg-[#39A900] hover:bg-[#2e8800] text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-2 disabled:opacity-50"
                >
                  <CheckCircle className="w-4 h-4" />
                  <span>{isSubmitting ? 'Guardando...' : (editingUser ? 'Guardar Cambios' : 'Completar Caracterización')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* INSPECT MODAL: FICHA OFICIAL DE CARACTERIZACIÓN */}
      {inspectUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
            
            {/* Header with SENA Emblem */}
            <div className="bg-gradient-to-r from-[#00324D] to-[#004266] text-white p-5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#39A900] flex items-center justify-center text-white font-bold">
                  <svg viewBox="0 0 100 100" className="w-6 h-6 fill-white">
                    <circle cx="50" cy="22" r="11" />
                    <path d="M50 38 L34 70 L42 70 L50 54 L58 70 L66 70 Z" />
                    <path d="M22 62 L32 46 L37 51 L29 64 Z" />
                    <path d="M78 62 L68 46 L63 51 L71 64 Z" />
                    <rect x="24" y="76" width="52" height="7" rx="3.5" />
                  </svg>
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-white">
                    Ficha de Caracterización SENA
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    Sistema de Gestión Académica & Evidencias SENA Wall
                  </p>
                </div>
              </div>
              <button
                onClick={() => setInspectUser(null)}
                className="text-slate-300 hover:text-white p-1 rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Ficha Body */}
            <div className="p-6 space-y-4 text-xs">
              
              {/* Profile Card Header */}
              <div className="flex items-center gap-4 pb-4 border-b border-slate-100">
                <img
                  src={inspectUser.avatar}
                  alt={inspectUser.name}
                  className={`w-16 h-16 rounded-2xl bg-slate-100 object-cover ring-2 ${
                    inspectUser.userType === 'admin' || inspectUser.role === 'admin'
                      ? 'ring-amber-400'
                      : 'ring-[#39A900]/30'
                  }`}
                />
                <div>
                  <h4 className="font-extrabold text-base text-slate-900">
                    {inspectUser.name}
                  </h4>
                  <p className="text-slate-500 font-medium">
                    {inspectUser.email}
                  </p>
                  <div className="mt-1 flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 ${
                      inspectUser.userType === 'admin' || inspectUser.role === 'admin'
                        ? 'bg-amber-600 text-white'
                        : inspectUser.userType === 'instructor' || inspectUser.role === 'docente'
                        ? 'bg-[#00324D] text-white'
                        : 'bg-[#39A900] text-white'
                    }`}>
                      {(inspectUser.userType === 'admin' || inspectUser.role === 'admin') && <Shield className="w-3 h-3" />}
                      <span>
                        {inspectUser.userType === 'admin' || inspectUser.role === 'admin'
                          ? 'Administrador Principal SENA'
                          : inspectUser.userType === 'instructor' || inspectUser.role === 'docente'
                          ? 'Instructor SENA'
                          : 'Aprendiz SENA'}
                      </span>
                    </span>
                    {inspectUser.isInstitutionalEmailVerified && (
                      <span className="text-[10px] text-[#2c8200] font-semibold flex items-center gap-1">
                        <CheckCircle className="w-3 h-3 text-[#39A900]" />
                        <span>Verificado</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Data Grid */}
              <div className="grid grid-cols-2 gap-3 text-slate-700">
                <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                  <span className="text-[10px] text-slate-400 block">Documento de Identidad</span>
                  <span className="font-mono font-bold text-slate-900 text-xs">
                    {inspectUser.documentType || 'CC'} {inspectUser.documentNumber || 'No registrado'}
                  </span>
                </div>

                <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                  <span className="text-[10px] text-slate-400 block">Teléfono de Contacto</span>
                  <span className="font-mono font-semibold text-slate-900 text-xs">
                    {inspectUser.phone || 'No registrado'}
                  </span>
                </div>

                <div className="col-span-2 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                  <span className="text-[10px] text-slate-400 block">Regional SENA</span>
                  <span className="font-semibold text-slate-900 text-xs">
                    {inspectUser.regional || 'Dirección General SENA'}
                  </span>
                  <span className="text-[11px] text-slate-500 block mt-0.5">
                    {inspectUser.center || 'Coordinación y Gestión de Instructores'}
                  </span>
                </div>

                {/* Specifics */}
                {inspectUser.userType === 'admin' || inspectUser.role === 'admin' ? (
                  <>
                    <div className="col-span-2 bg-amber-50/80 p-3 rounded-xl border border-amber-200">
                      <span className="text-[10px] text-amber-800 font-bold uppercase tracking-wider block">
                        Facultades & Privilegios Institucionales
                      </span>
                      <p className="text-xs font-semibold text-amber-900 mt-1 leading-snug">
                        Administración central de instructores: Vinculación, asignación de competencias, caracterización sociodemográfica y auditoría de evidencias en SENA Wall.
                      </p>
                    </div>
                  </>
                ) : inspectUser.userType === 'instructor' || inspectUser.role === 'docente' ? (
                  <>
                    <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                      <span className="text-[10px] text-slate-400 block">Tipo de Vinculación</span>
                      <span className="font-semibold text-[#00324D] text-xs">
                        {inspectUser.instructorVinculacion || 'Planta / Contratista'}
                      </span>
                    </div>

                    <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                      <span className="text-[10px] text-slate-400 block">Nivel Académico</span>
                      <span className="font-medium text-slate-900 text-xs">
                        {inspectUser.academicLevel || 'Profesional'}
                      </span>
                    </div>

                    <div className="col-span-2 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                      <span className="text-[10px] text-slate-400 block">Red de Conocimiento</span>
                      <span className="font-semibold text-slate-900 text-xs">
                        {inspectUser.knowledgeNetwork || 'Tecnologías de la Información'}
                      </span>
                    </div>

                    {inspectUser.assignedFichas && (
                      <div className="col-span-2 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                        <span className="text-[10px] text-slate-400 block mb-1">Fichas Asignadas</span>
                        <div className="flex flex-wrap gap-1">
                          {inspectUser.assignedFichas.map(f => (
                            <span key={f} className="px-2 py-0.5 rounded bg-slate-200 text-slate-800 font-mono font-bold text-[11px]">
                              Ficha {f}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="bg-emerald-50/60 p-2.5 rounded-xl border border-emerald-100">
                      <span className="text-[10px] text-emerald-800 block">Ficha de Caracterización</span>
                      <span className="font-mono font-extrabold text-[#2c8200] text-sm">
                        {inspectUser.ficha ? `Ficha ${inspectUser.ficha}` : 'Sin Ficha'}
                      </span>
                    </div>

                    <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                      <span className="text-[10px] text-slate-400 block">Nivel & Jornada</span>
                      <span className="font-medium text-slate-900 text-xs">
                        {inspectUser.trainingLevel || 'Tecnólogo'} · {inspectUser.jornada || 'Diurna'}
                      </span>
                    </div>

                    <div className="col-span-2 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                      <span className="text-[10px] text-slate-400 block">Programa de Formación</span>
                      <span className="font-semibold text-slate-900 text-xs">
                        {inspectUser.trainingProgram || 'ADSO'}
                      </span>
                    </div>

                    <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                      <span className="text-[10px] text-slate-400 block">Etapa Formativa</span>
                      <span className="font-semibold text-emerald-700 text-xs">
                        {inspectUser.stage || 'Etapa Lectiva'}
                      </span>
                    </div>

                    <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                      <span className="text-[10px] text-slate-400 block">Caracterización Poblacional</span>
                      <span className="font-medium text-slate-800 text-xs">
                        {inspectUser.poblacion || 'General / Ninguna'}
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Inspect Footer */}
            <div className="bg-slate-50 p-4 border-t border-slate-200 flex items-center justify-between">
              {canEditUser(inspectUser) ? (
                <button
                  onClick={() => {
                    const target = inspectUser;
                    setInspectUser(null);
                    handleOpenEditModal(target);
                  }}
                  className="text-xs font-semibold text-[#00324D] hover:underline flex items-center gap-1"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Editar Ficha</span>
                </button>
              ) : (
                <span className="text-xs text-slate-400 flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Edición reservada al Administrador</span>
                </span>
              )}

              <button
                onClick={() => setInspectUser(null)}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* IN-APP MODAL: CONFIRMAR ELIMINACIÓN DE USUARIO (SIN window.confirm) */}
      {deleteTargetUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/65 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden p-6 space-y-5 animate-in zoom-in-95 duration-150">
            <div className="flex items-start gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0 shadow-inner">
                <Trash2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  ¿Eliminar usuario del sistema?
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Confirmación de baja en el Gestor de Caracterización SENA
                </p>
              </div>
            </div>

            {deleteError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                <span>{deleteError}</span>
              </div>
            )}

            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Nombre completo:</span>
                <span className="font-bold text-slate-900">{deleteTargetUser.name}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Correo electrónico:</span>
                <span className="font-mono text-slate-700">{deleteTargetUser.email}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Rol en el sistema:</span>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                  deleteTargetUser.userType === 'instructor' || deleteTargetUser.role === 'docente'
                    ? 'bg-[#00324D] text-white'
                    : 'bg-[#39A900] text-white'
                }`}>
                  {deleteTargetUser.userType === 'instructor' || deleteTargetUser.role === 'docente' ? 'Instructor SENA' : 'Aprendiz SENA'}
                </span>
              </div>
              {deleteTargetUser.documentNumber && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Documento:</span>
                  <span className="font-mono text-slate-800">
                    {deleteTargetUser.documentType || 'CC'} {deleteTargetUser.documentNumber}
                  </span>
                </div>
              )}
              {(deleteTargetUser.ficha || (deleteTargetUser.assignedFichas && deleteTargetUser.assignedFichas.length > 0)) && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Ficha formativa:</span>
                  <span className="font-mono font-bold text-[#2c8200]">
                    {deleteTargetUser.ficha ? `Ficha ${deleteTargetUser.ficha}` : `Fichas: ${deleteTargetUser.assignedFichas?.join(', ')}`}
                  </span>
                </div>
              )}
            </div>

            <p className="text-xs text-slate-600 leading-relaxed bg-amber-50/70 p-3 rounded-xl border border-amber-200/60 text-amber-900">
              {deleteTargetUser.userType === 'instructor' || deleteTargetUser.role === 'docente'
                ? 'Atención (Admin): Vas a dar de baja a este Instructor. Esta acción removerá su vinculación académica del sistema.'
                : 'Atención: Se removerá permanentemente al Aprendiz de la lista y de los muros formativos asociados.'}
            </p>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => {
                  setDeleteTargetUser(null);
                  setDeleteError(null);
                }}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 rounded-xl hover:bg-slate-100 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-2 disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" />
                <span>{isDeleting ? 'Eliminando...' : 'Sí, eliminar usuario'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Password Recovery Modal for Users / Apprentices */}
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
