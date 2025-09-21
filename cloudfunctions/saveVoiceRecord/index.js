// 云函数入口文件
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();

// 云函数入口函数
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { audioUrl, transcription, duration, recordTime, recordDate } = event;
  
  try {
    // 参数验证
    if (!audioUrl || !transcription || !duration || !recordTime || !recordDate) {
      return {
        success: false,
        message: '参数不完整'
      };
    }
    
    // 保存语音记录到数据库
    const result = await db.collection('voiceRecords').add({
      data: {
        _openid: wxContext.OPENID,
        audioUrl,
        transcription,
        duration,
        recordTime,
        recordDate,
        createTime: new Date()
      }
    });
    
    // 更新用户统计信息
    await updateUserStats(wxContext.OPENID, 'record');
    
    return {
      success: true,
      recordId: result._id,
      message: '语音记录保存成功'
    };
    
  } catch (error) {
    console.error('保存语音记录失败:', error);
    return {
      success: false,
      message: '保存失败：' + error.message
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
      
      if (type === 'record') {
        updateData.totalRecords = (stats.totalRecords || 0) + 1;
        
        // 更新记录天数（如果今天是新的记录日期）
        const today = new Date().toISOString().split('T')[0];
        const recordDates = stats.recordDates || [];
        if (!recordDates.includes(today)) {
          updateData.recordDates = [...recordDates, today];
          updateData.recordDays = recordDates.length + 1;
        }
      } else if (type === 'report') {
        updateData.reportCount = (stats.reportCount || 0) + 1;
      }
      
      await statsCollection.doc(stats._id).update({
        data: updateData
      });
    } else {
      // 创建新的统计记录
      const today = new Date().toISOString().split('T')[0];
      await statsCollection.add({
        data: {
          _openid: openid,
          totalRecords: type === 'record' ? 1 : 0,
          reportCount: type === 'report' ? 1 : 0,
          recordDays: type === 'record' ? 1 : 0,
          recordDates: type === 'record' ? [today] : [],
          totalDuration: '0分钟',
          createTime: new Date(),
          updateTime: new Date()
        }
      });
    }
  } catch (error) {
    console.error('更新用户统计失败:', error);
  }
}