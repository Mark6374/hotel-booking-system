# ER diagram

Database `hotel_booking` (MySQL 8, 3rd normal form). SQL: [backend/db/](../backend/db/) — `02_normalized_schema.sql` creates the core tables, files `04`–`11` add the rest.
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
```

## Main rules in the database

- `booking_room (booking_id, room_id)` is unique; triggers in `05_business_rules.sql` refuse a room that is already booked for overlapping dates and more guests than the room type allows.
- `booking_room.price_per_night` keeps the price at the moment of booking, so changing a room price does not change old bookings.
- Foreign keys use `ON DELETE RESTRICT`: a guest or room with bookings cannot be deleted by mistake.
- Index `idx_booking_dates (check_in, check_out, status)` speeds up the free-room search.
