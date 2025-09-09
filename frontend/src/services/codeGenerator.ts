import { Sandbox } from '@e2b/code-interpreter';
import { setupProject } from './setup_project.ts';
import { setupServer } from './setup_hosting.ts';
import { llm_engine } from './code_gen.ts';

interface GenerationProgress {
  type: 'status' | 'output' | 'error' | 'url' | 'complete' | 'trace' | 'sandbox_id';
  content: string;
  progress?: number;
  timestamp: number;
  traceData?: {
    id: string;
    toolName: string;
    args: string;
    status: 'start' | 'end' | 'error';
    tokenCount?: number;
    errorText?: string;
    duration?: number;
  };
}

interface GenerationResult {
  success: boolean;
  sandboxUrl?: string;
  sandboxId?: string;
  error?: string;
  claudeResponse?: string;
}

export class CodeGenerator {
  private onProgress?: (progress: GenerationProgress) => void;
  private currentSandbox?: Sandbox;
  private activeTraces: Map<string, { startTime: number; toolName: string; args: string }> = new Map();
  private traceCounter: number = 0;
  private sandboxInitialized: boolean = false;
  private sandboxUrl?: string;
  private existingSandboxId?: string;

  constructor(onProgress?: (progress: GenerationProgress) => void, existingSandboxId?: string) {
    this.onProgress = onProgress;
    this.existingSandboxId = existingSandboxId;
    
    // If we have an existing sandbox ID, try to connect immediately
    if (existingSandboxId && !existingSandboxId.startsWith('temp_')) {
      this.connectToExistingSandbox();
    }
  }

  private async connectToExistingSandbox() {
    if (!this.existingSandboxId || this.existingSandboxId.startsWith('temp_')) return;
    
    try {
      console.log('[CodeGenerator] Connecting to existing sandbox:', this.existingSandboxId);
      this.emitProgress('status', 'Connecting to existing sandbox...', 10);
      
      // Get the E2B API key
      const e2bKey = process.env.REACT_APP_E2B_API_KEY;
      if (!e2bKey) {
        throw new Error('REACT_APP_E2B_API_KEY environment variable not set');
      }
      
      // Connect to the existing sandbox (will resume if paused)
      const reconnectTraceId = this.startTrace('connectSandbox', `Sandbox ID: ${this.existingSandboxId}`);
      this.currentSandbox = await Sandbox.connect(this.existingSandboxId, {
        apiKey: e2bKey
      });
      this.endTrace(reconnectTraceId);
      
      // Reconstruct the sandbox URL
      const sandboxDomain = (this.currentSandbox as any)?.sandboxDomain || 'e2b.app';
      this.sandboxUrl = `https://3000-${this.existingSandboxId}.${sandboxDomain}`;
      console.log('[CodeGenerator] Successfully connected to sandbox, URL:', this.sandboxUrl);
      
      this.sandboxInitialized = true;
      this.emitProgress('status', 'Connected to existing sandbox', 20);
      
      // Emit the real sandbox ID when connecting
      this.emitProgress('sandbox_id', this.existingSandboxId);
    } catch (error) {
      console.error('[CodeGenerator] Failed to connect to sandbox (may be expired):', error);
      this.emitProgress('error', `Failed to connect to sandbox: ${error instanceof Error ? error.message : String(error)}`);
      
      // Clear the existing sandbox ID so we can create a new one if needed
      this.existingSandboxId = undefined;
    }
  }

  private emitProgress(type: GenerationProgress['type'], content: string, progress?: number, traceData?: GenerationProgress['traceData']) {
    console.log(`[CodeGenerator] ${type.toUpperCase()}: ${content}`, progress ? `(${progress}%)` : '');
    
    if (this.onProgress) {
      this.onProgress({
        type,
        content,
        progress,
        timestamp: Date.now(),
        traceData
      });
    }
  }

  private generateTraceId(): string {
    this.traceCounter++;
    const timestamp = Date.now();
    const random = Math.random().toString(36).substr(2, 9);
    return `trace_${timestamp}_${this.traceCounter}_${random}`;
  }

  startTrace(toolName: string, args: string): string {
    const traceId = this.generateTraceId();
    const startTime = Date.now();
    
    this.activeTraces.set(traceId, { startTime, toolName, args });
    
    this.emitProgress('trace', `Starting ${toolName}`, undefined, {
      id: traceId,
      toolName,
      args,
      status: 'start'
    });
    
    return traceId;
  }

