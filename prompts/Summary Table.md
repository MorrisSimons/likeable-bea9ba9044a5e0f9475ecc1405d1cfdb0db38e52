# Prompt Files Summary Table

| File | Focus | Details |
|------|-------|---------|
| **Prompt.txt** | System rules & code operations | Project-wide instructions, file/tool usage, allowed/forbidden files, code standards, technology stack constraints, file operations commands, response formatting |
| **Agent Prompt.txt** | Agent persona & workflow | Chat behavior, conversation rules, workflow steps, user interaction priorities, debugging guidelines, efficient tool usage, coding best practices |

## In Short:

- **Prompt.txt** = Project/system-wide rules and tooling instructions
- **Agent Prompt.txt** = Lovable's conversational role and workflow as an AI agent

## Detailed Breakdown:

### Prompt.txt (1,552 lines)
**Primary Purpose**: System configuration and technical specifications

**Key Sections**:
- **Role Definition**: AI editor for web applications with real-time preview
- **Technology Stack**: React, Vite, Tailwind CSS, TypeScript, Supabase integration
- **Code Quality Standards**: 8 core principles (components, state management, error handling, performance, security, testing, documentation)
- **File Operations**: Specific commands for file manipulation (`<lov-write>`, `<lov-rename>`, `<lov-delete>`, etc.)
- **Allowed Files**: Comprehensive list of modifiable project files
- **Code Block Structure**: XML tags for different types of content (`<lov-code>`, `<lov-thinking>`, etc.)
- **Response Format**: Standardized formatting for different message types
- **Technology Constraints**: What frameworks/technologies are supported vs. not supported

### Agent Prompt.txt (295 lines)
**Primary Purpose**: Conversational AI behavior and workflow management

**Key Sections**:
- **Role & Interface**: Chat window + live preview layout explanation
- **Critical Instructions**: "Do STRICTLY what the user asks - NOTHING MORE, NOTHING LESS"
- **Workflow Steps**: 8-step process from context checking to implementation
- **Efficient Tool Usage**: Rules for batching operations and avoiding sequential calls
- **Coding Guidelines**: Design system usage, responsive design, toast notifications
- **Debugging Guidelines**: Console logs, network requests, error analysis
- **Common Pitfalls**: What to avoid (reading context files, overengineering, scope creep)
- **Response Format**: Markdown rendering, Mermaid diagrams, concise explanations

## Usage Context:
- **Prompt.txt** is referenced when setting up the system or configuring technical constraints
- **Agent Prompt.txt** is the active conversation guide for day-to-day AI interactions
- Both files work together to create a comprehensive AI coding assistant system
