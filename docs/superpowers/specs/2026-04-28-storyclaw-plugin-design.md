# StoryClaw OpenCode Plugin 设计文档

## 概述

OpenCode 插件，将小说自动改编为短剧分镜文本产物：剧本、结构化场景数据、角色/场景/道具设定（含生图提示词）、分镜脚本（含视频生成提示词）。不生成图片，专注于文本输出。

插件使用 OpenCode 配置的模型套餐，不自建 LLM 调用层。

## 目标用户工作流

1. 在 OpenCode 中输入 `/story-solo` 或自然语言指令
2. 插件自动执行多阶段 pipeline，生成全部文本产物
3. 用户手动到即梦AI/可灵AI的 Web 页面：
   - 用角色 `.md` 中的提示词 → 生成角色参考图
   - 用场景 `.md` 中的提示词 → 生成场景底图
   - 用道具 `.md` 中的提示词 → 生成道具参考图
   - 将分镜提示词中的 `【characters001】` 等标记替换为对应参考图 → 生成视频片段

## 输出目录结构

```
workspace/
└── {小说名}/
    ├── 改编进度.json              # 跨集进度 + ID 计数器
    ├── 全局风格设定.json          # 视觉风格控制（跨集共享）
    ├── characters/                # 角色设定（跨集共享）
    │   ├── characters001-魏俊熙.md
    │   └── characters002-学姐.md
    ├── scenes/                    # 场景设定（跨集共享）
    │   ├── scenes001-报到处走廊.md
    │   └── scenes002-教室.md
    ├── props/                     # 道具设定（跨集共享）
    │   ├── prop001-石碑.md
    │   └── prop002-不明信件.md
    └── ep01/                      # 第1集
        ├── {小说名}_第1集.md      # 剧本
        ├── scene_data.json        # 结构化场景数据
        ├── episode_meta.json      # 本集元数据
        └── panels/                # 分镜脚本
            ├── panels_scene_01_beat01.md
            └── panels_scene_01_beat02.md
```

## 全局风格控制

每部小说有一个 `全局风格设定.json`（与 `改编进度.json` 同级），统一控制所有生成的提示词和分镜脚本的视觉风格。

### 风格文件 `全局风格设定.json`

```json
{
  "visual_style": "真人写实摄影",
  "color_tone": "自然色调",
  "lighting": "自然光",
  "atmosphere": "写实生活化",
  "character_art_style": "真人写实风格，像真实照片一样",
  "scene_art_style": "真人写实摄影风格",
  "prop_art_style": "高细节，真人写实风格",
  "target_platform": "可灵AI/即梦AI",
  "video_style": "真人实拍质感",
  "forbidden_words": ["卡通", "漫画", "简笔画", "动漫", "手绘", "插画"],
  "custom_prompt_prefix": "",
  "custom_prompt_suffix": "自然光影",
  "notes": ""
}
```

### 风格注入点

| 阶段 | 注入方式 |
|------|----------|
| Stage A 剧本创作 | `scan_novel` 读取风格文件，将风格上下文注入剧本生成 prompt |
| Stage C 角色生成 | `generate_character` 使用 `character_art_style` 构建提示词 |
| Stage C 场景生成 | `generate_scene` 使用 `scene_art_style` 构建提示词 |
| Stage C 道具生成 | `generate_prop` 使用 `prop_art_style` 构建提示词 |
| Stage D 分镜导演 | `direct_storyboard` 注入完整风格上下文，控制视频提示词风格 |

### 风格工具

- `init_novel_style`：初始化或更新全局风格设定。首次改编时自动创建默认配置，后续可随时修改。
- 修改风格后，新生成的资源使用新风格，已有资源不受影响。

## 核心文件格式

### 角色 `.md`

```markdown
# {角色名}

## 固定特征
{年龄、体型、发型、脸型、肤色等不可变外貌}

## 默认服装
{默认穿着描述}

## 参考图提示词
{custom_prompt_prefix}，{character_art_style}，{固定特征}，{默认服装}，
自然正面表情，白色纯净背景，包含正面全身、侧面全身、背面全身及正面脸部特写，
{custom_prompt_suffix}
```

提示词中的风格描述来自 `全局风格设定.json`，切换风格后新生成的角色自动使用新的 `character_art_style`。

### 场景 `.md`

