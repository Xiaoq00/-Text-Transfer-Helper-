#!/bin/bash
# 文字传输助手启动脚本（增强版 - 支持开机自启）

# 设置环境变量
export DISPLAY=:0

# 禁用GPU加速（解决Linux白板问题）
export ELECTRON_DISABLE_GPU=1
export ELECTRON_DISABLE_SOFTWARE_RASTERIZER=1

# 获取脚本所在目录（绝对路径）
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
ELECTRON_BIN="$SCRIPT_DIR/node_modules/.bin/electron"

# 切换到应用目录
cd "$SCRIPT_DIR"

# 日志文件
LOG_FILE="/tmp/text-transfer-$(date +%Y%m%d-%H%M%S).log"

echo "========================================" >> "$LOG_FILE"
echo "文字传输助手启动时间: $(date)" >> "$LOG_FILE"
echo "脚本目录: $SCRIPT_DIR" >> "$LOG_FILE"
echo "Electron路径: $ELECTRON_BIN" >> "$LOG_FILE"

# 检查Electron是否存在
if [ ! -f "$ELECTRON_BIN" ]; then
    echo "❌ 错误: Electron未找到: $ELECTRON_BIN" >> "$LOG_FILE"
    echo "请先运行: npm install" >> "$LOG_FILE"
    exit 1
fi

# 检查是否已在运行（避免重复启动）
PID=$(pgrep -f "electron.*$SCRIPT_DIR")
if [ -n "$PID" ]; then
    echo "⚠️ 文字传输助手已在运行 (PID: $PID)，跳过启动" >> "$LOG_FILE"
    exit 0
fi

# 启动函数（带重试机制）
start_app() {
    local retry_count=0
    local max_retries=3
    
    while [ $retry_count -lt $max_retries ]; do
        echo "🚀 尝试启动文字传输助手 (第$((retry_count+1))次)..." >> "$LOG_FILE"
        
        # 启动Electron应用（带GPU禁用参数）
        "$ELECTRON_BIN" . --disable-gpu --disable-gpu-compositing --no-sandbox >> "$LOG_FILE" 2>&1 &
        APP_PID=$!
        
        echo "进程PID: $APP_PID" >> "$LOG_FILE"
        
        # 等待5秒检查是否启动成功
        sleep 5
        
        # 检查进程是否还在运行
        if kill -0 $APP_PID 2>/dev/null; then
            # 检查服务器端口是否正常监听
            if netstat -tlnp 2>/dev/null | grep -q ":8080.*node"; then
                echo "✅ 文字传输助手启动成功！" >> "$LOG_FILE"
                echo "手机访问地址: http://192.168.1.146:8080" >> "$LOG_FILE"
                return 0
            else
                echo "⚠️ 进程运行但服务器未就绪，继续重试..." >> "$LOG_FILE"
                kill $APP_PID 2>/dev/null
            fi
        else
            echo "❌ 进程意外退出，继续重试..." >> "$LOG_FILE"
        fi
        
        retry_count=$((retry_count + 1))
        sleep 2
    done
    
    echo "❌ 启动失败，已尝试$max_retries次" >> "$LOG_FILE"
    return 1
}

# 执行启动
if start_app; then
    echo "✨ 文字传输助手已成功启动并准备就绪" | tee -a "$LOG_FILE"
else
    echo "💥 文字传输助手启动失败，请查看日志: $LOG_FILE" | tee -a "$LOG_FILE"
    exit 1
fi