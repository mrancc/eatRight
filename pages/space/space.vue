<template>
<view class="page">
  <view class="status-bar" :style="{height:statusBarHeight+'px'}"></view>

  <!-- ========== 未绑定：引导页 ========== -->
  <view v-if="pageState === 'none'" class="guide-page">
    <view class="guide-hero">
      <view class="guide-icon">💕</view>
      <text class="guide-title">专属空间</text>
      <text class="guide-sub">和TA一起记录美食时光</text>
    </view>

    <view class="mode-cards">
      <view class="mode-card tap-active" @tap="onSelectMode('couple')">
        <view class="mode-emoji">💑</view>
        <text class="mode-name">情侣模式</text>
        <text class="mode-desc">两人世界，甜蜜共享</text>
      </view>
      <view class="mode-card tap-active" @tap="onSelectMode('family')">
        <view class="mode-emoji">👨‍👩‍👧‍👦</view>
        <text class="mode-name">家庭模式</text>
        <text class="mode-desc">全家人的美味记忆</text>
      </view>
    </view>

    <!-- 加入邀请入口 -->
    <view class="join-section">
      <text class="join-label">已有邀请码？</text>
      <view class="join-row">
        <input class="join-input" v-model="inputCode" placeholder="输入6位邀请码" maxlength="6" />
        <view class="join-btn tap-active" @tap="onJoinByCode">
          <text>加入</text>
        </view>
      </view>
    </view>
  </view>

  <!-- ========== 等待对方加入 ========== -->
  <view v-else-if="pageState === 'pending'" class="guide-page">
    <view class="pending-hero">
      <view class="pending-icon">📨</view>
      <text class="pending-title">邀请已发出</text>
      <text class="pending-sub">等待 {{ partnerInfo.mode === 'couple' ? 'TA' : '家人' }} 加入</text>
    </view>

    <view class="invite-card">
      <text class="invite-label">邀请码</text>
      <view class="code-box">
        <text class="code-text">{{ partnerInfo.inviteCode }}</text>
        <view class="copy-btn tap-active" @tap="onCopyCode">
          <text>复制</text>
        </view>
      </view>
      <text class="invite-hint">将邀请码发给对方，TA可在「专属空间」中输入加入</text>
    </view>

    <view class="mode-tag" :class="partnerInfo.mode">
      {{ partnerInfo.mode === 'couple' ? '💑 情侣模式' : '👨‍👩‍👧‍👦 家庭模式' }}
    </view>

    <view class="cancel-btn tap-active" @tap="onCancelInvite">
      <text>取消邀请</text>
    </view>
  </view>

  <!-- ========== 已绑定：空间主页 ========== -->
  <view v-else class="bound-page">
    <!-- 顶部渐变区 -->
    <view class="header">
      <view class="header-top">
        <text class="header-title">💕 专属空间</text>
        <view class="settings-btn tap-scale" @tap="showSettings">
          <text>⚙️</text>
        </view>
      </view>

      <!-- 成员头像 -->
      <view class="avatars">
        <view v-for="(m, i) in partnerInfo.members" :key="i" class="av-wrap">
          <view class="av-ring" v-if="i > 0" style="margin-left:-16rpx;">
            <image v-if="m.avatarUrl" :src="m.avatarUrl" class="av-img" mode="aspectFill" />
            <view v-else class="av-placeholder">{{ m.nickName ? m.nickName[0] : '?' }}</view>
          </view>
          <view class="av-ring" v-else>
            <image v-if="m.avatarUrl" :src="m.avatarUrl" class="av-img" mode="aspectFill" />
            <view v-else class="av-placeholder">{{ m.nickName ? m.nickName[0] : '?' }}</view>
          </view>
        </view>
      </view>

      <view class="names">
        <text class="name">{{ memberNames }}</text>
        <text class="sub">{{ modeLabel }} · 在一起第{{ partnerInfo.days }}天</text>
      </view>

      <view class="stats">
        <view class="stat">
          <text class="val">{{ partnerInfo.days }}</text>
          <text class="label">在一起</text>
        </view>
        <view class="stat">
          <text class="val">{{ partnerInfo.sharedFavCount || 0 }}</text>
          <text class="label">共同收藏</text>
        </view>
      </view>
    </view>

    <!-- 滚动内容区 -->
    <scroll-view class="scroll" scroll-y @scrolltolower="onLoadMore">
      <!-- Tab 切换 -->
      <view class="content-tabs">
        <view class="ctab" :class="{active:contentTab==='menu'}" @tap="contentTab='menu'">
          <text>🍽️ TA的菜单</text>
        </view>
        <view class="ctab" :class="{active:contentTab==='fav'}" @tap="contentTab='fav'">
          <text>❤️ 共同收藏</text>
        </view>
      </view>

      <!-- TA的菜单 -->
      <view v-if="contentTab==='menu'" class="tab-content">
        <view v-if="partnerMenus.length === 0" class="empty-state">
          <text class="empty-icon">🍽️</text>
          <text class="empty-text">TA还没有安排今日菜单</text>
        </view>
        <view v-for="(pm, pi) in partnerMenus" :key="pi" class="partner-menu">
          <view class="pm-header">
            <image v-if="pm.member.avatarUrl" :src="pm.member.avatarUrl" class="pm-avatar" mode="aspectFill" />
            <view v-else class="pm-avatar-fallback">{{ pm.member.nickName ? pm.member.nickName[0] : '?' }}</view>
            <text class="pm-name">{{ pm.member.nickName || 'TA' }} 今日菜单</text>
          </view>
          <view v-for="mealType in mealTypes" :key="mealType.key" class="meal-block">
            <view v-if="pm.meals[mealType.key] && pm.meals[mealType.key].length > 0">
              <text class="meal-label">{{ mealType.icon }} {{ mealType.name }}</text>
              <view class="meal-items">
                <view v-for="dish in pm.meals[mealType.key]" :key="dish._id"
                  class="dish-chip tap-active" @tap="goDetail(dish)">
                  <image v-if="dish.img" :src="dish.img" class="dish-img" mode="aspectFill" />
                  <view v-else class="dish-img-fallback">🍽️</view>
                  <text class="dish-name">{{ dish.name }}</text>
                  <text class="dish-cal">{{ dish.cal || 0 }}kcal</text>
                </view>
              </view>
            </view>
          </view>
        </view>
      </view>

      <!-- 共同收藏 -->
      <view v-if="contentTab==='fav'" class="tab-content">
        <view v-if="sharedFavs.length === 0" class="empty-state">
          <text class="empty-icon">❤️</text>
          <text class="empty-text">还没有共同收藏的菜谱</text>
          <text class="empty-hint">收藏同一道菜就会出现在这里</text>
        </view>
        <view class="fav-grid">
          <view v-for="fav in sharedFavs" :key="fav._id" class="fav-card tap-active" @tap="goDetail(fav)">
            <image class="fav-img" :src="fav.img || '/static/logo.png'" mode="aspectFill"></image>
            <view class="fav-info">
              <text class="fav-name">{{ fav.name }}</text>
              <view class="fav-meta">
                <text class="fav-cal">{{ fav.cal || 0 }} kcal</text>
                <text class="fav-time">{{ fav.time || '' }}</text>
              </view>
              <text class="fav-who">{{ fav.favoritedBy.length }}人都收藏了</text>
            </view>
          </view>
        </view>
      </view>

      <view style="height:80rpx;"></view>
    </scroll-view>
  </view>
