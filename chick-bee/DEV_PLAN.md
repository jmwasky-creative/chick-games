# 《小蜜蜂采蜜》开发计划 v1.0

## 0. 目标
在 chick-games 仓库新增 `chick-bee/`，交付一个纯前端、零依赖、离线可玩的 9 关儿童小游戏《小蜜蜂采蜜》，以 TDD 方式开发（先测试→红→实现→绿），通过独立验收。

## 1. 已冻结的规则
- 面向 5–6 岁幼儿：全图形、单指点击、离线、无外部依赖。
- 逻辑画布 960×540（横屏 16:9），CSS 等比缩放适配手机/平板/桌面。
- 单人一局：9 关、花园主题；一局总时长 12:00（9 关合计倒计时，跨关延续）。
- 生命 4 颗爱心：撞到飞行杂物 −1 颗；爱心 0 → 整局结束（结算）。
- 操作：单指点击任意位置 → 小蜜蜂飞向该点；点击花朵 → 自动飞过去并自动采蜜（进入采集半径自动收蜜，无需额外操作）。
- 过关：采满本关目标花蜜数 → 过关 → 进入下一关（爱心、剩余时间带入；花蜜清零）。
- 声音：飞行中有「呜呜」声，采集时有「采蜜声」；另有受击、过关提示音；优先 WebAudio 合成（可静音），无外部音频文件。
- 美术：`chick-bee/assets/img/` 共 109 张（画风 A 软萌手绘绘本风），清单见 `assets/MANIFEST_batch1.csv`、`MANIFEST_batch2.csv`。
- 关卡主题固定映射：1 meadow 草地、2 flowerbed 花坛、3 path 小径、4 fence 篱笆、5 thicket 树丛、6 pond 水池、7 cloud 云上、8 hive_out 蜂巢外、9 hive_in 蜂巢内；背景 `bg_garden_<theme>.jpg`。
- 每关目标花蜜（初稿，递增）：5 / 6 / 8 / 8 / 10 / 10 / 12 / 14 / 16。
- 结果/存档：每关完成给 1–3 星（基础 1 星；过关时剩余爱心 ≥3 加 1 星；剩余时间 ≥ 总时长 30% 加 1 星）；进度与星级存 localStorage 键 `chick_bee_save_v1`。

## 2. 架构与文件（建议；内部函数名可自定但需可测）
```
chick-bee/
  index.html            # 页面 + canvas 960×540 + 脚本引入
  style.css
  DEV_PLAN.md           # 本计划副本
  assets/img/           # 109 张（从 /Users/a1/.orca/bots/c/chick-bee/assets/img/ 拷入）
  assets/MANIFEST_batch1.csv  MANIFEST_batch2.csv
  js/core.js            # 纯逻辑（无 DOM）：Node 可 require，浏览器挂 window.ChickBeeCore
  js/levels.js          # 9 关数据/布局/目标
  js/render.js          # Canvas 渲染（背景/角色/花朵/障碍/特效）
  js/audio.js           # WebAudio 合成音效
  js/ui.js              # 首页/选关/暂停/结算/图鉴
  js/main.js            # 启动、输入、主循环
  test/levels.test.js   # node:test 单测
  test/core.test.js
```
- 纯静态、零第三方依赖、不用构建工具；`node --test chick-bee/test/` 直接跑。

## 3. TDD 测试矩阵（先写失败测试 → 实现 → 全绿）
### 3.1 关卡数据 (test/levels.test.js)
- 恰好 9 关；主题顺序 = meadow, flowerbed, path, fence, thicket, pond, cloud, hive_out, hive_in。
- 每关 target > 0、可采花朵数 ≥ target；每关配置了障碍物。
- 目标数 = 5/6/8/8/10/10/12/14/16。

### 3.2 核心逻辑 (test/core.test.js)
- createRun：hearts=4、timeLeft=720、levelIndex=0、honey=0、playing。
- 点击移动：tap(x,y) 后蜜蜂朝目标移动（随时间靠近）。
- 点花/采蜜：tap 花朵→目标为该花；蜜蜂进入采集半径 → 该花 collected、honey+1、事件 collect；同一朵花不能重复采。
- 过关：honey 达到 target → 事件 levelClear → levelIndex+1、honey 清零、hearts/timeLeft 保留；第 9 关清完 → runClear/胜利结算。
- 爱心：撞飞行杂物 → hearts−1、事件 hit；无敌窗口内不重复扣；hearts=0 → 整局结束（gameOver 结算），不进入下一关。
- 计时：update 按 dt 递减；timeLeft 归零 → 整局结束（timeup 结算）。
- 边界/上限：honey 不超过 target；蜜蜂位置限制在画布内。
- 星级公式、save/load（传入 mock storage）读写正确。

