<template>
<view class="page">
  <view class="status-bar" :style="{height:statusBarHeight+'px'}"></view>

  <!-- 未登录状态 -->
  <view v-if="!isLogin" class="login-wrap">
    <view class="login-hero">
      <view class="login-icon">👨‍🍳</view>
      <text class="login-title">好好吃饭</text>
      <text class="login-sub">记录每一顿美好的餐食</text>
    </view>

    <view class="login-sheet">
      <!-- Step 1：初始状态，只有一个大按钮 -->
      <view v-if="loginStep === 1" class="step-1">
        <!-- 这个 button 点击会弹出微信头像选择 -->
        <button class="btn-wx-big" open-type="chooseAvatar" @chooseavatar="onChooseAvatar">
          <image src="/static/icons/weixin.png" class="wx-logo" mode="aspectFit" />
          <text>微信一键登录</text>
        </button>
        <text class="login-hint">点击授权微信头像，快速登录</text>
      </view>

      <!-- Step 2：已拿到头像，让用户确认昵称 -->
      <view v-if="loginStep === 2" class="step-2">
        <view class="avatar-preview">
          <image :src="tmpAvatarUrl" class="preview-img" mode="aspectFill" />
          <view class="avatar-check">✓</view>
        </view>
        <text class="step-tip">头像已获取，填写昵称完成登录</text>

        <!-- type="nickname" 点击会弹出微信昵称键盘，自动填入微信昵称 -->
        <view class="nickname-box">
          <input
            type="nickname"
            class="nickname-input"
            placeholder="点击自动填入微信昵称"
            :value="tmpNickName"
            @change="onNickNameChange"
            @blur="onNickNameBlur"
          />
        </view>

        <button class="btn-confirm" @tap="confirmLogin" :disabled="!canConfirm">
          {{ canConfirm ? '进入我的空间 →' : '请先填写昵称' }}
        </button>
        <text class="back-tip" @tap="loginStep = 1">← 重新选择头像</text>
      </view>

      <text class="privacy-hint">授权信息仅本地保存，不会上传给第三方</text>
    </view>
  </view>

  <!-- 已登录状态 -->
  <view v-else>
    <view class="profile-bg">
      <view class="profile-header">
        <view class="avatar-ring" @tap="changeAvatar">
          <image v-if="user.avatarUrl" :src="user.avatarUrl" class="avatar-img" mode="aspectFill"></image>
          <view v-else class="avatar-placeholder">👨‍🍳</view>
          <view class="avatar-edit">✏️</view>
        </view>
        <view class="profile-info">
          <text class="profile-name">{{ displayName }}</text>
          <text class="profile-sub">🎯 每日目标: {{ user.dailyCalTarget }} kcal</text>
          <view class="profile-tag">{{ displayGoal }}</view>
        </view>
      </view>
      <view class="data-cards">
        <view class="data-card" @tap="onMenuTap({page:'fav'})">
          <text class="data-val red">{{ stats.dishes }}</text>
          <text class="data-label">菜品收藏</text>
        </view>
        <view class="data-card" @tap="onMenuTap({page:'history'})">
          <text class="data-val">{{ stats.records }}</text>
          <text class="data-label">历史记录</text>
        </view>
        <view class="data-card">
          <text class="data-val">{{ stats.badges }}</text>
          <text class="data-label">成就徽章</text>
        </view>
      </view>
    </view>

    <scroll-view class="content-area" scroll-y>
      <text class="section-title">🏅 成就徽章</text>
      <scroll-view class="badge-row" scroll-x>
        <view
          class="badge-item"
          :class="{ earned: b.earned, locked: !b.earned }"
          v-for="(b, i) in badges"
          :key="i"
        >
          <view class="badge-icon">{{ b.icon }}</view>
          <text class="badge-name">{{ b.name }}</text>
        </view>
      </scroll-view>

      <view class="menu-list">
        <view
          class="menu-item tap-active"
          v-for="(m, i) in menuList"
          :key="i"
          @tap="onMenuTap(m)"
        >
          <view class="menu-icon" :style="{ background: m.bg }">
            <text>{{ m.icon }}</text>
          </view>
          <text class="menu-text">{{ m.title }}</text>
          <text class="menu-val" v-if="m.val">{{ m.val }}</text>
          <text class="menu-arrow">›</text>
        </view>
      </view>
      <view style="height:120rpx;"></view>
    </scroll-view>
  </view>
