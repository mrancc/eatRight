<template>
	<view>
		<router-view />
	</view>
</template>

<script setup>
import { onLaunch } from '@dcloudio/uni-app'

const PROFILE_PATH = '/pages/profile/profile'

onLaunch(() => {
	// #ifdef MP-WEIXIN
	initCloud()
	// #endif
	setupLoginGuard()
})

// ========== 登录状态检查 ==========
function isLoggedIn() {
	const isLogin = uni.getStorageSync('isLogin')
	const userInfo = uni.getStorageSync('userInfo')
	return !!(isLogin && userInfo && userInfo.nickName)
}

// 拦截所有页面跳转，未登录时重定向到 profile
function setupLoginGuard() {
	;['navigateTo', 'redirectTo', 'switchTab', 'reLaunch'].forEach(method => {
		uni.addInterceptor(method, {
			invoke(args) {
				const url = args.url || ''
				const path = url.split('?')[0]
				if (path === PROFILE_PATH) return args
				if (!isLoggedIn()) {
					uni.setStorageSync('loginRedirect', url)
					uni.switchTab({ url: PROFILE_PATH })
					return false
				}
				return args
			}
		})
	})
}

// ========== 云开发初始化 ==========
async function initCloud() {
	if (!wx.cloud) return

	wx.cloud.init({
		env: 'cloud1-8gmqkatbb1e38216',
		traceUser: true
	})

	// 只在用户已登录时才保存 openid（避免退出后又被写回）
	if (isLoggedIn()) {
		try {
			const res = await wx.cloud.callFunction({ name: 'login', data: {} })
			if (res.result && res.result.openid) {
				uni.setStorageSync('openid', res.result.openid)
			}
		} catch (err) {
			console.warn('获取openid失败', err)
		}
	}

	// 首次启动：未登录则跳转到 profile
	if (!isLoggedIn()) {
		setTimeout(() => {
			const pages = getCurrentPages()
			const currentRoute = pages.length > 0 ? pages[pages.length - 1].route : ''
			if (currentRoute !== 'pages/profile/profile') {
				uni.reLaunch({ url: PROFILE_PATH })
			}
		}, 100)
	}
}
</script>

<style>
	page {
		font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Helvetica Neue', sans-serif;
		background: #f5f5f7;
		color: #1d1d1f;
		-webkit-font-smoothing: antialiased;
		font-size: 28rpx;
		line-height: 1.5;
		overscroll-behavior: none;
		-webkit-overflow-scrolling: touch;
	}

	::root {
		--color-primary: #ff6b6b;
		--color-primary-light: #ff8e8e;
		--color-purple: #c77dff;
		--color-blue: #4a90e2;
		--color-green: #52c41a;
		--color-orange: #f5a623;
		--color-bg: #f5f5f7;
		--color-text: #1d1d1f;
		--color-text-secondary: #86868b;
	}

	.tap-active:active {
		transform: scale(0.97);
		transition: transform 0.15s ease;
	}

	.tap-scale:active {
		transform: scale(0.92);
		transition: transform 0.15s ease;
	}

	button::after {
		border: none;
	}

	button {
		padding: 0;
		margin: 0;
		background: transparent;
		line-height: inherit;
	}
</style>
