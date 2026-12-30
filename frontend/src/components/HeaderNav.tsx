import { Bell, BookOpen, Bookmark, BookMarked, CheckCheck, LogIn, Trash2, Clock } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/context/AuthContext';
import { useNotifications, NotificationCategory } from '@/context/NotificationContext';
import { getBooks, getRecommendations } from '@/services/api';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

interface HeaderNavProps {
  activeTab: string;
}

const formatRelativeTime = (timestamp: number) => {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
};

const CategoryIcon = ({ category }: { category: NotificationCategory }) => {
  switch (category) {
    case 'saved':
      return <Bookmark size={14} />;
    case 'recommendation':
      return <BookMarked size={14} />;
    default:
      return <BookOpen size={14} />;
  }
};

const HeaderNav = ({ activeTab }: HeaderNavProps) => {
  const { isAuthenticated } = useAuth();
  const { notifications, unreadCount, markAsRead, markAllRead, clearHistory } = useNotifications();
  const navigate = useNavigate();
  const location = useLocation();

  const { data: books = [] } = useQuery({
    queryKey: ['books'],
    queryFn: () => getBooks(),
    enabled: isAuthenticated,
    staleTime: 60 * 1000,
  });

  const { data: recData } = useQuery({
    queryKey: ['recommendations', books.length],
    queryFn: () => getRecommendations(4),
    enabled: isAuthenticated && books.length > 0,
    staleTime: 5 * 60 * 1000,
  });

  const readingBooks = books.filter((b) => b.status === 'reading');
  const savedBooks = books.filter((b) => b.status === 'want-to-read');

  const getTitle = () => {
    switch (activeTab) {
      case 'library':
        return 'My Library';
      case 'discover':
        return 'Discover';
      case 'reading':
        return 'Reading';
      case 'profile':
        return 'Profile';
      default:
        return 'BookTracker';
    }
  };

  return (
    <header className="bg-white shadow-sm border-b border-gray-100 px-4 py-4 sticky top-0 z-20">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-800">{getTitle()}</h1>
        <div className="flex items-center space-x-2">
          {isAuthenticated ? (
            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  aria-label="Notifications"
                  title="Notifications"
                  className="p-2 text-gray-600 hover:text-blue-600 hover:bg-gray-100 rounded-full transition-colors relative"
                >
                  <Bell size={20} />
                  {unreadCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-red-500 rounded-full ring-2 ring-white" />
                  )}
                </button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-80 p-0">
                <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
                  <span className="font-semibold text-sm text-gray-800">
                    Notifications {unreadCount > 0 && `(${unreadCount})`}
                  </span>
                  <div className="flex items-center gap-2">
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="text-xs text-blue-600 hover:underline flex items-center gap-1"
                      >
                        <CheckCheck size={13} />
                        Read all
                      </button>
                    )}
                    {notifications.length > 0 && (
                      <button
                        type="button"
                        onClick={clearHistory}
                        title="Clear activity history"
                        className="text-xs text-gray-400 hover:text-red-500 transition-colors"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>

                <div className="max-h-80 overflow-y-auto divide-y divide-gray-100">
                  {/* Smart Reminders */}
                  <div className="px-4 py-2 bg-gray-50/80 text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                    Reminders
                  </div>

                  {readingBooks.length > 0 && (
                    <button
                      type="button"
                      onClick={() => navigate(`/books/${readingBooks[0].id}`)}
                      className="w-full text-left px-4 py-3 hover:bg-gray-50 transition-colors flex gap-3"
                    >
                      <div className="mt-0.5 p-1.5 rounded-full bg-orange-100 text-orange-600 h-fit">
                        <BookOpen size={14} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-800 truncate">
                          Continue Reading
                        </p>
                        <p className="text-xs text-gray-600 mt-0.5">
                          {readingBooks[0].title} — Page {readingBooks[0].current_page ?? 0} of{' '}
                          {readingBooks[0].pages || '?'}
                        </p>
                      </div>
                    </button>
                  )}

                  {savedBooks.length > 0 && (
                    <button
                      type="button"
                      onClick={() => navigate('/?tab=library&view=my-books&status=want-to-read')}
                      className="w-full text-left px-4 py-3 hover:bg-gray-50 transition-colors flex gap-3"
                    >
                      <div className="mt-0.5 p-1.5 rounded-full bg-blue-100 text-blue-600 h-fit">
                        <Bookmark size={14} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-800">Saved Books Reminder</p>
                        <p className="text-xs text-gray-600 mt-0.5">
                          You have {savedBooks.length} saved book{savedBooks.length > 1 ? 's' : ''}{' '}
                          waiting to be read.
                        </p>
                      </div>
                    </button>
                  )}

                  {recData && recData.books.length > 0 && (
                    <button
                      type="button"
                      onClick={() => navigate('/?tab=discover')}
                      className="w-full text-left px-4 py-3 hover:bg-gray-50 transition-colors flex gap-3"
                    >
                      <div className="mt-0.5 p-1.5 rounded-full bg-purple-100 text-purple-600 h-fit">
                        <BookMarked size={14} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-800">New Recommendations</p>
                        <p className="text-xs text-gray-600 mt-0.5">{recData.reason}</p>
                      </div>
                    </button>
                  )}

                  {/* Activity History Log */}
                  <div className="px-4 py-2 bg-gray-50/80 text-[11px] font-semibold uppercase tracking-wide text-gray-500 flex items-center gap-1">
                    <Clock size={11} />
                    Activity Log
                  </div>

                  {notifications.length === 0 ? (
                    <p className="px-4 py-4 text-xs text-gray-400 text-center">
                      No activity yet. Save a book or update reading progress to see your log here.
                    </p>
                  ) : (
                    notifications.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => markAsRead(item.id)}
                        className={`w-full text-left px-4 py-3 hover:bg-gray-50 transition-colors flex gap-3 ${
                          item.read ? 'opacity-70' : 'bg-blue-50/40'
                        }`}
                      >
                        <div className="mt-0.5 p-1.5 rounded-full bg-blue-100 text-blue-600 h-fit">
                          <CategoryIcon category={item.category} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-medium text-gray-800 truncate">
                              {item.title}
                            </p>
                            {!item.read && (
                              <span className="w-2 h-2 bg-blue-500 rounded-full flex-shrink-0" />
                            )}
                          </div>
                          <p className="text-xs text-gray-600 mt-0.5">{item.description}</p>
                          <p className="text-[11px] text-gray-400 mt-1">
                            {formatRelativeTime(item.createdAt)}
                          </p>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </PopoverContent>
            </Popover>
          ) : (
            <button
              type="button"
              onClick={() =>
                navigate('/login', { state: { from: `${location.pathname}${location.search}` } })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-blue-500 hover:bg-blue-600 text-white text-xs font-medium transition-colors"
            >
              <LogIn size={14} />
              Sign In
            </button>
          )}
        </div>
      </div>
    </header>
  );
};

export default HeaderNav;
