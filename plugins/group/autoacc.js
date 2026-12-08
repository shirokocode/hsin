/**
CREATORE: RYUZEN 
WHATSAPP CHANNEL: https://whatsapp.com/channel/0029Vb8uZFiDZ4LSSqvABo1S
Panel Pterodactyl: https://onepay.web.id/
**/

import store from '../../utils/store.js'
import { syncPendingAutoAcc } from '../../utils/autoacc.js'

const handler = async (m, { conn, args, usedPrefix, command }) => {
  if (!m.isGroup) return m.reply('Perintah AutoACC hanya dapat digunakan di dalam grup.')
  if (!m.isAdmin && !m.isOwner) return m.reply('Hanya admin grup yang dapat mengatur AutoACC.')

  const key = `autoacc:${m.chat}`
  const current = store.getSetting(key) === 'on'
  const option = String(args[0] || 'status').toLowerCase()

  if (option === 'status') {
    return m.reply(`*AutoACC — Pengaturan Grup*\n\nStatus: *${current ? 'ON' : 'OFF'}*\nJeda antar-ACC: *3 detik*\n\nGunakan:\n• ${usedPrefix}${command} on\n• ${usedPrefix}${command} off\n• ${usedPrefix}${command} status`)
  }
  if (!['on', 'off'].includes(option)) return m.reply(`Pilihan tidak valid. Gunakan ${usedPrefix}${command} on, off, atau status.`)
  if ((option === 'on') === current) return m.reply(`AutoACC sudah *${option.toUpperCase()}* di grup ini.`)

  store.setSetting(key, option)
  if (option === 'off') return m.reply('*AutoACC berhasil dinonaktifkan.* Antrean yang belum diproses akan dihentikan.')

  let syncMessage = 'Permintaan pending lama tidak dapat disinkronkan.'
  try {
    const result = await syncPendingAutoAcc(conn, m.chat)
    syncMessage = result.queued
      ? `${result.queued} permintaan pending ditemukan dan masuk antrean.`
      : `Tidak ada permintaan pending lama${result.totalPending ? ' yang perlu diproses' : ''}.`
  } catch (error) {
    console.error('[AutoACC] Pending request sync failed:', error)
    syncMessage = 'Gagal mengambil daftar pending. Permintaan baru tetap akan diproses jika event diterima.'
  }
  return m.reply(`*AutoACC berhasil diaktifkan* untuk grup ini.\n${syncMessage}\nJeda antar-ACC: 3 detik.`)
}

handler.help = ['autoacc <on/off/status>']
handler.tags = ['group']
handler.command = ['autoacc']
handler.group = true

export default handler
