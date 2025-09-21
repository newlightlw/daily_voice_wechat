// pages/calendar/calendar.js
const app = getApp();
const util = require('../../utils/util');
const api = require('../../utils/api');

Page({
  data: {
    currentYear: 2024,
    currentMonth: 1,
    selectedDate: '',
    selectedDateText: '',
    selectedWeekday: '',
    calendarData: [],
    weekdays: ['日', '一', '二', '三', '四', '五', '六'],
    recordDates: [], // 有记录的日期列表
    selectedRecords: [],
    selectedReport: null,
    isLoading: false,
    loadingText: '加载中...',
    isGenerating: false,
    showEditModal: false,
    editReportContent: '',
    audioContext: null,
    currentPlayingId: null
  },

  onLoad() {
    this.initCalendar();
    this.loadRecordDates();
  },

  onShow() {
    // 刷新当前选中日期的数据
    if (this.data.selectedDate) {
      this.loadDateData(this.data.selectedDate);
    }
  },

  onUnload() {
    this.cleanup();
  },

  // 初始化日历
  initCalendar() {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    
    this.setData({
      currentYear,
      currentMonth
    });
    
    this.generateCalendar(currentYear, currentMonth);
    
    // 默认选中今天
    const today = util.getTodayString();
    this.selectDate({ currentTarget: { dataset: { date: today } } });
  },

  // 生成日历数据
  generateCalendar(year, month) {
    const calendarData = util.generateCalendar(year, month);
    
    // 标记有记录的日期
    const markedCalendar = calendarData.map(week => 
      week.map(day => {
        if (day) {
          return {
            ...day,
            hasRecord: this.data.recordDates.includes(day.date)
          };
        }
        return day;
      })
    );
    
    this.setData({
      calendarData: markedCalendar
    });
  },

  // 加载有记录的日期
  async loadRecordDates() {
    try {
      // 这里应该调用云函数获取用户所有有记录的日期
      // const result = await api.getRecordDates();
      
      // 临时模拟数据
      const mockDates = [
        util.getTodayString(),
        util.formatDate(new Date(Date.now() - 24 * 60 * 60 * 1000), 'YYYY-MM-DD'),
        util.formatDate(new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), 'YYYY-MM-DD')
      ];
      
      this.setData({
        recordDates: mockDates
      });
      
      // 重新生成日历以显示标记
      this.generateCalendar(this.data.currentYear, this.data.currentMonth);
      
    } catch (error) {
      console.error('加载记录日期失败:', error);
    }
  },

  // 上一个月
  prevMonth() {
    let { currentYear, currentMonth } = this.data;
    
    currentMonth--;
    if (currentMonth < 1) {
      currentMonth = 12;
      currentYear--;
    }
    
    this.setData({
      currentYear,
      currentMonth
    });
    
    this.generateCalendar(currentYear, currentMonth);
  },

  // 下一个月
  nextMonth() {
    let { currentYear, currentMonth } = this.data;
    
    currentMonth++;
    if (currentMonth > 12) {
      currentMonth = 1;
      currentYear++;
    }
    
    this.setData({
      currentYear,
      currentMonth
    });
    
    this.generateCalendar(currentYear, currentMonth);
  },

  // 跳转到今天
  goToToday() {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    const today = util.getTodayString();
    
    this.setData({
      currentYear,
      currentMonth
    });
    
    this.generateCalendar(currentYear, currentMonth);
    this.selectDate({ currentTarget: { dataset: { date: today } } });
  },

  // 选择日期
  selectDate(e) {
    const { date } = e.currentTarget.dataset;
    
    if (!date) return;
    
    const selectedDate = new Date(date);
    const selectedDateText = util.formatDate(selectedDate, 'MM月DD日');
    const selectedWeekday = util.getWeekDay(selectedDate);
    
    this.setData({
      selectedDate: date,
      selectedDateText,
      selectedWeekday
    });
    
    // 加载选中日期的数据
    this.loadDateData(date);
  },

  // 加载指定日期的数据
  async loadDateData(date) {
    try {
      this.setData({
        isLoading: true,
        loadingText: '加载记录中...'
      });
      
      const result = await api.getRecordsByDate(date);
      
      if (result.success) {
        this.setData({
          selectedRecords: result.records || [],
          selectedReport: result.report || null
        });
      }
      
    } catch (error) {
      console.error('加载日期数据失败:', error);
      api.handleError(error, '加载数据失败');
    } finally {
      this.setData({
        isLoading: false
      });
    }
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
    const records = this.data.selectedRecords.map(record => ({
      ...record,
      isPlaying: record.id === recordId
    }));
    
    this.setData({
      selectedRecords: records,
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
    const records = this.data.selectedRecords.map(record => ({
      ...record,
      isPlaying: false
    }));
    
    this.setData({
      selectedRecords: records,
      currentPlayingId: null,
      audioContext: null
    });
  },

  // 生成日报
  async generateReport() {
    const { selectedDate, selectedRecords } = this.data;
    
    if (!selectedDate || selectedRecords.length === 0) {
      app.utils.showError('该日期没有语音记录，无法生成日报');
      return;
    }
    
    try {
      this.setData({
        isGenerating: true
      });
      
      app.utils.showLoading('AI正在生成日报...');
      
      const result = await api.generateDailyReport(selectedDate);
      
      if (result.success) {
        this.setData({
          selectedReport: {
            content: result.reportContent,
            createTime: util.formatDate(new Date(), 'YYYY-MM-DD HH:mm:ss')
          }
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
    
    this.generateReport();
  },

  // 编辑日报
  editReport() {
    const { selectedReport } = this.data;
    
    if (!selectedReport) {
      app.utils.showError('暂无日报内容');
      return;
    }
    
    this.setData({
      showEditModal: true,
      editReportContent: selectedReport.content
    });
  },

  // 编辑日报内容变化
  onEditReportChange(e) {
    this.setData({
      editReportContent: e.detail.value
    });
  },

  // 保存编辑的日报
  async saveEditReport() {
    const { editReportContent, selectedDate } = this.data;
    
    if (!editReportContent.trim()) {
      app.utils.showError('请输入日报内容');
      return;
    }
    
    try {
      app.utils.showLoading('保存中...');
      
      // 这里应该调用更新日报的云函数
      // const result = await api.updateDailyReport(selectedDate, editReportContent.trim());
      
      // 临时更新本地数据
      this.setData({
        selectedReport: {
          ...this.data.selectedReport,
          content: editReportContent.trim()
        },
        showEditModal: false,
        editReportContent: ''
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
      editReportContent: ''
    });
  },

  // 下拉刷新
  onPullDownRefresh() {
    this.loadRecordDates().then(() => {
      if (this.data.selectedDate) {
        this.loadDateData(this.data.selectedDate);
      }
      wx.stopPullDownRefresh();
    });
  },

  // 清理资源
  cleanup() {
    this.stopPlayback();
  }
});