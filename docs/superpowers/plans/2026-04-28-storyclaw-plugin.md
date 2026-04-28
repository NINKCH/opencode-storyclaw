# StoryClaw OpenCode Plugin Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an OpenCode plugin that transforms web novels into short drama storyboard text outputs (scripts, character/scene/prop settings with prompts, storyboard panels with video prompts) — no image generation.

**Architecture:** OpenCode Plugin using `tool()` helper from `@opencode-ai/plugin`. Multi-stage pipeline (A-E) registered as custom tools. Slash commands for quick access. All LLM calls delegated to OpenCode's configured model. File-based state in `workspace/{novel}/` with ID-tracked resources.

**Tech Stack:** TypeScript, `@opencode-ai/plugin` (tool helper + Zod), Node.js `fs` module

**Spec:** `docs/superpowers/specs/2026-04-28-storyclaw-plugin-design.md`

---

## File Structure

```
opencode-storyclaw/
├── package.json
├── tsconfig.json
├── src/
│   ├── plugin.ts                     # Plugin entry, registers all tools
│   ├── tools/
│   │   ├── scan-novel.ts             # Tool: scan novel chapters + progress
│   │   ├── save-script.ts            # Tool: save script .md + update progress
│   │   ├── parse-script.ts           # Tool: parse script → scene_data.json
│   │   ├── generate-character.ts     # Tool: generate character .md setting
│   │   ├── generate-scene.ts         # Tool: generate scene .md setting
│   │   ├── generate-prop.ts          # Tool: generate prop .md setting
│   │   ├── direct-storyboard.ts      # Tool: generate storyboard panels .md
│   │   └── save-episode-meta.ts      # Tool: save episode_meta.json + update progress
│   └── utils/
│       └── paths.ts                  # All path constants and helpers
```

---

### Task 1: Project Scaffold

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`

- [ ] **Step 1: Create package.json**

```json
{
  "name": "opencode-storyclaw",
  "version": "1.0.0",
  "description": "OpenCode plugin: novel to storyboard text generation pipeline",
  "type": "module",
  "main": "src/plugin.ts",
  "scripts": {
    "build": "tsc",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "@opencode-ai/plugin": "latest"
  },
  "devDependencies": {
    "typescript": "^5.7.0"
  }
}
```

- [ ] **Step 2: Create tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ES2022",
    "moduleResolution": "bundler",
    "esModuleInterop": true,
    "strict": true,
    "skipLibCheck": true,
    "outDir": "dist",
    "rootDir": "src",
    "declaration": true,
    "sourceMap": true
  },
  "include": ["src/**/*.ts"]
}
```

- [ ] **Step 3: Install dependencies**

Run: `cd D:\Develop\OpenCode\小说剧本插件启动\opencode-storyclaw && npm install`

- [ ] **Step 4: Commit**

```bash
git init
git add package.json tsconfig.json package-lock.json
git commit -m "chore: scaffold project with dependencies"
```

---

### Task 2: Path Utilities

**Files:**
- Create: `src/utils/paths.ts`

This is the single source of truth for all file paths. Every tool imports from here.

- [ ] **Step 1: Create paths.ts**

```typescript
import path from "node:path";
import os from "node:os";

export const WORK_DIR = process.cwd();

export const PATHS = {
  workspace: path.join(WORK_DIR, "workspace"),
};

export const novelPaths = {
  workspaceDir: (novelName: string) =>
    path.join(PATHS.workspace, novelName),

  episodeDir: (novelName: string, episodeNum: number) =>
    path.join(PATHS.workspace, novelName, `ep${String(episodeNum).padStart(2, "0")}`),

  progress: (novelName: string) =>
    path.join(PATHS.workspace, novelName, "改编进度.json"),

  script: (novelName: string, episodeNum: number) =>
    path.join(
      PATHS.workspace,
      novelName,
      `ep${String(episodeNum).padStart(2, "0")}`,
      `${novelName}_第${episodeNum}集.md`,
    ),

  sceneData: (novelName: string, episodeNum: number) =>
    path.join(
      PATHS.workspace,
      novelName,
      `ep${String(episodeNum).padStart(2, "0")}`,
      "scene_data.json",
    ),

  episodeMeta: (novelName: string, episodeNum: number) =>
    path.join(
      PATHS.workspace,
      novelName,
      `ep${String(episodeNum).padStart(2, "0")}`,
      "episode_meta.json",
    ),

  charactersDir: (novelName: string) =>
    path.join(PATHS.workspace, novelName, "characters"),

  scenesDir: (novelName: string) =>
    path.join(PATHS.workspace, novelName, "scenes"),

  propsDir: (novelName: string) =>
    path.join(PATHS.workspace, novelName, "props"),

  characterFile: (novelName: string, id: string, name: string) =>
    path.join(PATHS.workspace, novelName, "characters", `${id}-${name}.md`),

  sceneFile: (novelName: string, id: string, name: string) =>
    path.join(PATHS.workspace, novelName, "scenes", `${id}-${name}.md`),

  propFile: (novelName: string, id: string, name: string) =>
    path.join(PATHS.workspace, novelName, "props", `${id}-${name}.md`),

  panelsDir: (novelName: string, episodeNum: number) =>
    path.join(
      PATHS.workspace,
      novelName,
      `ep${String(episodeNum).padStart(2, "0")}`,
      "panels",
    ),

  panelFile: (novelName: string, episodeNum: number, sceneId: string, beatNum: number) =>
    path.join(
      PATHS.workspace,
      novelName,
      `ep${String(episodeNum).padStart(2, "0")}`,
      "panels",
      `panels_${sceneId}_beat${String(beatNum).padStart(2, "0")}.md`,
    ),
};
```

- [ ] **Step 2: Commit**

```bash
git add src/utils/paths.ts
git commit -m "feat: add path utilities"
```

---

### Task 3: Tool — scan_novel

**Files:**
- Create: `src/tools/scan-novel.ts`

Scans novel folder for chapter files, reads progress, returns chapter text + adaptation principles + output format to LLM. The LLM then generates the script and calls `save_script`.

- [ ] **Step 1: Create scan-novel.ts**

Key behaviors from original `scan-novel.ts`:
- Find novel folder from `改编进度.json` `source_path` or fallback search in WORK_DIR
- Read chapter files matching `第{N}章 {标题}.txt`
- Sliding window: 80K char budget, last 2 episodes' chapters as review
- Inject adaptation principles + output format spec
- Return all context for LLM to generate script

```typescript
import fs from "node:fs/promises";
import path from "node:path";
import { tool } from "@opencode-ai/plugin";
import { novelPaths, PATHS } from "../utils/paths.js";

const ADAPTATION_PRINCIPLES = `## 改编原则