```markdown
# {场景名}

## 空间描述
{左侧、右侧、中景/背景、前景的物理实体描述}

## 参考图提示词
{custom_prompt_prefix}，{scene_art_style}，{lighting}，无人物，
{场景名}的全景远景镜头，场景：{空间描述拼接}，画面清晰，高分辨率，无人物无水印，
{custom_prompt_suffix}
```

### 道具 `.md`

```markdown
# {道具名}

## 描述
{道具外观、材质、尺寸等}

## 参考图提示词
{custom_prompt_prefix}，{道具描述}，白色纯净背景，高细节，{prop_art_style}，
{custom_prompt_suffix}
```

### 分镜脚本 `panels_scene_XX_beatXX.md`

```markdown
# 场景一 · Beat 01 — {镜头标题}

## Panel 1（全景 · 4秒）

【characters001】穿白色T恤背单肩包的男生，面对镜头一手拖行李箱在
【scenes001】走廊缓步走向报到台，微微仰头望向石碑【prop001】，
表情从好奇转为疑惑。

**涉及：** characters001(魏俊熙)、scenes001(报到处走廊)、prop001(石碑)
**景别：** 全景
**时长：** 4秒

---

## Panel 2（近景 · 3秒）

【characters001】穿白色T恤的男生，近景，微微仰头望向石碑，
表情疑惑，目光缓缓扫过石碑上的文字。

**涉及：** characters001(魏俊熙)、scenes001(报到处走廊)
**景别：** 近景
**时长：** 3秒
```

### `改编进度.json`

```json
{
  "novel_name": "我的小说",
  "source_path": "D:/novels/我的小说",
  "adapted": [
    {
      "episode": 1,
      "title": "开端",
      "source_chapters": [1, 2],
      "status": "done",
      "scene_count": 5,
      "timestamp": "2026-04-28T10:00:00"
    }
  ],
  "next_chapter": 3,
  "global_summary": "第1集(第1章,第2章): 开端",
  "active_hooks": ["魏俊熙发现石碑上有不明文字"],
  "established_characters": [
    { "name": "魏俊熙", "id": "characters001", "file": "characters/characters001-魏俊熙.md" },
    { "name": "学姐", "id": "characters002", "file": "characters/characters002-学姐.md" }
  ],
  "established_scenes": [
    { "name": "报到处走廊", "id": "scenes001", "file": "scenes/scenes001-报到处走廊.md" }
  ],
  "established_props": [
    { "name": "石碑", "id": "prop001", "file": "props/prop001-石碑.md" }
  ],
  "next_id": {
    "characters": 3,
    "scenes": 2,
    "props": 2
  }
}
```

### `episode_meta.json`

```json
{
  "episode": 1,
  "title": "开端",
  "source_chapters": [1, 2],
  "characters": [
    { "name": "魏俊熙", "id": "characters001", "is_new": false, "setting_file": "characters/characters001-魏俊熙.md" },
    { "name": "学姐", "id": "characters002", "is_new": true, "setting_file": "characters/characters002-学姐.md" }
  ],
  "scenes": [
    { "name": "报到处走廊", "id": "scenes001", "is_new": true, "setting_file": "scenes/scenes001-报到处走廊.md" }
  ],
  "props": [
    { "name": "石碑", "id": "prop001", "is_new": true, "setting_file": "props/prop001-石碑.md" }
  ],
  "hooks": ["魏俊熙发现石碑上有不明文字"],
  "summary": "魏俊熙第一天报到...",
  "timestamp": "2026-04-28T10:00:00"
}
```

## Pipeline 阶段

保留原版多阶段架构，去掉图片生成相关阶段。

### Stage A：剧本创作

- **工具：** `scan_novel` + `save_script`
- **输入：** 小说章节文件 + 改编进度 + 全局风格设定
- **输出：** `epXX/{小说名}_第X集.md`
- **机制：**
  - 滑动窗口读取章节（80K 字符预算）
  - 最近 2 集的源章节作为回顾
  - 注入上一集 `episode_meta.json` 的 hooks + summary
  - 注入改编原则（忠于原著、每集有钩子、台词口语化等）
  - 读取 `全局风格设定.json`，将视觉风格、氛围等注入剧本生成 prompt

### Stage B：剧本解析

