---
title: FedSSL Unlearning
order: 8
main: true
dates: October to December 2026
repo: https://github.com/DhruvGandhi31/FedSSL-Unlearning-Testbed
demo:
  href: https://github.com/DhruvGandhi31/FedSSL-Unlearning-Testbed/blob/main/report/main.pdf
  label: Read the report (PDF)
  note: The report is my own write-up. It hasn’t been peer reviewed.
line: Tests whether an AI model can really forget one computer’s data after learning from it.
status: Finished, on a small scale
tone: sand
sim: forget
simTitle: Make it forget
tools: Python, PyTorch, CUDA, NumPy, Matplotlib, pytest, LaTeX
---

## The problem

Federated learning trains one model across many computers without collecting their data in one place. If a computer leaves and wants its data forgotten, you can train again without it, which is slow. Or you can use a shortcut that tries to remove its influence.

There's a catch. Most real data has no labels, so the shared model often labels it for everyone. What one computer taught the model can then end up in what all the others learn. I wanted to know if that makes it harder to forget.

## What I built

A testbed that simulates ten computers on one laptop GPU. One of them holds 450 of the 500 labelled airplane photos. The other nine share the last 50, plus 3,950 airplane photos with no label.

<!-- diagram -->

I train the model, remove that one computer with two published methods, and compare the result with a model that never met it. Every run also has a twin that ignores the unlabelled photos. Nothing else about the twin is different.

## One decision

At first, the computer that leaves held every airplane label. That was the cleanest test, and it didn't work. The shared model never learned airplanes at all, because averaging it with the others wiped them out every round. So I gave the other computers a tenth of the labels.

The cost is a messier question. The others now know a little about airplanes themselves, so "forgotten" can't mean zero. It means no better than a model trained without that computer.

## One bug

One of the methods starts by subtracting the computer's last update from the model. My code also subtracted it from a set of variances, which can never be negative. In two runs, one of the 1,808 values went below zero, and that was enough to reduce the model to guessing.

The final numbers looked fine, because the clean-up rounds quietly repaired the damage. I now work those values out again from the remaining computers' data, and I repeated every run that used the method.

## Results

These are averages of three runs on CIFAR-10, a standard set of small photos. Each one is how much better the model is at airplanes than one that never met the computer.

- Before forgetting, it was 20.8 points better.
- After forgetting, with the old model still labelling photos, 18.3 points were left. All three runs agreed.
- With no labelling during the clean-up, 1.9 points were left on average, but the runs ranged from 5 below to 12 above. It also cost 2 to 3 points of overall accuracy.
- The second method did remove airplanes, but it broke the model. Overall accuracy fell by 11 to 41 points.
- The twins had nothing left. They had already lost airplanes before I removed anything, though.

So if you want a model to forget, don't let the old one label anything in the meantime. Three runs support that direction. They don't settle the size.

## What isn't done

This is one set of photos, one kind of object, one way of splitting the data and three runs. It needs more of each.

I also only measured accuracy. A model could pass this test and still give away whose data it saw. The most useful next step is to block the shared model's airplane labels during training, which would test directly whether they carry the memory.
