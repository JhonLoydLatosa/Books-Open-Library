-- Seed data. Safe to run more than once.

INSERT INTO users (id, full_name, email)
VALUES (1, 'Library Owner', 'reader@cahier.local')
ON CONFLICT (id) DO NOTHING;

SELECT setval(pg_get_serial_sequence('users', 'id'), (SELECT MAX(id) FROM users));

INSERT INTO user_settings (user_id) VALUES (1)
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO categories (name, description) VALUES
    ('Fiction',         'Novels and short stories'),
    ('Fantasy',         'Magic, myth and imagined worlds'),
    ('Science Fiction', 'Futures, space and technology imagined'),
    ('Mystery',         'Crimes, clues and detectives'),
    ('Romance',         'Love stories'),
    ('History',         'People and events of the past'),
    ('Self-Help',       'Personal growth and habits'),
    ('Technology',      'Computing, engineering and innovation')
ON CONFLICT (name) DO NOTHING;

-- Sample books are inserted only into an empty library.
INSERT INTO books (title, author, publication_year, category_id, reading_status, description)
SELECT s.title, s.author, s.year, c.id, s.status, s.description
FROM (VALUES
    ('Pride and Prejudice', 'Jane Austen', 1813, 'Romance', 'Completed',
        'Elizabeth Bennet and Mr. Darcy overcome first impressions.'),
    ('The Hobbit', 'J.R.R. Tolkien', 1937, 'Fantasy', 'Currently Reading',
        'Bilbo Baggins joins a company of dwarves to reclaim their mountain home.'),
    ('Dune', 'Frank Herbert', 1965, 'Science Fiction', 'Want to Read',
        'Politics, ecology and prophecy on the desert planet Arrakis.'),
    ('The Hound of the Baskervilles', 'Arthur Conan Doyle', 1902, 'Mystery', 'Want to Read',
        'Sherlock Holmes investigates a family curse on Dartmoor.')
) AS s(title, author, year, category, status, description)
JOIN categories c ON c.name = s.category
WHERE NOT EXISTS (SELECT 1 FROM books);