- **工具：** `parse_script`
- **输入：** Stage A 输出的剧本 `.md`
- **输出：** `epXX/scene_data.json`
- **机制：**
  - 扫描 `characters/`、`scenes/`、`props/` 已有文件
  - LLM 解析出结构化 JSON（scenes/beats/characters/emotions/actions）
  - 已有资源使用已有 ID，新资源标记为待创建

### Stage C：资源生成（角色/场景/道具提示词）

- **工具：** `generate_character`、`generate_scene`、`generate_prop`
- **输入：** `scene_data.json` + 改编进度中的已有资源列表 + 全局风格设定
- **输出：** `characters/*.md`、`scenes/*.md`、`props/*.md`
- **机制：**
  - 对比 `scene_data.json` 中的角色/场景/道具与 `改编进度.json` 中的已有资源
  - 已有 → 跳过（复用现有 `.md`）
  - 新增 → 分配下一个 ID，读取 `全局风格设定.json` 构建提示词，生成 `.md` 设定文件
  - 更新 `改编进度.json` 的 `next_id` 计数器

### Stage D：分镜导演

- **工具：** `direct_storyboard`
- **输入：** `scene_data.json` + 角色/场景/道具 `.md` 文件 + 全局风格设定
- **输出：** `epXX/panels/panels_scene_XX_beatXX.md`
- **机制：**
  - 逐 beat 设计分镜
  - 读取涉及的角色的 `.md` 获取固定特征和当前服装
  - 读取 `全局风格设定.json`，将完整风格上下文注入分镜生成
  - 在提示词中使用 `【characters001】` 等标记引用角色/场景/道具
  - 景别规则：建立镜头 beat → 首张全景/远景，其余近景/特写；非建立镜头 → 全部近景/特写
  - 时长规则：全景 4-6秒，近景 2-4秒，特写 1-2秒
  - 分镜数量：1/4/6 张
  - 读取上一集的 1-2 个 panels `.md` 作为风格参考，保持分镜叙事风格一致

### Stage E：元数据生成

- **工具：** `save_episode_meta`
- **输入：** 上述所有产物
- **输出：** `epXX/episode_meta.json`，更新 `改编进度.json`
- **机制：**
  - 汇总本集使用的角色/场景/道具（含 is_new 标记）
  - 提取 hooks
  - 更新 `改编进度.json` 的 global_summary、active_hooks、next_chapter

## 跨集连贯性机制

| 机制 | 作用 | 数据来源 |
|------|------|----------|
| 全局风格设定 | 统一所有产物视觉风格，跨集不跑偏 | `全局风格设定.json` |
| 滑动窗口回顾 | 最近 2 集源章节作为上下文 | `scan_novel` |
| 剧情摘要 | 累积全局剧情概要 | `改编进度.json` → `global_summary` |
| 悬念钩子 | 上集未解决悬念传递 | `改编进度.json` → `active_hooks` |
| 上一集 meta | 角色状态、使用的资源 | `episode_meta.json` |
| 资源 ID 注册表 | 跨集资源编号连续递增 | `改编进度.json` → `next_id` |
| 角色固定特征 | 分镜描述同一角色用词一致 | `characters/*.md` → 固定特征 |
| 分镜风格参考 | 延续上一集的镜头语言风格 | 上一集 `panels/*.md` |

## 插件架构

### 文件结构

```
opencode-storyclaw/
├── package.json
├── tsconfig.json
├── src/
│   ├── plugin.ts                  # Plugin 入口，注册 tools
│   ├── tools/
│   │   ├── scan-novel.ts          # scan_novel
│   │   ├── save-script.ts         # save_script
│   │   ├── parse-script.ts        # parse_script
│   │   ├── generate-character.ts  # generate_character
│   │   ├── generate-scene.ts      # generate_scene
│   │   ├── generate-prop.ts       # generate_prop
│   │   ├── direct-storyboard.ts   # direct_storyboard
│   │   ├── save-episode-meta.ts   # save_episode_meta
│   │   └── init-novel-style.ts    # init_novel_style（风格初始化）
│   ├── commands/
│   │   ├── story-solo.md          # /story-solo 全自动
│   │   ├── story-custom.md        # /story-custom 分步
│   │   └── story-status.md        # /story-status 进度查看
│   └── utils/
│       ├── paths.ts               # 路径管理
│       └── style.ts               # 全局风格读取 + 提示词上下文生成
```

