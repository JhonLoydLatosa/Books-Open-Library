-- Seed data. Safe to run more than once.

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

