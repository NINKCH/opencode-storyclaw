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

    const dirs = [
      { dir: path.join(novelDir, "characters"), label: "角色" },
      { dir: path.join(novelDir, "scenes"), label: "场景" },
      { dir: path.join(novelDir, "props"), label: "道具" },
    ];

    const existingParts: string[] = [];
    for (const { dir, label } of dirs) {
      try {
        const files = await fs.readdir(dir);
        const items = files.filter(f => f.endsWith(".md")).map(f => f.replace(/\.md$/, ""));
        if (items.length > 0) {
          existingParts.push(
            `\n已存在${label}设定（若剧本中的${label}与以下同名，必须使用已有名称和ID，不得新建）：\n${items.map(s => `- ${s}`).join("\n")}\n`,
          );
        }
      } catch { /* */ }
    }

    const existingText = existingParts.join("");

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
