import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { decodePgn } from '../src/codec/decode'
import { DEFAULT_MAX_PLIES, encodeBytes, encodeText } from '../src/codec/encode'
import { buildMapping } from '../src/codec/mapping'
import { CodecError, type CodecErrorCode, type EncodeResult } from '../src/codec/types'

const legalUci = (fen?: string) => new Chess(fen).moves({ verbose: true }).map((m) => m.lan)

const LONG_TEXT = 'The quick brown fox jumps over the lazy dog. Ça coûte 0 € ♟️\n'.repeat(12)

function expectError(run: () => unknown, code: CodecErrorCode, message?: RegExp) {
  let caught: unknown
  try {
    run()
  } catch (error) {
    caught = error
  }
  expect(caught).toBeInstanceOf(CodecError)
  expect((caught as CodecError).code).toBe(code)
  if (message) expect((caught as CodecError).message).toMatch(message)
}

/** Bare movetext of every game, as a platform that strips all headers would leave it. */
const bare = (encoded: EncodeResult) =>
  encoded.games.map((g) => `${g.movetext} ${g.result}`).join('\n\n')

describe('mapping', () => {
  it('keeps 16 of the 20 opening moves, in descending UCI order, with alternating values', () => {
    const mapping = buildMapping(legalUci())
    expect(mapping.legalCount).toBe(20)
    expect(mapping.k).toBe(4)
    // Written by hand from the specification: 0, 15, 1, 14, 2, 13...
    expect(mapping.entries.map((e) => `${e.uci} ${e.bits}`)).toEqual([
      'h2h4 0000', 'h2h3 1111', 'g2g4 0001', 'g2g3 1110',
      'g1h3 0010', 'g1f3 1101', 'f2f4 0011', 'f2f3 1100',
      'e2e4 0100', 'e2e3 1011', 'd2d4 0101', 'd2d3 1010',
      'c2c4 0110', 'c2c3 1001', 'b2b4 0111', 'b2b3 1000',
    ])
  })

  it('sorts promotions by their full UCI string, suffix included', () => {
    const mapping = buildMapping(['a7a8b', 'a7a8q', 'a7a8n', 'a7a8r'])
    expect(mapping.entries.map((e) => `${e.uci} ${e.bits}`)).toEqual([
      'a7a8r 00', 'a7a8q 11', 'a7a8n 01', 'a7a8b 10',
    ])
  })

  it('gives a forced move zero bits', () => {
    expect(buildMapping(['a1b1'])).toEqual({
      legalCount: 1, k: 0, entries: [{ uci: 'a1b1', bits: '' }],
    })
  })
})

describe('reference vector', () => {
  it('encodes A as exactly 1. e4 Nh6', () => {
    const encoded = encodeText('A')
    expect(encoded.games.map((g) => g.movetext)).toEqual(['1. e4 Nh6'])
    expect(encoded.games[0]!.steps.map((s) => s.bits)).toEqual(['0100', '0001'])
  })

  it('decodes 1. e4 Nh6 as A', () => {
    expect(decodePgn('1. e4 Nh6').text).toBe('A')
  })
})

describe('round trips', () => {
  it.each([
    ['hello world!', 'hello world!'],
    ['accents and emoji', 'Échec à la dame, où ça ? 👩‍💻♞🇫🇷 日本語'],
    ['line breaks, tabs and NUL', 'a\r\nb\tc\u0000d'],
    ['a leading byte order mark', '\uFEFFhi'],
  ])('restores %s', (_name, text) => {
    expect(decodePgn(encodeText(text).pgn).text).toBe(text)
  })

  it('restores a message that needs several games', () => {
    const encoded = encodeText(LONG_TEXT)
    expect(encoded.games.length).toBeGreaterThan(2)
    expect(decodePgn(encoded.pgn).text).toBe(LONG_TEXT)
    expect(decodePgn(bare(encoded)).text).toBe(LONG_TEXT)
  })

  it('maps empty text to an empty PGN and back', () => {
    const encoded = encodeText('')
    expect(encoded.pgn).toBe('')
    expect(encoded.games).toEqual([])
    expect(decodePgn('').text).toBe('')
    expect(decodePgn('[Event "?"]\n\n*').text).toBe('')
  })

  it('restores every one-byte and many pseudo-random byte strings', () => {
    let seed = 7
    const next = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 16
    for (let length = 1; length <= 60; length++) {
      const text = Array.from({ length }, () => String.fromCharCode(next() & 0x7f)).join('')
      expect(decodePgn(encodeText(text).pgn).text).toBe(text)
    }
  })

  it('is deterministic', () => {
    expect(encodeText(LONG_TEXT).pgn).toBe(encodeText(LONG_TEXT).pgn)
  })

  it('refuses text that UTF-8 cannot represent instead of altering it', () => {
    expectError(() => encodeText('broken \uD83D'), 'invalid-text')
  })
})

