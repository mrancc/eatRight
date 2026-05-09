<template>
	<view class="page">
		<view class="status-bar" :style="{height:statusBarHeight+'px'}"></view>
		<view class="page-header safe-top">
			<text class="page-title-text">菜谱库 🍳</text>
			<view class="header-btn tap-scale" @tap="goAdd">
				<text style="font-size:36rpx;">＋</text>
			</view>
		</view>

		<!-- 搜索栏 -->
		<view class="search-bar">
			<text class="search-icon">🔍</text>
			<input class="search-input" type="text" :value="searchKey" placeholder="搜索菜谱、食材..."
				placeholder-class="search-ph" confirm-type="search" @input="onSearchInput" @confirm="doSearch"
				:focus="searchFocus" />
			<view v-if="searchKey" class="search-clear tap-scale" @tap="clearSearch">
				<text>✕</text>
			</view>
			<view class="search-filter tap-scale" @tap="toggleSearchMode">
				<text class="filter-label">{{ searchMode === 'name' ? '菜名' : '食材' }}</text>
				<text class="filter-arrow">▾</text>
			</view>
		</view>

		<!-- 搜索模式选择 -->
		<view v-if="showModePicker" class="mode-picker-mask" @tap="showModePicker=false">
			<view class="mode-picker" @tap.stop>
				<view class="mode-option" :class="{active: searchMode==='name'}" @tap="setSearchMode('name')">
					<text>🍳 按菜名搜索</text>
					<text v-if="searchMode==='name'" class="mode-check">✓</text>
				</view>
				<view class="mode-option" :class="{active: searchMode==='ingredient'}"
					@tap="setSearchMode('ingredient')">
					<text>🥬 按食材搜索</text>
					<text v-if="searchMode==='ingredient'" class="mode-check">✓</text>
				</view>
			</view>
		</view>

		<!-- 分类标签 -->
		<scroll-view class="cat-scroll" scroll-x>
			<view class="cat-chip" v-for="(c,i) in categories" :key="i" :class="{active:currentCat===i}"
				@tap="currentCat=i">
				<text>{{ c }}</text>
			</view>
		</scroll-view>

		<!-- 收藏模式标识 -->
		<view v-if="showFavOnly && isLoggedIn" class="fav-mode-bar">
			<text class="fav-mode-text">❤️ 我的收藏</text>
			<text class="fav-mode-back tap-active" @tap="showFavOnly = false; loadRecipes()">返回全部 →</text>
		</view>

		<!-- 菜谱列表（已登录） -->
		<template v-if="isLoggedIn">
			<view v-if="isSearching" class="search-status">
				<text
					class="search-status-text">搜索"{{ searchKey }}"{{ searchMode === 'ingredient' ? '（食材）' : '' }}...</text>
			</view>

			<!-- 空结果 -->
			<view v-if="!loading && searched && recipeList.length === 0" class="empty-state">
				<text class="empty-icon">🔍</text>
				<text class="empty-text">没有找到相关菜谱</text>
				<text class="empty-hint">换个关键词试试？</text>
			</view>

			<view class="recipe-grid">
				<view class="grid-card tap-active" v-for="(item,idx) in recipeList" :key="idx" @tap="goDetail(item)"
					@longpress="onCardLongPress(item)">
					<image class="grid-img" :src="item.img || '/static/logo.png'" mode="aspectFill"></image>
					<view class="grid-info">
						<text class="grid-name">{{ item.name }}</text>
						<view class="grid-tags">
							<text class="g-tag g-cal">{{ item.cal }} kcal</text>
							<text class="g-tag g-time">{{ item.time }}</text>
						</view>
						<view class="grid-bottom">
							<text class="grid-author">{{ item.author }}</text>
							<text class="grid-like">❤️ {{ item.likes }}</text>
						</view>
					</view>
				</view>
			</view>
		</template>

		<!-- 未登录提示 -->
		<view v-else class="not-logged-tip">
			<text class="not-logged-icon">🔒</text>
			<text class="not-logged-text">登录后查看菜谱</text>
			<text class="not-logged-hint">登录后可查看自己和伴侣创建的菜谱</text>
		</view>
		<view style="height:120rpx;"></view>
	</view>
</template>

