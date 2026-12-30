import { useState } from 'react';
import { BookOpen, Play } from 'lucide-react';

interface BookProgress {
  id: number;
  title: string;
  author: string;
  cover?: string;
  currentPage: number;
  totalPages: number;
  lastRead: string;
}

interface ProgressCardProps {
  book: BookProgress;
  onClick?: () => void;
}

const ProgressCard = ({ book, onClick }: ProgressCardProps) => {
  const [imgError, setImgError] = useState(false);
  const progress =
    book.totalPages > 0 ? Math.min(100, (book.currentPage / book.totalPages) * 100) : 0;

  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-xl shadow-sm border border-gray-100 p-4 hover:shadow-md transition-all duration-200 ${
        onClick ? 'cursor-pointer' : ''
      }`}
    >
      <div className="flex items-center space-x-4">
        <div className="w-16 h-20 bg-gradient-to-br from-orange-100 to-red-100 rounded-lg overflow-hidden flex items-center justify-center flex-shrink-0">
          {book.cover && !imgError ? (
            <img
              src={book.cover}
              alt={book.title}
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <BookOpen className="text-orange-500" size={24} />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-gray-800 mb-1 line-clamp-1">{book.title}</h3>
          <p className="text-sm text-gray-600 mb-2 truncate">{book.author}</p>

          <div className="space-y-2">
            <div className="flex justify-between text-xs text-gray-500">
              <span>
                {book.totalPages > 0
                  ? `Page ${book.currentPage} of ${book.totalPages}`
                  : 'In progress'}
              </span>
              <span>{Math.round(progress)}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-gradient-to-r from-orange-400 to-red-400 h-2 rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="text-xs text-gray-500">Status: {book.lastRead}</p>
          </div>
        </div>

        <button
          type="button"
          aria-label={`Open ${book.title}`}
          className="bg-blue-500 text-white p-3 rounded-full hover:bg-blue-600 transition-colors"
        >
          <Play size={16} />
        </button>
      </div>
    </div>
  );
};

export default ProgressCard;
