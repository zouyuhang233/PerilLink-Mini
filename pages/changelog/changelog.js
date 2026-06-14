const app = getApp()

Page({
  data: {
    nightMode: false,
    statusBarHeight: 44,
    navHeight: 88,
    capsuleRightRpx: 180,
    versions: [
      {
        version: 'V2.5.1',
        date: '2026-05-03',
        current: true,
        changes: [
          { type: 'fix', text: '修复聊天页面发送消息后不显示的问题（Skyline wx:elif 兼容性）' },
          { type: 'fix', text: '修复聊天消息不刷新的问题（改用 wx.request 直接调用）' },
          { type: 'fix', text: '修复服务器端聊天记录查询 friendId 类型不匹配问题' },
          { type: 'new', text: '聊天页面右上角新增手动刷新按钮' }
        ]
      },
      {
        version: 'V2.5.0',
        date: '2026-05-03',
        current: false,
        changes: [
          { type: 'new', text: '聊天页面重新设计：模仿微信聊天界面（气泡箭头、时间分隔符、头像显示）' },
          { type: 'new', text: '每人只能加入一个团队：服务器端强制单团队限制' },
          { type: 'new', text: '首页快捷操作改为下拉展开：默认收起，点击展开更多功能' },
          { type: 'opt', text: '聊天消息按日期分隔显示（今天/昨天/星期/具体日期）' }
        ]
      },
      {
        version: 'V2.4.0',
        date: '2026-05-03',
        current: false,
        changes: [
          { type: 'fix', text: '修复好友搜索不到/无法添加好友的问题' },
          { type: 'fix', text: '修复好友列表头像首字母显示异常（Skyline兼容性）' },
          { type: 'new', text: '团队定位页面新增"添加好友"快捷按钮' },
          { type: 'new', text: '首页始终显示环境监测数据（温度/湿度/海拔/电量）' },
          { type: 'opt', text: '设备未连接时首页显示占位数据而非隐藏' }
        ]
      },
      {
        version: 'V2.3.0',
        date: '2026-05-03',
        current: false,
        changes: [
          { type: 'fix', text: '修复个人中心头像和昵称不显示/不更新的问题' },
          { type: 'fix', text: '修复首页头像和昵称同样的显示问题' },
          { type: 'fix', text: '修复团队管理"处理申请"按钮点击无效' },
          { type: 'fix', text: '修复轨迹删除使用错误ID的问题' },
          { type: 'new', text: '新增个人信息页面：查看/修改昵称、头像、密码' },
          { type: 'new', text: '新增轨迹详情页面：地图上查看行走路线、起点终点标记' },
          { type: 'opt', text: '团队管理无申请时显示提示信息' }
        ]
      },
      {
        version: 'V2.2.0',
        date: '2026-05-03',
        current: false,
        changes: [
          { type: 'fix', text: '修复退出登录后不跳转登录页的问题' },
          { type: 'fix', text: '修复401未授权时不跳转登录页的问题' },
          { type: 'fix', text: '修复通知页面标题与微信胶囊按钮重叠' },
          { type: 'new', text: '首页和个人中心新增好友、通知中心入口' },
          { type: 'opt', text: '所有页面跳转统一使用 reLaunch，确保导航可靠' }
        ]
      },
      {
        version: 'V2.1.0',
        date: '2026-05-03',
        current: false,
        changes: [
          { type: 'new', text: '账户密码登录/注册，不再依赖微信授权' },
          { type: 'new', text: '好友系统：搜索用户、添加好友、同意/拒绝申请' },
          { type: 'new', text: '实时聊天：好友之间3秒自动刷新聊天' },
          { type: 'new', text: '通知中心：好友申请、队长申请、队伍邀请统一管理' },
          { type: 'new', text: '队长申请机制：队员可申请成为队长' },
          { type: 'new', text: '剔除队员：队长可将队员移出队伍' },
          { type: 'new', text: '邀请好友入队：好友列表一键邀请' },
          { type: 'new', text: '未登录自动跳转登录页' },
          { type: 'opt', text: '队伍邀请码改为6位大写字母+数字组合' },
          { type: 'opt', text: '数据库新增 friends、messages、leader_applications、notifications 4张表' }
        ]
      },
      {
        version: 'V2.0.0',
        date: '2026-05-03',
        current: false,
        changes: [
          { type: 'new', text: '接入真实后端服务：Node.js + Express + MySQL' },
          { type: 'new', text: 'Token鉴权中间件，所有API需登录后访问' },
          { type: 'new', text: '数据库初始化脚本：npm run db:init 一键建库建表' },
          { type: 'opt', text: '所有数据从本地Storage迁移到MySQL数据库' },
          { type: 'opt', text: '设备绑定/自检/轨迹/预警全部对接后端API' }
        ]
      },
      {
        version: 'V1.4.2',
        date: '2026-05-03',
        current: false,
        changes: [
          { type: 'fix', text: '修复险情预警、系统设置、轨迹记录页面无法打开问题（scroll-view 根元素高度坍缩）' },
          { type: 'fix', text: '修复以上页面内容过多无法上下滑动问题' },
          { type: 'new', text: '团队定位地图显示当前实时位置（不再使用默认坐标）' },
          { type: 'new', text: '轨迹记录时实时追踪位置变化，持续记录 GPS 坐标' },
          { type: 'opt', text: '统一页面滑动方案：page-wrap + scroll-view 双层结构' },
          { type: 'opt', text: '险情预警和轨迹记录页面夜间模式样式优化' }
        ]
      },
      {
        version: 'V1.4.0',
        date: '2026-05-03',
        current: false,
        changes: [
          { type: 'fix', text: '修复团队定位顶部按钮太挤、点击变形问题，重新设计工具栏布局' },
          { type: 'fix', text: '修复告警音量无法调节问题，每次播放创建新音频实例' },
          { type: 'fix', text: '修复系统设置页面无法上下滑动问题' },
          { type: 'new', text: '支持修改个人头像和昵称（个人中心点击进入编辑）' },
          { type: 'new', text: '团队成员显示实际微信头像' },
          { type: 'new', text: 'SOS 紧急求助支持通过 EmailJS API 真正发送邮件' },
          { type: 'opt', text: '夜间模式样式全面优化，覆盖工具栏、输入框、标签等组件' }
        ]
      },
      {
        version: 'V1.3.0',
        date: '2026-05-03',
        current: false,
        changes: [
          { type: 'fix', text: '修复告警音量无法调节问题，添加真实音频文件（alert.wav）' },
          { type: 'fix', text: '修复团队定位页面右上角按钮与微信胶囊按钮重叠' },
          { type: 'new', text: '紧急联系人功能：设置联系人信息，SOS 求助时生成含位置的求助信息' },
          { type: 'new', text: '紧急求助测试功能，可验证 SOS 流程' },
          { type: 'opt', text: '设置页面新增安全模块入口' },
          { type: 'opt', text: '关于页面新增开发团队和院校信息' }
        ]
      },
      {
        version: 'V1.2.0',
        date: '2026-05-03',
        current: false,
        changes: [
          { type: 'fix', text: '登录流程升级，适配新版微信授权规范（chooseAvatar + 昵称输入）' },
          { type: 'new', text: '夜间模式真正生效，支持深色主题全局切换' },
          { type: 'new', text: '告警音效播放，音量控制真实有效（振动反馈 + 音频接口）' },
          { type: 'new', text: '版本更新日志页面，可查看每个版本的更新内容' },
          { type: 'fix', text: '设备页面电量和连接时长改为动态读取，移除硬编码数据' },
          { type: 'opt', text: '夜间模式下各组件暗色适配优化' }
        ]
      },
      {
        version: 'V1.1.0',
        date: '2026-04-15',
        current: false,
        changes: [
          { type: 'new', text: '团队定位地图模式，支持地图/列表双视图切换' },
          { type: 'new', text: 'GPS 轨迹记录功能，支持实时记录和历史查看' },
          { type: 'new', text: '设备蓝牙自检功能，检测 6 大子系统状态' },
          { type: 'opt', text: '界面交互动效优化，新增多种 CSS 动画' },
          { type: 'opt', text: '预警列表支持筛选和批量清除' }
        ]
      },
      {
        version: 'V1.0.0',
        date: '2026-03-01',
        current: false,
        changes: [
          { type: 'new', text: '初始版本发布' },
          { type: 'new', text: '微信登录与用户授权' },
          { type: 'new', text: '首页仪表盘：环境监测、快捷统计、功能入口' },
          { type: 'new', text: '设备蓝牙扫描与连接' },
          { type: 'new', text: '险情预警系统：5 种预警类型' },
          { type: 'new', text: '团队管理：创建/加入/退出团队' },
          { type: 'new', text: '系统设置：夜间模式、告警音量' }
        ]
      }
    ]
  },

  onLoad() {
    this.setData({
      statusBarHeight: app.globalData.statusBarHeight || 44,
      capsuleRightRpx: app.globalData.capsuleRightRpx || 180,
      navHeight: app.globalData.navHeight || 88
    })
  },

  onShow() {
    this.setData({ nightMode: app.globalData.nightMode })
  },

  goBack() {
    wx.navigateBack()
  }
})
