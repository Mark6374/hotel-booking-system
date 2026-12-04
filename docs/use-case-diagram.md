# Use-case diagram

**Author:** 23B070994 (Meruyert Adiletkyzy) — project manager, business and system analyst

Step-by-step use cases and their tests: [testing/use-cases.md](../testing/use-cases.md), [testing/test-cases.md](../testing/test-cases.md).

```mermaid
flowchart LR
    Visitor[👤 Visitor]
    Guest[👤 Guest]
    Staff[👤 Staff]
    Admin[👤 Admin]
    Bank[🏦 Bank - simulated]
    Mail[✉️ E-mail service]
    AI[🤖 AI assistant]

    subgraph System[Hotel Booking System]
        UC1([Search free rooms])
        UC2([View room details and reviews])
        UC3([Sign up / log in])
        UC4([Reset password])
        UC5([Book rooms and pay])
        UC6([Download PDF receipt])
        UC7([View and cancel my bookings])
        UC8([Write a room review])
        UC9([Edit profile and photo])
        UC10([Support chat])
        UC11([Manage bookings and rooms])
        UC12([Check guests in and out])
        UC13([View statistics])
        UC14([Answer support chat])
        UC15([Moderate reviews])
        UC16([Manage accounts and roles])
        UC17([Change room prices])
        UC18([Save favourite rooms])
        UC19([Ask the AI assistant, also by voice])
        UC20([View AI assistant statistics])
        UC21([Manage places near the hotel])
        UC22([Use a promo code])
        UC23([Manage promo codes])
    end

    Visitor --- UC1
    Visitor --- UC2
    Visitor --- UC3
    Visitor --- UC4
    Guest --- UC5
    Guest --- UC6
    Guest --- UC7
    Guest --- UC8
    Guest --- UC9
    Guest --- UC10
    Staff --- UC11
    Staff --- UC12
    Staff --- UC13
    Staff --- UC14
    Admin --- UC15
    Admin --- UC16
    Admin --- UC17
    Admin --- UC20
    Admin --- UC21
    Guest --- UC18
    Visitor --- UC19
    Guest --- UC22
    Admin --- UC23

    UC5 --- Bank
    UC4 --- Mail
    UC10 --- AI
    UC19 --- AI
```

**Inheritance of actors:** a Guest can do everything a Visitor can; Staff can do everything a Guest can; Admin can do everything Staff can.

**Includes:** *Book rooms and pay* includes *Search free rooms*; *Use a promo code* is an optional step of *Book rooms and pay* (10% off from 7 nights is applied without a code); *Write a room review* (with up to 3 photos) is possible only after a completed stay. A visitor can save favourites in the browser; after login they move to the account.

## Use case → requirement

| Use case | Actor | Requirement |
| --- | --- | --- |
| UC1 Search free rooms | Visitor | FR-01, FR-06 |
| UC2 View room details and reviews | Visitor | FR-02 |
| UC3 Sign up / log in, UC4 Reset password | Visitor | FR-04 |
| UC5 Book rooms and pay | Guest | FR-03 |
| UC6 Download PDF receipt, UC7 View and cancel my bookings | Guest | FR-05 |
| UC8 Write a room review | Guest | FR-08 |
| UC9 Edit profile and photo | Guest | FR-18 |
| UC10 Support chat, UC14 Answer support chat | Guest, Staff | FR-10 |
| UC11 Manage bookings and rooms, UC12 Check guests in and out | Staff | FR-07 |
| UC13 View statistics | Staff | FR-16 |
| UC15 Moderate reviews | Admin | FR-08 |
| UC16 Manage accounts and roles, UC17 Change room prices | Admin | FR-17 |
| UC18 Save favourite rooms | Guest | FR-09 |
| UC19 Ask the AI assistant, also by voice | Visitor | FR-11, FR-12, FR-14 |
| UC20 View AI assistant statistics | Admin | FR-15 |
| UC21 Manage places near the hotel | Admin | FR-13 |
| UC22 Use a promo code | Guest | FR-19 |
| UC23 Manage promo codes | Admin | FR-19 |
