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
  const focusScale = Math.max(baseScale, Math.min(1.10, screen.width / (right - left + 120), screen.height / (bottom - top + 120)))
  const scale = focusScale + smooth(frame, [0, Math.max(1, frames)], [0, 0.012])
  const x = clamp(screen.width - right * scale - 28, screen.width - viewport.width * scale, 0)
  const y = clamp(screen.height - bottom * scale - 28, screen.height - viewport.height * scale, 0)
  const mask = `focus-${shot.path.replace(/[^a-z0-9]/g, '')}-${showCursor ? 'current' : 'previous'}`
  const focusOpacity = smooth(frame, [2, 12], [0, 1])
  return <div style={{ width: screen.width, height: screen.height, overflow: 'hidden', position: 'absolute', inset: 0 }}>
    <div style={{ width: viewport.width, height: viewport.height, position: 'absolute', transformOrigin: 'top left', transform: `translate(${x}px,${y}px) scale(${scale})` }}>
      <Img src={staticFile(shot.path)} style={{ width: viewport.width, height: viewport.height, display: 'block' }} />
      <svg width={viewport.width} height={viewport.height} style={{ position: 'absolute', inset: 0, opacity: focusOpacity }}>
        <defs><mask id={mask}><rect width="100%" height="100%" fill="white" />
          {boxes.map((box, i) => <rect key={i} {...box} rx="9" fill="black" />)}
        </mask></defs>
        <rect width="100%" height="100%" fill="#0b1426" fillOpacity="0.22" mask={`url(#${mask})`} />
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

function ExplainerHeader({ label, title }: { label: string; title: string }) {
  return <div style={{ position: 'absolute', left: 150, top: 106 }}>
    <div style={{ color: blue, fontSize: 28, marginBottom: 22 }}>{label}</div>
    <div style={{ fontSize: 79, fontWeight: 650, letterSpacing: -4, lineHeight: 1.03 }}>{title}</div>
  </div>
}

function RiseIn({ frame, at, children }: { frame: number; at: number; children: React.ReactNode }) {
  const amount = smooth(frame, [at, at + 19], [0, 1])
  return <div style={{ opacity: amount, transform: `translateY(${(1 - amount) * 21}px)` }}>{children}</div>
}

const features = [
  { title: 'Target jobs', copy: 'Roles and interview dates', icon: 'M4 7h16v13H4zM8 7V4h8v3M4 12h16' },
  { title: 'Interview feedback', copy: 'What to practice next', icon: 'M4 4h16v12H9l-5 4zM8 8h8M8 12h5' },
  { title: 'Work samples', copy: 'Which skills your work covers', icon: 'M6 3h8l4 4v14H6zM14 3v5h4m-9 6 2 2 4-4' },
]

function ProductOverview({ frame, nextBeat }: { frame: number; nextBeat?: number }) {
  return <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 70% 50%, #132c51, #0b1426 69%)' }}>
    <ExplainerHeader label="Next Round" title="Your interview prep, in one place." />
    <div style={{ position: 'absolute', left: 150, right: 150, top: 385, display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 28 }}>
      {features.map((feature, index) => <RiseIn key={feature.title} frame={frame} at={[9, 63, 125][index]}>
        <div style={{ padding: 36, borderRadius: 24, background: '#13243c', border: '1px solid #2e4d75', minHeight: 233 }}>
          <div style={{ display: 'grid', width: 54, height: 54, placeItems: 'center', borderRadius: 15, color: blue, background: '#17365c', marginBottom: 27 }}>
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={feature.icon} /></svg>
          </div>
          <div style={{ fontSize: 37, fontWeight: 620, letterSpacing: -0.7 }}>{feature.title}</div>
          <div style={{ fontSize: 26, marginTop: 12, color: muted }}>{feature.copy}</div>
        </div>
      </RiseIn>)}
    </div>
    {nextBeat != null && <div style={{ position: 'absolute', left: 150, right: 150, bottom: 166 }}>
      <RiseIn frame={nextBeat} at={8}>
        <div style={{ padding: '29px 34px', borderRadius: 20, background: '#172e50', border: '1px solid #486f9b', display: 'flex', alignItems: 'center', gap: 31 }}>
          <strong style={{ color: '#93c5fd', fontSize: 26 }}>25 min</strong>
          <span style={{ fontSize: 35, fontWeight: 600 }}>One drill to do next</span>
          <span style={{ marginLeft: 'auto', color: muted, fontSize: 23 }}>Stored in your browser</span>
        </div>
      </RiseIn>
    </div>}
  </AbsoluteFill>
}

