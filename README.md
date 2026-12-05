# Skyrim Servers

Play several Skyrim multiplayer roleplay servers on one PC without them breaking each other.

![Skyrim Servers](docs/servers.png)

Each server's launcher and mod setup expects to own your Skyrim folder, your load order and your
Vortex. Switch from one server to another and the second one overwrites the first. Skyrim Servers
gives every server its own Skyrim folder, its own load order and INIs, and (for Vortex servers) its
own Vortex, then switches between them with one Play button.

Supported servers:

| Server | Launcher | Mods |
| --- | --- | --- |
| Daedric Online | Daedric launcher | Vortex collection |
| Greymarch Online | Greymarch launcher | Vortex collection |
| Keizaal Online | Keizaal launcher | Installed by its launcher |
| Mereth Roleplay | BStarRP SkyMP launcher | Installed by its launcher |

## Download

Get the latest `Skyrim-Servers-x.y.z-win-x64.zip` from
[Releases](https://github.com/Squagg/skyrim-servers/releases), extract it somewhere permanent and run
`Skyrim Servers.exe`. Windows SmartScreen will warn that the app isn't code-signed: choose
**More info**, then **Run anyway**.

Requirements: Windows 10 or 11, Skyrim Special Edition / Anniversary Edition on Steam, the launchers
of the servers you play, and [Vortex](https://www.nexusmods.com/about/vortex/) for Vortex servers.

## Getting started

1. Close Skyrim, Vortex and every server launcher.
2. Open the **Launchers** tab, turn on the servers you play and press **Set up selected servers**.

   ![Launchers tab](docs/launchers.png)

3. Do the few steps the setup report lists, usually:
   - point each launcher at its server's Skyrim folder (in the launcher's own Settings);
   - in each separate Vortex, set the Skyrim folder to that server's folder before deploying.
4. From then on, use the **PLAY** and **VORTEX** buttons in Skyrim Servers instead of opening the
   launchers or Vortex directly.

## Singleplayer mode

Flip the **Singleplayer** switch in the title bar to put your servers away and play plain Skyrim:

- server launchers and Vortex close, and your servers' load orders, INIs and saves are stored;
- Singleplayer gets its own load order, INIs and saves, starting with your current display settings;
- **PLAY** starts Skyrim from its own clean folder (`<drive>\Skyrim Singleplayer`, made the first time
  the same way as a server's), so no server mods load. If you install SKSE there, PLAY uses
  `skse64_loader.exe`. Steam is started if it isn't running;
- **VORTEX** opens a separate Vortex for Singleplayer, so you can mod it without touching a server.

Start Singleplayer from Skyrim Servers, not from Steam: Steam's Play button runs the Steam folder,
which belongs to one of your servers. Turn the switch off (or press PLAY on a server) to bring your
servers back.

## What setup does for you

- Finds your Steam Skyrim, the server launchers and Vortex.
- Gives the Steam Skyrim folder to one server (the first one you turn on; change it with
  **Use Steam Skyrim**) and creates a clean Skyrim folder for every other server at
  `<drive>\Skyrim <Server>`. Only the unmodded game is copied, picked by file name, plus your
  RaceMenu presets, so nothing a launcher or mod added to the Steam folder comes along.
- With **Save disk space** on and the new folder on the same drive as Steam's Skyrim, the large
  game archives are hard-linked instead of copied. A new server then takes seconds and a few hundred MB
  instead of about 15 GB. Mods and launchers never write into those archives.
- Adds `steam_appid.txt` to each extra folder so Skyrim starts from it without Steam starting the
  Steam copy instead.
- For every Vortex server except the one using your normal Vortex: creates a separate Vortex data
  folder (`<drive>\Vortex <Server>`), adds a Start menu shortcut for it, and links in the mod
  archives your normal Vortex already downloaded so its collection doesn't download them again.

## How it stays separated

- **Skyrim folders.** Each server has its own. The app refuses to give two servers the same folder.
- **Load order and INIs.** Skyrim always reads the load order from
  `%LOCALAPPDATA%\Skyrim Special Edition` and INIs and saves from
  `Documents\My Games\Skyrim Special Edition`, whichever Skyrim folder it runs from. Skyrim Servers
  keeps one set per server (`... (Daedric)`, `... (Greymarch)` and so on) and swaps them by renaming
  when you press PLAY or VORTEX.
- **Vortex.** One Vortex manages one Skyrim folder. Extra Vortex servers run a second Vortex with
  `--user-data`, so its settings, staging folder and active profile are its own.
- **Guards.** Before switching it closes the other servers' launchers and any Vortex. Each panel's
  status lines turn red when something is wrong: a launcher pointed at another server's Skyrim, one
  server's Vortex deploying into another server's folder, or a separate Vortex still set to the
  Steam Skyrim.

Settings and a log are in `%APPDATA%\Skyrim Servers`.

## Building from source

```
npm install
npm start          # run from source (Windows; detection needs Windows)
npm run build      # Windows x64 app and release zip in dist/
```

The build runs on Windows, macOS or Linux and always produces the Windows app.

Project layout:

- `src/servers.js` — the list of supported servers: launcher locations, process names, mod style.
- `src/core.js` — detection, setup, clean copies, load order swapping, Vortex instances, guards.
- `src/main.js`, `src/preload.js` — Electron window and the bridge to the UI.
- `src/ui/` — the interface. Server art and themes are in `app.js` and `styles.css`.

### Adding a server

Add an entry to `src/servers.js`, then an entry in `UI` and `ART` in `src/ui/app.js` and a theme in
`src/ui/styles.css` (copy an existing one). Pull requests are welcome.

## Disclaimer

Skyrim Servers is a fan-made tool. It is not affiliated with or endorsed by Bethesda, Nexus Mods,
Black Tree Gaming or any of the servers it supports. Server names belong to their owners. The
artwork in the app is original.

## License

[MIT](LICENSE). The bundled fonts (Cinzel, IM FELL English, Inter, Oswald) are under the SIL Open Font
License; their license files are in `src/ui/fonts`.
