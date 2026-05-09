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
    // 先查询菜谱，确认是当前用户创建的
    const recipeResult = await db.collection('recipes')
      .doc(recipeId)
      .get()

    if (!recipeResult.data) {
      return { success: false, message: '菜谱不存在' }
    }

    // 权限校验：检查 userId 或 _openid 是否匹配
    const creatorId = recipeResult.data.userId || recipeResult.data._openid
    if (creatorId && creatorId !== wxContext.OPENID) {
      return { success: false, message: '无权删除他人的菜谱' }
    }

    // 执行删除
    await db.collection('recipes').doc(recipeId).remove()

    return { success: true, message: '删除成功' }
  } catch (err) {
    console.error('删除菜谱失败', err)
    return { success: false, message: '删除失败', error: err.message }
  }
}
