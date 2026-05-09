<template>
	<view class="page">
		<!-- 状态栏占位 -->
		<view class="status-bar" :style="{ height: statusBarHeight + 'px' }"></view>

		<!-- 顶部导航 -->
		<view class="top-nav safe-top">
			<view class="greeting">
				<text class="greeting-text">{{ greetingText }}，{{ userName }}</text>
				<text class="greeting-emoji">🥄</text>
			</view>
			<view class="nav-actions">
				<view class="icon-btn tap-scale" @tap="goSearch">
					<text class="iconfont">🔍</text>
				</view>
			</view>
		</view>

		<!-- 用户信息区域（已登录） -->
		<view v-if="isLoggedIn" class="user-section">
			<view class="user-avatar-wrap">
				<image v-if="userAvatar" :src="userAvatar" class="user-avatar" mode="aspectFill" />
				<view v-else class="user-avatar-placeholder">🍳</view>
			</view>
			<view class="user-info">
				<text class="user-name">{{ displayName }}</text>
				<text class="user-sub">已收藏 {{ favCount }} 道菜谱</text>
			</view>
			<view class="today-cal">
				<text class="cal-label">今日热量</text>
				<text class="cal-val">{{ todayCal }} <text class="cal-unit">kcal</text></text>
			</view>
		</view>

		<!-- 今日菜单（已登录） -->
		<template v-if="isLoggedIn">
			<view class="section-header">
				<text class="section-title">今日菜单</text>
				<text class="section-more" @tap="goWeekPlan">管理 →</text>
			</view>
			<view class="today-meals">
				<view v-if="todayDishes.length === 0" class="empty-meals">
					<text class="empty-icon">🍽️</text>
					<text class="empty-text">还没安排今天的菜</text>
					<text class="empty-hint">去菜谱库逛逛，加入今日菜单吧</text>
				</view>
				<scroll-view v-else class="meal-scroll" scroll-x>
					<view class="meal-chip tap-active" v-for="(dish, idx) in todayDishes" :key="idx"
						@tap="goDetail(dish)">
						<image v-if="dish.img" class="meal-chip-img" :src="dish.img" mode="aspectFill" />
						<view v-else class="meal-chip-img meal-chip-placeholder">🍽️</view>
						<text class="meal-chip-name">{{ dish.name }}</text>
					</view>
				</scroll-view>
			</view>

			<!-- 为你推荐（已登录） -->
			<view class="section-header">
				<text class="section-title">为你推荐</text>
				<text class="section-more" @tap="goRecipes">查看全部 →</text>
			</view>
			<scroll-view class="recipe-scroll" scroll-x>
				<view class="recipe-card tap-active" v-for="(item, idx) in recommendList" :key="idx"
					@tap="goDetail(item)">
					<image v-if="item.img" class="recipe-img" :src="item.img" mode="aspectFill"></image>
					<view v-else class="recipe-img recipe-img-placeholder">🍳</view>
					<view class="recipe-info">
						<text class="recipe-name">{{ item.name }}</text>
						<view class="recipe-tags">
							<text class="recipe-tag tag-cal">{{ item.cal || 0 }} kcal</text>
							<text class="recipe-tag tag-time">{{ item.time || '' }}</text>
						</view>
						<view class="recipe-bottom">
							<text class="recipe-author">{{ item.author || '匿名' }}</text>
							<text class="recipe-like">❤️ {{ item.likes || 0 }}</text>
						</view>
					</view>
				</view>
				<view v-if="recommendList.length === 0" class="empty-recommend">
					<text>暂无推荐，去添加一些菜谱吧</text>
				</view>
			</scroll-view>
		</template>

		<!-- 未登录引导 -->
		<view v-else class="login-guide">
			<view class="guide-card">
				<text class="guide-emoji">🍽️</text>
				<text class="guide-title">好好吃饭</text>
				<text class="guide-desc">记录每一顿美好，和 TA 一起管理菜单</text>
				<view class="guide-btn tap-active" @tap="goLogin">
					<text>登录开始使用</text>
				</view>
				<view class="guide-features">
					<view class="guide-feature">
						<text class="feature-icon">📋</text>
						<text class="feature-text">管理每日菜单</text>
					</view>
					<view class="guide-feature">
						<text class="feature-icon">💕</text>
						<text class="feature-text">情侣专属空间</text>
					</view>
					<view class="guide-feature">
						<text class="feature-icon">📸</text>
						<text class="feature-text">记录美食菜谱</text>
					</view>
				</view>
			</view>
		</view>

		<!-- 快捷入口 -->
		<view class="section-header">
			<text class="section-title">快捷功能</text>
		</view>
		<view class="quick-actions">
			<view class="quick-item tap-scale" v-for="(item, idx) in quickActions" :key="idx" @tap="onQuickTap(item)">
				<view class="quick-icon" :class="item.colorClass">
					<text>{{ item.icon }}</text>
				</view>
				<text class="quick-label">{{ item.label }}</text>
			</view>
		</view>

		<!-- 底部导航栏由 pages.json tabBar 自动生成 -->
	</view>
