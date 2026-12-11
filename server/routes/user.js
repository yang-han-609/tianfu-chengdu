/**
 * routes/user.js - 用户端 API
 * 覆盖：认证、内容浏览、预约、点赞收藏、评论、社区帖子、公告、统计
 */
const express = require('express');
const path = require('path');
const multer = require('multer');
const fs = require('fs');
const {
  register, login, findUserByToken, sanitize, requireAuth
} = require('../auth');
const { read, write, nextId, findById } = require('../db');

const router = express.Router();

/* ========== 上传配置 ========== */
const UPLOAD_ROOT = path.join(__dirname, '..', '..', 'uploads');
const AVATAR_DIR = path.join(UPLOAD_ROOT, 'avatars');
const POST_DIR = path.join(UPLOAD_ROOT, 'posts');
[AVATAR_DIR, POST_DIR].forEach(dir => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

const imageFilter = (req, file, cb) => {
  if (/^image\//.test(file.mimetype)) cb(null, true);
  else cb(new Error('只能上传图片文件'));
};

const avatarUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, AVATAR_DIR),
    filename: (req, file, cb) => cb(null, `avatar_${Date.now()}_${Math.round(Math.random() * 1e6)}${path.extname(file.originalname || '')}`)
  }),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: imageFilter
});

const postImageUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, POST_DIR),
    filename: (req, file, cb) => cb(null, `post_${Date.now()}_${Math.round(Math.random() * 1e6)}${path.extname(file.originalname || '')}`)
  }),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: imageFilter
});

// 统一错误处理（multer 错误）
function uploadErrorHandler(err, req, res, next) {
  if (err) {
    return res.status(400).json({ error: err.message || '文件上传失败' });
  }
  next();
}

