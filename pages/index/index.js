// pages/index/index.js
const app = getApp();
const util = require('../../utils/util');
const api = require('../../utils/api');

Page({
  data: {
    currentDate: '',
    currentWeekday: '',
    todayRecords: [],
    isRecording: false,
    recordDuration: 0,
    recordingDuration: 0,
    recordingStatus: '点击开始录音',
    realtimeText: '', // 实时识别文字
    currentTranscription: '',
    isGenerating: false,
    isLoading: false,
    loadingText: '加载中...',
    showEditModal: false,
    editText: '',
    editRecordId: '',
    recordStartTime: null,
    recordTimer: null,
    recorderManager: null,
    audioContext: null,
    currentPlayingId: null
  },

  onLoad() {
    this.initPage();
    this.initRecorder();
    this.loadTodayRecords();
  },

  onShow() {
    this.updateCurrentDate();
    this.loadTodayRecords();
  },

  onUnload() {
    this.cleanup();
  },
  
  // 页面清理
  cleanup() {
    console.log('页面清理开始');
    
    // 停止录音（如果正在录音）
    if (this.data.isRecording && this.data.recorderManager) {
      this.data.recorderManager.stop();
    }
    
    // 清理录音管理器
    this.cleanupRecorderManager();
    
    // 重置录音状态
    this.resetRecordingState();
    
    // 停止当前播放
    if (this.data.currentPlayingId) {
      this.stopPlayback();
    }
    
    console.log('页面清理完成');
  },

  // 打开调试工具
  openDebugTool() {
    wx.navigateTo({
      url: '/pages/debug/debug',
      fail: (error) => {
        console.error('打开调试页面失败:', error);
        wx.showToast({
          title: '打开调试工具失败',
          icon: 'error'
        });
      }
    });
  },

  // 初始化页面
  initPage() {
    this.updateCurrentDate();
  },

  // 更新当前日期显示
  updateCurrentDate() {
    const now = new Date();
    const currentDate = util.formatDate(now, 'MM月DD日');
    const currentWeekday = util.getWeekDay(now);
    
    this.setData({
      currentDate,
      currentWeekday
    });
  },

  // 初始化录音管理器
  initRecorder() {
    // 清理之前的录音管理器（如果存在）
    this.cleanupRecorderManager();
    
    const recorderManager = wx.getRecorderManager();
    
    // 定义事件处理函数（避免重复绑定）
    this.onRecorderStart = () => {
      console.log('录音管理器事件：录音开始');
      this.setData({
        isRecording: true,
        recordDuration: 0,
        currentTranscription: '正在录音...',
        recordingStatus: '录音中...'
      });
      
      // 开始计时
      this.startRecordTimer();
      
      console.log('录音状态已更新为：录音中');
    };

    this.onRecorderStop = (res) => {
      console.log('录音管理器事件：录音结束', res);
      console.log('录音结果检查 - 文件路径:', res.tempFilePath, '时长:', res.duration);
      
      // 立即重置录音状态
      this.resetRecordingState();
      
      if (res.tempFilePath && res.duration > 1000) {
        console.log('录音有效，开始处理录音完成流程');
        this.handleRecordComplete(res);
      } else {
        console.warn('录音无效 - 时间太短或文件路径无效');
        app.utils.showError('录音时间太短，请重新录制');
        this.setData({
          currentTranscription: ''
        });
      }
    };

    this.onRecorderError = (err) => {
      console.error('录音管理器事件：录音错误', err);
      
      // 重置录音状态
      this.resetRecordingState();
      
      app.utils.showError('录音失败，请重试');
      
      this.setData({
        currentTranscription: ''
      });
      
      console.log('录音错误处理完成，状态已重置');
    };
    
    // 绑定事件监听器
    recorderManager.onStart(this.onRecorderStart);
    recorderManager.onStop(this.onRecorderStop);
    recorderManager.onError(this.onRecorderError);

    this.setData({
      recorderManager
    });
    
    // 初始化实时录音识别管理器
    this.initRealtimeRecognition();
  },

  // 清理录音管理器
  cleanupRecorderManager() {
    if (this.data.recorderManager) {
      console.log('清理录音管理器事件监听器');
      // 移除之前的事件监听器
      if (this.onRecorderStart) {
        this.data.recorderManager.offStart(this.onRecorderStart);
      }
      if (this.onRecorderStop) {
        this.data.recorderManager.offStop(this.onRecorderStop);
      }
      if (this.onRecorderError) {
        this.data.recorderManager.offError(this.onRecorderError);
      }
    }
    
    // 清理实时识别管理器
    this.cleanupRealtimeRecognition();
  },
  
  // 清理实时识别管理器
  cleanupRealtimeRecognition() {
    if (this.recognitionManager) {
      console.log('清理实时识别管理器事件监听器');
      // 移除之前的事件监听器
      if (this.onRecognitionStart) {
        this.recognitionManager.offStart(this.onRecognitionStart);
      }
      if (this.onRecognitionRecognize) {
        this.recognitionManager.offRecognize(this.onRecognitionRecognize);
      }
      if (this.onRecognitionStop) {
        this.recognitionManager.offStop(this.onRecognitionStop);
      }
      if (this.onRecognitionError) {
        this.recognitionManager.offError(this.onRecognitionError);
      }
    }
    
    // 清除超时定时器
    if (this.recognitionTimeout) {
      clearTimeout(this.recognitionTimeout);
      this.recognitionTimeout = null;
    }
  },

  // 初始化实时录音识别管理器
  initRealtimeRecognition() {
    try {
      const plugin = requirePlugin('WechatSI');
      if (typeof plugin.getRecordRecognitionManager === 'function') {
        // 清理之前的实时识别管理器
        this.cleanupRealtimeRecognition();
        
        this.recognitionManager = plugin.getRecordRecognitionManager();
        
        // 定义事件处理函数（避免重复绑定）
        this.onRecognitionError = (error) => {
          console.error('实时识别管理器事件：识别错误', error);
          this.setData({
            recordingStatus: '识别失败，将保存录音文件',
            realtimeText: ''
          });
          
          // 记录错误但不中断录音流程
          this.realtimeRecognitionFailed = true;
          console.log('实时识别标记为失败，将使用离线识别');
        };
        
        this.onRecognitionStart = () => {
          console.log('实时识别管理器事件：识别开始');
          this.realtimeRecognitionFailed = false;
          this.setData({
            realtimeText: '',
            recordingStatus: '录音中，正在识别...'
          });
          
          // 设置识别超时保护（30秒无结果则标记为失败）
          this.recognitionTimeout = setTimeout(() => {
            if (!this.data.realtimeText) {
              console.warn('实时识别超时，切换到降级模式');
              this.realtimeRecognitionFailed = true;
              this.setData({
                recordingStatus: '录音中，识别超时'
              });
            }
          }, 30000);
          
          console.log('实时识别状态已更新，超时保护已设置');
        };
        
        this.onRecognitionRecognize = (res) => {
          console.log('实时识别管理器事件：识别结果', res);
          if (res && res.result) {
            // 清除超时定时器
            if (this.recognitionTimeout) {
              clearTimeout(this.recognitionTimeout);
              this.recognitionTimeout = null;
            }
            
            // 保存实时识别结果到全局变量
            this.finalRealtimeResult = res.result;
            console.log('实时识别结果已保存到finalRealtimeResult:', res.result);
            
            this.setData({
              realtimeText: res.result,
              recordingStatus: `录音中，识别到：${res.result.substring(0, 10)}...`
            });
          } else {
            console.warn('实时识别结果无效:', res);
          }
        };
        
        this.onRecognitionStop = (res) => {
          console.log('实时识别管理器事件：识别结束', res);
          
          // 清除超时定时器
          if (this.recognitionTimeout) {
            clearTimeout(this.recognitionTimeout);
            this.recognitionTimeout = null;
          }
          
          if (res && res.result && !this.realtimeRecognitionFailed) {
            // 保存最终的实时识别结果
            this.finalRealtimeResult = res.result;
            console.log('最终实时识别结果已保存:', res.result);
            this.setData({
              realtimeText: res.result
            });
          } else {
            console.log('实时识别结束，但无有效结果或已标记为失败');
          }
        };
        
        // 绑定事件监听器
        this.recognitionManager.onError(this.onRecognitionError);
        this.recognitionManager.onStart(this.onRecognitionStart);
        this.recognitionManager.onRecognize(this.onRecognitionRecognize);
        this.recognitionManager.onStop(this.onRecognitionStop);
        
        console.log('实时录音识别管理器初始化成功');
      } else {
        console.log('插件不支持实时录音识别');
      }
    } catch (error) {
      console.error('初始化实时录音识别失败', error);
    }
  },

  // 重置录音状态
  resetRecordingState() {
    console.log('重置录音状态开始');
    
    this.setData({
      isRecording: false,
      recordDuration: 0,
      recordingDuration: 0,
      recordingStatus: '点击开始录音',
      realtimeText: '',
      currentTranscription: ''
    });
    
    // 清理实时识别相关状态
    this.realtimeRecognitionEnabled = false;
    this.realtimeRecognitionFailed = false;
    this.finalRealtimeResult = null;
    
    // 清除识别超时定时器
    if (this.recognitionTimeout) {
      clearTimeout(this.recognitionTimeout);
      this.recognitionTimeout = null;
    }
    
    // 停止录音计时器
    this.stopRecordTimer();
    
    // 停止当前播放的音频
    if (this.data.currentPlayingId) {
      this.stopPlayback();
    }
    
    console.log('重置录音状态完成');
  },

  // 开始录音计时
  startRecordTimer() {
    const startTime = Date.now();
    this.setData({
      recordStartTime: startTime
    });
    
    const timer = setInterval(() => {
      const duration = Math.floor((Date.now() - startTime) / 1000);
      this.setData({
        recordDuration: duration
      });
    }, 1000);
    
    this.setData({
      recordTimer: timer
    });
  },

  // 停止录音计时
  stopRecordTimer() {
    if (this.data.recordTimer) {
      clearInterval(this.data.recordTimer);
      this.setData({
        recordTimer: null
      });
    }
  },

  // 开始录音
  startRecord() {
    if (this.data.isRecording) return;
    
    // 检查录音权限
    wx.getSetting({
      success: (res) => {
        if (!res.authSetting['scope.record']) {
          wx.authorize({
            scope: 'scope.record',
            success: () => {
              this.doStartRecord();
            },
            fail: () => {
              app.utils.showError('需要录音权限才能使用此功能');
            }
          });
        } else {
          this.doStartRecord();
        }
      }
    });
  },

  // 执行开始录音
  doStartRecord() {
    const { recorderManager, isRecording } = this.data;
    
    console.log('开始录音，当前状态:', { isRecording });
    
    // 如果正在录音，先停止
    if (isRecording) {
      console.log('正在录音中，先停止当前录音');
      recorderManager.stop();
      return;
    }
    
    // 清理之前的状态
    this.resetRecordingState();
    this.setData({
      recordingDuration: 0,
      recordingStatus: '准备录音...',
      realtimeText: ''
    });
    
    // 添加准备录音超时保护，防止卡在准备状态
    const prepareTimeout = setTimeout(() => {
      if (!this.data.isRecording) {
        console.warn('录音准备超时，强制重置状态');
        this.resetRecordingState();
        app.utils.showError('录音启动超时，请重试');
      }
    }, 3000); // 3秒超时，更快响应
    
    try {
      console.log('启动普通录音管理器');
      // 先启动普通录音（确保基本功能）
      recorderManager.start({
        duration: 60000, // 最长60秒
        sampleRate: 16000,
        numberOfChannels: 1,
        encodeBitRate: 96000,
        format: 'mp3'
      });
      
      // 录音启动后再尝试启动实时识别（异步，不阻塞录音）
      setTimeout(() => {
        // 清除准备超时定时器
        if (prepareTimeout) {
          clearTimeout(prepareTimeout);
        }
        
        if (this.data.isRecording && this.recognitionManager && !this.realtimeRecognitionFailed) {
          try {
            console.log('启动实时识别管理器');
            this.recognitionManager.start({
              lang: 'zh_CN'
            });
            console.log('实时识别已启动');
            this.realtimeRecognitionEnabled = true;
          } catch (recognitionError) {
            console.warn('启动实时识别失败，继续使用普通录音', recognitionError);
            this.realtimeRecognitionFailed = true;
            this.realtimeRecognitionEnabled = false;
          }
        } else {
          console.log('跳过实时识别启动，原因:', {
            isRecording: this.data.isRecording,
            hasRecognitionManager: !!this.recognitionManager,
            recognitionFailed: this.realtimeRecognitionFailed
          });
        }
      }, 100); // 延迟100ms启动实时识别
      
    } catch (error) {
      console.error('启动录音失败:', error);
      
      // 清除准备超时定时器
      if (prepareTimeout) {
        clearTimeout(prepareTimeout);
      }
      
      app.utils.showError('启动录音失败，请重试');
      this.resetRecordingState();
    }
  },

  // 停止录音
  stopRecord() {
    console.log('停止录音，当前状态:', { isRecording: this.data.isRecording });
    
    if (!this.data.isRecording) {
      console.log('当前未在录音，跳过停止操作');
      return;
    }
    
    // 停止实时识别（如果正在运行）
    if (this.recognitionManager && this.realtimeRecognitionEnabled) {
      try {
        console.log('停止实时识别管理器');
        this.recognitionManager.stop();
        console.log('实时识别已停止');
      } catch (error) {
        console.warn('停止实时识别失败', error);
      }
    }
    
    // 清除识别超时定时器
    if (this.recognitionTimeout) {
      clearTimeout(this.recognitionTimeout);
      this.recognitionTimeout = null;
    }
    
    // 停止普通录音
    const { recorderManager } = this.data;
    console.log('停止普通录音管理器');
    recorderManager.stop();
  },

  // 切换录音状态（点击录音）
  toggleRecord() {
    console.log('切换录音状态，当前状态:', { isRecording: this.data.isRecording });
    
    if (this.data.isRecording) {
      console.log('当前正在录音，执行停止录音');
      this.stopRecord();
    } else {
      console.log('当前未录音，执行开始录音');
      this.startRecord();
    }
  },

  // 处理录音完成
  async handleRecordComplete(recordResult) {
    let loadingHidden = false;
    
    try {
      console.log('开始处理录音:', recordResult);
      app.utils.showLoading('处理录音中...');
      
      // 重置录音状态
      this.resetRecordingState();
      
      // 检查录音结果
      if (!recordResult.tempFilePath) {
        throw new Error('录音文件路径无效');
      }
      
      console.log('开始上传音频文件...');
      // 上传音频文件
      const uploadResult = await api.uploadAudioFile(recordResult.tempFilePath);
      console.log('音频文件上传成功:', uploadResult);
      
      let transcriptionResult;
      
      // 检查实时识别结果（优先使用finalRealtimeResult，其次使用realtimeText）
      const realtimeResult = this.finalRealtimeResult || this.data.realtimeText;
      
      if (realtimeResult && realtimeResult.trim() && !this.realtimeRecognitionFailed) {
        console.log('使用实时识别结果:', realtimeResult);
        transcriptionResult = {
          success: true,
          result: realtimeResult.trim(),
          source: 'realtime'
        };
      } else {
        // 降级到离线识别（快速超时）
        console.log('实时识别无结果或失败，尝试离线识别');
        console.log('实时识别状态 - finalRealtimeResult:', this.finalRealtimeResult);
        console.log('实时识别状态 - realtimeText:', this.data.realtimeText);
        console.log('实时识别状态 - failed:', this.realtimeRecognitionFailed);
        
        try {
          transcriptionResult = await Promise.race([
            this.speechToText(recordResult.tempFilePath),
            new Promise((resolve) => 
              setTimeout(() => resolve({
                success: false,
                result: '[请手动编辑] 语音识别功能暂不可用，请在此处输入录音内容',
                needManualEdit: true,
                source: 'timeout'
              }), 2000)
            )
          ]);
          
          // 标记为离线识别结果
          if (transcriptionResult.success) {
            transcriptionResult.source = 'offline';
          }
          
          console.log('离线语音转文字完成:', transcriptionResult);
        } catch (transcriptionError) {
          console.warn('离线识别也失败，使用手动编辑模式:', transcriptionError);
          transcriptionResult = {
            success: false,
            result: '[请手动编辑录音内容]',
            needManualEdit: true,
            source: 'manual'
          };
        }
      }
      
      // 保存记录
      const recordData = {
        audioUrl: uploadResult.fileID,
        transcription: transcriptionResult.result || '[转写失败，请手动编辑]',
        duration: util.formatDuration(recordResult.duration / 1000),
        recordTime: util.formatDate(new Date(), 'HH:mm:ss'),
        recordDate: util.getTodayString()
      };
      
      console.log('保存录音记录:', recordData);
      console.log('转写结果来源:', transcriptionResult.source);
      const saveResult = await api.saveVoiceRecord(recordData);
      
      if (saveResult.success) {
        app.utils.hideLoading();
        loadingHidden = true;
        
        // 根据转写结果来源显示不同的成功消息
        if (transcriptionResult.success) {
          let successMsg;
          if (transcriptionResult.source === 'realtime') {
            successMsg = '实时识别成功，录音已保存';
          } else if (transcriptionResult.source === 'offline') {
            successMsg = '离线识别成功，录音已保存';
          } else {
            successMsg = '录音保存成功';
          }
          app.utils.showSuccess(successMsg);
        } else if (transcriptionResult.needManualEdit) {
          app.utils.showSuccess('录音保存成功，请点击编辑按钮输入内容');
        } else {
          app.utils.showSuccess('录音保存成功，请手动编辑转写文字');
        }
        
        this.loadTodayRecords();
      } else {
        throw new Error('保存录音失败');
      }
      
    } catch (error) {
      console.error('处理录音失败:', error);
      
      if (!loadingHidden) {
        app.utils.hideLoading();
        loadingHidden = true;
      }
      
      // 提供更友好的错误提示
      let errorMessage = '录音处理失败';
      if (error.message.includes('上传')) {
        errorMessage = '录音上传失败，请检查网络连接';
      } else if (error.message.includes('保存')) {
        errorMessage = '录音保存失败，请重试';
      } else if (error.message.includes('文件')) {
        errorMessage = '录音文件处理失败，请重新录制';
      }
      
      app.utils.showError(errorMessage);
    } finally {
      // 确保loading被隐藏
      if (!loadingHidden) {
        app.utils.hideLoading();
      }
      
      // 确保录音状态被重置
      this.resetRecordingState();
      
      // 清理实时识别结果
      this.finalRealtimeResult = null;
      this.realtimeRecognitionFailed = false;
      this.realtimeRecognitionEnabled = false;
    }
  },

  // 语音转文字（带超时和降级处理）
  async speechToText(audioPath) {
    try {
      const result = await api.speechToText(audioPath);
      return result;
    } catch (error) {
      console.error('语音转文字失败:', error);
      // 降级处理：直接返回失败结果，不阻塞流程
      return {
        success: false,
        result: '语音转文字失败，请手动编辑'
      };
    }
  },

  // 重置录音状态
  resetRecordingState() {
    console.log('重置录音状态');
    
    this.setData({
      isRecording: false,
      recordDuration: 0,
      currentTranscription: '',
      recordStartTime: null
    });
    
    // 清理计时器
    if (this.data.recordTimer) {
      clearInterval(this.data.recordTimer);
      this.setData({
        recordTimer: null
      });
    }
    
    // 停止当前播放的音频
    if (this.data.currentPlayingId) {
      this.stopPlayback();
    }
  },

  // 加载今日记录
  async loadTodayRecords() {
    try {
      const today = util.getTodayString();
      const result = await api.getRecordsByDate(today);
      
      if (result.success) {
        this.setData({
          todayRecords: result.records || []
        });
      }
    } catch (error) {
      console.error('加载记录失败:', error);
    }
  },

  // 播放录音
  async playRecord(e) {
    const { id, url } = e.currentTarget.dataset;
    const { currentPlayingId, todayRecords } = this.data;
    
    // 找到当前记录
    const currentRecord = todayRecords.find(record => record.id === id);
    
    // 如果正在播放同一个录音
    if (currentPlayingId === id) {
      if (currentRecord && currentRecord.isPlaying) {
        // 当前正在播放，点击暂停
        this.pausePlayback();
      } else {
        // 当前暂停，点击恢复播放
        this.resumePlayback();
      }
      return;
    }
    
    // 停止当前播放
    if (currentPlayingId) {
      this.stopPlayback();
    }
    
    try {
      app.utils.showLoading('准备播放...');
      
      // 获取临时播放URL
      const urlResult = await api.getTempFileURL(url);
      
      if (urlResult.success) {
        this.startPlayback(id, urlResult.tempFileURL);
      }
    } catch (error) {
      api.handleError(error, '播放失败');
    } finally {
      app.utils.hideLoading();
    }
  },

  // 开始播放
  startPlayback(recordId, audioUrl) {
    const innerAudioContext = wx.createInnerAudioContext();
    
    innerAudioContext.src = audioUrl;
    innerAudioContext.autoplay = true;
    
    // 更新播放状态
    const records = this.data.todayRecords.map(record => ({
      ...record,
      isPlaying: record.id === recordId
    }));
    
    this.setData({
      todayRecords: records,
      currentPlayingId: recordId,
      audioContext: innerAudioContext
    });
    
    // 监听播放结束
    innerAudioContext.onEnded(() => {
      this.stopPlayback();
    });
    
    // 监听播放错误
    innerAudioContext.onError((err) => {
      console.error('音频播放错误:', err);
      app.utils.showError('播放失败');
      this.stopPlayback();
    });
    
    // 监听播放暂停
    innerAudioContext.onPause(() => {
      const records = this.data.todayRecords.map(record => ({
        ...record,
        isPlaying: false
      }));
      this.setData({ todayRecords: records });
    });
    
    // 监听播放恢复
    innerAudioContext.onPlay(() => {
      const records = this.data.todayRecords.map(record => ({
        ...record,
        isPlaying: record.id === recordId
      }));
      this.setData({ todayRecords: records });
    });
  },

  // 停止播放
  stopPlayback() {
    const { audioContext } = this.data;
    
    if (audioContext) {
      audioContext.stop();
      audioContext.destroy();
    }
    
    // 更新播放状态
    const records = this.data.todayRecords.map(record => ({
      ...record,
      isPlaying: false
    }));
    
    this.setData({
      todayRecords: records,
      currentPlayingId: null,
      audioContext: null
    });
  },

  // 暂停播放
  pausePlayback() {
    const { audioContext } = this.data;
    
    if (audioContext) {
      audioContext.pause();
    }
  },

  // 恢复播放
  resumePlayback() {
    const { audioContext } = this.data;
    
    if (audioContext) {
      audioContext.play();
    }
  },

  // 编辑记录
  editRecord(e) {
    const { id, text } = e.currentTarget.dataset;
    
    this.setData({
      showEditModal: true,
      editRecordId: id,
      editText: text
    });
  },

  // 编辑文本变化
  onEditTextChange(e) {
    this.setData({
      editText: e.detail.value
    });
  },

  // 保存编辑
  async saveEditRecord() {
    const { editRecordId, editText } = this.data;
    
    if (!editText.trim()) {
      app.utils.showError('请输入记录内容');
      return;
    }
    
    try {
      app.utils.showLoading('保存中...');
      
      // 这里应该调用更新记录的云函数
      // const result = await api.updateVoiceRecord(editRecordId, { transcription: editText.trim() });
      
      // 临时更新本地数据
      const records = this.data.todayRecords.map(record => {
        if (record.id === editRecordId) {
          return { ...record, transcription: editText.trim() };
        }
        return record;
      });
      
      this.setData({
        todayRecords: records,
        showEditModal: false,
        editText: '',
        editRecordId: ''
      });
      
      app.utils.showSuccess('保存成功');
      
    } catch (error) {
      api.handleError(error, '保存失败');
    } finally {
      app.utils.hideLoading();
    }
  },

  // 关闭编辑弹窗
  closeEditModal() {
    this.setData({
      showEditModal: false,
      editText: '',
      editRecordId: ''
    });
  },

  // 删除记录
  async deleteRecord(e) {
    const { id } = e.currentTarget.dataset;
    
    const confirmed = await app.utils.showConfirm('确定要删除这条记录吗？');
    if (!confirmed) return;
    
    try {
      app.utils.showLoading('删除中...');
      
      const result = await api.deleteVoiceRecord(id);
      
      if (result.success) {
        app.utils.showSuccess('删除成功');
        this.loadTodayRecords();
      }
    } catch (error) {
      api.handleError(error, '删除失败');
    } finally {
      app.utils.hideLoading();
    }
  },

  // 清空所有记录
  async clearAllRecords() {
    const confirmed = await app.utils.showConfirm('确定要清空今日所有记录吗？此操作不可恢复。');
    if (!confirmed) return;
    
    try {
      app.utils.showLoading('清空中...');
      
      // 逐个删除记录
      for (const record of this.data.todayRecords) {
        await api.deleteVoiceRecord(record.id);
      }
      
      this.setData({
        todayRecords: []
      });
      
      app.utils.showSuccess('清空成功');
      
    } catch (error) {
      api.handleError(error, '清空失败');
    } finally {
      app.utils.hideLoading();
    }
  },

  // 生成日报
  async generateReport() {
    if (this.data.todayRecords.length === 0) {
      app.utils.showError('今日暂无记录，无法生成日报');
      return;
    }
    
    try {
      this.setData({
        isGenerating: true
      });
      
      app.utils.showLoading('AI正在生成日报...');
      
      const today = util.getTodayString();
      const result = await api.generateDailyReport(today);
      
      if (result.success) {
        app.utils.showSuccess('日报生成成功');
        
        // 跳转到日报详情页面
        wx.navigateTo({
          url: `/pages/report/report?date=${today}&reportId=${result.reportId}`
        });
      }
      
    } catch (error) {
      api.handleError(error, '日报生成失败');
    } finally {
      this.setData({
        isGenerating: false
      });
      app.utils.hideLoading();
    }
  },

  // 清理资源
  cleanup() {
    this.stopRecordTimer();
    this.stopPlayback();
  }
});