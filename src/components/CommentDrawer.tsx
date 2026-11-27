import React, { useState, useEffect } from 'react';
import { Post, Comment, User } from '../types/index.ts';
import { api } from '../services/api.ts';
import { X, Send, Trash2, MessageSquare } from 'lucide-react';

interface CommentDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  post: Post | null;
  currentUser: User | null;
  onCommentsUpdated: () => void;
}

export const CommentDrawer: React.FC<CommentDrawerProps> = ({
  isOpen,
  onClose,
  post,
  currentUser,
  onCommentsUpdated
}) => {
  const [comments, setComments] = useState<Comment[]>([]);
  const [newContent, setNewContent] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen && post) {
      loadComments();
    }
  }, [isOpen, post]);

  const loadComments = async () => {
    if (!post) return;
    try {
      const data = await api.getComments(post.id);
      setComments(data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!post || !newContent.trim()) return;

    setLoading(true);
    try {
      const added = await api.addComment(post.id, newContent.trim());
      setComments([...comments, added]);
      setNewContent('');
      onCommentsUpdated();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      await api.deleteComment(commentId);
      setComments(comments.filter((c) => c.id !== commentId));
      onCommentsUpdated();
    } catch (err) {
      console.error(err);
    }
  };

  if (!isOpen || !post) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg h-[80vh] flex flex-col overflow-hidden">
        
        {/* Header */}
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-sky-700" />
            <div>
              <h3 className="text-sm font-bold text-slate-900 line-clamp-1">
                Comentarios & Retroalimentación
              </h3>
              <p className="text-[11px] text-slate-500 truncate max-w-xs">
                {post.title}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Comments List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
          {comments.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400">
              <MessageSquare className="w-8 h-8 stroke-1 text-slate-300 mb-2" />
              <p className="text-xs font-medium text-slate-600">Aún no hay comentarios</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Sé el primero en felicitar o aportar feedback constructivo.
              </p>
            </div>
          ) : (
            comments.map((comment) => {
              const canDelete =
                currentUser?.id === comment.authorId ||
                currentUser?.role === 'docente';
              return (
                <div
                  key={comment.id}
                  className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-100 group"
                >
                  <img
                    src={comment.authorAvatar}
                    alt={comment.authorName}
                    className="w-7 h-7 rounded-full bg-slate-200 shrink-0 object-cover mt-0.5"
                    referrerPolicy="no-referrer"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-semibold text-slate-900">
                          {comment.authorName}
                        </span>
                        <span className="text-[10px] text-slate-500 capitalize">
                          ({comment.authorRole})
                        </span>
                      </div>
                      {canDelete && (
                        <button
                          onClick={() => handleDeleteComment(comment.id)}
                          className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-rose-600 p-0.5 transition-opacity"
                          title="Eliminar comentario"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed mt-1">
                      {comment.content}
                    </p>
                    <span className="text-[10px] text-slate-400 mt-1 block">
                      {new Date(comment.createdAt).toLocaleTimeString('es-ES', {
                        hour: '2-digit',
                        minute: '2-digit',
                        day: 'numeric',
                        month: 'short'
                      })}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Input Footer */}
        <form onSubmit={handleSend} className="p-3 border-t border-slate-100 bg-white flex items-center gap-2">
          <input
            type="text"
            required
            placeholder="Escribe un comentario o pregunta pedagógica..."
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-900 bg-white font-medium placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#39A900]"
          />
          <button
            type="submit"
            disabled={loading || !newContent.trim()}
            className="p-2 bg-sky-700 hover:bg-sky-800 disabled:opacity-50 text-white rounded-lg transition-colors shrink-0 shadow-xs"
            title="Enviar"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>

      </div>
    </div>
  );
};
