// Hsin Asistent — Video to MP3
// Uses the existing WhatsApp media downloader and FFmpeg conversion utility.

import { downloadMedia, getWaitMessage } from '../../utils/myfunction.js'
import { convertVideoToMp3 } from '../../utils/audio.js'

const MAX_INPUT_BYTES = 64 * 1024 * 1024

const handler = async (m, { conn, usedPrefix, command }) => {
  const quoted = m.quoted
  const targetMsg = quoted ? quoted.msg : m.msg
  const targetType = quoted ? quoted.type : m.type
  const videoNode = targetMsg?.videoMessage || (targetType === 'videoMessage' ? targetMsg : null)

  if (targetType !== 'videoMessage' || !videoNode) {
    return await m.reply(
      `*Video to MP3*\n\n` +
      `Kirim video dengan caption ${usedPrefix}${command}, atau reply video lalu ketik ${usedPrefix}${command}.\n\n` +
      `*Batas:* video maksimal 64 MB. Output MP3 128 kbps.`
    )
  }

  const declaredSize = Number(videoNode.fileLength || 0)
  if (Number.isFinite(declaredSize) && declaredSize > MAX_INPUT_BYTES) {
    throw new Error('Ukuran video terlalu besar. Maksimal 64 MB.')
  }

  await m.reply(getWaitMessage())

  const videoBuffer = await downloadMedia(targetMsg, 'video')
  if (!Buffer.isBuffer(videoBuffer) || videoBuffer.length === 0) {
    throw new Error('Video kosong atau gagal diunduh dari WhatsApp.')
  }
  if (videoBuffer.length > MAX_INPUT_BYTES) {
    throw new Error('Ukuran video terlalu besar. Maksimal 64 MB.')
  }

  const mp3Buffer = await convertVideoToMp3(videoBuffer, {
    bitrate: '128k',
    maxOutputBytes: 24 * 1024 * 1024
  })

  return await conn.sendMessage(
    m.chat,
    {
      audio: mp3Buffer,
      mimetype: 'audio/mpeg',
      fileName: 'hsin-audio.mp3',
      ptt: false
    },
    { quoted: m }
  )
}

handler.help = ['tomp3']
handler.tags = ['tools']
handler.command = ['tomp3']

export default handler
