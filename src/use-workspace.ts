import { useEffect, useRef, useState } from 'react'
import { connectWorkspace, type Snapshot } from './db'
import type { Workspace } from './model'

export function useWorkspace() {
  const connection = useRef<ReturnType<typeof connectWorkspace> | undefined>(undefined)
  const saving = useRef(false)
  const [snapshot, setSnapshot] = useState<Snapshot>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let database: ReturnType<typeof connectWorkspace>
    try {
      database = connectWorkspace()
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not start the local database.')
      return
    }

    connection.current = database
    database.request({ op: 'load' }).then(
      loaded => { if (connection.current === database) setSnapshot(loaded) },
      error => { if (connection.current === database) setError(error.message) },
    )
    return () => {
      connection.current = undefined
      database.close()
    }
  }, [])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 4200)
    return () => clearTimeout(timer)
  }, [notice])

  async function saveWorkspace(edit: (workspace: Workspace) => Workspace, successMessage: string) {
    const database = connection.current
    if (!snapshot || !database || saving.current) return false

    saving.current = true
    setBusy(true)
    setError('')
    try {
      const saved = await database.request({ op: 'save', data: edit(snapshot.value), expectedRevision: snapshot.revision })
      if (connection.current !== database) return false
      setSnapshot(saved)
      setNotice(successMessage)
      return true
    } catch (error) {
      if (connection.current === database) setError(error instanceof Error ? error.message : String(error))
      return false
    } finally {
      saving.current = false
      if (connection.current === database) setBusy(false)
    }
  }

  return { snapshot, busy, error, setError, notice, saveWorkspace }
}
