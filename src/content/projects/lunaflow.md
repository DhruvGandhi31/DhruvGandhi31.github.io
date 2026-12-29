---
title: LunaFlow
order: 2
main: true
dates: September to November 2026
repo: https://github.com/DhruvGandhi31/Lunaflow
line: A test network for places where the connection is supposed to drop, like the far side of the Moon.
status: Four of seven milestones done
tone: sand
sim: relay
simTitle: Overfill the relay
tools: Python, Bash, NASA ION-DTN, Linux (WSL2)
---

## The problem

The internet assumes there's a path from one end to the other right now. Around the Moon there often isn't. A probe on the far side talks to a relay when the relay passes overhead, the relay holds the data, and Earth gets it later. This is called delay-tolerant networking, and the timetable of who can talk to whom is known in advance.

Standard routing on that timetable aims for the earliest delivery. It doesn't look at how full a relay is or how much battery it has left. I want to find out whether managing both together helps. First I needed a network I could measure.

## What I built

A testbed on ION, NASA's open-source implementation of these protocols. You describe the network in one JSON file: nodes, contact windows, data rates and storage. The generator turns that into a full set of ION configurations and boots every node on one computer. The largest network so far has 17 nodes. A second tool sends tagged traffic, samples how full each relay is, and writes the results to CSV.

<!-- diagram -->

## One decision

To see how full a relay is, I ask ION for its storage totals every two seconds. The more obvious tool lists every stored bundle. It prints each payload as hex, which is slow, and stopping it partway left a node locked up during development. Totals are quick and safe. The cost is that I can see how full a relay is, but not which bundles are in it.

## One bug

My storage limit didn't limit anything. I had capped each relay by setting the size of its memory heap, and the relays never filled up.

The reason was in ION's source. Any bundle over 560 bytes that arrives by UDP goes to file storage instead, and file storage has a default limit of 1 TB. Every bundle I sent was bigger than 560 bytes. The generator now closes off file storage and sizes the memory pools directly. The relays fill up now, as intended.

## Results

Once a relay could fill, it did something I didn't expect. It didn't drop the extra bundle and carry on. Its receiver shut down, and it was deaf for the rest of the run.

In that run, three probes offered 4.5 MB to a relay that turned out to hold about 3 MB. The receiver died 31 seconds in. All 58 bundles sent before then arrived. All 32 sent after were lost, and the senders still counted them as sent. That's one run, over UDP. Other transports may behave differently.

In a smaller test that stayed under the limit, 30 of 30 bundles arrived.

## What isn't done

The part the project is named for. The controller that would manage energy and congestion together isn't built, so I can't claim it improves anything. Next is a baseline: standard routing when every node wakes up at once with a full buffer. Then the controller, then a comparison over repeated runs.
