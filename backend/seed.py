import json
import os
import time
from dotenv import load_dotenv
from werkzeug.security import generate_password_hash
from models import Book, User, create_db_session_factory

load_dotenv()

DATABASE_URL = os.getenv('DATABASE_URL', 'postgresql://postgres:postgres@localhost:5432/book_tracker')
DATA_FILE = os.getenv('DATA_FILE', 'books.json')

SEED_USERS = [
    {
        'name': 'Demo Reader',
        'email': 'demo@booktracker.app',
        'password': 'demo1234',
        'role': 'user',
    },
    {
        'name': 'Nouval Reader',
        'email': 'nouval@booktracker.app',
        'password': 'password123',
        'role': 'user',
    },
]


def run_seed(database_url=DATABASE_URL, books_json_path=DATA_FILE):
    engine, SessionLocal = create_db_session_factory(database_url)
    db = SessionLocal()
    users_added = 0
    books_added = 0

    try:
        # Seed demo users (idempotent)
        for item in SEED_USERS:
            exists = db.query(User).filter(User.email == item['email'].lower()).first()
            if exists:
                continue
            db.add(
                User(
                    name=item['name'],
                    email=item['email'].lower(),
                    password_hash=generate_password_hash(item['password']),
                    role=item['role'],
                    created_at=int(time.time()),
                )
            )
            users_added += 1

        db.flush()

        # Seed initial books from books.json for public catalog (user_id=None) and demo user
        if os.path.exists(books_json_path):
            with open(books_json_path, 'r', encoding='utf-8') as f:
                raw_books = json.load(f).get('books', [])

            demo_user = db.query(User).filter(User.email == 'demo@booktracker.app').first()
            target_owner_ids = [None] + ([demo_user.id] if demo_user else [])

            for owner_id in target_owner_ids:
                existing_count = (
                    db.query(Book).filter(Book.user_id.is_(None)).count()
                    if owner_id is None
                    else db.query(Book).filter(Book.user_id == owner_id).count()
                )
                if existing_count > 0:
                    continue
                for item in raw_books:
                    db.add(
                        Book(
                            user_id=owner_id,
                            title=item.get('title', 'Untitled'),
                            author=item.get('author', 'Unknown Author'),
                            cover=item.get('cover', ''),
                            rating=float(item.get('rating') or 0),
                            pages=int(item.get('pages') or 0),
                            current_page=int(item.get('current_page') or 0),
                            genre=item.get('genre', 'General'),
                            status=item.get('status', 'want-to-read'),
                            description=item.get('description', ''),
                            updated_at=int(item.get('updated_at') or time.time()),
                        )
                    )
                    books_added += 1

        db.commit()
        return users_added, books_added
    finally:
        db.close()
        engine.dispose()


if __name__ == '__main__':
    u_count, b_count = run_seed()
    print(f"Database seeded successfully ({DATABASE_URL})")
    print(f"  - Users added: {u_count}")
    print(f"  - Books added: {b_count}")
    print("Demo credentials:")
    for item in SEED_USERS:
        print(f"  - {item['email']} / {item['password']}")
