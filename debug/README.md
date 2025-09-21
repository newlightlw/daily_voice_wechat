# 微信同声传译插件调试系统

## 📋 系统概述

本调试系统专为解决微信小程序中同声传译插件的语音转文字功能问题而设计。系统提供了全面的诊断工具、测试页面和调试指南，帮助开发者和用户快速定位并解决问题。

## 🏗️ 系统架构

```
debug/
├── wechat-si-debug.js     # 核心调试工具类
├── user-guide.md          # 用户调试指南
└── README.md              # 系统说明文档

pages/
├── debug/                 # 完整调试工具页面
│   ├── debug.js
│   ├── debug.wxml
│   └── debug.wxss
└── test/                  # 简化测试页面
    ├── test.js
    ├── test.wxml
    └── test.wxss
```

## 🔧 核心组件

### 1. WechatSIDebugger (调试工具类)

**位置**: `debug/wechat-si-debug.js`

**功能**:
- 插件配置检查
- 录音权限验证
- 测试录音创建
- 音频文件处理
- 插件API调用测试
- 详细日志记录
- 错误诊断和建议生成

**主要方法**:
```javascript
// 运行完整诊断
WechatSIDebugger.runFullDiagnostic()

// 检查插件配置
WechatSIDebugger.checkPluginConfig()

// 检查录音权限
WechatSIDebugger.checkRecordPermission()

// 创建测试录音
WechatSIDebugger.createTestRecording()

// 测试音频处理
WechatSIDebugger.testAudioFileProcessing(audioPath)

// 测试插件API
WechatSIDebugger.testPluginAPI(base64Audio)
```

### 2. 完整调试页面

**位置**: `pages/debug/`

**特性**:
- 系统信息显示
- 完整诊断流程
- 单独功能测试
- 实时日志查看
- 建议和解决方案
- 调试报告导出

**适用场景**:
- 深度问题诊断
- 开发调试
- 技术支持

### 3. 简化测试页面

**位置**: `pages/test/`

**特性**:
- 快速状态检查
- 一键完整测试
- 简洁的结果显示
- 基础日志查看

**适用场景**:
- 用户自助检测
- 快速验证
- 问题初步排查

## 🚀 使用方法

### 方法1: 主页面入口
1. 在主页面右上角点击 🔧 图标
2. 选择进入完整调试工具或简化测试

### 方法2: 直接导航
```javascript
// 完整调试工具
wx.navigateTo({
  url: '/pages/debug/debug'
});

// 简化测试页面
wx.navigateTo({
  url: '/pages/test/test'
});
```

### 方法3: 代码集成
```javascript
// 引入调试工具
const WechatSIDebugger = require('../debug/wechat-si-debug.js');

// 在代码中使用
async function debugSpeechToText() {
  try {
    const result = await WechatSIDebugger.runFullDiagnostic();
    console.log('诊断结果:', result);
  } catch (error) {
    console.error('诊断失败:', error);
  }
}
```

## 🔍 诊断流程

### 完整诊断步骤

1. **插件配置检查**
   - 验证 `app.json` 配置
   - 检查插件版本和provider
   - 尝试加载插件

2. **录音权限验证**
   - 检查权限授权状态
   - 验证权限可用性

3. **测试录音创建**
   - 自动录制测试音频
   - 验证录音功能

4. **音频文件处理**
   - 文件读取测试
   - 格式转换验证
   - base64编码检查

5. **插件API调用**
   - 多种参数组合测试
   - API响应验证
   - 结果解析检查

### 问题诊断矩阵

| 问题类型 | 症状 | 可能原因 | 解决方案 |
|---------|------|----------|----------|
| 插件加载失败 | ❌ 插件配置 | 配置错误、版本不兼容 | 检查app.json配置 |
| 权限问题 | ❌ 录音权限 | 权限未授予 | 重新授权录音权限 |
| 录音失败 | ❌ 测试录音 | 设备问题、权限问题 | 检查设备和权限 |
| 文件处理失败 | ❌ 音频处理 | 文件损坏、格式问题 | 重新录制音频 |
| API调用失败 | ❌ 插件API | 网络问题、服务异常 | 检查网络和重试 |

