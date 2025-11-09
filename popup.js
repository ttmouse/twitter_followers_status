// Twitter关注数追踪器 - 弹窗脚本
class TwitterTrackerPopup {
  constructor() {
    this.init();
  }

  async init() {
    // 绑定事件
    this.bindEvents();

    // 加载最新数据
    await this.loadLatestData();

    // 检查当前页面状态
    this.checkCurrentPage();
  }

  bindEvents() {
    const recordButton = document.getElementById('recordButton');
    const viewDetailsLink = document.getElementById('viewDetailsLink');

    recordButton.addEventListener('click', () => {
      this.recordData();
    });

    viewDetailsLink.addEventListener('click', (e) => {
      e.preventDefault();
      this.openOptionsPage();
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
        this.showStatus('success', '当前页面是Twitter，可以直接记录');
      } else {
        buttonText.textContent = '智能查找Twitter页面';
        this.showStatus('warning', '将自动查找Twitter页面进行记录');
      }
    } catch (error) {
      console.error('检查当前页面失败:', error);
    }
  }

  async recordData() {
    const recordButton = document.getElementById('recordButton');
    const buttonText = document.getElementById('buttonText');

    try {
      // 显示加载状态
      recordButton.disabled = true;
      buttonText.innerHTML = '<span class="loading"></span>正在查找Twitter页面...';

      // 智能查找Twitter页面
      console.log('开始智能查找Twitter页面...');
      const twitterTab = await this.findTwitterTab();

      if (twitterTab) {
        console.log('找到Twitter页面:', twitterTab.url, 'ID:', twitterTab.id);
        buttonText.innerHTML = '<span class="loading"></span>正在记录数据...';

        // 直接向后台脚本发送抓取请求
        const response = await chrome.runtime.sendMessage({
          action: 'extractDataFromTab',
          tabId: twitterTab.id
        });
        console.log('弹窗收到后台脚本响应:', response);

        // 无论抓取成功与否，都尝试加载最新数据显示
        console.log('弹窗加载最新数据...');
        await this.loadLatestData();

        if (response && response.success) {
          console.log('弹窗显示成功状态');
          this.showStatus('success', '数据记录成功！');
        } else {
          console.log('数据记录可能失败，但会显示最新数据:', response?.error);
          const latestData = await chrome.runtime.sendMessage({ action: 'getLatestData' });
          if (latestData && latestData.data) {
            this.showStatus('warning', '显示历史数据，请刷新页面重试');
          } else {
            this.showStatus('error', response?.error || '数据记录失败');
          }
        }
      } else {
        // 没有找到Twitter页面，自动打开一个
        console.log('未找到Twitter页面，正在自动打开...');
        buttonText.innerHTML = '<span class="loading"></span>正在打开Twitter页面...';

        const newTab = await this.openTwitterProfile();
        if (newTab) {
          this.showStatus('success', '已打开Twitter页面，正在等待加载...');

          // 等待页面加载后自动抓取
          setTimeout(async () => {
            try {
              console.log('页面加载完成，开始自动抓取...');
              const response = await chrome.runtime.sendMessage({
                action: 'extractDataFromTab',
                tabId: newTab.id
              });

              if (response && response.success) {
                this.showStatus('success', '自动抓取成功！');
                await this.loadLatestData();
              } else {
                this.showStatus('warning', '自动抓取失败，请手动重试');
              }
            } catch (error) {
              console.error('自动抓取失败:', error);
              this.showStatus('warning', '自动抓取失败，请手动重试');
            }
          }, 5000); // 等待5秒让页面完全加载
        } else {
          this.showStatus('error', '无法打开Twitter页面');
        }
      }
    } catch (error) {
      console.error('智能查找失败:', error);
      this.showStatus('error', '操作失败，请重试');
    } finally {
      // 恢复按钮状态
      recordButton.disabled = false;
      buttonText.textContent = '立即记录数据';
    }
  }

