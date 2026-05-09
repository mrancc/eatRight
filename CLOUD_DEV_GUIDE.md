# 微信小程序云开发接入指南

## 第一步：开通云开发

1. 打开 HBuilderX
2. 工具栏 → 发行 → 小程序-微信
3. 用微信开发者工具打开项目
4. 微信开发者工具 → 云开发 → 开通

## 第二步：配置 manifest.json

在 `mp-weixin` 节点添加：
```json
"mp-weixin": {
  "appid": "你的小程序appid",
  "setting": {
    "urlCheck": false
  },
  "cloudfunctionRoot": "cloudfunctions/",
  "usingComponents": true
}
```

## 第三步：创建云函数目录

项目根目录创建 `cloudfunctions/`，里面放各云函数。

基础目录结构：
```
eatRight/
├── cloudfunctions/
│   ├── login/          # 登录云函数
│   ├── getRecipes/     # 获取菜谱
│   ├── addRecipe/      # 添加菜谱
│   └── common/         # 公共模块
├── pages/
└── ...
```

## 第四步：初始化云环境

`App.vue` 中添加：

```js
// App.vue
export default {
  onLaunch() {
    if (wx.cloud) {
      wx.cloud.init({
        env: '你的云开发环境ID', // 在云开发控制台获取
        traceUser: true
      })
    }
  }
}
```

## 第五步：数据库设计

### 集合规划

#### 1. recipes（菜谱表）
```json
{
  "_id": "自动生成",
  "name": "蒜香鸡胸肉沙拉",
  "img": "云存储图片ID",
  "cal": 328,
  "time": "15分钟",
  "difficulty": "简单",
  "author": "小明",
  "desc": "描述...",
  "ingredients": [
    { "name": "鸡胸肉", "amount": "150g" }
  ],
  "steps": [
    { "text": "步骤描述", "img": "云存储图片ID" }
  ],
  "nutrition": [
    { "label": "蛋白质", "val": "35g" }
  ],
  "category": "早餐",
  "tags": ["低卡", "高蛋白"],
  "likes": 0,
  "createTime": 1620000000000,
  "_openid": "创建者openid"
}
```

#### 2. userMenu（用户菜单表）
```json
{
  "_id": "自动生成",
  "userId": "用户openid",
  "date": "2026-05-05",
  "meals": {
    "breakfast": ["recipeId1"],
    "lunch": ["recipeId2", "recipeId3"],
    "dinner": ["recipeId4"]
  },
  "totalCal": 1200
}
```

#### 3. userProfile（用户资料表）
```json
{
  "_id": "自动生成",
  "userId": "用户openid",
  "nickName": "小明的厨房",
  "avatarUrl": "云存储图片ID",
  "goal": "减脂",
  "dailyCalTarget": 1500,
  "createTime": 1620000000000
}
```

## 第六步：云函数示例

### login 云函数（获取用户信息）
```js
// cloudfunctions/login/index.js
const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const db = cloud.database()
  
  // 查询用户是否存在
  const userResult = await db.collection('userProfile')
    .where({ userId: wxContext.OPENID })
    .get()
  
  if (userResult.data.length === 0) {
    // 新用户，创建资料
    await db.collection('userProfile').add({
      data: {
        userId: wxContext.OPENID,
        nickName: '厨房新手',
        goal: '保持健康',
        dailyCalTarget: 2000,
        createTime: Date.now()
      }
    })
  }
  
  return {
    openid: wxContext.OPENID,
    appid: wxContext.APPID,
    unionid: wxContext.UNIONID,
  }
}
```

### getRecipes 云函数（获取菜谱列表）
```js
// cloudfunctions/getRecipes/index.js
const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

exports.main = async (event, context) => {
  const db = cloud.database()
  const _ = db.command
  
  let query = {}
  
  // 分类筛选
  if (event.category) {
    query.category = event.category
  }
  
  // 标签筛选
  if (event.tag) {
    query.tags = event.tag
  }
  
  // 难度筛选
  if (event.difficulty) {
    query.difficulty = event.difficulty
  }
  
  // 分页
  const page = event.page || 0
  const pageSize = event.pageSize || 10
  
  const result = await db.collection('recipes')
    .where(query)
    .skip(page * pageSize)
    .limit(pageSize)
    .orderBy('likes', 'desc')
    .get()
  
  return result.data
}
```

