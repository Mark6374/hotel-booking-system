-- =====================================================================
--  HOTEL BOOKING SYSTEM  -  Favourite rooms ("heart" on a room card)
--
--  Database : hotel_booking (MySQL 8.0.16 or newer)
--
--  One row = one guest account saved one room type to come back to it later.
--  UNIQUE (guest_id, room_type_id): a room type is saved at most once.
--  Visitors without an account keep their hearts in the browser; the site
--  sends them here after login (booking/favorites.py).
--
--  Run order: ... -> 12 -> 13 (this file) -> 14 -> 15
--  Safe to run many times (CREATE TABLE IF NOT EXISTS).
-- =====================================================================

USE hotel_booking;

CREATE TABLE IF NOT EXISTS favorite_room_type (
    favorite_id   INT       NOT NULL AUTO_INCREMENT,
    guest_id      INT       NOT NULL,
    room_type_id  INT       NOT NULL,
    created_at    DATETIME  NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (favorite_id),
    CONSTRAINT uq_favorite_guest_type UNIQUE (guest_id, room_type_id),
    CONSTRAINT fk_favorite_guest FOREIGN KEY (guest_id) REFERENCES guest (guest_id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_favorite_type  FOREIGN KEY (room_type_id) REFERENCES room_type (room_type_id)
        ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB COMMENT='Room types a guest saved with the heart button.';
