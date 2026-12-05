import React, { useEffect, useState } from 'react'
import {
  AbsoluteFill, Audio, cancelRender, Composition, continueRender, delayRender, Easing, Img, interpolate,
  OffthreadVideo, registerRoot, Sequence, staticFile, useCurrentFrame,
} from 'remotion'

type Beat = { id?: string; caption?: string; audio: string; speechFrames: number; leadFrames: number; frames: number }
type Scene = { id: 'opening' | 'features' | 'case' | 'live' | 'stack' | 'outro'; beats: Beat[] }
type Props = { story: Scene[]; hasDeskPhoto: boolean; recordingHeight: number }

const paper = '#f6f1e8'
const ink = '#1d232d'
const quiet = '#535a64'
const blue = '#2459d8'
const ease = Easing.out(Easing.cubic)
const reveal = (frame: number, start = 0, duration = 22) =>
  interpolate(frame, [start, start + duration], [0, 1], { easing: ease, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
const duration = (scene: Scene) => scene.beats.reduce((total, beat) => total + beat.frames, 0)

function Wordmark() {
  return <div style={{ display: 'flex', gap: 13, alignItems: 'center', fontSize: 29, fontWeight: 650, letterSpacing: -0.8 }}>
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={blue} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m12 3 8 4.5-8 4.5-8-4.5L12 3ZM4 12l8 4.5 8-4.5M4 16.5l8 4.5 8-4.5" />
    </svg>
    Next Round
  </div>
}

function Rule({ frame, top }: { frame: number; top: number }) {
  return <div style={{ position: 'absolute', left: 108, top, height: 4, width: 68 * reveal(frame, 12), background: blue }} />
}

function Opening({ scene, hasDeskPhoto }: { scene: Scene; hasDeskPhoto: boolean }) {
  const frame = useCurrentFrame()
  const title = reveal(frame, 8)
  const answer = reveal(frame, 38)
  return <AbsoluteFill>
    <div style={{ position: 'absolute', left: 108, top: 101 }}><Wordmark /></div>
    <Rule frame={frame} top={270} />
    <h1 style={{ position: 'absolute', left: 108, top: 328, margin: 0, fontSize: 104, lineHeight: 0.99,
      fontWeight: 640, letterSpacing: -5.5, opacity: title, transform: `translateY(${15 * (1 - title)}px)` }}>
      Meet<br />Next Round.
    </h1>
    <div style={{ position: 'absolute', left: 112, top: 620, maxWidth: 670, fontSize: 35, lineHeight: 1.37,
      color: quiet, opacity: answer, transform: `translateY(${10 * (1 - answer)}px)` }}>
      A private workspace for your job search and interview prep.
    </div>
    <div style={{ position: 'absolute', top: 72, right: 82, width: 853, height: 936, overflow: 'hidden', background: '#e7dac7' }}>
      {hasDeskPhoto
        ? <Img src={staticFile('desk.jpg')} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 48%',
          transform: `scale(${1 + reveal(frame, 0, duration(scene)) * 0.022})` }} />
        : <div style={{ margin: '180px 120px', fontSize: 42, lineHeight: 1.8, color: quiet }}><span style={{ color: ink }}>Interview prep</span><br />Review feedback<br />Practice one skill<br />Save a work sample</div>}
    </div>
  </AbsoluteFill>
}

function SlideHeading({ frame, label, title }: { frame: number; label: string; title: string }) {
  const progress = reveal(frame, 6)
  return <>
    <div style={{ position: 'absolute', left: 108, top: 101 }}><Wordmark /></div>
    <div style={{ position: 'absolute', left: 108, top: 220, opacity: progress, transform: `translateY(${12 * (1 - progress)}px)` }}>
      <div style={{ color: blue, fontWeight: 610, fontSize: 29, marginBottom: 17 }}>{label}</div>
      <h1 style={{ margin: 0, fontSize: 80, lineHeight: 1.04, fontWeight: 640, letterSpacing: -4 }}>{title}</h1>
    </div>
  </>
}

const features = [
  { name: 'Track applications', copy: 'Keep rounds and feedback together.', icon: 'M4 6h16v15H4zM4 10h16M8 3v5m8-5v5m-8 6h3m2 0h3' },
  { name: 'Build skills', copy: 'Plan drills and log your practice.', icon: 'M4 4h16v12H9l-5 4zM8 8h8m-8 4h5' },
  { name: 'Save work samples', copy: 'See which skills your work demonstrates.', icon: 'M6 3h8l4 4v14H6zM14 3v5h4m-9 6 2 2 4-4' },
]

