# Buzz Board

A live trivia board. The host picks the categories, and everyone else joins from a phone with a link, QR code or 5-letter code.

Play: https://skandy303.github.io/jeopardy/

- `index.html` is the whole game. There is no build step.
- The host's browser runs the game, so keep that tab open.
- Players connect to the host over WebRTC, using PeerJS's free public server to find it. To use your own PeerServer, set `window.PEER_OPTIONS` before the last script.
- Built-in clues are in the `BANK` list in the last script.

Bundled libraries: PeerJS 1.5.4 and qrcode-generator 1.4.4, both MIT licensed.
