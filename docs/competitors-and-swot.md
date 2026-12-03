# Competitor analysis and SWOT

**Author:** 23B070994 (Meruyert Adiletkyzy) — project manager, business and system analyst

## Competitors

| | Booking.com | Airbnb | Hotel's own site on a ready template (e.g. Wix / Tilda + booking form) | **Our system** |
|---|---|---|---|---|
| Who it is for | travellers, all hotels | travellers, private hosts | one hotel | one hotel |
| Real-time free rooms | yes | yes | often no: a form or a phone number | yes, from the hotel database |
| Commission for the hotel | yes, for every booking | yes, for every booking | no | no |
| Hotel owns guest data | partly | partly | yes | yes |
| Front-desk tools (check-in/out, rooms in repair) | no, needs a separate PMS | no | no | yes |
| Revenue and occupancy statistics | for the platform's bookings only | for the platform's bookings only | no | yes, all bookings |
| Languages | many | many | depends | English, Russian, Kazakh |
| Support chat with the hotel | yes | yes | sometimes | yes, plus AI assistant (text and voice) |
| Reviews with photos, favourites | yes | yes | no | yes |
| Price | commission | commission | monthly fee | free (own server) |

**Conclusion:** the big platforms bring many guests but take a commission and keep the guest relationship.
Ready-made site builders are cheap but do not know which rooms are free. Our system is the hotel's own booking site and front-desk tool in one, without commission.

**What guests told us.** In the Customer Development survey (25 travellers) 16 book through aggregators such as Booking.com and Ostrovok, yet they rate booking today at 2.84 out of 5. The most named pain points are hidden fees, waiting for a manager to confirm, unclear cancellation and fake or outdated photos. These are exactly the points where a direct hotel site can win ([custdev-survey.xlsx](custdev-survey.xlsx)).

## SWOT

| **Strengths** | **Weaknesses** |
|---|---|
| No commission; the hotel owns its data | Unknown brand: guests do not find it like Booking.com |
| One database transaction: no double booking | Payment is simulated, no real bank yet |
| Roles: guest, staff, admin in one system | Works for one hotel only |
| Three languages, dark theme, mobile layout | Small team, limited time for testing on real devices |
| Statistics and PDF receipts built in | |

| **Opportunities** | **Threats** |
|---|---|
| Connect real online payment through a bank | Big platforms with large marketing budgets |
| Telegram bot and e-mail reminders for guests | Guests trust well-known platforms more |
| Hotel map, more hotels (a chain) | Security attacks on accounts and payments |
| Publish the hotel on Booking.com too and sync availability | Legal rules for personal data and payments |

## Strategy from the SWOT

| | How we respond |
| --- | --- |
| Strengths × Opportunities | Use the commission-free model and the single transaction to offer a transparent final price and instant confirmation, the two things guests asked for most |
| Weaknesses × Opportunities | Real online payment through a bank is the first item of the next release; support for more hotels comes after it |
| Strengths × Threats | Account protection (hashing, lock after 5 tries, rate limits) and role checks answer the security threat; verified-stay reviews with admin approval build trust |
| Weaknesses × Threats | Keep listing on the big platforms for reach while moving repeat guests to the direct site |
