<template>
<view class="page">
  <view class="status-bar" :style="{height:statusBarHeight+'px'}"></view>

  <view class="header safe-top">
    <view class="header-top">
      <text class="header-title">本周菜单 📅</text>
      <view class="week-nav">
        <view class="week-btn tap-scale" @tap="prevWeek">‹</view>
        <text class="week-label">{{ weekLabel }}</text>
        <view class="week-btn tap-scale" @tap="nextWeek">›</view>
      </view>
    </view>
    <view class="week-row">
      <view class="day-col" v-for="(d,i) in weekDays" :key="i">
        <text class="day-label" :class="{today:d.isToday}">{{ d.label }}</text>
        <view class="day-circle" :class="{today:d.isToday,selected:d.isSelected}" @tap="selectDay(i)">
          <text>{{ d.day }}</text>
        </view>
        <view class="day-dot" v-if="d.hasMenu && !d.isSelected"></view>
      </view>
    </view>
  </view>

  <view class="stats-row">
    <view class="stat-card">
      <text class="stat-val red">{{ stats.total }}</text>
      <text class="stat-label">本周菜品</text>
    </view>
    <view class="stat-card">
      <text class="stat-val blue">{{ stats.today }}</text>
      <text class="stat-label">当日已排</text>
    </view>
    <view class="stat-card">
      <text class="stat-val orange">{{ stats.cal }}</text>
      <text class="stat-label">当日热量</text>
    </view>
  </view>

  <!-- 加载中 -->
  <view v-if="loading" class="loading-wrap">
    <text class="loading-text">加载中...</text>
  </view>

  <template v-else>
    <view class="meal-section" v-for="(meal,i) in mealPlan" :key="i">
      <view class="meal-header">
        <text class="meal-title">{{ meal.icon }} {{ meal.type }}</text>
        <text class="meal-add tap-active" @tap="addMeal(i)">＋ 添加</text>
      </view>
      <view v-if="meal.dishes.length === 0" class="meal-empty">
        <text class="empty-icon">🍽️</text>
        <text>还没安排{{ meal.type }}，点击添加</text>
      </view>
      <view class="meal-card tap-active" v-for="(d,j) in meal.dishes" :key="j" @tap="goDetail(d)">
        <image class="meal-img" :src="d.img || '/static/logo.png'" mode="aspectFill"></image>
        <view class="meal-info">
          <text class="meal-name">{{ d.name }}</text>
          <view class="meal-meta">
            <text class="meal-tag">{{ d.author || '匿名' }}</text>
            <text class="meal-tag">{{ d.cal || 0 }} kcal</text>
          </view>
        </view>
        <view class="meal-del tap-scale" @tap.stop="removeDish(i, j)">
          <text>✕</text>
        </view>
      </view>
    </view>

    <!-- 菜谱选择弹窗 -->
    <view class="picker-mask" v-if="showRecipePicker" @tap="cancelAddRecipe">
      <view class="picker-panel" @tap.stop>
        <text class="picker-title">选择菜品</text>
        <view v-if="recipeList.length === 0" class="picker-empty">
          <text>暂无菜谱，去添加一道吧</text>
        </view>
        <view class="picker-item" v-for="(r,i) in recipeList" :key="i">
          <image class="picker-img" :src="r.img || '/static/logo.png'" mode="aspectFill"></image>
          <text class="picker-name">{{ r.name }}</text>
          <text class="picker-cal">{{ r.cal }} kcal</text>
          <view class="picker-add-btn tap-active" @tap="confirmAddRecipe(r)">
            <text>＋</text>
          </view>
        </view>
        <view class="picker-close tap-active" @tap="cancelAddRecipe">
          <text>取消</text>
        </view>
      </view>
    </view>
  </template>

  <view style="height:120rpx;"></view>
</view>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'

const statusBarHeight = ref(44)
const loading = ref(false)

// ===== 日期计算 =====
const todayDate = new Date()
todayDate.setHours(0, 0, 0, 0)
const todayStr = formatDateStr(todayDate)

// 当前显示周的周一日期
const weekMonday = ref(getMonday(todayDate))
// 选中日期索引（0=周一...6=周日）
const selectedDayIndex = ref(todayDate.getDay() === 0 ? 6 : todayDate.getDay() - 1)

function getMonday(d) {
  const date = new Date(d)
  const day = date.getDay()
  const diff = day === 0 ? -6 : 1 - day
  date.setDate(date.getDate() + diff)
  date.setHours(0, 0, 0, 0)
  return date
}

function formatDateStr(d) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function formatDateCN(d) {
  return `${d.getMonth() + 1}月${d.getDate()}日`
}

