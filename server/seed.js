/**
 * seed.js - 初始化数据库（可重复执行，会重置所有数据）
 * 运行：node server/seed.js
 * 注意：会清空并重建 server/data/ 下的所有数据文件
 */
const fs = require('fs');
const path = require('path');
const { hashPassword } = require('./auth');
const { DATA_DIR } = require('./db');

const now = () => new Date().toISOString();

/* ========== 1. 用户（预置管理员） ========== */
const users = [
  {
    id: 1,
    username: 'admin',
    password: hashPassword('admin123'),
    phone: '13800000000',
    email: 'admin@chengdu.com',
    avatar: null,
    role: 'admin',
    status: 'active',
    createdAt: now()
  }
];

/* ========== 2. 景点（24 个，本地图片；票价：已知取公开价，其余示例价） ========== */
const scenic = [
  { id: 1,  name: '宽窄巷子',         category: 'ancient', address: '成都市青羊区金河宾馆旁',         price: 0,   rating: 4.5, openTime: '09:00-22:00', image: 'public/images/scenic/kuanzhaixiangzi jd.jpg',     description: '宽窄巷子是成都市三大历史文化保护区之一，由宽巷子、窄巷子和井巷子三条平行排列的老式街道及四合院落群组成。这里是老成都生活的缩影，展现了成都人悠闲安逸的生活方式。' },
  { id: 2,  name: '锦里古街',         category: 'ancient', address: '成都市武侯区武侯祠大街',           price: 0,   rating: 4.6, openTime: '09:00-22:00', image: 'public/images/scenic/jinli.jpg',                    description: '锦里古街位于武侯祠东侧，是一条以明清风格建筑为主的仿古商业街。这里汇集了各种四川特色小吃、手工艺品和文化表演，是体验成都民俗文化的好去处。' },
  { id: 3,  name: '武侯祠',           category: 'ancient', address: '成都市武侯区武侯祠大街231号',       price: 50,  rating: 4.8, openTime: '08:00-18:00', image: 'public/images/scenic/wuhouci.jpg',                  description: '武侯祠是纪念三国时期蜀汉丞相诸葛亮的祠堂，是中国唯一一座君臣合祀祠庙。祠内保存有大量珍贵的历史文物和碑刻，是研究三国文化的重要场所。' },
  { id: 4,  name: '都江堰',           category: 'ancient', address: '成都市都江堰市公园路',             price: 80,  rating: 4.8, openTime: '08:00-18:00', image: 'public/images/scenic/dujiangyan.jpg',                description: '都江堰是世界文化遗产，是全世界迄今为止年代最久、唯一留存、以无坝引水为特征的宏大水利工程，至今仍在发挥巨大作用。' },
  { id: 5,  name: '大熊猫基地',       category: 'nature',  address: '成都市成华区熊猫大道1375号',        price: 55,  rating: 4.9, openTime: '07:30-18:00', image: 'public/images/scenic/fanyujidi.jpg',                 description: '成都大熊猫繁育研究基地是全球最大的大熊猫人工繁育迁地保护中心。在这里可以近距离观察大熊猫的日常生活，了解它们的习性和保护工作。' },
  { id: 6,  name: '青城山',           category: 'nature',  address: '成都市都江堰市青城山镇',            price: 80,  rating: 4.7, openTime: '08:00-17:30', image: 'public/images/scenic/qingchenshan.jpg',              description: '青城山是中国道教发源地之一，被誉为“青城天下幽”。这里山清水秀、古木参天、道观遍布山间，是修身养性、避暑休闲的绝佳去处。' },
  { id: 7,  name: '天府广场',         category: 'modern',  address: '成都市锦江区人民南路一段',          price: 0,   rating: 4.4, openTime: '全天开放',    image: 'public/images/scenic/tianfusquare.jpg',             description: '天府广场是成都市的中心广场，是城市的象征和市民休闲的重要场所。广场周围汇集了众多文化设施和商业中心。' },
  { id: 8,  name: '西岭雪山',         category: 'nature',  address: '成都市大邑县西岭镇',               price: 60,  rating: 4.6, openTime: '09:00-17:00', image: 'public/images/scenic/xilingxueshan.jpg',            description: '西岭雪山是国家级风景名胜区，终年积雪、景色壮丽。这里有丰富的自然景观和冬季滑雪项目，是成都周边著名的旅游胜地。' },
  { id: 9,  name: '杜甫草堂',         category: 'ancient', address: '成都市青羊区青华路37号',           price: 50,  rating: 4.7, openTime: '08:00-18:00', image: 'public/images/scenic/dufucaotang.jpg',              description: '杜甫草堂是唐代大诗人杜甫流寓成都时的故居，是中国文学史上的重要圣地。园内环境清幽、充满诗情画意，是感受古典文化的绝佳之地。' },
  { id: 10, name: '青羊宫',           category: 'ancient', address: '成都市青羊区一环路西二段',         price: 10,  rating: 4.5, openTime: '08:00-18:00', image: 'public/images/scenic/qingyanggong.jpg',             description: '青羊宫是西南地区历史最悠久的道教宫观之一，始建于周朝，被誉为“川西第一道观”。宫内保存有大量珍贵文物和古建筑。' },
  { id: 11, name: '文殊院',           category: 'ancient', address: '成都市青羊区文殊院街',             price: 0,   rating: 4.4, openTime: '08:00-17:00', image: 'public/images/scenic/wenshuyuan.jpg',               description: '文殊院是川西著名佛教禅林，始建于隋朝，是成都地区最具代表性的佛教寺院之一。院内古木参天、建筑古朴庄严。' },
  { id: 12, name: '大慈寺',           category: 'ancient', address: '成都市锦江区东大街',               price: 0,   rating: 4.3, openTime: '08:00-17:00', image: 'public/images/scenic/dacisi.jpg',                   description: '大慈寺始建于唐代，是成都历史上著名的佛教寺院，素有“震旦第一丛林”之称。寺庙位于太古里旁，是繁华都市中的一片净土。' },
  { id: 13, name: '天台山',           category: 'nature',  address: '成都市邛崃市天台山镇',             price: 50,  rating: 4.4, openTime: '08:30-17:30', image: 'public/images/scenic/tiantaishan.jpg',              description: '天台山是国家级风景名胜区，以高山流水、原始森林、瀑布群著称。这里气候凉爽，是夏季避暑的绝佳去处。' },
  { id: 14, name: '九龙沟',           category: 'nature',  address: '成都市崇州市三郎镇',               price: 30,  rating: 4.2, openTime: '09:00-17:00', image: 'public/images/scenic/jiulonggou.jpg',               description: '九龙沟是著名的自然风景区，以峡谷风光、清澈溪流和茂密森林闻名。景区内空气清新，是徒步和露营的好地方。' },
  { id: 15, name: '龙池国家森林公园', category: 'nature',  address: '成都市都江堰市龙池镇',             price: 30,  rating: 4.3, openTime: '09:00-17:00', image: 'public/images/scenic/longchiguojiasenlingongyuan.jpg', description: '龙池国家森林公园是以原始森林、高山湖泊和野生动植物著称的自然保护区。这里物种丰富，是进行生态旅游的理想之地。' },
  { id: 16, name: '春熙路IFS',        category: 'modern',  address: '成都市锦江区红星路三段',           price: 0,   rating: 4.5, openTime: '10:00-22:00', image: 'public/images/scenic/chengdeIFS.jpg',               description: '春熙路IFS是成都最繁华的商业中心之一，是购物、美食、娱乐的天堂。IFS楼顶的大熊猫爬墙雕塑是成都著名的网红打卡地。' },
  { id: 17, name: '太古里',           category: 'modern',  address: '成都市锦江区中纱帽街',             price: 0,   rating: 4.6, openTime: '10:00-22:00', image: 'public/images/scenic/taiguli.jpg',                  description: '成都太古里是开放式、低密度的街区式购物中心，融合了传统川西建筑风格和现代商业元素。这里汇聚了众多国际品牌和特色餐厅。' },
  { id: 18, name: '成都339',          category: 'modern',  address: '成都市成华区猛追湾街',             price: 50,  rating: 4.3, openTime: '10:00-22:00', image: 'public/images/scenic/cehngdu339.jpg',               description: '成都339电视塔是成都的地标性建筑之一，塔高339米。塔顶的观景台可以俯瞰整个成都城市风光，夜景尤为壮观。' },
  { id: 19, name: '环球中心',         category: 'modern',  address: '成都市高新区天府大道北段',         price: 0,   rating: 4.5, openTime: '10:00-22:00', image: 'public/images/scenic/huanqiuzhongxing.jpg',         description: '新世纪环球中心是世界最大的单体建筑之一，集休闲、娱乐、购物、办公于一体。建筑内部拥有超大室内人工海洋乐园。' },
  { id: 20, name: '成都欢乐谷',       category: 'theme',   address: '成都市金牛区西华大道16号',         price: 100, rating: 4.4, openTime: '09:30-21:00', image: 'public/images/scenic/chengduhuanlige.jpg',          description: '成都欢乐谷是大型主题游乐园，拥有刺激的过山车、温馨的亲子项目和精彩的表演。全园分为9大主题区，是家庭出游的理想选择。' },
  { id: 21, name: '国色天乡乐园',     category: 'theme',   address: '成都市温江区万春镇天乡路',         price: 80,  rating: 4.3, openTime: '09:30-21:00', image: 'public/images/scenic/guosetianxiang.jpg',           description: '国色天乡乐园是大型主题乐园群，包含童话世界、水上乐园、陆地乐园等多个园区。园区充满童话色彩，适合亲子家庭游玩。' },
  { id: 22, name: '南湖梦幻岛',       category: 'theme',   address: '成都市双流区华阳南湖大道',         price: 60,  rating: 4.2, openTime: '09:30-21:00', image: 'public/images/scenic/nanhumenghuandao.jpg',         description: '南湖梦幻岛是大型主题游乐园，汇集了多种国际流行的游乐设施和游戏项目。园区内充满梦幻色彩，是年轻人和亲子家庭的欢乐天地。' },
  { id: 23, name: '海昌极地海洋公园', category: 'theme',   address: '成都市双流区海洋路',               price: 100, rating: 4.5, openTime: '09:00-18:00', image: 'public/images/scenic/chengduhaichangjidihaiyangleyuan.jpg', description: '成都海昌极地海洋公园是西南地区最大的海洋主题公园，可以近距离观看北极熊、企鹅、白鲸等极地动物，还有精彩的海洋动物表演。' },
  { id: 24, name: '成都融创文旅城',   category: 'theme',   address: '成都市都江堰市玉堂镇',             price: 100, rating: 4.6, openTime: '09:30-21:00', image: 'public/images/scenic/chengdurongchuangwenluguan.jpg', description: '成都融创文旅城是大型综合文旅项目，集冰雪乐园、水世界、陆乐园、秀场、商业小镇于一体。融创雪世界是全球最大的室内滑雪场之一。' }
];

