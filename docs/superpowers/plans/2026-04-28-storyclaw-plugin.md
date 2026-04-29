# StoryClaw OpenCode Plugin Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an OpenCode plugin that transforms web novels into short drama storyboard text outputs (scripts, character/scene/prop settings with prompts, storyboard panels with video prompts) 鈥?no image generation.

**Architecture:** OpenCode Plugin using `tool()` helper from `@opencode-ai/plugin`. Multi-stage pipeline (A-E) registered as custom tools. Slash commands for quick access. All LLM calls delegated to OpenCode's configured model. File-based state in `workspace/{novel}/` with ID-tracked resources. Global style control via `鍏ㄥ眬椋庢牸璁惧畾.json` read by all generation stages.

**Tech Stack:** TypeScript, `@opencode-ai/plugin` (tool helper + Zod), Node.js `fs` module

**Spec:** `docs/superpowers/specs/2026-04-28-storyclaw-plugin-design.md`

---

## File Structure

```
opencode-storyclaw/
鈹溾攢鈹€ package.json
鈹溾攢鈹€ tsconfig.json
鈹溾攢鈹€ src/
鈹?  鈹溾攢鈹€ plugin.ts                     # Plugin entry, registers all tools
鈹?  鈹溾攢鈹€ tools/
鈹?  鈹?  鈹溾攢鈹€ scan-novel.ts             # Tool: scan novel chapters + progress
鈹?  鈹?  鈹溾攢鈹€ save-script.ts            # Tool: save script .md + update progress
鈹?  鈹?  鈹溾攢鈹€ parse-script.ts           # Tool: parse script 鈫?scene_data.json
鈹?  鈹?  鈹溾攢鈹€ generate-character.ts     # Tool: generate character .md setting
鈹?  鈹?  鈹溾攢鈹€ generate-scene.ts         # Tool: generate scene .md setting
鈹?  鈹?  鈹溾攢鈹€ generate-prop.ts          # Tool: generate prop .md setting
鈹?  鈹?  鈹溾攢鈹€ direct-storyboard.ts      # Tool: generate storyboard panels .md
鈹?  鈹?  鈹溾攢鈹€ save-episode-meta.ts      # Tool: save episode_meta.json + update progress
鈹?  鈹?  鈹斺攢鈹€ init-novel-style.ts       # Tool: init/update global style config
鈹?  鈹斺攢鈹€ utils/
鈹?      鈹溾攢鈹€ paths.ts                  # All path constants and helpers
鈹?      鈹斺攢鈹€ style.ts                  # Global style reader + prompt context builder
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

Run: `cd D:\Develop\OpenCode\灏忚鍓ф湰鎻掍欢鍚姩\opencode-storyclaw && npm install`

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
    path.join(PATHS.workspace, novelName, "鏀圭紪杩涘害.json"),

  script: (novelName: string, episodeNum: number) =>
    path.join(
      PATHS.workspace,
      novelName,
      `ep${String(episodeNum).padStart(2, "0")}`,
      `${novelName}_绗?{episodeNum}闆?md`,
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

### Task 3: Tool 鈥?scan_novel

**Files:**
- Create: `src/tools/scan-novel.ts`

Scans novel folder for chapter files, reads progress, returns chapter text + adaptation principles + output format to LLM. The LLM then generates the script and calls `save_script`.

- [ ] **Step 1: Create scan-novel.ts**

Key behaviors from original `scan-novel.ts`:
- Find novel folder from `鏀圭紪杩涘害.json` `source_path` or fallback search in WORK_DIR
- Read chapter files matching `绗瑊N}绔?{鏍囬}.txt`
- Sliding window: 80K char budget, last 2 episodes' chapters as review
- Inject adaptation principles + output format spec
- Return all context for LLM to generate script

```typescript
import fs from "node:fs/promises";
import path from "node:path";
import { tool } from "@opencode-ai/plugin";
import { novelPaths, PATHS } from "../utils/paths.js";

const ADAPTATION_PRINCIPLES = `## 鏀圭紪鍘熷垯

1. **蹇犱簬鍘熻憲**锛氬師钁楃殑鏍稿績鍐茬獊銆侀珮娼€佸叧閿弽杞€侀噸瑕佸璇濆繀椤讳繚鐣欙紝涓嶅緱涓轰簡鍘嬬缉绡囧箙鑰屽垹闄ゃ€?2. **鍦烘櫙杩炶疮**锛氬満鏅箣闂村繀椤绘湁鍥犳灉琛旀帴锛岃鑹茬殑绌洪棿杞Щ闇€瑕侀€氳繃鍙拌瘝銆佺敾澶栭煶鎴栫畝鐭繃娓＄敾闈氦浠ｃ€傜姝㈡棤閾哄灚鐨勫満鏅烦杞€?3. **姣忛泦蹇呴』鏈夐挬瀛?*锛氱粨灏惧繀椤荤暀鎮康鈥斺€旀湭瑙ｄ箣璋溿€佹柊瑙掕壊鐧诲満銆佸弽杞€佸€掕鏃朵复杩戔€斺€旈€艰揩瑙備紬鐪嬩笅涓€闆嗐€?4. **鍐呭績鈫掕瑙?*锛氬皬璇寸殑蹇冪悊娲诲姩杞寲涓鸿〃鎯呯壒鍐欍€佸姩浣滅粏鑺傘€佺畝鐭敾澶栭煶锛堜笉瓒呰繃20瀛楋級銆?5. **寮哄寲寰〃鎯?*锛氱粰鍏抽敭瑙掕壊鍔犺瑙夌粏鑺傦紙鐩厜闂儊銆佹悡鎵嬫寚銆佸厜绾垮彉鍖栫瓑锛夛紝澧炲己鐢婚潰寮犲姏銆?6. **鍙拌瘝鍙ｈ鍖?*锛氬皬璇寸殑涔﹂潰璇敼涓哄彛璇寲鐨勭煭鍙ワ紝姣忓彞鍙拌瘝涓嶈秴杩?0瀛椼€?7. **姣忛泦 3~8 涓満鏅?*锛氳妭濂忎笉鑳藉お蹇篃涓嶈兘澶嫋銆?8. **鏂囧瓧淇℃伅澶勭悊**锛氬満鏅腑鐨勭煭鏂囧瓧锛堝嚑涓瓧鐨勬爣璇€佺煶纰戠瓑锛夊彲浠ュ湪鐢婚潰涓弿杩帮紱闀挎枃瀛楋紙鏍¤鏉＄洰銆佹墜鏈哄睆骞曚笂鐨勬钀界瓑锛夊繀椤婚€氳繃瑙掕壊鏈楄銆佸璇濇垨鐢诲闊充紶閫掞紝涓嶈鍐欐垚鐢婚潰鐗瑰啓銆俙;

const OUTPUT_FORMAT_SPEC = `## 杈撳嚭鏍煎紡瑕佹眰

