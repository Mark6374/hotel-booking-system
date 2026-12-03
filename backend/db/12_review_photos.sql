-- =====================================================================
--  HOTEL BOOKING SYSTEM  -  Photos in room reviews
--
--  Database : hotel_booking (MySQL 8.0.16 or newer)
--
--  A guest may attach up to 3 photos of the room to her review
--  (the limit is checked by the backend, booking/review_photos.py).
--
--   review_id   the review the photo belongs to. Deleting the review
--               deletes its photo rows (ON DELETE CASCADE); the backend
--               deletes the files.
--   file_name   random name of the JPEG in MEDIA_ROOT/review_photos/
--               (32 hex characters + .jpg). Every upload is re-encoded:
--               no EXIF / GPS, longest side at most 1600 px.
--
--  Run order: ... -> 10 -> 11 -> 12 (this file) -> 13 -> 14 -> 15
--  Safe to run many times (CREATE TABLE IF NOT EXISTS).
-- =====================================================================

USE hotel_booking;

CREATE TABLE IF NOT EXISTS review_photo (
    photo_id    INT          NOT NULL AUTO_INCREMENT,
    review_id   INT          NOT NULL,
    file_name   VARCHAR(40)  NOT NULL,
    created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (photo_id),
    CONSTRAINT uq_review_photo_file   UNIQUE (file_name),
    CONSTRAINT fk_review_photo_review FOREIGN KEY (review_id) REFERENCES room_review (review_id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    INDEX idx_review_photo_review (review_id)
) ENGINE=InnoDB COMMENT='Photos a guest attached to a room review (files in MEDIA_ROOT/review_photos).';
