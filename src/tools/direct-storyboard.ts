import fs from "node:fs/promises";
import path from "node:path";
import { tool } from "@opencode-ai/plugin";
import { novelPaths } from "../utils/paths.js";
import { readGlobalStyle, styleToPromptContext } from "../utils/style.js";

const STORYBOARD_RULES = `
【分镜提示词写作规则】

每个 panel 的提示词用于可灵AI/即梦AI生成视频。

1. 角色引用：使用【charactersXXX】标记，如【characters001】穿白色T恤的男生
2. 场景引用：使用【scenesXXX】标记，如面对镜头在【scenes001】走廊缓步走向报到台
3. 道具引用：使用【propXXX】标记，如微微仰头望向石碑【prop001】
4. 多角色时每个角色前都要加对应标记

【提示词写作要素】
- 角色：标记+服装/动作指代（如「【characters001】穿白色T恤背单肩包的男生」）
- 服装：使用当前 beat 的服装描述（可能与角色默认不同）
- 动作/表情：描述动态变化（如「缓步走向」「表情从好奇转为疑惑」）
- 背景：根据场景环境描述
- 无角色 panel：直接描述画面内容

【禁止】不要写画幅比例

【景别使用规则】
- 建立镜头 beat（首个 beat 或角色列表变化）：第 1 张 panel 用全景/远景
- 非建立镜头 beat：所有 panel 用近景/特写

【分镜数量规则】panel_count 只能是 1、4、6：
- 1 张：纯过场、无台词
- 4 张：简单动作、少量台词
- 6 张：多台词、多角色交互

【时长规则】
- 全景/远景：4-6秒
- 近景：2-4秒
- 特写：1-2秒

【输出格式】每个 panel 格式：

## Panel N（景别 · X秒）
【标记】角色动作表情描述，在【场景标记】场景中做什么，相关【道具标记】道具。
（单角色时描述中不加标记前缀，仅在**涉及**中列出）

**涉及：** 标记(对应名称)列表
**景别：** 景别
**时长：** X秒

多角色示例：
## Panel 1（全景 · 4秒）
【characters001】穿白色T恤背单肩包的男生，面对镜头一手拖行李箱在【scenes001】走廊缓步走向报到台，微微仰头望向石碑【prop001】，表情从好奇转为疑惑。

**涉及：** characters001(魏俊熙)、scenes001(报到处走廊)、prop001(石碑)
**景别：** 全景
**时长：** 4秒

单角色示例：
## Panel 2（近景 · 3秒）
穿白色T恤的男生，近景，微微仰头望向石碑，表情疑惑，目光缓缓扫过石碑上的文字。

**涉及：** characters001(魏俊熙)、scenes001(报到处走廊)
**景别：** 近景
**时长：** 3秒

【禁止使用这些词】侧面光、阴影中、光线偏冷、氛围偏暗、黑暗
【禁止】字符串中不得出现英文双引号，用「」替代`;

export const directStoryboardTool = tool({
  description:
    "根据 scene_data.json 中的单个 beat 数据，设计分镜，输出 Markdown 格式。" +
    "每个 panel 包含可直接用于可灵AI/即梦AI的视频生成提示词。" +
    "使用【charactersXXX】【scenesXXX】【propXXX】标记引用资源。",
  args: {
    novel_name: tool.schema.string().describe("小说名称"),
    episode_num: tool.schema.number().describe("集数编号"),
    scene_json: tool.schema.string().describe("scene_data.json 文件路径"),
    scene_id: tool.schema.string().describe("要处理的场景 ID（如 'scene_01'）"),
    beat_num: tool.schema.number().describe("要处理的 beat 编号"),
    script_file: tool.schema.string().optional().describe("剧本文件路径（用于查找台词和视觉细节）"),
    prev_panels_file: tool.schema.string().optional().describe("上一集某个 panels 文件路径（风格参考）"),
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
      if (!scene) return `未找到场景 ${targetSceneId}`;

      const beats: any[] = scene.beats ?? [];
      const beat = beats.find((b: any) => b.num === targetBeatNum);
      if (!beat) return `未找到 beat ${targetBeatNum}`;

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

      const novelDir = novelPaths.workspaceDir(novelName);

      const style = await readGlobalStyle(novelName);
      const styleContext = styleToPromptContext(style);

      let characterRefText = "";
      const chars: any[] = sceneData.characters ?? [];
      for (const c of chars) {
        const info = charMap.get(c.name);
        if (info) {
          try {
            const fileContent = await fs.readFile(path.join(novelDir, info.file), "utf-8");
            characterRefText += `\n角色 ${c.name}（${info.id}）设定：\n${fileContent}\n`;
          } catch { /* */ }
        }
      }

      let sceneRefText = "";
      const sceneInfo = sceneMap.get(scene.location);
      if (sceneInfo) {
        try {
          const fileContent = await fs.readFile(path.join(novelDir, sceneInfo.file), "utf-8");
          sceneRefText = `\n当前场景 ${scene.location}（${sceneInfo.id}）设定：\n${fileContent}\n`;
        } catch { /* */ }
      }

      let propRefText = "";
      for (const propName of (beat.props ?? [])) {
        const pInfo = propMap.get(propName);
        if (pInfo) {
          try {
            const fileContent = await fs.readFile(path.join(novelDir, pInfo.file), "utf-8");
            propRefText += `\n道具 ${propName}（${pInfo.id}）设定：\n${fileContent}\n`;
          } catch { /* */ }
        }
      }

      let styleRefText = "";
      if (params.prev_panels_file) {
        try {
          const fileContent = await fs.readFile(params.prev_panels_file, "utf-8");
          styleRefText = `\n上一集分镜风格参考：\n${fileContent}\n请保持类似的叙事节奏和镜头语言风格。\n`;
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
      await fs.mkdir(panelsDir, { recursive: true });

      const outputPath = path.join(
        panelsDir,
        `panels_${targetSceneId}_beat${String(targetBeatNum).padStart(2, "0")}.md`,
      );

      const charClothingLines = chars.map(
        (c: any) => `${c.name}：${c.clothing ?? "未指定"}`,
      );

      return [
        `场景数据已读取。`,
        ``,
        `请为该 beat 设计分镜，直接输出 Markdown 格式的分镜脚本。`,
        ``,
        styleContext,
        ``,
        `场景信息：${scene.location}（${scene.scene_type}）`,
        `该 beat 是${isEstablishing ? "建立镜头 beat（第 1 张 panel 用全景或远景）" : "非建立镜头 beat（所有 panel 一律用近景或特写）"}`,
        ``,
        characterRefText,
        sceneRefText,
        propRefText,
        styleRefText,
        `Beat 数据：`,
        JSON.stringify(beatData, null, 2),
        ``,
        `角色服装参考：`,
        ...charClothingLines,
        ``,
        STORYBOARD_RULES,
        ``,
        `输出文件路径：${outputPath}`,
        `请用内置 write 工具保存到该路径。`,
      ].join("\n");
    } catch (err) {
      return `读取场景数据失败: ${err}`;
    }
  },
});
