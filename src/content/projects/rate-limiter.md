---
title: Rate Limiter
order: 3
main: true
dates: May to December 2026
repo: https://github.com/DhruvGandhi31/Rate-Limiter-Middleware-Service
line: Stops any one user from flooding a service, even when several servers share the work.
status: Working, with one known bug
tone: taupe
sim: bursts
simTitle: Find the loophole
tools: Go, Redis, Lua, Prometheus, Docker Compose, GitHub Actions
---

## The problem

Most online services cap how often you can call them, so one busy client can't use up everything. Counting is easy on one server. With several, each sees only some of the requests, so they need to share a count.

Sharing it is where the mistakes happen. If two servers both read "nine so far" at the same moment, both allow a tenth request, and eleven get through.

## What I built

A service written in Go that answers one question: is this request allowed? Other programs can ask it over HTTP, or a Go program can build it in directly.

<!-- diagram -->

You write rules in a short file. Each one says who is being counted, what the limit is and which of three algorithms to use. They disagree about what "ten a minute" means, which is what the simulation above shows.

It also reports its own traffic, refusals and errors to Prometheus.

## One decision

All the counting happens inside Redis, in short Lua scripts. Redis runs one script at a time from start to finish, so two servers can't read the same count and both act on it. The usual alternative is a lock that servers take in turns. That adds another thing to go wrong, such as a server dying while it holds the lock.

It has two costs. Every request needs a trip to Redis, so if Redis is down, the limiter can't count. You have to choose in advance whether that means refusing everyone or letting everyone in. The default is to refuse.

The other cost is in testing. My quick tests use an in-memory stand-in for Redis, so the same logic exists twice, once in Lua and once in Go.

## One bug, still open

A rule can count requests by IP address. When a request comes through a proxy, the original address is in a header called `X-Forwarded-For`, so my code reads that first.

The trouble is that anyone can write that header. A caller who makes up a new address for every request gets a fresh allowance for every request, so the limit never applies to them.

The fix is to believe the header only when it comes from a proxy you've listed. I haven't made it yet. Until then, count by API key.

## Results

- One copy handled 7,919 requests a second. Half were answered within 2.3 ms, and 99% within 5.7 ms.
- That was 10,000 requests, 20 at a time, with everything on my own computer, including Redis.
- When 50 requests arrive at once, exactly the limit gets through, for all three algorithms. That test uses the stand-in, not Redis.

## What isn't done

I haven't measured several copies running together, which is the case it's built for. The 50-at-once test should also run against real Redis. Both come after the bug above.
