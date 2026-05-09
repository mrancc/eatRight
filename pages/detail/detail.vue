<template>
  <view class="page">
    <!-- 状态栏 -->
    <view class="status-bar" :style="{ height: statusBarHeight + 'px', background: 'transparent' }"></view>
    <!-- 顶部操作栏 -->
    <view class="detail-header">
      <view class="back-btn tap-scale" @tap="goBack">
        <text class="arrow">‹</text>
      </view>
      <view class="header-actions">
        <view class="action-btn tap-scale" @tap="onShare">
          <text>⇗</text>
        </view>
        <view class="action-btn tap-scale" @tap="onMore">
          <text>⋯</text>
        </view>
      </view>
    </view>

    <!-- 大图 -->
    <image class="detail-hero" :src="dish.image || '/static/logo.png'" mode="aspectFill"></image>

    <!-- 内容区 -->
    <scroll-view class="detail-body" scroll-y>
      <view class="detail-title-row">
        <text class="detail-name">{{ dish.name }}</text>
        <view class="detail-like" @tap="toggleLike">
          <view class="heart-btn tap-scale">{{ liked ? '❤️' : '🤍' }}</view>
          <text class="heart-count">{{ dish.likes }}</text>
        </view>
      </view>

      <view class="detail-meta">
        <text class="meta-item">{{ dish.cal }} kcal</text>
        <text class="meta-sep">·</text>
        <text class="meta-item">⏱ {{ dish.time }}</text>
        <text class="meta-sep">·</text>
        <text class="meta-item">🔥 {{ dish.difficulty }}</text>
        <text class="meta-sep">·</text>
        <text class="meta-item">👨‍🍳 {{ dish.author }}</text>
      </view>

      <view class="detail-desc">
        <text>{{ dish.desc }}</text>
      </view>

      <!-- 营养信息 -->
      <view class="section-title-row">
        <text class="section-title">🥗 营养成分</text>
      </view>
      <view class="nutrition-grid">
        <view class="nutri-card" v-for="(n, idx) in nutrition" :key="idx">
          <text class="nutri-val">{{ n.val }}</text>
          <text class="nutri-label">{{ n.label }}</text>
        </view>
      </view>

      <!-- 食材 -->
      <view class="section-title-row">
        <text class="section-title">📦 所需食材</text>
      </view>
      <view class="ingredient-list">
        <view class="ingredient-item" v-for="(ing, idx) in ingredients" :key="idx">
          <text class="ing-name">{{ ing.name }}</text>
          <text class="ing-amount">{{ ing.amount }}</text>
        </view>
      </view>

      <!-- 步骤 -->
      <view class="section-title-row">
        <text class="section-title">👩‍🍳 烹饪步骤</text>
      </view>
      <view class="steps">
        <view class="step-item" v-for="(step, idx) in steps" :key="idx">
          <view class="step-num"><text>{{ idx + 1 }}</text></view>
          <text class="step-text">{{ step.text }}</text>
          <image v-if="step.img" class="step-img" :src="step.img" mode="aspectFill"></image>
        </view>
      </view>

      <view style="height: 120rpx;"></view>
    </scroll-view>

    <!-- 底部操作栏 -->
    <view class="bottom-bar safe-bottom">
      <view class="share-btn tap-scale" @tap="onShare">
        <text>⇗</text>
      </view>
      <view class="order-btn tap-active" @tap="addToMenu">
        <text>加入今日菜单 🍽️</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'

const statusBarHeight = ref(44)
const liked = ref(false)
const dish = ref({})
const nutrition = ref([])
const ingredients = ref([])
const steps = ref([])
const recipeId = ref('')

onLoad((options) => {
  const sysInfo = uni.getSystemInfoSync()
  statusBarHeight.value = sysInfo.statusBarHeight || 44

  recipeId.value = options.id || ''

  if (recipeId.value) {
    loadRecipeDetail(recipeId.value)
    checkFavoriteStatus(recipeId.value)
  } else {
    loadMockData()
  }
})

