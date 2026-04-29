import fs from "node:fs/promises";
import { tool } from "@opencode-ai/plugin";
import { novelPaths } from "../utils/paths.js";
import { DEFAULT_STYLE, type GlobalStyle } from "../utils/style.js";

export const initNovelStyleTool = tool({
  description:
    "初始化或更新小说的全局风格设定文件。控制所有角色/场景/道具提示词和分镜脚本的视觉风格。" +
    "首次改编前调用一次，后续可随时修改。修改后新生成的资源会使用新风格，已有资源需手动更新。",
  args: {
    novel_name: tool.schema.string().describe("小说名称"),
    visual_style: tool.schema.string().optional().describe("视觉风格，如：真人写实摄影、日系动画、3D动画、水彩插画、赛博朋克"),
    color_tone: tool.schema.string().optional().describe("色调，如：自然色调、冷色调、暖色调、高饱和度、黑白"),
    lighting: tool.schema.string().optional().describe("光线，如：自然光、电影光影、柔和光线、霓虹灯光"),
    atmosphere: tool.schema.string().optional().describe("整体氛围，如：写实生活化、暗黑悬疑、欢快明亮、史诗感、恐怖"),
    character_art_style: tool.schema.string().optional().describe("角色美术风格描述，用于角色参考图提示词"),
    scene_art_style: tool.schema.string().optional().describe("场景美术风格描述，用于场景底图提示词"),
    prop_art_style: tool.schema.string().optional().describe("道具美术风格描述，用于道具参考图提示词"),
    target_platform: tool.schema.string().optional().describe("目标生成平台，如：可灵AI、即梦AI、Midjourney"),
    video_style: tool.schema.string().optional().describe("视频生成风格，如：真人实拍质感、动画质感、电影质感"),
    forbidden_words: tool.schema.string().optional().describe("提示词中禁止使用的风格词，JSON 数组格式"),
    custom_prompt_prefix: tool.schema.string().optional().describe("所有提示词固定前缀（会自动加在开头）"),
    custom_prompt_suffix: tool.schema.string().optional().describe("所有提示词固定后缀（会自动加在末尾）"),
    notes: tool.schema.string().optional().describe("附加风格说明（LLM 生成时会参考）"),
  },
  async execute(params) {
    const novelName = params.novel_name;

    let existing: GlobalStyle = { ...DEFAULT_STYLE };
    try {
      const content = await fs.readFile(novelPaths.globalStyle(novelName), "utf-8");
      existing = { ...DEFAULT_STYLE, ...JSON.parse(content) };
    } catch { /* 新建 */ }

    if (params.visual_style !== undefined) existing.visual_style = params.visual_style;
    if (params.color_tone !== undefined) existing.color_tone = params.color_tone;
    if (params.lighting !== undefined) existing.lighting = params.lighting;
    if (params.atmosphere !== undefined) existing.atmosphere = params.atmosphere;
    if (params.character_art_style !== undefined) existing.character_art_style = params.character_art_style;
    if (params.scene_art_style !== undefined) existing.scene_art_style = params.scene_art_style;
    if (params.prop_art_style !== undefined) existing.prop_art_style = params.prop_art_style;
    if (params.target_platform !== undefined) existing.target_platform = params.target_platform;
    if (params.video_style !== undefined) existing.video_style = params.video_style;
    if (params.custom_prompt_prefix !== undefined) existing.custom_prompt_prefix = params.custom_prompt_prefix;
    if (params.custom_prompt_suffix !== undefined) existing.custom_prompt_suffix = params.custom_prompt_suffix;
    if (params.notes !== undefined) existing.notes = params.notes;
    if (params.forbidden_words !== undefined) {
      try {
        existing.forbidden_words = JSON.parse(params.forbidden_words);
      } catch { /* 保持原值 */ }
    }

    const outputPath = novelPaths.globalStyle(novelName);
    await fs.mkdir(novelPaths.workspaceDir(novelName), { recursive: true });
    await fs.writeFile(outputPath, JSON.stringify(existing, null, 4), "utf-8");

    return [
      `全局风格设定已保存: ${outputPath}`,
      ``,
      `当前设定：`,
      `  视觉风格：${existing.visual_style}`,
      `  色调：${existing.color_tone}`,
      `  光线：${existing.lighting}`,
      `  氛围：${existing.atmosphere}`,
      `  角色风格：${existing.character_art_style}`,
      `  场景风格：${existing.scene_art_style}`,
      `  道具风格：${existing.prop_art_style}`,
      `  视频风格：${existing.video_style}`,
      existing.custom_prompt_prefix ? `  提示词前缀：${existing.custom_prompt_prefix}` : "",
      existing.custom_prompt_suffix ? `  提示词后缀：${existing.custom_prompt_suffix}` : "",
      existing.forbidden_words.length > 0 ? `  禁止词：${existing.forbidden_words.join("、")}` : "",
      existing.notes ? `  附加说明：${existing.notes}` : "",
    ].filter(Boolean).join("\n");
  },
});
