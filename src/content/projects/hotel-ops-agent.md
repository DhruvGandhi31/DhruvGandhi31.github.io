---
title: Hotel Ops Agent
order: 9
main: false
dates: October to December 2026
repo: https://github.com/DhruvGandhi31/Hotel-Ops-agent
line: Checks a hotel's supplier invoices against what was ordered and what arrived, then asks a person to approve them.
status: Finished, but only tested on made-up invoices.
tools: n8n, PostgreSQL, Python, Ollama, Docker Compose
---

An AI model on my laptop reads each invoice. The comparing is done in SQL, because the sums have to be exact.

My first full test got 86.8% of the invoice lines right, and I was aiming for 90%. The model wasn't the problem. The tool that pulled the text out of each PDF was running the columns together. With that replaced, it got 99.2% right (892 of 899 lines) on a new set of invoices.
