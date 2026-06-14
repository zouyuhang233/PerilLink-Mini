import dayjs from 'dayjs'

export function formatTime(ts) {
  if (!ts) return '--'
  return dayjs(ts).format('YYYY-MM-DD HH:mm:ss')
}

export function formatDate(ts) {
  if (!ts) return '--'
  return dayjs(ts).format('YYYY-MM-DD')
}

export function formatDistance(meters) {
  if (!meters) return '0m'
  const m = parseFloat(meters)
  if (m < 1000) return Math.round(m) + 'm'
  return (m / 1000).toFixed(2) + 'km'
}

export function formatDuration(duration) {
  if (!duration && duration !== 0) return '--'
  const diff = typeof duration === 'number' ? duration : Math.floor((dayjs(duration.end || new Date()).diff(dayjs(duration.start), 'second')))
  if (diff < 60) return diff + '秒'
  if (diff < 3600) return Math.floor(diff / 60) + '分' + (diff % 60) + '秒'
  return Math.floor(diff / 3600) + '时' + Math.floor((diff % 3600) / 60) + '分'
}

export const ALERT_TYPES = {
  fall:        { label: '跌倒', color: '#ef4444' },
  slide:       { label: '滑坠', color: '#f97316' },
  drowning:    { label: '溺水', color: '#3b82f6' },
  lost:        { label: '迷路', color: '#f59e0b' },
  help:        { label: '求助', color: '#ec4899' },
  temperature: { label: '环境', color: '#8b5cf6' }
}

export const SEVERITY_MAP = {
  low: { label: '低', type: 'info' },
  medium: { label: '中', type: 'warning' },
  high: { label: '高', type: 'danger' },
  critical: { label: '紧急', type: 'danger' }
}
