// Twitter关注数追踪器 - 内容脚本
// 防止重复注入
if (typeof window.twitterTrackerLoaded === 'undefined') {
  window.twitterTrackerLoaded = true;

class TwitterTracker {
  constructor() {
    this.isTwitterPage = this.checkIfTwitterPage();
  }

  checkIfTwitterPage() {
    return window.location.hostname === 'twitter.com' ||
           window.location.hostname === 'x.com';
  }

  // 抓取用户完整数据
  extractUserData() {
    try {
      // 抓取关注数数据
      const followLinks = document.querySelectorAll('a[href*="/following"], a[href*="/verified_followers"]');
      let following = 0;
      let followers = 0;

      followLinks.forEach(link => {
        const href = link.getAttribute('href');
        const numberElement = link.querySelector('span.css-1jxf684');

        if (numberElement) {
          const number = parseInt(numberElement.textContent.replace(/,/g, ''));

          if (href && href.includes('/following')) {
            following = number;
          } else if (href && (href.includes('/verified_followers') || href.includes('/followers'))) {
            followers = number;
          }
        }
      });

      // 抓取用户头像
      let avatar = '';
      // 根据实际HTML结构精确匹配
      const avatarSelectors = [
        'img[alt="Opens profile photo"]',
        'img[src*="profile_images"]',
        'div[data-testid="UserAvatar-Container"] img[src*="pbs.twimg.com"]',
        'a[href*="/photo"] img[src*="pbs.twimg.com"]',
        '.css-9pa8cd[src*="profile_images"]'
      ];

      for (const selector of avatarSelectors) {
        const element = document.querySelector(selector);
        if (element && element.src && element.src.includes('pbs.twimg.com')) {
          avatar = element.src;
          break;
        }
      }

      // 抓取用户昵称
      let username = '';
      let displayName = '';

      // 根据实际HTML结构精确匹配
      // 先抓取用户名 (@ttmouse)
      const usernameElement = document.querySelector('div[data-testid="UserScreenName"] span');
      if (usernameElement) {
        username = usernameElement.textContent.trim();
      }

      // 抓取显示名称 (ttmouse)
      const displayNameElement = document.querySelector('div[data-testid="UserName"] div[dir="ltr"] span');
      if (displayNameElement) {
        displayName = displayNameElement.textContent.trim();
      }

      // 备选方案：如果上面的选择器不工作，使用更广泛的选择器
      if (!username || !displayName) {
        const allUsernameElements = document.querySelectorAll('div[data-testid="UserName"] span');
        const allScreenNameElements = document.querySelectorAll('div[data-testid="UserScreenName"] span');

        for (const element of allScreenNameElements) {
          const text = element.textContent.trim();
          if (text.startsWith('@') && text.length > 1) {
            username = text;
            break;
          }
        }

        for (const element of allUsernameElements) {
          const text = element.textContent.trim();
          if (!text.includes('@') && text.length > 0 && text !== 'Edit profile') {
            displayName = text;
            break;
          }
        }
      }

      // 最后的备选方案：从URL获取用户名
      if (!username) {
        const urlMatch = window.location.pathname.match(/^\/([^\/]+)/);
        if (urlMatch && urlMatch[1] &&
            !urlMatch[1].includes('home') &&
            !urlMatch[1].includes('explore')) {
          username = '@' + urlMatch[1];
        }
      }

      // 如果还是没有显示名称，使用用户名的简化版本
      if (!displayName && username) {
        displayName = username.replace('@', '');
      }

      // 抓取个人简介
      let bio = '';
      // 根据实际HTML结构精确匹配
      const bioElement = document.querySelector('div[data-testid="UserDescription"] span');
      if (bioElement) {
        bio = bioElement.textContent.trim();
      }

      // 备选方案：如果上面的选择器不工作
      if (!bio) {
        const bioElements = document.querySelectorAll('div[data-testid="UserDescription"] span');
        for (const element of bioElements) {
          const text = element.textContent.trim();
          if (text.length > 0 && !text.includes('Following') && !text.includes('Followers')) {
            bio = text;
            break;
          }
        }
      }

      // 调试信息
      console.log('抓取到的数据:', {
        following,
        followers,
        avatar,
        username,
        displayName,
        bio
      });

      // 验证数据有效性
      if (following > 0 && followers > 0) {
        return {
          following,
          followers,
          avatar,
          username,
          displayName,
          bio
        };
      }

      return null;
    } catch (error) {
      console.error('Twitter数据抓取失败:', error);
      return null;
    }
  }

  // 发送数据到background script
  async sendDataToBackground() {
    console.log('内容脚本开始发送数据到后台...');
    const data = this.extractUserData();
    console.log('内容脚本提取到的数据:', data);

    if (data) {
      try {
        console.log('内容脚本向后台发送消息:', { action: 'saveTwitterData', data });
        const response = await chrome.runtime.sendMessage({
          action: 'saveTwitterData',
          data: data
        });
        console.log('内容脚本收到后台响应:', response);

        // 显示抓取成功通知
        const displayName = data.displayName || data.username || '用户';
        this.showNotification(`${displayName} 数据已记录: Following ${data.following}, Followers ${data.followers}`);

        return response;
      } catch (error) {
        console.error('发送数据失败:', error);
        this.showNotification('数据记录失败', 'error');
        return { success: false, error: error.message };
      }
    } else {
      this.showNotification('未找到关注数据', 'warning');
      return { success: false, error: '未找到关注数据' };
    }
  }

  // 显示通知
  showNotification(message, type = 'success') {
    // 创建简单的通知元素
    const notification = document.createElement('div');
    notification.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      z-index: 10000;
      padding: 12px 20px;
      border-radius: 8px;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 14px;
      font-weight: 500;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      transition: all 0.3s ease;
      max-width: 300px;
    `;

    // 根据类型设置样式
    const colors = {
      success: { bg: '#10b981', text: '#ffffff' },
      error: { bg: '#ef4444', text: '#ffffff' },
      warning: { bg: '#f59e0b', text: '#ffffff' }
    };

    const color = colors[type] || colors.success;
    notification.style.backgroundColor = color.bg;
    notification.style.color = color.text;
    notification.textContent = message;

    document.body.appendChild(notification);

    // 3秒后自动移除
    setTimeout(() => {
      if (notification.parentNode) {
        notification.parentNode.removeChild(notification);
      }
    }, 3000);
  }
}

// 初始化追踪器
const tracker = new TwitterTracker();

// 监听来自popup的消息
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('内容脚本收到消息:', request);

  // 响应 ping 消息用于检查脚本是否加载
  if (request.action === 'ping') {
    console.log('收到 ping 消息，返回 pong');
    sendResponse({ pong: true });
    return;
  }

  if (request.action === 'extractData') {
    tracker.sendDataToBackground().then(response => {
      console.log('内容脚本收到后台响应:', response);

      // 返回统一格式的响应给popup
      if (response && response.success) {
        const successResponse = { success: true, data: response.data };
        console.log('内容脚本发送成功响应给popup:', successResponse);
        sendResponse(successResponse);
      } else {
        const errorResponse = { success: false, error: response?.error || '数据记录失败' };
        console.log('内容脚本发送失败响应给popup:', errorResponse);
        sendResponse(errorResponse);
      }
    }).catch(error => {
      console.error('处理消息时出错:', error);
      const errorResponse = { success: false, error: error.message };
      console.log('内容脚本发送异常响应给popup:', errorResponse);
      sendResponse(errorResponse);
    });
    return true; // 保持消息通道开放
  }
});

// 页面加载完成后的初始化
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    console.log('Twitter追踪器已加载');
  });
} else {
  console.log('Twitter追踪器已加载');
}

} // 关闭防止重复注入的if语句