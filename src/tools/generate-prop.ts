import fs from "node:fs/promises";
import { tool } from "@opencode-ai/plugin";
import { novelPaths } from "../utils/paths.js";

async function updateProgress(novelName: string, updater: (progress: any) => void) {
  const progressPath = novelPaths.progress(novelName);
  const progress = JSON.parse(await fs.readFile(progressPath, "utf-8"));
  updater(progress);
  await fs.writeFile(progressPath, JSON.stringify(progress, null, 4), "utf-8");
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

    const progressPath = novelPaths.progress(novelName);
    const progress = JSON.parse(await fs.readFile(progressPath, "utf-8"));

    const existing = (progress.established_props ?? []).find((p: any) => p.name === name);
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

    await updateProgress(novelName, (p: any) => {
      p.established_props = p.established_props ?? [];
      p.established_props.push({ name, id, file: `props/${id}-${name}.md` });
      p.next_id.props = idNum + 1;
    });

    return `道具 ${name} 设定已生成：${id}\n文件：${outputPath}\n提示词可直接复制到即梦/可灵生成道具参考图`;
  },
});