### OpenCode 注册方式

1. **Custom Tools**（`.opencode/tools/` 或 npm plugin）：
   - `scan_novel` — 小说扫描
   - `save_script` — 剧本保存
   - `parse_script` — 剧本解析
   - `generate_character` — 角色设定生成
   - `generate_scene` — 场景设定生成
   - `generate_prop` — 道具设定生成
   - `direct_storyboard` — 分镜导演
   - `save_episode_meta` — 元数据保存
   - `init_novel_style` — 全局风格设定初始化/更新

2. **Commands**（`.opencode/commands/`）：
   - `/story-solo` — 全自动 A→B→C→D→E
   - `/story-custom` — 分步执行，每步确认
   - `/story-status` — 查看改编进度

3. **Plugin**（plugin 入口文件）：
   - 注册所有 tools
   - 监听事件（可选）

### 依赖

- `@opencode-ai/plugin` — OpenCode plugin API（tool helper、Zod schema）
- 无其他外部依赖

## 设计要点

- 使用 OpenCode 自身 LLM，不额外配置 API key
- 只输出文本提示词，不生成图片
- 全局风格控制（`全局风格设定.json`）统一管理视觉风格，所有生成阶段读取
- 角色/场景/道具为 .md 设定文件，提示词风格从全局设定动态构建（不硬编码）
- 分镜为 Markdown 格式（人可读，含视频提示词和资源标记）
- 文件名含编号（characters001/scenes001/prop001），便于手动匹配参考图
- 服装可随剧情变化，固定特征不变
- props/ 目录和道具提示词系统

## `scene_data.json` schema

```json
{
  "episode": "第1集",
  "characters": [
    { "name": "魏俊熙", "age_desc": "18岁少年，身材偏瘦，短发，单眼皮，肤色偏白", "clothing": "蓝色T恤、牛仔裤、双肩背包" }
  ],
  "locations": ["报到处走廊", "教室"],
  "props": [
    { "name": "石碑", "desc": "高约两米的灰色花岗岩石碑，表面刻有校名和建校年份" }
  ],
  "scenes": [
    {
      "id": "scene_01",
      "scene_type": "normal",
      "location": "报到处走廊",
      "scene_spatial": {
        "left_side": "...",
        "right_side": "...",
        "center_back": "...",
        "foreground": "..."
      },
      "beats": [
        {
          "num": 1,
          "title": "魏俊熙到达报到处",
          "characters": ["魏俊熙"],
          "emotion": ["好奇转疑惑"],
          "action": ["一手拖行李箱缓步走向报到台，微微仰头望向石碑"],
          "facing": ["front"],
          "position": ["走廊入口处"],
          "props": ["石碑"]
        }
      ]
    }
  ]
}
```

## 分镜导演提示词规则

### 景别使用

- 建立镜头 beat（首个 beat 或角色变化）→ 首张全景/远景
- 非建立镜头 beat → 全部近景/特写

### 分镜数量

- 1 张：纯过场、无台词
- 4 张：简单动作、少量台词
- 6 张：多台词、多角色交互

### 时长

- 全景/远景：4-6 秒
- 近景：2-4 秒
- 特写：1-2 秒

### 角色描述

- 从角色 `.md` 的固定特征取外貌描述
- 服装从 `scene_data.json` 当前 beat 取（可能与角色默认不同）
- 使用 `【charactersXXX】` 标记引用角色

### 场景描述

- 使用 `【scenesXXX】` 标记引用场景
- 场景空间描述从 `scene_data.json` 的 `scene_spatial` 取

### 道具描述

- 使用 `【propXXX】` 标记引用道具
- 道具在 `scene_data.json` beats 中标注

### 禁用词

- 内置禁用：侧面光、阴影中、光线偏冷、氛围偏暗、黑暗
- 用户可通过 `全局风格设定.json` 的 `forbidden_words` 添加自定义禁用词

## 实现约束

1. 所有工具使用 OpenCode `tool()` helper 定义，Zod schema
2. 不引入额外的 LLM 或生图相关依赖
3. 文件操作使用 Node.js `fs` 模块
4. 路径管理统一在 `paths.ts` 中
5. 中文文件名和目录名需正确处理（Windows 环境）
6. 编号计数器通过 `改编进度.json` 的 `next_id` 持久化
