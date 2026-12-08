/**
CREATORE: RYUZEN 
WHATSAPP CHANNEL: https://whatsapp.com/channel/0029Vb8uZFiDZ4LSSqvABo1S
Panel Pterodactyl: https://onepay.web.id/
**/

import { Button, Carousel } from '@shirokocode/shiroko-baileys'
import { kyzzzRequest } from '../../utils/kyzzz.js'

const handler = async (m, { conn, sock, text, reply, usedPrefix, command }) => {
  const client = conn || sock || global.mainSock || global.conn
  const query = String(text || '').trim()

  if (!query) {
    return reply(
      `*Pinterest Search Carousel*\n\n` +
      `Contoh:\n${usedPrefix}${command} aesthetic wallpaper\n` +
      `${usedPrefix}${command} anime wallpaper`
    )
  }

  if (!client) return reply('❌ Koneksi WhatsApp tidak tersedia.')

  try {
    await client.sendMessage(m.chat, { react: { text: '⏳', key: m.key } })

    const response = await kyzzzRequest({
      path: '/api/search/pinterest-v2',
      query: { q: query },
      timeout: 20000
    })
    const data = response.json

    if (!data?.status || !Array.isArray(data.result) || data.result.length === 0) {
      await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } })
      return reply(`❌ Tidak ada gambar ditemukan untuk *"${query}"*.`)
    }

    const validItems = data.result.filter((item) =>
      item && typeof item.image === 'string' && /^https?:\/\//i.test(item.image)
    )
    if (validItems.length === 0) {
      await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } })
      return reply(`❌ Tidak ada URL gambar valid yang dapat dimuat untuk *"${query}"*.`)
    }

    const targetList = validItems.slice(0, 7)
    const cardResults = await Promise.all(targetList.map(async (item, index) => {
      try {
        const cardTitle = String(item.title || '').trim() || query
        const pinnerName = item.pinner || item.username || 'Pinterest User'
        const pinLink = /^https?:\/\//i.test(String(item.link || ''))
          ? item.link
          : `https://pinterest.com/search/pins/?q=${encodeURIComponent(query)}`
        const likes = Number(item.likes)
        const captionBody =
          `🔍 *Search:* ${query}\n` +
          `🖼️ *Title:* ${cardTitle.length > 45 ? `${cardTitle.slice(0, 42)}...` : cardTitle}\n` +
          `👤 *Pinner:* ${pinnerName}` +
          (Number.isFinite(likes) && likes > 0 ? `\n❤️ *Likes:* ${likes.toLocaleString('id-ID')}` : '')

        const card = new Button(client)
          .setImage(item.image)
          .setTitle(`📌 Gambar ${index + 1}/${targetList.length}`)
          .setBody(captionBody)
          .setFooter(`© ${global.botName || 'Hsin Asistent'} • Pinterest`)
          .addUrl('📌 Buka Pinterest', pinLink)

        return await card.toCard()
      } catch (error) {
        console.error(`[PIN CAROUSEL CARD ${index + 1}]`, error?.message || error)
        return null
      }
    }))

    const resolvedCards = cardResults.filter(Boolean)
    if (resolvedCards.length === 0) {
      await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } })
      return reply('❌ Gagal menyiapkan media carousel gambar.')
    }

    const carousel = new Carousel(client)
      .setBody(`📌 *PINTEREST CAROUSEL RESULT*\n\nDitemukan *${resolvedCards.length}* gambar untuk *"${query}"*. Geser ke samping ⏩`)
      .setFooter(`© ${global.botName || 'Hsin Asistent'} • Pinterest`)
      .addCard(resolvedCards)

    await carousel.send(m.chat, { quoted: m.raw })
    await client.sendMessage(m.chat, { react: { text: '✅', key: m.key } })
  } catch (error) {
    console.error('[PINTEREST CAROUSEL ERROR]', error?.response?.data || error?.message || error)
    try {
      await client.sendMessage(m.chat, { react: { text: '❌', key: m.key } })
    } catch {}
    return reply('❌ Terjadi kesalahan saat membuat carousel Pinterest. Periksa konfigurasi API Kyzzz atau coba lagi nanti.')
  }
}

handler.help = ['pinterest <kata_kunci>', 'pin <kata_kunci>']
handler.tags = ['search']
handler.command = ['pinterest', 'pin']
handler.limit = true
handler.register = true

export default handler
