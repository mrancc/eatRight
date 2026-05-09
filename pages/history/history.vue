<template>
<view class="page">
  <view class="status-bar" :style="{height:statusBarHeight+'px'}"></view>
  <view class="header safe-top">
    <text class="header-title">历史记录 📊</text>
  </view>

  <!-- 统计摘要（已登录） -->
  <template v-if="isLoggedIn">
    <view class="summary-strip">
      <view class="sum-item">
        <text class="sum-val">{{ summary.total }}</text>
        <text class="sum-label">总记录</text>
      </view>
      <view class="sum-item">
        <text class="sum-val">{{ summary.totalCal }}</text>
        <text class="sum-label">总热量(kcal)</text>
      </view>
      <view class="sum-item">
        <text class="sum-val">{{ summary.days }}</text>
        <text class="sum-label">记录天数</text>
      </view>
    </view>

    <!-- 记录列表 -->
    <view v-if="loading" class="loading-wrap">
      <text class="loading-text">加载中...</text>
    </view>
    <view v-else-if="recordGroups.length === 0" class="empty-wrap">
      <text class="empty-icon">📋</text>
      <text class="empty-text">还没有用餐记录</text>
      <text class="empty-hint">加入今日菜单后这里会自动记录</text>
    </view>
    <scroll-view v-else class="record-list" scroll-y>
      <view class="record-group" v-for="(g,i) in recordGroups" :key="i">
        <view class="record-date">
          <text class="date-tag" :class="{today:g.isToday}">{{ g.tag }}</text>
          <text>{{ g.date }}</text>
          <text class="date-count">{{ g.records.length }}道菜</text>
        </view>
        <view class="record-card tap-active" v-for="(r,j) in g.records" :key="j" @tap="goDetail(r)">
          <image v-if="r.img" class="rec-img" :src="r.img" mode="aspectFill"></image>
          <view v-else class="rec-img rec-img-placeholder">🍽️</view>
          <view class="rec-info">
            <text class="rec-name">{{ r.name }}</text>
            <view class="rec-meta">
              <text class="rec-tag">{{ r.author || '匿名' }}</text>
              <text class="rec-tag">{{ r.cal || 0 }} kcal</text>
            </view>
          </view>
          <view class="rec-meal-type" :class="'type-'+r.mealType">{{ r.mealLabel }}</view>
        </view>
      </view>
      <view style="height:160rpx;"></view>
    </scroll-view>
  </template>

  <!-- 未登录提示 -->
  <view v-else class="not-logged-tip">
    <text class="not-logged-icon">🔒</text>
    <text class="not-logged-text">登录后查看记录</text>
    <text class="not-logged-hint">登录后可查看自己的用餐历史</text>
  </view>
</view>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { onShow } from '@dcloudio/uni-app'

const statusBarHeight = ref(44)
const isLoggedIn = ref(false)
const loading = ref(false)
const recordGroups = ref([])
const summary = ref({ total: 0, totalCal: 0, days: 0 })

const mealTypeMap = {
  breakfast: '早餐',
  lunch: '午餐',
  dinner: '晚餐',
  snack: '加餐'
}

onMounted(() => {
  const s = uni.getSystemInfoSync()
  statusBarHeight.value = s.statusBarHeight || 44
})

onShow(() => {
  checkAndLoad()
})

function checkAndLoad() {
  const isLogin = uni.getStorageSync('isLogin')
  const userInfo = uni.getStorageSync('userInfo')
  isLoggedIn.value = !!(isLogin && userInfo && userInfo.nickName)
  if (isLoggedIn.value) {
    loadHistory()
  } else {
    recordGroups.value = []
    summary.value = { total: 0, totalCal: 0, days: 0 }
  }
}

