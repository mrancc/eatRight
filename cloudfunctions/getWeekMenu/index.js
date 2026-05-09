const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

exports.main = async (event, context) => {
  const db = cloud.database()
  const wxContext = cloud.getWXContext()
  const _ = db.command

  const { date } = event  // 格式：YYYY-MM-DD

  if (!date) {
    return { success: false, message: '缺少日期参数' }
  }

  try {
    // 查询指定日期的菜单
    const menuResult = await db.collection('userMenu')
      .where({
        userId: wxContext.OPENID,
        date: date
      })
      .get()

    if (menuResult.data.length === 0) {
      return {
        success: true,
        data: {
          date: date,
          meals: { breakfast: [], lunch: [], dinner: [], snack: [] },
          totalCal: 0
        }
      }
    }

    const menu = menuResult.data[0]
    const meals = menu.meals || {}

    // 获取每个餐次的菜品详情
    const result = {
      date: date,
      _id: menu._id,
      totalCal: menu.totalCal || 0,
      meals: {}
    }

    for (const mealType of ['breakfast', 'lunch', 'dinner', 'snack']) {
      const recipeIds = meals[mealType] || []

      if (recipeIds.length === 0) {
        result.meals[mealType] = []
        continue
      }

      const recipesResult = await db.collection('recipes')
        .where({
          _id: _.in(recipeIds)
        })
        .get()

      result.meals[mealType] = recipesResult.data
    }

    return { success: true, data: result }
  } catch (err) {
    console.error('获取菜单失败', err)
    return { success: false, message: '获取失败', error: err }
  }
}
