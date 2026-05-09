<template>
<view class="page">
  <view class="status-bar" :style="{ height: statusBarHeight + 'px' }"></view>

  <!-- 顶部栏 -->
  <view class="header">
    <view class="header-back tap-scale" @tap="goBack">
      <text class="arrow">‹</text>
    </view>
    <text class="header-title">{{ isEdit ? '编辑菜品' : '录入新菜品' }}</text>
    <text class="header-right tap-active" @tap="saveDraft">保存草稿</text>
  </view>

  <scroll-view class="form-body" scroll-y>
    <!-- 图片上传 -->
    <view class="photo-upload tap-active" @tap="onChooseImage">
      <template v-if="!previewUrl">
        <text class="upload-icon">📸</text>
        <text class="upload-text">点击上传菜品照片</text>
        <text class="upload-sub">支持 JPG/PNG，建议尺寸 800×600</text>
      </template>
      <template v-else>
        <image :src="previewUrl" class="photo-preview" mode="aspectFill"></image>
        <text class="upload-replace">点击重新上传</text>
      </template>
    </view>

    <!-- 菜名 -->
    <view class="form-group">
      <view class="form-label">
        <text>菜品名称</text>
        <text class="req"> *</text>
      </view>
      <input class="form-input" placeholder="例如：番茄炒蛋" v-model="form.name" />
    </view>

    <!-- 分类 -->
    <view class="form-group">
      <view class="form-label"><text>菜品分类</text><text class="req"> *</text></view>
      <view class="tag-row">
        <view
          class="tag-chip tap-scale"
          v-for="(cat, idx) in categories"
          :key="idx"
          :class="{ active: form.category === cat.value }"
          @tap="form.category = cat.value"
        ><text>{{ cat.icon }} {{ cat.label }}</text></view>
      </view>
    </view>

    <!-- 简介 -->
    <view class="form-group">
      <view class="form-label"><text>简介描述</text></view>
      <textarea
        class="form-input textarea"
        placeholder="简单介绍一下这道菜的特点、口味..."
        v-model="form.desc"
        maxlength="200"
      />
    </view>

    <!-- 食材清单 -->
    <view class="form-group">
      <view class="form-label"><text>食材清单</text><text class="req"> *</text></view>
      <view class="list-section">
        <view class="list-item" v-for="(ing, idx) in form.ingredients" :key="idx">
          <text class="list-num">{{ idx + 1 }}</text>
          <input class="list-input" placeholder="例如：鸡蛋 3个" v-model="form.ingredients[idx]" />
          <view class="list-del tap-scale" @tap="removeIngredient(idx)">✕</view>
        </view>
        <view class="list-add tap-active" @tap="addIngredient">
          <text class="list-add-icon">+</text>
          <text>添加食材</text>
        </view>
      </view>
    </view>

    <!-- 烹饪步骤 -->
    <view class="form-group">
      <view class="form-label"><text>烹饪步骤</text><text class="req"> *</text></view>
      <view class="list-section">
        <view class="list-item step-item" v-for="(step, idx) in form.steps" :key="idx">
          <text class="list-num">{{ idx + 1 }}</text>
          <textarea
            class="list-textarea"
            placeholder="描述第{{idx+1}}步操作..."
            v-model="form.steps[idx]"
            maxlength="200"
          />
          <view class="list-del tap-scale" @tap="removeStep(idx)">✕</view>
        </view>
        <view class="list-add tap-active" @tap="addStep">
          <text class="list-add-icon">+</text>
          <text>添加步骤</text>
        </view>
      </view>
    </view>

    <!-- 难度 -->
    <view class="form-group">
      <view class="form-label"><text>难度等级</text></view>
      <view class="difficulty-row">
        <view
          class="diff-btn tap-scale"
          v-for="(d, idx) in difficultyOptions"
          :key="idx"
          :class="{ active: form.difficulty === d.value }"
          @tap="form.difficulty = d.value"
        ><text>{{ d.label }}</text></view>
      </view>
    </view>

    <!-- 时间和卡路里 -->
    <view class="num-row">
      <view class="num-group">
        <view class="form-label"><text>烹饪时间（分钟）</text></view>
        <view class="num-input-wrap">
          <view class="num-btn tap-scale" @tap="changeNum('time', -1)"><text>−</text></view>
          <input class="num-val" type="number" v-model="form.time" />
          <view class="num-btn tap-scale" @tap="changeNum('time', 1)"><text>+</text></view>
        </view>
      </view>
      <view class="num-group">
        <view class="form-label"><text>卡路里（kcal）</text></view>
        <view class="num-input-wrap">
          <view class="num-btn tap-scale" @tap="changeNum('cal', -10)"><text>−</text></view>
          <input class="num-val" type="number" v-model="form.cal" />
          <view class="num-btn tap-scale" @tap="changeNum('cal', 10)"><text>+</text></view>
        </view>
      </view>
    </view>

    <view style="height: 280rpx;"></view>
  </scroll-view>

  <!-- 保存按钮 -->
  <view class="save-bar safe-bottom">
    <view class="save-btn tap-active" @tap="onSave">
      <text>💾 保存并发布</text>
    </view>
  </view>
