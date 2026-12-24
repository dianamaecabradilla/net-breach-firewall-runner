# NET BREACH: Firewall Runner

A cyberpunk arcade game for the browser. **[Play it here](https://dianamaecabradilla.github.io/games/net-breach/)**

Dodge the firewalls, collect data packets to build a combo, and shoot encrypted nodes for bonus points. The game speeds up with every level, and three hits end the run.

## Controls

| Action | Keyboard | Mouse | Touch |
| --- | --- | --- | --- |
| Steer | ← → or A D | Move | Drag |
| Shoot | Space (hold) | Click (hold) | PULSE button (hold) |
| Pause | P or Esc | Pause button | Pause button |
| Sound on or off | M | Sound button | Sound button |
| Start or restart | Enter | Button | Button |

## Power-ups

- **S, Shield**: blocks one hit within 7 seconds
- **E, EMP slow**: slows the network for 6 seconds
- **2X, Data boost**: doubles points for 8 seconds

## Files

- `index.html`: page and menus
- `game.js`: game logic, drawing and sound
- `style.css`: custom styles
- `tailwind.css`: generated utility classes

There is nothing to install. Open `index.html` to play.

If you use new Tailwind classes, regenerate `tailwind.css` from this folder:

```sh
echo "@tailwind base; @tailwind components; @tailwind utilities;" | npx tailwindcss@3.4.17 -i - -o tailwind.css --content "./index.html,./game.js" --minify
```

The Orbitron and JetBrains Mono fonts are used under the SIL Open Font License, included in `fonts/`.