// ===== 周导航 =====
const weekDays = ref([])
const weekLabel = computed(() => {
  const mon = weekMonday.value
  const sun = new Date(mon)
  sun.setDate(sun.getDate() + 6)
  return `${mon.getMonth() + 1}月${mon.getDate()}日 — ${sun.getMonth() + 1}月${sun.getDate()}日`
})

// 有菜单的日期集合（用于显示小圆点）
const menuDates = ref(new Set())

const weekScrollLeft = computed(() => 0)

function buildWeekDays() {
  const labels = ['一', '二', '三', '四', '五', '六', '日']
  const days = []
  for (let i = 0; i < 7; i++) {
    const d = new Date(weekMonday.value)
    d.setDate(d.getDate() + i)
    const dateStr = formatDateStr(d)
    const isToday = dateStr === todayStr
    days.push({
      label: labels[i],
      day: d.getDate(),
      dateStr: dateStr,
      date: d,
      isToday,
      isSelected: i === selectedDayIndex.value,
      hasMenu: menuDates.value.has(dateStr)
    })
  }
  weekDays.value = days
}

function selectDay(i) {
  selectedDayIndex.value = i
  buildWeekDays()
  loadMenuForSelectedDay()
}

function prevWeek() {
  const mon = new Date(weekMonday.value)
  mon.setDate(mon.getDate() - 7)
  weekMonday.value = mon
  // 选中同一天
  buildWeekDays()
  loadMenuForSelectedDay()
  loadWeekStats()
}

function nextWeek() {
  const mon = new Date(weekMonday.value)
  mon.setDate(mon.getDate() + 7)
  weekMonday.value = mon
  buildWeekDays()
  loadMenuForSelectedDay()
  loadWeekStats()
}

// ===== 选中日期的菜单 =====
const mealPlan = ref([])

const mealTypes = [
  { key: 'breakfast', type: '早餐', icon: '🌅' },
  { key: 'lunch', type: '午餐', icon: '☀️' },
  { key: 'dinner', type: '晚餐', icon: '🌙' },
  { key: 'snack', type: '加餐', icon: '🍪' }
]

function getSelectedDateStr() {
  if (weekDays.value.length === 0) return todayStr
  return weekDays.value[selectedDayIndex.value].dateStr
}

async function loadMenuForSelectedDay() {
  loading.value = true
  try {
    // #ifdef MP-WEIXIN
    const res = await wx.cloud.callFunction({
      name: 'getWeekMenu',
      data: { date: getSelectedDateStr() }
    })
    if (res.result && res.result.success) {
      const data = res.result.data
      mealPlan.value = mealTypes.map(mt => ({
        key: mt.key,
        type: mt.type,
        icon: mt.icon,
        dishes: (data.meals[mt.key] || []).map(r => ({
          _id: r._id,
          name: r.name,
          img: r.img || '',
          cal: r.cal || 0,
          author: r.author || '匿名'
        }))
      }))
    }
    // #endif
  } catch (err) {
    console.error('加载菜单失败', err)
  }
  loading.value = false
}

// ===== 统计 =====
const stats = ref({ total: 0, today: 0, cal: 0 })

async function loadWeekStats() {
  try {
    // #ifdef MP-WEIXIN
    const db = wx.cloud.database()
    const openid = uni.getStorageSync('openid')
    if (!openid) return

    // 查询本周所有菜单
    const weekDates = []
    for (let i = 0; i < 7; i++) {
      const d = new Date(weekMonday.value)
      d.setDate(d.getDate() + i)
      weekDates.push(formatDateStr(d))
    }

    const _ = db.command
    const menuResult = await db.collection('userMenu')
      .where({
        userId: openid,
        date: _.in(weekDates)
      })
      .get()

    let totalDishes = 0
    let todayDishes = 0
    let todayCal = 0
    const datesWithMenu = new Set()

    menuResult.data.forEach(menu => {
      datesWithMenu.add(menu.date)
      const meals = menu.meals || {}
      let dayCount = 0
      for (const type of ['breakfast', 'lunch', 'dinner', 'snack']) {
        const items = meals[type] || []
        dayCount += items.length
      }
      totalDishes += dayCount

      if (menu.date === getSelectedDateStr()) {
        todayDishes = dayCount
        todayCal = menu.totalCal || 0
      }
    })

    stats.value = { total: totalDishes, today: todayDishes, cal: todayCal }
    menuDates.value = datesWithMenu
    buildWeekDays()
    // #endif
  } catch (err) {
    console.warn('加载统计失败', err)
  }
}

// ===== 添加菜品到餐次 =====
const currentAddMealIndex = ref(-1)
const recipeList = ref([])
const showRecipePicker = ref(false)

