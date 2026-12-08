// Credits
// Script Hsin Asistent By ONEPAY-ID
// Developer RyuZen
// Website panel https://onepay.web.id

import databaseApi from '../../utils/rpgDatabase.js'
import { formatCurrency, getCleanNumber } from '../../utils/rpgEconomy.js'

const MAX_AMOUNT = 1e12
const UNITS = { k: 1e3, m: 1e6, b: 1e9, t: 1e12 }

// "50000", "100k", "1.5m" → integer, or null when it is not an amount
function parseAmount(raw) {
  const found = String(raw || '').trim().toLowerCase().match(/^(\d+(?:\.\d+)?)(k|m|b|t)?$/)
  if (!found) return null
  const value = Math.floor(Number(found[1]) * (UNITS[found[2]] || 1))
  return Number.isFinite(value) ? value : null
}

// Owner tool for testing the RPG economy: add, set or remove someone's balance.
const handler = async (m, { args, usedPrefix, command }) => {
  const mode = command === 'setmoney' ? 'set' : command === 'delmoney' ? 'del' : 'add'

  const usage =
    `*${mode === 'set' ? 'Set' : mode === 'del' ? 'Kurangi' : 'Tambah'} Saldo RPG*\n\n` +
    `${usedPrefix}${command} <jumlah>            → untuk dirimu sendiri\n` +
    `${usedPrefix}${command} @user <jumlah>      → untuk user yang di-tag\n` +
    `${usedPrefix}${command} <jumlah>  (balas pesan user)\n` +
    `${usedPrefix}${command} <nomor> <jumlah>\n\n` +
    `Jumlah boleh 50000, 100k, 2.5m, atau 1b.`

  // 1. Who is the target, and what is the amount?
  const mentioned = m.mentionedJid || m.msg?.extendedTextMessage?.contextInfo?.mentionedJid || []
  const tokens = args.filter((a) => !a.startsWith('@'))

  let targetJid = mentioned[0] || m.quoted?.sender || ''
  let amountToken
  if (targetJid) amountToken = tokens[0]
  else if (tokens.length >= 2) [targetJid, amountToken] = tokens
  else {
    targetJid = m.senderNumber || m.sender
    amountToken = tokens[0]
  }

  const amount = parseAmount(amountToken)
  const number = getCleanNumber(targetJid)

  if (amount === null || !number) return await m.reply(usage)
  if (amount > MAX_AMOUNT) return await m.reply(`Jumlah terlalu besar. Maksimal ${formatCurrency(MAX_AMOUNT)}.`)
  if (mode !== 'set' && amount === 0) return await m.reply(usage)

  // 2. The target must already have an RPG wallet.
  const user = databaseApi.getUser(number)
  if (!user || user.registered !== 1) {
    return await m.reply(
      `*Saldo RPG*\n\nPengguna ${number} belum terdaftar di RPG.\n` +
      `Minta dia mengetik ${usedPrefix}daftar <nama> dulu (kamu juga perlu daftar kalau mau mengetes dirimu sendiri).`
    )
  }

  // 3. WORK
  const before = user.balance || 0
  let after
  if (mode === 'add') after = databaseApi.addBalance(number, amount, 'Owner addmoney')
  else if (mode === 'set') after = databaseApi.setBalance(number, amount, 'Owner setmoney')
  else after = databaseApi.setBalance(number, Math.max(0, before - amount), 'Owner delmoney')

  // 4. DELIVER
  const label = mode === 'add' ? 'Ditambah' : mode === 'set' ? 'Diatur ke' : 'Dikurangi'
  return await m.reply(
    `*Saldo RPG Diperbarui*\n\n` +
    `Pemilik : ${user.name || number}\n` +
    `${label} : ${formatCurrency(amount)}\n` +
    `Sebelum : ${formatCurrency(before)}\n` +
    `Sekarang: ${formatCurrency(after)}`
  )
}

handler.help = ['addmoney <jumlah>', 'setmoney <jumlah>', 'delmoney <jumlah>']
handler.tags = ['owner']
handler.command = ['addmoney', 'setmoney', 'delmoney']
handler.owner = true

export default handler
