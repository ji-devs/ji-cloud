# Connect Claude to Jigzi

Claude can make JIGs in your own Jigzi account: built-in activities, Custom Activities, and pictures. You look at the draft and publish it yourself. Other AI apps that can add a remote MCP server work too.
{ .lead }

Want to know how it works inside? Read [MCP server](../architecture/how-it-runs/mcp.md) under Architecture, which has diagrams.

## The address

The address of the server, which Claude calls the *remote MCP server URL*:

| Site | Address |
|---|---|
| Sandbox | `https://ji-cloud-mcp-sandbox-wlv5av7voq-ew.a.run.app/mcp`, and `https://mcp.sandbox.jigzi.org/mcp` once its [domain](../architecture/how-it-runs/mcp.md#its-own-account-and-domain) is set up |
| Production (jigzi.org) | `https://mcp.jigzi.org/mcp`, after the [release](../operations/production-readiness.md#mcp-server) |

## Claude Desktop, claude.ai and the phone app

A connector belongs to your Claude account, so adding it in one of them adds it to all.

1. Open **Customize → Connectors** in Claude Desktop, or [claude.ai/customize/connectors](https://claude.ai/customize/connectors) in a browser.
2. Choose **+ Add**, then **Add custom connector**.
3. Paste the address from the table, with `/mcp` at the end, and choose **Continue**.
4. Name it, for example "Jigzi sandbox". Leave the sign-in method on **OAuth**, with **Automatic registration (DCR)**, and choose **Add**.
5. A Jigzi page opens in your browser. Sign in with your Jigzi account if it asks, check that it says **claude.ai**, and allow it. On sandbox, the browser may first ask for the site's own login: the name is `jigzi`, and the password stays empty.
6. In a chat, open **+ → Connectors** and switch Jigzi on.

Then ask for a JIG, for example: *"Make a JIG about Noah's Ark for kindergarten: a poster with the story, a memory game with the animals, and a small game of your own in which the children bring the animals into the ark."* Claude answers with a link to look at the draft, one to edit it, and one to publish it.

- **Team and Enterprise plans:** an owner adds the connector first, under **Organization settings → Connectors → Add → Custom → Web**. Everybody then finds it under Customize → Connectors, and chooses **Connect**.
- **The free plan** allows one custom connector.
- **To end the access**, remove the app in Jigzi, under Settings → Connected apps. Removing the connector in Claude only makes Claude forget it.
- **Not in `claude_desktop_config.json`:** that file is for servers that run on your own computer.

## Claude Code

```sh
claude mcp add --transport http jigzi https://ji-cloud-mcp-sandbox-wlv5av7voq-ew.a.run.app/mcp
```

Then start `claude`, type `/mcp`, choose jigzi and sign in.

## Pictures and Custom Activities

- **Pictures** can come from Jigzi's library, from your own pictures in Jigzi, or from an AI that draws them.
- **Your own files in Claude Code:** say which file, such as "use `dog.jpg` from my Downloads". Claude uploads it.
- **Your own files in a chat:** Claude sees a picture that you drop in, but usually can't send it on. It gives you a link to **My pictures** in Jigzi (also in the menu under your name). Drop your pictures in there and tell Claude that they're there: it can list them, and use them in every activity.
- **Custom Activities** can use all of these pictures too. Claude Code can build and try one on your computer before it uploads it, which suits bigger ones. The check after an upload takes a few minutes.

## When it doesn't work

| What you see | What to do |
|---|---|
| Claude can't reach the server | Check that the address ends in `/mcp`. `task mcp:smoke TARGET=sandbox` asks the server whether it works |
| It worked, and now asks to sign in again | The app wasn't used for 90 days, was removed in Jigzi, or the password was reset. Connect again |
| "This activity was changed since you read it" | You changed it in the editor meanwhile. Claude reads it again by itself |
