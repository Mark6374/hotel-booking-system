-- =====================================================================
--  HOTEL BOOKING SYSTEM  -  Promo codes and discounts (week 14)
--
--  Author   : 24B032036 (Tester / Backend)
--  Database : hotel_booking (MySQL 8.0.16 or newer)
--
--  promo_code        codes the admin creates: STUDENT10 = 10 % off.
--                    valid_until (NULL = no end date), max_uses (NULL = no limit),
--                    is_active (the admin can switch a code off).
--  booking_discount  one row for each booking that got a discount:
--                    price before the discount, 7+ nights discount, promo code,
--                    and the money taken off. payment.amount = list_total - discount_amount.
--
--  Rules (booking/promo.py):
--   * 7 nights or more: 10 % off, no code needed
--   * a promo code adds its own percent; together at most 50 %
--   * a guest can use one code only once; a cancelled booking gives the use back
--
--  Run order: ... -> 15 -> 16 (this file)
--  Safe to run many times (CREATE TABLE IF NOT EXISTS, INSERT IGNORE).
-- =====================================================================

USE hotel_booking;

CREATE TABLE IF NOT EXISTS promo_code (
    promo_id     INT          NOT NULL AUTO_INCREMENT,
    code         VARCHAR(20)  NOT NULL,
    percent      INT          NOT NULL,
    valid_until  DATE         NULL,
    max_uses     INT          NULL,
    is_active    TINYINT(1)   NOT NULL DEFAULT 1,
    created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (promo_id),
    CONSTRAINT uq_promo_code       UNIQUE (code),
    CONSTRAINT chk_promo_code      CHECK (code REGEXP '^[A-Z0-9]{3,20}$'),
    CONSTRAINT chk_promo_percent   CHECK (percent BETWEEN 1 AND 50),
    CONSTRAINT chk_promo_max_uses  CHECK (max_uses IS NULL OR max_uses >= 1)
) ENGINE=InnoDB COMMENT='Promo codes: percent off the booking price.';

CREATE TABLE IF NOT EXISTS booking_discount (
    booking_id         INT            NOT NULL,
    list_total         DECIMAL(10,2)  NOT NULL,
    long_stay_percent  INT            NOT NULL DEFAULT 0,
    promo_id           INT            NULL,
    promo_percent      INT            NOT NULL DEFAULT 0,
    discount_amount    DECIMAL(10,2)  NOT NULL,

    PRIMARY KEY (booking_id),
    CONSTRAINT fk_discount_booking FOREIGN KEY (booking_id) REFERENCES booking (booking_id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    -- RESTRICT both ways: a used code cannot be deleted (MySQL also needs this for chk_discount_link)
    CONSTRAINT fk_discount_promo   FOREIGN KEY (promo_id) REFERENCES promo_code (promo_id)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT chk_discount_amount CHECK (discount_amount > 0 AND discount_amount <= ROUND(list_total / 2, 2)),
    CONSTRAINT chk_discount_long   CHECK (long_stay_percent IN (0, 10)),
    CONSTRAINT chk_discount_promo  CHECK (promo_percent BETWEEN 0 AND 50),
    CONSTRAINT chk_discount_link   CHECK ((promo_id IS NULL) = (promo_percent = 0))
) ENGINE=InnoDB COMMENT='Discount given on a booking (7+ nights and/or promo code).';

-- Demo codes (also restored by "Reset demo data")
INSERT IGNORE INTO promo_code (code, percent, valid_until, max_uses, is_active) VALUES
    ('STUDENT10', 10, NULL,         NULL, 1),
    ('WINTER20',  20, '2027-02-28', NULL, 1),
    ('VIP45',     45, NULL,         5,    1),
    ('ONCE15',    15, NULL,         1,    1),
    ('AUTUMN25',  25, '2026-11-30', NULL, 1),
    ('OLD30',     30, NULL,         NULL, 0);

SELECT code, percent, valid_until, max_uses, is_active FROM promo_code ORDER BY promo_id;
