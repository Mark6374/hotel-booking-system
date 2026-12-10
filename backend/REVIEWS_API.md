# Room Reviews (Rating + Comment)

A guest rates a room from 1 to 5 stars and may add a comment (max 1000 characters).

**Code:** `booking/reviews.py` (model), `booking/reviews_api.py` (views), `booking/reviews_urls.py`
**Table:** `db/06_room_reviews.sql`
**Wiring:** one line in `hotel_api/urls.py`

## Rules

- **Verified stay.** A guest can review a room only if she has a booking for that room with status `Completed` (after check-out). No stay, no review (`403`).
- **One review per room per stay** (database `UNIQUE`). A second review for the same stay returns `409`, but she can edit the first one. A guest who stays again can write a new review.
- **Database checks:** `rating BETWEEN 1 AND 5` and `status IN ('Published','Hidden')`.
- **Moderation before publishing (week 13).**
  - A new review is `Pending`. It is **not** shown on the website or counted in ratings until an **admin** approves it (`Published`) or rejects it (`Hidden`).
  - When the author edits a published review, it goes back to `Pending`.
  - Only admins moderate (`POST /api/reviews/{id}/moderate/`); staff get `403`.
  - Hidden reviews disappear from lists and averages. The row stays for audit, and the author cannot edit it back into view.
  - Database: run `db/10_review_moderation.sql` (adds `Pending` to the CHECK constraint and makes it the default).
- **Privacy.** Public data shows the author only as `Amina S.`, with no email, phone, or guest ID.
- **Rate limit.** Writing is limited to 30 requests per hour per account (`review_write` in settings). Reading is free.

## Setup

```bash
mysql -u root -p < db/06_room_reviews.sql      # new table room_review
mysql -u root -p < db/10_review_moderation.sql # new reviews wait for an admin (Pending)
mysql -u root -p < db/12_review_photos.sql     # new table review_photo (photos in reviews)
python manage.py seed_demo                     # also adds one demo review (room 102)
```

**To try the write flow:**
1. Log in as staff, then check in and check out Saltanat's booking 1 (room 101).
2. Log in as `saltanat@gmail.com` (password: `DEMO_GUEST_PASSWORD` from `backend/.env`).
3. Review room 101.

## Endpoints

| Method | URL | Who | What |
|---|---|---|---|
| GET | `/api/rooms/{id}/reviews/` | Everyone | Returns `count`, `next`, `previous`, `results[]`, `room`, `summary`. Query: `page`; `page_size` (default 10, max 50); `ordering` = `newest` (default) / `oldest` / `highest` / `lowest`; `rating` = 1..5. Staff may add `status=Hidden` or `status=all`. |
| POST | `/api/rooms/{id}/reviews/` | Guest with a finished stay | Body: `rating` (1-5), `comment` (optional), `booking_id` (optional; which stay, defaults to the newest un-reviewed one). Returns `201` with the review. |
| PATCH | `/api/reviews/{id}/` | Author | `rating` and/or `comment`. `403` if a moderator hid it. |
| DELETE | `/api/reviews/{id}/` | Author | `204`. She may write a new one afterwards. |
| POST | `/api/reviews/{id}/moderate/` | Admin | Body: `status` = `Published` (approve) or `Hidden` (reject / hide). |
| GET | `/api/reviews/mine/` | Any account | `reviews` (her own, with `status`) and `can_review` (finished stays not yet reviewed, with `booking_id`, `room_id`, and dates). |
| POST | `/api/reviews/{id}/photos/` | Author | Multipart field `photo` (JPEG/PNG/WebP, 5 MB). Max 3 per review. Returns `201` with the review. A published review goes back to `Pending`. |
| DELETE | `/api/reviews/{id}/photos/{photo_id}/` | Author | Removes one photo (row and file). Returns `200` with the review. |
| GET | `/api/review-photos/{name}.jpg` | Everyone | The picture (random name, cached forever). |
| GET | `/api/reviews/summary/` | Everyone | `rooms{room_id: {average, count}}` and `room_types{id: {average, count}}` in ONE request, for stars on room cards. |

### Response formats

The `summary` of a room (`average` is `null` when there are no reviews):

```json
{"average": 4.5, "count": 12, "distribution": {"5": 7, "4": 4, "3": 1, "2": 0, "1": 0}}
```

A review:

```json
{"review_id": 1, "room_id": 2, "room_number": "102", "rating": 5, "comment": "...", "author": "Amina S.",
 "stay_check_in": "2026-12-01", "stay_check_out": "2026-12-05", "created_at": "2026-11-13T08:50:51",
 "updated_at": "2026-11-13T08:50:51", "edited": false, "is_mine": false,
 "photos": [{"photo_id": 4, "url": "/api/review-photos/3f2a…9c.jpg"}]}
```

- `status` is added for the author and for staff only.
- Errors use `{"detail": "..."}` or `{field: [messages]}`, like the rest of the API.

## Photos

Code: `booking/review_photos.py`

Every upload is opened with Pillow, checked, rotated upright, stripped of EXIF / GPS data, and saved again as a JPEG (longest side 1600 px) under a random name in `MEDIA_ROOT/review_photos/`.

A photo is part of the review, so the hotel checks each new one before it goes public (the review returns to `Pending`). Moderators see photos in the Django admin and in the React admin, just like the text.

## Tests

`booking/test_reviews.py` contains 19 tests.

To run all 68 backend tests without MySQL:

```bash
USE_SQLITE=1 DB_NAME=x DB_USER=x DB_HOST=x DB_PORT=1 python manage.py test booking
```