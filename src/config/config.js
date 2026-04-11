// 配置文件
module.exports = {
    // 服务器配置
    server: {
        port: 8080,
        host: '0.0.0.0'
    },
    // WebSocket配置
    websocket: {
        port: 8081,
        path: '/ws'
    },
    // 历史记录配置
    history: {
        maxSize: 20
    },
    // 请求配置
    request: {
        maxBodySize: 1024 * 1024 // 1MB
    },
    // 超时配置
    timeout: {
        command: 9000 // 9秒
    },
    // CORS配置
    cors: {
        allowedOrigins: ['http://localhost:8080', 'http://127.0.0.1:8080']
    },
    // WebSocket重连配置
    reconnect: {
        maxAttempts: 5,
        initialDelay: 1000,
        maxDelay: 30000
    }
};