async function addMeal(mealIndex) {
  currentAddMealIndex.value = mealIndex
  showRecipePicker.value = true

  try {
    // #ifdef MP-WEIXIN
    const db = wx.cloud.database()
    const result = await db.collection('recipes')
      .limit(50)
      .get()
    recipeList.value = result.data.map(r => ({
      _id: r._id,
      name: r.name,
      img: r.img || '',
      cal: r.cal || 0,
      author: r.author || '匿名'
    }))
    // #endif
  } catch (err) {
    console.error('获取菜谱列表失败', err)
    uni.showToast({ title: '获取菜谱失败', icon: 'none' })
    showRecipePicker.value = false
  }
}

async function confirmAddRecipe(recipe) {
  showRecipePicker.value = false
  const mealKey = mealTypes[currentAddMealIndex.value].key
  const dateStr = getSelectedDateStr()

  uni.showLoading({ title: '添加中...', mask: true })

  try {
    // #ifdef MP-WEIXIN
    const res = await wx.cloud.callFunction({
      name: 'addToMenu',
      data: { recipeId: recipe._id, mealType: mealKey }
    })
    if (res.result && res.result.success) {
      uni.showToast({ title: '已添加', icon: 'success' })
      // 刷新当前日期菜单
      await loadMenuForSelectedDay()
      await loadWeekStats()
    } else {
      uni.showToast({ title: res.result?.message || '添加失败', icon: 'none' })
    }
    // #endif
  } catch (err) {
    console.error('添加失败', err)
    uni.showToast({ title: '添加失败', icon: 'none' })
  }

  uni.hideLoading()
}

function cancelAddRecipe() {
  showRecipePicker.value = false
}

// ===== 从菜单移除菜品 =====
async function removeDish(mealIndex, dishIndex) {
  const meal = mealPlan.value[mealIndex]
  const dish = meal.dishes[dishIndex]
  if (!dish) return

  uni.showModal({
    title: '移除菜品',
    content: `确定将「${dish.name}」从${meal.type}中移除吗？`,
    success: async (res) => {
      if (!res.confirm) return

      uni.showLoading({ title: '移除中...', mask: true })

      try {
        // #ifdef MP-WEIXIN
        const db = wx.cloud.database()
        const openid = uni.getStorageSync('openid')
        const dateStr = getSelectedDateStr()

        // 查询当日菜单
        const menuResult = await db.collection('userMenu')
          .where({ userId: openid, date: dateStr })
          .get()

        if (menuResult.data.length === 0) {
          uni.hideLoading()
          return
        }

        const menu = menuResult.data[0]
        const meals = menu.meals || {}
        const mealKey = mealTypes[mealIndex].key
        const mealItems = meals[mealKey] || []

        // 移除对应菜品的 recipeId
        const newMealItems = mealItems.filter(id => id !== dish._id)
        const removedCal = dish.cal || 0

        await db.collection('userMenu').doc(menu._id).update({
          data: {
            [`meals.${mealKey}`]: newMealItems,
            totalCal: Math.max(0, (menu.totalCal || 0) - removedCal),
            updateTime: Date.now()
          }
        })

        uni.showToast({ title: '已移除', icon: 'success' })
        await loadMenuForSelectedDay()
        await loadWeekStats()
        // #endif
      } catch (err) {
        console.error('移除失败', err)
        uni.showToast({ title: '移除失败', icon: 'none' })
      }

      uni.hideLoading()
    }
  })
}

// ===== 跳转菜谱详情 =====
function goDetail(d) {
  uni.navigateTo({ url: '/pages/detail/detail?id=' + d._id })
}

// ===== 初始化 =====
onMounted(() => {
  const s = uni.getSystemInfoSync()
  statusBarHeight.value = s.statusBarHeight || 44
  buildWeekDays()
  loadMenuForSelectedDay()
  loadWeekStats()
})
</script>

