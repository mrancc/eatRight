const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

exports.main = async (event, context) => {
  const db = cloud.database()
  const wxContext = cloud.getWXContext()
  const { _id, name, category, ingredients, steps, cal, protein, fat, carbs, time, difficulty, img } = event

  if (!_id) {
    return { success: false, message: '缺少菜谱ID' }
  }
  if (!name || !category) {
    return { success: false, message: '菜品名称和分类为必填项' }
  }

  try {
    await db.collection('recipes').doc(_id).update({
      data: {
        name,
        category,
        ingredients: ingredients || [],
        steps: steps || [],
        cal: cal || 0,
        protein: protein || 0,
        fat: fat || 0,
        carbs: carbs || 0,
        time: time || '',
        difficulty: difficulty || '简单',
        img: img || '',
        updateTime: Date.now()
      }
    })
    return { success: true, message: '更新成功' }
  } catch (err) {
    console.error('更新菜谱失败', err)
    return { success: false, message: '更新失败', error: err.message }
  }
}
