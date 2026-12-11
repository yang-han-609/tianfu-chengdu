/**
 * server.js - 天府成都 v2 服务器入口
 * 运行：node server.js → 访问 http://localhost:3000
 */
const express = require('express');
const path = require('path');

const userRoutes = require('./server/routes/user');
const adminRoutes = require('./server/routes/admin');

const app = express();
const PORT = process.env.PORT || 3000;
const ROOT = __dirname;

// 解析 JSON 请求体
app.use(express.json({ limit: '2mb' }));

// 静态资源：整个项目目录（现有 HTML/CSS/JS/图片/视频 均可用）
// setHeaders: 静态资源使用 no-cache，强制浏览器每次重新验证，防止缓存到服务器重启间隙的脏响应
app.use(express.static(ROOT, {
  setHeaders: (res, filePath) => {
    if (/\.(css|js|html?|png|jpe?g|gif|svg|webp|mp4|webm|ico)$/i.test(filePath)) {
      res.set('Cache-Control', 'no-cache');
    }
  }
}));

// 上传文件访问
app.use('/uploads', express.static(path.join(ROOT, 'uploads')));

// API 路由：禁用缓存（防止浏览器缓存到服务器重启间隙的异常响应）
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
app.use('/api', userRoutes);
app.use('/api/admin', adminRoutes);

// API 404
app.use('/api', (req, res) => {
  res.status(404).json({ error: '接口不存在' });
});

// 全局错误处理
app.use((err, req, res, next) => {
  console.error('[server]', err.message);
  if (res.headersSent) return next(err);
  res.status(500).json({ error: '服务器内部错误' });
});

app.listen(PORT, () => {
  console.log('============================================');
  console.log('  天府成都 v2 已启动');
  console.log(`  请打开浏览器访问: http://localhost:${PORT}`);
  console.log('  管理员账号: admin / admin123');
  console.log('============================================');
});