</template>

<script setup>
	import {
		ref,
		computed,
		onMounted
	} from 'vue'
	import {
		onShow
	} from '@dcloudio/uni-app'

	const statusBarHeight = ref(44)
	const isLoggedIn = ref(false)
	const favCount = ref(0)
	const todayCal = ref(0)
	const todayDishes = ref([])
	const recommendList = ref([])
	const userAvatar = ref('')
	const userName = ref('吃货')

	const quickActions = ref([{
			icon: '📝',
			label: '录入菜品',
			colorClass: 'red',
			page: 'add'
		},
		{
			icon: '🍳',
			label: '菜谱库',
			colorClass: 'blue',
			page: 'recipes'
		},
		{
			icon: '📅',
			label: '周计划',
			colorClass: 'orange',
			page: 'weekplan'
		},
		{
			icon: '💕',
			label: '专属空间',
			colorClass: 'green',
			page: 'space'
		}
	])

	const displayName = computed(() => {
		const info = uni.getStorageSync('userInfo')
		return info && info.nickName ? info.nickName : '吃货新手'
	})

	const greetingText = computed(() => {
		const h = new Date().getHours()
		if (h < 6) return '夜深了'
		if (h < 11) return '早上好'
		if (h < 14) return '中午好'
		if (h < 18) return '下午好'
		return '晚上好'
	})

	onMounted(() => {
		const sysInfo = uni.getSystemInfoSync()
		statusBarHeight.value = sysInfo.statusBarHeight || 44
		checkLoginAndLoad()
	})

	// 每次页面显示时刷新（从详情页返回等）
	onShow(() => {
		checkLoginAndLoad()
	})

	function checkLoginAndLoad() {
		const isLogin = uni.getStorageSync('isLogin')
		const userInfo = uni.getStorageSync('userInfo')
		isLoggedIn.value = !!(isLogin && userInfo && userInfo.nickName)
		if (isLoggedIn.value) {
			loadUserInfo()
			loadTodayMenu()
			loadRecommend()
		} else {
			// 未登录清空数据
			todayDishes.value = []
			recommendList.value = []
			favCount.value = 0
			todayCal.value = 0
		}
	}

	function loadUserInfo() {
		const info = uni.getStorageSync('userInfo') || {}
		userAvatar.value = info.avatarUrl || ''
		userName.value = info.nickName || '吃货'
	}

	function goLogin() {
		uni.switchTab({
			url: '/pages/profile/profile'
		})
	}

	// ========== 加载今日菜单 ==========
	async function loadTodayMenu() {
		try {
			// #ifdef MP-WEIXIN
			const res = await wx.cloud.callFunction({
				name: 'getTodayMenu',
				data: {}
			})
			if (res.result && res.result.success && res.result.data) {
				const data = res.result.data
				todayCal.value = data.totalCal || 0
				const meals = data.meals || {}
				const allDishes = []
				for (const type of ['breakfast', 'lunch', 'dinner', 'snack']) {
					const items = meals[type] || []
					allDishes.push(...items)
				}
				todayDishes.value = allDishes
				// 图片 URL 转换
				await convertImageUrls(todayDishes.value)
			}
			// #endif
			// #ifndef MP-WEIXIN
			todayDishes.value = []
			// #endif
		} catch (err) {
			console.warn('加载今日菜单失败', err)
		}
	}

	// ========== 加载推荐菜谱 ==========
	async function loadRecommend() {
		try {
			// #ifdef MP-WEIXIN
			const db = wx.cloud.database()
			const result = await db.collection('recipes')
				.orderBy('likes', 'desc')
				.limit(10)
				.get()
			recommendList.value = result.data.map(item => ({
				_id: item._id,
				img: item.img || '',
				name: item.name,
				cal: item.cal || 0,
				time: item.time || '',
				author: item.author || '匿名',
				likes: item.likes || 0
			}))
			await convertImageUrls(recommendList.value)

			// 同时获取收藏数
			const openid = uni.getStorageSync('openid')
			if (openid) {
				const favResult = await db.collection('userFavorites')
					.where({
						userId: openid
					})
					.count()
				favCount.value = favResult.total || 0
			}
			// #endif
			// #ifndef MP-WEIXIN
			recommendList.value = []
			// #endif
		} catch (err) {
			console.warn('加载推荐失败', err)
		}
	}

	// ========== 图片 URL 转换 ==========
	async function convertImageUrls(items) {
		if (!items || items.length === 0) return
		const fileIds = items.filter(item => item.img && item.img.startsWith('cloud://')).map(item => item.img)
		if (fileIds.length === 0) return
		try {
			const res = await wx.cloud.getTempFileURL({
				fileList: fileIds
			})
			if (res.fileList) {
				const urlMap = {}
				res.fileList.forEach(f => {
					if (f.fileID && f.tempFileURL) urlMap[f.fileID] = f.tempFileURL
				})
				items.forEach(item => {
					if (item.img && urlMap[item.img]) item.img = urlMap[item.img]
				})
			}
		} catch (e) {
			/* ignore */ }
	}

	function goDetail(item) {
		const id = item._id || item.id
		if (id) uni.navigateTo({
			url: '/pages/detail/detail?id=' + id
		})
	}

	function goRecipes() {
		uni.switchTab({
			url: '/pages/recipes/recipes'
		})
	}

	function goWeekPlan() {
		uni.navigateTo({
			url: '/pages/weekplan/weekplan'
		})
	}

	function onQuickTap(item) {
		if (item.page === 'add') {
			uni.navigateTo({
				url: '/pages/add/add'
			})
		} else if (item.page === 'weekplan') {
			uni.navigateTo({
				url: '/pages/weekplan/weekplan'
			})
		} else if (item.page === 'space') {
			uni.navigateTo({
				url: '/pages/space/space'
			})
		} else {
			uni.switchTab({
				url: '/pages/' + item.page + '/' + item.page
			})
		}
	}

	function goSearch() {
		uni.showToast({
			title: '搜索功能开发中',
			icon: 'none'
		})
	}
