-- ICE BOY – one-time MySQL setup.
-- Run as an administrator (e.g. `mysql -u root -p < database/init.sql`) or paste into MySQL Workbench.
-- Then put the same user/password in backend/.env → DATABASE_URL.

CREATE DATABASE IF NOT EXISTS iceboy CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Dedicated least-privilege user for the API (change the password!).
CREATE USER IF NOT EXISTS 'iceboy'@'localhost' IDENTIFIED BY 'change-this-password';
GRANT ALL PRIVILEGES ON iceboy.* TO 'iceboy'@'localhost';

-- Prisma Migrate (`npm run db:migrate`) needs a temporary "shadow" database during development.
-- Grant this only on development machines:
-- GRANT CREATE, DROP ON *.* TO 'iceboy'@'localhost';

FLUSH PRIVILEGES;
