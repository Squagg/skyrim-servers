'use strict';
// The servers Skyrim Servers knows how to manage. To add one, add an entry here and a matching
// entry (art and theme) in ui/app.js and ui/styles.css.
//
//   mods        'vortex'   mods come from a Vortex collection, deployed into the game folder
//               'launcher' the server's own launcher installs and manages its mods
//   launcher    where the launcher program is usually installed, relative to %LOCALAPPDATA%;
//               the largest .exe in that folder (other than uninstallers/updaters) is used
//   downloads   optional: a file-name pattern to look for in the user's Downloads folder
//   procs       process image names (exact, ending in .exe) or prefixes, used to close the
//               launcher before switching
//   configDirs  folders under %APPDATA% where the launcher keeps its settings; used to warn
//               when the launcher is pointed at another server's Skyrim folder
//   folderHint  what to tell the user the first time this server gets its own Skyrim folder

module.exports = {
  Daedric: {
    title: 'Daedric Online',
    mods: 'vortex',
    launcher: ['Daedric Online', 'Programs\\Daedric Online'],
    procs: ['daedric online', 'daedric-online'],
    configDirs: ['Daedric Online', 'DaedricOnline'],
    folderHint: 'In the Daedric launcher\'s Settings, set the Skyrim folder to this path before letting it install anything.',
  },
  Greymarch: {
    title: 'Greymarch Online',
    mods: 'vortex',
    launcher: ['Programs\\greymarch-launcher'],
    procs: ['greymarch'],
    configDirs: ['Greymarch Launcher', 'GreymarchLauncher', 'greymarch-launcher'],
    folderHint: 'In the Greymarch launcher\'s Settings, set the Skyrim folder to this path. Its Game Check must show this folder BEFORE you press "Turn Greymarch On".',
  },
  Keizaal: {
    title: 'Keizaal Online',
    mods: 'launcher',
    launcher: ['Programs\\skyrim-rp-launcher', 'Programs\\Keizaal Online', 'Programs\\keizaal-launcher'],
    procs: ['skyrim-rp-launcher', 'keizaal'],
    configDirs: ['skyrim-rp-launcher', 'Keizaal Online', 'keizaal-launcher'],
    folderHint: 'When the Keizaal launcher\'s SET UP asks where Skyrim is, choose this path. If it found your Steam Skyrim on its own, change it in the launcher\'s Settings first.',
  },
  Mereth: {
    title: 'Mereth Roleplay',
    mods: 'launcher',
    launcher: [],
    downloads: /^bstarrp_skymp_launcher.*\.exe$/i,
    procs: ['bstarrp_skymp_launcher'],
    configDirs: ['com.bstar.skymp-launcher'],
    folderHint: 'In the BStarRP launcher, open Settings (gear icon) and set the Skyrim / game folder to this path BEFORE clicking Continue setup.',
  },
};
