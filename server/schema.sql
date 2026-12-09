-- Jalankan sekali: mysql -u root < schema.sql

CREATE DATABASE IF NOT EXISTS wikiwave
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE wikiwave;

-- Akun pengguna. Peran (role) HANYA bisa diubah lewat database/seed, tidak lewat aplikasi.
CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  role ENUM('Mahasiswa', 'Penyelenggara', 'Admin') NOT NULL DEFAULT 'Mahasiswa',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Pengajuan event dari penyelenggara.
CREATE TABLE IF NOT EXISTS submissions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  reference VARCHAR(30) NULL UNIQUE,
  user_id INT UNSIGNED NOT NULL,
  title VARCHAR(200) NOT NULL,
  category VARCHAR(50) NOT NULL,
  fee VARCHAR(30) NOT NULL DEFAULT 'Gratis',
  event_date VARCHAR(60) NOT NULL,
  event_time VARCHAR(40) NOT NULL,
  place VARCHAR(200) NOT NULL,
  description TEXT NULL,
  poster_data LONGTEXT NULL,
  requirements TEXT NULL,
  registration_url TEXT NULL,
  organizer_email TEXT NULL,
  audience TEXT NULL,
  event_mode TEXT NULL,

  organizer_name VARCHAR(120) NOT NULL,
  organizer_phone VARCHAR(30) NULL,
  plan ENUM('Standar', 'Featured') NOT NULL DEFAULT 'Standar',
  status ENUM('Menunggu', 'Menunggu Pembayaran', 'Disetujui', 'Ditolak') NOT NULL DEFAULT 'Menunggu',
  reject_reason VARCHAR(255) NULL,
  payment_reference VARCHAR(60) NULL UNIQUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at TIMESTAMP NULL DEFAULT NULL,
  reviewed_by INT UNSIGNED NULL,
  CONSTRAINT fk_submission_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_submission_reviewer FOREIGN KEY (reviewed_by) REFERENCES users (id) ON DELETE SET NULL,
  INDEX idx_submission_status (status),
  INDEX idx_submission_user (user_id)
) ENGINE=InnoDB;
