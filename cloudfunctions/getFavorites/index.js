const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

exports.main = async (event, context) => {
  const db = cloud.database()
  const wxContext = cloud.getWXContext()
  const _ = db.command
  
  try {
    // 获取用户收藏列表
    const favResult = await db.collection('userFavorites')
      .where({
        userId: wxContext.OPENID
      })
      .orderBy('createTime', 'desc')
      .get()
    
    if (favResult.data.length === 0) {
      return { success: true, data: [] }
    }
    
    // 获取收藏的菜谱详情
    const recipeIds = favResult.data.map(item => item.recipeId)
    
    const recipesResult = await db.collection('recipes')
      .where({
        _id: _.in(recipeIds)
      })
      .get()
    
    return { success: true, data: recipesResult.data }
  } catch (err) {
    console.error('获取收藏列表失败', err)
    return { success: false, message: '获取失败', error: err }
  }
}
