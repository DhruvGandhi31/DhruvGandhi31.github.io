---
title: netflow-sentry
order: 5
main: true
dates: August to December 2026
repo: https://github.com/DhruvGandhi31/Network-Flow-monitoring-Pipeline
line: Shows which computers are talking to which, across a set of machines, on one dashboard.
status: Tested on my own machine, not yet in the cloud
tone: taupe
sim: streams
simTitle: Add some hosts
tools: Python, gRPC, Protocol Buffers, Docker Compose, Kubernetes, Prometheus, Grafana, Terraform, GitHub Actions
---

## The problem

Every computer can list its own network connections. That's fine for one machine and useless for twenty, because you'd have to log in to each one, and the answer changes while you're reading it. I wanted one live view of the connections across all of them.

## What I built

A small agent runs on each machine. Every five seconds it sends the list of open connections to a central collector over gRPC. The agent keeps one connection open for its whole life, with batches going one way and acknowledgements coming back the other. If the collector restarts, the agents reconnect by themselves.

The collector turns the records into Prometheus metrics, and Grafana draws them. It also learns what's normal for each machine, and raises an alert when the number of connections suddenly jumps or drops. It can archive the raw records too.

<!-- diagram -->

## One decision

By default, the agent reads the operating system's connection table. It doesn't capture packets. That means it runs unchanged on Windows, Linux and macOS, and usually needs no administrator rights.

The cost is that it knows who is connected to whom, but not how much they're sending. A connection that opens and closes between two snapshots won't appear at all.

So I added a second mode that does count bytes and packets. It needs administrator rights, and on a busy link it will miss some. That's why it's a choice and not the default.

## One bug

The packet-counting mode passed its tests, then got a real transfer badly wrong. I sent 1,000,000 bytes, and it counted 154,224.

The capture library was reading packets through a 64 KB buffer. The buffer filled up, and Linux dropped the rest before my code ever saw them. I switched to capturing through libpcap. The next run counted 1,002,036 bytes, and the extra is packet headers. The agent also logs any drops now, so it can't be wrong quietly.

## Results

These come from the project's verification log, not from a benchmark:

- I ran three agents at once and opened 300 extra connections on my laptop. The collector flagged the spike, 1,192 connections where it expected about 780, and the alert fired.
- After I restarted the collector, all three agents were back within about three seconds.
- On a small Kubernetes cluster on my own machine, an agent outside the cluster reconnected after I deleted the collector's pod.

## What isn't done

It has never run on Google Cloud. The Terraform has been planned but not applied, and the deploy workflow has never run. The archive works against a stand-in for Google's storage, not the real thing.

There's no encryption or login between the agents and the collector, so it belongs on a network you trust. That comes first. A batch that's in flight when a connection breaks is lost.
