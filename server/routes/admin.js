/**
 * routes/admin.js - 管理端 API（全部需登录 + admin 角色）
 * 模块：帖子审核、评论管理、预约管理、公告管理、成员管理、统计概览、景点管理、餐厅管理、推荐管理
 */
const express = require('express');
const path = require('path');
const fs = require('fs');
const { requireAuth, requireAdmin, sanitize } = require('../auth');
const { read, write, nextId, findById } = require('../db');

const router = express.Router();
router.use(requireAuth, requireAdmin);

const UPLOAD_ROOT = path.join(__dirname, '..', '..', 'uploads');

// 删除上传文件辅助
function removeUpload(url) {
  if (!url) return;
  const p = path.join(UPLOAD_ROOT, url.replace(/^\/uploads\//, ''));
  if (fs.existsSync(p)) fs.unlinkSync(p);
}

/* ========== 社区管理：帖子 ========== */
// 全部帖子（可按状态过滤）
router.get('/posts', (req, res) => {
  const { status } = req.query;
  let list = read('posts');
  if (status) list = list.filter(p => p.status === status);
  res.json(list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
});

// 审核：approve | reject
router.put('/posts/:id/review', (req, res) => {
  const { action, reason } = req.body;
  if (!['approve', 'reject'].includes(action)) return res.status(400).json({ error: 'action 无效' });
  const list = read('posts');
  const idx = list.findIndex(p => String(p.id) === String(req.params.id));
  if (idx < 0) return res.status(404).json({ error: '帖子不存在' });
  const post = list[idx];
  if (action === 'approve') {
    post.status = 'published';
    post.rejectReason = null;
  } else {
    post.status = 'rejected';
    post.rejectReason = String(reason || '').trim() || '内容不符合规范';
  }
  post.reviewedAt = new Date().toISOString();
  post.updatedAt = new Date().toISOString();
  write('posts', list);
  res.json({ message: action === 'approve' ? '已通过并发布' : '已驳回', post });
});

// 删除帖子（可删除任意帖子，连带删除其评论）
router.delete('/posts/:id', (req, res) => {
  const list = read('posts');
  const idx = list.findIndex(p => String(p.id) === String(req.params.id));
  if (idx < 0) return res.status(404).json({ error: '帖子不存在' });
  removeUpload(list[idx].image);
  list.splice(idx, 1);
  write('posts', list);
  // 连带删除该帖子的评论和点赞记录
  const comments = read('comments').filter(c => !(c.targetType === 'post' && String(c.targetId) === String(req.params.id)));
  write('comments', comments);
  const il = read('favorites_likes').filter(r => !(r.targetType === 'post' && String(r.targetId) === String(req.params.id)));
  write('favorites_likes', il);
  res.json({ message: '已删除' });
});

/* ========== 社区管理：评论 ========== */
router.get('/comments', (req, res) => {
  res.json(read('comments').sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
});

router.delete('/comments/:id', (req, res) => {
  const list = read('comments');
  const idx = list.findIndex(c => String(c.id) === String(req.params.id));
  if (idx < 0) return res.status(404).json({ error: '评论不存在' });
  list.splice(idx, 1);
  write('comments', list);
  res.json({ message: '已删除' });
});

/* ========== 预约管理 ========== */
router.get('/reservations', (req, res) => {
  const { status } = req.query;
  let list = read('reservations');
  if (status) list = list.filter(r => r.status === status);
  res.json(list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
});

// 状态流转：confirm（确认）| cancel（取消）| checkin（签到）
router.put('/reservations/:id/status', (req, res) => {
  const { action } = req.body;
  if (!['confirm', 'cancel', 'checkin'].includes(action)) return res.status(400).json({ error: 'action 无效' });
  const list = read('reservations');
  const idx = list.findIndex(r => String(r.id) === String(req.params.id));
  if (idx < 0) return res.status(404).json({ error: '预约不存在' });
  const r = list[idx];

  if (action === 'confirm') {
    if (r.status === 'cancelled') return res.status(400).json({ error: '已取消的预约不能确认' });
    r.status = 'confirmed';
  } else if (action === 'cancel') {
    if (r.status === 'cancelled') return res.status(400).json({ error: '该预约已取消' });
    if (r.checkedIn) return res.status(400).json({ error: '已签到不能取消' });
    r.status = 'cancelled';
  } else if (action === 'checkin') {
    if (r.status === 'cancelled') return res.status(400).json({ error: '已取消的预约不能签到' });
    r.status = 'completed';
    r.checkedIn = true;
    r.checkinTime = new Date().toISOString();
  }
  r.updatedAt = new Date().toISOString();
  write('reservations', list);
  res.json({ message: '操作成功', reservation: r });
});

/* ========== 公告管理 ========== */
router.get('/announcements', (req, res) => {
  res.json(read('announcements').sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
});

router.post('/announcements', (req, res) => {
  const title = String(req.body.title || '').trim();
  const content = String(req.body.content || '').trim();
  if (!title) return res.status(400).json({ error: '请输入公告标题' });
  if (!content) return res.status(400).json({ error: '请输入公告内容' });
  const list = read('announcements');
  const item = {
    id: nextId('announcements'),
    title, content,
    top: !!req.body.top,
    status: req.body.status === 'hidden' ? 'hidden' : 'published',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  list.push(item);
  write('announcements', list);
  res.json({ message: '公告已发布', announcement: item });
});

router.put('/announcements/:id', (req, res) => {
  const list = read('announcements');
  const idx = list.findIndex(a => String(a.id) === String(req.params.id));
  if (idx < 0) return res.status(404).json({ error: '公告不存在' });
  const item = list[idx];
  if (req.body.title !== undefined) item.title = String(req.body.title).trim();
  if (req.body.content !== undefined) item.content = String(req.body.content).trim();
  if (req.body.top !== undefined) item.top = !!req.body.top;
  if (req.body.status !== undefined) item.status = req.body.status === 'hidden' ? 'hidden' : 'published';
  item.updatedAt = new Date().toISOString();
  write('announcements', list);
  res.json({ message: '已更新', announcement: item });
});

router.delete('/announcements/:id', (req, res) => {
  const list = read('announcements');
  const idx = list.findIndex(a => String(a.id) === String(req.params.id));
  if (idx < 0) return res.status(404).json({ error: '公告不存在' });
  list.splice(idx, 1);
  write('announcements', list);
  res.json({ message: '已删除' });
});

/* ========== 成员管理 ========== */
router.get('/users', (req, res) => {
  const list = read('users').map(u => sanitize(u));
  res.json(list);
});

// 修改成员：role 或 status；不能操作自己
router.put('/users/:id', (req, res) => {
  const list = read('users');
  const idx = list.findIndex(u => String(u.id) === String(req.params.id));
  if (idx < 0) return res.status(404).json({ error: '用户不存在' });
  const target = list[idx];
  if (String(target.id) === String(req.user.id)) {
    return res.status(400).json({ error: '不能修改自己的角色或状态' });
  }
  if (req.body.role !== undefined) {
    if (!['user', 'admin'].includes(req.body.role)) return res.status(400).json({ error: 'role 无效' });
    target.role = req.body.role;
  }
  if (req.body.status !== undefined) {
    if (!['active', 'disabled'].includes(req.body.status)) return res.status(400).json({ error: 'status 无效' });
    target.status = req.body.status;
    if (target.status === 'disabled') target.token = null; // 踢下线
  }
  write('users', list);
  res.json({ message: '已更新', user: sanitize(target) });
});

/* ========== 统计概览 ========== */
router.get('/stats/summary', (req, res) => {
  res.json({
    users: read('users').length,
    adminUsers: read('users').filter(u => u.role === 'admin').length,
    scenic: read('scenic').length,
    restaurants: read('restaurants').length,
    posts: read('posts').length,
    pendingPosts: read('posts').filter(p => p.status === 'pending').length,
    reservations: read('reservations').length,
    pendingReservations: read('reservations').filter(r => r.status === 'pending').length,
    comments: read('comments').length,
    announcements: read('announcements').length
  });
});

/* ========== 景点管理 ========== */
router.get('/scenic', (req, res) => {
  res.json(read('scenic'));
});

router.post('/scenic', (req, res) => {
  const { name, category, address, price, rating, description, image, openTime } = req.body;
  if (!name) return res.status(400).json({ error: '请输入景点名称' });
  const list = read('scenic');
  const item = {
    id: nextId('scenic'),
    name: String(name),
    category: String(category || '其他'),
    address: String(address || ''),
    price: Number(price) || 0,
    rating: Number(rating) || 0,
    description: String(description || ''),
    image: String(image || ''),
    openTime: String(openTime || '09:00-18:00')
  };
  list.push(item);
  write('scenic', list);
  res.json({ message: '景点已添加', scenic: item });
});

router.put('/scenic/:id', (req, res) => {
  const list = read('scenic');
  const idx = list.findIndex(s => String(s.id) === String(req.params.id));
  if (idx < 0) return res.status(404).json({ error: '景点不存在' });
  const item = list[idx];
  ['name', 'category', 'address', 'price', 'rating', 'description', 'image', 'openTime'].forEach(k => {
    if (req.body[k] !== undefined) item[k] = req.body[k];
  });
  write('scenic', list);
  res.json({ message: '已更新', scenic: item });
});

router.delete('/scenic/:id', (req, res) => {
  const list = read('scenic');
  const idx = list.findIndex(s => String(s.id) === String(req.params.id));
  if (idx < 0) return res.status(404).json({ error: '景点不存在' });
  list.splice(idx, 1);
  write('scenic', list);
  res.json({ message: '已删除' });
});

/* ========== 餐厅管理 ========== */
router.get('/restaurants', (req, res) => {
  res.json(read('restaurants'));
});

router.post('/restaurants', (req, res) => {
  const { name, category, address, price, rating, description, image, openTime, phone } = req.body;
  if (!name) return res.status(400).json({ error: '请输入餐厅名称' });
  const list = read('restaurants');
  const item = {
    id: nextId('restaurants'),
    name: String(name),
    category: String(category || '川菜'),
    address: String(address || ''),
    price: Number(price) || 0,
    rating: Number(rating) || 0,
    description: String(description || ''),
    image: String(image || ''),
    openTime: String(openTime || '11:00-21:00'),
    phone: String(phone || '')
  };
  list.push(item);
  write('restaurants', list);
  res.json({ message: '餐厅已添加', restaurant: item });
});

router.put('/restaurants/:id', (req, res) => {
  const list = read('restaurants');
  const idx = list.findIndex(r => String(r.id) === String(req.params.id));
  if (idx < 0) return res.status(404).json({ error: '餐厅不存在' });
  const item = list[idx];
  ['name', 'category', 'address', 'price', 'rating', 'description', 'image', 'openTime', 'phone'].forEach(k => {
    if (req.body[k] !== undefined) item[k] = req.body[k];
  });
  write('restaurants', list);
  res.json({ message: '已更新', restaurant: item });
});

router.delete('/restaurants/:id', (req, res) => {
  const list = read('restaurants');
  const idx = list.findIndex(r => String(r.id) === String(req.params.id));
  if (idx < 0) return res.status(404).json({ error: '餐厅不存在' });
  list.splice(idx, 1);
  write('restaurants', list);
  res.json({ message: '已删除' });
});

/* ========== 推荐管理 ========== */
router.get('/recommendations', (req, res) => {
  res.json(read('recommendations').sort((a, b) => (a.sort || 0) - (b.sort || 0)));
});

router.post('/recommendations', (req, res) => {
  const { title, subtitle, image, link, target, sort, enabled } = req.body;
  if (!title) return res.status(400).json({ error: '请输入推荐标题' });
  const list = read('recommendations');
  const item = {
    id: nextId('recommendations'),
    title: String(title),
    subtitle: String(subtitle || ''),
    image: String(image || ''),
    link: String(link || 'index.html'),
    target: target && target.page && target.id ? { page: String(target.page), id: Number(target.id) } : null,
    sort: Number(sort) || 0,
    enabled: enabled !== false,
    createdAt: new Date().toISOString()
  };
  list.push(item);
  write('recommendations', list);
  res.json({ message: '推荐已添加', recommendation: item });
});

router.put('/recommendations/:id', (req, res) => {
  const list = read('recommendations');
  const idx = list.findIndex(r => String(r.id) === String(req.params.id));
  if (idx < 0) return res.status(404).json({ error: '推荐不存在' });
  const item = list[idx];
  ['title', 'subtitle', 'image', 'link', 'sort'].forEach(k => {
    if (req.body[k] !== undefined) item[k] = req.body[k];
  });
  if (req.body.target !== undefined) {
    item.target = req.body.target && req.body.target.page && req.body.target.id
      ? { page: String(req.body.target.page), id: Number(req.body.target.id) } : null;
  }
  if (req.body.enabled !== undefined) item.enabled = !!req.body.enabled;
  write('recommendations', list);
  res.json({ message: '已更新', recommendation: item });
});

router.delete('/recommendations/:id', (req, res) => {
  const list = read('recommendations');
  const idx = list.findIndex(r => String(r.id) === String(req.params.id));
  if (idx < 0) return res.status(404).json({ error: '推荐不存在' });
  list.splice(idx, 1);
  write('recommendations', list);
  res.json({ message: '已删除' });
});

module.exports = router;
