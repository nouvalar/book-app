export type BookStatus = 'read' | 'reading' | 'want-to-read';

export interface Book {
  id: number;
  title: string;
  author: string;
  cover: string;
  rating: number;
  pages: number;
  current_page?: number;
  genre: string;
  status: BookStatus;
  description?: string;
}

export interface BookPayload {
  title: string;
  author: string;
  cover?: string;
  rating?: number;
  pages?: number;
  current_page?: number;
  genre?: string;
  status?: BookStatus;
  description?: string;
}

export interface DiscoverBook extends Book {
  external_id?: string;
}

export interface DiscoverResponse {
  source: 'openlibrary' | 'local-fallback';
  page: number;
  limit: number;
  total: number;
  has_more: boolean;
  books: DiscoverBook[];
}

export interface DiscoverDetailResponse {
  description: string;
  subjects?: string[];
}

export interface RecommendationsResponse {
  source: 'openlibrary' | 'local-fallback';
  reason: string;
  based_on: {
    genre: string;
    author: string;
  };
  books: DiscoverBook[];
}
