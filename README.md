# 好好吃饭 · 情侣点餐小程序

基于 uni-app (Vue3) 开发，8个页面完整还原原型设计，样式/布局/交互完全一致。

## 项目结构

```
好好吃饭_uniapp/
├── pages.json          # uni-app 路由 + 全局配置
├── App.vue             # 全局样式 + 自定义底部导航
├── main.js             # Vue3 入口
├── package.json
└── pages/
    ├── index/          # 首页（亮色/深色切换）
    ├── detail/         # 菜品详情页
    ├── add/            # 菜品录入页
    ├── recipes/        # 菜谱库页面
    ├── weekplan/       # 周计划页面
    ├── history/        # 历史记录页面
    ├── profile/        # 个人中心页面
    └── space/          # 专属空间页面
```

## 快速运行

```bash
# 进入项目目录
cd 好好吃饭_uniapp

# 安装依赖
npm install

# 运行 H5 浏览器预览
npm run dev:h5

# 运行微信小程序（需微信开发者工具）
npm run dev:mp-weixin
```

## 设计说明

- **配色**: 主色 #FF6B6B 珊瑚红，副色 #C77DFF 浪漫紫，#4A90E2 天空蓝
- **布局**: flexbox 响应式设计，rpx 自适应单位
- **交互**: tap-active / tap-scale 点击缩放动效，完全还原原型
- **底部导航**: App.vue 内置自定义毛玻璃导航栏
- **页面跳转**: uni.navigateTo / switchTab API

## 页面对照

| 页面 | 文件 | 说明 |
|------|------|------|
| 首页 | pages/index/index.vue | 今日推荐轮播 + 快捷入口 + 推荐菜谱横滑 |
| 菜品详情 | pages/detail/detail.vue | 大图 + 营养卡 + 步骤时间线 |
| 菜品录入 | pages/add/add.vue | 表单 + 标签选择 + 数字输入 |
| 菜谱库 | pages/recipes/recipes.vue | 分类滚动 + 双列网格 |
| 周计划 | pages/weekplan/weekplan.vue | 周视图日期 + 三餐卡片 |
| 历史记录 | pages/history/history.vue | 月份筛选 + 时间分组 |
| 个人中心 | pages/profile/profile.vue | 渐变背景 + 成就徽章 + 菜单列表 |
| 专属空间 | pages/space/space.vue | 浪漫渐变 + 头像连心 + 纪念日倒计时 |
