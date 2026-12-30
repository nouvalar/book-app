import axios from 'axios';
import type {
  Book,
  BookPayload,
  DiscoverResponse,
  DiscoverDetailResponse,
  RecommendationsResponse,
} from '@/types/book';
import type { AuthResponse, AuthUser, LoginPayload, RegisterPayload } from '@/types/auth';

export const AUTH_TOKEN_KEY = 'booktracker_auth_token';

// Axios Client Configuration & Interceptors
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL || 'http://localhost:5001';
const API_TIMEOUT = parseInt(import.meta.env.VITE_API_TIMEOUT || '10000');
const IS_DEBUG = import.meta.env.VITE_ENABLE_DEBUG === 'true';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: false,
  timeout: API_TIMEOUT,
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    if (IS_DEBUG) {
      console.log('Making request to:', (config.baseURL || '') + (config.url || ''));
    }
    return config;
  },
  (error) => {
    console.error('Request error:', error);
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  (response) => {
    if (IS_DEBUG) {
      console.log('Response received:', response.status, response.statusText);
    }
    return response;
  },
  (error) => {
    if (error.response) {
      if (error.response.status === 401 && !error.config?.url?.includes('/api/auth/login')) {
        localStorage.removeItem(AUTH_TOKEN_KEY);
      }
      console.error('Response error:', {
        status: error.response.status,
        statusText: error.response.statusText,
        data: error.response.data,
      });
    } else if (error.request) {
      console.error('Request error - no response received:', error.request);
    } else {
      console.error('Error:', error.message);
    }
    return Promise.reject(error);
  }
);

// Books & Discover API (List, Retrieve by ID, Create, Update, Delete, Discover)
export const getBooks = async (params?: { q?: string; genre?: string }): Promise<Book[]> => {
  const response = await api.get<Book[]>('/api/books', { params });
  return response.data;
};

export const getBookById = async (bookId: number | string): Promise<Book> => {
  const response = await api.get<Book>(`/api/books/${bookId}`);
  return response.data;
};

export const createBook = async (payload: BookPayload): Promise<Book> => {
  const response = await api.post<Book>('/api/books', payload);
  return response.data;
};

export const updateBook = async (bookId: number, payload: Partial<BookPayload>): Promise<Book> => {
  const response = await api.put<Book>(`/api/books/${bookId}`, payload);
  return response.data;
};

export const deleteBook = async (bookId: number): Promise<Book> => {
  const response = await api.delete<Book>(`/api/books/${bookId}`);
  return response.data;
};

export const discoverBooks = async (
  q?: string,
  page = 1,
  limit = 20
): Promise<DiscoverResponse> => {
  const response = await api.get<DiscoverResponse>('/api/discover', {
    params: { q: q || undefined, page, limit },
  });
  return response.data;
};

export const getRecommendations = async (limit = 6): Promise<RecommendationsResponse> => {
  const response = await api.get<RecommendationsResponse>('/api/recommendations', {
    params: { limit },
  });
  return response.data;
};

export const getDiscoverDetail = async (workKey: string): Promise<DiscoverDetailResponse> => {
  const response = await api.get<DiscoverDetailResponse>('/api/discover/detail', {
    params: { key: workKey },
  });
  return response.data;
};

// Authentication API (Register, Login, Current User)
export const registerUser = async (payload: RegisterPayload): Promise<AuthResponse> => {
  const response = await api.post<AuthResponse>('/api/auth/register', payload);
  return response.data;
};

export const loginUser = async (payload: LoginPayload): Promise<AuthResponse> => {
  const response = await api.post<AuthResponse>('/api/auth/login', payload);
  return response.data;
};

export const getCurrentUser = async (): Promise<{ user: AuthUser }> => {
  const response = await api.get<{ user: AuthUser }>('/api/auth/me');
  return response.data;
};

export default api;