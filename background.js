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
          sendResponse({ data: twitterData.length > 0 ? twitterData[0] : null });
        }).catch(err => {
          console.error('获取最新数据失败:', err);
          sendResponse({ data: null });
        });
        return true;
      }

      if (request.action === 'extractDataFromTab') {
        console.log('开始提取数据，标签页ID:', request.tabId);

        // 首先尝试注入内容脚本
        this.ensureContentScriptInjected(request.tabId).then(() => {
          // 然后发送消息
          return chrome.tabs.sendMessage(request.tabId, { action: 'extractData' });
        }).then(response => {
          console.log('收到内容脚本响应:', response);
          if (response && response.success) {
            // 保存数据并返回响应
            this.saveTwitterData(response.data).then(result => {
              console.log('数据保存结果:', result);
              sendResponse({ success: true, data: response.data });
            }).catch(err => {
              console.error('保存数据失败:', err);
              sendResponse({ success: false, error: '保存数据失败' });
            });
          } else {
            console.log('数据提取失败:', response);
            sendResponse({ success: false, error: response?.error || '数据提取失败' });
          }
        }).catch(err => {
          console.error('与内容脚本通信失败:', err);
          sendResponse({ success: false, error: '无法与页面通信，请刷新Twitter页面' });
        });
        return true;
      }

      if (request.action === 'saveTwitterData') {
        this.saveTwitterData(request.data).then(result => {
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
      console.log('Twitter关注数追踪器已安装');
    });

    console.log('Twitter追踪器后台脚本已启动');
  }

  // 确保内容脚本已注入
  async ensureContentScriptInjected(tabId) {
    try {
      // 检查标签页是否存在且是Twitter页面
      const tab = await chrome.tabs.get(tabId);
      if (!tab.url || (!tab.url.includes('twitter.com') && !tab.url.includes('x.com'))) {
        throw new Error('不是Twitter页面');
      }

      console.log('检查内容脚本是否已注入，标签页:', tabId, tab.url);

      // 直接注入内容脚本（更可靠的方法）
      try {
        console.log('尝试重新注入内容脚本...');
        await chrome.scripting.executeScript({
          target: { tabId: tabId },
          files: ['content.js']
        });
        console.log('内容脚本注入完成');

        // 等待脚本初始化
        await new Promise(resolve => setTimeout(resolve, 1000));

        // 测试注入是否成功
        const testResponse = await chrome.tabs.sendMessage(tabId, { action: 'ping' });
        if (testResponse && testResponse.pong) {
          console.log('内容脚本注入成功并响应正常');
          return true;
        } else {
          throw new Error('内容脚本注入后未响应');
        }
      } catch (injectionError) {
        console.error('内容脚本注入失败:', injectionError);
        throw new Error('无法注入内容脚本，请刷新Twitter页面后重试');
      }
    } catch (error) {
      console.error('内容脚本注入检查失败:', error);
      throw error;
    }
  }

  // 设置每日定时任务
  setupDailyAlarm() {
    // 清除现有的alarm
    chrome.alarms.clear('dailyTwitterCheck', () => {
      // 设置每天上午9点执行
      const now = new Date();
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(9, 0, 0, 0);

      chrome.alarms.create('dailyTwitterCheck', {
        when: tomorrow.getTime(),
        periodInMinutes: 24 * 60 // 每24小时重复
      });

      console.log('每日自动抓取已设置: 每天上午9点');
    });
  }

  // 处理消息
  async handleMessage(request, sender, sendResponse) {
    try {
      switch (request.action) {
        case 'saveTwitterData':
          const result = await this.saveTwitterData(request.data);
          sendResponse(result);
          break;

        case 'getAllData':
          console.log('后台脚本收到getAllData请求');
          const allData = await this.getAllStoredData();
          console.log('后台脚本发送数据响应:', allData);
          sendResponse(allData);
          break;

        case 'getLatestData':
          const latestData = await this.getLatestData();
          sendResponse({ data: latestData });
          break;

        case 'extractDataFromTab':
          console.log('后台脚本收到抓取请求，tabId:', request.tabId);
          try {
            // 向指定标签页的内容脚本发送抓取请求
            const tabResponse = await chrome.tabs.sendMessage(request.tabId, { action: 'extractData' });
            console.log('后台脚本收到内容脚本响应:', tabResponse);
            sendResponse(tabResponse);
          } catch (error) {
            console.error('后台脚本无法与内容脚本通信:', error);
            sendResponse({ success: false, error: '无法与页面通信，请刷新页面' });
          }
          break;

        default:
          sendResponse({ error: '未知操作' });
      }
    } catch (error) {
      console.error('处理消息时出错:', error);
      sendResponse({ error: error.message });
    }
  }

  // 保存Twitter数据
  async saveTwitterData(data) {
    try {
      const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD格式
      const timestamp = new Date().toLocaleString('zh-CN');

      // 获取昨天的数据用于计算变化
      const yesterdayData = await this.getYesterdayData();

      // 计算变化量和增长率
      let followingDelta = 0;
      let followersDelta = 0;
      let followingGrowthRate = '0%';
      let followersGrowthRate = '0%';

      if (yesterdayData) {
        followingDelta = data.following - yesterdayData.following;
        followersDelta = data.followers - yesterdayData.followers;

        // 计算增长率
        if (yesterdayData.following > 0) {
          followingGrowthRate = ((followingDelta / yesterdayData.following) * 100).toFixed(2) + '%';
        }
        if (yesterdayData.followers > 0) {
          followersGrowthRate = ((followersDelta / yesterdayData.followers) * 100).toFixed(2) + '%';
        }
      }

      // 构建完整数据对象
      const fullData = {
        date: today,
        timestamp: timestamp,
        following: data.following,
        followers: data.followers,
        avatar: data.avatar || '',
        username: data.username || '',
        displayName: data.displayName || '',
        bio: data.bio || '',
        followingDelta: followingDelta,
        followersDelta: followersDelta,
        followingGrowthRate: followingGrowthRate,
        followersGrowthRate: followersGrowthRate
      };

      // 保存到本地存储
      await this.saveToStorage(today, fullData);

      console.log('Twitter数据已保存:', fullData);

      // 显示浏览器通知
      const displayName = data.displayName || data.username || '用户';
      this.showBrowserNotification(
        `${displayName} 关注数据已更新`,
        `Following: ${data.following} (${followingDelta > 0 ? '+' : ''}${followingDelta}), ` +
        `Followers: ${data.followers} (${followersDelta > 0 ? '+' : ''}${followersDelta})`
      );

      return { success: true, data: fullData };

    } catch (error) {
      console.error('保存数据失败:', error);
      return { success: false, error: error.message };
    }
  }

  // 获取昨天的数据
  async getYesterdayData() {
    try {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayKey = yesterday.toISOString().split('T')[0];

      const result = await chrome.storage.local.get(yesterdayKey);
      return result[yesterdayKey] || null;
    } catch (error) {
      console.error('获取昨天数据失败:', error);
      return null;
    }
  }

  // 保存到存储
  async saveToStorage(key, data) {
    const storageData = {};
    storageData[key] = data;
    console.log('准备保存数据:', { key, data });
    await chrome.storage.local.set(storageData);
    console.log('数据保存成功:', key);

    // 验证数据是否真的保存了
    const verification = await chrome.storage.local.get(key);
    console.log('验证保存结果:', verification[key]);
  }

  // 获取所有存储的数据
  async getAllStoredData() {
    try {
      const items = await chrome.storage.local.get();
      console.log('从存储获取到的所有数据:', items);
      console.log('存储项数量:', Object.keys(items).length);
      console.log('所有存储键:', Object.keys(items));

      // 过滤出Twitter数据并排序
      const twitterData = [];
      Object.keys(items).forEach(key => {
        console.log('检查存储项:', key, '正则匹配结果:', /^\d{4}-\d{2}-\d{2}$/.test(key));
        if (/^\d{4}-\d{2}-\d{2}$/.test(key)) { // 匹配YYYY-MM-DD格式
          console.log('✅ 匹配到Twitter数据:', key);
          twitterData.push(items[key]);
        } else {
          console.log('❌ 不匹配:', key);
        }
      });

      console.log('过滤后的Twitter数据:', twitterData);

      // 按日期排序（最新的在前）
      twitterData.sort((a, b) => new Date(b.date) - new Date(a.date));

      console.log('排序后的数据:', twitterData);
      return Promise.resolve(twitterData); // AIDEV-NOTE: 显式返回Promise确保异步链完整
    } catch (error) {
      console.error('获取所有数据失败:', error);
      return Promise.resolve([]);
    }
  }

  // 获取最新数据
  async getLatestData() {
    try {
      const allData = await this.getAllStoredData();
      const latestData = allData.length > 0 ? allData[0] : null;
      console.log('获取到的最新数据:', latestData);
      return latestData;
    } catch (error) {
      console.error('获取最新数据失败:', error);
      return null;
    }
  }

  // 显示浏览器通知（使用console.log避免图标问题）
  showBrowserNotification(title, message) {
    console.log(`🔔 ${title}: ${message}`);
    // 暂时禁用系统通知以避免图标问题
    // chrome.notifications.create({
    //   type: 'basic',
    //   title: title,
    //   message: message
    // });
  }
}

// 监听定时任务
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'dailyTwitterCheck') {
    console.log('开始每日自动抓取Twitter数据');

    // 获取当前活跃的Twitter标签页
    chrome.tabs.query({ url: ['*://twitter.com/*', '*://x.com/*'] }, (tabs) => {
      if (tabs.length > 0) {
        // 向第一个Twitter标签页发送抓取请求
        chrome.tabs.sendMessage(tabs[0].id, { action: 'extractData' });
      } else {
        console.log('没有找到Twitter标签页，跳过自动抓取');
      }
    });
  }
});

// 初始化后台脚本
const trackerBackground = new TwitterTrackerBackground();