# beatdrop

A contact card you cannot email.

Two phones sit next to each other. Both tap **exchange**. Each plays a short
chirp around 14–15.6 kHz and listens for the other. Hearing one is the whole
proof: that band barely crosses a room and does not go through a wall. The
two then swap cards directly and each signs the meeting, so holding someone's
card is evidence that you stood next to them.

Nothing of yours is stored anywhere but the two phones.

## The four parts

**1. Identity.** An ECDSA P-256 key pair, made on the device on first run and
kept in IndexedDB. The private half is generated non-extractable, so it can
sign and can never be read back out — not by this page, not by anything. The
card cannot be copied off the phone. Lose the phone, lose the card.

The public half *is* who you are. Both the card's face and its chirp are
derived from the SHA-256 of it, so a card always looks and sounds the same and
two keys never collide in a way a person would miss.

**2. The chirp.** 24 symbols of 80 ms, 1.92 s in all:

| part | length | what |
|---|---|---|
| lead-in | 8 symbols | your own rhythm, from your key, on the beat tone |
| sync | 2 symbols | tones 0 and 3 sounded together |
| data | 14 symbols | 4-FSK over four tones: a 24-bit code and a CRC-4 |

No single data symbol can fake the sync chord, so its falling edge is an
unambiguous clock to count the data from. The CRC is `x⁴ + x + 1`; it rejected
every single-bit error in 3,000 trials.

**3. The room.** Each phone sits in a room named `SHA-256("beatdrop/room/1|" +
code)` and joins the room of any code it hears. So **only one of the two has to
hear the other** — which halves the work in a noisy room and means neither
device has to be "the sender". The server only ever sees the hash.

**4. The swap.** Over a direct connection: each side sends its card with a
fresh 16-byte nonce, then both build the same transcript from both keys and
both nonces and sign it.

```
beatdrop/vouch/1|<lower key>|<its nonce>|<higher key>|<its nonce>
```

Sorting by public key means neither side has to agree an order with the other
first. Each ends up holding the other's card and the other's signature over
that transcript.

A signature covering the *other* side's fresh nonce cannot be made in advance
or replayed from an earlier meeting. That is what separates this from a
photographed QR code: a static code can be copied and passed on, but it cannot
produce a signature over a nonce it has never seen.

## One band, and why that one

14.1, 14.6, 15.1 and 15.6 kHz, with the lead-in on 13.2 kHz. There is no
picker — a choice here would be a decision the user cannot make well.

It is chosen as much for how badly it travels as for how quietly. A chirp that
carried across a hall would prove nothing about having stood next to someone,
so the short range is the security parameter, not a defect. Most adults hear
it as a faint hiss at most; anyone under about twenty will hear it clearly.

The honest bound is "the same small space, a few metres", not one metre. Volume
is the real range control.

## What it proves, and what it does not

It proves that the holder of a key was running a device that actively signed a
statement about your key, in a live exchange, within earshot of you.

It does **not** prove that the key belongs to any particular person. There is
no authority here, so a name is self-asserted — exactly like a paper business
card. Timestamps are self-asserted too. And nothing stops anyone minting a
thousand keys; what they cannot do is obtain *your* signature without standing
next to you.

## What crosses the network

Only the hashed room names and the WebRTC offers, to a signalling server. Your
card, your details, your key and the chirp do not. The card goes straight
between the two devices.

Point the **signal** field at a box on the local network and nothing leaves
the room:

```
docker run -d -p 3010:3000 lscr.io/linuxserver/pairdrop:latest
```

then set the signal to `192.168.x.x:3010`. The page itself is static and can
be served from anywhere, or added to the home screen and opened with no
network at all until the moment of an exchange.

## On PairDrop

None of [PairDrop's](https://github.com/schlagmichdoch/PairDrop) code is copied
in. This speaks its wire protocol — the signalling messages, the room model,
the WebRTC handshake and the chunked data channel — to a real PairDrop server,
checked against upstream v1.11.3. It is not vendored because this site is
static and cannot run the Node server, and because PairDrop is GPL-3.0.

beatdrop does not use PairDrop's six-digit pairing at all. A room secret is
just an opaque string the server groups people by, so a room named by the hash
of a code is a room only someone who heard that code can find.

Two deliberate divergences from upstream: ICE candidates are queued until the
remote description is set (upstream does not buffer them, and they do arrive
early), and an empty `peers` list is not treated as a cue to call.

## Reaching someone again

Two people who hold each other's card can both compute
`SHA-256("beatdrop/pair/1|" + <sorted keys>)` with nothing further exchanged,
and nobody else can. That is the room behind **send them something** on a held
card. Because only the two of you can name that room, an incoming file there
needs no "do you accept?" — there is nobody else it could be from.

## Verified

Run against a local PairDrop v1.11.3 server, two browser contexts on separate
origins:

- The key: private half non-extractable, public half exportable, as intended.
- The frame: 4,000 round trips with no error; 0 of 3,000 single-bit errors accepted.
- The decoder, rendered offline and pushed through the real state machine:
  12/12 clean, 8/8 at every noise level up to ±0.2 against a tone gain of 0.5,
  6/6 at a 44.1 kHz capture rate, and 0 false positives in 120 seconds of noise.
- The live listening path — worklet, Goertzel bank, state machine, room join —
  driven by a synthetic `MediaStream`: 4 clean decodes, right code, right room.
- The swap end to end, with only one side hearing the other: both ends finish
  holding the other's card and a signature that verifies.
- Replay, wrong key and tampered transcript are all rejected.
- Made, edited and read a card; details shown behind a held card; card dropped.

## Not verified

- **Real air.** Everything acoustic above is rendered or synthetic. Two phones
  at a metre, in a room with people in it, is the test that matters and it needs
  two physical devices.
- **Collision in practice.** Both phones chirp and listen, with listen-before-talk
  and a jittered gap. Only one direction has to land, but how quickly that happens
  with two real speakers has not been measured.
- **iOS notifications**, which arrive only for a web app added to the home screen.
  The service worker registers and caches on the live HTTPS origin; the browser
  pane used for testing refuses to register one at all.
- **Conference wifi** usually isolates clients, which blocks peer-to-peer on the
  LAN outright. The exchange itself does not care, but sending a file afterwards
  will often fail for reasons nothing in this page can fix.
