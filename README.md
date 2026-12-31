# Deploy and Host Trilium on Railway

[![Deploy on Railway](https://railway.com/button.svg)](https://railway.com/deploy/trilium-server?referralCode=sLjDXb&utm_medium=integration&utm_source=button&utm_campaign=trilium-server)

[Trilium](https://github.com/TriliumNext/Trilium) is an open-source note-taking app for building a large personal knowledge base: notes in a tree you can nest as deep as you like, with rich text, code, tables, diagrams, calendars, full-text search, note history and encryption for the notes you choose. This template runs Trilium 0.109.0 from the pinned official image, with a password already set when the site opens.

## About Hosting Trilium

- **Closed to strangers from the start.** A new Trilium lets the first person who opens its address set the password. Here the password is generated at deploy and set before the site is reachable.
- **One service, one volume.** Trilium keeps everything in a single SQLite database on the volume, along with its own daily, weekly and monthly backups.
- **Works as a sync server.** The Trilium desktop app can sync with it, so your notes are available offline too.
- **A clear page instead of a crash loop.** If the password variable or the volume is missing, the site says what to fix and leaves your notes alone.

## Common Use Cases

- A private wiki or second brain you can open from any browser
- A sync server for Trilium on several computers
- Journals, research notes and project documentation, with chosen notes shared as public pages

## Dependencies for Trilium Hosting

- None outside this service: the database is SQLite on the volume

### Deployment Dependencies

- [Trilium source on GitHub](https://github.com/TriliumNext/Trilium)
- [Trilium documentation](https://docs.triliumnotes.org)
- [Template source on GitHub](https://github.com/two-workspaces/trilium-server)

### Implementation Details

**Sign in.** Open the service's domain and enter `TRILIUM_PASSWORD` from the **Variables** tab. There is no user name: a Trilium server belongs to one person. The variable is only used on the first start, so change the password later in Trilium under **Options → Password & Auth**. Two-factor sign-in is in the options too, under **MFA**.

**Sync the desktop app.** On a computer without notes yet, install Trilium, choose to connect to a server in its setup screen, and enter the service's `https://` address and your password. Use the same Trilium version on both sides, 0.109.0 here.

**Bring existing notes.** Make a backup in your current Trilium. In this one, ask to start over from the options, then restart the service in Railway. The setup screen opens, locked with this server's password, and lets you upload and restore the backup. It replaces the notes on this server, and the password becomes the one from the backup. For a part of your notes, export it as a ZIP and import it instead.

**First start.** Trilium begins with its example notes, which show what it can do and can be deleted. Set `TRILIUM_DEMO_NOTES` to `false` before deploying for an empty tree. `TRILIUM_LANGUAGE` sets the interface language.

**Memory and cost.** In our tests Trilium used about 100 MB at rest, roughly $1 to $2 a month at Railway's price of $10 per GB plus a little CPU and storage. It fits plans with 0.5 GB per service, where importing a 2,000-note ZIP worked.

**Large files.** Trilium holds an uploaded file in memory several times over while saving it. With 0.5 GB, single files of 30 MB worked and one of 40 MB restarted the server without saving it; notes already there were not affected. With 1 GB, a 60 MB file worked.

**Backups.** Trilium writes its backups to the same volume, so a lost volume takes them along, and they take space: allow about four times the size of your notes. Turn on Railway's volume backups as well, or download a backup from Trilium's options now and then.

Notes and limits:

- Protected notes are encrypted with your password. If you forget it, they can't be recovered.
- Running scripts on the server is off, as upstream ships it. `TRILIUM_SECURITY_BACKEND_SCRIPTING_ENABLED=true` turns it on; such scripts can do anything the server can.
- While Trilium has no password, for example right after you reset it in the options, anyone who opens the address can set one. Set the new one at once.
- A redeploy takes the site down for a few seconds, because a volume belongs to one running copy at a time.
- This template is independent of the Trilium project. Trilium is licensed under AGPL-3.0, and this template's wrapper files under MIT.

## Why Deploy Trilium on Railway?

Railway is a singular platform to deploy your infrastructure stack. Railway will host your infrastructure so you don't have to deal with configuration, while allowing you to vertically and horizontally scale it.

By deploying Trilium on Railway, you are one step closer to supporting a complete full-stack application with minimal burden. Host your servers, databases, AI agents, and more on Railway.
