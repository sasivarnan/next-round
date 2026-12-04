import React, { useEffect, useState } from 'react'
import {
  AbsoluteFill, Audio, cancelRender, Composition, continueRender, delayRender, Easing, Img, interpolate,
  OffthreadVideo, registerRoot, Sequence, staticFile, useCurrentFrame,
} from 'remotion'

type Beat = { id?: string; caption?: string; audio: string; speechFrames: number; leadFrames: number; frames: number }
type Scene = { id: string; beats: Beat[] }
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
  const answer = reveal(frame, scene.beats[0].frames + 4)
  return <AbsoluteFill>
    <div style={{ position: 'absolute', left: 108, top: 101 }}><Wordmark /></div>
    <Rule frame={frame} top={270} />
    <h1 style={{ position: 'absolute', left: 108, top: 328, margin: 0, fontSize: 104, lineHeight: 0.99,
      fontWeight: 640, letterSpacing: -5.5, opacity: title, transform: `translateY(${15 * (1 - title)}px)` }}>
      Two interviews.<br />One evening.
    </h1>
    <div style={{ position: 'absolute', left: 112, top: 620, maxWidth: 670, fontSize: 35, lineHeight: 1.37,
      color: quiet, opacity: answer, transform: `translateY(${10 * (1 - answer)}px)` }}>
      See what to practice before your next interview.
    </div>
    <div style={{ position: 'absolute', top: 72, right: 82, width: 853, height: 936, overflow: 'hidden', background: '#e7dac7' }}>
      {hasDeskPhoto
        ? <Img src={staticFile('desk.jpg')} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 48%',
          transform: `scale(${1 + reveal(frame, 0, duration(scene)) * 0.022})` }} />
        : <div style={{ margin: '180px 120px', fontSize: 42, lineHeight: 1.8, color: quiet }}><span style={{ color: ink }}>Interview prep</span><br />Review feedback<br />Practice one skill<br />Save a work sample</div>}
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
        {scene.id === 'opening' ? <Opening scene={scene} hasDeskPhoto={hasDeskPhoto} /> : scene.id === 'live' ? <Live scene={scene} height={recordingHeight} /> : <Closing />}
        {beats}
      </Sequence>
    })}
  </AbsoluteFill>
}

registerRoot(() => <Composition id="NextRoundWalkthrough" component={Walkthrough} width={1920} height={1080} fps={30}
  durationInFrames={1} defaultProps={{ story: [], hasDeskPhoto: false, recordingHeight: 972 }}
  calculateMetadata={({ props }) => ({ durationInFrames: props.story.reduce((total, scene) => total + duration(scene), 0) || 1 })} />)
