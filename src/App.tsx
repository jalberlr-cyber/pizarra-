import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Board, Post, User, BoardTemplate, CharacterizeUserRequest, AppNotification } from './types/index.ts';
import { api } from './services/api.ts';
import { notificationService, NotificationRealtimeClient } from './services/notifications.ts';
import { Header } from './components/Header.tsx';
import { BoardCard } from './components/BoardCard.tsx';
import { BoardView } from './components/BoardView.tsx';
import { CreateBoardModal } from './components/CreateBoardModal.tsx';
import { JoinBoardModal } from './components/JoinBoardModal.tsx';
import { TemplatesModal } from './components/TemplatesModal.tsx';
import { TeacherPanel } from './components/TeacherPanel.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { UserManagerView } from './components/UserManagerView.tsx';
import { AdminMasterPanel } from './components/AdminMasterPanel.tsx';
import { EntryPortal } from './components/EntryPortal.tsx';
import { GoogleWorkspaceModal } from './components/GoogleWorkspaceModal.tsx';
import { BrujulaChatbotModal } from './components/BrujulaChatbotModal.tsx';
import { NotificationToastContainer, ToastItem } from './components/NotificationToastContainer.tsx';
import {
  LayoutGrid,
  Plus,
  Search,
  BookOpen,
  Sparkles,
  Users,
  CheckCircle,
  GraduationCap,
  Clock,
  Compass,
  Filter,
  RefreshCw,
  Shield
} from 'lucide-react';

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return sessionStorage.getItem('sena_session_authenticated') === 'true';
  });
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [boards, setBoards] = useState<Board[]>([]);
  const [templates, setTemplates] = useState<BoardTemplate[]>([]);
  const [activeBoardId, setActiveBoardId] = useState<string | null>(null);
  const activeBoardIdRef = useRef<string | null>(null);
  const [activeBoardPosts, setActiveBoardPosts] = useState<Post[]>([]);
  const [allPosts, setAllPosts] = useState<Post[]>([]);
  const [visitedBoardIds, setVisitedBoardIds] = useState<string[]>([]);
  const [serverAccessibleBoardIds, setServerAccessibleBoardIds] = useState<string[]>([]);

  const isInstructorOrAdmin = useMemo(() => {
    if (!currentUser) return false;
    return Boolean(
      currentUser.role === 'docente' ||
      currentUser.role === 'admin' ||
      currentUser.userType === 'instructor' ||
      currentUser.userType === 'admin' ||
      currentUser.email === 'admin@sena.edu.co' ||
      currentUser.email === 'jalberlr@gmail.com'
    );
  }, [currentUser]);

  // Real-Time Notifications State
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  
  // Navigation
  const [activeView, setActiveView] = useState<'boards' | 'board-detail' | 'teacher-panel' | 'templates' | 'user-manager' | 'admin-panel'>('boards');

  // Search & Filter in Board List - Defaults to real_only so real created walls are immediately prioritized
  const [boardSearchQuery, setBoardSearchQuery] = useState('');
  const [boardSubjectFilter, setBoardSubjectFilter] = useState('all');
  const [boardTimeFilter, setBoardTimeFilter] = useState<'all' | 'real_only' | 'today' | 'mine' | 'demos'>('real_only');
  const [isRefreshingBoards, setIsRefreshingBoards] = useState(false);

  const handleRefreshBoards = async () => {
    setIsRefreshingBoards(true);
    try {
      const updatedBoards = await api.getBoards();
      const sorted = [...updatedBoards].sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
      setBoards(sorted);
    } catch (err) {
      console.error('Error refreshing boards:', err);
    } finally {
      setIsRefreshingBoards(false);
    }
  };

  // Modals
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);
  const [isTemplatesModalOpen, setIsTemplatesModalOpen] = useState(false);
  const [isGoogleWorkspaceModalOpen, setIsGoogleWorkspaceModalOpen] = useState(false);
  const [isBrujulaOpen, setIsBrujulaOpen] = useState(false);
  const [selectedTemplateForCreate, setSelectedTemplateForCreate] = useState<BoardTemplate | null>(null);

  // Auth Modal State
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  const [authModalRole, setAuthModalRole] = useState<'docente' | 'estudiante'>('docente');
  const [authRestrictionMessage, setAuthRestrictionMessage] = useState<string | null>(null);

  const handleRequestCreateBoard = (fromTemplate?: BoardTemplate | null) => {
    const isDocenteOrAdmin = currentUser?.role === 'docente' || currentUser?.role === 'admin' || currentUser?.userType === 'admin';
    if (!isDocenteOrAdmin) {
      setAuthModalMode('login');
      setAuthModalRole('docente');
      setAuthRestrictionMessage(
        'Acceso para Instructores & Administradores: Para crear nuevos muros de formación SENA debes iniciar sesión con una cuenta de Instructor o Administrador SENA.'
      );
      setIsAuthModalOpen(true);
      return;
    }
    setSelectedTemplateForCreate(fromTemplate || null);
    setIsCreateModalOpen(true);
  };

  const [isLoadingInitial, setIsLoadingInitial] = useState(true);
  const [isLoadingPosts, setIsLoadingPosts] = useState(false);
  const [roomNotFoundCode, setRoomNotFoundCode] = useState<string | null>(null);

  // Initial Load
  useEffect(() => {
    loadInitialData();
  }, []);

  const loadInitialData = async () => {
    try {
      const [userData, allUsers, boardsData, templatesData] = await Promise.all([
        api.getCurrentUser(),
        api.getUsers(),
        api.getBoards(),
        api.getTemplates()
      ]);
      const storedUserId = typeof window !== 'undefined' ? localStorage.getItem('sena_active_user_id') : null;
      const storedUserEmail = typeof window !== 'undefined' ? localStorage.getItem('sena_registered_user_email') : null;
      const isGuestParticipant = typeof window !== 'undefined' && sessionStorage.getItem('sena_guest_participant') === 'true';

      let activeUser: User | null = null;
      if (isGuestParticipant) {
        const participantName =
          localStorage.getItem('sena_participant_name') ||
          localStorage.getItem('sena_registered_user_name') ||
          'Participante';
        const participantId =
          storedUserId && storedUserId.startsWith('participant-')
            ? storedUserId
            : `participant-${Date.now()}`;
        activeUser = {
          id: participantId,
          name: participantName,
          email: '',
          userType: 'aprendiz',
          role: 'estudiante',
          avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(participantName)}&backgroundColor=dcfce7`,
          createdAt: new Date().toISOString()
        };
      } else {
        activeUser = (storedUserId ? allUsers.find(u => u.id === storedUserId) : null) || null;
        if (!activeUser && storedUserEmail) {
          activeUser = allUsers.find(u => u.email.toLowerCase() === storedUserEmail.toLowerCase()) || null;
        }
        // Prioritize the real registered instructor if legacy demo user was stored
        if (!activeUser || activeUser.id === 'user-docente-1') {
          const registeredInstructor = allUsers.find(u => u.id === 'user-instructor-1794403030854' || u.email === 'jalberlr@gmail.com');
          if (registeredInstructor) {
            activeUser = registeredInstructor;
          }
        }
        if (!activeUser) {
          activeUser = userData;
        }
      }

      setCurrentUser(activeUser);
      if (activeUser?.id && typeof window !== 'undefined') {
        localStorage.setItem('sena_active_user_id', activeUser.id);
        if (!isGuestParticipant) {
          localStorage.setItem('sena_registered_user_name', activeUser.name);
          localStorage.setItem('sena_registered_user_email', activeUser.email);
        }
      }
      setUsers(allUsers);
      let currentBoardsList = boardsData;
      setBoards(currentBoardsList);
      setTemplates(templatesData);

      // Check ?room=CODE, ?code=CODE or ?board=ID (from share links)
      const params = new URLSearchParams(window.location.search);
      const roomParam = params.get('room') || params.get('code') || params.get('board');
      if (roomParam) {
        let found = currentBoardsList.find(
          (b) => b.accessCode.toUpperCase() === roomParam.toUpperCase() || b.id === roomParam
        );
        if (!found) {
          try {
            found = await api.joinBoard(roomParam);
            if (found && !currentBoardsList.some(b => b.id === found!.id)) {
              currentBoardsList = [found, ...currentBoardsList];
              setBoards(currentBoardsList);
            }
          } catch (e) {
            console.warn('Could not auto-fetch shared room:', e);
          }
        }
        if (found) {
          setRoomNotFoundCode(null);
          sessionStorage.setItem(`sena_unlocked_${found.id}`, 'true');
          sessionStorage.setItem('sena_pending_room', found.accessCode);
          sessionStorage.setItem('sena_pending_board_id', found.id);

          const isInstructorSession =
            sessionStorage.getItem('sena_instructor_logged_in') === 'true' &&
            (activeUser?.role === 'docente' ||
              activeUser?.role === 'admin' ||
              activeUser?.userType === 'instructor' ||
              activeUser?.userType === 'admin');

          if (!isInstructorSession) {
            const participantName =
              (typeof window !== 'undefined' && localStorage.getItem('sena_participant_name')) ||
              'Participante';
            const existingParticipantId = typeof window !== 'undefined' ? localStorage.getItem('sena_active_user_id') : null;
            const participantId =
              existingParticipantId && existingParticipantId.startsWith('participant-')
                ? existingParticipantId
                : `participant-${Date.now()}`;
            const participantUser: User = {
              id: participantId,
              name: participantName,
              email: '',
              userType: 'aprendiz',
              role: 'estudiante',
              avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(participantName)}&backgroundColor=dcfce7`,
              createdAt: new Date().toISOString()
            };
            sessionStorage.setItem('sena_guest_participant', 'true');
            sessionStorage.removeItem('sena_instructor_logged_in');
            if (typeof window !== 'undefined') {
              localStorage.setItem('sena_active_user_id', participantUser.id);
            }
            setCurrentUser(participantUser);
          }

          const visitedUserId = isInstructorSession ? activeUser?.id : (typeof window !== 'undefined' ? localStorage.getItem('sena_active_user_id') : undefined) || activeUser?.id;
          recordBoardVisit(found, visitedUserId || undefined);
          sessionStorage.setItem('sena_session_authenticated', 'true');
          setIsAuthenticated(true);
          setActiveBoardId(found.id);
          setActiveView('board-detail');
        } else {
          setRoomNotFoundCode(roomParam.trim().toUpperCase());
        }
      }
    } catch (err) {
      console.error('Failed to load initial data:', err);
    } finally {
      setIsLoadingInitial(false);
    }
  };

  // Sync ref and load board posts when active board changes
  useEffect(() => {
    activeBoardIdRef.current = activeBoardId;
    if (activeBoardId) {
      loadBoardPosts(activeBoardId);
    }
  }, [activeBoardId]);

  // Real-Time Notification Engine & Live Board Sync Subscription
  useEffect(() => {
    if (!currentUser?.id) return;

    // Load initial notifications for current user
    notificationService.getNotifications()
      .then((data) => {
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      })
      .catch((err) => console.warn('Error loading notifications:', err));

    // Connect WebSocket / SSE client
    const realtimeClient = new NotificationRealtimeClient(currentUser.id);

    realtimeClient.connect(
      (newNotif) => {
        setNotifications((prev) => [newNotif, ...prev.filter((n) => n.id !== newNotif.id)]);
        setUnreadCount((prev) => prev + 1);

        // Auto-refresh active board posts when a matching notification arrives
        if (
          activeBoardIdRef.current &&
          newNotif.boardId === activeBoardIdRef.current &&
          ['new_evidence', 'feedback', 'comment'].includes(newNotif.type)
        ) {
          loadBoardPosts(activeBoardIdRef.current);
        }

        // Slide in floating toast alert
        const toastId = `toast-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
        setToasts((prev) => [{ id: toastId, notification: newNotif }, ...prev.slice(0, 2)]);

        setTimeout(() => {
          setToasts((prev) => prev.filter((t) => t.id !== toastId));
        }, 7500);
      },
      (newCount) => {
        setUnreadCount(newCount);
      },
      (initialNotifs, count) => {
        setNotifications(initialNotifs);
        setUnreadCount(count);
      },
      (boardEvent) => {
        if (activeBoardIdRef.current && boardEvent.boardId === activeBoardIdRef.current) {
          loadBoardPosts(activeBoardIdRef.current);
        }
        if (boardEvent.event === 'board_updated' || boardEvent.event === 'section_added') {
          handleRefreshBoards();
        }
      }
    );

    return () => {
      realtimeClient.destroy();
    };
  }, [currentUser?.id]);

  const handleNotificationRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));
  };

  const handleAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
  };

  const handleNotificationDeleted = (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  const handleNavigateFromNotification = (boardId: string, postId?: string) => {
    setActiveBoardId(boardId);
    setActiveView('board-detail');
    if (postId) {
      loadBoardPosts(boardId);
    }
  };

  const handleTriggerTestNotification = async () => {
    try {
      const activeBoard = boards.find((b) => b.id === activeBoardId) || boards[0];
      const isDocente = currentUser?.role === 'docente' || currentUser?.role === 'admin';
      const apprenticeName = (currentUser?.userType === 'aprendiz' || currentUser?.role === 'estudiante')
        ? currentUser.name
        : (currentUser?.name || 'Aprendiz Registrado');
      const instructorName = activeBoard?.creatorName || (currentUser?.role === 'docente' || currentUser?.role === 'admin' ? currentUser.name : 'Instructor SENA');
      await notificationService.testNotification({
        type: isDocente ? 'new_evidence' : 'new_guide',
        title: isDocente
          ? `Nueva Entrega de Evidencia: ${apprenticeName}`
          : `Nueva Guía Didáctica: ${instructorName}`,
        message: isDocente
          ? `${apprenticeName} ha cargado una evidencia técnica en "${activeBoard?.title || 'Muro SENA'}".`
          : `El instructor ${instructorName} ha publicado un recurso pedagógico en "${activeBoard?.title || 'Muro SENA'}".`,
        boardId: activeBoard?.id || ''
      });
    } catch (e) {
      console.warn('Error triggering test notification:', e);
    }
  };

  // Load all posts for Teacher Panel and for Apprentice evidence-board matching
  useEffect(() => {
    if (activeView === 'teacher-panel' || (isAuthenticated && currentUser?.id && !isInstructorOrAdmin)) {
      loadAllPosts();
    }
  }, [activeView, boards.length, isAuthenticated, currentUser?.id, isInstructorOrAdmin]);

  // Sync local + server visited/accessible boards whenever user changes
  useEffect(() => {
    const userId = currentUser?.id;
    if (!userId) {
      setVisitedBoardIds([]);
      setServerAccessibleBoardIds([]);
      return;
    }

    setVisitedBoardIds(readLocalVisitedIds(userId));

    if (!isInstructorOrAdmin) {
      if (boardTimeFilter === 'mine') {
        setBoardTimeFilter('all');
      }
      api.getAccessibleBoardIds(userId)
        .then((res) => {
          setServerAccessibleBoardIds(res.accessibleBoardIds || []);
        })
        .catch(() => {
          setServerAccessibleBoardIds([]);
        });
    } else {
      setServerAccessibleBoardIds([]);
    }
  }, [currentUser?.id, isAuthenticated, isInstructorOrAdmin]);

  const loadBoardPosts = async (boardId: string) => {
    setIsLoadingPosts(true);
    try {
      const posts = await api.getPosts(boardId);
      if (activeBoardIdRef.current === boardId) {
        setActiveBoardPosts(posts);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoadingPosts(false);
    }
  };

  const loadAllPosts = async () => {
    try {
      const posts = await api.getAllPosts();
      setAllPosts(posts);
    } catch (err) {
      console.error(err);
    }
  };

  // Switch User
  const handleSwitchUser = async (userId: string) => {
    try {
      const switched = await api.switchUser(userId);
      setCurrentUser(switched);
      // Reload posts if inside board
      if (activeBoardId) {
        loadBoardPosts(activeBoardId);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Characterization & User Management
  const handleCharacterizeUser = async (data: CharacterizeUserRequest) => {
    await api.characterizeUser(data);
    const updatedUsers = await api.getUsers();
    setUsers(updatedUsers);
  };

  const handleUpdateUserCharacterization = async (id: string, data: Partial<CharacterizeUserRequest>) => {
    const res = await api.updateUserCharacterization(id, data);
    const updatedUsers = await api.getUsers();
    setUsers(updatedUsers);
    if (currentUser?.id === id) {
      setCurrentUser(res.user);
    }
  };

  const handleDeleteUser = async (id: string) => {
    await api.deleteUser(id);
    const updatedUsers = await api.getUsers();
    setUsers(updatedUsers);
    if (currentUser?.id === id) {
      const me = await api.getCurrentUser();
      setCurrentUser(me);
    }
  };

  const handleRefreshUsers = async () => {
    const updatedUsers = await api.getUsers();
    setUsers(updatedUsers);
  };


  // Board Actions
  const handleCreateBoard = async (boardData: Partial<Board>) => {
    try {
      const effectiveCreatorName = (boardData.creatorName && boardData.creatorName.trim())
        || currentUser?.name
        || 'Instructor SENA';
      const effectiveCreatorId = boardData.creatorId || currentUser?.id;
      const payload: Partial<Board> = {
        ...boardData,
        creatorId: effectiveCreatorId,
        creatorName: effectiveCreatorName
      };
      const created = await api.createBoard(payload);
      if (typeof window !== 'undefined') {
        sessionStorage.setItem(`sena_unlocked_${created.id}`, 'true');
      }
      setBoards((prev) => [created, ...prev.filter((b) => b.id !== created.id)]);
      setBoardSearchQuery('');
      setBoardSubjectFilter('all');
      if (boardTimeFilter === 'demos') {
        setBoardTimeFilter('real_only');
      }
      setActiveBoardPosts([]);
      setActiveBoardId(created.id);
      setActiveView('board-detail');
    } catch (err) {
      console.error(err);
      throw err;
    }
  };

  const handleUpdateBoard = async (boardId: string, updates: Partial<Board>) => {
    try {
      const updated = await api.updateBoard(boardId, updates);
      setBoards((prev) => prev.map((b) => (b.id === boardId ? updated : b)));
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteBoard = async (boardId: string) => {
    try {
      await api.deleteBoard(boardId);
      setBoards((prev) => prev.filter((b) => b.id !== boardId));
      if (activeBoardId === boardId) {
        setActiveBoardId(null);
        setActiveView('boards');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleJoinBoard = async (code: string) => {
    const board = await api.joinBoard(code);
    if (typeof window !== 'undefined') {
      sessionStorage.setItem(`sena_unlocked_${board.id}`, 'true');
    }
    recordBoardVisit(board, currentUser?.id);
    setBoards((prev) => (prev.some((b) => b.id === board.id) ? prev : [board, ...prev]));
    setActiveBoardId(board.id);
    setActiveView('board-detail');
  };

  // Post Actions
  const handleCreatePost = async (postData: Partial<Post>) => {
    if (!activeBoardId) return;
    try {
      const payload: Partial<Post> = {
        ...postData,
        authorId: postData.authorId || currentUser?.id,
        authorName: (postData.authorName && postData.authorName.trim()) || currentUser?.name || 'Participante',
        authorRole: postData.authorRole || currentUser?.role || 'estudiante',
        authorAvatar: postData.authorAvatar || currentUser?.avatar
      };
      const created = await api.createPost(activeBoardId, payload);
      setActiveBoardPosts((prev) => [created, ...prev.filter((p) => p.id !== created.id)]);
      setAllPosts((prev) => [created, ...prev.filter((p) => p.id !== created.id)]);
    } catch (err) {
      console.error(err);
      throw err;
    }
  };

  const handleUpdatePost = async (postId: string, postData: Partial<Post>) => {
    try {
      const updated = await api.updatePost(postId, postData);
      setActiveBoardPosts((prev) => prev.map((p) => (p.id === postId ? updated : p)));
    } catch (err) {
      console.error(err);
      throw err;
    }
  };

  const handleDeletePost = async (postId: string) => {
    try {
      await api.deletePost(postId);
      setActiveBoardPosts(activeBoardPosts.filter((p) => p.id !== postId));
      setAllPosts((prev) => prev.filter((p) => p.id !== postId));
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdatePostPosition = async (postId: string, posX?: number, posY?: number, columnId?: string) => {
    try {
      await api.updatePostPosition(postId, posX, posY, columnId);
      // Local state is already optimistically updated
    } catch (err) {
      console.error(err);
    }
  };

  const handleGradePost = async (
    postId: string,
    score: number,
    feedback: string,
    maxScore: number,
    status: 'revisada' | 'pendiente',
    judgment?: 'aprobado' | 'no_aprobado',
    scaleType?: 'numeric_100' | 'binary_sena'
  ) => {
    try {
      const graderName = currentUser?.name || 'Instructor SENA';
      const graded = await api.gradePost(postId, score, feedback, maxScore, status, graderName, judgment, scaleType);
      setActiveBoardPosts(activeBoardPosts.map((p) => (p.id === postId ? graded : p)));
      setAllPosts(allPosts.map((p) => (p.id === postId ? graded : p)));
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleReaction = async (postId: string, emoji: string) => {
    try {
      const updated = await api.toggleReaction(postId, emoji);
      setActiveBoardPosts(activeBoardPosts.map((p) => (p.id === postId ? updated : p)));
    } catch (err) {
      console.error(err);
    }
  };

  // Toggle Like (from alfredang/padlet)
  const handleToggleLike = async (postId: string) => {
    try {
      const updated = await api.toggleLike(postId);
      setActiveBoardPosts(activeBoardPosts.map((p) => (p.id === postId ? updated : p)));
    } catch (err) {
      console.error(err);
    }
  };

  // Toggle Pin (from alfredang/padlet)
  const handleTogglePin = async (postId: string) => {
    try {
      const updated = await api.togglePin(postId);
      setActiveBoardPosts(activeBoardPosts.map((p) => (p.id === postId ? updated : p)));
    } catch (err) {
      console.error(err);
    }
  };

  // Set Announcement Banner (from alfredang/padlet)
  const handleSetAnnouncement = async (announcement: string) => {
    if (!activeBoardId) return;
    try {
      const updated = await api.setAnnouncement(activeBoardId, announcement);
      setBoards(boards.map((b) => (b.id === activeBoardId ? updated : b)));
    } catch (err) {
      console.error(err);
    }
  };

  // Read locally visited board IDs strictly scoped to current user (or guest browser session)
  const readLocalVisitedIds = (userId?: string): string[] => {
    try {
      if (typeof window === 'undefined' || !userId) return [];
      const collected = new Set<string>();
      const rawUser = localStorage.getItem(`sena_visited_boards_${userId}`);
      if (rawUser) {
        const parsed = JSON.parse(rawUser);
        if (Array.isArray(parsed)) parsed.forEach((id) => typeof id === 'string' && collected.add(id));
      }
      if (userId.startsWith('participant-')) {
        const rawGuest = localStorage.getItem('sena_visited_boards_guest');
        if (rawGuest) {
          const parsed = JSON.parse(rawGuest);
          if (Array.isArray(parsed)) parsed.forEach((id) => typeof id === 'string' && collected.add(id));
        }
      }
      return Array.from(collected);
    } catch {
      return [];
    }
  };

  // Record visit both locally (per-user) and on the server
  const recordBoardVisit = (board: Board, userIdOverride?: string) => {
    if (!board?.id) return;
    const effectiveUserId = userIdOverride || currentUser?.id;
    saveRecentRoom(board.accessCode, board.title);
    if (typeof window !== 'undefined') {
      sessionStorage.setItem(`sena_unlocked_${board.id}`, 'true');
      if (effectiveUserId) {
        try {
          const key = `sena_visited_boards_${effectiveUserId}`;
          const prevRaw = localStorage.getItem(key);
          const prev: string[] = prevRaw ? JSON.parse(prevRaw) : [];
          if (!prev.includes(board.id)) {
            localStorage.setItem(key, JSON.stringify([board.id, ...prev]));
          }
          if (effectiveUserId.startsWith('participant-')) {
            const guestRaw = localStorage.getItem('sena_visited_boards_guest');
            const guestPrev: string[] = guestRaw ? JSON.parse(guestRaw) : [];
            if (!guestPrev.includes(board.id)) {
              localStorage.setItem('sena_visited_boards_guest', JSON.stringify([board.id, ...guestPrev]));
            }
          }
        } catch {
          // ignore localStorage quota errors
        }
      }
    }
    setVisitedBoardIds((prev) => (prev.includes(board.id) ? prev : [board.id, ...prev]));
    if (effectiveUserId) {
      api.recordBoardVisit(board.id, effectiveUserId).catch(() => {});
    }
  };

  // Save recent rooms to localStorage (from alfredang/padlet)
  const saveRecentRoom = (code: string, title: string) => {
    try {
      const raw = localStorage.getItem('padlet-recent-rooms');
      const list = raw ? JSON.parse(raw) : [];
      const filtered = list.filter((r: any) => r.code !== code);
      filtered.unshift({ code, title: title || '', lastVisited: Date.now() });
      localStorage.setItem('padlet-recent-rooms', JSON.stringify(filtered.slice(0, 8)));
    } catch (e) {
      // ignore
    }
  };

  const getRecentRooms = (): { code: string; title: string; lastVisited: number }[] => {
    try {
      const raw = localStorage.getItem('padlet-recent-rooms');
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  };

  // Active Board object
  const currentBoard = boards.find((b) => b.id === activeBoardId);

  // Safeguard: if board-detail is active for an ID not currently in boards state, fetch it directly
  useEffect(() => {
    if (activeView === 'board-detail' && activeBoardId && !currentBoard && !isLoadingInitial) {
      api.getBoard(activeBoardId)
        .then((fetched) => {
          if (fetched) {
            setBoards((prev) => (prev.some((b) => b.id === fetched.id) ? prev : [fetched, ...prev]));
          }
        })
        .catch(() => {
          // ignore if deleted
        });
    }
  }, [activeView, activeBoardId, currentBoard, isLoadingInitial]);

  // When activeBoardId is set, record visit, save to recent rooms, and keep URL ?room=CODE intact
  useEffect(() => {
    if (currentBoard) {
      recordBoardVisit(currentBoard);
      const url = new URL(window.location.href);
      url.searchParams.set('room', currentBoard.accessCode);
      window.history.replaceState({}, '', url.toString());
    } else if (isAuthenticated && !isLoadingInitial && activeView === 'boards' && !activeBoardId) {
      const url = new URL(window.location.href);
      if (url.searchParams.has('room')) {
        url.searchParams.delete('room');
        window.history.replaceState({}, '', url.toString());
      }
    }
  }, [currentBoard?.id, isAuthenticated, isLoadingInitial, activeView, activeBoardId]);

  // SOLO PARA APRENDICES: solo mostrar los muros a los que han subido evidencias o han visitado.
  // Instructores y administradores mantienen visibilidad completa del catálogo.
  const visibleDashboardBoards = useMemo(() => {
    if (isInstructorOrAdmin) {
      return boards;
    }

    const accessibleSet = new Set<string>([
      ...visitedBoardIds,
      ...serverAccessibleBoardIds
    ]);

    const normalizeName = (val?: string) => (val || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const userNameNorm = normalizeName(currentUser?.name);
    const isGenericName =
      !userNameNorm ||
      userNameNorm === 'participante' ||
      userNameNorm === 'aprendiz' ||
      userNameNorm === 'usuario sena';

    for (const p of allPosts) {
      if (!p.boardId) continue;
      const matchesById = Boolean(currentUser?.id && p.authorId === currentUser.id);
      const authorNorm = normalizeName(p.authorName);
      const matchesByName =
        !isGenericName &&
        Boolean(
          authorNorm === userNameNorm ||
          authorNorm.startsWith(`${userNameNorm} •`) ||
          authorNorm.startsWith(`${userNameNorm} -`)
        );
      if (matchesById || matchesByName) {
        accessibleSet.add(p.boardId);
      }
    }

    if (typeof window !== 'undefined') {
      for (const b of boards) {
        if (sessionStorage.getItem(`sena_unlocked_${b.id}`) === 'true') {
          accessibleSet.add(b.id);
        }
        if (currentUser?.id && b.creatorId === currentUser.id) {
          accessibleSet.add(b.id);
        }
      }
    }

    return boards.filter((b) => accessibleSet.has(b.id));
  }, [isInstructorOrAdmin, boards, visitedBoardIds, serverAccessibleBoardIds, allPosts, currentUser?.id, currentUser?.name]);

  const visibleRecentRooms = useMemo(() => {
    const rooms = getRecentRooms();
    if (isInstructorOrAdmin) return rooms;
    const visibleCodes = new Set(visibleDashboardBoards.map((b) => (b.accessCode || '').toUpperCase()));
    return rooms.filter((r) => visibleCodes.has((r.code || '').toUpperCase()));
  }, [isInstructorOrAdmin, visibleDashboardBoards, activeBoardId]);

  // Real vs Demo counts (scoped to visibleDashboardBoards)
  const realBoardsCount = useMemo(() => {
    return visibleDashboardBoards.filter(b => !b.isDemo).length;
  }, [visibleDashboardBoards]);

  const demoBoardsCount = useMemo(() => {
    return visibleDashboardBoards.filter(b => b.isDemo).length;
  }, [visibleDashboardBoards]);

  // Today's boards count (scoped to visibleDashboardBoards)
  const todayBoardsCount = useMemo(() => {
    return visibleDashboardBoards.filter(b => {
      if (!b.createdAt) return false;
      const diffHours = (Date.now() - new Date(b.createdAt).getTime()) / (1000 * 60 * 60);
      return diffHours >= 0 && diffHours < 28;
    }).length;
  }, [visibleDashboardBoards]);

  // Filtered Boards for Home view (scoped to visibleDashboardBoards)
  const filteredBoards = useMemo(() => {
    return visibleDashboardBoards.filter((b) => {
      // Real only (exclude demos)
      if (boardTimeFilter === 'real_only' && b.isDemo) {
        return false;
      }
      // Demos only
      if (boardTimeFilter === 'demos' && !b.isDemo) {
        return false;
      }
      if (boardSubjectFilter !== 'all' && !b.subject.toLowerCase().includes(boardSubjectFilter.toLowerCase())) {
        return false;
      }
      if (boardTimeFilter === 'today') {
        if (!b.createdAt) return false;
        const diffHours = (Date.now() - new Date(b.createdAt).getTime()) / (1000 * 60 * 60);
        if (diffHours < 0 || diffHours > 28) return false;
      }
      if (boardTimeFilter === 'mine' && currentUser) {
        const normalizedUserName = (currentUser.name || '').toLowerCase().trim();
        const normalizedCreatorName = (b.creatorName || '').replace(/^Por\s+/i, '').toLowerCase().trim();
        const isMine = b.creatorId === currentUser.id || (normalizedUserName && normalizedCreatorName === normalizedUserName);
        if (!isMine) return false;
      }
      if (boardSearchQuery.trim()) {
        const q = boardSearchQuery.toLowerCase();
        const matchTitle = b.title.toLowerCase().includes(q);
        const matchSubject = b.subject.toLowerCase().includes(q);
        const matchDesc = b.description.toLowerCase().includes(q);
        const matchCode = b.accessCode.toLowerCase().includes(q);
        const matchCreator = b.creatorName?.toLowerCase().includes(q);
        if (!matchTitle && !matchSubject && !matchDesc && !matchCode && !matchCreator) return false;
      }
      return true;
    });
  }, [visibleDashboardBoards, boardSubjectFilter, boardTimeFilter, boardSearchQuery, currentUser]);

  if (isLoadingInitial) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#39A900] text-white flex items-center justify-center mx-auto shadow-xl animate-pulse">
            <svg viewBox="0 0 100 100" className="w-7 h-7 fill-white">
              <circle cx="50" cy="22" r="11" />
              <path d="M50 38 L34 70 L42 70 L50 54 L58 70 L66 70 Z" />
              <path d="M22 62 L32 46 L37 51 L29 64 Z" />
              <path d="M78 62 L68 46 L63 51 L71 64 Z" />
              <rect x="24" y="76" width="52" height="7" rx="3.5" />
            </svg>
          </div>
          <p className="text-white font-bold text-sm tracking-wide">Cargando SENA Wall...</p>
          <p className="text-slate-500 text-xs">Servicio Nacional de Aprendizaje</p>
        </div>
      </div>
    );
  }

  // ENTRY PORTAL (GATEWAY ANTES DE ENTRAR AL APLICATIVO)
  if (!isAuthenticated) {
    const urlParams = new URLSearchParams(window.location.search);
    const roomFromUrl = urlParams.get('room') || urlParams.get('code') || urlParams.get('board') || sessionStorage.getItem('sena_pending_room');

    return (
      <EntryPortal
        users={users}
        boards={boards}
        initialRoomCode={roomFromUrl}
        roomNotFoundCode={roomNotFoundCode}
        onLoginSuccess={async (user, targetCode) => {
          Object.keys(sessionStorage)
            .filter((k) => k.startsWith('sena_unlocked_'))
            .forEach((k) => sessionStorage.removeItem(k));
          sessionStorage.setItem('sena_session_authenticated', 'true');
          sessionStorage.removeItem('sena_guest_participant');
          const isInst = user.role === 'docente' || user.role === 'admin' || user.userType === 'instructor' || user.userType === 'admin';
          if (isInst) {
            sessionStorage.setItem('sena_instructor_logged_in', 'true');
          } else {
            sessionStorage.removeItem('sena_instructor_logged_in');
          }
          if (user?.id && typeof window !== 'undefined') {
            localStorage.setItem('sena_active_user_id', user.id);
            localStorage.setItem('sena_registered_user_name', user.name);
            localStorage.setItem('sena_registered_user_email', user.email);
          }
          setCurrentUser(user);
          setIsAuthenticated(true);

          // Solo redirigir si se pasó un enlace/código explícito (evita secuestrar el login del instructor)
          const redirectCode = targetCode || roomFromUrl || undefined;
          if (redirectCode) {
            let targetBoard = boards.find(
              (b) => b.accessCode.toUpperCase() === redirectCode.toUpperCase() || b.id === redirectCode
            );
            if (!targetBoard) {
              try {
                targetBoard = await api.joinBoard(redirectCode);
                if (targetBoard && !boards.some(b => b.id === targetBoard!.id)) {
                  setBoards(prev => [targetBoard!, ...prev]);
                }
              } catch (err) {
                console.warn('Auto-join on login note:', err);
              }
            }

            if (targetBoard) {
              sessionStorage.setItem(`sena_unlocked_${targetBoard.id}`, 'true');
              sessionStorage.removeItem('sena_pending_room');
              sessionStorage.removeItem('sena_pending_board_id');
              recordBoardVisit(targetBoard, user.id);
              setActiveBoardId(targetBoard.id);
              setActiveView('board-detail');
              loadBoardPosts(targetBoard.id);
            }
          }
        }}
        onJoinBoardSuccess={(board, guestName) => {
          sessionStorage.setItem('sena_session_authenticated', 'true');
          sessionStorage.setItem(`sena_unlocked_${board.id}`, 'true');

          const isInstructorSession =
            sessionStorage.getItem('sena_instructor_logged_in') === 'true' &&
            (currentUser?.role === 'docente' ||
              currentUser?.role === 'admin' ||
              currentUser?.userType === 'instructor' ||
              currentUser?.userType === 'admin');

          if (!isInstructorSession) {
            const cleanName = (guestName && guestName.trim())
              || (typeof window !== 'undefined' && localStorage.getItem('sena_participant_name'))
              || 'Participante';
            const existingParticipantId = typeof window !== 'undefined' ? localStorage.getItem('sena_active_user_id') : null;
            const participantId =
              existingParticipantId && existingParticipantId.startsWith('participant-')
                ? existingParticipantId
                : `participant-${Date.now()}`;
            const participantUser: User = {
              id: participantId,
              name: cleanName,
              email: '',
              userType: 'aprendiz',
              role: 'estudiante',
              avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(cleanName)}&backgroundColor=dcfce7`,
              createdAt: new Date().toISOString()
            };
            sessionStorage.setItem('sena_guest_participant', 'true');
            sessionStorage.removeItem('sena_instructor_logged_in');
            if (typeof window !== 'undefined') {
              localStorage.setItem('sena_active_user_id', participantUser.id);
              if (guestName && guestName.trim()) {
                localStorage.setItem('sena_participant_name', guestName.trim());
              }
            }
            setCurrentUser(participantUser);
          }

          const joinedUserId = isInstructorSession
            ? currentUser?.id
            : (typeof window !== 'undefined' ? localStorage.getItem('sena_active_user_id') : undefined) || undefined;
          recordBoardVisit(board, joinedUserId);
          setBoards((prev) => (prev.some((b) => b.id === board.id) ? prev : [board, ...prev]));
          setActiveBoardPosts([]);
          setActiveBoardId(board.id);
          setActiveView('board-detail');
          setIsAuthenticated(true);
        }}
        onCharacterizeUser={handleCharacterizeUser}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      
      {/* Universal Top Bar */}
      <Header
        currentUser={currentUser}
        users={users}
        activeView={activeView}
        notifications={notifications}
        unreadCount={unreadCount}
        totalBoards={visibleDashboardBoards.length}
        onNotificationRead={handleNotificationRead}
        onAllNotificationsRead={handleAllNotificationsRead}
        onNotificationDeleted={handleNotificationDeleted}
        onNavigateToBoard={handleNavigateFromNotification}
        onTriggerTestNotification={handleTriggerTestNotification}
        onNavigate={(view) => {
          if (view === 'boards') {
            setActiveBoardId(null);
          }
          setActiveView(view);
        }}
        onSwitchUser={handleSwitchUser}
        onOpenCreateBoard={() => handleRequestCreateBoard()}
        onOpenJoinBoard={() => setIsJoinModalOpen(true)}
        onOpenAuthModal={(mode, role) => {
          setAuthModalMode(mode || 'login');
          setAuthModalRole(role || 'docente');
          setAuthRestrictionMessage(null);
          setIsAuthModalOpen(true);
        }}
        onLogout={async () => {
          await api.logout();
          Object.keys(sessionStorage)
            .filter((k) => k.startsWith('sena_unlocked_'))
            .forEach((k) => sessionStorage.removeItem(k));
          sessionStorage.removeItem('sena_session_authenticated');
          sessionStorage.removeItem('sena_instructor_logged_in');
          sessionStorage.removeItem('sena_guest_participant');
          sessionStorage.removeItem('sena_pending_room');
          sessionStorage.removeItem('sena_pending_board_id');
          if (typeof window !== 'undefined') {
            const url = new URL(window.location.href);
            url.searchParams.delete('room');
            url.searchParams.delete('code');
            url.searchParams.delete('board');
            window.history.replaceState({}, '', url.toString());
          }
          setVisitedBoardIds([]);
          setServerAccessibleBoardIds([]);
          setIsAuthenticated(false);
          setActiveBoardId(null);
          setActiveView('boards');
        }}
        onOpenGoogleWorkspace={() => setIsGoogleWorkspaceModalOpen(true)}
        onOpenBrujula={() => setIsBrujulaOpen(true)}
      />

      {/* VIEW: BOARD DETAIL */}
      {activeView === 'board-detail' && currentBoard ? (
        <BoardView
          board={currentBoard}
          boards={boards}
          posts={activeBoardPosts}
          isLoadingPosts={isLoadingPosts}
          currentUser={currentUser}
          onBack={() => {
            setActiveBoardId(null);
            setActiveView('boards');
          }}
          onUpdateBoard={handleUpdateBoard}
          onCreatePost={handleCreatePost}
          onUpdatePost={handleUpdatePost}
          onDeletePost={handleDeletePost}
          onUpdatePostPosition={handleUpdatePostPosition}
          onGradePost={handleGradePost}
          onToggleReaction={handleToggleReaction}
          onToggleLike={handleToggleLike}
          onTogglePin={handleTogglePin}
          onSetAnnouncement={handleSetAnnouncement}
          onRefreshPosts={() => (activeBoardId ? loadBoardPosts(activeBoardId) : undefined)}
        />
      ) : activeView === 'teacher-panel' ? (
        /* VIEW: TEACHER PANEL */
        <TeacherPanel
          boards={boards}
          posts={allPosts}
          currentUser={currentUser}
          onOpenBoard={(boardId) => {
            setActiveBoardId(boardId);
            setActiveView('board-detail');
          }}
          onGradePost={(post) => {
            // Find post in current board or load its board
            setActiveBoardId(post.boardId);
            setActiveView('board-detail');
          }}
          onViewDocument={(post) => {
            setActiveBoardId(post.boardId);
            setActiveView('board-detail');
          }}
          onUpdateBoard={handleUpdateBoard}
        />
      ) : activeView === 'admin-panel' ? (
        /* VIEW: PANEL DE ADMINISTRACIÓN SENA (SUPERVISIÓN CENTRAL) */
        <AdminMasterPanel
          currentUser={currentUser}
          users={users}
          boards={boards}
          onOpenBoard={(boardId) => {
            setActiveBoardId(boardId);
            setActiveView('board-detail');
          }}
          onRefreshBoards={handleRefreshBoards}
          onRefreshUsers={handleRefreshUsers}
          onSwitchUser={handleSwitchUser}
          onDeleteBoard={handleDeleteBoard}
          onDeleteUser={handleDeleteUser}
          onBackToHome={() => setActiveView('boards')}
          onOpenCreateBoard={() => handleRequestCreateBoard()}
        />
      ) : activeView === 'user-manager' ? (
        /* VIEW: GESTOR DE USUARIOS Y CARACTERIZACIÓN SENA */
        <UserManagerView
          users={users}
          currentUser={currentUser}
          boards={boards}
          onOpenBoard={(boardId) => {
            setActiveBoardId(boardId);
            setActiveView('board-detail');
          }}
          onRefreshBoards={handleRefreshBoards}
          onRefreshUsers={handleRefreshUsers}
          onSwitchUser={handleSwitchUser}
          onCharacterizeUser={handleCharacterizeUser}
          onUpdateUserCharacterization={handleUpdateUserCharacterization}
          onDeleteUser={handleDeleteUser}
          onBackToBoards={() => setActiveView('boards')}
        />
      ) : activeView === 'templates' ? (
        /* VIEW: TEMPLATES OVERVIEW */
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 font-display">
              Plantillas de Tableros Educativos
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Estructuras prediseñadas para proyectos de ciencias, talleres de lectura, laboratorios STEM y cronologías históricas.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {templates.map((tpl) => (
              <div
                key={tpl.id}
                className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-sky-700 bg-sky-50 px-2.5 py-0.5 rounded-full">
                      {tpl.subject}
                    </span>
                    <span className="text-xs text-slate-500 capitalize">{tpl.layoutType}</span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 mb-2">
                    {tpl.name}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed mb-4">
                    {tpl.description}
                  </p>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 mb-4">
                    <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                      Fases estructuradas:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {tpl.columns.map((col, i) => (
                        <span key={i} className="text-xs bg-white text-slate-800 px-2 py-0.5 rounded border border-slate-200">
                          {col}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => handleRequestCreateBoard(tpl)}
                  className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors flex items-center justify-center gap-1.5 shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Crear Muro con esta Plantilla</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* VIEW: BOARDS LIST (HOME) */
        <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 w-full">
          
          {/* Hero Welcome Banner */}
          <div className="relative rounded-2xl bg-gradient-to-r from-[#00324D] via-[#004266] to-[#39A900] text-white p-6 sm:p-8 overflow-hidden shadow-sm">
            <div className="relative z-10 max-w-2xl space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-xs text-xs font-semibold text-emerald-100">
                <GraduationCap className="w-4 h-4 text-emerald-300" />
                <span>Servicio Nacional de Aprendizaje · SENA Wall</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight font-display text-white">
                Muros colaborativos de evidencias, guías didácticas y formación
              </h1>
              <p className="text-xs sm:text-sm text-emerald-50/90 leading-relaxed">
                Plataforma institucional tipo Padlet para publicar evidencias de aprendizaje, guías didácticas y material técnico multimedia. Con personalización de fondos, congelación de muros y evaluación continua.
              </p>

              {/* Action buttons in Hero */}
              <div className="pt-2 flex items-center flex-wrap gap-3">
                {(currentUser?.role === 'docente' || currentUser?.role === 'admin' || currentUser?.userType === 'admin') ? (
                  <button
                    onClick={() => handleRequestCreateBoard()}
                    className="px-4 py-2 bg-white text-[#00324D] hover:bg-slate-100 rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1.5"
                    title={currentUser?.role === 'admin' ? "Crear nuevo muro formativo (Administrador)" : "Crear nuevo muro"}
                  >
                    <Plus className="w-4 h-4 text-[#39A900]" />
                    <span>Crear Nuevo Muro</span>
                  </button>
                ) : (
                  <div className="flex items-center flex-wrap gap-2">
                    <button
                      onClick={() => setIsJoinModalOpen(true)}
                      className="px-4 py-2 bg-white text-[#00324D] hover:bg-slate-100 rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1.5"
                    >
                      <BookOpen className="w-4 h-4 text-[#39A900]" />
                      <span>Unirme con Código</span>
                    </button>
                    <button
                      onClick={() => handleRequestCreateBoard()}
                      className="px-3.5 py-2 bg-black/25 hover:bg-black/40 border border-white/20 text-white rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5"
                      title="Iniciar sesión o registrarte como instructor para crear muros"
                    >
                      <GraduationCap className="w-3.5 h-3.5 text-emerald-300" />
                      <span>Crear Muro (Instructor)</span>
                    </button>
                  </div>
                )}

                {(currentUser?.role === 'admin' || currentUser?.userType === 'admin' || currentUser?.email === 'admin@sena.edu.co' || currentUser?.email === 'jalberlr@gmail.com') && (
                  <button
                    onClick={() => setActiveView('admin-panel')}
                    className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-xl text-xs font-black transition-all shadow-xs flex items-center gap-1.5"
                  >
                    <Shield className="w-4 h-4 text-slate-950" />
                    <span>Panel Administrador ({realBoardsCount} Muros Reales · {users.length} Usuarios)</span>
                  </button>
                )}

                {(currentUser?.role === 'admin' || currentUser?.userType === 'admin' || currentUser?.email === 'admin@sena.edu.co' || currentUser?.email === 'jalberlr@gmail.com') && (
                  <button
                    onClick={() => setActiveView('user-manager')}
                    className="px-3.5 py-2 bg-black/35 hover:bg-black/50 border border-white/20 text-white rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5"
                  >
                    <Users className="w-3.5 h-3.5 text-emerald-300" />
                    <span>Gestor de Usuarios ({users.length})</span>
                  </button>
                )}

                <button
                  onClick={() => setIsTemplatesModalOpen(true)}
                  className="px-3.5 py-2 bg-black/30 hover:bg-black/45 border border-white/20 text-white rounded-xl text-xs font-medium transition-colors flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
                  <span>Ver Plantillas SENA</span>
                </button>
              </div>
            </div>
          </div>

          {/* Recent Classrooms Visited (from alfredang/padlet) */}
          {visibleRecentRooms.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs">
              <div className="flex items-center gap-2 mb-2.5 text-xs font-semibold text-slate-700">
                <Clock className="w-4 h-4 text-sky-600" />
                <span>Aulas Recientemente Visitadas</span>
              </div>
              <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                {visibleRecentRooms.map((room) => (
                  <button
                    key={room.code}
                    onClick={() => handleJoinBoard(room.code)}
                    className="px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-sky-50 border border-slate-200 hover:border-sky-300 text-xs text-left transition-colors shrink-0 flex items-center gap-2"
                  >
                    <div className="w-6 h-6 rounded-md bg-sky-100 text-sky-700 flex items-center justify-center font-bold text-[10px]">
                      {room.code.slice(0, 2)}
                    </div>
                    <div>
                      <p className="font-semibold text-slate-800 truncate max-w-[150px]">
                        {room.title || 'Tablero'}
                      </p>
                      <p className="font-mono text-[10px] text-slate-400">
                        Código: {room.code}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quick Date Filters and Refresh Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-xs">
            <div className="flex items-center flex-wrap gap-2">
              <span className="text-xs font-semibold text-slate-500 mr-1 flex items-center gap-1">
                <Filter className="w-3.5 h-3.5 text-slate-400" />
                <span>Mostrar:</span>
              </span>

              <button
                onClick={() => setBoardTimeFilter('real_only')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  boardTimeFilter === 'real_only'
                    ? 'bg-[#39A900] text-white shadow-xs font-black'
                    : 'bg-emerald-50 text-emerald-900 border border-emerald-300 hover:bg-emerald-100'
                }`}
                title="Mostrar únicamente muros reales creados por usuarios (excluyendo demostraciones)"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>🌟 Muros Reales Creados ({realBoardsCount})</span>
              </button>

              <button
                onClick={() => setBoardTimeFilter('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  boardTimeFilter === 'all'
                    ? 'bg-[#00324D] text-white shadow-xs font-bold'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Todos ({visibleDashboardBoards.length})
              </button>

              <button
                onClick={() => setBoardTimeFilter('today')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
                  boardTimeFilter === 'today'
                    ? 'bg-amber-500 text-white shadow-xs font-bold'
                    : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
                }`}
              >
                <span>✨ Creados Hoy ({todayBoardsCount})</span>
              </button>

              <button
                onClick={() => setBoardTimeFilter('demos')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  boardTimeFilter === 'demos'
                    ? 'bg-slate-800 text-white shadow-xs font-bold'
                    : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                }`}
                title="Ver las plantillas de demostración iniciales"
              >
                🧪 Demos ({demoBoardsCount})
              </button>
              {(currentUser?.role === 'docente' || currentUser?.role === 'admin' || currentUser?.userType === 'admin') && (
                <button
                  onClick={() => setBoardTimeFilter('mine')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                    boardTimeFilter === 'mine'
                      ? 'bg-[#39A900] text-white shadow-xs font-bold'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Mis Muros Creados
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleRefreshBoards}
                disabled={isRefreshingBoards}
                className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border border-slate-200 disabled:opacity-50"
                title="Actualizar lista de muros desde el servidor"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-[#39A900] ${isRefreshingBoards ? 'animate-spin' : ''}`} />
                <span>Actualizar Muros</span>
              </button>
            </div>
          </div>

          {/* Search, Filter & Quick Stats Row */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-slate-900 font-display">
                Tableros Activos
              </h2>
              <p className="text-xs text-slate-500">
                Selecciona un muro para explorar entregas, publicar o revisar evidencias.
              </p>
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  placeholder="Buscar tablero o código..."
                  value={boardSearchQuery}
                  onChange={(e) => setBoardSearchQuery(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 text-xs text-slate-900 font-medium placeholder:text-slate-500 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-sky-500"
                />
              </div>

              {(currentUser?.role === 'docente' || currentUser?.role === 'admin' || currentUser?.userType === 'admin') ? (
                <button
                  onClick={() => handleRequestCreateBoard()}
                  className="px-3.5 py-1.5 text-xs font-bold text-white bg-[#39A900] hover:bg-[#2c8200] rounded-xl transition-colors flex items-center gap-1 shrink-0 shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Nuevo Muro</span>
                </button>
              ) : (
                <button
                  onClick={() => handleRequestCreateBoard()}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors flex items-center gap-1 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5 text-slate-400" />
                  <span>Crear Muro</span>
                </button>
              )}
            </div>
          </div>

          {/* Boards Grid */}
          {filteredBoards.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center max-w-md mx-auto">
              <LayoutGrid className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              {!isInstructorOrAdmin && visibleDashboardBoards.length === 0 ? (
                <>
                  <p className="text-sm font-semibold text-slate-800">
                    Aún no tienes muros visitados o con evidencias
                  </p>
                  <p className="text-xs text-slate-500 mt-1.5 mb-4 leading-relaxed">
                    En tu vista de aprendiz solo aparecen los muros que ya has visitado o donde has subido evidencias. Ingresa con el código o enlace compartido por tu instructor.
                  </p>
                  <button
                    onClick={() => setIsJoinModalOpen(true)}
                    className="px-4 py-2 bg-[#39A900] hover:bg-[#2c8200] text-white rounded-xl text-xs font-bold shadow-xs inline-flex items-center gap-1.5"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Unirme con Código</span>
                  </button>
                </>
              ) : !isInstructorOrAdmin ? (
                <>
                  <p className="text-sm font-semibold text-slate-800">No se encontraron muros con ese filtro</p>
                  <p className="text-xs text-slate-500 mt-1 mb-4">
                    Prueba con otro término de búsqueda o selecciona &quot;Todos&quot; para ver tus muros visitados o con entregas.
                  </p>
                  <button
                    onClick={() => {
                      setBoardSearchQuery('');
                      setBoardSubjectFilter('all');
                      setBoardTimeFilter('all');
                    }}
                    className="px-4 py-2 bg-[#39A900] hover:bg-[#2c8200] text-white rounded-xl text-xs font-bold shadow-xs"
                  >
                    Ver mis muros
                  </button>
                </>
              ) : (
                <>
                  <p className="text-sm font-semibold text-slate-800">No se encontraron tableros</p>
                  <p className="text-xs text-slate-500 mt-1 mb-4">
                    Prueba con otro término de búsqueda o crea un nuevo muro de formación SENA.
                  </p>
                  <button
                    onClick={() => handleRequestCreateBoard()}
                    className="px-4 py-2 bg-[#39A900] hover:bg-[#2c8200] text-white rounded-xl text-xs font-bold shadow-xs"
                  >
                    Crear Muro SENA
                  </button>
                </>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {filteredBoards.map((board) => (
                <BoardCard
                  key={board.id}
                  board={board}
                  currentUser={currentUser}
                  onOpen={(boardId) => {
                    setActiveBoardId(boardId);
                    setActiveView('board-detail');
                  }}
                  onDelete={handleDeleteBoard}
                />
              ))}
            </div>
          )}

        </main>
      )}

      {/* Create Board Modal */}
      <CreateBoardModal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false);
          setSelectedTemplateForCreate(null);
        }}
        onCreate={handleCreateBoard}
        selectedTemplate={selectedTemplateForCreate}
        currentUser={currentUser}
      />

      {/* Join Board Modal */}
      <JoinBoardModal
        isOpen={isJoinModalOpen}
        onClose={() => setIsJoinModalOpen(false)}
        onJoin={handleJoinBoard}
      />

      {/* Templates Modal */}
      <TemplatesModal
        isOpen={isTemplatesModalOpen}
        onClose={() => setIsTemplatesModalOpen(false)}
        templates={templates}
        onSelectTemplate={(template) => {
          handleRequestCreateBoard(template);
        }}
      />

      {/* Auth Modal (Login / Register with SENA institutional email or basic data) */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => {
          setIsAuthModalOpen(false);
          setAuthRestrictionMessage(null);
        }}
        initialMode={authModalMode}
        initialRole={authModalRole}
        restrictionMessage={authRestrictionMessage}
        onLoginSuccess={(user) => {
          sessionStorage.setItem('sena_session_authenticated', 'true');
          sessionStorage.removeItem('sena_guest_participant');
          const isInst = user.role === 'docente' || user.role === 'admin' || user.userType === 'instructor' || user.userType === 'admin';
          if (isInst) {
            sessionStorage.setItem('sena_instructor_logged_in', 'true');
          } else {
            sessionStorage.removeItem('sena_instructor_logged_in');
          }
          if (user?.id && typeof window !== 'undefined') {
            localStorage.setItem('sena_active_user_id', user.id);
            localStorage.setItem('sena_registered_user_name', user.name);
            localStorage.setItem('sena_registered_user_email', user.email);
          }
          setCurrentUser(user);
          api.getUsers().then(setUsers);
          if ((user.role === 'docente' || user.role === 'admin') && authRestrictionMessage) {
            setIsCreateModalOpen(true);
          }
        }}
      />

      {/* Global Google Workspace Suite Modal */}
      <GoogleWorkspaceModal
        isOpen={isGoogleWorkspaceModalOpen}
        onClose={() => setIsGoogleWorkspaceModalOpen(false)}
        board={currentBoard || (boards[0] || null)}
        posts={activeBoardPosts.length ? activeBoardPosts : allPosts}
        currentUser={currentUser}
        onAttachFileToBoard={(file) => {
          if (currentBoard) {
            handleCreatePost({
              title: file.name,
              content: 'Documento adjunto desde Google Drive',
              evidenceType: file.mimeType.includes('image') ? 'image' : file.mimeType.includes('video') ? 'video' : 'document',
              mediaUrl: file.url,
              externalLink: file.url,
              fileName: file.name,
            });
          }
        }}
      />

      {/* Global Brújula del Saber Modal */}
      <BrujulaChatbotModal
        isOpen={isBrujulaOpen}
        onClose={() => setIsBrujulaOpen(false)}
        currentUser={currentUser}
        currentBoard={currentBoard || (boards[0] || null)}
        onUseTextForPost={(content, title) => {
          setIsBrujulaOpen(false);
          if (currentBoard) {
            handleCreatePost({
              title: title || 'Evidencia orientada por la Brújula del Saber',
              content,
              evidenceType: 'text',
              tags: ['BrújulaIA', 'PlanDePráctica'],
              status: 'pendiente'
            });
          }
        }}
      />

      {/* Floating launcher button for Brújula del Saber */}
      <button
        onClick={() => setIsBrujulaOpen(true)}
        className="fixed bottom-6 right-6 z-40 flex items-center gap-2.5 px-4 py-3 rounded-full bg-gradient-to-r from-[#00324D] via-[#004266] to-[#39A900] text-white shadow-xl hover:shadow-2xl hover:scale-105 active:scale-95 transition-all ring-2 ring-white/50 group no-print"
        title="Abrir Brújula del Saber: Chatbot pedagógico con Gemini 3.8 Flash para aprendices SENA"
      >
        <div className="relative">
          <Compass className="w-5 h-5 text-emerald-300 group-hover:rotate-90 transition-transform duration-300" />
          <span className="absolute -top-1 -right-1 w-2 h-2 bg-emerald-400 rounded-full animate-ping" />
        </div>
        <div className="text-left leading-tight hidden sm:block">
          <p className="text-xs font-black tracking-tight text-white flex items-center gap-1 font-display">
            Brújula del Saber
            <span className="text-[9px] bg-emerald-500/40 text-emerald-100 px-1 rounded font-bold">IA</span>
          </p>
          <p className="text-[10px] text-emerald-100/90 font-medium">Tutor para Aprendices</p>
        </div>
      </button>

      {/* Global Clean Footer */}
      <footer className="mt-auto border-t border-slate-200 bg-white py-6 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2.5">
            <img src="/assets/aistudio/images_20390431.png" alt="SENA" className="w-5 h-5 object-contain" />
            <span className="font-bold text-slate-800 font-display">SENA <span className="text-[#39A900]">Wall</span></span>
            <span aria-hidden="true">·</span>
            <span>Plataforma Institucional de Evidencias, Guías de Aprendizaje y Material Técnico</span>
          </div>
          <div className="flex items-center gap-4 text-slate-400">
            <span>Diseño accesible e interactivo</span>
          </div>
        </div>
      </footer>

      {/* Real-time Floating Notification Toasts */}
      <NotificationToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
        onNavigateToBoard={handleNavigateFromNotification}
      />

    </div>
  );
}