<script setup>
	import {
		ref,
		onMounted,
		watch
	} from 'vue'
	import {
		onShow,
		onLoad
	} from '@dcloudio/uni-app'

	const statusBarHeight = ref(44)
	const isLoggedIn = ref(false)
	const currentCat = ref(0)
	const searchKey = ref('')
	const searchFocus = ref(false)
	const searchMode = ref('name') // 'name' | 'ingredient'
	const showModePicker = ref(false)
	const searched = ref(false) // 是否已执行过搜索
	const isSearching = ref(false) // 搜索进行中
	const showFavOnly = ref(false) // 仅显示我的收藏
	const categories = ['全部', '早餐', '主食', '荤菜', '素菜', '汤品', '甜点', '饮品', '低卡', '快手菜']
	const recipeList = ref([])
	const loading = ref(false)
	const allowedOpenids = ref([]) // 允许查看菜谱的 openid 列表
	let searchTimer = null

	onLoad((options) => {
		if (options.tab === 'fav') {
			showFavOnly.value = true
		}
	})

	onMounted(async () => {
		const s = uni.getSystemInfoSync()
		statusBarHeight.value = s.statusBarHeight || 44
		checkAndLoad()
	})

	onShow(() => {
		checkAndLoad()
	})

	function checkAndLoad() {
		const isLogin = uni.getStorageSync('isLogin')
		const userInfo = uni.getStorageSync('userInfo')
		isLoggedIn.value = !!(isLogin && userInfo && userInfo.nickName)
		if (isLoggedIn.value) {
			loadAllowedOpenids().then(() => loadRecipes())
		} else {
			recipeList.value = []
		}
	}

	// 监听分类变化
	watch(currentCat, () => {
		if (searchKey.value) {
			doSearch()
		} else {
			searched.value = false
			loadRecipes()
		}
	})

	/* ===== 获取可见成员 openid 列表 ===== */
	async function loadAllowedOpenids() {
		try {
			// #ifdef MP-WEIXIN
			const openid = uni.getStorageSync('openid')
			if (!openid) {
				allowedOpenids.value = []
				return
			}
			// 自己一定可见
			const ids = [openid]
			// 查询绑定关系，获取所有成员 openid
			const res = await wx.cloud.callFunction({
				name: 'partnership',
				data: {
					action: 'get'
				}
			})
			if (res.result && res.result.success && res.result.data && res.result.data.status === 'active') {
				const members = res.result.data.members || []
				members.forEach(m => {
					if (m.openid && !ids.includes(m.openid)) {
						ids.push(m.openid)
					}
				})
			}
			allowedOpenids.value = ids
			// #endif
		} catch (err) {
			console.warn('获取可见成员失败', err)
			// 降级：至少包含自己
			const openid = uni.getStorageSync('openid')
			allowedOpenids.value = openid ? [openid] : []
		}
	}

	async function loadRecipes() {
		loading.value = true
		try {
			// #ifdef MP-WEIXIN
			const db = wx.cloud.database()
			const _ = db.command

			let query = {}
			const openid = uni.getStorageSync("openid")

			// 收藏模式：先查 userFavorites 获取 recipeId 列表
			if (showFavOnly.value && openid) {
				const favResult = await db.collection("userFavorites")
					.where({
						userId: openid
					})
					.orderBy("createTime", "desc")
					.limit(50)
					.get()
				const favIds = favResult.data.map(f => f.recipeId)
				if (favIds.length === 0) {
					recipeList.value = []
					loading.value = false
					return
				}
				query._id = _.in(favIds)
			} else {
				// 只看自己和绑定成员的菜谱
				if (allowedOpenids.value.length > 0) {
					query._openid = _.in(allowedOpenids.value)
				}
			}

			// 分类筛选
			if (currentCat.value > 0) {
				query.category = categories[currentCat.value]
			}

			const result = await db.collection('recipes')
				.where(query)
				.limit(20)
				.orderBy('likes', 'desc')
				.get()

			recipeList.value = result.data.map(item => ({
				_id: item._id,
				img: item.img || '',
				name: item.name,
				cal: item.cal || 0,
				time: item.time || '',
				author: item.author || '匿名',
				likes: item.likes || 0
			}))
			await convertImageUrls(recipeList.value)
			// #endif

			// #ifndef MP-WEIXIN
			recipeList.value = [{
					_id: '1',
					img: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=400&h=400&fit=crop',
					name: '玛格丽特披萨',
					cal: 328,
					time: '25分钟',
					author: '👨‍🍳 小明',
					likes: 89
				},
				{
					_id: '2',
					img: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?w=400&h=400&fit=crop',
					name: '彩虹沙拉碗',
					cal: 180,
					time: '10分钟',
					author: '👩‍🍳 小红',
					likes: 156
				},
				{
					_id: '3',
					img: 'https://images.unsplash.com/photo-1482049016688-2d3e1b311543?w=400&h=400&fit=crop',
					name: '蒜香鸡胸肉沙拉',
					cal: 220,
					time: '15分钟',
					author: '👨‍🍳 小明',
					likes: 203
				},
				{
					_id: '4',
					img: 'https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?w=400&h=400&fit=crop',
					name: '日式三文鱼饭团',
					cal: 380,
					time: '20分钟',
					author: '👩‍🍳 小红',
					likes: 134
				}
			]
			// #endif
		} catch (err) {
			console.error('加载菜谱失败', err)
			uni.showToast({
				title: '加载失败',
				icon: 'none'
			})
		} finally {
			loading.value = false
		}
	}

	/* ===== 搜索逻辑 ===== */
	function onSearchInput(e) {
		searchKey.value = e.detail.value
		// 防抖：停止输入 400ms 后自动搜索
		if (searchTimer) clearTimeout(searchTimer)
		if (!searchKey.value.trim()) {
			searched.value = false
			loadRecipes()
			return
		}
		searchTimer = setTimeout(() => doSearch(), 400)
	}

	function doSearch() {
		const keyword = searchKey.value.trim()
		if (!keyword) {
			searched.value = false
			loadRecipes()
			return
		}
		searchRecipes(keyword)
	}

	async function searchRecipes(keyword) {
		isSearching.value = true
		searched.value = true
		loading.value = true

		try {
			// #ifdef MP-WEIXIN
			const db = wx.cloud.database()
			const _ = db.command
			const reg = db.RegExp

			let query = {}
			const openid = uni.getStorageSync("openid")

			// 收藏模式：先查 userFavorites 获取 recipeId 列表
			if (showFavOnly.value && openid) {
				const favResult = await db.collection("userFavorites")
					.where({
						userId: openid
					})
					.orderBy("createTime", "desc")
					.limit(50)
					.get()
				const favIds = favResult.data.map(f => f.recipeId)
				if (favIds.length === 0) {
					recipeList.value = []
					loading.value = false
					isSearching.value = false
					return
				}
				query._id = _.in(favIds)
			} else {
				// 只看自己和绑定成员的菜谱
				if (allowedOpenids.value.length > 0) {
					query._openid = _.in(allowedOpenids.value)
				}
			}

			if (searchMode.value === 'name') {
				// 按菜名搜索（模糊匹配）
				query.name = reg({
					regexp: keyword,
					options: 'i' // 忽略大小写
				})
			} else {
				// 按食材搜索：对象格式匹配 name 字段，纯字符串格式匹配整个串
				query.ingredients = _.elemMatch(
					_.or({
							name: reg({
								regexp: keyword,
								options: 'i'
							})
						},
						reg({
							regexp: keyword,
							options: 'i'
						})
					)
				)
			}

			// 分类筛选
			if (currentCat.value > 0) {
				query.category = categories[currentCat.value]
			}

			const result = await db.collection('recipes')
				.where(query)
				.limit(20)
				.get()

			recipeList.value = result.data.map(item => ({
				_id: item._id,
				img: item.img || '',
				name: item.name,
				cal: item.cal || 0,
				time: item.time || '',
				author: item.author || '匿名',
				likes: item.likes || 0
			}))
			await convertImageUrls(recipeList.value)
			// #endif

			// #ifndef MP-WEIXIN
			const kw = keyword.toLowerCase()
			recipeList.value = [{
					_id: '1',
					img: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=400&h=400&fit=crop',
					name: '玛格丽特披萨',
					cal: 328,
					time: '25分钟',
					author: '👨‍🍳 小明',
					likes: 89
				},
				{
					_id: '2',
					img: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?w=400&h=400&fit=crop',
					name: '彩虹沙拉碗',
					cal: 180,
					time: '10分钟',
					author: '👩‍🍳 小红',
					likes: 156
				},
				{
					_id: '3',
					img: 'https://images.unsplash.com/photo-1482049016688-2d3e1b311543?w=400&h=400&fit=crop',
					name: '蒜香鸡胸肉沙拉',
					cal: 220,
					time: '15分钟',
					author: '👨‍🍳 小明',
					likes: 203
				}
			].filter(item => item.name.toLowerCase().includes(kw))
			// #endif
		} catch (err) {
			console.error('搜索失败', err)
			uni.showToast({
				title: '搜索失败',
				icon: 'none'
			})
			recipeList.value = []
		} finally {
			loading.value = false
			isSearching.value = false
		}
	}

	function clearSearch() {
		searchKey.value = ''
		searched.value = false
		searchFocus.value = false
		loadRecipes()
	}

	function onSearch() {
		// 点击搜索栏聚焦输入框
		searchFocus.value = true
	}

	function toggleSearchMode() {
		showModePicker.value = true
	}

	function setSearchMode(mode) {
		searchMode.value = mode
		showModePicker.value = false
		// 如果有搜索词，立即按新模式重新搜索
		if (searchKey.value.trim()) {
			doSearch()
		}
	}

	function goDetail(item) {
		uni.navigateTo({
			url: '/pages/detail/detail?id=' + item._id
		})
	}

	function goAdd() {
		// #ifdef MP-WEIXIN
		uni.navigateTo({
			url: '/pages/add/add'
		})
		// #endif
		// #ifndef MP-WEIXIN
		uni.showToast({
			title: '请在小程序中使用',
			icon: 'none'
		})
		// #endif
	}

	// 微信云存储 fileID 转 HTTP URL
	async function convertImageUrls(items) {
		if (!items || items.length === 0) return
		const fileIds = items
			.filter(item => item.img && item.img.startsWith('cloud://'))
			.map(item => item.img)
		if (fileIds.length === 0) return

		try {
			const res = await wx.cloud.getTempFileURL({
				fileList: fileIds
			})
			if (res.fileList) {
				const urlMap = {}
				res.fileList.forEach(f => {
					if (f.fileID && f.tempFileURL) {
						urlMap[f.fileID] = f.tempFileURL
					}
				})
				items.forEach(item => {
					if (item.img && urlMap[item.img]) {
						item.img = urlMap[item.img]
					}
				})
			}
		} catch (e) {
			console.warn('图片 URL 转换失败', e)
		}
	}

	// 长按卡片 → 删除或编辑
	function onCardLongPress(item) {
		uni.showActionSheet({
			itemList: ['编辑', '删除'],
			success: (res) => {
				if (res.tapIndex === 0) {
					uni.navigateTo({
						url: '/pages/add/add?id=' + item._id
					})
				} else if (res.tapIndex === 1) {
					confirmDelete(item)
				}
			}
		})
	}

	async function confirmDelete(item) {
		uni.showModal({
			title: '删除菜谱',
			content: `确定删除「${item.name}」吗？`,
			success: async (modalRes) => {
				if (!modalRes.confirm) return
				try {
					const db = wx.cloud.database()
					await db.collection('recipes').doc(item._id).remove()
					uni.showToast({
						title: '已删除',
						icon: 'success'
					})
					recipeList.value = recipeList.value.filter(r => r._id !== item._id)
				} catch (err) {
					console.error('删除失败', err)
					uni.showToast({
						title: '删除失败',
						icon: 'none'
					})
				}
			}
		})
	}
