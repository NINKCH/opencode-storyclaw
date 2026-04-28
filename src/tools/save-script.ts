import fs from "node:fs/promises";
import { tool } from "@opencode-ai/plugin";
import { novelPaths } from "../utils/paths.js";

function extractEpisodeMetadata(scriptText: string, fallbackTitle: string) {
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
  established_characters: any[];
  established_scenes: any[];
  established_props: any[];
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
