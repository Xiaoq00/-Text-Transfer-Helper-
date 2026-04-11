const { app, BrowserWindow, Tray, Menu, ipcMain, nativeImage } = require('electron');
const path = require('path');
const { spawn } = require('child_process');
const fs = require('fs');

let mainWindow = null;
let tray = null;
let serverProcess = null;

// 创建主窗口
function createWindow() {
    mainWindow = new BrowserWindow({
        width: 400,
        height: 600,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.js')
        },
        icon: path.join(__dirname, 'icon.png'),
        show: true,
        skipTaskbar: false
    });

    // 延迟加载本地服务器（等待服务器启动完成）
    setTimeout(() => {
        mainWindow.loadURL('http://localhost:8080');
        
        // 如果加载失败，自动重试
        mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription) => {
            console.log(`页面加载失败: ${errorDescription} (${errorCode})，3秒后重试...`);
            
            setTimeout(() => {
                console.log('正在重新加载页面...');
                mainWindow.loadURL('http://localhost:8080');
            }, 3000);
        });
    }, 2000); // 等待2秒让服务器启动

    // 窗口关闭时隐藏而不是退出
    mainWindow.on('close', (event) => {
        if (!app.isQuitting) {
            event.preventDefault();
            mainWindow.hide();
        }
    });

    mainWindow.on('closed', () => {
        mainWindow = null;
    });
}

// 创建系统托盘
function createTray() {
    // 创建托盘图标
    const iconPath = path.join(__dirname, 'icon.png');
    let trayIcon;
    
    if (fs.existsSync(iconPath)) {
        trayIcon = nativeImage.createFromPath(iconPath);
    } else {
        // 如果图标不存在，使用默认图标
        trayIcon = nativeImage.createEmpty();
    }

    tray = new Tray(trayIcon);

    // 创建托盘菜单
    const contextMenu = Menu.buildFromTemplate([
        {
            label: '显示窗口',
            click: () => {
                mainWindow.show();
            }
        },
        {
            label: '重启服务',
            click: () => {
                restartServer();
            }
        },
        {
            type: 'separator'
        },
        {
            label: '退出程序',
            click: () => {
                app.isQuitting = true;
                stopServer();
                app.quit();
            }
        }
    ]);

    tray.setToolTip('手机到电脑文字传输');
    tray.setContextMenu(contextMenu);

    // 点击托盘图标显示窗口
    tray.on('click', () => {
        mainWindow.show();
    });
}

// 启动服务器
function startServer() {
    const serverPath = path.join(__dirname, 'src/server/index.js');
    serverProcess = spawn('node', [serverPath], {
        cwd: __dirname,
        env: { ...process.env, DISPLAY: ':0' }
    });

    serverProcess.stdout.on('data', (data) => {
        console.log(`服务器输出：${data}`);
    });

    serverProcess.stderr.on('data', (data) => {
        console.error(`服务器错误：${data}`);
    });

    serverProcess.on('close', (code) => {
        console.log(`服务器进程已退出，退出码：${code}`);
    });
}

// 停止服务器
function stopServer() {
    if (serverProcess) {
        serverProcess.kill();
        serverProcess = null;
    }
}

// 重启服务器
function restartServer() {
    stopServer();
    setTimeout(() => {
        startServer();
    }, 1000);
}

// Electron 就绪时创建窗口和托盘
app.whenReady().then(() => {
    startServer(); // 先启动服务器
    createTray();
    createWindow(); // 再创建窗口（内部会延迟2秒加载）
});

// 所有窗口关闭时不退出应用
app.on('window-all-closed', () => {
    // macOS 通常会在窗口关闭时退出，除非用户明确退出
    if (process.platform !== 'darwin') {
        // 不退出，保持托盘运行
    }
});

// 应用激活时重新创建窗口
app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
    }
});

// 应用退出前清理
app.on('will-quit', () => {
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