/* ========== 3. 餐厅（10 家示例，配现有美食图） ========== */
const restaurants = [
  { id: 1,  name: '陈麻婆豆腐（总店）',   category: '川菜', address: '成都市青羊区西玉龙街197号',       price: 65,  rating: 4.7, openTime: '11:00-21:00', phone: '028-8666 8888', image: 'public/images/food/mapo.jpg',           description: '百年老字号，麻婆豆腐的创始店，麻辣鲜香，豆腐嫩滑，是川菜经典代表。' },
  { id: 2,  name: '龙抄手（春熙路总店）', category: '小吃', address: '成都市锦江区春熙路南段6-8号',    price: 30,  rating: 4.5, openTime: '09:00-21:30', phone: '028-8665 1234', image: 'public/images/food/longchaoshou.jpg',   description: '成都名小吃，皮薄馅嫩的抄手配红油蘸水，一口一个成都味道。' },
  { id: 3,  name: '钟水饺（人民公园店）', category: '小吃', address: '成都市青羊区祠堂街16号',         price: 25,  rating: 4.4, openTime: '09:00-20:30', phone: '028-8625 6666', image: 'public/images/food/zhongshuijiao.jpg',  description: '始于1893年的老牌水饺，皮韧馅香，红油蒜泥味一绝。' },
  { id: 4,  name: '夫妻肺片（总店）',     category: '川菜', address: '成都市锦江区总府路23号',         price: 55,  rating: 4.6, openTime: '10:00-21:00', phone: '028-8667 1111', image: 'public/images/food/fuqifeipian.jpg',    description: '川菜凉菜之王，牛杂卤制切片，淋上秘制红油，麻辣醇香。' },
  { id: 5,  name: '老成都担担面',         category: '面食', address: '成都市武侯区玉林西路2号',        price: 20,  rating: 4.3, openTime: '08:00-21:00', phone: '028-8515 2222', image: 'public/images/food/dandan.jpg',        description: '成都担担面经典，面条劲道，臊子香浓，麻辣鲜香不腻。' },
  { id: 6,  name: '蜀大侠火锅（总府路店）', category: '火锅', address: '成都市锦江区总府路8号',         price: 110, rating: 4.8, openTime: '11:00-24:00', phone: '028-8662 9999', image: 'public/images/food/hotpot.jpg',        description: '成都人气火锅，牛油锅底麻辣醇厚，菜品新鲜，排队也要吃。' },
  { id: 7,  name: '小龙坎老火锅',         category: '火锅', address: '成都市成华区建设路26号',        price: 120, rating: 4.7, openTime: '11:00-24:00', phone: '028-8433 7777', image: 'public/images/food/malahuoguo.jpg',    description: '地道川味火锅代表，大红锅底翻滚，麻辣鲜香，越煮越有味。' },
  { id: 8,  name: '回锅肉家常菜馆',       category: '家常菜', address: '成都市金牛区抚琴西路33号',     price: 45,  rating: 4.4, openTime: '10:30-21:00', phone: '028-8777 5555', image: 'public/images/food/huiguorou.jpg',     description: '川菜之魂回锅肉，肥而不腻、微辣鲜香，家常味十足。' },
  { id: 9,  name: '三大炮小吃铺',         category: '小吃', address: '成都市武侯区锦里古街内',         price: 18,  rating: 4.3, openTime: '10:00-21:00', phone: '028-8506 3333', image: 'public/images/food/sandapao.jpg',      description: '成都特色甜品小吃，糯米团裹黄豆面淋红糖，口感软糯香甜。' },
  { id: 10, name: '冒椒火辣串串香',       category: '串串', address: '成都市锦江区镋钯街45号',        price: 70,  rating: 4.6, openTime: '11:00-23:00', phone: '028-8678 4444', image: 'public/images/food/malachuanchuan.jpg', description: '成都冷锅串串人气王，串串新鲜入味，蘸碟香辣过瘾。' }
];

