/**
 * 小程序 API 请求封装
 */

// 服务器地址
const BASE_URL = 'https://zouyuhang.online/api'

// 获取存储的 token
function getToken() {
  return wx.getStorageSync('token') || ''
}

// 通用请求方法
function request(options) {
  return new Promise((resolve, reject) => {
    wx.request({
      url: BASE_URL + options.url,
      method: options.method || 'GET',
      data: options.data || {},
      header: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + getToken()
      },
      success: (res) => {
        if (res.statusCode === 401) {
          wx.removeStorageSync('token')
          wx.removeStorageSync('userInfo')
          wx.reLaunch({ url: '/pages/login/login' })
          reject(new Error('未登录'))
          return
        }
        resolve(res.data)
      },
      fail: (err) => {
        console.error('Request failed:', options.url, err)
        reject(err)
      }
    })
  })
}

// ============ 用户相关 ============

function register(username, password, nickName) {
  return request({
    url: '/user/register',
    method: 'POST',
    data: { username, password, nickName }
  })
}

function login(username, password) {
  return request({
    url: '/user/login',
    method: 'POST',
    data: { username, password }
  })
}

function getProfile() {
  return request({ url: '/user/profile' })
}

function updateProfile(data) {
  return request({ url: '/user/profile', method: 'PUT', data })
}

function changePassword(oldPassword, newPassword) {
  return request({
    url: '/user/password',
    method: 'PUT',
    data: { oldPassword, newPassword }
  })
}

function searchUsers(keyword) {
  return request({
    url: '/user/search',
    data: { keyword }
  })
}

function logout() {
  return request({
    url: '/user/logout',
    method: 'POST'
  })
}

// ============ 设备相关 ============

function bindDevice(deviceId, name, type) {
  return request({
    url: '/device/bind',
    method: 'POST',
    data: { deviceId, name, type }
  })
}

function getDeviceInfo() {
  return request({ url: '/device/info' })
}

function reportDevice(deviceId, battery, sensors, connectionType) {
  return request({
    url: '/device/report',
    method: 'POST',
    data: { deviceId, battery, sensors, connectionType }
  })
}

function updateDeviceStatus(deviceId, isOnline, connectionType) {
  return request({
    url: '/device/status',
    method: 'POST',
    data: { deviceId, isOnline, connectionType }
  })
}

function checkDevice(deviceId) {
  return request({
    url: '/device/check',
    method: 'POST',
    data: { deviceId }
  })
}

function unbindDevice(deviceId) {
  return request({
    url: '/device/unbind',
    method: 'POST',
    data: { deviceId }
  })
}

// ============ 轨迹相关 ============

function startTrack(name) {
  return request({
    url: '/track/start',
    method: 'POST',
    data: { name }
  })
}

function uploadTrackPoints(trackId, points) {
  return request({
    url: '/track/point',
    method: 'POST',
    data: { trackId, points }
  })
}

function stopTrack(trackId) {
  return request({
    url: '/track/stop',
    method: 'POST',
    data: { trackId }
  })
}

function getActiveTrack() {
  return request({ url: '/track/active' })
}

function getTrackList(page, pageSize) {
  return request({
    url: '/track/list',
    data: { page, pageSize }
  })
}

function getTrackDetail(trackId) {
  return request({ url: '/track/' + trackId })
}

function deleteTrack(trackId) {
  return request({
    url: '/track/' + trackId,
    method: 'DELETE'
  })
}

// ============ 预警相关 ============

function createAlert(data) {
  return request({
    url: '/alert/create',
    method: 'POST',
    data
  })
}

function getAlertList(status, type, page) {
  return request({
    url: '/alert/list',
    data: { status, type, page }
  })
}

function resolveAlert(alertId) {
  return request({
    url: '/alert/' + alertId + '/resolve',
    method: 'PUT'
  })
}

function deleteAlert(alertId) {
  return request({
    url: '/alert/' + alertId,
    method: 'DELETE'
  })
}

// ============ 队伍相关 ============

function createTeam(name, description) {
  return request({
    url: '/team/create',
    method: 'POST',
    data: { name, description }
  })
}

function joinTeam(teamCode) {
  return request({
    url: '/team/join',
    method: 'POST',
    data: { teamCode }
  })
}

function getTeamInfo() {
  return request({ url: '/team/info' })
}

function getTeamMembers() {
  return request({ url: '/team/members' })
}

function reportLocation(data) {
  return request({
    url: '/team/location',
    method: 'POST',
    data
  })
}

function removeMember(userId) {
  return request({
    url: '/team/remove-member',
    method: 'POST',
    data: { userId }
  })
}

function applyLeader() {
  return request({
    url: '/team/apply-leader',
    method: 'POST'
  })
}

function handleApplication(applicationId, action) {
  return request({
    url: '/team/handle-application',
    method: 'POST',
    data: { applicationId, action }
  })
}