describe('games', () => {
  it('plays forced moves without consuming bits, both ways', () => {
    const encoded = encodeText(LONG_TEXT)
    const forced = encoded.games.flatMap((g) => g.steps).filter((s) => s.legalCount === 1)
    expect(forced.length).toBeGreaterThan(0)
    expect(forced.every((s) => s.bits === '')).toBe(true)

    const decoded = decodePgn(encoded.pgn)
    expect(decoded.games.map((g) => g.steps)).toEqual(encoded.games.map((g) => g.steps))
  })

  it('caps games at 200 half-moves by default, and at the requested length', () => {
    expect(DEFAULT_MAX_PLIES).toBe(200)
    for (const game of encodeText(LONG_TEXT).games) {
      expect(game.steps.length).toBeLessThanOrEqual(200)
    }
    const short = encodeText('hello world!', { maxPlies: 5 })
    expect(Math.max(...short.games.map((g) => g.steps.length))).toBe(5)
    expect(decodePgn(short.pgn).text).toBe('hello world!')
    expect(() => encodeText('a', { maxPlies: 0 })).toThrow(RangeError)
  })

  it('starts a new game only when the position is over', () => {
    // Without a cap, every game but the last must end because chess.js says so.
    const { games } = encodeText(LONG_TEXT.repeat(3), { maxPlies: Infinity })
    expect(games.length).toBeGreaterThan(1)
    games.forEach((game, index) => {
      const replay = new Chess()
      game.steps.forEach((step, ply) => {
        replay.move(step.san)
        if (ply < game.steps.length - 1) expect(replay.isGameOver()).toBe(false)
      })
      if (index < games.length - 1) {
        expect(replay.isGameOver()).toBe(true)
        expect(game.result).not.toBe('*')
      }
    })
  })

  it('produces PGN that chess.js reads as the same legal game', () => {
    const encoded = encodeText('hello world!')
    const chess = new Chess()
    chess.loadPgn(encoded.pgn, { strict: true })
    expect(chess.history()).toEqual(encoded.games[0]!.steps.map((s) => s.san))
  })

  it('writes neutral headers that do not contain the message', () => {
    const { pgn } = encodeText('Secret')
    expect(pgn.match(/^\[.*\]$/gm)).toEqual([
      '[Event "Chess Storage"]', '[Site "?"]', '[Date "????.??.??"]', '[Round "1"]',
      '[White "?"]', '[Black "?"]', '[Result "*"]',
      expect.stringMatching(/^\[PlyCount "\d+"\]$/), '[SegmentCount "1"]',
    ])
  })
})

describe('padding', () => {
  /** A message whose last move carries padding, with that move swapped for its neighbour value. */
  function tamperedPadding() {
    for (const text of ['hello world!', 'chess', 'padding', 'abcdefgh']) {
      const encoded = encodeText(text)
      if (encoded.paddingBits === 0) continue
      const steps = encoded.games[0]!.steps
      const last = steps.at(-1)!
      const wanted = last.bits.slice(0, -1) + '1'
      const move = buildMapping(legalUci(last.fenBefore)).entries.find((e) => e.bits === wanted)!
      const chess = new Chess()
      for (const step of steps.slice(0, -1)) chess.move(step.san)
      chess.move(move.uci)
      return { text, encoded, tampered: chess.history().join(' ') }
    }
    throw new Error('no sample needs padding')
  }

  it('removes zero padding exactly', () => {
    const { text, encoded } = tamperedPadding()
    const decoded = decodePgn(encoded.pgn)
    expect(decoded.text).toBe(text)
    expect(decoded.paddingBits).toBe(encoded.paddingBits)
  })

  it('rejects non-zero padding', () => {
    expectError(() => decodePgn(tamperedPadding().tampered), 'nonzero-padding')
    expectError(() => decodePgn('1. e4'), 'nonzero-padding')
  })
})

