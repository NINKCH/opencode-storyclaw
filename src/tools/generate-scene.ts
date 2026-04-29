import fs from "node:fs/promises";
import { tool } from "@opencode-ai/plugin";
import { novelPaths } from "../utils/paths.js";
import { readGlobalStyle } from "../utils/style.js";

async function updateProgress(novelName: string, updater: (progress: any) => void) {
  const progressPath = novelPaths.progress(novelName);
  const progress = JSON.parse(await fs.readFile(progressPath, "utf-8"));
  updater(progress);
  await fs.writeFile(progressPath, JSON.stringify(progress, null, 4), "utf-8");
}

export const generateSceneTool = tool({
  description:
    "为场景生成设定文件（.md），包含空间描述和参考图提示词。如果场景已存在则跳过。" +
    "自动读取全局风格设定，提示词风格与项目整体保持一致。",
  args: {
    novel_name: tool.schema.string().describe("小说名称"),
    location_name: tool.schema.string().describe("地点名称"),
    spatial_description: tool.schema.string().describe("空间描述（左侧、右侧、中景、前景的物理实体描述，用逗号分隔）"),
  },
  async execute(params) {
    const novelName = params.novel_name;
    const locationName = params.location_name;
    const spatialDesc = params.spatial_description;
    const style = await readGlobalStyle(novelName);

    const progressPath = novelPaths.progress(novelName);
    const progress = JSON.parse(await fs.readFile(progressPath, "utf-8"));

    const existing = (progress.established_scenes ?? []).find((s: any) => s.name === locationName);
    if (existing) {
      return `场景 ${locationName} 已存在：${existing.id}，文件：${existing.file}，跳过创建。`;
    }

    const idNum = progress.next_id.scenes;
    const id = `scenes${String(idNum).padStart(3, "0")}`;

    const promptParts: string[] = [];
    if (style.custom_prompt_prefix) promptParts.push(style.custom_prompt_prefix);
    promptParts.push(style.scene_art_style);
    promptParts.push(style.lighting);
    promptParts.push("无人物");
    promptParts.push(`${locationName}的全景远景镜头，场景：${spatialDesc}`);
    promptParts.push("画面清晰，高分辨率，无人物无水印");
    if (style.custom_prompt_suffix) promptParts.push(style.custom_prompt_suffix);

    const promptText = promptParts.join("，");

    const content = [
      `# ${locationName}`,
      ``,
      `## 空间描述`,
      spatialDesc,
      ``,
      `## 参考图提示词`,
      promptText,
    ].join("\n");

    const outputDir = novelPaths.scenesDir(novelName);
    await fs.mkdir(outputDir, { recursive: true });

    const outputPath = novelPaths.sceneFile(novelName, id, locationName);
    await fs.writeFile(outputPath, content, "utf-8");

    await updateProgress(novelName, (p: any) => {
      p.established_scenes = p.established_scenes ?? [];
      p.established_scenes.push({ name: locationName, id, file: `scenes/${id}-${locationName}.md` });
      p.next_id.scenes = idNum + 1;
    });

    return `场景 ${locationName} 设定已生成：${id}\n文件：${outputPath}\n风格：${style.visual_style}\n提示词可直接复制到${style.target_platform}生成场景底图`;
  },
});