  // 智能查找Twitter页面
  async findTwitterTab() {
    console.log('正在查找所有打开的标签页...');

    // 获取所有标签页
    const tabs = await chrome.tabs.query({});
    console.log('找到标签页数量:', tabs.length);

    // 查找Twitter/X标签页
    const twitterTabs = tabs.filter(tab =>
      tab.url && (
        tab.url.includes('twitter.com') ||
        tab.url.includes('x.com')
      )
    );

    console.log('找到Twitter标签页:', twitterTabs.length);

    if (twitterTabs.length === 0) {
      return null;
    }

    // 优先查找用户主页
    let user主页Tab = twitterTabs.find(tab =>
      tab.url.match(/\/[^\/]+$/) &&
      !tab.url.includes('/home') &&
      !tab.url.includes('/explore')
    );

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
      // 尝试从存储中获取用户名
      const latestData = await chrome.runtime.sendMessage({ action: 'getLatestData' });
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
      console.log('弹窗开始加载最新数据...');

      // 使用Promise包装异步消息
      const response = await new Promise((resolve) => {
        chrome.runtime.sendMessage({ action: 'getLatestData' }, (response) => {
          console.log('弹窗收到的响应:', response);
          resolve(response);
        });
      });

      if (response && response.data) {
        console.log('弹窗显示数据:', response.data);
        this.displayLatestData(response.data);
      } else {
        console.log('弹窗没有数据，显示空状态');
        this.showEmptyState();
      }
    } catch (error) {
      console.error('弹窗加载最新数据失败:', error);
      this.showEmptyState();
    }
  }

  displayLatestData(data) {
    // 显示用户资料
    this.displayUserProfile(data);

    const latestDataSection = document.getElementById('latestDataSection');
    const latestFollowing = document.getElementById('latestFollowing');
    const latestFollowers = document.getElementById('latestFollowers');
    const followingChange = document.getElementById('followingChange');
    const followersChange = document.getElementById('followersChange');
    const latestTime = document.getElementById('latestTime');

    // 显示最新数据
    latestFollowing.textContent = data.following.toLocaleString();
    latestFollowers.textContent = data.followers.toLocaleString();
    latestTime.textContent = new Date(data.timestamp).toLocaleString('zh-CN', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    // 显示变化量
    this.displayChange(followingChange, data.followingDelta);
    this.displayChange(followersChange, data.followersDelta);

    latestDataSection.style.display = 'block';
  }

  displayUserProfile(data) {
    const userProfile = document.getElementById('userProfile');
    const userAvatar = document.getElementById('userAvatar');
    const avatarPlaceholder = document.getElementById('avatarPlaceholder');
    const userDisplayName = document.getElementById('userDisplayName');
    const userUsername = document.getElementById('userUsername');
    const userBio = document.getElementById('userBio');

    // 显示头像
    if (data.avatar) {
      userAvatar.innerHTML = `<img src="${data.avatar}" alt="头像" />`;
    } else {
      userAvatar.innerHTML = '<span id="avatarPlaceholder">👤</span>';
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

    // 显示用户资料卡片
    userProfile.style.display = 'flex';
  }

  displayChange(element, change) {
    if (change > 0) {
      element.textContent = `+${change}`;
      element.className = 'data-change change-positive';
    } else if (change < 0) {
      element.textContent = change.toString();
      element.className = 'data-change change-negative';
    } else {
      element.textContent = '±0';
      element.className = 'data-change change-neutral';
    }
  }

  showEmptyState() {
    const latestDataSection = document.getElementById('latestDataSection');
    latestDataSection.innerHTML = `
      <div class="empty-state">
        暂无数据<br>
        点击上方按钮开始记录
      </div>
    `;
    latestDataSection.style.display = 'block';
  }

  showStatus(type, message) {
    const statusSection = document.getElementById('statusSection');
    const statusTitle = document.getElementById('statusTitle');
    const statusMessage = document.getElementById('statusMessage');

    // 设置状态样式
    statusSection.className = 'status-section';
    if (type === 'error') {
      statusSection.classList.add('error');
      statusTitle.textContent = '错误';
    } else if (type === 'success') {
      statusSection.classList.add('success');
      statusTitle.textContent = '成功';
    } else if (type === 'warning') {
      statusSection.classList.add('warning');
      statusTitle.textContent = '提示';
    } else {
      statusTitle.textContent = '提示';
    }

    statusMessage.textContent = message;
    statusSection.style.display = 'block';

    // 3秒后自动隐藏
    setTimeout(() => {
      statusSection.style.display = 'none';
    }, 3000);
  }

  openOptionsPage() {
    chrome.runtime.openOptionsPage();
  }
}

// 初始化弹窗
document.addEventListener('DOMContentLoaded', () => {
  new TwitterTrackerPopup();
});