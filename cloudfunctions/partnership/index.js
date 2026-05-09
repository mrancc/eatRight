const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

const db = cloud.database()
const _ = db.command

// 生成6位邀请码
function generateInviteCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)]
  }
  return code
}

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const { action } = event

  try {
    switch (action) {

      // ========== 创建关系 ==========
      case 'create': {
        const { mode, nickName, avatarUrl } = event // mode: 'couple' | 'family'
        if (!mode || !nickName) {
          return { success: false, message: '参数不完整' }
        }

        // 检查是否已有关系
        const existPartner = await db.collection('partnership')
          .where({
            status: 'active',
            'members.openid': openid
          })
          .get()
        if (existPartner.data.length > 0) {
          return { success: false, message: '已存在亲密关系，请先解绑' }
        }

        // 检查是否有待处理的邀请（自己是发起人）
        const existPending = await db.collection('partnership')
          .where({
            status: 'pending',
            'members.0.openid': openid
          })
          .get()
        if (existPending.data.length > 0) {
          return { success: false, message: '您已有待处理的邀请，请等待对方接受或先取消' }
        }

        let inviteCode = generateInviteCode()
        // 确保邀请码唯一
        let codeExists = true
        while (codeExists) {
          const check = await db.collection('partnership')
            .where({ inviteCode, status: _.in(['pending', 'active']) })
            .count()
          if (check.total === 0) codeExists = false
          else inviteCode = generateInviteCode()
        }

        const partnership = {
          mode,
          inviteCode,
          status: 'pending',
          members: [{
            openid,
            nickName: nickName || '',
            avatarUrl: avatarUrl || '',
            joinedAt: db.serverDate()
          }],
          createdAt: db.serverDate()
        }

        const res = await db.collection('partnership').add({ data: partnership })
        return {
          success: true,
          data: {
            partnershipId: res._id,
            inviteCode,
            mode
          }
        }
      }

      // ========== 加入关系 ==========
      case 'join': {
        const { inviteCode, nickName, avatarUrl } = event
        if (!inviteCode || !nickName) {
          return { success: false, message: '参数不完整' }
        }

        // 查找待接受的邀请
        const partnerResult = await db.collection('partnership')
          .where({
            inviteCode: inviteCode.toUpperCase(),
            status: 'pending'
          })
          .get()

        if (partnerResult.data.length === 0) {
          return { success: false, message: '邀请码无效或已过期' }
        }

        const partner = partnerResult.data[0]

        // TODO: 上线前恢复此限制！测试阶段注释掉以支持单微信号调试
        // if (partner.members[0].openid === openid) {
        //   return { success: false, message: '不能接受自己发出的邀请' }
        // }

        // 检查自己是否已有活跃关系
        const myActive = await db.collection('partnership')
          .where({
            status: 'active',
            'members.openid': openid
          })
          .get()
        if (myActive.data.length > 0) {
          return { success: false, message: '您已有亲密关系，请先解绑' }
        }

        // 检查情侣模式只能2人
        if (partner.mode === 'couple' && partner.members.length >= 2) {
          return { success: false, message: '情侣关系最多2人' }
        }
        // 家庭模式最多6人
        if (partner.mode === 'family' && partner.members.length >= 6) {
          return { success: false, message: '家庭模式最多6人' }
        }

        // 加入
        const newMember = {
          openid,
          nickName: nickName || '',
          avatarUrl: avatarUrl || '',
          joinedAt: db.serverDate()
        }

        await db.collection('partnership').doc(partner._id).update({
          data: {
            members: _.push(newMember),
            status: 'active',
            activatedAt: db.serverDate()
          }
        })

        return { success: true, message: '绑定成功 💕' }
      }

      // ========== 获取我的关系 ==========
      case 'get': {
        const result = await db.collection('partnership')
          .where({
            status: 'active',
            'members.openid': openid
          })
          .get()

        if (result.data.length === 0) {
          // 也检查是否有自己发起的待处理邀请
          const pending = await db.collection('partnership')
            .where({
              status: 'pending',
              'members.0.openid': openid
            })
            .get()
          if (pending.data.length > 0) {
            const p = pending.data[0]
            // 计算天数（从创建到激活）
            return {
              success: true,
              data: {
                partnershipId: p._id,
                mode: p.mode,
                status: 'pending',
                inviteCode: p.inviteCode,
                members: p.members,
                days: 0
              }
            }
          }
          return { success: true, data: null }
        }

        const partner = result.data[0]
        // 计算在一起天数
        const activatedAt = partner.activatedAt ? new Date(partner.activatedAt) : new Date()
        const now = new Date()
        const days = Math.floor((now - activatedAt) / (1000 * 60 * 60 * 24))

        // 计算共同收藏数
        const sharedFav = await getSharedFavorites(partner._id, partner.members.map(m => m.openid))

        return {
          success: true,
          data: {
            partnershipId: partner._id,
            mode: partner.mode,
            status: 'active',
            inviteCode: partner.inviteCode,
            members: partner.members,
            days,
            sharedFavCount: sharedFav.length
          }
        }
      }

      // ========== 获取对方今日菜单 ==========
      case 'getPartnerMenu': {
        const { partnerId } = event
        if (!partnerId) {
          return { success: false, message: '缺少参数' }
        }

        // 验证用户属于该关系
        const partner = await db.collection('partnership').doc(partnerId).get()
        if (!partner.data || partner.data.status !== 'active') {
          return { success: false, message: '关系不存在' }
        }

        const memberIds = partner.data.members.map(m => m.openid)
        if (!memberIds.includes(openid)) {
          return { success: false, message: '无权访问' }
        }

        // 获取对方 openid
        const partnerOpenIds = memberIds.filter(id => id !== openid)
        if (partnerOpenIds.length === 0) {
          return { success: true, data: [] }
        }

        const today = new Date().toISOString().split('T')[0]
        const menus = []

        for (const pid of partnerOpenIds) {
          const menuResult = await db.collection('userMenu')
            .where({ userId: pid, date: today })
            .get()

          if (menuResult.data.length > 0) {
            const menu = menuResult.data[0]
            const meals = menu.meals || {}
            const memberInfo = partner.data.members.find(m => m.openid === pid)

            const menuData = {
              member: memberInfo || { nickName: 'TA', avatarUrl: '' },
              meals: {}
            }

            for (const mealType of ['breakfast', 'lunch', 'dinner', 'snack']) {
              const recipeIds = meals[mealType] || []
              if (recipeIds.length > 0) {
                const recipes = await db.collection('recipes')
                  .where({ _id: _.in(recipeIds) })
                  .get()
                menuData.meals[mealType] = recipes.data
              } else {
                menuData.meals[mealType] = []
              }
            }
            menus.push(menuData)
          }
        }

        return { success: true, data: menus }
      }

      // ========== 获取共享收藏 ==========
      case 'getSharedFavorites': {
        const { partnerId } = event
        if (!partnerId) {
          return { success: false, message: '缺少参数' }
        }

        const partner = await db.collection('partnership').doc(partnerId).get()
        if (!partner.data || partner.data.status !== 'active') {
          return { success: false, message: '关系不存在' }
        }

        const memberIds = partner.data.members.map(m => m.openid)
        if (!memberIds.includes(openid)) {
          return { success: false, message: '无权访问' }
        }

        const shared = await getSharedFavorites(partnerId, memberIds)

        // 获取菜谱详情
        if (shared.length === 0) {
          return { success: true, data: [] }
        }

        const recipeIds = shared.map(f => f.recipeId)
        const recipes = await db.collection('recipes')
          .where({ _id: _.in(recipeIds) })
          .get()

        const recipeMap = {}
        recipes.data.forEach(r => { recipeMap[r._id] = r })

        return {
          success: true,
          data: shared
            .filter(f => recipeMap[f.recipeId])
            .map(f => ({
              ...recipeMap[f.recipeId],
              favoritedBy: f.favoritedBy
            }))
        }
      }

      // ========== 解绑 ==========
      case 'dissolve': {
        const { partnerId } = event
        if (!partnerId) {
          return { success: false, message: '缺少参数' }
        }

        // 验证
        const partner = await db.collection('partnership').doc(partnerId).get()
        if (!partner.data || partner.data.status !== 'active') {
          return { success: false, message: '关系不存在' }
        }

        const memberIds = partner.data.members.map(m => m.openid)
        if (!memberIds.includes(openid)) {
          return { success: false, message: '无权操作' }
        }

        await db.collection('partnership').doc(partnerId).update({
          data: {
            status: 'dissolved',
            dissolvedAt: db.serverDate()
          }
        })

        return { success: true, message: '已解除关系' }
      }

      // ========== 取消待处理的邀请 ==========
      case 'cancelInvite': {
        const { partnerId } = event
        if (!partnerId) {
          return { success: false, message: '缺少参数' }
        }

        const partner = await db.collection('partnership').doc(partnerId).get()
        if (!partner.data || partner.data.status !== 'pending') {
          return { success: false, message: '邀请不存在或已处理' }
        }

        if (partner.data.members[0].openid !== openid) {
          return { success: false, message: '只能取消自己发起的邀请' }
        }

        await db.collection('partnership').doc(partnerId).update({
          data: { status: 'cancelled' }
        })

        return { success: true, message: '已取消邀请' }
      }

      default:
        return { success: false, message: '未知操作: ' + action }
    }
  } catch (err) {
    console.error('partnership 云函数错误', err)
    return { success: false, message: '操作失败', error: err.message || err }
  }
}

// 辅助函数：获取共同收藏
async function getSharedFavorites(partnershipId, memberIds) {
  const allFavs = []
  for (const mid of memberIds) {
    const favs = await db.collection('userFavorites')
      .where({ userId: mid })
      .limit(100)
      .get()
    favs.data.forEach(f => {
      allFavs.push({ recipeId: f.recipeId, userId: mid })
    })
  }

  // 找出被多人收藏的菜谱
  const favCount = {}
  const favBy = {}
  allFavs.forEach(f => {
    favCount[f.recipeId] = (favCount[f.recipeId] || 0) + 1
    if (!favBy[f.recipeId]) favBy[f.recipeId] = []
    favBy[f.recipeId].push(f.userId)
  })

  // 2人及以上收藏的才算共同收藏
  return Object.keys(favCount)
    .filter(id => favCount[id] >= 2)
    .map(id => ({ recipeId: id, favoritedBy: favBy[id] }))
}
