# 优选商城 · MulticaWebProject

一个全栈电商平台示例：**HTML / CSS / 原生 JavaScript 前端** + **零依赖的 Node.js 后端**。

前后端同源部署，后端提供静态资源服务与 REST API，数据以 JSON 文件持久化，开箱即用、无需安装任何第三方依赖。

## ✨ 功能特性

- 🛍️ **商品浏览**：商品列表、分类筛选、关键词搜索、商品详情
- 👤 **账户系统**：注册 / 登录 / 退出，基于 scrypt 的密码哈希与 Token 会话
- 🛒 **购物车**：加入购物车、修改数量、删除、清空，实时计算金额与件数
- 📦 **下单结算**：填写收货信息提交订单，自动扣减库存、清空购物车
- 📄 **订单管理**：查看「我的订单」历史记录
- 🎨 **响应式界面**：移动端 / 桌面端自适应，现代化卡片式设计

## 🧱 技术栈

| 层 | 技术 |
| --- | --- |
| 前端 | 原生 HTML5 / CSS3 / 现代 JavaScript（Fetch API，无框架） |
| 后端 | Node.js 内置 `http` 模块（零第三方依赖） |
| 认证 | `crypto.scrypt` 密码哈希 + 随机 Token 会话 |
| 存储 | JSON 文件（`data/db.json`，首次启动自动从种子数据生成） |
| 测试 | 原生 Node 脚本（`test/api.test.js`） |

## 📁 目录结构

```
.
├── server.js               # 服务入口
├── package.json
├── data/
│   └── products.seed.json  # 商品种子数据（12 件商品）
├── src/
│   ├── app.js              # HTTP 服务、路由与 API 逻辑
│   ├── db.js               # JSON 文件数据库
│   ├── auth.js             # 密码哈希与 Token
│   └── utils.js            # 响应、请求体解析、静态文件服务
├── public/                 # 前端静态资源
│   ├── index.html          # 商品列表 / 搜索
│   ├── product.html        # 商品详情
│   ├── cart.html           # 购物车
│   ├── checkout.html       # 结算
│   ├── orders.html         # 我的订单
│   ├── login.html          # 登录 / 注册
│   ├── css/styles.css
│   └── js/                 # 各页面脚本 + api.js 客户端封装
└── test/api.test.js        # 后端 API 测试
```

## 🚀 快速开始

需要 Node.js 18 及以上版本（无需 `npm install`，项目无外部依赖）。

```bash
# 启动服务（默认端口 3000）
npm start
# 或
node server.js

# 自定义端口
PORT=8080 node server.js      # Linux / macOS
set PORT=8080 && node server.js   # Windows CMD
```

启动后访问 <http://localhost:3000>。

## 🧪 运行测试

```bash
npm test
# 或
node test/api.test.js
```

测试覆盖商品查询、注册 / 登录、加入购物车、下单、订单查询以及各类错误分支。

## 🔌 API 接口

所有接口以 `/api` 为前缀，返回 JSON。需要登录的接口通过请求头 `Authorization: Bearer <token>` 鉴权。

| 方法 | 路径 | 说明 | 需登录 |
| --- | --- | --- | :---: |
| POST | `/api/auth/register` | 注册（name / email / password） |  |
| POST | `/api/auth/login` | 登录（email / password） |  |
| POST | `/api/auth/logout` | 退出登录 | ✓ |
| GET | `/api/auth/me` | 当前用户信息 | ✓ |
| GET | `/api/products` | 商品列表（支持 `category`、`q`） |  |
| GET | `/api/products/:id` | 商品详情 |  |
| GET | `/api/categories` | 分类列表 |  |
| GET | `/api/cart` | 查看购物车 | ✓ |
| POST | `/api/cart` | 加入购物车（productId / qty） | ✓ |
| PUT | `/api/cart/:productId` | 修改数量（qty） | ✓ |
| DELETE | `/api/cart/:productId` | 删除单项 | ✓ |
| DELETE | `/api/cart` | 清空购物车 | ✓ |
| POST | `/api/orders` | 创建订单（shipping 收货信息） | ✓ |
| GET | `/api/orders` | 我的订单列表 | ✓ |
| GET | `/api/orders/:id` | 订单详情 | ✓ |

## ⚠️ 说明

本项目用于演示与学习，数据存储为本地 JSON 文件，未包含支付、真实物流、生产级安全加固等功能，请勿直接用于生产环境。
