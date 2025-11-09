// Twitter关注数追踪器 - 选项页面脚本
class TwitterTrackerOptions {
  constructor() {
    this.allData = [];
    this.init();
  }

  async init() {
    await this.loadData();
    this.bindEvents();
    this.renderContent();
  }

  bindEvents() {
    const exportButton = document.getElementById('exportButton');
    const debugButton = document.getElementById('debugButton');

    if (exportButton) {
      exportButton.addEventListener('click', () => {
        this.exportData();
      });
    }

    if (debugButton) {
      debugButton.addEventListener('click', () => {
        this.debugStorage();
      });
    }
  }

  async loadData() {
    try {
      console.log('选项页面开始请求数据...');

      // 改为使用Promise来等待异步响应
      const response = await new Promise((resolve) => {
        chrome.runtime.sendMessage({ action: 'getAllData' }, (response) => {
          console.log('选项页面收到响应:', response);
          resolve(response);
        });
      });

      this.allData = response || [];
      console.log('已加载数据:', this.allData.length, '条记录');
      console.log('详细数据:', this.allData);

      // 如果还是没有数据，直接从存储读取
      if (this.allData.length === 0) {
        console.log('从后台脚本获取数据为空，直接从存储读取...');
        const items = await chrome.storage.local.get();
        console.log('直接访问存储的结果:', items);
        console.log('直接访问存储的键:', Object.keys(items));

        const twitterData = [];
        Object.keys(items).forEach(key => {
          if (/^\d{4}-\d{2}-\d{2}$/.test(key)) {
            twitterData.push(items[key]);
          }
        });

        twitterData.sort((a, b) => new Date(b.date) - new Date(a.date));
        this.allData = twitterData;
        console.log('直接读取后的数据:', this.allData);
      }

    } catch (error) {
      console.error('加载数据失败:', error);
      this.allData = [];
    }
  }

  renderContent() {
    const contentArea = document.getElementById('contentArea');
    const statsContainer = document.getElementById('statsContainer');

    if (this.allData.length === 0) {
      this.renderEmptyState(contentArea);
      statsContainer.style.display = 'none';
      return;
    }

    // 显示用户资料
    this.displayUserProfile();

    // 显示统计数据
    this.renderStats();
    statsContainer.style.display = 'grid';

    // 显示数据表格
    this.renderDataTable(contentArea);

    // 显示导出按钮
    const exportButton = document.getElementById('exportButton');
    if (exportButton) {
      exportButton.style.display = 'block';
    }
  }

  displayUserProfile() {
    if (this.allData.length === 0) return;

    const latestData = this.allData[0];
    const userProfileHeader = document.getElementById('userProfileHeader');
    const userAvatarHeader = document.getElementById('userAvatarHeader');
    const userDisplayNameHeader = document.getElementById('userDisplayNameHeader');
    const userUsernameHeader = document.getElementById('userUsernameHeader');
    const userBioHeader = document.getElementById('userBioHeader');

    // 显示头像
    if (latestData.avatar) {
      userAvatarHeader.innerHTML = `<img src="${latestData.avatar}" alt="头像" />`;
    } else {
      userAvatarHeader.innerHTML = '<span>👤</span>';
    }

    // 显示用户名
    const displayName = latestData.displayName || '未知用户';
    const username = latestData.username || '@unknown';

    userDisplayNameHeader.textContent = displayName;
    userUsernameHeader.textContent = username;

    // 显示个人简介
    if (latestData.bio && latestData.bio.trim()) {
      userBioHeader.textContent = latestData.bio;
      userBioHeader.style.display = 'block';
    } else {
      userBioHeader.style.display = 'none';
    }

    // 显示用户资料卡片
    userProfileHeader.style.display = 'flex';
  }

