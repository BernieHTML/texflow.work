# beatdrop

Two devices pair by sound. One plays a short rhythm, the other hears it, and
that opens a direct transfer between them — files, photos, text, code.

The page is `index.html` and nothing else: inline CSS and JS, no build step, no
webfonts, no framework. `sw.js`, `manifest.webmanifest` and the four icons make
it installable. The icons are drawn by `../_src/scripts/beatdrop-icons.mjs`.

## How PairDrop is wired in

beatdrop is **a protocol-compatible PairDrop client**. It is not a fork, a
vendored copy or a dependency: no PairDrop code is in this repository. It
speaks PairDrop's wire protocol — the signalling messages, the room model, the
WebRTC handshake and the chunked data channel — to a real PairDrop signalling
server.

That choice was made for two reasons.

- **This site cannot run the server half.** texflow.work is static, published
  by GitHub Pages. PairDrop's signalling server is a Node WebSocket service.
  Vendoring it would add code the site can never execute.
- **PairDrop is GPL-3.0** (`LICENSE` in the upstream repository is GPLv3; the
  `license` field in its `package.json` still says ISC and is stale). Copying
  its source into this repository would carry obligations across the rest of
  the site for no functional gain. Speaking a wire protocol does not.

Checked against upstream **v1.11.3** — `schlagmichdoch/PairDrop`, the
maintained fork of Snapdrop — by reading `server/ws-server.js`,
`server/peer.js`, `server/index.js` and `public/scripts/network.js`, and by
running the real server locally and pairing against it.

### What beatdrop changes

Exactly one thing: how the pairing key gets from one device to the other.

PairDrop's `pair-device-initiate` makes the server mint a six-digit key and a
256-character room secret. Normally you read the six digits off one screen and
type them into the other. beatdrop asks for the same key and **plays** it. The
listening device decodes it and sends `pair-device-join` with what it heard.
Everything downstream — the secret room, peer discovery, the offer/answer
exchange, the data channel, the transfer — is PairDrop's, unchanged.

Two places where beatdrop has to differ from upstream's client:

- **ICE candidates are queued.** Upstream calls `addIceCandidate` as soon as a
  candidate arrives; candidates do turn up before the remote description, and
  upstream drops those. beatdrop buffers them until `setRemoteDescription`
  resolves.
- **An empty peer list is not a cue to call.** The initiator is put into the
  secret room on its own at initiate time, so it receives `peers: []`. beatdrop
  only takes the caller role for a *non-empty* `peers` message.

### The protocol, as used

Signalling, over `wss://<host>/server?webrtc_supported=true`:

| direction | message | notes |
| --- | --- | --- |
| in | `ws-config` | carries `wsConfig.rtcConfig`; this is where the STUN/TURN config comes from, so no cross-origin `GET /config` is needed |
| in | `display-name` | the server's peer id and salted hash |
| in | `ping` | **must** be answered with `pong`; more than 5 s without one and the socket is dropped |
| out | `pair-device-initiate` | → `pair-device-initiated` `{roomSecret, pairKey}` |
| out | `pair-device-join` `{pairKey}` | → `pair-device-joined` `{roomSecret, peerId}` to both sides; or `pair-device-join-key-invalid`, or `join-key-rate-limit` at 10 attempts per 10 s |
| out | `room-secrets` `{roomSecrets}` | rejoins the secret room after a reload |
| in | `peers` / `peer-joined` / `peer-left` | room membership |
| both | `signal` `{to, roomType, roomId, sdp\|ice}` | the server strips `to` and adds `sender` |

Over the data channel (`data-channel`, ordered), exactly upstream's scheme:
`request` → `files-transfer-response` → per file `header`, binary chunks,
`file-transfer-complete`. Chunks are 64,000 bytes. After 1,000,000 bytes the
sender emits `partition` and stops until the receiver answers
`partition-received` — stop-and-wait, not `bufferedAmount`. Text goes as
`{type:'text', text:<base64 of UTF-8>}` and is acknowledged with
`message-transfer-complete`. Control messages are text frames, chunks are
binary; dispatch on `typeof`.

Transfers are auto-accepted, which is what upstream does for devices you have
paired — and here the pairing was a beat played across a room.

### Pointing it at a server

The **signal** field at the bottom of the console takes a host. It defaults to
`pairdrop.net`, the public instance. That is only the signalling path: the
files themselves go peer-to-peer over WebRTC and never touch it.