</view>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { onLoad } from '@dcloudio/uni-app'

const statusBarHeight = ref(44)
const pageState = ref('none') // 'none' | 'pending' | 'bound'
const contentTab = ref('menu')

// 关系数据
const partnerInfo = ref({
  partnershipId: '',
  mode: 'couple',
  status: '',
  inviteCode: '',
  members: [],
  days: 0,
  sharedFavCount: 0
})

// 邀请码输入
const inputCode = ref('')

// 对方菜单
const partnerMenus = ref([])
const sharedFavs = ref([])

// 餐次类型
const mealTypes = [
  { key: 'breakfast', name: '早餐', icon: '🌅' },
  { key: 'lunch', name: '午餐', icon: '☀️' },
  { key: 'dinner', name: '晚餐', icon: '🌙' },
  { key: 'snack', name: '加餐', icon: '🍪' }
]

// 计算属性
const memberNames = computed(() => {
  return partnerInfo.value.members.map(m => m.nickName || '?').join(' ❤️ ')
})
const modeLabel = computed(() => {
  return partnerInfo.value.mode === 'couple' ? '情侣' : '家庭'
})

onLoad((options) => {
  // 支持从分享链接进入（带邀请码）
  if (options.code) {
    inputCode.value = options.code.toUpperCase()
  }
})

