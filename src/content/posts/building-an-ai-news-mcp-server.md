---
title: Building an MCP server for AI news
date: 2026-12-29
description: Claude wrote most of the code and I made the design decisions. The interesting ones were about stale news, partial failures and what the server should refuse to save.
draft: false
---

I wanted one place to ask what's new from OpenAI, Claude's blog and YouTube channel, and Ars Technica, so I built a small MCP server for it. Claude wrote most of the code. I spent my time on the design, and I'm glad, because that's where I got things wrong.

It has three tools. `list_news` and `search_news` read, and `save_article` adds to a reading list. All of the sources have RSS or Atom feeds, even the YouTube channel, so there are no logins.

## One shape at the edge

RSS and Atom use different names for the same things, and every site bends the rules a little. One module turns all of it into a single `NewsItem` type, and nothing above it knows feeds exist. It makes no network calls, so its tests run on saved files.

It's also the first place to be suspicious. A feed is text written by someone else. The first version happily accepted a `javascript:` link, so now only web links get through.

## When to refresh

My first idea was to download the feeds once, keep them for an hour, and force a refresh if `list_news` was called more than three times in that hour. The last part doesn't work. One question can make the model call the tool four times, once per source, and that says nothing about whether the news is old.

What I really wanted was a way to ask for the latest, so there's a `refresh` option, limited to once every five minutes per feed.

## When one site is down

If OpenAI's feed fails, the server returns its saved copy along with a list of the sources that failed and how old their data is. The model can then say that OpenAI's news is from three hours ago.

That still counts as a success. It's only an error when there is nothing at all to show, because a model that sees an error may throw away the good results or keep retrying.

## What it refuses to save

`save_article` takes a URL, and that URL might come from hidden text in an article. So the server only accepts URLs it has already returned. Anything else gets an error that says to find the article with `list_news` or `search_news` first.

Saving the same article twice returns `already_saved` and changes nothing. That's friendlier for me, and it means that if a save times out, the model can safely try again.

When I timed it, the first call took about 0.4 seconds and later ones about 2 milliseconds. Next I want to add short AI summaries and a relevance score, using the articles I save as the signal for what I like.
