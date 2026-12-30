import { useEffect, useState } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, BookOpen, Star, FileText, Tag, Plus, Check, RefreshCw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { getBookById, updateBook, deleteBook } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { useNotifications } from '@/context/NotificationContext';
import type { Book, BookStatus } from '@/types/book';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

const STATUS_OPTIONS: { value: BookStatus; label: string }[] = [
  { value: 'want-to-read', label: 'Want to Read' },
  { value: 'reading', label: 'Reading' },
  { value: 'read', label: 'Completed' },
];

const BookDetail = () => {
  const { isAuthenticated } = useAuth();
  const { addNotification } = useNotifications();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const [book, setBook] = useState<Book | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [pageInput, setPageInput] = useState('');

  const returnSearch = (location.state as { fromSearch?: string } | null)?.fromSearch;

  const handleBack = () => {
    if (returnSearch) {
      navigate(`/${returnSearch}`);
    } else {
      navigate(-1);
    }
  };

  const fetchBook = async () => {
    if (!id) return;
    try {
      setLoading(true);
      const data = await getBookById(id);
      setBook(data);
      setPageInput(String(data.current_page ?? 0));
      setError(null);
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 404) {
        setError('Book not found.');
      } else {
        setError('Unable to load book details. Please make sure the backend server is running.');
      }
      console.error('Error fetching book detail:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBook();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleStatusChange = async (newStatus: BookStatus) => {
    if (!isAuthenticated) {
      toast.info('Please sign in first to bookmark or update book status.');
      navigate('/login', { state: { from: location.pathname } });
      return;
    }
    if (!book) return;
    try {
      setUpdating(true);
      const updated = await updateBook(book.id, { status: newStatus });
      setBook(updated);
      setPageInput(String(updated.current_page ?? 0));
      await queryClient.invalidateQueries({ queryKey: ['books'] });
      await queryClient.invalidateQueries({ queryKey: ['recommendations'] });
      addNotification({
        category: newStatus === 'want-to-read' ? 'saved' : 'reading',
        title: `Status Updated`,
        description: `"${book.title}" marked as ${newStatus.replace('-', ' ')}.`,
      });
      toast.success(`"${book.title}" updated to ${newStatus.replace('-', ' ')}`);
    } catch (err) {
      console.error('Error updating book status:', err);
      toast.error('Failed to update library status. Please try again.');
    } finally {
      setUpdating(false);
    }
  };

  const handleUpdateProgress = async () => {
    if (!book) return;
    const parsed = Math.max(0, parseInt(pageInput || '0', 10) || 0);
    const clamped = book.pages > 0 ? Math.min(parsed, book.pages) : parsed;
    const nextStatus: BookStatus =
      book.pages > 0 && clamped >= book.pages ? 'read' : 'reading';

    try {
      setUpdating(true);
      const updated = await updateBook(book.id, {
        current_page: clamped,
        status: nextStatus,
      });
      setBook(updated);
      setPageInput(String(updated.current_page ?? clamped));
      await queryClient.invalidateQueries({ queryKey: ['books'] });
      await queryClient.invalidateQueries({ queryKey: ['recommendations'] });
      addNotification({
        category: 'reading',
        title: nextStatus === 'read' ? 'Book Completed!' : 'Progress Updated',
        description: `"${book.title}" — Page ${clamped}${book.pages ? ` of ${book.pages}` : ''}.`,
      });
      toast.success(
        nextStatus === 'read'
          ? `Finished "${book.title}"! Marked as Completed.`
          : `Saved progress: Page ${clamped}`
      );
    } catch (err) {
      console.error('Error updating reading progress:', err);
      toast.error('Failed to save reading progress.');
    } finally {
      setUpdating(false);
    }
  };

  const handleDeleteBook = async () => {
    if (!book) return;
    try {
      setUpdating(true);
      await deleteBook(book.id);
      await queryClient.invalidateQueries({ queryKey: ['books'] });
      await queryClient.invalidateQueries({ queryKey: ['recommendations'] });
      addNotification({
        category: 'activity',
        title: 'Book Removed',
        description: `Removed "${book.title}" from your library.`,
      });
      toast.success(`"${book.title}" removed from your library`);
      handleBack();
    } catch (err) {
      console.error('Error deleting book:', err);
      toast.error('Failed to remove book. Please try again.');
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 max-w-md mx-auto">
      <header className="bg-white shadow-sm border-b border-gray-100 px-4 py-4 sticky top-0 z-10 flex items-center gap-3">
        <button
          type="button"
          onClick={handleBack}
          aria-label="Go back"
          className="p-2 -ml-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-full transition-colors"
        >
          <ArrowLeft size={20} />
        </button>
        <h1 className="text-lg font-bold text-gray-800 truncate">Book Detail</h1>
      </header>

      <main className="px-4 py-6">
        {loading && (
          <div className="flex flex-col items-center justify-center h-64 space-y-3">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500" />
            <p className="text-sm text-gray-500">Loading book details...</p>
          </div>
        )}

        {!loading && error && (
          <div className="text-center py-10 px-4 bg-red-50 rounded-xl border border-red-100 space-y-3">
            <p className="text-red-600 text-sm font-medium">{error}</p>
            <div className="flex justify-center gap-2">
              <Button variant="outline" size="sm" onClick={handleBack}>
                Back to Library
              </Button>
              <Button variant="outline" size="sm" onClick={fetchBook} className="gap-1.5">
                <RefreshCw size={14} />
                Retry
              </Button>
            </div>
          </div>
        )}

        {!loading && !error && book && (
          <div className="space-y-6">
            {/* Cover & Main Info */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 flex flex-col items-center text-center">
              <div className="w-40 h-56 rounded-xl overflow-hidden shadow-md mb-4 bg-gradient-to-br from-blue-100 to-purple-100 flex items-center justify-center">
                {book.cover && !imgError ? (
                  <img
                    src={book.cover}
                    alt={book.title}
                    onError={() => setImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <BookOpen className="text-blue-500" size={48} />
                )}
              </div>

              <h2 className="text-xl font-bold text-gray-900">{book.title}</h2>
              <p className="text-sm text-gray-600 mt-1">by {book.author}</p>

              <div className="flex items-center justify-center gap-2 mt-3">
                <span className="inline-flex items-center gap-1 text-xs bg-purple-100 text-purple-700 px-3 py-1 rounded-full font-medium">
                  <Tag size={12} />
                  {book.genre || 'General'}
                </span>
                {isAuthenticated && (
                  <span
                    className={`text-xs px-3 py-1 rounded-full font-medium capitalize ${
                      book.status === 'read'
                        ? 'bg-green-100 text-green-700'
                        : book.status === 'reading'
                        ? 'bg-blue-100 text-blue-700'
                        : 'bg-gray-100 text-gray-700'
                    }`}
                  >
                    {book.status.replace('-', ' ')}
                  </span>
                )}
              </div>
            </div>

            {/* Metadata Stats */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-white rounded-xl border border-gray-100 p-4 flex items-center gap-3">
                <div className="p-2.5 rounded-lg bg-yellow-50 text-yellow-500">
                  <Star size={20} />
                </div>
                <div>
                  <p className="text-xs text-gray-500">Rating</p>
                  <p className="text-base font-bold text-gray-800">{book.rating} / 5</p>
                </div>
              </div>
              <div className="bg-white rounded-xl border border-gray-100 p-4 flex items-center gap-3">
                <div className="p-2.5 rounded-lg bg-blue-50 text-blue-500">
                  <FileText size={20} />
                </div>
                <div>
                  <p className="text-xs text-gray-500">Pages</p>
                  <p className="text-base font-bold text-gray-800">{book.pages} pages</p>
                </div>
              </div>
            </div>

            {/* Synopsis */}
            {book.description && (
              <div className="bg-white rounded-2xl border border-gray-100 p-5 space-y-2">
                <h3 className="text-sm font-semibold text-gray-800">Synopsis</h3>
                <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">
                  {book.description.replace(/<[^>]+>/g, '')}
                </p>
              </div>
            )}

            {/* Reading Progress Tracker (logged-in users) */}
            {isAuthenticated && (
              <div className="bg-white rounded-2xl border border-gray-100 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-gray-800">Reading Progress</h3>
                  <span className="text-xs font-medium text-blue-600">
                    {book.pages > 0
                      ? `${Math.round(((book.current_page ?? 0) / book.pages) * 100)}%`
                      : '0%'}
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-gradient-to-r from-orange-400 to-red-400 h-2 rounded-full transition-all"
                    style={{
                      width: `${
                        book.pages > 0
                          ? Math.min(100, ((book.current_page ?? 0) / book.pages) * 100)
                          : 0
                      }%`,
                    }}
                  />
                </div>
                <p className="text-xs text-gray-500">
                  Log the last page you read manually ({book.current_page ?? 0} of {book.pages}{' '}
                  pages).
                </p>
                <div className="flex gap-2">
                  <Input
                    type="number"
                    min={0}
                    max={book.pages || undefined}
                    value={pageInput}
                    onChange={(e) => setPageInput(e.target.value)}
                    placeholder="Current page"
                    className="flex-1"
                  />
                  <Button
                    type="button"
                    disabled={updating}
                    onClick={handleUpdateProgress}
                    className="bg-blue-500 hover:bg-blue-600 text-white"
                  >
                    Save Page
                  </Button>
                </div>
              </div>
            )}

            {/* Library Action */}
            <div className="bg-white rounded-2xl border border-gray-100 p-5 space-y-3">
              <h3 className="text-sm font-semibold text-gray-800">
                {isAuthenticated ? 'Library Status' : 'Save to Library'}
              </h3>
              {isAuthenticated ? (
                <>
                  <Button
                    className="w-full bg-blue-500 hover:bg-blue-600 text-white gap-2"
                    disabled={updating}
                    onClick={() =>
                      handleStatusChange(book.status === 'want-to-read' ? 'reading' : 'want-to-read')
                    }
                  >
                    {book.status === 'want-to-read' ? (
                      <>
                        <Plus size={16} />
                        Start Reading (Move to Reading)
                      </>
                    ) : (
                      <>
                        <Check size={16} />
                        Add to Want-to-Read Library
                      </>
                    )}
                  </Button>

                  <div className="grid grid-cols-3 gap-2 pt-1">
                    {STATUS_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={updating || book.status === opt.value}
                        onClick={() => handleStatusChange(opt.value)}
                        className={`py-2 px-2 rounded-lg text-xs font-medium border transition-colors ${
                          book.status === opt.value
                            ? 'bg-blue-50 border-blue-500 text-blue-700'
                            : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="pt-2 border-t border-gray-100">
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          type="button"
                          variant="outline"
                          disabled={updating}
                          className="w-full text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700 gap-2"
                        >
                          <Trash2 size={15} />
                          Remove from Library
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent className="max-w-sm rounded-2xl">
                        <AlertDialogHeader>
                          <AlertDialogTitle>Remove this book?</AlertDialogTitle>
                          <AlertDialogDescription>
                            "{book.title}" will be permanently removed from your library.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={handleDeleteBook}
                            className="bg-red-600 hover:bg-red-700 text-white"
                          >
                            Remove
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </>
              ) : (
                <Button
                  className="w-full bg-blue-500 hover:bg-blue-600 text-white gap-2"
                  onClick={() => handleStatusChange('want-to-read')}
                >
                  <Plus size={16} />
                  Sign In to Add to Library
                </Button>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default BookDetail;