onMounted(() => {
  const s = uni.getSystemInfoSync()
  statusBarHeight.value = s.statusBarHeight || 44
  loadPartnership()
})

// ========== 加载关系状态 ==========
async function loadPartnership() {
  try {
    const res = await wx.cloud.callFunction({
      name: 'partnership',
      data: { action: 'get' }
    })
    if (res.result && res.result.success && res.result.data) {
      const data = res.result.data
      partnerInfo.value = data

      if (data.status === 'pending') {
        pageState.value = 'pending'
      } else if (data.status === 'active') {
        pageState.value = 'bound'
        loadPartnerMenu()
        loadSharedFavorites()
      }
    } else {
      pageState.value = 'none'
    }
  } catch (err) {
    console.warn('加载关系状态失败', err)
    pageState.value = 'none'
  }
}

// ========== 选择模式 → 创建邀请 ==========
async function onSelectMode(mode) {
  const userInfo = uni.getStorageSync('userInfo') || {}
  try {
    const res = await wx.cloud.callFunction({
      name: 'partnership',
      data: {
        action: 'create',
        mode,
        nickName: userInfo.nickName || '',
        avatarUrl: userInfo.avatarUrl || ''
      }
    })
    if (res.result && res.result.success) {
      partnerInfo.value.partnershipId = res.result.data.partnershipId
      partnerInfo.value.inviteCode = res.result.data.inviteCode
      partnerInfo.value.mode = mode
      partnerInfo.value.status = 'pending'
      partnerInfo.value.members = [{
        openid: uni.getStorageSync('openid'),
        nickName: userInfo.nickName || '',
        avatarUrl: userInfo.avatarUrl || ''
      }]
      pageState.value = 'pending'
    } else {
      uni.showToast({ title: res.result?.message || '创建失败', icon: 'none' })
    }
  } catch (err) {
    console.error('创建关系失败', err)
    uni.showToast({ title: '创建失败', icon: 'none' })
  }
}

// ========== 复制邀请码 ==========
function onCopyCode() {
  uni.setClipboardData({
    data: partnerInfo.value.inviteCode,
    success: () => {
      uni.showToast({ title: '已复制邀请码', icon: 'success' })
    }
  })
}

// ========== 取消邀请 ==========
function onCancelInvite() {
  uni.showModal({
    title: '取消邀请',
    content: '确定取消当前邀请吗？',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await wx.cloud.callFunction({
          name: 'partnership',
          data: { action: 'cancelInvite', partnerId: partnerInfo.value.partnershipId }
        })
        uni.showToast({ title: '已取消', icon: 'success' })
        pageState.value = 'none'
        partnerInfo.value = { partnershipId: '', mode: 'couple', status: '', inviteCode: '', members: [], days: 0, sharedFavCount: 0 }
      } catch (err) {
        uni.showToast({ title: '操作失败', icon: 'none' })
      }
    }
  })
}

// ========== 通过邀请码加入 ==========
async function onJoinByCode() {
  const code = inputCode.value.trim().toUpperCase()
  if (!code || code.length !== 6) {
    uni.showToast({ title: '请输入6位邀请码', icon: 'none' })
    return
  }
  const userInfo = uni.getStorageSync('userInfo') || {}
  try {
    const res = await wx.cloud.callFunction({
      name: 'partnership',
      data: {
        action: 'join',
        inviteCode: code,
        nickName: userInfo.nickName || '',
        avatarUrl: userInfo.avatarUrl || ''
      }
    })
    if (res.result && res.result.success) {
      uni.showToast({ title: '绑定成功 💕', icon: 'success' })
      // 重新加载关系状态
      setTimeout(() => loadPartnership(), 500)
    } else {
      uni.showToast({ title: res.result?.message || '加入失败', icon: 'none' })
    }
  } catch (err) {
    console.error('加入失败', err)
    uni.showToast({ title: '加入失败', icon: 'none' })
  }
}

