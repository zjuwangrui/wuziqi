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
// 配置 CORS
app.use((0, cors_1.default)({
    origin: [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://10.195.220.182:5173",
        "http://10.195.220.182:5174"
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
            "http://10.195.220.182:5174"
        ],
        methods: ["GET", "POST"],
        credentials: true
    }
});
// 存储房间信息
const rooms = new Map();
// 房间状态结构
function createRoom(roomId, hostSocketId) {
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
        forbidden: null
    };
}
io.on('connection', (socket) => {
    console.log('用户连接:', socket.id);
    // 创建房间
    socket.on('create-room', (roomId, callback) => {
        console.log(`用户 ${socket.id} 创建房间 ${roomId}`);
        if (rooms.has(roomId)) {
            callback({ success: false, error: '房间已存在' });
            return;
        }
        const room = createRoom(roomId, socket.id);
        rooms.set(roomId, room);
        socket.join(roomId);
        // 返回房间信息但不包含敏感的socket ID
        const safeRoom = {
            id: room.id,
            gameStarted: room.gameStarted,
            board: room.board,
            moves: room.moves,
            currentColor: room.currentColor,
            lastMove: room.lastMove,
            winner: room.winner,
            forbidden: room.forbidden
        };
        callback({ success: true, room: safeRoom });
    });
    // 加入房间
    socket.on('join-room', (roomId, callback) => {
        console.log(`用户 ${socket.id} 尝试加入房间 ${roomId}`);
        const room = rooms.get(roomId);
        if (!room) {
            callback({ success: false, error: '房间不存在' });
            return;
        }
        if (room.guest) {
            callback({ success: false, error: '房间已满' });
            return;
        }
        if (room.host === socket.id) {
            callback({ success: false, error: '不能加入自己创建的房间' });
            return;
        }
        room.guest = socket.id;
        socket.join(roomId);
        // 通知房主有玩家加入
        socket.to(roomId).emit('player-joined', socket.id);
        // 返回安全的房间信息
        const safeRoom = {
            id: room.id,
            gameStarted: room.gameStarted,
            board: room.board,
            moves: room.moves,
            currentColor: room.currentColor,
            lastMove: room.lastMove,
            winner: room.winner,
            forbidden: room.forbidden
        };
        callback({ success: true, room: safeRoom });
    });
    // 开始游戏
    socket.on('start-game', (roomId, callback) => {
        console.log(`房间 ${roomId} 开始游戏`);
        const room = rooms.get(roomId);
        if (!room || room.host !== socket.id) {
            callback({ success: false, error: '只有房主可以开始游戏' });
            return;
        }
        room.gameStarted = true;
        // 通知房间内所有玩家游戏开始
        io.to(roomId).emit('game-started');
        callback({ success: true });
    });
    // 下棋
    socket.on('make-move', (data, callback) => {
        const { roomId, row, col, color } = data;
        if (!roomId || row === undefined || col === undefined || !color) {
            callback({ success: false, error: '参数不完整' });
            return;
        }
        console.log(`房间 ${roomId} 玩家 ${socket.id} 下棋:`, { row, col, color });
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
        if (result.winner) {
            room.winner = result.winner;
        }
        else if (result.forbidden) {
            room.forbidden = result.forbidden;
        }
        else {
            room.currentColor = color === 'black' ? 'white' : 'black';
        }
        // 广播棋步给房间内所有玩家
        io.to(roomId).emit('move-made', {
            row,
            col,
            color,
            currentColor: room.currentColor,
            lastMove: room.lastMove,
            winner: room.winner,
            forbidden: room.forbidden
        });
        callback({ success: true });
    });
    // 重置游戏
    socket.on('reset-game', (roomId, callback) => {
        console.log(`房间 ${roomId} 重置游戏`);
        const room = rooms.get(roomId);
        if (!room) {
            callback({ success: false, error: '房间不存在' });
            return;
        }
        // 重置游戏状态
        room.board = Array.from({ length: 15 }, () => Array(15).fill(''));
        room.moves = [];
        room.currentColor = 'black';
        room.lastMove = null;
        room.winner = null;
        room.forbidden = null;
        // 通知房间内所有玩家游戏重置
        io.to(roomId).emit('game-reset');
        callback({ success: true });
    });
    // 断开连接
    socket.on('disconnect', () => {
        console.log('用户断开连接:', socket.id);
        // 查找并清理该用户所在的房间
        for (const [roomId, room] of rooms.entries()) {
            if (room.host === socket.id) {
                // 房主离开，通知客人并删除房间
                socket.to(roomId).emit('host-left');
                rooms.delete(roomId);
                console.log(`房间 ${roomId} 因房主离开而删除`);
            }
            else if (room.guest === socket.id) {
                // 客人离开，重置客人位置
                room.guest = null;
                room.gameStarted = false;
                socket.to(roomId).emit('guest-left');
                console.log(`房间 ${roomId} 客人离开`);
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
const PORT = process.env.PORT || 3001;
server.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`Socket.IO 服务器运行在端口 ${PORT}`);
    console.log(`可以通过 http://10.195.220.182:${PORT} 访问`);
});
//# sourceMappingURL=server.js.map