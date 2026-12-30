import { useState } from 'react';
import { Star, BookOpen, Clock } from 'lucide-react';
import type { Book } from '@/types/book';

interface BookCardProps {
  book: Book;
  variant?: 'default' | 'compact' | 'library' | 'discover';
  onClick?: () => void;
}

const BookCover = ({
  cover,
  title,
  fallbackClass,
  iconClass,
  iconSize = 24,
}: {
  cover?: string;
  title: string;
  fallbackClass: string;
  iconClass: string;
  iconSize?: number;
}) => {
  const [imgError, setImgError] = useState(false);

  if (cover && !imgError) {
    return (
      <img
        src={cover}
        alt={title}
        onError={() => setImgError(true)}
        className="w-full h-full object-cover"
      />
    );
  }

  return (
    <div className={`w-full h-full flex items-center justify-center ${fallbackClass}`}>
      <BookOpen className={iconClass} size={iconSize} />
    </div>
  );
};

const BookCard = ({ book, variant = 'default', onClick }: BookCardProps) => {
  const clickableClass = onClick ? 'cursor-pointer' : '';

  if (variant === 'compact') {
    return (
      <div
        onClick={onClick}
        className={`bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden hover:shadow-md transition-all duration-200 hover:scale-105 ${clickableClass}`}
      >
        <div className="aspect-[3/4] relative overflow-hidden">
          <BookCover
            cover={book.cover}
            title={book.title}
            fallbackClass="bg-gradient-to-br from-blue-100 to-purple-100"
            iconClass="text-blue-500"
            iconSize={32}
          />
          <div className="absolute top-2 right-2 bg-white/90 rounded-full px-2 py-1">
            <span className="text-xs font-medium text-gray-700">{book.rating}★</span>
          </div>
        </div>
        <div className="p-3">
          <h3 className="font-semibold text-sm text-gray-800 mb-1 line-clamp-2">{book.title}</h3>
          <p className="text-xs text-gray-600">{book.author}</p>
        </div>
      </div>
    );
  }

  if (variant === 'library') {
    return (
      <div
        onClick={onClick}
        className={`bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden ${clickableClass}`}
      >
        <div className="aspect-[3/4] relative overflow-hidden">
          <BookCover
            cover={book.cover}
            title={book.title}
            fallbackClass="bg-gradient-to-br from-green-100 to-blue-100"
            iconClass="text-green-500"
            iconSize={28}
          />
          <div
            className={`absolute top-2 left-2 px-2 py-1 rounded-full text-xs font-medium ${
              book.status === 'read'
                ? 'bg-green-100 text-green-700'
                : book.status === 'reading'
                ? 'bg-blue-100 text-blue-700'
                : 'bg-gray-100 text-gray-700'
            }`}
          >
            {book.status === 'read' ? 'Read' : book.status === 'reading' ? 'Reading' : 'Want to Read'}
          </div>
        </div>
        <div className="p-3">
          <h3 className="font-semibold text-sm text-gray-800 mb-1 line-clamp-2">{book.title}</h3>
          <p className="text-xs text-gray-600 mb-2">{book.author}</p>
          <div className="flex items-center justify-between text-xs text-gray-500">
            <span>{book.pages} pages</span>
            <div className="flex items-center">
              <Star size={12} className="text-yellow-400 mr-1" />
              {book.rating}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (variant === 'discover') {
    return (
      <div
        onClick={onClick}
        className={`bg-white rounded-xl shadow-sm border border-gray-100 p-4 hover:shadow-md transition-all duration-200 ${clickableClass}`}
      >
        <div className="flex space-x-3">
          <div className="w-16 h-20 rounded-lg overflow-hidden flex-shrink-0">
            <BookCover
              cover={book.cover}
              title={book.title}
              fallbackClass="bg-gradient-to-br from-purple-100 to-pink-100"
              iconClass="text-purple-500"
              iconSize={24}
            />
          </div>
          <div className="flex-1 min-w-0 pr-24">
            <h3 className="font-semibold text-gray-800 mb-1 line-clamp-2">{book.title}</h3>
            <p className="text-sm text-gray-600 mb-2 truncate">{book.author}</p>
            <div className="flex items-center gap-3">
              <span className="text-xs bg-purple-100 text-purple-700 px-2 py-1 rounded-full">
                {book.genre}
              </span>
              <div className="flex items-center text-sm text-gray-500">
                <Star size={14} className="text-yellow-400 mr-1" />
                {book.rating}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-xl shadow-sm border border-gray-100 p-4 ${clickableClass}`}
    >
      <div className="flex space-x-4">
        <div className="w-20 h-28 rounded-lg overflow-hidden flex-shrink-0">
          <BookCover
            cover={book.cover}
            title={book.title}
            fallbackClass="bg-gradient-to-br from-blue-100 to-purple-100"
            iconClass="text-blue-500"
            iconSize={28}
          />
        </div>
        <div className="flex-1">
          <h3 className="font-semibold text-gray-800 mb-1">{book.title}</h3>
          <p className="text-sm text-gray-600 mb-2">{book.author}</p>
          <div className="flex items-center mb-2">
            <Star size={16} className="text-yellow-400 mr-1" />
            <span className="text-sm text-gray-700">{book.rating}</span>
          </div>
          <div className="flex items-center text-xs text-gray-500">
            <Clock size={12} className="mr-1" />
            {book.pages} pages
          </div>
        </div>
      </div>
    </div>
  );
};

export default BookCard;
