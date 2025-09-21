# AI日报微信小程序技术架构文档

## 1. 架构设计

```mermaid
graph TD
    A[微信小程序前端] --> B[微信API服务]
    A --> C[云开发后端]
    C --> D[云数据库]
    C --> E[云存储]
    C --> F[阿里云通义千问API]
    
    subgraph "前端层"
        A
    end
    
    subgraph "微信服务层"
        B
    end
    
    subgraph "后端服务层"
        C
        D
        E
    end
    
    subgraph "外部服务"
        F
    end
```

## 2. 技术描述

* 前端：微信小程序原生开发 + WeUI组件库

* 后端：微信云开发（云函数 + 云数据库 + 云存储）

* 数据库：微信云开发数据库（NoSQL）

* 外部API：阿里云通义千问API

## 3. 路由定义

| 路由                       | 用途               |
| ------------------------ | ---------------- |
| /pages/index/index       | 首页，语音记录和日报生成功能   |
| /pages/calendar/calendar | 日历页面，历史记录查看      |
| /pages/profile/profile   | 个人中心，用户信息和设置管理   |
| /pages/report/report     | 日报详情页面，显示和编辑日报内容 |

## 4. API定义

### 4.1 核心API

**语音记录相关**

```
云函数：saveVoiceRecord
```

请求参数：

| 参数名称          | 参数类型   | 是否必需 | 描述         |
| ------------- | ------ | ---- | ---------- |
| audioUrl      | string | true | 语音文件云存储URL |
| transcription | string | true | 语音转文字结果    |
| duration      | number | true | 语音时长（秒）    |
| recordTime    | string | true | 记录时间       |

响应参数：

| 参数名称     | 参数类型    | 描述     |
| -------- | ------- | ------ |
| success  | boolean | 操作是否成功 |
| recordId | string  | 记录ID   |

**日报生成相关**

```
云函数：generateDailyReport
```

请求参数：

| 参数名称         | 参数类型   | 是否必需  | 描述               |
| ------------ | ------ | ----- | ---------------- |
| date         | string | true  | 日期（YYYY-MM-DD格式） |
| customPrompt | string | false | 自定义提示词           |

响应参数：

| 参数名称          | 参数类型    | 描述      |
| ------------- | ------- | ------- |
| success       | boolean | 生成是否成功  |
| reportContent | string  | 生成的日报内容 |
| reportId      | string  | 日报记录ID  |

**历史记录查询**

```
云函数：getRecordsByDate
```

请求参数：

| 参数名称 | 参数类型   | 是否必需 | 描述   |
| ---- | ------ | ---- | ---- |
| date | string | true | 查询日期 |

响应参数：

| 参数名称    | 参数类型   | 描述     |
| ------- | ------ | ------ |
| records | array  | 语音记录列表 |
| report  | object | 日报内容   |

## 5. 服务架构图

```mermaid
graph TD
    A[小程序前端] --> B[云函数层]
    B --> C[业务逻辑层]
    C --> D[数据访问层]
    D --> E[(云数据库)]
    C --> F[外部API层]
    F --> G[阿里云通义千问]
    
    subgraph 微信云开发
        B
        C
        D
        E
    end
```

## 6. 数据模型

### 6.1 数据模型定义

```mermaid
erDiagram
    USER ||--o{ VOICE_RECORD : creates
    USER ||--o{ DAILY_REPORT : generates
    USER ||--|| USER_PROFILE : has
    VOICE_RECORD ||--o| DAILY_REPORT : belongs_to
    
    USER {
        string openid PK
        string nickName
        string avatarUrl
        datetime createTime
        datetime updateTime
    }
    
    VOICE_RECORD {
        string _id PK
        string openid FK
        string audioUrl
        string transcription
        number duration
        string recordDate
        datetime createTime
    }
    
    DAILY_REPORT {
        string _id PK
        string openid FK
        string reportDate
        string content
        array recordIds
        datetime createTime
        datetime updateTime
    }
    
    USER_PROFILE {
        string _id PK
        string openid FK
        string realName
        string department
        string position
        string customPrompt
        datetime updateTime
    }
```

### 6.2 数据定义语言

**用户表 (users)**

```javascript
// 云数据库集合：users
{
  "_id": "自动生成",
  "_openid": "用户openid，自动获取",
  "nickName": "用户昵称",
  "avatarUrl": "用户头像URL",
  "createTime": "创建时间",
  "updateTime": "更新时间"
}

// 索引
db.collection('users').createIndex({
  "_openid": 1
})
```

**语音记录表 (voiceRecords)**

```javascript
// 云数据库集合：voiceRecords
{
  "_id": "自动生成",
  "_openid": "用户openid",
  "audioUrl": "语音文件云存储URL",
  "transcription": "语音转文字内容",
  "duration": "语音时长（秒）",
  "recordDate": "记录日期（YYYY-MM-DD）",
  "createTime": "创建时间"
}

// 索引
db.collection('voiceRecords').createIndex({
  "_openid": 1,
  "recordDate": -1
})
```

**日报表 (dailyReports)**

```javascript
// 云数据库集合：dailyReports
{
  "_id": "自动生成",
  "_openid": "用户openid",
  "reportDate": "日报日期（YYYY-MM-DD）",
  "content": "日报内容",
  "recordIds": ["关联的语音记录ID数组"],
  "createTime": "创建时间",
  "updateTime": "更新时间"
}

// 索引
db.collection('dailyReports').createIndex({
  "_openid": 1,
  "reportDate": -1
})
```

**用户配置表 (userProfiles)**

```javascript
// 云数据库集合：userProfiles
{
  "_id": "自动生成",
  "_openid": "用户openid",
  "realName": "真实姓名",
  "department": "部门",
  "position": "职位",
  "customPrompt": "自定义日报生成提示词",
  "updateTime": "更新时间"
}

// 索引
db.collection('userProfiles').createIndex({
  "_openid": 1
})
```

**配置文件 (config.js)**

```javascript
// 阿里云通义千问API配置
module.exports = {
  // 阿里云API配置
  alicloud: {
    // 请填写您的阿里云API Key
    apiKey: 'YOUR_ALICLOUD_API_KEY',
    // 请填写您的阿里云Secret Key  
    secretKey: 'YOUR_ALICLOUD_SECRET_KEY',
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

语音记录内容：`
}
```

