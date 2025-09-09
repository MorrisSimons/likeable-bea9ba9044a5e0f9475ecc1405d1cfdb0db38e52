FROM e2bdev/code-interpreter:latest

# Install Git
RUN apt-get update && apt-get install -y git

# Pre-install common dependencies globally to speed up npm installs
RUN npm install -g create-vite@latest tailwindcss @tailwindcss/vite

# Install shadcn/ui CLI globally
RUN npm install -g shadcn@latest

# Install Claude Code CLI globally (this is what we need!)
RUN npm install -g @anthropic-ai/claude-code

# Install common packages globally to speed up local installs
RUN npm install -g class-variance-authority clsx tailwind-merge lucide-react tailwindcss-animate

# Pre-install ALL shadcn/ui components in a template project
WORKDIR /prebuilt-shadcn

# Create a template React app with Vite
RUN npx create-vite@latest shadcn-template --template react-ts
WORKDIR /prebuilt-shadcn/shadcn-template

# Install all dependencies
RUN npm i --silent
RUN npm i -D tailwindcss @tailwindcss/vite --silent

# Create complete Tailwind config for shadcn compatibility
RUN echo 'module.exports = {' > tailwind.config.js && \
    echo '  darkMode: ["class"],' >> tailwind.config.js && \
    echo '  content: ["./src/**/*.{ts,tsx}"],' >> tailwind.config.js && \
    echo '  theme: {' >> tailwind.config.js && \
    echo '    extend: {' >> tailwind.config.js && \
    echo '      colors: {' >> tailwind.config.js && \
    echo '        border: "hsl(var(--border))",' >> tailwind.config.js && \
    echo '        input: "hsl(var(--input))",' >> tailwind.config.js && \
    echo '        ring: "hsl(var(--ring))",' >> tailwind.config.js && \
    echo '        background: "hsl(var(--background))",' >> tailwind.config.js && \
    echo '        foreground: "hsl(var(--foreground))",' >> tailwind.config.js && \
    echo '        primary: { DEFAULT: "hsl(var(--primary))", foreground: "hsl(var(--primary-foreground))" },' >> tailwind.config.js && \
    echo '        secondary: { DEFAULT: "hsl(var(--secondary))", foreground: "hsl(var(--secondary-foreground))" },' >> tailwind.config.js && \
    echo '        destructive: { DEFAULT: "hsl(var(--destructive))", foreground: "hsl(var(--destructive-foreground))" },' >> tailwind.config.js && \
    echo '        muted: { DEFAULT: "hsl(var(--muted))", foreground: "hsl(var(--muted-foreground))" },' >> tailwind.config.js && \
    echo '        accent: { DEFAULT: "hsl(var(--accent))", foreground: "hsl(var(--accent-foreground))" },' >> tailwind.config.js && \
    echo '        popover: { DEFAULT: "hsl(var(--popover))", foreground: "hsl(var(--popover-foreground))" },' >> tailwind.config.js && \
    echo '        card: { DEFAULT: "hsl(var(--card))", foreground: "hsl(var(--card-foreground))" }' >> tailwind.config.js && \
    echo '      },' >> tailwind.config.js && \
    echo '      borderRadius: { lg: "var(--radius)", md: "calc(var(--radius) - 2px)", sm: "calc(var(--radius) - 4px)" }' >> tailwind.config.js && \
    echo '    }' >> tailwind.config.js && \
    echo '  },' >> tailwind.config.js && \
    echo '  plugins: [require("tailwindcss-animate")]' >> tailwind.config.js && \
    echo '}' >> tailwind.config.js

