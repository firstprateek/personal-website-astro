---
title: The parts of MCP authorization I kept mixing up
date: 2026-12-29
description: Who sends what to whom when an app connects to an MCP server, and two attacks that sound alike.
draft: false
---

I read the authorization and security pages of the [MCP spec](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization) and still kept mixing up token passthrough and the confused deputy, so I wrote down the explanation I wish I'd had.

## Connecting an account

There are five actors: you, your browser, the app, the MCP server, and the authorization server that issues tokens. The model isn't one of them and should never see a token.

1. The app asks the MCP server for its tools, without a token.
2. The server answers 401 and says where its authorization details are.
3. The app makes up a random secret and keeps it. It opens your browser at the authorization server with a hash of that secret, the permissions it wants, and the MCP server the token is for.
4. You sign in there and approve. The app never sees your password.
5. The authorization server sends your browser back to the app with a short-lived code.
6. The app sends the code, the original secret and the MCP server's address straight to the authorization server. It hashes the secret, compares it with step 3, and returns a token meant for that MCP server only.
7. The app asks for the tools again, this time with the token.

The code travels through the browser, where it could be stolen. A thief who has it still doesn't have the secret, so it's no use to them. That's all PKCE is. The app should also check that the reply came from the authorization server it started with, when the server says who it is.

Disconnecting needs more than deleting the app's copy, because the token would still work for anyone who had it. Revoking tokens is part of OAuth rather than the MCP spec, but if the authorization server supports it, the app should do it.

## Token passthrough

Suppose a GitHub MCP server receives a token that was issued for GitHub's API, and simply forwards it. The server never checked that the token was meant for it. Now any GitHub token, from any app, works there, and GitHub's logs can't tell who was really calling.

The spec forbids it. An MCP server must check that each token was issued for that server, and it has to get a separate token, on your behalf, to call GitHub.

## The confused deputy

Here every token is valid, and what gets reused is your consent. Some MCP servers sit in front of a service like GitHub and use one fixed client ID with it, whichever app is calling. You connect once with an app you trust, and GitHub's login page remembers in a cookie that you approved that client ID.

An attacker then registers their own app with the MCP server, using their own address as the place to send codes, and gets you to click a link. GitHub sees the familiar client ID and the cookie, and skips the consent screen. The MCP server finishes the flow and sends its code to the attacker, who can now act as you.

The server is the deputy. It has real authority and was tricked into using it for the wrong party. The fix is for the MCP server to ask for your consent itself, once per app, before it sends you to GitHub. It also has to match the return address exactly against the one that app registered, and tie the rest of the flow to your browser session with a random one-time value that it sets only after you approve.

## Telling them apart

The way I separate them now is that token passthrough is a token accepted by the wrong service, while a confused deputy is your consent used for the wrong app.

There's a simpler bug nearby. MCP no longer has sessions, so a server that needs to remember something between calls hands out an ID like `cart_123`. Knowing that ID proves nothing. The server still has to take the user from the verified token and check that the cart belongs to them. The spec calls this state handle hijacking.

I read the 2026-07-28 revision, which made the protocol stateless and deprecated Dynamic Client Registration, the feature that lets an attacker's app register itself. The confused deputy still applies to servers that keep supporting it. Older tutorials will look different.
