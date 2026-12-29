---
title: Distributed Key-Value Store
order: 1
main: true
dates: July to November 2026
repo: https://github.com/DhruvGandhi31/Distributed-Key-Value-Store
demo:
  href: https://kvstore-launcher-142217641600.us-central1.run.app
  label: Open the live dashboard
  note: The servers sleep when nobody is using them, so the first visit takes one to two minutes.
line: A database that keeps working when one of its three copies goes down.
status: Running on Google Cloud
tone: brown
sim: raft
simTitle: Cut off a server
tools: Go, Docker, Kubernetes (k3s), Google Cloud, Prometheus, GitHub Actions
---

## The problem

Keep one copy of your data and you lose it when the machine dies. Keep three and you have a new problem: the copies have to agree, even while one of them is unreachable or coming back with old information. The agreement part is called consensus. It's what etcd does underneath Kubernetes. Most projects import a library for it. I wrote it myself.

## What I built

Three servers, each with a full copy of the data. They elect a leader, and every write goes through it. A write only counts once a majority has it on disk. I wrote the protocol, Raft, from the paper in Go without a Raft library: elections, replication, crash recovery and log compaction. Around it there's an HTTP API, a client that finds the leader by itself, a command-line tool, Prometheus metrics and the dashboard. It runs on Kubernetes on a Google Cloud VM.

<!-- diagram -->

## One decision

One goroutine owns all of the Raft state. Requests and messages from other servers reach it over channels, so every change happens in a single order. The usual alternative is shared state behind locks. This way there are no lock-ordering bugs, and the code reads much like the paper does. It costs a channel hop on every request.

## One bug

I stopped all three servers and started them again. The data was safe on every disk, but reads came back empty.

A restarted server doesn't know which entries were committed. Raft also stops a new leader from directly committing entries left over from an earlier term. So the leader sat there with the data on its disk, waiting for a new write that would let it commit everything before it. Nobody was writing, so nothing came back.

The fix is the one etcd uses. Each new leader immediately writes an empty entry for its own term, and committing that commits everything underneath it. The test I added simulates a full restart of three servers and never sends a write.

## Results

Measured on a three-server cluster on my laptop (Intel i7-13650HX, SSD), over two runs:

- A new leader takes over in 0.29 to 0.36 s, the median of 20 trials in each run. The worst was 1.26 s.
- A write takes 2.7 to 5.0 ms at the median, including reaching disk on a majority.
- Eight clients at once get roughly 370 to 475 writes a second. With 32 clients that drops to between 150 and 200, because every write gets its own disk flush and its own round of messages.

There are 82 tests covering 77% of statements. They run with Go's race detector on every push.

## What isn't done

All three copies run on one virtual machine. The store survives losing a server process, not losing the machine. A follower that has been cut off will also answer reads with old data until it reconnects. Up-to-date reads, batched writes, changing the cluster size and TLS are planned, not built.
