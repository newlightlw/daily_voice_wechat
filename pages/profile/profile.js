// pages/profile/profile.js
const app = getApp();
const util = require('../../utils/util');
const api = require('../../utils/api');
const config = require('../../config/config');

Page({
  data: {
    userInfo: {},
    userProfile: {},
    usageStats: {},
    promptTemplates: [],
    promptTemplate: {},
    cacheSize: '0KB',
    isLoading: false,
    loadingText: '加载中...',
    
    // 弹窗状态
    showProfileModal: false,
    showPromptModal: false,
    showTemplatesModal: false,
    
    // 编辑数据
    editProfile: {},
    editPromptTemplate: {},
    editTemplateId: ''
  },

  onLoad() {
    this.initPage();
  },

  onShow() {
    this.loadUserData();
    this.loadUsageStats();
    this.calculateCacheSize();
  },

  // 初始化页面
  initPage() {
    // 获取用户信息
    const userInfo = app.globalData.userInfo || {};
    this.setData({ userInfo });
    
    // 初始化默认提示词模板
    this.initDefaultTemplates();
  },

  // 初始化默认提示词模板
  initDefaultTemplates() {
    const defaultTemplates = [
      {
        id: 'default',
        name: '默认模板',
        content: config.defaultPrompt,
        isDefault: true,
        isActive: true
      },
      {
        id: 'simple',
        name: '简洁模板',
        content: '请根据以下语音记录内容，生成一份简洁的工作日报：\n\n语音记录内容：',
        isDefault: true,
        isActive: false
      },
      {
        id: 'detailed',
        name: '详细模板',
        content: '请根据以下语音记录内容，生成一份详细的工作日报。要求：\n1. 详细描述工作内容和进展\n2. 分析工作中的亮点和不足\n3. 提出改进建议和下一步计划\n4. 格式清晰，条理分明\n\n语音记录内容：',
        isDefault: true,
        isActive: false
      }
    ];
    
    this.setData({
      promptTemplates: defaultTemplates,
      promptTemplate: defaultTemplates[0]
    });
  },

  // 登录
  login() {
    wx.getUserProfile({
      desc: '用于完善用户资料',
      success: (res) => {
        const userInfo = res.userInfo;
        app.globalData.userInfo = userInfo;
        this.setData({ userInfo });
        
        // 保存用户信息到云数据库
        this.saveUserInfo(userInfo);
      },
      fail: (err) => {
        console.error('获取用户信息失败:', err);
        app.utils.showError('登录失败，请重试');
      }
    });
  },

  // 保存用户信息
  async saveUserInfo(userInfo) {
    try {
      // 这里应该调用云函数保存用户信息
      // await api.saveUserInfo(userInfo);
      app.utils.showSuccess('登录成功');
    } catch (error) {
      console.error('保存用户信息失败:', error);
    }
  },

  // 加载用户数据
  async loadUserData() {
    try {
      const result = await api.getUserProfile();
      
      if (result.success) {
        this.setData({
          userProfile: result.profile || {}
        });
      }
    } catch (error) {
      console.error('加载用户数据失败:', error);
    }
  },

  // 加载使用统计
  async loadUsageStats() {
    try {
      const result = await api.getUsageStats();
      
      if (result.success) {
        this.setData({
          usageStats: result.stats || {}
        });
      }
    } catch (error) {
      console.error('加载使用统计失败:', error);
    }
  },

  // 计算缓存大小
  calculateCacheSize() {
    // 这里可以计算本地缓存的大小
    // 临时设置一个模拟值
    this.setData({
      cacheSize: '2.5MB'
    });
  },

  // 编辑个人资料
  editProfile() {
    const { userProfile } = this.data;
    
    this.setData({
      showProfileModal: true,
      editProfile: {
        realName: userProfile.realName || '',
        department: userProfile.department || '',
        position: userProfile.position || ''
      }
    });
  },

  // 编辑部门
  editDepartment() {
    this.editProfile();
  },

  // 编辑职位
  editPosition() {
    this.editProfile();
  },

  // 个人信息输入变化
  onProfileInputChange(e) {
    const { field } = e.currentTarget.dataset;
    const { value } = e.detail;
    
    this.setData({
      [`editProfile.${field}`]: value
    });
  },

  // 保存个人资料
  async saveProfile() {
    const { editProfile } = this.data;
    
    if (!editProfile.realName.trim()) {
      app.utils.showError('请输入姓名');
      return;
    }
    
    try {
      app.utils.showLoading('保存中...');
      
      const result = await api.updateUserProfile(editProfile);
      
      if (result.success) {
        this.setData({
          userProfile: { ...this.data.userProfile, ...editProfile },
          showProfileModal: false
        });
        
        app.utils.showSuccess('保存成功');
      }
    } catch (error) {
      api.handleError(error, '保存失败');
    } finally {
      app.utils.hideLoading();
    }
  },

  // 关闭个人资料弹窗
  closeProfileModal() {
    this.setData({
      showProfileModal: false,
      editProfile: {}
    });
  },

  // 编辑提示词
  editPrompt() {
    const { promptTemplate } = this.data;
    
    this.setData({
      showPromptModal: true,
      editPromptTemplate: {
        name: promptTemplate.name || '',
        content: promptTemplate.content || ''
      },
      editTemplateId: promptTemplate.id || ''
    });
  },

  // 提示词输入变化
  onPromptInputChange(e) {
    const { field } = e.currentTarget.dataset;
    const { value } = e.detail;
    
    this.setData({
      [`editPromptTemplate.${field}`]: value
    });
  },

  // 保存提示词模板
  async savePromptTemplate() {
    const { editPromptTemplate, editTemplateId } = this.data;
    
    if (!editPromptTemplate.name.trim()) {
      app.utils.showError('请输入模板名称');
      return;
    }
    
    if (!editPromptTemplate.content.trim()) {
      app.utils.showError('请输入提示词内容');
      return;
    }
    
    try {
      app.utils.showLoading('保存中...');
      
      // 更新模板列表
      const templates = [...this.data.promptTemplates];
      const templateIndex = templates.findIndex(t => t.id === editTemplateId);
      
      if (templateIndex >= 0) {
        // 更新现有模板
        templates[templateIndex] = {
          ...templates[templateIndex],
          ...editPromptTemplate
        };
      } else {
        // 新建模板
        const newTemplate = {
          id: util.generateId(),
          ...editPromptTemplate,
          isDefault: false,
          isActive: false
        };
        templates.push(newTemplate);
      }
      
      this.setData({
        promptTemplates: templates,
        showPromptModal: false,
        editPromptTemplate: {},
        editTemplateId: ''
      });
      
      app.utils.showSuccess('保存成功');
      
    } catch (error) {
      api.handleError(error, '保存失败');
    } finally {
      app.utils.hideLoading();
    }
  },

  // 关闭提示词弹窗
  closePromptModal() {
    this.setData({
      showPromptModal: false,
      editPromptTemplate: {},
      editTemplateId: ''
    });
  },

  // 管理模板
  manageTemplates() {
    this.setData({
      showTemplatesModal: true
    });
  },

  // 选择模板
  selectTemplate(e) {
    const { id } = e.currentTarget.dataset;
    
    const templates = this.data.promptTemplates.map(template => ({
      ...template,
      isActive: template.id === id
    }));
    
    const selectedTemplate = templates.find(t => t.id === id);
    
    this.setData({
      promptTemplates: templates,
      promptTemplate: selectedTemplate
    });
    
    app.utils.showSuccess('模板已切换');
  },

  // 编辑模板
  editTemplate(e) {
    const { id } = e.currentTarget.dataset;
    const template = this.data.promptTemplates.find(t => t.id === id);
    
    if (template) {
      this.setData({
        showTemplatesModal: false,
        showPromptModal: true,
        editPromptTemplate: {
          name: template.name,
          content: template.content
        },
        editTemplateId: id
      });
    }
  },

  // 删除模板
  async deleteTemplate(e) {
    const { id } = e.currentTarget.dataset;
    
    const confirmed = await app.utils.showConfirm('确定要删除这个模板吗？');
    if (!confirmed) return;
    
    const templates = this.data.promptTemplates.filter(t => t.id !== id);
    
    this.setData({
      promptTemplates: templates
    });
    
    app.utils.showSuccess('删除成功');
  },

  // 添加模板
  addTemplate() {
    this.setData({
      showTemplatesModal: false,
      showPromptModal: true,
      editPromptTemplate: {
        name: '',
        content: ''
      },
      editTemplateId: ''
    });
  },

  // 关闭模板管理弹窗
  closeTemplatesModal() {
    this.setData({
      showTemplatesModal: false
    });
  },

  // 清理缓存
  async clearCache() {
    const confirmed = await app.utils.showConfirm('确定要清理缓存吗？这将删除本地存储的临时数据。');
    if (!confirmed) return;
    
    try {
      app.utils.showLoading('清理中...');
      
      // 清理本地缓存
      wx.clearStorage();
      
      this.setData({
        cacheSize: '0KB'
      });
      
      app.utils.showSuccess('缓存清理完成');
      
    } catch (error) {
      app.utils.showError('清理失败');
    } finally {
      app.utils.hideLoading();
    }
  },

  // 导出数据
  async exportData() {
    try {
      app.utils.showLoading('准备导出数据...');
      
      // 这里应该调用云函数导出用户数据
      // const result = await api.exportUserData();
      
      // 临时提示
      app.utils.showError('导出功能开发中，敬请期待');
      
    } catch (error) {
      api.handleError(error, '导出失败');
    } finally {
      app.utils.hideLoading();
    }
  },

  // 显示关于信息
  showAbout() {
    wx.showModal({
      title: '关于应用',
      content: `AI日报助手 v1.0.0\n\n一款基于AI技术的智能日报生成工具，帮助您快速记录和整理工作内容。\n\n开发者：AI日报团队\n技术支持：微信小程序 + 云开发`,
      showCancel: false,
      confirmText: '知道了'
    });
  },

  // 下拉刷新
  onPullDownRefresh() {
    Promise.all([
      this.loadUserData(),
      this.loadUsageStats()
    ]).then(() => {
      wx.stopPullDownRefresh();
    });
  }
});