</script>

<style lang="scss">
	.page {
		background: #f5f5f7;
		min-height: 100vh;
		padding-bottom: 120rpx;
	}

	.status-bar {
		width: 100%;
	}

	.top-nav {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 16rpx 40rpx 24rpx;
	}

	.greeting-text {
		font-size: 40rpx;
		font-weight: 700;
		color: #1d1d1f;
	}

	.greeting-emoji {
		font-size: 26rpx;
		margin-left: 12rpx;
	}

	.nav-actions {
		display: flex;
		gap: 28rpx;
		align-items: center;
	}

	.icon-btn {
		width: 72rpx;
		height: 72rpx;
		background: #f5f5f7;
		border-radius: 50%;
		display: flex;
		align-items: center;
		justify-content: center;

		.iconfont {
			font-size: 32rpx;
		}
	}

	/* 用户信息区 */
	.user-section {
		display: flex;
		align-items: center;
		gap: 24rpx;
		padding: 0 40rpx 32rpx;
	}

	.user-avatar-wrap {
		flex-shrink: 0;
	}

	.user-avatar {
		width: 88rpx;
		height: 88rpx;
		border-radius: 50%;
		border: 4rpx solid #fff;
		box-shadow: 0 4rpx 16rpx rgba(255, 107, 107, 0.2);
	}

	.user-avatar-placeholder {
		width: 88rpx;
		height: 88rpx;
		border-radius: 50%;
		background: linear-gradient(135deg, #ff6b6b, #ff8e8e);
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 40rpx;
	}

	.user-info {
		flex: 1;
	}

	.user-name {
		font-size: 30rpx;
		font-weight: 600;
		color: #1d1d1f;
		display: block;
	}

	.user-sub {
		font-size: 24rpx;
		color: #86868b;
		margin-top: 4rpx;
		display: block;
	}

	.today-cal {
		background: linear-gradient(135deg, #fff7f0, #fff);
		border: 1rpx solid #ffe0c8;
		border-radius: 28rpx;
		padding: 16rpx 24rpx;
		text-align: center;
	}

	.cal-label {
		font-size: 18rpx;
		color: #ff9500;
		font-weight: 600;
		letter-spacing: 2rpx;
		display: block;
	}

	.cal-val {
		font-size: 28rpx;
		color: #1d1d1f;
		font-weight: 700;
		display: block;
		margin-top: 4rpx;
	}

	.cal-unit {
		font-size: 18rpx;
		color: #86868b;
		font-weight: 400;
	}

	/* 今日菜单 */
	.today-meals {
		margin-bottom: 32rpx;
	}

	.meal-scroll {
		padding: 0 40rpx;
		white-space: nowrap;
	}

	.meal-chip {
		display: inline-flex;
		flex-direction: column;
		align-items: center;
		width: 180rpx;
		margin-right: 20rpx;
		vertical-align: top;
	}

	.meal-chip-img {
		width: 180rpx;
		height: 180rpx;
		border-radius: 28rpx;
		background: #f0f0f5;
	}

	.meal-chip-placeholder {
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 48rpx;
		color: #c0c0c8;
	}

	.meal-chip-name {
		font-size: 22rpx;
		color: #1d1d1f;
		font-weight: 500;
		margin-top: 10rpx;
		display: block;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		max-width: 180rpx;
	}

	.empty-meals {
		margin: 0 40rpx;
		background: #fff;
		border-radius: 28rpx;
		padding: 48rpx 0;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.empty-icon {
		font-size: 64rpx;
		margin-bottom: 16rpx;
	}

	.empty-text {
		font-size: 28rpx;
		color: #86868b;
	}

	.empty-hint {
		font-size: 22rpx;
		color: #c0c0c8;
		margin-top: 8rpx;
	}

	/* 通用区块 */
	.section-header {
		padding: 0 40rpx;
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 24rpx;
	}

	.section-title {
		font-size: 36rpx;
		font-weight: 700;
		color: #1d1d1f;
	}

	.section-more {
		font-size: 26rpx;
		color: #007aff;
	}

	/* 推荐横滑 */
	.recipe-scroll {
		padding: 0 40rpx;
		white-space: nowrap;
		margin-bottom: 40rpx;
	}

	.recipe-card {
		display: inline-block;
		width: 300rpx;
		background: #fff;
		border-radius: 36rpx;
		overflow: hidden;
		margin-right: 28rpx;
		box-shadow: 0 4rpx 24rpx rgba(0, 0, 0, 0.06);
		vertical-align: top;
	}

	.recipe-img {
		width: 300rpx;
		height: 300rpx;
		background: #f0f0f5;
	}

	.recipe-img-placeholder {
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 64rpx;
		color: #c0c0c8;
	}

	.recipe-info {
		padding: 24rpx 28rpx;
	}

	.recipe-name {
		font-size: 26rpx;
		font-weight: 600;
		color: #1d1d1f;
		display: block;
	}

	.recipe-tags {
		display: flex;
		gap: 10rpx;
		margin-top: 10rpx;
		flex-wrap: wrap;
	}

	.recipe-tag {
		font-size: 20rpx;
		padding: 4rpx 14rpx;
		border-radius: 20rpx;
		font-weight: 500;

		&.tag-cal {
			background: #fff0f0;
			color: #ff6b6b;
		}

		&.tag-time {
			background: #f0f5ff;
			color: #4a90e2;
		}
	}

	.recipe-bottom {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-top: 16rpx;
	}

	.recipe-author {
		font-size: 22rpx;
		color: #86868b;
	}

	.recipe-like {
		font-size: 22rpx;
		color: #86868b;
	}

	.empty-recommend {
		padding: 0 40rpx 40rpx;
		font-size: 26rpx;
		color: #c0c0c8;
		text-align: center;
	}

	/* 未登录引导 */
	.login-guide {
		padding: 40rpx 40rpx 0;
	}

	.guide-card {
		background: linear-gradient(135deg, #fff7f5, #fff);
		border: 1rpx solid #ffe0d6;
		border-radius: 40rpx;
		padding: 64rpx 40rpx;
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
	}

	.guide-emoji {
		font-size: 96rpx;
		margin-bottom: 24rpx;
	}

	.guide-title {
		font-size: 44rpx;
		font-weight: 800;
		color: #1d1d1f;
		margin-bottom: 12rpx;
	}

	.guide-desc {
		font-size: 26rpx;
		color: #86868b;
		margin-bottom: 40rpx;
		line-height: 1.6;
	}

	.guide-btn {
		width: 100%;
		height: 96rpx;
		background: linear-gradient(135deg, #ff6b6b, #ff8e8e);
		color: #fff;
		border-radius: 28rpx;
		font-size: 30rpx;
		font-weight: 700;
		display: flex;
		align-items: center;
		justify-content: center;
		box-shadow: 0 8rpx 32rpx rgba(255, 107, 107, 0.3);
		margin-bottom: 48rpx;
	}

	.guide-features {
		display: flex;
		gap: 32rpx;
		width: 100%;
	}

	.guide-feature {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 12rpx;
	}

	.feature-icon {
		font-size: 48rpx;
	}

	.feature-text {
		font-size: 22rpx;
		color: #86868b;
		font-weight: 500;
	}

	/* 快捷入口 */
	.quick-actions {
		padding: 0 40rpx;
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 24rpx;
		margin-bottom: 40rpx;
	}

	.quick-item {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 16rpx;
	}

	.quick-icon {
		width: 108rpx;
		height: 108rpx;
		border-radius: 32rpx;
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 48rpx;

		&.red {
			background: #fff0f0;
		}

		&.blue {
			background: #f0f5ff;
		}

		&.orange {
			background: #fff8f0;
		}

		&.green {
			background: #f0fff4;
		}
	}

	.quick-label {
		font-size: 22rpx;
		color: #86868b;
		font-weight: 500;
	}
</style>