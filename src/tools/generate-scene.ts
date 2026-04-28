import fs from "node:fs/promises";
import { tool } from "@opencode-ai/plugin";
import { novelPaths } from "../utils/paths.js";

async function updateProgress(novelName: string, updater: (progress: any) => void) {
  const progressPath = novelPaths.progress(novelName);
  const progress = JSON.parse(await fs.readFile(progressPath, "utf-8"));
  updater(progress);
  await fs.writeFile(progressPath, JSON.stringify(progress, null, 4), "utf-8");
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

    const progressPath = novelPaths.progress(novelName);
    const progress = JSON.parse(await fs.readFile(progressPath, "utf-8"));

    const existing = (progress.established_scenes ?? []).find((s: any) => s.name === locationName);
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
      `真人写实摄影风格，自然光，无人物，${locationName}的全景远景镜头，场景：${spatialDesc}，画面清晰，高分辨率，无人物无水印`,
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

    return `场景 ${locationName} 设定已生成：${id}\n文件：${outputPath}\n提示词可直接复制到即梦/可灵生成场景底图`;
  },
});