</view>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { onLoad } from '@dcloudio/uni-app'

const statusBarHeight = ref(44)
const editId = ref('')   // 编辑模式下的菜谱 ID
const isEdit = ref(false)

const form = ref({
  name: '',
  category: '家常菜',
  desc: '',
  ingredients: [''],
  steps: [''],
  difficulty: '简单',
  time: 15,
  cal: 280,
  tempImagePath: '',     // 本地临时路径
  imageFileId: ''        // 云存储 fileID
})

const previewUrl = ref('')   // 图片预览地址（临时路径或云ID）

const categories = ref([
  { icon: '🥗', label: '家常菜', value: '家常菜' },
  { icon: '🍚', label: '主食', value: '主食' },
  { icon: '🥩', label: '荤菜', value: '荤菜' },
  { icon: '🥬', label: '素菜', value: '素菜' },
  { icon: '🍲', label: '汤品', value: '汤品' },
  { icon: '🍰', label: '甜点', value: '甜点' }
])

const difficultyOptions = ref([
  { label: '⭐ 简单', value: '简单' },
  { label: '⭐⭐ 中等', value: '中等' },
  { label: '⭐⭐⭐ 困难', value: '困难' }
])

onLoad((options) => {
  if (options.id) {
    editId.value = options.id
    isEdit.value = true
  }
})

onMounted(() => {
  const sysInfo = uni.getSystemInfoSync()
  statusBarHeight.value = sysInfo.statusBarHeight || 44
  if (isEdit.value) {
    loadRecipeForEdit(editId.value)
  } else {
    loadDraft()
  }
})

/* ===== 编辑模式：加载已有菜谱 ===== */
async function loadRecipeForEdit(id) {
  uni.showLoading({ title: '加载中...', mask: true })
  try {
    // #ifdef MP-WEIXIN
    const db = wx.cloud.database()
    const result = await db.collection('recipes').doc(id).get()
    if (result.data) {
      const data = result.data
      // 处理食材：对象数组 → 字符串数组
      const ingredients = (data.ingredients || []).map(item => {
        if (typeof item === 'object') {
          return item.amount ? `${item.name} ${item.amount}` : item.name
        }
        return String(item)
      })
      // 处理步骤：对象数组 → 字符串数组
      const steps = (data.steps || []).map(item => {
        if (typeof item === 'object') return item.text || ''
        return String(item)
      })

      form.value = {
        name: data.name || '',
        category: data.category || '家常菜',
        desc: data.desc || '',
        ingredients: ingredients.length > 0 ? ingredients : [''],
        steps: steps.length > 0 ? steps : [''],
        difficulty: data.difficulty || '简单',
        time: data.time || 0,
        cal: data.cal || 0,
        tempImagePath: '',
        imageFileId: data.img || ''
      }
      // 图片 URL 转换
      if (form.value.imageFileId && form.value.imageFileId.startsWith('cloud://')) {
        try {
          const urlRes = await wx.cloud.getTempFileURL({ fileList: [form.value.imageFileId] })
          if (urlRes.fileList && urlRes.fileList[0].tempFileURL) {
            previewUrl.value = urlRes.fileList[0].tempFileURL
          }
        } catch (e) {
          previewUrl.value = form.value.imageFileId
        }
      } else {
        previewUrl.value = form.value.imageFileId
      }
    }
    // #endif
  } catch (err) {
    console.error('加载菜谱失败', err)
    uni.showToast({ title: '加载失败', icon: 'none' })
  } finally {
    uni.hideLoading()
  }
}

