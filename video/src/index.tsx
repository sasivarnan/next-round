import React, { useEffect, useState } from 'react'
import {
  AbsoluteFill, Audio, cancelRender, Composition, continueRender, delayRender, Easing,
  Img, interpolate, registerRoot, Sequence, staticFile, useCurrentFrame,
} from 'remotion'

type Point = { x: number; y: number }
type Box = Point & { width: number; height: number }
type Shot = { path: string; highlights: Box[]; cursor: Point | null }
type Beat = {
  shot?: string; narration: string; caption: string; audio: string;
  speechFrames: number; leadFrames: number; frames: number
}
type Scene = { id: string; chapter: string; beats: Beat[] }
type Props = { story: Scene[]; viewport: { width: number; height: number }; shots: Record<string, Shot> }

const ink = '#0b1426'
const blue = '#60a5fa'
const muted = '#b9c9de'
const white = '#f8fafc'
const screen = { x: 218, y: 105, width: 1484, height: 853 }
const rise = Easing.bezier(0.2, 0.75, 0.25, 1)
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))
const smooth = (frame: number, range: [number, number], values: [number, number]) =>
  interpolate(frame, range, values, { easing: rise, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })

function Brand() {
  return <div style={{ display: 'flex', alignItems: 'center', gap: 15 }}>
    <div style={{ width: 42, height: 42, borderRadius: 12, background: '#2457e7', display: 'grid', placeItems: 'center' }}>
      <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="m12 3 8 4.5-8 4.5-8-4.5L12 3ZM4 12l8 4.5 8-4.5M4 16.5l8 4.5 8-4.5" />
      </svg>
    </div>
    <span style={{ fontSize: 29, fontWeight: 650 }}>Next Round</span>
  </div>
}

function Cursor({ point, frame, frames }: { point: Point; frame: number; frames: number }) {
  const travel = smooth(frame, [Math.max(2, frames - 38), Math.max(12, frames - 15)], [0, 1])
  const ripple = smooth(frame, [frames - 13, frames - 2], [0, 1])
  return <div style={{
    position: 'absolute', left: point.x - 48 * (1 - travel), top: point.y + 34 * (1 - travel),
    opacity: smooth(frame, [Math.max(0, frames - 55), Math.max(10, frames - 36)], [0, 1]),
    transform: 'translate(-4px,-3px)',
  }}>
    {ripple > 0 && <div style={{ position: 'absolute', top: -10, left: -10, width: 26, height: 26, borderRadius: '50%',
      border: '2px solid #2563eb', opacity: 1 - ripple, transform: `scale(${1 + 0.8 * ripple})` }} />}
    <svg width="25" height="31" viewBox="0 0 21 27" style={{ filter: 'drop-shadow(0 2px 4px #0b142666)' }}>
      <path fill={white} stroke={ink} strokeWidth="1.6" strokeLinejoin="round" d="M2 1 19 17h-8l-4 8L2 1Z" />
    </svg>
  </div>
}

