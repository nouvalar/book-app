import { useEffect, useState } from 'react';
import { BookOpen, Star, FileText, Tag, Plus, Check, Loader2 } from 'lucide-react';
import { getDiscoverDetail } from '@/services/api';
import type { DiscoverBook } from '@/types/book';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

interface BookPreviewModalProps {
  book: DiscoverBook | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  inLibrary: boolean;
  adding: boolean;
  onAdd: (book: DiscoverBook, synopsis: string) => void;
}

const BookPreviewModal = ({
  book,
  open,
  onOpenChange,
  inLibrary,
  adding,
  onAdd,
}: BookPreviewModalProps) => {
  const [synopsis, setSynopsis] = useState('');
  const [loadingSynopsis, setLoadingSynopsis] = useState(false);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
    if (!book || !open) {
      setSynopsis('');
      return;
    }

    const fallbackSynopsis = book.description || '';
    if (!book.external_id || !book.external_id.startsWith('/works/')) {
      setSynopsis(fallbackSynopsis);
      return;
    }

    let cancelled = false;
    setLoadingSynopsis(true);
    getDiscoverDetail(book.external_id)
      .then((detail) => {
        if (!cancelled) {
          setSynopsis(detail.description || fallbackSynopsis);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSynopsis(fallbackSynopsis);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingSynopsis(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [book, open]);

  if (!book) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="pr-6">{book.title}</DialogTitle>
          <DialogDescription>by {book.author}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex gap-4 items-start">
            <div className="w-24 h-36 rounded-lg overflow-hidden shadow-sm bg-gradient-to-br from-blue-100 to-purple-100 flex items-center justify-center flex-shrink-0">
              {book.cover && !imgError ? (
                <img
                  src={book.cover}
                  alt={book.title}
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <BookOpen className="text-blue-500" size={32} />
              )}
            </div>

            <div className="flex-1 space-y-2 text-sm">
              <div className="inline-flex items-center gap-1 text-xs bg-purple-100 text-purple-700 px-2.5 py-1 rounded-full font-medium">
                <Tag size={12} />
                {book.genre || 'General'}
              </div>
              <div className="flex items-center gap-1.5 text-gray-700">
                <Star size={15} className="text-yellow-400" />
                <span className="font-medium">{book.rating} / 5</span>
              </div>
              <div className="flex items-center gap-1.5 text-gray-600">
                <FileText size={15} className="text-blue-500" />
                <span>{book.pages} pages</span>
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <h4 className="text-sm font-semibold text-gray-800">Synopsis</h4>
            {loadingSynopsis ? (
              <div className="flex items-center gap-2 text-xs text-gray-500 py-2">
                <Loader2 size={14} className="animate-spin" />
                Loading synopsis...
              </div>
            ) : synopsis ? (
              <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">
                {synopsis}
              </p>
            ) : (
              <p className="text-sm text-gray-400 italic">
                No synopsis available for this title yet.
              </p>
            )}
          </div>
        </div>

        <DialogFooter className="pt-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          {inLibrary ? (
            <Button type="button" disabled className="bg-green-600 text-white gap-1.5">
              <Check size={15} />
              In Library
            </Button>
          ) : (
            <Button
              type="button"
              disabled={adding}
              onClick={() => onAdd(book, synopsis)}
              className="bg-blue-500 hover:bg-blue-600 text-white gap-1.5"
            >
              <Plus size={15} />
              {adding ? 'Adding...' : 'Add to Library'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default BookPreviewModal;