  renderEmptyState(container) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">📊</div>
        <div class="empty-state-title">暂无数据</div>
        <div class="empty-state-description">
          开始使用插件记录您的Twitter关注数据吧！
        </div>
        <a href="https://twitter.com" target="_blank" class="action-button">
          前往Twitter
        </a>
      </div>
    `;
  }

  renderStats() {
    if (this.allData.length === 0) return;

    const latest = this.allData[0];
    const earliest = this.allData[this.allData.length - 1];

    // 当前数据
    document.getElementById('currentFollowing').textContent = latest.following.toLocaleString();
    document.getElementById('currentFollowers').textContent = latest.followers.toLocaleString();

    // 变化量
    this.displayStatChange('followingChange', latest.followingDelta);
    this.displayStatChange('followersChange', latest.followersDelta);

    // 记录天数
    document.getElementById('totalDays').textContent = this.allData.length;

    // 计算统计数据
    const stats = this.calculateStatistics();
    document.getElementById('avgFollowingGrowth').textContent = stats.avgFollowingGrowth;
    document.getElementById('avgFollowersGrowth').textContent = stats.avgFollowersGrowth;
    document.getElementById('bestFollowersDay').textContent = stats.bestFollowersDay;
  }

  displayStatChange(elementId, change) {
    const element = document.getElementById(elementId);
    if (change > 0) {
      element.textContent = `+${change}`;
      element.className = 'stat-change change-positive';
    } else if (change < 0) {
      element.textContent = change.toString();
      element.className = 'stat-change change-negative';
    } else {
      element.textContent = '±0';
      element.className = 'stat-change';
    }
  }

  calculateStatistics() {
    let totalFollowingGrowth = 0;
    let totalFollowersGrowth = 0;
    let maxFollowersGrowth = 0;
    let bestFollowersDate = '';

    this.allData.forEach(data => {
      totalFollowingGrowth += data.followingDelta || 0;
      totalFollowersGrowth += data.followersDelta || 0;

      if (data.followersDelta > maxFollowersGrowth) {
        maxFollowersGrowth = data.followersDelta;
        bestFollowersDate = data.date;
      }
    });

    const validDays = this.allData.length > 1 ? this.allData.length - 1 : 1;

    return {
      avgFollowingGrowth: (totalFollowingGrowth / validDays).toFixed(1),
      avgFollowersGrowth: (totalFollowersGrowth / validDays).toFixed(1),
      bestFollowersDay: maxFollowersGrowth > 0 ? `+${maxFollowersGrowth} (${bestFollowersDate})` : '暂无增长'
    };
  }

  renderDataTable(container) {
    let tableHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>日期</th>
            <th>时间</th>
            <th>Following</th>
            <th>Followers</th>
            <th>Following变化</th>
            <th>Followers变化</th>
            <th>Following增长率</th>
            <th>Followers增长率</th>
          </tr>
        </thead>
        <tbody>
    `;