function ScreenView({ shot, viewport, frame, frames, showCursor = true }: {
  shot: Shot; viewport: Props['viewport']; frame: number; frames: number; showCursor?: boolean
}) {
  const boxes = shot.highlights.map(box => ({
    x: box.x - 7, y: box.y - 7, width: box.width + 14, height: box.height + 14,
  }))
  const left = Math.min(...boxes.map(box => box.x))
  const top = Math.min(...boxes.map(box => box.y))
  const right = Math.max(...boxes.map(box => box.x + box.width))
  const bottom = Math.max(...boxes.map(box => box.y + box.height))
  const baseScale = Math.max(screen.width / viewport.width, screen.height / viewport.height)
  const focusScale = Math.max(baseScale, Math.min(1.19, screen.width / (right - left + 120), screen.height / (bottom - top + 120)))
  const scale = focusScale + smooth(frame, [0, Math.max(1, frames)], [0, 0.012])
  const x = clamp(screen.width / 2 - (left + right) * scale / 2, screen.width - viewport.width * scale, 0)
  const y = clamp(screen.height / 2 - (top + bottom) * scale / 2, screen.height - viewport.height * scale, 0)
  const mask = `focus-${shot.path.replace(/[^a-z0-9]/g, '')}-${showCursor ? 'current' : 'previous'}`
  const focusOpacity = smooth(frame, [2, 12], [0, 1])
  return <div style={{ width: screen.width, height: screen.height, overflow: 'hidden', position: 'absolute', inset: 0 }}>
    <div style={{ width: viewport.width, height: viewport.height, position: 'absolute', transformOrigin: 'top left', transform: `translate(${x}px,${y}px) scale(${scale})` }}>
      <Img src={staticFile(shot.path)} style={{ width: viewport.width, height: viewport.height, display: 'block' }} />
      <svg width={viewport.width} height={viewport.height} style={{ position: 'absolute', inset: 0, opacity: focusOpacity }}>
        <defs><mask id={mask}><rect width="100%" height="100%" fill="white" />
          {boxes.map((box, i) => <rect key={i} {...box} rx="9" fill="black" />)}
        </mask></defs>
        <rect width="100%" height="100%" fill="#0b1426" fillOpacity="0.28" mask={`url(#${mask})`} />
        {boxes.map((box, i) => <rect key={i} {...box} rx="9" fill="none" stroke="#4b83f6" strokeWidth="2.5" />)}
      </svg>
      {showCursor && shot.cursor && <Cursor point={shot.cursor} frame={frame} frames={frames} />}
    </div>
  </div>
}

function Bookend({ closing, shot, frame, fullFrame }: { closing: boolean; shot?: Shot; frame: number; fullFrame: number }) {
  const enter = smooth(fullFrame, [0, 22], [0, 1])
  const art = smooth(fullFrame, [4, 30], [0, 1])
  return <AbsoluteFill style={{ padding: '100px 128px', justifyContent: 'center', overflow: 'hidden' }}>
    <div style={{ position: 'absolute', top: 86, left: 128, opacity: enter }}><Brand /></div>
    <div style={{ position: 'absolute', top: 0, right: -160, height: 1080, width: 1100,
      background: 'radial-gradient(ellipse at 68% 53%, #18396c 0%, transparent 69%)' }} />
    <div style={{ position: 'relative', width: closing ? 1130 : 860, opacity: enter, transform: `translateY(${(1 - enter) * 23}px)` }}>
      <div style={{ color: blue, fontSize: 28, fontWeight: 560, marginBottom: 30 }}>{closing ? 'Your next interview' : 'Interview prep'}</div>
      <div style={{ fontSize: 94, fontWeight: 650, letterSpacing: -6, lineHeight: 1.03 }}>
        {closing ? <>A clear plan.<br />One drill at a time.</> : <>Know what to<br />practice next.</>}
      </div>
      <p style={{ color: muted, fontSize: 31, lineHeight: 1.35, maxWidth: 680, marginTop: 36 }}>
        {closing ? 'Feedback, drills, and work samples connected by Relate.' : 'Turn interview feedback into a focused prep plan.'}
      </p>
    </div>
    {shot && <div style={{ position: 'absolute', top: 222, left: closing ? 1150 : 1008,
      width: closing ? 830 : 1050, borderRadius: 24, border: '1px solid #7492bf', overflow: 'hidden',
      boxShadow: '0 30px 92px #02061788', opacity: art * (closing ? 0.8 : 1),
      transform: `translateX(${(1 - art) * 45 + smooth(frame, [0, 350], [0, -12])}px)` }}>
      <Img src={staticFile(shot.path)} style={{ width: '100%', display: 'block' }} />
    </div>}
    <div style={{ position: 'absolute', left: 128, bottom: 86, color: muted, fontSize: 23, opacity: art }}>
      {closing ? 'Local workspace · Relate WASM' : 'Private workspace · Runs in your browser'}
    </div>
  </AbsoluteFill>
}

