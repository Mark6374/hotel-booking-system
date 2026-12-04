# ER diagram

**Author:** 23B070994 (Meruyert Adiletkyzy) — project manager, business and system analyst

Database `hotel_booking` (MySQL 8, 3rd normal form). SQL: [backend/db/](../backend/db/) — `02_normalized_schema.sql` creates the core tables, files `04`–`15` add the rest.
Django's own tables (sessions, admin users, audit log) are not shown.

```mermaid
erDiagram
    GUEST ||--o{ BOOKING : makes
    GUEST ||--o| GUEST_ROLE : has
    GUEST ||--o| LOGIN_LOCK : has
    GUEST ||--o| GUEST_PHOTO : has
    GUEST ||--o{ CHAT_CONVERSATION : opens
    GUEST ||--o{ CHAT_MESSAGE : sends
    CHAT_CONVERSATION ||--o{ CHAT_MESSAGE : contains
    BOOKING ||--|{ BOOKING_ROOM : includes
    ROOM ||--o{ BOOKING_ROOM : "is booked in"
    ROOM_TYPE ||--o{ ROOM : describes
    BOOKING ||--o{ PAYMENT : "is paid by"
    BOOKING_ROOM ||--o| ROOM_REVIEW : "is reviewed in"
    ROOM_REVIEW ||--o{ REVIEW_PHOTO : has
    GUEST ||--o{ FAVORITE_ROOM_TYPE : saves
    ROOM_TYPE ||--o{ FAVORITE_ROOM_TYPE : "is saved in"
    BOOKING ||--o| BOOKING_DISCOUNT : gets
    PROMO_CODE ||--o{ BOOKING_DISCOUNT : "is used in"

    GUEST {
        int guest_id PK
        varchar first_name
        varchar last_name
        varchar email UK
        varchar phone
        varchar password "hash, NULL = no account"
    }
    GUEST_ROLE {
        int guest_id PK,FK
        varchar role "guest | staff | admin"
        tinyint is_active
    }
    LOGIN_LOCK {
        int guest_id PK,FK
        int failed_count
        datetime locked_until
        datetime last_failed_at
        int unseen_failed
        datetime last_locked_at
    }
    GUEST_PHOTO {
        int guest_id PK,FK
        varchar file_name
        datetime updated_at
    }
    ROOM_TYPE {
        int room_type_id PK
        varchar type_name UK
        int capacity "1-10"
        decimal price_per_night "> 0"
        varchar description
    }
    ROOM {
        int room_id PK
        varchar room_number UK
        int floor
        varchar status "Available | Maintenance"
        int room_type_id FK
    }
    BOOKING {
        int booking_id PK
        int guest_id FK
        datetime booking_date
        date check_in
        date check_out "> check_in"
        varchar status "Confirmed | CheckedIn | Completed | Cancelled"
    }
    BOOKING_ROOM {
        int booking_room_id PK
        int booking_id FK
        int room_id FK
        int guests_count "1-10"
        decimal price_per_night "price at booking time"
    }
    PAYMENT {
        int payment_id PK
        int booking_id FK
        decimal amount "> 0"
        varchar payment_method "Card | Cash | Transfer"
        varchar payment_status "Paid | Failed | Refunded"
        datetime payment_date
    }
    ROOM_REVIEW {
        int review_id PK
        int booking_room_id FK
        tinyint rating
        varchar comment
        varchar status "waits for admin approval"
        datetime created_at
        datetime updated_at
    }
    CHAT_CONVERSATION {
        int conversation_id PK
        int guest_id FK
        datetime created_at
    }
    CHAT_MESSAGE {
        int message_id PK
        int conversation_id FK
        int sender_id FK
        varchar body
        datetime created_at
        datetime read_at
    }
    REVIEW_PHOTO {
        int photo_id PK
        int review_id FK
        varchar file_name UK
        datetime created_at
    }
    FAVORITE_ROOM_TYPE {
        int favorite_id PK
        int guest_id FK
        int room_type_id FK
        datetime created_at
    }
    ASSISTANT_ANSWER {
        int answer_id PK
        datetime created_at
        varchar question
        varchar reply
        varchar topic
        char lang
        varchar tools
        tinyint rating "1 | -1 | NULL"
        datetime rated_at
    }
    PROMO_CODE {
        int promo_id PK
        varchar code UK "A-Z and 0-9, 3-20 chars"
        int percent "1-50"
        date valid_until "NULL = no end date"
        int max_uses "NULL = no limit"
        tinyint is_active
    }
    BOOKING_DISCOUNT {
        int booking_id PK,FK
        decimal list_total "price before discount"
        int long_stay_percent "0 | 10"
        int promo_id FK "NULL = no code"
        int promo_percent "0-50"
        decimal discount_amount "at most half of list_total"
    }
    NEARBY_PLACE {
        int place_id PK
        varchar name
        varchar category "cafe | restaurant | transport | ..."
        varchar description
        varchar address
        smallint walk_minutes
        int distance_m
        tinyint is_active
        smallint sort_order
    }
```

`ASSISTANT_ANSWER` and `NEARBY_PLACE` have no foreign keys on purpose: the assistant log is anonymous (no account or IP is stored), and the places list is kept by the hotel in the Django admin.

## Entities

| Entity | What it stores | Requirements |
| --- | --- | --- |
| GUEST, GUEST_ROLE, LOGIN_LOCK, GUEST_PHOTO | Accounts, roles (guest, staff, admin), login lock and profile photo | FR-04, FR-17, FR-18, NFR-02 |
| ROOM_TYPE, ROOM | Room types with capacity and price; individual rooms and whether they are open or in repair | FR-01, FR-02, FR-07 |
| BOOKING, BOOKING_ROOM, PAYMENT | A booking, its rooms with the price at booking time, and its payments | FR-03, FR-05 |
| ROOM_REVIEW, REVIEW_PHOTO | Reviews of completed stays and up to 3 photos each | FR-08 |
| FAVORITE_ROOM_TYPE | Room types a guest saved | FR-09 |
| CHAT_CONVERSATION, CHAT_MESSAGE | Support chat between a guest and staff | FR-10 |
| ASSISTANT_ANSWER, NEARBY_PLACE | Anonymous AI assistant log with ratings; places near the hotel kept by the admin | FR-13 … FR-15 |
| PROMO_CODE, BOOKING_DISCOUNT | Promo codes with percent, end date and use limit; the discount given on a booking (7+ nights and/or a code) | FR-19 |

## Main rules in the database

- `booking_room (booking_id, room_id)` is unique; triggers in `05_business_rules.sql` refuse a room that is already booked for overlapping dates and more guests than the room type allows.
- `booking_room.price_per_night` keeps the price at the moment of booking, so changing a room price does not change old bookings.
- Foreign keys use `ON DELETE RESTRICT`: a guest or room with bookings cannot be deleted by mistake.
- `favorite_room_type (guest_id, room_type_id)` is unique: a room type is saved only once per guest.
- Index `idx_booking_dates (check_in, check_out, status)` speeds up the free-room search.
- `booking_discount` (`16_promo_codes.sql`): the discount is never more than half of the price (CHECK), a promo code allows 1–50%, and a code that was used cannot be deleted (`ON DELETE RESTRICT`).
