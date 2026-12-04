# Aim and objectives

**Author:** 23B070994 (Meruyert Adiletkyzy) — project manager, business and system analyst

## Problem

A small hotel often takes bookings by phone, messengers and a paper or Excel list. Then:

- the same room can be given to two guests for the same night;
- a guest cannot see free rooms and prices without calling;
- the front desk does not see all bookings and payments in one place;
- the owner does not know the revenue and occupancy without counting by hand.

The Customer Development survey (25 travellers, Nov 2026) confirms it from the guest side: 64% book through aggregators, satisfaction with booking today is 2.84 out of 5, and 88% are interested in a direct, transparent hotel site ([custdev-survey.xlsx](custdev-survey.xlsx)).

## Aim

Build a web system where a guest can find a free room, book it and pay in one step, and where the hotel staff and administrator manage rooms, bookings, payments and reviews in one place, with data that is always correct.

## Objectives

All objectives are due by Week 15 and are delivered; each one is traced to the requirements in the [business analysis pack](business-analysis.md).

| # | Objective | Requirements | Measure of done |
| --- | --- | --- | --- |
| 1 | Design a normalized MySQL database (3NF) with keys and CHECK rules that refuse wrong data (double booking, too many guests, check-out before check-in) | NFR-03 | Database tests DB-01 … DB-32 pass |
| 2 | Let visitors search free rooms by dates and number of guests and see room details, photos and reviews | FR-01, FR-02, FR-06 | Only free, open rooms are offered (UI-01 … UI-08) |
| 3 | Save a booking, its rooms and the payment in one transaction: all or nothing | FR-03 | A failed payment or a taken room saves nothing (DB-25 … DB-27) |
| 4 | Give each role only its own rights: guest, staff (front desk), admin | NFR-05 | A guest sees only her own data (API-01 … API-03) |
| 5 | Let staff check guests in and out, close rooms for repair, answer the support chat and see statistics (revenue, occupancy) | FR-07, FR-10, FR-16 | Front desk scenarios UI-22 … UI-25 pass |
| 6 | Let the admin manage accounts, prices, promo codes and reviews (a review is published only after approval) | FR-08, FR-17, FR-19 | No review is public before approval |
| 7 | Protect accounts: hashed passwords, lock after 5 wrong passwords, rate limits, password reset by e-mail | FR-04, NFR-02 | UI-27 … UI-42 pass |
| 8 | Make the site usable for local and foreign guests: English, Russian and Kazakh, light and dark theme, mobile layout | NFR-04 | i18n check finds 0 problems |
| 9 | Give the guest a PDF receipt after payment | FR-05 | Receipt downloads for every paid booking |
| 10 | Test the system (unit, API and UI tests) and write test reports | NFR-08 | 222 backend, 48 website, 32 database and 5 API tests pass |
| 11 | Help guests 24/7 with an AI assistant in the support chat (text or voice), and show the admin what guests ask most | FR-11 … FR-15 | Admin sees topics, top questions and answers rated 👎 |

## Success criteria

| Criterion | How it is achieved |
| --- | --- |
| No double booking is possible | The API locks the rooms inside the transaction and the database triggers refuse overlapping dates; checked by backend and database tests |
| A guest books and pays in under 2 minutes | Search, room choice and payment on one path, without calling the hotel (NFR-01) |
| Staff see every booking and payment without leaving the site | Front desk page, staff statistics and the Django admin (FR-07, FR-16) |
| Guests are answered at any hour | AI assistant in the support chat; staff take over in the Support tab (FR-10, FR-11) |
