import React, { useState, useRef, useEffect } from 'react';
import { Board, Post, User, BoardLayout, EvidenceType, Comment, LearningMaterial } from '../types/index.ts';
import { api } from '../services/api.ts';
import { PostCard } from './PostCard.tsx';
import { PostDetailModal } from './PostDetailModal.tsx';
import { UploadModal } from './UploadModal.tsx';
import { GradeModal } from './GradeModal.tsx';
import { CommentDrawer } from './CommentDrawer.tsx';
import { DocumentModal } from './DocumentModal.tsx';
import { PresentationView } from './PresentationView.tsx';
import { BackgroundCustomizerModal } from './BackgroundCustomizerModal.tsx';
import { LearningMaterialsModal } from './LearningMaterialsModal.tsx';
import { UploadMaterialModal } from './UploadMaterialModal.tsx';
import { ShareBoardModal } from './ShareBoardModal.tsx';
import { BoardAccessGate } from './BoardAccessGate.tsx';
import { GoogleWorkspaceModal } from './GoogleWorkspaceModal.tsx';
import { BoardSettingsModal } from './BoardSettingsModal.tsx';
import { RubricGeneratorModal } from './RubricGeneratorModal.tsx';
import { BrujulaChatbotModal } from './BrujulaChatbotModal.tsx';
import { BoardLearnersModal } from './BoardLearnersModal.tsx';
import {
  ArrowLeft,
  Compass,
  Plus,
  Copy,
  Check,
  Columns3,
  LayoutGrid,
  Move,
  GitCommit,
  Tv,
  Download,
  Printer,
  Search,
  Filter,
  Users,
  Key,
  Megaphone,
  Share2,
  Heart,
  ArrowUpDown,
  Edit3,
  Palette,
  Snowflake,
  Flame,
  BookOpen,
  Lock,
  Unlock,
  AlertCircle,
  Settings,
  HardDrive,
  Sparkles,
  CheckCircle2,
  Info,
  ChevronDown,
  ChevronUp,
  RefreshCw
} from 'lucide-react';

interface BoardViewProps {
  board: Board;
  boards?: Board[];
  posts: Post[];
  currentUser: User | null;
  onBack: () => void;
  onUpdateBoard: (boardId: string, updates: Partial<Board>) => void;
  onCreatePost: (postData: Partial<Post>) => Promise<void>;
  onUpdatePost: (postId: string, postData: Partial<Post>) => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
  onUpdatePostPosition: (postId: string, posX?: number, posY?: number, columnId?: string) => Promise<void>;
  onGradePost: (
    postId: string,
    score: number,
    feedback: string,
    maxScore: number,
    status: 'revisada' | 'pendiente',
    judgment?: 'aprobado' | 'no_aprobado',
    scaleType?: 'numeric_100' | 'binary_sena'
  ) => Promise<void>;
  onToggleReaction: (postId: string, emoji: string) => Promise<void>;
  onToggleLike?: (postId: string) => Promise<void>;
  onTogglePin?: (postId: string) => Promise<void>;
  onSetAnnouncement?: (announcement: string) => Promise<void>;
  onRefreshPosts: () => Promise<void> | void;
  isLoadingPosts?: boolean;
}