/* ========== 认证 ========== */
// 注册（multipart：avatar 可选）
router.post('/auth/register', avatarUpload.single('avatar'), uploadErrorHandler, (req, res) => {
  const avatarFile = req.file ? `/uploads/avatars/${req.file.filename}` : null;
  const result = register({
    username: req.body.username,
    password: req.body.password,
    phone: req.body.phone,
    email: req.body.email,
    avatar: avatarFile
  });
  if (result.error) {
    // 注册失败时清理已上传的头像
    if (avatarFile) {
      const p = path.join(UPLOAD_ROOT, avatarFile.replace(/^\/uploads\//, ''));
      fs.existsSync(p) && fs.unlinkSync(p);
    }
    return res.status(400).json({ error: result.error });
  }
  res.json({ message: '注册成功，请登录', user: result.user });
});

// 登录（支持 用户名/手机号/邮箱）
router.post('/auth/login', (req, res) => {
  const result = login(req.body.account, req.body.password);
  if (result.error) return res.status(401).json({ error: result.error });
  res.json(result);
});

// 当前用户信息
router.get('/auth/me', requireAuth, (req, res) => {
  res.json({ user: sanitize(req.user) });
});

// 更新个人资料（手机号 / 邮箱）
router.put('/auth/profile', requireAuth, (req, res) => {
  const { phone, email } = req.body;
  const users = read('users');
  const idx = users.findIndex(u => String(u.id) === String(req.user.id));
  if (idx < 0) return res.status(404).json({ error: '用户不存在' });
  const user = users[idx];

  const newPhone = String(phone == null ? user.phone : phone).trim();
  const newEmail = String(email == null ? user.email : email).trim();

  if (phone !== undefined) {
    const err = validators.phone(newPhone);
    if (err) return res.status(400).json({ error: err });
  }
  if (email !== undefined) {
    const err = validators.email(newEmail);
    if (err) return res.status(400).json({ error: err });
  }
  if (!newPhone && !newEmail) return res.status(400).json({ error: '手机号和邮箱至少保留一个' });

  const dup = users.find(u => String(u.id) !== String(user.id) &&
    ((newPhone && u.phone === newPhone) || (newEmail && u.email === newEmail)));
  if (dup) return res.status(400).json({ error: '手机号或邮箱已被其他账号使用' });

  user.phone = newPhone || null;
  user.email = newEmail || null;
  write('users', users);
  res.json({ message: '资料已更新', user: sanitize(user) });
});

/* ========== 公开内容 ========== */
router.get('/scenic', (req, res) => {
  res.json(read('scenic'));
});

router.get('/restaurants', (req, res) => {
  res.json(read('restaurants'));
});

router.get('/announcements', (req, res) => {
  const list = read('announcements').filter(a => a.status === 'published');
  res.json(list.sort((a, b) => (b.top ? 1 : 0) - (a.top ? 1 : 0) || new Date(b.createdAt) - new Date(a.createdAt)));
});

router.get('/recommendations', (req, res) => {
  const list = read('recommendations').filter(r => r.enabled !== false);
  res.json(list.sort((a, b) => (a.sort || 0) - (b.sort || 0)));
});

/* ========== 统计（模拟数据，每次请求随机） ========== */

// 可复现的伪随机数生成器
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 核心监测点（模拟）
const MONITOR_SPOTS = [
  { name: '宽窄巷子', base: 60 },
  { name: '锦里古街', base: 70 },
  { name: '大熊猫基地', base: 55 },
  { name: '武侯祠', base: 45 },
  { name: '春熙路', base: 65 },
  { name: '天府广场', base: 40 },
  { name: '青城山', base: 35 },
  { name: '都江堰', base: 30 }
];

function fmtTime(d) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

// 当前实时人流/交通（每次请求都不同）
router.get('/stats/now', (req, res) => {
  const rand = mulberry32(Date.now());
  const spots = MONITOR_SPOTS.map(s => {
    const wave = Math.sin(Date.now() / 3600000 + s.base) * 15; // 平滑波动
    const crowd = Math.max(5, Math.min(99, Math.round(s.base + wave + rand() * 25 - 10)));
    const traffic = Math.max(5, Math.min(99, Math.round(crowd * 0.72 + rand() * 25 - 10)));
    return { name: s.name, crowd, traffic };
  });
  res.json({ time: fmtTime(new Date()), spots });
});

// 今日 24 小时走势（同一天内稳定，跨天变化）
router.get('/stats/daily', (req, res) => {
  const now = new Date();
  const daySeed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
  const rand = mulberry32(daySeed);
  const hours = [];
  for (let h = 0; h < 24; h++) {
    // 典型人流曲线：8点上升、12-13 午峰、18-20 晚峰
    const morning = h >= 8 && h <= 11 ? (h - 8) * 12 : 0;
    const lunch = h === 12 ? 65 : h === 13 ? 55 : 0;
    const evening = h >= 17 && h <= 20 ? (h - 16) * 14 : 0;
    const base = Math.max(0, morning + lunch + evening);
    const jitter = rand() * 12 - 4;
    hours.push({
      hour: h,
      crowd: Math.max(5, Math.min(98, Math.round(base + jitter + 8))),
      traffic: Math.max(5, Math.min(98, Math.round(base * 0.7 + jitter + 10)))
    });
  }
  res.json({ date: `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`, hours });
});

/* ========== 点赞 / 收藏 ========== */
// { type: like|favorite, targetType: scenic|restaurant|food|culture|post, targetId, targetName(可选) }
router.post('/interactions/toggle', requireAuth, (req, res) => {
  const { type, targetType, targetId, targetName } = req.body;
  if (!['like', 'favorite'].includes(type)) return res.status(400).json({ error: 'type 无效' });
  if (!targetType || !targetId) return res.status(400).json({ error: '缺少目标' });

  const list = read('favorites_likes');
  const idx = list.findIndex(r =>
    r.userId === req.user.id && r.type === type && r.targetType === targetType && String(r.targetId) === String(targetId)
  );
  let active;
  if (idx >= 0) {
    list.splice(idx, 1);
    active = false;
  } else {
    list.push({
      id: nextId('favorites_likes'), userId: req.user.id, type, targetType, targetId: String(targetId),
      targetName: targetName ? String(targetName) : null,
      createdAt: new Date().toISOString()
    });
    active = true;
  }
  write('favorites_likes', list);
  const count = list.filter(r => r.type === type && r.targetType === targetType && String(r.targetId) === String(targetId)).length;
  res.json({ active, count });
});

// 我的点赞/收藏列表
router.get('/interactions/me', requireAuth, (req, res) => {
  const list = read('favorites_likes').filter(r => r.userId === req.user.id);
  res.json(list);
});

// 某目标的状态（供前端初始化按钮：active + 全局计数）
router.get('/interactions/status', requireAuth, (req, res) => {
  const { type, targetType, targetId } = req.query;
  const list = read('favorites_likes');
  const active = !!list.find(r =>
    r.userId === req.user.id && r.type === type && r.targetType === targetType && String(r.targetId) === String(targetId)
  );
  const count = list.filter(r =>
    r.type === type && r.targetType === targetType && String(r.targetId) === String(targetId)
  ).length;
  res.json({ active, count });
});

/* ========== 评论 ========== */
router.get('/comments', (req, res) => {
  const { targetType, targetId } = req.query;
  if (!targetType || !targetId) return res.status(400).json({ error: '缺少目标' });
  const list = read('comments')
    .filter(c => c.status !== 'deleted' && c.targetType === targetType && String(c.targetId) === String(targetId))
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  res.json(list);
});

router.post('/comments', requireAuth, (req, res) => {
  const { targetType, targetId, content } = req.body;
  if (!targetType || !targetId) return res.status(400).json({ error: '缺少目标' });
  const text = String(content || '').trim();
  if (text.length < 1) return res.status(400).json({ error: '评论内容不能为空' });
  if (text.length > 500) return res.status(400).json({ error: '评论最多 500 字' });

  const list = read('comments');
  const comment = {
    id: nextId('comments'),
    targetType, targetId: String(targetId),
    userId: req.user.id,
    username: req.user.username,
    avatar: req.user.avatar,
    content: text,
    status: 'active',
    createdAt: new Date().toISOString()
  };
  list.push(comment);
  write('comments', list);
  res.json({ comment });
});

// 删除评论：作者本人或管理员
router.delete('/comments/:id', requireAuth, (req, res) => {
  const list = read('comments');
  const idx = list.findIndex(c => String(c.id) === String(req.params.id));
  if (idx < 0) return res.status(404).json({ error: '评论不存在' });
  const comment = list[idx];
  if (comment.userId !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: '无权删除该评论' });
  }
  list.splice(idx, 1);
  write('comments', list);
  res.json({ message: '已删除' });
});

