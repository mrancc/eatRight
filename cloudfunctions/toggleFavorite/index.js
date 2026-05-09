const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

exports.main = async (event, context) => {
  const db = cloud.database()
  const wxContext = cloud.getWXContext()
  
  const { recipeId } = event
  
  if (!recipeId) {
    return { success: false, message: '缺少recipeId' }
  }
  
  try {
    // 检查是否已收藏
    const existResult = await db.collection('userFavorites')
      .where({
        userId: wxContext.OPENID,
        recipeId: recipeId
      })
      .get()
    
    if (existResult.data.length > 0) {
      // 已收藏，取消收藏
      await db.collection('userFavorites')
        .doc(existResult.data[0]._id)
        .remove()
      
      return { success: true, isFavorite: false, message: '已取消收藏' }
    } else {
      // 未收藏，添加收藏
      await db.collection('userFavorites')
        .add({
          data: {
            userId: wxContext.OPENID,
            _openid: wxContext.OPENID,
            recipeId: recipeId,
            createTime: Date.now()
          }
        })
      
      return { success: true, isFavorite: true, message: '收藏成功' }
    }
  } catch (err) {
    console.error('操作收藏失败', err)
    return { success: false, message: '操作失败', error: err }
  }
}
