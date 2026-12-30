import { Search, Plus, X, RefreshCw, Check } from 'lucide-react';
import { useState, FormEvent } from 'react';
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getBooks, createBook, updateBook } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { useNotifications } from '@/context/NotificationContext';
import type { Book, BookStatus } from '@/types/book';
import BookCard from './BookCard';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const INITIAL_FORM = {
  title: '',
  author: '',
  genre: '',
  pages: '',
  rating: '',
  cover: '',
  status: 'want-to-read' as BookStatus,
};

const BrowseLibrary = () => {
  const { isAuthenticated } = useAuth();
  const { addNotification } = useNotifications();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const searchTerm = searchParams.get('q') || '';
  const selectedGenre = searchParams.get('genre') || 'all';

  const {
    data: books = [],
    isLoading: loading,
    isError,
    refetch: fetchBooks,
  } = useQuery({
    queryKey: ['books'],
    queryFn: () => getBooks(),
  });
  const error = isError
    ? 'Unable to load books. Make sure the backend server is running.'
    : null;

  const setSearchTerm = (value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) {
      next.set('q', value);
    } else {
      next.delete('q');
    }
    setSearchParams(next, { replace: true });
  };

  const setSelectedGenre = (genre: string) => {
    const next = new URLSearchParams(searchParams);
    if (genre && genre !== 'all') {
      next.set('genre', genre);
    } else {
      next.delete('genre');
    }
    setSearchParams(next, { replace: true });
  };

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const genres = ['all', ...Array.from(new Set(books.map((book) => book.genre).filter(Boolean)))];

  const normalizedSearch = searchTerm.trim().toLowerCase();
  const filteredBooks = books.filter((book) => {
    const matchesSearch =
      !normalizedSearch ||
      book.title.toLowerCase().includes(normalizedSearch) ||
      book.author.toLowerCase().includes(normalizedSearch);
    const matchesGenre = selectedGenre === 'all' || book.genre === selectedGenre;
    return matchesSearch && matchesGenre;
  });

  const handleResetFilters = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('q');
    next.delete('genre');
    setSearchParams(next, { replace: true });
  };

  const requireLogin = () => {
    toast.info('Please sign in first to save or manage books in your library.');
    navigate('/login', { state: { from: `${location.pathname}${location.search}` } });
  };

  const handleAddToLibrary = async (book: Book) => {
    if (!isAuthenticated) {
      requireLogin();
      return;
    }
    try {
      setUpdatingId(book.id);
      const nextStatus: BookStatus = book.status === 'want-to-read' ? 'reading' : 'want-to-read';
      await updateBook(book.id, { status: nextStatus });
      await queryClient.invalidateQueries({ queryKey: ['books'] });
      await queryClient.invalidateQueries({ queryKey: ['recommendations'] });
      addNotification({
        category: nextStatus === 'want-to-read' ? 'saved' : 'reading',
        title: 'Status Updated',
        description: `"${book.title}" moved to ${nextStatus.replace('-', ' ')}.`,
      });
      toast.success(`"${book.title}" moved to ${nextStatus.replace('-', ' ')}`);
    } catch (err) {
      console.error('Error updating book:', err);
      toast.error('Failed to update book status. Please try again.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleCreateBook = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.author.trim()) {
      setFormError('Title and author are required.');
      return;
    }

    try {
      setSubmitting(true);
      setFormError(null);
      const created = await createBook({
        title: form.title.trim(),
        author: form.author.trim(),
        genre: form.genre.trim() || 'General',
        pages: form.pages ? Number(form.pages) : 0,
        rating: form.rating ? Math.min(5, Math.max(0, Number(form.rating))) : 0,
        cover: form.cover.trim(),
        status: form.status,
      });
      await queryClient.invalidateQueries({ queryKey: ['books'] });
      await queryClient.invalidateQueries({ queryKey: ['recommendations'] });
      addNotification({
        category: 'saved',
        title: 'New Book Added',
        description: `Added "${created.title}" by ${created.author} to your library.`,
      });
      setForm(INITIAL_FORM);
      setIsAddOpen(false);
      toast.success(`"${created.title}" added to library`);
    } catch (err) {
      console.error('Error creating book:', err);
      setFormError('Failed to save book. Please check the backend connection.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-64 space-y-3">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
        <p className="text-sm text-gray-500">Loading books...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-10 px-4 bg-red-50 rounded-xl border border-red-100 space-y-3">
        <p className="text-red-600 text-sm font-medium">{error}</p>
        <Button variant="outline" size="sm" onClick={() => fetchBooks()} className="gap-2">
          <RefreshCw size={14} />
          Try Again
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header & Add Book Action */}
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-bold text-gray-800">Browse Library</h2>
        <Button
          size="sm"
          onClick={() => {
            if (!isAuthenticated) {
              requireLogin();
              return;
            }
            setFormError(null);
            setIsAddOpen(true);
          }}
          className="bg-blue-500 hover:bg-blue-600 text-white rounded-full gap-1.5"
        >
          <Plus size={16} />
          Add Book
        </Button>
      </div>

      {/* Real-time Search Input */}
      <div className="relative">
        <Search className="absolute left-3 top-3 text-gray-400" size={20} />
        <input
          type="text"
          placeholder="Search by title or author..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-10 pr-10 py-3 bg-gray-100 rounded-xl border-none focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        {searchTerm && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => setSearchTerm('')}
            className="absolute right-3 top-3 text-gray-400 hover:text-gray-600"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* Genre Filter Chips */}
      <div className="flex space-x-2 overflow-x-auto pb-2">
        {genres.map((genre) => (
          <button
            key={genre}
            onClick={() => setSelectedGenre(genre)}
            className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
              selectedGenre === genre
                ? 'bg-blue-500 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            {genre === 'all' ? 'All Genres' : genre}
          </button>
        ))}
      </div>

      {/* Results Count & Active Filter Reset */}
      <div className="flex items-center justify-between text-sm text-gray-600">
        <p>
          {filteredBooks.length} book{filteredBooks.length !== 1 ? 's' : ''} found
        </p>
        {(searchTerm || selectedGenre !== 'all') && (
          <button
            type="button"
            onClick={handleResetFilters}
            className="text-blue-600 hover:underline font-medium"
          >
            Reset filters
          </button>
        )}
      </div>

      {/* Books List */}
      <div className="space-y-3">
        {filteredBooks.map((book) => (
          <div key={book.id} className="relative">
            <BookCard
              book={book}
              variant="discover"
              onClick={() =>
                navigate(`/books/${book.id}`, {
                  state: { fromSearch: location.search },
                })
              }
            />
            {isAuthenticated ? (
              <button
                type="button"
                disabled={updatingId === book.id}
                onClick={(e) => {
                  e.stopPropagation();
                  handleAddToLibrary(book);
                }}
                title={
                  book.status === 'want-to-read'
                    ? 'Start reading'
                    : `Status: ${book.status} (click to move to want-to-read)`
                }
                className={`absolute top-4 right-4 px-2.5 py-1 rounded-full text-xs font-medium flex items-center gap-1 transition-colors ${
                  book.status === 'read'
                    ? 'bg-green-100 text-green-700 hover:bg-green-200'
                    : book.status === 'reading'
                    ? 'bg-blue-100 text-blue-700 hover:bg-blue-200'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {book.status === 'read' ? <Check size={12} /> : <Plus size={12} />}
                <span className="capitalize">{book.status.replace('-', ' ')}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  requireLogin();
                }}
                className="absolute top-4 right-4 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-500 hover:bg-blue-600 text-white flex items-center gap-1 transition-colors shadow-sm"
              >
                <Plus size={12} />
                <span>Save</span>
              </button>
            )}
          </div>
        ))}
      </div>

      {filteredBooks.length === 0 && (
        <div className="text-center py-8 space-y-3">
          <p className="text-gray-500">No results found matching your search or genre filter.</p>
          {(searchTerm || selectedGenre !== 'all') && (
            <Button variant="outline" size="sm" onClick={handleResetFilters}>
              Clear Filters
            </Button>
          )}
        </div>
      )}

      {/* Add Book Modal */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add New Book</DialogTitle>
            <DialogDescription>
              Fill in the book details to add it to the library.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateBook} className="space-y-3">
            {formError && (
              <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-md px-3 py-2">
                {formError}
              </p>
            )}

            <div className="space-y-1">
              <Label htmlFor="book-title">Title *</Label>
              <Input
                id="book-title"
                placeholder="e.g. Atomic Habits"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="book-author">Author *</Label>
              <Input
                id="book-author"
                placeholder="e.g. James Clear"
                value={form.author}
                onChange={(e) => setForm({ ...form, author: e.target.value })}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="book-genre">Genre</Label>
                <Input
                  id="book-genre"
                  placeholder="e.g. Self-Help"
                  value={form.genre}
                  onChange={(e) => setForm({ ...form, genre: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="book-status">Status</Label>
                <select
                  id="book-status"
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as BookStatus })}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="want-to-read">Want to Read</option>
                  <option value="reading">Reading</option>
                  <option value="read">Read</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="book-pages">Pages</Label>
                <Input
                  id="book-pages"
                  type="number"
                  min={0}
                  placeholder="e.g. 320"
                  value={form.pages}
                  onChange={(e) => setForm({ ...form, pages: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="book-rating">Rating (0–5)</Label>
                <Input
                  id="book-rating"
                  type="number"
                  min={0}
                  max={5}
                  step="0.1"
                  placeholder="e.g. 4.5"
                  value={form.rating}
                  onChange={(e) => setForm({ ...form, rating: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="book-cover">Cover Image URL (optional)</Label>
              <Input
                id="book-cover"
                type="url"
                placeholder="https://..."
                value={form.cover}
                onChange={(e) => setForm({ ...form, cover: e.target.value })}
              />
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsAddOpen(false)}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting} className="bg-blue-500 hover:bg-blue-600">
                {submitting ? 'Saving...' : 'Save Book'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default BrowseLibrary;
