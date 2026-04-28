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
    let sourceChapters: number[];

    try {
      characters = JSON.parse(params.characters);
      scenes = JSON.parse(params.scenes);
      props = JSON.parse(params.props);
      hooks = JSON.parse(params.hooks);
      sourceChapters = JSON.parse(params.source_chapters);
    } catch (err) {
      return `JSON 解析失败: ${err}`;
    }

    try {
      const episodeMeta = {
        episode: episodeNum,
        title: params.title,
        source_chapters: sourceChapters,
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
