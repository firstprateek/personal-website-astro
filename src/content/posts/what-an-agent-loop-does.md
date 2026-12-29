---
title: What an agent loop actually does
date: 2026-12-29
description: I designed a small terminal chat app that calls tools through a local model. The loop itself is short, and most of the thinking went into how it stops.
draft: false
---

I use coding agents every day, and I couldn't have told you exactly what happens between my prompt and the answer. So I designed a small chat app for the terminal, had Claude write the code, and connected it to a local Qwen model and [my AI news server](/writing/building-an-ai-news-mcp-server/).

The core is a loop:

```ts
messages.push(userMessage);
while (true) {
  const reply = await model.send(messages, tools);
  messages.push(reply);
  if (reply.toolCalls.length === 0) break;
  for (const call of reply.toolCalls) {
    messages.push(await runTool(call));
  }
}
```

The loop doesn't understand my prompt. It sends the messages to the model, runs whatever tool the model asks for, adds the result and goes around again. When the model answers without asking for a tool, it's done.

## Stop, pause or carry on

That `while (true)` can run forever. I listed the model finishing, a permission request and running out of tokens as reasons to stop, and only the first was quite right.

Asking for permission is a pause. The loop waits, and if I say no, it tells the model I declined and carries on. Tokens are really two limits. A bigger app would summarize the chat when the context window fills up and carry on. This one only enforces a total budget, and stops when it's gone.

I had missed the step limit completely. A model that keeps searching with slightly different words never says it's finished, so the app stops after ten rounds. Each way out reports its reason, so it never just goes quiet.

## Asking permission

I wanted three modes: ask, auto and bypass. Deciding what each should do with every tool felt messy until I split it into two questions. How risky is this call? How much risk does this mode accept without asking?

Reading from a server I've reviewed is low risk, and adding something is medium. Anything destructive, unlabelled or from a server I haven't reviewed is high. The modes are then one small table. One rule sits above it: once a chat holds both private data and text from strangers, any tool that could send data out has to ask, even in bypass.

## Talking to the screen

The loop has to show progress while it's still running. My first draft used publish and subscribe with message IDs, which is what you'd need if the UI ran in another process. In one process, two functions are enough: `onEvent` for updates, and `askUser`, which returns a promise with the answer. I can put a web page behind the same two functions later.

## When something breaks

I send each failure to whoever can fix it. If the model asks for a tool that doesn't exist, it gets the error and the list of real tools, and usually corrects itself. If a server crashes, the app restarts it and retries, but only when repeating the call is safe. If the model itself stops responding, that one comes to me.

In the first real run, it listed the latest OpenAI news, and when told to save the first item, it printed the exact call and waited for a yes before writing anything.