async function loadRecipeDetail(id) {
  try {
    // #ifdef MP-WEIXIN
    const db = wx.cloud.database()
    const result = await db.collection('recipes').doc(id).get()
    
    if (result.data) {
      const data = result.data
      dish.value = {
        _id: data._id,
        image: data.img || '',   // 数据库字段 img，映射到 image
        name: data.name,
        likes: data.likes || 0,
        cal: data.cal || 0,
        time: data.time || '',
        difficulty: data.difficulty || '简单',
        author: data.author || '匿名',
        desc: data.desc || ''
      }
      
      // 营养信息：优先从 nutrition 数组取，否则从 protein/fat/carbs 构建
      if (data.nutrition && data.nutrition.length > 0) {
        nutrition.value = data.nutrition
      } else {
        nutrition.value = [
          { val: (data.protein || 0) + 'g', label: '蛋白质' },
          { val: (data.fat || 0) + 'g', label: '脂肪' },
          { val: (data.carbs || 0) + 'g', label: '碳水' },
          { val: (data.cal || 0), label: '卡路里' }
        ]
      }
      
      // 兼容旧数据（字符串数组）和新数据（对象数组）
      ingredients.value = (data.ingredients || []).map(item => {
        if (typeof item === 'object') return item
        const parts = String(item).trim().split(/\s+/)
        if (parts.length >= 2) {
          return { name: parts[0], amount: parts.slice(1).join(' ') }
        }
        return { name: String(item).trim(), amount: '' }
      })
      
      steps.value = (data.steps || []).map(item => {
        if (typeof item === 'object') return item
        return { text: String(item).trim(), img: '' }
      })

      // 云存储 fileID → HTTP URL
      if (dish.value.image && dish.value.image.startsWith('cloud://')) {
        await convertImageUrl(dish.value)
      }
    }
    // #endif
    
    // #ifndef MP-WEIXIN
    loadMockData()
    // #endif
  } catch (err) {
    console.error('加载菜谱详情失败', err)
    uni.showToast({ title: '加载失败', icon: 'none' })
    loadMockData()
  }
}