/* ========== 社区帖子 ========== */
// 公开列表：仅已发布
router.get('/posts', (req, res) => {
  const list = read('posts')
    .filter(p => p.status === 'published')
    .map(p => ({ ...p, likeCount: countInteractions('like', 'post', p.id) }))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json(list);
});

function countInteractions(type, targetType, targetId) {
  return read('favorites_likes').filter(r =>
    r.type === type && r.targetType === targetType && String(r.targetId) === String(targetId)
  ).length;
}

// 帖子详情（任何已发布可看；作者可见自己的任意状态）
router.get('/posts/:id', requireAuth, (req, res) => {
  const post = findById('posts', req.params.id);
  if (!post) return res.status(404).json({ error: '帖子不存在' });
  if (post.status !== 'published' && post.userId !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: '该帖子未发布' });
  }
  // 浏览量 +1
  post.viewCount = (post.viewCount || 0) + 1;
  write('posts', read('posts').map(p => String(p.id) === String(post.id) ? post : p));
  const comments = read('comments')
    .filter(c => c.status !== 'deleted' && c.targetType === 'post' && String(c.targetId) === String(post.id))
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  res.json({ post: { ...post, likeCount: countInteractions('like', 'post', post.id) }, comments });
});

// 创建帖子 → 待审核（multipart：image 可选）
router.post('/posts', requireAuth, postImageUpload.single('image'), uploadErrorHandler, (req, res) => {
  const title = String(req.body.title || '').trim();
  const content = String(req.body.content || '').trim();
  if (!title) return res.status(400).json({ error: '请输入标题' });
  if (title.length > 50) return res.status(400).json({ error: '标题最多 50 字' });
  if (!content) return res.status(400).json({ error: '请输入内容' });
  if (content.length > 5000) return res.status(400).json({ error: '内容最多 5000 字' });

  const image = req.file ? `/uploads/posts/${req.file.filename}` : null;
  const list = read('posts');
  const post = {
    id: nextId('posts'),
    userId: req.user.id,
    username: req.user.username,
    avatar: req.user.avatar,
    title, content, image,
    status: 'pending',
    rejectReason: null,
    viewCount: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  list.push(post);
  write('posts', list);
  res.json({ message: '发布成功，等待管理员审核', post: { ...post, likeCount: 0 } });
});

// 编辑帖子（作者本人，且未过审前可编辑）
router.put('/posts/:id', requireAuth, postImageUpload.single('image'), uploadErrorHandler, (req, res) => {
  const list = read('posts');
  const idx = list.findIndex(p => String(p.id) === String(req.params.id));
  if (idx < 0) return res.status(404).json({ error: '帖子不存在' });
  const post = list[idx];
  if (post.userId !== req.user.id) return res.status(403).json({ error: '只能编辑自己的帖子' });
  if (post.status === 'published') return res.status(400).json({ error: '已发布的帖子不能编辑' });

  const title = String(req.body.title || '').trim();
  const content = String(req.body.content || '').trim();
  if (!title) return res.status(400).json({ error: '请输入标题' });
  if (!content) return res.status(400).json({ error: '请输入内容' });

  post.title = title;
  post.content = content;
  if (req.file) post.image = `/uploads/posts/${req.file.filename}`;
  post.updatedAt = new Date().toISOString();
  write('posts', list);
  res.json({ message: '已更新', post });
});

// 删除帖子（作者本人）
router.delete('/posts/:id', requireAuth, (req, res) => {
  const list = read('posts');
  const idx = list.findIndex(p => String(p.id) === String(req.params.id));
  if (idx < 0) return res.status(404).json({ error: '帖子不存在' });
  if (list[idx].userId !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: '无权删除该帖子' });
  }
  list.splice(idx, 1);
  write('posts', list);
  res.json({ message: '已删除' });
});