</script>

<style lang="scss">
	page {
		background: #f5f5f7;
	}

	.page {
		background: #f5f5f7;
		min-height: 100vh;
	}

	.status-bar {
		width: 100%;
	}

	.page-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 28rpx 40rpx 0;
	}

	.page-title-text {
		font-size: 44rpx;
		font-weight: 800;
		color: #1d1d1f;
	}

	.header-btn {
		width: 72rpx;
		height: 72rpx;
		background: #f5f5f7;
		border-radius: 50%;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	/* 搜索栏 */
	.search-bar {
		margin: 24rpx 40rpx;
		height: 80rpx;
		background: #fff;
		border-radius: 40rpx;
		display: flex;
		align-items: center;
		padding: 0 32rpx;
		box-sizing: border-box;
		box-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.06);
		gap: 12rpx;
	}

	.search-icon {
		font-size: 28rpx;
		flex-shrink: 0;
	}

	.search-input {
		flex: 1;
		min-width: 0;
		height: 80rpx;
		font-size: 28rpx;
		color: #1d1d1f;
	}

	.search-ph {
		color: #86868b;
		font-size: 28rpx;
	}

	.search-clear {
		width: 40rpx;
		height: 40rpx;
		border-radius: 50%;
		background: #e8e8ed;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;

		text {
			font-size: 22rpx;
			color: #fff;
		}
	}

	.search-filter {
		display: flex;
		align-items: center;
		gap: 4rpx;
		flex-shrink: 0;
		padding-left: 12rpx;
		border-left: 1rpx solid #e8e8ed;
	}

	.filter-label {
		font-size: 22rpx;
		color: #ff6b6b;
		font-weight: 600;
	}

	.filter-arrow {
		font-size: 20rpx;
		color: #ff6b6b;
	}

	/* 搜索模式选择器 */
	.mode-picker-mask {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 200;
	}

	.mode-picker {
		position: absolute;
		top: 300rpx;
		right: 40rpx;
		width: 320rpx;
		background: #fff;
		border-radius: 24rpx;
		box-shadow: 0 8rpx 40rpx rgba(0, 0, 0, 0.12);
		overflow: hidden;
		z-index: 201;
	}

	.mode-option {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 28rpx 32rpx;
		font-size: 28rpx;
		color: #1d1d1f;
		border-bottom: 1rpx solid #f0f0f5;

		&:last-child {
			border-bottom: none;
		}

		&.active {
			background: #fff0f0;
		}
	}

	.mode-check {
		color: #ff6b6b;
		font-weight: 700;
		font-size: 30rpx;
	}

	/* 搜索状态 */
	.search-status {
		padding: 16rpx 40rpx;
	}

	.search-status-text {
		font-size: 24rpx;
		color: #86868b;
	}

	/* 空状态 */
	.empty-state {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 120rpx 0;
	}

	.empty-icon {
		font-size: 80rpx;
		margin-bottom: 24rpx;
	}

	.empty-text {
		font-size: 30rpx;
		color: #1d1d1f;
		font-weight: 600;
		margin-bottom: 8rpx;
	}

	.empty-hint {
		font-size: 26rpx;
		color: #86868b;
	}

	/* 分类标签 */
	.cat-scroll {
		padding: 0 40rpx 28rpx;
		white-space: nowrap;
	}

	.cat-chip {
		display: inline-block;
		height: 64rpx;
		padding: 0 32rpx;
		border-radius: 32rpx;
		font-size: 26rpx;
		background: #fff;
		color: #86868b;
		margin-right: 20rpx;
		font-weight: 500;
		line-height: 64rpx;
		transition: all 0.2s;

		&.active {
			background: #1d1d1f;
			color: #fff;
			font-weight: 600;
		}
	}

	/* 菜谱网格 */
	.recipe-grid {
		padding: 0 24rpx;
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
	}

	.grid-card {
		width: calc(50% - 12rpx);
		background: #fff;
		border-radius: 36rpx;
		overflow: hidden;
		box-shadow: 0 4rpx 24rpx rgba(0, 0, 0, 0.06);
		margin-bottom: 20rpx;
		box-sizing: border-box;
	}

	.grid-img {
		width: 100%;
		height: 260rpx;
	}

	.grid-info {
		padding: 20rpx 24rpx 24rpx;
	}

	.grid-name {
		font-size: 26rpx;
		font-weight: 600;
		color: #1d1d1f;
		display: block;
	}

	.grid-tags {
		display: flex;
		gap: 10rpx;
		margin-top: 10rpx;
		flex-wrap: wrap;
	}

	.g-tag {
		font-size: 18rpx;
		padding: 4rpx 12rpx;
		border-radius: 20rpx;
		font-weight: 500;

		&.g-cal {
			background: #fff0f0;
			color: #ff6b6b;
		}

		&.g-time {
			background: #f0f5ff;
			color: #4a90e2;
		}
	}

	.grid-bottom {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-top: 16rpx;
	}

	.grid-author {
		font-size: 20rpx;
		color: #86868b;
	}

	.grid-like {
		font-size: 22rpx;
		color: #86868b;
	}

	.not-logged-tip {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 120rpx 40rpx;
		text-align: center;
	}

	.not-logged-icon {
		font-size: 80rpx;
		margin-bottom: 20rpx;
	}

	.not-logged-text {
		font-size: 32rpx;
		font-weight: 600;
		color: #1d1d1f;
	}

	.not-logged-hint {
		font-size: 24rpx;
		color: #86868b;
		margin-top: 8rpx;
	}

	.fav-mode-bar {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin: 0 40rpx 20rpx;
		padding: 16rpx 24rpx;
		background: linear-gradient(135deg, #fff0f0, #fff);
		border: 1rpx solid #ffe0d0;
		border-radius: 20rpx;
	}

	.fav-mode-text {
		font-size: 26rpx;
		font-weight: 600;
		color: #ff6b6b;
	}

	.fav-mode-back {
		font-size: 24rpx;
		color: #86868b;
	}
</style>