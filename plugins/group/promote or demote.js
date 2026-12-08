/**
CREATORE: RYUZEN 
WHATSAPP CHANNEL: https://whatsapp.com/channel/0029Vb8uZFiDZ4LSSqvABo1S
Panel Pterodactyl: https://onepay.web.id/
**/

import { jidNormalizedUser } from '@shirokocode/shiroko-baileys'

const normalizeJid = (jid) => {
  if (!jid || typeof jid !== 'string') return null
  try {
    return jidNormalizedUser(jid)
  } catch {
    return jid
  }
}

const handler = async (m, { conn, args, usedPrefix, command }) => {
  if (!m.isGroup) return m.reply('Perintah ini hanya dapat digunakan di dalam grup.')

  if (!m.isAdmin && !m.isOwner) {
    return m.reply('Kamu harus menjadi admin grup untuk menggunakan perintah ini.')
  }

  if (!m.isBotAdmin) {
    return m.reply('Bot harus menjadi admin grup terlebih dahulu agar dapat mengubah admin anggota.')
  }

  const contextInfo =
    m.msg?.extendedTextMessage?.contextInfo ||
    m.msg?.[m.type]?.contextInfo ||
    {}
  const mentionedJids = Array.isArray(contextInfo.mentionedJid)
    ? contextInfo.mentionedJid
    : []
  const targetJids = mentionedJids.length
    ? mentionedJids
    : (m.quoted?.sender ? [m.quoted.sender] : [])

  if (targetJids.length === 0) {
    return m.reply(
      `Tag satu anggota atau reply pesan target.\n\n` +
      `Contoh: ${usedPrefix}${command} @user`
    )
  }

  if (targetJids.length > 1) {
    return m.reply('Tag hanya satu anggota dalam satu perintah.')
  }

  let metadata
  try {
    metadata = await conn.groupMetadata(m.chat)
  } catch {
    return m.reply('Gagal mengambil data anggota grup. Coba lagi beberapa saat.')
  }

  const participants = Array.isArray(metadata?.participants) ? metadata.participants : []
  const requestedJid = normalizeJid(targetJids[0])
  const target = participants.find((participant) => {
    const participantIds = [participant.id, participant.phoneNumber, participant.lid]
      .map(normalizeJid)
      .filter(Boolean)
    return participantIds.includes(requestedJid)
  })

  if (!target?.id) {
    return m.reply('Target tidak ditemukan sebagai anggota grup ini.')
  }

  const targetIds = [target.id, target.phoneNumber, target.lid]
    .map(normalizeJid)
    .filter(Boolean)
  const botIds = [m.botJid, conn.user?.id, conn.user?.lid]
    .map(normalizeJid)
    .filter(Boolean)

  if (targetIds.some((id) => botIds.includes(id))) {
    return m.reply('Status admin bot tidak dapat diubah melalui perintah ini.')
  }

  const isAdmin = target.admin === 'admin' || target.admin === 'superadmin'
  const action = command.toLowerCase() === 'promote' ? 'promote' : 'demote'

  if (action === 'promote' && isAdmin) {
    return m.reply('Target sudah menjadi admin grup.')
  }

  if (action === 'demote' && !isAdmin) {
    return m.reply('Target bukan admin grup.')
  }

  if (action === 'demote' && target.admin === 'superadmin') {
    return m.reply('Superadmin grup tidak dapat diturunkan melalui perintah ini.')
  }

  try {
    await conn.groupParticipantsUpdate(m.chat, [target.id], action)
    const label = action === 'promote' ? 'dipromosikan menjadi admin' : 'diturunkan dari admin'
    return conn.sendMessage(
      m.chat,
      { text: `Berhasil: @${target.id.split('@')[0]} ${label}.`, mentions: [target.id] },
      { quoted: m }
    )
  } catch (error) {
    console.error(`[${action}] Failed in ${m.chat}:`, error)
    return m.reply(`Gagal mengubah status admin target. Pastikan bot memiliki izin yang diperlukan.`)
  }
}

handler.help = ['promote @user', 'demote @user']
handler.tags = ['group']
handler.command = ['promote', 'demote']
handler.group = true

export default handler
