// API服务封装
const app = getApp();

/**
 * 云函数调用封装
 * @param {string} name 云函数名称
 * @param {object} data 请求参数
 * @returns {Promise} 请求结果
 */
function callCloudFunction(name, data = {}) {
  return new Promise((resolve, reject) => {
    wx.cloud.callFunction({
      name,
      data,
      success: res => {
        if (res.result && res.result.success) {
          resolve(res.result);
        } else {
          reject(res.result || { message: '请求失败' });
        }
      },
      fail: err => {
        console.error(`云函数 ${name} 调用失败:`, err);
        reject({ message: '网络请求失败，请检查网络连接' });
      }
    });
  });
}

/**
 * 保存语音记录
 * @param {object} recordData 语音记录数据
 * @returns {Promise} 保存结果
 */
function saveVoiceRecord(recordData) {
  return callCloudFunction('saveVoiceRecord', recordData);
}

/**
 * 获取指定日期的记录
 * @param {string} date 日期 YYYY-MM-DD
 * @returns {Promise} 记录列表
 */
function getRecordsByDate(date) {
  return callCloudFunction('getRecordsByDate', { date });
}

/**
 * 删除语音记录
 * @param {string} recordId 记录ID
 * @returns {Promise} 删除结果
 */
function deleteVoiceRecord(recordId) {
  return callCloudFunction('deleteVoiceRecord', { recordId });
}

/**
 * 生成日报
 * @param {string} date 日期
 * @param {string} customPrompt 自定义提示词
 * @returns {Promise} 生成结果
 */
function generateDailyReport(date, customPrompt) {
  return callCloudFunction('generateDailyReport', { date, customPrompt });
}

/**
 * 获取用户配置
 * @returns {Promise} 用户配置
 */
function getUserProfile() {
  return callCloudFunction('getUserProfile');
}

/**
 * 更新用户配置
 * @param {object} profileData 用户配置数据
 * @returns {Promise} 更新结果
 */
function updateUserProfile(profileData) {
  return callCloudFunction('updateUserProfile', profileData);
}

/**
 * 获取使用统计
 * @returns {Promise} 统计数据
 */
function getUsageStats() {
  return callCloudFunction('getUsageStats');
}

/**
 * 上传语音文件到云存储
 * @param {string} filePath 本地文件路径
 * @returns {Promise} 上传结果
 */
function uploadAudioFile(filePath) {
  return new Promise((resolve, reject) => {
    const cloudPath = `audio/${Date.now()}-${Math.random().toString(36).substr(2, 9)}.mp3`;
    
    wx.cloud.uploadFile({
      cloudPath,
      filePath,
      success: res => {
        resolve({
          success: true,
          fileID: res.fileID,
          cloudPath
        });
      },
      fail: err => {
        console.error('文件上传失败:', err);
        reject({ message: '文件上传失败' });
      }
    });
  });
}

/**
 * 删除云存储文件
 * @param {string} fileID 文件ID
 * @returns {Promise} 删除结果
 */
function deleteCloudFile(fileID) {
  return new Promise((resolve, reject) => {
    wx.cloud.deleteFile({
      fileList: [fileID],
      success: res => {
        resolve({ success: true });
      },
      fail: err => {
        console.error('文件删除失败:', err);
        reject({ message: '文件删除失败' });
      }
    });
  });
}

/**
 * 获取临时文件URL
 * @param {string} fileID 文件ID
 * @returns {Promise} 临时URL
 */
function getTempFileURL(fileID) {
  return new Promise((resolve, reject) => {
    wx.cloud.getTempFileURL({
      fileList: [fileID],
      success: res => {
        if (res.fileList && res.fileList.length > 0) {
          resolve({
            success: true,
            tempFileURL: res.fileList[0].tempFileURL
          });
        } else {
          reject({ message: '获取文件URL失败' });
        }
      },
      fail: err => {
        console.error('获取临时URL失败:', err);
        reject({ message: '获取文件URL失败' });
      }
    });
  });
}

/**
 * 语音转文字（降级处理：微信同声传译插件不支持离线音频识别）
 * @param {string} audioPath 音频文件路径
 * @returns {Promise} 转换结果
 */
function speechToText(audioPath) {
  return new Promise((resolve, reject) => {
    console.log('开始语音转文字，音频路径:', audioPath);
    console.log('注意：微信同声传译插件不支持离线音频文件识别');
    
    // 设置快速超时（因为不进行实际识别）
    const timeoutId = setTimeout(() => {
      console.log('快速返回降级结果');
      resolve({
        success: false,
        result: '[请手动编辑] 语音识别功能暂不可用，请在此处输入录音内容',
        needManualEdit: true
      });
    }, 1000); // 1秒快速返回
    
    const clearTimeoutAndResolve = (result) => {
      clearTimeout(timeoutId);
      console.log('语音转文字成功:', result);
      resolve(result);
    };
    
    const clearTimeoutAndReject = (error) => {
      clearTimeout(timeoutId);
      console.error('语音转文字失败:', error);
      reject(error);
    };
    
    try {
      // 检查音频文件是否存在
      wx.getFileSystemManager().access({
        path: audioPath,
        success: () => {
          console.log('音频文件存在，开始转换');
          // 专注使用微信同声传译插件
          callWechatSIPlugin(audioPath, clearTimeoutAndResolve, clearTimeoutAndReject);
        },
        fail: (err) => {
          console.error('音频文件不存在:', err);
          clearTimeoutAndReject(new Error('音频文件不存在'));
        }
      });
    } catch (error) {
      console.error('语音转文字初始化异常:', error);
      clearTimeoutAndReject(new Error('语音转文字功能异常'));
    }
  });
}

