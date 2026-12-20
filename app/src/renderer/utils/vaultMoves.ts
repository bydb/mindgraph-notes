export interface VaultMove {
  oldPath: string
  newPath: string
  isDir: boolean
}

export function pathKey(p: string, platform = typeof window === 'undefined' ? '' : window.electronAPI?.platform) {
  const key = p.normalize('NFC')
  return platform === 'darwin' || platform === 'win32' ? key.toLowerCase() : key
}

export function affectedByMoves(moves: VaultMove[]) {
  const roots = moves.flatMap(m => [m.oldPath, m.newPath].map(p => ({ key: pathKey(p), dir: m.isDir })))
  return (p: string) => {
    const key = pathKey(p)
    return roots.some(r => key === r.key || (r.dir && key.startsWith(r.key + '/')))
  }
}

// Alle Pfade beziehen sich auf den Zustand vor dem Stapel. Ein explizit
// verschobenes Kind hat Vorrang vor seinem Elternordner.
export function vaultPathMapper(moves: readonly VaultMove[]) {
  const ordered = [...moves].sort((a, b) => b.oldPath.length - a.oldPath.length)
  const targets = new Map(moves.filter(m => !m.isDir).map(m => [pathKey(m.newPath), m.newPath]))
  return (path: string): string => {
    const move = ordered.find(m => path === m.oldPath || (m.isDir && path.startsWith(m.oldPath + '/')))
    const next = move ? move.newPath + path.slice(move.oldPath.length) : path
    return targets.get(pathKey(next)) ?? next
  }
}
