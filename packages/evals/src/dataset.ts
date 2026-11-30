import { readFileSync } from 'node:fs';

import { matchValue } from './grade.ts';
import { argsAreValid, findDescriptor } from './tools.ts';
import { TaskCategory, type ArgMatcher, type Task } from './types.ts';

export function datasetPath(name: string): URL {
  return new URL(`../datasets/${name}.jsonl`, import.meta.url);
}

export function loadDataset(name: string): Task[] {
  return readFileSync(datasetPath(name), 'utf8')
    .split('\n')
    .map((line, index) => ({ line: line.trim(), number: index + 1 }))
    .filter(({ line }) => line !== '' && !line.startsWith('//'))
    .map(({ line, number }) => {
      try {
        return JSON.parse(line) as Task;
      } catch (error) {
        throw new Error(`${name}.jsonl:${number}: ${(error as Error).message}`);
      }
    });
}

/**
 * Problems that would make a task unfair or ungradeable: unknown tools, matchers that no valid input could satisfy,
 * duplicate ids. Returned as messages so the test can list all of them at once.
 */
export function checkDataset(tasks: readonly Task[]): string[] {
  const problems: string[] = [];
  const ids = new Set<string>();
  const categories = new Set<string>(Object.values(TaskCategory));

  for (const task of tasks) {
    const where = `task ${task.id}`;

    if (ids.has(task.id)) {
      problems.push(`${where}: duplicate id`);
    }

    ids.add(task.id);

    if (!categories.has(task.category)) {
      problems.push(`${where}: unknown category ${task.category}`);
    }

    if (!task.prompt?.trim()) {
      problems.push(`${where}: empty prompt`);
    }

    if (task.expected.none && task.expected.calls?.length) {
      problems.push(`${where}: expects no call and some calls`);
    }

    if (!task.expected.none && !task.expected.calls?.length && !task.expected.forbidden?.length) {
      problems.push(`${where}: expects nothing`);
    }

    for (const name of [...(task.expected.forbidden ?? []), ...Object.keys(task.fixtures ?? {})]) {
      if (!findDescriptor(name)) {
        problems.push(`${where}: unknown tool ${name}`);
      }
    }

    for (const call of task.expected.calls ?? []) {
      for (const name of typeof call.tool === 'string' ? [call.tool] : call.tool) {
        const tool = findDescriptor(name);

        if (!tool) {
          problems.push(`${where}: unknown tool ${name}`);
          continue;
        }

        for (const [key, matcher] of Object.entries(call.args ?? {})) {
          if (!(key in tool.inputSchema.properties)) {
            problems.push(`${where}: ${name} has no argument ${key}`);
          }

          // A literal expected value must itself be acceptable to the tool, or no model could pass.
          if (isLiteral(matcher) && !argsAreValid(name, { ...requiredStub(name), [key]: matcher })) {
            problems.push(`${where}: ${name}.${key} = ${JSON.stringify(matcher)} is not valid for the schema`);
          }

          if (isLiteral(matcher) && !matchValue(matcher, matcher)) {
            problems.push(`${where}: ${name}.${key} matcher does not match itself`);
          }
        }
      }
    }
  }

  return problems;
}

function isLiteral(matcher: ArgMatcher): boolean {
  return matcher === null || typeof matcher !== 'object' || Array.isArray(matcher);
}

/** The tool's first example: a valid base to which one expected argument is applied. */
function requiredStub(name: string): Record<string, unknown> {
  return { ...(findDescriptor(name)?.examples?.[0]?.input ?? {}) };
}
