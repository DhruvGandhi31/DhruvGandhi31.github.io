---
title: Distributed Key-Value Store
organisation: Personal project
dates: July to November 2026
order: 80
kind: project
project: distributed-key-value-store
---
- Wrote the Raft consensus protocol from scratch in Go.
- Runs as three replicas on Kubernetes on Google Cloud, with a live dashboard.
- Elects a new leader in about 0.3&nbsp;s (median of 20 trials, three servers on my laptop).
