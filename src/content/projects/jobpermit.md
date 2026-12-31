---
title: JobPermit
order: 6
main: true
dates: December 2026
repo: https://github.com/DhruvGandhi31/JobPermit
line: Runs automation jobs on AWS, with firm limits on what each one can do and how long it can take.
status: Three of five milestones done, the third not deployed yet
tone: pale
sim: limits
simTitle: Sabotage a job
tools: Python, AWS (Step Functions, Lambda, API Gateway, DynamoDB, S3), Terraform, FastAPI, Pydantic, GitHub Actions
---

## The problem

Useful scripts tend to start on somebody's laptop. They run with that person's own access, nobody has reviewed what they're allowed to do, and there's no record of what ran. If one gets stuck in a loop, nothing stops it.

Giving everyone access to the cloud account only moves the risk. Sending every job through one team creates a queue. JobPermit sits in between. It's named after the permit to work used on industrial sites, where a risky job doesn't start until it's been checked and signed off.

## What I built

You describe a job in a short file: its steps, which tasks it may use, how many AI calls it gets and how long it may run. JobPermit checks the file, then freezes it as a version that can't be changed.

<!-- diagram -->

When a run starts, AWS Step Functions takes the steps one at a time. A worker checks the limits again before each step, runs it and saves the output. A final step writes down how the run ended, whether it passed or failed.

Brief AWS errors are retried up to three times. A step that publishes something waits until a person approves it.

It's all defined in Terraform, and each part has its own narrow set of permissions.

## One decision

The worker doesn't trust the check made when the job was registered. Every version has a fingerprint of its contents, and each run remembers the one it started with. Before each step, the worker compares the two and checks the task is still allowed. If anything has changed, the step is refused.

The cost is that the same rules are enforced in two places, and every step needs an extra trip to the database. You also can't fix a typo in a registered job. You have to register a new version.

## One bug

Every run is supposed to end with a recorded result. One kind didn't.

The step that records the ending was part of the same Step Functions run as everything else. If that run was stopped by hand, or hit its own time limit, the recording step went down with it. The job then said "running" forever.

The fix sits outside the run. AWS announces when a run fails, times out or is stopped. A rule now listens for that and calls the recording step directly. If the ending is already written down, the second call changes nothing.

My test plays the part of that rule, against a stand-in for AWS. I haven't yet stopped a real run on AWS to watch it work.

## Results

- I deployed the second milestone to AWS in Sydney and ran the example job three times. All three finished. The first took 2.19 seconds, and the other two took about half a second each.
- A request without a valid AWS signature was refused.
- For the third milestone, I ran 50 jobs on my laptop against the stand-in, with faults added to 40 of them. All 50 ended the way they should: 30 succeeded and 20 failed.

The example job uses made-up security events. Three runs show that the path works. They don't say anything about speed under load.

## What isn't done

The third milestone isn't on AWS yet. That covers retries, schedules, approvals and the bug fix above. There's no real AI in it either: a stand-in returns placeholder text until the fourth milestone, which also brings a login and a web page.
