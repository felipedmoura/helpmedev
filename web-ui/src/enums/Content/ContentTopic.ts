/** Mirrors App\Enums\Content\ContentTopic on the API. */
export enum ContentTopic {
  ArtificialIntelligence = 'artificial_intelligence',
  MachineLearning = 'machine_learning',
  Backend = 'backend',
  Frontend = 'frontend',
  FullStack = 'full_stack',
  DevOps = 'devops',
  CloudComputing = 'cloud_computing',
  Cybersecurity = 'cybersecurity',
  Databases = 'databases',
  ProgrammingLanguages = 'programming_languages',
  Frameworks = 'frameworks',
  OpenSource = 'open_source',
  SoftwareArchitecture = 'software_architecture',
  DeveloperTools = 'developer_tools',
  Apis = 'apis',
  McpAgents = 'mcp_agents',
  DataEngineering = 'data_engineering',
}

export const contentTopics = Object.values(ContentTopic);

export function parseContentTopic(value: string | null | undefined): ContentTopic | undefined {
  return contentTopics.find((topic) => topic === value);
}
