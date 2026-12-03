-- =====================================================================
--  HOTEL BOOKING SYSTEM  -  AI assistant: questions, topics and ratings
--
--  Database : hotel_booking (MySQL 8.0.16 or newer)
--
--  One row = one question a guest asked the AI assistant and its answer.
--  Used by the admin statistics ("what do guests ask most?") and by the
--  thumbs up / down under every answer ("where does the robot answer badly?").
--
--  Privacy: NO guest_id and NO IP address are stored, only the text.
--  Delete old rows with: python manage.py prune_assistant_log --days 180
--
--   topic     availability | prices | cancellation | booking | checkin |
--             location | neighborhood | rooms | hotel | other
--             (worked out by the backend, booking/assistant_stats.py)
--   lang      en | ru | kk, guessed from the letters of the question
--   tools     the read-only tools the model used, comma separated
--   rating    1 = thumbs up, -1 = thumbs down, NULL = not rated
--
--  Run order: ... -> 13 -> 14 (this file) -> 15
--  Safe to run many times (CREATE TABLE IF NOT EXISTS).
-- =====================================================================

USE hotel_booking;

CREATE TABLE IF NOT EXISTS assistant_answer (
    answer_id   INT            NOT NULL AUTO_INCREMENT,
    created_at  DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    question    VARCHAR(500)   NOT NULL,
    reply       VARCHAR(2000)  NOT NULL,
    topic       VARCHAR(20)    NOT NULL,
    lang        CHAR(2)        NOT NULL DEFAULT 'en',
    tools       VARCHAR(100)   NOT NULL DEFAULT '',
    rating      TINYINT        NULL,
    rated_at    DATETIME       NULL,

    PRIMARY KEY (answer_id),
    CONSTRAINT chk_assistant_rating CHECK (rating IN (1, -1) OR rating IS NULL),
    INDEX idx_assistant_created (created_at),
    INDEX idx_assistant_rating  (rating, rated_at)
) ENGINE=InnoDB COMMENT='Anonymous log of AI assistant questions, for the admin statistics.';
