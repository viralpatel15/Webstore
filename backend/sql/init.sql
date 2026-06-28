-- Jacuzzi Store - MySQL 8 Init Script
-- Tables are auto-created by SQLAlchemy on startup.
-- This script seeds essential data.

USE jacuzzi_db;

-- Default admin user (password: Admin@1234)
INSERT IGNORE INTO users (full_name, email, hashed_password, role, is_active, is_verified, created_at, updated_at)
VALUES (
    'Super Admin',
    'admin@jacuzzi.com',
    '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TiGTXU5GJN7HvSUBF5E9X7yX2K4e',
    'admin',
    1,
    1,
    NOW(),
    NOW()
);

-- Default categories
INSERT IGNORE INTO categories (name, slug, is_active, sort_order, created_at) VALUES
('Jacuzzi', 'jacuzzi', 1, 1, NOW()),
('Bath Tub', 'bath-tub', 1, 2, NOW()),
('Wash Basin', 'wash-basin', 1, 3, NOW()),
('Toilet', 'toilet', 1, 4, NOW()),
('Shower', 'shower', 1, 5, NOW()),
('Faucet', 'faucet', 1, 6, NOW()),
('Mirror', 'mirror', 1, 7, NOW()),
('Accessories', 'accessories', 1, 8, NOW());

-- Default brands
INSERT IGNORE INTO brands (name, slug, is_active, created_at) VALUES
('Kohler', 'kohler', 1, NOW()),
('Grohe', 'grohe', 1, NOW()),
('Jaquar', 'jaquar', 1, NOW()),
('American Standard', 'american-standard', 1, NOW()),
('Hindware', 'hindware', 1, NOW());

-- CMS home page placeholder
INSERT IGNORE INTO cms_pages (page_key, title, content, updated_at)
VALUES ('home', 'Home Page', '{}', NOW());
