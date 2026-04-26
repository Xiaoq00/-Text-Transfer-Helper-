const config = require('../config/config');
const { checkDependencies, getLocalIP } = require('../utils/utils');
const { createHttpServer } = require('./http');
const { createWebSocketServer } = require('./websocket');

// 全局错误处理
process.on('uncaughtException', (error) => {
    console.error('未捕获的异常:', error);
    // 可以在这里添加日志记录、告警等
});

process.on('unhandledRejection', (reason, promise) => {
    console.error('未处理的 Promise 拒绝:', reason);
    // 可以在这里添加日志记录、告警等
});

// 启动服务器
async function startServer() {
    try {
        // 检查依赖
        await checkDependencies();
        
        // 创建HTTP服务器
        const httpServer = createHttpServer();
        
        // 创建并启动WebSocket服务器
        createWebSocketServer(httpServer);
        console.log(`WebSocket 服务器已启动，监听路径 ${config.websocket.path}`);
        
        // 启动HTTP服务器
        httpServer.listen(config.server.port, config.server.host, () => {
            const localIP = getLocalIP();
            console.log(`HTTP 服务器已启动，监听端口 ${config.server.port}`);
            console.log(`手机端访问地址: http://${localIP}:${config.server.port}`);
            console.log('使用说明:');
            console.log('1. 在手机浏览器中打开上述地址');
            console.log('2. 在文本框中输入要发送的文字');
            console.log('3. 点击"发送到光标"按钮或按 Enter 键发送到电脑当前光标位置');
            console.log('4. 点击"发送回车"按钮发送回车键');
        });
        
    } catch (error) {
        console.error('启动失败:', error.message);
        process.exit(1);
    }
}

// 启动服务器
startServer();