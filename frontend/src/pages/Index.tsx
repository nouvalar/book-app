import { useState } from 'react';
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Book as BookIcon, User, Plus, Library, RefreshCw, BookMarked, Check, Lock, LogIn, LogOut, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import BookCard from '../components/BookCard';
import BookPreviewModal from '../components/BookPreviewModal';
import ProgressCard from '../components/ProgressCard';
import BottomNav from '../components/BottomNav';
import HeaderNav from '../components/HeaderNav';
import BrowseLibrary from '../components/BrowseLibrary';
import DiscoverBooks from '../components/DiscoverBooks';
import { getBooks, getRecommendations, discoverBooks, createBook } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { useNotifications } from '@/context/NotificationContext';
import type { DiscoverBook } from '@/types/book';
import { Button } from '@/components/ui/button';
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

const Index = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const { addNotification } = useNotifications();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const activeTab = searchParams.get('tab') || (isAuthenticated ? 'home' : 'discover');
  const libraryView = searchParams.get('view') || (isAuthenticated ? 'my-books' : 'browse');
  const myBooksStatus = searchParams.get('status') || 'all';
  const [previewRecBook, setPreviewRecBook] = useState<DiscoverBook | null>(null);
  const [addingRec, setAddingRec] = useState(false);

  const {
    data: books = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['books'],
    queryFn: () => getBooks(),
    staleTime: 60 * 1000,
  });

  const { data: recData } = useQuery({
    queryKey: ['recommendations', books.length],
    queryFn: () => getRecommendations(4),
    enabled: isAuthenticated && books.length > 0,
    staleTime: 5 * 60 * 1000,
  });

  const { data: guestFeatured, isLoading: guestFeaturedLoading } = useQuery({
    queryKey: ['guest-featured'],
    queryFn: () => discoverBooks('popular fiction', 1, 4),
    enabled: !isAuthenticated,
    staleTime: 5 * 60 * 1000,
  });

  const handleQuickAddRec = async (book: DiscoverBook, customSynopsis?: string) => {
    if (!isAuthenticated) {
      toast.info('Please sign in first to bookmark or save books to your library.');
      setPreviewRecBook(null);
      navigate('/login', { state: { from: `${location.pathname}${location.search}` } });
      return;
    }
    try {
      setAddingRec(true);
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
        description: `Added "${book.title}" by ${book.author} from recommendations.`,
      });
      toast.success(`"${book.title}" added to your library`);
    } catch {
      toast.error('Failed to add book to library.');
    } finally {
      setAddingRec(false);
    }
  };

  const setActiveTab = (tab: string) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', tab);
    if (tab !== 'library') {
      next.delete('view');
    }
    setSearchParams(next, { replace: true });
  };

  const setLibraryView = (view: string, status?: string) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', 'library');
    next.set('view', view);
    if (status && status !== 'all') {
      next.set('status', status);
    } else if (status === 'all') {
      next.delete('status');
    }
    setSearchParams(next, { replace: true });
  };

  const setMyBooksStatus = (status: string) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', 'library');
    next.set('view', 'my-books');
    if (status !== 'all') {
      next.set('status', status);
    } else {
      next.delete('status');
    }
    setSearchParams(next, { replace: true });
  };

  const openBookDetail = (bookId: number) => {
    navigate(`/books/${bookId}`, { state: { fromSearch: location.search } });
  };

  const readingBooks = books.filter((b) => b.status === 'reading');
  const completedBooks = books.filter((b) => b.status === 'read');
  const wantToReadBooks = books.filter((b) => b.status === 'want-to-read');
  const filteredMyBooks =
    myBooksStatus === 'all' ? books : books.filter((b) => b.status === myBooksStatus);
  const totalPagesRead = completedBooks.reduce((sum, b) => sum + (b.pages || 0), 0);
  const avgRating =
    books.length > 0
      ? (books.reduce((sum, b) => sum + (b.rating || 0), 0) / books.length).toFixed(1)
      : '0.0';

  const renderAuthGate = (title: string, description: string) => (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 text-center space-y-4 my-6">
      <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
        <Lock size={22} />
      </div>
      <div className="space-y-1">
        <h2 className="text-lg font-bold text-gray-800">{title}</h2>
        <p className="text-sm text-gray-500">{description}</p>
      </div>
      <div className="flex flex-col gap-2 pt-1">
        <Button
          onClick={() =>
            navigate('/login', { state: { from: `${location.pathname}${location.search}` } })
          }
          className="w-full bg-blue-500 hover:bg-blue-600 text-white gap-2"
        >
          <LogIn size={16} />
          Sign In
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            navigate('/register', { state: { from: `${location.pathname}${location.search}` } })
          }
          className="w-full"
        >
          Create Account
        </Button>
        <button
          type="button"
          onClick={() => setActiveTab('discover')}
          className="text-xs text-blue-600 hover:underline pt-1"
        >
          Continue browsing Discover as guest
        </button>
      </div>
    </div>
  );

  const renderLoadingOrError = () => {
    if (isLoading) {
      return (
        <div className="flex flex-col items-center justify-center h-56 space-y-3">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500" />
          <p className="text-sm text-gray-500">Loading your library...</p>
        </div>
      );
    }

    if (isError) {
      return (
        <div className="text-center py-8 px-4 bg-red-50 rounded-xl border border-red-100 space-y-3">
          <p className="text-red-600 text-sm font-medium">
            Unable to connect to the backend API. Make sure the Flask server is running.
          </p>
          <Button variant="outline" size="sm" onClick={() => refetch()} className="gap-1.5">
            <RefreshCw size={14} />
            Try Again
          </Button>
        </div>
      );
    }

    return null;
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'library':
        return (
          <div className="space-y-4">
            {/* Library Navigation */}
            <div className="flex space-x-1 bg-gray-100 rounded-lg p-1">
              <button
                onClick={() => setLibraryView('my-books')}
                className={`flex-1 flex items-center justify-center space-x-2 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
                  libraryView === 'my-books'
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-gray-600 hover:text-gray-800'
                }`}
              >
                <BookIcon size={16} />
                <span>My Books</span>
              </button>
              <button
                onClick={() => setLibraryView('browse')}
                className={`flex-1 flex items-center justify-center space-x-2 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
                  libraryView === 'browse'
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-gray-600 hover:text-gray-800'
                }`}
              >
                <Library size={16} />
                <span>Browse</span>
              </button>
            </div>

            {libraryView === 'my-books' ? (
              !isAuthenticated ? (
                renderAuthGate(
                  'Sign in to view My Books',
                  'Save your favorite books and track reading status after signing in.'
                )
              ) : (
                renderLoadingOrError() || (
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <h2 className="text-xl font-bold text-gray-800">
                      My Library ({filteredMyBooks.length})
                    </h2>
                    <button
                      onClick={() => setLibraryView('browse')}
                      aria-label="Browse and add books"
                      className="bg-blue-500 text-white p-2 rounded-full hover:bg-blue-600 transition-colors"
                    >
                      <Plus size={20} />
                    </button>
                  </div>

                  {/* Status Filter Pills */}
                  <div className="flex space-x-2 overflow-x-auto pb-1">
                    {[
                      { key: 'all', label: `All (${books.length})` },
                      { key: 'read', label: `Completed (${completedBooks.length})` },
                      { key: 'reading', label: `Reading (${readingBooks.length})` },
                      { key: 'want-to-read', label: `Saved (${wantToReadBooks.length})` },
                    ].map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setMyBooksStatus(item.key)}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                          myBooksStatus === item.key
                            ? 'bg-blue-500 text-white'
                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>

                  {filteredMyBooks.length === 0 ? (
                    <div className="text-center py-8 text-gray-500 text-sm">
                      No books in this category yet.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-4">
                      {filteredMyBooks.map((book) => (
                        <BookCard
                          key={book.id}
                          book={book}
                          variant="library"
                          onClick={() => openBookDetail(book.id)}
                        />
                      ))}
                    </div>
                  )}
                </div>
                )
              )
            ) : (
              <BrowseLibrary />
            )}
          </div>
        );

      case 'discover':
        return <DiscoverBooks libraryBooks={books} />;

      case 'reading':
        if (!isAuthenticated) {
          return renderAuthGate(
            'Sign in to track Reading',
            'Keep track of books you are currently reading by signing in.'
          );
        }
        return (
          renderLoadingOrError() || (
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-gray-800">
                Currently Reading ({readingBooks.length})
              </h2>
              {readingBooks.length === 0 ? (
                <div className="text-center py-8 space-y-3">
                  <p className="text-gray-500 text-sm">
                    No books currently marked as reading.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setLibraryView('browse')}
                  >
                    Browse Library
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  {readingBooks.map((book) => (
                    <ProgressCard
                      key={book.id}
                      onClick={() => openBookDetail(book.id)}
                      book={{
                        id: book.id,
                        title: book.title,
                        author: book.author,
                        cover: book.cover,
                        currentPage: book.current_page ?? 0,
                        totalPages: book.pages || 0,
                        lastRead:
                          (book.current_page ?? 0) > 0
                            ? 'Tap to update page'
                            : 'Not started yet · Tap to log page',
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          )
        );

      case 'profile':
        if (!isAuthenticated) {
          return renderAuthGate(
            'Sign in to your Profile',
            'View your reading stats, completed books, and account details.'
          );
        }
        return (
          renderLoadingOrError() || (
            <div className="space-y-6">
              <div className="text-center">
                <div className="w-20 h-20 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full mx-auto mb-4 flex items-center justify-center">
                  <User className="text-white" size={32} />
                </div>
                <h2 className="text-xl font-bold text-gray-800">{user?.name || 'Book Lover'}</h2>
                <p className="text-sm text-gray-500">{user?.email}</p>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <button
                  type="button"
                  onClick={() => setLibraryView('my-books', 'read')}
                  className="text-center p-4 bg-blue-50 hover:bg-blue-100 rounded-xl transition-colors cursor-pointer"
                >
                  <div className="text-2xl font-bold text-blue-600">{completedBooks.length}</div>
                  <div className="text-sm text-gray-600">Books Read</div>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('reading')}
                  className="text-center p-4 bg-green-50 hover:bg-green-100 rounded-xl transition-colors cursor-pointer"
                >
                  <div className="text-2xl font-bold text-green-600">{readingBooks.length}</div>
                  <div className="text-sm text-gray-600">Reading</div>
                </button>
                <div className="text-center p-4 bg-purple-50 rounded-xl">
                  <div className="text-2xl font-bold text-purple-600">{avgRating}</div>
                  <div className="text-sm text-gray-600">Avg Rating</div>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-gray-100 p-4 flex items-center justify-between">
                <span className="text-sm text-gray-600">Total Completed Pages</span>
                <span className="text-base font-bold text-gray-800">{totalPagesRead} pages</span>
              </div>

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    variant="outline"
                    className="w-full text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700 gap-2"
                  >
                    <LogOut size={16} />
                    Sign Out
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent className="max-w-sm rounded-2xl">
                  <AlertDialogHeader>
                    <AlertDialogTitle>Sign out of BookTracker?</AlertDialogTitle>
                    <AlertDialogDescription>
                      You will need to sign in again to bookmark books or update your reading progress.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => {
                        logout();
                        toast.success('Signed out successfully');
                        setActiveTab('discover');
                      }}
                      className="bg-red-600 hover:bg-red-700 text-white"
                    >
                      Sign Out
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          )
        );

      default:
        if (!isAuthenticated) {
          const featuredBooks = guestFeatured?.books || [];
          return (
            <div className="space-y-6">
              <div className="bg-gradient-to-r from-blue-500 to-purple-600 rounded-2xl p-6 text-white space-y-3">
                <h2 className="text-xl font-bold">Discover Your Next Read</h2>
                <p className="text-sm opacity-90">
                  Preview book synopses freely, or sign in to bookmark books and track your reading progress.
                </p>
                <div className="flex gap-2 pt-1">
                  <Button
                    size="sm"
                    onClick={() => navigate('/login', { state: { from: '/?tab=home' } })}
                    className="bg-white text-blue-600 hover:bg-blue-50 font-semibold"
                  >
                    Sign In
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setActiveTab('discover')}
                    className="text-white hover:bg-white/20"
                  >
                    Browse Discover
                  </Button>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-1.5">
                    <BookMarked size={18} className="text-blue-500" />
                    Popular Picks
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab('discover')}
                    className="text-xs font-medium text-blue-600 hover:underline inline-flex items-center gap-1"
                  >
                    Load More
                    <ArrowRight size={13} />
                  </button>
                </div>
                <p className="text-xs text-gray-500">Tap any book to read its synopsis</p>

                {guestFeaturedLoading ? (
                  <div className="flex justify-center py-8">
                    <div className="animate-spin rounded-full h-7 w-7 border-b-2 border-blue-500" />
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    {featuredBooks.map((book, idx) => (
                      <div key={`${book.external_id || book.id}-${idx}`} className="relative">
                        <BookCard
                          book={book}
                          variant="compact"
                          onClick={() => setPreviewRecBook(book)}
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleQuickAddRec(book);
                          }}
                          className="absolute top-2 left-2 px-2 py-1 rounded-full text-[11px] font-medium inline-flex items-center gap-1 shadow-sm bg-blue-500 hover:bg-blue-600 text-white"
                        >
                          <Plus size={11} />
                          Save
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <Button
                  variant="outline"
                  onClick={() => setActiveTab('discover')}
                  className="w-full rounded-xl gap-2"
                >
                  Load More in Discover
                  <ArrowRight size={15} />
                </Button>
              </div>
            </div>
          );
        }
        return (
          renderLoadingOrError() || (
            <div className="space-y-6">
              <div className="bg-gradient-to-r from-blue-500 to-purple-600 rounded-2xl p-6 text-white">
                <h2 className="text-xl font-bold mb-2">
                  Welcome back, {user?.name || 'Book Lover'}!
                </h2>
                <p className="opacity-90">
                  {completedBooks.length} completed · {readingBooks.length} currently reading ·{' '}
                  {books.length} total books
                </p>
                <div className="mt-4 bg-white/20 rounded-full h-2">
                  <div
                    className="bg-white rounded-full h-2 transition-all"
                    style={{
                      width: `${
                        books.length > 0 ? Math.round((completedBooks.length / books.length) * 100) : 0
                      }%`,
                    }}
                  />
                </div>
              </div>

              <div>
                <h3 className="text-lg font-semibold text-gray-800 mb-3">Continue Reading</h3>
                {readingBooks.length === 0 ? (
                  <p className="text-sm text-gray-500">
                    No active reading yet. Pick a book from Library to start!
                  </p>
                ) : (
                  <div className="space-y-3">
                    {readingBooks.slice(0, 2).map((book) => (
                      <ProgressCard
                        key={book.id}
                        onClick={() => openBookDetail(book.id)}
                        book={{
                          id: book.id,
                          title: book.title,
                          author: book.author,
                          cover: book.cover,
                          currentPage: book.current_page ?? 0,
                          totalPages: book.pages || 0,
                          lastRead:
                            (book.current_page ?? 0) > 0
                              ? 'Tap to update page'
                              : 'Not started yet · Tap to log page',
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>

              {recData && recData.books.length > 0 && (
                <div className="space-y-3">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-1.5">
                      <BookMarked size={18} className="text-blue-500" />
                      Recommended for You
                    </h3>
                    <p className="text-xs text-gray-500">{recData.reason}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {recData.books.map((book, idx) => {
                      const inLib = books.some(
                        (b) => b.title.toLowerCase() === book.title.toLowerCase()
                      );
                      return (
                        <div key={`${book.external_id || book.id}-${idx}`} className="relative">
                          <BookCard
                            book={book}
                            variant="compact"
                            onClick={() => setPreviewRecBook(book)}
                          />
                          <button
                            type="button"
                            disabled={inLib}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleQuickAddRec(book);
                            }}
                            className={`absolute top-2 left-2 px-2 py-1 rounded-full text-[11px] font-medium inline-flex items-center gap-1 shadow-sm ${
                              inLib
                                ? 'bg-green-100 text-green-700'
                                : 'bg-blue-500 hover:bg-blue-600 text-white'
                            }`}
                          >
                            {inLib ? <Check size={11} /> : <Plus size={11} />}
                            {inLib ? 'Saved' : 'Add'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <h3 className="text-lg font-semibold text-gray-800 mb-3">Top Rated in Library</h3>
                <div className="grid grid-cols-2 gap-3">
                  {[...books]
                    .sort((a, b) => b.rating - a.rating)
                    .slice(0, 4)
                    .map((book) => (
                      <BookCard
                        key={book.id}
                        book={book}
                        variant="compact"
                        onClick={() => openBookDetail(book.id)}
                      />
                    ))}
                </div>
              </div>
            </div>
          )
        );
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 max-w-md mx-auto">
      <HeaderNav activeTab={activeTab} />

      <main className="px-4 py-6 pb-20">{renderContent()}</main>

      <BottomNav activeTab={activeTab} setActiveTab={setActiveTab} />

      <BookPreviewModal
        book={previewRecBook}
        open={Boolean(previewRecBook)}
        onOpenChange={(open) => {
          if (!open) setPreviewRecBook(null);
        }}
        inLibrary={
          previewRecBook
            ? books.some((b) => b.title.toLowerCase() === previewRecBook.title.toLowerCase())
            : false
        }
        adding={addingRec}
        onAdd={(book, synopsis) => handleQuickAddRec(book, synopsis)}
      />
    </div>
  );
};

export default Index;
