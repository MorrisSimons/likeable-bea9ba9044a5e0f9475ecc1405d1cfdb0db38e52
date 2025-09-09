import { Sandbox } from '@e2b/code-interpreter';

interface GenerationProgress {
  type: 'status' | 'output' | 'error' | 'url' | 'complete';
  content: string;
  progress?: number;
  timestamp: number;
}

export async function setupProject(
  e2bKey: string,
  anthropicKey: string,
  emitProgress: (type: GenerationProgress['type'], content: string, progress?: number) => void
): Promise<Sandbox> {
  emitProgress('status', 'Creating E2B sandbox with pre-built environment...', 10);

  // Create sandbox with custom template (includes Git + complete React environment pre-installed)
  const sandbox = await Sandbox.betaCreate(
    's5gl8o3orw7byrndvhyd',
    {
      apiKey: e2bKey,
      timeoutMs: 30 * 60 * 1000, // 30 minutes timeout
      autoPause: true,
      envs: {
        ANTHROPIC_API_KEY: anthropicKey
      }
    }
  );

  console.log('[CodeGenerator] Sandbox object:', sandbox);
  const sandboxId = (sandbox as any)?.sandboxId || 'unknown';
  emitProgress('status', `Sandbox created: ${sandboxId}`, 15);
  
  // Copy the pre-built environment with ALL shadcn components
  emitProgress('status', 'Checking if pre-built environment exists...', 20);
  
  const setupScript = `#!/bin/bash
set -e

# Everything is already pre-built and ready in /home/user/myapp
# Just verify it exists and show status
if [ -d "/home/user/myapp" ]; then
  echo "✅ Environment already ready with ALL shadcn components!"
  echo "📁 Project location: /home/user/myapp"
  echo "🚀 Run: cd myapp && npm run dev"
  
  # Configure git for this project
  echo "🔧 Configuring git..."
  cd /home/user/myapp
  git config user.name "Lovable AI"
  git config user.email "lovable@example.com"
  echo "✅ Git configured successfully"
else
  echo "❌ Pre-built environment not found"
  exit 1
fi`;

  const setupResult = await sandbox.commands.run(setupScript, {
    timeoutMs: 10000, // 10 seconds - just checking if pre-built environment exists
    onStdout: (data) => emitProgress('output', `Setup: ${data}`),
    onStderr: (data) => emitProgress('output', `Setup: ${data}`)
  });
  
  if (setupResult.exitCode !== 0) {
    throw new Error(`Setup failed: ${setupResult.stderr}`);
  }

  return sandbox;
}