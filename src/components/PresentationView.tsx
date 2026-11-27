import React, { useState, useEffect } from 'react';
import { Post, Board } from '../types/index.ts';
import { RichEvidencePreview } from './RichEvidencePreview.tsx';
import { X, ChevronLeft, ChevronRight, Award } from 'lucide-react';

interface PresentationViewProps {
  board: Board;
  posts: Post[];
  isOpen: boolean;
  onClose: () => void;
  initialIndex?: number;
}

export const PresentationView: React.FC<PresentationViewProps> = ({
  board,
  posts,
  isOpen,
  onClose,
  initialIndex = 0
}) => {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);

  useEffect(() => {
    if (isOpen && initialIndex !== undefined && initialIndex >= 0 && initialIndex < posts.length) {
      setCurrentIndex(initialIndex);
    }
  }, [isOpen, initialIndex, posts.length]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        setCurrentIndex((prev) => (prev < posts.length - 1 ? prev + 1 : prev));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setCurrentIndex((prev) => (prev > 0 ? prev - 1 : prev));
      } else if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, posts.length, onClose]);

  if (!isOpen || posts.length === 0) return null;

  const currentPost = posts[currentIndex];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 text-white flex flex-col select-none">
      
      {/* Top Bar */}
      <div className="h-16 px-6 border-b border-slate-800 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold tracking-tight text-white font-display">
            {board.title}
          </h2>
          <p className="text-xs text-slate-400">
            Modo Presentación Educativa en Vivo · {board.subject}
          </p>
        </div>

        <div className="flex items-center gap-4">
          <span className="text-xs font-mono text-slate-400 bg-slate-800/80 px-2.5 py-1 rounded">
            {currentIndex + 1} / {posts.length}
          </span>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
            title="Cerrar (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main Slide Area */}
      <div className="flex-1 overflow-auto flex items-center justify-center p-6 md:p-12">
        <div className="w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-2xl flex flex-col md:flex-row gap-8 items-center min-h-[480px]">
          
          {/* Left Column: Author, Title, Narrative */}
          <div className="flex-1 space-y-4">
            <div className="flex items-center gap-3">
              <img
                src={currentPost.authorAvatar}
                alt={currentPost.authorName}
                className="w-10 h-10 rounded-full bg-slate-800 object-cover ring-2 ring-sky-500/40"
                referrerPolicy="no-referrer"
              />
              <div>
                <p className="text-sm font-bold text-white">
                  {currentPost.authorName}
                </p>
                <p className="text-xs text-slate-400 capitalize">
                  {currentPost.authorRole} · {currentPost.status}
                </p>
              </div>
            </div>

            <h3 className="text-2xl font-bold text-white font-display leading-tight">
              {currentPost.title}
            </h3>

            {currentPost.content && (
              <p className="text-sm text-slate-300 leading-relaxed max-h-48 overflow-y-auto pr-2">
                {currentPost.content}
              </p>
            )}

            {/* Tags */}
            {currentPost.tags && currentPost.tags.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-2">
                {currentPost.tags.map((t, idx) => (
                  <span
                    key={idx}
                    className="text-xs bg-slate-800 text-slate-300 px-2.5 py-1 rounded-md"
                  >
                    #{t}
                  </span>
                ))}
              </div>
            )}

            {/* Teacher Grade Callout in presentation */}
            {currentPost.grade && (
              <div className="mt-4 p-4 rounded-xl bg-emerald-950/40 border border-emerald-800/60">
                <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold mb-1">
                  <Award className="w-4 h-4" />
                  <span>Calificación: {currentPost.grade.score} / {currentPost.grade.maxScore} pts</span>
                </div>
                {currentPost.grade.feedback && (
                  <p className="text-xs text-emerald-300/90 italic">
                    "{currentPost.grade.feedback}"
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Right Column: Media Preview */}
          <div className="w-full md:w-96 shrink-0 flex items-center justify-center">
            <RichEvidencePreview post={currentPost} mode="presentation" />
          </div>

        </div>
      </div>

      {/* Bottom Controls Bar */}
      <div className="h-16 px-6 border-t border-slate-800 flex items-center justify-between">
        <p className="text-xs text-slate-500 hidden sm:block">
          Usa las flechas del teclado &larr; &rarr; o Espacio para navegar entre entregas
        </p>

        <div className="flex items-center gap-3 ml-auto">
          <button
            onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
            disabled={currentIndex === 0}
            className="px-3.5 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 disabled:opacity-40 rounded-lg transition-colors flex items-center gap-1"
          >
            <ChevronLeft className="w-4 h-4" />
            Anterior
          </button>
          <button
            onClick={() => setCurrentIndex((prev) => Math.min(posts.length - 1, prev + 1))}
            disabled={currentIndex === posts.length - 1}
            className="px-3.5 py-1.5 text-xs font-medium bg-sky-600 hover:bg-sky-500 disabled:opacity-40 rounded-lg transition-colors flex items-center gap-1 shadow-xs"
          >
            Siguiente
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

    </div>
  );
};
