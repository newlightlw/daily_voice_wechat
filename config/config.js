// 阿里云通义千问API配置
module.exports = {
  // 阿里云API配置
  alicloud: {
    // 请填写您的阿里云API Key
    apiKey: 'sk-a4409c73243247b6a04e907eb29b12aa',
    // 请填写您的阿里云Secret Key  
    secretKey: 'YZz7X8saHh9Dgl9b8u3Pa2dDD8uWTS',
    // 通义千问API端点
    endpoint: 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation',
    // 模型名称
    model: 'qwen-turbo'
  },
  
  // 默认日报生成提示词
  defaultPrompt: `请根据以下语音记录内容，生成一份专业的工作日报。要求：
1. 总结今日主要工作内容
2. 列出完成的具体任务
3. 说明遇到的问题和解决方案
4. 计划明日工作重点
5. 语言简洁专业，条理清晰

语音记录内容：`,

  // 云开发环境配置
  cloud: {
    // 请填写您的云开发环境ID
    envId: 'cloud1-9g2e9koyf6e365db'
  },

  // 应用配置
  app: {
    name: 'AI日报助手',
    version: '1.0.0',
    description: 'AI日报撰写微信小程序'
  }
};