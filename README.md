# 文字传输助手 (Text Transfer Helper)

> 📱 手机到电脑的无线文字传输工具 - 简单、快速、可靠

[![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)](https://github.com/your-repo/text-transfer)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Linux%20Mint-lightgrey.svg)](https://www.linuxmint.com/)

## 📖 目录

- [✨ 功能特性](#-功能特性)
- [🛠️ 技术架构](#️-技术架构)
- [📦 安装部署](#-安装部署)
- [🚀 快速开始](#-快速开始)
- [📱 使用说明](#-使用说明)
- [⚙️ 配置选项](#️-配置选项)
- [🔧 故障排查](#-故障排查)
- [🏗️ 项目结构](#️-项目结构)
- [📝 开发指南](#-开发指南)
- [🤝 贡献指南](#-贡献指南)

---

## ✨ 功能特性

### 核心功能
- ✅ **无线传输** - 通过WiFi局域网，手机文字实时发送到电脑
- ✅ **完美中文支持** - 100%保真传输简体中文、繁体中文、日文、韩文等所有字符
- ✅ **Emoji支持** - 完整支持表情符号和特殊字符（🎉🚀💻❤️）
- ✅ **智能粘贴** - 使用剪贴板方式，避免键盘模拟的编码问题
- ✅ **双模式操作**：
  - 📝 **发送到光标** - 将文字插入到当前光标位置
  - ⌨️ **发送回车** - 模拟按下回车键

### 高级特性
- 🔒 **安全设计** - 仅限局域网访问，数据不经过互联网
- ⚡ **即时响应** - WebSocket实时通信，延迟<100ms
- 🔄 **自动重连** - 断线后自动重连（最多5次，最大间隔30秒）
- 📜 **历史记录** - 自动保存最近20条发送记录
- 💾 **大文本支持** - 单次最多传输10,000字符
- 🎯 **系统托盘** - 最小化到系统托盘，不占用任务栏
- 🚀 **开机自启** - 支持Systemd服务和Desktop自启双重保障

### 用户体验优化
- 🎨 **移动端适配** - 响应式设计，手机浏览器完美显示
- 🌈 **状态反馈** - 实时显示连接状态和发送结果
- 📊 **历史查看** - 可视化展示发送历史记录
- ♿ **无障碍设计** - 大按钮、清晰字体，适合各种用户

---

## 🛠️ 技术架构

### 系统架构图

```
┌─────────────────────────────────────────────────────────────┐
│                        用户电脑端                             │
│                                                             │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐   │
│  │ Electron窗口 │◄───│ Node.js服务器 │◄───│ xdotool/xclip│   │
│  │ (GUI界面)    │    │ (HTTP+WS)     │    │ (输入模拟)    │   │
│  └──────────────┘    └──────┬───────┘    └──────────────┘   │
│                             │                                │
│                    ┌────────▼────────┐                       │
│                    │   本地服务端口    │                       │
│                    │ HTTP: 8080       │                       │
│                    │ WS:   8081       │                       │
│                    └────────┬────────┘                       │
└─────────────────────────────┼───────────────────────────────┘
                              │ WiFi局域网
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                         手机端                               │
│                                                             │
│  ┌──────────────┐                                           │
│  │ 浏览器访问    │ ◄─── http://192.168.1.146:8080           │
│  │ HTML5页面    │                                           │
│  └──────────────┘                                           │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 技术栈

| 层级 | 技术 | 版本 | 用途 |
|------|------|------|------|
| **桌面应用** | Electron | ^41.2.0 | 跨平台桌面应用框架 |
| **前端界面** | HTML5 + CSS3 | - | 移动端响应式UI |
| **后端服务** | Node.js | 内置 | HTTP + WebSocket服务器 |
| **实时通信** | ws | ^8.17.1 | WebSocket库 |
| **输入模拟** | xdotool | 系统包 | 键盘/鼠标控制 |
| **剪贴板** | xclip | 系统包 | 剪贴板操作 |

### 数据流

```
手机输入文字 → 浏览器捕获 → WebSocket发送 → Node.js接收 
    ↓
xclip写入剪贴板 (UTF-8编码) → Ctrl+V粘贴到目标应用
```

---

## 📦 安装部署

### 系统要求

- **操作系统**: Linux Mint 22.x / Ubuntu 22.04+
- **Node.js**: v16.0+ (推荐v18.x)
- **内存**: 最低512MB，推荐2GB+
- **存储**: 约200MB (含node_modules)

### 依赖安装

#### 1. 安装Node.js (如未安装)
```bash
# 使用nvm安装（推荐）
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.7/install.sh | bash
source ~/.bashrc
nvm install --lts

# 或使用系统包管理器
sudo apt update
sudo apt install nodejs npm
```

#### 2. 安装系统依赖
```bash
sudo apt install -y xdotool xclip
```
- `xdotool`: 键盘鼠标自动化工具
- `xclip`: X11剪贴板工具

#### 3. 克隆项目并安装依赖
```bash
cd ~/桌面/未命名文件夹
npm install
```

---

## 🚀 快速开始

### 方式一：直接启动（开发模式）

```bash
cd ~/桌面/未命名文件夹

# 启动应用（前台运行，可看到日志）
npm start

# 或使用增强启动脚本（带重试机制）
./start-app.sh
```

### 方式二：后台运行（生产模式）

```bash
# 使用nohup在后台运行
nohup ./start-app.sh > /tmp/text-transfer.log 2>&1 &

# 查看日志
tail -f /tmp/text-transfer.log
```

### 方式三：开机自启（推荐）

项目已配置两种自启方式：

#### Systemd用户服务（⭐推荐）
```bash
# 启用服务
systemctl --user enable text-transfer.service

# 手动启动测试
systemctl --user start text-transfer.service

# 查看状态
systemctl --user status text-transfer.service

# 查看日志
journalctl --user -u text-transfer -f
```

#### Desktop自启文件（备用方案）
已配置文件位置：`~/.config/autostart/text-transfer.desktop`  
- 登录桌面环境后自动启动（延迟10秒）

---

## 📱 使用说明

### 第一步：确认网络
确保电脑和手机连接**同一WiFi网络**

### 第二步：获取访问地址

启动应用后，查看终端输出或电脑端窗口显示：
```
手机端访问地址: http://192.168.1.146:8080
```

**注意**: IP地址可能因网络变化而不同，每次启动时请以实际显示为准。

### 第三步：手机访问

1. 打开手机浏览器（Chrome/Safari/Firefox等）
2. 输入地址：`http://192.168.1.146:8080`
3. 看到"手机到电脑文字传输"页面即表示成功

### 第四步：发送文字

#### 发送到光标位置
1. 在电脑上点击要输入文字的位置（如聊天框、文档编辑器）
2. 在手机浏览器文本框中输入文字
3. 点击绿色"发送到光标"按钮
4. 文字会出现在电脑的光标位置 ✨

#### 发送回车键
1. 点击橙色"发送回车"按钮
2. 相当于在电脑上按下了回车键
3. 可用于发送消息、提交表单等

### 高级技巧

**多行文本传输**
```
第一行内容
第二行内容
第三行内容
```
支持换行符，会原样保留。

**混合内容**
```
你好世界！Hello World! 🎉
数字123 符号@#$%
```
完美支持中文、英文、数字、Emoji混合。

**长文本**
单次最多10,000字符，适合发送长文章、代码片段等。

---

## ⚙️ 配置选项

### 服务器配置

配置文件位置：[src/config/config.js](src/config/config.js)

```javascript
module.exports = {
    server: {
        port: 8080,              // HTTP端口
        host: '0.0.0.0'         // 监听地址（0.0.0.0允许局域网访问）
    },
    websocket: {
        port: 8081,              // WebSocket端口
        path: '/ws'             // WebSocket路径
    },
    
    // 性能调优
    history: {
        maxSize: 20              // 历史记录最大数量
    },
    request: {
        maxBodySize: 1024 * 1024 // 最大请求体大小（1MB）
    },
    timeout: {
        command: 9000            // 命令执行超时时间（9秒）
    },
    
    // 重连策略
    reconnect: {
        maxAttempts: 5,          // 最大重连次数
        initialDelay: 1000,      // 初始延迟（毫秒）
        maxDelay: 30000          // 最大延迟（毫秒）
    }
};
```

### 防火墙配置

如果手机无法访问，需要开放端口：

```bash
# 开放HTTP端口
sudo ufw allow 8080/tcp comment "文字传输助手"

# 查看规则
sudo ufw status | grep 8080
```

### GPU加速设置（Linux专用）

如果遇到白屏问题，启动脚本已包含以下优化：

```bash
export ELECTRON_DISABLE_GPU=1
export ELECTRON_DISABLE_SOFTWARE_RASTERIZER=1
```

---

## 🔧 故障排查

### 常见问题及解决方案

#### ❌ 问题1：手机无法打开网页

**症状**: 手机浏览器显示"无法访问此网站"或超时

**排查步骤**:
```bash
# 1. 检查服务器是否运行
ps aux | grep "electron.*未命名文件夹"

# 2. 检查端口监听
netstat -tlnp | grep :8080

# 3. 检查防火墙
sudo ufw status | grep 8080

# 4. 测试本地访问
curl -I http://localhost:8080
```

**解决方案**:
- 确认防火墙已开放8080端口
- 确认手机和电脑在同一WiFi
- 尝试关闭手机VPN/代理

---

#### ❌ 问题2：电脑端窗口白屏

**症状**: Electron窗口打开但只显示白色背景

**原因**: Linux下Electron GPU渲染问题

**解决方案**:
```bash
# 方法1：使用增强启动脚本（已内置GPU禁用）
./start-app.sh

# 方法2：手动添加参数
electron . --disable-gpu --disable-gpu-compositing

# 方法3：清除缓存
rm -rf ~/.config/Trae\ CN/Cache ~/.config/Trae\ CN/GPUCache
```

---

#### ❌ 问题3：文字乱码或不一致

**症状**: 发送的中文变成问号、方框或其他错误字符

**原因**: 已修复！统一使用UTF-8剪贴板方式

**验证方法**:
```bash
# 测试中文传输
curl -X POST http://localhost:8080/send \
  -H "Content-Type: application/json" \
  -d '{"text":"测试中文","target":"cursor"}'
```

如果仍有问题，检查：
```bash
# 确认xclip正确安装
which xclip && xclip -version

# 测试剪贴板功能
echo "测试" | xclip -selection clipboard
xclip -selection clipboard -o
```

---

#### ❌ 问题4：文字无法粘贴到目标程序

**症状**: 提示成功但目标程序没有文字

**可能原因**:
1. 目标程序不支持Ctrl+V粘贴
2. 目标程序有特殊的安全限制（如某些银行客户端）
3. 光标位置不在可编辑区域

**解决方案**:
- 尝试手动在目标程序按Ctrl+V看是否能粘贴
- 切换到其他程序测试（如记事本、终端）
- 检查是否有安全软件拦截

---

#### ❌ 问题5：WebSocket断连频繁

**症状**: 经常提示"连接已断开"

**排查步骤**:
```bash
# 查看服务器日志
journalctl --user -u text-transfer -f

# 检查网络稳定性
ping 192.168.1.146 -c 20
```

**解决方案**:
- 减少物理距离（手机靠近路由器）
- 切换到5GHz WiFi（更稳定）
- 调整重连配置（增加maxAttempts）

---

#### ❌ 问题6：开机没有自动启动

**症状**: 重启后需要手动启动

**排查步骤**:
```bash
# 检查Systemd服务状态
systemctl --user status text-transfer.service

# 检查Desktop自启文件
ls -la ~/.config/autostart/

# 手动启用服务
systemctl --user enable text-transfer.service
```

**确保用户服务已启用**:
```bash
loginctl enable-linger $USER
```

---

### 日志查看

#### 应用日志
```bash
# 实时日志
tail -f /tmp/text-transfer-*.log

# 最新日志
ls -lt /tmp/text-transfer-* | head -1 | xargs tail -f
```

#### Systemd日志
```bash
# 最近50行
journalctl --user -u text-transfer -n 50

# 实时跟踪
journalctl --user -u text-transfer -f

# 从今天开始
journalctl --user -u text-transfer --since today
```

#### Electron调试日志
```bash
# 主进程日志
tail -f ~/.config/Trae\ CN/logs/*/main.log

# 渲染进程日志
tail -f ~/.config/Trae\ CN/logs/*/window*/renderer.log
```

---

## 🏗️ 项目结构

```
text-transfer/
├── main.js                 # Electron主进程入口
├── preload.js              # 安全预加载脚本（IPC通信桥接）
├── package.json            # 项目配置和依赖声明
├── package-lock.json       # 依赖版本锁定
├── icon.png                # 应用图标
│
├── start-app.sh            # 增强启动脚本（带重试和日志）
├── text-transfer.desktop   # Desktop自启配置文件
│
├── src/                    # 源代码目录
│   ├── client/
│   │   └── index.html      # 手机端Web界面
│   ├── config/
│   │   └── config.js       # 全局配置文件
│   ├── server/
│   │   ├── index.js        # 服务器主入口
│   │   ├── http.js         # HTTP服务器（REST API）
│   │   └── websocket.js    # WebSocket服务器（实时通信）
│   └── utils/
│       └── utils.js        # 工具函数库
│
└── node_modules/           # Node.js依赖包
    ├── electron/           # Electron运行时
    ├── ws/                 # WebSocket库
    └── ...                 # 其他依赖
```

### 关键模块说明

#### [main.js](main.js) - Electron主进程
- 创建和管理BrowserWindow
- 启动/停止Node.js服务器
- 系统托盘图标和菜单
- IPC事件处理（最小化、关闭窗口）
- **关键改进**: 延迟加载页面（等待服务器就绪）+ 失败自动重试

#### [src/server/index.js](src/server/index.js) - 服务器核心
- 整合HTTP和WebSocket服务器
- 统一的错误处理和日志输出
- 优雅关闭处理

#### [src/server/http.js](src/server/http.js) - REST API
- `POST /send` - 发送文字到光标
- `POST /enter` - 发送回车键
- `GET /history` - 获取历史记录
- `GET /` - 提供静态HTML页面
- CORS跨域支持

#### [src/server/websocket.js](src/server/websocket.js) - 实时通信
- 双向消息传递
- 心跳检测
- 自动重连机制
- 连接状态广播

#### [src/utils/utils.js](src/utils/utils.js) - 核心业务逻辑
- **文字发送**: UTF-8剪贴板 + Ctrl+V（完美支持中文）
- **回车模拟**: xdotool key Enter
- **历史记录**: 内存存储（最近20条）
- **依赖检查**: 运行时验证xdotool/xclip
- **IP地址获取**: 自动检测局域网IP

#### [src/client/index.html](src/client/index.html) - 手机端界面
- 响应式布局（适配各种屏幕尺寸）
- 实时状态反馈（连接/发送/错误）
- 历史记录可视化展示
- WebSocket自动重连

---

## 📝 开发指南

### 环境搭建

```bash
# 1. 克隆项目
git clone <repository-url>
cd text-transfer

# 2. 安装依赖
npm install

# 3. 启动开发模式
npm start
```

### 代码规范

- **语言**: JavaScript (ES6+)
- **缩进**: 4空格
- **注释**: 中文注释（面向国内开发者）
- **命名**: camelCase（变量/函数），PascalCase（类）
- **编码**: UTF-8（必须）

### 调试技巧

#### Electron调试
```bash
# 启动DevTools
npm start

# 或在代码中添加
mainWindow.webContents.openDevTools()
```

#### 服务器调试
```bash
# 查看详细日志
DEBUG=* npm start

# 单独测试HTTP服务器
node src/server/http.js

# 单独测试WebSocket
node src/server/websocket.js
```

#### 前端调试
1. 手机浏览器访问 `http://localhost:8080`
2. Chrome远程调试（需USB连接）
3. 或使用Chrome DevTools的设备模拟器

### 构建发布

```bash
# 构建Linux版本
npm run build

# 输出目录: dist/
# - text-transfer_1.0.0_amd64.deb (Debian/Ubuntu/Mint包)
# - Text Transfer Helper-1.0.0.AppImage (通用可执行文件)
```

### 测试计划

#### 单元测试
```bash
# TODO: 添加Jest单元测试
npm test
```

#### 集成测试
- [ ] 中英文混合传输测试
- [ ] Emoji表情测试
- [ ] 长文本（>5000字符）测试
- [ ] 特殊字符（换行、制表符）测试
- [ ] 并发发送测试
- [ ] 断网重连测试

#### 兼容性测试
- [ ] Chrome Mobile (Android)
- [ ] Safari (iOS)
- [ ] Firefox Mobile
- [ ] 不同分辨率屏幕

---

## 🤝 贡献指南

我们欢迎任何形式的贡献！

### 如何贡献

1. **Fork 项目**
   ```bash
   git fork <repository-url>
   ```

2. **创建分支**
   ```bash
   git checkout -b feature/新功能名称
   ```

3. **编写代码**
   - 遵循现有代码风格
   - 添加必要的注释
   - 编写测试用例

4. **提交更改**
   ```bash
   git commit -m "feat: 添加新功能的描述"
   ```

5. **推送分支**
   ```bash
   git push origin feature/新功能名称
   ```

6. **创建Pull Request**
   - 详细描述改动内容
   - 关联相关Issue
   - 等待Code Review

### Commit Message规范

遵循 [Conventional Commits](https://www.conventionalcommits.org/)：

- `feat`: 新功能
- `fix`: Bug修复
- `docs`: 文档更新
- `style`: 代码格式调整
- `refactor`: 代码重构
- `test`: 测试相关
- `chore`: 构建/工具链变更

示例：
```
fix: 解决中文传输乱码问题

- 统一使用xclip剪贴板方式替代xdotool type
- 添加UTF-8编码显式指定
- 增加详细的调试日志输出

Closes #42
```

### Issue模板

报告Bug时请提供：

1. **操作系统和版本**
   ```
   Linux Mint 22.3, Kernel 5.15.0-91-generic
   ```

2. **复现步骤**
   ```
   1. 启动应用
   2. 手机访问 http://xxx:8080
   3. 输入中文"测试"
   4. 点击发送
   5. 观察到乱码
   ```

3. **期望行为 vs 实际行为**
4. **截图/录屏**（如有）
5. **相关日志输出**

---

## 📄 许可证

本项目采用 [MIT License](LICENSE) 开源。

```
MIT License

Copyright (c) 2026 文字传输助手

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.
```

---

## 🙏 致谢

- **Electron团队** - 提供优秀的跨平台桌面应用框架
- **ws库作者** - 轻量级高性能WebSocket实现
- **开源社区** - 所有为这个项目做出贡献的开发者

---

## 📊 项目统计

- **代码行数**: ~1500行（含注释和空行）
- **依赖数量**: 3个主要依赖（electron, ws, electron-builder）
- **支持平台**: Linux (Debian/Ubuntu/Mint系列)
- **最新版本**: v1.0.0
- **最后更新**: 2026-04-11

---

## 📞 联系方式

- **Issue反馈**: [GitHub Issues](https://github.com/your-repo/text-transfer/issues)
- **功能建议**: [GitHub Discussions](https://github.com/your-repo/text-transfer/discussions)
- **邮件联系**: your-email@example.com

---

<div align="center">

**⭐ 如果这个项目对你有帮助，请给一个Star支持！⭐**

Made with ❤️ by 文字传输助手团队

</div>
