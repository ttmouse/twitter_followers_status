# Twitter API 配置指南

## 🔧 解决 HTTP 403 认证错误

您遇到的 `HTTP 403: Unable to verify your credentials` 错误通常由以下原因引起：

## 常见问题

### 1. API Key 或 API Secret 不正确
- 确保从 **Twitter Developer Portal** 复制正确的 API Key 和 API Secret
- 检查是否选择了正确的 App（应该有 "Read and Write" 权限）

### 2. 复制时包含多余字符
- 复制时可能包含了前后的空格、换行符或其他不可见字符
- 确保只复制纯文本内容

### 3. API 应用权限不足
- 确保您的 Twitter App 有足够的权限访问用户数据
- 需要 Read 权限来获取用户信息

## 🚀 正确的配置步骤

### 步骤 1: 获取正确的 API 凭据

1. 访问 [Twitter Developer Portal](https://developer.twitter.com/)
2. 选择您的 App 或创建新的 App
3. 确保权限设置为 **Read** 或 **Read and Write**
4. 在 "Keys and Tokens" 页面生成新的 API Key 和 API Secret

### 步骤 2: 正确复制凭据

**API Key (应该类似: hLxxxxxxxxxxxxxxx)**
```
hL2a3b4c5d6e7f8g9h0i1j2k3l4m5n6o
```

**API Secret (应该类似: p7xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx)**
```
p7q8r9s0t1u2v3w4x5y6z7a8b9c0d1e2f3g4h5i6j7k8l9m0n1o2p3q4r5s6t7u8v9w0x1y2z3
```

### 步骤 3: 在扩展中配置

1. 打开 Chrome 扩展弹窗
2. 点击设置图标 ⚙️
3. 点击 "API Settings" 按钮
4. 仔细粘贴 API Key 和 API Secret（不要包含任何额外字符）
5. 点击 "Test Connection" 测试连接

## 📝 API Key 格式检查

有效的 Twitter API v2 Key 应该：
- **API Key**: 通常以 "hL" 开头，长度约 25-50 字符
- **API Secret**: 通常以 "p7" 开头，长度约 100+ 字符
- 只包含字母和数字，没有特殊字符

## 🔍 故障排除

### 如果测试仍然失败：

1. **重新生成凭据**
   - 在 Twitter Developer Portal 中重新生成新的 API Key 和 Secret
   - 旧的可能已过期或被撤销

2. **检查应用状态**
   - 确保 App 状态为 "Active"
   - 检查是否有任何限制或警告

3. **检查权限**
   - 确保 App 有必要的权限访问用户数据
   - 某些权限可能需要 Twitter 审核

4. **网络问题**
   - 检查防火墙是否阻止 api.twitter.com
   - 尝试使用 VPN 或其他网络环境

5. **浏览器问题**
   - 重启 Chrome 浏览器
   - 重新加载扩展

## 🛠️ 高级设置

如果您使用的是企业级 API 或特殊配置，请确保：
- 正确配置了回调 URL
- 使用了正确的 API 版本 (v2)
- 满足了所有合规要求

## 📞 获取帮助

如果问题持续存在：
1. 查看 Chrome 开发者控制台的详细错误信息
2. 访问 [Twitter API 文档](https://developer.twitter.com/en/docs)
3. 联系 Twitter Developer Support

---

**注意**: 此扩展使用 Twitter API v2 的 Bearer Token 认证，只能访问公开的用户数据。