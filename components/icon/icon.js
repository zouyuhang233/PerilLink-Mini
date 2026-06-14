// 穹脊守望者 — 图标组件
// Tab: 4只狗 | 其他: 尽量不重复的食物蔬菜水果

const ICON_MAP = {
  // ===== Tab (4只狗) =====
  'home': '/images/icons/chaiquan.png',
  'home-fill': '/images/icons/chaiquan.png',
  'team': '/images/icons/fadou.png',
  'team-fill': '/images/icons/fadou.png',
  'alert': '/images/icons/gengduoquanzhong.png',
  'user': '/images/icons/buoumao.png',
  'user-fill': '/images/icons/buoumao.png',

  // ===== 导航 =====
  'back': '/images/icons/a-183_huluobu.png',
  'chevron-right': '/images/icons/a-183_lajiao.png',
  'close': '/images/icons/a-183_qiezi.png',
  'check': '/images/icons/a-183_shutiao.png',
  'add': '/images/icons/a-183_yumi.png',
  'search': '/images/icons/a-183_xigua.png',
  'refresh': '/images/icons/a-183_zhangyu.png',

  // ===== 环境 =====
  'temperature': '/images/icons/a-183_tanghulu.png',
  'humidity': '/images/icons/a-183_bingbang.png',
  'altitude': '/images/icons/a-183_dacong.png',
  'battery': '/images/icons/a-183_jiandan.png',
  'cloud': '/images/icons/a-183_ningmeng.png',
  'wind': '/images/icons/a-183_xianggu.png',

  // ===== 操作 =====
  'settings': '/images/icons/a-183_fantuan.png',
  'location': '/images/icons/a-183_baozi.png',
  'power': '/images/icons/a-183_pisa.png',
  'bell': '/images/icons/a-183_tiantong.png',
  'night-mode': '/images/icons/a-183_nangua.png',
  'record': '/images/icons/a-183_xiangchang.png',
  'list': '/images/icons/cangshu.png',
  'map': '/images/icons/a-183_xilanhua.png',
  'star': '/images/icons/a-183_lizhi.png',
  'shield': '/images/icons/a-183_nailao.png',
  'crown': '/images/icons/a-183_niuyouguo.png',
  'tent': '/images/icons/a-183_tusi.png',
  'broadcast': '/images/icons/gengduomengchong.png',

  // ===== 预警 =====
  'drop': '/images/icons/a-183_bingbang.png',
  'warning': '/images/icons/a-183_xiangchang.png',
  'wave': '/images/icons/a-183_yumi.png',
  'sos': '/images/icons/a-183_baozi.png',
  'stray': '/images/icons/a-183_pisa.png',
  'lost': '/images/icons/a-183_tusi.png',
  'mountain': '/images/icons/cangao.png',

  // ===== 其他 =====
  'info': '/images/icons/bianmu.png',
  'edit': '/images/icons/a-183_lizhi.png',
  'chat': '/images/icons/a-183_niuyouguo.png',
  'chat-fill': '/images/icons/a-183_nailao.png'
}

Component({
  properties: {
    name: { type: String, value: '' },
    size: { type: Number, value: 40 }
  },

  data: {
    iconSrc: '',
    iconStyle: ''
  },

  observers: {
    'name, size': function () {
      this._update()
    }
  },

  lifetimes: {
    attached() {
      this._update()
    }
  },

  methods: {
    _update() {
      const { name, size } = this.data
      const src = ICON_MAP[name]
      if (!src) {
        this.setData({ iconSrc: '', iconStyle: '' })
        return
      }
      this.setData({
        iconSrc: src,
        iconStyle: 'width:' + size + 'px;height:' + size + 'px;'
      })
    }
  }
})
