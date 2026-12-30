import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { useAuth } from './AuthContext';

export type NotificationCategory = 'saved' | 'reading' | 'recommendation' | 'activity';

export interface NotificationItem {
  id: string;
  category: NotificationCategory;
  title: string;
  description: string;
  createdAt: number;
  read: boolean;
}

interface NotificationContextValue {
  notifications: NotificationItem[];
  unreadCount: number;
  addNotification: (item: {
    category: NotificationCategory;
    title: string;
    description: string;
  }) => void;
  markAsRead: (id: string) => void;
  markAllRead: () => void;
  clearHistory: () => void;
}

const NotificationContext = createContext<NotificationContextValue | undefined>(undefined);

const storageKeyForUser = (userId: number) => `booktracker_notifications_u${userId}`;

export const NotificationProvider = ({ children }: { children: ReactNode }) => {
  const { user, isAuthenticated } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  useEffect(() => {
    if (!isAuthenticated || !user) {
      setNotifications([]);
      return;
    }

    try {
      const raw = localStorage.getItem(storageKeyForUser(user.id));
      if (raw) {
        setNotifications(JSON.parse(raw));
      } else {
        setNotifications([]);
      }
    } catch {
      setNotifications([]);
    }
  }, [isAuthenticated, user]);

  const persist = useCallback(
    (items: NotificationItem[]) => {
      if (user) {
        localStorage.setItem(storageKeyForUser(user.id), JSON.stringify(items.slice(0, 30)));
      }
    },
    [user]
  );

  const addNotification = useCallback(
    (item: { category: NotificationCategory; title: string; description: string }) => {
      if (!user) return;
      const entry: NotificationItem = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        category: item.category,
        title: item.title,
        description: item.description,
        createdAt: Date.now(),
        read: false,
      };
      setNotifications((prev) => {
        const next = [entry, ...prev].slice(0, 30);
        persist(next);
        return next;
      });
    },
    [user, persist]
  );

  const markAsRead = useCallback(
    (id: string) => {
      setNotifications((prev) => {
        const next = prev.map((n) => (n.id === id ? { ...n, read: true } : n));
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const markAllRead = useCallback(() => {
    setNotifications((prev) => {
      const next = prev.map((n) => ({ ...n, read: true }));
      persist(next);
      return next;
    });
  }, [persist]);

  const clearHistory = useCallback(() => {
    setNotifications([]);
    if (user) {
      localStorage.removeItem(storageKeyForUser(user.id));
    }
  }, [user]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        addNotification,
        markAsRead,
        markAllRead,
        clearHistory,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotifications must be used within NotificationProvider');
  }
  return ctx;
};