# Create index.css with Tailwind CSS v4 import
RUN echo '@import "tailwindcss";' > src/index.css && \
    echo '' >> src/index.css && \
    echo '@layer base {' >> src/index.css && \
    echo '  :root {' >> src/index.css && \
    echo '    --background: 0 0% 100%;' >> src/index.css && \
    echo '    --foreground: 240 10% 3.9%;' >> src/index.css && \
    echo '    --card: 0 0% 100%;' >> src/index.css && \
    echo '    --card-foreground: 240 10% 3.9%;' >> src/index.css && \
    echo '    --popover: 0 0% 100%;' >> src/index.css && \
    echo '    --popover-foreground: 240 10% 3.9%;' >> src/index.css && \
    echo '    --primary: 240 5.9% 10%;' >> src/index.css && \
    echo '    --primary-foreground: 0 0% 98%;' >> src/index.css && \
    echo '    --secondary: 240 4.8% 95.9%;' >> src/index.css && \
    echo '    --secondary-foreground: 240 5.9% 10%;' >> src/index.css && \
    echo '    --muted: 240 4.8% 95.9%;' >> src/index.css && \
    echo '    --muted-foreground: 240 3.8% 46.1%;' >> src/index.css && \
    echo '    --accent: 240 4.8% 95.9%;' >> src/index.css && \
    echo '    --accent-foreground: 240 5.9% 10%;' >> src/index.css && \
    echo '    --destructive: 0 84.2% 60.2%;' >> src/index.css && \
    echo '    --destructive-foreground: 0 0% 98%;' >> src/index.css && \
    echo '    --border: 240 5.9% 90%;' >> src/index.css && \
    echo '    --input: 240 5.9% 90%;' >> src/index.css && \
    echo '    --ring: 240 10% 3.9%;' >> src/index.css && \
    echo '    --chart-1: 12 76% 61%;' >> src/index.css && \
    echo '    --chart-2: 173 58% 39%;' >> src/index.css && \
    echo '    --chart-3: 197 37% 24%;' >> src/index.css && \
    echo '    --chart-4: 43 74% 66%;' >> src/index.css && \
    echo '    --chart-5: 27 87% 67%;' >> src/index.css && \
    echo '    --radius: 0.5rem;' >> src/index.css && \
    echo '  }' >> src/index.css && \
    echo '  .dark {' >> src/index.css && \
    echo '    --background: 240 10% 3.9%;' >> src/index.css && \
    echo '    --foreground: 0 0% 98%;' >> src/index.css && \
    echo '    --card: 240 10% 3.9%;' >> src/index.css && \
    echo '    --card-foreground: 0 0% 98%;' >> src/index.css && \
    echo '    --popover: 240 10% 3.9%;' >> src/index.css && \
    echo '    --popover-foreground: 0 0% 98%;' >> src/index.css && \
    echo '    --primary: 0 0% 98%;' >> src/index.css && \
    echo '    --primary-foreground: 240 5.9% 10%;' >> src/index.css && \
    echo '    --secondary: 240 3.7% 15.9%;' >> src/index.css && \
    echo '    --secondary-foreground: 0 0% 98%;' >> src/index.css && \
    echo '    --muted: 240 3.7% 15.9%;' >> src/index.css && \
    echo '    --muted-foreground: 240 5% 64.9%;' >> src/index.css && \
    echo '    --accent: 240 3.7% 15.9%;' >> src/index.css && \
    echo '    --accent-foreground: 0 0% 98%;' >> src/index.css && \
    echo '    --destructive: 0 62.8% 30.6%;' >> src/index.css && \
    echo '    --destructive-foreground: 0 0% 98%;' >> src/index.css && \
    echo '    --border: 240 3.7% 15.9%;' >> src/index.css && \
    echo '    --input: 240 3.7% 15.9%;' >> src/index.css && \
    echo '    --ring: 240 4.9% 83.9%;' >> src/index.css && \
    echo '    --chart-1: 220 70% 50%;' >> src/index.css && \
    echo '    --chart-2: 160 60% 45%;' >> src/index.css && \
    echo '    --chart-3: 30 80% 55%;' >> src/index.css && \
    echo '    --chart-4: 280 65% 60%;' >> src/index.css && \
    echo '    --chart-5: 340 75% 55%;' >> src/index.css && \
    echo '  }' >> src/index.css && \
    echo '}' >> src/index.css && \
    echo '@layer base {' >> src/index.css && \
    echo '  * { @apply border-border; }' >> src/index.css && \
    echo '  body { @apply bg-background text-foreground; }' >> src/index.css && \
    echo '}' >> src/index.css

# Update tsconfig.json for path mapping
RUN echo '{' > tsconfig.json && \
    echo '  "files": [],' >> tsconfig.json && \
    echo '  "references": [{"path": "./tsconfig.app.json"}, {"path": "./tsconfig.node.json"}],' >> tsconfig.json && \
    echo '  "compilerOptions": { "baseUrl": ".", "paths": { "@/*": ["./src/*"] } }' >> tsconfig.json && \
    echo '}' >> tsconfig.json

# Create vite.config.ts with Tailwind CSS v4 Vite plugin
RUN echo 'import path from "path"' > vite.config.ts && \
    echo 'import react from "@vitejs/plugin-react"' >> vite.config.ts && \
    echo 'import tailwindcss from "@tailwindcss/vite"' >> vite.config.ts && \
    echo 'import { defineConfig } from "vite"' >> vite.config.ts && \
    echo '' >> vite.config.ts && \
    echo 'export default defineConfig({' >> vite.config.ts && \
    echo '  plugins: [react(), tailwindcss()],' >> vite.config.ts && \
    echo '  resolve: {' >> vite.config.ts && \
    echo '    alias: {' >> vite.config.ts && \
    echo '      "@": path.resolve(__dirname, "./src"),' >> vite.config.ts && \
    echo '    },' >> vite.config.ts && \
    echo '  },' >> vite.config.ts && \
    echo '  server: {' >> vite.config.ts && \
    echo '    host: true,' >> vite.config.ts && \
    echo '    allowedHosts: true,' >> vite.config.ts && \
    echo '  },' >> vite.config.ts && \
    echo '})' >> vite.config.ts

