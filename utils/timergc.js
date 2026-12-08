// Credits
// Script Hsin Asistent By ONEPAY-ID
// Developer RyuZen
// Website panel https://onepay.web.id

import store from './store.js'
import logger from './logger.js'

// Group timer: closes a group (only admins can send) at one time and opens it again at another,
// every day, in WIB. "timergc 00:00 | 06:00" → closed from 00:00, open again at 06:00.
export const TIMER_PREFIX = 'timergc:'
export const TIMEZONE = 'Asia/Jakarta'
export const TIMEZONE_LABEL = 'WIB'

const TICK_MS = 30 * 1000
const RETRY_MS = 5 * 60 * 1000

const pad = (n) => String(n).padStart(2, '0')

// "00:00", "6:30" or "06.30" → { minutes, label } or null
export function parseClock(text) {
  const found = String(text || '').trim().match(/^(\d{1,2})[:.](\d{2})$/)
  if (!found) return null
  const hour = Number(found[1])
  const minute = Number(found[2])
  if (hour > 23 || minute > 59) return null
  return { minutes: hour * 60 + minute, label: `${pad(hour)}:${pad(minute)}` }
}

export function nowMinutes(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: TIMEZONE
  }).formatToParts(date)
  const get = (type) => Number(parts.find((p) => p.type === type).value)
  return get('hour') * 60 + get('minute')
}

// Is the group supposed to be closed at this minute of the day? (works across midnight)
export function isClosedAt(now, close, open) {
  return close < open ? now >= close && now < open : now >= close || now < open
}

export const timerKey = (chat) => `${TIMER_PREFIX}${chat}`

export function getTimer(chat) {
  const raw = store.getSetting(timerKey(chat))
  if (!raw || raw === 'off') return null
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

export function setTimer(chat, { close, open }) {
  // state stays null until the scheduler has matched the group to the schedule once
  store.setSetting(timerKey(chat), JSON.stringify({ close, open, state: null }))
}

export function disableTimer(chat) {
  store.setSetting(timerKey(chat), 'off')
}

// ─── SCHEDULER ───────────────────────────────────────────────────────────────
const retryAt = new Map()

// One pass over every group that has a timer. Exported with an injectable clock for testing.
export async function runTimerPass(sock, now = nowMinutes()) {
  for (const { key, value } of store.listSettings(TIMER_PREFIX)) {
    if (value === 'off') continue

    const chat = key.slice(TIMER_PREFIX.length)
    let config
    try {
      config = JSON.parse(value)
    } catch {
      continue
    }

    const close = parseClock(config.close)
    const open = parseClock(config.open)
    if (!close || !open || store.getBlacklist(chat)) continue

    const desired = isClosedAt(now, close.minutes, open.minutes) ? 'closed' : 'open'
    if (config.state === desired) continue
    if ((retryAt.get(chat) || 0) > Date.now()) continue

    try {
      const metadata = await sock.groupMetadata(chat)
      const isClosed = Boolean(metadata.announce)

      // only touch the group when it really differs, so manual changes are not announced twice
      if (isClosed !== (desired === 'closed')) {
        await sock.groupSettingUpdate(chat, desired === 'closed' ? 'announcement' : 'not_announcement')
        await sock.sendMessage(chat, {
          text:
            desired === 'closed'
              ? `🔒 *Grup ditutup otomatis*\nHanya admin yang bisa mengirim pesan.\nDibuka kembali pukul ${open.label} ${TIMEZONE_LABEL}.`
              : `🔓 *Grup dibuka otomatis*\nSemua anggota bisa mengirim pesan lagi.\nDitutup lagi pukul ${close.label} ${TIMEZONE_LABEL}.`
        })
      }

      store.setSetting(key, JSON.stringify({ ...config, state: desired }))
      retryAt.delete(chat)
    } catch (err) {
      // not an admin, kicked from the group, or offline — try again in a few minutes
      retryAt.set(chat, Date.now() + RETRY_MS)
      logger.error(`Group timer failure [${chat}]`, err)
    }
  }
}

let currentSock = null
let interval = null

// Called on every (re)connect: the interval is created once and always uses the newest socket.
export function startGroupTimer(sock) {
  currentSock = sock
  if (interval) return

  interval = setInterval(() => {
    if (!currentSock) return
    runTimerPass(currentSock).catch((err) => logger.error('Group timer scan failure', err))
  }, TICK_MS)
}
