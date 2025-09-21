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
    // 获取用户统计信息
    const statsResult = await db.collection('userStats')
      .where({
        _openid: wxContext.OPENID
      })
      .get();
    
    let stats = {
      recordDays: 0,
      totalRecords: 0,
      reportCount: 0,
      totalDuration: '0分钟'
    };
    
    if (statsResult.data.length > 0) {
      const statsData = statsResult.data[0];
      stats = {
        recordDays: statsData.recordDays || 0,
        totalRecords: statsData.totalRecords || 0,
        reportCount: statsData.reportCount || 0,
        totalDuration: statsData.totalDuration || '0分钟',
        recordDates: statsData.recordDates || [],
        createTime: statsData.createTime ? formatDateTime(statsData.createTime) : null,
        updateTime: statsData.updateTime ? formatDateTime(statsData.updateTime) : null
      };
    } else {
      // 如果没有统计记录，尝试从实际数据计算
      const calculatedStats = await calculateStatsFromData(wxContext.OPENID);
      stats = { ...stats, ...calculatedStats };
      
      // 创建统计记录
      if (calculatedStats.totalRecords > 0 || calculatedStats.reportCount > 0) {
        await db.collection('userStats').add({
          data: {
            _openid: wxContext.OPENID,
            ...calculatedStats,
            createTime: new Date(),
            updateTime: new Date()
          }
        });
      }
    }
    
    return {
      success: true,
      stats,
      message: '使用统计获取成功'
    };
    
  } catch (error) {
    console.error('获取使用统计失败:', error);
    return {
      success: false,
      message: '获取失败：' + error.message
    };
  }
};

// 从实际数据计算统计信息
async function calculateStatsFromData(openid) {
  try {
    // 获取所有语音记录
    const recordsResult = await db.collection('voiceRecords')
      .where({
        _openid: openid
      })
      .get();
    
    // 获取所有日报
    const reportsResult = await db.collection('dailyReports')
      .where({
        _openid: openid
      })
      .get();
    
    // 计算记录天数
    const recordDates = [...new Set(recordsResult.data.map(record => record.recordDate))];
    
    // 计算总时长（这里简化处理，实际应该解析duration字段）
    let totalMinutes = 0;
    recordsResult.data.forEach(record => {
      if (record.duration) {
        // 假设duration格式为 "1:30" (分:秒)
        const parts = record.duration.split(':');
        if (parts.length === 2) {
          const minutes = parseInt(parts[0]) || 0;
          const seconds = parseInt(parts[1]) || 0;
          totalMinutes += minutes + Math.round(seconds / 60);
        }
      }
    });
    
    return {
      recordDays: recordDates.length,
      totalRecords: recordsResult.data.length,
      reportCount: reportsResult.data.length,
      totalDuration: `${totalMinutes}分钟`,
      recordDates: recordDates
    };
    
  } catch (error) {
    console.error('计算统计数据失败:', error);
    return {
      recordDays: 0,
      totalRecords: 0,
      reportCount: 0,
      totalDuration: '0分钟',
      recordDates: []
    };
  }
}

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