const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

exports.main = async (event, context) => {
  const db = cloud.database()
  const wxContext = cloud.getWXContext()
  const _ = db.command
  
  try {
    const today = new Date().toISOString().split('T')[0]
    
    // 查询今日菜单
    const menuResult = await db.collection('userMenu')
      .where({
        userId: wxContext.OPENID,
        date: today
      })
      .get()
    
    if (menuResult.data.length === 0) {
      return { 
        success: true, 
        data: {
          date: today,
          meals: { breakfast: [], lunch: [], dinner: [], snack: [] },
          totalCal: 0
        }
      }
    }
    
    const menu = menuResult.data[0]
    const meals = menu.meals || {}
    
    // 获取每个餐次的菜品详情
    const result = {
      date: today,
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
    console.error('获取今日菜单失败', err)
    return { success: false, message: '获取失败', error: err }
  }
}