1. **忠于原著**：原著的核心冲突、高潮、关键反转、重要对话必须保留，不得为了压缩篇幅而删除。
2. **场景连贯**：场景之间必须有因果衔接，角色的空间转移需要通过台词、画外音或简短过渡画面交代。禁止无铺垫的场景跳转。
3. **每集必须有钩子**：结尾必须留悬念——未解之谜、新角色登场、反转、倒计时临近——逼迫观众看下一集。
4. **内心→视觉**：小说的心理活动转化为表情特写、动作细节、简短画外音（不超过20字）。
5. **强化微表情**：给关键角色加视觉细节（目光闪烁、搓手指、光线变化等），增强画面张力。
6. **台词口语化**：小说的书面语改为口语化的短句，每句台词不超过20字。
7. **每集 3~8 个场景**：节奏不能太快也不能太拖。
8. **文字信息处理**：场景中的短文字（几个字的标语、石碑等）可以在画面中描述；长文字（校规条目、手机屏幕上的段落等）必须通过角色朗读、对话或画外音传递，不要写成画面特写。`;

const OUTPUT_FORMAT_SPEC = `## 输出格式要求

必须严格按照以下 Markdown 格式输出：

\`\`\`
# {小说名} · 第X集：{集标题}

> **类型**：{类型}
> **时长**：约2-3分钟
> **核心悬念**：{本集要抛出/延续的钩子}
> **改编范围**：原著第X章 ~ 第Y章

---

## 场景一：{场景名} · {地点/氛围简述}

**【画面】** 视觉描述（镜头运动、光线、环境细节）

**角色名（情绪）：** 台词（不超过20字）

**【音效】** 音效描述

**角色名（画外音，情绪）：** 内心独白（简短）

**【特写·目标】** 特写镜头描述

**【黑屏】** / **【白字浮现】** 等特殊画面

---

## 改编说明

| 改编手法 | 具体操作 | 目的 |
|---------|---------|------|
| 手法名 | 做了什么 | 为什么这么做 |
\`\`\`

## 关键格式约束
- \`## 场景X：\` 用来标记场景边界
- \`**【画面】**\` 标记视觉描述
- \`**角色名（情绪）：**\` 标记对话
- \`**【特写·XXX】**\` 标记镜头提示
- 这些标记是下游智能体（剧本解析器）的解析锚点，不可更改格式`;

interface Chapter {
  chapter_num: number;
  title: string;
  file: string;
  text: string;
  char_count: number;
}

async function findNovelFolder(novelName: string): Promise<string> {
  try {
    const progressContent = await fs.readFile(novelPaths.progress(novelName), "utf-8");
    const progress = JSON.parse(progressContent);
    if (progress.source_path) {
      const stat = await fs.stat(progress.source_path);
      if (stat.isDirectory()) return progress.source_path;
    }
  } catch { /* */ }

  const exact = path.join(PATHS.workspace, "..", novelName);
  try {
    const stat = await fs.stat(exact);
    if (stat.isDirectory()) return exact;
  } catch { /* */ }

  throw new Error(`找不到小说文件夹：${novelName}`);
}

async function scanChapters(folder: string): Promise<Chapter[]> {
  const entries = await fs.readdir(folder);
  const chapterRegex = /^第(\d+)章\s*(.*?)\.txt$/;
  const chapters: Chapter[] = [];
  for (const filename of entries) {
    const m = chapterRegex.exec(filename);
    if (!m) continue;
    const filePath = path.join(folder, filename);
    const text = await fs.readFile(filePath, "utf-8");
    chapters.push({
      chapter_num: parseInt(m[1], 10),
      title: m[2].trim(),
      file: filename,
      text,
      char_count: text.length,
    });
  }
  chapters.sort((a, b) => a.chapter_num - b.chapter_num);
  return chapters;
}

interface Progress {
  novel_name: string;
  source_path?: string;
  adapted: Array<{
    episode: number;
    title: string;
    source_chapters: number[];
    output_file: string;
    status: string;
    scene_count: number;
    timestamp: string;
  }>;
  next_chapter: number;
  global_summary: string;
  established_characters: Array<{ name: string; id: string }>;
  established_scenes: Array<{ name: string; id: string }>;
  established_props: Array<{ name: string; id: string }>;
  active_hooks: string[];
  next_id: { characters: number; scenes: number; props: number };
}

async function loadProgress(novelName: string): Promise<Progress | null> {
  try {
    const content = await fs.readFile(novelPaths.progress(novelName), "utf-8");
    return JSON.parse(content);
  } catch {
    return null;
  }
}

