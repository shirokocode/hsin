/**
CREATORE: RYUZEN
WHATSAPP CHANNEL: https://whatsapp.com/channel/0029Vb8uZFiDZ4LSSqvABo1S
Panel Pterodactyl: https://onepay.web.id/
**/

import { jidNormalizedUser } from '@shirokocode/shiroko-baileys'

function normalize(jid) {
  if (!jid || typeof jid !== 'string') return ''
  try {
    return jidNormalizedUser(jid)
  } catch {
    return jid
  }
}

function participantIds(participant) {
  return [participant?.id, participant?.phoneNumber, participant?.lid]
    .filter(Boolean)
    .map(normalize)
}

const handler = async (m, { conn }) => {
  if (!m.isGroup) return m.reply('Perintah ini hanya dapat digunakan di dalam grup.')

  if (!m.isOwner && !m.isAdmin) {
    return m.reply('Kamu harus menjadi admin grup untuk menggunakan perintah ini.')
  }

  if (!m.isBotAdmin) {
    return m.reply('Bot harus menjadi admin grup terlebih dahulu agar dapat mengeluarkan anggota.')
  }

  const context = m.msg?.extendedTextMessage?.contextInfo || m.msg?.[m.type]?.contextInfo
  const mentioned = (context?.mentionedJid || []).filter(Boolean)
  const replied = m.quoted?.sender

  if ((replied && mentioned.length) || mentioned.length > 1) {
    return m.reply('Tentukan hanya satu target: tag satu anggota atau reply pesan target.')
  }

  const targetJid = replied || mentioned[0]
  if (!targetJid) {
    return m.reply('Tag anggota atau reply pesan target yang ingin dikeluarkan.')
  }

  const metadata = m.groupMetadata || await conn.groupMetadata(m.chat).catch(() => null)
  if (!metadata?.participants) {
    return m.reply('Gagal mengambil daftar anggota grup. Coba lagi beberapa saat.')
  }

  const targetId = normalize(targetJid)
  const participants = metadata.participants
  const target = participants.find((participant) => participantIds(participant).includes(targetId))

  if (!target) {
    return m.reply('Target tidak ditemukan sebagai anggota grup ini.')
  }

  const targetIds = participantIds(target)
  const botIds = [m.botJid, conn.user?.id, conn.user?.lid].filter(Boolean).map(normalize)
  if (targetIds.some((id) => botIds.includes(id))) {
    return m.reply('Bot tidak dapat mengeluarkan dirinya sendiri.')
  }

  const senderIds = [m.sender, m.key?.participantAlt].filter(Boolean).map(normalize)
  if (targetIds.some((id) => senderIds.includes(id))) {
    return m.reply('Kamu tidak dapat mengeluarkan diri sendiri melalui perintah ini.')
  }

  const targetIsAdmin = target.admin === 'admin' || target.admin === 'superadmin'
  if (targetIsAdmin && !m.isOwner) {
    return m.reply('Admin grup tidak dapat mengeluarkan admin lain. Hanya owner bot yang dapat menjalankan tindakan tersebut.')
  }

  try {
    await conn.groupParticipantsUpdate(m.chat, [target.id || targetJid], 'remove')
    const displayJid = target.id || targetJid
    return m.reply(`Berhasil mengeluarkan @${displayJid.split('@')[0]} dari grup.`, {
      mentions: [displayJid]
    })
  } catch (error) {
    const detail = error?.message ? `\nDetail: ${error.message}` : ''
    return m.reply(`Gagal mengeluarkan target. Pastikan bot memiliki izin admin dan target dapat dikeluarkan.${detail}`)
  }
}

handler.help = ['kick @user']
handler.tags = ['group']
handler.command = ['kick']
handler.group = true

export default handler
