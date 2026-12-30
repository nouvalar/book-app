from collections import Counter
from functools import wraps
import html
import json
import logging
import os
import re
import time
from urllib import parse as urllib_parse, request as urllib_request
from urllib.error import URLError
from dotenv import load_dotenv
from flask import Flask, request, jsonify, g
from flask_cors import CORS
from itsdangerous import URLSafeTimedSerializer, BadSignature, SignatureExpired
from sqlalchemy import or_
from werkzeug.security import generate_password_hash, check_password_hash
from models import Book, User, create_db_session_factory

load_dotenv()

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
)
logger = logging.getLogger(__name__)

app = Flask(__name__)

FLASK_HOST = os.getenv('FLASK_HOST', '0.0.0.0')
FLASK_PORT = int(os.getenv('FLASK_PORT', 5001))
FLASK_DEBUG = os.getenv('FLASK_DEBUG', 'False').lower() == 'true'
CORS_ORIGINS = os.getenv('CORS_ORIGINS', 'http://localhost:8080,http://localhost:5173').split(',')
DATABASE_URL = os.getenv('DATABASE_URL', 'sqlite:///books.db')
SECRET_KEY = os.getenv('SECRET_KEY', 'dev-secret-key-change-in-production')
TOKEN_MAX_AGE = 60 * 60 * 24 * 7  # 7 days

app.secret_key = SECRET_KEY
token_serializer = URLSafeTimedSerializer(SECRET_KEY)

CORS(
    app,
    origins=CORS_ORIGINS,
    methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization", "Access-Control-Allow-Credentials"],
    supports_credentials=True,
)

# Database Session Lifecycle
_db_engine = None
_SessionLocal = None


def configure_db(database_url):
    global _db_engine, _SessionLocal
    if _db_engine is not None:
        _db_engine.dispose()
    _db_engine, _SessionLocal = create_db_session_factory(database_url)


def get_db():
    if 'db' not in g:
        g.db = _SessionLocal()
    return g.db


@app.teardown_appcontext
def close_db(_exception=None):
    db = g.pop('db', None)
    if db is not None:
        db.close()


configure_db(DATABASE_URL)


# Health Check
@app.route('/api/test', methods=['GET'])
def test_cors():
    return jsonify({"message": "CORS is working!"})


# Authentication Helpers & API (Register, Login, Current User)
def _generate_token(user):
    return token_serializer.dumps({'user_id': user.id, 'role': user.role})


def _get_current_user():
    auth_header = request.headers.get('Authorization', '')
    if not auth_header.startswith('Bearer '):
        return None
    token = auth_header.split(' ', 1)[1].strip()
    if not token:
        return None
    try:
        payload = token_serializer.loads(token, max_age=TOKEN_MAX_AGE)
    except (BadSignature, SignatureExpired):
        return None
    db = get_db()
    return db.get(User, payload.get('user_id'))


