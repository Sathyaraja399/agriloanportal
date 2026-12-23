CREATE DATABASE IF NOT EXISTS Agriloan
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE Agriloan;

-- ============================================================
-- 1. Core Authentication & Application Tables
-- ============================================================

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  mobile VARCHAR(20) UNIQUE,
  email VARCHAR(255) UNIQUE,
  password VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_users_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admins (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(100) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS loans (
  id INT AUTO_INCREMENT PRIMARY KEY,
  application_ref_id VARCHAR(40) UNIQUE,
  user_id INT NOT NULL,
  loan_type VARCHAR(100) NOT NULL,
  amount DECIMAL(14,2) NOT NULL,
  interest_rate DECIMAL(5,2) NULL DEFAULT NULL,
  tenure_months INT NULL DEFAULT NULL,
  purpose TEXT NULL,
  status ENUM('Pending', 'Approved', 'Rejected', 'Active') NOT NULL DEFAULT 'Pending',
  disbursed_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_loans_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_loans_user_id (user_id),
  INDEX idx_loans_status (status),
  INDEX idx_loans_loan_type (loan_type),
  INDEX idx_loans_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 2. Farmer Profile, Agricultural & Financial Details
-- ============================================================

CREATE TABLE IF NOT EXISTS farmer_profiles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL UNIQUE,
  date_of_birth DATE NULL,
  gender ENUM('Male', 'Female', 'Other') NULL,
  father_or_spouse_name VARCHAR(255) NULL,
  aadhaar_number VARCHAR(20) UNIQUE NULL,
  pan_number VARCHAR(15) UNIQUE NULL,
  address_line1 VARCHAR(255) NULL,
  address_line2 VARCHAR(255) NULL,
  village_or_city VARCHAR(120) NULL,
  taluk_or_block VARCHAR(120) NULL,
  district VARCHAR(120) NULL,
  state VARCHAR(120) NULL,
  pincode VARCHAR(10) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_farmer_profiles_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_farmer_profiles_district_state (district, state),
  INDEX idx_farmer_profiles_pincode (pincode)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS agricultural_details (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  loan_id INT NULL,
  land_ownership ENUM('Owned', 'Leased', 'Joint', 'Ancestral', 'Other') NOT NULL DEFAULT 'Owned',
  land_area DECIMAL(10,2) NOT NULL,
  area_unit ENUM('Acres', 'Hectares', 'Bigha', 'SqFt') NOT NULL DEFAULT 'Acres',
  survey_number VARCHAR(100) NULL,
  soil_type VARCHAR(100) NULL,
  irrigation_source VARCHAR(100) NULL,
  primary_crop VARCHAR(100) NULL,
  secondary_crop VARCHAR(100) NULL,
  farming_experience_years INT NULL,
  farm_location VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_agri_details_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_agri_details_loan FOREIGN KEY (loan_id) REFERENCES loans(id) ON DELETE SET NULL,
  INDEX idx_agri_details_user_id (user_id),
  INDEX idx_agri_details_loan_id (loan_id),
  INDEX idx_agri_details_soil_crop (soil_type, primary_crop)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS financial_details (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL UNIQUE,
  annual_income DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  income_source VARCHAR(120) NULL,
  has_existing_loans TINYINT(1) NOT NULL DEFAULT 0,
  existing_loans_count INT NOT NULL DEFAULT 0,
  existing_loan_balance DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  monthly_emi_obligation DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  credit_score INT NULL,
  bank_name VARCHAR(150) NULL,
  bank_branch VARCHAR(150) NULL,
  account_holder_name VARCHAR(255) NULL,
  account_number VARCHAR(40) NULL,
  ifsc_code VARCHAR(20) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_financial_details_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_financial_details_income (annual_income),
  INDEX idx_financial_details_ifsc (ifsc_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 3. Loan-Type Specific Detail Tables (1-to-1 with loans)
-- ============================================================

CREATE TABLE IF NOT EXISTS irrigation_loan_details (
  id INT AUTO_INCREMENT PRIMARY KEY,
  loan_id INT NOT NULL UNIQUE,
  irrigation_system VARCHAR(150) NOT NULL,
  coverage_area DECIMAL(10,2) NULL,
  area_unit ENUM('Acres', 'Hectares', 'Bigha', 'SqFt') NOT NULL DEFAULT 'Acres',
  water_source VARCHAR(100) NULL,
  supplier_name VARCHAR(255) NULL,
  supplier_contact VARCHAR(50) NULL,
  quotation_number VARCHAR(100) NULL,
  quotation_date DATE NULL,
  quotation_amount DECIMAL(14,2) NULL,
  subsidy_eligible TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_irrigation_loan FOREIGN KEY (loan_id) REFERENCES loans(id) ON DELETE CASCADE,
  INDEX idx_irrigation_system (irrigation_system)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS vehicle_loan_details (
  id INT AUTO_INCREMENT PRIMARY KEY,
  loan_id INT NOT NULL UNIQUE,
  vehicle_type VARCHAR(100) NOT NULL,
  brand VARCHAR(100) NOT NULL,
  model VARCHAR(120) NULL,
  manufacturing_year YEAR NULL,
  dealer_name VARCHAR(255) NULL,
  dealer_contact VARCHAR(50) NULL,
  vehicle_price DECIMAL(14,2) NOT NULL,
  down_payment DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  quotation_number VARCHAR(100) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_vehicle_loan FOREIGN KEY (loan_id) REFERENCES loans(id) ON DELETE CASCADE,
  INDEX idx_vehicle_type_brand (vehicle_type, brand)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS livestock_loan_details (
  id INT AUTO_INCREMENT PRIMARY KEY,
  loan_id INT NOT NULL UNIQUE,
  animal_category VARCHAR(100) NOT NULL,
  breed VARCHAR(100) NULL,
  quantity INT NOT NULL,
  purpose VARCHAR(150) NULL,
  cost_per_unit DECIMAL(14,2) NULL,
  shed_expense DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  feed_expense DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  veterinary_expense DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  insurance_expense DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  total_estimated_cost DECIMAL(14,2) NULL,
  supplier_name VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_livestock_loan FOREIGN KEY (loan_id) REFERENCES loans(id) ON DELETE CASCADE,
  INDEX idx_livestock_category_breed (animal_category, breed)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS land_loan_details (
  id INT AUTO_INCREMENT PRIMARY KEY,
  loan_id INT NOT NULL UNIQUE,
  land_purpose ENUM('Purchase', 'Development', 'Lease', 'Redemption', 'Other') NOT NULL DEFAULT 'Purchase',
  land_area DECIMAL(10,2) NOT NULL,
  area_unit ENUM('Acres', 'Hectares', 'Bigha', 'SqFt') NOT NULL DEFAULT 'Acres',
  survey_number VARCHAR(100) NULL,
  seller_name VARCHAR(255) NULL,
  seller_contact VARCHAR(50) NULL,
  land_location VARCHAR(255) NULL,
  land_value DECIMAL(14,2) NOT NULL,
  registration_and_stamp_duty DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  down_payment DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_land_loan FOREIGN KEY (loan_id) REFERENCES loans(id) ON DELETE CASCADE,
  INDEX idx_land_purpose (land_purpose)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 4. Documents, History, Notifications & Audit Logs
-- ============================================================

CREATE TABLE IF NOT EXISTS loan_documents (
  id INT AUTO_INCREMENT PRIMARY KEY,
  loan_id INT NOT NULL,
  user_id INT NOT NULL,
  document_type VARCHAR(100) NOT NULL,
  original_file_name VARCHAR(255) NOT NULL,
  storage_key VARCHAR(500) NOT NULL,
  storage_provider VARCHAR(50) NOT NULL DEFAULT 'local',
  mime_type VARCHAR(100) NULL,
  file_size_bytes BIGINT UNSIGNED NULL,
  checksum_sha256 CHAR(64) NULL,
  verification_status ENUM('Pending', 'Verified', 'Rejected') NOT NULL DEFAULT 'Pending',
  verified_by_admin_id INT NULL,
  verified_at TIMESTAMP NULL DEFAULT NULL,
  rejection_reason TEXT NULL,
  uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_loan_docs_loan FOREIGN KEY (loan_id) REFERENCES loans(id) ON DELETE CASCADE,
  CONSTRAINT fk_loan_docs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_loan_docs_admin FOREIGN KEY (verified_by_admin_id) REFERENCES admins(id) ON DELETE SET NULL,
  INDEX idx_loan_docs_loan_id (loan_id),
  INDEX idx_loan_docs_user_id (user_id),
  INDEX idx_loan_docs_type_status (document_type, verification_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS loan_status_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  loan_id INT NOT NULL,
  old_status ENUM('Pending', 'Approved', 'Rejected', 'Active') NULL,
  new_status ENUM('Pending', 'Approved', 'Rejected', 'Active') NOT NULL,
  changed_by_admin_id INT NULL,
  remarks TEXT NULL,
  changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_status_history_loan FOREIGN KEY (loan_id) REFERENCES loans(id) ON DELETE CASCADE,
  CONSTRAINT fk_status_history_admin FOREIGN KEY (changed_by_admin_id) REFERENCES admins(id) ON DELETE SET NULL,
  INDEX idx_status_history_loan_id (loan_id),
  INDEX idx_status_history_changed_at (changed_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  recipient_role ENUM('user', 'admin') NOT NULL,
  user_id INT NULL,
  admin_id INT NULL,
  loan_id INT NULL,
  title VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  type ENUM('info', 'success', 'warning', 'error') NOT NULL DEFAULT 'info',
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  read_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_notifications_admin FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE CASCADE,
  CONSTRAINT fk_notifications_loan FOREIGN KEY (loan_id) REFERENCES loans(id) ON DELETE SET NULL,
  INDEX idx_notifications_user_unread (user_id, is_read, created_at),
  INDEX idx_notifications_admin_unread (admin_id, is_read, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  actor_type ENUM('user', 'admin', 'system') NOT NULL DEFAULT 'system',
  actor_user_id INT NULL,
  actor_admin_id INT NULL,
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(100) NULL,
  entity_id VARCHAR(100) NULL,
  description TEXT NULL,
  metadata JSON NULL,
  ip_address VARCHAR(45) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_audit_logs_user FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_audit_logs_admin FOREIGN KEY (actor_admin_id) REFERENCES admins(id) ON DELETE SET NULL,
  INDEX idx_audit_logs_action (action),
  INDEX idx_audit_logs_entity (entity_type, entity_id),
  INDEX idx_audit_logs_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
