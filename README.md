# OpenCode StoryClaw

OpenCode 插件：AI 驱动的小说转短剧分镜文本生成工具。输入网文章节，自动输出剧本、角色/场景/道具设定（含生图提示词）、分镜脚本（含视频生成提示词）。

## 工作流

插件生成全部文本产物，你手动到即梦AI/可灵AI的 Web 页面执行生图和生视频：

1. 用角色 `.md` 中的提示词 → 生成角色参考图
2. 用场景 `.md` 中的提示词 → 生成场景底图
3. 用道具 `.md` 中的提示词 → 生成道具参考图
4. 将分镜提示词中的 `【characters001】` 等标记替换为对应参考图 → 生成视频片段

## Pipeline 阶段

| 阶段 | 说明 | 工具 |
|------|------|------|
| A 剧本创作 | 扫描小说章节，生成短剧剧本 | `scan_novel` → `save_script` |
| B 剧本解析 | 剧本解析为结构化 JSON | `parse_script` |
| C 资源设定 | 生成角色/场景/道具设定 + 提示词 | `generate_character` / `generate_scene` / `generate_prop` |
| D 分镜导演 | 逐 beat 生成分镜脚本（含视频提示词） | `direct_storyboard` |
| E 元数据保存 | 汇总本集数据，更新跨集进度 | `save_episode_meta` |

## 输出目录结构

```
workspace/
└── {小说名}/
    ├── 改编进度.json              # 跨集进度 + 资源 ID 计数器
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

## 核心文件格式

### 角色 `characters001-魏俊熙.md`

```markdown
# 魏俊熙

## 固定特征
18岁少年，身材偏瘦，短发，单眼皮，肤色偏白

## 默认服装
蓝色T恤、牛仔裤、双肩背包

## 参考图提示词
真人写实风格，18岁少年，身材偏瘦，短发，单眼皮，肤色偏白，
蓝色T恤、牛仔裤、双肩背包，自然正面表情，白色纯净背景，
包含正面全身、侧面全身、背面全身及正面脸部特写，自然光影
```

### 分镜脚本 `panels_scene_01_beat01.md`

```markdown
## Panel 1（全景 · 4秒）

【characters001】穿白色T恤背单肩包的男生，面对镜头一手拖行李箱在
【scenes001】走廊缓步走向报到台，微微仰头望向石碑【prop001】，
表情从好奇转为疑惑。

**涉及：** characters001(魏俊熙)、scenes001(报到处走廊)、prop001(石碑)
**景别：** 全景
**时长：** 4秒

---

## Panel 2（近景 · 3秒）

穿白色T恤的男生，近景，微微仰头望向石碑，表情疑惑，
目光缓缓扫过石碑上的文字。

**涉及：** characters001(魏俊熙)、scenes001(报到处走廊)
**景别：** 近景
**时长：** 3秒
```

提示词中的标记与设定文件一一对应：
- `【characters001】` → `characters/characters001-魏俊熙.md` 的参考图
- `【scenes001】` → `scenes/scenes001-报到处走廊.md` 的参考图
- `【prop001】` → `props/prop001-石碑.md` 的参考图

手动操作时，将标记替换为对应参考图即可在可灵/即梦生成视频。

## 跨集连贯性

| 机制 | 作用 |
|------|------|
| 滑动窗口回顾 | 最近 2 集源章节作为上下文 |
| 剧情摘要 | 累积全局剧情概要 |
| 悬念钩子 | 上集未解决悬念传递到下集 |
| 上一集 meta | 角色状态、资源使用记录 |
| 资源 ID 注册表 | 跨集编号连续递增（characters001→002→...） |
| 角色固定特征 | 分镜描述同一角色时用词一致（从角色 .md 取） |
| 分镜风格参考 | 延续上一集的镜头语言风格 |
| 角色复用 | 已有角色/场景/道具自动跳过，不重复创建 |

## 安装

### 方式一：本地插件

将项目文件放入 OpenCode 插件目录：

```bash
# 项目级
cp -r src/plugin.ts src/tools src/utils .opencode/plugins/storyclaw/

# 全局
cp -r src/plugin.ts src/tools src/utils ~/.config/opencode/plugins/storyclaw/
```

将命令文件放入 commands 目录：

```bash
cp src/commands/*.md .opencode/commands/
```

### 方式二：npm 包

在 `opencode.json` 中配置：

```json
{
  "plugin": ["opencode-storyclaw"]
}
```

## 使用

### 准备小说文件

在任意目录下创建小说文件夹，按章节拆分为 `.txt` 文件：

```
我的小说/
├── 第1章 开端.txt
├── 第2章 迷雾.txt
├── 第3章 真相.txt
└── ...
```

文件名格式：`第{N}章 {标题}.txt`

### 运行

在 OpenCode 中：

```
/story-solo 我的小说         # 全自动：剧本→解析→设定→分镜
/story-custom 我的小说 A     # 分步执行指定阶段
/story-status 我的小说       # 查看改编进度
```

也可以直接用自然语言：

```
帮我把《我的小说》改编成短剧分镜
```

LLM 会自动调用对应的工具完成流水线。

## 工具列表

| 工具名 | 说明 |
|--------|------|
| `scan_novel` | 扫描小说文件夹，返回章节文本和改编进度 |
| `save_script` | 保存剧本 .md 并更新改编进度 |
| `parse_script` | 读取剧本，指导 LLM 解析为 scene_data.json |
| `generate_character` | 生成角色设定 .md（含参考图提示词） |
| `generate_scene` | 生成场景设定 .md（含参考图提示词） |
| `generate_prop` | 生成道具设定 .md（含参考图提示词） |
| `direct_storyboard` | 生成分镜脚本 .md（含视频提示词和资源标记） |
| `save_episode_meta` | 保存本集元数据并更新改编进度 |

## 技术栈

- **Runtime** — Node.js + TypeScript
- **Plugin API** — `@opencode-ai/plugin`（tool helper + Zod schema）
- **无外部 LLM 依赖** — 使用 OpenCode 配置的模型套餐

## 环境要求

- Node.js >= 18
- OpenCode
- LLM 模型（通过 OpenCode 配置）

## License

MIT