export const BoardView: React.FC<BoardViewProps> = ({
  board,
  boards = [],
  posts,
  currentUser,
  onBack,
  onUpdateBoard,
  onCreatePost,
  onUpdatePost,
  onDeletePost,
  onUpdatePostPosition,
  onGradePost,
  onToggleReaction,
  onToggleLike,
  onTogglePin,
  onSetAnnouncement,
  onRefreshPosts,
  isLoadingPosts = false
}) => {
  // Filters, Search & Sorting (from alfredang/padlet)
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<EvidenceType | 'all'>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [presentationIndex, setPresentationIndex] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [sortOption, setSortOption] = useState<'newest' | 'oldest' | 'liked' | 'grade' | 'az'>('newest');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showDescription, setShowDescription] = useState(false);

  // Announcement editor
  const [isEditingAnnouncement, setIsEditingAnnouncement] = useState(false);
  const [announcementText, setAnnouncementText] = useState(board.announcement || '');

  // Detail Modal state (from alfredang/padlet openDetail)
  const [detailPost, setDetailPost] = useState<Post | null>(null);
  const [detailComments, setDetailComments] = useState<Comment[]>([]);

  // Other Modals state
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [targetColumnId, setTargetColumnId] = useState<string | undefined>();
  const [isGoogleWorkspaceModalOpen, setIsGoogleWorkspaceModalOpen] = useState(false);
  const [gradingPost, setGradingPost] = useState<Post | null>(null);
  const [commentingPost, setCommentingPost] = useState<Post | null>(null);
  const [viewingDocPost, setViewingDocPost] = useState<Post | null>(null);
  const [viewingDocUrl, setViewingDocUrl] = useState<string | null>(null);
  const [editingPost, setEditingPost] = useState<Post | null>(null);
  const [isPresentationOpen, setIsPresentationOpen] = useState(false);
  const [isBackgroundModalOpen, setIsBackgroundModalOpen] = useState(false);
  const [isMaterialsModalOpen, setIsMaterialsModalOpen] = useState(false);
  const [isUploadMaterialOpen, setIsUploadMaterialOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<'storage' | 'general' | 'privacy' | 'columns'>('storage');
  const [isRubricModalOpen, setIsRubricModalOpen] = useState(false);
  const [isBrujulaOpen, setIsBrujulaOpen] = useState(false);
  const [boardMaterials, setBoardMaterials] = useState<LearningMaterial[]>([]);
  const [isLearnersModalOpen, setIsLearnersModalOpen] = useState(false);

  // Exclusive count of learners who uploaded evidence to THIS board
  const boardLearnersCount = React.useMemo(() => {
    const set = new Set<string>();
    posts.filter((p) => p.boardId === board.id).forEach((p) => {
      const key = (p.authorId && p.authorId.trim()) ? p.authorId : (p.authorName && p.authorName.trim());
      if (key) set.add(key);
    });
    return set.size;
  }, [posts, board.id]);

  // Access verification for protected boards
  const checkIsBoardUnlocked = () => {
    const normalizedCreatorName = (board.creatorName || '').replace(/^Por\s+/i, '').toLowerCase().trim();
    const normalizedUserName = (currentUser?.name || '').toLowerCase().trim();
    const isCreatorMatch =
      currentUser?.id === board.creatorId ||
      (!!normalizedCreatorName && !!normalizedUserName && normalizedCreatorName === normalizedUserName);
    if (currentUser?.role === 'docente' || currentUser?.role === 'admin' || currentUser?.userType === 'admin' || isCreatorMatch) return true;
    if (board.privacy === 'public') return true;
    if (typeof window !== 'undefined') {
      if (sessionStorage.getItem(`sena_unlocked_${board.id}`) === 'true') return true;
      const params = new URLSearchParams(window.location.search);
      const codeParam = params.get('room') || params.get('code');
      if (codeParam && codeParam.trim().toUpperCase() === (board.accessCode || '').trim().toUpperCase()) {
        sessionStorage.setItem(`sena_unlocked_${board.id}`, 'true');
        return true;
      }
    }
    return false;
  };

  const [isAccessVerified, setIsAccessVerified] = useState<boolean>(checkIsBoardUnlocked);
  const [isRefreshingPosts, setIsRefreshingPosts] = useState(false);

  // Re-evaluate access when board or user changes
  useEffect(() => {
    setIsAccessVerified(checkIsBoardUnlocked());
  }, [board.id, board.privacy, board.accessCode, board.creatorId, currentUser?.id, currentUser?.role]);

  const handleManualRefresh = async () => {
    setIsRefreshingPosts(true);
    try {
      await onRefreshPosts();
    } finally {
      setTimeout(() => setIsRefreshingPosts(false), 350);
    }
  };

  // Safety background sync every 60s when visible (primary updates arrive via instant SSE/WebSocket)
  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        onRefreshPosts();
      }
    }, 60000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        onRefreshPosts();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [board.id]);

  // Dragging in free canvas mode
  const [draggingPostId, setDraggingPostId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const canvasRef = useRef<HTMLDivElement>(null);

  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const isAdmin = currentUser?.role === 'admin' || currentUser?.userType === 'admin';
  const normalizedBoardCreator = (board.creatorName || '').replace(/^Por\s+/i, '').toLowerCase().trim();
  const normalizedCurrentName = (currentUser?.name || '').toLowerCase().trim();
  const isBoardCreator =
    currentUser?.id === board.creatorId ||
    (!!normalizedBoardCreator &&
      !!normalizedCurrentName &&
      normalizedBoardCreator === normalizedCurrentName &&
      (currentUser?.role === 'docente' || currentUser?.role === 'admin' || currentUser?.userType === 'instructor' || currentUser?.userType === 'admin'));
  const isTeacher = currentUser?.role === 'docente' || currentUser?.userType === 'instructor' || isAdmin || isBoardCreator;

  const handleDuplicatePost = async (post: Post) => {
    try {
      await onCreatePost({
        title: `${post.title} (Copia)`,
        content: post.content,
        authorName: currentUser?.name || post.authorName,
        authorRole: currentUser?.role || post.authorRole,
        authorAvatar: currentUser?.avatar || post.authorAvatar,
        boardId: board.id,
        columnId: post.columnId,
        color: post.color,
        evidenceType: post.evidenceType,
        mediaUrl: post.mediaUrl,
        mediaTitle: post.mediaTitle,
        imageDataUrls: post.imageDataUrls ? [...post.imageDataUrls] : undefined,
        linkUrls: post.linkUrls ? [...post.linkUrls] : undefined,
        fileName: post.fileName,
        fileSize: post.fileSize,
        mimeType: post.mimeType,
        externalLink: post.externalLink,
        audioUrl: post.audioUrl,
        tags: post.tags ? [...post.tags] : [],
        pinned: false,
        status: 'pendiente'
      });
      onRefreshPosts();
      setActionNotice('✓ Publicación duplicada exitosamente');
      setTimeout(() => setActionNotice(null), 3000);
    } catch (err) {
      console.error('Error al duplicar publicación:', err);
    }
  };

  const handleCopyPostToBoard = async (post: Post, targetBoardId: string) => {
    try {
      const targetBoard = boards.find(b => b.id === targetBoardId);
      const targetColId = targetBoard?.columns?.[0]?.id;
      await api.createPost(targetBoardId, {
        title: post.title,
        content: post.content,
        authorName: post.authorName || currentUser?.name || 'Autor',
        authorRole: post.authorRole || currentUser?.role || 'estudiante',
        authorAvatar: post.authorAvatar || currentUser?.avatar,
        authorId: post.authorId || currentUser?.id,
        boardId: targetBoardId,
        columnId: targetColId,
        color: post.color,
        evidenceType: post.evidenceType,
        mediaUrl: post.mediaUrl,
        mediaTitle: post.mediaTitle,
        imageDataUrls: post.imageDataUrls ? [...post.imageDataUrls] : undefined,
        linkUrls: post.linkUrls ? [...post.linkUrls] : undefined,
        fileName: post.fileName,
        fileSize: post.fileSize,
        mimeType: post.mimeType,
        externalLink: post.externalLink,
        audioUrl: post.audioUrl,
        tags: post.tags ? [...post.tags] : [],
        pinned: false,
        status: 'pendiente'
      });
      setActionNotice(`✓ Publicación copiada al muro "${targetBoard?.title || 'seleccionado'}"`);
      setTimeout(() => setActionNotice(null), 3500);
    } catch (err) {
      console.error('Error al copiar publicación a otro muro:', err);
    }
  };

  const handleTransferPostToBoard = async (post: Post, targetBoardId: string) => {
    try {
      const targetBoard = boards.find(b => b.id === targetBoardId);
      const targetColId = targetBoard?.columns?.[0]?.id;
      await api.createPost(targetBoardId, {
        title: post.title,
        content: post.content,
        authorName: post.authorName || currentUser?.name || 'Autor',
        authorRole: post.authorRole || currentUser?.role || 'estudiante',
        authorAvatar: post.authorAvatar || currentUser?.avatar,
        authorId: post.authorId || currentUser?.id,
        boardId: targetBoardId,
        columnId: targetColId,
        color: post.color,
        evidenceType: post.evidenceType,
        mediaUrl: post.mediaUrl,
        mediaTitle: post.mediaTitle,
        imageDataUrls: post.imageDataUrls ? [...post.imageDataUrls] : undefined,
        linkUrls: post.linkUrls ? [...post.linkUrls] : undefined,
        fileName: post.fileName,
        fileSize: post.fileSize,
        mimeType: post.mimeType,
        externalLink: post.externalLink,
        audioUrl: post.audioUrl,
        tags: post.tags ? [...post.tags] : [],
        pinned: false,
        status: 'pendiente'
      });
      await onDeletePost(post.id);
      onRefreshPosts();
      setActionNotice(`✓ Publicación transferida al muro "${targetBoard?.title || 'seleccionado'}"`);
      setTimeout(() => setActionNotice(null), 3500);
    } catch (err) {
      console.error('Error al transferir publicación a otro muro:', err);
    }
  };

  const handleChangePostColor = async (postId: string, color: string) => {
    try {
      await onUpdatePost(postId, { color });
      onRefreshPosts();
      setActionNotice('✓ Color de la publicación actualizado');
      setTimeout(() => setActionNotice(null), 2500);
    } catch (err) {
      console.error('Error al cambiar color de publicación:', err);
    }
  };

  const handleAddBefore = (post: Post) => {
    setTargetColumnId(post.columnId);
    setEditingPost(null);
    setIsUploadOpen(true);
  };

  const handleAddAfter = (post: Post) => {
    setTargetColumnId(post.columnId);
    setEditingPost(null);
    setIsUploadOpen(true);
  };

  const handleStartPresentation = (post: Post) => {
    const idx = filteredPosts.findIndex(p => p.id === post.id);
    setPresentationIndex(idx >= 0 ? idx : 0);
    setIsPresentationOpen(true);
  };

  // Load materials for this board on mount or change
  useEffect(() => {
    loadMaterials();
  }, [board.id]);

  const loadMaterials = async () => {
    try {
      const data = await api.getMaterials(board.id);
      setBoardMaterials(data);
    } catch (err) {
      console.error('Error al cargar materiales:', err);
    }
  };

  const handleSaveMaterial = async (data: Partial<LearningMaterial>) => {
    const authorName = data.authorName || currentUser?.name || board.creatorName || 'Instructor SENA';
    const authorId = data.authorId || currentUser?.id || board.creatorId || 'user-docente-1';
    const authorRole = data.authorRole || currentUser?.role || 'docente';
    await api.createMaterial({
      ...data,
      boardId: board.id,
      authorName,
      authorId,
      authorRole
    });
    await loadMaterials();
  };

  const handleDeleteMaterial = async (id: string) => {
    await api.deleteMaterial(id);
    await loadMaterials();
  };

  const handleToggleFreeze = async () => {
    try {
      const nextFrozen = !board.isFrozen;
      const updated = await api.toggleFreezeBoard(
        board.id,
        nextFrozen,
        nextFrozen ? 'El instructor ha congelado este muro. La recepción de evidencias se encuentra cerrada.' : undefined
      );
      onUpdateBoard(board.id, updated);
    } catch (err) {
      console.error('Error al cambiar congelación:', err);
    }
  };

  const handleSaveBackground = (updates: {
    backgroundImage?: string;
    backgroundOverlay?: 'none' | 'light' | 'dark' | 'glass';
    backgroundBlur?: boolean;
    coverColor?: string;
  }) => {
    onUpdateBoard(board.id, updates);
  };

  // Available categories / tags from alfredang/padlet
  const availableCategories = Array.from(
    new Set([
      ...(board.tags || []),
      ...posts.flatMap((p) => p.tags || [])
    ])
  );

  // Load comments when detail modal opens
  useEffect(() => {
    if (detailPost) {
      api.getComments(detailPost.id)
        .then(setDetailComments)
        .catch(console.error);
    }
  }, [detailPost]);

  // Copy code handler
  const handleCopyCode = () => {
    navigator.clipboard.writeText(board.accessCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  // Copy full shareable link with ?room=CODE
  const handleCopyShareLink = () => {
    const url = `${window.location.origin}?room=${board.accessCode}`;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  // Save announcement
  const handleSaveAnnouncement = async () => {
    if (onSetAnnouncement) {
      await onSetAnnouncement(announcementText.trim());
    } else {
      onUpdateBoard(board.id, { announcement: announcementText.trim() });
    }
    setIsEditingAnnouncement(false);
  };

  // Filter & Sort posts (partition pinned to top, then apply sortOption like in alfredang/padlet)
  const filteredPosts = posts
    .filter((p) => {
      if (selectedType !== 'all' && p.evidenceType !== selectedType) return false;
      if (selectedStatus !== 'all' && p.status !== selectedStatus) return false;
      if (selectedCategory !== 'all') {
        const hasTag = p.tags?.some((t) => t.toLowerCase() === selectedCategory.toLowerCase());
        const hasCol = p.columnId === selectedCategory;
        if (!hasTag && !hasCol) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = p.title.toLowerCase().includes(q);
        const matchAuthor = p.authorName.toLowerCase().includes(q);
        const matchContent = p.content.toLowerCase().includes(q);
        const matchTag = p.tags?.some((t) => t.toLowerCase().includes(q));
        if (!matchTitle && !matchAuthor && !matchContent && !matchTag) return false;
      }
      return true;
    })
    .sort((a, b) => {
      // 1. Pinned posts always partition to top
      if (a.pinned && !b.pinned) return -1;
      if (!a.pinned && b.pinned) return 1;

      // 2. Sort option
      if (sortOption === 'newest') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (sortOption === 'oldest') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      if (sortOption === 'liked') {
        return (b.likes?.length || 0) - (a.likes?.length || 0);
      }
      if (sortOption === 'grade') {
        return (b.grade?.score || 0) - (a.grade?.score || 0);
      }
      if (sortOption === 'az') {
        return a.title.localeCompare(b.title);
      }
      return 0;
    });

  // Export board as CSV directly
  const handleExportCSV = () => {
    window.location.href = `/api/boards/${board.id}/export/csv`;
  };

  // Print board as PDF
  const handlePrint = () => {
    window.print();
  };

  // Free Canvas Dragging Handlers
  const handleMouseDownOnCard = (e: React.MouseEvent, post: Post) => {
    if (board.layoutType !== 'free') return;
    // Don't drag if clicking buttons or inputs
    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('a') || target.closest('input')) return;

    setDraggingPostId(post.id);
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setDragOffset({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    });
  };

  const handleMouseMoveCanvas = (e: React.MouseEvent) => {
    if (!draggingPostId || !canvasRef.current) return;
    const canvasRect = canvasRef.current.getBoundingClientRect();
    const newX = Math.max(20, Math.min(2400, e.clientX - canvasRect.left - dragOffset.x + canvasRef.current.scrollLeft));
    const newY = Math.max(20, Math.min(1800, e.clientY - canvasRect.top - dragOffset.y + canvasRef.current.scrollTop));

    // Optimistic local update
    const post = posts.find((p) => p.id === draggingPostId);
    if (post) {
      post.posX = newX;
      post.posY = newY;
    }
  };

  const handleMouseUpCanvas = () => {
    if (draggingPostId) {
      const post = posts.find((p) => p.id === draggingPostId);
      if (post && post.posX !== undefined && post.posY !== undefined) {
        onUpdatePostPosition(post.id, post.posX, post.posY);
      }
      setDraggingPostId(null);
    }
  };

  if (!isAccessVerified) {
    return (
      <BoardAccessGate
        board={board}
        currentUser={currentUser}
        onUnlocked={() => setIsAccessVerified(true)}
        onBack={onBack}
      />
    );
  }

  return (
    <div
      className="min-h-screen flex flex-col relative bg-cover bg-center bg-fixed transition-all"
      style={{
        backgroundColor: board.coverColor || '#39A900',
        backgroundImage: board.backgroundImage ? `url(${board.backgroundImage})` : undefined
      }}
    >
      {/* Floating Action Notice Toast */}
      {actionNotice && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 bg-[#00324D] text-white px-5 py-2.5 rounded-full shadow-2xl text-xs font-bold flex items-center gap-2 border border-sky-400/40 animate-in fade-in slide-in-from-top-4">
          <CheckCircle2 className="w-4 h-4 text-[#39A900]" />
          <span>{actionNotice}</span>
        </div>
      )}

      {/* Dynamic Overlay Layer based on user selection */}
      <div
        className={`min-h-screen flex flex-col flex-1 w-full transition-colors ${
          board.backgroundOverlay === 'dark'
            ? 'bg-slate-950/70 text-slate-100'
            : board.backgroundOverlay === 'glass'
            ? 'bg-white/80 backdrop-blur-xs text-slate-900'
            : board.backgroundOverlay === 'light'
            ? 'bg-slate-50/85 text-slate-900'
            : board.backgroundImage
            ? 'bg-black/35 text-white'
            : 'bg-slate-50 text-slate-900'
        }`}
      >
        {/* Board Top Header Banner - Compact & Space Efficient */}
        <div
          className="text-white relative px-4 sm:px-6 py-2.5 border-b border-slate-200/50 no-print"
          style={{
            backgroundColor: board.coverColor || '#39A900',
            backgroundImage: `linear-gradient(135deg, rgba(0,0,0,0.2) 0%, rgba(0,0,0,0.45) 100%)`
          }}
        >
          <div className="w-full flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            
            {/* Left Section: Back, Subject, Title, Creator, Info button */}
            <div className="flex items-center gap-2 flex-wrap min-w-0">
              <button
                onClick={onBack}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/90 hover:text-white bg-black/25 hover:bg-black/40 px-2.5 py-1 rounded-md transition-colors shrink-0"
                title="Volver al inicio de Muros SENA"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Muros SENA</span>
              </button>

              <span className="text-[11px] font-bold text-white/95 bg-black/25 px-2 py-0.5 rounded shrink-0">
                {board.subject}
              </span>

              <h1 className="text-sm sm:text-base md:text-lg font-bold text-white tracking-tight truncate max-w-xs sm:max-w-sm md:max-w-md xl:max-w-lg font-display" title={board.title}>
                {board.title}
              </h1>

              <span className="text-[11px] font-semibold text-white/95 bg-black/25 px-2 py-0.5 rounded shrink-0">
                Instructor: {board.creatorName?.replace(/^Por\s+/i, '') || 'Instructor SENA'}
              </span>

              {board.isFrozen && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-sky-950/80 text-sky-200 border border-sky-300/40 flex items-center gap-1 shrink-0">
                  <Snowflake className="w-3 h-3 text-sky-300" />
                  <span>Congelado</span>
                </span>
              )}

              {board.description && (
                <button
                  onClick={() => setShowDescription(!showDescription)}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] rounded transition-colors shrink-0 ${
                    showDescription
                      ? 'bg-white text-slate-900 font-bold shadow-xs'
                      : 'bg-black/25 hover:bg-black/40 text-white font-medium'
                  }`}
                  title="Ver orientación y descripción pedagógica del muro"
                >
                  <Info className="w-3 h-3" />
                  <span>Info</span>
                  {showDescription ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                </button>
              )}
            </div>

            {/* Right Section: Streamlined Action Buttons */}
            <div className="flex items-center flex-wrap gap-1.5 shrink-0 self-start lg:self-auto">
              {/* Copy Access Code button */}
              <button
                onClick={handleCopyCode}
                className="flex items-center gap-1 px-2.5 py-1 bg-black/25 hover:bg-black/40 text-white rounded-md text-xs font-mono transition-colors shadow-xs"
                title="Copiar código de acceso"
              >
                {copiedCode ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
                <span>{board.accessCode}</span>
              </button>

              {/* Guías & Materiales Button */}
              <button
                onClick={() => setIsMaterialsModalOpen(true)}
                className="flex items-center gap-1 px-2.5 py-1 bg-white/20 hover:bg-white/30 text-white rounded-md text-xs font-bold transition-colors shadow-xs"
                title="Ver guías didácticas y material técnico"
              >
                <BookOpen className="w-3 h-3 text-emerald-300" />
                <span>Guías ({boardMaterials.length})</span>
              </button>

              {/* Aprendices del Muro Exclusivos Button */}
              <button
                onClick={() => setIsLearnersModalOpen(true)}
                className="flex items-center gap-1 px-2.5 py-1 bg-[#39A900]/80 hover:bg-[#39A900] text-white rounded-md text-xs font-bold transition-all shadow-xs ring-1 ring-white/20"
                title="Ver listado exclusivo de aprendices con evidencias en este muro"
              >
                <Users className="w-3.5 h-3.5 text-emerald-200" />
                <span>Aprendices ({boardLearnersCount})</span>
              </button>

              {/* Brújula del Saber: Chatbot Pedagógico Gemini para Aprendices e Instructores */}
              <button
                onClick={() => setIsBrujulaOpen(true)}
                className="flex items-center gap-1 px-2.5 py-1 bg-gradient-to-r from-amber-500 via-emerald-600 to-teal-600 hover:from-amber-400 hover:to-teal-500 text-white rounded-md text-xs font-bold transition-all shadow-xs ring-1 ring-white/30 group"
                title="Brújula del Saber: Chatbot pedagógico con Gemini 3.8 Flash para acompañar este muro"
              >
                <Compass className="w-3.5 h-3.5 text-yellow-200 group-hover:rotate-45 transition-transform" />
                <span>Tutor IA</span>
              </button>

              {/* Generar Rúbrica con IA (Gemini) */}
              {isTeacher && (
                <button
                  onClick={() => setIsRubricModalOpen(true)}
                  className="flex items-center gap-1 px-2.5 py-1 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-md text-xs font-bold transition-all shadow-xs ring-1 ring-white/20"
                  title="Generar Rúbrica Pedagógica con Gemini IA"
                >
                  <Sparkles className="w-3 h-3 text-yellow-300" />
                  <span className="hidden sm:inline">Rúbrica IA</span>
                </button>
              )}

              {/* Personalizar Fondo */}
              <button
                onClick={() => setIsBackgroundModalOpen(true)}
                className="flex items-center gap-1 px-2 py-1 bg-white/20 hover:bg-white/30 text-white rounded-md text-xs font-medium transition-colors"
                title="Personalizar fondo del muro"
              >
                <Palette className="w-3 h-3 text-amber-300" />
                <span className="hidden xl:inline">Fondo</span>
              </button>

              {/* Congelar Muro Toggle for Instructor */}
              {isTeacher && (
                <button
                  onClick={handleToggleFreeze}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold transition-colors shadow-xs ${
                    board.isFrozen
                      ? 'bg-[#39A900] hover:bg-[#2c8200] text-white'
                      : 'bg-sky-700/85 hover:bg-sky-700 text-white'
                  }`}
                  title={board.isFrozen ? 'Descongelar muro para reactivar entregas' : 'Congelar muro para cerrar entregas'}
                >
                  {board.isFrozen ? (
                    <>
                      <Flame className="w-3 h-3" />
                      <span className="hidden md:inline">Descongelar</span>
                    </>
                  ) : (
                    <>
                      <Snowflake className="w-3 h-3" />
                      <span className="hidden md:inline">Congelar</span>
                    </>
                  )}
                </button>
              )}

              {/* Share modal */}
              <button
                onClick={() => setIsShareModalOpen(true)}
                className="flex items-center gap-1 px-2.5 py-1 bg-white/20 hover:bg-white/30 text-white rounded-md text-xs font-semibold transition-colors shadow-xs"
                title="Compartir muro por enlace, código o QR"
              >
                <Share2 className="w-3 h-3 text-emerald-300" />
                <span className="hidden sm:inline">Compartir</span>
              </button>

              {/* Presentation Mode */}
              <button
                onClick={() => setIsPresentationOpen(true)}
                className="p-1 sm:px-2 sm:py-1 bg-white/20 hover:bg-white/30 text-white rounded-md text-xs font-medium transition-colors"
                title="Proyectar evidencias en clase"
              >
                <Tv className="w-3.5 h-3.5" />
                <span className="hidden xl:inline ml-1">Presentar</span>
              </button>

              {/* Export CSV */}
              <button
                onClick={handleExportCSV}
                className="p-1 sm:px-2 sm:py-1 bg-white/20 hover:bg-white/30 text-white rounded-md text-xs font-medium transition-colors"
                title="Exportar como CSV"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden xl:inline ml-1">CSV</span>
              </button>

              {/* Google Workspace */}
              <button
                onClick={() => setIsGoogleWorkspaceModalOpen(true)}
                className="flex items-center gap-1 px-2 py-1 bg-white/25 hover:bg-white/35 text-white rounded-md text-xs font-semibold transition-colors shadow-xs"
                title="Google Workspace: Drive, Docs, Sheets, Slides, Forms"
              >
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
                  <path fill="#ffffff" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#ffffff" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#ffffff" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#ffffff" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
                <span className="hidden lg:inline">Workspace</span>
              </button>

              {/* Storage Info */}
              <button
                onClick={() => {
                  setSettingsInitialTab('storage');
                  setIsSettingsOpen(true);
                }}
                className="flex items-center gap-1 px-2 py-1 bg-emerald-600/35 hover:bg-emerald-600/50 text-white border border-emerald-300/40 rounded-md text-xs font-semibold transition-colors shadow-xs"
                title="Almacenamiento Firebase"
              >
                <HardDrive className="w-3.5 h-3.5 text-emerald-300" />
                <span className="text-[10px] px-1 rounded bg-black/30 font-mono text-emerald-200">5.0 GB</span>
              </button>

              {/* Configuración */}
              <button
                onClick={() => {
                  setSettingsInitialTab('general');
                  setIsSettingsOpen(true);
                }}
                className="p-1 sm:px-2 sm:py-1 bg-white/20 hover:bg-white/30 text-white rounded-md text-xs font-medium transition-colors shadow-xs"
                title="Configuración del muro"
              >
                <Settings className="w-3.5 h-3.5 text-amber-200" />
                <span className="hidden xl:inline ml-1">Config</span>
              </button>

              {/* Print */}
              <button
                onClick={handlePrint}
                className="p-1 sm:p-1.5 bg-white/20 hover:bg-white/30 text-white rounded-md text-xs transition-colors"
                title="Imprimir / PDF"
              >
                <Printer className="w-3.5 h-3.5" />
              </button>

              {/* Primary CTA: Subir Evidencia */}
              {board.isFrozen && !isTeacher ? (
                <div
                  className="flex items-center gap-1 px-2.5 py-1 bg-slate-200/90 text-slate-700 rounded-md text-xs font-bold cursor-not-allowed shadow-xs select-none"
                  title="El instructor ha congelado este muro para recepción de evidencias"
                >
                  <Lock className="w-3 h-3 text-slate-500" />
                  <span>Cerrado</span>
                </div>
              ) : (
                <button
                  onClick={() => {
                    setTargetColumnId(undefined);
                    setEditingPost(null);
                    setIsUploadOpen(true);
                  }}
                  className="flex items-center gap-1 px-3 py-1 bg-white text-slate-900 hover:bg-slate-100 rounded-md text-xs font-bold transition-all shadow-sm shrink-0"
                >
                  <Plus className="w-3.5 h-3.5 text-[#39A900]" />
                  <span>Subir Evidencia</span>
                </button>
              )}
            </div>

          </div>

          {/* Collapsible Pedagogical Description */}
          {board.description && showDescription && (
            <div className="w-full mt-2 pt-2 border-t border-white/20 flex items-start gap-2.5 text-xs text-white/95 leading-relaxed bg-black/30 p-3 rounded-lg backdrop-blur-xs">
              <Info className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <span className="font-bold text-white block mb-0.5">Descripción y Orientaciones Pedagógicas:</span>
                <p className="whitespace-pre-line text-white/90">{board.description}</p>
              </div>
              <button
                onClick={() => setShowDescription(false)}
                className="text-white/70 hover:text-white text-xs px-2 py-0.5 rounded bg-black/30 shrink-0 transition-colors"
              >
                Cerrar
              </button>
            </div>
          )}
        </div>

        {/* Freeze Notice Banner when Frozen (REQUESTED) */}
        {board.isFrozen && (
          <div className="bg-sky-950 text-sky-100 border-b border-sky-800 px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-3 shadow-inner no-print">
            <div className="flex items-center gap-3 min-w-0">
              <span className="text-2xl shrink-0">❄️</span>
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-sky-300">
                    Muro Congelado por el Instructor
                  </p>
                  <span className="text-[10px] bg-sky-800/80 text-sky-200 px-2 py-0.5 rounded font-medium">
                    Entregas bloqueadas
                  </span>
                </div>
                <p className="text-xs text-sky-100 mt-0.5">
                  {board.frozenMessage || 'La recepción de evidencias de aprendizaje ha finalizado. El muro se encuentra en modo de solo lectura y revisión docente.'}
                </p>
              </div>
            </div>
            {isTeacher && (
              <button
                onClick={handleToggleFreeze}
                className="px-3.5 py-1.5 bg-[#39A900] hover:bg-[#2c8200] text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 shadow-xs shrink-0"
              >
                <Flame className="w-3.5 h-3.5" />
                <span>Descongelar Muro</span>
              </button>
            )}
          </div>
        )}

      {/* Classroom Announcement Banner (from alfredang/padlet) */}
      {(board.announcement || isTeacher) && (
        <div className="bg-amber-50 border-b border-amber-200/90 px-4 sm:px-6 lg:px-8 py-2.5 text-xs text-amber-900 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-base shrink-0">📢</span>
            <span className="font-medium truncate">
              {board.announcement || 'Sin aviso fijado. Puedes agregar un aviso para orientar a los alumnos.'}
            </span>
          </div>
          {isTeacher && (
            <button
              onClick={() => setIsEditingAnnouncement(true)}
              className="px-2.5 py-1 text-[11px] font-semibold text-amber-800 bg-amber-100 hover:bg-amber-200 rounded transition-colors shrink-0 flex items-center gap-1"
            >
              <Edit3 className="w-3 h-3" />
              <span>Editar Aviso</span>
            </button>
          )}
        </div>
      )}

      {/* Sub-Toolbar: Layout Switcher & Filters */}
      <div className="bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-2.5 sticky top-16 z-20 shadow-2xs no-print">
        <div className="w-full flex flex-col md:flex-row items-center justify-between gap-3">
          
          {/* Layout switcher segmented control */}
          <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg text-xs self-start sm:self-auto">
            <button
              onClick={() => onUpdateBoard(board.id, { layoutType: 'columns' })}
              className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 transition-colors ${
                board.layoutType === 'columns'
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Columns3 className="w-3.5 h-3.5" />
              <span>Columnas</span>
            </button>

            <button
              onClick={() => onUpdateBoard(board.id, { layoutType: 'grid' })}
              className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 transition-colors ${
                board.layoutType === 'grid'
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Cuadrícula</span>
            </button>

            <button
              onClick={() => onUpdateBoard(board.id, { layoutType: 'free' })}
              className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 transition-colors ${
                board.layoutType === 'free'
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Move className="w-3.5 h-3.5" />
              <span>Lienzo Libre</span>
            </button>

            <button
              onClick={() => onUpdateBoard(board.id, { layoutType: 'timeline' })}
              className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 transition-colors ${
                board.layoutType === 'timeline'
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <GitCommit className="w-3.5 h-3.5" />
              <span>Cronología</span>
            </button>
          </div>

          {/* Search & Filter Controls */}
          <div className="flex items-center gap-2 w-full md:w-auto flex-wrap sm:flex-nowrap">
            {/* Search Input */}
            <div className="relative flex-1 sm:w-60">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                placeholder="Buscar por título, autor o #etiqueta..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs text-slate-900 font-medium placeholder:text-slate-500 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-sky-500"
              />
            </div>

            {/* Evidence Type filter */}
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value as any)}
              className="text-xs text-slate-900 font-semibold border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white focus:outline-none focus:ring-1 focus:ring-sky-500 shadow-xs"
            >
              <option value="all">Cualquier tipo</option>
              <option value="text">📝 Texto</option>
              <option value="image">🖼️ Imagen</option>
              <option value="video">🎥 Video</option>
              <option value="document">📄 Documento/PDF</option>
              <option value="audio">🎙️ Audio</option>
              <option value="link">🔗 Enlace</option>
            </select>

            {/* Status filter */}
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="text-xs text-slate-900 font-semibold border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white focus:outline-none focus:ring-1 focus:ring-sky-500 shadow-xs"
            >
              <option value="all">Todos los estados</option>
              <option value="pendiente">Pendientes</option>
              <option value="entregada">Entregadas</option>
              <option value="revisada">Revisadas</option>
            </select>
            {/* Sort Dropdown (from alfredang/padlet) */}
            <div className="flex items-center gap-1.5 bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs shadow-xs">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />
              <select
                value={sortOption}
                onChange={(e) => setSortOption(e.target.value as any)}
                className="bg-transparent focus:outline-none text-slate-900 font-semibold cursor-pointer"
              >
                <option value="newest">Más recientes</option>
                <option value="oldest">Más antiguos</option>
                <option value="liked">Más valorados (me gusta)</option>
                <option value="grade">Mejor calificados (nota)</option>
                <option value="az">Título A-Z</option>
              </select>
            </div>

            {/* Refresh Posts Button */}
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={isRefreshingPosts}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-bold transition-colors shadow-xs shrink-0"
              title="Actualizar evidencias publicadas en el muro"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#39A900] ${isRefreshingPosts ? 'animate-spin' : ''}`} />
              <span className="hidden lg:inline">Actualizar</span>
            </button>
          </div>

        </div>
      </div>

      {/* Main Board Canvas / Body - Full Width & Responsive */}
      <div className="flex-1 px-3 sm:px-6 py-4 w-full">
        
        {/* Category / Topic Pills (from alfredang/padlet) */}
        {availableCategories.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-4 pt-1 px-1 no-print">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider shrink-0 mr-1">
              Categorías:
            </span>
            <button
              onClick={() => setSelectedCategory('all')}
              className={`px-3 py-1 rounded-full text-xs font-medium shrink-0 transition-colors ${
                selectedCategory === 'all'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              Todas ({posts.length})
            </button>
            {availableCategories.map((cat) => {
              const count = posts.filter((p) => p.tags?.some((t) => t.toLowerCase() === cat.toLowerCase())).length;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(selectedCategory === cat ? 'all' : cat)}
                  className={`px-3 py-1 rounded-full text-xs font-medium shrink-0 transition-colors flex items-center gap-1.5 ${
                    selectedCategory.toLowerCase() === cat.toLowerCase()
                      ? 'bg-sky-700 text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <span>{cat}</span>
                  {count > 0 && (
                    <span className={`text-[10px] font-mono px-1 rounded-full ${
                      selectedCategory.toLowerCase() === cat.toLowerCase() ? 'bg-sky-800 text-white' : 'bg-slate-100 text-slate-500'
                    }`}>
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Initial Posts Loading State */}
        {isLoadingPosts && posts.length === 0 && (
          <div className="mb-4 p-4 bg-white border border-slate-200 rounded-xl flex items-center justify-center gap-2.5 text-xs font-semibold text-slate-700 shadow-2xs no-print">
            <RefreshCw className="w-4 h-4 text-[#39A900] animate-spin" />
            <span>Cargando evidencias del muro...</span>
          </div>
        )}

        {/* Filter Reset Hint if posts exist on board but hidden by search/filters */}
        {posts.length > 0 && filteredPosts.length === 0 && (
          <div className="mb-4 p-3.5 bg-amber-50 border border-amber-200 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900 no-print">
            <span>
              Hay <strong>{posts.length}</strong> evidencia(s) en este muro, pero están ocultas por los filtros o búsqueda actuales.
            </span>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedType('all');
                setSelectedStatus('all');
                setSelectedCategory('all');
              }}
              className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg transition-colors"
            >
              Limpiar filtros y ver todas
            </button>
          </div>
        )}

        {/* VIEW 1: COLUMNS (KANBAN) - Full Width Edge to Edge */}
        {board.layoutType === 'columns' && (
          <div className="flex gap-4 sm:gap-6 overflow-x-auto pb-6 items-start w-full">
            {board.columns.map((column, colIdx) => {
              const validColumnIds = new Set(board.columns.map((c) => c.id));
              const columnPosts = filteredPosts.filter(
                (p) => p.columnId === column.id || (colIdx === 0 && (!p.columnId || !validColumnIds.has(p.columnId)))
              );
              return (
                <div
                  key={column.id}
                  className="bg-slate-100/85 rounded-2xl p-3.5 sm:p-4 border border-slate-200/90 flex flex-col min-h-[480px] w-76 sm:w-80 md:w-84 shrink-0 snap-start shadow-xs"
                >
                  {/* Column Header */}
                  <div className="flex items-center justify-between mb-3 px-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                        {column.title}
                      </h3>
                      <span className="text-[11px] font-mono text-slate-500 bg-white px-2 py-0.5 rounded-full border border-slate-200">
                        {columnPosts.length}
                      </span>
                    </div>

                    <button
                      onClick={() => {
                        setTargetColumnId(column.id);
                        setEditingPost(null);
                        setIsUploadOpen(true);
                      }}
                      className="p-1 text-slate-500 hover:text-sky-700 hover:bg-white rounded transition-colors"
                      title="Agregar evidencia en esta etapa"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Cards inside column */}
                  <div className="space-y-4 flex-1">
                    {columnPosts.length === 0 ? (
                      <div className="h-32 border-2 border-dashed border-slate-200 rounded-xl flex flex-col items-center justify-center text-center p-4 text-slate-400 text-xs">
                        <p>Sin evidencias en esta fase</p>
                        <button
                          onClick={() => {
                            setTargetColumnId(column.id);
                            setEditingPost(null);
                            setIsUploadOpen(true);
                          }}
                          className="mt-1 text-sky-700 font-semibold hover:underline"
                        >
                          + Agregar primera evidencia
                        </button>
                      </div>
                    ) : (
                      columnPosts.map((post) => (
                        <PostCard
                          key={post.id}
                          post={post}
                          board={board}
                          boards={boards}
                          currentUser={currentUser}
                          onGrade={(p) => setGradingPost(p)}
                          onOpenComments={(p) => setCommentingPost(p)}
                          onToggleReaction={onToggleReaction}
                          onToggleLike={onToggleLike}
                          onTogglePin={onTogglePin}
                          onOpenDetail={(p) => setDetailPost(p)}
                          onDelete={onDeletePost}
                          onViewDocument={(p, url) => {
                      setViewingDocPost(p);
                      setViewingDocUrl(url || null);
                    }}
                          onEdit={(p) => {
                            setEditingPost(p);
                            setIsUploadOpen(true);
                          }}
                          onChangeColor={handleChangePostColor}
                          onDuplicate={handleDuplicatePost}
                          onCopyToBoard={handleCopyPostToBoard}
                          onTransferToBoard={handleTransferPostToBoard}
                          onAddBefore={handleAddBefore}
                          onAddAfter={handleAddAfter}
                          onStartPresentation={handleStartPresentation}
                        />
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* VIEW 2: GRID (BLOG / MASONRY) - Full Width Responsive Grid */}
        {board.layoutType === 'grid' && (
          <div>
            {filteredPosts.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center max-w-md mx-auto">
                <p className="text-sm font-semibold text-slate-800 mb-1">
                  Aún no hay publicaciones en este tablero
                </p>
                <p className="text-xs text-slate-500 mb-4">
                  Sé el primero en compartir una evidencia o reflexión.
                </p>
                <button
                  onClick={() => {
                    setTargetColumnId(undefined);
                    setIsUploadOpen(true);
                  }}
                  className="px-4 py-2 bg-sky-700 hover:bg-sky-800 text-white rounded-lg text-xs font-semibold shadow-xs"
                >
                  Subir Evidencia
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4 sm:gap-5 w-full">
                {filteredPosts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    board={board}
                    boards={boards}
                    currentUser={currentUser}
                    onGrade={(p) => setGradingPost(p)}
                    onOpenComments={(p) => setCommentingPost(p)}
                    onToggleReaction={onToggleReaction}
                    onToggleLike={onToggleLike}
                    onTogglePin={onTogglePin}
                    onOpenDetail={(p) => setDetailPost(p)}
                    onDelete={onDeletePost}
                    onViewDocument={(p, url) => {
                      setViewingDocPost(p);
                      setViewingDocUrl(url || null);
                    }}
                    onEdit={(p) => {
                      setEditingPost(p);
                      setIsUploadOpen(true);
                    }}
                    onChangeColor={handleChangePostColor}
                    onDuplicate={handleDuplicatePost}
                    onCopyToBoard={handleCopyPostToBoard}
                    onTransferToBoard={handleTransferPostToBoard}
                    onAddBefore={handleAddBefore}
                    onAddAfter={handleAddAfter}
                    onStartPresentation={handleStartPresentation}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* VIEW 3: FREE CANVAS (DRAGGABLE 2D PLANE) */}
        {board.layoutType === 'free' && (
          <div className="relative">
            <div className="mb-2 text-xs text-slate-500 flex items-center justify-between">
              <span>Lienzo libre: Arrastra y suelta las tarjetas en cualquier posición del muro.</span>
              <span className="font-mono text-[11px] text-slate-400">Plano 2400 × 1400 px</span>
            </div>

            <div
              ref={canvasRef}
              onMouseMove={handleMouseMoveCanvas}
              onMouseUp={handleMouseUpCanvas}
              className="relative w-full h-[750px] overflow-auto bg-slate-100/80 rounded-2xl border border-slate-200/90 shadow-inner"
              style={{
                backgroundImage: `radial-gradient(circle, #cbd5e1 1.2px, transparent 1.2px)`,
                backgroundSize: '24px 24px'
              }}
            >
              <div className="w-[2400px] h-[1400px] relative">
                {filteredPosts.map((post) => (
                  <div
                    key={post.id}
                    onMouseDown={(e) => handleMouseDownOnCard(e, post)}
                    className="absolute w-80 cursor-grab active:cursor-grabbing select-none"
                    style={{
                      left: `${post.posX ?? 50}px`,
                      top: `${post.posY ?? 50}px`,
                      zIndex: draggingPostId === post.id ? 40 : 10
                    }}
                  >
                    <PostCard
                      post={post}
                      board={board}
                      boards={boards}
                      currentUser={currentUser}
                      onGrade={(p) => setGradingPost(p)}
                      onOpenComments={(p) => setCommentingPost(p)}
                      onToggleReaction={onToggleReaction}
                      onToggleLike={onToggleLike}
                      onTogglePin={onTogglePin}
                      onOpenDetail={(p) => setDetailPost(p)}
                      onDelete={onDeletePost}
                      onViewDocument={(p, url) => {
                      setViewingDocPost(p);
                      setViewingDocUrl(url || null);
                    }}
                      onEdit={(p) => {
                        setEditingPost(p);
                        setIsUploadOpen(true);
                      }}
                      onChangeColor={handleChangePostColor}
                      onDuplicate={handleDuplicatePost}
                      onCopyToBoard={handleCopyPostToBoard}
                      onTransferToBoard={handleTransferPostToBoard}
                      onAddBefore={handleAddBefore}
                      onAddAfter={handleAddAfter}
                      onStartPresentation={handleStartPresentation}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* VIEW 4: TIMELINE (CHRONOLOGICAL) */}
        {board.layoutType === 'timeline' && (
          <div className="relative max-w-5xl mx-auto w-full py-6">
            {/* Center Timeline Spine */}
            <div className="absolute left-6 md:left-1/2 top-0 bottom-0 w-0.5 bg-slate-200 -translate-x-1/2" />

            <div className="space-y-8 relative">
              {filteredPosts.map((post, index) => {
                const isEven = index % 2 === 0;
                return (
                  <div
                    key={post.id}
                    className={`flex flex-col md:flex-row items-center gap-6 ${
                      isEven ? 'md:flex-row-reverse' : ''
                    }`}
                  >
                    {/* Node Card */}
                    <div className="w-full md:w-1/2">
                      <PostCard
                        post={post}
                        board={board}
                        boards={boards}
                        currentUser={currentUser}
                        onGrade={(p) => setGradingPost(p)}
                        onOpenComments={(p) => setCommentingPost(p)}
                        onToggleReaction={onToggleReaction}
                        onToggleLike={onToggleLike}
                        onTogglePin={onTogglePin}
                        onOpenDetail={(p) => setDetailPost(p)}
                        onDelete={onDeletePost}
                        onViewDocument={(p, url) => {
                      setViewingDocPost(p);
                      setViewingDocUrl(url || null);
                    }}
                        onEdit={(p) => {
                          setEditingPost(p);
                          setIsUploadOpen(true);
                        }}
                        onChangeColor={handleChangePostColor}
                        onDuplicate={handleDuplicatePost}
                        onCopyToBoard={handleCopyPostToBoard}
                        onTransferToBoard={handleTransferPostToBoard}
                        onAddBefore={handleAddBefore}
                        onAddAfter={handleAddAfter}
                        onStartPresentation={handleStartPresentation}
                      />
                    </div>

                    {/* Timeline Center Point Badge */}
                    <div className="w-6 h-6 rounded-full bg-white border-2 border-sky-600 flex items-center justify-center shrink-0 z-10 shadow-xs">
                      <div className="w-2 h-2 rounded-full bg-sky-600" />
                    </div>

                    {/* Date / Milestone Tag */}
                    <div className="hidden md:block w-1/2 text-xs text-slate-500 font-mono">
                      <span>{post.dueDate || new Date(post.createdAt).toLocaleDateString('es-ES')}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

      </div>

      {/* --- ALL MODALS --- */}
      <UploadModal
        isOpen={isUploadOpen}
        onClose={() => {
          setIsUploadOpen(false);
          setEditingPost(null);
        }}
        board={board}
        currentUser={currentUser}
        defaultColumnId={targetColumnId}
        onSave={async (postData) => {
          if (editingPost && editingPost.id) {
            await onUpdatePost(editingPost.id, postData);
          } else {
            await onCreatePost({
              ...postData,
              authorId: postData.authorId || currentUser?.id,
              authorName: (postData.authorName && postData.authorName.trim()) || currentUser?.name || 'Participante',
              authorRole: postData.authorRole || currentUser?.role || 'estudiante',
              authorAvatar: postData.authorAvatar || currentUser?.avatar
            });
          }
          onRefreshPosts();
        }}
        postToEdit={editingPost}
      />

      <GradeModal
        isOpen={Boolean(gradingPost)}
        onClose={() => setGradingPost(null)}
        post={gradingPost}
        onGradeSubmit={async (postId, score, feedback, maxScore, status, judgment, scaleType) => {
          await onGradePost(postId, score, feedback, maxScore, status, judgment, scaleType);
          onRefreshPosts();
        }}
      />

      <BoardLearnersModal
        isOpen={isLearnersModalOpen}
        onClose={() => setIsLearnersModalOpen(false)}
        board={board}
        posts={posts}
        onFilterByLearner={(authorName) => setSearchQuery(authorName)}
        onGradePost={(post) => setGradingPost(post)}
        onViewPost={(post) => setDetailPost(post)}
      />

      <CommentDrawer
        isOpen={Boolean(commentingPost)}
        onClose={() => setCommentingPost(null)}
        post={commentingPost}
        currentUser={currentUser}
        onCommentsUpdated={onRefreshPosts}
      />

      <DocumentModal
        isOpen={Boolean(viewingDocPost)}
        onClose={() => {
          setViewingDocPost(null);
          setViewingDocUrl(null);
        }}
        post={viewingDocPost}
        targetUrl={viewingDocUrl}
      />

      {/* Post Detail Modal (modeled on alfredang/padlet openDetail) */}
      <PostDetailModal
        post={detailPost}
        currentUser={currentUser}
        comments={detailComments}
        isOpen={Boolean(detailPost)}
        onClose={() => setDetailPost(null)}
        onToggleLike={async (postId) => {
          if (onToggleLike) await onToggleLike(postId);
          onRefreshPosts();
        }}
        onTogglePin={async (postId) => {
          if (onTogglePin) await onTogglePin(postId);
          onRefreshPosts();
        }}
        onAddComment={async (postId, content) => {
          const added = await api.addComment(postId, content);
          setDetailComments([...detailComments, added]);
          onRefreshPosts();
        }}
        onDeleteComment={async (commentId) => {
          await api.deleteComment(commentId);
          setDetailComments(detailComments.filter((c) => c.id !== commentId));
          onRefreshPosts();
        }}
        onGrade={(post) => setGradingPost(post)}
        onDeletePost={async (postId) => {
          await onDeletePost(postId);
          onRefreshPosts();
        }}
        onEdit={(post) => {
          setDetailPost(null);
          setEditingPost(post);
          setIsUploadOpen(true);
        }}
        onViewDocument={(p, url) => {
          setViewingDocPost(p);
          setViewingDocUrl(url || null);
        }}
      />

      {/* Announcement Edit Modal for Teachers */}
      {isEditingAnnouncement && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-md p-6">
            <h3 className="text-base font-bold text-slate-900 mb-2 font-display">
              Editar Aviso del Aula
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Este mensaje aparecerá fijado en la parte superior del tablero para todos los estudiantes.
            </p>
            <textarea
              rows={3}
              value={announcementText}
              onChange={(e) => setAnnouncementText(e.target.value)}
              placeholder="Ej. Recordatorio: Subir evidencias antes del viernes..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-sky-500 resize-none mb-4"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsEditingAnnouncement(false)}
                className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveAnnouncement}
                className="px-4 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors shadow-xs"
              >
                Guardar Aviso
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Action Button (+ FAB from alfredang/padlet) - Only if not frozen or teacher */}
      {(!board.isFrozen || isTeacher) && (
        <button
          onClick={() => {
            setTargetColumnId(undefined);
            setEditingPost(null);
            setIsUploadOpen(true);
          }}
          className="fixed bottom-6 right-6 w-14 h-14 rounded-full bg-[#39A900] hover:bg-[#2c8200] text-white shadow-xl flex items-center justify-center transition-all hover:scale-105 active:scale-95 z-30 no-print"
          title="Subir nueva evidencia (+)"
        >
          <Plus className="w-6 h-6 stroke-[2.5]" />
        </button>
      )}

      <PresentationView
        board={board}
        posts={filteredPosts}
        initialIndex={presentationIndex}
        isOpen={isPresentationOpen}
        onClose={() => setIsPresentationOpen(false)}
      />

      {/* Background Customizer Modal (REQUESTED) */}
      <BackgroundCustomizerModal
        isOpen={isBackgroundModalOpen}
        onClose={() => setIsBackgroundModalOpen(false)}
        board={board}
        onSaveBackground={handleSaveBackground}
      />

      {/* Learning Materials & Guías Modal (REQUESTED) */}
      <LearningMaterialsModal
        isOpen={isMaterialsModalOpen}
        onClose={() => setIsMaterialsModalOpen(false)}
        board={board}
        materials={boardMaterials}
        currentUser={currentUser}
        onAddMaterial={isTeacher ? () => setIsUploadMaterialOpen(true) : undefined}
        onDeleteMaterial={isTeacher ? handleDeleteMaterial : undefined}
      />

      {/* Upload Material Modal (REQUESTED) */}
      <UploadMaterialModal
        isOpen={isUploadMaterialOpen}
        onClose={() => setIsUploadMaterialOpen(false)}
        boards={[board]}
        defaultBoardId={board.id}
        currentUser={currentUser}
        onSave={handleSaveMaterial}
      />

      {/* Share Board Modal (Link, Code, QR) (REQUESTED) */}
      <ShareBoardModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        board={board}
        currentUser={currentUser}
        onUpdateBoardCode={(newCode) => onUpdateBoard(board.id, { accessCode: newCode })}
      />

      {/* Google Workspace Modal */}
      <GoogleWorkspaceModal
        isOpen={isGoogleWorkspaceModalOpen}
        onClose={() => setIsGoogleWorkspaceModalOpen(false)}
        board={board}
        posts={posts}
        currentUser={currentUser}
        onAttachFileToBoard={async (file) => {
          await onCreatePost({
            title: file.name,
            content: `Documento adjunto desde Google Drive`,
            evidenceType: file.mimeType.includes('image') ? 'image' : file.mimeType.includes('video') ? 'video' : 'document',
            mediaUrl: file.url,
            externalLink: file.url,
            fileName: file.name,
          });
          onRefreshPosts();
        }}
      />

      {/* Board Settings Modal (with Firebase Storage Info Panel) */}
      <BoardSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        board={board}
        posts={posts}
        currentUser={currentUser}
        onUpdateBoard={onUpdateBoard}
        onOpenGoogleDrive={() => setIsGoogleWorkspaceModalOpen(true)}
        initialTab={settingsInitialTab}
      />

      {/* Gemini AI Pedagogical Rubric Generator Modal */}
      <RubricGeneratorModal
        isOpen={isRubricModalOpen}
        onClose={() => setIsRubricModalOpen(false)}
        board={board}
        onMaterialAttached={loadMaterials}
      />

      {/* Brújula del Saber: Chatbot Pedagógico Gemini para Aprendices */}
      <BrujulaChatbotModal
        isOpen={isBrujulaOpen}
        onClose={() => setIsBrujulaOpen(false)}
        currentUser={currentUser}
        currentBoard={board}
        onUseTextForPost={(content, title) => {
          setIsBrujulaOpen(false);
          setEditingPost({
            id: '',
            boardId: board.id,
            authorId: currentUser?.id || '',
            authorName: currentUser?.name || 'Participante',
            authorRole: currentUser?.role || 'estudiante',
            authorAvatar: currentUser?.avatar || '',
            title: title || 'Evidencia de Aprendizaje · Brújula del Saber',
            content,
            evidenceType: 'text',
            tags: ['BrújulaIA', 'PlanDePráctica'],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            status: 'pendiente',
            likes: [],
            reactions: {},
            commentsCount: 0
          } as any);
          setIsUploadOpen(true);
        }}
      />

        </div>
      </div>
    );
  };
