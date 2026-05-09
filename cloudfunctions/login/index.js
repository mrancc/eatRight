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
  
  let isNew = false
  let userInfo = {}
  
  if (userResult.data.length === 0) {
    // 新用户，创建资料
    isNew = true
    const addResult = await db.collection('userProfile').add({
      data: {
        userId: wxContext.OPENID,
        nickName: '吃货新手',
        avatarUrl: '',
        goal: '保持健康',
        dailyCalTarget: 2000,
        createTime: Date.now()
      }
    })
    
    userInfo = {
      _id: addResult._id,
      userId: wxContext.OPENID,
      nickName: '吃货新手',
      avatarUrl: '',
      goal: '保持健康',
      dailyCalTarget: 2000
    }
  } else {
    // 已存在用户
    userInfo = userResult.data[0]
    
    // 如果前端传了更新的用户信息（如昵称、头像）
    if (event.userInfo) {
      await db.collection('userProfile').doc(userInfo._id).update({
        data: {
          nickName: event.userInfo.nickName || userInfo.nickName,
          avatarUrl: event.userInfo.avatarUrl || userInfo.avatarUrl,
          updateTime: Date.now()
        }
      })
      
      // 重新获取最新数据
      const updatedResult = await db.collection('userProfile')
        .doc(userInfo._id)
        .get()
      userInfo = updatedResult.data
    }
  }
  
  return {
    openid: wxContext.OPENID,
    appid: wxContext.APPID,
    isNew: isNew,
    userInfo: userInfo
  }
}
