// 云函数入口文件
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();

// 云函数入口函数
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { recordId } = event;
  
  try {
    // 参数验证
    if (!recordId) {
      return {
        success: false,
        message: '记录ID不能为空'
      };
    }
    
    // 先获取记录信息，确保是当前用户的记录
    const recordResult = await db.collection('voiceRecords')
      .doc(recordId)
      .get();
    
    if (!recordResult.data) {
      return {
        success: false,
        message: '记录不存在'
      };
    }
    
    // 检查记录所有者
    if (recordResult.data._openid !== wxContext.OPENID) {
      return {
        success: false,
        message: '无权限删除此记录'
      };
    }
    
    // 删除云存储中的音频文件
    if (recordResult.data.audioUrl) {
      try {
        await cloud.deleteFile({
          fileList: [recordResult.data.audioUrl]
        });
      } catch (fileError) {
        console.warn('删除音频文件失败:', fileError);
        // 文件删除失败不影响记录删除
      }
    }
    
    // 删除数据库记录
    await db.collection('voiceRecords').doc(recordId).remove();
    
    // 更新用户统计信息
    await updateUserStats(wxContext.OPENID, 'delete_record');
    
    return {
      success: true,
      message: '记录删除成功'
    };
    
  } catch (error) {
    console.error('删除语音记录失败:', error);
    return {
      success: false,
      message: '删除失败：' + error.message
    };
  }
};

// 更新用户统计信息
async function updateUserStats(openid, type) {
  try {
    const statsCollection = db.collection('userStats');
    
    // 查找用户统计记录
    const statsResult = await statsCollection.where({
      _openid: openid
    }).get();
    
    if (statsResult.data.length > 0) {
      // 更新现有统计
      const stats = statsResult.data[0];
      const updateData = {
        updateTime: new Date()
      };
      
      if (type === 'delete_record') {
        updateData.totalRecords = Math.max((stats.totalRecords || 0) - 1, 0);
      }
      
      await statsCollection.doc(stats._id).update({
        data: updateData
      });
    }
  } catch (error) {
    console.error('更新用户统计失败:', error);
  }
}