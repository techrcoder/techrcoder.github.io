---
title: "Running AI on my own Mac"
description: "I went back to a chatbot I made in May 2023 and compared it with Qwen, an open model from Alibaba that runs on my laptop."
og_image: "/assets/images/journal/asky-2023-960.webp"
lastmod: "2026-12-22"
sort_date: "2026-12-22"
datetime: "2026-12-22"
card_date: "2026.12.22"
display_date: "Dec 22, 2026"
time_tag: true
teaser: "I went back to my 2023 chatbot, then tested how much a small open model from China can do on my laptop."
tags: ["AI / ML", "Coding"]
card_image:
  src: "/assets/images/journal/asky-2023-card.webp"
  alt: "Replies from my original and retrained 2023 chatbots: i don t know, and sure"
  width: 840
  height: 560
arrow_hidden: true
link_list:
  - text: "Open my projects ↗"
    url: "/projects.html"
form: "chat"
---

In May 2023, when I was in high school, I trained two small chatbots. One learned from movie dialogue and the other from a set of written instructions and answers. I was just curious and wanted to see what was going on with AI. This week I found the project on an old drive and got the movie bot running again. Asked for the capital of France, it said, “i don t know .”

The second bot was broken. The code split its training text into letters instead of words, so all it could do was spell. I worked with Claude to fix that, then trained a new version on both sets of data for 15 minutes on my Mac. It got Paris right, but only because that question was in its training data. Asked for the chemical symbol for gold, it said “the common type used in the sentence is a large elephant .”

Then I downloaded Qwen3.5 4B, a small model made by the Chinese company Alibaba. Its weights are open, which means anyone can download the model itself and run it. The version I used is about 3 GB, and it answers on my laptop without sending anything to a server. To compare everything, I had Claude write 180 questions on things like facts, math, reading, and code. My original bot got 0, the retrained one got 2, and Qwen got 152. Apple’s built-in model, which was already on my Mac, also got 152.

How I asked made a big difference. When the math questions told the models to end with just the number, Qwen and Apple’s model each got 1 out of 12. When I let them show their work on the same questions, they both got all 12.

I wanted to use Qwen for something real, so I started building Asky, a Mac app that answers questions from my own notes. The first version used fixed rules to decide when to search, and it went through my notes when I typed “Hi there, how are you doing.” I didn’t like that. I asked for the model to decide for itself when it needs my notes, while the code around it sets the limits and checks the answers. People call that code a harness, and most of the fixes to Asky so far have been in the harness, since the model itself hasn’t changed.

<figure>
  <img src="/assets/images/journal/asky-2023-960.webp" srcset="/assets/images/journal/asky-2023-480.webp 480w, /assets/images/journal/asky-2023-960.webp 960w" sizes="(min-width: 720px) 680px, 100vw" width="960" height="406" loading="lazy" alt="Asky, my notes app, answering a question about a made-up call, above the replies from my 2023 chatbots">
  <figcaption>A sample Asky screen with made-up notes. The gray box is where my 2023 chatbots reply to the same question.</figcaption>
</figure>

On 30 new questions about my notes, Qwen got 16 right. I also tried the 9B version, which is about twice the size, and it got 18. It was also slower, and one answer took more than four minutes. My laptop has 16 GB of memory, and at one point Qwen and my other open apps used so much of it that macOS refused to run Apple’s model for a while. I’m keeping the smaller one for now while I work on the harness and figure out how to get more out of the thinking the larger models can do. I also want to try other model families.

For my own classes I use Claude with my second brain, the notes I keep on my courses and projects, so it already has the context when I ask it something. A lot of students use ChatGPT. In a [RAND survey from December 2025](https://www.rand.org/news/press/2026/03/student-use-of-ai-for-homework-rises-as-concerns-grow.html) of students aged 12 to 29, 53% used ChatGPT for school and 28% used Gemini. I haven’t run my tests on either of those yet, but I did compare Qwen with two Claude models on jobs like sorting files and pulling contacts out of emails. On 12 jobs Qwen hadn’t seen before, it finished 8, even with a harness built to help it. Both Claude models finished all 12 with a much simpler one. Qwen handled all six everyday jobs and only two of the six harder ones, and in one earlier run it deleted a file and then told me nothing had been deleted.

For now, local AI is still something I’m testing, and I use Claude for my actual work. I don’t want to depend on it for everything, though. I’d like to have a setup ready for when I get new hardware or the models and software get better, so I can start moving some of that work onto my own computer.

Next I want to train Qwen on the kind of work I do. I could have it copy Claude’s answers, but I’d rather let it practice on my real requests and learn only from the attempts that pass a check. I’ll run the same 30 questions afterward and see if it beats 16.
