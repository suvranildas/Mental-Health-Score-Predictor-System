-- Mindscreen: Mental Health Prediction database (MySQL 8.0.16+)
-- Run:  mysql -u root -p < schema.sql

CREATE DATABASE IF NOT EXISTS mental_health_db
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE mental_health_db;

-- One row per call to POST /predict: the 12 inputs, the grouped country
-- the backend derives, and the model's score.
CREATE TABLE IF NOT EXISTS predictions (
  id                            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  created_at                    TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,

  -- Inputs (mirror the StudentData model in main.py)
  age                           TINYINT UNSIGNED NOT NULL,
  gender                        ENUM('Male','Female') NOT NULL,
  country                       VARCHAR(60)     NOT NULL,
  grouped_country               VARCHAR(20)     NOT NULL,
  academic_level                ENUM('High School','Undergraduate','Graduate') NOT NULL,
  most_used_platform            ENUM('Facebook','LinkedIn','Instagram','Snapchat','Twitter',
                                     'YouTube','TikTok','LINE','KakaoTalk','VKontakte',
                                     'WhatsApp','WeChat') NOT NULL,
  purpose_of_use                ENUM('Networking','Education','Entertainment','News') NOT NULL,
  avg_daily_usage_hours         DECIMAL(4,2)    NOT NULL,
  daily_unlocks                 INT UNSIGNED    NOT NULL,
  study_hours                   DECIMAL(4,2)    NOT NULL,
  physical_activity_hours       DECIMAL(4,2)    NOT NULL,
  sleep_hours_per_night         DECIMAL(4,2)    NOT NULL,
  stress_level                  ENUM('Low','Medium','High','Very High') NOT NULL,

  -- Output
  predicted_mental_health_score DECIMAL(4,2)    NOT NULL,

  PRIMARY KEY (id),
  CONSTRAINT chk_age       CHECK (age BETWEEN 10 AND 100),
  CONSTRAINT chk_usage     CHECK (avg_daily_usage_hours BETWEEN 0 AND 24),
  CONSTRAINT chk_study     CHECK (study_hours BETWEEN 1 AND 24),
  CONSTRAINT chk_activity  CHECK (physical_activity_hours BETWEEN 1 AND 24),
  CONSTRAINT chk_sleep     CHECK (sleep_hours_per_night BETWEEN 1 AND 24),
  INDEX idx_created   (created_at),
  INDEX idx_platform  (most_used_platform),
  INDEX idx_stress    (stress_level),
  INDEX idx_country   (grouped_country)
) ENGINE=InnoDB;

-- Average score by platform and stress level
CREATE OR REPLACE VIEW v_score_by_platform AS
SELECT most_used_platform,
       COUNT(*)                                 AS total_predictions,
       ROUND(AVG(predicted_mental_health_score), 2) AS avg_score,
       ROUND(AVG(avg_daily_usage_hours), 2)     AS avg_usage_hours
FROM predictions
GROUP BY most_used_platform;

CREATE OR REPLACE VIEW v_score_by_stress AS
SELECT stress_level,
       COUNT(*)                                 AS total_predictions,
       ROUND(AVG(predicted_mental_health_score), 2) AS avg_score,
       ROUND(AVG(sleep_hours_per_night), 2)     AS avg_sleep
FROM predictions
GROUP BY stress_level;

-- Sample rows
INSERT INTO predictions
  (age, gender, country, grouped_country, academic_level, most_used_platform, purpose_of_use,
   avg_daily_usage_hours, daily_unlocks, study_hours, physical_activity_hours,
   sleep_hours_per_night, stress_level, predicted_mental_health_score)
VALUES
  (22, 'Male',   'India',   'India',  'Graduate',      'YouTube',   'Entertainment', 2.0, 50, 2.0, 1.0, 6.0, 'Medium',    7.99),
  (19, 'Female', 'USA',     'USA',    'Undergraduate', 'Instagram', 'Networking',    6.5, 120, 3.0, 1.0, 5.5, 'High',      5.40),
  (17, 'Female', 'Nigeria', 'Other',  'High School',   'TikTok',    'Entertainment', 8.0, 150, 2.0, 1.0, 5.0, 'Very High', 4.10);

-- Useful queries
-- Latest 20 predictions:
--   SELECT * FROM predictions ORDER BY created_at DESC LIMIT 20;
-- Average score by academic level:
--   SELECT academic_level, ROUND(AVG(predicted_mental_health_score),2) AS avg_score
--   FROM predictions GROUP BY academic_level;
-- Does more sleep go with higher scores?
--   SELECT FLOOR(sleep_hours_per_night) AS sleep_band, COUNT(*) AS n,
--          ROUND(AVG(predicted_mental_health_score),2) AS avg_score
--   FROM predictions GROUP BY sleep_band ORDER BY sleep_band;
-- Predictions per day:
--   SELECT DATE(created_at) AS day, COUNT(*) FROM predictions GROUP BY day;
