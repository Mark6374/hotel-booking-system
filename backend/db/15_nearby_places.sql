-- =====================================================================
--  HOTEL BOOKING SYSTEM  -  Places near the hotel (for the AI assistant)
--
--  Database : hotel_booking (MySQL 8.0.16 or newer)
--
--  The list the HOTEL keeps of cafes, transport, sights, shops ... nearby.
--  The AI assistant names only places from this table, so it never
--  invents one. Staff edit it in the Django admin -> "Nearby places";
--  is_active = 0 hides a place without deleting it.
--  Demo rows: python manage.py seed_demo (only when the table is empty).
--
--  Run order: ... -> 14 -> 15 (this file)
--  Safe to run many times (CREATE TABLE IF NOT EXISTS).
-- =====================================================================

USE hotel_booking;

CREATE TABLE IF NOT EXISTS nearby_place (
    place_id      INT           NOT NULL AUTO_INCREMENT,
    name          VARCHAR(100)  NOT NULL,
    category      VARCHAR(20)   NOT NULL,
    description   VARCHAR(300)  NOT NULL DEFAULT '',
    address       VARCHAR(150)  NOT NULL DEFAULT '',
    walk_minutes  SMALLINT UNSIGNED NULL,
    distance_m    INT UNSIGNED  NULL,
    is_active     TINYINT(1)    NOT NULL DEFAULT 1,
    sort_order    SMALLINT UNSIGNED NOT NULL DEFAULT 100,

    PRIMARY KEY (place_id),
    CONSTRAINT chk_nearby_category CHECK (category IN
        ('cafe', 'restaurant', 'transport', 'attraction', 'park', 'shop', 'pharmacy', 'bank', 'other')),
    INDEX idx_nearby_active_category (is_active, category, sort_order)
) ENGINE=InnoDB COMMENT='Places near the hotel that the AI assistant may recommend.';
