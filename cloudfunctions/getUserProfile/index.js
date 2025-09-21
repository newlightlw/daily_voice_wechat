// 云函数入口文件
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();

// 云函数入口函数
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  
  try {
    // 获取用户配置信息
    const profileResult = await db.collection('userProfiles')
      .where({
        _openid: wxContext.OPENID
      })
      .get();
    
    let profile = {};
    
    if (profileResult.data.length > 0) {
      const profileData = profileResult.data[0];
      profile = {
        realName: profileData.realName || '',
        department: profileData.department || '',
        position: profileData.position || '',
        customPrompt: profileData.customPrompt || '',
        updateTime: profileData.updateTime ? formatDateTime(profileData.updateTime) : null
      };
    }
    
    return {
      success: true,
      profile,
      message: '用户配置获取成功'
    };
    
  } catch (error) {
    console.error('获取用户配置失败:', error);
    return {
      success: false,
      message: '获取失败：' + error.message
    };
  }
};

// 格式化日期时间
function formatDateTime(date) {
  if (!date) return '';
  
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hour = String(d.getHours()).padStart(2, '0');
  const minute = String(d.getMinutes()).padStart(2, '0');
  const second = String(d.getSeconds()).padStart(2, '0');
  
  return `${year}-${month}-${day} ${hour}:${minute}:${second}`;
}