// ========== 加载对方菜单 ==========
async function loadPartnerMenu() {
  if (!partnerInfo.value.partnershipId) return
  try {
    const res = await wx.cloud.callFunction({
      name: 'partnership',
      data: { action: 'getPartnerMenu', partnerId: partnerInfo.value.partnershipId }
    })
    if (res.result && res.result.success) {
      partnerMenus.value = res.result.data || []
      // 图片 URL 转换
      for (const pm of partnerMenus.value) {
        for (const mealType of mealTypes) {
          const dishes = pm.meals[mealType.key] || []
          for (const dish of dishes) {
            if (dish.img && dish.img.startsWith('cloud://')) {
              try {
                const urlRes = await wx.cloud.getTempFileURL({ fileList: [dish.img] })
                if (urlRes.fileList && urlRes.fileList[0].tempFileURL) {
                  dish.img = urlRes.fileList[0].tempFileURL
                }
              } catch (e) { /* ignore */ }
            }
          }
        }
      }
    }
  } catch (err) {
    console.warn('加载对方菜单失败', err)
  }
}

// ========== 加载共享收藏 ==========
async function loadSharedFavorites() {
  if (!partnerInfo.value.partnershipId) return
  try {
    const res = await wx.cloud.callFunction({
      name: 'partnership',
      data: { action: 'getSharedFavorites', partnerId: partnerInfo.value.partnershipId }
    })
    if (res.result && res.result.success) {
      sharedFavs.value = res.result.data || []
      // 图片 URL 转换
      for (const fav of sharedFavs.value) {
        if (fav.img && fav.img.startsWith('cloud://')) {
          try {
            const urlRes = await wx.cloud.getTempFileURL({ fileList: [fav.img] })
            if (urlRes.fileList && urlRes.fileList[0].tempFileURL) {
              fav.img = urlRes.fileList[0].tempFileURL
            }
          } catch (e) { /* ignore */ }
        }
      }
    }
  } catch (err) {
    console.warn('加载共享收藏失败', err)
  }
}

// ========== 设置（解绑） ==========
function showSettings() {
  uni.showActionSheet({
    itemList: ['解除关系'],
    success: (res) => {
      if (res.tapIndex === 0) onDissolve()
    }
  })
}

function onDissolve() {
  uni.showModal({
    title: '解除关系',
    content: '解除后对方将无法查看你的菜单，确定吗？',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await wx.cloud.callFunction({
          name: 'partnership',
          data: { action: 'dissolve', partnerId: partnerInfo.value.partnershipId }
        })
        uni.showToast({ title: '已解除关系', icon: 'success' })
        pageState.value = 'none'
        partnerInfo.value = { partnershipId: '', mode: 'couple', status: '', inviteCode: '', members: [], days: 0, sharedFavCount: 0 }
        partnerMenus.value = []
        sharedFavs.value = []
      } catch (err) {
        uni.showToast({ title: '操作失败', icon: 'none' })
      }
    }
  })
}

function onLoadMore() {
  // 预留分页加载
}

function goDetail(item) {
  if (item._id) {
    uni.navigateTo({ url: '/pages/detail/detail?id=' + item._id })
  }
}
</script>