describe('invalid input', () => {
  it('rejects an illegal move and says where it is', () => {
    expectError(() => decodePgn('1. e4 e4'), 'illegal-move', /game 1.*1\.\.\. e4/i)
    expectError(() => decodePgn('1. e4 Nh6 *\n\n1. Ke2 *'), 'illegal-move', /game 2.*1\. Ke2/i)
  })

  it('rejects a legal move outside the kept moves', () => {
    expectError(() => decodePgn('1. a4'), 'unmapped-move', /1\. a4/)
    expectError(() => decodePgn('1. Nc3'), 'unmapped-move')
  })

  it('rejects ambiguous notation instead of guessing', () => {
    // Both knights can reach d2.
    expectError(() => decodePgn('1. Nf3 Nf6 2. d3 g6 3. Nd2'), 'unreadable-pgn', /ambiguous/i)
  })

  it('rejects bytes that are not UTF-8', () => {
    const { pgn } = encodeBytes(new Uint8Array([0x68, 0xff, 0xfe]))
    expectError(() => decodePgn(pgn), 'invalid-utf8')
  })

  it.each([
    ['plain prose', 'hello there'],
    ['a null move', '1. e4 --'],
    ['an unclosed comment', '1. e4 {oops Nh6'],
    ['an unclosed variation', '1. e4 (1. d4 Nh6'],
    ['an unclosed header', '[Event "x\n\n1. e4 Nh6'],
    ['a stray parenthesis', '1. e4 ) Nh6'],
    ['a wrong move number', '1. e4 Nh6 3. e5'],
    ['a custom starting position', '[SetUp "1"]\n[FEN "4k3/8/8/8/8/8/8/4K2R w K - 0 1"]\n\n1. Rh8+ *'],
  ])('rejects %s', (_name, pgn) => {
    expectError(() => decodePgn(pgn), 'unreadable-pgn')
  })

  it('detects a game cut at a byte boundary, thanks to PlyCount', () => {
    const { pgn } = encodeText('AA')
    const cut = pgn.replace(/ 2\. [\s\S]*$/, ' *\n')
    expect(cut).not.toBe(pgn)
    expectError(() => decodePgn(cut), 'incomplete-pgn', /game 1/i)
  })

  it('detects missing, duplicated and foreign games, thanks to SegmentCount', () => {
    const games = encodeText('hello world!', { maxPlies: 6 }).pgn.trim().split(/\n\n(?=\[Event)/)
    expect(games.length).toBeGreaterThan(2)
    expectError(() => decodePgn(games.slice(0, -1).join('\n\n')), 'incomplete-pgn', /missing/i)
    expectError(() => decodePgn(games.slice(1).join('\n\n')), 'incomplete-pgn', /missing/i)
    expectError(() => decodePgn([games[0], ...games].join('\n\n')), 'incomplete-pgn')
    expectError(() => decodePgn([...games, encodeText('A').pgn].join('\n\n')), 'incomplete-pgn')
  })
})

describe('PGN from a platform', () => {
  it('puts numbered games back in order, and says so', () => {
    const { pgn } = encodeText('hello world!', { maxPlies: 6 })
    const shuffled = pgn.trim().split(/\n\n(?=\[Event)/).reverse().join('\n\n')
    const decoded = decodePgn(shuffled)
    expect(decoded.text).toBe('hello world!')
    expect(decoded.warnings.join()).toMatch(/order/i)
  })

  it('ignores headers, comments, clocks, annotations and results', () => {
    const steps = encodeText('hello world!').games[0]!.steps
    const moves = steps.map((s, i) => {
      const number = i % 2 === 0 ? `${i / 2 + 1}. ` : `${(i + 1) / 2}... `
      return `${number}${s.san}${i === 0 ? '!?' : ''} {[%clk 0:09:${59 - i}] note (1. d4)} $1`
    })
    const pgn = [
      '\uFEFF[Event "Live Chess"]', '[Site "Chess.com"]', '[Date "2026.12.31"]', '[Round "-"]',
      '[White "a \\"quoted\\" name"]', '[Black "b"]', '[Result "1-0"]', '[ECO "B00"]', '',
      '% escaped line', ...moves, '; trailing comment e4 e5', '1-0', '',
    ].join('\r\n')
    expect(decodePgn(pgn).text).toBe('hello world!')
  })

  it('ignores variations with a warning, never decoding them', () => {
    const decoded = decodePgn('1. e4 (1. d4 d5 (1... Nf6 {)}) 2. c4) 1... Nh6 *')
    expect(decoded.text).toBe('A')
    expect(decoded.warnings.join()).toMatch(/variation/i)
  })

  it('warns when completeness cannot be checked, and only then', () => {
    expect(decodePgn('1. e4 Nh6').warnings.join()).toMatch(/complete/i)
    expect(decodePgn(encodeText('A').pgn).warnings).toEqual([])
  })

  it('accepts redundant disambiguation', () => {
    expect(decodePgn('1. e2e4 Ng8h6').text).toBe('A')
  })

  it('reads castling written with zeros exactly like castling written with letters', () => {
    const outcome = (castle: string) => {
      try {
        return decodePgn(`1. e4 e5 2. Nf3 Nf6 3. Be2 Be7 4. ${castle}`).text
      } catch (error) {
        return error instanceof CodecError ? error.message.replace(castle, 'CASTLE') : String(error)
      }
    }
    expect(outcome('0-0')).toBe(outcome('O-O'))
    expect(outcome('0-0')).not.toMatch(/illegal|not implemented|cannot read/i)
  })
})
