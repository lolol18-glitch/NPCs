# CERTIFIED NPCs: website and bot

## 1. Discord
1. Open the Discord Developer Portal, pick your bot, then **Bot**.
2. Make sure the bot is in your server.
3. In Discord, turn on Developer Mode, right-click your server and **Copy Server ID**.

## 2. Railway
1. Put this folder in a **private** GitHub repo and create a Railway project from it.
   (Or run `railway up` from this folder with the Railway CLI.)
2. Add a **volume** to the service, mounted at `/data`. Without it, comments are wiped on every deploy.
3. Add these variables:

| Name | Value |
|---|---|
| `DISCORD_TOKEN` | your bot token (never put it in the code) |
| `GUILD_ID` | your server ID |
| `ADMIN_KEY` | a long password you make up, for deleting comments |
| `DATA_DIR` | `/data` |

4. Under the service's networking settings, generate a public domain. That is your website.

## Using it
- The logs should show `Bot online as ...`.
- To delete comments, open `https://your-domain/#admin`, reload, and enter your `ADMIN_KEY`.
- The bot only supplies the member and online counts.
- Keep only one copy of this service running.