const graphNodes = [
  { x: 150, y: 358, width: 351, type: 'Feedback', label: 'Northstar’s technical screen', at: 11 },
  { x: 669, y: 358, width: 367, type: 'Drill', label: 'Explain a window function', at: 43 },
  { x: 1204, y: 358, width: 389, type: 'Required skill', label: 'Window functions', at: 76 },
  { x: 1124, y: 593, width: 255, type: 'Job', label: 'Northstar', at: 108 },
  { x: 1420, y: 593, width: 255, type: 'Job', label: 'Form & Field', at: 114 },
]
const graphEdges = [
  { path: 'M501 418 H656', at: 51 },
  { path: 'M1036 418 H1191', at: 83 },
  { path: 'M1252 593 V489', at: 123 },
  { path: 'M1548 593 V489', at: 127 },
]

function RelateExplainer({ frame, nextBeat }: { frame: number; nextBeat?: number }) {
  return <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 64% 55%, #152d4c, #0b1426 73%)' }}>
    <ExplainerHeader label="Embedded Relate graph" title="How Prepare next works" />
    <svg width="1920" height="1080" style={{ position: 'absolute', inset: 0 }} aria-hidden="true">
      <defs><marker id="explainer-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="#79aaf0" /></marker></defs>
      {graphEdges.map(edge => {
        const progress = smooth(frame, [edge.at, edge.at + 20], [0, 1])
        return <path key={edge.path} d={edge.path} fill="none" stroke="#79aaf0" strokeWidth="2.5" pathLength={1}
          strokeDasharray="1" strokeDashoffset={1 - progress} markerEnd={progress >= 1 ? 'url(#explainer-arrow)' : undefined}
          opacity={progress > 0 ? 1 : 0} />
      })}
    </svg>
    {graphNodes.map(node => <div key={node.label} style={{ position: 'absolute', left: node.x, top: node.y, width: node.width }}>
      <RiseIn frame={frame} at={node.at}>
        <div style={{ height: 119, padding: '22px 24px', borderRadius: 18, background: '#132844', border: '1px solid #45638a', boxSizing: 'border-box' }}>
          <div style={{ color: blue, fontSize: 22, marginBottom: 8 }}>{node.type}</div>
          <div style={{ fontSize: 28, lineHeight: 1.11, fontWeight: 610 }}>{node.label}</div>
        </div>
      </RiseIn>
    </div>)}
    {[{ x: 528, y: 381, text: 'suggests', at: 59 }, { x: 1059, y: 381, text: 'practices', at: 91 }, { x: 1340, y: 530, text: 'require', at: 136 }].map(edge =>
      <div key={edge.text} style={{ position: 'absolute', left: edge.x, top: edge.y, color: muted, fontSize: 21 }}>
        <RiseIn frame={frame} at={edge.at}>{edge.text}</RiseIn>
      </div>)}
    <div style={{ position: 'absolute', left: 150, right: 150, bottom: 116, display: 'grid', gridTemplateColumns: '1fr 1.45fr', gap: 24 }}>
      <RiseIn frame={frame} at={153}>
        <div style={{ background: '#132844', border: '1px solid #45638a', padding: '22px 29px', borderRadius: 18 }}>
          <div style={{ color: blue, fontSize: 22 }}>Relate</div>
          <div style={{ fontWeight: 610, fontSize: 29, marginTop: 6 }}>Finds matching drills</div>
        </div>
      </RiseIn>
      {nextBeat != null && <RiseIn frame={nextBeat} at={12}>
        <div style={{ background: '#173965', border: '1px solid #5b89c4', padding: '22px 29px', borderRadius: 18 }}>
          <div style={{ color: '#a6cbfb', fontSize: 22 }}>Next Round</div>
          <div style={{ fontWeight: 610, fontSize: 29, marginTop: 6 }}>Filters by time and ranks the results</div>
        </div>
      </RiseIn>}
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
  const nextBeat = start === sceneStart ? undefined : local
  const previousBeat = timeline[current - 1]?.beat
  const previous = previousBeat?.shot ? shots[previousBeat.shot] : undefined
  const incoming = previous ? smooth(local, [0, 7], [0, 1]) : 1
  return <AbsoluteFill style={{ backgroundColor: ink, color: white, fontFamily: 'Google Sans, sans-serif' }}>
    {timeline.map(({ beat: cue, start: cueStart }) => <Sequence key={cue.audio} from={cueStart + cue.leadFrames} durationInFrames={cue.speechFrames} layout="none">
      <Audio src={staticFile(cue.audio)} />
    </Sequence>)}
    {scene.id === 'overview' ? <ProductOverview frame={frame - sceneStart} nextBeat={nextBeat} />
      : scene.id === 'relate' ? <RelateExplainer frame={frame - sceneStart} nextBeat={nextBeat} />
      : !shot ? <Bookend closing={scene.id === 'outro'} shot={shots[scene.id === 'outro' ? 'next' : 'today']} frame={local} fullFrame={frame - sceneStart} /> : <>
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
