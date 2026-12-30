import { useState, useEffect, useCallback, FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Search, Plus, Check, RefreshCw, BookMarked, Loader2, X } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { discoverBooks, getRecommendations, createBook } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { useNotifications } from '@/context/NotificationContext';
import type { Book, DiscoverBook } from '@/types/book';
import BookCard from './BookCard';
import BookPreviewModal from './BookPreviewModal';
import { Button } from '@/components/ui/button';

interface DiscoverBooksProps {
  libraryBooks: Book[];
}

const PAGE_LIMIT = 20;

const DiscoverBooks = ({ libraryBooks }: DiscoverBooksProps) => {
  const { isAuthenticated } = useAuth();
  const { addNotification } = useNotifications();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [query, setQuery] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [results, setResults] = useState<DiscoverBook[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addingKey, setAddingKey] = useState<string | null>(null);
  const [previewBook, setPreviewBook] = useState<DiscoverBook | null>(null);

  const { data: recData, isLoading: recLoading } = useQuery({
    queryKey: ['recommendations', libraryBooks.length],
    queryFn: () => getRecommendations(4),
    enabled: isAuthenticated,
    staleTime: 5 * 60 * 1000,
  });

  const fetchDiscover = useCallback(async (searchQuery: string, targetPage = 1, append = false) => {
    try {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      const data = await discoverBooks(searchQuery.trim() || undefined, targetPage, PAGE_LIMIT);
      setResults((prev) => (append ? [...prev, ...data.books] : data.books));
      setPage(data.page);
      setHasMore(data.has_more);
      setTotal(data.total);
      setError(null);
    } catch (err) {
      console.error('Error fetching discover books:', err);
      if (!append) {
        setError('Unable to load discover catalog. Make sure the backend server is running.');
      } else {
        toast.error('Failed to load more books. Please try again.');
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    fetchDiscover('', 1, false);
  }, [fetchDiscover]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    setActiveQuery(trimmed);
    fetchDiscover(trimmed, 1, false);
  };

  const handleQuickSearch = (keyword: string) => {
    setQuery(keyword);
    setActiveQuery(keyword);
    fetchDiscover(keyword, 1, false);
  };

  const handleClearSearch = () => {
    setQuery('');
    if (activeQuery) {
      setActiveQuery('');
      fetchDiscover('', 1, false);
    }
  };

  const handleLoadMore = () => {
    fetchDiscover(activeQuery, page + 1, true);
  };

  const isInLibrary = (book: DiscoverBook) =>
    libraryBooks.some(
      (b) =>
        b.title.toLowerCase() === book.title.toLowerCase() &&
        b.author.toLowerCase() === book.author.toLowerCase()
    );

  const handleImportBook = async (book: DiscoverBook, customSynopsis?: string) => {
    if (!isAuthenticated) {
      toast.info('Please sign in first to bookmark or save books to your library.');
      setPreviewBook(null);
      navigate('/login', { state: { from: `${location.pathname}${location.search}` } });
      return;
    }

    const key = book.external_id || `${book.title}-${book.author}`;
    try {
      setAddingKey(key);
      await createBook({
        title: book.title,
        author: book.author,
        cover: book.cover,
        rating: book.rating,
        pages: book.pages,
        genre: book.genre,
        status: 'want-to-read',
        description: customSynopsis ?? book.description ?? '',
      });
      await queryClient.invalidateQueries({ queryKey: ['books'] });
      await queryClient.invalidateQueries({ queryKey: ['recommendations'] });
      addNotification({
        category: 'saved',
        title: 'Book Saved',
        description: `Added "${book.title}" by ${book.author} to your library.`,
      });
      toast.success(`"${book.title}" added to your library`);
    } catch (err) {
      console.error('Error importing book:', err);
      toast.error('Failed to add book to library.');
    } finally {
      setAddingKey(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Search Bar */}
      <form onSubmit={handleSearchSubmit} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3 text-gray-400" size={20} />
          <input
            type="text"
            placeholder="Search books or authors..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full pl-10 pr-10 py-3 bg-gray-100 rounded-xl border-none focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
          />
          {(query || activeQuery) && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={handleClearSearch}
              className="absolute right-3 top-3 text-gray-400 hover:text-gray-600 transition-colors"
            >
              <X size={18} />
            </button>
          )}
        </div>
        <Button type="submit" className="bg-blue-500 hover:bg-blue-600 rounded-xl px-4">
          Search
        </Button>
      </form>

      {/* Personalized Recommendations based on reading history (logged-in users) */}
      {isAuthenticated && !activeQuery && !recLoading && recData && recData.books.length > 0 && (
        <section className="space-y-3 bg-gradient-to-br from-blue-50/70 to-purple-50/70 p-4 rounded-2xl border border-blue-100/80">
          <div>
            <h3 className="text-base font-bold text-gray-800 flex items-center gap-1.5">
              <BookMarked size={16} className="text-blue-500" />
              Recommended for You
            </h3>
            <p className="text-xs text-gray-600 mt-0.5">{recData.reason}</p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {recData.based_on.genre && (
              <button
                type="button"
                onClick={() => handleQuickSearch(recData.based_on.genre)}
                className="text-xs px-2.5 py-1 rounded-full bg-white text-blue-600 border border-blue-200 hover:bg-blue-50 transition-colors"
              >
                More {recData.based_on.genre}
              </button>
            )}
            {recData.based_on.author && (
              <button
                type="button"
                onClick={() => handleQuickSearch(recData.based_on.author)}
                className="text-xs px-2.5 py-1 rounded-full bg-white text-purple-600 border border-purple-200 hover:bg-purple-50 transition-colors"
              >
                More by {recData.based_on.author}
              </button>
            )}
          </div>

          <div className="space-y-2.5">
            {recData.books.map((book) => {
              const key = `rec-${book.external_id || book.id}-${book.title}`;
              const actionKey = book.external_id || `${book.title}-${book.author}`;
              const alreadyAdded = isInLibrary(book);
              return (
                <div key={key} className="relative">
                  <BookCard
                    book={book}
                    variant="discover"
                    onClick={() => setPreviewBook(book)}
                  />
                  {alreadyAdded ? (
                    <span className="absolute top-4 right-4 px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700 inline-flex items-center gap-1">
                      <Check size={12} />
                      In Library
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={addingKey === actionKey}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleImportBook(book);
                      }}
                      className="absolute top-4 right-4 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-500 hover:bg-blue-600 text-white inline-flex items-center gap-1 shadow-sm transition-colors disabled:opacity-60"
                    >
                      <Plus size={12} />
                      Add
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Catalog Header */}
      <div>
        <h2 className="text-xl font-bold text-gray-800">
          {activeQuery ? `Results for "${activeQuery}"` : 'Explore Catalog'}
        </h2>
        {!loading && total > 0 && (
          <p className="text-xs text-gray-500">
            Showing {results.length} of {total.toLocaleString()} books · Tap a book to preview synopsis
          </p>
        )}
      </div>

      {loading && (
        <div className="flex flex-col items-center justify-center h-56 space-y-3">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500" />
          <p className="text-sm text-gray-500">Loading books...</p>
        </div>
      )}

      {!loading && error && (
        <div className="text-center py-8 px-4 bg-red-50 rounded-xl border border-red-100 space-y-3">
          <p className="text-red-600 text-sm font-medium">{error}</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchDiscover(activeQuery, 1, false)}
            className="gap-1.5"
          >
            <RefreshCw size={14} />
            Try Again
          </Button>
        </div>
      )}

      {!loading && !error && results.length === 0 && (
        <div className="text-center py-8 text-gray-500 text-sm">
          No books found for "{activeQuery}". Try another keyword.
        </div>
      )}

      {!loading && !error && results.length > 0 && (
        <>
          <div className="space-y-3">
            {results.map((book, index) => {
              const key = `${book.external_id || book.id}-${index}`;
              const actionKey = book.external_id || `${book.title}-${book.author}`;
              const alreadyAdded = isInLibrary(book);
              return (
                <div key={key} className="relative">
                  <BookCard
                    book={book}
                    variant="discover"
                    onClick={() => setPreviewBook(book)}
                  />
                  {alreadyAdded ? (
                    <span className="absolute top-4 right-4 px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700 inline-flex items-center gap-1">
                      <Check size={12} />
                      In Library
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={addingKey === actionKey}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleImportBook(book);
                      }}
                      className="absolute top-4 right-4 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-500 hover:bg-blue-600 text-white inline-flex items-center gap-1 shadow-sm transition-colors disabled:opacity-60"
                    >
                      <Plus size={12} />
                      {addingKey === actionKey ? 'Adding...' : 'Add'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {hasMore && (
            <div className="pt-2 flex justify-center">
              <Button
                variant="outline"
                onClick={handleLoadMore}
                disabled={loadingMore}
                className="w-full rounded-xl gap-2"
              >
                {loadingMore ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Loading more...
                  </>
                ) : (
                  `Load More (${PAGE_LIMIT} more books)`
                )}
              </Button>
            </div>
          )}
        </>
      )}

      {/* Book Preview Modal with Synopsis */}
      <BookPreviewModal
        book={previewBook}
        open={Boolean(previewBook)}
        onOpenChange={(open) => {
          if (!open) setPreviewBook(null);
        }}
        inLibrary={previewBook ? isInLibrary(previewBook) : false}
        adding={
          previewBook
            ? addingKey === (previewBook.external_id || `${previewBook.title}-${previewBook.author}`)
            : false
        }
        onAdd={(book, synopsis) => handleImportBook(book, synopsis)}
      />
    </div>
  );
};

export default DiscoverBooks;
