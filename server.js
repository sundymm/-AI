const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = 3000;
const JWT_SECRET = 'zhichuang-ai-secret-key-2026';

// 中间件
app.use(cors());
app.use(express.json());

// 模拟数据库 (使用内存存储)
let users = [];
let userStats = {};
let tokens = new Map();

// 工具函数
function generateToken(user) {
  const token = jwt.sign(
    { id: user.id, username: user.username, phone: user.phone },
    JWT_SECRET,
    { expiresIn: '24h' }
  );
  tokens.set(token, user.id);
  return token;
}

function verifyToken(token) {
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (!tokens.has(token)) return null;
    return decoded;
  } catch (err) {
    return null;
  }
}

function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ code: 401, message: '未授权访问', data: null });
  }
  const token = authHeader.substring(7);
  const decoded = verifyToken(token);
  if (!decoded) {
    return res.status(401).json({ code: 401, message: 'Token 无效或已过期', data: null });
  }
  req.user = decoded;
  next();
}

// 验证函数
function validatePhone(phone) {
  return /^1[3-9]\d{9}$/.test(phone);
}

function validateUsername(username) {
  return username.length >= 3 && username.length <= 20;
}

function validatePassword(password) {
  return password.length >= 6 && password.length <= 20;
}

// ==================== 认证接口 ====================

// 1. 用户注册 POST /api/auth/register
app.post('/api/auth/register', (req, res) => {
  try {
    const { username, phone, password } = req.body;

    // 参数验证
    if (!username || !phone || !password) {
      return res.status(400).json({ code: 400, message: '参数验证失败', data: null });
    }
    if (!validateUsername(username)) {
      return res.status(400).json({ code: 40003, message: '用户名长度应为 3-20 个字符', data: null });
    }
    if (!validatePhone(phone)) {
      return res.status(400).json({ code: 40003, message: '请输入正确的手机号', data: null });
    }
    if (!validatePassword(password)) {
      return res.status(400).json({ code: 40003, message: '密码长度应为 6-20 个字符', data: null });
    }

    // 检查用户名是否存在
    if (users.find(u => u.username === username)) {
      return res.status(400).json({ code: 40001, message: '用户名已存在', data: null });
    }

    // 检查手机号是否已注册
    if (users.find(u => u.phone === phone)) {
      return res.status(400).json({ code: 40002, message: '手机号已注册', data: null });
    }

    // 加密密码
    const hashedPassword = bcrypt.hashSync(password, 10);

    // 创建用户
    const newUser = {
      id: `user_${uuidv4()}`,
      username,
      phone,
      password: hashedPassword,
      registerDate: new Date().toISOString()
    };

    users.push(newUser);
    userStats[newUser.id] = {
      total: 0,
      douyin: 0,
      xiaohongshu: 0,
      today: 0,
      history: []
    };

    // 返回用户信息 (隐藏密码)
    const { password: _, ...userWithoutPassword } = newUser;
    res.status(201).json({
      code: 201,
      message: '注册成功',
      data: userWithoutPassword
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ code: 500, message: '服务器内部错误', data: null });
  }
});

// 2. 用户登录 POST /api/auth/login
app.post('/api/auth/login', (req, res) => {
  try {
    const { phone, password } = req.body;

    // 参数验证
    if (!phone || !password) {
      return res.status(400).json({ code: 400, message: '请输入手机号和密码', data: null });
    }

    // 查找用户
    const user = users.find(u => u.phone === phone);
    if (!user) {
      return res.status(401).json({ code: 40101, message: '手机号或密码错误', data: null });
    }

    // 验证密码
    const isValid = bcrypt.compareSync(password, user.password);
    if (!isValid) {
      return res.status(401).json({ code: 40101, message: '手机号或密码错误', data: null });
    }

    // 生成 Token
    const token = generateToken(user);

    // 返回用户信息和 Token
    const { password: _, ...userWithoutPassword } = user;
    res.status(200).json({
      code: 200,
      message: '登录成功',
      data: {
        token,
        expiresIn: 86400,
        user: userWithoutPassword
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ code: 500, message: '服务器内部错误', data: null });
  }
});

// 3. 用户登出 POST /api/auth/logout
app.post('/api/auth/logout', authMiddleware, (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader.substring(7);
    
    // 使 Token 失效
    tokens.delete(token);
    
    res.status(200).json({
      code: 200,
      message: '登出成功',
      data: null
    });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ code: 500, message: '服务器内部错误', data: null });
  }
});

// 4. 获取当前用户信息 GET /api/auth/me
app.get('/api/auth/me', authMiddleware, (req, res) => {
  try {
    const user = users.find(u => u.id === req.user.id);
    if (!user) {
      return res.status(404).json({ code: 404, message: '用户不存在', data: null });
    }

    const { password: _, ...userWithoutPassword } = user;
    const stats = userStats[user.id] || { total: 0, douyin: 0, xiaohongshu: 0, today: 0 };

    res.status(200).json({
      code: 200,
      message: '获取成功',
      data: {
        ...userWithoutPassword,
        stats
      }
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ code: 500, message: '服务器内部错误', data: null });
  }
});

// 5. 修改密码 PUT /api/auth/password
app.put('/api/auth/password', authMiddleware, (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body;

    // 参数验证
    if (!oldPassword || !newPassword) {
      return res.status(400).json({ code: 400, message: '请填写完整信息', data: null });
    }
    if (!validatePassword(newPassword)) {
      return res.status(400).json({ code: 40005, message: '新密码长度应为 6-20 个字符', data: null });
    }

    const user = users.find(u => u.id === req.user.id);
    if (!user) {
      return res.status(404).json({ code: 404, message: '用户不存在', data: null });
    }

    // 验证原密码
    const isValid = bcrypt.compareSync(oldPassword, user.password);
    if (!isValid) {
      return res.status(400).json({ code: 40004, message: '原密码错误', data: null });
    }

    // 更新密码
    user.password = bcrypt.hashSync(newPassword, 10);

    res.status(200).json({
      code: 200,
      message: '密码修改成功',
      data: null
    });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ code: 500, message: '服务器内部错误', data: null });
  }
});

