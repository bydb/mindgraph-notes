// Beim Aufbau einer Notiz brauchen wir echte Zeitstempel. Ist die Datei
// seit dem Lesen verschwunden, greift die lokale Fehlerbehandlung des Öffners.
export async function requireFileStats(path: string) {
  const stats = await window.electronAPI.getFileStats(path)
  if (!stats.exists) throw new Error('Datei nicht mehr vorhanden: ' + path)
  return stats
}
