// 云函数入口文件
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();

// 云函数入口函数
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { realName, department, position, customPrompt } = event;
  
  try {
    // 参数验证
    if (!realName && !department && !position && !customPrompt) {
      return {
        success: false,
        message: '至少需要提供一个更新字段'
      };
    }
    
    // 构建更新数据
    const updateData = {
      updateTime: new Date()
    };
    
    if (realName !== undefined) updateData.realName = realName;
    if (department !== undefined) updateData.department = department;
    if (position !== undefined) updateData.position = position;
    if (customPrompt !== undefined) updateData.customPrompt = customPrompt;
    
    // 查找现有用户配置
    const profileResult = await db.collection('userProfiles')
      .where({
        _openid: wxContext.OPENID
      })
      .get();
    
    if (profileResult.data.length > 0) {
      // 更新现有配置
      const profileId = profileResult.data[0]._id;
      await db.collection('userProfiles').doc(profileId).update({
        data: updateData
      });
    } else {
      // 创建新配置
      updateData._openid = wxContext.OPENID;
      updateData.createTime = new Date();
      
      await db.collection('userProfiles').add({
        data: updateData
      });
    }
    
    return {
      success: true,
      message: '用户配置更新成功'
    };
    
  } catch (error) {
    console.error('更新用户配置失败:', error);
    return {
      success: false,
      message: '更新失败：' + error.message
    };
  }
};