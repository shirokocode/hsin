/**
CREATORE: RYUZEN 
WHATSAPP CHANNEL: https://whatsapp.com/channel/0029Vb8uZFiDZ4LSSqvABo1S
Panel Pterodactyl: https://onepay.web.id/
**/

import { jidNormalizedUser } from '@shirokocode/shiroko-baileys'
import store from './store.js'
import logger from './logger.js'

const SETTING_PREFIX = 'autoacc:'
const APPROVAL_DELAY_MS = 3000
const queues = new Map()
const pendingKeys = new Set()
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function normalizeJid(jid) {
  if (typeof jid !== 'string' || !jid) return null
  try { return jidNormalizedUser(jid) } catch { return jid }
}

function requestJid(entry) {
  if (typeof entry === 'string') return entry
  return entry?.jid || entry?.id || entry?.participant || null
}

function botIsAdmin(metadata, sock) {
  const botIds = [sock.user?.id, sock.user?.lid].map(normalizeJid).filter(Boolean)
  return (metadata?.participants || []).some((participant) => {
    const ids = [participant.id, participant.phoneNumber, participant.lid].map(normalizeJid).filter(Boolean)
    return ids.some((id) => botIds.includes(id)) && ['admin', 'superadmin'].includes(participant.admin)
  })
}

function enqueue(groupJid, requests) {
  let queue = queues.get(groupJid)
  if (!queue) { queue = []; queues.set(groupJid, queue) }
  for (const entry of requests) {
    const jid = requestJid(entry)
    if (!jid || !jid.includes('@')) continue
    const key = `${groupJid}:${normalizeJid(jid)}`
    if (pendingKeys.has(key)) continue
    pendingKeys.add(key)
    queue.push(jid)
  }
  return queue
}

async function processQueue(sock, groupJid, queue) {
  let approvedCount = 0
  while (queue.length) {
    const jid = queue.shift()
    const key = `${groupJid}:${normalizeJid(jid)}`
    try {
      if (store.getSetting(`${SETTING_PREFIX}${groupJid}`) !== 'on') break
      if (approvedCount > 0) await wait(APPROVAL_DELAY_MS)
      if (store.getSetting(`${SETTING_PREFIX}${groupJid}`) !== 'on') break
      if (typeof sock.groupRequestParticipantsUpdate !== 'function') {
        logger.warn('[AutoACC] groupRequestParticipantsUpdate API unavailable')
        break
      }
      const metadata = await sock.groupMetadata(groupJid)
      if (!botIsAdmin(metadata, sock)) {
        logger.warn(`[AutoACC] Bot is not admin in ${groupJid}; requests left pending`)
        break
      }
      const result = await sock.groupRequestParticipantsUpdate(groupJid, [jid], 'approve')
      const failed = Array.isArray(result) && result.some((item) => item?.status && item.status !== '200')
      if (failed) logger.warn(`[AutoACC] WhatsApp returned a non-success status for ${jid} in ${groupJid}`)
      else {
        approvedCount++
        logger.info(`[AutoACC] Approved ${jid} in ${groupJid}`)
      }
    } catch (error) {
      logger.error(`[AutoACC] Approval failed for ${jid} in ${groupJid}`, error)
    } finally { pendingKeys.delete(key) }
  }
}

async function runQueue(sock, groupJid, queue) {
  if (!queue.length || queue.running) return
  queue.running = true
  try { await processQueue(sock, groupJid, queue) }
  finally {
    queue.running = false
    if (!queue.length) queues.delete(groupJid)
  }
}

export async function syncPendingAutoAcc(sock, groupJid) {
  if (store.getSetting(`${SETTING_PREFIX}${groupJid}`) !== 'on') return { queued: 0 }
  if (typeof sock.groupRequestParticipantsList !== 'function') {
    throw new Error('Library tidak menyediakan groupRequestParticipantsList()')
  }
  const requests = await sock.groupRequestParticipantsList(groupJid)
  const before = queues.get(groupJid)?.length || 0
  const queue = enqueue(groupJid, Array.isArray(requests) ? requests : [])
  const added = Math.max(0, queue.length - before)
  void runQueue(sock, groupJid, queue)
  return { queued: added, totalPending: Array.isArray(requests) ? requests.length : 0 }
}

export async function handleAutoAccJoinRequest(sock, update) {
  const groupJid = update?.id || update?.jid
  if (typeof groupJid !== 'string' || !groupJid.endsWith('@g.us')) return
  if (update?.action !== 'created' || store.getSetting(`${SETTING_PREFIX}${groupJid}`) !== 'on') return
  const queue = enqueue(groupJid, Array.isArray(update.participants) ? update.participants : [update.participant].filter(Boolean))
  await runQueue(sock, groupJid, queue)
}

export { APPROVAL_DELAY_MS }
