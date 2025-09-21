// 云函数入口文件
const cloud = require('wx-server-sdk');
const https = require('https');
const crypto = require('crypto');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();

// 阿里云通义千问API配置
const ALICLOUD_CONFIG = {
  apiKey: process.env.ALICLOUD_API_KEY || 'YOUR_ALICLOUD_API_KEY',
  endpoint: 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation',
  model: 'qwen-turbo'
};

// 默认提示词
const DEFAULT_PROMPT = `请根据以下语音记录内容，生成一份专业的工作日报。要求：
1. 总结今日主要工作内容
2. 列出完成的具体任务
3. 说明遇到的问题和解决方案
4. 计划明日工作重点
5. 语言简洁专业，条理清晰

语音记录内容：`;

// 云函数入口函数
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const { date, customPrompt } = event;
  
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
    
    if (recordsResult.data.length === 0) {
      return {
        success: false,
        message: '该日期没有语音记录'
      };
    }
    
    // 获取用户自定义提示词
    let prompt = DEFAULT_PROMPT;
    if (customPrompt) {
      prompt = customPrompt;
    } else {
      // 尝试获取用户配置的提示词
      const profileResult = await db.collection('userProfiles')
        .where({
          _openid: wxContext.OPENID
        })
        .get();
      
      if (profileResult.data.length > 0 && profileResult.data[0].customPrompt) {
        prompt = profileResult.data[0].customPrompt;
      }
    }
    
    // 整理语音记录内容
    const recordsContent = recordsResult.data.map((record, index) => {
      return `${index + 1}. [${record.recordTime}] ${record.transcription}`;
    }).join('\n');
    
    // 构建完整的提示词
    const fullPrompt = prompt + '\n\n' + recordsContent;
    
    // 调用阿里云通义千问API生成日报
    const reportContent = await generateReportWithAI(fullPrompt);
    
    // 检查是否已存在该日期的日报
    const existingReportResult = await db.collection('dailyReports')
      .where({
        _openid: wxContext.OPENID,
        reportDate: date
      })
      .get();
    
    let reportId;
    
    if (existingReportResult.data.length > 0) {
      // 更新现有日报
      const reportDoc = existingReportResult.data[0];
      await db.collection('dailyReports').doc(reportDoc._id).update({
        data: {
          content: reportContent,
          recordIds: recordsResult.data.map(r => r._id),
          updateTime: new Date()
        }
      });
      reportId = reportDoc._id;
    } else {
      // 创建新日报
      const newReportResult = await db.collection('dailyReports').add({
        data: {
          _openid: wxContext.OPENID,
          reportDate: date,
          content: reportContent,
          recordIds: recordsResult.data.map(r => r._id),
          createTime: new Date(),
          updateTime: new Date()
        }
      });
      reportId = newReportResult._id;
    }
    
    // 更新用户统计信息
    await updateUserStats(wxContext.OPENID, 'report');
    
    return {
      success: true,
      reportId,
      reportContent,
      message: '日报生成成功'
    };
    
  } catch (error) {
    console.error('生成日报失败:', error);
    return {
      success: false,
      message: '生成失败：' + error.message
    };
  }
};

// 调用阿里云通义千问API生成日报
async function generateReportWithAI(prompt) {
  return new Promise((resolve, reject) => {
    // 检查API Key配置
    if (!ALICLOUD_CONFIG.apiKey || ALICLOUD_CONFIG.apiKey === 'YOUR_ALICLOUD_API_KEY') {
      // 如果没有配置API Key，返回模拟内容
      const mockReport = `# 工作日报

## 今日主要工作内容
基于语音记录，完成了以下主要工作任务。

## 完成的具体任务
1. 参与项目会议，讨论需求细节
2. 完成代码开发和测试
3. 整理相关文档资料

## 遇到的问题和解决方案
在开发过程中遇到一些技术难点，通过查阅资料和团队讨论得到解决。

## 明日工作计划
1. 继续推进项目开发
2. 完善功能测试
3. 准备项目汇报材料

*注：此为模拟生成的日报内容，请配置阿里云API Key以使用真实的AI生成功能。*`;
      resolve(mockReport);
      return;
    }
    
    const requestData = JSON.stringify({
      model: ALICLOUD_CONFIG.model,
      input: {
        messages: [
          {
            role: 'user',
            content: prompt
          }
        ]
      },
      parameters: {
        max_tokens: 2000,
        temperature: 0.7
      }
    });
    
    const options = {
      hostname: 'dashscope.aliyuncs.com',
      port: 443,
      path: '/api/v1/services/aigc/text-generation/generation',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${ALICLOUD_CONFIG.apiKey}`,
        'Content-Length': Buffer.byteLength(requestData)
      }
    };
    
    const req = https.request(options, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        try {
          const response = JSON.parse(data);
          
          if (response.output && response.output.choices && response.output.choices.length > 0) {
            const content = response.output.choices[0].message.content;
            resolve(content);
          } else {
            reject(new Error('AI响应格式错误'));
          }
        } catch (error) {
          reject(new Error('解析AI响应失败: ' + error.message));
        }
      });
    });
    
    req.on('error', (error) => {
      reject(new Error('请求AI服务失败: ' + error.message));
    });
    
    req.write(requestData);
    req.end();
  });
}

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
      
      if (type === 'report') {
        updateData.reportCount = (stats.reportCount || 0) + 1;
      }
      
      await statsCollection.doc(stats._id).update({
        data: updateData
      });
    } else {
      // 创建新的统计记录
      await statsCollection.add({
        data: {
          _openid: openid,
          totalRecords: 0,
          reportCount: type === 'report' ? 1 : 0,
          recordDays: 0,
          recordDates: [],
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