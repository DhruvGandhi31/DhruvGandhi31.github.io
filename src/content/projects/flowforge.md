---
title: FlowForge
order: 5
main: true
dates: December 2026
repo: https://github.com/DhruvGandhi31/FlowForge
line: Runs automation jobs on AWS, with firm limits on what each one can do and how long it can take.
status: Two of five milestones done
tone: pale
sim: limits
simTitle: Sabotage a job
tools: Python, AWS (Step Functions, Lambda, API Gateway, DynamoDB, S3), Terraform, FastAPI, Pydantic, GitHub Actions
---

## The problem

Useful scripts tend to start on somebody's laptop. They run with that person's own access, nobody has reviewed what they're allowed to do, and there's no record of what ran. If one gets stuck in a loop, nothing stops it.

Giving everyone access to the cloud account only moves the risk. Sending every job through one team creates a queue. FlowForge sits in between.

## What I built

You describe a job in a short file: its steps, which tasks it may use, how many AI calls it gets and how long it may run. FlowForge checks the file, then freezes it as a version that can't be changed.

<!-- diagram -->

When a run starts, AWS Step Functions takes the steps one at a time. A worker checks the limits again before each step, runs it and saves the output. A final step writes down how the run ended, whether it passed or failed.

It's all defined in Terraform, and each part has its own narrow set of permissions.

## One decision

The worker doesn't trust the check made when the job was registered. Every version has a fingerprint of its contents, and each run remembers the one it started with. Before each step, the worker compares the two and checks the task is still allowed. If anything has changed, the step is refused.

The cost is that the same rules are enforced in two places, and every step needs an extra trip to the database. You also can't fix a typo in a registered job. You have to register a new version.

## One bug, still open

Every run is supposed to end with a recorded result. One kind doesn't.

The step that records the ending is part of the same Step Functions run as everything else. If that run is stopped by hand, or hits its own time limit, the recording step goes down with it. The job then says "running" forever.

For now, I'd close it by hand with a command from the runbook. The proper fix is a separate check for runs that never finished, planned for the next milestone.

## Results

- I deployed it to AWS in Sydney and ran the example job three times. All three finished. The first took 2.19 seconds, and the other two took about half a second each.
- A request without a valid AWS signature was refused.
- The tests run on every pull request, against stand-ins for AWS.

The example job uses made-up security events. Three runs show that the path works. They don't say anything about speed under load.

## What isn't done

There's no real AI in it yet. A stand-in returns placeholder text until the fourth milestone. There are no retries either, so a brief AWS error fails the whole run. Schedules, a human approval step, a login and a web page are all planned, and none of them are built.
