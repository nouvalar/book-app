import json
import os
import tempfile
import unittest
from unittest.mock import MagicMock, patch
from urllib.error import URLError

import app as book_app
from models import Book


class BookApiTestCase(unittest.TestCase):
    def setUp(self):
        self.temp_db = tempfile.NamedTemporaryFile(suffix='.db', delete=False)
        self.temp_db.close()

        book_app.configure_db(f'sqlite:///{self.temp_db.name}')
        book_app._OPENLIBRARY_CACHE.clear()

        db = book_app._SessionLocal()
        db.add_all([
            Book(
                title='The Great Gatsby',
                author='F. Scott Fitzgerald',
                cover='',
                rating=4.2,
                pages=180,
                genre='Classic',
                status='read',
            ),
            Book(
                title='Dune',
                author='Frank Herbert',
                cover='',
                rating=4.3,
                pages=688,
                genre='Sci-Fi',
                status='reading',
            ),
        ])
        db.commit()
        db.close()

        book_app.app.config['TESTING'] = True
        self.client = book_app.app.test_client()

    def tearDown(self):
        if book_app._db_engine is not None:
            book_app._db_engine.dispose()
        if os.path.exists(self.temp_db.name):
            os.remove(self.temp_db.name)

    def _auth_headers(self, email='test@example.com', name='Test User'):
        res = self.client.post(
            '/api/auth/register',
            json={'name': name, 'email': email, 'password': 'password123'},
        )
        token = res.get_json()['token']
        return {'Authorization': f'Bearer {token}'}

    def test_health_and_list_books(self):
        health_res = self.client.get('/api/test')
        self.assertEqual(health_res.status_code, 200)

        list_res = self.client.get('/api/books')
        self.assertEqual(list_res.status_code, 200)
        self.assertEqual(len(list_res.get_json()), 2)

    def test_search_and_genre_filter(self):
        search_res = self.client.get('/api/books?q=dune')
        self.assertEqual(search_res.status_code, 200)
        self.assertEqual(len(search_res.get_json()), 1)
        self.assertEqual(search_res.get_json()[0]['title'], 'Dune')

        genre_res = self.client.get('/api/books?genre=Classic')
        self.assertEqual(genre_res.status_code, 200)
        self.assertEqual(len(genre_res.get_json()), 1)
        self.assertEqual(genre_res.get_json()[0]['id'], 1)

    def test_get_book_by_id(self):
        ok_res = self.client.get('/api/books/1')
        self.assertEqual(ok_res.status_code, 200)
        self.assertEqual(ok_res.get_json()['title'], 'The Great Gatsby')

        missing_res = self.client.get('/api/books/999')
        self.assertEqual(missing_res.status_code, 404)

    def test_auth_register_login_and_me(self):
        reg_res = self.client.post(
            '/api/auth/register',
            json={'name': 'Alice', 'email': 'alice@example.com', 'password': 'secret123'},
        )
        self.assertEqual(reg_res.status_code, 201)
        body = reg_res.get_json()
        self.assertEqual(body['user']['role'], 'user')
        token = body['token']

        me_res = self.client.get('/api/auth/me', headers={'Authorization': f'Bearer {token}'})
        self.assertEqual(me_res.status_code, 200)
        self.assertEqual(me_res.get_json()['user']['email'], 'alice@example.com')

        login_res = self.client.post(
            '/api/auth/login',
            json={'email': 'alice@example.com', 'password': 'secret123'},
        )
        self.assertEqual(login_res.status_code, 200)

        bad_login = self.client.post(
            '/api/auth/login',
            json={'email': 'alice@example.com', 'password': 'wrong'},
        )
        self.assertEqual(bad_login.status_code, 401)

    def test_create_update_delete_book(self):
        unauth_res = self.client.post('/api/books', json={'title': 'Test', 'author': 'Anon'})
        self.assertEqual(unauth_res.status_code, 401)

        headers = self._auth_headers()

        invalid_res = self.client.post('/api/books', json={'title': ''}, headers=headers)
        self.assertEqual(invalid_res.status_code, 400)

        create_res = self.client.post(
            '/api/books',
            json={
                'title': 'Atomic Habits',
                'author': 'James Clear',
                'genre': 'Self-Help',
                'pages': 320,
                'rating': 4.8,
            },
            headers=headers,
        )
        self.assertEqual(create_res.status_code, 201)
        created = create_res.get_json()
        self.assertEqual(created['id'], 3)

        update_res = self.client.put(
            f"/api/books/{created['id']}",
            json={'status': 'reading', 'current_page': 100},
            headers=headers,
        )
        self.assertEqual(update_res.status_code, 200)
        self.assertEqual(update_res.get_json()['status'], 'reading')
        self.assertEqual(update_res.get_json()['current_page'], 100)

        delete_res = self.client.delete(f"/api/books/{created['id']}", headers=headers)
        self.assertEqual(delete_res.status_code, 200)
        self.assertEqual(self.client.get(f"/api/books/{created['id']}", headers=headers).status_code, 404)

    def test_per_user_book_isolation(self):
        user_a_headers = self._auth_headers(email='usera@example.com', name='User A')
        user_b_headers = self._auth_headers(email='userb@example.com', name='User B')

        create_res = self.client.post(
            '/api/books',
            json={'title': 'User A Private Book', 'author': 'Author A'},
            headers=user_a_headers,
        )
        self.assertEqual(create_res.status_code, 201)
        book_id = create_res.get_json()['id']

        # User A sees their book; User B has an empty personal library
        self.assertEqual(len(self.client.get('/api/books', headers=user_a_headers).get_json()), 1)
        self.assertEqual(len(self.client.get('/api/books', headers=user_b_headers).get_json()), 0)

        # User B cannot view, update, or delete User A's book
        self.assertEqual(self.client.get(f'/api/books/{book_id}', headers=user_b_headers).status_code, 403)
        self.assertEqual(
            self.client.put(f'/api/books/{book_id}', json={'status': 'read'}, headers=user_b_headers).status_code,
            403,
        )
        self.assertEqual(self.client.delete(f'/api/books/{book_id}', headers=user_b_headers).status_code, 403)

    def test_discover_books_openlibrary_and_fallback(self):
        fake_payload = {
            'numFound': 45,
            'docs': [
                {
                    'key': '/works/OL1W',
                    'title': 'Clean Code',
                    'author_name': ['Robert C. Martin'],
                    'cover_i': 12345,
                    'ratings_average': 4.6,
                    'number_of_pages_median': 464,
                    'subject': ['Programming'],
                }
            ]
        }
        mock_resp = MagicMock()
        mock_resp.read.return_value = json.dumps(fake_payload).encode('utf-8')
        mock_resp.__enter__.return_value = mock_resp

        with patch.object(book_app.urllib_request, 'urlopen', return_value=mock_resp):
            res = self.client.get('/api/discover?q=clean+code&page=1&limit=20')
            self.assertEqual(res.status_code, 200)
            body = res.get_json()
            self.assertEqual(body['source'], 'openlibrary')
            self.assertTrue(body['has_more'])
            self.assertEqual(body['total'], 45)
            self.assertEqual(body['books'][0]['title'], 'Clean Code')

        with patch.object(book_app.urllib_request, 'urlopen', side_effect=URLError('offline')):
            fallback_res = self.client.get('/api/discover?q=dune')
            self.assertEqual(fallback_res.status_code, 200)
            body = fallback_res.get_json()
            self.assertEqual(body['source'], 'local-fallback')
            self.assertEqual(body['books'][0]['title'], 'Dune')

    def test_recommendations_endpoint(self):
        fake_payload = {
            'numFound': 2,
            'docs': [
                {
                    'key': '/works/OL2W',
                    'title': 'Tender Is the Night',
                    'author_name': ['F. Scott Fitzgerald'],
                    'cover_i': 54321,
                    'ratings_average': 4.3,
                    'number_of_pages_median': 320,
                    'subject': ['Classic'],
                }
            ]
        }
        mock_resp = MagicMock()
        mock_resp.read.return_value = json.dumps(fake_payload).encode('utf-8')
        mock_resp.__enter__.return_value = mock_resp

        with patch.object(book_app.urllib_request, 'urlopen', return_value=mock_resp):
            res = self.client.get('/api/recommendations?limit=5')
            self.assertEqual(res.status_code, 200)
            body = res.get_json()
            self.assertEqual(body['source'], 'openlibrary')
            self.assertIn('Sci-Fi', body['reason'])
            self.assertEqual(body['based_on']['genre'], 'Sci-Fi')
            self.assertEqual(body['books'][0]['title'], 'Tender Is the Night')

    def test_discover_detail_synopsis(self):
        fake_work = {
            'description': {'value': '<p>A gripping story about <i>clean architecture</i>.</p>'},
            'subjects': ['Software', 'Engineering'],
        }
        mock_resp = MagicMock()
        mock_resp.read.return_value = json.dumps(fake_work).encode('utf-8')
        mock_resp.__enter__.return_value = mock_resp

        with patch.object(book_app.urllib_request, 'urlopen', return_value=mock_resp):
            res = self.client.get('/api/discover/detail?key=/works/OL1W')
            self.assertEqual(res.status_code, 200)
            body = res.get_json()
            self.assertEqual(body['description'], 'A gripping story about clean architecture.')


if __name__ == '__main__':
    unittest.main()
