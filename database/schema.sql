-- Crime Reporting and Tracking System - Database Schema
-- Nairobi County | MySQL 8.0+ (InnoDB, UTF8MB4)

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE DATABASE IF NOT EXISTS crime_tracker
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE crime_tracker;

-- ============================================================
-- USERS
-- ============================================================
CREATE TABLE users (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  id_number     VARCHAR(20)  NOT NULL UNIQUE COMMENT 'National ID or staff number',
  full_name     VARCHAR(120) NOT NULL,
  email         VARCHAR(150) NOT NULL UNIQUE,
  phone         VARCHAR(20)  DEFAULT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('citizen','police','admin') NOT NULL DEFAULT 'citizen',
  admin_type    ENUM('system_admin','content_admin','ops_admin') DEFAULT NULL COMMENT 'Subtype for admin role',
  station       VARCHAR(100) DEFAULT NULL COMMENT 'Police station assignment (police only)',
  is_active     TINYINT(1)   NOT NULL DEFAULT 1,
  created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  INDEX idx_role (role),
  INDEX idx_email (email)
) ENGINE=InnoDB;

-- ============================================================
-- INCIDENTS
-- ============================================================
CREATE TABLE incidents (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  incident_number VARCHAR(15)  NOT NULL UNIQUE COMMENT 'CRM-YYYY-XXXX',
  category        ENUM('theft','assault','burglary','robbery','vandalism','fraud',
                       'drug_offence','domestic_violence','traffic_offence',
                       'missing_person','homicide','other') NOT NULL,
  description     TEXT         NOT NULL,
  date_of_incident DATETIME    NOT NULL,
  latitude        DECIMAL(10,8) DEFAULT NULL,
  longitude       DECIMAL(11,8) DEFAULT NULL,
  location_name   VARCHAR(255) DEFAULT NULL COMMENT 'Estate / area description',
  status          ENUM('pending','investigating','assigned','resolved','closed') NOT NULL DEFAULT 'pending',
  priority        ENUM('low','medium','high','critical') NOT NULL DEFAULT 'medium',
  is_anonymous    TINYINT(1)   NOT NULL DEFAULT 0,
  reported_by     INT UNSIGNED DEFAULT NULL,
  assigned_to     INT UNSIGNED DEFAULT NULL,
  station         VARCHAR(100) DEFAULT NULL,
  created_at      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  FOREIGN KEY (reported_by) REFERENCES users(id) ON DELETE SET NULL,
  FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_status (status),
  INDEX idx_category (category),
  INDEX idx_date (date_of_incident),
  INDEX idx_location (latitude, longitude),
  INDEX idx_number (incident_number)
) ENGINE=InnoDB;

-- ============================================================
-- EVIDENCE
-- ============================================================
CREATE TABLE evidence (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  incident_id  INT UNSIGNED NOT NULL,
  file_path    VARCHAR(500) NOT NULL,
  file_name    VARCHAR(255) NOT NULL,
  file_type    VARCHAR(50)  NOT NULL COMMENT 'MIME type',
  file_size    INT UNSIGNED NOT NULL DEFAULT 0,
  uploaded_by  INT UNSIGNED DEFAULT NULL,
  created_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,

  FOREIGN KEY (incident_id) REFERENCES incidents(id) ON DELETE CASCADE,
  FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_incident (incident_id)
) ENGINE=InnoDB;

-- ============================================================
-- CASE STATUS HISTORY  (audit trail)
-- ============================================================
CREATE TABLE case_status_history (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  incident_id  INT UNSIGNED NOT NULL,
  old_status   VARCHAR(20)  DEFAULT NULL,
  new_status   VARCHAR(20)  NOT NULL,
  changed_by   INT UNSIGNED DEFAULT NULL,
  remarks      TEXT         DEFAULT NULL,
  created_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,

  FOREIGN KEY (incident_id) REFERENCES incidents(id) ON DELETE CASCADE,
  FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_incident (incident_id)
) ENGINE=InnoDB;

-- ============================================================
-- NOTIFICATIONS  (in-app only)
-- ============================================================
CREATE TABLE notifications (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id      INT UNSIGNED NOT NULL,
  title        VARCHAR(200) NOT NULL,
  message      TEXT         NOT NULL,
  type         ENUM('status_change','assignment','info','warning') NOT NULL DEFAULT 'info',
  is_read      TINYINT(1)   NOT NULL DEFAULT 0,
  incident_id  INT UNSIGNED DEFAULT NULL,
  created_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,

  FOREIGN KEY (user_id)     REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (incident_id) REFERENCES incidents(id) ON DELETE SET NULL,
  INDEX idx_user_read (user_id, is_read)
) ENGINE=InnoDB;

-- ============================================================
-- ADMIN LOGS  (security audit trail)
-- ============================================================
CREATE TABLE admin_logs (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id      INT UNSIGNED DEFAULT NULL,
  action       VARCHAR(100) NOT NULL,
  target_type  VARCHAR(50)  DEFAULT NULL COMMENT 'e.g. user, incident',
  target_id    INT UNSIGNED DEFAULT NULL,
  details      JSON         DEFAULT NULL,
  ip_address   VARCHAR(45)  DEFAULT NULL,
  created_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,

  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_action (action),
  INDEX idx_created (created_at)
) ENGINE=InnoDB;

-- ============================================================
-- RATE LIMITS  (simple IP-based tracking)
-- ============================================================
CREATE TABLE rate_limits (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  ip_address   VARCHAR(45)  NOT NULL,
  endpoint     VARCHAR(100) NOT NULL,
  hit_count    INT UNSIGNED NOT NULL DEFAULT 1,
  window_start TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,

  INDEX idx_ip_endpoint (ip_address, endpoint),
  INDEX idx_window (window_start)
) ENGINE=InnoDB;

SET FOREIGN_KEY_CHECKS = 1;