/* ========== 预约 ========== */
// 创建预约：type=scenic|restaurant
router.post('/reservations', requireAuth, (req, res) => {
  const { type, targetId, date, timeSlot, people, remark } = req.body;
  if (!['scenic', 'restaurant'].includes(type)) return res.status(400).json({ error: '预约类型无效' });
  const target = findById(type === 'scenic' ? 'scenic' : 'restaurants', targetId);
  if (!target) return res.status(404).json({ error: '预约对象不存在' });
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(String(date))) return res.status(400).json({ error: '请选择有效的日期' });
  if (!timeSlot) return res.status(400).json({ error: '请选择时段' });
  const ppl = Math.max(1, Math.min(20, parseInt(people) || 1));

  const unitPrice = Number(target.price) || 0;
  const list = read('reservations');
  const reservation = {
    id: nextId('reservations'),
    userId: req.user.id,
    username: req.user.username,
    type,
    targetId: String(targetId),
    targetName: target.name,
    targetImage: target.image || null,
    date, timeSlot,
    people: ppl,
    unitPrice,
    totalPrice: ppl * unitPrice,
    remark: String(remark || '').trim() || null,
    status: 'pending',   // pending → confirmed → completed(cancelled)
    checkedIn: false,
    checkinTime: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  list.push(reservation);
  write('reservations', list);
  res.json({ message: '预约提交成功，等待确认', reservation });
});

// 我的预约
router.get('/reservations/me', requireAuth, (req, res) => {
  const list = read('reservations')
    .filter(r => r.userId === req.user.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json(list);
});

// 用户取消（仅 pending / confirmed 可取消）
router.put('/reservations/:id/cancel', requireAuth, (req, res) => {
  const list = read('reservations');
  const idx = list.findIndex(r => String(r.id) === String(req.params.id));
  if (idx < 0) return res.status(404).json({ error: '预约不存在' });
  const r = list[idx];
  if (r.userId !== req.user.id) return res.status(403).json({ error: '无权操作该预约' });
  if (r.status === 'cancelled') return res.status(400).json({ error: '该预约已取消' });
  if (r.status === 'completed' || r.checkedIn) return res.status(400).json({ error: '已完成或已签到的预约不能取消' });
  r.status = 'cancelled';
  r.updatedAt = new Date().toISOString();
  write('reservations', list);
  res.json({ message: '已取消', reservation: r });
});

/* ========== 个人中心数据 ========== */
// 我的预约/收藏/评论/帖子 汇总（个人中心用）
router.get('/me/summary', requireAuth, (req, res) => {
  const uid = req.user.id;
  res.json({
    favorites: read('favorites_likes').filter(r => r.userId === uid && r.type === 'favorite'),
    likes: read('favorites_likes').filter(r => r.userId === uid && r.type === 'like'),
    comments: read('comments').filter(c => c.userId === uid && c.status !== 'deleted'),
    posts: read('posts').filter(p => p.userId === uid),
    reservations: read('reservations').filter(r => r.userId === uid)
  });
});

module.exports = router;
