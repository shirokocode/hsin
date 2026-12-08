// Credits
// Script Hsin Asistent By ONEPAY-ID
// Developer RyuZen
// Website panel https://onepay.web.id

import {
  TIMEZONE_LABEL, disableTimer, getTimer, isClosedAt, nowMinutes, parseClock, setTimer
} from '../../utils/timergc.js'

const handler = async (m, { text, usedPrefix, command }) => {
  // 1. GUARD — only group admins or the owner may configure it.
  if (!m.isAdmin && !m.isOwner) {
    return await m.reply(
      `*Permission Required*\n\n` +
      `You must be an administrator in this group to configure the group timer.`
    )
  }

  const input = String(text || '').trim()
  const current = getTimer(m.chat)

  // 2. No input — show the current schedule and how to set it.
  if (!input) {
    const status = current
      ? `Tutup : ${current.close} ${TIMEZONE_LABEL}\nBuka  : ${current.open} ${TIMEZONE_LABEL}\n` +
        `Sekarang: ${isClosedAt(nowMinutes(), parseClock(current.close).minutes, parseClock(current.open).minutes) ? 'jam tutup' : 'jam buka'}`
      : 'Belum diatur.'

    return await m.reply(
      `*Timer Grup*\n\n${status}\n\n` +
      `Format: ${usedPrefix}${command} <waktu tutup> | <waktu buka>\n` +
      `Contoh: ${usedPrefix}${command} 00:00 | 06:00\n` +
      `Matikan: ${usedPrefix}${command} off`
    )
  }

  // 3. OFF
  if (/^(off|mati|hapus|reset)$/i.test(input)) {
    if (!current) return await m.reply('Timer grup belum aktif di grup ini.')
    disableTimer(m.chat)
    return await m.reply('*Timer Grup OFF*\n\nGrup tidak lagi ditutup atau dibuka otomatis.')
  }

  // 4. VALIDATE
  const parts = input.split('|')
  const close = parts.length === 2 ? parseClock(parts[0]) : null
  const open = parts.length === 2 ? parseClock(parts[1]) : null

  if (!close || !open) {
    return await m.reply(
      `*Format Salah*\n\n` +
      `Tulis dua waktu (jam 00:00–23:59) dipisah tanda |, yaitu waktu tutup lalu waktu buka.\n\n` +
      `Contoh: ${usedPrefix}${command} 00:00 | 06:00`
    )
  }

  if (close.minutes === open.minutes) {
    return await m.reply('*Format Salah*\n\nWaktu tutup dan waktu buka tidak boleh sama.')
  }

  // 5. WORK + DELIVER
  setTimer(m.chat, { close: close.label, open: open.label })

  return await m.reply(
    `*Timer Grup ON*\n\n` +
    `Tutup : ${close.label} ${TIMEZONE_LABEL}\n` +
    `Buka  : ${open.label} ${TIMEZONE_LABEL}\n\n` +
    `Berlaku setiap hari. Jika sekarang sudah masuk jam tutup, grup ditutup dalam sekitar 30 detik.` +
    (m.isBotAdmin ? '' : `\n\n[!] Jadikan bot admin grup, kalau tidak bot tidak bisa menutup atau membuka grup.`)
  )
}

handler.help = ['timergc <tutup> | <buka>']
handler.tags = ['group']
handler.command = ['timergc']
handler.group = true

export default handler
