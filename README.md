# Hordemaster

A browser third-person shooter with a home base: raid hex-room bases, bring the loot home, build, research, and raise guards.

**Play: https://vtaban-dev.github.io/hordemaster/**

    npm install
    npm run dev      # http://localhost:5173, or the port it prints
    npm test         # game rules
    npm run build    # static files in dist/

Desktop browser with mouse and keyboard, or a phone or tablet held sideways with touch controls. On an iPhone, add it to the home screen for full screen. Progress is saved in the browser.

| Key | Action |
| --- | --- |
| WASD, Shift, Space, C | move, sprint, dodge, crouch |
| Mouse left / right | fire / aim |
| R, Q / E or wheel, F | reload, change weapon, pick up |
| 1-7 | skills: first aid, grenade, frost wave, fireball, rage, shield, cluster mine |
| V | slow dive: leap and shoot in slow motion |
| Esc | pause |

- `src/rules` game rules without graphics (tested), numbers in `src/data`
- `src/gfx` characters, weapons, rooms, shaders: all built in code, no image files
- `src/raid` the raid and the ship rides in and out, `src/gfx/factions.ts` the look of each owner's base, `src/ui` menus and HUD, `src/main.ts` screens and saving
- `public/audio` the sound effects, made with ElevenLabs, and the original Hordemaster music from 2012 and 2013. `src/sounds.ts` lists them with their levels, `src/audio.ts` mixes and places them
