// pages/report/report.js
const app = getApp();
const util = require('../../utils/util');
const api = require('../../utils/api');

Page({
  data: {
    reportDate: '',
    reportWeekday: '',
    reportId: '',
    reportData: {},
    reportStatusText: '',
    voiceRecords: [],
    contentWordCount: 0,
    showRecords: false,
    isLoading: false,
    loadingText: '加载中...',
    isGenerating: false,
    isRegenerating: false,
    
    // 编辑相关
    showEditModal: false,
    editContent: '',
    
    // 分享相关
    showShareModal: false,
    
    // 音频播放
    audioContext: null,
    currentPlayingId: null
  },

  onLoad(options) {
    const { date, reportId } = options;
    
    if (date) {
      this.setData({
        reportDate: this.formatDisplayDate(date),
        reportWeekday: util.getWeekDay(new Date(date)),
        reportId: reportId || ''
      });
      
      this.loadReportData(date);
    } else {
      app.utils.showError('参数错误');
      wx.navigateBack();
    }
  },

  onUnload() {
    this.cleanup();
  },

  // 格式化显示日期
  formatDisplayDate(dateStr) {
    const date = new Date(dateStr);
    return util.formatDate(date, 'YYYY年MM月DD日');
  },

  // 加载日报数据
  async loadReportData(date) {
    try {
      this.setData({
        isLoading: true,
        loadingText: '加载日报数据...'
      });
      
      const result = await api.getRecordsByDate(date);
      
      if (result.success) {
        const reportData = result.report || {};
        const voiceRecords = result.records || [];
        
        this.setData({
          reportData,
          voiceRecords,
          reportStatusText: reportData.content ? '已完成' : '未生成',
          contentWordCount: reportData.content ? reportData.content.length : 0
        });
      }
      
    } catch (error) {
      console.error('加载日报数据失败:', error);
      api.handleError(error, '加载数据失败');
    } finally {
      this.setData({
        isLoading: false
      });
    }
  },

  // 切换记录显示
  toggleRecords() {
    this.setData({
      showRecords: !this.data.showRecords
    });
  },

  // 播放录音
  async playRecord(e) {
    const { id, url } = e.currentTarget.dataset;
    const { currentPlayingId } = this.data;
    
    // 如果正在播放同一个录音，则停止
    if (currentPlayingId === id) {
      this.stopPlayback();
      return;
    }
    
    // 停止当前播放
    if (currentPlayingId) {
      this.stopPlayback();
    }
    
    try {
      // 获取临时播放URL
      const urlResult = await api.getTempFileURL(url);
      
      if (urlResult.success) {
        this.startPlayback(id, urlResult.tempFileURL);
      }
    } catch (error) {
      api.handleError(error, '播放失败');
    }
  },

  // 开始播放
  startPlayback(recordId, audioUrl) {
    const audioContext = wx.createAudioContext(`audio-${recordId}`);
    
    audioContext.setSrc(audioUrl);
    audioContext.play();
    
    // 更新播放状态
    const records = this.data.voiceRecords.map(record => ({
      ...record,
      isPlaying: record.id === recordId
    }));
    
    this.setData({
      voiceRecords: records,
      currentPlayingId: recordId,
      audioContext
    });
    
    // 监听播放结束
    audioContext.onEnded(() => {
      this.stopPlayback();
    });
  },

  // 停止播放
  stopPlayback() {
    const { audioContext } = this.data;
    
    if (audioContext) {
      audioContext.stop();
    }
    
    // 更新播放状态
    const records = this.data.voiceRecords.map(record => ({
      ...record,
      isPlaying: false
    }));
    
    this.setData({
      voiceRecords: records,
      currentPlayingId: null,
      audioContext: null
    });
  },

  // 生成日报
  async generateReport() {
    const { voiceRecords } = this.data;
    
    if (voiceRecords.length === 0) {
      app.utils.showError('没有语音记录，无法生成日报');
      return;
    }
    
    try {
      this.setData({
        isGenerating: true
      });
      
      app.utils.showLoading('AI正在生成日报...');
      
      const dateStr = this.getDateFromDisplayDate(this.data.reportDate);
      const result = await api.generateDailyReport(dateStr);
      
      if (result.success) {
        const reportData = {
          content: result.reportContent,
          createTime: util.formatDate(new Date(), 'YYYY-MM-DD HH:mm:ss'),
          status: 'completed'
        };
        
        this.setData({
          reportData,
          reportStatusText: '已完成',
          contentWordCount: result.reportContent.length
        });
        
        app.utils.showSuccess('日报生成成功');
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

  // 重新生成日报
  async regenerateReport() {
    const confirmed = await app.utils.showConfirm('确定要重新生成日报吗？原有内容将被覆盖。');
    if (!confirmed) return;
    
    try {
      this.setData({
        isRegenerating: true
      });
      
      app.utils.showLoading('AI正在重新生成日报...');
      
      const dateStr = this.getDateFromDisplayDate(this.data.reportDate);
      const result = await api.generateDailyReport(dateStr);
      
      if (result.success) {
        const reportData = {
          ...this.data.reportData,
          content: result.reportContent,
          updateTime: util.formatDate(new Date(), 'YYYY-MM-DD HH:mm:ss')
        };
        
        this.setData({
          reportData,
          contentWordCount: result.reportContent.length
        });
        
        app.utils.showSuccess('日报重新生成成功');
      }
      
    } catch (error) {
      api.handleError(error, '重新生成失败');
    } finally {
      this.setData({
        isRegenerating: false
      });
      app.utils.hideLoading();
    }
  },

  // 编辑日报
  editReport() {
    const { reportData } = this.data;
    
    if (!reportData.content) {
      app.utils.showError('暂无日报内容');
      return;
    }
    
    this.setData({
      showEditModal: true,
      editContent: reportData.content
    });
  },

  // 编辑内容变化
  onEditContentChange(e) {
    this.setData({
      editContent: e.detail.value
    });
  },

  // 保存编辑的日报
  async saveEditReport() {
    const { editContent } = this.data;
    
    if (!editContent.trim()) {
      app.utils.showError('请输入日报内容');
      return;
    }
    
    try {
      app.utils.showLoading('保存中...');
      
      // 这里应该调用更新日报的云函数
      // const result = await api.updateDailyReport(reportId, editContent.trim());
      
      // 临时更新本地数据
      const reportData = {
        ...this.data.reportData,
        content: editContent.trim(),
        updateTime: util.formatDate(new Date(), 'YYYY-MM-DD HH:mm:ss')
      };
      
      this.setData({
        reportData,
        contentWordCount: editContent.trim().length,
        showEditModal: false,
        editContent: ''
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
      editContent: ''
    });
  },

  // 复制日报内容
  copyReport() {
    const { reportData } = this.data;
    
    if (!reportData.content) {
      app.utils.showError('暂无内容可复制');
      return;
    }
    
    wx.setClipboardData({
      data: reportData.content,
      success: () => {
        app.utils.showSuccess('内容已复制到剪贴板');
      },
      fail: () => {
        app.utils.showError('复制失败');
      }
    });
  },

  // 分享日报
  shareReport() {
    const { reportData } = this.data;
    
    if (!reportData.content) {
      app.utils.showError('暂无内容可分享');
      return;
    }
    
    this.setData({
      showShareModal: true
    });
  },

  // 分享到微信好友
  shareToWechat() {
    const { reportData, reportDate } = this.data;
    
    wx.showShareMenu({
      withShareTicket: true,
      menus: ['shareAppMessage'],
      success: () => {
        // 设置分享内容
        wx.onShareAppMessage(() => {
          return {
            title: `${reportDate} 工作日报`,
            path: `/pages/report/report?date=${this.getDateFromDisplayDate(reportDate)}&reportId=${this.data.reportId}`,
            imageUrl: '/images/share-cover.png'
          };
        });
        
        this.closeShareModal();
        app.utils.showSuccess('请点击右上角分享按钮');
      },
      fail: () => {
        app.utils.showError('分享功能暂不可用');
      }
    });
  },

  // 分享到朋友圈
  shareToMoments() {
    app.utils.showError('朋友圈分享功能开发中');
    this.closeShareModal();
  },

  // 生成分享图片
  generateShareImage() {
    app.utils.showError('图片分享功能开发中');
    this.closeShareModal();
  },

  // 关闭分享弹窗
  closeShareModal() {
    this.setData({
      showShareModal: false
    });
  },

  // 导出日报
  exportReport() {
    const { reportData, reportDate } = this.data;
    
    if (!reportData.content) {
      app.utils.showError('暂无内容可导出');
      return;
    }
    
    // 这里可以实现导出为文档、PDF等功能
    app.utils.showError('导出功能开发中，敬请期待');
  },

  // 从显示日期获取标准日期格式
  getDateFromDisplayDate(displayDate) {
    // 将 "2024年01月15日" 转换为 "2024-01-15"
    const match = displayDate.match(/(\d{4})年(\d{2})月(\d{2})日/);
    if (match) {
      return `${match[1]}-${match[2]}-${match[3]}`;
    }
    return util.getTodayString();
  },

  // 页面分享
  onShareAppMessage() {
    const { reportDate, reportId } = this.data;
    
    return {
      title: `${reportDate} 工作日报`,
      path: `/pages/report/report?date=${this.getDateFromDisplayDate(reportDate)}&reportId=${reportId}`,
      imageUrl: '/images/share-cover.png'
    };
  },

  // 下拉刷新
  onPullDownRefresh() {
    const dateStr = this.getDateFromDisplayDate(this.data.reportDate);
    this.loadReportData(dateStr).then(() => {
      wx.stopPullDownRefresh();
    });
  },

  // 清理资源
  cleanup() {
    this.stopPlayback();
  }
});