<style lang="scss">
.page { background: #f5f5f7; min-height: 100vh; position: relative; }
.status-bar { width: 100%; }
.header { padding: 0 40rpx 32rpx; margin-top: var(--status-bar-height); }
.header-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 28rpx; }
.header-title { font-size: 44rpx; font-weight: 800; color: #1d1d1f; }
.week-nav { display: flex; align-items: center; gap: 20rpx; }
.week-btn {
  width: 56rpx; height: 56rpx; border-radius: 50%; background: #fff;
  display: flex; align-items: center; justify-content: center;
  font-size: 32rpx; color: #86868b;
  box-shadow: 0 2rpx 12rpx rgba(0,0,0,0.06);
}
.week-label { font-size: 24rpx; color: #86868b; font-weight: 500; }

.week-row{ display:flex; flex-direction:row; gap:12rpx; }
.day-col{ flex:1; display:flex; flex-direction:column; align-items:center; gap:16rpx; position:relative; }
.day-label {
  font-size: 20rpx; color: #86868b; font-weight: 600;
  letter-spacing: 1rpx;
  &.today { color: #ff6b6b; }
}
.day-circle {
  width: 72rpx; height: 72rpx; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: 28rpx; color: #86868b; font-weight: 600;
  transition: all 0.2s;
  &.today { background: #ff6b6b; color: #fff; box-shadow: 0 8rpx 24rpx rgba(255,107,107,0.35); }
  &.selected { background: #fff0f0; color: #ff6b6b; border: 4rpx solid #ff6b6b;
    &:not(.today) { box-shadow: 0 4rpx 16rpx rgba(255,107,107,0.2); }
  }
}
.day-dot {
  width: 10rpx; height: 10rpx; border-radius: 50%;
  background: #52c41a; position: absolute; bottom: 4rpx;
}

.stats-row { display: flex; gap: 20rpx; padding: 0 40rpx; margin-bottom: 36rpx; }
.stat-card {
  flex: 1; background: #fff; border-radius: 28rpx;
  padding: 24rpx 16rpx; text-align: center;
  box-shadow: 0 4rpx 24rpx rgba(0,0,0,0.06);
  display: flex; flex-direction: column; align-items: center;
}
.stat-val { font-size: 36rpx; font-weight: 800; color: #1d1d1f; display: block;
  &.red { color: #ff6b6b; } &.blue { color: #4a90e2; } &.orange { color: #f5a623; }
}
.stat-label { font-size: 20rpx; color: #86868b; margin-top: 4rpx; display: block; }

.loading-wrap { text-align: center; padding: 80rpx 0; }
.loading-text { font-size: 26rpx; color: #86868b; }

.meal-section { padding: 0 40rpx; margin-bottom: 32rpx; }
.meal-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20rpx; }
.meal-title { font-size: 30rpx; font-weight: 700; color: #1d1d1f; }
.meal-add { font-size: 24rpx; color: #ff6b6b; font-weight: 600; padding: 8rpx 16rpx; }

.meal-card {
  background: #fff; border-radius: 28rpx;
  display: flex; align-items: center; gap: 24rpx;
  padding: 24rpx; margin-bottom: 16rpx;
  box-shadow: 0 2rpx 12rpx rgba(0,0,0,0.04);
}
.meal-img { width: 112rpx; height: 112rpx; border-radius: 24rpx; flex-shrink: 0; background: #f5f5f7; }
.meal-info { flex: 1; min-width: 0; }
.meal-name { font-size: 28rpx; font-weight: 600; color: #1d1d1f; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.meal-meta { display: flex; gap: 16rpx; margin-top: 8rpx; }
.meal-tag { font-size: 22rpx; color: #86868b; }
.meal-del {
  width: 48rpx; height: 48rpx; border-radius: 50%; flex-shrink: 0;
  background: #f5f5f7; color: #c0c0c8;
  display: flex; align-items: center; justify-content: center;
  font-size: 24rpx; transition: all 0.2s;
  &:active { background: #ffe0e0; color: #ff6b6b; }
}

.meal-empty { text-align: center; padding: 48rpx 0; color: #c0c0c8; font-size: 26rpx;
  .empty-icon { font-size: 64rpx; display: block; margin-bottom: 12rpx; }
}

/* ===== 菜谱选择弹窗 ===== */
.picker-mask {
  position: fixed; top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0,0,0,0.5); z-index: 200;
  display: flex; align-items: flex-end; justify-content: center;
}
.picker-panel {
  width: 100%; max-height: 75vh;
  background: #fff; border-radius: 40rpx 40rpx 0 0;
  padding: 40rpx; overflow-y: auto;
}
.picker-title { font-size: 32rpx; font-weight: 700; color: #1d1d1f; margin-bottom: 24rpx; text-align: center; }
.picker-item {
  display: flex; align-items: center; gap: 24rpx;
  padding: 20rpx 0; border-bottom: 0.5rpx solid rgba(0,0,0,0.05);
}
.picker-img { width: 80rpx; height: 80rpx; border-radius: 20rpx; flex-shrink: 0; background: #f5f5f7; }
.picker-name { flex: 1; font-size: 28rpx; color: #1d1d1f; font-weight: 500; }
.picker-cal { font-size: 24rpx; color: #86868b; }
.picker-add-btn {
  width: 56rpx; height: 56rpx; border-radius: 50%;
  background: #fff0f0; color: #ff6b6b;
  display: flex; align-items: center; justify-content: center;
  font-size: 28rpx; font-weight: 700;
}
.picker-empty { text-align: center; padding: 60rpx 0; color: #c0c0c8; font-size: 26rpx; }
.picker-close { text-align: center; padding: 24rpx 0; color: #86868b; font-size: 26rpx; }
</style>
