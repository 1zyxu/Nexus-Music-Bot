# Nexus Music

A Discord music bot with a shared voice player, queue controls, playlists, favorites and audio filters. Nexus uses Discord.js, Poru, SQLite and Lavalink 4.

## Start listening

Join a voice channel and run `/play` with a title or YouTube link. Use `/queue` to select a song or browse six tracks per page. The player shows artwork, elapsed time and the next track. Use `/help` for the complete list generated from the loaded commands.

| Command | Purpose |
| --- | --- |
| `/nowplaying` | See the current playback position |
| `/favoriteadd` and `/favoritelist` | Save and browse tracks |
| `/playlistsave` and `/playlistload` | Store and restore a queue |
| `/dj` | Configure role access to music controls |
| `/restrictcommand` | Toggle a channel on the allowlist for a command. Remove the last entry to reopen all channels. |
| `/stats` | Check Discord latency and connected audio nodes |

## Deploy on a Java host

The archive targets Linux x86-64 with glibc, Java 21 or 25, and permission to run child processes. It includes Node 24, native SQLite and canvas bindings, Lavalink 4.3.0 and the YouTube 1.18.2 plugin. The host needs outbound access to Discord and audio providers, including UDP for voice.

1. Build with `npm run build` on a machine with a JDK, Bash, Node, npm, curl, tar, shasum and zip. The build verifies downloaded binaries and uses the npm lockfile.
2. Stop any existing instance. Back up the server root before replacing files. Use a dedicated server directory. Extract `dist/Nexus-server.zip` into the root. Alternatively, upload only `dist/server.jar` and run `java -jar server.jar --extract-only` once. The self-contained launcher expands its Linux runtime into `nexus/` and refuses to overwrite an existing unmanaged installation.
3. Copy `nexus/config.example.yml` to `nexus/config.yml` on the host. Set `discord.token` and the quoted `discord.client_id` from the same Discord application. Keep credentials private. Enable Server Members and Message Content intents for the current client. Give the bot View Channel, Send Messages, Embed Links, Read Message History, Connect and Speak permissions.
4. Start with `java -jar server.jar`. The launcher generates a new local audio password, waits for authenticated readiness on 127.0.0.1 port 2333 and then starts the bot. No public audio port or panel API key is needed.
5. Check the console for the node connection and successful command sync. Verify `/stats`, `/play`, pause, resume, queue and skip in a test voice channel. Send `stop` to the console to shut down both processes.

Startup replaces the application's global command list. Use a dedicated Discord application. Existing guild-specific registrations are managed separately. For an upgrade, stop the server, back up the full directory and replace only `server.jar`. Keep `nexus/.nexus-release`, `nexus/config.yml`, `nexus/database/nexus.db` and `nexus/data/`. The launcher replaces bundled code and dependencies on version changes. Stop both processes before restoring backups.

## Development

Use Node 22.12 or later. Run `npm ci` and `npm test`. The tests exercise command definitions, components, autocomplete, prefix modules, local imports, queue interactions and session restoration without a live Discord token. For a separately running Lavalink instance, copy the configuration template to `config.yml`, match the node credentials and run `npm run dev`. The bundled launcher always selects its private local node.

Spotify resolution, Genius lyrics and webhook reports require their own credentials. Search and playback availability depend on provider access from the host. A successful search alone does not verify voice playback.

### Audio sources

The Java bundle uses the YouTube plugin for search and playback. When a single YouTube result is an NCS release, the bot checks the label's official page for the same video ID. An exact match uses the label's original audio and credits NCS in the player. Other results stay on the original source. YouTube may require sign-in or limit playback even when search works.

The bundled node listens on loopback only. Keep this setting private. Local file playback is enabled for the label cache under `nexus/data/label-audio/`. The hourly cleanup removes files older than 24 hours. No music files are included in the JAR.