/**
 * 调用微信同声传译插件进行语音转文字
 * @param {string} audioPath 音频文件路径
 * @param {Function} resolve 成功回调
 * @param {Function} reject 失败回调
 */
function callWechatSIPlugin(audioPath, resolve, reject) {
  try {
    console.log('调用微信同声传译插件进行语音转文字');
    
    // 加载插件
    let plugin;
    try {
      plugin = requirePlugin('WechatSI');
      console.log('微信同声传译插件加载成功');
    } catch (pluginErr) {
      console.error('微信同声传译插件加载失败:', pluginErr);
      return reject(new Error('微信同声传译插件加载失败，请检查插件配置'));
    }
    
    // 获取音频文件信息
    wx.getFileSystemManager().stat({
      path: audioPath,
      success: (stats) => {
        console.log('音频文件信息:', {
          size: stats.size,
          path: audioPath
        });
        
        // 检查文件大小（微信同声传译插件限制为1MB）
        if (stats.size > 1024 * 1024) {
          console.error('音频文件过大:', stats.size);
          return reject(new Error('音频文件过大，请录制较短的语音'));
        }
        
        if (stats.size === 0) {
          console.error('音频文件为空');
          return reject(new Error('音频文件为空，请重新录制'));
        }
        
        // 读取音频文件
        wx.getFileSystemManager().readFile({
          filePath: audioPath,
          success: (fileData) => {
            console.log('音频文件读取成功，数据类型:', typeof fileData.data, '大小:', fileData.data.byteLength || fileData.data.length);
            
            // 确保数据格式正确
            let base64Data;
            try {
              if (fileData.data instanceof ArrayBuffer) {
                // ArrayBuffer转base64
                base64Data = wx.arrayBufferToBase64(fileData.data);
                console.log('ArrayBuffer转base64成功，长度:', base64Data.length);
              } else if (typeof fileData.data === 'string') {
                base64Data = fileData.data;
                console.log('已是字符串格式，长度:', base64Data.length);
              } else {
                throw new Error('不支持的音频数据格式');
              }
              
              // 验证base64格式
              if (!base64Data || base64Data.length === 0) {
                throw new Error('base64数据为空');
              }
              
              console.log('准备调用插件API，base64数据长度:', base64Data.length);
              
              // 微信同声传译插件不支持离线音频识别
              // 使用降级处理：提供手动编辑选项
              console.log('微信同声传译插件不支持离线音频文件识别，使用降级处理');
              
              // 检查插件是否支持翻译功能（作为插件可用性验证）
              if (typeof plugin.translate === 'function') {
                console.log('插件基本功能可用，但不支持音频文件识别');
                resolve({
                  success: false,
                  result: '[请手动编辑] 微信同声传译插件不支持离线音频识别，请在此处输入录音内容',
                  needManualEdit: true
                });
              } else {
                console.warn('插件功能不完整');
                resolve({
                  success: false,
                  result: '[请手动编辑] 语音识别功能不可用，请在此处输入录音内容',
                  needManualEdit: true
                });
              }
              
            } catch (formatError) {
              console.error('音频格式处理失败:', formatError);
              reject(new Error('音频格式处理失败'));
            }
          },
          fail: (fileErr) => {
            console.error('读取音频文件失败:', fileErr);
            reject(new Error('读取音频文件失败'));
          }
        });
      },
      fail: (statErr) => {
        console.error('获取音频文件信息失败:', statErr);
        reject(new Error('获取音频文件信息失败'));
      }
    });
    
  } catch (error) {
    console.error('调用微信同声传译插件异常:', error);
    reject(new Error('语音转文字功能异常'));
  }
}



/**
 * 错误处理
 * @param {Error} error 错误对象
 * @param {string} defaultMessage 默认错误消息
 */
function handleError(error, defaultMessage = '操作失败') {
  console.error('API错误:', error);
  
  let message = defaultMessage;
  if (error && error.message) {
    message = error.message;
  }
  
  app.utils.showError(message);
}

/**
 * 请求拦截器 - 显示加载状态
 * @param {string} title 加载提示文字
 */
function showLoading(title = '加载中...') {
  app.utils.showLoading(title);
}

/**
 * 响应拦截器 - 隐藏加载状态
 */
function hideLoading() {
  app.utils.hideLoading();
}

module.exports = {
  callCloudFunction,
  saveVoiceRecord,
  getRecordsByDate,
  deleteVoiceRecord,
  generateDailyReport,
  getUserProfile,
  updateUserProfile,
  getUsageStats,
  uploadAudioFile,
  deleteCloudFile,
  getTempFileURL,
  speechToText,
  callWechatSIPlugin,
  handleError,
  showLoading,
  hideLoading
};