export const scanNovelTool = tool({
  description:
    "扫描小说文件夹，读取所有章节文件和改编进度。返回章节列表（编号、标题、全文）和进度状态，" +
    "LLM 根据返回数据从专业编剧角度决定改编范围，自行生成剧本，然后调用 save_script 保存。",
  args: {
    novel_name: tool.schema.string().describe("小说名称（对应 workspace 下的文件夹名）"),
    novel_source_path: tool.schema.string().optional().describe("小说源文件夹绝对路径（新建小说时必填）"),
    reset: tool.schema.boolean().optional().describe("是否清除进度从头开始"),
  },
  async execute(params) {
    const novelName = params.novel_name;
    const reset = params.reset ?? false;

    try {
      let folder: string;
      let progress = reset ? null : await loadProgress(novelName);

      if (progress?.source_path) {
        folder = progress.source_path;
      } else if (params.novel_source_path) {
        folder = params.novel_source_path;
      } else {
        folder = await findNovelFolder(novelName);
      }

      const chapters = await scanChapters(folder);
      if (chapters.length === 0) {
        return `在 ${folder} 中未找到章节文件（第*章*.txt）`;
      }

      const episodeNum = (progress?.adapted?.length ?? 0) + 1;

      let progressSection: string;
      if (progress && progress.adapted?.length > 0) {
        progressSection = [
          `已改编 ${progress.adapted.length} 集`,
          `下一章: 第${progress.next_chapter}章`,
          `剧情摘要: ${progress.global_summary || "无"}`,
          `已出场角色: ${(progress.established_characters ?? []).map(c => `${c.name}(${c.id})`).join("、") || "无"}`,
          `已有场景: ${(progress.established_scenes ?? []).map(s => `${s.name}(${s.id})`).join("、") || "无"}`,
          `已有道具: ${(progress.established_props ?? []).map(p => `${p.name}(${p.id})`).join("、") || "无"}`,
          `未解决悬念: ${(progress.active_hooks || []).join(" | ") || "无"}`,
          ``,
          `请确保本集延续或回应至少一个已有悬念，并在结尾制造新悬念。`,
          `对于已出场角色，使用已有 ID（如 characters001），不要重新创建。`,
        ].join("\n");
      } else {
        if (!progress) {
          await fs.mkdir(novelPaths.workspaceDir(novelName), { recursive: true });
          const initProgress = {
            novel_name: novelName,
            source_path: folder,
            adapted: [],
            next_chapter: 1,
            global_summary: "",
            established_characters: [],
            established_scenes: [],
            established_props: [],
            active_hooks: [],
            next_id: { characters: 1, scenes: 1, props: 1 },
          };
          await fs.writeFile(
            novelPaths.progress(novelName),
            JSON.stringify(initProgress, null, 4),
            "utf-8",
          );
          progress = initProgress;
        }
        progressSection = "首次改编，暂无进度。从第1章开始。";
      }

      const MAX_CHARS = 80000;
      const totalChars = chapters.reduce((sum, c) => sum + c.char_count, 0);

      let reviewChapterNums: Set<number> = new Set();
      let nextChapter = 1;
      let windowNote = "";

      if (progress && progress.adapted?.length > 0) {
        nextChapter = progress.next_chapter;
        const lastTwo = progress.adapted.slice(-2);
        for (const ep of lastTwo) {
          for (const ch of (ep.source_chapters ?? [])) {
            reviewChapterNums.add(ch);
          }
        }
      }

      let chapterList: string[];

      if (totalChars <= MAX_CHARS) {
        chapterList = chapters.map(
          (c) => `=== 第${c.chapter_num}章 ${c.title} (${c.char_count}字) ===\n\n${c.text}`,
        );
      } else {
        const reviewParts: string[] = [];
        const mainParts: string[] = [];
        let usedChars = 0;

        if (reviewChapterNums.size > 0) {
          const reviewChapters = chapters.filter((c) => reviewChapterNums.has(c.chapter_num));
          for (const c of reviewChapters) {
            if (usedChars + c.char_count > MAX_CHARS) break;
            reviewParts.push(
              `=== 第${c.chapter_num}章 ${c.title} (${c.char_count}字)【回顾】 ===\n\n${c.text}`,
            );
            usedChars += c.char_count;
          }
        }

        const mainChapters = chapters.filter((c) => c.chapter_num >= nextChapter);
        let lastLoadedChapter = 0;
        for (const c of mainChapters) {
          if (usedChars + c.char_count > MAX_CHARS) break;
          mainParts.push(
            `=== 第${c.chapter_num}章 ${c.title} (${c.char_count}字) ===\n\n${c.text}`,
          );
          usedChars += c.char_count;
          lastLoadedChapter = c.chapter_num;
        }

        const totalMainChapters = mainChapters.length;
        if (mainParts.length < totalMainChapters) {
          windowNote = `\n注意：小说共 ${chapters.length} 章（${totalChars}字），因篇幅限制只加载了第${nextChapter}~${lastLoadedChapter}章。\n`;
        }

        chapterList = [];
        if (reviewParts.length > 0) {
          const lastTwo = progress!.adapted.slice(-2);
          const epNums = lastTwo.map((ep) => `第${ep.episode}集`).join("、");
          chapterList.push(
            `== 回顾章节（最近 2 集（${epNums}）已改编，仅供参考剧情衔接，不要重复改编） ==`,
            ...reviewParts,
            ``,
          );
        }
        chapterList.push(`== 待改编章节 ==`, ...mainParts);
      }

      const result = [
        `小说《${novelName}》扫描完成。`,
        `文件夹: ${folder}`,
        `共 ${chapters.length} 个章节。`,
        windowNote,
        `== 改编进度 ==`,
        progressSection,
        ``,
        `== 章节列表 ==`,
        ...chapterList,
        ``,
        ADAPTATION_PRINCIPLES,
        ``,
        OUTPUT_FORMAT_SPEC,
        ``,
        `== 你的任务 ==`,
        `当前应生成第${episodeNum}集。`,
        ``,
        `1. 根据章节内容，从专业编剧角度决定哪些章节合并为一集。`,
        `2. 按照上述格式生成短剧剧本`,
        `3. 生成完毕后调用 save_script 工具保存，参数：`,
        `   - novel_name: "${novelName}"`,
        `   - episode_num: ${episodeNum}`,
        `   - source_chapters: 你选择的章节号数组（如 [1] 或 [1, 2]）`,
        `   - script_content: 完整的剧本 Markdown 文本`,
      ].join("\n");

      return result;
    } catch (err) {
      return `小说扫描失败: ${err}`;
    }
  },
});
```

- [ ] **Step 2: Commit**

```bash
git add src/tools/scan-novel.ts
git commit -m "feat: add scan_novel tool"
```

---

### Task 4: Tool — save_script

**Files:**
- Create: `src/tools/save-script.ts`

Saves script `.md` file, extracts metadata, updates `改编进度.json`.

- [ ] **Step 1: Create save-script.ts**

Key behaviors from original:
- Ensure ep directory exists
- Write `.md` file
- Extract title, scene count, hooks from script text
- Update progress file (adapted array, next_chapter, global_summary, active_hooks)

```typescript
import fs from "node:fs/promises";
import { tool } from "@opencode-ai/plugin";
import { novelPaths } from "../utils/paths.js";

interface EpisodeMeta {
  title: string;
  sceneCount: number;
  hooks: string[];
}