/* ===== 草稿 ===== */
function loadDraft() {
  const draft = uni.getStorageSync('recipeDraft')
  if (draft) {
    form.value = { ...form.value, ...draft }
    previewUrl.value = draft.imageFileId || ''
  }
}

function saveDraft() {
  const data = { ...form.value }
  delete data.tempImagePath
  uni.setStorageSync('recipeDraft', data)
  uni.showToast({ title: '草稿已保存', icon: 'success' })
}

function clearDraft() {
  uni.removeStorageSync('recipeDraft')
}

/* ===== 图片上传 ===== */
function onChooseImage() {
  uni.chooseImage({
    count: 1,
    sizeType: ['compressed'],
    sourceType: ['album', 'camera'],
    success: async (res) => {
      const tempPath = res.tempFilePaths[0]
      form.value.tempImagePath = tempPath
      previewUrl.value = tempPath
      // 立即上传到云存储
      await uploadImage(tempPath)
    }
  })
}

async function uploadImage(tempPath) {
  // #ifdef MP-WEIXIN
  uni.showLoading({ title: '上传图片...', mask: true })
  try {
    const res = await wx.cloud.uploadFile({
      cloudPath: `recipes/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.jpg`,
      filePath: tempPath
    })
    form.value.imageFileId = res.fileID
    previewUrl.value = res.fileID
    uni.hideLoading()
    uni.showToast({ title: '图片上传成功', icon: 'success' })
  } catch (err) {
    uni.hideLoading()
    console.error('图片上传失败', err)
    uni.showToast({ title: '图片上传失败，可稍后重试', icon: 'none' })
  }
  // #endif
}

/* ===== 食材 / 步骤操作 ===== */
function addIngredient() {
  form.value.ingredients.push('')
}
function removeIngredient(idx) {
  form.value.ingredients.splice(idx, 1)
  if (form.value.ingredients.length === 0) form.value.ingredients = ['']
}
function addStep() {
  form.value.steps.push('')
}
function removeStep(idx) {
  form.value.steps.splice(idx, 1)
  if (form.value.steps.length === 0) form.value.steps = ['']
}

/* ===== 数字增减 ===== */
function changeNum(field, delta) {
  const v = parseInt(form.value[field]) || 0
  form.value[field] = Math.max(0, v + delta)
}

/* ===== 提交保存 ===== */
async function onSave() {
  // 校验
  if (!form.value.name.trim()) {
    uni.showToast({ title: '请输入菜品名称', icon: 'none' })
    return
  }
  const validIngredients = form.value.ingredients.filter(i => i.trim())
  if (validIngredients.length === 0) {
    uni.showToast({ title: '请至少添加一种食材', icon: 'none' })
    return
  }
  const validSteps = form.value.steps.filter(s => s.trim())
  if (validSteps.length === 0) {
    uni.showToast({ title: '请至少添加一个步骤', icon: 'none' })
    return
  }

  uni.showLoading({ title: '保存中...', mask: true })

  try {
    // #ifdef MP-WEIXIN
    const commonData = {
      name: form.value.name.trim(),
      category: form.value.category,
      desc: form.value.desc.trim(),
      ingredients: validIngredients,
      steps: validSteps,
      cal: parseInt(form.value.cal) || 0,
      protein: 0,
      fat: 0,
      carbs: 0,
      time: parseInt(form.value.time) || 0,
      difficulty: form.value.difficulty,
      image: form.value.imageFileId || ''
    }

    let res
    if (isEdit.value) {
      // 编辑模式
      res = await wx.cloud.callFunction({
        name: 'updateRecipe',
        data: { _id: editId.value, ...commonData, img: commonData.image }
      })
    } else {
      // 新增模式
      res = await wx.cloud.callFunction({
        name: 'addRecipe',
        data: commonData
      })
    }
    // #endif

    uni.hideLoading()

    if (res && res.result && res.result.success) {
      clearDraft()
      uni.showToast({ title: isEdit.value ? '已更新 🎉' : '保存成功 🎉', icon: 'none', duration: 2000 })
      setTimeout(() => uni.navigateBack(), 1500)
    } else {
      uni.showToast({ title: (res && res.result && res.result.message) || '保存失败', icon: 'none' })
    }
  } catch (err) {
    uni.hideLoading()
    console.error('保存失败', err)
    saveDraft()
    uni.showToast({ title: '保存失败，已存草稿', icon: 'none', duration: 2500 })
  }
}

