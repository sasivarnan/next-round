import { useEffect, useRef, useState } from 'react'
import { field, Label, muted, secondary, card } from './ui'
import { readBackup, type Workspace } from './model'

type Transfer = { type: 'workspace'; payload: Workspace } | { type: 'prep'; payload: string }
const maxLength = 2_000_000
function parseCode(text: string, type: RTCSdpType) {
  const value: unknown = JSON.parse(text)
  if (!value || typeof value !== 'object' || !('type' in value) || value.type !== type || !('sdp' in value) || typeof value.sdp !== 'string' || value.sdp.length > 100_000) throw new Error('That pairing code is invalid.')
  return { type, sdp: value.sdp }
}

function gather(peer: RTCPeerConnection) {
  if (peer.iceGatheringState === 'complete') return Promise.resolve()
  return new Promise<void>((resolve, reject) => {
    function cleanup() { clearTimeout(timer); peer.removeEventListener('icegatheringstatechange', ready) }
    function ready() { if (peer.iceGatheringState === 'complete') { cleanup(); resolve() } }
    const timer = setTimeout(() => { cleanup(); reject(new Error('Pairing timed out. Try starting a new connection.')) }, 8000)
    peer.addEventListener('icegatheringstatechange', ready)
  })
}

async function send(channel: RTCDataChannel, transfer: Transfer) {
  const raw = JSON.stringify(transfer)
  if (raw.length > maxLength) throw new Error('This workspace is too large for direct transfer. Export a backup instead.')
  const encoded = new TextEncoder().encode(raw)
  if (encoded.length > maxLength) throw new Error('This workspace is too large for direct transfer.')
  channel.send(JSON.stringify({ bytes: encoded.length }))
  for (let i = 0; i < encoded.length; i += 8192) {
    if (channel.bufferedAmount > 65536) {
      channel.bufferedAmountLowThreshold = 32768
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => { channel.removeEventListener('bufferedamountlow', resume); reject(new Error('Transfer timed out.')) }, 5000)
        function resume() { clearTimeout(timer); resolve() }
        channel.addEventListener('bufferedamountlow', resume, { once: true })
      })
    }
    channel.send(encoded.slice(i, i + 8192))
  }
}