function extractEpisodeMetadata(scriptText: string, fallbackTitle: string): EpisodeMeta {
  const titleMatch = scriptText.match(/#\s*.+?·\s*第\d+集[：:]\s*(.+)/);
  const title = titleMatch ? titleMatch[1].trim() : fallbackTitle;

  const hooks: string[] = [];
  const hookMatch = scriptText.match(/\*\*核心悬念\*\*[：:]\s*(.+)/);
  if (hookMatch) hooks.push(hookMatch[1].trim());

  const scenes = scriptText.match(/##\s*场景[一二三四五六七八九十\d]+/g);
  const sceneCount = scenes ? scenes.length : 0;

  return { title, sceneCount, hooks };
}

interface Progress {
  novel_name: string;
  source_path?: string;
  adapted: Array<{
    episode: number;
    title: string;
    source_chapters: number[];
    output_file: string;
    status: string;
    scene_count: number;
    timestamp: string;
  }>;
  next_chapter: number;
  global_summary: string;
  established_characters: Array<{ name: string; id: string }>;
  established_scenes: Array<{ name: string; id: string }>;
  established_props: Array<{ name: string; id: string }>;
  active_hooks: string[];
  next_id: { characters: number; scenes: number; props: number };
}

async function loadOrInitProgress(novelName: string): Promise<Progress> {
  const progressPath = novelPaths.progress(novelName);
  try {
    const content = await fs.readFile(progressPath, "utf-8");
    return JSON.parse(content);
  } catch {
    return {
      novel_name: novelName,
      adapted: [],
      next_chapter: 1,
      global_summary: "",
      established_characters: [],
      established_scenes: [],
      established_props: [],
      active_hooks: [],
      next_id: { characters: 1, scenes: 1, props: 1 },
    };
  }
}

export const saveScriptTool = tool({
  description:
    "保存生成的短剧剧本 .md 文件并更新改编进度。自动提取标题、场景数、悬念等元数据。",
  args: {
    novel_name: tool.schema.string().describe("小说名称"),
    episode_num: tool.schema.number().describe("集数编号"),
    source_chapters: tool.schema.string().describe("改编的章节号列表，JSON 数组格式如 [1, 2, 3]"),
    script_content: tool.schema.string().describe("完整的剧本 Markdown 文本"),
    summary: tool.schema.string().optional().describe("本集剧情摘要（可选）"),
    hooks: tool.schema.string().optional().describe("本集末尾悬念列表，JSON 数组格式（可选）"),
  },
  async execute(params) {
    const novelName = params.novel_name;
    const episodeNum = params.episode_num;
    const scriptContent = params.script_content;

    let chapters: number[];
    try {
      chapters = JSON.parse(params.source_chapters);
    } catch {
      return `source_chapters 格式错误，需要 JSON 数组如 [1, 2]`;
    }

    try {
      const epDir = novelPaths.episodeDir(novelName, episodeNum);
      await fs.mkdir(epDir, { recursive: true });

      const outputPath = novelPaths.script(novelName, episodeNum);
      await fs.writeFile(outputPath, scriptContent, "utf-8");

      const meta = extractEpisodeMetadata(scriptContent, `第${episodeNum}集`);

      await fs.mkdir(novelPaths.workspaceDir(novelName), { recursive: true });
      const progress = await loadOrInitProgress(novelName);

      progress.adapted.push({
        episode: episodeNum,
        title: meta.title,
        source_chapters: chapters,
        output_file: outputPath,
        status: "script_done",
        scene_count: meta.sceneCount,
        timestamp: new Date().toISOString().replace(/\.\d+Z$/, ""),
      });

      progress.next_chapter = chapters[chapters.length - 1] + 1;

      const newPart = params.summary
        ? params.summary
        : `第${episodeNum}集(${chapters.map((n) => `第${n}章`).join(",")}): ${meta.title}`;
      progress.global_summary = progress.global_summary
        ? `${progress.global_summary}; ${newPart}`
        : newPart;

      if (params.hooks) {
        try {
          progress.active_hooks = JSON.parse(params.hooks);
        } catch {
          progress.active_hooks = meta.hooks;
        }
      } else {
        progress.active_hooks = meta.hooks;
      }

      await fs.writeFile(
        novelPaths.progress(novelName),
        JSON.stringify(progress, null, 4),
        "utf-8",
      );

      return [
        `剧本已保存: ${outputPath}`,
        `集数: 第${episodeNum}集《${meta.title}》`,
        `改编范围: ${chapters.map((n) => `第${n}章`).join(", ")}`,
        `场景数: ${meta.sceneCount}`,
        `悬念钩子: ${meta.hooks.join("; ") || "无"}`,
        `进度已更新: 下次从第${progress.next_chapter}章开始`,
      ].join("\n");
    } catch (err) {
      return `剧本保存失败: ${err}`;
    }
  },
});
```

- [ ] **Step 2: Commit**

```bash
git add src/tools/save-script.ts
git commit -m "feat: add save_script tool"
```

---

### Task 5: Tool — parse_script

**Files:**
- Create: `src/tools/parse-script.ts`

Reads script `.md`, scans existing character/scene/prop files, returns context + JSON schema for LLM to produce `scene_data.json`.

- [ ] **Step 1: Create parse-script.ts**

```typescript
import fs from "node:fs/promises";
import path from "node:path";
import { tool } from "@opencode-ai/plugin";
import { novelPaths } from "../utils/paths.js";

const PARSE_SCRIPT_SCHEMA = `
输出格式（必须严格遵守，保存为 scene_data.json）：
{
  "episode": "集数或标题（如 '第1集'）",
  "characters": [
    { "name": "角色名", "age_desc": "年龄外貌描述（如 '25岁女性，清秀面容'）", "clothing": "服装描述（越详细越好）" }
  ],
  "locations": ["场景名1", "场景名2"],
  "props": [
    { "name": "道具名", "desc": "道具外观描述（材质、颜色、尺寸等）" }
  ],
  "scenes": [
    {
      "id": "scene_01",
      "scene_type": "normal",
      "location": "场景名（必须与 locations 中的名称一致）",
      "scene_spatial": {
        "left_side": "左侧空间描述（只描述物理实体）",
        "right_side": "右侧空间描述",
        "center_back": "中景/背景描述",
        "foreground": "前景描述"
      },
      "beats": [
        {
          "num": 1,
          "title": "镜头标题",
          "characters": ["角色A", "角色B"],
          "emotion": ["角色A情绪", "角色B情绪"],
          "action": ["姿势+肢体动作", "角色B同上"],
          "facing": ["right", "left"],
          "position": ["窗边第二排课桌旁", "教室门口过道"],
          "props": ["道具A"]
        }
      ]
    }
  ]
}

facing 取值：right | left | front | back
position：描述角色相对场景中具体物体/区域的位置
props：该 beat 中出现的重要/特殊道具名称列表

scene_type 取值：
- "effects"：纯黑屏、文字叠层、CG 特效等，无物理空间
- "environment"：有物理空间但无角色
- "normal"：有角色

严禁：所有字符串字段内不得出现英文双引号 "，如需引用请用「」`;

export const parseScriptTool = tool({
  description:
    "读取短剧剧本 .md 文件内容，提取场景结构供后续解析。" +
    "LLM 应根据返回的剧本文本，自行解析出结构化的 scene_data JSON，" +
    "然后用内置 write 工具保存。",
  args: {
    script_file: tool.schema.string().describe(".md 剧本文件路径"),
  },
  async execute(params) {
    const filePath = params.script_file;
    const sceneDataPath = path.join(path.dirname(filePath), "scene_data.json");
    const novelDir = path.dirname(path.dirname(filePath));

    const charsDir = path.join(novelDir, "characters");
    const scenesDir = path.join(novelDir, "scenes");
    const propsDir = path.join(novelDir, "props");

    let existingChars: string[] = [];
    let existingScenes: string[] = [];
    let existingProps: string[] = [];

    try {
      const files = await fs.readdir(charsDir);
      existingChars = files.filter(f => f.endsWith(".md")).map(f => f.replace(/\.md$/, ""));
    } catch { /* */ }

    try {
      const files = await fs.readdir(scenesDir);
      existingScenes = files.filter(f => f.endsWith(".md")).map(f => f.replace(/\.md$/, ""));
    } catch { /* */ }

    try {
      const files = await fs.readdir(propsDir);
      existingProps = files.filter(f => f.endsWith(".md")).map(f => f.replace(/\.md$/, ""));
    } catch { /* */ }

    const existingText = [
      existingChars.length > 0 ? `\n已存在角色设定（若剧本中的角色与以下同名，必须使用已有 ID，不得新建）：\n${existingChars.map(s => `- ${s}`).join("\n")}\n` : "",
      existingScenes.length > 0 ? `\n已存在场景设定（若剧本中的场景与以下同名，必须使用已有名称，不得新建）：\n${existingScenes.map(s => `- ${s}`).join("\n")}\n` : "",
      existingProps.length > 0 ? `\n已存在道具设定（若剧本中的道具与以下同名，必须使用已有名称，不得新建）：\n${existingProps.map(s => `- ${s}`).join("\n")}\n` : "",
    ].filter(Boolean).join("");

    try {
      const content = await fs.readFile(filePath, "utf-8");
      return [
        `剧本文件已读取（${content.length} 字符）。`,
        existingText,
        `请解析以下剧本内容，提取结构化 JSON，`,
        `然后用内置 write 工具将结果保存到：${sceneDataPath}`,
        ``,
        PARSE_SCRIPT_SCHEMA,
        ``,
        `剧本内容：`,
        content,
      ].join("\n");
    } catch (err) {
      return `读取剧本文件失败: ${err}`;
    }
  },
});
```

- [ ] **Step 2: Commit**

```bash
git add src/tools/parse-script.ts
git commit -m "feat: add parse_script tool"
```

---

### Task 6: Tool — generate_character

**Files:**
- Create: `src/tools/generate-character.ts`

Generates character `.md` setting file with fixed features, default clothing, and image generation prompt.

- [ ] **Step 1: Create generate-character.ts**

```typescript
import fs from "node:fs/promises";
import { tool } from "@opencode-ai/plugin";
import { novelPaths } from "../utils/paths.js";

interface Progress {
  established_characters: Array<{ name: string; id: string; file: string }>;
  next_id: { characters: number; scenes: number; props: number };
}

async function loadProgress(novelName: string): Promise<Progress> {
  try {
    const content = await fs.readFile(novelPaths.progress(novelName), "utf-8");
    return JSON.parse(content);
  } catch {
    return {
      established_characters: [],
      next_id: { characters: 1, scenes: 1, props: 1 },
    };
  }
}

export const generateCharacterTool = tool({
  description:
    "为角色生成设定文件（.md），包含固定特征、默认服装和参考图提示词。如果角色已存在则跳过。" +
    "LLM 需要从 scene_data.json 中提取角色的外貌和服装信息后调用此工具。",
  args: {
    novel_name: tool.schema.string().describe("小说名称"),
    name: tool.schema.string().describe("角色名"),
    fixed_features: tool.schema.string().describe("固定外貌特征（年龄、体型、发型、脸型、肤色等不可变外貌）"),
    default_clothing: tool.schema.string().describe("默认服装描述"),
  },
  async execute(params) {
    const novelName = params.novel_name;
    const name = params.name;
    const fixedFeatures = params.fixed_features;
    const defaultClothing = params.default_clothing;

    const progress = await loadProgress(novelName);

    const existing = progress.established_characters.find(c => c.name === name);
    if (existing) {
      return `角色 ${name} 已存在：${existing.id}，文件：${existing.file}，跳过创建。`;
    }

    const idNum = progress.next_id.characters;
    const id = `characters${String(idNum).padStart(3, "0")}`;

    const content = [
      `# ${name}`,
      ``,
      `## 固定特征`,
      fixedFeatures,
      ``,
      `## 默认服装`,
      defaultClothing,
      ``,
      `## 参考图提示词`,
      `真人写实风格，${fixedFeatures}，${defaultClothing}，自然正面表情，白色纯净背景，`,
      `包含正面全身、侧面全身、背面全身及正面脸部特写，自然光影`,
    ].join("\n");

    const outputDir = novelPaths.charactersDir(novelName);
    await fs.mkdir(outputDir, { recursive: true });

    const outputPath = novelPaths.characterFile(novelName, id, name);
    await fs.writeFile(outputPath, content, "utf-8");

    progress.established_characters.push({ name, id, file: `characters/${id}-${name}.md` });
    progress.next_id.characters = idNum + 1;

    await fs.writeFile(
      novelPaths.progress(novelName),
      JSON.stringify(
        await (async () => {
          const full = JSON.parse(await fs.readFile(novelPaths.progress(novelName), "utf-8"));
          full.established_characters = progress.established_characters;
          full.next_id.characters = progress.next_id.characters;
          return full;
        })(),
        null,
        4,
      ),
      "utf-8",
    );

    return `角色 ${name} 设定已生成：${id}\n文件：${outputPath}\n提示词可直接复制到即梦/可灵生成参考图`;
  },
});
```

- [ ] **Step 2: Commit**

```bash
git add src/tools/generate-character.ts
git commit -m "feat: add generate_character tool"
```

---

### Task 7: Tool — generate_scene

**Files:**
- Create: `src/tools/generate-scene.ts`

- [ ] **Step 1: Create generate-scene.ts**

```typescript
import fs from "node:fs/promises";
import { tool } from "@opencode-ai/plugin";
import { novelPaths } from "../utils/paths.js";

interface Progress {
  established_scenes: Array<{ name: string; id: string; file: string }>;
  next_id: { characters: number; scenes: number; props: number };
}

async function loadProgress(novelName: string): Promise<Progress> {
  try {
    const content = await fs.readFile(novelPaths.progress(novelName), "utf-8");
    return JSON.parse(content);
  } catch {
    return {
      established_scenes: [],
      next_id: { characters: 1, scenes: 1, props: 1 },
    };
  }
}

export const generateSceneTool = tool({
  description:
    "为场景生成设定文件（.md），包含空间描述和参考图提示词。如果场景已存在则跳过。",
  args: {
    novel_name: tool.schema.string().describe("小说名称"),
    location_name: tool.schema.string().describe("地点名称"),
    spatial_description: tool.schema.string().describe("空间描述（左侧、右侧、中景、前景的物理实体描述，用逗号分隔）"),
  },
  async execute(params) {
    const novelName = params.novel_name;
    const locationName = params.location_name;
    const spatialDesc = params.spatial_description;

    const progress = await loadProgress(novelName);

    const existing = progress.established_scenes.find(s => s.name === locationName);
    if (existing) {
      return `场景 ${locationName} 已存在：${existing.id}，文件：${existing.file}，跳过创建。`;
    }

    const idNum = progress.next_id.scenes;
    const id = `scenes${String(idNum).padStart(3, "0")}`;

    const content = [
      `# ${locationName}`,
      ``,
      `## 空间描述`,
      spatialDesc,
      ``,
      `## 参考图提示词`,
      `真人写实摄影风格，自然光，无人物，${locationName}的全景远景镜头，`,
      `场景：${spatialDesc}，画面清晰，高分辨率，无人物无水印`,
    ].join("\n");

    const outputDir = novelPaths.scenesDir(novelName);
    await fs.mkdir(outputDir, { recursive: true });

    const outputPath = novelPaths.sceneFile(novelName, id, locationName);
    await fs.writeFile(outputPath, content, "utf-8");

    progress.established_scenes.push({ name: locationName, id, file: `scenes/${id}-${locationName}.md` });
    progress.next_id.scenes = idNum + 1;

    await fs.writeFile(
      novelPaths.progress(novelName),
      JSON.stringify(
        await (async () => {
          const full = JSON.parse(await fs.readFile(novelPaths.progress(novelName), "utf-8"));
          full.established_scenes = progress.established_scenes;
          full.next_id.scenes = progress.next_id.scenes;
          return full;
        })(),
        null,
        4,
      ),
      "utf-8",
    );

    return `场景 ${locationName} 设定已生成：${id}\n文件：${outputPath}\n提示词可直接复制到即梦/可灵生成场景底图`;
  },
});
```

- [ ] **Step 2: Commit**

```bash
git add src/tools/generate-scene.ts
git commit -m "feat: add generate_scene tool"
```

---

### Task 8: Tool — generate_prop

**Files:**
- Create: `src/tools/generate-prop.ts`

- [ ] **Step 1: Create generate-prop.ts**

```typescript
import fs from "node:fs/promises";
import { tool } from "@opencode-ai/plugin";
import { novelPaths } from "../utils/paths.js";

interface Progress {
  established_props: Array<{ name: string; id: string; file: string }>;
  next_id: { characters: number; scenes: number; props: number };
}

async function loadProgress(novelName: string): Promise<Progress> {
  try {
    const content = await fs.readFile(novelPaths.progress(novelName), "utf-8");
    return JSON.parse(content);
  } catch {
    return {
      established_props: [],
      next_id: { characters: 1, scenes: 1, props: 1 },
    };
  }
}

export const generatePropTool = tool({
  description:
    "为道具生成设定文件（.md），包含外观描述和参考图提示词。如果道具已存在则跳过。",
  args: {
    novel_name: tool.schema.string().describe("小说名称"),
    name: tool.schema.string().describe("道具名称"),
    description: tool.schema.string().describe("道具外观描述（材质、颜色、尺寸等）"),
  },
  async execute(params) {
    const novelName = params.novel_name;
    const name = params.name;
    const description = params.description;

    const progress = await loadProgress(novelName);

    const existing = progress.established_props.find(p => p.name === name);
    if (existing) {
      return `道具 ${name} 已存在：${existing.id}，文件：${existing.file}，跳过创建。`;
    }

    const idNum = progress.next_id.props;
    const id = `prop${String(idNum).padStart(3, "0")}`;

    const content = [
      `# ${name}`,
      ``,
      `## 描述`,
      description,
      ``,
      `## 参考图提示词`,
      `${description}，白色纯净背景，高细节，真人写实风格，自然光`,
    ].join("\n");

    const outputDir = novelPaths.propsDir(novelName);
    await fs.mkdir(outputDir, { recursive: true });

    const outputPath = novelPaths.propFile(novelName, id, name);
    await fs.writeFile(outputPath, content, "utf-8");

    progress.established_props.push({ name, id, file: `props/${id}-${name}.md` });
    progress.next_id.props = idNum + 1;

    await fs.writeFile(
      novelPaths.progress(novelName),
      JSON.stringify(
        await (async () => {
          const full = JSON.parse(await fs.readFile(novelPaths.progress(novelName), "utf-8"));
          full.established_props = progress.established_props;
          full.next_id.props = progress.next_id.props;
          return full;
        })(),
        null,
        4,
      ),
      "utf-8",
    );

    return `道具 ${name} 设定已生成：${id}\n文件：${outputPath}\n提示词可直接复制到即梦/可灵生成道具参考图`;
  },
});
```

- [ ] **Step 2: Commit**

```bash
git add src/tools/generate-prop.ts
git commit -m "feat: add generate_prop tool"
```

---

### Task 9: Tool — direct_storyboard

**Files:**
- Create: `src/tools/direct-storyboard.ts`

The most complex tool. Reads `scene_data.json`, reads character/scene/prop `.md` files for reference, returns beat data + storyboard rules for LLM to generate panel `.md` files.

- [ ] **Step 1: Create direct-storyboard.ts**

```typescript
import fs from "node:fs/promises";
import path from "node:path";
import { tool } from "@opencode-ai/plugin";
import { novelPaths } from "../utils/paths.js";

const STORYBOARD_RULES = `
【分镜提示词写作规则】

每个 panel 的提示词是用于可灵AI/即梦AI生成视频的文本描述。

1. 角色引用格式：使用【charactersXXX】标记引用角色，如【characters001】穿白色T恤的男生
2. 场景引用格式：使用【scenesXXX】标记引用场景，如面对镜头在【scenes001】走廊缓步走向报到台
3. 道具引用格式：使用【propXXX】标记引用道具，如微微仰头望向石碑【prop001】
4. 多角色时每个角色前都要加对应标记，方便用户手动匹配参考图

【提示词写作要素】
- 角色：用标记+服装/动作指代（如「【characters001】穿白色T恤背单肩包的男生」）
- 服装：使用当前 beat 的服装描述（可能与角色默认不同）
- 动作/表情：简洁描述动态变化（如「缓步走向」「表情从好奇转为疑惑」）
- 背景：根据场景环境描述
- 无角色 panel：直接描述画面内容

【禁止】不要写画幅比例（用户在AI平台选择）

【景别使用规则】
- 建立镜头 beat（首个 beat 或角色列表变化）：第 1 张 panel 用全景/远景
- 非建立镜头 beat：所有 panel 用近景/特写

【分镜数量规则】panel_count 只能是 1、4、6：
- 1 张：纯过场、无台词
- 4 张：简单动作、少量台词
- 6 张：多台词、多角色交互

【时长规则】
- 全景/远景：4-6秒
- 近景：2-4秒
- 特写：1-2秒

【输出格式】每个 panel 格式：
## Panel N（景别 · X秒）
【角色标记】角色动作表情描述，在【场景标记】场景中做什么，相关【道具标记】道具。

**涉及：** 标记列表(对应角色/场景/道具名)
**景别：** 景别
**时长：** X秒

单角色时不需要在描述中加标记前缀，只在**涉及**中列出。

【禁止使用这些词】侧面光、阴影中、光线偏冷、氛围偏暗、黑暗
【禁止】字符串中不得出现英文双引号，用「」替代`;

export const directStoryboardTool = tool({
  description:
    "根据 scene_data.json 中的单个 beat 数据，设计该 beat 的分镜，输出 Markdown 格式的分镜脚本。" +
    "每个 panel 包含可直接用于可灵AI/即梦AI的视频生成提示词，使用【charactersXXX】【scenesXXX】【propXXX】标记引用资源。",
  args: {
    novel_name: tool.schema.string().describe("小说名称"),
    episode_num: tool.schema.number().describe("集数编号"),
    scene_json: tool.schema.string().describe("scene_data.json 文件路径"),
    scene_id: tool.schema.string().describe("要处理的场景 ID（如 'scene_01'）"),
    beat_num: tool.schema.number().describe("要处理的 beat 编号"),
    script_file: tool.schema.string().optional().describe("剧本文件路径（用于查找台词和视觉细节）"),
    prev_panels_file: tool.schema.string().optional().describe("上一集某个 panels 文件路径（风格参考）"),
  },
  async execute(params) {
    const novelName = params.novel_name;
    const episodeNum = params.episode_num;
    const filePath = params.scene_json;
    const targetSceneId = params.scene_id;
    const targetBeatNum = params.beat_num;

    try {
      const sceneData = JSON.parse(await fs.readFile(filePath, "utf-8"));
      const allScenes: any[] = sceneData.scenes ?? [];
      const scene = allScenes.find((s: any) => s.id === targetSceneId);
      if (!scene) return `未找到场景 ${targetSceneId}`;

      const beats: any[] = scene.beats ?? [];
      const beat = beats.find((b: any) => b.num === targetBeatNum);
      if (!beat) return `未找到 beat ${targetBeatNum}`;

      const beatIndex = beats.indexOf(beat);
      let isEstablishing = beatIndex === 0;
      if (!isEstablishing && beatIndex > 0) {
        const prevChars = (beats[beatIndex - 1].characters ?? []).slice().sort().join(",");
        const curChars = (beat.characters ?? []).slice().sort().join(",");
        isEstablishing = prevChars !== curChars;
      }

      const progressPath = novelPaths.progress(novelName);
      let progress: any = { established_characters: [], established_scenes: [], established_props: [] };
      try {
        progress = JSON.parse(await fs.readFile(progressPath, "utf-8"));
      } catch { /* */ }

      const charMap = new Map<string, { id: string; file: string }>();
      for (const c of (progress.established_characters ?? [])) {
        charMap.set(c.name, c);
      }
      const sceneMap = new Map<string, { id: string; file: string }>();
      for (const s of (progress.established_scenes ?? [])) {
        sceneMap.set(s.name, s);
      }
      const propMap = new Map<string, { id: string; file: string }>();
      for (const p of (progress.established_props ?? [])) {
        propMap.set(p.name, p);
      }

      let characterRefText = "";
      const chars: any[] = sceneData.characters ?? [];
      const novelDir = novelPaths.workspaceDir(novelName);

      for (const c of chars) {
        const info = charMap.get(c.name);
        if (info) {
          try {
            const filePath = path.join(novelDir, info.file);
            const content = await fs.readFile(filePath, "utf-8");
            characterRefText += `\n角色 ${c.name}（${info.id}）设定：\n${content}\n`;
          } catch { /* */ }
        }
      }

      let sceneRefText = "";
      const sceneInfo = sceneMap.get(scene.location);
      if (sceneInfo) {
        try {
          const filePath = path.join(novelDir, sceneInfo.file);
          const content = await fs.readFile(filePath, "utf-8");
          sceneRefText = `\n当前场景 ${scene.location}（${sceneInfo.id}）设定：\n${content}\n`;
        } catch { /* */ }
      }

      let propRefText = "";
      for (const propName of (beat.props ?? [])) {
        const pInfo = propMap.get(propName);
        if (pInfo) {
          try {
            const filePath = path.join(novelDir, pInfo.file);
            const content = await fs.readFile(filePath, "utf-8");
            propRefText += `\n道具 ${propName}（${pInfo.id}）设定：\n${content}\n`;
          } catch { /* */ }
        }
      }

      let styleRefText = "";
      if (params.prev_panels_file) {
        try {
          const content = await fs.readFile(params.prev_panels_file, "utf-8");
          styleRefText = `\n上一集分镜风格参考：\n${content}\n请保持类似的叙事节奏和镜头语言风格。\n`;
        } catch { /* */ }
      }

      const beatData = {
        num: beat.num,
        title: beat.title,
        characters: beat.characters,
        emotion: beat.emotion,
        action: beat.action,
        facing: beat.facing,
        position: beat.position,
        props: beat.props,
      };

      const panelsDir = novelPaths.panelsDir(novelName, episodeNum);
      const outputPath = path.join(
        panelsDir,
        `panels_${targetSceneId}_beat${String(targetBeatNum).padStart(2, "0")}.md`,
      );

      return [
        `场景数据已读取。`,
        ``,
        `请为该 beat 设计分镜，直接输出 Markdown 格式的分镜脚本。`,
        ``,
        `场景信息：${scene.location}（${scene.scene_type}）`,
        `该 beat 是${isEstablishing ? "建立镜头 beat（第 1 张 panel 用全景或远景）" : "非建立镜头 beat（所有 panel 一律用近景或特写）"}`,
        ``,
        characterRefText,
        sceneRefText,
        propRefText,
        styleRefText,
        `Beat 数据：`,
        JSON.stringify(beatData, null, 2),
        ``,
        `角色服装参考：`,
        ...(chars.map((c: any) => `${c.name}：${c.clothing ?? "未指定"}`)),
        ``,
        STORYBOARD_RULES,
        ``,
        `输出文件路径：${outputPath}`,
        `请用内置 write 工具保存到该路径。`,
      ].join("\n");
    } catch (err) {
      return `读取场景数据失败: ${err}`;
    }
  },
});
```

- [ ] **Step 2: Commit**

```bash
git add src/tools/direct-storyboard.ts
git commit -m "feat: add direct_storyboard tool"
```

---

### Task 10: Tool — save_episode_meta

**Files:**
- Create: `src/tools/save-episode-meta.ts`

- [ ] **Step 1: Create save-episode-meta.ts**

```typescript
import fs from "node:fs/promises";
import { tool } from "@opencode-ai/plugin";
import { novelPaths } from "../utils/paths.js";

export const saveEpisodeMetaTool = tool({
  description:
    "生成本集的 episode_meta.json 并更新改编进度。" +
    "汇总本集使用的角色/场景/道具（含 is_new 标记和对应 ID），提取 hooks。",
  args: {
    novel_name: tool.schema.string().describe("小说名称"),
    episode_num: tool.schema.number().describe("集数编号"),
    title: tool.schema.string().describe("本集标题"),
    source_chapters: tool.schema.string().describe("改编的章节号列表，JSON 数组"),
    characters: tool.schema.string().describe("角色列表，JSON 数组 [{name, id, is_new, setting_file}]"),
    scenes: tool.schema.string().describe("场景列表，JSON 数组 [{name, id, is_new, setting_file}]"),
    props: tool.schema.string().describe("道具列表，JSON 数组 [{name, id, is_new, setting_file}]"),
    hooks: tool.schema.string().describe("本集末尾悬念，JSON 数组"),
    summary: tool.schema.string().describe("本集剧情摘要"),
  },
  async execute(params) {
    const novelName = params.novel_name;
    const episodeNum = params.episode_num;

    let characters: any[];
    let scenes: any[];
    let props: any[];
    let hooks: string[];

    try {
      characters = JSON.parse(params.characters);
      scenes = JSON.parse(params.scenes);
      props = JSON.parse(params.props);
      hooks = JSON.parse(params.hooks);
    } catch (err) {
      return `JSON 解析失败: ${err}`;
    }

    try {
      const episodeMeta = {
        episode: episodeNum,
        title: params.title,
        source_chapters: JSON.parse(params.source_chapters),
        characters,
        scenes,
        props,
        hooks,
        summary: params.summary,
        timestamp: new Date().toISOString().replace(/\.\d+Z$/, ""),
      };

      const metaPath = novelPaths.episodeMeta(novelName, episodeNum);
      await fs.writeFile(metaPath, JSON.stringify(episodeMeta, null, 4), "utf-8");

      const progressPath = novelPaths.progress(novelName);
      const progress = JSON.parse(await fs.readFile(progressPath, "utf-8"));

      progress.active_hooks = hooks;
      const epRecord = progress.adapted.find((e: any) => e.episode === episodeNum);
      if (epRecord) {
        epRecord.status = "done";
      }

      await fs.writeFile(progressPath, JSON.stringify(progress, null, 4), "utf-8");

      return [
        `episode_meta.json 已保存: ${metaPath}`,
        `本集角色: ${characters.length}（新 ${characters.filter((c: any) => c.is_new).length}）`,
        `本集场景: ${scenes.length}（新 ${scenes.filter((s: any) => s.is_new).length}）`,
        `本集道具: ${props.length}（新 ${props.filter((p: any) => p.is_new).length}）`,
        `悬念钩子: ${hooks.join("; ") || "无"}`,
        `改编进度已更新`,
      ].join("\n");
    } catch (err) {
      return `元数据保存失败: ${err}`;
    }
  },
});
```

- [ ] **Step 2: Commit**

```bash
git add src/tools/save-episode-meta.ts
git commit -m "feat: add save_episode_meta tool"
```

---

### Task 11: Plugin Entry

**Files:**
- Create: `src/plugin.ts`

Registers all tools as an OpenCode plugin.

- [ ] **Step 1: Create plugin.ts**

```typescript
import type { Plugin } from "@opencode-ai/plugin";
import { tool } from "@opencode-ai/plugin";
import { scanNovelTool } from "./tools/scan-novel.js";
import { saveScriptTool } from "./tools/save-script.js";
import { parseScriptTool } from "./tools/parse-script.js";
import { generateCharacterTool } from "./tools/generate-character.js";
import { generateSceneTool } from "./tools/generate-scene.js";
import { generatePropTool } from "./tools/generate-prop.js";
import { directStoryboardTool } from "./tools/direct-storyboard.js";
import { saveEpisodeMetaTool } from "./tools/save-episode-meta.js";

export const StoryClawPlugin: Plugin = async (ctx) => {
  return {
    tool: {
      scan_novel: scanNovelTool,
      save_script: saveScriptTool,
      parse_script: parseScriptTool,
      generate_character: generateCharacterTool,
      generate_scene: generateSceneTool,
      generate_prop: generatePropTool,
      direct_storyboard: directStoryboardTool,
      save_episode_meta: saveEpisodeMetaTool,
    },
  };
};
```

- [ ] **Step 2: Commit**

```bash
git add src/plugin.ts
git commit -m "feat: add plugin entry point"
```

---

### Task 12: Commands

**Files:**
- Create: `src/commands/story-solo.md`
- Create: `src/commands/story-custom.md`
- Create: `src/commands/story-status.md`

- [ ] **Step 1: Create story-solo.md**

```markdown
---
description: 全自动小说改编流水线（剧本→解析→设定→分镜）
subtask: true
---

你是一个短剧改编流水线执行器。请按顺序执行以下阶段，使用提供的工具完成小说到分镜的完整改编：

**小说名称：** $ARGUMENTS

**执行流程：**

1. **Stage A — 剧本创作**
   - 调用 scan_novel，参数 novel_name="$ARGUMENTS"
   - 根据返回的章节内容和改编原则，生成一集完整的短剧剧本
   - 调用 save_script 保存剧本

2. **Stage B — 剧本解析**
   - 调用 parse_script，参数 script_file 为 save_script 返回的剧本路径
   - 根据返回的格式规范，将剧本解析为 scene_data.json
   - 用内置 write 工具保存到 parse_script 指定的路径

3. **Stage C — 资源设定生成**
   - 读取 scene_data.json，提取所有角色、场景、道具
   - 对比改编进度中的已有资源，只生成新增的：
     - 调用 generate_character 生成新角色设定
     - 调用 generate_scene 生成新场景设定
     - 调用 generate_prop 生成新道具设定

4. **Stage D — 分镜导演**
   - 遍历 scene_data.json 中的每个 scene 的每个 beat
   - 对每个 beat 调用 direct_storyboard 生成分镜脚本
   - 用内置 write 工具保存 panels Markdown 文件

5. **Stage E — 元数据保存**
   - 调用 save_episode_meta 保存本集元数据并更新改编进度

完成后汇报：生成了哪些文件，新增了哪些角色/场景/道具，本集悬念是什么。
```

- [ ] **Step 2: Create story-custom.md**

```markdown
---
description: 分步小说改编（每阶段暂停确认）
---

你是一个短剧改编助手。用户会告诉你小说名称和要执行哪个阶段。

**小说名称：** $1
**执行阶段：** $2

可用阶段：
- A: 剧本创作（scan_novel → save_script）
- B: 剧本解析（parse_script → scene_data.json）
- C: 资源设定（generate_character/scene/prop）
- D: 分镜导演（direct_storyboard → panels/*.md）
- E: 元数据保存（save_episode_meta）

请执行用户指定的阶段，完成后汇报结果并等待下一步指令。
```

- [ ] **Step 3: Create story-status.md**

```markdown
---
description: 查看小说改编进度
agent: plan
---

请读取 workspace/ 目录下所有小说的 改编进度.json 文件，汇总展示：
- 每部小说的名称、已改编集数、下一集信息
- 已建立的角色（含 ID）、场景（含 ID）、道具（含 ID）
- 当前悬念钩子
- 下一集将从第几章开始

用户指定的小说名称：$ARGUMENTS（如果为空则展示所有）
```

- [ ] **Step 4: Copy commands to .opencode/commands/ (for local testing)**

The commands need to be placed in `.opencode/commands/` relative to the user's project. For distribution, they can be documented in README or copied manually.

- [ ] **Step 5: Commit**

```bash
git add src/commands/
git commit -m "feat: add slash commands"
```

---

### Task 13: Integration & Typecheck

**Files:**
- Modify: `tsconfig.json` (if needed)

- [ ] **Step 1: Run typecheck**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 2: Fix any type errors**

- [ ] **Step 3: Final commit**

```bash
git add -A
git commit -m "chore: fix type errors and finalize"
```
