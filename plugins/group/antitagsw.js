// Credits
// Script Hsin Asistent By ONEPAY-ID
// Developer RyuZen
// Website panel https://onepay.web.id

import store from '../../utils/store.js'

const handler = async (m, { args, usedPrefix, command }) => {
  // 1. GUARD — only group admins or the owner may configure it.
  if (!m.isAdmin && !m.isOwner) {
    return await m.reply(
      `*Permission Required*\n\n` +
      `You must be an administrator in this group to configure anti tag SW.`
    )
  }

  const key = `antitagsw:${m.chat}`
  const isOn = store.getSetting(key) === 'on'
  const arg = (args[0] || '').toLowerCase()

  // 2. No argument — show current status.
  if (!arg) {
    return await m.reply(
      `*Anti Tag SW*\n\n` +
      `Status : ${isOn ? 'ON' : 'OFF'}\n` +
      `Deletes the notice that appears when someone mentions this group in their WhatsApp status.\n\n` +
      `Usage:\n` +
      `${usedPrefix}${command} on  - delete tag SW automatically\n` +
      `${usedPrefix}${command} off - allow tag SW again`
    )
  }

  // 3. VALIDATE
  if (!['on', 'off'].includes(arg)) {
    return await m.reply(`Invalid option. Use: ${usedPrefix}${command} on | off`)
  }

  if ((arg === 'on') === isOn) {
    return await m.reply(`Anti tag SW is already *${arg.toUpperCase()}* in this group.`)
  }

  // 4. WORK + DELIVER
  store.setSetting(key, arg)

  if (arg === 'off') {
    return await m.reply(`*Anti Tag SW OFF*\n\nTag SW notices are no longer deleted in this group.`)
  }

  return await m.reply(
    `*Anti Tag SW ON*\n\n` +
    `Every tag SW notice from a member is deleted automatically.\n` +
    `Group admins and the bot owner are exempt.` +
    (m.isBotAdmin ? '' : `\n\n[!] Make the bot a group admin, otherwise it cannot delete messages.`)
  )
}

handler.help = ['antitagsw <on/off>']
handler.tags = ['group']
handler.command = ['antitagsw']
handler.group = true

export default handler