/* ========== 4. 公告 ========== */
const announcements = [
  { id: 1, title: '欢迎访问天府成都旅游网 v2', content: '网站全新升级，现已支持注册登录、景点与餐厅预约、社区发帖互动、实时人流查询等功能。祝您玩得开心！', top: true, status: 'published', createdAt: now(), updatedAt: now() },
  { id: 2, title: '国庆假期出游温馨提示', content: '假期出行请提前预约景点门票，错峰出游；景区人流较大，请注意保管随身物品。', top: false, status: 'published', createdAt: now(), updatedAt: now() }
];

/* ========== 5. 推荐位（首页与内容页顶部展示） ========== */
const recommendations = [
  { id: 1, title: '打卡大熊猫基地', subtitle: '近距离围观国宝卖萌，一定要早去', image: 'public/images/scenic/fanyujidi.jpg', link: 'scenic.html', target: { page: 'scenic', id: 5 }, sort: 1, enabled: true, createdAt: now() },
  { id: 2, title: '宽窄巷子慢生活', subtitle: '一盏盖碗茶，感受老成都的闲适', image: 'public/images/scenic/kuanzhaixiangzi jd.jpg', link: 'scenic.html', target: { page: 'scenic', id: 1 }, sort: 2, enabled: true, createdAt: now() },
  { id: 3, title: '火锅必吃清单', subtitle: '红油翻滚，麻辣鲜香，成都人的待客之道', image: 'public/images/food/hotpot.jpg', link: 'restaurant.html', target: { page: 'restaurant', id: 6 }, sort: 3, enabled: true, createdAt: now() }
];

/* ========== 6. 空数据表 ========== */
const empty = { reservations: [], favorites_likes: [], comments: [], posts: [] };

/* ========== 写入 ========== */
const tables = {
  users, scenic, restaurants, announcements, recommendations,
  reservations: empty.reservations,
  favorites_likes: empty.favorites_likes,
  comments: empty.comments,
  posts: empty.posts
};

Object.entries(tables).forEach(([name, data]) => {
  fs.writeFileSync(path.join(DATA_DIR, `${name}.json`), JSON.stringify(data, null, 2), 'utf-8');
});

console.log('✅ 初始化完成：');
console.log(`   - 管理员: admin / admin123`);
console.log(`   - 景点: ${scenic.length} 个`);
console.log(`   - 餐厅: ${restaurants.length} 家`);
console.log(`   - 公告: ${announcements.length} 条`);
console.log(`   - 推荐: ${recommendations.length} 条`);
console.log(`   - 预约/点赞收藏/评论/帖子: 已清空`);
