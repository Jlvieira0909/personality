export type Category = 'Evento' | 'Consulta' | 'Aniversário' | 'Prazo'
export const categories: Category[] = ['Evento', 'Consulta', 'Aniversário', 'Prazo']

export const categoryLabels: Record<Category, string> = {
  Evento: 'Event', Consulta: 'Appointment', 'Aniversário': 'Birthday', Prazo: 'Deadline',
}

export interface Reminder {
  id: string
  title: string
  date: string
  time: string
  category: Category
  note: string
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('lembretes', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('data')
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function load(): Promise<Reminder[]> {
  const db = await open()
  return new Promise((resolve, reject) => {
    const req = db.transaction('data').objectStore('data').get('events')
    req.onsuccess = () => resolve(req.result ?? [])
    req.onerror = () => reject(req.error)
  })
}

export async function save(list: Reminder[]): Promise<void> {
  const db = await open()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('data', 'readwrite')
    tx.objectStore('data').put(list, 'events')
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error)
  })
}

export function daysUntil(date: string): number {
  const [y, m, d] = date.split('-').map(Number)
  const now = new Date()
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5)
}

export function formatDate(e: Reminder): string {
  const text = new Date(`${e.date}T12:00`).toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })
  return e.time ? `${text}, ${e.time}` : text
}

export function isReminder(x: any): x is Reminder {
  return !!x && typeof x.id === 'string' && typeof x.title === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.date)
    && typeof x.time === 'string' && typeof x.note === 'string' && categories.includes(x.category)
}

export async function shareFile(name: string, content: string, type: string) {
  const file = new File([content], name, { type })
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] }).catch(() => {})
    return
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

export function toICS(e: Reminder): string {
  const esc = (s: string) => s.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n')
  const day = e.date.replace(/-/g, '')
  const start = e.time ? `DTSTART:${day}T${e.time.replace(':', '')}00` : `DTSTART;VALUE=DATE:${day}`
  const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '')
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//reminders//EN', 'BEGIN:VEVENT',
    `UID:${e.id}`, `DTSTAMP:${stamp}`, start, `SUMMARY:${esc(e.title)}`, `DESCRIPTION:${esc(e.note)}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Reminder', `TRIGGER:${e.time ? '-PT2H' : '-PT15H'}`, 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR'].join('\r\n')
}