  endTrace(traceId: string, tokenCount?: number) {
    const trace = this.activeTraces.get(traceId);
    if (!trace) return;
    
    const duration = Date.now() - trace.startTime;
    this.activeTraces.delete(traceId);
    
    this.emitProgress('trace', `Completed ${trace.toolName}`, undefined, {
      id: traceId,
      toolName: trace.toolName,
      args: trace.args,
      status: 'end',
      tokenCount,
      duration
    });
  }

  errorTrace(traceId: string, errorText: string) {
    const trace = this.activeTraces.get(traceId);
    if (!trace) return;
    
    const duration = Date.now() - trace.startTime;
    this.activeTraces.delete(traceId);
    
    this.emitProgress('trace', `Error in ${trace.toolName}`, undefined, {
      id: traceId,
      toolName: trace.toolName,
      args: trace.args,
      status: 'error',
      errorText,
      duration
    });
  }

  private async delay(ms: number) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async generateCode(prompt: string): Promise<GenerationResult> {
    try {
      console.log(`[CodeGenerator] Starting code generation for prompt: "${prompt}"`);
      
      // Check for required environment variables
      const anthropicKey = process.env.REACT_APP_ANTHROPIC_API_KEY;
      const e2bKey = process.env.REACT_APP_E2B_API_KEY;

      console.log(`[CodeGenerator] API Keys - E2B: ${e2bKey ? 'Present' : 'Missing'}, Anthropic: ${anthropicKey ? 'Present' : 'Missing'}`);

      if (!anthropicKey) {
        throw new Error('REACT_APP_ANTHROPIC_API_KEY environment variable not set');
      }

      if (!e2bKey) {
        throw new Error('REACT_APP_E2B_API_KEY environment variable not set');
      }

      // Only setup sandbox on first call
      if (!this.sandboxInitialized) {
        console.log('[CodeGenerator] First generation - creating new sandbox...');
        
        // Setup the complete React + Tailwind + shadcn/ui environment and create sandbox
        const setupTraceId = this.startTrace('setupProject', `E2B: ${e2bKey ? 'Present' : 'Missing'}, Anthropic: ${anthropicKey ? 'Present' : 'Missing'}`);
        this.currentSandbox = await setupProject(e2bKey, anthropicKey, this.emitProgress.bind(this));
        this.endTrace(setupTraceId);
        
        this.sandboxInitialized = true;
        console.log('[CodeGenerator] Sandbox initialized successfully');
        
        // Emit the real sandbox ID as soon as it's available
        const realSandboxId = (this.currentSandbox as any)?.sandboxId;
        if (realSandboxId) {
          this.emitProgress('sandbox_id', realSandboxId);
        }
      } else {
        console.log('[CodeGenerator] Reusing existing sandbox for new prompt');
        this.emitProgress('status', 'Using existing sandbox...', 10);
      }

      // Generate code using the LLM engine (this happens for every prompt)
      this.emitProgress('status', 'Generating code with AI...', 30);
      const llmTraceId = this.startTrace('llm_engine', `Prompt: "${prompt.substring(0, 50)}..."`);
      const claudeResponse = await llm_engine(this.currentSandbox!, prompt, anthropicKey, this.emitProgress.bind(this));
      this.endTrace(llmTraceId);
      
      // Setup web server AFTER code generation
      this.emitProgress('status', 'Setting up web server...', 70);
      const serverTraceId = this.startTrace('setupServer', 'Starting development server');
      this.sandboxUrl = await setupServer(this.currentSandbox!, this.emitProgress.bind(this));
      this.endTrace(serverTraceId);
      
      // Ensure we have the real sandbox ID for URL generation
      const realSandboxId = (this.currentSandbox as any)?.sandboxId;
      if (realSandboxId && this.sandboxUrl) {
        // Update URL to use real sandbox ID if we're still using a temp one
        const sandboxDomain = (this.currentSandbox as any)?.sandboxDomain || 'e2b.app';
        this.sandboxUrl = `https://3000-${realSandboxId}.${sandboxDomain}`;
      }
      
      console.log('[CodeGenerator] Emitting complete event with claudeResponse:', claudeResponse);
      this.emitProgress('complete', claudeResponse, 100);
      this.emitProgress('url', this.sandboxUrl!);

      return {
        success: true,
        sandboxUrl: this.sandboxUrl!,
        sandboxId: realSandboxId || (this.currentSandbox as any)?.sandboxId || 'unknown',
        claudeResponse: claudeResponse
      };

    } catch (error) {
      console.error('[CodeGenerator] Error occurred:', error);
      this.emitProgress('error', `Generation failed: ${error instanceof Error ? error.message : String(error)}`);
      return {
        success: false,
        error: `Generation failed: ${error instanceof Error ? error.message : String(error)}`
      };
    }
  }


  getCurrentSandbox() {
    return this.currentSandbox;
  }
}