### addToMenu 云函数（加入今日菜单）
```js
// cloudfunctions/addToMenu/index.js
const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const db = cloud.database()
  const _ = db.command
  
  const { recipeId, mealType } = event
  const today = new Date().toISOString().split('T')[0]
  
  // 查询今日菜单
  const menuResult = await db.collection('userMenu')
    .where({
      userId: wxContext.OPENID,
      date: today
    })
    .get()
  
  if (menuResult.data.length > 0) {
    // 更新今日菜单
    const menu = menuResult.data[0]
    const meals = menu.meals || {}
    const mealItems = meals[mealType] || []
    
    // 去重
    if (!mealItems.includes(recipeId)) {
      mealItems.push(recipeId)
      
      await db.collection('userMenu').doc(menu._id).update({
        data: {
          [`meals.${mealType}`]: mealItems,
          updateTime: Date.now()
        }
      })
    }
  } else {
    // 创建今日菜单
    await db.collection('userMenu').add({
      data: {
        userId: wxContext.OPENID,
        date: today,
        meals: {
          [mealType]: [recipeId]
        },
        totalCal: 0,
        createTime: Date.now()
      }
    })
  }
  
  return { success: true }
}
```

## 第七步：前端调用云函数

### 示例：获取菜谱列表
```js
// pages/recipes/recipes.vue
function loadRecipes() {
  wx.cloud.callFunction({
    name: 'getRecipes',
    data: {
      category: '早餐',
      page: 0,
      pageSize: 10
    }
  }).then(res => {
    recipes.value = res.result
  }).catch(err => {
    console.error('获取菜谱失败', err)
  })
}
```

### 示例：加入今日菜单
```js
// pages/detail/detail.vue
function addToMenu() {
  wx.showActionSheet({
    itemList: ['早餐', '午餐', '晚餐'],
    success: (res) => {
      const mealTypes = ['breakfast', 'lunch', 'dinner']
      const mealType = mealTypes[res.tapIndex]
      
      wx.cloud.callFunction({
        name: 'addToMenu',
        data: {
          recipeId: dish.value._id,
          mealType: mealType
        }
      }).then(() => {
        uni.showToast({ title: '已加入今日菜单', icon: 'success' })
      })
    }
  })
}
```

## 第八步：云存储使用

### 上传图片
```js
function uploadImage() {
  wx.chooseImage({
    count: 1,
    success: (res) => {
      const tempFilePath = res.tempFilePaths[0]
      
      wx.cloud.uploadFile({
        cloudPath: `recipes/${Date.now()}.jpg`,
        filePath: tempFilePath,
        success: (uploadRes) => {
          // 获取文件ID
          dish.value.img = uploadRes.fileID
        }
      })
    }
  })
}
```

### 显示云存储图片
```html
<image :src="dish.img" mode="aspectFill"></image>
```

## 快速上线步骤

1. **今天**：开通云开发，配置 `manifest.json`
2. **明天**：创建数据库集合，编写基础云函数
3. **第三天**：前端接入云函数，测试完整流程
4. **第四天**：提交小程序审核

---

## 成本预估

| 资源 | 免费额度 | 超出费用 |
|------|----------|----------|
| 数据库读 | 5万次/天 | 0.015元/万次 |
| 数据库写 | 3万次/天 | 0.05元/万次 |
| 云函数调用 | 20万次/月 | 0.00011108元/次 |
| 云存储 | 5GB | 0.0043元/GB/天 |
| CDN流量 | 5GB/月 | 0.21元/GB |

初期完全够用，用户量过万才需考虑付费。