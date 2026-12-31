---
title: FarmLink
order: 10
main: false
dates: Semester 2, 2026
repo: https://github.com/DhruvGandhi31/FarmLink-app
line: A phone app that helps farmers sell or donate surplus produce to nearby charities before it spoils.
status: University project. The code is coursework, so the repo has the write-up and demos only.
tools: React Native, Expo, TypeScript, Firebase, Python, FastAPI, PyTorch, Docker, Google Cloud Run
---

Built by a team of four. I did the data layer, the security rules and the AI service. My three teammates built the screens.

The AI service looks at a photo of the produce and estimates how fresh it is. It runs on Google Cloud and shuts down when nobody's using it, which saves money but means 40 to 50 seconds to start again. So the app wakes it when a farmer signs in, and it's usually ready by the time they take a photo.
