/**
 * db.js - 简易 JSON 文件数据层
 * 所有数据以 JSON 文件形式保存在 server/data/ 目录
 * 课程作业级实现：同步读写，简单可靠
 */
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');

// 确保数据目录存在
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

/**
 * 读取一个数据表
 * @param {string} name 表名（不含 .json）
 * @param {*} fallback 文件不存在时的默认值
 */
function read(name, fallback = []) {
  const file = path.join(DATA_DIR, `${name}.json`);
  if (!fs.existsSync(file)) return fallback;
  try {
    return JSON.parse(fs.readFileSync(file, 'utf-8'));
  } catch (e) {
    console.error(`[db] 读取 ${name}.json 失败:`, e.message);
    return fallback;
  }
}

/**
 * 写入一个数据表（原子写：先写临时文件再替换）
 * @param {string} name 表名
 * @param {*} data 数据
 */
function write(name, data) {
  const file = path.join(DATA_DIR, `${name}.json`);
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmp, file);
}

/**
 * 根据 id 查找一条记录
 */
function findById(name, id) {
  const list = read(name);
  return list.find(item => String(item.id) === String(id)) || null;
}

/**
 * 生成自增 id
 */
function nextId(name) {
  const list = read(name);
  let max = 0;
  list.forEach(item => {
    const n = Number(item.id);
    if (!isNaN(n) && n > max) max = n;
  });
  return max + 1;
}

module.exports = { read, write, findById, nextId, DATA_DIR };
