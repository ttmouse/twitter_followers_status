// Twitter关注数追踪器 - 现代化选项页面脚本
class TwitterTrackerModernOptions {
  constructor() {
    this.currentPage = 1;
    this.itemsPerPage = 10;
    this.allData = [];
    this.filteredData = [];
    this.sortConfig = { field: 'timestamp', direction: 'desc' };

    this.init();
  }

  async init() {
    console.log('初始化现代化选项页面...');

    // 绑定事件
    this.bindEvents();

    // 加载数据
    await this.loadData();

    // 初始化界面
    this.initializeUI();
  }

  bindEvents() {
    // 调试按钮
    const debugButton = document.getElementById('debugButton');
    if (debugButton) {
      debugButton.addEventListener('click', () => this.debugStorage());
    }

    // 导出按钮
    const exportButton = document.getElementById('exportButton');
    if (exportButton) {
      exportButton.addEventListener('click', () => this.exportData());
    }

    // 搜索功能
    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => this.handleSearch(e.target.value));
    }

    // 筛选功能
    const filterSelect = document.getElementById('filterSelect');
    if (filterSelect) {
      filterSelect.addEventListener('change', (e) => this.handleFilter(e.target.value));
    }

    // 排序功能
    const sortSelect = document.getElementById('sortSelect');
    if (sortSelect) {
      sortSelect.addEventListener('change', (e) => this.handleSort(e.target.value));
    }

    // 刷新按钮
    const refreshButton = document.getElementById('refreshButton');
    if (refreshButton) {
      refreshButton.addEventListener('click', () => this.refreshData());
    }

    // 分页控制
    this.bindPaginationEvents();
  }

  bindPaginationEvents() {
    const prevButton = document.getElementById('prevPage');
    const nextButton = document.getElementById('nextPage');
    const pageInput = document.getElementById('pageInput');

    if (prevButton) {
      prevButton.addEventListener('click', () => this.goToPage(this.currentPage - 1));
    }
    if (nextButton) {
      nextButton.addEventListener('click', () => this.goToPage(this.currentPage + 1));
    }
    if (pageInput) {
      pageInput.addEventListener('change', (e) => {
        const page = parseInt(e.target.value);
        if (page >= 1 && page <= this.getTotalPages()) {
          this.goToPage(page);
        }
      });
    }
  }

  async loadData() {
    try {
      console.log('开始加载存储数据...');
      this.showLoadingState();

      // 使用 Promise 包装异步消息
      const response = await new Promise((resolve) => {
        chrome.runtime.sendMessage({ action: 'getAllData' }, (response) => {
          console.log('收到数据响应:', response);
          resolve(response);
        });
      });

      if (response && response.data) {
        this.allData = response.data;
        this.filteredData = [...this.allData];
        console.log('成功加载数据:', this.allData.length, '条记录');
        this.processData();
      } else {
        console.log('没有找到数据');
        this.allData = [];
        this.filteredData = [];
        this.showEmptyState();
      }
    } catch (error) {
      console.error('加载数据失败:', error);
      this.showErrorState('加载数据失败: ' + error.message);
    }
  }

  processData() {
    console.log('开始处理数据，数据条数:', this.filteredData.length);
    if (this.filteredData.length === 0) {
      console.log('没有数据，显示空状态');
      this.showEmptyState();
      return;
    }

    console.log('开始更新各个组件...');
    // 更新统计信息
    console.log('1. 更新统计信息');
    this.updateStatistics();

    // 更新用户资料
    console.log('2. 更新用户资料');
    this.updateUserProfile();

    // 渲染数据表格
    console.log('3. 渲染数据表格');
    this.renderDataTable();

    // 更新分页
    console.log('4. 更新分页');
    this.updatePagination();

    console.log('数据处理完成');
  }

  updateStatistics() {
    console.log('开始更新统计信息...');
    const stats = this.calculateStatistics();
    console.log('计算的统计数据:', stats);

    // 更新统计卡片
    this.updateStatCard('currentFollowing', stats.currentFollowing);
    this.updateStatCard('currentFollowers', stats.currentFollowers);
    this.updateStatCard('totalDays', stats.totalDays);
    this.updateStatCard('avgFollowingGrowth', stats.avgFollowingGrowth);
    this.updateStatCard('avgFollowersGrowth', stats.avgFollowersGrowth);
    this.updateStatCard('bestFollowersDay', stats.bestFollowersDay);

    // 显示统计区域
    const statsContainer = document.getElementById('statsContainer');
    console.log('找到统计容器:', statsContainer);
    if (statsContainer) {
      statsContainer.style.display = 'grid';
      console.log('统计容器已设置为显示');
      try {
        this.addAnimation(statsContainer, 'fadeInUp');
        console.log('统计容器动画已添加');
      } catch (error) {
        console.error('添加统计容器动画失败:', error);
      }
    }
  }

  calculateStatistics() {
    if (this.filteredData.length === 0) {
      return {
        currentFollowing: 0,
        currentFollowers: 0,
        totalDays: 0,
        avgFollowingGrowth: '0',
        avgFollowersGrowth: '0',
        bestFollowersDay: { value: 0, date: '-' }
      };
    }

    const sortedData = [...this.filteredData].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    const latest = sortedData[sortedData.length - 1];

    // 计算总天数
    const uniqueDays = new Set(sortedData.map(item => item.timestamp.split('T')[0])).size;

    // 计算平均增长
    let totalFollowingGrowth = 0;
    let totalFollowersGrowth = 0;
    let bestFollowersDay = { value: 0, date: '-' };

    for (let i = 1; i < sortedData.length; i++) {
      const followingGrowth = sortedData[i].followingDelta || 0;
      const followersGrowth = sortedData[i].followersDelta || 0;

      totalFollowingGrowth += followingGrowth;
      totalFollowersGrowth += followersGrowth;

      if (followersGrowth > bestFollowersDay.value) {
        bestFollowersDay = {
          value: followersGrowth,
          date: new Date(sortedData[i].timestamp).toLocaleDateString('zh-CN')
        };
      }
    }

    const avgFollowingGrowth = sortedData.length > 1 ?
      (totalFollowingGrowth / (sortedData.length - 1)).toFixed(1) : '0';
    const avgFollowersGrowth = sortedData.length > 1 ?
      (totalFollowersGrowth / (sortedData.length - 1)).toFixed(1) : '0';

    return {
      currentFollowing: latest.following,
      currentFollowers: latest.followers,
      totalDays: uniqueDays,
      avgFollowingGrowth: avgFollowingGrowth > 0 ? `+${avgFollowingGrowth}` : avgFollowingGrowth,
      avgFollowersGrowth: avgFollowersGrowth > 0 ? `+${avgFollowersGrowth}` : avgFollowersGrowth,
      bestFollowersDay: bestFollowersDay.value > 0 ?
        `+${bestFollowersDay.value} (${bestFollowersDay.date})` : '-'
    };
  }

  updateStatCard(elementId, value) {
    const element = document.getElementById(elementId);
    if (element) {
      if (typeof value === 'object' && value.value !== undefined) {
        element.textContent = value.value.toLocaleString();
      } else if (typeof value === 'number') {
        element.textContent = value.toLocaleString();
      } else {
        element.textContent = value;
      }
    }
  }

  updateUserProfile() {
    if (this.filteredData.length === 0) return;

    const latest = this.filteredData[this.filteredData.length - 1];

    // 更新用户资料头部
    const userProfileHeader = document.getElementById('userProfileHeader');
    if (userProfileHeader) {
      userProfileHeader.style.display = 'block';
      this.addAnimation(userProfileHeader, 'fadeInUp');
    }

    // 更新头像
    const userAvatarHeader = document.getElementById('userAvatarHeader');
    if (userAvatarHeader && latest.avatar) {
      userAvatarHeader.innerHTML = `<img src="${latest.avatar}" alt="用户头像" style="width: 100%; height: 100%; border-radius: 50%; object-fit: cover;">`;
    }

    // 更新用户信息
    const userDisplayNameHeader = document.getElementById('userDisplayNameHeader');
    if (userDisplayNameHeader) {
      userDisplayNameHeader.textContent = latest.displayName || '未知用户';
    }

    const userUsernameHeader = document.getElementById('userUsernameHeader');
    if (userUsernameHeader) {
      userUsernameHeader.textContent = latest.username || '@unknown';
    }

    const userBioHeader = document.getElementById('userBioHeader');
    if (userBioHeader) {
      if (latest.bio && latest.bio.trim()) {
        userBioHeader.textContent = latest.bio;
        userBioHeader.style.display = 'block';
      } else {
        userBioHeader.style.display = 'none';
      }
    }

    // 更新变化量显示
    this.updateChangeDisplays(latest);
  }

  updateChangeDisplays(data) {
    const followingChange = document.getElementById('followingChange');
    const followersChange = document.getElementById('followersChange');

    if (followingChange) {
      this.updateChangeElement(followingChange, data.followingDelta);
    }
    if (followersChange) {
      this.updateChangeElement(followersChange, data.followersDelta);
    }
  }

  updateChangeElement(element, change) {
    if (change > 0) {
      element.textContent = `+${change}`;
      element.className = 'stat-change positive';
    } else if (change < 0) {
      element.textContent = change.toString();
      element.className = 'stat-change negative';
    } else {
      element.textContent = '±0';
      element.className = 'stat-change neutral';
    }
  }

  renderDataTable() {
    const contentArea = document.getElementById('contentArea');
    if (!contentArea) return;

    const startIndex = (this.currentPage - 1) * this.itemsPerPage;
    const endIndex = startIndex + this.itemsPerPage;
    const pageData = this.filteredData.slice(startIndex, endIndex);

    let tableHTML = `
      <div class="data-table-container">
        <table class="data-table">
          <thead>
            <tr>
              <th>日期时间</th>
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

    pageData.forEach((item, index) => {
      const date = new Date(item.timestamp);
      const dateStr = date.toLocaleString('zh-CN');

      tableHTML += `
        <tr style="animation-delay: ${index * 0.05}s">
          <td>${dateStr}</td>
          <td class="number-cell">${item.following.toLocaleString()}</td>
          <td class="number-cell">${item.followers.toLocaleString()}</td>
          <td class="change-cell ${this.getChangeClass(item.followingDelta)}">${this.formatChange(item.followingDelta)}</td>
          <td class="change-cell ${this.getChangeClass(item.followersDelta)}">${this.formatChange(item.followersDelta)}</td>
          <td class="change-cell ${this.getChangeClass(item.followingGrowthRate)}">${this.formatGrowthRate(item.followingGrowthRate)}</td>
          <td class="change-cell ${this.getChangeClass(item.followersGrowthRate)}">${this.formatGrowthRate(item.followersGrowthRate)}</td>
        </tr>
      `;
    });

    tableHTML += `
          </tbody>
        </table>
      </div>
    `;

    contentArea.innerHTML = tableHTML;

    // 添加动画
    const rows = contentArea.querySelectorAll('tbody tr');
    rows.forEach((row, index) => {
      this.addAnimation(row, 'slideIn');
    });

    // 显示导出按钮
    const exportButton = document.getElementById('exportButton');
    if (exportButton && this.filteredData.length > 0) {
      exportButton.style.display = 'inline-flex';
    }
  }

  getChangeClass(value) {
    if (value > 0) return 'change-positive';
    if (value < 0) return 'change-negative';
    return 'change-neutral';
  }

  formatChange(value) {
    if (value > 0) return `+${value}`;
    if (value < 0) return value.toString();
    return '±0';
  }

  formatGrowthRate(value) {
    if (!value || value === '0%') return '-';
    if (value.startsWith('+')) return value;
    if (parseFloat(value) > 0) return `+${value}`;
    return value;
  }

  updatePagination() {
    const totalPages = this.getTotalPages();
    const prevButton = document.getElementById('prevPage');
    const nextButton = document.getElementById('nextPage');
    const pageInput = document.getElementById('pageInput');
    const totalPagesSpan = document.getElementById('totalPages');

    if (prevButton) {
      prevButton.disabled = this.currentPage <= 1;
    }
    if (nextButton) {
      nextButton.disabled = this.currentPage >= totalPages;
    }
    if (pageInput) {
      pageInput.value = this.currentPage;
    }
    if (totalPagesSpan) {
      totalPagesSpan.textContent = totalPages;
    }
  }

  getTotalPages() {
    return Math.ceil(this.filteredData.length / this.itemsPerPage);
  }

  goToPage(page) {
    const totalPages = this.getTotalPages();
    if (page < 1 || page > totalPages) return;

    this.currentPage = page;
    this.renderDataTable();
    this.updatePagination();
  }

  handleSearch(query) {
    if (!query.trim()) {
      this.filteredData = [...this.allData];
    } else {
      const lowerQuery = query.toLowerCase();
      this.filteredData = this.allData.filter(item => {
        const date = new Date(item.timestamp).toLocaleDateString('zh-CN');
        return date.includes(lowerQuery) ||
               item.following.toString().includes(lowerQuery) ||
               item.followers.toString().includes(lowerQuery);
      });
    }
    this.currentPage = 1;
    this.processData();
  }

  handleFilter(filterType) {
    switch (filterType) {
      case 'all':
        this.filteredData = [...this.allData];
        break;
      case 'recent':
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        this.filteredData = this.allData.filter(item =>
          new Date(item.timestamp) >= thirtyDaysAgo
        );
        break;
      case 'growth':
        this.filteredData = this.allData.filter(item =>
          (item.followersDelta || 0) > 0 || (item.followingDelta || 0) > 0
        );
        break;
      default:
        this.filteredData = [...this.allData];
    }
    this.currentPage = 1;
    this.processData();
  }

  handleSort(sortType) {
    switch (sortType) {
      case 'date-desc':
        this.filteredData.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
        break;
      case 'date-asc':
        this.filteredData.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
        break;
      case 'followers-desc':
        this.filteredData.sort((a, b) => b.followers - a.followers);
        break;
      case 'followers-asc':
        this.filteredData.sort((a, b) => a.followers - b.followers);
        break;
      default:
        this.filteredData.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    }
    this.renderDataTable();
  }

  async refreshData() {
    await this.loadData();
  }

  async debugStorage() {
    try {
      console.log('开始调试存储...');

      // 获取所有存储数据
      const response = await new Promise((resolve) => {
        chrome.runtime.sendMessage({ action: 'getAllData' }, resolve);
      });

      console.log('存储调试信息:', response);

      // 显示调试信息
      const debugInfo = {
        totalRecords: response?.data?.length || 0,
        latestRecord: response?.data?.[response.data.length - 1] || null,
        storageKeys: Object.keys(localStorage || {}),
        timestamp: new Date().toISOString()
      };

      alert('调试信息:\n' + JSON.stringify(debugInfo, null, 2));

    } catch (error) {
      console.error('调试失败:', error);
      alert('调试失败: ' + error.message);
    }
  }

  exportData() {
    if (this.filteredData.length === 0) {
      alert('没有数据可以导出');
      return;
    }

    try {
      // 准备CSV数据
      const csvHeaders = [
        '日期时间',
        'Following',
        'Followers',
        'Following变化',
        'Followers变化',
        'Following增长率',
        'Followers增长率',
        '用户名',
        '显示名称',
        '个人简介'
      ];

      const csvRows = this.filteredData.map(item => [
        new Date(item.timestamp).toLocaleString('zh-CN'),
        item.following,
        item.followers,
        item.followingDelta || 0,
        item.followersDelta || 0,
        item.followingGrowthRate || '',
        item.followersGrowthRate || '',
        item.username || '',
        item.displayName || '',
        item.bio || ''
      ]);

      // 生成CSV内容
      const csvContent = [
        csvHeaders.join(','),
        ...csvRows.map(row => row.map(cell => `"${cell}"`).join(','))
      ].join('\n');

      // 创建下载链接
      const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);

      link.setAttribute('href', url);
      link.setAttribute('download', `twitter_data_${new Date().toISOString().split('T')[0]}.csv`);
      link.style.visibility = 'hidden';

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      this.showStatus('success', '数据导出成功！');

    } catch (error) {
      console.error('导出失败:', error);
      this.showStatus('error', '导出失败: ' + error.message);
    }
  }

  showLoadingState() {
    const contentArea = document.getElementById('contentArea');
    if (contentArea) {
      contentArea.innerHTML = `
        <div class="loading-state">
          <div class="spinner"></div>
          <p>正在加载数据...</p>
        </div>
      `;
    }
  }

  showEmptyState() {
    const contentArea = document.getElementById('contentArea');
    if (contentArea) {
      contentArea.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">📊</div>
          <div class="empty-title">暂无数据</div>
          <div class="empty-description">
            请使用扩展弹窗开始记录您的Twitter关注数据<br>
            数据将在这里显示详细的分析和趋势
          </div>
        </div>
      `;
    }
  }

  showErrorState(message) {
    const contentArea = document.getElementById('contentArea');
    if (contentArea) {
      contentArea.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">❌</div>
          <div class="empty-title">加载失败</div>
          <div class="empty-description">${message}</div>
        </div>
      `;
    }
  }

  showStatus(type, message) {
    // 创建状态提示元素
    const statusDiv = document.createElement('div');
    statusDiv.className = `status-message status-${type}`;
    statusDiv.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      padding: 12px 20px;
      border-radius: 8px;
      background: ${type === 'success' ? '#10b981' : type === 'error' ? '#ef4444' : '#f59e0b'};
      color: white;
      font-size: 14px;
      font-weight: 500;
      z-index: 1000;
      animation: slideIn 0.3s ease-out;
    `;
    statusDiv.textContent = message;

    document.body.appendChild(statusDiv);

    // 3秒后自动移除
    setTimeout(() => {
      if (statusDiv.parentNode) {
        statusDiv.parentNode.removeChild(statusDiv);
      }
    }, 3000);
  }

  addAnimation(element, animationName) {
    if (!element) return;

    // 简化动画，只使用 fadeInUp，避免使用不存在的动画
    element.style.animation = 'none';
    element.offsetHeight; // 触发重排
    element.style.animation = '';

    if (animationName === 'fadeInUp') {
      element.style.animation = `${animationName} 0.6s ease-out forwards`;
    } else if (animationName === 'slideIn') {
      // 使用 fadeInUp 替代 slideIn
      element.style.animation = `fadeInUp 0.6s ease-out forwards`;
    }
  }

  initializeUI() {
    // 移除页面加载动画，直接显示内容
    // document.body.style.opacity = '0';
    // document.body.style.animation = 'fadeIn 0.5s ease-out forwards';

    // 初始化工具提示
    this.initializeTooltips();

    // 添加键盘快捷键支持
    this.initializeKeyboardShortcuts();
  }

  initializeTooltips() {
    // 为按钮添加工具提示
    const buttons = document.querySelectorAll('[title]');
    buttons.forEach(button => {
      button.addEventListener('mouseenter', (e) => {
        this.showTooltip(e.target, e.target.title);
      });

      button.addEventListener('mouseleave', (e) => {
        this.hideTooltip();
      });
    });
  }

  showTooltip(element, text) {
    // 创建工具提示元素
    const tooltip = document.createElement('div');
    tooltip.className = 'tooltip';
    tooltip.textContent = text;
    tooltip.style.cssText = `
      position: absolute;
      background: #1f2937;
      color: white;
      padding: 6px 12px;
      border-radius: 6px;
      font-size: 12px;
      white-space: nowrap;
      z-index: 1001;
      pointer-events: none;
      animation: fadeIn 0.2s ease-out;
    `;

    document.body.appendChild(tooltip);

    // 定位工具提示
    const rect = element.getBoundingClientRect();
    tooltip.style.left = rect.left + (rect.width / 2) - (tooltip.offsetWidth / 2) + 'px';
    tooltip.style.top = rect.top - tooltip.offsetHeight - 8 + 'px';

    element._tooltip = tooltip;
  }

  hideTooltip() {
    document.querySelectorAll('.tooltip').forEach(tooltip => {
      if (tooltip.parentNode) {
        tooltip.parentNode.removeChild(tooltip);
      }
    });
  }

  initializeKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
      // Ctrl/Cmd + R: 刷新数据
      if ((e.ctrlKey || e.metaKey) && e.key === 'r') {
        e.preventDefault();
        this.refreshData();
      }

      // Ctrl/Cmd + E: 导出数据
      if ((e.ctrlKey || e.metaKey) && e.key === 'e') {
        e.preventDefault();
        this.exportData();
      }

      // Ctrl/Cmd + D: 调试存储
      if ((e.ctrlKey || e.metaKey) && e.key === 'd') {
        e.preventDefault();
        this.debugStorage();
      }
    });
  }
}

// 初始化现代化选项页面
document.addEventListener('DOMContentLoaded', () => {
  console.log('DOM加载完成，初始化选项页面...');
  new TwitterTrackerModernOptions();
});