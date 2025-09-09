import { Sandbox } from '@e2b/code-interpreter';

interface EmitProgressFunction {
  (type: 'status' | 'output' | 'error' | 'url' | 'complete', content: string, progress?: number): void;
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export async function setupServer(sandbox: Sandbox, emitProgress: EmitProgressFunction): Promise<string> {
  // This function is called AFTER code generation is complete
  // It starts the development server to serve the generated React application
  // Check if the app created its own server (like Vite) in myapp directory
  const packageJsonCheck = await sandbox.commands.run('cd myapp && ls -la package.json', {
    timeoutMs: 5000
  });
  console.log('[PACKAGE.JSON CHECK OUTPUT]', packageJsonCheck);
  
  let sandboxUrl;
  
  if (packageJsonCheck.exitCode === 0) {
    // If there's a package.json, try to start the development server
    emitProgress('status', 'Starting development server...', 75);
    
    // Start dev server in background
    const devResult = await sandbox.commands.run(
      'cd myapp && npm run dev -- --host 0.0.0.0 --port 3000',
      {
        background: true,
        onStdout: (data: string) => console.log(`DEV SERVER STDOUT: ${data}`),
        onStderr: (data: string) => console.log(`DEV SERVER STDERR: ${data}`)
      }
    );
    console.log('[NPM RUN DEV RESULT]', devResult);
    emitProgress('status', 'Development server started.', 80);

    // Wait 5 seconds for server to start
    await delay(5000);
    emitProgress('status', 'Waiting for server to be ready...', 85);
    
    // Check what port the server actually started on by reading the log
    const logCheck = await sandbox.commands.run('cd myapp && cat dev.log | grep -E "Local:|localhost:" | tail -1', {
      timeoutMs: 5000
    });
    console.log('[DEV SERVER LOG CHECK]', logCheck);
    
    // Default to port 3000, but try to detect actual port from logs
    let serverPort = 5000;
    if (logCheck.stdout && logCheck.stdout.includes(':')) {
      const portMatch = logCheck.stdout.match(/:(\d+)/);
      if (portMatch) {
        serverPort = parseInt(portMatch[1], 10);
        console.log('[CodeGenerator] Detected server port:', serverPort);
      }
    }
    
    const host = sandbox.getHost(serverPort);
    console.log('[CodeGenerator] Host:', host, 'Port:', serverPort);
    sandboxUrl = `https://${host}`;
    console.log('[CodeGenerator] Sandbox URL:', sandboxUrl);
    
    // Emit URL immediately when dev server is ready
    emitProgress('url', sandboxUrl);

  } else {
    console.log('[CodeGenerator] No package.json found in ~/myapp, setup may have failed');
    emitProgress('status', 'Project setup completed, but no package.json found. Check Claude Code output above.', 80);
    
    // Still try to get a basic sandbox URL even if no dev server
    const host = sandbox.getHost(8000); // Use different port as fallback
    sandboxUrl = `https://${host}`;
  }
  
  emitProgress('status', 'Web application ready!', 90);
  
  return sandboxUrl;
}