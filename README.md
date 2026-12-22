# Hordemaster

A browser third-person shooter with a home base: raid hex-room bases, bring the loot home, build, research, and raise guards.

**Play: https://vtaban-dev.github.io/hordemaster/**

    npm install
    npm run dev      # http://localhost:5173, or the port it prints
    npm test         # game rules
    npm run build    # static files in dist/

Desktop browser with mouse and keyboard. Progress is saved in the browser.

| Key | Action |
| --- | --- |
| WASD, Shift, Space, C | move, sprint, dodge, crouch |
| Mouse left / right | fire / aim |
| R, Q / E or wheel, F | reload, change weapon, pick up |
| 1-7 | skills: first aid, grenade, frost wave, fireball, rage, shield, cluster mine |
| Esc | pause |

- `src/rules` game rules without graphics (tested), numbers in `src/data`
- `src/gfx` characters, weapons, rooms, shaders: all built in code, no image files
- `src/raid` the raid and the ship rides in and out, `src/gfx/factions.ts` the look of each owner's base, `src/ui` menus and HUD, `src/main.ts` screens and saving
- Music is not in this repository: the game looks for `public/audio/base.mp3` and `public/audio/raid.mp3`, and plays without music if they are missing
