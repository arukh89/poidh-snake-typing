# Snake Battle Typing

A gentle, kid-friendly browser typing game. Silly snakes slide toward you —
type the letters and words on each snake to send it away!

Built for [poidh bounty #1573 — "Build a snake battle typing game for kids"](https://poidh.xyz/base/bounty/1573).

## How to play

1. Press **Start Playing**.
2. Look at the big letters on the closest snake (it glows gold).
3. Type the letters on your keyboard, one by one. Correct letters turn green.
4. Finish the word to defeat the snake and earn stars and points.
5. If a snake slips past, you lose one heart — but don't worry, just keep
   typing! You have 5 hearts, and heart snakes can give one back.

You can also tap the on-screen keyboard (handy on tablets). The next key you
need is highlighted in yellow, both on screen and in the "Next key" hint.

## Difficulty design

The game is designed for children who are just beginning to type:

| Level | What you type | What's new |
|-------|---------------|------------|
| 1 | Single home-row letters (`a s d f g h j k l`) | One snake at a time, very slow |
| 2 | Two-letter words (`go`, `hi`, `up`…) | A few more snakes |
| 3 | Three-letter words (`cat`, `dog`, `sun`…) | Slightly faster |
| 4 | Four- and five-letter words (`frog`, `apple`…) | More snakes on screen |
| 5 | **Boss Snake** — two words in a row | Plus 3 warm-up snakes first |
| 6–7 | Mix of medium and longer words | Faster spawns |
| 8+ | Longer words (`rainbow`, `butterfly`…) | Fastest pace, up to 5 snakes |

Every 5th level features a crowned **Boss Snake** that needs two words typed
to defeat. If the boss slips past, it loops back for another try instead of
ending the game harshly.

### Power-ups

- **Freeze Star snake** (blue badge): defeat it to freeze all snakes for
  4 seconds.
- **Heart Snake** (pink badge): defeat it to regain one heart.

### Kid-friendly choices

- Encouraging messages only — mistakes get a soft "Almost! Try again!"
- No timers counting down, no scary game-over screen; running out of hearts
  shows a friendly rest screen with your score and stars.
- Cheerful WebAudio sound effects (mutable), big readable letters, and a
  pause button for breaks.

## Running it

No build step and no dependencies. Serve the folder with any static host, or
open `index.html` in a browser:

```sh
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Tech

- Plain HTML, CSS, and JavaScript (`index.html`, `styles.css`, `game.js`)
- Snakes drawn as inline SVG; sounds synthesized with the WebAudio API
- No external assets, fonts, or CDNs — works fully offline once loaded

## License

MIT — see [LICENSE](LICENSE).
