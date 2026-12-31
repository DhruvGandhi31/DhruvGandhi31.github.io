---
title: TicketFlow
order: 7
main: true
dates: August 2026
repo: https://github.com/DhruvGandhi31/TicketFlow
line: A ticket-booking backend that won’t sell the same seat twice.
status: Second of nine phases done
tone: brown
sim: seats
simTitle: Race for one seat
tools: C#, .NET 10, ASP.NET Core, Entity Framework Core, PostgreSQL, YARP, Docker Compose
---

## The problem

Two people press "reserve" on the same seat at the same moment. If the server checks that the seat is free and then marks it as taken, both checks can pass before either mark lands. Now two people own seat A7. The gap between checking and marking is the whole problem.

## What I built

A backend in C# and .NET. It started as one application, and I then split it into two services: one owns events, the other owns seats. Each has its own database. A gateway sits in front, so a client only needs one address.

A seat goes from available, to held, to booked. A hold lasts ten minutes, which is long enough to pay.

<!-- diagram -->

Reserving is a single database update that says "hold this seat, if it's still available". The database lets one request change the row. The other finds nothing left to change, and gets a "409 Conflict" reply.

## One decision

I gave each service its own database, with no links between them. Seats can now change without touching events, and neither can quietly depend on the other's tables.

Some things got worse. Listing events used to show how many seats were left, and now it can't, because that number lives in the other service. The seats service also can't check that an event exists before creating seats for it. It trusts whoever is asking. Both need the services to talk to each other, which is the next phase.

## One bug

I wrote a test that sends ten reservations for one seat at the same instant. One should win. None did.

The booking code was fine. The test was wrong. To keep it quick, I'd used an in-memory SQLite database, with all ten requests sharing one connection. That connection isn't safe to use from several threads, and instead of raising an error it gave wrong answers. Now each request opens its own connection to the same in-memory database. One wins, and nine get a conflict.

## Results

- In the ten-way race, exactly one reservation succeeds and nine are refused.
- All 11 tests pass, and they run on every push.
- I ran the whole stack in Docker Compose and booked a seat through the gateway, from creating the event to the final booking.

The race test runs on SQLite, while the real services use PostgreSQL. The booking code is the same, but the test suite doesn't run that race against PostgreSQL yet.

## What isn't done

There's no payment, no user account and no website. If a hold expires, the seat can't be booked, but nothing puts it back on sale either. Someone has to release it. The services don't talk to each other yet. gRPC, RabbitMQ, Redis and Kubernetes are all planned, and none of them are in the code.