/* ===== 返回 ===== */
function goBack() {
  const hasContent = form.value.name || form.value.ingredients.some(i => i) || form.value.steps.some(s => s)
  if (hasContent) {
    uni.showModal({
      title: '是否保存草稿？',
      content: '返回后未保存的内容将丢失',
      success: (res) => {
        if (res.confirm) saveDraft()
        uni.navigateBack()
      }
    })
  } else {
    uni.navigateBack()
  }
}
</script>

<style lang="scss">
/* 全局 box-sizing 修复：width + padding 不会溢出 */
page { background: #fff; }

.page {
  background: #fff; min-height: 100vh;
  overflow: hidden;
}
.status-bar { width: 100%; }

.header {
  display: flex; align-items: center; justify-content: space-between;
  padding: 20rpx 32rpx;
  border-bottom: 0.5rpx solid rgba(0,0,0,0.06);
  margin-top: var(--status-bar-height);
  box-sizing: border-box;
}
.header-back {
  width: 64rpx; height: 64rpx; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  background: #f5f5f7;
  .arrow { font-size: 40rpx; color: #1d1d1f; margin-top: -6rpx; }
}
.header-title { font-size: 32rpx; font-weight: 700; color: #1d1d1f; }
.header-right { font-size: 26rpx; color: #ff6b6b; font-weight: 600; white-space: nowrap; }

.form-body {
  height: calc(100vh - 180rpx);
  padding: 0 32rpx 0 32rpx;
  box-sizing: border-box;
}

/* 图片上传 */
.photo-upload {
  width: 100%; min-height: 360rpx;
  box-sizing: border-box;
  border: 4rpx dashed #e0e0e0;
  border-radius: 40rpx;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 16rpx; margin-bottom: 36rpx; margin-top: 28rpx;
  background: #fafafa; transition: all 0.2s;
  &:active { border-color: #ff6b6b; background: #fff5f5; }
}
.upload-icon { font-size: 80rpx; }
.upload-text { font-size: 28rpx; color: #86868b; }
.upload-sub { font-size: 24rpx; color: #c0c0c8; }
.upload-replace { font-size: 24rpx; color: #ff6b6b; margin-top: 8rpx; }
.photo-preview {
  width: 100%; height: 360rpx;
  box-sizing: border-box;
  border-radius: 36rpx;
}

/* 表单项 */
.form-group { margin-bottom: 36rpx; }
.form-label {
  font-size: 26rpx; font-weight: 600; color: #1d1d1f;
  margin-bottom: 16rpx; display: flex; align-items: center;
  .req { color: #ff6b6b; }
}
.form-input {
  width: 100%; height: 92rpx;
  box-sizing: border-box;
  border: 3rpx solid #e8e8ed;
  border-radius: 24rpx;
  padding: 0 28rpx; font-size: 28rpx; color: #1d1d1f;
  background: #fafafa; transition: border-color 0.2s;
}
.textarea { height: 160rpx; padding: 24rpx 28rpx; line-height: 1.6; }

/* 标签选择 */
.tag-row { display: flex; gap: 16rpx; flex-wrap: wrap; }
.tag-chip {
  height: 64rpx; padding: 0 28rpx;
  box-sizing: border-box;
  border-radius: 32rpx; font-size: 26rpx;
  border: 3rpx solid #e8e8ed;
  background: #fafafa; color: #86868b;
  display: flex; align-items: center; gap: 8rpx;
  transition: all 0.2s; font-weight: 500;
  &.active { border-color: #ff6b6b; background: #fff0f0; color: #ff6b6b; font-weight: 600; }
}

/* 难度 */
.difficulty-row { display: flex; gap: 16rpx; }
.diff-btn {
  flex: 1; height: 72rpx;
  box-sizing: border-box;
  border-radius: 20rpx; font-size: 24rpx;
  border: 3rpx solid #e8e8ed;
  background: #fafafa; color: #86868b;
  display: flex; align-items: center; justify-content: center;
  transition: all 0.2s; font-weight: 500;
  &.active { border-color: #ff6b6b; background: #fff0f0; color: #ff6b6b; font-weight: 600; }
}

/* 食材 / 步骤列表 */
.list-section { display: flex; flex-direction: column; gap: 20rpx; }
.list-item {
  display: flex; align-items: center; gap: 16rpx;
  min-height: 80rpx;
  .list-num {
    width: 44rpx; height: 44rpx; border-radius: 50%;
    background: #ff6b6b; color: #fff;
    font-size: 22rpx; font-weight: 700;
    display: flex; align-items: center; justify-content: center;
    flex-shrink: 0;
  }
  .list-input {
    flex: 1; height: 80rpx; min-width: 0;
    box-sizing: border-box;
    border: 3rpx solid #e8e8ed; border-radius: 20rpx;
    padding: 0 24rpx; font-size: 26rpx; color: #1d1d1f;
    background: #fafafa;
  }
  .list-textarea {
    flex: 1; min-height: 100rpx; min-width: 0;
    box-sizing: border-box;
    border: 3rpx solid #e8e8ed; border-radius: 20rpx;
    padding: 20rpx 24rpx; font-size: 26rpx; color: #1d1d1f;
    background: #fafafa; line-height: 1.5;
  }
  .list-del {
    width: 44rpx; height: 44rpx; border-radius: 50%;
    background: #f5f5f7; color: #c0c0c8;
    display: flex; align-items: center; justify-content: center;
    font-size: 24rpx; flex-shrink: 0;
  }
}
.step-item { align-items: flex-start; }
.step-item .list-num { margin-top: 20rpx; }

.list-add {
  display: flex; align-items: center; justify-content: center; gap: 12rpx;
  height: 72rpx; border: 3rpx dashed #d0d0d5; border-radius: 20rpx;
  color: #86868b; font-size: 26rpx;
  transition: all 0.2s;
  &:active { border-color: #ff6b6b; color: #ff6b6b; }
  .list-add-icon { font-size: 32rpx; font-weight: 700; }
}

/* 数字输入 */
.num-row { display: flex; gap: 24rpx; }
.num-group { flex: 1; min-width: 0; }
.num-input-wrap {
  display: flex; align-items: center;
  border: 3rpx solid #e8e8ed; border-radius: 24rpx;
  overflow: hidden; background: #fafafa;
}
.num-btn {
  width: 80rpx; height: 92rpx; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
  font-size: 36rpx; color: #86868b; background: transparent;
  transition: background 0.2s;
  &:active { background: #f0f0f5; color: #1d1d1f; }
}
.num-val {
  flex: 1; min-width: 0;
  text-align: center; font-size: 30rpx; font-weight: 600;
  color: #1d1d1f; border: none; background: transparent;
}

/* 保存按钮 */
.save-bar {
  position: fixed; bottom: 0; left: 0; right: 0;
  padding: 20rpx 32rpx calc(20rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
  background: rgba(255,255,255,0.95); backdrop-filter: blur(40rpx);
  border-top: 0.5rpx solid rgba(0,0,0,0.06);
  z-index: 100;
}
.save-btn {
  width: 100%; height: 96rpx;
  box-sizing: border-box;
  background: linear-gradient(135deg, #ff6b6b, #ff8e8e);
  color: #fff; border-radius: 28rpx;
  font-size: 30rpx; font-weight: 700;
  display: flex; align-items: center; justify-content: center;
  box-shadow: 0 8rpx 32rpx rgba(255,107,107,0.3);
}
</style>
