// Twitter关注数追踪器 - 现代化弹窗脚本
class TwitterTrackerModernPopup {
  constructor() {
    this.apiConfig = null;
    this.init();
  }

  async init() {
    console.log('初始化弹窗...');

    // 添加页面入场动画
    this.addPageEntranceAnimation();

    // 加载API配置
    await this.loadApiConfig();

    // 绑定事件
    this.bindEvents();

    // 加载最新数据
    console.log('开始加载数据...');
    await this.loadLatestData();

    // 检查当前页面状态
    console.log('检查当前页面状态...');
    this.checkCurrentPage();

    console.log('弹窗初始化完成');
  }

  bindEvents() {
    const recordButton = document.getElementById('recordButton');
    const viewDetailsLink = document.getElementById('viewDetailsLink');
    const apiSettingsBtn = document.getElementById('apiSettingsBtn');
    const apiCloseBtn = document.getElementById('apiCloseBtn');
    const saveApiBtn = document.getElementById('saveApiBtn');
    const cancelApiBtn = document.getElementById('cancelApiBtn');
    const testApiBtn = document.getElementById('testApiBtn');
    const apiSettingsModal = document.getElementById('apiSettingsModal');

    recordButton.addEventListener('click', () => {
      this.recordData();
    });

    viewDetailsLink.addEventListener('click', (e) => {
      e.preventDefault();
      this.openOptionsPage();
    });

    // API设置相关事件
    apiSettingsBtn.addEventListener('click', () => {
      this.showApiSettings();
    });

    apiCloseBtn.addEventListener('click', () => {
      this.hideApiSettings();
    });

    cancelApiBtn.addEventListener('click', () => {
      this.hideApiSettings();
    });

    saveApiBtn.addEventListener('click', () => {
      this.saveApiConfig();
    });

    testApiBtn.addEventListener('click', () => {
      this.testApiConnection();
    });

    // 点击背景关闭modal
    apiSettingsModal.addEventListener('click', (e) => {
      if (e.target === apiSettingsModal) {
        this.hideApiSettings();
      }
    });

    // 添加键盘快捷键支持
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this.recordData();
      } else if (e.key === 'Escape') {
        this.hideApiSettings();
      }
    });
  }

  async checkCurrentPage() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const isTwitterPage = tab.url && (
        tab.url.includes('twitter.com') ||
        tab.url.includes('x.com')
      );

      const recordButton = document.getElementById('recordButton');
      const buttonText = document.getElementById('buttonText');

      if (isTwitterPage) {
        buttonText.textContent = '立即记录数据';
        this.showStatus('success', '当前页面是Twitter，可以直接记录', '✓');
      } else {
        buttonText.textContent = '智能查找Twitter页面';
        this.showStatus('warning', '将自动查找Twitter页面进行记录', '🔍');
      }
    } catch (error) {
      console.error('检查当前页面失败:', error);
    }
  }

  async recordData() {
    const recordButton = document.getElementById('recordButton');
    const buttonText = document.getElementById('buttonText');

    try {
      // 禁用按钮，显示加载状态
      recordButton.disabled = true;

      // 智能选择数据源
      let response;
      let dataSource = '';

      if (this.apiConfig && this.apiConfig.apiKey && this.apiConfig.apiSecret) {
        // 优先使用API
        console.log('使用API获取数据...');
        buttonText.innerHTML = '<span class="loading-spinner"></span>正在通过API获取数据...';

        try {
          response = await chrome.runtime.sendMessage({ action: 'fetchDataViaApi' });
          if (response && response.success) {
            dataSource = 'API';
            console.log('API数据获取成功');
          } else {
            console.log('API获取失败，降级到页面抓取:', response?.error);
            dataSource = '页面抓取(API失败)';
          }
        } catch (error) {
          console.log('API请求异常，降级到页面抓取:', error);
          dataSource = '页面抓取(API异常)';
        }
      }

      // 如果API失败或未配置，使用页面抓取
      if (!response || !response.success) {
        buttonText.innerHTML = '<span class="loading-spinner"></span>正在查找页面...';

        // 智能查找Twitter页面
        console.log('开始智能查找Twitter页面...');
        const twitterTab = await this.findTwitterTab();

        if (twitterTab) {
          console.log('找到Twitter页面:', twitterTab.url, 'ID:', twitterTab.id);
          buttonText.innerHTML = '<span class="loading-spinner"></span>正在抓取数据...';

          try {
            response = await chrome.runtime.sendMessage({
              action: 'extractDataFromTab',
              tabId: twitterTab.id
            });
          } catch (error) {
            console.log('与后台脚本通信失败:', error);
            response = { success: false, error: '后台脚本未响应' };
          }
        } else {
          // 没有找到Twitter页面，自动打开一个
          buttonText.innerHTML = '<span class="loading-spinner"></span>正在打开页面...';

          const newTab = await this.openTwitterProfile();
          if (newTab) {
            this.showStatus('success', '已打开Twitter页面，正在加载...', '🚀');

            // 等待页面加载后自动抓取
            setTimeout(async () => {
              try {
                console.log('页面加载完成，开始自动抓取...');
                buttonText.innerHTML = '<span class="loading-spinner"></span>自动抓取中...';

                let pageResponse;
                try {
                  pageResponse = await chrome.runtime.sendMessage({
                    action: 'extractDataFromTab',
                    tabId: newTab.id
                  });
                } catch (error) {
                  console.log('自动抓取与后台脚本通信失败:', error);
                  pageResponse = { success: false, error: '后台脚本未响应' };
                }

                await this.handleDataResponse(pageResponse, '页面抓取');
              } catch (error) {
                console.error('自动抓取失败:', error);
                this.showStatus('warning', '自动抓取失败，请手动重试', '⚠️');
                recordButton.disabled = false;
                buttonText.textContent = '立即记录数据';
              }
            }, 5000); // 等待5秒让页面完全加载

            return; // 提前返回，等待自动抓取完成
          } else {
            this.showStatus('error', '无法打开Twitter页面', '❌');
            recordButton.disabled = false;
            buttonText.textContent = '立即记录数据';
            return;
          }
        }
      }

      // 处理响应
      await this.handleDataResponse(response, dataSource);

    } catch (error) {
      console.error('数据获取失败:', error);
      this.showStatus('error', '操作失败，请重试', '❌');
      recordButton.disabled = false;
      buttonText.textContent = '立即记录数据';
    }
  }

  async handleDataResponse(response, dataSource) {
    const recordButton = document.getElementById('recordButton');
    const buttonText = document.getElementById('buttonText');

    // 无论成功与否，都尝试加载最新数据显示
    console.log('开始加载最新数据以更新显示...');
    await this.loadLatestData();

    if (response && response.success) {
      console.log('数据记录成功！数据源:', dataSource);

      // 如果是API数据，需要保存
      if (dataSource.includes('API') && response.data) {
        try {
          await chrome.runtime.sendMessage({
            action: 'saveTwitterData',
            data: response.data
          });
        } catch (error) {
          console.error('保存API数据失败:', error);
        }
      }

      // 显示成功状态，包含数据源信息
      const sourceIcon = dataSource.includes('API') ? '🔌' : '🕷️';
      this.showStatus('success', `数据记录成功！(${dataSource})`, sourceIcon);
      this.celebrateSuccess();
    } else {
      console.log('数据记录失败，显示历史数据:', response);
      this.showStatus('warning', '显示历史数据，请刷新页面重试', '⚠️');
    }

    // 恢复按钮状态
    recordButton.disabled = false;
    buttonText.textContent = '立即记录数据';
  }

  // 智能查找Twitter页面
  async findTwitterTab() {
    console.log('正在查找所有打开的标签页...');

    // 获取所有标签页
    const tabs = await chrome.tabs.query({});
    console.log('找到标签页数量:', tabs.length);

    // 查找Twitter/X标签页（排除开发者页面）
    const twitterTabs = tabs.filter(tab =>
      tab.url && (
        (tab.url.includes('twitter.com') && !tab.url.includes('developer.')) ||
        (tab.url.includes('x.com') && !tab.url.includes('developer.x.com'))
      )
    );

    console.log('找到Twitter标签页:', twitterTabs.length);

    if (twitterTabs.length === 0) {
      return null;
    }

    // 优先查找ttmouse用户主页
    let user主页Tab = twitterTabs.find(tab =>
      tab.url.includes('/ttmouse') &&
      !tab.url.includes('/status/') &&
      !tab.url.includes('/home') &&
      !tab.url.includes('/explore')
    );

    // 如果没找到ttmouse，再查找其他用户主页
    if (!user主页Tab) {
      user主页Tab = twitterTabs.find(tab =>
        tab.url.match(/\/[^\/]+$/) &&
        !tab.url.includes('/status/') &&
        !tab.url.includes('/home') &&
        !tab.url.includes('/explore') &&
        !tab.url.includes('/notifications') &&
        !tab.url.includes('/messages')
      );
    }

    if (user主页Tab) {
      console.log('找到用户主页:', user主页Tab.url);
      return user主页Tab;
    }

    // 如果没有用户主页，返回第一个Twitter标签页
    console.log('使用第一个Twitter标签页:', twitterTabs[0].url);
    return twitterTabs[0];
  }

  // 自动打开Twitter用户主页
  async openTwitterProfile() {
    try {
      // 尝试从存储中获取用户名，添加错误处理
      let latestData;
      try {
        latestData = await chrome.runtime.sendMessage({ action: 'getLatestData' });
      } catch (error) {
        console.log('获取最新数据失败，使用默认URL:', error);
        latestData = null;
      }

      let profileUrl = 'https://x.com/home'; // 默认URL

      if (latestData && latestData.data && latestData.data.username) {
        const username = latestData.data.username.replace('@', '');
        profileUrl = `https://x.com/${username}`;
        console.log('使用保存的用户名:', username);
      }

      console.log('正在打开:', profileUrl);
      const newTab = await chrome.tabs.create({
        url: profileUrl,
        active: false // 在后台打开，不切换标签页
      });

      console.log('新标签页已创建:', newTab.id);
      return newTab;

    } catch (error) {
      console.error('打开Twitter页面失败:', error);
      return null;
    }
  }

  async loadLatestData() {
    try {
      console.log('开始加载最近几天数据...');

      // 检查runtime是否可用
      if (!chrome.runtime || !chrome.runtime.id) {
        console.log('Chrome runtime尚未准备就绪，等待重试...');
        setTimeout(() => this.loadLatestData(), 500);
        return;
      }

      // 使用Promise包装异步消息，添加重试机制
      const response = await new Promise((resolve) => {
        const message = { action: 'getAllData' };

        chrome.runtime.sendMessage(message, (response) => {
          // 检查runtime.lastError
          if (chrome.runtime.lastError) {
            console.log('runtime.lastError:', chrome.runtime.lastError.message);
            if (chrome.runtime.lastError.message.includes('No SW') ||
                chrome.runtime.lastError.message.includes('Could not establish connection')) {
              // Service Worker未就绪，延迟重试
              setTimeout(() => {
                chrome.runtime.sendMessage(message, (retryResponse) => {
                  if (chrome.runtime.lastError) {
                    console.log('重试失败，显示空状态');
                    resolve({ data: [] });
                  } else {
                    resolve(retryResponse);
                  }
                });
              }, 1000);
            } else {
              resolve({ data: [] });
            }
          } else {
            resolve(response);
          }
        });
      });

      console.log('收到数据响应:', response);

      if (response && response.data && response.data.length > 0) {
        console.log('数据加载成功，显示用户资料和最近数据。数据条数:', response.data.length);
        console.log('第一条数据:', response.data[0]);
        this.displayRecentData(response.data);
        this.addCardAnimation();
      } else {
        console.log('暂无数据，显示空状态。响应:', response);
        this.showEmptyState();
      }
    } catch (error) {
      console.error('加载数据失败:', error);
      this.showEmptyState();
    }
  }

  displayRecentData(allData) {
    // 按时间排序，获取最新的数据
    const sortedData = [...allData].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    const latest = sortedData[0];

    // 显示用户资料
    this.displayUserProfile(latest);

    // 获取最近7天的数据
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const recentData = sortedData.filter(item => new Date(item.timestamp) >= sevenDaysAgo);

    // 显示最近几天的数据卡片
    this.displayRecentDaysData(recentData, latest);
  }

  displayRecentDaysData(recentData, latest) {
    const dataCard = document.getElementById('dataCard');
    if (!dataCard) return;

    // 确定数据源
    const dataSource = latest.dataSource || '抓取';
    const sourceIcon = dataSource === 'api' ? '🔌' : '🕷️';
    const sourceText = dataSource === 'api' ? 'API数据' : '页面抓取';

    // 创建历史趋势数据的HTML，避免重复显示当前统计数据
    let recentDaysHTML = `
      <div class="recent-data-container">
        <div class="current-data-header">
          <div class="current-data-title">历史趋势</div>
          <div class="data-time">${new Date(latest.timestamp).toLocaleDateString('zh-CN')}</div>
          <div class="data-source-indicator">${sourceIcon} ${sourceText}</div>
        </div>

        <div class="recent-days-section">
          <div class="section-header">
            <div class="section-title">最近记录</div>
            <div class="record-count">${recentData.length} 条记录</div>
          </div>
          <div class="recent-days-grid">
    `;

    // 显示最近几天的历史数据（不包括最新的，因为已经在头部显示了）
    const historicalData = recentData.slice(1, 4); // 跳过最新的，显示接下来的3条
    historicalData.forEach((item, index) => {
      const date = new Date(item.timestamp);
      const dateStr = date.toLocaleDateString('zh-CN', {
        month: 'short',
        day: 'numeric',
        weekday: 'short'
      });

      recentDaysHTML += `
        <div class="recent-day-item" style="animation-delay: ${index * 0.08}s">
          <div class="day-header">
            <div class="day-date">${dateStr}</div>
          </div>
          <div class="day-stats" style="grid-template-columns: repeat(3, 1fr);">
            <div class="day-stat">
              <span class="stat-number">${item.following.toLocaleString()}</span>
              <span class="stat-label">Following</span>
              ${item.followingDelta ? `<span class="stat-change ${this.getChangeClass(item.followingDelta)}">${this.formatChange(item.followingDelta)}</span>` : ''}
            </div>
            <div class="day-stat">
              <span class="stat-number">${item.followers.toLocaleString()}</span>
              <span class="stat-label">Followers</span>
              ${item.followersDelta ? `<span class="stat-change ${this.getChangeClass(item.followersDelta)}">${this.formatChange(item.followersDelta)}</span>` : ''}
            </div>
            <div class="day-stat">
              <span class="stat-number">${(item.tweets || 0).toLocaleString()}</span>
              <span class="stat-label">Tweets</span>
              ${item.tweetsDelta ? `<span class="stat-change ${this.getChangeClass(item.tweetsDelta)}">${this.formatChange(item.tweetsDelta)}</span>` : ''}
            </div>
          </div>
        </div>
      `;
    });

    // 添加汇总统计
    if (recentData.length > 1) {
      const firstRecord = recentData[recentData.length - 1];
      const totalFollowingChange = latest.following - firstRecord.following;
      const totalFollowersChange = latest.followers - firstRecord.followers;
      const totalTweetsChange = (latest.tweets || 0) - (firstRecord.tweets || 0);

      recentDaysHTML += `
        <div class="summary-card" style="animation-delay: ${historicalData.length * 0.08}s">
          <div class="summary-title">统计汇总</div>
          <div class="summary-stats" style="grid-template-columns: repeat(3, 1fr);">
            <div class="summary-item">
              <div class="summary-label">Following变化</div>
              <div class="summary-change ${this.getChangeClass(totalFollowingChange)}">${this.formatChange(totalFollowingChange)}</div>
            </div>
            <div class="summary-item">
              <div class="summary-label">Followers变化</div>
              <div class="summary-change ${this.getChangeClass(totalFollowersChange)}">${this.formatChange(totalFollowersChange)}</div>
            </div>
            <div class="summary-item">
              <div class="summary-label">Tweets变化</div>
              <div class="summary-change ${this.getChangeClass(totalTweetsChange)}">${this.formatChange(totalTweetsChange)}</div>
            </div>
          </div>
        </div>
      `;
    }

    recentDaysHTML += `
          </div>
        </div>
      </div>
    `;

    dataCard.innerHTML = recentDaysHTML;
    dataCard.style.display = 'block';
    dataCard.classList.add('slide-up');

    // 添加动画
    const items = dataCard.querySelectorAll('.recent-day-item, .summary-card');
    items.forEach(item => {
      item.classList.add('fade-in');
    });
  }

  displayCurrentSnapshot(latest) {
    // 显示当前数据快照（保留原有的数据卡片显示逻辑）
    const dataCard = document.getElementById('dataCard');
    if (!dataCard) return;

    // 如果有数据，显示当前快照
    if (latest) {
      // 这里可以添加一个简单的当前数据显示，或者依靠下面的displayRecentDaysData来显示完整信息
    }
  }

  getChangeClass(change) {
    if (change > 0) return 'change-positive';
    if (change < 0) return 'change-negative';
    return 'change-neutral';
  }

  formatChange(change) {
    if (change > 0) return `+${change}`;
    if (change < 0) return change.toString();
    return '±0';
  }

  displayUserProfile(data) {
    console.log('开始显示用户资料:', data);

    const userProfile = document.getElementById('userProfile');
    const userAvatar = document.getElementById('userAvatar');
    const userDisplayName = document.getElementById('userDisplayName');
    const userUsername = document.getElementById('userUsername');
    const userBio = document.getElementById('userBio');
    const quickFollowing = document.getElementById('quickFollowing');
    const quickFollowers = document.getElementById('quickFollowers');
    const quickTweets = document.getElementById('quickTweets');

    if (!userProfile || !userAvatar || !userDisplayName || !userUsername) {
      console.error('用户资料元素未找到');
      return;
    }

    // 显示头像
    if (data.avatar) {
      userAvatar.innerHTML = `<img src="${data.avatar}" alt="头像" />`;
    } else {
      userAvatar.innerHTML = '<span>👤</span>';
    }

    // 显示用户名
    const displayName = data.displayName || '未知用户';
    const username = data.username || '@unknown';

    userDisplayName.textContent = displayName;
    userUsername.textContent = username;

    // 显示个人简介
    if (data.bio && data.bio.trim()) {
      userBio.textContent = data.bio;
      userBio.style.display = 'block';
    } else {
      userBio.style.display = 'none';
    }

    // 显示快速统计数据，带动画效果
    if (quickFollowing && quickFollowers && quickTweets) {
      this.animateNumber(quickFollowing, data.following || 0);
      this.animateNumber(quickFollowers, data.followers || 0);
      this.animateNumber(quickTweets, data.tweets || 0);
      console.log('快速统计数据已更新:', {
        following: data.following,
        followers: data.followers,
        tweets: data.tweets
      });
    }

    // 显示用户资料卡片，带优雅动画
    userProfile.style.display = 'flex';
    userProfile.style.animation = 'none';
    userProfile.offsetHeight; // 触发重排
    userProfile.style.animation = 'fadeInUp 0.5s var(--ease-out-back) forwards';
    console.log('用户资料卡片已显示');
  }

  displayChange(element, change) {
    if (change > 0) {
      element.textContent = `+${change}`;
      element.className = 'stat-change change-positive';
    } else if (change < 0) {
      element.textContent = change.toString();
      element.className = 'stat-change change-negative';
    } else {
      element.textContent = '±0';
      element.className = 'stat-change change-neutral';
    }
  }

  showEmptyState() {
    const dataCard = document.getElementById('dataCard');
    dataCard.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📊</div>
        <div class="empty-title">暂无数据</div>
        <div class="empty-description">点击上方按钮开始记录您的关注数据</div>
      </div>
    `;
    dataCard.style.display = 'block';
    dataCard.classList.add('slide-up');
  }

  showStatus(type, message, icon = '') {
    const statusSection = document.getElementById('statusSection');
    const statusIcon = document.getElementById('statusIcon');
    const statusMessage = document.getElementById('statusMessage');

    // 设置状态样式
    statusSection.className = 'status-message status-' + type;
    statusIcon.textContent = icon;
    statusMessage.textContent = message;

    statusSection.style.display = 'flex';

    // 3秒后自动隐藏
    setTimeout(() => {
      statusSection.style.display = 'none';
    }, 3000);
  }

  celebrateSuccess() {
    // 添加成功动画效果
    const button = document.getElementById('recordButton');
    button.style.transform = 'scale(0.95)';
    setTimeout(() => {
      button.style.transform = 'scale(1)';
    }, 100);

    // 触发成功音效（如果需要）
    this.playSuccessSound();
  }

  addCardAnimation() {
    const dataCard = document.getElementById('dataCard');
    if (dataCard.style.display === 'block') {
      dataCard.style.animation = 'none';
      setTimeout(() => {
        dataCard.style.animation = '';
      }, 10);
    }
  }

  playSuccessSound() {
    // 这里可以添加成功音效
    // 由于浏览器限制，可以使用Web Audio API创建简单的成功音效
    try {
      const audioContext = new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);

      oscillator.frequency.value = 523.25; // C5音符
      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);

      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.5);
    } catch (error) {
      console.log('音效播放失败:', error);
    }
  }

  openOptionsPage() {
    chrome.runtime.openOptionsPage();
  }

  // API配置相关方法
  async loadApiConfig() {
    try {
      const result = await chrome.storage.local.get(['twitterApiConfig']);
      this.apiConfig = result.twitterApiConfig || null;

      // 更新API状态指示器
      this.updateApiStatusIndicator();

      console.log('API配置加载完成:', this.apiConfig ? '已配置' : '未配置');
    } catch (error) {
      console.error('加载API配置失败:', error);
      this.apiConfig = null;
      this.updateApiStatusIndicator();
    }
  }

  updateApiStatusIndicator() {
    const indicator = document.getElementById('apiStatusIndicator');
    if (this.apiConfig && this.apiConfig.apiKey && this.apiConfig.apiSecret) {
      indicator.classList.remove('disabled');
    } else {
      indicator.classList.add('disabled');
    }
  }

  showApiSettings() {
    const modal = document.getElementById('apiSettingsModal');
    const apiKeyInput = document.getElementById('apiKey');
    const apiSecretInput = document.getElementById('apiSecret');
    const targetUsernameInput = document.getElementById('targetUsername');

    // 填充现有配置
    if (this.apiConfig) {
      apiKeyInput.value = this.apiConfig.apiKey || '';
      apiSecretInput.value = this.apiConfig.apiSecret || '';
      targetUsernameInput.value = this.apiConfig.targetUsername || '';
    }

    modal.classList.add('show');
    this.hideApiStatusMessage();
  }

  hideApiSettings() {
    const modal = document.getElementById('apiSettingsModal');
    modal.classList.remove('show');
  }

  showApiStatusMessage(message, type = 'info') {
    const statusMessage = document.getElementById('apiStatusMessage');
    statusMessage.textContent = message;
    statusMessage.className = `api-status-message show ${type}`;
  }

  hideApiStatusMessage() {
    const statusMessage = document.getElementById('apiStatusMessage');
    statusMessage.classList.remove('show');
  }

  async saveApiConfig() {
    const apiKey = document.getElementById('apiKey').value.trim();
    const apiSecret = document.getElementById('apiSecret').value.trim();
    const targetUsername = document.getElementById('targetUsername').value.trim();

    if (!apiKey || !apiSecret) {
      this.showApiStatusMessage('请填写API Key和API Secret', 'error');
      return;
    }

    // 验证API Key格式
    if (!apiKey || apiKey.length < 20) {
      this.showApiStatusMessage('API Key格式无效。请确保您使用的是有效的Twitter API Key。', 'error');
      return;
    }

    // 验证API Secret格式
    if (apiSecret.length < 20) {
      this.showApiStatusMessage('API Secret格式无效。请确保您使用的是Twitter API v2的有效Secret。', 'error');
      return;
    }

    // 保存配置
    this.apiConfig = {
      apiKey,
      apiSecret,
      targetUsername: targetUsername || undefined
    };

    try {
      await chrome.storage.local.set({ twitterApiConfig: this.apiConfig });
      this.showApiStatusMessage('API配置已保存', 'success');
      this.updateApiStatusIndicator();

      // 2秒后自动关闭
      setTimeout(() => {
        this.hideApiSettings();
      }, 2000);
    } catch (error) {
      console.error('保存API配置失败:', error);
      this.showApiStatusMessage('保存失败，请重试', 'error');
    }
  }

  async testApiConnection() {
    const apiKey = document.getElementById('apiKey').value.trim();
    const apiSecret = document.getElementById('apiSecret').value.trim();

    if (!apiKey || !apiSecret) {
      this.showApiStatusMessage('请先填写API Key和API Secret', 'error');
      return;
    }

    // 前端快速验证API Key格式
    if (!apiKey || apiKey.length < 20) {
      this.showApiStatusMessage('API Key格式无效。请确保您使用的是有效的Twitter API Key。', 'error');
      return;
    }

    // 前端快速验证API Secret格式
    if (apiSecret.length < 20) {
      this.showApiStatusMessage('API Secret格式无效。请确保您使用的是Twitter API v2的有效Secret。', 'error');
      return;
    }

    const testBtn = document.getElementById('testApiBtn');
    testBtn.disabled = true;
    testBtn.textContent = '测试中...';

    try {
      const response = await chrome.runtime.sendMessage({
        action: 'testApiConnection',
        apiKey,
        apiSecret
      });

      if (response && response.success) {
        this.showApiStatusMessage('API连接测试成功！', 'success');
      } else {
        this.showApiStatusMessage('API连接测试失败: ' + (response?.error || '未知错误'), 'error');
      }
    } catch (error) {
      console.error('API连接测试失败:', error);
      this.showApiStatusMessage('API连接测试失败: ' + error.message, 'error');
    } finally {
      testBtn.disabled = false;
      testBtn.textContent = '测试连接';
    }
  }

  // 数字动画效果
  animateNumber(element, targetNumber) {
    const startNumber = 0;
    const duration = 600; // 0.6秒动画
    const startTime = performance.now();

    const updateNumber = (currentTime) => {
      const elapsedTime = currentTime - startTime;
      const progress = Math.min(elapsedTime / duration, 1);

      // 使用简单的easeOut缓动
      const easeProgress = 1 - Math.pow(1 - progress, 3);
      const currentNumber = Math.floor(startNumber + (targetNumber - startNumber) * easeProgress);

      element.textContent = currentNumber.toLocaleString();

      if (progress < 1) {
        requestAnimationFrame(updateNumber);
      }
    };

    requestAnimationFrame(updateNumber);
  }

  // 页面入场动画
  addPageEntranceAnimation() {
    // 页面整体淡入
    document.body.style.opacity = '0';
    document.body.style.animation = 'fadeIn 0.2s ease-out forwards';

    // 主容器延迟显示
    const mainContainer = document.querySelector('.main-container');
    if (mainContainer) {
      mainContainer.style.opacity = '0';
      mainContainer.style.animation = 'fadeIn 0.3s ease-out 0.1s forwards';
    }
  }
}

// 初始化现代弹窗，确保Chrome扩展环境准备就绪
document.addEventListener('DOMContentLoaded', () => {
  // 等待一小段时间确保Chrome扩展完全加载
  setTimeout(() => {
    if (chrome.runtime && chrome.runtime.id) {
      console.log('Chrome扩展环境已准备就绪，开始初始化...');
      new TwitterTrackerModernPopup();
    } else {
      console.log('Chrome扩展环境未准备就绪，延迟初始化...');
      setTimeout(() => {
        new TwitterTrackerModernPopup();
      }, 500);
    }
  }, 100);
});
