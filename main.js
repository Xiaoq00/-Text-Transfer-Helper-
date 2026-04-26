const { app, BrowserWindow, Tray, Menu, ipcMain, nativeImage, shell } = require('electron');
const path = require('path');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');

let mainWindow = null;
let tray = null;
let serverProcess = null;

// 获取图标路径
function getIconPath() {
    const iconPath = path.join(__dirname, 'icon.png');
    if (fs.existsSync(iconPath)) {
        return iconPath;
    }
    return null;
}

// 创建托盘图标（Windows需要特定尺寸）
function createTrayIcon() {
    const iconPath = getIconPath();
    if (!iconPath) {
        console.log('警告: 未找到图标文件，使用默认图标');
        return nativeImage.createEmpty();
    }

    try {
        let icon = nativeImage.createFromPath(iconPath);
        // Windows托盘图标推荐16x16
        if (process.platform === 'win32') {
            icon = icon.resize({ width: 16, height: 16 });
        }
        return icon;
    } catch (error) {
        console.error('创建图标失败:', error);
        return nativeImage.createEmpty();
    }
}

// 创建主窗口
function createWindow() {
    if (mainWindow) {
        mainWindow.show();
        return;
    }

    mainWindow = new BrowserWindow({
        width: 450,
        height: 650,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.js')
        },
        icon: getIconPath(),
        show: false, // 先不显示，等加载完成
        skipTaskbar: false,
        title: '文字传输助手'
    });

    // 延迟加载本地服务器（等待服务器启动完成）
    setTimeout(() => {
        mainWindow.loadURL('http://localhost:8080');
        
        // 加载完成后显示窗口
        mainWindow.once('ready-to-show', () => {
            mainWindow.show();
        });
        
        // 如果加载失败，自动重试
        mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription) => {
            console.log(`页面加载失败: ${errorDescription} (${errorCode})，3秒后重试...`);
            setTimeout(() => {
                console.log('正在重新加载页面...');
                mainWindow.loadURL('http://localhost:8080');
            }, 3000);
        });
    }, 2000);

    // 窗口关闭时隐藏而不是退出
    mainWindow.on('close', (event) => {
        if (!app.isQuitting) {
            event.preventDefault();
            mainWindow.hide();
            console.log('窗口已隐藏到托盘');
        }
    });

    mainWindow.on('closed', () => {
        mainWindow = null;
    });
}

// 创建系统托盘
function createTray() {
    if (tray) {
        return;
    }

    const trayIcon = createTrayIcon();
    tray = new Tray(trayIcon);

    // 创建托盘菜单
    const contextMenu = Menu.buildFromTemplate([
        {
            label: '显示主窗口',
            click: () => {
                if (mainWindow) {
                    mainWindow.show();
                    mainWindow.focus();
                } else {
                    createWindow();
                }
            }
        },
        {
            label: '重启服务',
            click: () => {
                restartServer();
                // 显示气泡提示
                if (tray) {
                    tray.displayBalloon({
                        iconType: 'info',
                        title: '文字传输助手',
                        content: '服务正在重启...'
                    });
                }
            }
        },
        { type: 'separator' },
        {
            label: '开机自启动',
            type: 'checkbox',
            checked: app.getLoginItemSettings().openAtLogin,
            click: (menuItem) => {
                setAutoLaunch(menuItem.checked);
            }
        },
        { type: 'separator' },
        {
            label: '退出程序',
            click: () => {
                quitApp();
            }
        }
    ]);

    tray.setToolTip('文字传输助手 - 手机到电脑文字传输');
    tray.setContextMenu(contextMenu);

    // 单击托盘图标显示/隐藏窗口
    tray.on('click', () => {
        if (mainWindow) {
            if (mainWindow.isVisible()) {
                mainWindow.hide();
            } else {
                mainWindow.show();
                mainWindow.focus();
            }
        } else {
            createWindow();
        }
    });

    // 双击托盘图标显示窗口
    tray.on('double-click', () => {
        if (mainWindow) {
            mainWindow.show();
            mainWindow.focus();
        } else {
            createWindow();
        }
    });

    console.log('托盘图标已创建');
}

// 设置开机自启动
function setAutoLaunch(enable) {
    app.setLoginItemSettings({
        openAtLogin: enable,
        openAsHidden: true, // 开机时隐藏窗口，只显示托盘
        path: app.getPath('exe')
    });
    console.log(`开机自启动: ${enable ? '已开启' : '已关闭'}`);
}

// 启动服务器
function startServer() {
    const serverPath = path.join(__dirname, 'src/server/index.js');
    const env = { ...process.env };
    if (process.platform === 'linux') {
        env.DISPLAY = ':0';
    }

    console.log('正在启动服务器...');
    serverProcess = spawn('node', [serverPath], {
        cwd: __dirname,
        env: env,
        windowsHide: true // Windows下隐藏命令行窗口
    });

    serverProcess.stdout.on('data', (data) => {
        console.log(`[Server] ${data.toString().trim()}`);
    });

    serverProcess.stderr.on('data', (data) => {
        console.error(`[Server Error] ${data.toString().trim()}`);
    });

    serverProcess.on('close', (code) => {
        console.log(`服务器进程已退出，退出码：${code}`);
        serverProcess = null;
    });

    serverProcess.on('error', (error) => {
        console.error('启动服务器失败:', error);
    });
}

// 停止服务器
function stopServer() {
    if (serverProcess) {
        console.log('正在停止服务器...');
        serverProcess.kill();
        serverProcess = null;
    }
}

// 重启服务器
function restartServer() {
    console.log('正在重启服务器...');
    stopServer();
    setTimeout(() => {
        startServer();
    }, 1000);
}

// 退出应用
function quitApp() {
    console.log('正在退出应用...');
    app.isQuitting = true;
    stopServer();
    if (tray) {
        tray.destroy();
        tray = null;
    }
    app.quit();
}

// 单实例锁（防止多开）
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
    console.log('应用已在运行，退出新实例');
    app.quit();
} else {
    // 当运行第二个实例时，聚焦到第一个实例的窗口
    app.on('second-instance', (event, commandLine, workingDirectory) => {
        if (mainWindow) {
            if (mainWindow.isMinimized()) {
                mainWindow.restore();
            }
            mainWindow.show();
            mainWindow.focus();
        }
    });

    // Electron 就绪时创建窗口和托盘
    app.whenReady().then(() => {
        console.log('应用已启动');
        startServer();
        createTray();
        
        // 如果不是开机自启动，则显示窗口
        // 开机自启动时只显示托盘
        const loginSettings = app.getLoginItemSettings();
        if (!loginSettings.wasOpenedAtLogin) {
            createWindow();
        }
    });

    // 所有窗口关闭时不退出应用（保持托盘运行）
    app.on('window-all-closed', () => {
        // Windows和Linux下保持托盘运行
        console.log('所有窗口已关闭，应用仍在托盘运行');
    });

    // 应用激活时重新创建窗口
    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        } else if (mainWindow) {
            mainWindow.show();
        }
    });

    // 应用退出前清理
    app.on('will-quit', (event) => {
        stopServer();
    });

    // 处理渲染进程的请求
    ipcMain.handle('minimize-window', () => {
        if (mainWindow) {
            mainWindow.minimize();
        }
    });

    ipcMain.handle('close-window', () => {
        if (mainWindow) {
            mainWindow.hide();
        }
    });

    // 处理未捕获的错误
    process.on('uncaughtException', (error) => {
        console.error('未捕获的异常:', error);
    });

    process.on('unhandledRejection', (reason, promise) => {
        console.error('未处理的 Promise 拒绝:', reason);
    });
}
