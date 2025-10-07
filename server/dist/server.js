"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const http_1 = require("http");
const socket_io_1 = require("socket.io");
const cors_1 = __importDefault(require("cors"));
const app = (0, express_1.default)();
const server = (0, http_1.createServer)(app);
const base = 'http://10.195.89.33';
const port = 5173;
const port2 = 5174;
// 配置 CORS
app.use((0, cors_1.default)({
    origin: [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://10.195.220.182:5173",
        "http://10.195.220.182:5174",
        "http://10.195.18.166:5173",
        "http://10.195.18.166:5174",
        base + ':' + port,
        base + ':' + port2
    ],
    credentials: true
}));
const io = new socket_io_1.Server(server, {
    cors: {
        origin: [
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "http://localhost:3000",
            "http://10.195.220.182:5173",
            "http://10.195.220.182:5174",
            'http://10.195.18.166:5173',
            'http://10.195.18.166:5174',
            base + ':' + port,
            base + ':' + port2
        ],
        methods: ["GET", "POST"],
        credentials: true
    }
});
// 存储房间信息
const rooms = new Map();
// 存储socket到房间的映射，用于重连恢复
const socketRoomMap = new Map();
// 房间清理配置
const ROOM_CLEANUP_INTERVAL = 5 * 60 * 1000; // 5分钟检查一次
const ROOM_INACTIVE_TIMEOUT = 30 * 60 * 1000; // 30分钟无活动则清理
const COMPLETED_GAME_CLEANUP_TIME = 2 * 60 * 60 * 1000; // 已完成游戏2小时后清理
// 日志工具函数
function log(message, data) {
    const timestamp = new Date().toISOString();
    if (data) {
        console.log(`[${timestamp}] ${message}`, data);
    }
    else {
        console.log(`[${timestamp}] ${message}`);
    }
}
// 格式化游戏时间显示（毫秒转换为可读格式）
function formatGameTime(duration) {
    const seconds = Math.floor(duration / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    if (hours > 0) {
        return `${hours}:${(minutes % 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;
    }
    else {
        return `${minutes}:${(seconds % 60).toString().padStart(2, '0')}`;
    }
}
// 房间状态结构
function createRoom(roomId, hostSocketId) {
    const now = Date.now();
    return {
        id: roomId,
        host: hostSocketId,
        guest: null,
        gameStarted: false,
        board: Array.from({ length: 15 }, () => Array(15).fill('')),
        moves: [],
        currentColor: 'black',
        lastMove: null,
        winner: null,
        forbidden: null,
        gameStartTime: null,
        gameEndTime: null,
        gameDuration: 0,
        chatMessages: [],
        hostConnected: true,
        guestConnected: false,
        createdAt: now,
        lastActivity: now,
        gameCompleted: false
    };
}
// 清理非活跃房间
function cleanupInactiveRooms() {
    const now = Date.now();
    const roomsToDelete = [];
    for (const [roomId, room] of rooms.entries()) {
        const timeSinceLastActivity = now - room.lastActivity;
        // 如果游戏已完成且超过清理时间，或者房间长时间无活动
        if ((room.gameCompleted && timeSinceLastActivity > COMPLETED_GAME_CLEANUP_TIME) ||
            (!room.hostConnected && !room.guestConnected && timeSinceLastActivity > ROOM_INACTIVE_TIMEOUT)) {
            roomsToDelete.push(roomId);
        }
    }
    for (const roomId of roomsToDelete) {
        rooms.delete(roomId);
        log(`清理房间 ${roomId}`);
    }
    if (roomsToDelete.length > 0) {
        log(`清理了 ${roomsToDelete.length} 个非活跃房间`);
    }
}
// 更新房间活动时间
function updateRoomActivity(room) {
    room.lastActivity = Date.now();
}
// 执行悔棋操作
function executeUndo(room, roomId) {
    console.log('开始执行悔棋:', { roomId, movesLength: room.moves.length });
    if (room.moves.length === 0) {
        console.log('没有棋步可以悔棋');
        return;
    }
    // 移除最后一步棋
    const lastMove = room.moves.pop();
    if (lastMove) {
        // 清除棋盘上的棋子
        room.board[lastMove.row][lastMove.col] = '';
        console.log('移除棋子:', lastMove);
    }
    // 更新游戏状态
    room.currentColor = room.currentColor === 'black' ? 'white' : 'black';
    // 更新最后一步
    if (room.moves.length > 0) {
        const prevMove = room.moves[room.moves.length - 1];
        room.lastMove = { row: prevMove.row, col: prevMove.col };
    }
    else {
        room.lastMove = null;
    }
    // 重置游戏结束状态（如果有的话）
    room.winner = null;
    room.forbidden = null;
    room.gameCompleted = false;
    // 更新房间活动时间
    updateRoomActivity(room);
    log(`房间 ${roomId} 执行悔棋`, {
        movesCount: room.moves.length,
        currentColor: room.currentColor,
        lastMove: room.lastMove
    });
    const undoData = {
        board: room.board,
        moves: room.moves,
        currentColor: room.currentColor,
        lastMove: room.lastMove,
        winner: room.winner,
        forbidden: room.forbidden
    };
    console.log('广播悔棋结果:', undoData);
    // 广播悔棋结果给房间内所有玩家
    io.to(roomId).emit('undo-executed', undoData);
}
// 获取房间的安全信息（不包含敏感数据）
function getRoomSafeInfo(room, includeChat = false) {
    const safeRoom = {
        id: room.id,
        gameStarted: room.gameStarted,
        board: room.board,
        moves: room.moves,
        currentColor: room.currentColor,
        lastMove: room.lastMove,
        winner: room.winner,
        forbidden: room.forbidden,
        gameStartTime: room.gameStartTime,
        gameDuration: room.gameDuration,
        gameCompleted: room.gameCompleted
    };
    if (includeChat) {
        safeRoom.chatMessages = room.chatMessages;
    }
    return safeRoom;
}
// 恢复客户端连接到已存在的房间
function reconnectToRoom(socket, roomId) {
    const room = rooms.get(roomId);
    if (!room) {
        return { success: false, error: '房间不存在' };
    }
    // 检查是否是房主重连
    if (room.host === socket.id) {
        room.hostConnected = true;
        socket.join(roomId);
        socketRoomMap.set(socket.id, roomId);
        updateRoomActivity(room);
        log(`房主 ${socket.id} 重连到房间 ${roomId}`);
        // 通知客人房主已重连
        if (room.guest && room.guestConnected) {
            socket.to(roomId).emit('player-reconnected', { color: 'black' });
        }
        return {
            success: true,
            room: getRoomSafeInfo(room, true), // 包含聊天记录
            isHost: true
        };
    }
    // 检查是否是客人重连
    if (room.guest === socket.id) {
        room.guestConnected = true;
        socket.join(roomId);
        socketRoomMap.set(socket.id, roomId);
        updateRoomActivity(room);
        log(`客人 ${socket.id} 重连到房间 ${roomId}`);
        // 通知房主客人已重连
        if (room.hostConnected) {
            socket.to(roomId).emit('player-reconnected', { color: 'white' });
        }
        return {
            success: true,
            room: getRoomSafeInfo(room, true), // 包含聊天记录
            isHost: false
        };
    }
    return { success: false, error: '无法识别身份' };
}
io.on('connection', (socket) => {
    log('用户连接:', socket.id);
    // 尝试重连到已存在的房间
    socket.on('reconnect-to-room', (roomId, callback) => {
        log(`用户 ${socket.id} 尝试重连到房间 ${roomId}`);
        const result = reconnectToRoom(socket, roomId);
        callback(result);
    });
    // 创建房间
    socket.on('create-room', (roomId, callback) => {
        log(`用户 ${socket.id} 创建房间 ${roomId}`);
        const existingRoom = rooms.get(roomId);
        if (existingRoom) {
            // 房间已存在，检查是否是房主重连
            if (existingRoom.host === socket.id) {
                const result = reconnectToRoom(socket, roomId);
                if (result.success) {
                    callback({ success: true, room: result.room });
                    return;
                }
            }
            // 检查原房主是否已经离线且可以被替换
            else if (!existingRoom.hostConnected || !existingRoom.host) {
                // 原房主已离线，允许新用户接管房间
                existingRoom.host = socket.id;
                existingRoom.hostConnected = true;
                socket.join(roomId);
                socketRoomMap.set(socket.id, roomId);
                updateRoomActivity(existingRoom);
                log(`用户 ${socket.id} 接管房间 ${roomId}（原房主已离线）`);
                // 通知客人新房主已连接
                if (existingRoom.guest && existingRoom.guestConnected) {
                    socket.to(roomId).emit('host-reconnected', { newHost: true });
                }
                callback({ success: true, room: getRoomSafeInfo(existingRoom, true) });
                return;
            }
            callback({ success: false, error: '房间已存在' });
            return;
        }
        const room = createRoom(roomId, socket.id);
        rooms.set(roomId, room);
        socket.join(roomId);
        socketRoomMap.set(socket.id, roomId);
        callback({ success: true, room: getRoomSafeInfo(room) });
    });
    // 加入房间
    socket.on('join-room', (roomId, callback) => {
        log(`用户 ${socket.id} 尝试加入房间 ${roomId}`);
        const room = rooms.get(roomId);
        if (!room) {
            callback({ success: false, error: '房间不存在' });
            return;
        }
        // 检查是否是原有玩家重连
        if (room.guest === socket.id) {
            const result = reconnectToRoom(socket, roomId);
            if (result.success) {
                callback({ success: true, room: result.room, isHost: false });
                return;
            }
        }
        // 检查是否是原房主重连（房主socket ID可能已改变）
        if (room.host === socket.id) {
            const result = reconnectToRoom(socket, roomId);
            if (result.success) {
                callback({ success: true, room: result.room, isHost: true });
                return;
            }
        }
        // 如果房间无房主，允许新用户接管房主身份
        if (!room.host || !room.hostConnected) {
            // 但要确保没有客人或客人同意（这里简化处理，直接接管）
            room.host = socket.id;
            room.hostConnected = true;
            socket.join(roomId);
            socketRoomMap.set(socket.id, roomId);
            updateRoomActivity(room);
            log(`用户 ${socket.id} 成为房间 ${roomId} 的房主`);
            // 通知客人新房主已连接
            if (room.guest && room.guestConnected) {
                socket.to(roomId).emit('host-reconnected', { newHost: true });
            }
            callback({ success: true, room: getRoomSafeInfo(room, true), isHost: true });
            return;
        }
        // 房主存在且在线，检查客人位置
        if (room.hostConnected && room.host) {
            // 不允许房主加入自己创建的房间
            if (room.host === socket.id) {
                callback({ success: false, error: '您已经是房主了' });
                return;
            }
            // 检查客人位置是否空闲
            if (!room.guest || !room.guestConnected) {
                // 成为客人
                room.guest = socket.id;
                room.guestConnected = true;
                socket.join(roomId);
                socketRoomMap.set(socket.id, roomId);
                updateRoomActivity(room);
                log(`客人 ${socket.id} 加入房间 ${roomId}`);
                // 通知房主有玩家加入
                socket.to(roomId).emit('player-joined', socket.id);
                callback({ success: true, room: getRoomSafeInfo(room, true), isHost: false });
                return;
            }
            else {
                // 房间已满
                callback({ success: false, error: '房间已满' });
                return;
            }
        }
        // 其他情况（不应该到达这里）
        callback({ success: false, error: '无法加入房间' });
    });
    // 开始游戏
    socket.on('start-game', (roomId, callback) => {
        log(`房间 ${roomId} 开始游戏`);
        const room = rooms.get(roomId);
        if (!room || room.host !== socket.id) {
            callback({ success: false, error: '只有房主可以开始游戏' });
            return;
        }
        room.gameStarted = true;
        room.gameStartTime = Date.now(); // 记录游戏开始时间
        room.gameEndTime = null;
        room.gameDuration = 0;
        // 更新房间活动时间
        updateRoomActivity(room);
        log(`房间 ${roomId} 游戏开始，开始时间: ${new Date(room.gameStartTime).toISOString()}`);
        // 通知房间内所有玩家游戏开始
        io.to(roomId).emit('game-started', {
            gameStartTime: room.gameStartTime
        });
        callback({ success: true });
    });
    // 下棋
    socket.on('make-move', (data, callback) => {
        const { roomId, row, col, color } = data;
        if (!roomId || row === undefined || col === undefined || !color) {
            callback({ success: false, error: '参数不完整' });
            return;
        }
        log(`房间 ${roomId} 玩家 ${socket.id} 下棋:`, { row, col, color });
        const room = rooms.get(roomId);
        if (!room || !room.gameStarted) {
            callback({ success: false, error: '游戏未开始' });
            return;
        }
        // 验证玩家身份和轮次
        const isHost = room.host === socket.id;
        const isGuest = room.guest === socket.id;
        const expectedColor = isHost ? 'black' : 'white';
        if (!isHost && !isGuest) {
            callback({ success: false, error: '不在房间内' });
            return;
        }
        if (color !== expectedColor) {
            callback({ success: false, error: '颜色不匹配' });
            return;
        }
        if (room.currentColor !== color) {
            callback({ success: false, error: '不是你的回合' });
            return;
        }
        if (room.board[row][col]) {
            callback({ success: false, error: '位置已有棋子' });
            return;
        }
        // 下棋
        room.board[row][col] = color;
        room.moves.push({ row, col, color });
        room.lastMove = { row, col };
        // 检查胜负
        const result = checkWinAndForbidden(room.board, row, col, color);
        let gameEnded = false;
        if (result.winner) {
            room.winner = result.winner;
            gameEnded = true;
        }
        else if (result.forbidden) {
            room.forbidden = result.forbidden;
            gameEnded = true;
        }
        else {
            room.currentColor = color === 'black' ? 'white' : 'black';
        }
        // 如果游戏结束，计算游戏时长
        if (gameEnded && room.gameStartTime) {
            room.gameEndTime = Date.now();
            room.gameDuration = room.gameEndTime - room.gameStartTime;
            room.gameCompleted = true; // 标记游戏已完成
            log(`房间 ${roomId} 游戏结束`, {
                winner: room.winner,
                forbidden: room.forbidden,
                duration: formatGameTime(room.gameDuration),
                startTime: new Date(room.gameStartTime).toISOString(),
                endTime: new Date(room.gameEndTime).toISOString()
            });
        }
        // 更新房间活动时间
        updateRoomActivity(room);
        // 计算当前游戏时间（用于实时显示）
        const currentGameTime = room.gameStartTime ? Date.now() - room.gameStartTime : 0;
        // 广播棋步给房间内所有玩家
        io.to(roomId).emit('move-made', {
            row,
            col,
            color,
            currentColor: room.currentColor,
            lastMove: room.lastMove,
            winner: room.winner,
            forbidden: room.forbidden,
            gameTime: currentGameTime,
            gameDuration: gameEnded ? room.gameDuration : undefined
        });
        callback({ success: true });
    });
    // 重置游戏
    socket.on('reset-game', (roomId, callback) => {
        log(`房间 ${roomId} 重置游戏`);
        const room = rooms.get(roomId);
        if (!room) {
            callback({ success: false, error: '房间不存在' });
            return;
        }
        // 重置游戏状态，但保留聊天记录
        room.board = Array.from({ length: 15 }, () => Array(15).fill(''));
        room.moves = [];
        room.currentColor = 'black';
        room.lastMove = null;
        room.winner = null;
        room.forbidden = null;
        room.gameStartTime = Date.now(); // 重新开始计时
        room.gameEndTime = null;
        room.gameDuration = 0;
        room.gameCompleted = false; // 重置游戏完成状态
        // 清空聊天记录，重新开始
        room.chatMessages = [];
        updateRoomActivity(room);
        log(`房间 ${roomId} 游戏重置，新的开始时间: ${new Date(room.gameStartTime).toISOString()}`);
        // 通知房间内所有玩家游戏重置
        io.to(roomId).emit('game-reset', {
            gameStartTime: room.gameStartTime
        });
        callback({ success: true });
    });
    // 聊天消息
    socket.on('send-chat-message', (data, callback) => {
        const { roomId, text } = data;
        if (!roomId || !text || !text.trim()) {
            callback({ success: false, error: '参数不完整' });
            return;
        }
        const room = rooms.get(roomId);
        if (!room) {
            callback({ success: false, error: '房间不存在' });
            return;
        }
        // 验证发送者身份
        const isHost = room.host === socket.id;
        const isGuest = room.guest === socket.id;
        if (!isHost && !isGuest) {
            callback({ success: false, error: '不在房间内' });
            return;
        }
        const senderColor = isHost ? 'black' : 'white';
        // 创建聊天消息
        const chatMessage = {
            color: senderColor,
            text: text.trim(),
            timestamp: Date.now()
        };
        // 保存消息到房间
        room.chatMessages.push(chatMessage);
        // 限制聊天历史数量（保留最近100条）
        if (room.chatMessages.length > 100) {
            room.chatMessages = room.chatMessages.slice(-100);
        }
        // 更新房间活动时间
        updateRoomActivity(room);
        log(`房间 ${roomId} 聊天消息`, { color: senderColor, text: chatMessage.text });
        // 广播消息给房间内所有玩家
        io.to(roomId).emit('chat-message-received', chatMessage);
        callback({ success: true });
    });
    // 悔棋请求
    socket.on('request-undo', (data) => {
        console.log('收到悔棋请求:', data);
        const room = rooms.get(data.roomId);
        if (!room) {
            console.log('房间不存在:', data.roomId);
            return;
        }
        // 验证权限
        const isHost = room.host === socket.id;
        const isGuest = room.guest === socket.id;
        if (!isHost && !isGuest) {
            console.log('权限验证失败:', { socketId: socket.id, host: room.host, guest: room.guest });
            return;
        }
        // 验证游戏状态
        if (!room.gameStarted || room.winner || room.forbidden) {
            console.log('游戏状态验证失败:', { gameStarted: room.gameStarted, winner: room.winner, forbidden: room.forbidden });
            return;
        }
        // 验证是否有棋步可悔
        if (room.moves.length === 0) {
            console.log('没有可悔的棋步');
            return;
        }
        const requesterColor = isHost ? 'black' : 'white';
        // 更新房间活动时间
        updateRoomActivity(room);
        log(`房间 ${data.roomId} 悔棋请求 ${requesterColor}`, { requesterId: socket.id });
        // 直接执行悔棋
        console.log('准备执行悔棋...');
        executeUndo(room, data.roomId);
    });
    // 断开连接
    socket.on('disconnect', () => {
        log('用户断开连接:', socket.id);
        // 从socket映射中移除
        const roomId = socketRoomMap.get(socket.id);
        socketRoomMap.delete(socket.id);
        // 查找并更新该用户所在的房间状态
        for (const [currentRoomId, room] of rooms.entries()) {
            if (room.host === socket.id) {
                // 房主离开的处理
                room.hostConnected = false;
                updateRoomActivity(room);
                // 如果游戏没有开始或已经完成，重置整个房间
                if (!room.gameStarted || room.gameCompleted) {
                    // 重置房间状态，让客人可以选择成为新房主或离开
                    room.host = '';
                    room.hostConnected = false;
                    log(`房间 ${currentRoomId} 房主离线，房间重置等待新玩家`);
                    // 通知客人房主已离开，房间重置
                    if (room.guest && room.guestConnected) {
                        socket.to(currentRoomId).emit('room-reset-due-to-host-left', {
                            message: '房主已离开，房间已重置。您可以重新创建或加入房间。'
                        });
                        // 给客人一些时间看到消息，然后清空客人信息
                        setTimeout(() => {
                            room.guest = null;
                            room.guestConnected = false;
                        }, 3000); // 3秒后清空
                    }
                }
                else {
                    // 游戏进行中，保留房主位置等待重连
                    log(`房间 ${currentRoomId} 房主离线，保留位置等待重连（游戏进行中）`);
                    // 通知客人房主断线，但游戏状态保留
                    if (room.guest && room.guestConnected) {
                        socket.to(currentRoomId).emit('host-disconnected', {
                            message: '房主已断线，等待重连...'
                        });
                    }
                }
                break;
            }
            else if (room.guest === socket.id) {
                // 客人离开的处理逻辑
                room.guestConnected = false;
                updateRoomActivity(room);
                // 如果游戏没有开始或已经完成，清空客人位置让新客人可以加入
                if (!room.gameStarted || room.gameCompleted) {
                    log(`房间 ${currentRoomId} 客人离开，清空客人位置（游戏未开始或已完成）`);
                    room.guest = null;
                    // 重置游戏状态（如果游戏未开始）
                    if (!room.gameStarted) {
                        room.gameStarted = false;
                    }
                }
                else {
                    log(`房间 ${currentRoomId} 客人离线，保留位置等待重连（游戏进行中）`);
                }
                // 通知房主客人离开
                if (room.hostConnected) {
                    socket.to(currentRoomId).emit('guest-disconnected');
                }
                break;
            }
        }
    });
});
// 胜负判断逻辑
function checkWinAndForbidden(board, row, col, color) {
    const size = 15;
    const directions = [
        [0, 1], [1, 0], [1, 1], [1, -1]
    ];
    let win = false;
    let longLink = false;
    let threeCount = 0;
    let fourCount = 0;
    for (const [dx, dy] of directions) {
        let count = 1;
        let blocks = 0;
        // 向正方向检查
        for (let step = 1; step < 6; step++) {
            const r = row + dx * step;
            const c = col + dy * step;
            if (r < 0 || r >= size || c < 0 || c >= size)
                break;
            if (board[r][c] === color) {
                count++;
            }
            else {
                if (board[r][c])
                    blocks++;
                break;
            }
        }
        // 向负方向检查
        for (let step = 1; step < 6; step++) {
            const r = row - dx * step;
            const c = col - dy * step;
            if (r < 0 || r >= size || c < 0 || c >= size)
                break;
            if (board[r][c] === color) {
                count++;
            }
            else {
                if (board[r][c])
                    blocks++;
                break;
            }
        }
        if (count >= 5)
            win = true;
        if (count > 5)
            longLink = true;
        if (color === 'black') {
            if (count === 3 && blocks === 0)
                threeCount++;
            if (count === 4 && blocks === 0)
                fourCount++;
        }
    }
    if (color === 'black') {
        if (longLink)
            return { winner: null, forbidden: '黑棋长连禁手' };
        if (threeCount >= 2)
            return { winner: null, forbidden: '黑棋三三禁手' };
        if (fourCount >= 2)
            return { winner: null, forbidden: '黑棋四四禁手' };
        if (win)
            return { winner: '黑棋胜利', forbidden: null };
    }
    else {
        if (win)
            return { winner: '白棋胜利', forbidden: null };
    }
    return { winner: null, forbidden: null };
}
// 定时器：每秒广播当前游戏时间给正在进行的游戏房间
setInterval(() => {
    for (const [roomId, room] of rooms.entries()) {
        if (room.gameStarted && room.gameStartTime && !room.winner && !room.forbidden) {
            const currentGameTime = Date.now() - room.gameStartTime;
            io.to(roomId).emit('game-time-update', {
                gameTime: currentGameTime
            });
        }
    }
}, 1000); // 每秒更新一次
// 定时清理非活跃房间
setInterval(() => {
    cleanupInactiveRooms();
}, ROOM_CLEANUP_INTERVAL);
const PORT = process.env.PORT || 3001;
server.listen(Number(PORT), '0.0.0.0', () => {
    log(`Socket.IO 服务器运行在端口 ${PORT}`);
    log(`可以通过 ${base + ':' + PORT} 访问`);
    log('计时功能已启用，游戏时长将被记录和显示');
});
//# sourceMappingURL=server.js.map