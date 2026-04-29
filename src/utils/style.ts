import fs from "node:fs/promises";
import { novelPaths } from "../utils/paths.js";

export interface GlobalStyle {
  visual_style: string;
  color_tone: string;
  lighting: string;
  atmosphere: string;
  character_art_style: string;
  scene_art_style: string;
  prop_art_style: string;
  target_platform: string;
  video_style: string;
  forbidden_words: string[];
  custom_prompt_prefix: string;
  custom_prompt_suffix: string;
  notes: string;
}

export const DEFAULT_STYLE: GlobalStyle = {
  visual_style: "真人写实摄影",
  color_tone: "自然色调",
  lighting: "自然光",
  atmosphere: "写实生活化",
  character_art_style: "真人写实风格，像真实照片一样",
  scene_art_style: "真人写实摄影风格",
  prop_art_style: "高细节，真人写实风格",
  target_platform: "可灵AI/即梦AI",
  video_style: "真人实拍质感",
  forbidden_words: ["卡通", "漫画", "简笔画", "动漫", "手绘", "插画"],
  custom_prompt_prefix: "",
  custom_prompt_suffix: "自然光影",
  notes: "",
};

export async function readGlobalStyle(novelName: string): Promise<GlobalStyle> {
  try {
    const content = await fs.readFile(novelPaths.globalStyle(novelName), "utf-8");
    return { ...DEFAULT_STYLE, ...JSON.parse(content) };
  } catch {
    return { ...DEFAULT_STYLE };
  }
}

export function styleToPromptContext(style: GlobalStyle): string {
  const lines = [
    `## 全局风格设定（所有生成内容必须遵守）`,
    ``,
    `- 视觉风格：${style.visual_style}`,
    `- 色调：${style.color_tone}`,
    `- 光线：${style.lighting}`,
    `- 整体氛围：${style.atmosphere}`,
    `- 角色美术风格：${style.character_art_style}`,
    `- 场景美术风格：${style.scene_art_style}`,
    `- 道具美术风格：${style.prop_art_style}`,
    `- 目标平台：${style.target_platform}`,
    `- 视频风格：${style.video_style}`,
  ];
  if (style.forbidden_words.length > 0) {
    lines.push(`- 禁止使用的风格词：${style.forbidden_words.join("、")}`);
  }
  if (style.custom_prompt_prefix) {
    lines.push(`- 提示词固定前缀：${style.custom_prompt_prefix}`);
  }
  if (style.custom_prompt_suffix) {
    lines.push(`- 提示词固定后缀：${style.custom_prompt_suffix}`);
  }
  if (style.notes) {
    lines.push(`- 附加说明：${style.notes}`);
  }
  return lines.join("\n");
}