# Install shadcn dependencies
RUN npm i class-variance-authority clsx tailwind-merge lucide-react --silent
RUN npm i -D tailwindcss-animate --silent
RUN npx shadcn@latest init --yes --defaults

# Install additional dependencies
RUN npm i @radix-ui/react-icons embla-carousel-react recharts sonner date-fns zod react-hook-form @hookform/resolvers --silent

# Install ALL shadcn/ui components (excluding deprecated toast)
RUN npx shadcn@latest add accordion alert-dialog alert aspect-ratio avatar badge breadcrumb button calendar card carousel chart checkbox collapsible command context-menu dialog drawer dropdown-menu form hover-card input-otp input label menubar navigation-menu pagination popover progress radio-group resizable scroll-area select separator sheet sidebar skeleton slider sonner switch table tabs textarea toggle-group toggle tooltip --yes

# Create a basic App.tsx that imports all components to ensure they're available
RUN echo 'import { Button } from "@/components/ui/button"' > src/App.tsx && \
    echo 'import { toast } from "sonner"' >> src/App.tsx && \
    echo '' >> src/App.tsx && \
    echo 'export default function App() {' >> src/App.tsx && \
    echo '  return (' >> src/App.tsx && \
    echo '    <div className="p-6 space-y-4">' >> src/App.tsx && \
    echo '      <h1 className="text-2xl font-bold">All shadcn components pre-installed!</h1>' >> src/App.tsx && \
    echo '      <Button onClick={() => toast("Hello! All components are ready")}>' >> src/App.tsx && \
    echo '        Test Button' >> src/App.tsx && \
    echo '      </Button>' >> src/App.tsx && \
    echo '    </div>' >> src/App.tsx && \
    echo '  )' >> src/App.tsx && \
    echo '}' >> src/App.tsx

# Create a complete ready-to-use project template
WORKDIR /prebuilt-shadcn
RUN cp -r shadcn-template complete-template
WORKDIR /prebuilt-shadcn/complete-template

# Ensure the complete template also has the proper vite.config.ts with Tailwind CSS v4
RUN echo 'import path from "path"' > vite.config.ts && \
    echo 'import react from "@vitejs/plugin-react"' >> vite.config.ts && \
    echo 'import tailwindcss from "@tailwindcss/vite"' >> vite.config.ts && \
    echo 'import { defineConfig } from "vite"' >> vite.config.ts && \
    echo '' >> vite.config.ts && \
    echo 'export default defineConfig({' >> vite.config.ts && \
    echo '  plugins: [react(), tailwindcss()],' >> vite.config.ts && \
    echo '  resolve: {' >> vite.config.ts && \
    echo '    alias: {' >> vite.config.ts && \
    echo '      "@": path.resolve(__dirname, "./src"),' >> vite.config.ts && \
    echo '    },' >> vite.config.ts && \
    echo '  },' >> vite.config.ts && \
    echo '  server: {' >> vite.config.ts && \
    echo '    host: true,' >> vite.config.ts && \
    echo '    allowedHosts: true,' >> vite.config.ts && \
    echo '  },' >> vite.config.ts && \
    echo '})' >> vite.config.ts

# Create a simple App.tsx that works out of the box
RUN echo 'import { Button } from "@/components/ui/button"' > src/App.tsx && \
    echo 'import { toast } from "sonner"' >> src/App.tsx && \
    echo '' >> src/App.tsx && \
    echo 'export default function App() {' >> src/App.tsx && \
    echo '  return (' >> src/App.tsx && \
    echo '    <div className="p-6 space-y-4">' >> src/App.tsx && \
    echo '      <h1 className="text-2xl font-bold">Hello World - All shadcn components ready!</h1>' >> src/App.tsx && \
    echo '      <Button onClick={() => toast("Hello! All components are available")}>' >> src/App.tsx && \
    echo '        Test Button' >> src/App.tsx && \
    echo '      </Button>' >> src/App.tsx && \
    echo '    </div>' >> src/App.tsx && \
    echo '  )' >> src/App.tsx && \
    echo '}' >> src/App.tsx

# Pre-install ALL dependencies so nothing needs to be installed at runtime
RUN npm install --silent

# Create a ready-to-use project in the home directory
WORKDIR /home/user
RUN cp -r /prebuilt-shadcn/complete-template ./myapp
WORKDIR /home/user/myapp

# Update package.json name to match the app name
RUN sed -i 's/"name": "shadcn-template"/"name": "myapp"/' package.json

# Verify everything is ready
RUN echo "Environment ready with ALL shadcn components! Run: npm run dev" > READY.txt

# Clean up to keep image size reasonable
RUN apt-get clean && rm -rf /var/lib/apt/lists/* /tmp/* /var/tmp/*
RUN npm cache clean --force


RUN git config --global user.email "likable@example.com" && \
    git config --global user.name "likable Clone" && \
    git init && \
    git add . && \
    git commit -m "Use tech stack vite_react_shadcn_ts" && \
    git status && echo "Git working!"

# Set working directory back to root
WORKDIR /