## 📊 日志系统

### 日志级别
- **DEBUG**: 详细调试信息
- **INFO**: 一般操作信息
- **WARN**: 警告信息
- **ERROR**: 错误信息

### 日志格式
```javascript
{
  timestamp: '2024-01-01T12:00:00.000Z',
  level: 'info',
  message: '插件加载成功',
  data: { /* 相关数据 */ }
}
```

### 日志管理
```javascript
// 添加日志
WechatSIDebugger.log('info', '操作成功', { result: data });

// 获取日志
const logs = WechatSIDebugger.getLogs();

// 清空日志
WechatSIDebugger.clearLogs();
```

## 🛠️ 配置要求

### 必需配置

**app.json**:
```json
{
  "plugins": {
    "WechatSI": {
      "version": "0.3.5",
      "provider": "wx069ba97219f66d99"
    }
  },
  "permission": {
    "scope.record": {
      "desc": "需要录音权限来记录语音内容"
    }
  }
}
```

### 系统要求
- 微信版本: 7.0.0+
- 小程序基础库: 2.1.0+
- 支持平台: iOS, Android

### 功能限制
- 音频文件大小: ≤ 1MB
- 录音时长: ≤ 60秒
- 支持格式: MP3
- 采样率: 16000Hz

## 🔧 开发指南

### 集成调试工具

1. **复制调试文件**
   ```bash
   cp -r debug/ your-project/debug/
   cp -r pages/debug/ your-project/pages/debug/
   cp -r pages/test/ your-project/pages/test/
   ```

2. **注册页面**
   在 `app.json` 中添加页面路径：
   ```json
   {
     "pages": [
       "pages/debug/debug",
       "pages/test/test"
     ]
   }
   ```

3. **添加入口**
   在需要的页面添加调试入口按钮。

### 自定义配置

```javascript
// 修改调试配置
WechatSIDebugger.config = {
  enableDetailedLog: true,
  logLevel: 'debug',
  maxLogEntries: 100,
  testAudioDuration: 3000
};
```

### 扩展功能

```javascript
// 添加自定义测试
WechatSIDebugger.customTest = async function() {
  // 自定义测试逻辑
};

// 添加自定义日志处理
WechatSIDebugger.onLog = function(logEntry) {
  // 自定义日志处理
};
```

## 📈 性能优化

### 调试工具优化
- 日志数量限制（默认100条）
- 异步操作超时控制
- 内存使用监控
- 批量操作优化

### 生产环境建议
- 移除调试页面
- 禁用详细日志
- 保留核心诊断功能

## 🐛 故障排除

### 常见问题

1. **调试工具无法加载**
   - 检查文件路径
   - 确认页面注册
   - 验证依赖关系

2. **权限检查失败**
   - 确认权限配置
   - 检查API调用
   - 验证用户授权

3. **测试录音失败**
   - 检查设备兼容性
   - 确认录音权限
   - 验证录音参数

### 调试技巧

1. **启用详细日志**
   ```javascript
   WechatSIDebugger.config.enableDetailedLog = true;
   WechatSIDebugger.config.logLevel = 'debug';
   ```

2. **导出调试报告**
   ```javascript
   const report = WechatSIDebugger.generateDebugReport();
   console.log(JSON.stringify(report, null, 2));
   ```

3. **单步调试**
   ```javascript
   // 逐步执行诊断
   const pluginResult = await WechatSIDebugger.checkPluginConfig();
   const permissionResult = await WechatSIDebugger.checkRecordPermission();
   // ...
   ```

## 📞 技术支持

### 问题反馈
当遇到问题时，请提供：
1. 完整的调试报告
2. 系统环境信息
3. 详细的问题描述
4. 复现步骤

### 联系方式
- 开发团队: [联系信息]
- 技术文档: [文档链接]
- 问题追踪: [Issue链接]

---

**版本**: 1.0.0  
**更新时间**: 2024-01-01  
**维护者**: 开发团队