To run your own:

```
git clone https://github.com/schlagmichdoch/PairDrop
cd PairDrop && npm install && PORT=3010 npm start
```

then put `localhost:3010` in the signal field. Or the published image:

```
docker run -d --restart=unless-stopped -p 127.0.0.1:3000:3000 ghcr.io/schlagmichdoch/pairdrop
```

The page uses `wss://` when it is itself served over HTTPS, so a server reached
from `https://texflow.work/beatdrop/` needs TLS. Two devices on different
networks also need a TURN server; upstream's `docs/host-your-own.md` covers it.

## The beat

A drop is 26 symbols of 100 ms — 2.6 seconds:

```
LEAD-IN   8 steps of your rhythm on the band's beat tone (step 1 always sounds)
SYNC      2 symbols of data tone 0 and data tone 3 together
DATA      16 symbols of 4-FSK over the four data tones = 32 bits:
            20 bits  the pairing key, 000000-999999
             8 bits  the rhythm, so the listener can check what it heard
             4 bits  CRC, x^4 + x + 1
```

The sync marker is a chord because no single data symbol can imitate one, and
its *falling* edge is sharp — so the decoder locks there and counts symbols
forward, rather than trying to find the start of a rhythm that is mostly
silence.

Sending the rhythm twice, once as sound and once as data, is what lets the
listening device say it **recognised the pattern** rather than merely received
a number. One step of disagreement is allowed; more and the drop is ignored.

Bands, five tones each:

| name | beat tone | data tones | note |
| --- | --- | --- | --- |
| audible | 900 | 1300 1650 2000 2350 | everyone hears it; carries furthest |
| slightly audible | 13300 | 13900 14400 14900 15400 | a thin hiss to adults, obvious to teenagers |
| super hearing required | 17400 | 17900 18300 18700 19100 | effectively silent, and short-range for it |

Decoding is a Goertzel filter per tone over a Hann-windowed 1024-sample slice,
each tone scored against the noise sitting *between* the tones, so a loud room
lifts the floor for everything and the ratios survive.

The windows come off the **audio thread**, through an `AudioWorklet` built from
a blob (with a `ScriptProcessorNode` fallback for older Safari) — not off
`requestAnimationFrame`. A backgrounded tab or a dimmed screen gets frame
callbacks throttled to a couple a second, nowhere near the nine-odd looks per
symbol this needs, and the listener would go deaf without ever saying so.

The microphone is opened with `echoCancellation`, `noiseSuppression` and
`autoGainControl` all **off**. Any of the three eats the top of the band alive.

### What the bands actually cost

Band one always works, and sounds like it. Band three is the interesting one
and the least reliable: phone speakers are inefficient up there, many
microphones roll off above 18 kHz, and some devices apply processing that
removes it entirely. Expect about a metre in a quiet room, less in a loud one,
and nothing at all through a compressed audio path. The page says so in place.

## What has been verified, and what has not

Verified, on one machine, against a real PairDrop v1.11.3 server:

- Encode → decode round-trips at 44.1 and 48 kHz, every band, through white
  noise down to the point where the tones are about a twentieth of the din.
- No false pairing in 7.5 minutes of loud noise, and no band decodes another
  band's drops.
- A real six-digit key and 256-character room secret issued by the real server;
  `rtcConfig` taken from its `ws-config`.
- Pairing by decoded audio, then an RTCPeerConnection reaching `connected` with
  an open data channel, across two browser contexts on separate origins.
- A 3,158,073-byte file arriving byte-for-byte intact — four partitions, so the
  stop-and-wait flow control is exercised — plus images and non-ASCII text in
  both directions, and the username shown on the far end.

**Not** verified here:

- The acoustic path through actual air. The listener was fed a rendered frame
  through a synthetic `MediaStream`, which exercises every line of the decoder
  but substitutes a perfect room for a real one. Real range, real reverb and
  real speaker and microphone response need two physical devices.
- Service worker registration, and therefore notifications. The worker is valid
  JavaScript and follows the same pattern as the site's other workers, but
  registration could not be exercised in the environment used to build this.
- iOS specifically: Safari grants notifications only to a web app added to the
  home screen. The page detects the non-installed case and says what is
  missing instead of asking for permission it cannot get.
