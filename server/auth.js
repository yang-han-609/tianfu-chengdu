/**
 * auth.js - 认证模块
 * - 注册（用户名唯一、密码长度、手机/邮箱格式校验、头像上传）
 * - 登录（账密校验，scrypt 加盐哈希）
 * - token 中间件（requireAuth / requireAdmin）
 */
const crypto = require('crypto');
const { read, write, nextId } = require('./db');

const SALT_LEN = 16;
const KEY_LEN = 64;
const TOKEN_LEN = 32;

/** 密码哈希：返回 salt:hash 字符串 */
function hashPassword(password) {
  const salt = crypto.randomBytes(SALT_LEN).toString('hex');
  const hash = crypto.scryptSync(password, salt, KEY_LEN).toString('hex');
  return `${salt}:${hash}`;
}

/** 校验密码：constant-time 比较，防时序攻击 */
function verifyPassword(password, stored) {
  const [salt, hash] = String(stored || '').split(':');
  if (!salt || !hash) return false;
  const test = crypto.scryptSync(password, salt, KEY_LEN);
  const expected = Buffer.from(hash, 'hex');
  return test.length === expected.length && crypto.timingSafeEqual(test, expected);
}

/** 生成登录 token */
function generateToken() {
  return crypto.randomBytes(TOKEN_LEN).toString('hex');
}

/** 数据校验工具 */
const validators = {
  username(v) {
    if (!v || String(v).trim().length < 2) return '用户名至少 2 个字符';
    if (!/^[\w\u4e00-\u9fa5]{2,20}$/.test(String(v).trim())) return '用户名只能包含字母、数字、下划线或中文（2-20位）';
    return null;
  },
  password(v) {
    if (!v || String(v).length < 6) return '密码至少 6 位';
    if (String(v).length > 32) return '密码不能超过 32 位';
    return null;
  },
  phone(v) {
    if (!v || String(v).trim() === '') return null; // 手机号可选（但手机/邮箱至少一个）
    if (!/^1[3-9]\d{9}$/.test(String(v).trim())) return '手机号格式不正确';
    return null;
  },
  email(v) {
    if (!v || String(v).trim() === '') return null;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v).trim())) return '邮箱格式不正确';
    return null;
  }
};

/** 注册新用户 */
function register({ username, password, phone, email, avatar }) {
  username = String(username || '').trim();
  phone = String(phone || '').trim();
  email = String(email || '').trim();

  // 逐项校验
  const errUsername = validators.username(username);
  if (errUsername) return { error: errUsername };
  const errPassword = validators.password(password);
  if (errPassword) return { error: errPassword };
  if (!phone && !email) return { error: '手机号和邮箱至少填写一个' };
  const errPhone = validators.phone(phone);
  if (errPhone) return { error: errPhone };
  const errEmail = validators.email(email);
  if (errEmail) return { error: errEmail };

  const users = read('users');
  const exists = users.find(u =>
    u.username === username || (phone && u.phone === phone) || (email && u.email === email)
  );
  if (exists) {
    if (exists.username === username) return { error: '用户名已被占用' };
    return { error: '手机号或邮箱已被注册' };
  }

  const user = {
    id: nextId('users'),
    username,
    password: hashPassword(password),
    phone: phone || null,
    email: email || null,
    avatar: avatar || null,
    role: 'user',          // user | admin
    status: 'active',      // active | disabled
    createdAt: new Date().toISOString()
  };
  users.push(user);
  write('users', users);
  return { user: sanitize(user) };
}

/** 登录：支持 用户名/手机号/邮箱 + 密码 */
function login(account, password) {
  account = String(account || '').trim();
  if (!account || !password) return { error: '请输入账号和密码' };

  const users = read('users');
  const user = users.find(u =>
    u.username === account || u.phone === account || u.email === account
  );
  if (!user) return { error: '账号不存在' };
  if (user.status === 'disabled') return { error: '该账号已被禁用，请联系管理员' };
  if (!verifyPassword(String(password), user.password)) return { error: '密码错误' };

  // 签发新 token 并保存
  const token = generateToken();
  user.token = token;
  write('users', users);

  return { token, user: sanitize(user) };
}

/** 按 token 找用户 */
function findUserByToken(token) {
  if (!token) return null;
  const users = read('users');
  return users.find(u => u.token === token && u.status === 'active') || null;
}

/** 去掉敏感字段 */
function sanitize(user) {
  const { password, token, ...rest } = user;
  return rest;
}

/** 认证中间件：要求登录 */
function requireAuth(req, res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  const user = findUserByToken(token);
  if (!user) {
    return res.status(401).json({ error: '请先登录' });
  }
  req.user = user;
  req.token = token;
  next();
}

/** 管理员中间件：要求管理员 */
function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: '没有管理员权限' });
  }
  next();
}

module.exports = {
  hashPassword,
  verifyPassword,
  generateToken,
  validators,
  register,
  login,
  findUserByToken,
  sanitize,
  requireAuth,
  requireAdmin
};
