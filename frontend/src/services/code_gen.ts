import { Sandbox } from '@e2b/code-interpreter';
import { LOVABLE_SYSTEM_PROMPT } from '../constants/systemPrompt.ts';

interface EmitProgressFunction {
  (type: 'status' | 'output' | 'error' | 'url' | 'complete', content: string, progress?: number): void;
}

export async function llm_engine(
  sandbox: Sandbox,
  prompt: string,
  anthropicKey: string,
  emitProgress: EmitProgressFunction
): Promise<string> {
  const combinedPrompt = `${LOVABLE_SYSTEM_PROMPT}\n\n${prompt}`;
  console.log('[CodeGenerator] User prompt being sent to Claude Code:', combinedPrompt);
  emitProgress('status', `Running Claude Code with prompt: "${prompt}"`, 35);

  // Try the original flags we know work from previous successful test
  const claudeResult = await sandbox.commands.run(
    `export ANTHROPIC_API_KEY="${anthropicKey}" && echo "${combinedPrompt}" | claude -p --dangerously-skip-permissions`,
    {
      timeoutMs: 0, // Use 0 for long-running commands as per E2B docs
      cwd: 'myapp'  // This sets the working directory to 'myapp'
    }
  );
  
  console.log('[CodeGenerator] Claude result:', claudeResult);
  
  if (claudeResult.exitCode !== 0) {
    throw new Error(`Claude Code execution failed with exit code ${claudeResult.exitCode}. Stderr: ${claudeResult.stderr}`);
  }
  
  // Return the stdout from Claude
  return claudeResult.stdout;
}