def require_auth(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        user = _get_current_user()
        if not user:
            return jsonify({'error': 'Authentication required. Please sign in first.'}), 401
        g.current_user = user
        return fn(*args, **kwargs)
    return wrapper


@app.route('/api/auth/register', methods=['POST'])
def register():
    data = request.get_json(silent=True) or {}
    name = (data.get('name') or '').strip()
    email = (data.get('email') or '').strip().lower()
    password = data.get('password') or ''

    if not name or not email or not password:
        return jsonify({'error': 'Name, email, and password are required'}), 400
    if '@' not in email:
        return jsonify({'error': 'Please enter a valid email address'}), 400
    if len(password) < 6:
        return jsonify({'error': 'Password must be at least 6 characters'}), 400

    db = get_db()
    if db.query(User).filter(User.email == email).first():
        return jsonify({'error': 'Email is already registered'}), 409

    new_user = User(
        name=name,
        email=email,
        password_hash=generate_password_hash(password),
        role='user',
        created_at=int(time.time()),
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return jsonify({'token': _generate_token(new_user), 'user': new_user.to_public_dict()}), 201


@app.route('/api/auth/login', methods=['POST'])
def login():
    data = request.get_json(silent=True) or {}
    email = (data.get('email') or '').strip().lower()
    password = data.get('password') or ''

    if not email or not password:
        return jsonify({'error': 'Email and password are required'}), 400

    db = get_db()
    user = db.query(User).filter(User.email == email).first()
    if not user or not check_password_hash(user.password_hash, password):
        return jsonify({'error': 'Invalid email or password'}), 401

    return jsonify({'token': _generate_token(user), 'user': user.to_public_dict()})


@app.route('/api/auth/me', methods=['GET'])
@require_auth
def get_me():
    return jsonify({'user': g.current_user.to_public_dict()})


# Books Collection API (List with optional search/genre filter & Create)
@app.route('/api/books', methods=['GET'])
def get_books():
    query = request.args.get('q', '').strip()
    genre = request.args.get('genre', '').strip()

    db = get_db()
    current_user = _get_current_user()
    q = db.query(Book)
    if current_user:
        q = q.filter(Book.user_id == current_user.id)
    else:
        q = q.filter(Book.user_id.is_(None))

    if query:
        pattern = f'%{query}%'
        q = q.filter(or_(Book.title.ilike(pattern), Book.author.ilike(pattern)))
    if genre and genre.lower() != 'all':
        q = q.filter(Book.genre.ilike(genre))

    items = q.order_by(Book.id.asc()).all()
    return jsonify([b.to_dict() for b in items])


@app.route('/api/books', methods=['POST'])
@require_auth
def add_book():
    data = request.get_json(silent=True) or {}
    title = (data.get('title') or '').strip()
    author = (data.get('author') or '').strip()

    if not title or not author:
        return jsonify({'error': 'Title and author are required'}), 400

    db = get_db()
    book = Book(
        user_id=g.current_user.id,
        title=title,
        author=author,
        cover=(data.get('cover') or '').strip(),
        rating=float(data.get('rating') or 0),
        pages=int(data.get('pages') or 0),
        current_page=int(data.get('current_page') or 0),
        genre=(data.get('genre') or 'General').strip(),
        status=data.get('status') or 'want-to-read',
        description=(data.get('description') or '').strip(),
        updated_at=int(time.time()),
    )
    db.add(book)
    db.commit()
    db.refresh(book)
    return jsonify(book.to_dict()), 201


# Single Book API (Retrieve, Update, Delete by ID)
@app.route('/api/books/<int:book_id>', methods=['GET'])
def get_book_by_id(book_id):
    db = get_db()
    book = db.get(Book, book_id)
    if not book:
        return jsonify({'error': 'Book not found'}), 404
    current_user = _get_current_user()
    if book.user_id is not None and (not current_user or book.user_id != current_user.id):
        return jsonify({'error': 'You do not have permission to view this book'}), 403
    return jsonify(book.to_dict())


@app.route('/api/books/<int:book_id>', methods=['PUT'])
@require_auth
def update_book(book_id):
    data = request.get_json(silent=True) or {}
    db = get_db()
    book = db.get(Book, book_id)
    if not book:
        return jsonify({'error': 'Book not found'}), 404
    if book.user_id != g.current_user.id:
        return jsonify({'error': 'You do not have permission to modify this book'}), 403

    if 'title' in data:
        book.title = data['title']
    if 'author' in data:
        book.author = data['author']
    if 'cover' in data:
        book.cover = data['cover']
    if 'rating' in data:
        book.rating = float(data['rating'])
    if 'pages' in data:
        book.pages = int(data['pages'])
    if 'current_page' in data:
        max_pages = int(book.pages or 0)
        new_page = max(0, int(data['current_page'] or 0))
        book.current_page = min(new_page, max_pages) if max_pages > 0 else new_page
    if 'genre' in data:
        book.genre = data['genre']
    if 'status' in data:
        book.status = data['status']
    if book.status == 'read' and book.pages:
        book.current_page = book.pages
    if 'description' in data:
        book.description = data['description']
    book.updated_at = int(time.time())

    db.commit()
    db.refresh(book)
    return jsonify(book.to_dict())


@app.route('/api/books/<int:book_id>', methods=['DELETE'])
@require_auth
def delete_book(book_id):
    db = get_db()
    book = db.get(Book, book_id)
    if not book:
        return jsonify({'error': 'Book not found'}), 404
    if book.user_id != g.current_user.id:
        return jsonify({'error': 'You do not have permission to delete this book'}), 403

    deleted = book.to_dict()
    db.delete(book)
    db.commit()
    return jsonify(deleted)


# Discover & Recommendations API (Open Library Proxy with Caching & Local Fallback)
CACHE_TTL_SECONDS = 300
_OPENLIBRARY_CACHE = {}
_OPENLIBRARY_FIELDS = 'key,title,author_name,cover_i,ratings_average,number_of_pages_median,subject,first_sentence'


def _cache_get(cache_key):
    entry = _OPENLIBRARY_CACHE.get(cache_key)
    if entry and (time.time() - entry['ts']) < CACHE_TTL_SECONDS:
        return entry['value']
    return None


def _cache_set(cache_key, value):
    _OPENLIBRARY_CACHE[cache_key] = {'ts': time.time(), 'value': value}


def _clean_synopsis(text):
    if not text:
        return ''
    cleaned = html.unescape(text)
    cleaned = re.sub(r'<br\s*/?>', '\n', cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r'</p\s*>', '\n\n', cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r'<[^>]+>', '', cleaned)
    cleaned = re.sub(r'\[([^\]]+)\]\([^)]+\)', r'\1', cleaned)
    cleaned = re.sub(r'\n{3,}', '\n\n', cleaned)
    return cleaned.strip()


def _extract_text(value):
    if isinstance(value, str):
        return _clean_synopsis(value)
    if isinstance(value, dict):
        return _clean_synopsis(str(value.get('value') or ''))
    if isinstance(value, list) and value:
        return _extract_text(value[0])
    return ''


def _fetch_openlibrary(query, page=1, limit=20):
    cache_key = ('search', query.lower(), page, limit)
    cached = _cache_get(cache_key)
    if cached is not None:
        return cached

    params = urllib_parse.urlencode({
        'q': query,
        'page': page,
        'limit': limit,
        'fields': _OPENLIBRARY_FIELDS,
    })
    url = f'https://openlibrary.org/search.json?{params}'
    req = urllib_request.Request(url, headers={'User-Agent': 'BookTrackerApp/1.0'})
    with urllib_request.urlopen(req, timeout=6) as resp:
        payload = json.loads(resp.read().decode('utf-8'))

    total = int(payload.get('numFound') or 0)
    offset = (page - 1) * limit
    normalized = []
    for idx, doc in enumerate(payload.get('docs', []), start=offset + 1):
        cover_id = doc.get('cover_i')
        authors = doc.get('author_name') or ['Unknown Author']
        subjects = doc.get('subject') or ['General']
        normalized.append({
            'id': idx,
            'external_id': doc.get('key', f'ol-{idx}'),
            'title': doc.get('title', 'Untitled'),
            'author': authors[0],
            'cover': f'https://covers.openlibrary.org/b/id/{cover_id}-M.jpg' if cover_id else '',
            'rating': round(float(doc.get('ratings_average') or 4.0), 1),
            'pages': int(doc.get('number_of_pages_median') or 250),
            'genre': str(subjects[0])[:24],
            'status': 'want-to-read',
            'description': _extract_text(doc.get('first_sentence')),
        })
    result = (normalized, total)
    _cache_set(cache_key, result)
    return result


@app.route('/api/discover/detail', methods=['GET'])
def discover_book_detail():
    work_key = request.args.get('key', '').strip()
    if not work_key or not work_key.startswith('/works/'):
        return jsonify({'description': ''})

    cache_key = ('work', work_key)
    cached = _cache_get(cache_key)
    if cached is not None:
        return jsonify(cached)

    url = f'https://openlibrary.org{work_key}.json'
    try:
        req = urllib_request.Request(url, headers={'User-Agent': 'BookTrackerApp/1.0'})
        with urllib_request.urlopen(req, timeout=6) as resp:
            payload = json.loads(resp.read().decode('utf-8'))
        result = {
            'description': _extract_text(payload.get('description')),
            'subjects': (payload.get('subjects') or [])[:5],
        }
        _cache_set(cache_key, result)
        return jsonify(result)
    except (URLError, TimeoutError, ValueError, KeyError) as exc:
        logger.warning("Open Library work detail failed (%s)", exc)
        return jsonify({'description': '', 'subjects': []})


@app.route('/api/discover', methods=['GET'])
def discover_books():
    query = request.args.get('q', '').strip() or 'popular fiction'
    page = max(int(request.args.get('page', 1)), 1)
    limit = min(max(int(request.args.get('limit', 20)), 1), 40)

    try:
        normalized, total = _fetch_openlibrary(query, page=page, limit=limit)
        has_more = (page * limit) < total
        return jsonify({
            'source': 'openlibrary',
            'page': page,
            'limit': limit,
            'total': total,
            'has_more': has_more,
            'books': normalized,
        })
    except (URLError, TimeoutError, ValueError, KeyError) as exc:
        logger.warning("Open Library fetch failed (%s); falling back to local database", exc)
        db = get_db()
        all_books = [b.to_dict() for b in db.query(Book).all()]
        q_lower = query.lower()
        fallback = [
            b for b in all_books
            if q_lower in b.get('title', '').lower()
            or q_lower in b.get('author', '').lower()
            or q_lower in b.get('genre', '').lower()
        ] or all_books
        start = (page - 1) * limit
        paged = fallback[start:start + limit]
        return jsonify({
            'source': 'local-fallback',
            'page': page,
            'limit': limit,
            'total': len(fallback),
            'has_more': (start + limit) < len(fallback),
            'books': paged,
        })


@app.route('/api/recommendations', methods=['GET'])
def get_recommendations():
    limit = min(max(int(request.args.get('limit', 6)), 1), 20)
    db = get_db()
    current_user = _get_current_user()
    if current_user:
        user_books = db.query(Book).filter(Book.user_id == current_user.id).all()
    else:
        user_books = db.query(Book).filter(Book.user_id.is_(None)).all()
    all_books = [b.to_dict() for b in user_books]
    history = [b for b in all_books if b.get('status') in ('read', 'reading')] or all_books

    sorted_history = sorted(
        history,
        key=lambda b: (b.get('updated_at', 0), b.get('id', 0)),
        reverse=True,
    )

    status_weights = {'reading': 2.0, 'read': 1.0, 'want-to-read': 0.5}
    recency_bonuses = (1.5, 1.0, 0.5)

    genre_scores = Counter()
    author_scores = Counter()

    for idx, b in enumerate(sorted_history):
        weight = status_weights.get(b.get('status'), 1.0)
        recency = recency_bonuses[idx] if idx < len(recency_bonuses) else 0.0
        score = weight + recency

        genre = (b.get('genre') or '').strip()
        author = (b.get('author') or '').strip()
        if genre:
            genre_scores[genre] += score
        if author:
            author_scores[author] += score

    top_genre = genre_scores.most_common(1)[0][0] if genre_scores else 'Fiction'
    top_author = author_scores.most_common(1)[0][0] if author_scores else ''
    existing_titles = {b.get('title', '').strip().lower() for b in all_books}

    search_query = f'{top_genre} {top_author}'.strip() if top_author else top_genre
    reason = (
        f'Based on your recent reading in {top_genre} & author {top_author}'
        if top_author
        else f'Based on your recent reading in {top_genre}'
    )

    try:
        fetched, _ = _fetch_openlibrary(search_query, page=1, limit=limit + len(existing_titles))
        recommended = [
            b for b in fetched
            if b.get('title', '').strip().lower() not in existing_titles
        ][:limit]

        if not recommended and top_genre:
            fetched_genre, _ = _fetch_openlibrary(top_genre, page=1, limit=limit + 5)
            recommended = [
                b for b in fetched_genre
                if b.get('title', '').strip().lower() not in existing_titles
            ][:limit]

        return jsonify({
            'source': 'openlibrary',
            'reason': reason,
            'based_on': {'genre': top_genre, 'author': top_author},
            'books': recommended,
        })
    except (URLError, TimeoutError, ValueError, KeyError) as exc:
        logger.warning("Recommendations fetch failed (%s); falling back to local database", exc)
        fallback = [
            b for b in all_books
            if b.get('genre') == top_genre or (top_author and b.get('author') == top_author)
        ] or all_books
        return jsonify({
            'source': 'local-fallback',
            'reason': reason,
            'based_on': {'genre': top_genre, 'author': top_author},
            'books': fallback[:limit],
        })


if __name__ == '__main__':
    logger.info("Starting Flask server on http://%s:%s", FLASK_HOST, FLASK_PORT)
    logger.info("Database URL configured: %s", DATABASE_URL.split('@')[-1])
    logger.info("Allowed CORS origins: %s", CORS_ORIGINS)
    app.run(debug=FLASK_DEBUG, port=FLASK_PORT, host=FLASK_HOST)
