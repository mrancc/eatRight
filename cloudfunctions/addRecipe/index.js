const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

exports.main = async (event, context) => {
  const db = cloud.database()
  const wxContext = cloud.getWXContext()

  const {
    name, category, desc, ingredients, steps,
    cal, protein, fat, carbs,
    time, difficulty, image, img, author
  } = event

  // 校验必填字段
  if (!name || !category) {
    return { success: false, message: '菜品名称和分类为必填项' }
  }

  // 食材：字符串数组 → 对象数组
  const ingredientList = (ingredients || []).map(item => {
    if (typeof item === 'object') return item
    // 尝试按空格分割为名称和用量
    const parts = String(item).trim().split(/\s+/)
    if (parts.length >= 2) {
      return { name: parts[0], amount: parts.slice(1).join(' ') }
    }
    return { name: String(item).trim(), amount: '' }
  })

  // 步骤：字符串数组 → 对象数组
  const stepList = (steps || []).map(item => {
    if (typeof item === 'object') return item
    return { text: String(item).trim(), img: '' }
  })

  // 尝试获取用户昵称作为作者
  let authorName = author || '匿名'
  try {
    const userResult = await db.collection('userProfile')
      .where({ userId: wxContext.OPENID })
      .get()
    if (userResult.data.length > 0 && userResult.data[0].nickName) {
      authorName = userResult.data[0].nickName
    }
  } catch (e) {
    // 查询失败不影响主流程
  }

  try {
    const result = await db.collection('recipes').add({
      data: {
        name,
        category,
        desc: desc || '',
        ingredients: ingredientList,
        steps: stepList,
        cal: cal || 0,
        protein: protein || 0,
        fat: fat || 0,
        carbs: carbs || 0,
        time: time || 0,
        difficulty: difficulty || '简单',
        img: img || image || '',   // 统一字段名 img
        author: authorName,
        userId: wxContext.OPENID,
        _openid: wxContext.OPENID,  // 显式设置，微信权限系统依赖此字段
        createTime: Date.now(),
        updateTime: Date.now()
      }
    })

    return { success: true, message: '添加成功', id: result._id }
  } catch (err) {
    console.error('添加菜谱失败', err)
    return { success: false, message: '添加失败', error: err.message }
  }
}