    this.allData.forEach(data => {
      const date = new Date(data.date).toLocaleDateString('zh-CN', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });

      const time = new Date(data.timestamp).toLocaleTimeString('zh-CN', {
        hour: '2-digit',
        minute: '2-digit'
      });

      tableHTML += `
        <tr>
          <td>${date}</td>
          <td>${time}</td>
          <td class="number-cell">${data.following.toLocaleString()}</td>
          <td class="number-cell">${data.followers.toLocaleString()}</td>
          <td class="change-cell">${this.formatChange(data.followingDelta)}</td>
          <td class="change-cell">${this.formatChange(data.followersDelta)}</td>
          <td>${this.formatGrowthRate(data.followingGrowthRate)}</td>
          <td>${this.formatGrowthRate(data.followersGrowthRate)}</td>
        </tr>
      `;
    });

    tableHTML += `
        </tbody>
      </table>
    `;

    container.innerHTML = tableHTML;
  }

  formatChange(change) {
    if (change > 0) {
      return `<span class="change-positive">+${change}</span>`;
    } else if (change < 0) {
      return `<span class="change-negative">${change}</span>`;
    } else {
      return '<span class="change-neutral">±0</span>';
    }
  }

  formatGrowthRate(rate) {
    if (!rate || rate === '0%') {
      return '<span class="change-neutral">0%</span>';
    }

    const numericRate = parseFloat(rate);
    if (numericRate > 0) {
      return `<span class="change-positive">${rate}</span>`;
    } else if (numericRate < 0) {
      return `<span class="change-negative">${rate}</span>`;
    } else {
      return `<span class="change-neutral">${rate}</span>`;
    }
  }

  exportData() {
    if (this.allData.length === 0) {
      alert('没有数据可以导出');
      return;
    }

    // 准备CSV数据
    let csvContent = 'data:text/csv;charset=utf-8,';
    csvContent += '日期,时间,Following,Followers,Following变化,Followers变化,Following增长率,Followers增长率\n';

    this.allData.forEach(data => {
      const date = data.date;
      const time = new Date(data.timestamp).toLocaleTimeString('zh-CN');
      const row = [
        date,
        time,
        data.following,
        data.followers,
        data.followingDelta || 0,
        data.followersDelta || 0,
        data.followingGrowthRate || '0%',
        data.followersGrowthRate || '0%'
      ];
      csvContent += row.join(',') + '\n';
    });

    // 创建下载链接
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `twitter_follow_data_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);

    // 触发下载
    link.click();
    document.body.removeChild(link);

    // 显示成功消息
    this.showNotification('数据已导出');
  }

  showNotification(message) {
    // 创建通知元素
    const notification = document.createElement('div');
    notification.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: #10b981;
      color: white;
      padding: 12px 20px;
      border-radius: 8px;
      font-size: 14px;
      font-weight: 500;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      z-index: 10000;
    `;
    notification.textContent = message;

    document.body.appendChild(notification);

    // 3秒后移除
    setTimeout(() => {
      if (notification.parentNode) {
        notification.parentNode.removeChild(notification);
      }
    }, 3000);
  }

  debugStorage() {
    console.log('🔍 开始调试存储数据...');

    chrome.storage.local.get().then(items => {
      console.log('📦 存储中的所有数据:', items);
      console.log('📊 存储项数量:', Object.keys(items).length);
      console.log('🔑 所有存储键:', Object.keys(items));

      // 过滤Twitter数据
      const twitterData = {};
      Object.keys(items).forEach(key => {
        if (/^\d{4}-\d{2}-\d{2}$/.test(key)) {
          twitterData[key] = items[key];
        }
      });

      console.log('🐦 Twitter数据:', twitterData);
      console.log('📈 Twitter数据数量:', Object.keys(twitterData).length);

      // 显示调试信息到页面
      const contentArea = document.getElementById('contentArea');
      const debugInfo = document.createElement('div');
      debugInfo.style.cssText = `
        background: #f0f9ff;
        border: 2px solid #0ea5e9;
        border-radius: 8px;
        padding: 20px;
        margin: 20px 0;
        font-family: monospace;
        font-size: 12px;
        white-space: pre-wrap;
        max-height: 400px;
        overflow-y: auto;
      `;

      let debugText = `=== 存储调试信息 ===\n\n`;
      debugText += `总存储项数量: ${Object.keys(items).length}\n`;
      debugText += `Twitter数据数量: ${Object.keys(twitterData).length}\n\n`;
      debugText += `所有存储键:\n${Object.keys(items).join('\n')}\n\n`;

      if (Object.keys(twitterData).length > 0) {
        debugText += `Twitter数据:\n`;
        Object.keys(twitterData).forEach(key => {
          const data = twitterData[key];
          debugText += `\n${key}:\n`;
          debugText += `  Following: ${data.following}\n`;
          debugText += `  Followers: ${data.followers}\n`;
          debugText += `  用户名: ${data.username}\n`;
          debugText += `  昵称: ${data.displayName}\n`;
          debugText += `  时间: ${data.timestamp}\n`;
        });
      } else {
        debugText += '⚠️ 没有找到Twitter数据';
      }

      debugInfo.textContent = debugText;
      contentArea.innerHTML = '';
      contentArea.appendChild(debugInfo);

      this.showNotification('调试信息已显示，请查看控制台');
    });
  }
}

// 初始化选项页面
document.addEventListener('DOMContentLoaded', () => {
  new TwitterTrackerOptions();
});