export function PeerTransfer({ data, onRestore }: { data: Workspace; onRestore: (workspace: Workspace) => void }) {
  const [code, setCode] = useState('')
  const [incoming, setIncoming] = useState('')
  const [status, setStatus] = useState('')
  const [received, setReceived] = useState('')
  const [jobId, setJobId] = useState('')
  const [connected, setConnected] = useState(false)
  const peer = useRef<RTCPeerConnection | null>(null)
  const channel = useRef<RTCDataChannel | null>(null)
  const receivedWorkspace = useRef<Workspace | null>(null)
  const [hasWorkspace, setHasWorkspace] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => () => peer.current?.close(), [])

  function bind(current: RTCDataChannel) {
    channel.current = current
    current.binaryType = 'arraybuffer'
    let buffer: Uint8Array | undefined
    let position = 0
    current.onopen = () => { if (channel.current === current) { setConnected(true); setStatus('Connected. Choose what to send.') } }
    current.onclose = () => { if (channel.current === current) { setConnected(false); setStatus('Connection closed.') } }
    current.onmessage = ({ data: packet }) => {
      try {
        if (typeof packet === 'string') {
          const header = JSON.parse(packet)
          if (header.received === true) { setStatus('Transfer received by the other device.'); return }
          if (buffer || !Number.isInteger(header.bytes) || header.bytes < 1 || header.bytes > maxLength) throw new Error('Invalid incoming transfer.')
          buffer = new Uint8Array(header.bytes); position = 0; return
        }
        if (!(packet instanceof ArrayBuffer) || !buffer || packet.byteLength + position > buffer.length) throw new Error('Invalid incoming transfer.')
        buffer.set(new Uint8Array(packet), position); position += packet.byteLength
        if (position !== buffer.length) return
        const transfer = JSON.parse(new TextDecoder().decode(buffer))
        buffer = undefined
        if (transfer.type === 'workspace') { receivedWorkspace.current = readBackup(JSON.stringify(transfer.payload)); setHasWorkspace(true) }
        else if (transfer.type === 'prep' && typeof transfer.payload === 'string') setReceived(transfer.payload)
        else throw new Error('Unsupported transfer.')
        setStatus('Transfer received.'); current.send(JSON.stringify({ received: true }))
      } catch (error) { buffer = undefined; setStatus(error instanceof Error ? error.message : String(error)) }
    }
  }

  function newPeer() {
    peer.current?.close()
    channel.current = null
    setConnected(false)
    setCode('')
    const connection = new RTCPeerConnection({ iceServers: [] })
    peer.current = connection
    connection.ondatachannel = e => bind(e.channel)
    connection.onconnectionstatechange = () => {
      if (peer.current === connection && connection.connectionState === 'failed') setStatus('A direct connection could not be established. Try the same local network or use a backup.')
    }
    return connection
  }

  async function run(action: () => Promise<void>) {
    setBusy(true); setStatus('')
    try { await action() }
    catch (error) { setStatus(error instanceof Error ? error.message : String(error)) }
    finally { setBusy(false) }
  }

  const job = data.jobs.find(item => item.id === jobId)
  return <section className={card + ' p-5 sm:p-6'}>
    <details><summary className="cursor-pointer font-display text-xl font-extrabold">Peer transfer</summary>
      <div className="mt-3 grid gap-3">
        <p className={muted}>One-time transfer between two open devices on a compatible network. Exchange codes with someone you trust.</p>
        {!connected && <>
          <p className={muted}>Create a code on one device. On the second device, paste it and create a reply. Paste the reply back on the first device to connect.</p>
          <Label title="Incoming code"><textarea className={field} rows={2} value={incoming} onChange={e => setIncoming(e.target.value)} /></Label>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={secondary} disabled={busy} onClick={() => void run(async () => {
              const connection = newPeer(); bind(connection.createDataChannel('next-round'))
              await connection.setLocalDescription(await connection.createOffer()); await gather(connection)
              setCode(JSON.stringify(connection.localDescription)); setStatus('Share this code with the other device.')
            })}>Create code</button>
            <button type="button" className={secondary} disabled={busy || !incoming} onClick={() => void run(async () => {
              const offer = parseCode(incoming, 'offer'); const connection = newPeer()
              await connection.setRemoteDescription(offer); await connection.setLocalDescription(await connection.createAnswer()); await gather(connection)
              setCode(JSON.stringify(connection.localDescription)); setStatus('Send the reply back to the first device.')
            })}>Create reply</button>
            <button type="button" className={secondary} disabled={busy || !incoming || !code} onClick={() => void run(async () => {
              if (peer.current?.signalingState !== 'have-local-offer') throw new Error('Create a pairing code first.')
              await peer.current.setRemoteDescription(parseCode(incoming, 'answer')); setStatus('Connecting…')
            })}>Connect</button>
          </div>
          {code && <Label title="Your code"><textarea className={field} readOnly rows={2} value={code} onFocus={e => e.currentTarget.select()} /></Label>}
        </>}
        {connected && <>
          <Label title="Job to share"><select className={field} value={jobId} onChange={e => setJobId(e.target.value)}><option value="">Select a job</option>{data.jobs.map(j => <option value={j.id} key={j.id}>{j.company} · {j.title}</option>)}</select></Label>
          <p className={muted}>A prep packet includes the selected role and its skill checklist. A workspace transfer includes private notes and feedback.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={secondary} disabled={busy || !job} onClick={() => void run(async () => {
              if (job && channel.current) await send(channel.current, { type: 'prep', payload: [job.title + ' · ' + job.company, ...job.requirements].join('\n') })
            })}>Send prep packet</button>
            <button type="button" className={secondary} disabled={busy} onClick={() => void run(async () => { if (channel.current) await send(channel.current, { type: 'workspace', payload: data }) })}>Send full workspace</button>
            <button type="button" className={secondary} onClick={() => { peer.current?.close(); setConnected(false); setCode(''); setIncoming('') }}>Disconnect</button>
          </div>
        </>}
        {status && <p role="status" className={muted}>{status}</p>}
        {received && <Label title="Received prep packet"><textarea className={field} readOnly rows={5} value={received} /></Label>}
        {hasWorkspace && <button type="button" className={secondary} onClick={() => { if (receivedWorkspace.current) onRestore(receivedWorkspace.current) }}>Review received workspace</button>}
      </div>
    </details>
  </section>
}
