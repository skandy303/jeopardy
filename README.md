# Buzz Board

A live trivia board. The host picks the categories, and everyone else joins from a phone with a link, QR code or 5-letter code.

Play: https://skandy303.github.io/jeopardy/

- `index.html` is the whole game. There is no build step.
- The host's browser runs the game, so keep that tab open.
- Messages travel through three free public MQTT relays at once (EMQX, HiveMQ, Mosquitto), encrypted with a key made from the game code. To use your own, set `window.RELAYS` before the last script.
- Built-in clues are in the `BANK` list in the last script.

`tests/live.js` plays a full 7-player game on the live site. Run it from the Actions tab.

Bundled library: qrcode-generator 1.4.4, MIT licensed.
