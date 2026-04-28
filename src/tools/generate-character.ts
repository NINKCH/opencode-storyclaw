import fs from "node:fs/promises";
import { tool } from "@opencode-ai/plugin";
import { novelPaths } from "../utils/paths.js";

async function updateProgress(novelName: string, updater: (progress: any) => void) {
  const progressPath = novelPaths.progress(novelName);
  const progress = JSON.parse(await fs.readFile(progressPath, "utf-8"));
  updater(progress);
  await fs.writeFile(progressPath, JSON.stringify(progress, null, 4), "utf-8");
}

export const generateCharacterTool = tool({
  description:
    "为角色生成设定文件（.md），包含固定特征、默认服装和参考图提示词。如果角色已存在则跳过。",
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

    const progressPath = novelPaths.progress(novelName);
    const progress = JSON.parse(await fs.readFile(progressPath, "utf-8"));

    const existing = (progress.established_characters ?? []).find((c: any) => c.name === name);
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
      `真人写实风格，${fixedFeatures}，${defaultClothing}，自然正面表情，白色纯净背景，包含正面全身、侧面全身、背面全身及正面脸部特写，自然光影`,
    ].join("\n");

    const outputDir = novelPaths.charactersDir(novelName);
    await fs.mkdir(outputDir, { recursive: true });

    const outputPath = novelPaths.characterFile(novelName, id, name);
    await fs.writeFile(outputPath, content, "utf-8");

    await updateProgress(novelName, (p: any) => {
      p.established_characters = p.established_characters ?? [];
      p.established_characters.push({ name, id, file: `characters/${id}-${name}.md` });
      p.next_id.characters = idNum + 1;
    });

    return `角色 ${name} 设定已生成：${id}\n文件：${outputPath}\n提示词可直接复制到即梦/可灵生成参考图`;
  },
});
