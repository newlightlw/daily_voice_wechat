# AI日报撰写微信小程序

一款基于微信小程序的AI日报撰写工具，帮助用户通过语音记录日常工作内容，并利用阿里云通义千问AI技术自动生成专业的日报。

## 功能特性

### 🎤 语音记录
- 支持长按录音和点击录音两种方式
- 集成微信语音转文字功能
- 实时显示转写结果
- 支持语音播放、编辑和删除

### 🤖 AI日报生成
- 基于阿里云通义千问大模型
- 智能分析语音记录内容
- 自动生成结构化日报
- 支持自定义提示词模板

### 📅 历史记录管理
- 日历形式展示历史记录
- 按日期查看语音记录和日报
- 支持日报编辑和重新生成

### 👤 个人中心
- 用户信息管理
- 提示词模板管理
- 使用统计查看
- 数据导出功能

## 技术架构

- **前端**: 微信小程序原生开发
- **后端**: 微信云开发（云函数 + 云数据库 + 云存储）
- **AI服务**: 阿里云通义千问API
- **数据库**: 微信云开发数据库（NoSQL）

## 项目结构

```
daily_voice_wechat3/
├── pages/                    # 页面文件
│   ├── index/               # 首页（语音记录）
│   ├── calendar/            # 日历页面
│   ├── profile/             # 个人中心
│   └── report/              # 日报详情
├── cloudfunctions/          # 云函数
│   ├── saveVoiceRecord/     # 保存语音记录
│   ├── generateDailyReport/ # 生成日报
│   ├── getRecordsByDate/    # 获取记录数据
│   ├── deleteVoiceRecord/   # 删除语音记录
│   ├── getUserProfile/      # 获取用户配置
│   ├── updateUserProfile/   # 更新用户配置
│   └── getUsageStats/       # 获取使用统计
├── utils/                   # 工具函数
│   ├── util.js             # 通用工具函数
│   └── api.js              # API封装
├── config/                  # 配置文件
│   └── config.js           # 应用配置
├── app.js                   # 小程序入口文件
├── app.json                 # 小程序配置
├── app.wxss                 # 全局样式
└── project.config.json      # 项目配置
```

## 配置说明

### 1. 微信小程序配置

在 `project.config.json` 中配置您的小程序信息：

```json
{
  "appid": "your-miniprogram-appid",
  "projectname": "AI日报助手"
}
```

### 2. 微信云开发配置

在 `app.js` 中配置云开发环境：

```javascript
wx.cloud.init({
  env: 'your-cloud-env-id', // 替换为您的云开发环境ID
  traceUser: true,
});
```

### 3. 阿里云通义千问API配置

**重要：** 需要在云函数环境变量中配置阿里云API密钥

#### 步骤1：获取阿里云API密钥

