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
    recordingStatus: '点击开始录音',
    currentTranscription: '',
    isGenerating: false,
    isLoading: false,
    loadingText: '加载中...',
    showEditModal: false,
    editText: '',
    editRecordId: '',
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
    if (this.data.isRecording && this.recordRecognitionManager) {
      this.recordRecognitionManager.stop();
    }
    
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
    try {
      const plugin = requirePlugin('WechatSI');
      this.recordRecognitionManager = plugin.getRecordRecognitionManager();
      
      // 绑定事件监听器
      this.recordRecognitionManager.onStart = (res) => {
        console.log('录音识别开始', res);
        this.setData({
          isRecording: true,
          recordingStatus: '正在录音中...',
          currentTranscription: ''
        });
      };
      
      this.recordRecognitionManager.onStop = (res) => {
        console.log('录音识别结束', res);
        this.handleRecordComplete(res);
      };
      
      this.recordRecognitionManager.onError = (res) => {
        console.error('录音识别错误', res);
        this.handleRecordError(res);
      };
      
      this.recordRecognitionManager.onRecognize = (res) => {
        console.log('实时识别结果', res);
        this.setData({
          currentTranscription: res.result || ''
        });
      };
      
      console.log('录音识别管理器初始化成功');
    } catch (error) {
      console.error('初始化录音识别管理器失败', error);
    }
  },

  // 清理录音管理器


  // 重置录音状态
  resetRecordingState() {
    console.log('重置录音状态');
    
    this.setData({
      isRecording: false,
      recordingStatus: '点击开始录音',
      currentTranscription: ''
    });
    
    // 停止当前播放的音频
    if (this.data.currentPlayingId) {
      this.stopPlayback();
    }
  },

  // 开始录音计时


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
    console.log('开始录音');
    
    // 如果正在录音，先停止
    if (this.data.isRecording) {
      console.log('正在录音中，先停止当前录音');
      this.recordRecognitionManager.stop();
      return;
    }
    
    // 重置状态
    this.setData({
      isRecording: true,
      recordingStatus: '录音中...',
      currentTranscription: ''
    });
    
    try {
      console.log('启动录音识别管理器');
      this.recordRecognitionManager.start({
        lang: 'zh_CN'
      });
    } catch (error) {
      console.error('启动录音失败:', error);
      app.utils.showError('启动录音失败，请重试');
      this.setData({
        isRecording: false,
        recordingStatus: '点击开始录音'
      });
    }
  },

  // 停止录音
  stopRecord() {
    console.log('停止录音，当前状态:', { isRecording: this.data.isRecording });
    
    if (!this.data.isRecording) {
      console.log('当前未在录音，跳过停止操作');
      return;
    }
    
    try {
      console.log('停止录音识别管理器');
      this.recordRecognitionManager.stop();
    } catch (error) {
      console.warn('停止录音失败', error);
    }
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
      this.setData({
        isRecording: false,
        recordingStatus: '点击开始录音'
      });
      
      // 检查录音结果
      if (!recordResult.result) {
        throw new Error('录音识别结果无效');
      }
      
      // 保存记录
      const recordData = {
        audioUrl: recordResult.tempFilePath || '', // 音频文件路径
        transcription: recordResult.result,
        duration: recordResult.duration || 0, // 录音时长（毫秒）
        recordTime: util.formatDate(new Date(), 'HH:mm:ss'),
        recordDate: util.getTodayString()
      };
      
      console.log('保存录音记录:', recordData);
      const saveResult = await api.saveVoiceRecord(recordData);
      
      if (saveResult.success) {
        app.utils.hideLoading();
        loadingHidden = true;
        app.utils.showSuccess('录音识别成功，已保存');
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
      
      app.utils.showError('录音处理失败，请重试');
    } finally {
      // 确保loading被隐藏
      if (!loadingHidden) {
        app.utils.hideLoading();
      }
      
      // 确保录音状态被重置
      this.setData({
        isRecording: false,
        recordingStatus: '点击开始录音'
      });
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
    this.stopPlayback();
  }
});