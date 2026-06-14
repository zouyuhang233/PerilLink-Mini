/**
 * SSE (Server-Sent Events) 实时推送中心
 * 管理所有大屏客户端连接，提供广播函数
 */

const sseClients = new Set()

function addClient(res) {
  sseClients.add(res)
  console.log(`[SSE] 客户端连接，当前在线: ${sseClients.size}`)

  res.on('close', () => {
    sseClients.delete(res)
    console.log(`[SSE] 客户端断开，当前在线: ${sseClients.size}`)
  })
}

function broadcast(event, data) {
  if (sseClients.size === 0) return
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`
  for (const client of sseClients) {
    client.write(payload)
  }
}

function broadcastLocation(data) {
  broadcast('location', data)
}

function broadcastAlert(data) {
  broadcast('alert', data)
}

function broadcastDevice(data) {
  broadcast('device', data)
}

function broadcastTrack(data) {
  broadcast('track', data)
}

function broadcastEnv(data) {
  broadcast('env', data)
}

function getClientCount() {
  return sseClients.size
}

module.exports = {
  addClient,
  broadcast,
  broadcastLocation,
  broadcastAlert,
  broadcastDevice,
  broadcastTrack,
  broadcastEnv,
  getClientCount
}