1. 登录 [阿里云控制台](https://ecs.console.aliyun.com/)
2. 进入 **访问控制** > **用户** > **AccessKey管理**
3. 创建AccessKey，获得：
   - `AccessKey ID`（作为API Key）
   - `AccessKey Secret`（作为Secret Key）

#### 步骤2：开通通义千问服务

1. 进入 [阿里云模型服务灵积](https://dashscope.console.aliyun.com/)
2. 开通通义千问服务
3. 确认可以使用 `qwen-turbo` 模型

#### 步骤3：配置云函数环境变量

在微信开发者工具中，为 `generateDailyReport` 云函数配置环境变量：

1. 右键点击 `cloudfunctions/generateDailyReport` 文件夹
2. 选择 **云函数配置**
3. 在环境变量中添加：
   ```
   ALICLOUD_API_KEY = your-access-key-id
   ```

#### 步骤4：更新配置文件

在 `config/config.js` 中更新配置：

```javascript
module.exports = {
  // 阿里云API配置
  alicloud: {
    // 在云函数中通过环境变量获取
    apiKey: 'YOUR_ALICLOUD_API_KEY',
    secretKey: 'YOUR_ALICLOUD_SECRET_KEY', 
    endpoint: 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation',
    model: 'qwen-turbo'
  },
  
  // 云开发环境配置
  cloud: {
    envId: 'your-cloud-env-id' // 替换为您的云开发环境ID
  }
};
```

### 4. 数据库集合创建

在微信云开发控制台创建以下数据库集合：

#### voiceRecords（语音记录）
```javascript
{
  "_id": "自动生成",
  "_openid": "用户openid",
  "audioUrl": "语音文件云存储URL",
  "transcription": "语音转文字内容",
  "duration": "语音时长",
  "recordDate": "记录日期（YYYY-MM-DD）",
  "recordTime": "记录时间（HH:mm:ss）",
  "createTime": "创建时间"
}
```

#### dailyReports（日报）
```javascript
{
  "_id": "自动生成",
  "_openid": "用户openid",
  "reportDate": "日报日期（YYYY-MM-DD）",
  "content": "日报内容",
  "recordIds": ["关联的语音记录ID数组"],
  "createTime": "创建时间",
  "updateTime": "更新时间"
}
```

#### userProfiles（用户配置）
```javascript
{
  "_id": "自动生成",
  "_openid": "用户openid",
  "realName": "真实姓名",
  "department": "部门",
  "position": "职位",
  "customPrompt": "自定义日报生成提示词",
  "updateTime": "更新时间"
}
```

#### userStats（使用统计）
```javascript
{
  "_id": "自动生成",
  "_openid": "用户openid",
  "recordDays": "记录天数",
  "totalRecords": "总记录数",
  "reportCount": "日报数量",
  "totalDuration": "总录音时长",
  "recordDates": ["记录日期数组"],
  "createTime": "创建时间",
  "updateTime": "更新时间"
}
```

## 部署步骤

### 1. 环境准备

1. 安装微信开发者工具
2. 注册微信小程序账号
3. 开通微信云开发服务
4. 注册阿里云账号并开通通义千问服务

### 2. 项目配置

1. 克隆项目到本地
2. 用微信开发者工具打开项目
3. 配置小程序AppID
4. 配置云开发环境ID
5. 配置阿里云API密钥

### 3. 云函数部署

1. 在微信开发者工具中，右键每个云函数文件夹
2. 选择 **上传并部署：云端安装依赖**
3. 等待部署完成

### 4. 数据库初始化

1. 在云开发控制台创建数据库集合
2. 设置集合权限（建议设置为仅创建者可读写）

### 5. 测试验证

1. 在开发者工具中预览小程序
2. 测试语音录制功能
3. 测试AI日报生成功能
4. 验证数据存储和查询

## 使用说明

### 录制语音
1. 打开小程序首页
2. 长按或点击录音按钮开始录音
3. 录音完成后自动转换为文字
4. 可以编辑、播放或删除录音

### 生成日报
1. 在首页点击"生成今日日报"按钮
2. AI将分析当天所有语音记录
3. 自动生成结构化日报内容
4. 可以编辑和分享日报

### 查看历史
1. 切换到日历页面
2. 点击有记录的日期
3. 查看该日的语音记录和日报
4. 支持重新生成日报

### 个人设置
1. 进入个人中心页面
2. 设置个人信息和职位
3. 自定义日报生成提示词
4. 查看使用统计数据

## 注意事项

1. **API配置**：确保正确配置阿里云API密钥，否则AI功能无法使用
2. **权限设置**：录音功能需要用户授权麦克风权限
3. **网络环境**：AI生成功能需要网络连接
4. **存储空间**：语音文件会占用云存储空间，注意容量管理
5. **成本控制**：阿里云API调用会产生费用，建议设置用量监控

## 常见问题

### Q: AI生成功能不工作？
A: 请检查阿里云API密钥配置是否正确，确保已开通通义千问服务。

### Q: 语音转文字不准确？
A: 建议在安静环境下录音，说话清晰，避免方言和口音过重。

### Q: 云函数调用失败？
A: 检查云开发环境是否正确配置，云函数是否成功部署。

### Q: 数据无法保存？
A: 确认数据库集合已创建，权限设置正确。

## 技术支持

如有技术问题，请参考：
- [微信小程序开发文档](https://developers.weixin.qq.com/miniprogram/dev/framework/)
- [微信云开发文档](https://developers.weixin.qq.com/miniprogram/dev/wxcloud/basis/getting-started.html)
- [阿里云通义千问文档](https://help.aliyun.com/zh/dashscope/)

## 版本信息

- 版本：v1.0.0
- 更新时间：2024年1月
- 兼容性：微信基础库 2.19.4+

---

**开发团队**：AI日报助手开发组  
**技术栈**：微信小程序 + 云开发 + 阿里云AI