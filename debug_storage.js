// 调试脚本：查看存储中的数据
console.log('=== 开始调试存储数据 ===');

// 1. 获取所有存储的数据
chrome.storage.local.get().then(items => {
    console.log('📦 存储中的所有数据:');
    console.log(items);
    console.log('📊 存储项数量:', Object.keys(items).length);
    console.log('🔑 所有存储键:', Object.keys(items));

    // 2. 过滤出Twitter数据
    const twitterData = {};
    Object.keys(items).forEach(key => {
        if (/^\d{4}-\d{2}-\d{2}$/.test(key)) {
            twitterData[key] = items[key];
        }
    });

    console.log('🐦 Twitter数据:', twitterData);
    console.log('📈 Twitter数据数量:', Object.keys(twitterData).length);

    // 3. 按日期排序
    const sortedData = Object.values(twitterData).sort((a, b) => new Date(b.date) - new Date(a.date));
    console.log('📅 按日期排序的数据:', sortedData);

    // 4. 显示最新数据
    if (sortedData.length > 0) {
        console.log('✨ 最新数据:', sortedData[0]);
        console.log('👤 用户信息:', {
            头像: sortedData[0].avatar,
            昵称: sortedData[0].displayName,
            用户名: sortedData[0].username,
            简介: sortedData[0].bio
        });
        console.log('📊 关注数据:', {
            Following: sortedData[0].following,
            Followers: sortedData[0].followers,
            Following变化: sortedData[0].followingDelta,
            Followers变化: sortedData[0].followersDelta
        });
    } else {
        console.log('⚠️ 没有找到Twitter数据');
    }

    console.log('=== 调试完成 ===');
});

// 5. 测试保存功能
console.log('🧪 测试保存功能...');
const testData = {
    date: new Date().toISOString().split('T')[0],
    timestamp: new Date().toLocaleString('zh-CN'),
    following: 999,
    followers: 888,
    avatar: 'test-avatar-url',
    username: '@testuser',
    displayName: '测试用户',
    bio: '这是一个测试记录',
    followingDelta: 1,
    followersDelta: 2,
    followingGrowthRate: '0.1%',
    followersGrowthRate: '0.2%'
};

chrome.storage.local.set({ [testData.date]: testData }).then(() => {
    console.log('✅ 测试数据保存成功:', testData.date);

    // 验证是否能读取
    chrome.storage.local.get(testData.date).then(result => {
        console.log('✅ 测试数据读取成功:', result[testData.date]);
    });
});

console.log('🎯 在控制台运行以下命令来清理测试数据:');
console.log(`chrome.storage.local.remove(['${testData.date}'])`);