# Use-case diagram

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

    UC5 --- Bank
    UC4 --- Mail
    UC10 --- AI
    UC19 --- AI
```

**Inheritance of actors:** a Guest can do everything a Visitor can; Staff can do everything a Guest can; Admin can do everything Staff can.

**Includes:** *Book rooms and pay* includes *Search free rooms*; *Write a room review* (with up to 3 photos) is possible only after a completed stay. A visitor can save favourites in the browser; after login they move to the account.
