"""Optional helper: save each /predict call into MySQL.

Install:  pip install mysql-connector-python
Set your credentials in DB_CONFIG (or use environment variables).
"""
import os
import mysql.connector

DB_CONFIG = {
    "host": os.getenv("DB_HOST", "127.0.0.1"),
    "user": os.getenv("DB_USER", "root"),
    "password": os.getenv("DB_PASSWORD", ""),
    "database": "mental_health_db",
}

INSERT_SQL = """
INSERT INTO predictions
  (age, gender, country, grouped_country, academic_level, most_used_platform,
   purpose_of_use, avg_daily_usage_hours, daily_unlocks, study_hours,
   physical_activity_hours, sleep_hours_per_night, stress_level,
   predicted_mental_health_score)
VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
"""


def save_prediction(data, country_group, score):
    """data is the StudentData object, score is the rounded float."""
    conn = mysql.connector.connect(**DB_CONFIG)
    try:
        cur = conn.cursor()
        cur.execute(INSERT_SQL, (
            data.age, data.gender, data.country, country_group,
            data.academic_Level, data.most_Used_Platform, data.purpose_Of_Use,
            data.avg_Daily_Usage_Hours, data.daily_Unlocks, data.study_Hours,
            data.physical_Activity_Hours, data.sleep_Hours_Per_Night,
            data.stress_Level, score,
        ))
        conn.commit()
    finally:
        conn.close()