function loadMockData() {
  dish.value = {
    img: 'https://images.unsplash.com/photo-1482049016688-2d3e1b311543?w=800&h=600&fit=crop',
    name: '蒜香鸡胸肉沙拉（模拟数据）',
    likes: 328,
    cal: 328,
    time: '15分钟',
    difficulty: '中等',
    author: '小明',
    desc: '超级食物藜麦搭配嫩滑鸡胸肉，淋上自制蒜香酱，清爽不腻，是减脂期的完美选择！适合想要健康饮食又不想亏待味蕾的情侣们 💪'
  }

  nutrition.value = [
    { val: '35g', label: '蛋白质' },
    { val: '12g', label: '碳水' },
    { val: '8g', label: '脂肪' },
    { val: '220', label: '卡路里' }
  ]

  ingredients.value = [
    { name: '鸡胸肉', amount: '150g' },
    { name: '藜麦', amount: '50g' },
    { name: '牛油果', amount: '半个' },
    { name: '圣女果', amount: '8颗' },
    { name: '橄榄油蒜香酱', amount: '2勺' }
  ]

  steps.value = [
    { text: '藜麦洗净，加水煮15分钟至软糯，沥干备用', img: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=200&h=200&fit=crop' },
    { text: '鸡胸肉用盐、黑胡椒、蒜粉腌制10分钟，平底锅煎至两面金黄', img: '' },
    { text: '圣女果对半切，牛油果切片，铺在藜麦上', img: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=200&h=200&fit=crop' },
    { text: '鸡胸肉切片铺上，淋上蒜香橄榄油酱，即可享用！', img: '' }
  ]
}

async function convertImageUrl(item) {
  if (!item.image || !item.image.startsWith('cloud://')) return
  try {
    const res = await wx.cloud.getTempFileURL({ fileList: [item.image] })
    if (res.fileList && res.fileList[0].tempFileURL) {
      item.image = res.fileList[0].tempFileURL
    }
  } catch (e) {
    console.warn('图片 URL 转换失败', e)
  }
}

async function checkFavoriteStatus(id) {
  try {
    // #ifdef MP-WEIXIN
    const db = wx.cloud.database()
    const openid = uni.getStorageSync('openid')
    
    const result = await db.collection('userFavorites')
      .where({
        userId: openid,
        recipeId: id
      })
      .get()
    
    liked.value = result.data.length > 0
    // #endif
  } catch (err) {
    console.error('检查收藏状态失败', err)
  }
}

function goBack() { uni.navigateBack() }

async function toggleLike() {
  try {
    // #ifdef MP-WEIXIN
    const res = await wx.cloud.callFunction({
      name: 'toggleFavorite',
      data: {
        recipeId: dish.value._id
      }
    })
    
    if (res.result && res.result.success) {
      liked.value = res.result.isFavorite
      
      // 更新点赞数
      if (liked.value) {
        dish.value.likes = (dish.value.likes || 0) + 1
      } else {
        dish.value.likes = Math.max(0, (dish.value.likes || 0) - 1)
      }
      
      uni.showToast({ 
        title: res.result.isFavorite ? '已收藏' : '已取消收藏', 
        icon: 'success' 
      })
    }
    // #endif
    
    // #ifndef MP-WEIXIN
    liked.value = !liked.value
    uni.showToast({ 
      title: liked.value ? '已收藏（模拟）' : '已取消收藏（模拟）', 
      icon: 'none' 
    })
    // #endif
  } catch (err) {
    console.error('操作收藏失败', err)
    uni.showToast({ title: '操作失败', icon: 'none' })
  }
}

function onShare() {
  // 触发微信分享（需配合 onShareAppMessage）
  // #ifdef MP-WEIXIN
  // 通过 button 的 open-type="share" 或使用 uni.share
  // 这里直接用当前菜谱信息生成分享
  uni.showActionSheet({
    itemList: ['分享给朋友', '生成海报'],
    success: (res) => {
      if (res.tapIndex === 0) {
        // 微信小程序内置分享
        uni.showToast({ title: '请点击右上角转发给朋友', icon: 'none' })
      }
      // 海报功能后续扩展
    }
  })
  // #endif
  // #ifndef MP-WEIXIN
  uni.showToast({ title: '请在小程序中使用', icon: 'none' })
  // #endif
}

function onMore() { 
  uni.showActionSheet({ 
    itemList: ['编辑', '删除'],
    success: async (res) => { 
      if (res.tapIndex === 0) {
        // 编辑 → 跳转 add 页面，传入 id
        uni.navigateTo({ url: '/pages/add/add?id=' + dish.value._id })
      } else       if (res.tapIndex === 1) {
        // 删除
        uni.showModal({
          title: '删除菜谱',
          content: '确定删除此菜谱吗？',
          success: async (mRes) => {
            if (!mRes.confirm) return
            try {
              const res = await wx.cloud.callFunction({
                name: 'deleteRecipe',
                data: {
                  recipeId: dish.value._id
                }
              })
              if (res.result && res.result.success) {
                uni.showToast({ title: '已删除', icon: 'success' })
                setTimeout(() => uni.navigateBack(), 1200)
              } else {
                uni.showToast({ title: res.result.message || '删除失败', icon: 'none' })
              }
            } catch (err) {
              console.error('删除失败', err)
              uni.showToast({ title: '删除失败', icon: 'none' })
            }
          }
        })
      }
    } 
  }) 
}

async function addToMenu() {
  // #ifdef MP-WEIXIN
  uni.showActionSheet({
    itemList: ['早餐', '午餐', '晚餐', '加餐'],
    success: async (res) => {
      const mealTypes = ['breakfast', 'lunch', 'dinner', 'snack']
      const mealNames = ['早餐', '午餐', '晚餐', '加餐']
      const mealType = mealTypes[res.tapIndex]
      
      try {
        const result = await wx.cloud.callFunction({
          name: 'addToMenu',
          data: {
            recipeId: dish.value._id,
            mealType: mealType
          }
        })
        
        if (result.result && result.result.success) {
          uni.showToast({ 
            title: `已加入${mealNames[res.tapIndex]}`, 
            icon: 'success' 
          })
        } else {
          uni.showToast({ 
            title: result.result.message || '操作失败', 
            icon: 'none' 
          })
        }
      } catch (err) {
        console.error('加入菜单失败', err)
        uni.showToast({ title: '操作失败', icon: 'none' })
      }
    }
  })
  // #endif
  
  // #ifndef MP-WEIXIN
  uni.showToast({ title: '请在小程序中使用', icon: 'none' })
  // #endif
}
</script>

<style lang="scss">
.page { background: #fff; min-height: 100vh; }
.status-bar { width: 100%; position: fixed; top: 0; left: 0; z-index: 50; }

.detail-header {
  position: fixed; top: 0; left: 0; right: 0;
  z-index: 60;
  padding: 0 40rpx;
  padding-top: calc(var(--status-bar-height) + 28rpx);
  padding-bottom: 28rpx;
  display: flex; justify-content: space-between; align-items: center;
  background: linear-gradient(to bottom, rgba(0,0,0,0.3) 0%, transparent 100%);
}
.back-btn {
  width: 72rpx; height: 72rpx;
  background: rgba(255,255,255,0.85);
  backdrop-filter: blur(20rpx);
  border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  box-shadow: 0 4rpx 16rpx rgba(0,0,0,0.1);
  .arrow { font-size: 40rpx; color: #1d1d1f; margin-top: -4rpx; }
}
.header-actions { display: flex; gap: 20rpx; }
.action-btn {
  width: 72rpx; height: 72rpx;
  background: rgba(255,255,255,0.85);
  backdrop-filter: blur(20rpx);
  border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  box-shadow: 0 4rpx 16rpx rgba(0,0,0,0.1);
  text { font-size: 30rpx; color: #1d1d1f; }
}

.detail-hero { width: 100%; height: 480rpx; }

.detail-body { padding-bottom: 20rpx; }

.detail-title-row {
  display: flex; justify-content: space-between; align-items: flex-start;
  padding: 24rpx 32rpx 12rpx;
}
.detail-name { font-size: 42rpx; font-weight: 800; color: #1d1d1f; flex: 1; display: block; }
.detail-like { display: flex; flex-direction: column; align-items: center; margin-left: 16rpx; flex-shrink: 0; }
.heart-btn { width: 64rpx; height: 64rpx; display: flex; align-items: center; justify-content: center; font-size: 32rpx; }
.heart-count { font-size: 20rpx; color: #86868b; }

.detail-meta {
  display: flex; gap: 12rpx; flex-wrap: wrap;
  padding: 0 32rpx; margin-bottom: 20rpx;
  .meta-item { font-size: 24rpx; color: #86868b; }
  .meta-sep { color: #c0c0c8; font-size: 20rpx; }
}

.detail-desc {
  font-size: 26rpx; color: #3d3d3f; line-height: 1.6;
  padding: 20rpx 24rpx;
  background: #f5f5f7; border-radius: 20rpx;
  margin: 0 32rpx 24rpx;
}

/* 区块标题 */
.section-title-row { padding: 0 32rpx; margin-bottom: 16rpx; }
.section-title { font-size: 30rpx; font-weight: 700; color: #1d1d1f; }

/* 营养 */
.nutrition-grid {
  display: grid; grid-template-columns: repeat(4, 1fr); gap: 16rpx;
  padding: 0 32rpx; margin-bottom: 24rpx;
}
.nutri-card {
  background: #f5f5f7; border-radius: 24rpx;
  padding: 18rpx 12rpx; text-align: center;
}
.nutri-val { font-size: 32rpx; font-weight: 700; color: #1d1d1f; display: block; }
.nutri-label { font-size: 18rpx; color: #86868b; margin-top: 4rpx; display: block; }

/* 食材 */
.ingredient-list {
  padding: 0 32rpx; display: flex; flex-direction: column; gap: 12rpx;
  margin-bottom: 24rpx;
}
.ingredient-item {
  display: flex; justify-content: space-between; align-items: center;
  padding: 14rpx 20rpx; background: #f5f5f7; border-radius: 16rpx;
  .ing-name { font-size: 24rpx; color: #1d1d1f; font-weight: 500; }
  .ing-amount { font-size: 24rpx; color: #86868b; }
}

/* 步骤 */
.steps {
  padding: 0 32rpx; display: flex; flex-direction: column; gap: 20rpx;
  margin-bottom: 24rpx;
}
.step-item {
  display: flex; gap: 16rpx; align-items: flex-start;
}
.step-num {
  width: 44rpx; height: 44rpx;
  background: #fff0f0; color: #ff6b6b;
  border-radius: 50%; font-size: 20rpx; font-weight: 700;
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0; margin-top: 2rpx;
}
.step-text {
  flex: 1; font-size: 24rpx; color: #3d3d3f; line-height: 1.5;
  background: #fafafa; padding: 14rpx 20rpx; border-radius: 20rpx;
  display: block;
}
.step-img {
  width: 100rpx; height: 100rpx; border-radius: 16rpx;
  flex-shrink: 0;
}

/* 底部操作 */
.bottom-bar {
  position: fixed; bottom: 0; left: 0; right: 0;
  height: 140rpx;
  background: rgba(255,255,255,0.95);
  backdrop-filter: blur(40rpx);
  border-top: 0.5rpx solid rgba(0,0,0,0.06);
  display: flex; align-items: center;
  padding: 0 32rpx calc(16rpx + env(safe-area-inset-bottom));
  gap: 16rpx; z-index: 100;
}
.share-btn {
  width: 80rpx; height: 80rpx;
  background: #f5f5f7; border-radius: 24rpx;
  display: flex; align-items: center; justify-content: center;
  text { font-size: 28rpx; color: #86868b; }
}
.order-btn {
  flex: 1; height: 80rpx;
  background: linear-gradient(135deg, #ff6b6b, #ff8e8e);
  color: #fff; border-radius: 24rpx;
  font-size: 28rpx; font-weight: 700;
  display: flex; align-items: center; justify-content: center;
  box-shadow: 0 6rpx 24rpx rgba(255,107,107,0.35);
}
</style>
