import type { Plugin } from "@opencode-ai/plugin";
import { scanNovelTool } from "./tools/scan-novel.js";
import { saveScriptTool } from "./tools/save-script.js";
import { parseScriptTool } from "./tools/parse-script.js";
import { generateCharacterTool } from "./tools/generate-character.js";
import { generateSceneTool } from "./tools/generate-scene.js";
import { generatePropTool } from "./tools/generate-prop.js";
import { directStoryboardTool } from "./tools/direct-storyboard.js";
import { saveEpisodeMetaTool } from "./tools/save-episode-meta.js";
import { initNovelStyleTool } from "./tools/init-novel-style.js";

export const StoryClawPlugin: Plugin = async (ctx) => {
  return {
    tool: {
      scan_novel: scanNovelTool,
      save_script: saveScriptTool,
      parse_script: parseScriptTool,
      generate_character: generateCharacterTool,
      generate_scene: generateSceneTool,
      generate_prop: generatePropTool,
      direct_storyboard: directStoryboardTool,
      save_episode_meta: saveEpisodeMetaTool,
      init_novel_style: initNovelStyleTool,
    },
  };
};
