const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

exports.main = async (event, context) => {
  const db = cloud.database()
  const wxContext = cloud.getWXContext()
  const _ = db.command
  
  const { recipeId, mealType } = event
  
  if (!recipeId || !mealType) {
    return { success: false, message: '缺少参数' }
  }
  
  // 验证mealType
  const validMealTypes = ['breakfast', 'lunch', 'dinner', 'snack']
  if (!validMealTypes.includes(mealType)) {
    return { success: false, message: '餐次类型错误' }
  }
  
  try {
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
        
        // 计算总热量
        const recipeResult = await db.collection('recipes')
          .doc(recipeId)
          .get()
        
        const recipeCal = recipeResult.data ? recipeResult.data.cal : 0
        const newTotalCal = (menu.totalCal || 0) + recipeCal
        
        await db.collection('userMenu').doc(menu._id).update({
          data: {
            [`meals.${mealType}`]: mealItems,
            totalCal: newTotalCal,
            updateTime: Date.now()
          }
        })
      } else {
        return { success: false, message: '该菜品已在今日菜单中' }
      }
    } else {
      // 创建今日菜单
      const recipeResult = await db.collection('recipes')
        .doc(recipeId)
        .get()
      
      const recipeCal = recipeResult.data ? recipeResult.data.cal : 0
      
      await db.collection('userMenu').add({
        data: {
          userId: wxContext.OPENID,
          _openid: wxContext.OPENID,
          date: today,
          meals: {
            [mealType]: [recipeId]
          },
          totalCal: recipeCal,
          createTime: Date.now()
        }
      })
    }
    
    return { success: true, message: '已加入今日菜单' }
  } catch (err) {
    console.error('加入菜单失败', err)
    return { success: false, message: '操作失败', error: err }
  }
}