</view>
</template>

<script setup>
import { ref, onMounted, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'

const statusBarHeight = ref(44)
const isLogin = ref(false)
const returnPath = ref('')  // 登录后返回的路径

// 登录步骤：1=初始只显示微信登录按钮，2=已拿到头像填昵称
const loginStep = ref(1)
const tmpAvatarUrl = ref('')
const tmpNickName = ref('')

const user = ref({
  nickName: '',
  avatarUrl: '',
  goal: '保持健康',
  dailyCalTarget: 2000
})
const stats = ref({ dishes: 0, records: 0, badges: 1 })

const badges = ref([
  { icon: '🌟', name: '初露锋芒', earned: true },
  { icon: '🍳', name: '早餐达人', earned: false },
  { icon: '💕', name: '甜蜜伴侣', earned: false },
  { icon: '🔥', name: '连续30天', earned: false },
  { icon: '👨‍🍳', name: '厨神称号', earned: false },
  { icon: '🏆', name: '年度最佳', earned: false }
])

const menuList = ref([
  { icon: '📝', title: '我的菜品', val: '0道', bg: '#fff0f0', page: 'dishes' },
  { icon: '❤️', title: '我的收藏', val: '0道', bg: '#f0f5ff', page: 'fav' },
  { icon: '⏰', title: '历史记录', val: '', bg: '#fff8f0', page: 'history' },
  { icon: '💕', title: '专属空间', val: '', bg: '#f0fff4', page: 'space' },
  { icon: '⚙️', title: '设置', val: '', bg: '#f5f5f7', page: 'settings' }
])

const canConfirm = computed(() => tmpNickName.value.trim().length > 0)

onLoad((options) => {
  if (options.from) {
    returnPath.value = decodeURIComponent(options.from)
  } else {
    // 从 navigation interceptor 存储的跳转目标读取
    const redirect = uni.getStorageSync('loginRedirect')
    if (redirect) {
      returnPath.value = redirect
      uni.removeStorageSync('loginRedirect')
    }
  }
})

onMounted(() => {
  const s = uni.getSystemInfoSync()
  statusBarHeight.value = s.statusBarHeight || 44
  loadUserInfo()
})

function loadUserInfo() {
  const localUser = uni.getStorageSync('userInfo')
  const loggedIn = uni.getStorageSync('isLogin')
  if (localUser && loggedIn && localUser.nickName) {
    user.value = { ...user.value, ...localUser }
    isLogin.value = true
    // #ifdef MP-WEIXIN
    loadUserStats()
    // #endif
  }
  // 没有缓存或未登录 → 保持 isLogin=false，展示登录引导页
}

// Step1：用户点「微信一键登录」按钮，open-type="chooseAvatar" 会弹微信头像选择
function onChooseAvatar(e) {
  const avatarUrl = e.detail.avatarUrl
  if (avatarUrl) {
    tmpAvatarUrl.value = avatarUrl
    loginStep.value = 2   // 进入第二步
  }
}

function onNickNameChange(e) {
  tmpNickName.value = e.detail.value
}
function onNickNameBlur(e) {
  if (e.detail.value) tmpNickName.value = e.detail.value
}

// Step2：确认登录
async function confirmLogin() {
  if (!canConfirm.value) return

  const newUser = {
    nickName: tmpNickName.value.trim(),
    avatarUrl: tmpAvatarUrl.value || '',
    goal: '保持健康',
    dailyCalTarget: 2000
  }

  user.value = newUser
  uni.setStorageSync('userInfo', newUser)
  uni.setStorageSync('isLogin', true)
  isLogin.value = true

  uni.showToast({ title: '登录成功 🎉', icon: 'none' })

  // 异步同步到云，失败不阻断
  // #ifdef MP-WEIXIN
  syncToCloud(newUser)
  loadUserStats()
  // #endif

  // 如果有来源页，跳回去
  setTimeout(() => {
    if (returnPath.value) {
      uni.reLaunch({ url: returnPath.value })
    }
  }, 1000)
}

async function syncToCloud(userInfo) {
  try {
    await wx.cloud.callFunction({ name: 'login', data: { userInfo } })
  } catch (e) {
    console.warn('云函数 login 暂不可用，数据已存本地')
  }
}

function changeAvatar() {
  uni.showActionSheet({
    itemList: ['修改昵称', '退出登录'],
    success: (res) => {
      if (res.tapIndex === 0) editNickName()
      if (res.tapIndex === 1) logout()
    }
  })
}

function editNickName() {
  uni.showModal({
    title: '修改昵称',
    editable: true,
    placeholderText: user.value.nickName,
    success: (res) => {
      if (res.confirm && res.content && res.content.trim()) {
        const updated = { ...user.value, nickName: res.content.trim() }
        user.value = updated
        uni.setStorageSync('userInfo', updated)
        // #ifdef MP-WEIXIN
        syncToCloud(updated)
        // #endif
        uni.showToast({ title: '昵称已更新', icon: 'success' })
      }
    }
  })
}

function logout() {
  uni.showModal({
    title: '退出登录',
    content: '退出后需重新授权微信头像和昵称',
    success: (res) => {
      if (res.confirm) {
        uni.removeStorageSync('userInfo')
        uni.removeStorageSync('isLogin')
        uni.removeStorageSync('openid')
        isLogin.value = false
        loginStep.value = 1
        tmpAvatarUrl.value = ''
        tmpNickName.value = ''
        uni.reLaunch({ url: '/pages/index/index' })
      }
    }
  })
}

async function loadUserStats() {
  try {
    const db = wx.cloud.database()
    const openid = uni.getStorageSync('openid')
    if (!openid) return
    const [favResult, recordResult] = await Promise.all([
      db.collection('userFavorites').where({ userId: openid }).count(),
      db.collection('userMenu').where({ userId: openid }).count()
    ])
    stats.value = {
      dishes: favResult.total || 0,
      records: recordResult.total || 0,
      badges: badges.value.filter(b => b.earned).length
    }
    menuList.value[0].val = `${stats.value.dishes}道`
    menuList.value[1].val = `${stats.value.dishes}道`
  } catch (err) {
    console.warn('加载用户统计失败', err)
  }
}

function onMenuTap(m) {
  if (m.page === 'dishes') {
    // 我的菜品 → 跳到菜谱库
    uni.switchTab({ url: '/pages/recipes/recipes' })
  } else if (m.page === 'fav') {
    // 我的收藏 → 跳到菜谱库并筛选收藏
    uni.navigateTo({ url: '/pages/recipes/recipes?tab=fav' })
  } else if (m.page === 'history') {
    // 历史记录 → tabBar 页
    uni.switchTab({ url: '/pages/history/history' })
  } else if (m.page === 'space') {
    uni.navigateTo({ url: '/pages/space/space' })
  } else if (m.page === 'settings') {
    editNickName()
  }
}

const displayName = computed(() => user.value.nickName || '吃货新手')
const displayGoal = computed(() => {
  const goalMap = {
    '减脂': '🏋️ 减脂达人',
    '增肌': '💪 增肌达人',
    '保持健康': '🌿 健康生活',
    '控糖': '🍃 控糖专家'
  }
  return goalMap[user.value.goal] || '🌿 健康生活'
})
</script>

<style lang="scss">
.page { background: #f5f5f7; min-height: 100vh; }
.status-bar { width: 100%; }

/* ===== 登录页 ===== */
.login-wrap {
  display: flex; flex-direction: column; min-height: 100vh;
}

.login-hero {
  background: linear-gradient(135deg, #ff6b6b 0%, #ff8e8e 50%, #ffb4b4 100%);
  padding: 80rpx 40rpx 120rpx; text-align: center; flex-shrink: 0;
  .login-icon { font-size: 120rpx; display: block; margin-bottom: 24rpx; }
  .login-title { font-size: 56rpx; font-weight: 800; color: #fff; display: block; }
  .login-sub { font-size: 26rpx; color: rgba(255,255,255,0.85); display: block; margin-top: 12rpx; }
}

.login-sheet {
  flex: 1; background: #fff;
  border-radius: 48rpx 48rpx 0 0;
  margin-top: -48rpx;
  padding: 56rpx 48rpx 60rpx;
  display: flex; flex-direction: column; align-items: center;
}

/* Step 1 */
.step-1 {
  width: 100%;
  display: flex; flex-direction: column; align-items: center; gap: 24rpx;
}

.btn-wx-big {
  width: 100%;
  display: flex; align-items: center; justify-content: center; gap: 16rpx;
  background: linear-gradient(135deg, #07c160, #0da653);
  color: #fff; font-size: 32rpx; font-weight: 600;
  border-radius: 64rpx; padding: 30rpx 0;
  border: none; box-shadow: 0 8rpx 24rpx rgba(7, 193, 96, 0.3);
  .wx-logo { width: 40rpx; height: 40rpx; }
}

.login-hint {
  font-size: 24rpx; color: #c0c0c8; text-align: center; display: block;
}

/* Step 2 */
.step-2 {
  width: 100%;
  display: flex; flex-direction: column; align-items: center; gap: 28rpx;
}

.avatar-preview {
  position: relative;
  margin-bottom: 8rpx;
  .preview-img {
    width: 160rpx; height: 160rpx; border-radius: 50%;
    border: 6rpx solid #ff6b6b;
    box-shadow: 0 8rpx 32rpx rgba(255, 107, 107, 0.2);
  }
  .avatar-check {
    position: absolute; right: 0; bottom: 0;
    width: 44rpx; height: 44rpx; border-radius: 50%;
    background: #52c41a; color: #fff;
    font-size: 24rpx; font-weight: 700;
    display: flex; align-items: center; justify-content: center;
  }
}

.step-tip {
  font-size: 28rpx; color: #1d1d1f; font-weight: 500; display: block; text-align: center;
}

.nickname-box {
  width: 100%;
  background: #f5f5f7; border-radius: 24rpx; padding: 28rpx 32rpx;
  box-sizing: border-box;
}
.nickname-input {
  width: 100%; font-size: 30rpx; color: #1d1d1f;
}

.btn-confirm {
  width: 100%;
  background: linear-gradient(135deg, #ff6b6b, #ff8e8e);
  color: #fff; font-size: 30rpx; font-weight: 600;
  border-radius: 64rpx; padding: 28rpx 0;
  border: none; box-shadow: 0 8rpx 24rpx rgba(255, 107, 107, 0.3);
  &[disabled] { background: #e0e0e0; box-shadow: none; color: #aaa; }
}

.back-tip {
  font-size: 24rpx; color: #86868b; display: block; text-align: center; margin-top: -8rpx;
}

.privacy-hint {
  font-size: 22rpx; color: #c8c8d0; display: block; text-align: center;
  margin-top: auto; padding-top: 40rpx;
}

/* ===== 已登录页 ===== */
.profile-bg {
  background: linear-gradient(135deg, #ff6b6b 0%, #ff8e8e 50%, #ffb4b4 100%);
  padding: 0 40rpx calc(40rpx + 60rpx); position: relative;
}
.profile-header { display: flex; align-items: center; gap: 32rpx; padding-top: 20rpx; }
.avatar-ring {
  width: 144rpx; height: 144rpx; border-radius: 50%;
  background: rgba(255,255,255,0.3);
  padding: 6rpx; flex-shrink: 0; position: relative;
  .avatar-edit {
    position: absolute; right: 0; bottom: 0;
    width: 48rpx; height: 48rpx; border-radius: 50%;
    background: #fff; font-size: 24rpx;
    display: flex; align-items: center; justify-content: center;
    box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.15);
  }
}
.avatar-placeholder {
  width: 100%; height: 100%; border-radius: 50%;
  background: rgba(255,255,255,0.2);
  display: flex; align-items: center; justify-content: center;
  font-size: 64rpx;
}
.avatar-img { width: 100%; height: 100%; border-radius: 50%; }

.profile-info {
  flex: 1; color: #fff;
  .profile-name { font-size: 40rpx; font-weight: 700; display: block; }
  .profile-sub { font-size: 24rpx; opacity: 0.85; display: block; margin-top: 6rpx; }
}
.profile-tag {
  display: inline-block; background: rgba(255,255,255,0.25);
  padding: 8rpx 24rpx; border-radius: 40rpx;
  font-size: 22rpx; font-weight: 600; margin-top: 12rpx;
}

.data-cards {
  position: absolute; left: 40rpx; right: 40rpx; bottom: -60rpx;
  display: flex; gap: 20rpx;
}
.data-card {
  flex: 1; background: #fff; border-radius: 32rpx;
  padding: 28rpx 20rpx; text-align: center;
  box-shadow: 0 8rpx 32rpx rgba(0,0,0,0.08);
  .data-val { font-size: 40rpx; font-weight: 800; color: #1d1d1f; display: block; }
  .data-label { font-size: 20rpx; color: #86868b; display: block; margin-top: 6rpx; }
  .red { color: #ff6b6b; }
}

.content-area { padding: 76rpx 40rpx 40rpx; height: calc(100vh - 600rpx); }
.section-title { font-size: 32rpx; font-weight: 700; color: #1d1d1f; display: block; margin-bottom: 24rpx; }

.badge-row { white-space: nowrap; margin-bottom: 40rpx; }
.badge-item {
  display: inline-flex; flex-direction: column; align-items: center;
  gap: 12rpx; margin-right: 20rpx; width: 160rpx;
  .badge-icon {
    width: 112rpx; height: 112rpx; border-radius: 50%;
    display: flex; align-items: center; justify-content: center;
    font-size: 56rpx;
  }
  .badge-name { font-size: 20rpx; font-weight: 500; text-align: center; display: block; }
  &.earned .badge-icon { background: #fff0f0; }
  &.earned .badge-name { color: #1d1d1f; }
  &.locked .badge-icon { background: #f0f0f5; filter: grayscale(1); opacity: 0.5; }
  &.locked .badge-name { color: #86868b; }
}

.menu-list { background: #fafafa; border-radius: 32rpx; overflow: hidden; margin-bottom: 40rpx; }
.menu-item {
  display: flex; align-items: center; gap: 28rpx; padding: 28rpx 32rpx;
  & + .menu-item { border-top: 0.5rpx solid rgba(0,0,0,0.05); }
  .menu-icon {
    width: 72rpx; height: 72rpx; border-radius: 20rpx;
    display: flex; align-items: center; justify-content: center;
    font-size: 36rpx; flex-shrink: 0;
  }
  .menu-text { flex: 1; font-size: 28rpx; color: #1d1d1f; font-weight: 500; }
  .menu-val { font-size: 26rpx; color: #86868b; margin-right: 12rpx; }
  .menu-arrow { color: #c0c0c8; font-size: 32rpx; }
}
</style>