function Features({ scene }: { scene: Scene }) {
  const frame = useCurrentFrame()
  let offset = 0
  return <AbsoluteFill>
    <SlideHeading frame={frame} label="How it works" title="Plan, practice, and track progress." />
    <div style={{ position: 'absolute', left: 108, right: 108, top: 463, display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 32 }}>
      {features.map((feature, index) => {
        const progress = reveal(frame, offset + 9)
        offset += scene.beats[index].frames
        return <div key={feature.name} style={{ minHeight: 252, padding: 40, border: '1px solid #d6d0c4', background: '#fbf8f2',
          opacity: progress, transform: `translateY(${14 * (1 - progress)}px)` }}>
          <svg width="45" height="45" viewBox="0 0 24 24" fill="none" stroke={blue} strokeWidth="1.5"
            strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={feature.icon} /></svg>
          <div style={{ marginTop: 31, fontSize: 37, fontWeight: 620, letterSpacing: -0.9 }}>{feature.name}</div>
          <div style={{ marginTop: 10, fontSize: 29, lineHeight: 1.28, color: quiet }}>{feature.copy}</div>
        </div>
      })}
    </div>
  </AbsoluteFill>
}

const interviews = [
  { company: 'Northstar', role: 'Product Data Analyst', focus: 'Product metrics and experiments', completed: 'Technical screen completed',
    feedback: 'Explain why the query groups results by customer.', upcoming: 'Technical interview tomorrow' },
  { company: 'Form & Field', role: 'Business Intelligence Analyst', focus: 'Warehouse reporting and trends', completed: 'SQL screen completed',
    feedback: 'Explain when to use a running total or a three-row total.', upcoming: 'Final interview in three days' },
]

function SampleCase({ scene }: { scene: Scene }) {
  const frame = useCurrentFrame()
  const secondBeat = scene.beats[0].frames
  const shared = reveal(frame, secondBeat + 135)
  return <AbsoluteFill>
    <SlideHeading frame={frame} label="Sample workspace" title="Meet Alex Morgan." />
    <div style={{ position: 'absolute', left: 110, top: 374, fontSize: 34, color: quiet, opacity: reveal(frame, 14) }}>
      Data analyst
    </div>
    <div style={{ position: 'absolute', left: 108, right: 108, top: 491, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 86 }}>
      {interviews.map((interview, index) => {
        const progress = reveal(frame, index === 0 ? 57 : secondBeat + 14)
        return <div key={interview.company} style={{ borderTop: '2px solid #d6d0c4', paddingTop: 24, opacity: progress,
          transform: `translateY(${12 * (1 - progress)}px)` }}>
          <div style={{ fontSize: 49, fontWeight: 640, letterSpacing: -1.6 }}>{interview.company}</div>
          <div style={{ marginTop: 5, fontSize: 32, fontWeight: 560 }}>{interview.role}</div>
          <div style={{ marginTop: 6, fontSize: 26, color: quiet }}>{interview.focus}</div>
          <div style={{ marginTop: 27, fontSize: 24, color: quiet }}>{interview.completed}</div>
          <div style={{ marginTop: 8, fontSize: 31, color: ink }}>{interview.feedback}</div>
          <div style={{ marginTop: 27, fontSize: 25, fontWeight: 600, color: blue }}>{interview.upcoming}</div>
        </div>
      })}
    </div>
    <div style={{ position: 'absolute', left: 108, top: 941, display: 'flex', alignItems: 'center', gap: 19, fontSize: 30,
      fontWeight: 580, opacity: shared }}>
      <div style={{ width: 34, height: 3, background: blue }} />Both roles require SQL window functions
    </div>
  </AbsoluteFill>
}

const stack = [
  { name: 'Relate WASM + Cypher', role: 'Queries the relationships behind each drill' },
  { name: 'React + TypeScript', role: 'Runs the workspace' },
  { name: 'Origin Private File System (OPFS)', role: 'Stores the Relate database in the browser' },
  { name: 'TanStack Router', role: 'Handles navigation' },
  { name: 'React Flow + Dagre', role: 'Draws and arranges the graph' },
  { name: 'Tailwind CSS v4 + UI SDK', role: 'Styles the interface and its controls' },
]