async function loadHistory() {
  loading.value = true
  try {
    // #ifdef MP-WEIXIN
    const db = wx.cloud.database()
    const openid = uni.getStorageSync('openid')
    if (!openid) { loading.value = false; return }

    const _ = db.command

    // 查询所有菜单记录
    const menuResult = await db.collection('userMenu')
      .where({ userId: openid })
      .orderBy('date', 'desc')
      .limit(100)
      .get()

    if (menuResult.data.length === 0) {
      recordGroups.value = []
      loading.value = false
      return
    }

    // 获取所有菜谱 ID
    const allRecipeIds = new Set()
    const menuByDate = {}

    let totalCal = 0
    let totalDishes = 0

    menuResult.data.forEach(menu => {
      const meals = menu.meals || {}
      const dateStr = menu.date
      totalCal += (menu.totalCal || 0)

      for (const [mealType, recipeIds] of Object.entries(meals)) {
        (recipeIds || []).forEach(id => {
          allRecipeIds.add(id)
          totalDishes++
          if (!menuByDate[dateStr]) {
            menuByDate[dateStr] = { records: [] }
          }
          menuByDate[dateStr].records.push({
            recipeId: id,
            mealType: mealType,
            mealLabel: mealTypeMap[mealType] || mealType
          })
        })
      }
    })

    // 批量获取菜谱详情
    const recipeIds = [...allRecipeIds]
    const recipes = {}
    if (recipeIds.length > 0) {
      // 云数据库 in 查询最多支持 20 条，分批查
      const batchSize = 20
      for (let i = 0; i < recipeIds.length; i += batchSize) {
        const batch = recipeIds.slice(i, i + batchSize)
        const result = await db.collection('recipes')
          .where({ _id: _.in(batch) })
          .get()
        result.data.forEach(r => { recipes[r._id] = r })
      }
    }

    // 图片 URL 转换
    const recipeList = Object.values(recipes).filter(r => r.img && r.img.startsWith('cloud://'))
    if (recipeList.length > 0) {
      try {
        const res = await wx.cloud.getTempFileURL({ fileList: recipeList.map(r => r.img) })
        if (res.fileList) {
          res.fileList.forEach(f => {
            if (f.fileID && f.tempFileURL) {
              Object.values(recipes).forEach(r => {
                if (r.img === f.fileID) r.img = f.tempFileURL
              })
            }
          })
        }
      } catch (e) { /* ignore */ }
    }

    // 组装分组数据
    const todayStr = formatDateStr(new Date())
    const groups = []

    for (const [dateStr, data] of Object.entries(menuByDate)) {
      const date = new Date(dateStr)
      const isToday = dateStr === todayStr
      const records = data.records.map(r => {
        const recipe = recipes[r.recipeId] || {}
        return {
          _id: r.recipeId,
          img: recipe.img || '',
          name: recipe.name || '未知菜品',
          author: recipe.author || '匿名',
          cal: recipe.cal || 0,
          mealType: r.mealType,
          mealLabel: r.mealLabel
        }
      })

      groups.push({
        date: `${date.getMonth()+1}月${date.getDate()}日`,
        tag: isToday ? '今日' : `${date.getMonth()+1}/${date.getDate()}`,
        isToday,
        records
      })
    }

    recordGroups.value = groups
    summary.value = {
      total: totalDishes,
      totalCal: Math.round(totalCal),
      days: menuResult.data.length
    }
    // #endif
    // #ifndef MP-WEIXIN
    recordGroups.value = []
    // #endif
  } catch (err) {
    console.error('加载历史记录失败', err)
  } finally {
    loading.value = false
  }
}

function formatDateStr(d) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function goDetail(r) {
  if (r._id) uni.navigateTo({ url: '/pages/detail/detail?id=' + r._id })
}
</script>

<style lang="scss">
.page{ background:#f5f5f7; min-height:100vh; }
.status-bar{ width:100%; }
.header{ padding:28rpx 40rpx 0; margin-top:var(--status-bar-height); .header-title{ font-size:44rpx; font-weight:800; color:#1d1d1f; display:block; } }

.summary-strip{ margin:32rpx 40rpx; background:linear-gradient(135deg,#ff6b6b,#ff8e8e); border-radius:36rpx; padding:32rpx 40rpx; display:flex; justify-content:space-around; }
.sum-item{ text-align:center; color:#fff; .sum-val{ font-size:44rpx; font-weight:800; display:block; } .sum-label{ font-size:20rpx; opacity:0.85; display:block; margin-top:6rpx; } }

.loading-wrap { text-align:center; padding:120rpx 0; }
.loading-text { font-size:28rpx; color:#86868b; }

.empty-wrap { display:flex; flex-direction:column; align-items:center; padding:120rpx 0; }
.empty-icon { font-size:80rpx; margin-bottom:20rpx; }
.empty-text { font-size:28rpx; color:#86868b; }
.empty-hint { font-size:22rpx; color:#c0c0c8; margin-top:8rpx; }

.record-list{ height:calc(100vh - 460rpx); }
.record-group{ padding:0 40rpx; margin-bottom:40rpx; }
.record-date{ font-size:26rpx; font-weight:700; color:#86868b; margin-bottom:20rpx; display:flex; align-items:center; gap:16rpx;
  .date-tag{ padding:6rpx 20rpx; border-radius:20rpx; font-size:22rpx; background:#f5f5f7; &.today{ background:#fff0f0; color:#ff6b6b; } }
  .date-count{ margin-left:auto; font-size:22rpx; color:#c0c0c8; font-weight:400; }
}

.record-card{ background:#fafafa; border-radius:28rpx; padding:28rpx; margin-bottom:20rpx; display:flex; gap:24rpx; align-items:center; }
.rec-img{ width:120rpx; height:120rpx; border-radius:24rpx; flex-shrink:0; background:#f0f0f5; }
.rec-img-placeholder{ display:flex; align-items:center; justify-content:center; font-size:40rpx; color:#c0c0c8; }
.rec-info{ flex:1; min-width:0; .rec-name{ font-size:28rpx; font-weight:600; color:#1d1d1f; display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .rec-meta{ display:flex; gap:16rpx; margin-top:6rpx; flex-wrap:wrap; .rec-tag{ font-size:22rpx; color:#86868b; } }
}
.rec-meal-type{ padding:6rpx 20rpx; border-radius:40rpx; font-size:20rpx; font-weight:600; flex-shrink:0;
  &.type-breakfast{ background:#fff8e0; color:#f5a623; }
  &.type-lunch{ background:#fff0f0; color:#ff6b6b; }
  &.type-dinner{ background:#f0f5ff; color:#4a90e2; }
  &.type-snack{ background:#f0fff4; color:#52c41a; }
}
.not-logged-tip {
  display: flex; flex-direction: column; align-items: center;
  padding: 120rpx 40rpx; text-align: center;
}
.not-logged-icon { font-size: 80rpx; margin-bottom: 20rpx; }
.not-logged-text { font-size: 32rpx; font-weight: 600; color: #1d1d1f; }
.not-logged-hint { font-size: 24rpx; color: #86868b; margin-top: 8rpx; }
</style>
