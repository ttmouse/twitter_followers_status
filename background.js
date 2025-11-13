// Twitter关注数追踪器 - 后台脚本
class TwitterTrackerBackground {
  constructor() {
    this.init();
  }

  async init() {
    // 设置每日自动运行
    this.setupDailyAlarm();

    // 监听消息 - 直接在addEventListener内部处理所有逻辑
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      console.log('后台脚本收到消息:', request.action);

      if (request.action === 'getAllData') {
        console.log('后台脚本收到getAllData请求，准备同步处理...');

        // 同步方式读取存储
        chrome.storage.local.get().then(items => {
          console.log('从存储获取到数据:', items);

          // 过滤出Twitter数据
          const twitterData = [];
          Object.keys(items).forEach(key => {
            if (/^\d{4}-\d{2}-\d{2}$/.test(key)) {
              twitterData.push(items[key]);
            }
          });

          // 排序
          twitterData.sort((a, b) => new Date(b.date) - new Date(a.date));
          console.log('处理完成，准备sendResponse:', twitterData);

          // 同步返回 - 确保返回正确的格式
          sendResponse({ data: twitterData });
        }).catch(err => {
          console.error('获取数据失败:', err);
          sendResponse({ data: [] });
        });

        return true; // 关键：必须返回true
      }

      // 其他消息类型
      if (request.action === 'getLatestData') {
        chrome.storage.local.get().then(items => {
          const twitterData = [];
          Object.keys(items).forEach(key => {
            if (/^\d{4}-\d{2}-\d{2}$/.test(key)) {
              twitterData.push(items[key]);
            }
          });

          twitterData.sort((a, b) => new Date(b.date) - new Date(a.date));
          sendResponse({ data: twitterData[0] || null });
        });
        return true;
      }

      if (request.action === 'saveTwitterData') {
        this.saveTwitterData(request.data).then(result => {
          sendResponse(result);
        });
        return true;
      }

      if (request.action === 'extractDataFromTab') {
        this.extractDataFromTab(request.tabId).then(result => {
          sendResponse(result);
        });
        return true;
      }

      if (request.action === 'testApiConnection') {
        this.testApiConnection(request.apiKey, request.apiSecret).then(result => {
          sendResponse(result);
        });
        return true;
      }

      if (request.action === 'fetchDataViaApi') {
        this.fetchDataViaApiDirect().then(result => {
          sendResponse(result);
        });
        return true;
      }

      if (request.action === 'manualCapture') {
        this.handleManualCapture().then(result => {
          sendResponse(result);
        });
        return true;
      }

      // 未知操作
      sendResponse({ error: '未知操作' });
      return true;
    });

    // 监听插件安装
    chrome.runtime.onInstalled.addListener(() => {
      console.log('插件安装/更新，设置每日定时任务');
      this.setupDailyAlarm();
    });
  }

  // 设置每日定时任务
  setupDailyAlarm() {
    // 检查是否已经设置了定时任务
    chrome.alarms.get('dailyTwitterCheck').then(alarm => {
      if (!alarm) {
        console.log('创建新的每日定时任务');
        // 创建每日定时任务，固定在每天早上8点执行
        chrome.alarms.create('dailyTwitterCheck', {
          periodInMinutes: 24 * 60, // 24小时
          delayInMinutes: this.getMinutesUntilTargetHour(8) // 计算到下一个早上8点的时间
        });
      } else {
        console.log('每日定时任务已存在:', alarm);
      }
    });
  }

  // 计算到目标小时的分钟数
  getMinutesUntilTargetHour(targetHour) {
    const now = new Date();
    const target = new Date(now);
    target.setHours(targetHour, 0, 0, 0);

    // 如果目标时间已过，设置为明天
    if (target <= now) {
      target.setDate(target.getDate() + 1);
    }

    return Math.floor((target - now) / (1000 * 60));
  }

  // 保存Twitter数据
  async saveTwitterData(data) {
    try {
      console.log('开始保存Twitter数据:', data);

      // 获取昨天的数据来计算变化
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayDate = yesterday.toISOString().split('T')[0];

      const yesterdayData = await this.getHistoricalData(yesterdayDate);

      // 计算变化量
      let followingDelta = 0;
      let followersDelta = 0;
      let followingGrowthRate = '0%';
      let followersGrowthRate = '0%';

      if (yesterdayData) {
        followingDelta = data.following - yesterdayData.following;
        followersDelta = data.followers - yesterdayData.followers;

        if (yesterdayData.following > 0) {
          followingGrowthRate = ((followingDelta / yesterdayData.following) * 100).toFixed(2) + '%';
        }
        if (yesterdayData.followers > 0) {
          followersGrowthRate = ((followersDelta / yesterdayData.followers) * 100).toFixed(2) + '%';
        }
      }

      // 获取昨天数据用于计算推文变化
      const yesterdayTweets = yesterdayData ? yesterdayData.tweets || 0 : 0;
      const tweetsDelta = (data.tweets || 0) - yesterdayTweets;
      const tweetsGrowthRate = yesterdayTweets > 0 ? ((tweetsDelta / yesterdayTweets) * 100).toFixed(2) + '%' : '0%';

      // 构建完整数据对象
      const fullData = {
        date: this.getToday(),
        timestamp: new Date().toISOString(),
        following: data.following,
        followers: data.followers,
        tweets: data.tweets || 0,  // 新增推文总数
        avatar: data.avatar || '',
        username: data.username || '',
        displayName: data.displayName || '',
        bio: data.bio || '',
        // API额外数据
        listed: data.listed || 0,
        verified: data.verified || false,
        created_at: data.created_at || '',
        location: data.location || '',
        website: data.website || '',
        protected: data.protected || false,
        // 变化数据
        followingDelta: followingDelta,
        followersDelta: followersDelta,
        tweetsDelta: tweetsDelta,
        followingGrowthRate: followingGrowthRate,
        followersGrowthRate: followersGrowthRate,
        tweetsGrowthRate: tweetsGrowthRate
      };

      // 保存到本地存储
      await this.saveToStorage(this.getToday(), fullData);

      console.log('Twitter数据已保存:', fullData);

      // 显示浏览器通知
      const displayName = data.displayName || data.username || '用户';
      this.showBrowserNotification(
        `${displayName} 数据已更新`,
        `Following: ${data.following} (${followingDelta > 0 ? '+' : ''}${followingDelta}), ` +
        `Followers: ${data.followers} (${followersDelta > 0 ? '+' : ''}${followersDelta}), ` +
        `Tweets: ${data.tweets || 0} (${tweetsDelta > 0 ? '+' : ''}${tweetsDelta})`
      );

      return { success: true, data: fullData };

    } catch (error) {
      console.error('保存数据失败:', error);
      return { success: false, error: error.message };
    }
  }

  // 提取数据从指定标签页
  async extractDataFromTab(tabId) {
    try {
      console.log('开始提取数据，标签页ID:', tabId);

      // 检查内容脚本是否已注入
      const isInjected = await this.ensureContentScriptInjected(tabId);
      if (!isInjected) {
        throw new Error('无法注入内容脚本，请刷新Twitter页面后重试');
      }

      // 发送消息到内容脚本
      const response = await chrome.tabs.sendMessage(tabId, { action: 'extractData' });
      console.log('收到内容脚本响应:', response);

      if (response && response.success) {
        // 保存数据
        const saveResult = await this.saveTwitterData(response.data);
        console.log('数据提取并保存完成');
        return { success: true, data: saveResult.data };
      } else {
        throw new Error(response?.error || '数据提取失败');
      }

    } catch (error) {
      console.error('提取数据失败:', error);
      return { success: false, error: error.message };
    }
  }

  // 确保内容脚本已注入
  async ensureContentScriptInjected(tabId) {
    try {
      console.log('检查内容脚本是否已注入，标签页:', tabId);

      // 尝试发送ping消息
      const response = await chrome.tabs.sendMessage(tabId, { action: 'ping' });
      console.log('内容脚本响应:', response);
      return true;

    } catch (error) {
      console.log('内容脚本不存在或无响应，准备注入', error.message);

      try {
        // 注入内容脚本
        await chrome.scripting.executeScript({
          target: { tabId: tabId },
          files: ['content.js']
        });
        console.log('内容脚本注入成功');
        return true;
      } catch (injectionError) {
        console.error('内容脚本注入失败:', injectionError);
        throw new Error('无法注入内容脚本，请刷新Twitter页面后重试');
      }
    }
  }

  // 获取历史数据
  async getHistoricalData(date) {
    try {
      const result = await chrome.storage.local.get(date);
      return result[date] || null;
    } catch (error) {
      console.error('获取历史数据失败:', error);
      return null;
    }
  }

  // 获取最新数据
  async getLatestData() {
    try {
      const items = await chrome.storage.local.get();
      const twitterData = [];

      Object.keys(items).forEach(key => {
        if (/^\d{4}-\d{2}-\d{2}$/.test(key)) {
          twitterData.push(items[key]);
        }
      });

      twitterData.sort((a, b) => new Date(b.date) - new Date(a.date));
      return twitterData[0] || null;
    } catch (error) {
      console.error('获取最新数据失败:', error);
      return null;
    }
  }

  // 保存到存储
  async saveToStorage(key, data) {
    try {
      const storageData = {};
      storageData[key] = data;
      await chrome.storage.local.set(storageData);
      console.log(`数据已保存到存储，键: ${key}`);
    } catch (error) {
      console.error('保存到存储失败:', error);
      throw error;
    }
  }

  // 获取今天的日期字符串
  getToday() {
    return new Date().toISOString().split('T')[0];
  }

  // 显示浏览器通知（使用console.log避免图标问题）
  showBrowserNotification(title, message) {
    console.log(`🔔 ${title}: ${message}`);
  }

  // API相关方法
  async testApiConnection(apiKey, apiSecret) {
    try {
      console.log('开始测试API连接...');
      console.log('API Key前8位:', apiKey.substring(0, 8) + '...');

      // 清理API Key和Secret中的空白字符
      const cleanApiKey = apiKey.trim();
      const cleanApiSecret = apiSecret.trim();

      // 验证API Key格式（放宽验证规则，支持更多格式）
      if (!cleanApiKey || cleanApiKey.length < 20) {
        return {
          success: false,
          error: 'API Key格式无效。请确保您使用的是有效的Twitter API Key，且没有包含多余的空格或换行符。'
        };
      }

      // 验证API Secret格式
      if (!cleanApiSecret || cleanApiSecret.length < 20) {
        return {
          success: false,
          error: 'API Secret格式无效。请确保您使用的是Twitter API v2的有效Secret，且没有包含多余的空格或换行符。'
        };
      }

      // 使用Bearer Token认证测试API
      const credentials = btoa(`${cleanApiKey}:${cleanApiSecret}`);
      console.log('生成Basic认证凭据');

      const requestBody = new URLSearchParams({
        grant_type: 'client_credentials'
      });
      console.log('请求体:', requestBody.toString());

      const response = await fetch('https://api.twitter.com/oauth2/token', {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${credentials}`,
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'TwitterTracker/1.0'
        },
        body: requestBody
      });

      console.log('API响应状态:', response.status, response.statusText);
      console.log('API响应头:', Object.fromEntries(response.headers.entries()));

      const responseText = await response.text();
      console.log('API响应内容:', responseText);

      if (response.ok) {
        try {
          const data = JSON.parse(responseText);
          console.log('API连接测试成功:', data);
          return { success: true, data };
        } catch (parseError) {
          console.error('解析响应JSON失败:', parseError);
          return {
            success: false,
            error: 'API响应格式异常'
          };
        }
      } else {
        // 提供更详细的错误信息
        let errorMsg = `HTTP ${response.status}: ${response.statusText}`;

        if (response.status === 403) {
          errorMsg += '\n\n可能的原因：\n';
          errorMsg += '1. API Key或API Secret不正确\n';
          errorMsg += '2. 复制时包含了多余的空格或换行符\n';
          errorMsg += '3. API应用权限设置不正确\n';
          errorMsg += '4. 账户可能被限制访问Twitter API\n\n';
          errorMsg += '建议：请重新从Twitter Developer Portal复制API Key和Secret，确保没有多余字符。';
        } else if (response.status === 429) {
          errorMsg += '\n\nAPI请求过于频繁，请15分钟后再试。';
        }

        return {
          success: false,
          error: errorMsg + '\n\n详细错误: ' + responseText.substring(0, 200)
        };
      }
    } catch (error) {
      console.error('API连接测试异常:', error);
      console.error('错误堆栈:', error.stack);
      return {
        success: false,
        error: `网络请求失败: ${error.message}\n\n请检查网络连接并确保Chrome扩展有访问api.twitter.com的权限。`
      };
    }
  }

  // 带重试机制的API请求方法
  async fetchWithRetry(url, options, maxRetries = 3, baseDelay = 1000) {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        console.log(`API请求尝试 ${attempt}/${maxRetries}:`, url);

        const response = await fetch(url, options);

        // 如果成功或者是非限流错误，直接返回
        if (response.ok) {
          return { success: true, response };
        }

        // 如果是429错误（限流），进行重试
        if (response.status === 429) {
          const errorText = await response.text();

          if (attempt < maxRetries) {
            // 指数退避：每次重试延迟时间翻倍
            const delay = baseDelay * Math.pow(2, attempt - 1);
            console.log(`API限流，${delay}ms后进行第${attempt + 1}次重试...`);

            await new Promise(resolve => setTimeout(resolve, delay));
            continue;
          } else {
            // 最后一次重试失败
            return {
              success: false,
              error: 'API请求过于频繁，已达到最大重试次数。Twitter API有15分钟的重置限制。',
              rateLimit: true,
              status: 429
            };
          }
        }

        // 其他HTTP错误，不重试
        const errorText = await response.text();
        return {
          success: false,
          error: `HTTP ${response.status}: ${errorText.substring(0, 100)}`,
          status: response.status
        };

      } catch (error) {
        console.error(`API请求尝试 ${attempt} 失败:`, error);

        // 网络错误可以重试
        if (attempt < maxRetries && (error.name === 'TypeError' || error.message.includes('network'))) {
          const delay = baseDelay * Math.pow(2, attempt - 1);
          console.log(`网络错误，${delay}ms后进行第${attempt + 1}次重试...`);
          await new Promise(resolve => setTimeout(resolve, delay));
          continue;
        }

        // 其他错误或最后一次尝试失败
        return {
          success: false,
          error: `API请求失败: ${error.message}`
        };
      }
    }
  }

  // 直接API获取方法 - 不需要页面
  async fetchDataViaApiDirect() {
    try {
      console.log('开始直接通过API获取数据...');

      // 获取API配置
      const result = await chrome.storage.local.get(['twitterApiConfig']);
      const apiConfig = result.twitterApiConfig;

      if (!apiConfig || !apiConfig.apiKey || !apiConfig.apiSecret) {
        return { success: false, error: 'API配置不存在' };
      }

      // 获取Bearer Token
      const tokenResponse = await this.getBearerToken(apiConfig.apiKey, apiConfig.apiSecret);
      if (!tokenResponse.success) {
        return tokenResponse;
      }

      const bearerToken = tokenResponse.data.access_token;

      // 确定用户名
      let username = apiConfig.targetUsername;
      if (!username) {
        username = 'ttmouse'; // 默认用户名
      } else {
        username = username.replace('@', '');
      }

      console.log('查询用户名:', username);

      // 使用重试机制获取用户信息
      const userUrl = `https://api.twitter.com/2/users/by/username/${username}?user.fields=public_metrics,description,profile_image_url,verified,created_at,location,url,protected`;
      const requestOptions = {
        headers: {
          'Authorization': `Bearer ${bearerToken}`,
          'Content-Type': 'application/json',
          'User-Agent': 'TwitterTracker/1.0'
        }
      };

      const fetchResult = await this.fetchWithRetry(userUrl, requestOptions, 3, 2000);

      if (!fetchResult.success) {
        return fetchResult; // 返回错误信息
      }

      const userResponse = fetchResult.response;
      const userData = await userResponse.json();
      console.log('API用户数据:', userData);

      if (!userData.data) {
        return { success: false, error: '用户不存在或API权限不足' };
      }

      const user = userData.data;
      const metrics = user.public_metrics;

      return {
        success: true,
        data: {
          following: metrics.following_count,
          followers: metrics.followers_count,
          username: '@' + user.username,
          displayName: user.name,
          bio: user.description || '',
          avatar: user.profile_image_url || '',
          // API额外数据
          tweets: metrics.tweet_count || 0,
          listed: metrics.listed_count || 0,
          verified: user.verified || false,
          created_at: user.created_at || '',
          location: user.location || '',
          website: user.url || '',
          protected: user.protected || false,
          dataSource: 'api'
        }
      };

    } catch (error) {
      console.error('直接API数据获取失败:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async getBearerToken(apiKey, apiSecret) {
    try {
      // 清理API Key和Secret中的空白字符
      const cleanApiKey = apiKey.trim();
      const cleanApiSecret = apiSecret.trim();

      // 验证API Key格式（与testApiConnection保持一致）
      if (!cleanApiKey || cleanApiKey.length < 20) {
        return {
          success: false,
          error: 'API Key格式无效。请确保您使用的是有效的Twitter API Key，且没有包含多余的空格或换行符。'
        };
      }

      // 验证API Secret格式
      if (!cleanApiSecret || cleanApiSecret.length < 20) {
        return {
          success: false,
          error: 'API Secret格式无效。请确保您使用的是Twitter API v2的有效Secret，且没有包含多余的空格或换行符。'
        };
      }

      const credentials = btoa(`${cleanApiKey}:${cleanApiSecret}`);

      const requestBody = new URLSearchParams({
        grant_type: 'client_credentials'
      });
      
      const response = await fetch('https://api.twitter.com/oauth2/token', {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${credentials}`,
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'TwitterTracker/1.0'
        },
        body: requestBody
      });

      if (response.ok) {
        const data = await response.json();
        return { success: true, data };
      } else {
        const errorText = await response.text();
        let errorMsg = `获取Bearer Token失败: HTTP ${response.status}`;

        if (response.status === 403) {
          errorMsg += '\n\n认证失败，请检查API Key和Secret是否正确且没有包含多余字符。';
        } else if (response.status === 429) {
          errorMsg += '\n\nAPI请求过于频繁，请稍后重试。';
        }

        errorMsg += `\n\n详细错误: ${errorText.substring(0, 100)}`;

        return {
          success: false,
          error: errorMsg
        };
      }
    } catch (error) {
      return {
        success: false,
        error: `获取Bearer Token异常: ${error.message}\n\n请检查网络连接。`
      };
    }
  }

  // 处理手动抓取请求
  async handleManualCapture() {
    try {
      console.log('开始手动抓取数据...');

      // 首先检查API配置
      const result = await chrome.storage.local.get(['twitterApiConfig']);
      const apiConfig = result.twitterApiConfig;

      let response;

      if (apiConfig && apiConfig.apiKey && apiConfig.apiSecret) {
        // 优先使用API - 直接在后台获取，不需要页面
        console.log('使用API进行手动抓取...');
        response = await this.fetchDataViaApiDirect();
      } else {
        // 使用页面抓取
        console.log('使用页面抓取进行手动抓取...');
        const twitterTabs = await chrome.tabs.query({
          url: ['*://twitter.com/*', '*://x.com/*']
        });

        // 过滤掉开发者页面
        const validTabs = twitterTabs.filter(tab =>
          !tab.url.includes('developer.') && !tab.url.includes('developer.x.com')
        );

        if (validTabs.length === 0) {
          return { success: false, error: '没有找到Twitter页面，请先打开Twitter页面' };
        }

        // 优先查找ttmouse用户主页
        let targetTab = validTabs.find(tab =>
          tab.url.includes('/ttmouse') &&
          !tab.url.includes('/status/')
        );

        // 如果没找到ttmouse，使用第一个有效页面
        if (!targetTab) {
          targetTab = validTabs[0];
        }

        console.log('手动抓取目标页面:', targetTab.url);

        try {
          response = await this.extractDataFromTab(targetTab.id);
        } catch (error) {
          console.error('手动抓取失败:', error);
          response = { success: false, error: '抓取失败: ' + error.message };
        }
      }

      return response;

    } catch (error) {
      console.error('手动抓取异常:', error);
      return {
        success: false,
        error: '抓取异常: ' + error.message
      };
    }
  }
}

// 监听定时任务
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'dailyTwitterCheck') {
    console.log('开始每日自动抓取Twitter数据');

    // 获取当前活跃的Twitter标签页（排除开发者页面）
    chrome.tabs.query({ url: ['*://twitter.com/*', '*://x.com/*'] }, (tabs) => {
      // 过滤掉开发者页面
      const validTabs = tabs.filter(tab =>
        !tab.url.includes('developer.') && !tab.url.includes('developer.x.com')
      );
      if (validTabs.length > 0) {
        // 向第一个有效的Twitter标签页发送抓取请求
        chrome.tabs.sendMessage(validTabs[0].id, { action: 'extractData' });
      } else {
        console.log('没有找到Twitter标签页，跳过自动抓取');
      }
    });
  }
});

// 确保Service Worker正确初始化
self.addEventListener('activate', () => {
  console.log('Service Worker activated');
});

// 初始化后台脚本
console.log('开始初始化后台脚本...');
const trackerBackground = new TwitterTrackerBackground();
console.log('后台脚本初始化完成');