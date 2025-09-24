// app.js
App({
  onLaunch() {
    // 初始化云开发
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力');
    } else {
      wx.cloud.init({
        // env 参数说明：
        //   env 参数决定接下来小程序发起的云开发调用（wx.cloud.xxx）会默认请求到哪个云环境的资源
        //   此处请填入环境 ID, 环境 ID 可打开云控制台查看
        //   如不填则使用默认环境（第一个创建的环境）
        env: 'cloudbase-8gk2qjlv0a197407', // 请替换为您的云开发环境ID
        traceUser: true,
      });
    }

    // 检查更新
    this.checkForUpdate();

    // 获取用户信息
    this.getUserInfo();
  },

  onShow() {
    // 小程序显示时的逻辑
  },

  onHide() {
    // 小程序隐藏时的逻辑
  },

  // 检查小程序更新
  checkForUpdate() {
    const updateManager = wx.getUpdateManager();

    updateManager.onCheckForUpdate(function (res) {
      // 请求完新版本信息的回调
      console.log('检查更新结果:', res.hasUpdate);
    });

    updateManager.onUpdateReady(function () {
      wx.showModal({
        title: '更新提示',
        content: '新版本已经准备好，是否重启应用？',
        success(res) {
          if (res.confirm) {
            // 新的版本已经下载好，调用 applyUpdate 应用新版本并重启
            updateManager.applyUpdate();
          }
        }
      });
    });

    updateManager.onUpdateFailed(function () {
      // 新版本下载失败
      console.error('新版本下载失败');
    });
  },

  // 获取用户信息
  getUserInfo() {
    // 检查登录状态
    wx.getSetting({
      success: res => {
        if (res.authSetting['scope.userInfo']) {
          // 已经授权，可以直接调用 getUserInfo 获取头像昵称
          wx.getUserInfo({
            success: res => {
              this.globalData.userInfo = res.userInfo;
              
              // 由于 getUserInfo 是网络请求，可能会在 Page.onLoad 之后才返回
              // 所以此处加入 callback 以防止这种情况
              if (this.userInfoReadyCallback) {
                this.userInfoReadyCallback(res);
              }
            }
          });
        }
      }
    });
  },

  // 全局数据
  globalData: {
    userInfo: null,
    openid: null,
    currentDate: null, // 当前选中的日期
    todayRecords: [], // 今日记录
    isRecording: false, // 是否正在录音
    recordingStartTime: null, // 录音开始时间
  },

  // 工具函数
  utils: {
    // 格式化日期
    formatDate(date, format = 'YYYY-MM-DD') {
      const d = new Date(date);
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const hour = String(d.getHours()).padStart(2, '0');
      const minute = String(d.getMinutes()).padStart(2, '0');
      const second = String(d.getSeconds()).padStart(2, '0');

      return format
        .replace('YYYY', year)
        .replace('MM', month)
        .replace('DD', day)
        .replace('HH', hour)
        .replace('mm', minute)
        .replace('ss', second);
    },

    // 格式化时长
    formatDuration(seconds) {
      const minutes = Math.floor(seconds / 60);
      const remainingSeconds = Math.floor(seconds % 60);
      return `${minutes}:${String(remainingSeconds).padStart(2, '0')}`;
    },

    // 显示加载提示
    showLoading(title = '加载中...') {
      wx.showLoading({
        title,
        mask: true
      });
    },

    // 隐藏加载提示
    hideLoading() {
      wx.hideLoading();
    },

    // 显示成功提示
    showSuccess(title) {
      wx.showToast({
        title,
        icon: 'success',
        duration: 2000
      });
    },

    // 显示错误提示
    showError(title) {
      wx.showToast({
        title,
        icon: 'none',
        duration: 2000
      });
    },

    // 确认对话框
    showConfirm(content, title = '提示') {
      return new Promise((resolve) => {
        wx.showModal({
          title,
          content,
          success(res) {
            resolve(res.confirm);
          }
        });
      });
    }
  }
});