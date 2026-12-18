import type { On } from 'claude-code'

const clone = (value: unknown): unknown => JSON.parse(JSON.stringify(value))

/**
 * The plugin's store as the engine keeps it for every session of an account:
 * each key stands at a version, and a write or removal given `ifVersion` lands
 * only while the key still stands there. `other` writes as another session
 * would (undefined removes the key); `race` has another session write once,
 * just before this one's next conditional write of that key arrives.
 */
export const versionedStore = (on: On, store: Map<string, unknown>) => {
  const versions = new Map<string, number>()
  const races = new Map<string, { value: unknown }>()
  let last = 0
  const versionOf = (key: string) => versions.get(key) ?? 0
  const other = (key: string, value: unknown) => {
    if (value === undefined) {
      store.delete(key)
      versions.delete(key)
    } else {
      store.set(key, clone(value))
      versions.set(key, ++last)
    }
  }
  for (const key of store.keys()) versions.set(key, ++last)
  const runRace = (key: string, ifVersion: number | undefined) => {
    const r = races.get(key)
    if (ifVersion === undefined || !r) return
    races.delete(key)
    other(key, r.value)
  }
  on('store.get', (_, e) => {
    const { key, isVersioned } = e as { key: string; isVersioned?: true }
    return isVersioned ? { value: store.get(key), version: versionOf(key) } : { value: store.get(key) }
  })
  on('store.set', (_, e) => {
    const { key, value, ifVersion } = e as { key: string; value: unknown; ifVersion?: number }
    runRace(key, ifVersion)
    if (ifVersion !== undefined && ifVersion !== versionOf(key)) return { value: { isSet: false, version: versionOf(key) } }
    other(key, value)
    return { value: ifVersion === undefined ? undefined : { isSet: true, version: versionOf(key) } }
  })
  on('store.delete', (_, e) => {
    const { key, ifVersion } = e as { key: string; ifVersion?: number }
    runRace(key, ifVersion)
    if (ifVersion !== undefined && ifVersion !== versionOf(key)) return { value: { isDeleted: false, version: versionOf(key) } }
    other(key, undefined)
    return { value: ifVersion === undefined ? undefined : { isDeleted: true, version: 0 } }
  })
  on('store.keys', () => ({ value: [...store.keys()] }))
  return {
    /** Another session's write of `key`, at a new version. */
    other,
    /** Another session writes `value` to `key` right before this session's next conditional write of it. */
    race: (key: string, value: unknown) => void races.set(key, { value }),
  }
}