function TechStack() {
  const frame = useCurrentFrame()
  return <AbsoluteFill>
    <SlideHeading frame={frame} label="Tech stack" title="The graph runs in your browser." />
    <div style={{ position: 'absolute', left: 108, right: 108, top: 429, display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 110, rowGap: 47 }}>
      {stack.map((item, index) => <div key={item.name} style={{ opacity: reveal(frame, 20 + Math.floor(index / 2) * 13),
        paddingTop: 18, borderTop: `2px solid ${index === 0 ? blue : '#d6d0c4'}` }}>
        <div style={{ fontSize: 38, fontWeight: 630, letterSpacing: -0.9 }}>{item.name}</div>
        <div style={{ marginTop: 6, fontSize: 29, color: quiet }}>{item.role}</div>
      </div>)}
    </div>
    <div style={{ position: 'absolute', left: 108, top: 932, display: 'flex', alignItems: 'baseline', gap: 26, fontSize: 30,
      opacity: reveal(frame, 18) }}>
      <strong style={{ color: blue, fontWeight: 650 }}>Installable PWA</strong>
      <span style={{ color: quiet }}>Desktop Chrome and Edge · Works offline after the first online visit</span>
    </div>
  </AbsoluteFill>
}

function Live({ scene, height }: { scene: Scene; height: number }) {
  const frame = useCurrentFrame()
  let start = 0
  const active = scene.beats.find(beat => {
    if (frame < start + beat.frames) return true
    start += beat.frames
    return false
  })
  return <AbsoluteFill>
    <div style={{ position: 'absolute', top: 22 + (972 - height) / 2, left: 96, width: 1728, height, overflow: 'hidden',
      outline: '1px solid #d1cdc4', background: '#fff' }}>
      <OffthreadVideo src={staticFile('browser-take.mp4')} muted style={{ width: '100%', height: '100%' }} />
    </div>
    <div style={{ position: 'absolute', left: 96, right: 96, top: 1019, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 17, fontSize: 26, fontWeight: 570, opacity: reveal(frame - start, 2, 12) }}>
        <div style={{ height: 3, width: 36, background: blue }} />{active?.caption}
      </div>
      <div style={{ fontSize: 22, color: quiet }}>Next Round sample workspace</div>
    </div>
  </AbsoluteFill>
}

function Closing() {
  const frame = useCurrentFrame()
  const title = reveal(frame, 8)
  const cta = reveal(frame, 37)
  return <AbsoluteFill>
    <div style={{ position: 'absolute', left: 108, top: 101 }}><Wordmark /></div>
    <Rule frame={frame} top={340} />
    <h1 style={{ position: 'absolute', left: 106, top: 395, margin: 0, fontSize: 118, lineHeight: 1.01, fontWeight: 640,
      letterSpacing: -5, opacity: title, transform: `translateY(${15 * (1 - title)}px)` }}>
      Know what to practice.<br />Go into the interview ready.
    </h1>
    <div style={{ position: 'absolute', left: 113, top: 760, fontSize: 35, fontWeight: 580, color: blue, opacity: cta }}>
      Try the sample workspace
    </div>
  </AbsoluteFill>
}

function visual(scene: Scene, hasDeskPhoto: boolean, recordingHeight: number) {
  switch (scene.id) {
    case 'opening': return <Opening scene={scene} hasDeskPhoto={hasDeskPhoto} />
    case 'features': return <Features scene={scene} />
    case 'case': return <SampleCase scene={scene} />
    case 'live': return <Live scene={scene} height={recordingHeight} />
    case 'stack': return <TechStack />
    case 'outro': return <Closing />
  }
}

function Walkthrough({ story, hasDeskPhoto, recordingHeight }: Props) {
  const [fontHandle] = useState(() => delayRender('Loading Google Sans'))
  useEffect(() => {
    const font = new FontFace('Google Sans', `url(${staticFile('google-sans.woff2')})`, { weight: '400 700' })
    font.load().then(loaded => {
      document.fonts.add(loaded)
      continueRender(fontHandle)
    }).catch(cancelRender)
  }, [fontHandle])

  let offset = 0
  return <AbsoluteFill style={{ background: paper, color: ink, fontFamily: 'Google Sans, sans-serif' }}>
    {story.map(scene => {
      const sceneStart = offset
      const beats = scene.beats.map(beat => {
        const start = offset - sceneStart
        offset += beat.frames
        return <Sequence key={beat.audio} from={start + beat.leadFrames} durationInFrames={beat.speechFrames} layout="none">
          <Audio src={staticFile(beat.audio)} />
        </Sequence>
      })
      return <Sequence key={scene.id} from={sceneStart} durationInFrames={duration(scene)}>
        {visual(scene, hasDeskPhoto, recordingHeight)}
        {beats}
      </Sequence>
    })}
  </AbsoluteFill>
}

registerRoot(() => <Composition id="NextRoundWalkthrough" component={Walkthrough} width={1920} height={1080} fps={30}
  durationInFrames={1} defaultProps={{ story: [], hasDeskPhoto: false, recordingHeight: 972 }}
  calculateMetadata={({ props }) => ({ durationInFrames: props.story.reduce((total, scene) => total + duration(scene), 0) || 1 })} />)