// ==================== 内容生成接口 ====================

// 6. 生成内容 POST /api/content/generate
app.post('/api/content/generate', authMiddleware, (req, res) => {
  try {
    const { platform, topic, keywords, style, requirements } = req.body;

    if (!platform || !topic) {
      return res.status(400).json({ code: 400, message: '平台和主题为必填项', data: null });
    }

    // 生成内容
    let content = '';
    const platformName = platform === 'douyin' ? '抖音' : '小红书';
    
    if (platform === 'douyin') {
      content = `🎵 抖音爆款文案来啦!\n\n✨ ${topic}你绝对不能错过!\n\n💡 三大亮点:\n1️⃣ 第一个亮点超级吸引人\n2️⃣ 第二个亮点让你惊喜\n3️⃣ 第三个亮点绝对震撼\n\n🔥 赶紧点赞收藏，分享给你的朋友们吧!\n\n#${topic.replace(/\s/g, '')} #热门推荐 #干货分享`;
    } else {
      content = `📕 小红书笔记 | ${topic}\n\n集美们!今天给大家分享一下${topic}的心得~\n\n🌟 使用感受:\n真的太好用了!必须安利给你们!\n\n💕 优点总结:\n✅ 效果明显\n✅ 性价比高\n✅ 值得入手\n\n📍 购买渠道：评论区见\n\n#${topic.replace(/\s/g, '')} #好物分享 #种草笔记`;
    }

    // 更新统计数据
    const stats = userStats[req.user.id];
    if (stats) {
      stats.total++;
      stats[platform] = (stats[platform] || 0) + 1;
      stats.today = (stats.today || 0) + 1;
      stats.history.push({
        platform,
        date: new Date().toISOString(),
        topic
      });
    }

    const contentId = `content_${uuidv4()}`;
    
    res.status(200).json({
      code: 200,
      message: '生成成功',
      data: {
        id: contentId,
        platform,
        topic,
        keywords,
        style,
        content,
        createdAt: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Generate content error:', error);
    res.status(500).json({ code: 500, message: '服务器内部错误', data: null });
  }
});

// ==================== 统计数据接口 ====================

// 7. 获取统计数据 GET /api/stats
app.get('/api/stats', authMiddleware, (req, res) => {
  try {
    const stats = userStats[req.user.id] || { total: 0, douyin: 0, xiaohongshu: 0, today: 0, history: [] };
    
    res.status(200).json({
      code: 200,
      message: '获取成功',
      data: stats
    });
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({ code: 500, message: '服务器内部错误', data: null });
  }
});

// ==================== 模板接口 ====================

// 8. 获取模板列表 GET /api/templates
app.get('/api/templates', (req, res) => {
  try {
    const { platform } = req.query;
    
    const templates = [
      { id: 1, name: '抖音爆款开头', desc: '3 秒抓住用户注意力的黄金开头模板', platform: 'douyin' },
      { id: 2, name: '抖音产品种草', desc: '完整的产品推荐文案结构', platform: 'douyin' },
      { id: 3, name: '抖音教程步骤', desc: '清晰的教学内容框架', platform: 'douyin' },
      { id: 4, name: '抖音情感共鸣', desc: '引发用户情感波动的故事模板', platform: 'douyin' },
      { id: 5, name: '小红书好物分享', desc: '标准的好物推荐笔记格式', platform: 'xiaohongshu' },
      { id: 6, name: '小红书美妆教程', desc: '详细的美妆步骤说明', platform: 'xiaohongshu' },
      { id: 7, name: '小红书探店笔记', desc: '探店打卡必备模板', platform: 'xiaohongshu' },
      { id: 8, name: '小红书学习干货', desc: '知识分享类笔记结构', platform: 'xiaohongshu' }
    ];

    const filtered = platform ? templates.filter(t => t.platform === platform) : templates;

    res.status(200).json({
      code: 200,
      message: '获取成功',
      data: filtered
    });
  } catch (error) {
    console.error('Get templates error:', error);
    res.status(500).json({ code: 500, message: '服务器内部错误', data: null });
  }
});

// 启动服务器
app.listen(PORT, () => {
  console.log(`🚀 智创 AI API 服务器已启动`);
  console.log(`📍 服务地址：http://localhost:${PORT}`);
  console.log(`📚 API 文档：http://localhost:${PORT}/api-docs`);
});

// 健康检查
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API 文档
app.get('/api-docs', (req, res) => {
  res.send(`
    <h1>智创 AI API 文档</h1>
    <h2>认证接口</h2>
    <ul>
      <li>POST /api/auth/register - 用户注册</li>
      <li>POST /api/auth/login - 用户登录</li>
      <li>POST /api/auth/logout - 用户登出</li>
      <li>GET /api/auth/me - 获取当前用户信息</li>
      <li>PUT /api/auth/password - 修改密码</li>
    </ul>
    <h2>内容接口</h2>
    <ul>
      <li>POST /api/content/generate - 生成内容</li>
      <li>GET /api/stats - 获取统计数据</li>
      <li>GET /api/templates - 获取模板列表</li>
    </ul>
    <p>详细文档请查看 api-design.md 文件</p>
  `);
});
