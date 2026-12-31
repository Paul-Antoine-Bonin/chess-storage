# Chess Storage

Store text in legal chess games, export them as PGN, and read the text back.

![The replay view, showing the bits carried by each move](docs/screenshot.png)

This is an engineering joke that works. It is not encryption, not a backup, and not a way to save money on storage.

## Run it

Requires Node.js 22.12 or later.

```sh
npm install
npm run dev      # local app, the address is printed in the terminal
npm test         # codec tests
npm run build    # type check and production build in dist/
```

The app runs entirely in the browser. There is no server and no account, and your text is never sent anywhere.

## How it works

At the start of a game, White has 20 legal moves. Keep 16 of them, and choosing one stores 4 bits. Repeat for every half-move.

Before each half-move, the encoder and the decoder both:

1. List the legal moves and sort them by descending UCI string, promotion suffix included.
2. Keep the first `M = 2^k` moves, where `k = floor(log2(number of legal moves))`.
3. Give them the values `0, M-1, 1, M-2, 2, M-3...` in that order.

The encoder plays the move whose value matches the next `k` bits. The decoder replays the game and reads the bits back. A forced move carries no bits, and the last move is padded with zeros, which the decoder checks.

Reference vector: `A` is `0100 0001`, which gives `1. e4 Nh6`.

## Choices worth knowing

- **End of a game.** A new game starts when chess.js 1.4.0 `isGameOver()` returns true (checkmate, stalemate, insufficient material, threefold repetition, or 100 half-moves without a capture or pawn move), or after 200 half-moves. The 200 limit can be changed in the app. The decoder does not need to know it.
- **Headers.** Only the moves carry the message. `Round`, `SegmentCount` and `PlyCount` record the game number, the number of games and the length of each game. They reveal the approximate size of the message, and let the decoder detect cut or missing games and restore their order.
- **PGN from elsewhere.** Comments, clocks, annotations and results are ignored. Variations are ignored with a warning. Ambiguous notation, wrong move numbers and custom starting positions are rejected.
- **App limits.** 10,000 bytes of text to encode and 300,000 characters of PGN to decode, so that the page stays responsive.

## Limits

- **Tiny capacity.** About 4 bits per half-move. 1 KB takes roughly 2,000 half-moves, or 10 games, and the PGN is about 13 times larger than the text.
- **No privacy.** The mapping is public, so anyone can decode a game.
- **No reliability.** A third-party platform can limit, change or delete imported games. Follow its terms of use, and import and export by hand. This project does not automate any platform.
- **Order matters.** If a platform removes the control headers, keep the games in order yourself. A cut that falls exactly at the end of a byte can then go unnoticed, and the app warns that it cannot check.
- **Not tested on Chess.com.** Tests cover PGN with the kind of headers, comments and clocks that platforms add, but not a real import and export.

## Code

- `src/codec/` is the codec. It depends on chess.js and not on the interface.
- `src/components/` is the React interface.
- `tests/` holds the codec tests.

## Credit

The idea comes from [@softwarebyjoe](https://www.instagram.com/reel/DhuVJEryptL/), who also published [the prompt that documents the mapping](https://gist.github.com/jrmilburn/a701ee02a9730ad64e2e298533fb4518). This is an original implementation, made for education and fun.

Released under the MIT license.
