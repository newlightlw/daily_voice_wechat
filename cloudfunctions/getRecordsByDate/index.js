// 云函数入口文件
const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();

// 云函数入口函数
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { date } = event;
  
  try {
    // 参数验证
    if (!date) {
      return {
        success: false,
        message: '日期参数不能为空'
      };
    }
    
    // 获取指定日期的语音记录
    const recordsResult = await db.collection('voiceRecords')
      .where({
        _openid: wxContext.OPENID,
        recordDate: date
      })
      .orderBy('createTime', 'asc')
      .get();
    
    // 获取指定日期的日报
    const reportResult = await db.collection('dailyReports')
      .where({
        _openid: wxContext.OPENID,
        reportDate: date
      })
      .get();
    
    // 格式化语音记录数据
    const records = recordsResult.data.map(record => ({
      id: record._id,
      audioUrl: record.audioUrl,
      transcription: record.transcription,
      duration: record.duration,
      recordTime: record.recordTime,
      createTime: formatDateTime(record.createTime),
      isPlaying: false
    }));
    
    // 格式化日报数据
    let report = null;
    if (reportResult.data.length > 0) {
      const reportData = reportResult.data[0];
      report = {
        id: reportData._id,
        content: reportData.content,
        createTime: formatDateTime(reportData.createTime),
        updateTime: reportData.updateTime ? formatDateTime(reportData.updateTime) : null,
        recordIds: reportData.recordIds || []
      };
    }
    
    return {
      success: true,
      records,
      report,
      message: '数据获取成功'
    };
    
  } catch (error) {
    console.error('获取记录数据失败:', error);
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