<style lang="scss">
.page { background: #f5f5f7; min-height: 100vh; width: 100%; }
.status-bar { width: 100%; }

/* ========== 引导页（未绑定 / 待接受） ========== */
.guide-page {
  display: flex; flex-direction: column; align-items: center;
  min-height: 100vh; padding: 0 40rpx;
}

.guide-hero {
  display: flex; flex-direction: column; align-items: center;
  margin-top: 120rpx; margin-bottom: 60rpx;
}
.guide-icon { font-size: 120rpx; margin-bottom: 24rpx; }
.guide-title { font-size: 48rpx; font-weight: 800; color: #1d1d1f; display: block; }
.guide-sub { font-size: 28rpx; color: #86868b; display: block; margin-top: 12rpx; }

.mode-cards {
  width: 100%; display: flex; gap: 24rpx; margin-bottom: 48rpx;
}
.mode-card {
  flex: 1; background: #fff; border-radius: 32rpx; padding: 40rpx 24rpx;
  display: flex; flex-direction: column; align-items: center;
  box-shadow: 0 4rpx 24rpx rgba(0,0,0,0.06);
}
.mode-emoji { font-size: 64rpx; margin-bottom: 16rpx; }
.mode-name { font-size: 30rpx; font-weight: 700; color: #1d1d1f; display: block; }
.mode-desc { font-size: 22rpx; color: #86868b; display: block; margin-top: 8rpx; text-align: center; }

/* 加入邀请 */
.join-section { width: 100%; margin-top: 20rpx; }
.join-label { font-size: 26rpx; color: #86868b; display: block; margin-bottom: 16rpx; text-align: center; }
.join-row {
  display: flex; gap: 16rpx; align-items: center;
}
.join-input {
  flex: 1; height: 88rpx; background: #fff; border-radius: 24rpx;
  padding: 0 28rpx; font-size: 32rpx; font-weight: 700; letter-spacing: 8rpx;
  text-align: center; color: #1d1d1f;
  box-shadow: 0 2rpx 12rpx rgba(0,0,0,0.06);
}
.join-btn {
  width: 120rpx; height: 88rpx; background: linear-gradient(135deg, #ff6b6b, #ff8e8e);
  border-radius: 24rpx; display: flex; align-items: center; justify-content: center;
  color: #fff; font-size: 28rpx; font-weight: 600;
  box-shadow: 0 6rpx 20rpx rgba(255,107,107,0.3);
}

/* ========== 等待对方加入 ========== */
.pending-hero {
  display: flex; flex-direction: column; align-items: center;
  margin-top: 120rpx; margin-bottom: 48rpx;
}
.pending-icon { font-size: 120rpx; margin-bottom: 24rpx; }
.pending-title { font-size: 44rpx; font-weight: 800; color: #1d1d1f; display: block; }
.pending-sub { font-size: 28rpx; color: #86868b; display: block; margin-top: 12rpx; }

.invite-card {
  width: 100%; background: #fff; border-radius: 32rpx; padding: 36rpx;
  box-shadow: 0 4rpx 24rpx rgba(0,0,0,0.06);
  margin-bottom: 24rpx;
}
.invite-label { font-size: 24rpx; color: #86868b; display: block; margin-bottom: 16rpx; }
.code-box {
  display: flex; align-items: center; gap: 16rpx; margin-bottom: 16rpx;
}
.code-text {
  flex: 1; font-size: 52rpx; font-weight: 800; color: #1d1d1f;
  letter-spacing: 12rpx; font-family: 'Courier New', monospace;
}
.copy-btn {
  width: 100rpx; height: 72rpx; background: #f5f5f7; border-radius: 20rpx;
  display: flex; align-items: center; justify-content: center;
  color: #86868b; font-size: 26rpx; font-weight: 500;
}
.invite-hint { font-size: 22rpx; color: #c0c0c8; display: block; line-height: 1.5; }

.mode-tag {
  padding: 12rpx 32rpx; border-radius: 24rpx; font-size: 24rpx; font-weight: 600;
  margin-bottom: 40rpx;
  &.couple { background: #fff0f0; color: #ff6b6b; }
  &.family { background: #f0f5ff; color: #4a90e2; }
}

.cancel-btn {
  padding: 20rpx 48rpx; border-radius: 32rpx; border: 2rpx solid #e0e0e0;
  color: #86868b; font-size: 26rpx;
}

/* ========== 已绑定：空间主页 ========== */
.bound-page { display: flex; flex-direction: column; min-height: 100vh; }

.header {
  width: 100%;
  background: linear-gradient(135deg, #ff6b6b 0%, #c77dff 50%, #7b8cff 100%);
  padding: 0 40rpx 80rpx;
  box-sizing: border-box;
}
.header-top {
  display: flex; justify-content: space-between; align-items: center;
  padding: 20rpx 0 32rpx;
}
.header-title { font-size: 36rpx; font-weight: 700; color: #fff; }
.settings-btn {
  width: 64rpx; height: 64rpx; background: rgba(255,255,255,0.2);
  border-radius: 50%; display: flex; align-items: center; justify-content: center;
  font-size: 28rpx;
}

.avatars { display: flex; align-items: center; justify-content: center; margin-bottom: 20rpx; }
.av-wrap { display: flex; align-items: center; }
.av-ring {
  width: 112rpx; height: 112rpx; border-radius: 50%;
  padding: 4rpx; background: rgba(255,255,255,0.4);
}
.av-img { width: 100%; height: 100%; border-radius: 50%; }
.av-placeholder {
  width: 100%; height: 100%; border-radius: 50%;
  background: rgba(255,255,255,0.3); color: #fff;
  display: flex; align-items: center; justify-content: center;
  font-size: 40rpx; font-weight: 700;
}

.names { text-align: center; color: #fff; margin-bottom: 20rpx; }
.names .name { font-size: 34rpx; font-weight: 700; display: block; }
.names .sub { font-size: 24rpx; opacity: 0.85; display: block; margin-top: 4rpx; }

.stats {
  display: flex; gap: 20rpx;
  background: rgba(255,255,255,0.15);
  border-radius: 36rpx; padding: 20rpx 40rpx;
}
.stat { flex: 1; text-align: center; color: #fff; }
.stat .val { font-size: 36rpx; font-weight: 800; display: block; }
.stat .label { font-size: 20rpx; opacity: 0.8; display: block; margin-top: 4rpx; }

/* 滚动区 */
.scroll {
  flex: 1; padding: 24rpx 40rpx 0; box-sizing: border-box;
}

/* 内容 Tab */
.content-tabs {
  display: flex; gap: 0; background: #fff; border-radius: 28rpx;
  padding: 6rpx; margin-bottom: 24rpx;
  box-shadow: 0 2rpx 12rpx rgba(0,0,0,0.04);
}
.ctab {
  flex: 1; height: 72rpx; border-radius: 24rpx;
  display: flex; align-items: center; justify-content: center;
  font-size: 26rpx; color: #86868b; font-weight: 500;
  &.active { background: #f5f5f7; color: #1d1d1f; font-weight: 700; }
}

.tab-content { padding: 0; }

/* 空状态 */
.empty-state {
  display: flex; flex-direction: column; align-items: center;
  padding: 80rpx 0;
}
.empty-icon { font-size: 80rpx; margin-bottom: 20rpx; }
.empty-text { font-size: 28rpx; color: #86868b; display: block; }
.empty-hint { font-size: 22rpx; color: #c0c0c8; display: block; margin-top: 8rpx; }

/* TA的菜单 */
.partner-menu { margin-bottom: 32rpx; }
.pm-header {
  display: flex; align-items: center; gap: 16rpx; margin-bottom: 20rpx;
}
.pm-avatar {
  width: 56rpx; height: 56rpx; border-radius: 50%;
}
.pm-avatar-fallback {
  width: 56rpx; height: 56rpx; border-radius: 50%;
  background: linear-gradient(135deg, #8eb4ff, #b4c8ff);
  color: #fff; display: flex; align-items: center; justify-content: center;
  font-size: 24rpx; font-weight: 700;
}
.pm-name { font-size: 28rpx; font-weight: 600; color: #1d1d1f; }

.meal-block { margin-bottom: 16rpx; }
.meal-label { font-size: 24rpx; color: #86868b; font-weight: 500; display: block; margin-bottom: 12rpx; }
.meal-items { display: flex; flex-direction: column; gap: 12rpx; }
.dish-chip {
  display: flex; align-items: center; gap: 16rpx;
  background: #fff; border-radius: 24rpx; padding: 20rpx 24rpx;
  box-shadow: 0 2rpx 12rpx rgba(0,0,0,0.04);
}
.dish-img { width: 80rpx; height: 80rpx; border-radius: 16rpx; flex-shrink: 0; }
.dish-img-fallback {
  width: 80rpx; height: 80rpx; border-radius: 16rpx; flex-shrink: 0;
  background: #f5f5f7; display: flex; align-items: center; justify-content: center;
  font-size: 32rpx;
}
.dish-name { flex: 1; font-size: 26rpx; font-weight: 600; color: #1d1d1f; }
.dish-cal { font-size: 22rpx; color: #86868b; }

/* 共同收藏 */
.fav-grid { display: flex; flex-direction: column; gap: 16rpx; }
.fav-card {
  display: flex; gap: 20rpx; background: #fff; border-radius: 28rpx;
  padding: 20rpx; box-shadow: 0 2rpx 12rpx rgba(0,0,0,0.04);
}
.fav-img { width: 120rpx; height: 120rpx; border-radius: 20rpx; flex-shrink: 0; }
.fav-info { flex: 1; display: flex; flex-direction: column; justify-content: center; }
.fav-name { font-size: 28rpx; font-weight: 600; color: #1d1d1f; display: block; }
.fav-meta { display: flex; gap: 16rpx; margin-top: 6rpx; }
.fav-cal { font-size: 22rpx; color: #ff6b6b; }
.fav-time { font-size: 22rpx; color: #4a90e2; }
.fav-who { font-size: 20rpx; color: #86868b; margin-top: 6rpx; }
</style>