蹇呴』涓ユ牸鎸夌収浠ヤ笅 Markdown 鏍煎紡杈撳嚭锛?
\`\`\`
# {灏忚鍚峿 路 绗琗闆嗭細{闆嗘爣棰榼

> **绫诲瀷**锛歿绫诲瀷}
> **鏃堕暱**锛氱害2-3鍒嗛挓
> **鏍稿績鎮康**锛歿鏈泦瑕佹姏鍑?寤剁画鐨勯挬瀛恾
> **鏀圭紪鑼冨洿**锛氬師钁楃X绔?~ 绗琘绔?
---

## 鍦烘櫙涓€锛歿鍦烘櫙鍚峿 路 {鍦扮偣/姘涘洿绠€杩皚

**銆愮敾闈€?* 瑙嗚鎻忚堪锛堥暅澶磋繍鍔ㄣ€佸厜绾裤€佺幆澧冪粏鑺傦級

**瑙掕壊鍚嶏紙鎯呯华锛夛細** 鍙拌瘝锛堜笉瓒呰繃20瀛楋級

**銆愰煶鏁堛€?* 闊虫晥鎻忚堪

**瑙掕壊鍚嶏紙鐢诲闊筹紝鎯呯华锛夛細** 鍐呭績鐙櫧锛堢畝鐭級

**銆愮壒鍐櫬风洰鏍囥€?* 鐗瑰啓闀滃ご鎻忚堪

**銆愰粦灞忋€?* / **銆愮櫧瀛楁诞鐜般€?* 绛夌壒娈婄敾闈?
---

## 鏀圭紪璇存槑

| 鏀圭紪鎵嬫硶 | 鍏蜂綋鎿嶄綔 | 鐩殑 |
|---------|---------|------|
| 鎵嬫硶鍚?| 鍋氫簡浠€涔?| 涓轰粈涔堣繖涔堝仛 |
\`\`\`

## 鍏抽敭鏍煎紡绾︽潫
- \`## 鍦烘櫙X锛歕` 鐢ㄦ潵鏍囪鍦烘櫙杈圭晫
- \`**銆愮敾闈€?*\` 鏍囪瑙嗚鎻忚堪
- \`**瑙掕壊鍚嶏紙鎯呯华锛夛細**\` 鏍囪瀵硅瘽
- \`**銆愮壒鍐櫬稾XX銆?*\` 鏍囪闀滃ご鎻愮ず
- 杩欎簺鏍囪鏄笅娓告櫤鑳戒綋锛堝墽鏈В鏋愬櫒锛夌殑瑙ｆ瀽閿氱偣锛屼笉鍙洿鏀规牸寮廯;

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

  throw new Error(`鎵句笉鍒板皬璇存枃浠跺す锛?{novelName}`);
}

async function scanChapters(folder: string): Promise<Chapter[]> {
  const entries = await fs.readdir(folder);
  const chapterRegex = /^绗?\d+)绔燶s*(.*?)\.txt$/;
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
    "鎵弿灏忚鏂囦欢澶癸紝璇诲彇鎵€鏈夌珷鑺傛枃浠跺拰鏀圭紪杩涘害銆傝繑鍥炵珷鑺傚垪琛紙缂栧彿銆佹爣棰樸€佸叏鏂囷級鍜岃繘搴︾姸鎬侊紝" +
    "LLM 鏍规嵁杩斿洖鏁版嵁浠庝笓涓氱紪鍓ц搴﹀喅瀹氭敼缂栬寖鍥达紝鑷鐢熸垚鍓ф湰锛岀劧鍚庤皟鐢?save_script 淇濆瓨銆?,
  args: {
    novel_name: tool.schema.string().describe("灏忚鍚嶇О锛堝搴?workspace 涓嬬殑鏂囦欢澶瑰悕锛?),
    novel_source_path: tool.schema.string().optional().describe("灏忚婧愭枃浠跺す缁濆璺緞锛堟柊寤哄皬璇存椂蹇呭～锛?),
    reset: tool.schema.boolean().optional().describe("鏄惁娓呴櫎杩涘害浠庡ご寮€濮?),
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
        return `鍦?${folder} 涓湭鎵惧埌绔犺妭鏂囦欢锛堢*绔?.txt锛塦;
      }

      const episodeNum = (progress?.adapted?.length ?? 0) + 1;

      let progressSection: string;
      if (progress && progress.adapted?.length > 0) {
        progressSection = [
          `宸叉敼缂?${progress.adapted.length} 闆哷,
          `涓嬩竴绔? 绗?{progress.next_chapter}绔燻,
          `鍓ф儏鎽樿: ${progress.global_summary || "鏃?}`,
          `宸插嚭鍦鸿鑹? ${(progress.established_characters ?? []).map(c => `${c.name}(${c.id})`).join("銆?) || "鏃?}`,
          `宸叉湁鍦烘櫙: ${(progress.established_scenes ?? []).map(s => `${s.name}(${s.id})`).join("銆?) || "鏃?}`,
          `宸叉湁閬撳叿: ${(progress.established_props ?? []).map(p => `${p.name}(${p.id})`).join("銆?) || "鏃?}`,
          `鏈В鍐虫偓蹇? ${(progress.active_hooks || []).join(" | ") || "鏃?}`,
          ``,
          `璇风‘淇濇湰闆嗗欢缁垨鍥炲簲鑷冲皯涓€涓凡鏈夋偓蹇碉紝骞跺湪缁撳熬鍒堕€犳柊鎮康銆俙,
          `瀵逛簬宸插嚭鍦鸿鑹诧紝浣跨敤宸叉湁 ID锛堝 characters001锛夛紝涓嶈閲嶆柊鍒涘缓銆俙,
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
        progressSection = "棣栨鏀圭紪锛屾殏鏃犺繘搴︺€備粠绗?绔犲紑濮嬨€?;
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
          (c) => `=== 绗?{c.chapter_num}绔?${c.title} (${c.char_count}瀛? ===\n\n${c.text}`,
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
              `=== 绗?{c.chapter_num}绔?${c.title} (${c.char_count}瀛?銆愬洖椤俱€?===\n\n${c.text}`,
            );
            usedChars += c.char_count;
          }
        }

        const mainChapters = chapters.filter((c) => c.chapter_num >= nextChapter);
        let lastLoadedChapter = 0;
        for (const c of mainChapters) {
          if (usedChars + c.char_count > MAX_CHARS) break;
          mainParts.push(
            `=== 绗?{c.chapter_num}绔?${c.title} (${c.char_count}瀛? ===\n\n${c.text}`,
          );
          usedChars += c.char_count;
          lastLoadedChapter = c.chapter_num;
        }

        const totalMainChapters = mainChapters.length;
        if (mainParts.length < totalMainChapters) {
          windowNote = `\n娉ㄦ剰锛氬皬璇村叡 ${chapters.length} 绔狅紙${totalChars}瀛楋級锛屽洜绡囧箙闄愬埗鍙姞杞戒簡绗?{nextChapter}~${lastLoadedChapter}绔犮€俓n`;
        }

        chapterList = [];
        if (reviewParts.length > 0) {
          const lastTwo = progress!.adapted.slice(-2);
          const epNums = lastTwo.map((ep) => `绗?{ep.episode}闆哷).join("銆?);
          chapterList.push(
            `== 鍥為【绔犺妭锛堟渶杩?2 闆嗭紙${epNums}锛夊凡鏀圭紪锛屼粎渚涘弬鑰冨墽鎯呰鎺ワ紝涓嶈閲嶅鏀圭紪锛?==`,
            ...reviewParts,
            ``,
          );
        }
        chapterList.push(`== 寰呮敼缂栫珷鑺?==`, ...mainParts);
      }

      const result = [
        `灏忚銆?{novelName}銆嬫壂鎻忓畬鎴愩€俙,
        `鏂囦欢澶? ${folder}`,
        `鍏?${chapters.length} 涓珷鑺傘€俙,
        windowNote,
        `== 鏀圭紪杩涘害 ==`,
        progressSection,
        ``,
        `== 绔犺妭鍒楄〃 ==`,
        ...chapterList,
        ``,
        ADAPTATION_PRINCIPLES,
        ``,
        OUTPUT_FORMAT_SPEC,
        ``,
        `== 浣犵殑浠诲姟 ==`,
        `褰撳墠搴旂敓鎴愮${episodeNum}闆嗐€俙,
        ``,
        `1. 鏍规嵁绔犺妭鍐呭锛屼粠涓撲笟缂栧墽瑙掑害鍐冲畾鍝簺绔犺妭鍚堝苟涓轰竴闆嗐€俙,
        `2. 鎸夌収涓婅堪鏍煎紡鐢熸垚鐭墽鍓ф湰`,
        `3. 鐢熸垚瀹屾瘯鍚庤皟鐢?save_script 宸ュ叿淇濆瓨锛屽弬鏁帮細`,
        `   - novel_name: "${novelName}"`,
        `   - episode_num: ${episodeNum}`,
        `   - source_chapters: 浣犻€夋嫨鐨勭珷鑺傚彿鏁扮粍锛堝 [1] 鎴?[1, 2]锛塦,
        `   - script_content: 瀹屾暣鐨勫墽鏈?Markdown 鏂囨湰`,
      ].join("\n");

      return result;
    } catch (err) {
      return `灏忚鎵弿澶辫触: ${err}`;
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

### Task 4: Tool 鈥?save_script

**Files:**
- Create: `src/tools/save-script.ts`

Saves script `.md` file, extracts metadata, updates `鏀圭紪杩涘害.json`.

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
  const titleMatch = scriptText.match(/#\s*.+?路\s*绗琝d+闆哰锛?]\s*(.+)/);
  const title = titleMatch ? titleMatch[1].trim() : fallbackTitle;

  const hooks: string[] = [];
  const hookMatch = scriptText.match(/\*\*鏍稿績鎮康\*\*[锛?]\s*(.+)/);
  if (hookMatch) hooks.push(hookMatch[1].trim());

  const scenes = scriptText.match(/##\s*鍦烘櫙[涓€浜屼笁鍥涗簲鍏竷鍏節鍗乗d]+/g);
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
    "淇濆瓨鐢熸垚鐨勭煭鍓у墽鏈?.md 鏂囦欢骞舵洿鏂版敼缂栬繘搴︺€傝嚜鍔ㄦ彁鍙栨爣棰樸€佸満鏅暟銆佹偓蹇电瓑鍏冩暟鎹€?,
  args: {
    novel_name: tool.schema.string().describe("灏忚鍚嶇О"),
    episode_num: tool.schema.number().describe("闆嗘暟缂栧彿"),
    source_chapters: tool.schema.string().describe("鏀圭紪鐨勭珷鑺傚彿鍒楄〃锛孞SON 鏁扮粍鏍煎紡濡?[1, 2, 3]"),
    script_content: tool.schema.string().describe("瀹屾暣鐨勫墽鏈?Markdown 鏂囨湰"),
    summary: tool.schema.string().optional().describe("鏈泦鍓ф儏鎽樿锛堝彲閫夛級"),
    hooks: tool.schema.string().optional().describe("鏈泦鏈熬鎮康鍒楄〃锛孞SON 鏁扮粍鏍煎紡锛堝彲閫夛級"),
  },
  async execute(params) {
    const novelName = params.novel_name;
    const episodeNum = params.episode_num;
    const scriptContent = params.script_content;

    let chapters: number[];
    try {
      chapters = JSON.parse(params.source_chapters);
    } catch {
      return `source_chapters 鏍煎紡閿欒锛岄渶瑕?JSON 鏁扮粍濡?[1, 2]`;
    }

    try {
      const epDir = novelPaths.episodeDir(novelName, episodeNum);
      await fs.mkdir(epDir, { recursive: true });

      const outputPath = novelPaths.script(novelName, episodeNum);
      await fs.writeFile(outputPath, scriptContent, "utf-8");

      const meta = extractEpisodeMetadata(scriptContent, `绗?{episodeNum}闆哷);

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
        : `绗?{episodeNum}闆?${chapters.map((n) => `绗?{n}绔燻).join(",")}): ${meta.title}`;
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
        `鍓ф湰宸蹭繚瀛? ${outputPath}`,
        `闆嗘暟: 绗?{episodeNum}闆嗐€?{meta.title}銆媊,
        `鏀圭紪鑼冨洿: ${chapters.map((n) => `绗?{n}绔燻).join(", ")}`,
        `鍦烘櫙鏁? ${meta.sceneCount}`,
        `鎮康閽╁瓙: ${meta.hooks.join("; ") || "鏃?}`,
        `杩涘害宸叉洿鏂? 涓嬫浠庣${progress.next_chapter}绔犲紑濮媊,
      ].join("\n");
    } catch (err) {
      return `鍓ф湰淇濆瓨澶辫触: ${err}`;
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

### Task 5: Tool 鈥?parse_script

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
杈撳嚭鏍煎紡锛堝繀椤讳弗鏍奸伒瀹堬紝淇濆瓨涓?scene_data.json锛夛細
{
  "episode": "闆嗘暟鎴栨爣棰橈紙濡?'绗?闆?锛?,
  "characters": [
    { "name": "瑙掕壊鍚?, "age_desc": "骞撮緞澶栬矊鎻忚堪锛堝 '25宀佸コ鎬э紝娓呯闈㈠'锛?, "clothing": "鏈嶈鎻忚堪锛堣秺璇︾粏瓒婂ソ锛? }
  ],
  "locations": ["鍦烘櫙鍚?", "鍦烘櫙鍚?"],
  "props": [
    { "name": "閬撳叿鍚?, "desc": "閬撳叿澶栬鎻忚堪锛堟潗璐ㄣ€侀鑹层€佸昂瀵哥瓑锛? }
  ],
  "scenes": [
    {
      "id": "scene_01",
      "scene_type": "normal",
      "location": "鍦烘櫙鍚嶏紙蹇呴』涓?locations 涓殑鍚嶇О涓€鑷达級",
      "scene_spatial": {
        "left_side": "宸︿晶绌洪棿鎻忚堪锛堝彧鎻忚堪鐗╃悊瀹炰綋锛?,
        "right_side": "鍙充晶绌洪棿鎻忚堪",
        "center_back": "涓櫙/鑳屾櫙鎻忚堪",
        "foreground": "鍓嶆櫙鎻忚堪"
      },
      "beats": [
        {
          "num": 1,
          "title": "闀滃ご鏍囬",
          "characters": ["瑙掕壊A", "瑙掕壊B"],
          "emotion": ["瑙掕壊A鎯呯华", "瑙掕壊B鎯呯华"],
          "action": ["濮垮娍+鑲綋鍔ㄤ綔", "瑙掕壊B鍚屼笂"],
          "facing": ["right", "left"],
          "position": ["绐楄竟绗簩鎺掕妗屾梺", "鏁欏闂ㄥ彛杩囬亾"],
          "props": ["閬撳叿A"]
        }
      ]
    }
  ]
}

facing 鍙栧€硷細right | left | front | back
position锛氭弿杩拌鑹茬浉瀵瑰満鏅腑鍏蜂綋鐗╀綋/鍖哄煙鐨勪綅缃?props锛氳 beat 涓嚭鐜扮殑閲嶈/鐗规畩閬撳叿鍚嶇О鍒楄〃

scene_type 鍙栧€硷細
- "effects"锛氱函榛戝睆銆佹枃瀛楀彔灞傘€丆G 鐗规晥绛夛紝鏃犵墿鐞嗙┖闂?- "environment"锛氭湁鐗╃悊绌洪棿浣嗘棤瑙掕壊
- "normal"锛氭湁瑙掕壊

涓ョ锛氭墍鏈夊瓧绗︿覆瀛楁鍐呬笉寰楀嚭鐜拌嫳鏂囧弻寮曞彿 "锛屽闇€寮曠敤璇风敤銆屻€峘;

export const parseScriptTool = tool({
  description:
    "璇诲彇鐭墽鍓ф湰 .md 鏂囦欢鍐呭锛屾彁鍙栧満鏅粨鏋勪緵鍚庣画瑙ｆ瀽銆? +
    "LLM 搴旀牴鎹繑鍥炵殑鍓ф湰鏂囨湰锛岃嚜琛岃В鏋愬嚭缁撴瀯鍖栫殑 scene_data JSON锛? +
    "鐒跺悗鐢ㄥ唴缃?write 宸ュ叿淇濆瓨銆?,
  args: {
    script_file: tool.schema.string().describe(".md 鍓ф湰鏂囦欢璺緞"),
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
      existingChars.length > 0 ? `\n宸插瓨鍦ㄨ鑹茶瀹氾紙鑻ュ墽鏈腑鐨勮鑹蹭笌浠ヤ笅鍚屽悕锛屽繀椤讳娇鐢ㄥ凡鏈?ID锛屼笉寰楁柊寤猴級锛歕n${existingChars.map(s => `- ${s}`).join("\n")}\n` : "",
      existingScenes.length > 0 ? `\n宸插瓨鍦ㄥ満鏅瀹氾紙鑻ュ墽鏈腑鐨勫満鏅笌浠ヤ笅鍚屽悕锛屽繀椤讳娇鐢ㄥ凡鏈夊悕绉帮紝涓嶅緱鏂板缓锛夛細\n${existingScenes.map(s => `- ${s}`).join("\n")}\n` : "",
      existingProps.length > 0 ? `\n宸插瓨鍦ㄩ亾鍏疯瀹氾紙鑻ュ墽鏈腑鐨勯亾鍏蜂笌浠ヤ笅鍚屽悕锛屽繀椤讳娇鐢ㄥ凡鏈夊悕绉帮紝涓嶅緱鏂板缓锛夛細\n${existingProps.map(s => `- ${s}`).join("\n")}\n` : "",
    ].filter(Boolean).join("");

    try {
      const content = await fs.readFile(filePath, "utf-8");
      return [
        `鍓ф湰鏂囦欢宸茶鍙栵紙${content.length} 瀛楃锛夈€俙,
        existingText,
        `璇疯В鏋愪互涓嬪墽鏈唴瀹癸紝鎻愬彇缁撴瀯鍖?JSON锛宍,
        `鐒跺悗鐢ㄥ唴缃?write 宸ュ叿灏嗙粨鏋滀繚瀛樺埌锛?{sceneDataPath}`,
        ``,
        PARSE_SCRIPT_SCHEMA,
        ``,
        `鍓ф湰鍐呭锛歚,
        content,
      ].join("\n");
    } catch (err) {
      return `璇诲彇鍓ф湰鏂囦欢澶辫触: ${err}`;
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

### Task 6: Tool 鈥?generate_character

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
    "涓鸿鑹茬敓鎴愯瀹氭枃浠讹紙.md锛夛紝鍖呭惈鍥哄畾鐗瑰緛銆侀粯璁ゆ湇瑁呭拰鍙傝€冨浘鎻愮ず璇嶃€傚鏋滆鑹插凡瀛樺湪鍒欒烦杩囥€? +
    "LLM 闇€瑕佷粠 scene_data.json 涓彁鍙栬鑹茬殑澶栬矊鍜屾湇瑁呬俊鎭悗璋冪敤姝ゅ伐鍏枫€?,
  args: {
    novel_name: tool.schema.string().describe("灏忚鍚嶇О"),
    name: tool.schema.string().describe("瑙掕壊鍚?),
    fixed_features: tool.schema.string().describe("鍥哄畾澶栬矊鐗瑰緛锛堝勾榫勩€佷綋鍨嬨€佸彂鍨嬨€佽劯鍨嬨€佽偆鑹茬瓑涓嶅彲鍙樺璨岋級"),
    default_clothing: tool.schema.string().describe("榛樿鏈嶈鎻忚堪"),
  },
  async execute(params) {
    const novelName = params.novel_name;
    const name = params.name;
    const fixedFeatures = params.fixed_features;
    const defaultClothing = params.default_clothing;

    const progress = await loadProgress(novelName);

    const existing = progress.established_characters.find(c => c.name === name);
    if (existing) {
      return `瑙掕壊 ${name} 宸插瓨鍦細${existing.id}锛屾枃浠讹細${existing.file}锛岃烦杩囧垱寤恒€俙;
    }

    const idNum = progress.next_id.characters;
    const id = `characters${String(idNum).padStart(3, "0")}`;

    const content = [
      `# ${name}`,
      ``,
      `## 鍥哄畾鐗瑰緛`,
      fixedFeatures,
      ``,
      `## 榛樿鏈嶈`,
      defaultClothing,
      ``,
      `## 鍙傝€冨浘鎻愮ず璇峘,
      `鐪熶汉鍐欏疄椋庢牸锛?{fixedFeatures}锛?{defaultClothing}锛岃嚜鐒舵闈㈣〃鎯咃紝鐧借壊绾噣鑳屾櫙锛宍,
      `鍖呭惈姝ｉ潰鍏ㄨ韩銆佷晶闈㈠叏韬€佽儗闈㈠叏韬強姝ｉ潰鑴搁儴鐗瑰啓锛岃嚜鐒跺厜褰盽,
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

    return `瑙掕壊 ${name} 璁惧畾宸茬敓鎴愶細${id}\n鏂囦欢锛?{outputPath}\n鎻愮ず璇嶅彲鐩存帴澶嶅埗鍒板嵆姊?鍙伒鐢熸垚鍙傝€冨浘`;
  },
});
```

- [ ] **Step 2: Commit**

```bash
git add src/tools/generate-character.ts
git commit -m "feat: add generate_character tool"
```

---

### Task 7: Tool 鈥?generate_scene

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
    "涓哄満鏅敓鎴愯瀹氭枃浠讹紙.md锛夛紝鍖呭惈绌洪棿鎻忚堪鍜屽弬鑰冨浘鎻愮ず璇嶃€傚鏋滃満鏅凡瀛樺湪鍒欒烦杩囥€?,
  args: {
    novel_name: tool.schema.string().describe("灏忚鍚嶇О"),
    location_name: tool.schema.string().describe("鍦扮偣鍚嶇О"),
    spatial_description: tool.schema.string().describe("绌洪棿鎻忚堪锛堝乏渚с€佸彸渚с€佷腑鏅€佸墠鏅殑鐗╃悊瀹炰綋鎻忚堪锛岀敤閫楀彿鍒嗛殧锛?),
  },
  async execute(params) {
    const novelName = params.novel_name;
    const locationName = params.location_name;
    const spatialDesc = params.spatial_description;

    const progress = await loadProgress(novelName);

    const existing = progress.established_scenes.find(s => s.name === locationName);
    if (existing) {
      return `鍦烘櫙 ${locationName} 宸插瓨鍦細${existing.id}锛屾枃浠讹細${existing.file}锛岃烦杩囧垱寤恒€俙;
    }

    const idNum = progress.next_id.scenes;
    const id = `scenes${String(idNum).padStart(3, "0")}`;

    const content = [
      `# ${locationName}`,
      ``,
      `## 绌洪棿鎻忚堪`,
      spatialDesc,
      ``,
      `## 鍙傝€冨浘鎻愮ず璇峘,
      `鐪熶汉鍐欏疄鎽勫奖椋庢牸锛岃嚜鐒跺厜锛屾棤浜虹墿锛?{locationName}鐨勫叏鏅繙鏅暅澶达紝`,
      `鍦烘櫙锛?{spatialDesc}锛岀敾闈㈡竻鏅帮紝楂樺垎杈ㄧ巼锛屾棤浜虹墿鏃犳按鍗癭,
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

    return `鍦烘櫙 ${locationName} 璁惧畾宸茬敓鎴愶細${id}\n鏂囦欢锛?{outputPath}\n鎻愮ず璇嶅彲鐩存帴澶嶅埗鍒板嵆姊?鍙伒鐢熸垚鍦烘櫙搴曞浘`;
  },
});
```

- [ ] **Step 2: Commit**

```bash
git add src/tools/generate-scene.ts
git commit -m "feat: add generate_scene tool"
```

---

### Task 8: Tool 鈥?generate_prop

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
    "涓洪亾鍏风敓鎴愯瀹氭枃浠讹紙.md锛夛紝鍖呭惈澶栬鎻忚堪鍜屽弬鑰冨浘鎻愮ず璇嶃€傚鏋滈亾鍏峰凡瀛樺湪鍒欒烦杩囥€?,
  args: {
    novel_name: tool.schema.string().describe("灏忚鍚嶇О"),
    name: tool.schema.string().describe("閬撳叿鍚嶇О"),
    description: tool.schema.string().describe("閬撳叿澶栬鎻忚堪锛堟潗璐ㄣ€侀鑹层€佸昂瀵哥瓑锛?),
  },
  async execute(params) {
    const novelName = params.novel_name;
    const name = params.name;
    const description = params.description;

    const progress = await loadProgress(novelName);

    const existing = progress.established_props.find(p => p.name === name);
    if (existing) {
      return `閬撳叿 ${name} 宸插瓨鍦細${existing.id}锛屾枃浠讹細${existing.file}锛岃烦杩囧垱寤恒€俙;
    }

    const idNum = progress.next_id.props;
    const id = `prop${String(idNum).padStart(3, "0")}`;

    const content = [
      `# ${name}`,
      ``,
      `## 鎻忚堪`,
      description,
      ``,
      `## 鍙傝€冨浘鎻愮ず璇峘,
      `${description}锛岀櫧鑹茬函鍑€鑳屾櫙锛岄珮缁嗚妭锛岀湡浜哄啓瀹為鏍硷紝鑷劧鍏塦,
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

    return `閬撳叿 ${name} 璁惧畾宸茬敓鎴愶細${id}\n鏂囦欢锛?{outputPath}\n鎻愮ず璇嶅彲鐩存帴澶嶅埗鍒板嵆姊?鍙伒鐢熸垚閬撳叿鍙傝€冨浘`;
  },
});
```

- [ ] **Step 2: Commit**

```bash
git add src/tools/generate-prop.ts
git commit -m "feat: add generate_prop tool"
```

---

### Task 9: Tool 鈥?direct_storyboard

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
銆愬垎闀滄彁绀鸿瘝鍐欎綔瑙勫垯銆?
姣忎釜 panel 鐨勬彁绀鸿瘝鏄敤浜庡彲鐏礎I/鍗虫ⅵAI鐢熸垚瑙嗛鐨勬枃鏈弿杩般€?
1. 瑙掕壊寮曠敤鏍煎紡锛氫娇鐢ㄣ€恈haractersXXX銆戞爣璁板紩鐢ㄨ鑹诧紝濡傘€恈haracters001銆戠┛鐧借壊T鎭ょ殑鐢风敓
2. 鍦烘櫙寮曠敤鏍煎紡锛氫娇鐢ㄣ€恠cenesXXX銆戞爣璁板紩鐢ㄥ満鏅紝濡傞潰瀵归暅澶村湪銆恠cenes001銆戣蛋寤婄紦姝ヨ蛋鍚戞姤鍒板彴
3. 閬撳叿寮曠敤鏍煎紡锛氫娇鐢ㄣ€恜ropXXX銆戞爣璁板紩鐢ㄩ亾鍏凤紝濡傚井寰话澶存湜鍚戠煶纰戙€恜rop001銆?4. 澶氳鑹叉椂姣忎釜瑙掕壊鍓嶉兘瑕佸姞瀵瑰簲鏍囪锛屾柟渚跨敤鎴锋墜鍔ㄥ尮閰嶅弬鑰冨浘

銆愭彁绀鸿瘝鍐欎綔瑕佺礌銆?- 瑙掕壊锛氱敤鏍囪+鏈嶈/鍔ㄤ綔鎸囦唬锛堝銆屻€恈haracters001銆戠┛鐧借壊T鎭よ儗鍗曡偐鍖呯殑鐢风敓銆嶏級
- 鏈嶈锛氫娇鐢ㄥ綋鍓?beat 鐨勬湇瑁呮弿杩帮紙鍙兘涓庤鑹查粯璁や笉鍚岋級
- 鍔ㄤ綔/琛ㄦ儏锛氱畝娲佹弿杩板姩鎬佸彉鍖栵紙濡傘€岀紦姝ヨ蛋鍚戙€嶃€岃〃鎯呬粠濂藉杞负鐤戞儜銆嶏級
- 鑳屾櫙锛氭牴鎹満鏅幆澧冩弿杩?- 鏃犺鑹?panel锛氱洿鎺ユ弿杩扮敾闈㈠唴瀹?
銆愮姝€戜笉瑕佸啓鐢诲箙姣斾緥锛堢敤鎴峰湪AI骞冲彴閫夋嫨锛?
銆愭櫙鍒娇鐢ㄨ鍒欍€?- 寤虹珛闀滃ご beat锛堥涓?beat 鎴栬鑹插垪琛ㄥ彉鍖栵級锛氱 1 寮?panel 鐢ㄥ叏鏅?杩滄櫙
- 闈炲缓绔嬮暅澶?beat锛氭墍鏈?panel 鐢ㄨ繎鏅?鐗瑰啓

銆愬垎闀滄暟閲忚鍒欍€憄anel_count 鍙兘鏄?1銆?銆?锛?- 1 寮狅細绾繃鍦恒€佹棤鍙拌瘝
- 4 寮狅細绠€鍗曞姩浣溿€佸皯閲忓彴璇?- 6 寮狅細澶氬彴璇嶃€佸瑙掕壊浜や簰

銆愭椂闀胯鍒欍€?- 鍏ㄦ櫙/杩滄櫙锛?-6绉?- 杩戞櫙锛?-4绉?- 鐗瑰啓锛?-2绉?
銆愯緭鍑烘牸寮忋€戞瘡涓?panel 鏍煎紡锛?## Panel N锛堟櫙鍒?路 X绉掞級
銆愯鑹叉爣璁般€戣鑹插姩浣滆〃鎯呮弿杩帮紝鍦ㄣ€愬満鏅爣璁般€戝満鏅腑鍋氫粈涔堬紝鐩稿叧銆愰亾鍏锋爣璁般€戦亾鍏枫€?
**娑夊強锛?* 鏍囪鍒楄〃(瀵瑰簲瑙掕壊/鍦烘櫙/閬撳叿鍚?
**鏅埆锛?* 鏅埆
**鏃堕暱锛?* X绉?
鍗曡鑹叉椂涓嶉渶瑕佸湪鎻忚堪涓姞鏍囪鍓嶇紑锛屽彧鍦?*娑夊強**涓垪鍑恒€?
銆愮姝娇鐢ㄨ繖浜涜瘝銆戜晶闈㈠厜銆侀槾褰变腑銆佸厜绾垮亸鍐枫€佹皼鍥村亸鏆椼€侀粦鏆?銆愮姝€戝瓧绗︿覆涓笉寰楀嚭鐜拌嫳鏂囧弻寮曞彿锛岀敤銆屻€嶆浛浠;

export const directStoryboardTool = tool({
  description:
    "鏍规嵁 scene_data.json 涓殑鍗曚釜 beat 鏁版嵁锛岃璁¤ beat 鐨勫垎闀滐紝杈撳嚭 Markdown 鏍煎紡鐨勫垎闀滆剼鏈€? +
    "姣忎釜 panel 鍖呭惈鍙洿鎺ョ敤浜庡彲鐏礎I/鍗虫ⅵAI鐨勮棰戠敓鎴愭彁绀鸿瘝锛屼娇鐢ㄣ€恈haractersXXX銆戙€恠cenesXXX銆戙€恜ropXXX銆戞爣璁板紩鐢ㄨ祫婧愩€?,
  args: {
    novel_name: tool.schema.string().describe("灏忚鍚嶇О"),
    episode_num: tool.schema.number().describe("闆嗘暟缂栧彿"),
    scene_json: tool.schema.string().describe("scene_data.json 鏂囦欢璺緞"),
    scene_id: tool.schema.string().describe("瑕佸鐞嗙殑鍦烘櫙 ID锛堝 'scene_01'锛?),
    beat_num: tool.schema.number().describe("瑕佸鐞嗙殑 beat 缂栧彿"),
    script_file: tool.schema.string().optional().describe("鍓ф湰鏂囦欢璺緞锛堢敤浜庢煡鎵惧彴璇嶅拰瑙嗚缁嗚妭锛?),
    prev_panels_file: tool.schema.string().optional().describe("涓婁竴闆嗘煇涓?panels 鏂囦欢璺緞锛堥鏍煎弬鑰冿級"),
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
      if (!scene) return `鏈壘鍒板満鏅?${targetSceneId}`;

      const beats: any[] = scene.beats ?? [];
      const beat = beats.find((b: any) => b.num === targetBeatNum);
      if (!beat) return `鏈壘鍒?beat ${targetBeatNum}`;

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
            characterRefText += `\n瑙掕壊 ${c.name}锛?{info.id}锛夎瀹氾細\n${content}\n`;
          } catch { /* */ }
        }
      }

      let sceneRefText = "";
      const sceneInfo = sceneMap.get(scene.location);
      if (sceneInfo) {
        try {
          const filePath = path.join(novelDir, sceneInfo.file);
          const content = await fs.readFile(filePath, "utf-8");
          sceneRefText = `\n褰撳墠鍦烘櫙 ${scene.location}锛?{sceneInfo.id}锛夎瀹氾細\n${content}\n`;
        } catch { /* */ }
      }

      let propRefText = "";
      for (const propName of (beat.props ?? [])) {
        const pInfo = propMap.get(propName);
        if (pInfo) {
          try {
            const filePath = path.join(novelDir, pInfo.file);
            const content = await fs.readFile(filePath, "utf-8");
            propRefText += `\n閬撳叿 ${propName}锛?{pInfo.id}锛夎瀹氾細\n${content}\n`;
          } catch { /* */ }
        }
      }

      let styleRefText = "";
      if (params.prev_panels_file) {
        try {
          const content = await fs.readFile(params.prev_panels_file, "utf-8");
          styleRefText = `\n涓婁竴闆嗗垎闀滈鏍煎弬鑰冿細\n${content}\n璇蜂繚鎸佺被浼肩殑鍙欎簨鑺傚鍜岄暅澶磋瑷€椋庢牸銆俓n`;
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
        `鍦烘櫙鏁版嵁宸茶鍙栥€俙,
        ``,
        `璇蜂负璇?beat 璁捐鍒嗛暅锛岀洿鎺ヨ緭鍑?Markdown 鏍煎紡鐨勫垎闀滆剼鏈€俙,
        ``,
        `鍦烘櫙淇℃伅锛?{scene.location}锛?{scene.scene_type}锛塦,
        `璇?beat 鏄?{isEstablishing ? "寤虹珛闀滃ご beat锛堢 1 寮?panel 鐢ㄥ叏鏅垨杩滄櫙锛? : "闈炲缓绔嬮暅澶?beat锛堟墍鏈?panel 涓€寰嬬敤杩戞櫙鎴栫壒鍐欙級"}`,
        ``,
        characterRefText,
        sceneRefText,
        propRefText,
        styleRefText,
        `Beat 鏁版嵁锛歚,
        JSON.stringify(beatData, null, 2),
        ``,
        `瑙掕壊鏈嶈鍙傝€冿細`,
        ...(chars.map((c: any) => `${c.name}锛?{c.clothing ?? "鏈寚瀹?}`)),
        ``,
        STORYBOARD_RULES,
        ``,
        `杈撳嚭鏂囦欢璺緞锛?{outputPath}`,
        `璇风敤鍐呯疆 write 宸ュ叿淇濆瓨鍒拌璺緞銆俙,
      ].join("\n");
    } catch (err) {
      return `璇诲彇鍦烘櫙鏁版嵁澶辫触: ${err}`;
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

### Task 10: Tool 鈥?save_episode_meta

**Files:**
- Create: `src/tools/save-episode-meta.ts`

- [ ] **Step 1: Create save-episode-meta.ts**

```typescript
import fs from "node:fs/promises";
import { tool } from "@opencode-ai/plugin";
import { novelPaths } from "../utils/paths.js";

export const saveEpisodeMetaTool = tool({
  description:
    "鐢熸垚鏈泦鐨?episode_meta.json 骞舵洿鏂版敼缂栬繘搴︺€? +
    "姹囨€绘湰闆嗕娇鐢ㄧ殑瑙掕壊/鍦烘櫙/閬撳叿锛堝惈 is_new 鏍囪鍜屽搴?ID锛夛紝鎻愬彇 hooks銆?,
  args: {
    novel_name: tool.schema.string().describe("灏忚鍚嶇О"),
    episode_num: tool.schema.number().describe("闆嗘暟缂栧彿"),
    title: tool.schema.string().describe("鏈泦鏍囬"),
    source_chapters: tool.schema.string().describe("鏀圭紪鐨勭珷鑺傚彿鍒楄〃锛孞SON 鏁扮粍"),
    characters: tool.schema.string().describe("瑙掕壊鍒楄〃锛孞SON 鏁扮粍 [{name, id, is_new, setting_file}]"),
    scenes: tool.schema.string().describe("鍦烘櫙鍒楄〃锛孞SON 鏁扮粍 [{name, id, is_new, setting_file}]"),
    props: tool.schema.string().describe("閬撳叿鍒楄〃锛孞SON 鏁扮粍 [{name, id, is_new, setting_file}]"),
    hooks: tool.schema.string().describe("鏈泦鏈熬鎮康锛孞SON 鏁扮粍"),
    summary: tool.schema.string().describe("鏈泦鍓ф儏鎽樿"),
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
      return `JSON 瑙ｆ瀽澶辫触: ${err}`;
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
        `episode_meta.json 宸蹭繚瀛? ${metaPath}`,
        `鏈泦瑙掕壊: ${characters.length}锛堟柊 ${characters.filter((c: any) => c.is_new).length}锛塦,
        `鏈泦鍦烘櫙: ${scenes.length}锛堟柊 ${scenes.filter((s: any) => s.is_new).length}锛塦,
        `鏈泦閬撳叿: ${props.length}锛堟柊 ${props.filter((p: any) => p.is_new).length}锛塦,
        `鎮康閽╁瓙: ${hooks.join("; ") || "鏃?}`,
        `鏀圭紪杩涘害宸叉洿鏂癭,
      ].join("\n");
    } catch (err) {
      return `鍏冩暟鎹繚瀛樺け璐? ${err}`;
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

### Task 11: Global Style Control

**Files:**
- Create: `src/utils/style.ts`
- Create: `src/tools/init-novel-style.ts`
- Modify: `src/utils/paths.ts` 鈥?add `globalStyle` path

- [ ] **Step 1: Create style.ts utility**

Provides `readGlobalStyle(novelName)` and `styleToPromptContext(style)` for all tools to use. Contains `GlobalStyle` interface and `DEFAULT_STYLE` with sensible defaults (鐪熶汉鍐欏疄鎽勫奖).

- [ ] **Step 2: Add globalStyle path to paths.ts**

```typescript
globalStyle: (novelName: string) =>
    path.join(PATHS.workspace, novelName, "鍏ㄥ眬椋庢牸璁惧畾.json"),
```

- [ ] **Step 3: Create init-novel-style.ts tool**

Tool `init_novel_style`: creates or updates `鍏ㄥ眬椋庢牸璁惧畾.json`. All fields optional 鈥?only updates what's provided, keeps existing values for the rest. Returns current full config after save.

- [ ] **Step 4: Update generate-character/scene/prop to read style**

Each tool calls `readGlobalStyle(novelName)` and uses `style.character_art_style` / `scene_art_style` / `prop_art_style` + `custom_prompt_prefix/suffix` to build prompts instead of hardcoded "鐪熶汉鍐欏疄椋庢牸".

- [ ] **Step 5: Update direct-storyboard to inject style context**

Calls `readGlobalStyle` + `styleToPromptContext` and prepends the full style context before the beat data in the returned prompt.

- [ ] **Step 6: Update scan-novel to inject style into script generation**

Calls `readGlobalStyle` + `styleToPromptContext` and adds a `== 鍏ㄥ眬椋庢牸璁惧畾 ==` section between progress and chapter list.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: add global style control"
```

---

### Task 12: Plugin Entry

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

### Task 13: Commands

**Files:**
- Create: `src/commands/story-solo.md`
- Create: `src/commands/story-custom.md`
- Create: `src/commands/story-status.md`

- [ ] **Step 1: Create story-solo.md**

```markdown
---
description: 鍏ㄨ嚜鍔ㄥ皬璇存敼缂栨祦姘寸嚎锛堝墽鏈啋瑙ｆ瀽鈫掕瀹氣啋鍒嗛暅锛?subtask: true
---

浣犳槸涓€涓煭鍓ф敼缂栨祦姘寸嚎鎵ц鍣ㄣ€傝鎸夐『搴忔墽琛屼互涓嬮樁娈碉紝浣跨敤鎻愪緵鐨勫伐鍏峰畬鎴愬皬璇村埌鍒嗛暅鐨勫畬鏁存敼缂栵細

**灏忚鍚嶇О锛?* $ARGUMENTS

**鎵ц娴佺▼锛?*

1. **Stage A 鈥?鍓ф湰鍒涗綔**
   - 璋冪敤 scan_novel锛屽弬鏁?novel_name="$ARGUMENTS"
   - 鏍规嵁杩斿洖鐨勭珷鑺傚唴瀹瑰拰鏀圭紪鍘熷垯锛岀敓鎴愪竴闆嗗畬鏁寸殑鐭墽鍓ф湰
   - 璋冪敤 save_script 淇濆瓨鍓ф湰

2. **Stage B 鈥?鍓ф湰瑙ｆ瀽**
   - 璋冪敤 parse_script锛屽弬鏁?script_file 涓?save_script 杩斿洖鐨勫墽鏈矾寰?   - 鏍规嵁杩斿洖鐨勬牸寮忚鑼冿紝灏嗗墽鏈В鏋愪负 scene_data.json
   - 鐢ㄥ唴缃?write 宸ュ叿淇濆瓨鍒?parse_script 鎸囧畾鐨勮矾寰?
3. **Stage C 鈥?璧勬簮璁惧畾鐢熸垚**
   - 璇诲彇 scene_data.json锛屾彁鍙栨墍鏈夎鑹层€佸満鏅€侀亾鍏?   - 瀵规瘮鏀圭紪杩涘害涓殑宸叉湁璧勬簮锛屽彧鐢熸垚鏂板鐨勶細
     - 璋冪敤 generate_character 鐢熸垚鏂拌鑹茶瀹?     - 璋冪敤 generate_scene 鐢熸垚鏂板満鏅瀹?     - 璋冪敤 generate_prop 鐢熸垚鏂伴亾鍏疯瀹?
4. **Stage D 鈥?鍒嗛暅瀵兼紨**
   - 閬嶅巻 scene_data.json 涓殑姣忎釜 scene 鐨勬瘡涓?beat
   - 瀵规瘡涓?beat 璋冪敤 direct_storyboard 鐢熸垚鍒嗛暅鑴氭湰
   - 鐢ㄥ唴缃?write 宸ュ叿淇濆瓨 panels Markdown 鏂囦欢

5. **Stage E 鈥?鍏冩暟鎹繚瀛?*
   - 璋冪敤 save_episode_meta 淇濆瓨鏈泦鍏冩暟鎹苟鏇存柊鏀圭紪杩涘害

瀹屾垚鍚庢眹鎶ワ細鐢熸垚浜嗗摢浜涙枃浠讹紝鏂板浜嗗摢浜涜鑹?鍦烘櫙/閬撳叿锛屾湰闆嗘偓蹇垫槸浠€涔堛€?```

- [ ] **Step 2: Create story-custom.md**

```markdown
---
description: 鍒嗘灏忚鏀圭紪锛堟瘡闃舵鏆傚仠纭锛?---

浣犳槸涓€涓煭鍓ф敼缂栧姪鎵嬨€傜敤鎴蜂細鍛婅瘔浣犲皬璇村悕绉板拰瑕佹墽琛屽摢涓樁娈点€?
**灏忚鍚嶇О锛?* $1
**鎵ц闃舵锛?* $2

鍙敤闃舵锛?- A: 鍓ф湰鍒涗綔锛坰can_novel 鈫?save_script锛?- B: 鍓ф湰瑙ｆ瀽锛坧arse_script 鈫?scene_data.json锛?- C: 璧勬簮璁惧畾锛坓enerate_character/scene/prop锛?- D: 鍒嗛暅瀵兼紨锛坉irect_storyboard 鈫?panels/*.md锛?- E: 鍏冩暟鎹繚瀛橈紙save_episode_meta锛?
璇锋墽琛岀敤鎴锋寚瀹氱殑闃舵锛屽畬鎴愬悗姹囨姤缁撴灉骞剁瓑寰呬笅涓€姝ユ寚浠ゃ€?```

- [ ] **Step 3: Create story-status.md**

```markdown
---
description: 鏌ョ湅灏忚鏀圭紪杩涘害
agent: plan
---

璇疯鍙?workspace/ 鐩綍涓嬫墍鏈夊皬璇寸殑 鏀圭紪杩涘害.json 鏂囦欢锛屾眹鎬诲睍绀猴細
- 姣忛儴灏忚鐨勫悕绉般€佸凡鏀圭紪闆嗘暟銆佷笅涓€闆嗕俊鎭?- 宸插缓绔嬬殑瑙掕壊锛堝惈 ID锛夈€佸満鏅紙鍚?ID锛夈€侀亾鍏凤紙鍚?ID锛?- 褰撳墠鎮康閽╁瓙
- 涓嬩竴闆嗗皢浠庣鍑犵珷寮€濮?
鐢ㄦ埛鎸囧畾鐨勫皬璇村悕绉帮細$ARGUMENTS锛堝鏋滀负绌哄垯灞曠ず鎵€鏈夛級
```

- [ ] **Step 4: Copy commands to .opencode/commands/ (for local testing)**

The commands need to be placed in `.opencode/commands/` relative to the user's project. For distribution, they can be documented in README or copied manually.

- [ ] **Step 5: Commit**

```bash
git add src/commands/
git commit -m "feat: add slash commands"
```

---

### Task 14: Integration & Typecheck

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

