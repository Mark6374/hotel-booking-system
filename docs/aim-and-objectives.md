# Aim and objectives

## Problem

A small hotel often takes bookings by phone, messengers and a paper or Excel list. Then:

- the same room can be given to two guests for the same night;
- a guest cannot see free rooms and prices without calling;
- the front desk does not see all bookings and payments in one place;
- the owner does not know the revenue and occupancy without counting by hand.

## Aim

Build a web system where a guest can find a free room, book it and pay in one step, and where the hotel staff and administrator manage rooms, bookings, payments and reviews in one place, with data that is always correct.

## Objectives

1. Design a normalized MySQL database (3NF) with keys and CHECK rules that refuse wrong data (double booking, too many guests, check-out before check-in).
2. Let visitors search free rooms by dates and number of guests and see room details, photos and reviews.
3. Save a booking, its rooms and the payment in one transaction: all or nothing.
4. Give each role only its own rights: guest, staff (front desk), admin.
5. Let staff check guests in and out, close rooms for repair, answer the support chat and see statistics (revenue, occupancy).
6. Let the admin manage accounts, prices and reviews (a review is published only after approval).
7. Protect accounts: hashed passwords, lock after 5 wrong passwords, rate limits, password reset by e-mail.
8. Make the site usable for local and foreign guests: English, Russian and Kazakh, light and dark theme, mobile layout.
9. Give the guest a PDF receipt after payment.
10. Test the system (unit, API and UI tests) and write test reports.
11. Help guests 24/7 with an AI assistant in the support chat (text or voice), and show the admin what guests ask most.

## Success criteria

- No double booking is possible: the API locks the rooms inside the transaction and the database triggers refuse overlapping dates (overlap rules are checked by backend tests).
- A guest books and pays in under 2 minutes.
- Staff see every booking and payment without leaving the site.