function getApplications() {
  return request({ url: '/team/applications' })
}

function leaveTeam() {
  return request({
    url: '/team/leave',
    method: 'POST'
  })
}

function disbandTeam() {
  return request({
    url: '/team/disband',
    method: 'POST'
  })
}

function acceptInvite(teamCode, notificationId) {
  return request({
    url: '/team/accept-invite',
    method: 'POST',
    data: { teamCode, notificationId }
  })
}

// ============ 好友相关 ============

function addFriend(friendId) {
  return request({
    url: '/friend/add',
    method: 'POST',
    data: { friendId }
  })
}

function handleFriend(friendId, action) {
  return request({
    url: '/friend/handle',
    method: 'POST',
    data: { friendId, action }
  })
}

function getFriendList() {
  return request({ url: '/friend/list' })
}

function getPendingFriends() {
  return request({ url: '/friend/pending' })
}

function deleteFriend(friendId) {
  return request({
    url: '/friend/' + friendId,
    method: 'DELETE'
  })
}

function inviteToTeam(friendId) {
  return request({
    url: '/friend/invite-team',
    method: 'POST',
    data: { friendId }
  })
}

// ============ 聊天相关 ============

function sendMessage(receiverId, content, msgType) {
  return request({
    url: '/chat/send',
    method: 'POST',
    data: { receiverId, content, msgType }
  })
}

function getChatHistory(friendId, page, pageSize) {
  return request({
    url: '/chat/history',
    data: { friendId, page, pageSize }
  })
}

function getRecentChats() {
  return request({ url: '/chat/recent' })
}

function getUnreadCount() {
  return request({ url: '/chat/unread-count' })
}

// ============ 通知相关 ============

function getNotifications() {
  return request({ url: '/notification/list' })
}

function getNotificationUnreadCount() {
  return request({ url: '/notification/unread-count' })
}

function markNotificationRead(id) {
  return request({
    url: '/notification/read/' + id,
    method: 'PUT'
  })
}

function markAllNotificationsRead() {
  return request({
    url: '/notification/read-all',
    method: 'PUT'
  })
}

function deleteNotification(id) {
  return request({
    url: '/notification/' + id,
    method: 'DELETE'
  })
}

// ============ 紧急求助 ============

function getEmergencyContacts() {
  return request({ url: '/emergency/contacts' })
}

function addEmergencyContact(data) {
  return request({
    url: '/emergency/contacts',
    method: 'POST',
    data
  })
}

function updateEmergencyContact(id, data) {
  return request({
    url: '/emergency/contacts/' + id,
    method: 'PUT',
    data
  })
}

function deleteEmergencyContact(id) {
  return request({
    url: '/emergency/contacts/' + id,
    method: 'DELETE'
  })
}

function addFriendAsContact(friendId) {
  return request({
    url: '/emergency/add-friend',
    method: 'POST',
    data: { friendId }
  })
}

function sendEmergencyAlert(data) {
  return request({
    url: '/emergency/send',
    method: 'POST',
    data
  })
}

// 高德地图
function reverseGeocode(lat, lng) {
  return request({ url: '/amap/reverse-geocode', data: { lat, lng } })
}

function geocodeAddress(address, city) {
  return request({ url: '/amap/geocode', data: { address, city } })
}

function getRoute(origin, destination) {
  return request({ url: '/amap/direction', data: { origin, destination } })
}

function getWeather(city) {
  return request({ url: '/amap/weather', data: { city } })
}

module.exports = {
  BASE_URL,
  request,
  // 用户
  register, login, getProfile, updateProfile, changePassword, searchUsers, logout,
  // 设备
  bindDevice, getDeviceInfo, reportDevice, updateDeviceStatus, checkDevice, unbindDevice,
  // 轨迹
  startTrack, uploadTrackPoints, stopTrack, getActiveTrack, getTrackList, getTrackDetail, deleteTrack,
  // 预警
  createAlert, getAlertList, resolveAlert, deleteAlert,
  // 队伍
  createTeam, joinTeam, getTeamInfo, getTeamMembers, reportLocation,
  removeMember, applyLeader, handleApplication, getApplications, leaveTeam, disbandTeam, acceptInvite,
  // 好友
  addFriend, handleFriend, getFriendList, getPendingFriends, deleteFriend, inviteToTeam,
  // 聊天
  sendMessage, getChatHistory, getRecentChats, getUnreadCount,
  // 通知
  getNotifications, getNotificationUnreadCount, markNotificationRead, markAllNotificationsRead, deleteNotification,
  // 紧急求助
  getEmergencyContacts, addEmergencyContact, updateEmergencyContact, deleteEmergencyContact, sendEmergencyAlert, addFriendAsContact,
  // 高德地图
  reverseGeocode, geocodeAddress, getRoute, getWeather
}
