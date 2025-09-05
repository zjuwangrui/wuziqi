export interface GameRecord {
  id: string;
  name: string;
  moves: Move[];
  winner: string | null;
  forbidden: string | null;
  startTime: number;
  endTime: number;
  duration: number;
  createdAt: number;
  updatedAt: number;
}

export interface Move {
  row: number;
  col: number;
  color: 'black' | 'white';
  timestamp: number;
}

export interface GameState {
  board: string[][];
  moves: Move[];
  currentColor: 'black' | 'white';
  lastMove: { row: number; col: number } | null;
  winner: string | null;
  forbidden: string | null;
  moveIndex: number; // 当前显示到第几步
}

// 棋局历史管理工具类
export class GameHistoryManager {
  private static readonly STORAGE_KEY = 'wuziqi_game_history';

  // 获取所有棋局记录
  static getAllRecords(): GameRecord[] {
    try {
      const data = localStorage.getItem(this.STORAGE_KEY);
      return data ? JSON.parse(data) : [];
    } catch (error) {
      console.error('获取棋局历史失败:', error);
      return [];
    }
  }

  // 保存棋局记录
  static saveRecord(record: GameRecord): void {
    try {
      const records = this.getAllRecords();
      const existingIndex = records.findIndex(r => r.id === record.id);
      
      if (existingIndex >= 0) {
        // 更新现有记录
        records[existingIndex] = { ...record, updatedAt: Date.now() };
      } else {
        // 添加新记录
        records.unshift(record);
      }

      // 限制历史记录数量（最多保存100局）
      if (records.length > 100) {
        records.splice(100);
      }

      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(records));
    } catch (error) {
      console.error('保存棋局历史失败:', error);
    }
  }

  // 获取指定ID的游戏记录
  static getRecord(id: string): GameRecord | null {
    try {
      const records = this.getAllRecords();
      return records.find(r => r.id === id) || null;
    } catch (error) {
      console.error('获取棋局记录失败:', error);
      return null;
    }
  }

  // 删除棋局记录
  static deleteRecord(id: string): void {
    try {
      const records = this.getAllRecords();
      const filtered = records.filter(r => r.id !== id);
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(filtered));
    } catch (error) {
      console.error('删除棋局历史失败:', error);
    }
  }

  // 清空所有历史记录
  static clearAllRecords(): void {
    try {
      localStorage.removeItem(this.STORAGE_KEY);
    } catch (error) {
      console.error('清空棋局历史失败:', error);
    }
  }

  // 生成默认文件名
  static generateDefaultName(endTime: number): string {
    const date = new Date(endTime);
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    return `棋局_${year}${month}${day}_${hours}${minutes}`;
  }

  // 重放棋局到指定步数
  static replayToMove(moves: Move[], targetIndex: number): GameState {
    const board: string[][] = Array.from({ length: 15 }, () => Array(15).fill(''));
    const replayMoves: Move[] = [];
    let currentColor: 'black' | 'white' = 'black';
    let lastMove: { row: number; col: number } | null = null;

    for (let i = 0; i <= targetIndex && i < moves.length; i++) {
      const move = moves[i];
      board[move.row][move.col] = move.color;
      replayMoves.push(move);
      lastMove = { row: move.row, col: move.col };
      currentColor = move.color === 'black' ? 'white' : 'black';
    }

    return {
      board,
      moves: replayMoves,
      currentColor,
      lastMove,
      winner: null,
      forbidden: null,
      moveIndex: targetIndex
    };
  }
}
