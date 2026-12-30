import time
from sqlalchemy import Column, Float, ForeignKey, Integer, String, Text, create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

Base = declarative_base()


class User(Base):
    __tablename__ = 'users'

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(120), nullable=False)
    email = Column(String(255), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(32), nullable=False, default='user')
    created_at = Column(Integer, nullable=False, default=lambda: int(time.time()))

    def to_public_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'email': self.email,
            'role': self.role,
        }


class Book(Base):
    __tablename__ = 'books'

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey('users.id', ondelete='CASCADE'), nullable=True, index=True)
    title = Column(String(255), nullable=False)
    author = Column(String(255), nullable=False)
    cover = Column(Text, nullable=False, default='')
    rating = Column(Float, nullable=False, default=0.0)
    pages = Column(Integer, nullable=False, default=0)
    current_page = Column(Integer, nullable=False, default=0)
    genre = Column(String(100), nullable=False, default='General')
    status = Column(String(32), nullable=False, default='want-to-read')
    description = Column(Text, nullable=False, default='')
    updated_at = Column(Integer, nullable=False, default=lambda: int(time.time()))

    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'title': self.title,
            'author': self.author,
            'cover': self.cover or '',
            'rating': float(self.rating or 0),
            'pages': int(self.pages or 0),
            'current_page': int(self.current_page or 0),
            'genre': self.genre or 'General',
            'status': self.status or 'want-to-read',
            'description': self.description or '',
            'updated_at': int(self.updated_at or 0),
        }


def _normalize_database_url(database_url):
    if database_url.startswith('postgres://'):
        return database_url.replace('postgres://', 'postgresql+psycopg2://', 1)
    if database_url.startswith('postgresql://'):
        return database_url.replace('postgresql://', 'postgresql+psycopg2://', 1)
    if database_url.startswith('postgresql+psycopg://'):
        try:
            import psycopg  # noqa: F401
        except ImportError:
            return database_url.replace('postgresql+psycopg://', 'postgresql+psycopg2://', 1)
    return database_url


def create_db_session_factory(database_url):
    normalized_url = _normalize_database_url(database_url)
    connect_args = {'check_same_thread': False} if normalized_url.startswith('sqlite') else {}
    engine = create_engine(normalized_url, connect_args=connect_args, future=True)
    Base.metadata.create_all(bind=engine)
    return engine, sessionmaker(autocommit=False, autoflush=False, bind=engine)