function Walkthrough({ story, viewport, shots }: Props) {
  const frame = useCurrentFrame()
  const [fontHandle] = useState(() => delayRender('Loading Google Sans'))
  useEffect(() => {
    const font = new FontFace('Google Sans', `url(${staticFile('google-sans.woff2')})`, { weight: '400 700' })
    font.load().then(loaded => {
      document.fonts.add(loaded)
      continueRender(fontHandle)
    }).catch(cancelRender)
  }, [fontHandle])

  let offset = 0
  const timeline = story.flatMap(scene => {
    const sceneStart = offset
    return scene.beats.map(beat => {
      const start = offset
      offset += beat.frames
      return { beat, scene, start, sceneStart, end: offset }
    })
  })
  const current = timeline.findIndex(item => frame < item.end)
  const item = timeline[current]
  if (!item) return null
  const { beat, scene, start, sceneStart } = item
  const local = frame - start
  const shot = beat.shot ? shots[beat.shot] : undefined
  const previousBeat = timeline[current - 1]?.beat
  const previous = previousBeat?.shot ? shots[previousBeat.shot] : undefined
  const incoming = previous ? smooth(local, [0, 7], [0, 1]) : 1
  return <AbsoluteFill style={{ backgroundColor: ink, color: white, fontFamily: 'Google Sans, sans-serif' }}>
    {timeline.map(({ beat: cue, start: cueStart }) => <Sequence key={cue.audio} from={cueStart + cue.leadFrames} durationInFrames={cue.speechFrames} layout="none">
      <Audio src={staticFile(cue.audio)} />
    </Sequence>)}
    {!shot ? <Bookend closing={scene.id === 'outro'} shot={shots[scene.id === 'outro' ? 'next' : 'today']} frame={local} fullFrame={frame - sceneStart} /> : <>
      <div style={{ position: 'absolute', left: screen.x, width: screen.width, top: 38, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Brand />
        <div style={{ display: 'flex', alignItems: 'center', gap: 17 }}>
          <span style={{ fontSize: 20, color: muted }}>Sample workspace</span>
          <div style={{ width: 130, height: 4, background: '#2b3b53', borderRadius: 2 }}>
            <div style={{ width: 130 * frame / offset, height: 4, background: blue, borderRadius: 2 }} />
          </div>
        </div>
      </div>
      <div style={{ position: 'absolute', left: screen.x, top: screen.y, width: screen.width, height: screen.height,
        overflow: 'hidden', borderRadius: 20, boxShadow: '0 0 0 1px #647d9f, 0 18px 45px #030b1b90' }}>
        {incoming < 1 && previous && previousBeat && <ScreenView shot={previous} viewport={viewport}
          frame={previousBeat.frames - 1} frames={previousBeat.frames} showCursor={false} />}
        <div style={{ position: 'absolute', inset: 0, opacity: incoming }}>
          <ScreenView shot={shot} viewport={viewport} frame={local} frames={beat.frames} />
        </div>
      </div>
      <div style={{ position: 'absolute', left: screen.x, top: 986, width: screen.width, display: 'flex', alignItems: 'center', gap: 24 }}>
        <span style={{ width: 250, fontSize: 22, color: blue, fontWeight: 560 }}>{scene.chapter}</span>
        <span aria-hidden="true" style={{ height: 29, width: 1, backgroundColor: '#334760' }} />
        <span style={{ fontSize: 34, fontWeight: 620, opacity: smooth(local, [0, 8], [0.35, 1]),
          transform: `translateY(${smooth(local, [0, 8], [4, 0])}px)` }}>{beat.caption}</span>
      </div>
    </>}
  </AbsoluteFill>
}

registerRoot(() => <Composition id="NextRoundWalkthrough" component={Walkthrough}
  width={1920} height={1080} fps={30} durationInFrames={1}
  defaultProps={{ story: [], shots: {}, viewport: { width: 1440, height: 850 } }}
  calculateMetadata={({ props }) => ({
    durationInFrames: Math.max(1, props.story.reduce((total, scene) => total + scene.beats.reduce((sum, beat) => sum + beat.frames, 0), 0)),
  })} />)