### 3.3 集成/验收（独立验收 worker）
- 浏览器实际可玩：首页卡片进入 → 开始 → 选关 → 游戏 → 暂停 → 过关/失败 → 结算；无 console 报错。
- 109 张素材齐全且被正确引用；无缺图。
- 根目录 `index.html` 新增第 7 张卡片「小蜜蜂采蜜」→ `./chick-bee/index.html`。
- `node --test chick-bee/test/` 全部通过。
- 12:00 倒计时、4 心、9 关、点击移动/采蜜、音效、特效均可工作。

## 4. 角色分工（多 agent）
- 小 buddy：总体设计、开发计划、协调、汇报。
- Worker 1（codebuddy，TDD 实现）：新建 worktree 实施完整 `chick-bee/` + 单测。
- Worker 2（独立验收，另一 agent）：只读复核 + 跑测试 + 浏览器冒烟，出 PASS/FAIL。
- 小 C：美术素材（已完成，A 画风 109 张）。
- 小 A：开发计划/验收清单复核（可选）。

## 5. 施工顺序
1. 克隆仓库 + 注册 Orca（已完成，repo id 401b821f-5b23-4e0c-a595-ebb544532657）。
2. worker-start `new-child`（worktree bee-game）→ Worker 1 TDD 实现。
3. Worker 1 完成后 → 独立验收 worker。
4. 有缺陷 → 发回 Worker 1 修 → 复验。
5. 通过后请主人看；未经主人同意不 push、不建 PR。

## 6. 真源路径
- 总体设计：item 28（小蜜蜂采蜜游戏总体设计）
- 素材源：/Users/a1/.orca/bots/c/chick-bee/assets/img/ + MANIFEST_batch1/2.csv
- 仓库：/Users/a1/orca/projects/chick-games（worker worktree 由 worker-start 创建）

---

## 7. v1.1 拍板点（独立验收复核裁决， implementation 已按此实现）

1. 天气/风/花瓣雨/窄道为可选视觉装饰，不作硬性验收；只验 9 关主题背景 + 目标花蜜 + 障碍数量/速度递增。
2. 存档 key `chick_bee_save_v1`，内容 `{unlocked: 1..9, stars: {"1":3,...}, album: [...], muted: bool}`。unlocked 为已解锁最高关（初始 1）；「开始游戏」「再玩一次」从第 1 关开新局；选关第 N 关从第 N 关开新局；暂停「重玩本关」从当前关开新局；刷新回首页不恢复局内进度；通关后 `unlocked = max(unlocked, 关号+1)`。
3. 星级过关瞬间判定：基础 1 星，hearts ≥ 3 加 1，timeLeft ≥ 216s 加 1，上限 3；每关保存最高星并在选关/结算显示。
4. 素材：109 个文件与两份 MANIFEST 逐一一致；实际引用的图片全部加载成功、无 404；不要求 109 张都出现在画面。
5. 图鉴展示 12 种花型（daisy/tulip/clover/sunflower × pink/yellow/purple）；采到该花型点亮并存档，未解锁置灰；可开可关不卡死。
6. 不新增调试入口；验收可在 DevTools 写 localStorage `unlocked=9` 逐关查看。
7. `file://` 双击可玩：传统 `<script>` 标签、无 ES module、无 fetch、无远程请求。
8. 同一 update 结算优先级：过关（honey ≥ target）> 爱心耗尽（gameOver）> 时间耗尽（timeup）。
9. 暂停冻结计时/障碍/蜜蜂/呜呜声，继续不跳时间；单帧 dt 钳制 ≤ 0.1s；页面隐藏自动暂停；Esc 暂停。
10. 点击用 pointerdown 单一事件；坐标按 canvas 缩放换算；点空白切换目标、点花目标为该花；蜜蜂限制在画布内。
11. 首次用户手势后启动 WebAudio；btn_sound_on/off 切换全部声音（含循环呜呜）并持久化 muted；WebAudio 合成、无外部音频文件。
12. 存档读写 try/catch；坏 JSON 或 localStorage 不可用回退默认，不白屏、无未捕获异常。
13. 数值参考：无敌 1.2s、采集半径 46px、速度 320px/s、dt 上限 0.1s；验收只验行为不卡具体数值。
14. core.js / levels.js 同时支持 Node require 与浏览器全局；测试不依赖 DOM；无 skip/todo/空断言。
15. 重开清空上一局状态（collected/障碍/计时器/动画），无双计时器或双循环加速。
